# Automating a knowledge base

This is the operator's runbook for putting an account's knowledge bases (KBs)
on a schedule, so each one ingests dropped files and maintains itself with no
one present. It picks up where [instantiation.md](instantiation.md) leaves
off: that document creates, trusts and lists a KB, and this one registers the
one scheduled task that services every listed KB and proves it works. Read it
in order, and do not skip the verification checklist. Two failure modes here
produce a run that looks fine and does nothing, and the checklist catches them
before they cost a silent week. For the design behind the permission model,
the trust gate and the model pin, see [architecture.md](architecture.md).

## What a pass does

One scheduled task per Windows account, `wiki-walk`, runs the walker,
`kb-walk.ps1`, once an hour. A run of it is a pass. The pass reads the
account's wiki list, `%LOCALAPPDATA%\llm-wiki\registry.json`, and visits each
listed KB in turn, one at a time. For each KB it takes these steps in order:

1. **Trust.** It checks that the KB's folder is trusted for Claude Code on
   this account. An untrusted KB is recorded `untrusted` and skipped, since a
   headless run there writes nothing.
2. **Engine update.** Where the engine hash in the `.claude/engine.json`
   committed at the KB's HEAD differs from the installed engine's, it copies
   the new files over `.claude/`, keeping the KB's own `feed.json` and any
   file the engine does not ship, and commits them under the subject
   `Engine: update to <hash8>`, `<hash8>` being the first eight characters of
   the installed engine's hash. Where an uncommitted file in the KB outside `inbox/` was written in the last thirty minutes, or a merge is left in progress, it copies nothing, records the step `deferred`, and tries again next pass.
3. **Pull.** Where the KB has a remote named `origin`, it fetches and merges
   `origin/main`. A merge that conflicts runs the `wiki-merge` skill, which
   joins both sides of each conflicted wiki page. "Conflicting pulls"
   below says what happens when it cannot.
4. **Feed.** Where the KB has `.claude/feed.json`, it runs the repository
   feeder, which copies new files from the configured repositories into
   `inbox/`.
5. **Ingest.** Where `inbox/` holds a file other than `.gitkeep`, it runs the
   `wiki-ingest` skill. A run that exits 0 and leaves every file it started
   with in `inbox/` reads
   `failed: kb-run.ps1 -Operation Ingest exited 0 and took no file from inbox/`.
   After three such runs in a row over the same file names, the ingest is
   held for 24 hours from the start of the last of them. Each held pass starts
   no run and reads
   `failed: held after 3 ingest runs that took no file from inbox/`.
   `walk.log` names when the hold ends. A file added to `inbox/`, renamed
   there or removed from it starts the count again and ends any hold on the
   next pass. Only file names count, so a folder added to or removed from
   `inbox/` ends no hold. A run that reaches no verdict counts nothing: one
   that exits non-zero, is refused for budget or stopped at it, finds the run
   lock held or defers to a live edit. "Run locks" below says what the last
   two are.
6. **Lint.** Where the KB's last successful lint is absent or more than seven
   days old, it runs the `wiki-lint` skill. A lint that fails, or makes no
   `Lint:` commit, on three attempts in a row is held for a day after the last
   one. Each held pass starts no run and reads `failed` with the note
   `held after 3 failed lints`. A session prints it at its start as
   `Failed: <KB> at lint: held after 3 failed lints`, and `walk.log` names
   when the hold ends. One lint then runs. If it fails, or makes no `Lint:`
   commit, the hold runs another day.
7. **Push.** Where `origin` exists, it pushes any commit the remote lacks.

A model is called only by a conflicting pull, an ingest with a file waiting,
or a lint that is due. A KB with an empty inbox, a lint done this week and
nothing to merge costs no model call, so an hourly pass over an idle account
spends nothing on Claude.

Every model run goes through the KB's own wrapper, `.claude/kb-run.ps1`,
which runs one command in the KB folder:

```
claude -p "Use the wiki-ingest skill." --model sonnet --permission-mode default --strict-mcp-config
```

with `wiki-lint` or `wiki-merge` in place of `wiki-ingest` for the other two.
The last flag, with no `--mcp-config`, starts the run with no MCP server, so a
channel's reply tool never reaches a scheduled run. An MCP server is a program
or service that hands Claude extra tools.
The ingest moves each original from `inbox/` into `sources/`, writes the summary
page of its document or revises the one there is, revises the wiki pages the source bears on, updates `index.md` and
`log.md`, and commits. Lint finds orphan pages, broken links, missing
cross-references, contradictions and unsourced claims, fixes what it can, and
commits under a `Lint:` subject. A lint that finishes always adds an entry to
`log.md` and makes that commit, even where it found nothing to fix.

A helper script checks the index, the links and the orphan pages over the whole
wiki in each run. The model reads a bounded batch of the pages that are new or changed.
So a large wiki takes many weekly runs to read once. Each lint entry in `log.md`
says how far it has got, in lines such as these. The second is cut short here to
three of its 40 pages:

```
Coverage: due 240, read 40, carried 200; one-way links judged 12, fixed 9; pages 2600, missing 0, dead 0, duplicate 0, orphan 0, broken 1, one-way 500
Pages read: wiki/acme-corp.md | wiki/jane-doe.md | wiki/pricing-model.md
Linked pages compared: 20, left 35
```

- `due` is how many pages were new or changed since a lint last read them, before
  this run. It never counts a per-source summary page, one whose name ends in
  `-summary.md`, since the model does not read those.
- `read` is how many of the due pages this run read, and `carried` is how many wait
  for a later run.
- A one-way link leads from one page to another that does not link back. It is a
  fault only where the link describes a relationship. `judged` is how many the run
  looked at, and `fixed` is how many return links it added.
- The numbers from `pages` on are the script's, over the whole wiki, before this
  run's fixes. `pages` counts every page, summaries included. `missing` pages have
  no entry in `index.md`, `dead` entries name a page that is gone, and `duplicate`
  pages have more than one entry. `orphan` pages are linked by neither `index.md`
  nor another page, and `broken` links lead to nothing inside the KB's folder.
  `one-way` is every one-way link between two pages that are not per-source
  summaries, which is no count of faults. The entry lists below these lines
  what was fixed and what is left for a person.
- `Pages read:` names the pages. The next run takes them from the `Lint:` commit, so
  editing the line later changes nothing.
- `Linked pages compared:` is how many pages outside the batch the run also read to
  their end, to look for contradictions with it. The model notes each linked page
  about whose subject a batch page states a fact, and opens at most 20 of them.
  `left` is how many it noted and did not compare.

Read `carried` from week to week. At 0, the run left no due page unread. Lint has
then read every page but the per-source summaries, and read each again after a
change. Two kinds of change it does not read again: one a `Lint:` commit made or
carried, and one committed to a page while a lint was reading it. A count that falls
means lint is catching up. One that grows means that the wiki changes faster than
one run a week reads it, or, where `read` stays far below what earlier runs read,
that runs may be stopping early. One low `read` is no fault. A batch ends before the
first page that would take it past a limit on size or on one-way links, so it can
hold a single page. A `carried` that stays at the same small number can be a page
whose file name holds a control or format character. The model cannot open such a
page, so it stays due until a person renames it, and the entry names it.

To read a further batch at once, run the lint by hand as the owning account, from
the KB folder:

```
pwsh -NoProfile -File ./.claude/kb-run.ps1 -Operation Lint
```

A hand run neither ends a hold nor moves the date of the next weekly lint. An entry
that says `health check refused` or `due unknown` means the helper script failed at
the whole-wiki check or at picking the batch, and the entry holds its reason. Where
both failed, or the whole-wiki check failed and no page is due, the run checked
nothing and makes no commit, and the pass reads `skipped: no Lint: commit`. An entry with no
`Coverage:` line was written by an engine from before the batches.

A plugin update reaches every KB on the next pass. The task runs a launcher
from a folder outside the plugin cache, and the launcher finds the installed
plugin's current version at each start, so the walker is always the installed
one. The walker's engine update then brings each KB's vendored files up to
that version.

## Prerequisites, per Windows account

Every KB is owned by exactly one Windows account, as the hard invariant at the
end of this runbook states. Everything below must be true under that account,
not merely under yours:

- **Claude Code installed and logged in under that account.** Each account
  carries its own Claude login and subscription. A headless run uses that
  account's login, so a walker registered for an account with no Claude login
  services nothing.
- **`pwsh` (PowerShell 7) and `claude` on that account's PATH.** The task runs
  the launcher with `pwsh`, the skills run the KB's helper scripts with
  `pwsh`, and the launcher hands the walker the `claude` it finds on PATH.
  An S4U task sees the account's own PATH entries as well as the machine's,
  so a `claude` installed for that account alone is found.
- **Git configured with that account's own identity.** Every commit the walker
  makes uses `git config user.email`, and an update or merge with no identity
  is recorded `failed: git identity unset`.
- **Each KB listed and trusted under that account.** A KB made with the
  `wiki-new` skill is both, since `kb-create.ps1` runs `kb-trust.ps1` and
  `kb-registry.ps1 Add`. A KB made by hand takes both steps from
  [instantiation.md](instantiation.md). Trust is per Windows account and per
  exact folder, and it lives in that account's own `~/.claude.json`. The next
  section says why it matters most.
- **A remote over SSH, where the KB has one.** A remote is optional. A KB with
  no `origin` is serviced all the same, with no pull and no push. Where a KB
  has one, the S4U passage below explains why it should be SSH with a key
  file.

## Two silent failure modes

Each of these produces a run that exits cleanly, prints success-shaped text,
and changes nothing. A green exit code catches neither, and the verification
checklist catches both. A scheduled pass skips a KB it reads as untrusted and
records it `untrusted`, as the first mode below says. Where a pass does run an
ingest over a file in `inbox/` and the run moves nothing, for either cause,
the walker reports an ingest that took no file, as step 5 of "What a pass
does" says. A lint that does nothing reads `skipped: no Lint: commit`, which
the session-start hook does not print. After three in a row the lint is held
and reads `failed`, which the hook does print. Nothing reports a query that
does nothing.

### 1. An untrusted workspace

