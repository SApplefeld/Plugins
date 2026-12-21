# Ownership Map

The doctrine's "One owner per moment, and the map names it" bullet states the rule this map serves, and its Which Text Governs section states the ranking.

A moment is the situation a session is in. Its owner is the document whose text is the rule there. "Doctrine" means the operating-instructions skill body and its mirror, one text. A hook, script or test in the owner column enforces a rule the named prose owns.

Amending: a row changes when ownership moves. It lands in the same change as the prose that moves. A new skill adds its rows. A retired skill's rows leave with it. A moment two documents govern with no stated precedence goes under Unowned or contested, never silently into one owner's column, because assigning an owner is the operator's ruling.

## Intake and Design

| Moment | Owner |
|---|---|
| Designing a non-trivial change: scope check, questions, spec | `brainstorming` |
| A plan's `## Intent` record, its `Serves:` line and why chain included, and a ruling after the spec ships | `brainstorming` (step 9, step 1 for the direction ledgers the `Serves:` line cites and the interview that builds the chain, and its freeze paragraph for a later ruling) |
| A plan's brief: its seven parts, register, bound and path, its write at plan open and its refresh before the ready | `prose-register` (Plan Brief) for the form and register, `brainstorming` (step 9) for the write, `finishing-work` (step 6) for the refresh |
| A section's writer: opus, for every dispatched section and every fix | doctrine (Opus writes a dispatched section) |
| Each section's `Model:` line and locus | `brainstorming` (step 12) |
| A section's `Verify:` line, its acceptance commands' write-time trunk run and its pre-review run | `brainstorming` (Spec Format, steps 9 and 10), `executing-work` (step 2, the `Gate:` line) |
| The scout sweep deriving a section's files in scope | `brainstorming` |
| Reading a spec against its Goal before approval, the `[unrefusable-frame]` question included | `brainstorming` (step 10, plan review) |
| A hard-to-reverse architecture fork | `design-council` |
| A verdict on a decision framed with the operator's own preference | doctrine (Match my precision) |
| Gaps at intake, and how each is routed | doctrine (Enumerate the gaps at intake) |
| Filing a question that is the operator's to decide, closing it when the answer arrives, and what is never filed | doctrine (Surface decisions in batches) |
| An item that waits on the operator: its one record, the open ask, and what never stands in for it | doctrine (Surface decisions in batches) |
| A plan doc's name, format, `Status` lifecycle and `Commit Model` values, and the `docs/` taxonomy | `curating-docs` |
| A plan's board item: its one item on the machine's DevOps board, the header line and the board script's verbs at each moment | `curating-docs` (`references/board.md`) |
| Archiving a plan, pruning the backlog, refreshing indexes | `curating-docs` |

## Execution

