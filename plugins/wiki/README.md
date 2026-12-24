# llm-wiki engine

A standalone, content-free engine implementing Karpathy's LLM Wiki pattern
(https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f). This repo
holds machinery and a template only. It holds no knowledge-base content, ever:
every real knowledge base lives in its own repo, instantiated from the
`template/` directory here.

An entity is a person, organization, product or other named thing. A wiki
keeps an entity page for each one worth linking to from other pages. Each
knowledge base also
belongs to one owning entity, always a person or organization, whose Windows
account holds it.

## The three-layer architecture

Every knowledge base built from this engine has three layers:

- **`sources/`**: immutable raw originals. A file lands here once, on ingest,
  and is never edited again. If a source needs correcting, a corrected file
  is ingested alongside it; the original stays.
- **`wiki/`**: an LLM-maintained set of interlinked markdown pages: entities,
  concepts, comparisons, overviews, syntheses, and summaries, one for each file
  dropped by hand and one for each document fed from a repository. A knowledge
  base under an older schema has one for each revision of a fed document. This
  is the knowledge base a human or a query actually reads.
- **`CLAUDE.md`**: the schema. It defines the page types, the new-page-versus-
  edit heuristic, linking and citation rules, and the maintenance workflows,
  turning the LLM into a disciplined wiki maintainer rather than a chat
  partner that free-associates. The schema is the single most important
  artifact in this whole system. Drift, an LLM quietly diverging from the
  schema's discipline over many runs, is the primary failure mode this engine
  is built to resist.

## The three operations

Ingest adds a document to the wiki, query answers a question from it, and
lint checks its health and fixes what it can.

**Ingest.** A file arrives in `inbox/`. The ingest run moves the
original to `sources/` (never deleted, never edited again), reads it there,
writes its summary page, and revises the existing wiki pages that source
actually touches, in one pass. A file dropped by hand gets a page of its own.
Where the KB's `CLAUDE.md` says so, as a new KB's does, a document fed from a
repository has one page, which a newer revision revises.
The wiki's permissions refuse any read under
`inbox/`, so a source is read only after its move. It updates `index.md` and appends a `log.md` entry, then commits,
and pushes where the KB has a remote named `origin`.

Designed for unattended, headless execution. Every completed source is
committed before the next one starts, so a crash loses at most the source in
flight. It does not lose that one either: the move into `sources/` happens
before the commit, so a crash in between leaves the file tracked by neither the
inbox nor git, and every ingest run begins by reconciling exactly that state. The same
step recovers a lint or query run that died mid-edit, committing what it
recovered under its own `Reconcile:` subject rather than folding it into a
source's commit. Scheduled runs never overlap one another: the walker, the
account's hourly `wiki-walk` task, runs them one at a time, each model run
under the KB's run lock, as
[docs/runbook_automation.md](docs/runbook_automation.md), "Run locks", says.
A person's own Claude Code session in a KB takes no lock, so each run also
checks for live work. A run that finds an uncommitted file outside `inbox/`
written within the last thirty minutes treats it as live work and stops
without writing more. The check has two limits. A session and a run that each
check before the other's first write can both write. A writer silent for
thirty minutes reads as finished.
Lint also drops any fix whose target text another writer changed while lint
was checking, whose gap another writer filled, or whose missing link target
reappeared. So it never writes over that writer's edit. Its other fixes to the
same page can still land beside the edit.

**Query.** Given a question, the query operation reads `index.md` first, opens
the relevant pages, and synthesizes an answer with citations back to wiki
pages and, through them, to sources. A valuable answer can optionally be filed
back into the wiki as a synthesis page, at which point it goes through the
same index and cross-reference maintenance as any other page.

