# Architecture

The llm-wiki engine is content-free machinery plus a template. It holds no
knowledge-base content and never runs against one directly. Every real
knowledge base (KB) is a separate git repository, instantiated by copying the
engine's `template/` tree into a new folder. The engine's job is to produce
self-contained KB repos and to keep the machinery inside them consistent; the
KB repos are where content lives, where the LLM works, and where automation
runs.

For a reader-facing tour of the pattern and the three layers, see the engine
[README](../README.md). This document is the engineering reference: the
components, the data flow, the security model, and the invariants a change must
preserve.

## Two kinds of repository

The engine repo (this one) contains the `template/` tree, ten scripts at
its root, four plugin-level skills separate from the four vendored into each
KB, a `SessionStart` hook, fifteen tests, a plugin
manifest, and this `docs/` library. `new-kb.ps1` copies the template.
`kb-create.ps1` creates a KB, `kb-trust.ps1` trusts it and `kb-registry.ps1`
lists it. `kb-drop.ps1` writes one file into a listed KB's `inbox/`, the only
write the plugin's skills make into an existing KB from a session outside it.
`kb-fold.ps1`, which a person or a session runs by hand, changes an older KB over
to one page for each fed document, as "The fold" below describes. The skills are `wiki-new`, which
creates a KB, and `wiki-find`, `wiki-search` and `wiki-drop`, which list the
account's KBs, answer a question from them and drop a document into one.
`hooks/hooks.json` registers `hooks/session-start.ps1`, which prints the
account's KBs and the walker's last pass at each session start, resume and
compaction, and prints nothing on an account with no list. `kb-walk.ps1` is the walker, which services every listed KB in one
pass. `register-walk.ps1` registers the account's one scheduled task, whose
action runs `Start-InstalledWikiWalk.ps1`, and that launcher reads the install
record through `installed-plugin-functions.ps1` and runs the installed
walker. `tests/Test-KbRegistry.ps1` drives the list script, and
`tests/Test-KbCreate.ps1` drives creation, trust and the commit helper's
no-remote case against a stub in place of `claude`. `tests/Test-KbTrust.ps1`
drives the trust writer against a throwaway profile and a stub in place of
`claude`. `tests/Test-KbStructure.ps1` checks a KB's structure
and permission allowlist. A check that proves a permission rule or key present takes only a JSON string holding the template's spelling, compared by character code. The three helper rules are the exception: each has two valid spellings, so each matches a pattern in the same letters. So a rule in other letters, a narrowed rule, a list in place of a string or a rule carrying an invisible character fails its check. A sweep for a forbidden rule still reads a rule in any letter case. One check reads each member of `permissions.allow` and `permissions.deny` as the JSON holds it, before the filters the other checks use, and fails any member that is not a JSON string of one character or more, such as a number, a null, an object, a nested list or an empty string. `tests/Test-KbCreate.ps1` holds the controls for these settings checks, each run against a copy of the template. `tests/Test-FeedInbox.ps1` drives the feeder against
a throwaway repository and KB. `tests/Test-ReconcileGate.ps1` drives the status
helper's liveness read and a moved source's age-0 read against a throwaway KB,
drives its unpushed read under both Windows PowerShell and PowerShell 7,
checks that its two status reads start no planted hook or file-monitor command,
and checks that the writing skills emit the liveness read. It also checks that the
three move-helper lines the ingest skill reads, `renamed: inbox/renamed-`,
`duplicate: sources/` and `already exists with different content`, are built
by `kb-move.ps1`'s parsed code, its comment help aside, and appear in the
skill's text with whitespace runs collapsed, so a wording change on either side
alone fails it. In the same way it checks that the helper's code and the ingest
skill's reconcile step both say a person reconciles them, and that the step
holds the exact inbox listing command. `tests/Test-KbRun.ps1`
drives the run wrapper against a stub in place of `claude`.
`tests/Test-KbMove.ps1` drives the handle routes of the status, move and
commit helpers and `kb-commit.ps1 -Reconcile` against a throwaway KB, and
checks that the three helpers' copies of the handle function are byte-equal.
It drives the commit helper's refusal of a path holding an instruction file's
name under `wiki/`, by `-Path`, by a folder given as `-Path` and by
`-Reconcile`, while a sibling page in the same folder commits. It drives the
move helper's refusal of an inbox file named `CLAUDE.md`, `claude.local.md` or
`CLAUDE~1.MD`, by `-Name` and by `-Handle`, and of `CLAUDE.md` typed with a
trailing dot or space, while `CLAUDE-notes.md` moves. It drives `-Rename`: a listed name renamed in place with `sources/` left empty and `CLAUDE-notes.md` left under its own name, a hidden file found and its hidden attribute cleared, a `.claude` folder renamed whole, an existing `renamed-<name>` refusing the sweep with nothing renamed, `-WhatIf` renaming nothing, a junction named `.claude` refused as a reparse point, a hidden `CLAUDE.md.` written through a `\\?\` path left alone since the list does not keep it, `CLAUDE~1.md.` beside a plain `CLAUDE.md` refused for its trailing dot, and again with a trailing space, with the listing unchanged, and `CLAUDE~1.md.` beside a plain `CLAUDE~1.md`, the path Windows resolves it to, refused with both names still listed and no `renamed-` item. It holds the sweep through the test seam: two kept items, one of them hidden and system, held so a delete of each by path throws while an unkept file deletes, then renamed with both attributes cleared; an `inbox/renamed-CLAUDE.md` created during the hold refusing the rename with nothing overwritten; and a hidden `.claude` folder renamed with its hidden attribute cleared and its file intact.
It also drives the move helper's refusals of a symbolic link, of an entry
another process holds open, its hold on the entry while it runs, its move of
a hard link into a fresh file the outside name does not reach, and its
answer to a name `sources/` already holds: an identical inbox copy deleted, a copy of different content refused, and
nothing deleted under `-WhatIf`. It drives `kb-status.ps1 -What Changes`: the
earlier revision chosen by git's order against names and file times, the parts
of a long comparison, the outcomes with nothing to compare, the refusals, and
a comparison that runs no program the repository's git attributes or config
name. Its `-MoveScript` parameter runs the checks
against another copy of the move helper, such as one from an earlier commit.
`tests/Test-KbHealth.ps1` drives `kb-status.ps1 -What Health` over throwaway
KBs that hold one of each fault, links that are no fault, and a link that
climbs out of the KB, and `-What Batch` over three throwaway git repositories
taken through several lint runs.
`tests/Test-KbFold.ps1` drives `kb-fold.ps1` over throwaway KBs with a git
repository each: the check form, a fold and its revert, the choice of the current
revision and of page names, the restore after a failed write, and refusals over the
lock, the state of the tree, the index, the prepared pages, the schema and the
KB's ingest skill. Some of the script's refusals have no case there, such as the one
over a link the fold would break.
`tests/Test-KbWalk.ps1` drives the walker over throwaway KBs with the same kind
of stub, and `tests/Test-WalkLauncher.ps1` drives the launcher against a
temporary install and the registrar under `-WhatIf`. `tests/Test-KbDrop.ps1`
drives the drop script and the session-start hook against a temporary
`LOCALAPPDATA` holding a list and a status file.
`tests/Test-UnsafeTextParity.ps1` checks that the hook, `kb-registry.ps1`,
`kb-create.ps1`, `kb-trust.ps1`, `kb-walk.ps1`, `kb-fold.ps1` and the template's
`feed-inbox.ps1` and `kb-status.ps1` hold
the same class of control, format, line separator and paragraph separator
characters they strip or refuse, and sweeps every other script for a
line that strips by category without the whole class.
`tests/Test-InstructionNameParity.ps1` checks that `kb-commit.ps1`,
`kb-move.ps1` and `kb-drop.ps1` each hold one line setting `$instructionName`,
whose quoted pattern naming the instruction files Claude Code loads equals
`kb-commit.ps1`'s, the reference. It also fails any other line in those files
that names `$instructionName` outside a `-match` read, lines opening with `#` aside.
Six of the fifteen ship in the published plugin, the structure, feeder,
reconcile-gate, run, walk and launcher tests, as "Publishing to the
marketplace" below lists them. The other nine stay in the source repository,
so an installed copy's `tests/` folder holds six files. The source
repository also holds the publish job, `.github/workflows/publish.yml`, and its
scripts and their tests under `tools/publish/`. "Publishing to the marketplace"
below covers them. The engine repo is machinery only.

A KB repo is what an operator instantiates from `template/`. It is fully
self-contained: cloning it and opening Claude Code in it brings everything the
KB needs, including the four skills and the permission allowlist. The engine is
vendored (copied) into each KB, not installed as a shared plugin, so no runtime
crosses between KBs. An engine update is a copy into each KB in turn: the
walker makes it on its first pass after the installed engine changes, and
commits it in that KB under an `Engine:` subject. The `wiki@applefeld`
plugin changes how an operator obtains the engine and how a session creates a
KB. It delivers the scripts, the four plugin skills, the `SessionStart` hook
and the template, and each KB
still receives its own copy. None of the root scripts is vendored into a KB,
so a KB's agent can run none of them.

