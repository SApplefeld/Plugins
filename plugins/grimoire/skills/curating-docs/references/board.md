# Plan Board Items

Part of the curating-docs skill: the rule a plan's DevOps board item follows, from the plan's writing to its end. Each other skill names its act at its own moment and points here.

## One Item per Plan

Every plan a session writes or runs has one item on its machine's DevOps board. The item's state follows the plan's state, so no one asks a session to bring the DevOps board level with the plan. `scripts/board-item.js` under the kit plugin root makes every act on a board item, and no skill tells a session to call `az boards` itself. The script takes the organization from the machine's records alone, never from the account the session runs under or from a connector.

## Machine Records

Two operator-tier records name a machine's DevOps board, the hostname lowercased in both names, and the operator sets both. The switch record, `<hostname>-board-updates-granted`, arms the role skill's board grant and carries nothing. The value record, `machine-devops-board-<hostname>`, names this machine in its `machine:` field, and its body holds four lines: `board:` a short name of 1 to 16 letters and digits, `organization:` the organization's address, `project:` the project's name, and `type:` the work item type a plan's item takes. A machine where either record is absent or not live, or where the value record names another machine or holds a line that is absent, empty or malformed, has no DevOps board.

## Header Line

A plan's header holds its board item on one line above the first `##` heading, which the script writes and an author never types. The line takes one of three values:

- `Board Item: <board> <id>`, such as `Board Item: Neo 1234`, the item's DevOps board by its short name and the item's id;
- `Board Item: none`, where the plan was written on a machine with no DevOps board, and the plan keeps it for its whole life;
- `Board Item: owed <board>`, where the item could not yet be created, naming the DevOps board of the machine where the plan was written.

## Read Before Acting

Before its first act on the DevOps board, a session reads the switch record and the value record, each with `memq get <name> --operator`. It acts on the DevOps board only where each read exits 0, prints the record and writes nothing to stderr. It accounts for each record's authorship from its `author:` line, as the self-publish grant's paragraph in the role skill's `references/grants.md` states, since the value record names the organization every act reaches. A session whose own chain wrote either record makes no act on the DevOps board and asks the operator. The script's own read of both records at each run is a second check and never stands in for this one. Where no live switch record answers, the machine has no DevOps board, and the read gates no run. Where the switch is live and a read fails, the session runs none of the script's verbs and names the failed read in the Chapter's `DevOps:` line. The session still runs the script at each moment, which calls nothing there, and `create` on a plan with no `Board Item:` line writes `Board Item: none`.

## Six Moments

Each moment names who acts and the script's verb. A Chapter records each run as `DevOps:` and the words the script printed after `board:`, such as `DevOps: ok comment`, save where the Ended moment names the pull request as the record.

- **Written.** The session that writes the plan runs `create` after the spec is written and before the plan's first commit, with the draft pull request's address as `--link` where it has one. An author with no checkout of the target repository runs it on its own copy of the plan, with `--repo`, before it hands the file over. The author's report of the plan names the item as `<board> <id>`, or says the machine has no DevOps board.
- **Draft opened.** The session that opens the draft pull request runs `link` with the pull request's address as its `--text`. A finishing pass that opens the plan's pull request, where no draft was open, runs `link` the same way. Where the plan holds an item, the pull request body's paragraph may end with `AB#<id>`, which links the two on a repository connected to the DevOps board. That link moves no item on the open ending, and no step relies on it.
- **Started.** The worker runs `move --to started` in its start, after its start walk. Where the record that handed it the plan carries a `Board Item:` line, it first writes that line into the plan's header in place of the owed line. It commits a header line the script wrote with its first Chapter.
- **Section closed.** Before the Chapter is written, the worker runs `comment` with the section's number and title, and with the branch's head commit where the commit model has committed the section's work by then. The Chapter takes the `DevOps:` line.
- **Ended.** In the finishing pass's commit-model step, before the ending, the session runs `move` and then `check` with one word: `ready` on the ready ending, on a Review-Only plan and, on a Branch-and-PR plan, before its landing push; `landed` on a Commit-and-Push plan. The final Chapter takes the `DevOps:` line of each run made before the ending. Those lines, and any `Board Item:` line those runs wrote into the plan's header, are a fill of the final Chapter, committed before the ending's push, or staged under Review-Only. On a Branch-and-PR plan whose landing push is accepted, the session then runs `move --to landed` and `check --expect landed` with `--item "<board> <id>"` read from the plan's header, so neither run writes the plan, and records the `DevOps:` line of each in the pull request comment that records the landed commit, which on Azure DevOps leads the pull request's description. That one comment carries them: the session adds no second comment, makes no commit after the landing push and makes no edit to the plan. An `owed` or `foreign` line from that move goes to the machine's coordinator as any owed update does, the comment carries the line as printed, and the pull request's close does not wait on it. A `behind` line from that `check` holds nothing, since the ending has passed: the session runs the `move` once more, the comment carries the last line as printed, and the close-out names the item, its state and the word `landed` to the operator. Where the header reads `owed <board>`, the session runs neither and tells the machine's coordinator the owed `move landed` as any owed update, and where it reads `none`, the session runs neither. Where the comment's write fails, the close-out carries the lines. Where the landing push is refused, the session runs nothing more, and the item stays at ready.
- **Abandoned.** The session that marks a plan Abandoned runs `move --to abandoned` in the same stretch. A session archiving an abandoned plan whose Chapters record no `DevOps:` line for that move runs it before the plan moves to the archive.

