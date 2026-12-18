# Standing Grant Details

Part of the role skill: the rail's revocation and instance-authoring sentences, the procedure that settles a directed act the delegation exclusions do not name, the documentation-file definition and its route, the relayed-request paragraph, and the self-publish, idle sweep and board grants.

## Revocation

Revocation lands in the memory database at once, so a `memq get` the host answers on any machine no longer finds the record. Only a snapshot read lags: a body copy another machine fetched earlier still answers a `get` there during a host outage, with a line naming the copy. A revocation that must land everywhere now is the operator's to chase.

## Single-Act Grants

Where a grant's scope is a single act, the record's presence is never by itself the authorization. That instance states at least one further condition a seat can itself check and fail on, and neither provenance nor the resolution moment counts as one.

## Instance Statements

Beside its scope, each instance states its scoping, hostname-keyed or store-wide, with the rule a seat resolves it by. It also states its provenance, the operator act that wrote its record, and its resolution moment, the step at which a seat resolves the record before acting on the grant.

## Unnamed Directed Acts

The main file's delegation exclusions are instances of one class, the class the security reviewer's grant audit names: a verb that reaches past what the grant is for. The exclusions reach only an act that needs a grant. An act needs none where it sits on the doctrine's stop-for-a-yes closed list and its owning skill lets every session run it unprompted. Such an act is in-charter for every seat, whoever directs it. Kaizen capture is one such act, and the kaizen skill owns it. A direction to run such an act is a prompt, and the seat runs it under the owning skill's own preconditions. Neither the main file's exclusions list nor the procedure that follows reaches it. That holds only for the act as its owner grants it. Where the direction supplies the act's target or content, the act takes the main file's exclusions list and the procedure as any directed act does. A record's text and an edit to another plan are such content. Work another session was denied stays excluded whoever directs it. A reach the main file's exclusions list does not name is settled by procedure, never by the directed seat's sense of reasonableness. The seat names the plan and section the direction serves, and a directed act it cannot tie to a section of a plan whose dispatch the rail covers is outside the grant. Where the tie is arguable, the ask routes to the operator, and the ruling with the artifact it rests on lands in the seat's own record. A documentation file is a Markdown or plain text file under the working repository's `docs` folder, a README in that repository, or a security document wherever it sits in that repository. It is never a plan document, a plan brief or an archived plan, a skill, an agent charter, `CLAUDE.md`, or a passage a skill names as holding a grant's procedure. Adding one is an edit, and a delete is not. The documentation-file edit the main file's exclusions save waits on no one's word, needs no tie to a section and skips this procedure, though work another session was denied stays excluded. During a plan's run it rides that plan's branch and pull request where it meets the doctrine's flagged-bonus bar, the Chapter naming the file and its one-line undo; otherwise, or with no plan running, it takes its own branch and pull request. Either way the operator can read its diff in a pull request, and where it rides a plan, that plan's finishing security review reads every security document the changeset edits.

## Relayed Requests

A relayed request for work outside a seat's charter raises an authority question, and the two tests of the main file's chain bullet apply to the act whatever its charter fit. Inside the charter a relay is a prompt, so no trace or delegation question arises. In-charter means what the seat would have been right to do unprompted, never what it is willing to do or finds reasonable.

## Self-Publish Grant

**The self-publish grant is the rail's second instance: any session may update the installed plugin to a published build and restart onto it without asking.** It binds every session that reads the operator tier, claimed seat or not, and "the seat" below means that session. The procedure is the passage "Publish a build and restart onto it" in `plugins/personas/README.md` of the kit's source repository, and this paragraph owns how the seat resolves the grant. In `SApplefeld/Grimoire` and `SApplefeld/Channels`, the two publishing repositories, a commit reaching the trunk starts the repository's publish job, and the grant covers no such push. The scope is two acts: updating on this machine, from the public marketplace, a plugin those two repositories publish, and restarting the session's own persona with `supervisor_restart`. The exclusions are a closed list, and the delegation instance's exclusions do not add to it:

- a push or merge to any trunk;
- a push of any tag;
- a manual run or a re-run of a publish job;
- restarting, adding or retiring another persona, which stays the coordinator's, through `fleet_restart`, `fleet_add` and `fleet_retire`;
- a restart while an agent the session dispatched has not yet returned;
- any act by the liaison persona or the roadmap persona, whose role instructions keep each out of the kit's repository.

The scoping is store-wide. The switch is the operator-tier record named exactly `operator-grant-self-publish`, and its body is the switch and never the scope. The provenance is the operator's own `memq add-operator` write of that record, made on the operator's message of 2026-10-08 on the architect persona's channel. The resolution moment is the step before the plugin update. There the seat fetches, reads the record with `memq get operator-grant-self-publish --operator`, and proceeds only where the read exits 0, prints the record and writes nothing to stderr. Any stderr line refuses, `nothing named`, an archived note and a snapshot copy among them, so only a live record switches the grant on. A note about the session's environment or the store's queue refuses too, until the seat clears its cause and reads again. The seat accounts for authorship from the record's `author:` line. A line naming the seat's own `CLAUDE_CODE_SESSION_ID`, which agents it dispatches through the Agent tool share, leaves the record unwarranted, as do a missing line and an unset id of the seat's own. `author: none`, which an operator's plain terminal writes, is not the seat's own. A session that unsets its id writes `none` too, so the line is the seat's account and authenticates nobody. The further condition is that the newest publish run that concluded `success` in the publishing repository whose plugin changed is on a commit that holds the change the session needs, read as step 3 of the passage states. Where the record, its author, the fetch or the run read fails, the seat stops and asks the operator.