## The KB repo layout

An instantiated KB has the three-layer content model plus its vendored
machinery:

```
<kb-name>/
  inbox/          drop zone and ingest queue; empty in a healthy repo
  sources/        immutable originals, moved here on ingest; never edited
  wiki/           the LLM-maintained interlinked markdown pages
  index.md        catalog of every wiki page, by category; read first
  log.md          append-only run digest
  CLAUDE.md       the schema: page types, conventions, workflows
  .claude/
    engine.json   the engine version this KB was copied from
    settings.json the permission allowlist
    kb-move.ps1   the only sanctioned inbox-to-sources move, by handle
    kb-commit.ps1 the only sanctioned stage/commit/push, a source by -SourceHandle
    kb-status.ps1 the read-only git, page and link reads the skills need
    kb-run.ps1    the run wrapper holding one lock per KB; granted to no agent
    feed-inbox.ps1 the repository feeder; granted to no agent
    feed.json     the feeder's sources; present only in a fed KB
    skills/wiki-ingest, wiki-lint, wiki-query, wiki-merge
  .gitignore
```

`CLAUDE.md` is the behavior-shaping heart. It defines the six page types, the
new-page-versus-edit heuristic, the linking and citation rules, the
contradiction rule, and the `index.md`/`log.md` formats. It carries three
`<!-- CUSTOMIZE -->` blocks (domain vocabulary, citation granularity, staleness
horizon) that instantiation specializes for a domain. The skills own only
sequence and invariants; the schema owns discipline.

`engine.json` holds `templateHash`, a SHA-256 over every file under the
engine's `template/.claude/`, taken as sorted relative paths with their bytes
and with each CRLF read as LF. It also holds `source`, the installed plugin's
version or the engine checkout's short commit, and `copiedAt`, the time
`new-kb.ps1` wrote it. The walker's engine update rewrites the file holding
`templateHash` alone, so two machines that update one KB to one engine write
the same bytes, and their pulls merge without a conflict and pass the
walker's engine-change stop, which lets a pulled file under `.claude/` land
only where it is byte for byte the installed engine's own or an
`engine.json` naming the installed engine's hash. The hash names
the vendored machinery only, never the schema or the content, and
`new-kb.ps1 -PrintEngineHash` prints the engine's current value to compare
against. The file sits under `.claude/`, which the agent cannot write.
`tests/Test-KbStructure.ps1 -RequireSchema` requires it.

## Creation and the wiki list

A session creates a KB through the plugin's `wiki-new` skill. The skill
gathers a name, a description and an optional remote URL, then runs
`kb-create.ps1`, which runs five steps in order, each a separate process:

1. `kb-registry.ps1 Init -Root <root>`, only where the account has no list
   yet. A relative root is resolved against the run's current location first,
   so the list always holds an absolute root. Two first runs on an account with
   no list can both reach Init, and the list's lock lets one through.
   The other reads the refusal "a wiki list already exists" as the winner's
   list, checks its root and its own name against that list, and goes on from
   step 2.
2. `new-kb.ps1`: the template copied to `<root>\<name>`, the version mark
   written, the first commit made.
3. `kb-trust.ps1`: the folder trusted, as the trust gate below describes.
4. `git remote add origin` and `git push -u origin main`, only where a remote
   was given.
5. `kb-registry.ps1 Add`: the KB listed.

Every script and git process the run starts runs inside one kill-on-close
job object, made before the list is read, so a create killed partway ends
every process it started. A job that cannot be made stops the run before
anything is read or copied. Each script waits at most 900 seconds, or the
value of `KB_ENGINE_TIMEOUT_SECONDS`. A stop the engine wait makes during
step 2 names the folder the run left, where the run found it absent or
empty and it now holds anything. Each git call at step 4 waits at most the
push bound of 300 seconds or the value of `KB_PUSH_TIMEOUT_SECONDS`.

Each step's refusal stops the run with that step's own stderr line, and a
step that succeeds passes none of its script's stderr through. A stop
after the copy names the folder for the operator to remove, and a stop from
the trust step on also names the trust entry it may have left. The skill then
fills the three `CUSTOMIZE` blocks from the description and commits
`CLAUDE.md` with git directly, since `kb-commit.ps1` refuses the schema path.
Creation registers no scheduled task. The skill ends by printing the KB's list
line and telling the operator that the account's `wiki-walk` task services the
KB once it is registered, once per account from an elevated PowerShell with
`register-walk.ps1`, as the automation runbook's "Registering the walker"
says. It says this on every creation and does not check whether the task
exists.

The wiki list is one JSON file per Windows account,
`%LOCALAPPDATA%\llm-wiki\registry.json`, holding the root folder and one entry
per KB with its name, folder, description and the time it was added.
`kb-registry.ps1` is its only writer. It checks each entry it adds, and each
description it changes, against these rules: a name of 1 to
64 ASCII letters, digits, hyphens, underscores and dots, unique ignoring case;
a folder on a local drive letter, reached through no link, outside every
listed KB, and holding every file a new KB holds except the version mark
`.claude/engine.json` and the merge skill, so a KB made before either existed
can still be listed, and the walker's engine update brings it the merge skill. A writer holds
`registry.lock`, a sibling file opened with no sharing, from its read of the
list through its move, so two writers never act on the same read. A writer
waits up to 10 seconds for the lock, and for a reader holding the list open
at its move, then refuses with "the list is held by another writer". A move
refused for access is waited on the same way, since a reader holding the list
causes one. Where no other process holds the list at 10 seconds and one more
move is refused for access, the writer names the denial and the list's path
instead. Each write
goes to a temporary file in the same folder and moves over the list, so a
killed writer leaves the previous list whole. Readers take no lock. `List`
prints one tab-separated line per KB: name, folder, the first eight
characters of its engine hash or `unknown`, and description. The list lives
in one account's profile, so it can never route a document across the
account boundary between entities.

## The skills and their shared discipline

Three skills do the work a reader asks for, a commit
subject (`Reconcile:`) recovers interrupted work, and a fourth skill,
`wiki-merge`, joins a pull that conflicts. Every operation that writes shares
one discipline.

**Ingest** (`wiki-ingest`) is the core operation, written for unattended
headless execution. It snapshots `inbox/` once at run start (files arriving
mid-run wait for the next run), and for each source in order it moves
the original to `sources/`, reads it there, writes the summary page of its document
or revises the one there is, revises the handful of wiki pages the source genuinely touches, updates `index.md`, appends
a `log.md` entry, and makes exactly one commit. A fed document that changes
upstream arrives as a new source beside its earlier revisions. The KB's own
`CLAUDE.md` says how many summary pages that document has, and the skill follows
it. Where it gives a fed document one page, the run revises that page to say
what the document says now, and the source's `log.md` entry says what changed. A
source dated earlier than the one the page names leaves the page as it is. Where
`CLAUDE.md` gives every source its own page, each revision gets a new one. Before the run
revises a page, it calls `kb-status.ps1 -What Changes`. The call prints the
words that differ from the revision before. Otherwise it says that there is no
earlier revision, that no words changed, or that the files are not text. The run takes each change to the
pages it bears on, or judges that it bears on none. A change replaces a page's
statement only where this source is dated later than every source the statement
cites, and nothing is carried where the earlier file is the later-dated one. The
run reads a date only from the header line of a fed source whose name ends in
`.md` or `.txt`. Any other source's date counts as missing, and a missing date is
never later. Where two files with such names come back as not text, the report
names the source, since a git attribute can switch the comparison off. A
long comparison comes in parts, each holding up to 24,000 characters of it. The run reads at most
ten, and its report says how many it left. The source is still committed, and no
later run reads the parts that were left. Where `index.md` is larger than one
Read call returns, the run reads it in parts down to the `## Source Summaries`
heading, and finds the place for the new summary's entry below that with short
reads. Where an interrupted run already left the summary page, it reads that whole
section first, so the page is not listed twice. It pushes once at run end, and
a KB with no remote named `origin` pushes nothing. An
empty inbox produces no commit and a clean exit. Before its snapshot the run calls `kb-move.ps1 -Rename`, which renames each inbox file or folder whose name Claude Code loads as instructions, such as `CLAUDE.md`, in place to `inbox/renamed-<name>` without reading it, so a renamed file is listed and ingested as a document in the same run. A sweep that refuses stops the whole run before anything under `inbox/` is read, and the run reports the refusal. A snapshot that still lists such a name,
one the sweep's exact list leaves, such as `CLAUDE.md.` with a trailing dot, stops the whole run
before any source is read, and the run reports the name for a person to
remove or rename.