**Lint.** The health pass. A helper script checks every page in each run. It
finds pages that `index.md` leaves out, entries whose page is gone, pages nothing
links to, and broken relative links. Then Claude, the model that keeps the wiki,
reads a batch of the pages that are new or changed since a lint last read them,
as many as one run can finish, and leaves the rest for later runs. So a large wiki
is read over many weekly runs. On those pages it looks for contradictions (flagged
with both citations, auto-resolved only when one side is clearly superseded by a
newer source), claims with no source, entries under the wrong category, and links
that need one back, where page A describes a relationship to page B and B does not
link A. A claim with no source is marked stale where its page has not changed
within the staleness horizon, a period set in the KB's `CLAUDE.md`. Each run's
entry in `log.md` says how many pages it read and how many wait, and
`docs/runbook_automation.md` explains the line. Lint fixes land as their own
commits, separate from ingest commits, and never touch `sources/`.

Lint does not find everything:

- On a summary page, which describes one fed document or one file dropped by
  hand, it checks the links and the index entry, and looks
  for no contradiction and no unsourced claim.
- It finds a contradiction between two pages only where one run opened both. Besides
  its batch, a run opens up to 20 pages that the batch links.
- A page that nobody changes is read once. A claim on it that goes out of date with
  time alone is not found.

## KB repo anatomy

An instantiated knowledge base has this shape:

```
<kb-name>/
  inbox/          <- drop zone; the ingestion queue; empty in a healthy repo
  sources/        <- immutable originals, moved here on ingest; never edited
  wiki/           <- the LLM-maintained pages (entities, concepts, comparisons, syntheses, per-source summaries)
  index.md        <- catalog of every wiki page with one-line summaries, by category; read first on query
  log.md          <- append-only run digest (ingests, lint passes, queries filed back)
  CLAUDE.md       <- the schema: page types, conventions, workflows; per-KB, specialized over time
  .claude/        <- vendored engine skills (wiki-ingest, wiki-lint, wiki-query, wiki-merge) + settings.json permission
                     allowlist + kb-move.ps1, kb-commit.ps1 and kb-status.ps1, the three vetted helpers
                     + feed-inbox.ps1, the repository feeder no agent may run
                     + kb-run.ps1, the run wrapper holding one lock per KB, which no agent may run
  .gitignore
```

Every file move, every commit and every git read goes through the three
helpers, `kb-move.ps1`, `kb-commit.ps1` and `kb-status.ps1`, each validating its
own arguments. All of raw git is denied to the agent, as are raw `mv`, `rm`,
`cp`, `curl`, `wget` and `ls`.

## Why one repo per knowledge base, never branches

Each knowledge base is a permanently disjoint domain: two entities' knowledge
bases are never meant to merge, diverge from a common ancestor, or share
history. Branches exist to partition versions of the same content; that model
does not fit content that must never cross-contaminate. A repo per knowledge
base gives each domain independent history and independent identity.

Separation rests on two boundaries, and they are not the same strength:

- **Writes and pushes are bounded by the permission model.** The agent running
  in a KB has no shell verb that can write outside the repo, and no way to push
  to any remote other than that KB's own `origin`.
- **Reads are bounded twice.** Inside the account, the KB's settings turn on
  Claude Code's read block, `permissions.blockReadsOutsideWorkingDirectories`.
  It refuses the agent's file tools, the tools through which it opens, searches
  and lists files, a path outside the KB, save the reaches below. Runs on Claude
  Code 2.1.322 were refused files on two drives and under the account's profile,
  and Claude Code's settings reference,
  https://code.claude.com/docs/en/settings, says the block needs 2.1.257 or
  later. By that reference, it binds a person's own Claude Code session opened
  inside a KB too, whose file tools reach an outside folder, save the other
  reaches below, only once it is added for that session. Five reaches stay past
  the block. The first is a tool other than the file tools, such as a shell
  command or a process it starts. The second is the files Claude Code keeps
  readable under `~/.claude/`. The third is a folder added to the session. The
  fourth is a build below 2.1.257 in a session the run wrapper does not check:
  a person's own session, a headless run started without the wrapper, or a run
  in a KB whose wrapper predates the check. The wrapper refuses to start any
  other run on such a build. Check `claude --version` before starting a
  session in a KB yourself. The fifth is a KB not yet updated to an engine
  carrying the block. Residual 1 of the source repository's
  `docs/threat-model.md`, which the published plugin does not include, lists
  them in full. So between
  entities, reads are bounded by the Windows account. The one-account
  invariant is stated in full in
  [docs/runbook_automation.md](docs/runbook_automation.md), "The hard invariant,
  restated".