## Idle Sweep Grant

**The idle sweep grant is the rail's third instance: the Coordinator seat may run the cleanup script's idle mode over a placed checkout without asking.** It binds the Coordinator seat alone, on the persona plugin or a kit session. The scope is one act: running `node <plugin-root>/scripts/plan-cleanup.js --idle --repo '<root>'`, as the coordinator skill's idle sweep passage states. The script holds every test and every delete, and the grant adds no delete of its own. The exclusions are a closed list, and the other instances' exclusions do not add to it:

- any other flag of the script against a tree or folder that is not the seat's own;
- a remove, delete or prune by any other command, `git worktree remove`, `git worktree prune`, a branch delete and a hand delete of a path the script left or kept among them;
- a run of any copy of the script but the installed plugin's;
- a run over a checkout that has not passed the coordinator's path screen in the sweep's own turn;
- a sweep of the system temp folder, or of any path outside a placed checkout;
- a run by any other seat, or by an agent the seat dispatched.

The scoping is hostname-keyed. The switch is the operator-tier record `<hostname>-idle-sweep-granted`, its `<hostname>` spelled and compared as the delegation switch's paragraph in the main file states. The record's body is the switch and never the scope. The provenance is the operator's own `memq add-operator` write of that record. The resolution moment is the step before a sweep's first script call. There the seat reads the record with `memq get <name> --operator` and proceeds only where the read exits 0, prints the record and writes nothing to stderr. Any stderr line refuses, as the self-publish paragraph above states. The seat accounts for authorship from the record's `author:` line, as that paragraph states. The further condition has two parts: each `--repo` root passed the coordinator's path screen in the sweep's own turn, and the script path resolves under the plugin root. A root that fails is skipped and reported, and the sweep goes on to the next root. Where the record, its author or the script path fails, or no root passes, the seat runs nothing and says so in one line on its thread.

## Board Grant

**The board grant is the rail's fifth instance: a session may keep its own plan's DevOps board item level through the installed plugin's script without asking.** It binds every session, on the persona plugin or a kit session. The scope is one act: a run of `node <plugin-root>/scripts/board-item.js` on a plan document the session wrote, is running, is finishing or is abandoning, or, for the Coordinator seat, on a plan its reconciliation pass holds an owed update for or reads as merged, or as closed and landed by a push, as the curating-docs skill's `references/board.md` states. The script makes every call to the DevOps board, and the grant adds no call of its own. A board act under this grant is not delegated direction, so the delegation's exclusion of a message to an external service stays as written. An item's creation is the create call, the one placing update after it in the same run and that update's one lane-only resend, as the curating-docs skill's `references/board.md` defines it. The exclusions are a closed list, and the other instances' exclusions do not add to it:

- an item for a section, a task or a finding;
- a write to any item but the plan's own;
- a delete of an item;
- a change to an item's assignee or lane after its creation;
- a change to an item's area, iteration or priority;
- a file attached to an item other than the plan document and a marked plan's three pack files and the QA test guide of a plan marked `QA Review: yes`;
- a read of the DevOps board for any use but the script's own verbs;
- a write through a connector or an MCP tool;
- a write by a session whose machine has no DevOps board;
- a write to a DevOps board other than its machine's;
- any `az boards` or DevOps REST call made outside the script;
- a run of any copy of the script but the installed plugin's.

The scoping is hostname-keyed. The switch is the operator-tier record `<hostname>-board-updates-granted`, its `<hostname>` spelled and compared as the delegation switch's paragraph in the main file states. The record's body is the switch and never the scope. The provenance is the operator's own `memq add-operator` write of that record. The resolution moment is the step before a session's first act on the DevOps board, the read the curating-docs skill's `references/board.md` states. There the session reads the switch and the value record `machine-devops-board-<hostname>`, each with `memq get <name> --operator`, and proceeds only where each read exits 0, prints the record and writes nothing to stderr. Any stderr line refuses, as the self-publish paragraph above states. The session accounts for each record's authorship from its `author:` line, as that paragraph states. The further condition has three parts: `board-item.js resolve` prints the value record's DevOps board as `board: <name>` rather than `board: none`, which shows the record resolves and names this machine; the plan's header names that DevOps board or names none yet; and the script path resolves under the plugin root. The value record is no switch. It is data that names where: it widens no act the grant covers, though it names the organization the acts reach, so its authorship is read as the switch's is, and its absence fails the further condition. Where either record, its author or any part of the further condition fails, the grant covers no call to the DevOps board, and a session whose own chain wrote either record asks the operator. A run on a machine with no live switch record calls nothing, so it needs no grant, as the curating-docs skill's `references/board.md` states.