**Lint** (`wiki-lint`) is the health pass, run by the walker once a week per KB
or by hand. It works in two parts, so that a wiki too large to read whole still
gets a finished run. First, the helper call `kb-status.ps1 -What Health` reads
every page and reports three kinds of fault: `index.md` leaves a page out, lists
one twice or names one that is gone; a page that neither `index.md` nor any other
page links, called an orphan; and a relative link that leads to no file.

Then the model reads one batch of pages, which `kb-status.ps1 -What Batch` picks.
It looks for contradictions, unsourced claims, an `index.md` entry under the wrong
category, and one-way links that need a return. A one-way link leads from one page
to another that does not link back. The batch is taken from the pages that
are due: new ones, and ones changed since a lint last read them. Pages no lint has
read go first, then the due pages read longest ago. A page whose name holds a
character the script cannot print goes last, since the model cannot open it. The
batch ends before the
first page that would bring it past 60 pages, 400 KB or 50 one-way links, and no
later page fills the room left. A page over a limit by itself is a batch alone,
and only its first 50 one-way links are listed. The rest of the due pages wait for
a later run. After the batch the model opens at most 20 pages that the batch
links, and compares those with it for contradictions alone. They do not count as
read.

Lint fixes what is mechanically unambiguous, such as a missing `index.md` entry,
and flags what needs judgment, such as a contradiction no date settles. Its report
in `log.md` gives the coverage in numbers and names the pages read. The next run
takes those names from git, from the lines `Lint:` commits added to `log.md`. The
commit's subject decides, not its writer. A line in a commit under any other
subject, or in no commit, counts for nothing. A page is due
again once a commit that the naming commit does not contain changes it, unless
that commit is itself a `Lint:` one. A merge brings a page back only where the page
differs from every parent of the merge. A commit with no parent, such as the edge
of a shallow clone, counts as changing every page it holds, whatever its subject.
Neither kind of commit can record a page as read.
Lint never writes under `sources/`. Its fixes
land in one commit, separate from any ingest commit.

Lint does not find everything. The batch holds no per-source summary page, so lint
looks for no contradiction and no unsourced claim on one. It finds a contradiction
between two pages only where one run opened both. A page that nobody changes is read
once, so a claim on it that goes out of date with time alone is not found.

**Query** (`wiki-query`) is the retrieval operation, primarily interactive. It
reads `index.md` first, opens only the relevant pages, and answers with
citations to wiki pages and through them to sources. Anything presented in the
wiki's voice must be grounded in a citable page; when the wiki is silent, the
answer says so rather than drawing on model memory. A valuable answer can be
filed back as a synthesis page, which then goes through index and
cross-reference maintenance like any page.

**Merge** (`wiki-merge`) runs only where the walker's pull conflicts. It reads
the conflicted paths through `kb-status.ps1 -What Porcelain`. Where every one
is under `wiki/` or is `index.md` or `log.md`, it joins both sides of each into
one text that keeps every claim and citation from each, under the schema's
contradiction rule where they disagree, and commits the joined files under
`Merge: join <n> pages from origin`. One page is joined another way: the summary
page of a fed document that `CLAUDE.md` gives one page. There each conflicted
passage keeps the side that describes the later-dated revision, since the other
side describes a revision that is no longer current, and a statement elsewhere on
the page that cites the other revision goes. Where the two dates are
equal or one is missing, that page is joined like any other, but keeps only
origin's `Source:` and `Earlier revisions:` lines. Where any conflicted path is elsewhere, it
joins and commits nothing, and the walker aborts the merge and records the KB
deferred.

**The commit seam.** Ingest, lint and query each begin with a reconcile front step
driven by `git status --porcelain`, because `kb-commit.ps1` stages the paths it
is given from the working tree as they stand. An interrupted run leaves dirty
files that would otherwise ride into the next run's commit under the wrong
subject. The reconcile step commits recovered edits alone first, through
`kb-commit.ps1 -Reconcile`, which reads the tree itself and names no path on
the line. An ingest run first recovers a source an interrupted commit left
staged, committing it by `-SourceHandle` with no `-Path`, since its pages are
already staged. It stops the whole run when more than one source is staged,
or when `-Reconcile` refuses on a staged path. It also stops the whole run
when `-Reconcile` refuses the whole reconcile because a recovered path names an
instruction file Claude Code loads. It then commits the other
recovered edits under a `Reconcile:` subject, and only then finishes any
untracked orphan source, whose handle it reads from
`kb-status.ps1 -What Sources`. An untracked source whose name `inbox/` still
holds, found by matching its handle against `kb-status.ps1 -What Pending`,
is no orphan: the move helper
deletes the inbox file only once its copy is whole, so the copy may be
partial. The run leaves it uncommitted and names the pair in its report for a
person to reconcile. All of this runs before the inbox is touched.
Lint and query each commit stray edits by `-Reconcile` before doing their own
work. Where a source is staged, each makes no further commit: a lint stops,
and a query answers without filing its answer. The reason is that
`-Reconcile` refuses while a source is staged, and any other commit call
takes the whole index. The next ingest commits the source, or stops for a
person where more than one is staged. The merge skill has no reconcile step: it runs on the tree a conflicting pull left mid-merge, and its one commit completes that merge.

The reconcile step reads liveness before it recovers anything. Where the tree
is dirty, the skill runs `kb-status.ps1 -What Live`, which lists each dirty path
whose file was written within the last thirty minutes, skipping `inbox/`. Any
line means another run may still be writing, so the run yields whole: it writes,
commits and pushes nothing, and reports the paths. A moved source's last-write
time is the time `kb-move.ps1` writes it, so a source in flight reads as live. A run can also
start while another is still reading, before that run's first write. So ingest
reads liveness again immediately before each source's move, and an ingest that
yields there keeps the sources it already committed and pushes nothing. Ingest
reads a source only after that move, and the deny rule `Read(./inbox/**)` makes
a source still in `inbox/` unreadable, so no page a run builds from a source
can come before that source's move and the liveness read just ahead of it. Query
reads liveness once, when it files. Lint's checks only read and record
their fixes, and a final write pass reads liveness again, then applies every fix,
appends its report and commits in one short stretch, so lint never leaves a
half-done fix on disk while it reads. Each recorded fix names the text it
replaces or the absence it fills, and the write pass drops any fix whose
condition no longer holds, so lint never overwrites a line another run changed
during its checks. A lint fix can still land beside a newer edit on the same
page. That edit can then go unread by the model. Where the lint's entry names the page,
an edit committed before the `Lint:` commit counts as read with it. An edit the
`Lint:` commit itself carried, because the file was saved and not committed when
lint staged it, makes no page due. A commit made after the `Lint:` commit, under
any other subject, does. A run outside the run lock, described below, has the
liveness read as its only guard. Two such
runs that each make their last check before the other's first write can each see
a clean tree and both write. For an ingest, that window opens after each
source's commit, since the tree is clean between sources, so a lint whose write
pass starts in that gap sees nothing to yield to. A run that writes nothing for
thirty minutes reads as finished to a run outside the lock, so its half-written
page can be recovered by that run. Every commit subject is prefixed (`Ingest:`,
`Lint:`, `Query:`, `Reconcile:`, `Merge:`, `Engine:`, `Fold:`) so each operation is
findable on its own in `git log`.

**Commits outside the wall.** The walker commits with raw git, which the agent
never holds. It makes two kinds of commit: an engine update under
`Engine: update to <hash8>`, and the merge commit of a pull git merges with no
conflict. Both are made by the walker's own process, outside any model run,
under the account's git identity and with every git hook turned off. An empty
`core.hooksPath` turns off hook files, and one `-c hook.<name>.enabled=false` for
each hook git's configuration names turns off those. The walker reads the names
once for each wiki, at the start of its visit. Where that read fails, or a name
cannot be turned off, it records that wiki's visit failed and goes on to the
next. Neither commit passes through the allow list, since no model is
running to be granted anything. A merge the model joins is committed inside the
wall instead. The `wiki-merge` skill calls `kb-commit.ps1` with no `-Push`,
which completes the merge because every conflicted path is then staged, and the
walker pushes it at the KB's last step.

**The fold.** `kb-fold.ps1` changes a KB that holds a summary page for each
revision of a fed document over to one page for each document. It runs by hand
from the engine folder, under PowerShell 7, and no allow rule grants it. With
`-Check` it changes no page, index or schema. It prints the counts, the pages a
person must write first, the source each document will be described from, and
what a fold would refuse in the ingest skill, in `index.md` and in a page with no
heading. The other form takes the new schema file, and a folder of prepared pages
where `-Check` asked for any. It works everything out before its first write. Then
it leaves one page for each document, moves each link in `wiki/`, `index.md` and
`log.md` that led to a removed page, puts the new schema in place of `CLAUDE.md`,
and makes one commit under `Fold: <n> documents, <m> pages removed`. It uses raw
git with hooks off, and never pushes.

A document needs a prepared page where its current revision has no page or more
than one. Where a document has several pages, it also needs one where the current
page reads like a note on a change, says that its source could not be read, or
links another page of the same document.