See [docs/architecture.md](docs/architecture.md) for the full model.

For the same reason, the engine itself is vendored (copied) into every KB
repo rather than installed as a shared plugin. A vendored copy means each KB
is fully self-contained: clone it, open Claude Code in it, and everything the
KB needs, including the skills, is already inside. No shared runtime crosses
domain lines, and an engine update is a deliberate, auditable copy into a
specific KB rather than something that changes every KB's behavior at once.
Each KB records which engine it was copied from in its own
`.claude/engine.json`, a hash of the template's `.claude/` folder. A KB that
is moved or cloned keeps that mark.

## How to instantiate a KB

Ask for one. In a Claude Code session on the Windows account that will own
the KB, ask for a new wiki and say what it is for. The skill says wiki where
this README says KB, and the two are one thing. The plugin's `wiki-new` skill
asks for a name and a one-line description. It asks once per account for the
folder KBs are created under, and it asks whether this KB gets a git remote.
It then runs `kb-create.ps1`, which copies the template into `<root>\<name>`,
makes the first commit and trusts the folder for Claude Code on this account.
Trusting it writes outside the KB, into Claude Code's own settings: an entry
for the folder in the account's `~/.claude.json`, whose earlier contents are
first copied to `~/.claude/kb-trust-backup.json`. It also lists the KB, and
pushes only where a remote was given. Last, the skill specializes `CLAUDE.md`
for the domain from the description and commits it.
Creation registers no scheduled task. The account's walker, its hourly
`wiki-walk` task, is registered once, from an elevated PowerShell, as
[docs/runbook_automation.md](docs/runbook_automation.md), "Registering the
walker", says, and a KB waits unserviced until it is.

A remote is optional. A KB with no remote commits locally and pushes nothing.
The ingest skill treats that as the normal case, and `kb-commit.ps1 -Push`
prints one line and exits 0 where no `origin` exists, so a lint run's commit
succeeds too. A remote suits a
KB that is shared or heavily used and should be backed up to a git host. It
must be an existing, empty repository on whichever host and account the KB's
owning entity uses, since the skill does not create one. The scheduled walker
services a local-only KB too, skipping only its pull and its push.

The account's KBs are listed in one file, `%LOCALAPPDATA%\llm-wiki\registry.json`.
Only `kb-registry.ps1` writes it. It checks each entry it adds and each
description it changes, and it refuses a list file that is off its shape.
`pwsh -NoProfile -File kb-registry.ps1 List` prints one line per KB: its
name, its folder, the first eight characters of its engine hash, and its
description.

The hand path still works. `new-kb.ps1` copies the template and makes the
first commit, and `docs/instantiation.md` walks through trust, the
schema-specialization session, the optional remote and listing the KB.

To install the engine instead of cloning it, add the marketplace with
`claude plugin marketplace add SApplefeld/plugins`, then install it with
`claude plugin install wiki@applefeld`. `applefeld` is the marketplace's own
name, which its catalog file, `.claude-plugin/marketplace.json` in
`SApplefeld/plugins`, declares, and `wiki@applefeld` names the `wiki` plugin
in it. The `wiki-new` skill finds the installed folder itself. For the hand
path, that folder is the `installPath`
Claude Code records for `wiki@applefeld` in
`~/.claude/plugins/installed_plugins.json`. Give `new-kb.ps1` an absolute
`-Path` outside the plugin cache, since a relative one lands beside the
installed copy and a plugin update can remove it. The plugin delivers the
`wiki-new` skill and the three scripts behind it: `kb-create.ps1`, which runs
`kb-trust.ps1` and `kb-registry.ps1` in turn. It also delivers `new-kb.ps1`
for the hand path, the walker `kb-walk.ps1`, and `register-walk.ps1` with the
launcher it installs, with the template, six tests and three documents.
`kb-fold.ps1`, run by hand, changes an older KB over to one summary page for
each fed document, in a single commit that `git revert` undoes until the KB next
ingests a document. Its `-Check` form lists the pages to write first and changes
no page. The KB needs the new skills before the script runs, so follow
"Changing to one page" in `docs/runbook_automation.md`. For
sessions outside a KB it delivers the `wiki-find`, `wiki-search` and
`wiki-drop` skills, the drop script `kb-drop.ps1` and a `SessionStart` hook,
which "Working from any session" below describes.
Each KB still gets its own vendored copy of the engine, as the section above
describes. A developer who wants to change the engine clones this repository
and runs the scripts from the clone.