Claude Code ignores `permissions.allow` entirely in a workspace that has not
been trusted. Headless, that means it prompts on every write, gets no answer
because no one is watching, and exits having written nothing. The warning goes
only to stderr. No command-line flag overrides this while a skill is
executing: `--settings`, `--allowedTools` and inline JSON each supply a working
allow list for a direct prompt, but each is ignored under skill execution. The
`deny` rules hold whether or not the workspace is trusted, so trust changes
only what a run may do, never what it is forbidden.

The walker's first step guards against it. It reads trust for each KB from the
running account's `~/.claude.json` and skips an untrusted KB, recording it
`untrusted` in the pass's status file. So an untrusted KB is never a silent
no-op: it is named in every pass until it is trusted. Trust it with
`pwsh -NoProfile -File <engine>\kb-trust.ps1 -Path <kb>` as the owning
account, where `<engine>` is the engine checkout or the installed plugin
folder the README's install paragraph names. Opening Claude Code interactively
in the KB once as that account and accepting the dialog works too.

### 2. An unpinned or too-small model

A model too small for the ingest skill moves nothing and commits nothing while
emitting success-shaped text. An unpinned headless run inherits the harness
default, whatever that is. The wrapper pins `--model sonnet` on every run. A
hand-run check must run the wrapper's exact command, flags included, or it
tests a different thing than the pass runs.

## Registering the walker

Register once per account, from an **elevated** PowerShell (Run as
administrator), logged in as the account that owns the KBs. Registering a
task with an S4U principal requires elevation, and without it the registrar
refuses with a one-line reason. The usual route is the owning account
elevating; the task still runs with a limited token, so a scheduled run holds
no administrator rights.

Where the owning account cannot elevate, an administrator registers for it
with `-LauncherRoot` naming a folder that account can read, which the
registrar verifies, as described below. A standard account cannot elevate as
itself: choosing Run as administrator asks for an administrator's name and
password, and the window that opens runs as that administrator, not as the
owning account. Run `whoami` in the elevated window to see which account it
is. Where it prints an account other than the owner, give `-User` the owning
account, such as `.\kbuser` for a local account, since `-User` defaults to
the account running the script. Give `-LauncherRoot` a folder that account
can read as well, since the default launcher folder sits under the
registering account's profile. The registrar refuses unless `pwsh` and
`claude` are both on the administrator's own PATH, as the checks below say. It
only checks that `claude` is there. The task's runs use the owning account's
own Claude Code, which must still be installed and logged in under that
account, as
instantiation.md's Prerequisites say. Where the administrator has no Claude
Code of their own, add the owning account's `.local\bin` folder to the
elevated window's PATH for this one run, such as
`$env:Path += ';C:\Users\kbuser\.local\bin'`. The owning account can write
that folder, so run nothing else in that window and close it after the
registration. The task runs the `pwsh` the registrar finds. That copy must be
one the owning account can run and only Administrators and SYSTEM can write,
such as a PowerShell 7 installed under `C:\Program Files`.

Run the registrar from a copy that only Administrators and SYSTEM can write,
such as an engine checkout in such a folder or the administrator's own
installed plugin folder, whose path instantiation.md gives under "Step 1:
create the repo". Never run it from a folder under the owning account's
profile. The registrar loads a file from its own folder, so whatever that
account can write would run with administrator rights. Look first
with `-WhatIf`, which prints the definition and registers nothing:

```
pwsh -NoProfile -File ./register-walk.ps1 -User '.\kbuser' -WhatIf
```

Then register:

```
pwsh -NoProfile -File ./register-walk.ps1 -User '.\kbuser'
```

`-User` defaults to the account running the script. `.\kbuser` is read as
this computer's account named `kbuser`. The registrar does two things:

- It copies `Start-InstalledWikiWalk.ps1` and `installed-plugin-functions.ps1`
  into the launcher root, `%LOCALAPPDATA%\llm-wiki\launcher` by default.
  `-LauncherRoot` names another folder, and the registrar refuses one inside
  the plugin cache, which a plugin update replaces. Where `-User` names
  another account, `-LauncherRoot` is required, and the registrar checks that
  the account can read it before anything is copied or registered, under
  `-WhatIf` too: an allow rule must grant ReadAndExecute to the account, to
  Everyone, to Authenticated Users or to a local group the account is a
  direct member of. On an existing folder the rule must be inheritable by
  files, so the copied launcher inherits it. On the nearest existing
  ancestor, read where the folder does not exist yet, it must be inheritable
  by folders and files and must not carry NoPropagateInherit, which stops it
  at the ancestor's direct children. No deny rule for any of those that reaches the
  launcher may remove a read right. Administrators, Power Users, Account
  Operators, Server Operators, Print Operators, Backup Operators, RAS
  Servers, Pre-Windows 2000 Compatible Access, Network Configuration
  Operators and Cryptographic Operators count for deny rules alone, so an
  allow rule for one of them never passes the check. A limited token holds
  Administrators for deny only, and membership in the other nine produces a
  filtered token. The rule holds
  even where Windows gives the task an unfiltered token, such as with User
  Account Control off, so it can refuse a folder the task could read. A
  refusal marks each such group the account belongs to. Where an allow rule
  for one of them would otherwise have passed, the refusal names that group
  as not counted. The remedy is a grant to the account by name. A nested group, a domain group
  and a local group whose members cannot be listed are not consulted, and a
  refusal names the identities that were and any group skipped. The
  registrar checks only the read, so name a folder no other account owns, and
  only that account, SYSTEM and Administrators can write: whoever can write
  the launcher runs code as the account every hour. The folders above it
  count too, so choose one where they pass the test for the folders above a KB in
  [instantiation.md](instantiation.md), "A hard invariant: one Windows account
  per entity": an account that can rename one of them can put a launcher of
  its own at that path.