The script refuses a KB whose `.claude/skills/wiki-ingest/SKILL.md` is missing or
does not hold the words `One page for a fed document`, since the next ingest would
write a second page for each document. The `-Check` form prints that as a
`refused` line, goes on, and exits 0. Both forms hold the run lock described below,
and both refuse a held lock, a merge or a rebase in progress, and a tree that is
not clean outside `inbox/`. A refusal is one stderr line with exit 1, and
changes nothing. A failure after the first write names the command that restores
the tree. It also refuses where git's configuration names a hook that cannot be turned off by
name. The comment at the head of the script lists the other refusals. Its code
that reads links and matches revisions is copied from
`template/.claude/kb-status.ps1`, and no test holds the two equal, so a change to
one is made in both. "Changing to one page" in
[runbook_automation.md](runbook_automation.md) is the operator's procedure.

**The run lock.** An ingest, lint or merge run through the wrapper,
`pwsh -NoProfile -File .claude/kb-run.ps1 -Operation Ingest`, `Lint` or
`Merge`, holds the knowledge base's run lock for the whole run. Every model run
the walker starts goes through the wrapper, and an operator's hand run through
it takes the lock too. Without `-Claude <path>` the
wrapper runs the first `claude` on PATH, and it stops with one stderr line where
PATH holds none. The lock is a handle on `.git/kb-run.lock` that the wrapper's
own process holds open with no sharing. The file itself stays after every run,
and only the open handle is the lock. Windows releases the handle when the
wrapper's process ends, so a crashed wrapper leaves no lock behind. A second run
through the wrapper that finds the lock held prints one line on stdout, writes
nothing and exits 0. Task Scheduler records that as a successful run, and the
stdout line is the only sign it skipped. With the lock held, the wrapper reads
the Claude Code build before it starts the run. It starts `claude` with the one
fixed argument `--version`, keeps the three dotted numbers at the start of the
first line it prints, and compares them as numbers to 2.1.257, the minimum by
the vendor's page for the read block, the setting that keeps the agent's file
tools inside the KB, which "The permission and security model" below explains.
The read is
bounded at 60 seconds or the run's
budget, whichever is less. An older build is refused with one stderr line
naming the build read and the operation, for example
`kb-run: Claude Code build 2.1.256 is older than 2.1.257; the Ingest run was not started.`
A build the wrapper cannot read is refused with one stderr line opening
`kb-run: could not read the Claude Code build:` and naming why: the read
could not start, did not finish inside its bound, exited non-zero, or printed
no build. No refusal line carries text the read printed. A run that takes the
lock exits 1 on any failure the wrapper itself finds: a refusal, a bad budget,
no `claude` to start, a child that cannot start, or a child that passes its
budget. A run whose child starts and ends inside the budget exits with
its child's exit code, and the child writes straight to the wrapper's stdout
and stderr. Where `.git` under the knowledge base is not a
folder, as in a clone whose `.git` is a file, the lock cannot be taken, and the
wrapper exits 1 with one stderr line. With `-WhatIf` the wrapper takes no lock
and starts no run. It still reads the build, so an older or unreadable build
exits 1 as on a real run, and otherwise it prints the one command it would run.
No permission rule grants the wrapper, so the agent cannot start one. The
wrapper bounds the build read and its `claude` child together with a budget of
6900 seconds from the read's start, which `KB_RUN_SECONDS` replaces as a whole
number of seconds from 1 to 99999. Any other value exits 1 with one stderr line
before `claude` starts. The child waits only for what the read left of the
budget. Past the budget it stops the child's whole process tree with
`taskkill`, waiting at most ten seconds for `taskkill` itself, and exits 1. The build read and then the child run inside one Windows job object created with
kill-on-close, which the wrapper alone holds, so when the wrapper ends, however
it ends, the operating system ends every process still in the job. That covers
a process `taskkill` missed and one the child left running after a normal exit.
A process the child starts in the moment before its assignment to the job is
outside it. Where the job cannot be made or a process cannot be assigned, the
read and the run go on without it, and such a process can outlive the lock. The wrapper writes one stderr line for each such failure, and only once the child has started, so a refusal or a child that cannot start writes its own line alone. The walker in
turn starts each wrapper inside its own kill-on-close job, so ending the
walker's task ends every wrapper and its tree. The walker's pass lock,
`%LOCALAPPDATA%\llm-wiki\walk.lock`, keeps two passes from running at once.
An interactive session in the knowledge base takes no lock, and is guarded
only by the liveness read above.

**Crash behavior.** Ingest is crash-recoverable. Each
completed source is committed before the next begins, so a crash loses at most
the one in-flight source's uncommitted work. The window between a move and its
commit leaves an untracked file in `sources/` that is invisible to the next
inbox snapshot; the reconcile front step exists to find and finish exactly that
file on the next run. Because a moved source's last-write time is the time of
its write, the next run reads a
crashed run's leftovers as live until they have gone untouched for thirty
minutes, and yields until then. The first run after that window recovers them.
Lint edits pages only in its final write pass, so a lint that dies earlier
leaves no page edit on disk, and one that dies inside the pass leaves leftovers
the next run reconciles once they age past the window.

## The permission and security model

The agent inside a KB has no raw shell verb that takes a destination path and no
raw git command. `template/.claude/settings.json` is the enforcement point,
and it is load-bearing: a headless run cannot answer a permission prompt, so a
missing allow rule stalls an unattended run and a missing deny rule lets it do
damage.

**Claude Code reads these rules in a fixed order.** `settings.json` holds an
`allow` list and a `deny` list, and each rule names a tool and, in
parentheses, the paths or the command it covers. Claude Code checks the deny
rules first, then any `ask` rules, which this template has none of, then the
allow rules, and the first match decides. So no allow rule can carve an
exception out of a deny. A call that matches no
rule falls to the permission mode. `defaultMode` names the mode a session
starts in. Its value `default`, which Claude Code labels Manual, asks a person
before the first use of each tool that needs approval. `--permission-mode
default` on a `claude` command line starts that run in the same mode, whatever
the account's own setting says. A headless run, one started with `claude -p`,
has no person to ask. In that mode a call that needs approval and that no rule
allows is refused, and the run carries on without it.

A `Bash(...)` rule matches the text of a command, with `*` standing for any
text. A rule ending in `:*` is a prefix rule: `Bash(git:*)` matches `git` and
every command that starts `git` followed by a space, just as `Bash(git *)`
would. Claude Code splits a chained command at `&&`, `||`, `;`, `|`, `|&`, `&`
and line breaks. It runs the chain without asking only where every part is
allowed, and a deny rule refuses the chain where any part matches it. So a
helper call with `git push` chained after it is refused for its second part. The
ingest and lint skills therefore tell a run to make each helper call through the
Bash tool, alone in its call.
`Read`, `Glob` and `Grep` are Claude Code's own file tools, not shell
commands: `Read` opens one file, `Glob` lists the paths that match a pattern,
and `Grep` searches the contents of files. No `Bash(...)` rule covers them.
Claude Code's permissions page, https://code.claude.com/docs/en/permissions,
and its headless page, https://code.claude.com/docs/en/headless, state these
rules.