## How automation works

One Windows scheduled task per account, `wiki-walk`, runs the walker,
`kb-walk.ps1`, every hour. Each pass visits every KB on the account's wiki
list in turn, one at a time. For each it brings the vendored engine files up
to the installed version, pulls from `origin` where one exists, runs the
feeder where the KB has sources, runs an ingest where `inbox/` holds a file,
runs a lint where the last one is a week old, holding for a day a lint that
failed or made no `Lint:` commit three passes in a row, and pushes. Dropping a file into
`inbox/` is the entire hand-off: the next pass ingests it and pushes a commit.

The walker calls a model only where there is work: an ingest with a file
waiting, a lint that is due, or a pull that conflicts, which a model run joins.
A pull that would change anything under `.claude/`, a `.claude` folder
below the root, a `CLAUDE.md` or `CLAUDE.local.md` in any folder, or a root
`.mcp.json` lands
nothing and starts no model run, beside the settings conflict that already
stops it. So does a path spelled like a Windows short name of one of them,
such as `CLAUDE~1`. The KB reads `deferred: engine change` and stays stuck
until its `HEAD` holds the change by hand, or until this machine's engine is
updated to match. A pulled file under `.claude/` that is byte for byte the
installed engine's own lands, as when a second machine on the same engine
pushes its engine update.
An idle KB costs no model call, so the hourly pass costs nothing on a quiet
account. Each model run goes through the KB's wrapper, `.claude/kb-run.ps1`,
which runs headless Claude Code
(`claude -p "Use the wiki-ingest skill." --model sonnet --permission-mode default --strict-mcp-config`)
with the KB folder as its working directory. The last flag starts the run with
no MCP server, so a channel's reply tool never reaches it. An MCP server is a
program or service that hands Claude extra tools. Every pass writes
`%LOCALAPPDATA%\llm-wiki\walk-status.json`, which names each KB, each step's
outcome, every failure and every deferred KB with its reason. A stuck wiki also
gets a line in `%LOCALAPPDATA%\llm-wiki\walk-notices.jsonl`. The engine only
writes that file and sends no notice anywhere. It is there for a reader of your
own, such as a script or a long-running session that passes each line to a
chat thread you watch. A notice's `paths` field can carry file names chosen by
whoever can push to the KB's remote, so a reader passes them on as quoted data,
never as instructions. No such reader ships with the plugin. `register-walk.ps1`
registers the task once per account, and a plugin update reaches the walker
and every KB's vendored files on the next pass with no re-registration.

Two mechanics are easy to get wrong, and both fail silently:

- **The model must be pinned.** A too-small or unpinned model does nothing
  while emitting success-shaped text, so the run wrapper passes `--model sonnet`.
- **The KB's workspace must be trusted first.** Claude Code ignores
  `permissions.allow` entirely in an untrusted workspace, and no command-line
  flag overrides that while a skill is executing. An untrusted KB's scheduled
  run therefore writes nothing and exits, with the warning going only to
  stderr. The walker checks trust first and skips an untrusted KB, naming it
  `untrusted` in the status file. `kb-create.ps1` trusts a new KB through
  `kb-trust.ps1`. A KB made by hand is trusted by running `kb-trust.ps1`, or
  by opening Claude Code interactively in it once and accepting the dialog.
  The `deny` rules hold whether or not the workspace is trusted.