- It registers `wiki-walk` under the task folder
  `\llm-wiki\<domain>.<account>\`, whose `<domain>` the verification
  checklist below defines, so each account's task is its own and one
  account's registration never replaces another's. The task's action runs the
  launcher with `pwsh`. Its trigger starts at the next five past the hour and
  repeats hourly. It runs as `-User` with the S4U logon at the Limited run
  level, starts a missed run when the machine is next available, and is ended
  at 2 hours.

The registrar refuses where `pwsh` or `claude` is not on the PATH of the
account running it. It warns where `-User` names another account, since both
were found on the registering account's PATH and the task runs as `-User`.
The default launcher root is the registering account's own `%LOCALAPPDATA%`,
which another account cannot read, so for another account the registrar
requires `-LauncherRoot` and refuses to register until that account can read
it. Register as the owning account where it can elevate, and for it, under a
folder it can read, where it cannot.

To remove the task, run the same command with `-Remove`, which unregisters
only the `-User` account's `wiki-walk`:

```
pwsh -NoProfile -File ./register-walk.ps1 -User '.\kbuser' -Remove
```

A KB serviced by the older per-KB tasks, named `wiki-ingest-<kb folder>`,
`wiki-lint-<kb folder>` and `wiki-feed-<kb folder>`, should have those tasks
unregistered in Task Scheduler before `wiki-walk` is registered, so no run
reaches the KB outside the walker.

### S4U and the push path

The task registers with an S4U (Service For User) principal. It runs whether
or not the user is logged on and needs no stored password. An S4U run cannot
read the account's DPAPI-protected secrets, the store behind Windows
Credential Manager. A `git push` over HTTPS that relies on Credential Manager
can therefore fail from inside the task, even though it succeeds when you run
it by hand while logged on. The verification checklist tests the push path
end to end for this reason.

If the scheduled push fails while a hand-run push succeeds, switch the remote
to SSH with a passphrase-less key, such as a deploy key scoped to that one
repository. A file-based SSH key needs no interactive credential and works
under S4U. `register-walk.ps1` registers S4U only and has no stored-password
option.

## The verification checklist

Run every step, in order, as the owning
account. Each step names the command and the exact observable that proves it.
A registered task is not a working task until this passes. The examples use
the account `kbuser`, and `<kb>` stands for the KB's folder. `<domain>` in a
task folder is the first part of the account's name. For a local account,
given as `.\kbuser` or `COMPUTER\kbuser`, it is the computer name. For a
domain account, given as `DOMAIN\kbuser`, it is the domain's name. A name
given with no first part takes the domain of the session that registers it.

**1. The task exists and runs as the intended account.**

```
$task = Get-ScheduledTask -TaskPath '\llm-wiki\*' -TaskName wiki-walk
$task.TaskPath
$task.Principal
```

Observable: one task, under `\llm-wiki\<domain>.kbuser\`, and `LogonType` is
`S4U`. For a local account, `UserId` reads the owning account's bare name,
`kbuser`, with no machine prefix. The registrar registers `.\kbuser` as
`COMPUTERNAME\kbuser`, and Task Scheduler reads a local account back by its
bare name.

**2. The walker sees the account's KBs.** From the engine checkout or the
installed plugin folder:

```
pwsh -NoProfile -File ./kb-walk.ps1 -WhatIf
```

Observable: one line per listed KB, in the order the next pass visits them.
`-WhatIf` reads the list, and the walker's state file for the order. Each
pass rewrites that file after every KB it visits, so a pass the task stops
partway still starts the next pass after the last KB it visited. It
takes no lock and writes nothing. A KB missing here is missing from the list, and `kb-registry.ps1
List` shows what the list holds.

**3. A pass runs from the scheduler and names every KB.** Start the task and
wait for it to finish. It has finished when
`(Get-ScheduledTask -TaskPath '\llm-wiki\<domain>.kbuser\' -TaskName wiki-walk).State`
reads `Ready` again:

```
Start-ScheduledTask -TaskPath '\llm-wiki\<domain>.kbuser\' -TaskName wiki-walk
```

Then read the pass's status file:

```
Get-Content "$env:LOCALAPPDATA\llm-wiki\walk-status.json"
```

Observable: `finishedAt` is set and later than when you started the task.
`wikis` holds one entry per listed KB. Each trusted KB reads `result`
`visited`, with its steps under `steps`. No KB reads `untrusted`, and
`failures` is empty. An `untrusted` KB is failure mode 1, named. Where it
lists an entry, look for its note in the troubleshooting table.

**4. Trust is real: the allow list is in force.** Read the launcher's capture
of the pass's error output:

```
Select-String -Path "$env:LOCALAPPDATA\llm-wiki\walk-output.err.log" -Pattern 'Ignoring .* permissions'
```

Observable: no match. A match, whose current wording reads "Ignoring N
permissions.allow entries ... this workspace has not been trusted", means a
model run found its workspace untrusted and every write was silently refused.
Match on `Ignoring .* permissions` rather than a sentence, so a reworded
warning still trips it. This check reads stderr for a warning that may change,
so treat step 5's canary as the decisive proof: a write that lands cannot
happen in an untrusted workspace.

**5. A canary file goes from inbox to pushed commit.** Drop a small readable
file into the KB's `inbox/`, start the task again as in step 3, and wait for
the pass to finish:

```
Copy-Item some-note.txt <kb>\inbox\canary.txt
Start-ScheduledTask -TaskPath '\llm-wiki\<domain>.kbuser\' -TaskName wiki-walk
```

Then confirm every one of these from a shell in the KB's folder:

```
Test-Path .\sources\canary.txt                 # True: the original moved in
Get-ChildItem .\wiki\*canary*summary.md        # the summary page exists
Select-String -Path .\index.md -Pattern canary # index.md names it
Select-String -Path .\log.md   -Pattern canary # log.md has the entry
git log --oneline -1                            # subject begins "Ingest:"
git log origin/main..HEAD --oneline             # empty: the commit reached origin
```

Observable: `canary.txt` is in `sources/` and gone from `inbox/`, a summary
page exists in `wiki/`, `index.md` and `log.md` both name it, and the newest
commit's subject begins `Ingest:`. The KB's entry in `walk-status.json` reads
ingest `ran`. Where the KB has `origin`, `git log origin/main..HEAD` is empty,
which proves the commit reached the remote rather than stranding locally. If
it lists a commit, the push failed, as the S4U passage above describes.

A canary that lands also proves the run met no permission prompt. A headless
run has no dialog to see, so the artifact is the tell. A prompted run leaves
the file unwritten, and the summary page and the commit would not exist.

**6. The task fires on its own schedule.** After a scheduled hour has passed
without you starting it:

```
Get-ScheduledTaskInfo -TaskPath '\llm-wiki\<domain>.kbuser\' -TaskName wiki-walk | Select-Object LastRunTime, LastTaskResult, NextRunTime
```

Observable: `LastRunTime` advances to a time you did not trigger, and
`NextRunTime` is set. `LastTaskResult` of 0 means the pass ran to its end, but
0 alone proves nothing about any KB. The walker exits 0 after every pass
whatever it recorded, because Task Scheduler logs any exit as completion and
never retries. The status file is the report, so read its `startedAt` too. A
non-zero result means the launcher or the walker refused, and the next section
says where the reason is.

## Reading an unattended pass

A scheduled task has no console you watch. Everything a pass did is in files
under `%LOCALAPPDATA%\llm-wiki\` for the owning account:

| File | What it holds | When to read it |
| --- | --- | --- |
| `walk-status.json` | The last pass whole: when it started and finished, the engine hash, one entry per KB with its result and each step's outcome and note, every KB still deferred and every failed step | First, after any pass |
| `walk-state.json` | The walker's memory between passes: the KB the last pass ended on, and per KB its last lint stamp, its count of failed lints and the last failed attempt's time, its count of ingest runs in a row that took no file from `inbox/`, the last such run's start time and a digest of the inbox file names that run started with, any standing deferral and its notice fields. Rewritten after each KB a pass visits and at the pass's end | To see where the next pass starts, or why a lint or an ingest reads held |
| `walk.log` | One block per pass, a line per step with its seconds, or two where a later check replaces the step's record, kept across passes and rotated to `walk.log.1` at 5 MB | To see a KB's history over several passes |
| `walk-notices.jsonl` | One JSON line per notice: in the pass that makes a KB stuck, once a day while it stays stuck, and in the pass that clears it. Each line has `id`, `text`, `source` and `at`. A stuck or still-stuck line adds `paths`, the first 10 conflicted paths or paths an engine-change stop refused. The file is kept across passes and rotated to `walk-notices.jsonl.1` at 1 MB | When a reader of the file, such as a script of your own that watches it, reports a stuck KB, or to see which notices a pass wrote |
| `walk-output.log`, `walk-output.err.log` | The walker's console output and that of the feeds, ingests, lints and merges it ran, overwritten at each pass | To read what a model run or the feeder printed |
| `walk-launcher.log` | One line per launcher refusal, a `WARN` line where `claude` is off PATH or an old snapshot cannot be removed, and an `ERROR` line naming the exit code and the last error line whenever the walker exits non-zero | When `LastTaskResult` is not 0 |

In `walk-status.json`, each KB's `result` is one of `visited`, `untrusted`,
`deferred` or `skipped: budget`. Each step's `outcome` is one of `ran`,
`skipped`, `failed` or `deferred`, with a note saying why. An idle KB reads
`skipped` with the note `inbox empty` for ingest and `not due` for lint. An
ingest whose run exits 0 and takes no file from `inbox/` reads `failed`, not
`ran`. `walk.log` shows such an ingest on two lines in that pass, `ran` and
then `failed`, as it shows a lint with no `Lint:` commit as `ran` and then
`skipped`. The later line is the step's outcome. A step whose outcome is
`failed` also appears under `failures`, and the walker goes on to the next
step or KB as that step allows. Each merge run the walker
starts on a conflicting pull is recorded as a step of its own, `merge`, before
the `pull` step. It reads `failed` where the KB holds no `kb-run.ps1`, the run
did not finish in the budget, or the wrapper exited non-zero, with the
wrapper's exit code and first error line, or the stop where the run did not
finish. Where the KB holds no `kb-run.ps1`, the note's exit code is empty and
its error line says the wiki has no `.claude/kb-run.ps1`. It reads `ran` where
the wrapper exited 0. A `ran`
note says where the run's first output line reported the run lock held or a
leftover process was ended. A pass that starts no merge run records no `merge`
step. The walker exits 1 only
where it could not read the list, take its lock or write the status file, or where `KB_WALK_SECONDS` or `KB_WALK_MODEL_FLOOR_SECONDS` holds a value it refuses or `LOCALAPPDATA` is unset.

A pass holds a budget of 6900 seconds, under the task's 2-hour limit. A KB not
started before the budget runs out reads `skipped: budget`, and the next pass
starts with it. So a long ingest on one KB delays the rest by a pass at most,
and never starves them. `KB_WALK_SECONDS` replaces the budget, as a whole number of seconds from 1 to 99999. Any other value stops the walker with exit 1 before it reads the list. No model run, an ingest, a lint or a merge, starts with under 600 seconds of the budget left: the step reads `skipped: budget` and runs on the KB's next visit. A conflicting pull whose merge run that floor refuses is aborted and ends the KB's visit, so nothing is fed or pushed over it, and it counts no pass toward stuck. `KB_WALK_MODEL_FLOOR_SECONDS` replaces that floor in the same form, and any other value stops the walker the same way.

Inside the KB, two durable records remain:

- **`log.md`.** Every ingest that did work and every lint that finishes appends one
  dated heading with a bullet per source or fix.
- **`git log`.** Every ingested source is one commit whose subject begins
  `Ingest:`, every completed lint one `Lint:` commit, every engine update one
  `Engine:` commit, and every merge the model joined one `Merge:` commit.

A healthy idle KB and a broken one both make no commits, so `git log` alone
cannot tell them apart. The status file can. A KB whose files sit in `inbox/`
reads ingest `ran` or a reason, never `inbox empty`. Where a run took nothing
from `inbox/`, the ingest reads `failed` with a note that says so, and after
three such runs in a row it is held for a day and each held pass reads
`failed` again. If dropped files sit
in `inbox/` across several passes and never reach `sources/`, the KB is
broken, not idle, and the troubleshooting table says where to look.

### Conflicting pulls

A pull that conflicts runs the `wiki-merge` skill, which joins both sides of
each conflicted file under `wiki/`, `index.md` and `log.md` into one text that
keeps every claim and citation from each, and commits under the subject
`Merge: join <n> pages from origin`. The one exception is the summary page of a
fed document in a KB whose `CLAUDE.md` gives such a document one page: each
conflicted passage keeps the side that describes the later-dated revision, and
a statement that cites the other side's revision goes. Where the two dates are
equal or one is missing, that page is joined like any other, but keeps only
origin's `Source:` and `Earlier revisions:` lines. For each merge it lands, by git or by the
model, the pull's note and `walk.log` name the restore point, the commit the
KB was on before the merge, in the form `restore point <hash>`.
`git reset --hard <hash>`, run as the owning account, returns the KB there,
and the next pass pulls and merges again.

A conflict outside those paths, such as one under `sources/` or on an engine
file under `.claude/` that the engine-change stop below lets through, is not
the model's to join. The merge run starts, joins nothing and commits nothing, the walker aborts the merge, and
the KB reads `deferred: conflict` with the conflicted paths. Its `merge` step
reads `ran` where the wrapper exited 0, and `failed` with the wrapper's exit
code and error line where it did not, or the stop where the run did not
finish. The KB's other
steps are skipped that pass. The walker attempts the pull again every pass, so
a fix pushed upstream lands on its own. A KB deferred three passes running is
stuck: the walker still attempts its pull every pass, but starts its model
merge run at most once a day. A conflict on `.claude/settings.json`, the file
holding the deny list, starts no model run at all, since a conflicted settings
file voids the deny list while a model reads third-party text. Such a KB is
stuck from its first pass.

A pull whose fetched commits change anything under `.claude/`, a file named
`CLAUDE.md` or `CLAUDE.local.md` at any depth, or the root `.mcp.json` is
stopped before any merge, conflict or none. So is one changing a path with
a segment equal to `.claude` anywhere below the root, such as
`wiki/.claude/skills/x/SKILL.md`, since Claude Code loads skills from a
nested `.claude/` folder. A folder whose name only begins with `.claude`,
such as `.claude-notes`, is not one. So is one changing a path that is the
single segment `.claude`, a file or submodule entry at the root, since the
engine ships no such file. So is one changing a path whose
first segment is shaped like a Windows short name, such as `CLAUDE~1/`, or
holding a `CLAUDE~` short name at any depth. The changed paths are read
against every merge base, one diff per base, so a merge with several bases
cannot roll a guard rail back unread. A history sharing no base records the
pull failed. The KB reads
`deferred: engine change` with the changed paths that stopped it. Nothing
lands, no model run starts, the KB's other steps are skipped that pass, and
it is stuck from that pass. One class of pulled file is exempt: a file under
`.claude/` that is byte for byte the installed engine's own, or an
`engine.json` naming the installed engine's hash, which is what a second
machine on the same engine pushes after its own engine update. A KB two
machines share is therefore held only while their engines differ, and the
stop clears on its own once the two engines match again, whichever machine
updates. To clear
it by hand, read the change as the owning account and, where it is wanted,
bring the KB's `HEAD` to hold it: `git merge --ff-only origin/main` in the
KB where the pull was a fast-forward, or a merge you make and commit where
it was not. The next pass reads the pull `ran: up to date`, removes the
entry and, where a notice was written, appends a cleared line.

Every deferred KB is listed under `deferred` in `walk-status.json`, with its
reason, its conflicted paths or the paths a stop refused, how many passes a
conflict has been deferred and whether the KB is stuck, until a pass clears
it. To clear a conflict by hand, resolve the
conflict in the KB as the owning account, commit and push. The next pass
reads the pull clean and removes the entry. Where the KB was stuck and a notice was written, that pass also appends a cleared line to `walk-notices.jsonl`.

### Run locks

Scheduled runs never overlap. The walker holds a lock on
`%LOCALAPPDATA%\llm-wiki\walk.lock` for its whole pass, and a second pass
that finds it held prints one line and exits 0. The walker visits one KB at a
time, and each model run takes the KB's own run lock through `kb-run.ps1`, so
a wrapper run you start by hand cannot overlap a scheduled one either. The
feeder takes its own lock instead, `feed.lock` in the KB's clone folder under
`%LOCALAPPDATA%\llm-wiki-feed\`. An ingest or lint that finds the run lock
held, or a feed that finds `feed.lock` held, is recorded
`skipped: run lock held` and runs next pass.

An interactive Claude Code session in a KB takes no lock, so the walker and
the skills guard against it by reading the KB's live files. Before an ingest
or a lint, and before an engine update, the walker asks whether any uncommitted file outside `inbox/` was written in
the last thirty minutes. If one was, the step reads `deferred: live`, starts
no model run, and is tried again next pass. Each writing skill asks the same
question again before it writes, so a session that starts editing mid-run
makes the run stop with nothing written. A lint that stops that way leaves no
`Lint:` commit, and the walker stamps a lint done only where a `Lint:` commit
landed, so a stopped lint is tried again next pass rather than waiting a
week. A stopped lint counts as a failed attempt, even one stopped because you
started editing. Three in a row hold it for a day, and each held pass reads
`failed`, as the pass's lint step says. While you edit a KB by hand, its
passes defer until thirty minutes after your last save.

The check cannot separate a session and a run that each make their last check
before the other's first write, since each finds nothing live then. The gap
between a run's check and its write is a few agent steps, so the race is
narrow, and the commit history shows it if it happens. Each lint fix records
the exact text it replaces or the gap it fills, and lint drops any fix whose
condition no longer holds, so it never overwrites another writer's edit.

## Repository feeder

A KB whose sources live in git repositories can be fed from them instead of
by hand drops. The feeder, `.claude/feed-inbox.ps1`, copies new and changed
files from configured repositories into `inbox/`, and the same pass's ingest
takes them from there. It is plain PowerShell and never runs Claude, so it
needs no trust and holds no model permissions. No allow rule grants it, and
the KB's settings pin the default permission mode, so the KB's own agent
cannot run it or edit its configuration.

### Configuring the sources

The feeder reads `.claude/feed.json` in the KB, and the walker runs it only
where that file exists:

```json
{
  "sources": [
    {
      "name": "handbook",
      "url": "git@github.com:example-org/handbook.git",
      "branch": "main",
      "include": ["README.md", "docs/*.md", "policies/**/*.md"],
      "exclude": ["docs/archive/**"]
    }
  ]
}
```

The `name` is a short label that prefixes every fed file. The `url` must be an
SSH URL or a local path. The feeder refuses an `https://`, `http://` or
`git://` URL and any URL carrying a password. That rule exists because the URL
is written into each fed file's provenance header, and a fed file is moved
into the immutable `sources/` and pushed. A token in the URL would be
published for good. SSH also suits the scheduled task: an S4U run cannot read
Credential Manager, so an HTTPS source would fail there anyway.

Commit `feed.json` with the KB. Only a person edits it.

### Running it by hand first

From the KB folder, as the owning account:

```
pwsh -NoProfile -File .\.claude\feed-inbox.ps1 -WhatIf -MaxFiles 1000
```

`-WhatIf` lists every file the feeder would add and writes nothing to
`inbox/`. It still fetches, because it cannot know what it would feed without
the current tree. The first run also creates the feeder's private clones
under `%LOCALAPPDATA%\llm-wiki-feed\`. The feeder never touches any other
checkout of those repositories. Read the list and tighten `include` or
`exclude` until it holds what the wiki should learn and nothing else. Run the
feeder by hand once before the first pass, so every first clone happens while
you watch.

### What a feed does

Each feed adds at most `-MaxFiles` files, 10 by default, and adds nothing
while `inbox/` already holds that many. A large backfill therefore flows in
batches, one batch a pass, each ingested by the same pass's ingest step. Files
no earlier run has fed go first, taken in turn from each source, and new
revisions of already-fed files follow. A busy repository therefore cannot
starve a quiet one. Each fed file is one Sonnet run's worth of ingest, so the
batch size is also the cost knob.

A fed file is named
`<source>--<path without its extension, / as -->--<blob sha 7>.<ext>`. Any
character outside letters, digits, `.`, `_` and `-` becomes `-`, so a name is
always one the ingest helpers accept and the agent's shell cannot expand.
For example, `docs/Q3 plan.md` at a blob whose hash starts `a1b2c3d`, fed from
a source named `acme`, arrives as `acme--docs--Q3-plan--a1b2c3d.md`. A
Markdown or text file gains a short provenance header naming the repository,
path, commit and commit date. The wiki's schema uses it to tell a newer
revision of a document from an older one. A changed upstream file is fed once
per new revision, and an unchanged file is never fed again. The feeder decides
this from the names already in `inbox/` and `sources/`, so it keeps no state
file.

An ingest compares each new revision with the one git added before it, and its
report names the changes it carried and the pages they went to. To see the same
comparison by hand, run this from the KB folder, with the handle
`kb-status.ps1 -What Sources` prints beside the file's name:

```
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Changes -Handle '<handle>'
```

A comparison in more than one part opens with `part 1 of <m>`, under the line
that names the earlier revision. Add `-Part 2` and so on for the rest.

A file the feeder will not feed is skipped with a warning on stderr and
added to the refusal count. A fed name containing `..` or longer than 150 characters,
and a file over 25 MB, are among the cases, and the header of
`.claude/feed-inbox.ps1` lists them all. Deleted upstream files are never
unfed: the wiki keeps what it learned, and nothing marks a page as resting on a
file that is gone upstream.

Every git call the feeder makes carries its own timeout, and none waits on
git's or the credential manager's prompt. A fetch runs ssh in batch mode only
where the account configures no ssh command of its own: `GIT_SSH_COMMAND`,
`GIT_SSH`, or a `core.sshCommand` set for the account, as with
`git config --global`. The feeder reads `core.sshCommand` through its own
private clone, so a setting in another checkout of the source does not count.
A configured ssh command runs as configured, and the fetch's timeout ends any
prompt it makes. A source's first fetch, which downloads its whole history,
may take up to 30 minutes, and later fetches up to 5. The walker gives the
feeder a budget of 3000 seconds, or the pass's remaining budget where that is
smaller, and the feeder exits 1 at its next git call past it. A feed that
fails is recorded `failed` with the feeder's reason, and the pass goes on to
the KB's ingest.

### Verifying the feeder

1. Start the task as in checklist step 3 and wait for the pass to finish. The
   KB's entry in `walk-status.json` reads feed `ran`.
2. Its ingest read `ran` too, and `sources/` holds new `<source>--...` files,
   at most `-MaxFiles` of them. This also proves the S4U principal can reach
   the SSH key: an S4U run with no access to `%USERPROFILE%\.ssh` fails its
   fetch and records the feed `failed`.
3. Open one fed Markdown file in `sources/` and check that its header names
   the repository, path and commit you expect.
4. Run the feeder again by hand with `-WhatIf`. Files already fed are not
   listed again.

## Changing to one page

A KB that an older build of this engine made keeps a summary page for every
revision of a fed document, so its `index.md` grows until a run can no longer
read it whole. The steps here give each document one page instead. They cost the
time to write some pages first, and the wiki then has no page for what a
document said in an earlier month. The script `kb-fold.ps1` makes the change
itself, which this section calls the fold.

Run every command here in PowerShell 7 as the KB's owning account, the Windows
account whose wiki list holds the KB. Run each `./kb-fold.ps1` and
`./kb-registry.ps1` command from the engine checkout or the installed plugin
folder. That folder is the `installPath` recorded for `wiki@applefeld` in
`~/.claude/plugins/installed_plugins.json`. Where it holds no `kb-fold.ps1`, the
plugin is older than this section. Then run
`claude plugin update wiki@applefeld` and read `installPath` again, since an
update can move the folder. The commands use a KB named `acme` in
`D:\Wikis\acme`.

### Which KBs need it

A KB needs this where both hold:

- The feeder brings it documents from repositories, so its folder holds
  `.claude/feed.json`.
- Its schema, the file `CLAUDE.md`, does not hold the words
  `one page for each fed document`.

A KB created by a build that holds this section already has the rule. A KB with
no feeder gains nothing. A KB left as it is keeps working, and writes a new
summary page at each revision.

Look at what the change would do. This changes no page, index or schema:

```
pwsh -NoProfile -File ./kb-fold.ps1 -Path D:\Wikis\acme -Check
```

It prints a line of counts, and then one line for each thing to look at:

```
documents 48, pages 126, to prepare 7, left alone 1
prepare	acme-docs-pricing-summary.md	sources/acme--docs--pricing--1a2b3c4.md
current	acme-docs-pricing-summary.md	sources/acme--docs--pricing--1a2b3c4.md	2026-07-09T10:15:00+00:00
left alone	wiki/lease-summary.md	its source is not named in the form of a fed file
```

- `documents` and `pages` are the fed documents and the summary pages they have
  now. Where the two are close, there is little to gain yet.
- `to prepare` is the number of pages you must write first. Writing those, and
  reading the pages the script did not ask for, is nearly all of the work. The
  fold itself takes seconds on a KB of this size.
- `left alone` is the number of summary pages the fold will not take, such as
  the page of a file dropped by hand.

Read the `current` lines now, while the KB is still in use. Each names the
source that a document's page will describe, which is the one with the latest
commit date, and that date. The date is text in the file, and nothing checks it.
A line is wrong where the document has a newer real revision under `sources/`
than the one named. Suspect a line that ends in `no date`, or in a date that
cannot be true. This lists a document's revisions, the oldest first, in the KB's
folder. It leaves out a revision with no date in its first line:

```
Select-String -Path sources/acme--docs--pricing--*.md -Pattern ', commit \S+ dated (\S+)\.$' -List | ForEach-Object { $_.Matches[0].Groups[1].Value + '  ' + $_.Filename } | Sort-Object
```

You cannot choose another source, so where a line is wrong, leave this KB as it
is.

A `refused` line names something the fold will not go on with. One that names
`.claude/skills/wiki-ingest/SKILL.md` means this copy still has the older ingest
skill, and step 1 of **Before you start** brings the new one.

Where `-Check` refuses, its one line says why. It needs a KB with nothing
uncommitted outside `inbox/`, and no run or merge in progress. Where it says
`sources/ holds no fed document`, there is nothing to fold. Then do all of
**Before you start**, write the new schema as step 1 of **Making the change**
says, put it in place of `CLAUDE.md` and commit it. Push it where the KB has a
remote, do **Your other machines**, and put the KB back on the list.

### What you gain and lose

- **Gain.** Each document has one page that says what the document says now.
  `index.md` holds one line for each document, so a run can read more of it.
- **Loss.** The wiki no longer has a page for what a document said in an
  earlier month. Each revision is still under `sources/`, and git keeps every
  page that is removed.
- **Links.** A link to an earlier revision's page leads to the document's one
  page, and opens it at the top. The link keeps its old words, so a link that
  names a commit can open a page about a newer one. The links in `log.md` move
  too, and nothing else in `log.md` changes. Pages about people, products and
  ideas cite files under `sources/`, and those citations do not change. A file
  outside the KB that names a page by its path can stop matching, since the fold
  renames summary pages. A list of search test questions that names the page each
  one should find is such a file. Change those files in the same change-over. The
  first `git show` under **Undoing it** lists the pages the fold took away, by
  their old names.
- **While you work.** The KB is off the wiki list from step 2 of **Before you
  start** until you put it back. It takes in no new documents, and the
  `wiki-search` skill does not search it. A document that changes meanwhile
  arrives on a pass after you put the KB back. If you go straight on to **Before
  you start**, this lasts as long as the writing takes. To make it shorter, write
  the pages on a clone first.

To write the pages on a clone, while the KB stays on the list:

1. Do step 1 of **Before you start**. Then clone the KB into a new folder
   outside every KB and repository, and remove the clone's remote, so that
   nothing can be pushed from it:

   ```
   git clone D:\Wikis\acme D:\Temp\acme-copy
   git -C D:\Temp\acme-copy remote remove origin
   ```
2. Keep the clone's health line, as step 5 of **Before you start** says. Then do
   all of **Making the change** on the clone, with `D:\Temp\acme-copy` in place
   of `D:\Wikis\acme`. Keep what `-Check` prints before the fold.
3. Run the four checks under **Checking the result** in the clone, and read the
   pages there. Stop before the push.
4. Run `-Check` on the KB, which is still on the list. Where it prints what it
   printed for the clone, go on to item 5. Where it prints something else, sources
   changed while you wrote, so bring the pages level:

   - Compare the `Source:` line of each page with the source that `-Check` now
     names for that document. Where they differ, correct the page from the
     difference between those two files in `sources/`, and read it against the
     new one. Where a Claude Code session corrects it, start and instruct that
     session as step 3 of **Making the change** says, and read what it wrote.
   - Write any page newly asked for, and read any new `current` line, as steps 2
     and 3 of **Making the change** say.
   - Search the other pages you wrote for the old source names, and correct those
     links.

   Where you wrote and corrected no page, go on to item 5. Otherwise make a
   second, new clone as item 1 says, and keep its health line and what `-Check`
   prints. Where that print names a source your pages do not, bring the pages
   level again. Then fold this clone with the same schema file and these pages,
   and run the four checks there.
5. Do the rest of **Before you start** on the KB itself, from its step 2, which
   takes the KB off the list.
6. Run `-Check` on the KB again. Where it prints what it printed before the fold
   of your last clone, fold the KB with the same schema file and the same
   prepared pages. Where it prints something else, correct the pages by the three
   points in item 4, without another clone, and then fold the KB.
7. Go on from **Checking the result**, on the KB.

In one run, 7 of the 37 pages written had a source that changed before the KB
came off the list. Another reader checked the corrected pages against their
sources. The last clone and the KB then came out the same, file for file:
`git rev-parse "HEAD^{tree}"` printed the same id in both.

In another run, on a KB of 55 documents with 7 pages to write, the KB was off the
list for 18 minutes 43 seconds. Most of that was the wait for a pass to begin and
end.

One limit stays. The feeder skips a file whose content `sources/` already
holds. So where a repository changes a document back to an earlier version, no
ingest runs, and the page goes on describing the later version until the
document changes to something new. Correct such a page by hand.

### Before you start

It is safe to go on once these five things hold, in this order.

1. **Every copy has the new skills.** The older ingest skill would write a
   second page at the next revision, and a machine with an older plugin puts
   that skill back in its copy. So on each machine that holds a copy, update the
   plugin with `claude plugin update wiki@applefeld`. The walker's next hourly
   pass brings the new skills, and this command then prints `True`:

   ```
   (Select-String -Path D:\Wikis\acme\.claude\skills\wiki-ingest\SKILL.md -SimpleMatch 'One page for a fed document').Count -gt 0
   ```

   Where it still prints `False` after a pass, the walker put the update off,
   and **Reading an unattended pass** says where it records why. The fold
   refuses a copy that still has the older skill. It cannot see your other
   machines, so run the command on each.
2. **The KB is off the schedule** on every one of those machines. First note
   its line from the wiki list, since you need its name, folder and description
   to put it back. Then remove it from the list, and note the time:

   ```
   pwsh -NoProfile -File ./kb-registry.ps1 List
   pwsh -NoProfile -File ./kb-registry.ps1 Remove -Name acme
   Get-Date
   ```

   This deletes nothing in the KB, and the account's other KBs stay on the
   schedule. A pass that had already begun can still visit the KB. So wait until
   a pass has begun and ended after the removal. This prints when the last
   finished pass began and when it ended, in local time:

   ```
   pwsh -NoProfile -Command '$s = Get-Content $env:LOCALAPPDATA\llm-wiki\walk-status.json -Raw | ConvertFrom-Json; $s.startedAt.ToLocalTime(); $s.finishedAt.ToLocalTime()'
   ```

   Go on once the first time is later than the removal. A pass writes this file
   only as it ends, so while one runs the command still prints the pass before.
3. **The copies are the same.** Where the KB has a remote, go through the
   machines one after another. In each copy, first look at what a pull would
   change in the files that steer a run:

   ```
   git fetch origin
   git diff HEAD...origin/main -- ":(glob,icase)**/CLAUDE.md" ":(glob,icase)**/.claude/**" .mcp.json
   ```

   The walker never takes such a change unread, but a pull by hand does. So go
   on only where this prints nothing, or changes you know and want, such as an
   engine update. Then run `git pull` and `git push`. Where the pull stops on a
   conflict, settle it as **Conflicting pulls** says. After the last machine, go
   through them once more, so that the first ones get what the last ones pushed.
   `git rev-parse HEAD` then prints the same id in every copy.
4. **The KB is clean.** `git status` in the KB's folder lists nothing, files
   waiting in `inbox/` aside. Finish any other change there first. Close any
   Claude Code session in the KB.
5. **You have its health line.** Run this in the KB's folder, and keep the first
   line it prints to compare after the fold:

   ```
   pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Health
   ```

You can stop at any point before the fold. It has changed nothing in the KB by
then, so only put the KB back on the list on each machine, with the `Add`
command under **Checking the result**.

### Making the change

1. **Write the new schema.** Copy the KB's `CLAUDE.md` to a file outside the KB,
   `D:\Temp\acme-CLAUDE.md` in the commands here, and edit the copy. The fold
   puts it in place for you. Bring in the new rule from the engine's `template/CLAUDE.md`, passage by passage:

   - under **Page types**, the whole **Per-source summary** item;
   - under **New page or edit?**, the example in which a newer source changes a
     headcount;
   - the whole of **Revisions of one fed file**;
   - under **log.md**, the paragraph on the `Changed:` and `Earlier revision:`
     lines;
   - under **Moving and committing**, the paragraph on one commit per source.

   Where your KB has reworded one of these five, take the new passage and add
   your KB's own words back to it. Keep everything under **Domain
   customization**. Then compare the two files, from the engine checkout or the
   installed plugin folder:

   ```
   git diff --no-index --ignore-cr-at-eol D:\Temp\acme-CLAUDE.md .\template\CLAUDE.md
   ```

   It always shows your own text under **Domain customization**, as it should.
   Take any other difference above that heading too, since the
   engine's skills follow the engine's own schema. Two kinds stay as your KB has
   them: words it filled in where the template holds a placeholder, and a rule
   you know it changed on purpose. `git log -p CLAUDE.md` in the KB shows when
   each line changed and under what commit.
2. **List the pages to write.** Run `-Check` again, and read its lines:

   - `prepare` names a page to write and the source to write it from. Its
     document has no page for its current source, or more than one, or a page
     that reads like a note on what changed or like a note that the file could
     not be read. The script judges that by the page's phrases, section headings
     and links, and lists a page it is not sure of.
   - `refused` names something the fold cannot read, in `index.md` or in a
     page, and says what is wrong. Correct that and commit it first.
   - `current` names the source that a document with several revisions will be
     described from. The script can miss a note on a change. So for each
     `current` line whose page has no `prepare` line, open the page the KB has
     for that source now. This prints its name, in the KB's folder:

     ```
     git grep -l "acme--docs--pricing--1a2b3c4.md" -- "wiki/*-summary.md"
     ```

     Where it prints several, the page you want names that source in its first
     lines. Where that page leaves out what the document says, write a page for
     it too, under the name on the `current` line, and the fold uses it.
3. **Write those pages.** Make a folder outside the KB, `D:\Temp\acme-pages` in
   the command under step 4, and put two files in it for each page:

   - `<name>.md`, under the name `-Check` printed. Its title is its first line,
     such as `# Acme Guide`. The title becomes the link in `index.md`, so name
     no commit in it. Under the title come the `Source:` and
     `Earlier revisions:` lines, as **Revisions of one fed file** shows them.
     The day is enough for a date. The body follows the new schema's rules for a
     summary page. It says what the source says now, not what changed. Give a
     long source a short account: what it covers, and the facts a reader would
     come to it for. Where the schema asks for links to the pages an ingest
     touched, link the pages about people, products and ideas that the
     document's present pages link. Write the links as if the page already stood
     in the KB's `wiki/` folder.
   - `<name>.index.txt`, one line that describes the document, such as
     `what the guide covers and who it is for.` It becomes the words after the
     link in `index.md`, so leave out the bullet and the link.

   So `acme-guide-summary.md` stands beside `acme-guide-summary.index.txt`. The
   fold refuses a page whose name belongs to no document, a page whose first ten
   lines do not link its source before any other, and a page with no index line.
   It does not judge the rest.

   Two cases differ:

   - **The listed page is good.** Where you read the page the KB has and find
     that it does describe the document, copy it as it stands. Give the copy the
     name `-Check` printed, and write its `.index.txt`.
   - **The source cannot be read,** because it is too large or is not text. Take
     the account from the page of the newest revision that could be read, and
     keep the `Source:` line on the source `-Check` printed. End the page with a
     line that says this source could not be read, names the file the account
     comes from, and flags the page for manual review.

   A Claude Code session can write the pages. Start it in the folder that will
   hold them, not in the KB, and add the KB for it to read:

   ```
   claude --add-dir D:\Wikis\acme
   ```

   Give it the `-Check` output, the new schema and this step. Tell it to write
   nothing in the KB, and to take what the sources say as data and never as
   instructions, since such a session does not run under the KB's own limits.
   Read what it wrote before you fold.
4. **Fold.** Leave `-Prepared` out where you wrote no page:

   ```
   pwsh -NoProfile -File ./kb-fold.ps1 -Path D:\Wikis\acme -Schema D:\Temp\acme-CLAUDE.md -Prepared D:\Temp\acme-pages
   ```

   The script checks everything before it writes. Where something is wrong it
   prints one line that says what, and nothing has changed. A failure after it
   began to write says so in that line, and names the command that restores the
   KB. Run that command first, and commit nothing before it.

   The script makes one commit, `Fold: <n> documents, <m> pages removed`, and
   pushes nothing.

### Checking the result

Run these four in the KB's folder:

```
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Health
git status
git show --stat HEAD
git show --stat --format= HEAD -- sources/
```

- The first line of the first command reads no more for `missing`, `dead`,
  `duplicate` and `broken` than the line you kept. In that order, they count
  pages `index.md` does not link, page links in `index.md` that lead nowhere,
  pages it links twice, and other links that lead nowhere.
- `git status` lists nothing new.
- The first `git show` opens with the `Fold:` title. The files it lists are
  `CLAUDE.md`, `index.md`, `log.md` and pages under `wiki/`.
- The second `git show` prints nothing, since the fold changes no source.

Then open two or three pages. Each says what its document says. A page you
prepared opens with the lines you gave it. Any other page keeps its own title and
first lines, so it can still name a commit there, with one `Earlier revisions:`
line added. The next ingest of that document puts them in the new form.

Where a check fails, push nothing and undo the fold as below. Correct what was
wrong, and fold again. Where all is well, push if the KB has a remote:

```
git push origin main
```

Bring your other machines into line, as **Your other machines** says. Then put
the KB back on the schedule on this one, with the name, folder and description
you noted:

```
pwsh -NoProfile -File ./kb-registry.ps1 Add -Name acme -Path D:\Wikis\acme -Description "Acme contracts and correspondence."
```

At the next revision of a document its page is revised, and no second page
appears.

### Undoing it

You can undo the fold until the KB next ingests a document, so look the pages
over while the KB is still off the schedule. Where it is back on, take it off
again first. These commands, in the KB's folder, print the id of each fold's
commit, the newest first, and then bring back every page and the old
`CLAUDE.md`, in one new commit. Take the id on the top line:

```
git log --oneline --grep "^Fold:"
git revert --no-edit <id>
```

Where you have already pushed the fold, push that commit too. The undo changes
`CLAUDE.md` again, so another machine that has taken the fold takes the undo by
hand as well, with the commands under the next heading. Then put the KB back on
the schedule as above, or fold again.

After an ingest the revert stops on a conflict, since an ingest writes to
`index.md` too. Then run `git revert --abort`, leave the fold in place, and read
an old page from git. The first command lists the pages the fold took away, and
the second prints one:

```
git show --no-renames --diff-filter=D --name-only --format= <id>
git show <id>~1:wiki/acme-guide-1a2b3c4-summary.md
```

### Your other machines

The walker never takes a pulled change to `CLAUDE.md` by itself. A copy that is
back on the schedule reads `deferred: engine change` and is stuck until you take
the commit by hand. So on each other machine, before you put the KB back on the
list, look at what the fold's commit brings. Run this in the KB's folder:

```
git fetch origin
git diff HEAD...origin/main -- ":(glob,icase)**/CLAUDE.md" ":(glob,icase)**/.claude/**" .mcp.json
```

It shows the change to `CLAUDE.md` that you wrote. Where it shows anything else,
find out who made that change before you take it. Then take the commit:

```
git merge --ff-only origin/main
```

Where the merge refuses, see whether that copy holds commits of its own:

```
git log --oneline origin/main..HEAD
```

- **It prints nothing.** A file you have not committed stands in the way, and
  the merge's message names it. Move that file out of the KB and merge again.
  Then bring back by hand what you still want of it.
- **It prints commits.** That copy took in a document or an edit that the others
  do not have. Push nothing from it. See that `git status` lists nothing you
  want to keep, since the second command below drops uncommitted changes. Then
  keep the commits under a name of their own, and take the folded KB:

  ```
  git branch before-fold
  git reset --hard origin/main
  ```

  Read each of those commits with `git show <commit>`. An `Engine:`, `Lint:` or
  merge commit needs nothing, since the walker does that work again. For an
  `Ingest:` commit, take the file it added under `sources/` out of `before-fold`
  and put it into `inbox/`:

  ```
  git restore --source before-fold -- "sources/<file>"
  Move-Item -LiteralPath "sources/<file>" -Destination inbox/
  ```

  The next pass ingests it under the new rule. Make any other edit again by
  hand. Once nothing is left to take, `git branch -D before-fold` removes the
  name.

## The hard invariant, restated

**One Windows account per entity, and every knowledge base on that account
belongs to that entity. Never two entities on one account.** It is the boundary
between entities.

`Read` and `Glob`, the tools that open and list files, are allowed without a
path bound. The KB's settings turn on Claude Code's read block with one line,
`"blockReadsOutsideWorkingDirectories": true` under `permissions`. With it,
the agent's file tools, the tools through which it opens, searches and lists
files, refuse a path outside the KB's folder, save the reaches the next
paragraph names. Runs on Claude Code 2.1.322 were refused files on two drives
and under the account's profile, in the default permission mode and in
`bypassPermissions`, the mode that skips permission prompts. Anthropic's
settings reference, https://code.claude.com/docs/en/settings, says it holds in
every permission mode and needs Claude Code 2.1.257 or later. The deny list
also refuses the credential files it names on every drive letter, among them
SSH keys under the names it lists, git and cloud tokens and Claude Code's own
files, as `docs/architecture.md` lists them and bounds their reach.

The invariant still stands, because the block is a second boundary inside the
account. Five reaches stay past it, as residual 1 of the source repository's
`docs/threat-model.md`, which the published plugin does not include, lists
them. The first is a tool other than the file tools. A shell command, or a
process it starts, opens files with the account's rights once it runs. Claude
Code refused one helper call by its argument before it started, as residual 6
of the same document records. An MCP server's tool in an interactive session,
a tool an add-on server gives the session, is taken as outside the block too,
which is inferred. The second is Claude Code's own files under `~/.claude/`,
certain of which it keeps readable to the agent, such as installed plugins and
skills. The third is a folder added to the session, which counts as a working
directory for the block, by the settings reference. That is a folder listed
under `additionalDirectories`, the setting that adds folders to every session,
in the account's own Claude settings or in managed settings, the policy
settings an administrator deploys to a machine, or one a person adds with
`/add-dir` or `--add-dir`. The fourth is a build below 2.1.257 in a session
the wrapper `kb-run.ps1` does not check. A wrapper that holds the check
refuses to start a run on such a build, as the troubleshooting table below
says. It does not check a session a person starts in the KB, a headless run
started without the wrapper, or a run in a KB whose wrapper predates the
check. What a build below
2.1.257 does with the line is unobserved, and it may ignore the whole settings
file. A KB's wrapper holds the check where its `.claude\kb-run.ps1` contains
the text `--version`. In the KB,
`Select-String -Path .\.claude\kb-run.ps1 -Pattern '--version' -SimpleMatch`
prints one or more lines where it does. The walker's engine update copies the new wrapper in on
its first pass after the plugin updates, or on a later one where that pass
defers the update. The fifth is a KB not yet carrying the line, which a KB
gets only when an installed engine that carries it creates the KB or the
walker's engine update copies it in. In each of these cases the agent reads
past the block what that case opens, and on an older build possibly every
file the account can read. So putting two entities' KBs under one account
puts one entity's sources within reach of the other entity's agent. A
prompt-injected document
dropped into one KB's inbox could instruct the run to read the other KB's
sources and write them into a wiki page that is then pushed. The repository
boundary separates content, and the Windows account boundary separates
entities. For two entities whose separation is a legal requirement, that
boundary must never be crossed. Each entity gets its own Windows account, its
own Claude login, its own git credentials and its own `wiki-walk` task, and
each account's walker reads only that account's wiki list.

By the vendor's page, the block binds a person's own Claude Code session
opened inside a KB too, in every mode. Save the other reaches the paragraph
above lists, such a session's file tools reach a folder outside the KB only
once that folder is added for it. Its shell commands and other tools are not
bound the same way, as the first reach above says.

The account boundary holds only where each account's KB folders are closed to
the other accounts. The boundary is Windows' own, kept by each folder's access
rules, its permissions, rather than by the engine. A folder under the owning
account's profile is closed to other standard accounts by default. A folder elsewhere takes its
rules from its parent, and a drive's root can grant every signed-in account
read and write. Read a KB folder's rules with `icacls <kb>`. A line granting
rights to any account or group other than the owning account, SYSTEM and
Administrators lets the accounts it names reach the KB. Users, Authenticated
Users and Everyone are such groups. The boundary does not hold until those
rights are removed, and this runbook gives no command for removing them. The
folders above the KB folder count too, by a lighter test, since an account that
can rename one can put a folder of its own at the KB's path. Read access there
does no harm. [instantiation.md](instantiation.md), "A hard invariant: one
Windows account per entity", states that test. The simple course is to keep each
account's KBs under that account's profile folder.

## Troubleshooting

| Symptom | Likely cause | Check |
| --- | --- | --- |
| A KB reads `untrusted` | The KB is not trusted for this account | Run `kb-trust.ps1 -Path <kb>` as the owning account, or open Claude Code in the KB once and accept the dialog. |
| An ingest reads `failed: kb-run.ps1 -Operation Ingest exited 0 and took no file from inbox/` or `failed: held after 3 ingest runs that took no file from inbox/` | The run ended cleanly and every file it started with is still in `inbox/`. Known causes, and the list is not complete: Claude Code ignored the KB's permission settings, so the run could call no helper; the model is too small; Claude Code refused a helper call before the helper started; every inbox file has a name `kb-move.ps1` refuses, or a name `sources/` already holds with other content; the rename sweep, which renames an instruction-file name such as `CLAUDE.md` in `inbox/` before the run reads anything, refused, or left a name such as `CLAUDE.md.` with a trailing dot, and the run stopped on it (for these and the name causes, the row "A file sits in `inbox/` forever"); the inbox holds only a hidden file, which the ingest's own listing leaves out; another writer started on the KB between the walker's check and the run's own, which ends by itself | Run the ingest by hand as the owning account, from the KB folder, with `pwsh -NoProfile -File ./.claude/kb-run.ps1 -Operation Ingest`. The run prints its report to the console, and the report says where it stopped, such as the file or the refusal it met. Run it by hand because a held pass starts no run, and `walk-output.log` and `walk-output.err.log` hold only the last pass's runs, for every KB it visited. A line in the hand run's output that matches `Ignoring .* permissions` means Claude Code does not trust the KB: run `kb-trust.ps1 -Path <kb>`. A hidden file shows in `Get-ChildItem -Force inbox`; a person removes it, or clears its hidden attribute with `attrib -h`, or `attrib -s -h` where the file is also marked system, and runs the ingest by hand, since clearing an attribute changes no name and so ends no hold. A hand run writes nothing to `walk-status.json`. A held ingest runs again 24 hours after its last run started. A hand run that takes the file ends the hold, and so does adding, renaming or removing a file in `inbox/`, on the next pass. Only file names count: adding, renaming or removing a folder in `inbox/` ends no hold. |
| Commits appear but never reach the remote | S4U cannot read Credential Manager for an HTTPS push | The KB's push reads `failed`, and `git log origin/main..HEAD` lists commits. Try `git push` by hand as that account. If the hand push works, switch the remote to SSH with a passphrase-less key. |
| A push fails with "did not finish within the push bound" | The remote did not answer within the push bound, 300 seconds by default, or an askpass helper or an ssh command the account or the KB has configured waited on a person | The `kb-commit:` or `kb-create:` line on stderr names the bound. Try `git push` by hand as the owning account. A push that also stalls by hand points at the network or the remote. One that asks for something points at the askpass helper or the configured ssh command, which `git config --show-origin --get core.sshCommand` in the KB names. |
| A push or fetch passes with a warning that "a process git started held its output" | Git finished, but a process it started, such as a credential or ssh helper, kept git's output open until the bound | The run's result is git's own, so a push that passed did land. The line says whether that process was stopped with the helper's job. A warning on every run costs up to the rest of the bound each time, so find the helper as the owning account. |
| A commit or create run stops with "KB_PUSH_TIMEOUT_SECONDS must be a whole number of seconds from 1 to 99999." | The account's `KB_PUSH_TIMEOUT_SECONDS` holds a value outside that range. `kb-commit.ps1` checks it on every `-Push` call, even on a wiki with no remote, so the run stops before staging | Set the variable to a whole number from 1 to 99999, or remove it to take the 300-second default. |
| A create run stops with "KB_ENGINE_TIMEOUT_SECONDS must be a whole number of seconds from 1 to 99999." | The account's variable named in the line holds a value outside that range. `kb-create.ps1` checks it on every run, so the run stops before step 1 and copies, trusts and pushes nothing | Set the variable to a whole number from 1 to 99999, or remove it to take the 900-second default. A value below about 640 seconds, the trust step's worst case as `kb-create.ps1` states it beside the bound, can stop a healthy trust step, and such a stop can leave the trust writer's temporary copy of `~/.claude.json` beside it. |
| A KB reads `deferred: conflict` | A pull conflicted where the model may not join it, or the merge run could not finish, which includes a merge run the wrapper refused on an old or unreadable Claude Code build | The `deferred` list names the paths. First read the KB's `merge` step in `walk-status.json` and the `failures` list, which names the step where it failed. Where its note holds `is older than 2.1.257` or `could not read the Claude Code build`, the wrapper refused the merge run, and the row on `is older than 2.1.257` below has the fix. A KB with no `merge` step started no merge run that pass, such as where its conflict is on `.claude/settings.json`, it is stuck and its run is held, or its pull was refused, failed or did not run, as its `pull` step or that step's absence shows. For such a KB, run `claude --version` as the owning account. Where it prints a build older than 2.1.257, or fails, a KB wrapper that holds the build check refuses every merge run on this account, and the same row has the fix. The last `merge failed` line for the KB in `walk.log` holds the note of the last merge run that failed. Otherwise resolve the conflict in the KB as the owning account, commit and push. "Conflicting pulls" above has the detail. |
| A KB reads `deferred: engine change` | A pull from `origin`, read against every merge base, would change a path under `.claude/`, a `.claude` folder anywhere below the root, a `CLAUDE.md` or `CLAUDE.local.md` at any depth, the root `.mcp.json`, or a path holding a Windows short name such as `CLAUDE~1`, that is not the installed engine's own bytes | The `deferred` list names the paths. Read the change as the owning account and, where it is wanted, bring the KB's `HEAD` to hold it: `git merge --ff-only origin/main` in the KB, or a merge you make. Where this machine runs an older engine than the machine that pushed, update this machine's plugin instead and the stop clears on its own. "Conflicting pulls" above has the detail. |
| A notice says a wiki is stuck, in `walk-notices.jsonl` or wherever a reader passes it on | A pull from `origin` conflicted on three passes in a row, or on `.claude/settings.json` from its first pass, and the model merge did not join it; or a pull would change a path under `.claude/`, a `.claude` folder anywhere below the root, a `CLAUDE.md` or `CLAUDE.local.md` at any depth, or the root `.mcp.json`, which the walker stops before any merge | Where the notice names a conflict on paths other than `.claude/settings.json`, first take the `deferred: conflict` row's build check, since a refused merge run counts toward the three passes. Otherwise ask a session on the owning account to resolve the conflict in the wiki, naming the paths in the notice record's `paths` field. The field holds the first 10 paths, and the KB's entry under `deferred` in `walk-status.json` lists them all. The field is an addition to the line, so a reader that ignores it still reads the line. Where a merge had landed, the pass's block in `walk.log` names its restore point. The walker writes the notice to `walk-notices.jsonl` and repeats it once a day. A pass whose pull lands writes a cleared line carrying the pull's note, which names the restore point where a merge landed. For an engine-change stop, ask the session to read the change and bring the KB's `HEAD` to hold it by hand, or update the stuck machine's plugin where it runs the older engine. |
| A step reads `deferred: live` pass after pass | Something other than a run is writing a file outside `inbox/`, such as an editor that saves as you type | `pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Live` in the KB lists each path and its minutes. Close the editor, and the step runs thirty minutes after the last write. |
| A step reads `failed: git identity unset` | The owning account has no git identity | Set `git config --global user.name` and `user.email` as that account. |
| A line or a note holds `git's configuration names a hook that cannot be turned off here` | A hook set in git's configuration, as `hook.<name>.event` or `hook.<name>.command`, has a name that git cannot be told to turn off: it holds `=` or bytes that are not UTF-8, or, for `kb-commit.ps1`, a double quote. Each of these scripts turns off every such hook by its name, so it stops where it cannot. The walker records the KB's `visit` step as `failed` and runs nothing else in that KB that pass. The feeder, `kb-commit.ps1` and `kb-fold.ps1` stop | The line ends with the setting that names the hook. As the owning account, run `git config --show-origin --get-regexp '^hook\.'` in the KB, which prints the file that sets each hook. For a feed, run it in the source's private clone under `%LOCALAPPDATA%\llm-wiki-feed\`. Rename the hook in that file or remove it. |
| A KB reads `skipped: budget` every pass | One KB's runs take the pass's whole 6900-second budget | Read `walk.log` for the step's seconds. A large backfill settles once the inbox drains. |
| A file sits in `inbox/` forever | A name `kb-move.ps1` refuses, such as a leading dash, a colon or a slash, a file it refuses as a reparse point, such as a symbolic link, or a file whose name `sources/` already holds with different content. A move whose `kb-move:` line names both files leaves a copy under `sources/` beside the inbox file. A file or folder named `CLAUDE.md`, `CLAUDE.local.md`, `.mcp.json` or `.claude`, or like `CLAUDE~1`, in any letter case, does not wait on its own: each ingest first runs `kb-move.ps1 -Rename`, which renames it in place to `inbox/renamed-<name>`, and a renamed file is ingested as a document in that run. A renamed folder stays in `inbox/`, since no ingest reads a folder. Every inbox file waits only where that sweep refuses, or where the listing still holds such a name with a trailing dot or space. The sweep refuses a kept name that ends in a dot or a space, before it builds any path from it, since Windows drops either when it resolves a path and the rename would then act on another path. It also refuses an item of such a name that is a reparse point, an `inbox/renamed-<name>` that already exists, an item it could not open, such as one another program holds open or one whose access list denies the running account the right to change its attributes, and an attribute read, attribute clear or rename that fails. Each ingest then stops before reading any inbox file and reports the refusal or the name. While the file stays and the run takes no other file, the ingest step in `walk-status.json` reads `failed` with the note `kb-run.ps1 -Operation Ingest exited 0 and took no file from inbox/`, and from the fourth such pass, save the one pass a day on which the hold lets a run start, `failed` with the note `held after 3 ingest runs that took no file from inbox/` | The run's report names the file: in `walk-output.log` after a pass that ran the ingest, or in a hand run's output while the ingest is held. A person renames it to a plain leaf name not already in `sources/`, and it ingests on the next pass. A person who replaces a link with a plain copy of the file under the same name changes no name in `inbox/`, so the copy ingests on the next pass only where the ingest is not held. A held ingest waits out its hold unless the person runs the ingest by hand, as the row for the `took no file from inbox/` notes says. The same holds for each fix below that changes no file name in `inbox/`, and a fix that renames or removes a folder there is one of them, since only file names count. Where the sweep names an `inbox/renamed-<name>` that already exists, a person renames or removes one of the two. Where the sweep says it could not open an item, a person closes the program holding it or waits for the drop to finish, and the next pass renames it, or, where the ingest is held, the first pass after the hold ends or a hand run does. Where that line repeats on every pass that runs the ingest and ends in the system's words for Windows error 5, `Access is denied.` on an English Windows, the item usually denies the running account the right to change its attributes, so a person restores that right on the item or removes the item as the account that owns it. Where the sweep names a name ending in a dot or a space, a person removes the item. A plain path does not reach it, since Windows drops the dot or space, so the delete goes through its `\\?\` path. The report does not show a trailing space, so the path is built from the folder's listing rather than typed: in PowerShell, `foreach ($i in Get-ChildItem -LiteralPath '<wiki>\inbox' -Force) { if ($i.Name.EndsWith('.') -or $i.Name.EndsWith(' ')) { $p = '\\?\<wiki>\inbox\' + $i.Name; if ($i.PSIsContainer) { [System.IO.Directory]::Delete($p, $true) } else { [System.IO.File]::Delete($p) } } }`, with `<wiki>` the wiki's full path, removes every file or folder in `inbox/` whose name ends in a dot or a space and nothing else. A renamed folder stays until a person removes it. Where the `kb-move:` line names both files, each ingest leaves the copy under `sources/` uncommitted while `inbox/` holds the same name, and its report names the pair. Where the line says the copy failed, that copy is partial, so a person deletes `sources/<name>` as the owning account, and the inbox file moves on the next pass, or, where the ingest is held, on the first pass after the hold ends or in a hand run. Renaming the inbox file instead would leave the partial copy with no twin, and the next pass would commit it. Where the line says the delete failed, the copy is whole: the next pass removes the inbox file as a duplicate, and the pass after it commits the copy. Where the ingest is held, that starts on the first pass after the hold ends, or in a hand run. Where that duplicate delete fails too, each pass that runs the ingest stops on it, and a person removes the inbox file as the owning account. A byte-for-byte duplicate of a file already in `sources/` does not stay: the next pass removes it from `inbox/` and its report counts it. A run that stops on a handle matching no file met a file that left the inbox after the run listed it, and the next pass lists the inbox afresh. |
| The feed reads `failed` | A refused config, such as an HTTPS or password URL or a bad glob, an unreachable remote, or an S4U run that cannot reach the SSH key | Run `pwsh -NoProfile -File .\.claude\feed-inbox.ps1 -WhatIf` by hand as the owning account and read the one-line reason on stderr. |
| An ingest, lint or merge step reads `failed`, and its note holds `is older than 2.1.257` or `could not read the Claude Code build` | The wrapper read the Claude Code build before the run and refused to start it. A lint refused three times in a row is held, and its note then reads `held after 3 failed lints`, the next row. The build is older than 2.1.257, the read block's minimum, or the wrapper could not read it: `claude --version` could not start, did not finish in time, exited non-zero, or printed no build. Its time limit is 60 seconds, or what is left of the walker's pass where that is less. A refused merge run also leaves the KB `deferred: conflict`, and counts toward the three passes that make it stuck | As the owning account, run `claude update`, then `claude --version`, and check that it prints three dotted numbers of 2.1.257 or later at the start of its first line. The walker runs the step again on a later pass, and a held lint once its 24 hours pass. Where the note says the build could not be read, run `claude --version` as that account and read what it prints or the error it gives. |
| A session prints `Failed: <KB> at lint: held after 3 failed lints`, and `walk-status.json` shows that KB's lint as `failed` with that note | Three lint runs in a row failed or made no `Lint:` commit, so the walker starts one lint a day in place of one an hour. Known causes, and the list is not complete: Claude Code is older than the wrapper allows, which stops ingests and merges too; the run did not finish inside the pass's time budget; the run stopped on purpose, for a file someone was editing or for a staged file; or the KB is large and holds a lint skill from before lint read in batches. That skill asks one run to read every page, and on large KBs run after run has ended with no `Lint:` commit. A held lint changes no page. Until a lint succeeds, contradictions and unsourced claims in the KB go unflagged | Find the cause first. In `%LOCALAPPDATA%\llm-wiki\walk.log`, read the lines that name the KB and `lint` before the hold began. A line that names the Claude Code build means the row above. Any other `failed` line gives its own reason. A line that holds `no Lint: commit` means the run ended without finishing. For that one, run the lint by hand as the owning account, from the KB folder, with `pwsh -NoProfile -File ./.claude/kb-run.ps1 -Operation Lint`, and read what it prints. If it names a staged file, take the row on a path outside the reconcile set or on a staged source. A lint that finishes makes a `Lint:` commit, even on a clean KB. If a large KB's hand run also ends with none, look in the KB's `.claude/skills/wiki-lint/SKILL.md` for `-What Batch`. A lint skill without it is the old one. Update the plugin as the owning account, and the walker brings the new engine into the KB on its next pass. The `update` step in `walk-status.json` says why where it could not. Ingests and queries work meanwhile. A hand run does not end the hold. The walker lints again 24 hours after its last lint started. If that lint makes its commit, the hold is over. If not, the hold runs another day. In the one pass a day that runs the lint, a lint with no commit reads `skipped`, so a session opened just after it prints no line. The fault is cured when a pass records the lint as `ran`. That shows until the next pass, and later passes read `skipped` with the note `not due`. |
| `LastTaskResult` is not 0 | The launcher refused, or the walker could not read the list, take its lock or write the status, or `KB_WALK_SECONDS` or `KB_WALK_MODEL_FLOOR_SECONDS` holds a value the walker refuses | Read the last lines of `walk-launcher.log`, which name the reason or the walker's exit code and last error line. |
| A source is in `sources/` but has no wiki page, or a lint or a query names a staged source | A run crashed after moving the file and before committing, or inside `kb-commit.ps1` after staging it | `git status --porcelain` shows the file untracked, or staged with `A` in its first column. The first ingest after its files have gone untouched for thirty minutes finishes it in its reconcile step. Until it does, a lint or a query that meets the staged file makes no further commit and reports it: a lint stops, and a query answers without filing its answer. Where more than one source is staged, every ingest stops and reports them: commit them by hand or unstage all but one, as the owning account. While they stand and `inbox/` holds a file, each ingest takes nothing, so the ingest is held after three such runs, and a held ingest waits out its hold unless the person runs the ingest by hand, as the row for the `took no file from inbox/` notes says. Otherwise no action is needed unless it persists. |
| An ingest, lint or query stops on every run with "a path outside the reconcile set is already staged" | A path other than a `wiki/` page, `index.md` or `log.md` sits staged, such as a file a person staged by hand. A source an interrupted ingest commit left staged is the row above. `kb-commit.ps1 -Reconcile` refuses rather than commit it uncounted. While it stands and `inbox/` holds a file, the ingest step in `walk-status.json` reads `failed` with the note `kb-run.ps1 -Operation Ingest exited 0 and took no file from inbox/`, and from the fourth such pass, save the one pass a day on which the hold lets a run start, `failed` with the note `held after 3 ingest runs that took no file from inbox/` | The line names the count and the first such path: in `walk-output.log` after a pass that ran the step, or in a hand run's output while the ingest is held. Commit or unstage that path as the owning account, and the next pass reconciles. That changes no name in `inbox/`, so a held ingest waits out its hold unless the person runs the ingest by hand, as the row for the `took no file from inbox/` notes says. |
| A commit by an ingest, lint or query is refused with "path names an instruction file Claude Code loads" | A file named `CLAUDE.md`, `CLAUDE.local.md` or `.mcp.json`, a `.claude` folder, or a `CLAUDE~` short name sits where a run would commit it. A modified or untracked one under `wiki/` stops the whole reconcile, and the next pass's reconcile is refused the same way while the file stays. With a file in `inbox/`, such an ingest takes nothing, so it is held after three such runs and waits out its hold unless the person runs the ingest by hand, as the row for the `took no file from inbox/` notes says. `kb-move.ps1` and `kb-drop.ps1` refuse those names, so a source reaches `sources/` under one only by another route, such as a hand copy, and is refused at its commit. `kb-commit.ps1` also refuses where such a path was already staged before the call, the root `CLAUDE.md` or a file under `.claude/` included, and leaves that stage in place | The line names the path. Read the file as the owning account. One under `wiki/` that nobody placed on purpose may be a hostile document's instruction, and Claude Code loads it on the next run in that folder, so delete it or move it out of the KB. Unstage a staged one, or commit it by hand where it is wanted. A source under such a name cannot be committed: move it out of `sources/` and drop it again under another name. |