**Three vetted helpers are the agent's only git and move operations.** `kb-move.ps1` is the
only path into `sources/`: it takes the handle `kb-status.ps1 -What Pending`
prints beside an inbox file, which it resolves against the inbox at the call,
or a bare inbox file name from a person at the keyboard. It refuses a handle
matching no file or more than one, refuses a name
containing a separator or leading dash, refuses on either route a name or a
resolved leaf naming an instruction file Claude Code loads, from its copy of the list
`kb-commit.ps1` holds, never overwrites an existing source,
confirms the resolved paths stay inside the repo and clear of `.git/` and
`.claude/`. It then opens the inbox file once, through a handle that does not
follow a link, and refuses a reparse point, such as a symbolic link or a
junction, read on that handle. Every later act on the inbox file goes through
that handle, so the file it checked is the file it acts on. A move writes a
fresh `sources/<name>` copied from the handle, which the running account
owns, and then deletes the inbox entry through the handle. On a volume that
takes POSIX delete semantics, as NTFS and ReFS do, the name leaves `inbox/` as
the run ends even where another reader still holds the file. The
copy carries the file's bytes alone, so an alternate data stream, such as the
mark Windows puts on a downloaded file, does not reach `sources/`. No stamp
is set: the copy's last-write time is the time of its write. Where `sources/` already
holds the name, it compares the two files byte for byte instead, reading the
inbox side through the handle: it deletes an identical inbox copy through the
handle it compared and prints `duplicate: sources/<name>`, and it refuses a
copy of different content, which stays in `inbox/` for a person to rename.
An open, a compare, a copy or a delete that throws ends in one `kb-move:`
line, with the file left in `inbox/` and the partial or finished copy removed.
Where a copy or a delete fails and the copy cannot be removed either, the line
names both files for a person to reconcile. With `-Rename`, which takes no
handle and no name, it moves nothing: it lists `inbox/` with hidden and
system items and folders
included, keeps each item whose name is on that same list, and renames each
in place to `inbox/renamed-<name>`, clearing the hidden and system
attributes and printing `renamed: inbox/renamed-<name>` per item. It reads
no byte of any item. It refuses a kept name that ends in a dot or a space
before it builds any path from it, since Windows drops either when it
resolves a path and the rename would then act on another item. It opens
each kept item once through a handle that does not follow a link,
reads its attributes, and clears and renames it through that handle. Every
kept item is opened and checked before any is renamed and stays held until
it is renamed, so no other program can delete, move or replace it in
between. The hold does not fix the item's attributes, which another
program can still change in between, as the threat model's residual 15
states. An open that fails refuses the sweep with nothing renamed, as a
refusal by any check does, while a clear or rename that fails on a later
item leaves the earlier renames made. The ingest skill runs it once,
before its snapshot.
`kb-commit.ps1` is the only path
that commits: it accepts only
bar-delimited repo-relative paths under `sources/` or `wiki/` or exactly
`index.md`/`log.md`, a source by `-SourceHandle`, whose `Ingest:` subject it
writes from the name on disk, or `-Reconcile`, which stages the recovered pages
it reads from git status and refuses while a path outside that set is already
staged. It stages them explicitly (never a wildcard). It runs every git call
with an empty `core.hooksPath` and with each hook git's configuration names
turned off by its name, so neither a planted hook file nor a configured hook
runs in the KB's own repository. It pushes only to a remote named `origin`, only
with `-Push`. Where `origin` is a folder on this machine or on a share, a push,
the walker's included, starts git's receiving side in that repository. These
settings do not reach it, so the hook files there run, and so do the hooks
configuration names there. On the `-SourceHandle` and
`-Reconcile` routes it hands git `--literal-pathspecs`, so a name holding `[`
or `*` stages that file alone, while a plain `-Path` reaches git as a pathspec.
Its push runs under a time bound inside a kill-on-close Windows job object it
makes before staging, so a timeout ends git and every process git started in
one call. `kb-create.ps1`'s first push and every git call the feeder makes run
the same way. Each of the three sets a batch-mode ssh command only where the
account or the repository configures no ssh command of its own, and residual 9
of [threat-model.md](threat-model.md) states what the bound ends.
`kb-status.ps1` is the only
git read: it reports the working tree's porcelain status, unpushed commits, a
page's last-change date, the inbox or sources listing with a handle beside
each file, the dirty paths written within
the last thirty minutes, what a source changed, the faults in the index and the
links, or the pages the next lint reads, and writes nothing. The
allowlist grants exactly those three `pwsh -NoProfile -File` invocations and
denies all of raw git (`Bash(git:*)`), plus raw `mv`, `rm`, `cp`, `curl`,
`wget`, and `ls`. The feeder, `feed-inbox.ps1`, and the run wrapper,
`kb-run.ps1`, are two more scripts in `.claude/` that no allow rule grants, so
no agent runs either. A scheduled task or an operator's hand runs them.

**A source is compared with its earlier revision by one read.**
`kb-status.ps1 -What Changes` takes a source's handle and finds the earlier
revision itself. The feeder names a file
`<source>--<path>--<7 hexadecimal digits>.<ext>`, and the digits are the start of
the upstream file's git hash. So two files whose names differ in those digits alone
are two revisions of one document. The earlier one is the revision git added
last before the source, or last of all while the source is not committed, which
is its state when an ingest asks. A clone sets every file time alike, so the
times are not read. The read prints the removed and added words with the
unchanged words around them, long unchanged runs cut short. A carriage return with
no line feed after it, U+0085, U+2028 and U+2029 each print as the replacement
character, U+FFFD. A reader can take each for a line end, and the words after it
for a line of the comparison. An ordinary Windows line end, a carriage return and
a line feed, is left alone. `-Part` picks a part
by number. A part is kept small enough to reach the run as text. Past about 30,000
characters, Claude Code saves a headless run's output to a file outside the wiki,
as runs on builds from 2.1.337 to 2.1.354 showed, and the run must read that file
in further calls. Only names ending in `.md` or `.txt` are compared. The settings
refuse the Read tool some files by the shape of their names, such as `*.pem`, and
no such rule names either ending.

**The agent cannot edit its own guard rails.** Writes are denied under
`sources/`, `inbox/`, `.git/`, and `.claude/`. The instruction-file names
Claude Code loads, `CLAUDE.md`, `CLAUDE.local.md`, a `.claude/` folder and
`.mcp.json`, are denied at any depth under `wiki/` as well, in the letter case
the rules are written. Whether the engine refuses another spelling, such as
`claude.md`, is unobserved, and a file written under one is loaded from disk.
`kb-commit.ps1` refuses a path holding one of those names in any letter case,
or a `CLAUDE~` short name, on every route, a path git stages included. The
root `CLAUDE.md` is in neither the
allow nor the deny list, so a headless run cannot alter the schema while an
interactive session still can after a prompt. The write denies bind the Write
and Edit tools, not the shell, so `settings.json` also pins
`"defaultMode": "default"`. An interactive session in a KB therefore starts
under the allow-list wall even on an account whose own default is to bypass
permissions, and a shell write to `.claude/` prompts a human rather than
running. That effect on a bypass-default account is the design and has not
been observed on a run. Until it is observed, do not rely on it on such an
account. Start the session with `claude --permission-mode default`, which sets
the mode for that run whatever the account's setting says.

The write denies are written relative to the folder a run starts in, as
`./sources/**` and the like, so they bind inside the KB only. A write outside
the KB matches no allow rule either, so a headless run is refused it and an
interactive session asks first.

**Untrusted input is treated as data.** Ingested documents arrive from third
parties and may contain text shaped like a command or an assertion that the wiki
is wrong. The schema's untrusted-input section and its contradiction rule are
the defense: an apparent instruction is recorded as a fact about the document
and otherwise ignored, and a source that merely asserts the wiki is wrong is
recorded as an attributed claim (both values, both citations) rather than
overwriting a sourced claim. A new source overwrites in place only when it
clearly postdates or explicitly corrects the claim it replaces.

**Reads outside the KB are refused to Claude Code's file tools.** The file
tools are the tools through which the agent opens, searches and lists files:
Read, Grep, Glob and LSP, the last being the tool that asks a language server
about code. The template's `.claude/settings.json` holds
`"blockReadsOutsideWorkingDirectories": true` inside its `permissions` block,
the read block. With it, Claude Code refuses the file tools a path outside the
session's working directories. A scheduled run's working directory is the KB's
root, where the wrapper starts it. The refusal tells the agent to ask a person
to add the folder with `/add-dir` or to remove the setting, which a headless
run cannot do. Anthropic's Claude Code settings reference,
https://code.claude.com/docs/en/settings, in its entry for this setting, says
the block holds in every permission mode, lets no allow rule through, and
needs Claude Code 2.1.257 or later.