| Moment | Owner |
|---|---|
| The section loop and its completion contract | `executing-work` |
| The add-decision before building, and the design stop it fires | `executing-work` (step 1's open and step 4) |
| A dispatch brief's fields, and the directives forwarded verbatim | `executing-work` |
| Scouts: banding, return contract, limits | `executing-work` |
| Review roster (lens tiers, `Audience:` pair, model), every dispatch's effort | `executing-work` (step 3's dispatch table, step 4) |
| The review-round backstop: its bound, its ladder, the classes that never freeze | `executing-work` (step 4's backstop paragraph) |
| Whether a fix delta owes its own review round | `executing-work` (step 4's fix-delta bar, and step 3 for the below-bar judgment) |
| A later review round's `Fix delta:`, `Adjudicated findings:` and `Step back:` lines, and reading a repost, a class finding or an `APPROACH:` paragraph | `executing-work` (step 3's later-round rule, step 4) |
| The finding verifier's dispatch, its three readings and the `refuted` disposition | `executing-work` (step 4's verifier paragraph) |
| What a security Critical must cite from a `## Threat model`, and what citing buys | `executing-work` (step 4's advisory paragraph) |
| A `## Threat model` section's four parts, and the security lens where none exists | `security-reviewer` |
| A section's `Standing Brief Amendments` block | `executing-work` |
| Which surfaces a subagent may write | `executing-work`, enforced by `docs-write` |
| Replacing a dispatched agent for a reason other than a stall | `executing-work` |
| Awaiting a background dispatch: `WAITING:` turn end or synchronous call | `executing-work` (the dispatch row, step 1's wait-shape bullet) |
| A quiet dispatched agent: probe, wedge hallmark, cadence, the wakes it is evaluated at, windows | `finishing-work` (the unavailability rule) |
| The capacity reading before a `fable` override dispatch | `executing-work` (step 1) |
| The Jev promise check before review, its re-read line and its Chapter line | `executing-work` (step 2) |
| The compaction boundary a section close declares | `executing-work` (step 8) |
| Consult triggers and mechanics | `consult` |
| The outside read by Gemini: its availability, its switch and what may be sent | `consult-gemini` |
| Weighing a review finding or operator correction before acting | `responding-to-review` |
| Root-causing a failure | `systematic-debugging` |
| Whether a change earns a test, which tests retire, test shape and cost at authoring, a test run's hang limit and a probe's restore | `testing-discipline` |
| Lane mechanics, the red protocol, the clock and fixture time, the layer map, the mutation audit | `test-gates` |
| Which lane each gate moment takes, and the delta against its baseline | doctrine (After each step, run the lane) |
| Starting a heavy process on a shared machine | doctrine (One heavy process at a time is a per-machine budget) |
| Setting how many suite slots a machine has | `coordinator` |
| Hunting one thing in a large file | doctrine (When you are hunting for something in a large file) |
| C# and T-SQL house style and their outline recipes | `csharp-style`, `sql-style` |

## Finishing

| Moment | Owner |
|---|---|
| The finishing pass: QA, reviews, goal read, docs curation, memory close, drift routing, close-out | `finishing-work` |
| The pull request at finishing: opened if none is open, then either marked ready, with auto-merge armed where its base is the trunk, or landed by a push, as step 7 decides, integrated per commit model | `finishing-work` |
| How a session reads and changes a pull request on the machine's host: the host told from the remote, the two link forms, and each act's command on GitHub and on Azure DevOps | `finishing-work` (`references/pull-request-host.md`) |
| A record only on a merged PR branch or one landed by a push: the strand-check, and the reap of the plan's merged or landed branch | `finishing-work` (at the close, and invoking the reap), `branch-hygiene` (at session start, and the reap's mechanics) and `coordinator` (the owed merged-plan reap at its pass where a coordinator is live by finishing-work's reading, a tree or branch that pass does not reap falling to the SessionStart branch-reaper nudge) |
| Reaping merged branches, recovering stranded commits, which checkout is a session's own and who sweeps it, what may be deleted without asking, save the clearing and the idle sweep in the two rows below | `branch-hygiene` |
| Clearing a finished plan's worktree, scratch folder and build output | `finishing-work` (step 10), with the script's mechanics in `plugins/grimoire/scripts/plan-cleanup.js` |
| Sweeping idle worktrees, scratch entries and build output no finishing pass cleared | `coordinator` (the idle sweep passage) for the moment, `role` (`references/grants.md`, the idle sweep grant) for the grant, with the script's mechanics in `plugins/grimoire/scripts/plan-cleanup.js` |
| A changelog entry for a change a user can see: its form, its folder, its draft, finalize and check, and the entry for work with no plan | `prose-register` (Changelog Entry) for the form, `curating-docs` for the folder, `finishing-work` for whether one is owed, the draft, the finalize and the check, doctrine (Every finished plan whose change a user can see) for work with no plan |
| A feature's documentation pack at the finish of a plan marked `Feature Pack: yes`, and the QA test guide at the finish of a plan marked `QA Review: yes`: when each is made, the pack's documents and video and the guide, their attachment to the board item, how the documents reach a wiki and what the pack never does | `finishing-work` (`references/feature-pack.md`), with the documents' and the guide's forms in `prose-register` and the documents' folder in `curating-docs` |
| The store's record of the effort, the after-query, decay, the applied-stamp ledger | `memory-system` |

## Git Acts

| Moment | Owner |
|---|---|
| Whether this session may commit or push, and the form an authorization takes | doctrine (Name the rollback and stop for a yes; Which Text Governs) |
| `Commit Model` header values, and the parked state an unknown value produces | `curating-docs` |
| Where the commit and the push land in the section loop | `executing-work` |
| Staging on a shared checkout | doctrine (Stay in scope; On a checkout another session may commit to) |
| The commit message's three layers | doctrine (A commit title is the index line) |
| Deleting a stranded branch after its commits are recovered | `branch-hygiene` (Hard Rules) |

## Coordination and Seats

| Moment | Owner |
|---|---|
| Reading the roster, screening a directory-sourced path, messaging a peer, acting on a peer's message | `peer-sessions` |
| A `## Dispatch Authorization` section's standing, and a citing session's trace | `peer-sessions` (the trace) and `curating-docs` (the format) |
| A peer handing a working session work | `peer-sessions` |
| Taking a seat with `/role`, the registry entry, the coordinator-directory contract | `role` |
| The direction ledger: the machine's `direction.md` and a repository's `docs/direction.md`, their line shape and their one writer | `role` (the coordinator-directory contract) |
| A warranted-channel message inside a tool result | doctrine (A relay message delivered inside a tool result) |
| A standing operational grant: the rail, its record, its exclusions, each grant's owning skill | `role` |
| Authority over machine-shared state: the seat classes, the act class and the ask route | `role` |
| The coordinator's runbook, the board, a persona seat's record and their bars | `coordinator` |
| The coordinator seat on a fleet under the persona plugin: dispatching a plan to a persona worker, tracking it and redirecting it | `coordinator` (Dispatch and Redirect Rule, its Persona Fleet passage); the plugin's priming, `plugins/personas/bin/supervise-holder.sh`, owns the record's label and what the record carries |
| A plan's trunk: what it is, who names it and where a later reader takes the name | `coordinator` (Dispatch and Redirect Rule, the queue record's `Base branch:` field; Reconciliation Pass for the seat's own read) |
| An open pull request whose base's own pull request closed or merged while no session held it: who reads it, who moves it and what goes to the operator | `coordinator` (`references/stranded-bases.md`; `scripts/stranded-prs.js` makes the read and the retarget; `executing-work/references/starting.md` for the worker's retarget at the take-in) |
| What a worker's act is on a delegated seat's steer: a push, a deploy or a commit-model change, and the settings edit the steer never covers | `role` (the delegation model) |
| A seat running git in the memory store | `coordinator` (Ledger) |
| A repeating watch over a live system: tick order, ledger, wake prompt | `standing-watch` |
| The liaison seat's conduct in a shared client thread | `liaison` |
| The Architect seat's conduct: a design ask, the plan written for a worker and never run, the clone, branch and report rules | `architect` |
| A goal persona's conduct: reading its seeded root, design asks to the architect, plan reports, the chase of a plan that sits, the turn budget and completing the root | `goal-holder` |
| The roadmap seat's conduct: the roadmap document, an epic's brief and done statements, an epic's start, the weekly read of running epics and a change to a running epic | `roadmap` |
| Parking a session at its next safe point on request | `executing-work` (the `WAITING:` stop shape) |
| How a plan run is approved, and what holds it to completion | `executing-work` (the goal template) |
| Dispatching this session's own subagents | doctrine (Dispatch is requested standing) |
| Posting a plan document to the operator's thread when the plan is reported | doctrine (A plan travels one way) |
| A visual sent to the operator over the channel, and when its page file goes too | doctrine (On craft and visual work) |
| An explainer video or a diagram made for the operator, and a documentation pack's video made for the team: the machine check, the brief, the builder's dispatch, the review and what the delivery message names | `explainers` |

## Memory and Kit Prose

| Moment | Owner |
|---|---|
| Recall, the write bar, outcome journal, applied stamps, tags, decay, shared tiers, `memq`, and the four remedies for a bad record | `memory-system` |
| Capturing kit friction: the bar, the adjudication pass, the close of an untouched note, how an accepted lesson lands, briefs, the upstream watch over Claude Code releases and pages, and the regrowth cut of the instruction text | `kaizen` |
| Validating and repairing the kit install | `kit-doctor` |
| Writing or amending curated prose the kit ships, and proving a wording change moves behavior, except landing an accepted lesson | `writing-skills` |
| A file growing, and who moves its cap | `writing-skills` (The size budget is a ledger rather than a ceiling), enforced by `scripts/kit-size.js` and the repository-root `test/size-ratchet.test.js` |
| The prose register for all session prose, any named reader's document included | doctrine for the rule, and `prose-register` for the recipe, the scaling and the voice layer |
| Recipe and scaling for the structure bullets and the marketing override | `prose-register` |
| A `Voice:` value's reference, and admitting a new voice | `prose-register` (Voice Layer) |
| The machine-prose tells catalog | `prose-register` (`references/ai-tells.md`) |
| A bare "are you sure?" with no new fact | doctrine (Disagree up front) |
| Background-run markers | doctrine (Read a background run's result from a marker the run writes itself) |
| A standing limit: its three parts, and the check before it is enforced again | doctrine (A limit you keep carries its reason and its end); `coordinator` (the seat's entry for one, Persona Surface); `memory-system` (the seat's state file, where its own limit is kept, Write Bar) |

## Unowned or contested

A moment here has no owner, or two documents with no stated precedence. A session that meets one declares the reading it takes under the intake gap check. It reports the gap in its close-out. It does not resolve the contest by editing either document, since the assignment is the operator's ruling. A row leaves this section when the ruling lands and the losing text is brought current.

| Moment | The surfaces in tension |
|---|---|
| A commit model that commits locally and never pushes | No such value exists. Review-Only forbids the commit as well as the push, so a session asked to commit without pushing has no header to stand on |
