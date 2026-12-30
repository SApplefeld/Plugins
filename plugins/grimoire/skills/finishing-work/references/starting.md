# Starting the Finishing Pass

Part of the finishing-work skill, read before step 1 runs, together with the base ref paragraph under the main file's Steps heading.

**Take in the integration branch before step 1.** Fetch, and where it moved, merge it into the working branch, surfacing sibling-session conflicts. Do this under Branch-and-PR, under Commit-and-Push only on a worktree branch, and never under Review-Only. A branch whose pull request is based on another branch first takes step 7's stacked-parent bullet's read and retarget. Read `references/commit-model.md` before that read or the early restack below. The plan settles the ready ending before step 1 in two cases alone: a Chapter holds a line opening `Ending: ready`, or the plan's `Dispatch Authorization` or `Commit Model` reserves the merge for my own read. In either case, between the stacked-parent read and this update's fetch, run step 7's bullet opening "Restack before the ready" from its fetch through its retarget of the pull request to `<target>`, once, under that bullet's rules. This early run skips the wait for the docs commit. On the lanes its sections ran and after step 7's state read before a push, it pushes the branch plainly before the bullet's two readings, which must print one commit. Run the merge's lane beside step 1's run; where both are the whole gate, one run on the merged tree is both. No ending of the early run marks the pull request ready.

Under Commit-and-Push, walk `git log --reverse --format=%H -- <plan path>` and take the first hash whose plan file, read with `git show <hash>:<plan path>`, carries a line opening `### Chapter ` below the file's last line reading `## Chapters`. Read the file at each hash, never the diff, skipping a hash holding no file. The base ref is that hash's parent, resolved at derivation time (`git rev-parse <hash>^`) and recorded as the sha. Where that hash is the repository's root commit, the base ref is the empty tree (`git hash-object -t tree /dev/null`). In a Commit-and-Push session on a worktree branch, the base ref is the merge-base with the integration branch instead. Where no commit has appended a Chapter, the base ref is `HEAD`. Never derive it from the commit that added the plan doc.

Before spending the base ref, compare step 5's changeset listing, taken against it, one-directionally with the union of the plan's `Files in scope:` lines.

**Take step 6's switched-off cases before the changelog draft.** Steps 1 to 4 then cover a switch-on, steps 2 and 3 as its review round.

**Draft the changelog entry before step 1, where the plan owes one.** A plan owes an entry where it changes what a person who uses, installs or deploys the product observes of it.

Where an entry is owed, seed `docs/changelog/README.md` where it is missing, taking the trunk's copy where a merge meets one. Write the entry at the path the `curating-docs` taxonomy states, in the form the `prose-register` skill's Changelog Entry section states.

**A plan marked `Feature Pack: yes` takes the documentation pack through this pass, and one marked `QA Review: yes` the QA test guide**, the pack's documents written between steps 4 and 5, as `references/feature-pack.md` states.
