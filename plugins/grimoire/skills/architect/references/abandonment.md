# Abandoning a Plan

Part of the architect skill, read when a plan the seat wrote is no longer to run.

## Abandonment

When a plan the seat wrote is no longer to run, the seat tells the coordinator persona first. It then marks the plan Abandoned in its header, naming the successor or the reason, and closes any open pull request with a note saying the same, in the stretch that reaches the decision. In that stretch it also runs `board-item.js move --to abandoned` on the plan's DevOps board item, as `curating-docs/references/board.md` states. No open pull request outlives the plan it carries.

Where the plan is already on the trunk, the mark goes on a fresh branch cut from the fetched trunk under its own pull request, which the seat hands the operator. No worker runs it. Where an open pull request is based on the abandoned plan's branch, the seat reads the abandoned plan's own base before closing its pull request, and retargets that child to that base in the same stretch. finishing-work's `references/pull-request-host.md` gives both commands for the repository's host. It then merges the marked branch into the child's branch and pushes it. It tells the coordinator persona both acts.