On Claude Code 2.1.322, in a KB on `D:` whose settings hold the line, runs in
the default permission mode and in `bypassPermissions`, the mode that skips
permission prompts, were refused a file elsewhere on `D:`, one nested a folder
deeper, one on `C:`, one under `%LOCALAPPDATA%`, one in the profile's root,
and one in a folder whose path opens with the KB's own path text. Each was
read with the line withheld. The `D:` file was refused too under a
parent-relative path, in upper case and with forward slashes. As a
`\\localhost\D$` share path or a `\\?\` extended path it was refused in the
block's words with the line, and without the line by Claude Code's own check
on such paths, so no run showed either spelling readable. A junction inside
the KB to an outside folder was refused with the line, and a Glob listing of
an outside folder was refused. A run in a folder not yet trusted was refused
the outside file too. A run started in the KB's `wiki\` subfolder was refused
the KB's own `index.md` by Claude Code's permission prompt, so the block's
part there is unobserved. A large tool result that Claude Code saves to a file
under `~/.claude/projects/` stays readable to the run it belongs to: scheduled
runs with the line in place read such files on builds from 2.1.337 to 2.1.354. Inside the KB, files were read
and an ingest completed with the line, as without it. Reach on a build from
2.1.257 to 2.1.321 rests on the vendor's statement.

Five reaches stay past the block, as residual 1 of the source repository's
[threat-model.md](threat-model.md), which the published plugin does not
include, lists them in full. The first is a tool other than the file tools.
The settings reference says a shell command is not refused the same way, and a
process it starts opens files with the account's rights, which is inferred. An
MCP server's tool in an interactive session, a tool an add-on server gives the
session, is taken as outside the block too, since the page names only the file
tools. That is inferred as well. The second is Claude Code's own files under
`~/.claude/`, certain of which it keeps readable: a run with the line read a
file in the installed plugin's folder and was refused a file in a folder made
there. The third is a directory added to the session, which counts as a
working directory by the vendor's page. That is one listed under
`additionalDirectories`, the setting that adds folders to every session, in
`~/.claude/settings.json` or in managed settings, the policy settings an
administrator deploys to a machine, or one a person adds with `/add-dir` or
`--add-dir`. The page says a directory added only in repository settings does
not count. Whether the KB's local settings file,
`.claude/settings.local.json`, counts as repository settings is unobserved.
The fourth is a build below 2.1.257, the block's minimum by the vendor's page,
in a session the wrapper does not check. A wrapper that holds the check refuses
to start a run on such a build, as the run lock paragraph states. It does not
check a session a person starts in the KB, a headless run started without the
wrapper, or a run in a KB whose wrapper predates the check.
What Claude Code
does with the line on such a build is unobserved: it may judge the whole
settings file invalid and
ignore it, deny rules included. The fifth is a
KB whose `.claude/` does not yet hold the line, which reads as before. To see
whether a KB holds the line, look for `"blockReadsOutsideWorkingDirectories":
true` in its `.claude/settings.json`.

With the block on, Claude Code also refused a helper call whose argument was
the name of the read-denied `inbox/` folder, before the helper started. On
2.1.322 it refused the listing call `kb-status.ps1` when its value was the
word `Inbox`, which names the read-denied `inbox/` folder on a drive that
ignores letter case. It ran the same call with the line withheld or with the
`inbox/` read deny removed. Arguments such as `wiki/site.pem`,
`inbox/report.txt` and a message naming the inbox reached the helper. Whether
a quoted argument naming an existing file under a read-denied folder is
refused is unobserved. The mechanism is inferred from those runs, not read
from Claude Code's source. So the listing's value is `Pending`, and no helper
value is named for a read-denied folder. The lint runs of four wikis
made 72 helper calls under the block, on builds from 2.1.337 to 2.1.354, and none
was refused. No merge or query run was made under it. Their helper calls take
values and argument shapes the ingest, the lint and the status calls ran, so that
they pass is inferred. The `Changes` call passed
under the block on Claude Code 2.1.354, in a run that asked for two parts and in an
ingest.

The structure test pins the line as the JSON boolean `true`. The row Outside
read probe of the source repository's `docs/verification.md`, which the
published plugin does not include, holds its reach and is re-run after each
Claude Code update.

**Known credential files are refused to the Read tool on every drive letter.**
`Read` and `Glob` are allowed unscoped, so an ingest run reads the KB's own
files without a prompt. Outside the KB, the read block refuses a file these
rules do not name. These rules are what refuses a listed name inside the KB,
and what still refuses one outside it where the block does not hold. Which of
the two refuses an outside file a rule names is unobserved. The `Grep` tool is
denied outright, because its path-scoped deny rules do not bind.
`settings.json` denies `Read` of these paths, and those denies hold whether or
not the workspace is trusted:

- Claude Code's own: `//**/.credentials.json`, `//**/.claude.json`, and
  `//**/.claude/*.json`.
- git and GitHub: `//**/.git-credentials`, `//**/.config/gh/**`, and
  `//**/GitHub CLI/**`.
- SSH and keys: `//**/.ssh/**`, `//**/*.pem`, `//**/*.pfx`, `//**/*.key`,
  `//**/id_rsa`, and `//**/id_ed25519`.
- Cloud and package tokens: `//**/.aws/**`, `//**/.npmrc`, `//**/.pypirc`,
  `//**/.docker/config.json`, `//**/.kube/config`, `//**/.netrc`, and
  `//**/_netrc`.
- .NET configuration: `//**/UserSecrets/**` and `//**/appsettings*.json`.

Claude Code turns a Windows path into a slash form before it matches a rule,
so `C:\Users\alice` is matched as `/c/Users/alice`, as the vendor's page
states. A pattern opening `//` is anchored at the root of that form, above the
drive letters. In a pattern, `**` stands for any run of folders, and after `//`
it stands for the drive letter too. So `//**/.ssh/**` matches every file under
any `.ssh` folder on any drive letter, while `//c/**/.ssh/**` would match on
`C:` alone, as the vendor's page states. A single `*` stands for part of one
name, such as `site` in `site.pem`. A pattern opening `./`, such as
`./inbox/**`, is anchored at the folder the run starts in, the KB root for
every scheduled run.

On Claude Code 2.1.322 a `Read` rule matches only files under its anchor, so
each pattern above reaches every drive letter by its anchor, inside the KB and
outside it. A later build can move that reach. Runs have observed it on two
lettered local drives, `C:` and `D:`, and on no network share or `subst`
drive. In a KB on `D:`, one decoy for each of
the 18 rules outside the .NET and `.credentials.json` rules is refused inside
the KB, elsewhere on `D:` and on `C:`, and is read once those 18 rules are
withheld. The `.credentials.json`, user-secrets and `appsettings*.json` rules
are observed refusing files inside the KB and elsewhere on `D:`, and the
user-secrets rule on `C:` too. The other two are held on `C:` by their anchor,
not by a run. No decoy sat under the account's profile, so a key in the
account's own `.ssh` folder is refused by inference from the anchor and the
`C:` result. These runs were made in a KB whose settings held no read block,
so each outside refusal is the rule's own.

A KB gets these rules when an installed engine that carries them creates it,
or when the walker's engine update copies them into its `.claude/` once the
published plugin is installed. That update waits while the KB has a live
uncommitted file or a merge in progress. Until then a KB keeps the rules it
has.

A `Read` deny does not stop every read of a file. It binds the Read tool. The
vendor's page says it also binds the file commands Claude Code recognizes in a
shell, which no run here has observed, and calls its reach to Glob best effort.
One Glob listing of one folder outside the KB, with the rules in place, named
only the file no rule matches. A deny does not bind a subprocess that opens
files itself. Inside the KB, a credential file at a path no pattern names stays
readable. Outside it, the read block refuses the file tools, within the reaches
above, and where it does not hold, any ordinary file the account can read stays
readable. The boundary between entities rests on the Windows account, so the
one-account-per-entity invariant is a hard requirement.

**Any invalid settings file is ignored wholesale.** Claude Code silently ignores
a `settings.json` that fails validation in headless mode, which would void the
entire allow and deny set with no error. A change to the allowlist is only safe
once a real denial and a real allow have both been observed, not merely once the
file parses.

## The trust gate

Claude Code ignores `permissions.allow` entirely in a workspace that has not
been trusted, and prints that warning only to stderr. A headless run in an
untrusted KB therefore prompts on every write, gets no answer, and exits having
written nothing. No CLI flag (`--settings`, `--allowedTools`, inline JSON)
overrides this while a skill is executing. Workspace trust is therefore a hard
prerequisite of automation. Trust is per Windows account and per exact path,
recorded in that account's own `~/.claude.json`, and a folder does not inherit
it from a trusted parent. The `deny` rules, by contrast, hold trusted or not.

`kb-trust.ps1` is the trust writer, and creation runs it on every new KB. It
runs `claude -p "Reply with the single word ok." --model haiku
--permission-mode default` in the KB. In an untrusted folder whose
`settings.json` holds an allow entry, Claude Code prints one stderr line
opening `Ignoring ` that names the exact key it reads, between `projects["`
and `"].hasTrustDialogAccepted`. The writer takes the key from that line and
nowhere else, refuses it unless it names this folder, and sets
`hasTrustDialogAccepted: true` under it through `System.Text.Json.Nodes`.
That keeps every other property, including the empty-named one
`ConvertFrom-Json` cannot hold. It copies the file to
`~/.claude/kb-trust-backup.json` first, writes a temporary file beside the
original and moves it over. It then runs the probe again and succeeds only
where no warning prints, and a third read must still find the key true.
Neither that warning line nor `~/.claude.json` is a documented Claude Code
interface. A release that rewords the line or moves the key leaves the writer
refusing, under the silent-probe rule below, and opening the KB in Claude
Code once and accepting the dialog stays the way through.

A silent first probe is not proof of trust on its own. Where the first probe
prints no warning, the writer reads `~/.claude.json`, once more after 200
milliseconds where the read fails. It reports the folder already trusted,
writing nothing, only where a `projects` key naming this folder holds
`hasTrustDialogAccepted: true`. A silent probe with no such entry, or with the
file absent or not readable as JSON, is a refusal. Each probe waits at most
300 seconds, and its output streams at most what remains of that, never less
than 10 seconds.

The read through the move runs under Claude Code's own lock on the file, the
folder `~/.claude.json.lock`, which the writer creates with a call that fails
where it exists and removes only where it created it. A live session takes
the same lock for each save, so neither erases the other's change. The writer
never holds the lock across a probe, since each probe is a Claude Code process
that takes it too. It waits up to 10 seconds for a held lock and then refuses,
changing nothing. A lock refused for access, as one being deleted is, takes
the same wait. A file standing at the lock's path, or a lock that fails with
any other Windows error, refuses at once with the error code in the line.
Once it holds the lock it reads its clock before the backup,
before the move and after each blocked move, and refuses at 3 seconds, well
inside the 10 second age at which Claude Code treats the lock as stale. A
refusal while it holds the lock removes the lock first, and a removal that
fails is named in the same one line.
Opening Claude Code in the KB once and accepting the dialog remains the hand
path.