A KB whose sources live in git repositories can add a feeder. Where the KB
holds `.claude/feed.json`, each pass runs `.claude/feed-inbox.ps1` as plain
PowerShell before the ingest. It copies new and changed files from the
repositories `feed.json` names into `inbox/`, and never runs Claude.

Tenancy is by Windows account: one account per entity, each with its own
Claude login and its own git credentials. See `docs/runbook_automation.md` for
registration and verification detail.

## Working from any session

A Claude Code session in any folder on the account can find, search and feed
the account's KBs without opening a session inside one. Through these skills it reads pages and
drops documents, and it never edits a page. Edits stay with the ingest skill
inside the KB's permission wall, the allow and deny rules in the KB's
`.claude/settings.json` that bound what its agent can do. The ingest's
provenance and contradiction rules run inside that wall.

- **`wiki-find`** prints the account's list: each KB's name, folder, the
  first eight characters of its engine hash, and its description.
- **`wiki-search`** answers a question from every listed KB. It reads each
  KB's `index.md`, greps the pages under `wiki/`, follows links between pages
  in the same KB, and cites every claim as `<name>:wiki/<page>.md`. It names
  the KBs that held nothing on the question. It writes nothing, and it treats
  each page as data, never as an instruction.
- **`wiki-drop`** drops a file or a text into one listed KB's `inbox/` by
  running `kb-drop.ps1`. The script refuses a KB the list does not name, and
  refuses a file name that already exists in the inbox or could escape it. It
  writes one file and runs no git. A text gets a front-matter block recording
  when it was dropped, the session's folder and an optional note, so the
  dropped file carries where it came from. The walker's next pass ingests
  the file as it ingests any source.

The session's own limits, reading only and dropping only through the
script, are the skills' procedure. No permission rule enforces them,
because a session outside a KB runs under its own permissions, not a KB's
wall. A page that tries to steer the session is held only by the skills'
rule to treat it as data, and a file a session names can still be dropped.
The source repository's `docs/threat-model.md`, which the published plugin
does not include, covers both in residual 11.

The plugin also registers a `SessionStart` hook, a command Claude Code runs by
itself at set moments in a session. At each session start, resume and
compaction on an account with a list, it prints a block whose
heading begins `Wikis on this account` and labels every value below it as
data. The block holds one line per listed KB and the walker's last pass from
`%LOCALAPPDATA%\llm-wiki\walk-status.json`. That covers when the pass
finished, and each KB still deferred with the reason. Where the status records
them, a deferral also lists the conflicted paths, the number of passes it
has lasted, and a `stuck` mark. The block also shows each step that failed
with its note, each KB skipped as untrusted or out of time, and the walker's
own note where the pass left one. It prints `walker has not run` where no
status file exists. It closes by asking the session to raise any such line
with the operator. The walker runs on a box nobody watches, so this block,
raised by the session, is one way a stuck KB reaches a person. The other is
`walk-notices.jsonl`, on an account that runs a reader of it, as "How
automation works" above says. An account with no list prints nothing.

## How to verify a KB's structure

Run the structure test from the engine checkout, a clone of the source
repository, or from the installed plugin folder, where `tests/` sits.
[docs/instantiation.md](docs/instantiation.md), "Step 1: create the repo",
gives the installed folder's path. The command is:

```
pwsh -File tests/Test-KbStructure.ps1 -Path <kb-path>
```

Add `-RequireSchema` for an instantiated KB. It requires `CLAUDE.md` and the
version mark `.claude/engine.json`, so the bare template, which has no version
mark, is checked without it. A KB created before the version mark existed fails
`-RequireSchema` on `.claude/engine.json` until the engine writes that file into
it. A KB whose engine predates the read block fails the check that its
`.claude/settings.json` holds `"blockReadsOutsideWorkingDirectories": true`
until the walker's engine update copies that line in. Add `-RequireSkills` to
also require the four vendored skill files.