`move`, `comment` and `check` take `--item "<board> <id>"` in place of a plan's path. `link`, `comment` and `move` on a plan with no `Board Item:` line, or with an owed line, take `create`'s steps first, so a plan written or started before this rule gains its item then. The one exception is `move --to abandoned` on a plan with no line, which writes `Board Item: none` and calls nothing.

## Printed Lines

The script prints one line and exits with its code. The caller acts on the line:

| Line | Exit | What the caller does |
|---|---|---|
| `board: ok <verb>`, or `board: <name>` from `resolve` | 0 | Goes on |
| `board: none` | 0 | Goes on |
| `board: behind <id> <state>`, or `board: behind none`, from `check` alone | 1 | At the finish the ending holds: the session runs the `move` once more, and where `check` still prints `behind` it reports the item, its state and the expected word to the operator and waits. After an accepted landing push, the Ended moment's rule applies instead |
| `board: foreign <board>` | 2 | Goes on, writes no more than the Chapter's line, and tells its machine's coordinator in one message naming the plan's path and the board the line names. The item is on the other machine's DevOps board, and that machine's coordinator moves it to its end when its pass reads the plan's pull request as MERGED, or as CLOSED and landed by a push, which it reads only for a pull request its own records name in a repository it holds |
| `board: owed <verb>` | 3 | Goes on, and tells its machine's coordinator in one message naming the plan's path and branch, the item where there is one, and the owed verb with each flag and value it took, such as `--to landed` or `--text` and its text. An owed update holds no ending. An owed create stays the session's while it holds the plan: its own next `link`, `comment` or `move` on the plan's path takes `create`'s steps again |
| `board: usage` | 4 | The call itself is at fault, and the reason line on stderr names the fault |

A `move` line carries its word after the verb, such as `board: owed move started`. `create --print` creates the item as `create` does and writes no file, and its one line is the header line the plan would take: `Board Item: <board> <id>` at exit 0, or `Board Item: owed <board>` at exit 3 where the call failed. On a plan whose line already names an item, or reads `none`, it calls nothing and prints `board: ok create` or `board: none` at exit 0. On a machine with no DevOps board it calls nothing and prints `Board Item: none` for a plan with no line, or the plan's owed line as it stands, at exit 0. An owed line means the call may still have reached the DevOps board. So a `comment` run again after an owed line can add the same comment twice, and a `create` run again can make a second item the plan never records.

## Coordinator's Pass

The Coordinator seat keeps each owed update a session reports in its own record of what it owes: an entry on its goal tree for a persona's seat, and a line on the seat's board file for a plain kit session's seat. On each reconciliation pass it runs the owed verb again with the flags and values the message named, by the plan's path where it holds a checkout and by `--item` otherwise, and closes the entry on `ok`. `link` takes only a plan's path, so an owed `link` run by `--item` runs as `comment --item "<board> <id>" --text <the link's text>`, which adds the same one comment. An owed `create`, and the create an owed `move` or `comment` takes first on a plan whose line reads `owed <board>`, has one owner: the seat runs it only where no live session holds the plan, as its registry and goal-tree reads show, such as after its finishing session has ended, since a holding session's own next run takes `create`'s steps again. A plan has landed where the pass reads its pull request as MERGED, or as CLOSED and landed by a push as step 7 of finishing-work tests it. The seat runs `create --print`, which creates the item and writes no file, on a copy of the plan it writes under the plan's own file name in its scratch folder, since the item's description takes that name. It reads the copy from the plan's branch on origin with `git show origin/<branch>:<path>`, or, for a plan that has landed, from the trunk on origin at the plan's path there, its archived path where it was archived. Where it can read no copy, the entry stays open. On exit 0 the printed `Board Item:` line is the plan's item for every entry the seat holds on that plan and for every retry of one, so no later pass creates again while the seat's record holds the line. The seat keeps the line in its own record and sends it in the queue or take-in record that hands the plan to its next session, which writes it into the plan's header as the Started moment states. Where it writes no such record, and on a plan that has landed, which no session edits, it sends the line to none and the header keeps its owed line. The seat runs each owed `move` or `comment` on that plan with `--item` from its kept line, and closes an entry only once its verb prints `ok`, never at the create. Where the copy's line already names an item or reads `none`, `--print` prints no header line: the seat sends nothing, and runs an owed `move` or `comment` by `--item` from the copy's line where that line names an item. On exit 3 the entry stays open and the next pass runs it again, as it runs any owed update. On any other exit the entry stays open and the pass's report names it. For each plan that has landed and whose header names an item on its machine's DevOps board, or whose item the seat's own record holds, it runs `move --to landed`, with `--item` from that record where the header names none. That move changes nothing on an item already at its end. The seat runs it once for each plan, at the first pass that reads the pull request so, and notes that in its own records, so a later pass does not run it again. An owed result is kept as any owed update is. A landed plan with no `Board Item:` line and no item in the seat's record gets no item. On a machine with no Coordinator seat, an owed update and a ready plan's last move rest where they are until one is seated, since the finishing session of a ready plan ends before its merge.

## What It Never Does

The rule never reaches any of these acts, and the list is closed:

- an item for a section, a task or a finding;
- a write to any item but the plan's own;
- a delete of an item;
- a change to an item's assignee, area, iteration or priority;
- a read of the DevOps board for any use but the script's own verbs;
- a write through a connector or an MCP tool;
- a write by a session whose machine has no DevOps board;
- a write to a DevOps board other than its machine's.