## The automation model

One scheduled task per Windows account, `wiki-walk`, runs the walker,
`kb-walk.ps1`, every hour. A run of it is a pass. The pass takes the lock
`%LOCALAPPDATA%\llm-wiki\walk.lock`, so two passes never overlap, reads the
account's wiki list, and visits each listed KB in turn, starting after the KB
the last pass ended on, so a long KB cannot starve the rest. The pass writes
its state, `walk-state.json` beside the lock, after each KB it visits as well
as at its end, so a pass cut short keeps every visited KB's place, lint stamp
and deferral. For each KB it
takes seven steps: trust, engine update, pull, feed, ingest, lint and push.

- **Trust** reads the KB's entry in the running account's `~/.claude.json` and
  skips an untrusted KB, since a headless run there writes nothing.
- **Engine update** compares the `templateHash` committed in the KB's
  `.claude/engine.json` with the installed engine's, and where they differ
  copies the engine's `template/.claude/` over the KB's, keeping `feed.json`
  and any file the engine does not ship, and commits. A KB with a live uncommitted file, or a merge left in progress, is recorded `deferred` and updated on a later pass.
- **Pull** first aborts any merge left in progress, then fetches `origin` and merges `origin/main` where the KB has a remote.
  Before any merge it reads the paths the fetched `origin/main` changes
  against every merge base, one diff per base, and stops on their union.
  Git builds a merge with several bases from all of them, so a single-base
  read could miss a guard rail that one base changed and the merge rolls
  back. A history sharing no base records the pull failed. A change under
  `.claude/`, to a file named `CLAUDE.md` or `CLAUDE.local.md`
  at any depth, or to the root `.mcp.json` stops the pull with reason
  `engine change`. So does a path with a segment equal to `.claude` anywhere
  below the root, such as `wiki/.claude/skills/x/SKILL.md`, matched without
  regard to case. Claude Code loads skills from a nested `.claude/` folder,
  and the engine ships nothing below the root, so no such path is exempt.
  So does a path that is the single segment `.claude`, a file or submodule
  entry at the root, since the engine ships no such file.
  So does a path whose first segment is shaped like a
  Windows short name, such as `CLAUDE~1/`, or holding a `CLAUDE~` short name at
  any depth. Nothing lands, no model run starts, and the KB is
  stuck. The stop keeps no pass count and clears when a later pull lands:
  once a session or a person brings the KB's `HEAD` to hold the change, or
  once the two machines' engines match again. A pulled file is exempt where it
  sits at the exact path and spelling the installed engine ships under
  `.claude/` and is byte-identical to the installed engine's own, compared as
  blob ids. So is an `engine.json` naming the installed engine's hash.
  A conflict runs the merge skill, except one on `.claude/settings.json`,
  which starts no model run. A merge the skill does not finish, as where a
  conflicted path is outside what it may join, is aborted and the KB recorded
  deferred. Three deferred passes running make a KB stuck, and its merge run
  then starts at most once a day. Each merge run the walker starts is
  recorded as a `merge` step before the pull. It reads `failed` where the KB
  holds no `kb-run.ps1` or the run did not exit 0, with the wrapper's exit code
  and first error line, or the stop where the run did not finish. It reads
  `ran` where the run exited 0, and a first output line reporting the run lock
  held goes in its note rather than reading `skipped`. No `merge` step is
  recorded where no merge run started.
- **Feed** runs `feed-inbox.ps1` where the KB holds `.claude/feed.json`.
- **Ingest** runs where `inbox/` holds a file other than `.gitkeep`, hidden
  files included. After a run it records `ran`, the walker lists `inbox/`
  again.
  Where every file the run started with is still there, the step reads
  `failed`, and is listed under `failures`, with the note
  `kb-run.ps1 -Operation Ingest exited 0 and took no file from inbox/`.
  The walker's own listing counts hidden files, which the ingest's listing
  leaves out, so an inbox that holds only a hidden file reads this way. Three
  such runs in a row over the same file names hold the ingest for 24 hours
  after the last of them started. Each held pass starts no run and reads
  `failed` with the note
  `held after 3 ingest runs that took no file from inbox/`, and `walk.log`
  names when the hold ends. A held ingest reads `failed`, since the
  session-start hook prints failures and no skipped step, and a held inbox
  holds documents nobody has read. A file added to `inbox/`,
  renamed there or removed from it starts the count again and ends any hold
  on the next pass, and so does a run that takes a file. Only file names
  count, so a folder in `inbox/` changes nothing. A run that reaches no
  verdict counts nothing: one that exits non-zero, is refused for budget or
  stopped at it, finds the run lock held or defers to a live edit.
- **Lint** runs where the KB's last successful lint is absent or more than
  seven days old. It is stamped done only where the run exits 0 and a `Lint:`
  commit landed. A lint that fails, or ends with no `Lint:` commit, three times
  in a row is held for a day after its last attempt, as a stuck KB's merge run
  is held. Each held pass starts no run and reads `failed` with the note
  `held after 3 failed lints`, which the session-start hook prints. When the
  day ends one lint runs. A run that exits 0 and lands a `Lint:` commit clears
  the count, and any other run that counts as a failure holds the lint for
  another day. A single lint with no `Lint:`
  commit reads `skipped: no Lint: commit` and is not printed. A run that stops
  for a live edit ends the same way, and one such stop is no fault. It still
  counts toward the three.
  A recorded attempt time later than now holds nothing, so a bad clock or a
  hand edit cannot hold the lint for longer than a day. A lint that reaches no
  verdict counts nothing: one that the walker itself defers for a live file, that
  finds the run lock held, that is refused for budget, that is skipped after a
  failed engine update, or whose read of the KB's commits failed.
- **Push** pushes where `origin` exists and the remote lacks a commit, and
  pushes with `-u` where the branch has no upstream yet.

Before an engine update, an ingest and a lint, the walker reads `kb-status.ps1 -What Live`
and defers the step where any file is live, so a model run never starts only
to yield. A model is called only by a conflicting pull, an ingest with work or
a due lint, so an idle KB costs nothing. Each model run goes through the
wrapper, whose action is
`claude -p "Use the wiki-ingest skill." --model sonnet --permission-mode default --strict-mcp-config`,
with `wiki-lint` or `wiki-merge` in place of `wiki-ingest`. The prompt names
the skill in prose, the stable form for a headless run. The model pin is
load-bearing and fails without an error when wrong: a too-small or unpinned
model does nothing while emitting success-shaped text and exiting 0. The
walker reports such an ingest as one that took no file and records such a
lint as having made no `Lint:` commit. Nothing reports such a query. The
permission mode pin holds the run to the workspace allow list on an account
whose own default is to bypass permissions. An MCP server is a program or service that hands Claude
extra tools, a channel's reply tool among them. The MCP pin,
`--strict-mcp-config` with no `--mcp-config`, starts the run with no MCP
server, so no such tool reaches a scheduled run.

The pass holds a budget of 6900 seconds, under the task's 2-hour limit. A KB
not started before it runs out is recorded `skipped: budget`, and the next pass
starts with it. No model run starts with under 600 seconds of the budget left,
a floor `KB_WALK_MODEL_FLOOR_SECONDS` replaces, and a step that floor refuses
reads `skipped: budget` too. A conflicting merge whose model run that floor
refuses is aborted and ends the KB's visit, so nothing is fed or pushed over a
tree diverged from `origin`. The walker's git calls and the feeder keep the
general floor of 60 seconds. Every child the walker starts runs inside a kill-on-close job
the walker holds, so ending the task ends every child's tree. Each pass writes
`%LOCALAPPDATA%\llm-wiki\walk-status.json`, naming each KB, each step's
outcome, every failure and every KB still deferred, and appends a block to
`walk.log` beside it, and a line to `walk-notices.jsonl` there when a KB
becomes stuck, once a day while it stays stuck, and when it clears. The
notices file is for a reader outside the engine to pass on. The walker exits
0 after a pass whatever it recorded,
since Task Scheduler logs any exit as completion and never retries, so the
status file is the report.

