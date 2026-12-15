# Stranded Bases

Part of the coordinator skill, read when `<plugin-root>/scripts/stranded-prs.js read` prints a line or exits other than 0.

## What the Read Prints

A stranded pull request is an open pull request whose base is neither a long-lived branch nor the head of an open pull request, and whose base's own pull request the host no longer reads open. A repository names its long-lived branches in `docs/long-lived-branches.txt` on its default branch, one name to a line, a name ending `/*` admitting every branch under it. The script makes no pull request read where that file is absent or holds no entry.

Each line holds six tab-separated fields: the class, the pull request's number, its head, its base, its target and the dropped base. The target is the first live base along the chain of bases: a long-lived branch, the head of an open pull request in this repository, or a remote branch with no pull request of its own. The seat acts on a line only for a plan pull request its board, its goal tree or a queue record names. Any other line is named in the pass's report and carried on the board until the read stops printing it.

## Landed Base

A `landed` line says every dead base under the pull request reached its own target. Where a worker's goal tree holds the plan's entry, the seat sends that worker one take-in record. It names the plan's path, its branch, the trunk, the pull request's number, and the words take-in and stranded base. The worker's start walk retargets and takes the target in, as `executing-work/references/starting.md` states. The seat holds the plan's trunk as the Reconciliation Pass states for any take-in. While a take-in record it sent for a pull request is open, the seat sends no second one.

Where no goal tree holds the entry, the seat runs `node <plugin-root>/scripts/stranded-prs.js retarget --pr <number>` in that placed repo and names the pull request in the pass's report. The take-in then waits for the plan's own start walk. The seat merges into no branch, pushes none and marks no pull request ready.

## Dropped Base

A `dropped` line says a base under the pull request was closed with its work never landed. A retarget would carry that work into the child's pull request with nobody having chosen it. The seat files one ask for each dropped base, with `ask_open`, and changes nothing. The ask names the dropped base, each pull request the read prints on it, tracked or not, the target, and two choices. Keep moves each pull request onto the target with every dead base's work riding in it, not only the dropped base the line names. Drop closes each pull request. The ask carries the seat's recommendation with its reason. The seat files no second ask while one of its open asks names that base, and none for a dropped base and target the operator has already answered. A pull request the read still prints with an answered base and target is named in the pass's report.

The seat acts on his answer for the tracked pull requests alone and names the others in the pass's report. On his answer to keep, the seat sends the take-in record above with the word dropped, the dropped base and target the ask named, and the line `Operator's answer: keep` added. Where no goal tree holds the entry, the seat runs `node <plugin-root>/scripts/stranded-prs.js retarget --pr <number> --dropped` itself. The walk or the seat passes `--dropped` only where a `<plugin-root>/scripts/stranded-prs.js read` run just before prints the pull request's line with that dropped base and target. Otherwise neither passes it, so a line that now reads `landed` moves as a landed line does, and nothing else moves. On his answer to drop, a plan the architect persona wrote goes to that persona with his answer, and it abandons the plan as its own skill states. Any other plan's pull request the seat closes with a note naming his answer, and its board item takes the abandoned move `curating-docs/references/board.md` states.

## Unknown and Failed Reads

An `unknown` line and an exit other than 0 change nothing. The pass's report names the repository and the script's reason line, and gives the stranded state of that repository as cannot measure. Where a retarget the seat runs prints other than `retargeted <target>`, or exits other than 0, the seat acts no further on that pull request and names it in the pass's report, since its base may already have moved.