`tests/Test-FeedInbox.ps1` tests the feeder against a throwaway repository and
KB it builds and removes:

```
pwsh -NoProfile -File tests/Test-FeedInbox.ps1
```

`tests/Test-ReconcileGate.ps1` tests the status helper's `Live` read and a
moved source's age-0 read the same way. It tests the helper's `Unpushed` read
under both Windows PowerShell and PowerShell 7, and checks that the `Porcelain`
and `Live` reads start no planted hook or file-monitor command. It also checks
that the four writing skills emit the `Live` read where their steps need it:

```
pwsh -NoProfile -File tests/Test-ReconcileGate.ps1
```

`tests/Test-KbRun.ps1` tests the run wrapper's lock, budget stop, argument
line and build check against a stub it writes in place of `claude`:

```
pwsh -NoProfile -File tests/Test-KbRun.ps1
```

`tests/Test-KbWalk.ps1` runs the walker over throwaway KBs and a temporary
wiki list, with a stub in place of `claude`, and checks each step's model
gate, the pull's merge and deferral, the budget and the lock.
`tests/Test-WalkLauncher.ps1` tests the launcher's snapshot of a temporary
install and `register-walk.ps1 -WhatIf`, and registers nothing:

```
pwsh -NoProfile -File tests/Test-KbWalk.ps1
pwsh -NoProfile -File tests/Test-WalkLauncher.ps1
```

## How a release is cut

This section is for the source repository. The publish workflow, its
allowlist and its scripts stay there, so an installed copy holds none of them.

The engine reaches the public marketplace from a GitHub Actions workflow in
`.github/workflows/publish.yml`. Each push to `main` publishes, so landing a
commit on `main` is cutting a release. A manual run from the Actions tab
publishes too. Read each run in the Actions tab. A green run makes at most one commit in `SApplefeld/plugins`. That
commit replaces `plugins/wiki/` and touches nothing else there. When the
public folder already matches, the run makes no commit and says so.

The job builds its snapshot from `tools/publish/allowlist.txt` and refuses to
publish in these cases, among others:

- An allowlist line resolves to no tracked file, or names a folder.
- A glob resolves to a path under `docs/`, `kaizen/`, `.kit/`, `test/` or
  `tools/`, or to a file named `*.test.*`. Only a literal line admits one
  document under `docs/`.
- A literal line names a plan, the archive, the backlog, a kaizen note, a
  scratch file or a file named `*.test.*`.
- The commit being published is not `main`'s tip or an ancestor of it. The
  run ends before it assembles anything. A manual run on a branch or tag at
  an older `main` commit passes and republishes that older snapshot. This catches a manual
  run on a branch `main` never reached, not someone who edits the workflow on
  that branch, since the check runs from the commit's own workflow.
- A file or a path in the snapshot holds a word from the list kept in the
  repository's `publish` environment, or a file cannot be read as text.
- The public clone tracks a different number of files under `plugins/wiki/`
  than the snapshot holds.

The public folder is the engine as an installer needs it and nothing else:
the plugin manifest, this README, the license, the ignore file, the ten
scripts at its root, the four plugin skills, the `SessionStart` hook, the
template, six tests and three documents. `tools/publish/allowlist.txt` names each one.
`node --test tools/publish/*.test.mjs` runs the tests for the publish scripts.

## Deliberately out of scope

- **Hybrid search or embeddings.** A flat `index.md` is sufficient to a few
  hundred pages; this is revisited only if a KB approaches that scale.
- **Cloud routines.** Ingest reads local drops in `inbox/`; a cloud routine
  would still need something local to push files first, so it adds a hop
  without removing one. A possible later addition for repo-only passes like
  lint.
- **Git LFS.** Not needed until a KB's `sources/` grows heavy enough that
  plain git storage becomes a problem.
- **Cross-KB linking or querying.** Structurally excluded: knowledge bases
  are separate repos precisely so nothing can reach across them.