`register-walk.ps1` copies the launcher, `Start-InstalledWikiWalk.ps1`, into a
folder outside the plugin cache and registers `wiki-walk` under the task folder
`\llm-wiki\<domain>.<account>\`. Where `-User` names another account, the
registrar requires `-LauncherRoot` and refuses unless that account can read
the folder. It reads the answer from the folder's access rules, or its nearest
existing ancestor's, before anything is copied or registered. The check
counts Administrators, and nine other local groups whose membership filters
the task's limited token, for deny rules alone. An allow rule for one of them
never passes it, and a deny rule for one of them still refuses. The launcher test holds that list equal to Windows' own answer. It reads the list from the registrar's text and asks `RtlIsElevatedRid`, a function `ntdll.dll` exports, about each built-in local group from S-1-5-32-544 to S-1-5-32-999 on the host running the test. A group Windows adds or drops fails the test, and the line under the failing check names the SID. The registrar does not call that function itself. Microsoft does not document it, and a registration that depended on it would stop on a Windows that dropped it. At each start
the launcher reads Claude Code's
install record for `wiki@applefeld`, copies that version's folder to
`%LOCALAPPDATA%\llm-wiki\runtime\<version>\` where no complete copy exists,
and runs the copy's walker in its own process. So a plugin update reaches the
walker at the next start with no re-registration, and the walker's engine
update carries it into each KB. The task registers with an S4U principal (no
stored password, runs whether or not the user is logged on) at the cost of no
access to Windows Credential Manager, so an HTTPS push backed by it can fail
under the task. An SSH remote with a passphrase-less key works under S4U. See
[runbook_automation.md](runbook_automation.md) for registration and the
verification checklist.

A KB whose sources live in git repositories adds the feeder.
`feed-inbox.ps1` is plain PowerShell that copies new and changed files from the
repositories `feed.json` names into `inbox/`, under names that encode the
source, the path and the blob hash, so dedupe needs no state file. It never runs
Claude and no allow rule grants it, so it holds no model permissions and the
KB's own agent cannot run it. Its configuration sits under `.claude/`, which the
agent cannot write, so an ingested document cannot widen what is fed.

The feeder's git calls start no hook in its private clones. Each call carries an
empty `core.hooksPath` and turns off by its name each hook git's configuration
names. The names are read once for each clone, after the clone exists. The
`git init` that makes a clone runs before that read, so it takes no system,
account or environment configuration and copies no template. Where the read
fails, or a name cannot be turned off, the run stops.

## The separation model

Two boundaries keep KBs apart. The **repo boundary** separates content: each KB
is its own repository with its own history and, where it has one, its own
`origin`, and the
permission model gives the agent no way to write outside the repo or push
anywhere but that KB's own remote. The **Windows account boundary** separates
entities, under the one-account invariant that
[runbook_automation.md](runbook_automation.md), "The hard invariant,
restated", states in full. Inside the account, the read block,
`permissions.blockReadsOutsideWorkingDirectories`, refuses a KB's agent the
files of other folders through Claude Code's file tools. It is a second
boundary inside the first. Five reaches stay past it, as residual 1 of the
source repository's [threat-model.md](threat-model.md), which the published
plugin does not include, lists them, among them a subprocess and a build below
Claude Code 2.1.257 in a session the run wrapper does not check, so two
entities still never share an account.

A Claude Code session in any other folder on the account sits outside every
KB's wall. Beyond creating a KB through `wiki-new`, its skills reach existing KBs
in two ways only. As a reader, its
`wiki-find` skill prints the account's list and its `wiki-search` skill reads
each listed KB's `index.md` and `wiki/` pages and cites each page it uses. As a
dropper, its `wiki-drop` skill runs `kb-drop.ps1`, which writes one file under
a listed KB's `inbox/`. The next walker pass ingests that file inside the
wall, under the same rules as any source. Through these skills the session never writes a page,
never runs git in a KB and never opens `sources/`. Those limits are the skills'
procedure, and no permission rule enforces them. A session that a person has
change a KB over is outside them: it reads `sources/` to write the prepared pages,
and `kb-fold.ps1` rewrites pages and commits. Residual 11 of the source
repository's `docs/threat-model.md`, which the published plugin does not
include, names what that leaves open.

On an account with a list, the `SessionStart` hook gives the same session the
walker's last status. It prints each listed KB, then each KB still deferred with its
reason, conflicted paths, pass count and stuck mark where recorded, each
failed step, each untrusted or skipped KB and the walker's own note, from
`%LOCALAPPDATA%\llm-wiki\walk-status.json`. It closes by asking the session
to raise those lines, so the operator can hear about a stuck KB from
whatever session they open.

## Data flow, end to end

A file is dropped into a KB's `inbox/`. The next pass finds the inbox holding
it and starts an ingest, which snapshots the inbox, moves the file into
`sources/` through `kb-move.ps1`, writes or revises its summary page and revises the wiki
pages it bears on, updates `index.md` and `log.md`, and commits that source's
work through `kb-commit.ps1`, pushing once at run end to `origin`. The wiki, `index.md`, and `git log` are the durable
record a human reads; `sources/` is the immutable evidence behind every cited
claim. A weekly lint checks the index and the links over the whole wiki and reads
its new and changed pages in batches, and an interactive query reads it back with citations. Dropping the file is the entire
hand-off; everything after it is automated and reviewable as a git history.

## Publishing to the marketplace

The engine reaches installers through one GitHub Actions job in the source
repository. The job replaces the `plugins/wiki/` folder of the public
marketplace repository, `SApplefeld/plugins`, with an allowlisted snapshot of
this repository. The marketplace's `wiki` entry points at that folder, so
`claude plugin install wiki@applefeld` installs whatever the last green run
published. The manifest, `.claude-plugin/plugin.json`, carries a name and a
description and no version, so installs follow the published commit.

The job, `.github/workflows/publish.yml`, runs on each push to `main` and on
a manual run, under the repository's `publish` environment. A manual run may
name any branch or tag. Its steps run in this order,
and each failure stops the run before the next step:

1. **On-main check.** `tools/publish/on-main.mjs` runs
   `git merge-base --is-ancestor` on the commit against
   `refs/remotes/origin/main`. It exits 0 where the commit is `main`'s tip or
   any ancestor of it, 1 where it is not, and 2 where git cannot answer, so a
   `main` that was never fetched reads as a failure. A `--sha` that is not a
   full 40-character lowercase id is a usage error, exit 2. The full ref name
   is the default because a tag named `origin/main` would otherwise shadow the
   branch. An older commit of `main` passes, so a manual run on a branch or
   tag at that commit publishes an older snapshot. The check runs from the commit's own workflow, so it
   stops a manual run on a branch `main` never reached and not someone who
   edits the workflow on that branch.
2. **Assemble.** `tools/publish/assemble.mjs` resolves
   `tools/publish/allowlist.txt` through `git ls-files` and copies each file
   under a temporary folder at its own path. A glob may not resolve under
   `docs/`, `kaizen/`, `.kit/`, `test/` or `tools/`, or to a file named
   `*.test.*`. A literal line must name exactly one tracked file, and it may
   not name a plan, the archive, the backlog, a kaizen note, a scratch file or
   a `*.test.*` file. A literal line is the only way a document under `docs/`
   ships. A refused run copies nothing.
3. **Word gate.** `tools/publish/leak-gate.mjs` fails where a word from a list
   held in the `publish` environment appears in any file line or path of the
   snapshot, after case, punctuation and accent folding. It also fails on a
   file it cannot read as text. It prints paths and line numbers and never
   the word.
4. **Replace and count.** The job clones the public repository over a deploy
   key held in the `publish` environment, against pinned GitHub host keys. It
   replaces `plugins/wiki/` with the snapshot and stages it. It fails where the
   clone tracks a different number of files under `plugins/wiki/` than the
   snapshot holds, which catches a file the public repository's ignore rules
   would drop.
5. **Commit and push.** The job commits once as `github-actions[bot]`, naming
   the source commit's short id. A rejected push is rebased
   once and pushed again. Where the public folder already matches, the run
   makes no commit and says so.

The allowlist ships the manifest, the README, the license, the ignore file,
the ten scripts at the repository root, the whole `template/` tree, the `skills/` tree
holding the four plugin skills, the `hooks/` tree, six tests (`tests/Test-KbStructure.ps1`,
`tests/Test-FeedInbox.ps1`, `tests/Test-ReconcileGate.ps1`,
`tests/Test-KbRun.ps1`, `tests/Test-KbWalk.ps1` and
`tests/Test-WalkLauncher.ps1`), and three documents: this one, [instantiation.md](instantiation.md) and
[runbook_automation.md](runbook_automation.md). The workflow and
`tools/publish/` stay in the source repository, so an installed copy holds
neither. `node --test tools/publish/*.test.mjs` runs the publish scripts'
tests. The engine [README](../README.md), "How a release is cut", is the
operator's procedure.

## Operating and extending

To stand up a KB, see [instantiation.md](instantiation.md). To schedule and
verify it, see [runbook_automation.md](runbook_automation.md). To verify a KB's
structure and its permission allowlist at any time, from the engine checkout or
the installed plugin folder:

```
pwsh -NoProfile -File tests/Test-KbStructure.ps1 -Path <kb> -RequireSchema -RequireSkills
```

When extending the engine, the invariants above are the ones a change must
preserve: the three helpers stay the agent's only git and move operations, the deny wall
stays intact, ingest, lint and query each keep their reconcile front step, and no
change may make a headless run depend on answering a prompt.
