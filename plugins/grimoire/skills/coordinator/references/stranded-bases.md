# Stranded Bases

Part of the coordinator skill, read when `<plugin-root>/scripts/stranded-prs.js read` prints a line or exits other than 0.

## What the Read Prints

A pull request is stranded where its base is no long-lived branch and no longer has an open pull request. A repository names its long-lived branches in `docs/long-lived-branches.txt` on its default branch, one name to a line, a name ending `/*` admitting every branch under it. Where that file is absent or holds no entry, the script reads no pull request.

Each line holds six tab-separated fields: the class, the pull request's number, its head, its base, its target and the dropped base. The target is the first live base along the chain of bases. Act on a line only for a plan pull request the seat's board, its goal tree or a queue record names. Name any other line in the pass's report and carry it on the board until the read stops printing it.

## Landed Base

A `landed` line says every dead base under the pull request reached its own target. Where a worker's goal tree holds the plan's entry, send that worker one take-in record, and no second for that pull request while one the seat sent is open. It names the plan's path, its branch, the trunk, the pull request's number, and the words take-in and stranded base. The worker's start walk retargets and takes the target in, as `executing-work/references/starting.md` states. Hold the plan's trunk as the Reconciliation Pass states for any take-in.

Where no goal tree holds the entry, run `node <plugin-root>/scripts/stranded-prs.js retarget --pr <number>` in that placed repo and name the pull request in the pass's report. Leave the take-in to the plan's own start walk. The seat merges into no branch, pushes none and marks no pull request ready.

## Dropped Base

A `dropped` line says a base under the pull request was closed with its work never landed. Change nothing, and file one ask for each dropped base with `ask_open`, since a retarget would carry work nobody chose. The ask names the dropped base, each pull request the read prints on it, tracked or not, the target, and two choices. Keep moves each pull request onto the target with every dead base's work riding in it, not only the named base's. Drop closes each pull request. Give the seat's recommendation with its reason. File no second ask while one of the seat's own open asks names that base, and none for a dropped base and target the operator has already answered. Name in the pass's report a pull request the read still prints with an answered base and target.

Act on his answer for the tracked pull requests alone and name the others in the pass's report. On keep, send the take-in record above with the word dropped, the dropped base and target the ask named, and the line `Operator's answer: keep` added. Where no goal tree holds the entry, run `node <plugin-root>/scripts/stranded-prs.js retarget --pr <number> --dropped` instead. The walk or the seat passes `--dropped` only where a `<plugin-root>/scripts/stranded-prs.js read` run just before prints the pull request's line with that dropped base and target. Otherwise neither passes it, and only a line that now reads `landed` moves, as a landed line does. On drop, send a plan the architect persona wrote to that persona with his answer, and it abandons the plan as its own skill states. Close any other plan's pull request with a note naming his answer, and give its board item the abandoned move `curating-docs/references/board.md` states.

## Unknown and Failed Reads

On an `unknown` line or an exit other than 0, change nothing. In the pass's report, name the repository and the script's reason line, and give that repository's stranded state as cannot measure. Where a retarget the seat runs prints other than `retargeted <target>`, or exits other than 0, act no further on that pull request and name it in the report, since its base may already have moved.
