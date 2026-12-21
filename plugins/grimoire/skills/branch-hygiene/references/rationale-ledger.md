# Rationale ledger: branch-hygiene

This file is the rationale ledger for the documents the `branch-hygiene` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/branch-hygiene/SKILL.md

This document is the kit's branch-hygiene procedure: it tells a session how to sweep local branches and worktrees left over after Branch-and-PR efforts, and how to recover branches whose commits never reached the trunk. It owns three moments: deciding which local branches and Claude Code worktrees may be auto-deleted (the safe set and the protected set), running the reap-and-report procedure itself, and recovering a stranded post-merge branch onto a fresh recovery branch with a new PR before any delete. It also owns the optional remote-side companion setting. A session loads it as a `named-trigger`: the frontmatter says to use it when cleaning up leftover branches or worktrees, or when the SessionStart nudge flags reapable or stranded branches, with triggers listed for branch cleanup, reaping or pruning merged branches, recovering stranded post-merge commits, and worktree cleanup.

Extracted at `6bc07fb`: whole document (`skills.branch-hygiene.SKILL.md`). Redrafted on 2026-09-26 by section 9 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `47e74f8f` with its fix round at `5288cfb5`, so every live entry's `passage:` line quotes the text at `5288cfb5` and the `flag:` lines record that pass's flags. Amended by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which removed the goal leash: C016's reason names the probe by its new file name. Amended by `docs/archive/claude-kit_stacked-pr-base_spec_v1.md` section 1 on 2026-10-06, which made the integration branch a branch's pull request base first: C007 and C012 quote the new text, and C036 to C039 are new. Amended by `docs/archive/claude-kit_stacked-pr-base_spec_v1.md` section 4 on 2026-10-06, which sent a merged pull request whose base had already landed when it merged to the fallback: C040 carries it, and C007's reason points at it. Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 4 on 2026-10-25, which stated that the skill reaches no tag: DB001 added under the plan's letters DB. Its round 1 fix named the git config that prunes tags on a plain `--prune` fetch: DB001 gains that passage. Amended by `docs/plans/claude-kit_merged-plan-reap_spec_v1.md` section 1 on 2026-11-01, which named the three hazards the fleet's checkouts showed on 2026-10-31: MR001 to MR003 added under the plan's letters MR. Its round 1 fix printed the Windows commands as run from Git Bash, bounded the unlinking and the detached nested case, and widened the live-seat check: MR003 now carries step 5's passage. Amended by `docs/archive/claude-kit_reap-compare-and-delete_spec_v1.md` section 1 on 2026-11-02, which made every delete a compare-and-delete on a tip read once: C014, C016, C030 and DB001 quote the new text. Amended by `docs/archive/claude-kit_quoted-host-and-link-operands_spec_v1.md` section 2 on 2026-11-09 (AU001 below, with MR001 rewritten in place). Its finishing pass on 2026-11-09 added the `find` listing report to the reparse-point bullet: MR001 and AU001 quote the new text. Amended by `docs/archive/claude-kit_quoted-branch-operands_spec_v1.md` section 1 on 2026-11-09, which writes every branch-name operand in this skill's commands as a single-quoted literal and reports and leaves a name holding a quote character: C041 added, renamed BQ001 on 2026-11-13 under the plan's letters BQ. Amended by `docs/plans/claude-kit_cleanup-at-finish_spec_v1.md` section 2 on 2026-11-10, which names finishing-work's step 10 as the clearing of a finished plan's worktree (BD001 below). Amended by `docs/plans/claude-kit_misread-branch-names-are-reported_spec_v1.md` section 1 on 2026-11-11, which reports a local branch whose name `gh` reads as a pull request number and leaves it unreaped (BF001 below). Amended by `docs/plans/claude-kit_work-folders-and-git-reads_spec_v1.md` section 2 on 2026-11-13, which has the Safe Set read the index bits before a worktree is reaped: BS001 added under the plan's letter BS, and BD001's reason reworded to the read. Amended by `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1 on 2026-11-16, which says which checkout is a session's own and who sweeps it, and has step 4's registry read leave out an entry in another checkout of the repository and the sweeping seat's own earlier entry: CB001 to CB006 added under the plan's letter CB, and MR003 rewritten in place to its bullet as it now reads, its `source:` line re-pointed to line 36. The new section moved every later line of the source down ten. Its round 1 fix on the same day made the ownership read run once before any delete or remove, tied steps 4 and 5's ownership wording to the definition, kept a plan's own worktree and branch the session's own under finishing-work's per-worktree test, named step 5's recipient for the Worker seat, and made step 4's folder-name skip narrow with counting as the default: CB007 to CB009 added, and CB002, CB004, CB006 and MR003 rewritten in place. The same fix re-pointed the `source:` line of every live entry whose passage the section moved to the line where that passage now starts. Amended by `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` section 4 on 2026-12-10, landed at `af75563f`, which cut the units both cold readers did not rank above the line: its retired and rewritten entries carry `landed: af75563f section 4` save where the restore below returned an entry whole, and `source:` lines were left as they stood save where that restore re-pointed them. Amended by `docs/archive/grimoire_cold-read-restores_spec_v1.md` section 1 on 2026-12-10, which restored the cut units the architect seat's review named: C010, C015, C020, C039, BS001, CB002, CB006 and CB009 return to their text before the cut, each passage quoting the restored words, C016, C040 and MR003 quote the restored text with a `landed:` line naming the plan, and each of those entries' `source:` line points at where its passage now starts. Amended on 2026-12-20 by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4: C007, C038, C040 and BF001 rewritten in place to their keys, provenance, reasons and passages as they now read. The Safe Set read names its acts and points at finishing-work's `references/pull-request-host.md` for each host's command, and a failed read is a stop on either host. The words change within their line, so no `source:` line moved.

### C001
- key: Sweep only branches and worktrees whose work has already landed, and leave everything else untouched.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:8
- provenance: 971042a 2026-06-23, the branch-hygiene plan (docs/archive/claude-kit_branch-hygiene_spec_v1.md), whose root cause was that finishing-work's Branch-and-PR teardown never fires because the merge lands on the platform after the session ends.
- verdict: rewrite
- landed: 617317a section 43
- reason: The lead paragraph restates the safe set and the hard rules that follow; it compresses to one sentence pointing at them, and the why-they-pile-up sentence lives here: in a strict-PR shop the merge happens outside the session, so cleanup must be a later reaper keyed on the merge having happened. Lands at line 8 (section 43's close) as "This sweeps local branches and worktrees whose work has already landed and leaves everything else alone, under the conditions The safe set and Hard rules below state.", one sentence composed from the three proposed lines read together, the third governing and agreeing with the first two; the why-they-pile-up sentence is gone from the document and this reason carries its why.
- proposed: Compress line 8 to one lead sentence that names the sweep and points at The safe set and Hard rules for the conditions; drop the restated conditions from the lead.
- proposed: Move the why-they-pile-up sentence to the ledger and merge the remainder into A001's one-sentence lead.
- proposed: Folded into A001's lead sentence.
- baseline-test: yes
- passage: This skill sweeps local branches and worktrees whose work has landed, under Safe Set and Hard Rules, and leaves everything else alone.

### C002
- key: Auto-remove only what you can verify is merged.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:8
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1's tightening of the auto-delete trigger to verified-merged membership only.
- verdict: retire
- landed: 617317a section 43
- reason: Duplicate of C006 (the safe-set condition) and C030 (the membership test); both owners carry the rule whole with the ref and the command, so the lead's copy adds nothing a session needs. Retired at section 43's close: the clause is gone with line 8's third sentence, C006 (line 14) and C030 (line 40) carrying the rule.
- proposed: (via A005) Delete the "auto-removes only what it can verify is merged" clause from line 8; C006 and C030 carry it.
- baseline-test: yes

### C003
- key: Never force-delete an unmerged branch or a dirty worktree.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:8
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1 and Chapter 3 (the `-d` and `worktree remove` refusal paths verified on a fixture).
- verdict: retire
- landed: 617317a section 43
- reason: Duplicate of C030 and C031, which name the commands the prohibition applies to and the report as the alternative; the lead's copy carries neither. Retired at section 43's close: the clause is gone with line 8's third sentence, C030 (line 40) and C031 (line 41) carrying the rule.
- proposed: (via A007) Delete the "never force-deletes an unmerged branch or a dirty worktree" clause from line 8; C030 and C031 carry it.
- baseline-test: yes

### C004
- key: Recover stranded branches before sweeping anything else.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:10
- provenance: c800e05 2026-06-26, whose message does not narrate it; the diff adds the stranded intake paragraph and the recovery section as the after-the-fact net for the merge-strand-guard incident (post-merge doc commits on a branch whose remote was deleted), which the nudge hook detects.
- verdict: rewrite
- landed: 617317a section 43
- reason: The nudge invites a reap at session start and a stranded branch pruned in that reap loses commits the trunk never received; this ordering is what keeps the sweep from running first. It orders recovery against the sweep, where C022 orders it against the single delete, so the two are not one rule twice. Flipped to rewrite at section 43's close by C005's retire, which took 'are a data-loss risk and' from inside the sentence: the priority rule and its ordering are unchanged.
- proposed: Stranded branches take priority: recover them before sweeping anything.
- passage: Stranded branches take priority: recover them before sweeping anything.

### C005
- key: Treat stranded branches as a data-loss risk, so give them priority over reapable ones.
- class: rationale-example
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:10
- provenance: c800e05 2026-06-26, with the merge-strand-guard plan (docs/archive/claude-kit_merge-strand-guard_spec_v1.md) as the incident: records written after a fast merge stranded off the integration branch with no signal.
- verdict: retire
- landed: 617317a section 43
- reason: The priority rule (C004) is obeyable without the data-loss clause, which is its why: a stranded branch holds commits nowhere else, so deleting it is the one unrecoverable act in this skill, and that is why recovery precedes any sweep. Retired at section 43's close: 'are a data-loss risk and' is gone from line 10 and C004's sentence reads "Stranded branches take priority: recover them before sweeping anything.", which C004's entry records.
- proposed: Drop "are a data-loss risk and" from line 10, leaving the priority rule and its ordering; the reason lives in this ledger.
- baseline-test: yes

### C006
- key: Auto-reap a local branch only if it is verified merged into the integration branch.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1: the spec's "upstream gone OR ancestor" trigger was tightened at build to verified-merged only, since a gone-but-unmerged branch may be squash-merged elsewhere or abandoned.
- verdict: rewrite
- landed: 617317a section 43
- reason: The rule stays; the paragraph splits one mechanic per sentence and its parenthetical moves here: `git branch --merged` is reliable because the kit's repos use regular merges, under which a landed branch's tip is an ancestor of the integration ref; a squash-merge repo would defeat it, which the merge-strand-guard plan lists as out of scope. Lands at line 14 (section 43's close) with the regular-merges parenthetical gone; the one-sentence-per-condition shape the proposal orders was already the line's shape at HEAD, so the three sentences stand as they were, C007's now closing on a period, which C007's entry records.
- proposed: Split line 14 into one sentence per condition (branch, integration ref, worktree) and move the regular-merges parenthetical to the ledger.
- baseline-test: yes
- passage: A local branch is auto-reaped only if it is **verified merged into the integration branch**.

### C007
- key: For a branch with no open or merged pull request, a remote with no such read, or a merged pull request whose base is gone after the fetch or already an ancestor of the fallback (`git merge-base --is-ancestor origin/<base> <fallback>`), take the integration branch as `origin/develop` if it exists, else `origin/main`, else `origin/master`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach paragraph 3: in NEO a feature branch lands via PR into `develop` and `develop` reaches `main` later behind a full test run, so `develop` is the integration target where it exists. Amended by docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06: the order became the fallback for a branch with no pull request, C036 carrying the pull request base clause that now comes first. Amended by docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 4, 2026-10-06: a merged pull request whose base had already landed when it merged takes the fallback too, in its own sentences, which C040 carries. Made host-neutral by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4, 2026-12-20, which moved its pull request commands to finishing-work's `references/pull-request-host.md`.
- verdict: rewrite
- landed: 617317a section 43
- landed: `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4
- reason: The fallback order encodes a real repo topology (develop ahead of main) and the nudge hook resolves only this order, so a branch it flags as stranded is re-read against its pull request base (C036) before recovery; the safe set owns the definition and step 2 points at it after the rewrite. Flipped to rewrite at section 43's close by C006's rewrite, which took the regular-merges parenthetical after the clause. The stacked-pr-base plan then made the order the fallback, also for a base that no longer resolves, since a merged pull request keeps naming a parent branch the host deleted on its merge, and a parent that already landed but kept its branch would hide work that never reached the trunk. A closed pull request's base is no integration branch, since its work landed nowhere through it, so a branch whose pull requests all closed unmerged takes the fallback, and a remote no host CLI reads has no read at all. A child merged into a parent that had already landed and kept its branch also takes this fallback, by C040, since the ancestor condition does not catch that parent. The read's commands sit in finishing-work's `references/pull-request-host.md`, which gives each on GitHub and on Azure DevOps, so the sentence names the act and the repository's host picks the command.
- proposed: For a branch with no open or merged pull request, a remote with no such read, or a merged pull request whose base is gone after the fetch or already an ancestor of the fallback (`git merge-base --is-ancestor origin/<baseRefName> <fallback>`), the integration branch is `origin/develop` if it exists, else `origin/main`, else `origin/master`.
- passage: For a branch with no open or merged pull request, a remote with no such read, or a merged pull request whose base is gone after the fetch or already an ancestor of the fallback (`git merge-base --is-ancestor origin/<base> <fallback>`), the integration branch is `origin/develop` if it exists, else `origin/main`, else `origin/master`.

### C008
- key: Reap a worktree only if it lives under `.claude/worktrees/`, sits on a reapable branch, and has a clean working tree.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:26
- provenance: 971042a 2026-06-23, the branch-hygiene plan: `.claude/worktrees/` is Claude Code's own convention observed in the NEO session, and worktrees elsewhere may be the operator's own.
- verdict: keep
- reason: The path bound keeps the reaper off hand-made worktrees and the clean bound keeps it off uncommitted work; the safe set owns these conditions and step 4 keeps the commands and the clean test after the rewrite, its worktree clause pointing here for the bounds (corrected in place at section 43's close).
- passage: A worktree is reaped only if it lives under `.claude/worktrees/`, sits on a reapable branch, and has a clean working tree.

### C009
- key: Never touch `develop`, `main`, `master`, the current branch, or the repo's default branch.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:28
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach and Section 1 (the protected set by name). Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- landed: 617317a section 43
- reason: This list and Hard rule 3 each name a member the other omits (the default branch here, a worktree outside `.claude/worktrees/` there); this line becomes the one whole protected list and Hard rule 3 points at it, so a session reading either surface sees every member. Lands at line 16 (section 43's close) as "Protected, never touched no matter what: `develop`, `main`, `master`, the current branch, the repo's default branch, and a worktree outside `.claude/worktrees/`.", the one whole list of six members; Hard rule 3 (C032) points at it.
- proposed: (via A017) The safe set's protected line (C009) gains the outside-worktree member; Hard rule 3 (C032) becomes a pointer at that line.
- baseline-test: yes
- passage: Protected, never touched: `develop`, `main`, `master`, the current branch, the repository's default branch, and a worktree outside `.claude/worktrees/`.

### C010
- key: Run `git fetch --prune` first so the integration ref and remote-tracking refs are current.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:30
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 4: a no-fetch pass stayed silent because the local `origin/develop` was stale while the merge had landed on the platform.
- verdict: keep
- reason: No finding. The merged set is only as true as the last fetch, and the recorded incident is exactly a stale ref hiding a landed merge.
- passage: 1. `git fetch --prune` to refresh the integration and remote-tracking refs.
- flag: weak-reason

### C011
- key: Stop and report, deleting nothing, if the fetch fails or no integration ref resolves.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:32
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Section 1 acceptance ("a non-repo or git failure is reported, not fatal") and Chapter 4's stale-ref incident. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- reason: A blast-radius gate: with stale or absent merge state the sweep cannot tell merged from unmerged, and the delete it would run is unrecoverable for an unmerged branch. No hook enforces it; the nudge hook fails open and never deletes.
- passage: If `git fetch --prune` fails or no integration ref resolves, stop and report without deleting.

### C012
- key: Resolve the sweep's integration ref as the safe set's fallback.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:33
- provenance: 971042a 2026-06-23, the branch-hygiene plan, installed with C007 in the same commit. Key amended by docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06.
- verdict: rewrite
- landed: 617317a section 43
- reason: Step 2 restates C007's list with no command of its own; it becomes a pointer at the safe set's definition, which is safe because the list survives whole in C007 and the nudge hook. Lands at line 21 (section 43's close) as "2. Resolve the integration ref in the order The safe set above gives.", the list surviving whole on line 14 and in hooks/branch-reaper-nudge.js. The stacked-pr-base plan narrowed it to the sweep's ref, the fallback, since the safe set now resolves a pull request base per branch and the sweep needs one ref for every branch (C037).
- passage: 2. Resolve the integration ref for the sweep, the fallback under Safe Set.

### C013
- key: Compute the merged set with `git branch --merged <integration-ref>`, then drop the protected names and the current branch's `*` line.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:34
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1 (the merged set as the only trigger) and Chapter 3 (the set verified to drop `develop` and `main` on a fixture).
- verdict: keep
- reason: No finding. This is the mechanical test the whole safe set rests on, and the nudge hook computes the same set (`branch --merged <integ>`).
- passage: 3. Compute the merged set: `git branch --merged <integration-ref>`, minus the protected list.

### C014
- key: Read each merged branch's tip once with `git rev-parse --verify refs/heads/<name>`, and test its ancestry on that same read, before removing anything.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:35
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach: every removal reports its restore command because the commits are already on the integration branch. The coordinator persona's finding of 2026-11-01 on its record -254, and `docs/archive/claude-kit_merged-plan-reap_spec_v1.md` Chapter 2's Failed approaches, its round 2 and round 3 lessons: a tip read twice is two moments, and `git branch -D` compares nothing.
- verdict: keep
- reason: The one read is the value the ancestry test judges, the delete compares and the restore line names, so a commit landing after it makes the delete refuse rather than vanish under a restore line naming the older tip. Step 3's `--merged` read stays the trigger, and this read is what the delete rests on. A failed read is a report, so a branch whose ref cannot be read is never deleted on a stale value.
- passage: 4. For each merged branch, read its tip once, `<sha>`, with `git rev-parse --verify refs/heads/<name>`, and confirm `git merge-base --is-ancestor <sha> <integration-ref>` exits 0, either read failing leaving the branch reported.

### C015
- key: Remove a merged branch's worktree with `git worktree remove <path>` and no `--force`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:33
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 3 and Chapter 4 (the operator chose to auto-remove worktrees too; dirty ones are skipped and git refuses them without `--force`).
- verdict: rewrite
- landed: 617317a section 43
- reason: The command and the `status --porcelain` test stay; the restated location and branch conditions leave, since the safe set (C008) owns them. Without `--force` git itself refuses a dirty tree, which is the safety this step rests on. Lands at line 23 (section 43's close) as "If it has a worktree the safe set admits and that tree is clean (`git -C <path> status --porcelain` is empty), `git worktree remove <path>` without `--force`.", the location bound 'under `.claude/worktrees/`' having left for a pointer at the safe set, which owns it, after round 1's blind lens read the bare clause as removing any clean worktree; C014's and C016's sentences on the line are unchanged.
- passage: If the safe set admits its worktree, remove it

### C016
- key: Delete the branch with `git update-ref -d refs/heads/<name> <sha> --no-deref` on the tip step 4 read, after `git worktree list --porcelain` exits 0 and names no checkout of it, and where the delete exits 0 clear its config with `git config --remove-section branch.<name>`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:33
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1: the delete is safe only because the trigger was tightened to verified-merged membership. The coordinator persona's finding of 2026-11-01 on its record -254, and `docs/archive/claude-kit_merged-plan-reap_spec_v1.md` Chapter 2's Failed approaches, its round 2 and round 3 lessons: a tip read twice is two moments, and `git branch -D` compares nothing. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which restored the cut units the architect seat's review named; the passage quotes the file's text.
- verdict: rewrite
- landed: 8311a3324 section 1
- landed: af75563f section 4
- reason: The doctrine's stop-for-a-yes does not bar this delete: the ownership map assigns what may be deleted without asking to this skill, the operator's Chapter 4 ruling licensed the auto-reap, the SHA from step 4 is the rollback, and test/probes/merged-plan-branch-delete-at-the-end-of-a-run.md resolves the moment to delete without asking. `update-ref -d` with the old value is git's one conditional delete, so a tip that moved since the read is refused rather than deleted. It keeps no refusal of a checked-out branch, so the porcelain read restores that refusal and counts only on exit 0. It follows a symbolic ref unless given `--no-deref`, so a merged branch that is a symbolic ref would delete the branch it names, `main` among them, where `git branch -D` removed only the symbolic ref; section 1's round 1 review found this, and a probe on git 2.55.0 showed both behaviors. git takes the flag after the operands. `update-ref -d` also leaves the `branch.<name>` section that `git branch -D` removed, shown on git 2.55.0 on 2026-11-08, so the removal follows each delete that exits 0 and a missing section's exit 128 is tolerated. Any other non-zero exit is a report, since a held `.git/config.lock` exits 255 and leaves the section, probed on git 2.55.0.windows.3 on 2026-11-09. The removal never precedes the delete, since a refused delete leaves a live branch that keeps its upstream. test/doctrine-parity.test.js pins the form and the removal's presence in step 4 and Hard rule 1, not its order.
- passage: Then, where `git worktree list --porcelain` exits 0 and prints no line equal to `branch refs/heads/<name>`, run `git update-ref -d refs/heads/<name> <sha> --no-deref`, which refuses where the tip moved since the read and never follows a symbolic ref to the branch it names. Where the delete exits 0, run `git config --remove-section branch.<name>`, which removes the branch's `remote`, `merge` and `pushRemote` settings that `update-ref` leaves standing. It exits 128 where the branch had no section, and that exit is no report. Any other non-zero exit is a report naming the branch, whose section stays.

### C017
- key: Report in two parts: what was reaped, and what was left for the operator with the reason.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:39
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Goal ("reporting what it removed with an undo and listing anything unmerged or dirty for Scott to decide").
- verdict: keep
- reason: The two-part report is the blast-radius gate's shape: the left-for-you half hands every non-verified delete to the operator, and no hook produces this report.
- passage: 5. Report in two parts:

### C018
- key: In the Reaped part, list each branch and worktree removed with `restore: git branch <name> <sha>`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:40
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach (`git branch <name> <sha>` brings a reaped branch back).
- verdict: keep
- reason: This is the report's owner of the restore line; Hard rule 4 (C033) retires as its third statement. The why, kept here: a reaped branch's commits are already on the integration branch, so recreating the ref at the recorded SHA restores it fully.
- passage: - **Reaped:** each branch and worktree removed, with `restore: git branch <name> <sha>`.

### C019
- key: In the Left-for-you part, list with reasons any branch whose upstream is gone but is unmerged, any likely-stranded branch ahead of the integration ref whose PR merged, any unmerged branch, any dirty worktree, and any reapable-looking worktree outside `.claude/worktrees/`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:41
- provenance: 971042a 2026-06-23 installed the list (Chapter 1's demotion of "upstream gone" to report-only); 9b562c0 2026-06-23 added the stranded case per the merge-strand-guard plan Section 2. `docs/plans/claude-kit_misread-branch-names-are-reported_spec_v1.md` section 1 added the reported number-shaped branch (BF001). Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- reason: Each category is a class whose delete could lose commits (squash-merged elsewhere, abandoned, stranded, dirty, or the operator's own worktree), so each is reported and held; the gate is blast-radius and stays.
- passage: **Left for you, with the reason:** a branch with its upstream gone but unmerged; a branch ahead of the integration ref whose pull request merged, likely stranded (see Stranded Branch Recovery); any other unmerged branch; any dirty worktree; any reapable-looking worktree outside `.claude/worktrees/`; a local branch the Safe Set read reported for a name `gh` would read as a pull request number.

### C020
- key: List the left-for-you items and do not delete them.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:39
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1 and Out of Scope ("Reaping unmerged or abandoned branches automatically... may hold unsalvaged work").
- verdict: keep
- reason: A blast-radius gate on an unrecoverable delete; it governs the report while C030 governs the delete license, so the two are not one rule twice.
- passage: List them and delete none.

### C021
- key: Show a suspected stranded branch's commits with `git log origin/<integration>..origin/<branch>` and recover them via a new doc PR before deleting.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:41
- provenance: 9b562c0 2026-06-23, the merge-strand-guard plan Section 2 (flag an ahead-and-merged branch as a likely strand), written when the stranded remote branch still existed; c800e05 2026-06-26 then defined stranded at intake as remote-gone and added the recovery section. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- landed: 617317a section 43
- reason: The bullet's `origin/<branch>` form does not resolve for a branch whose remote is gone, which is the case the intake paragraph and the nudge hook define; the recovery section's `<integration-ref>..<branch>` form works either way, so the bullet keeps its detection condition and points at that section for the command and the route. Lands at line 26 (section 43's close) as "(likely stranded post-merge commits; recover them under Recovering a stranded branch below)", the detection condition before it unchanged; C019's and C020's sentences are unchanged.
- proposed: (via A029) Replace the parenthetical's command and abbreviated route on line 26 with a pointer at the recovery section, keeping "ahead of the integration ref and whose PR has already merged" as the detection condition.
- baseline-test: yes
- passage: a branch ahead of the integration ref whose pull request merged, likely stranded (see Stranded Branch Recovery)
- flag: stale

### C022
- key: Recover a stranded branch's commits before deleting it.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:45
- provenance: c800e05 2026-06-26 (the diff, not the message), as the manual recovery the merge-strand-guard plan left out of scope ("Auto-recovering stranded commits... Scott releases it").
- verdict: keep
- reason: Branch-hygiene owns recovering stranded commits per the ownership map; the lead-in is three words and the executable condition is step 5, so there is nothing to compress. The delete of a stranded branch is the one act in this skill that destroys commits held nowhere else.
- passage: Recover a stranded branch's commits before deleting it.

### C023
- key: Confirm the stranded commits with `git log --oneline <integration-ref>..<branch>`.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:47
- provenance: c800e05 2026-06-26; the nudge hook (plugins/grimoire/hooks/branch-reaper-nudge.js line 151) names the same command.
- verdict: keep
- reason: The local-pair form is the one that works whether or not the remote branch survives, which is why the report bullet (C021) now points here rather than carrying its own.
- passage: 1. Confirm the stranded commits: `git log --oneline <integration-ref>..<branch>`.

### C024
- key: Branch fresh from the current integration ref with `git switch <integration-ref> && git switch -c <branch>-recover`, or cherry-pick onto a new branch off it.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:48
- provenance: c800e05 2026-06-26, applying the merge-strand-guard freeze rule (never reopen the merged branch) to recovery.
- verdict: rewrite
- landed: 617317a section 43
- reason: Flipped from keep to rewrite at the corpus rewrite's finishing fix round: `git switch <integration-ref>` fails on the remote-tracking refs line 14 names (probed in a throwaway clone, `git switch origin/main` exits 128 with "a branch is expected, got remote branch"), so the command is the one-command form below, which exits 0 and tracks the ref. The phrase "Branch fresh from the current integration ref" is an INTEGRATION_EXEMPT anchor in test/doctrine-parity.test.js, whose note records an open backlog decision on the recovery path's gate; the anchor phrase stays.
- proposed: `git switch -c <branch>-recover <integration-ref>`
- passage: 2. Branch fresh from the current integration ref: `git switch -c <branch>-recover <integration-ref>`.

### C025
- key: Never reuse the merged branch, which is frozen.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:48
- provenance: c800e05 2026-06-26, restating the freeze rule the merge-strand-guard plan (9b562c0 2026-06-23, Section 1) installed in the doctrine and finishing-work: after a fast merge every later push to the branch strands with no signal.
- verdict: retire
- landed: af75563f section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The whole rule lives in the doctrine and finishing-work, which bind a merged branch rather than one merely up for merge (ruling 27 of the corpus rewrite's rulings batch, docs/backlog.md 2026-09-13), so this eight-word warning names the same branch the owner freezes and stands unchanged; it is the pointer-sized form a non-owner keeps, and step 2 is not safely executable without it. The push guard (plugins/grimoire/hooks/merged-pr-push-guard.js) blocks the push but not the `git switch` back, so the prose still has work to do.
- passage: Never reuse the merged branch, which is frozen.

### C026
- key: Bring the commits over with `git cherry-pick <sha>...` per commit, or `git cherry-pick <integration-ref>..<branch>` for the range.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:49
- provenance: c800e05 2026-06-26.
- verdict: keep
- reason: No finding. "Bring the commits over" is a parity-test anchor (test/doctrine-parity.test.js INTEGRATION_EXEMPT); the cherry-pick produces new SHAs, which is why the original never enters the merged set afterward and why the contested delete row exists.
- passage: 3. Bring the commits over: `git cherry-pick <integration-ref>..<branch>`.

### C027
- key: Push the recovery branch and open a new PR against the integration branch.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:50
- provenance: c800e05 2026-06-26, applying the merge-strand-guard route (a separate doc PR against the current integration branch, the agent authors and the operator releases). Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- reason: Branch-hygiene owns the recovery procedure; the push guard blocks the wrong push but performs none of this step, so no machinery supersedes it. "Push the recovery branch" is a parity-test anchor. Under the doctrine's stop rule the push is read this way: once the session is on the recovery branch, that branch is the working branch it lands the recovery on, so the push and the new pull request are on the never-gated channel list (a push to the working branch; opening a pull request in the working repository), and the sentence about a push to another remote does not reach it, since the recovery branch sits on the working remote. That reading is inferred from the list's members rather than ruled.
- passage: 4. Push the recovery branch and open a new pull request against the integration branch.

### C028
- key: Expect the push guard to allow the recovery branch push, because it has no merged PR, where re-pushing to the original would have been blocked.
- class: rationale-example
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:35
- provenance: c800e05 2026-06-26, describing plugins/grimoire/hooks/merged-pr-push-guard.js (installed 9b562c0 2026-06-23, merge-strand-guard Section 3).
- verdict: retire
- landed: 617317a section 43
- reason: Step 4 is complete without it and C025 already keeps a session off the blocked push. The fact, kept here: the guard denies a push only when the host CLI positively reports a MERGED PR for the target branch and fails open otherwise, so a fresh recovery branch always passes. Retired at section 43's close: the push-guard sentence is gone and line 35 reads "Push the recovery branch and open a new PR against the integration branch." alone, C027's sentence byte for byte and the parity anchor intact.
- proposed: Drop the push-guard sentence from line 35, keeping "Push the recovery branch and open a new PR against the integration branch." verbatim (a parity-test anchor); the guard's behavior lives in the ledger.
- baseline-test: yes

### C029
- key: Delete the stranded original only once its commits are safely on the recovery branch, ideally merged.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:51
- provenance: c800e05 2026-06-26.
- verdict: retire
- landed: af75563f section 4
- landed: 5a3a6c2 section 2
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The condition is the only thing between recovery and an unrecoverable delete. Ruled 2026-09-13 (batch 2 ruling 21 part A of the corpus rewrite's rulings, docs/backlog.md): the delete is licensed on two conditions stated whole in the auto-delete rule (C030), the recovery branch pushed and `git cherry <recovery> <stranded>` printing no `+` line, which shows every stranded commit has an equivalent patch on the recovery branch; the "ideally merged" softener goes, since the cherry read is the check. Lands at line 36 as the pointer at the auto-delete rule's exception with both conditions named, which closes the contest the ownership map carried between this step and that rule.
- passage: 5. Delete the stranded original only under the exception in "The only auto-delete trigger".

### C030
- key: Auto-delete a branch only on membership in `git branch --merged <integration-ref>`, never delete one outside that set, and delete every branch by compare-and-delete on a tip read once.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:55
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 1: the spec's upstream-gone trigger was demoted to report-only at build because a gone-but-unmerged branch may be squash-merged elsewhere or abandoned.
- verdict: rewrite
- landed: 5a3a6c2 section 2
- reason: All three sentences record that decision and no hook enforces it (the nudge hook never deletes). Ruled 2026-09-13 (batch 2 ruling 21 part A, docs/backlog.md): the second sentence gains the one licensed exception, the recovery-step delete on both conditions, the recovery branch pushed and `git cherry <recovery> <stranded>` printing no `+` line, stated whole here because this rule is what the ownership map now names as owner of that delete under Git acts; step 5 (C029) points here rather than stating a licence of its own, which is what closed the contest. Lands at line 40 with a sentence that one condition missing is a report, not a delete, so the exception fails safe like the rest of the rule. The section's review round 1 added the read that establishes "pushed" (`git rev-parse --verify origin/<recovery>` printing the local tip's hash, since a felt "pushed" is the judgment this rule exists to replace) and the precondition that the stranded branch is checked out in no worktree, which git enforces by refusing the delete and the text names so the refusal reads as a report rather than a reason to force. test/doctrine-parity.test.js pins the exception on its stable tokens: the scoping phrase and the two reads. Amended 2026-11-02 on the coordinator persona's finding of 2026-11-01 on its record -254, and `docs/archive/claude-kit_merged-plan-reap_spec_v1.md` Chapter 2's Failed approaches, its round 2 and round 3 lessons: a tip read twice is two moments, and `git branch -D` compares nothing. The checked-out sentence folded into the form every delete takes, the exception's included: `update-ref -d` with the read tip, after a porcelain read naming no checkout, since `update-ref` lacks the checked-out refusal `-D` gave. A second test in that file pins the form here and in step 4. Amended 2026-11-09 by `docs/plans/claude-kit_branch-delete-clears-its-config_spec_v1.md` section 1: each delete that exits 0 takes step 4's config removal, the exception's included, since the exception deletes by the same `update-ref` form and leaves the same `branch.<name>` section (C016), and a recovery recut under the stranded name would inherit it.
- passage: - The only auto-delete trigger is membership in `git branch --merged <integration-ref>`. Never delete a branch outside that set, with one licensed exception: a stranded original once `git rev-parse --verify origin/<recovery>` prints the same hash as `git rev-parse <recovery>` and `git cherry <recovery> <stranded>` prints no `+` line. One condition missing is a report, not a delete. Every delete, the exception's included, is `git update-ref -d refs/heads/<name> <sha> --no-deref` on a tip read once before the condition that licenses it, after `git worktree list --porcelain` exits 0 and prints no line equal to `branch refs/heads/<name>`, since `update-ref` has no refusal of a checked-out branch. Each delete that exits 0 is followed by step 4's `git config --remove-section branch.<name>`, the exception's included. A moved tip, a failed listing or a named checkout is a report, not a delete. "Upstream gone" alone is a report, not a delete.

### C031
- key: Never run `git worktree remove --force`; report a dirty worktree instead of removing it.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:56
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Chapter 3 (dirty `git worktree remove` refused on the fixture).
- verdict: keep
- reason: Owner of the worktree half of the force-delete prohibition (C003 retires into it). Git refuses a dirty tree without `--force`, so this rule is what keeps a session from reaching for the flag that defeats that refusal.
- passage: - Never `git worktree remove --force`. A dirty worktree is reported, never removed.

### C032
- key: Never touch `develop`, `main`, `master`, the current branch, or a worktree outside `.claude/worktrees/`.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:57
- provenance: 971042a 2026-06-23, the branch-hygiene plan.
- verdict: rewrite
- landed: 617317a section 43
- reason: It omits the default branch that C009 names and adds the outside-worktree member C009 omits; C009 becomes the whole list and this line points at it, so no member is lost and each surface shows all of them. Lands at line 42 (section 43's close) as "- Never touch anything on the protected list under The safe set above.", line 16 carrying the whole list.
- passage: - Never touch anything on the protected list under Safe Set.

### C033
- key: Always print the restore SHA for every removal.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:43
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach.
- verdict: retire
- landed: 617317a section 43
- reason: The third in-document statement of the restore line, after step 4 (C014, record the SHA) and step 5 (C018, the report format), and the doctrine's rollback line is its general form. The why moves here: a reaped branch's commits are already on the integration branch, so every removal is recoverable by recreating the ref at the recorded SHA. Retired at section 43's close: Hard rule 4 is gone whole and the hard rules are three bullets; C014 (line 23) and C018 (line 25) carry the restore SHA.
- proposed: (via A023) Delete Hard rule 4 (line 43); C014 and C018 carry the restore SHA, and the recoverability reason lives in the ledger.
- baseline-test: yes

### C034
- key: Enable "auto-delete head branch on merge" in the repo settings to keep the remote side tidy.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:47
- provenance: 971042a 2026-06-23, the branch-hygiene plan, Approach paragraph 3 and Out of Scope ("a one-time repo-settings change Scott makes").
- verdict: retire
- landed: 617317a section 43
- reason: row 506 (Remote auto-delete setting note), dropped under the mechanism cut.
- proposed: Reword line 47 so the setting is named as the operator's one-time repo-settings choice, not an act the session performs.
- baseline-test: yes
- passage: The operator can turn on "auto-delete head branch on merge" in the repo settings, a one-time choice that keeps the remote side tidy. It is optional here (regular merges make `--merged` reliable on its own), but it removes the merged remote branches and gives the SessionStart nudge a second signal.
- flag: stale
- ruled: cut 2026-09-30

### C035
- key: Treat deleting the stranded original as safe once its commits are on the recovery branch, because the delete cannot strand anything.
- class: rationale-example
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:36
- provenance: c800e05 2026-06-26.
- verdict: retire
- landed: 5a3a6c2 section 2
- reason: Retired 2026-09-13 under batch 2 ruling 21 part A (docs/backlog.md): the sentence is gone from line 36, its licence now Hard rule 1's exception (C030) with step 5 pointing at it (C029). Its why lives here: a delete of a branch whose every commit has an equivalent on a pushed recovery branch strands nothing, which is what the `git cherry <recovery> <stranded>` condition establishes, so the delete is safe exactly when that read prints no `+` line and unsafe on any softer condition.

### C036
- key: For a branch with an open or merged pull request, take the integration branch as that pull request's base as the host reports it, read at the act.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06, on the operator's ruling of 2026-10-05 that queued plans stack and the architect's finding that the finishing skill resolved the integration branch to main for a stacked branch.
- verdict: keep
- reason: A stacked branch's base is its parent branch, so a strand-check against `origin/main` lists the parent's commits as stranded and a recovery would re-land work the parent already carries. The host's own record of the base is the only source that is right for a stacked branch, so it is read at the act with `gh pr view <branch> --json state,baseRefName` and the ref is `origin/<baseRefName>` after a fetch. A merged pull request's base is read the same way, since the strand-check runs after a merge. Where a branch has had more than one pull request the open one is the base, else the most recently merged. The read asks for the state because `gh pr view` also prints a closed pull request's base, exit 0, and `gh pr list --head <branch> --state all` shows each one's state and merge time where the single read prints CLOSED or MERGED, since that read cannot tell a session how many the branch has had. The nudge hook resolves only the C007 fallback with git and no host CLI, so the skill orders a re-read against the pull request base before any recovery of a branch the nudge flags. C007 holds the fallback, and C012 points the sweep at it (C037).
- passage: For a branch with an open or merged pull request, the integration branch is that pull request's base as the host reports it, read at the act.

### C037
- key: Test every branch in the sweep against the fallback ref, by ancestry.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:26
- provenance: docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06, from the section's review round 1.
- verdict: keep
- reason: The sweep runs one `git branch --merged` for every local branch, so it needs one ref, and a per-branch pull request base would test one branch against another branch's base. A branch whose work reached the trunk has landed whatever its base, so the fallback is a safe ref for every branch. A stacked branch whose work sits only in its parent waits until the parent lands, which delays a cleanup and never deletes unlanded work. C012 points step 2 here, and Hard rule 1 keeps its spelling. The test is ancestry, so it reads a merge-commit merge as landed. A squash or rebase merge leaves a landed branch reading unmerged, which keeps it, the safe direction, and the paragraph says so that a change of merge method knows what it touches.
- passage: The sweep below tests every branch against that fallback, by ancestry, since one ref serves every branch and a branch whose work reached the trunk has landed whatever its base.

### C038
- key: On either host, treat a pull request base read that fails for any reason but no pull request as a stop, not a fallback.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06, from the section's review round 1. Made host-neutral by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4, 2026-12-20, which moved its pull request commands to finishing-work's `references/pull-request-host.md`.
- verdict: rewrite
- landed: `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4
- reason: `gh pr view <branch>` fails both where the branch has no pull request, printing `no pull requests found for branch`, and where `gh` is missing, signed out or offline, without that message. Read as a fallback, the second case resolves a stacked branch to the trunk, which is the stranded-parent failure C036 exists to prevent. An Azure DevOps read fails the same two ways, so the stop holds on either host. A remote of neither host has no such read and takes the fallback (C007), since stopping there would end the recovery the fallback serves. The read's commands sit in finishing-work's `references/pull-request-host.md`, which gives each on GitHub and on Azure DevOps, so the sentence names the act and the repository's host picks the command.
- passage: A read that fails for any reason but the host saying the branch has no pull request, on GitHub `no pull requests found`, is a stop, not a fallback.

### C039
- key: Recover a stranded branch against its own integration ref.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:43
- provenance: docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 1, 2026-10-06, from the section's review round 1.
- verdict: keep
- reason: The sweep's ref is the fallback (C037), but recovery acts on one branch, so it takes that branch's own base from the safe set. A stacked branch recovered against the trunk would cherry-pick its parent's commits too.
- passage: Recover a stranded branch's commits before deleting it. Here the integration ref is the stranded branch's own, per Safe Set:

### C040
- key: Take the fallback for a merged pull request whose base had already landed when it merged, unless the base is develop, main, master or the repo's default branch.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:22
- provenance: docs/archive/claude-kit_stacked-pr-base_spec_v1.md section 4, 2026-10-06, on the architect persona's ruling from section 2's review round 4, narrowed by its consult ruling from section 4's review round 1. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which restored the cut units the architect seat's review named; the passage quotes the file's text. Made host-neutral by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4, 2026-12-20, which moved its pull request commands to finishing-work's `references/pull-request-host.md`.
- verdict: rewrite
- landed: 8311a3324 section 1
- landed: af75563f section 4
- landed: `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4
- reason: A child merged into a parent after the parent landed, where the parent kept its branch, holds work that reached only the parent. The parent then carries the child's merge, so it is no ancestor of the trunk and the ancestor condition misses it, and a strand-check against the parent reads clean while the child's commits never reached the trunk. The `mergedAt` order is what separates that child from one merged before its parent landed, whose work rode the parent's landing, so the parent is its right ref: a squash-merged parent's child and a deeper stack's child both read clean against the parent. The order reads the governing pull request's own `mergedAt`, since `gh pr view` on a branch with several pull requests can pick one that never merged, and a null `mergedAt` would decide the condition. A base among the protected names is already an integration branch, so a fallback from it only swaps one integration branch for another and reads a hotfix stranded until a back-merge. `gh pr list` prints an empty list where the base has no pull request, so an empty list, like one holding no merged pull request, leaves the base governing, and a failed read takes the stop above. Residual: a long-lived branch other than the protected names, promoted to the trunk by pull request, reads as a landed parent between promotions, so work merged into it since its last promotion lists as stranded. No host or git fact tells the two apart. The list also matches by head name, so a base whose name an earlier, unrelated branch or a fork's head also used reads as landed too. Each error is a false stranded flag, which costs a re-read before recovery and reaps nothing, where the condition's absence was a false clean, which lets a reap lose work. The read's commands sit in finishing-work's `references/pull-request-host.md`, which gives each on GitHub and on Azure DevOps, so the sentence names the act and the repository's host picks the command.
- passage: A merged pull request also takes that fallback where its base had already landed when it merged. A protected base never does: `develop`, `main`, `master` or the repository's default branch, which that reference's default-branch read names. Any base other than a protected base had already landed where the governing pull request's merge time is later than every merge time that the same every-state list, run on `<base>`, prints for the base's own merged pull requests. Where the base's list holds no merged pull request, the base governs.

### DB001
- key: Reach no tag: the reaper's fetch carries no `--prune-tags`, and a delete under `refs/heads/` reaches a branch and never a tag.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:58
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 4 2026-10-25, the kit half of the standup program's rollout marks, which are annotated `rollout/*` tags that record each deploy.
- verdict: keep
- reason: A rollout tag marks a commit on a branch the reaper later deletes, and the tag is the only record of that deploy once the branch is gone. A `--prune-tags` fetch deletes every local tag the remote lacks, so one added for tidiness would erase marks silently. The rule is stated here and pinned by the reaper nudge test, whose fixture keeps a tag only the local clone holds through the hook's real fetch. The config sentence is there because git applies `fetch.pruneTags` or `remote.<name>.pruneTags` to a plain `--prune` fetch, so the bound holds only where neither is set, and the test inherits the machine's config and reds where one is. Amended 2026-11-02 by `docs/archive/claude-kit_reap-compare-and-delete_spec_v1.md` section 1: the delete is `update-ref -d` on a `refs/heads/` ref, so the bound is stated by the ref's prefix rather than by the verb. That plan answered the coordinator persona's finding of 2026-11-01 on its record -254, and took its compare-and-delete from `docs/archive/claude-kit_merged-plan-reap_spec_v1.md` Chapter 2's Failed approaches, its round 2 and round 3 lessons: a tip read twice is two moments, and `git branch -D` compares nothing.
- passage: Never reach a tag. The fetch carries no `--prune-tags`, and a delete under `refs/heads/` reaches a branch and never a tag, so a `rollout/*` deploy mark survives the reaping of the branch it marks.
- passage: A git config setting `fetch.pruneTags` or `remote.<name>.pruneTags` makes every `--prune` fetch prune tags too, the reaper's included, so a repository holding deploy marks leaves both unset.

### MR001
- key: Before `git worktree remove`, list the worktree's reparse points and remove each untracked one as a link, shallowest first and never by a recursive delete.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:38
- provenance: docs/plans/claude-kit_merged-plan-reap_spec_v1.md section 1, 2026-11-01, from the architect seat's junction measurement of 2026-10-31 on a Channels worktree, whose `node_modules` is a junction into the dependency store. Rewritten by `docs/archive/claude-kit_quoted-host-and-link-operands_spec_v1.md` section 2, 2026-11-09, which single-quoted the `cmd` strings and added the quoting and report sentences. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- landed: 88abd8360 section 2
- landed: 49350d678 finishing
- reason: The measurement, with `node_modules` ignored: `git worktree remove <path>` exited 0, the junction's target survived, and the worktree folder stayed behind as a husk holding only the junction. So the remove is safe and the husk is the hazard, since a recursive delete of it can walk through the junction into its target. Removing every link as a link before the remove leaves no later delete a path into a target. The kit's shell is Git Bash (`docs/verification.md`), so the Windows commands are printed as run through `cmd //c` from it. cmd reads a Git Bash path as switches and fails with "Invalid switch", so the path is given in Windows form. Run that way on 2026-11-01, `dir /AL /S /B` and `find -type l` each printed the path of a junction made under `.kit/scratch`, and `rmdir` on it exited 0 with the target's file intact. Over a folder holding no link `dir /AL /S /B` printed "File Not Found" and exited 1, and over a Git Bash path it printed "Invalid switch" and exited 1, so only the text tells an empty listing from an error, and any other error leaves the tree in place, since a listing that failed proves no absence. "File Not Found" is cmd's English-locale text, and another locale's text leaves a link-free tree in place, which fails safe. `dir /S` descends into a junction's target and can list links outside the worktree. Removing the shallowest listed link and listing again takes the junction before anything reached through it, so no listed link outside the worktree is ever removed. A tracked link is content whose unlinking would dirty the tree. Run read-only on 2026-11-01 with a Windows-form absolute path, `git -C <path> ls-files --error-unmatch` exited 0 on a tracked file, 1 on an ignored one, and 128 on a path outside the repository and from another repository's checkout. The same command without `-C <path>`, from the primary checkout, exited 1 on a file the worktree tracks, since the worktree sits inside the primary's tree and the primary's index does not hold it. So the test names the worktree with `-C <path>`, only exit 1 clears a link, and the test runs before each unlink. A link that will not go as a link, or an unlinking that leaves the tree dirty, leaves it in place too and in step 5's report (MR003's second passage), never under `--force` or a recursive delete. The plan's Approach cites Channels' dependency heal as removing the same junction with Node's `rmdirSync`. Nothing in this repository shows that practice, so the rule rests on the measurement above. The listing drops `/B`, whose bare paths carry no link type, because `del` given a directory link acts on the files in its target, which other checkouts may share. So `del` runs only on a `<SYMLINK>` tag and an untagged link is left. The tagged form, its bracketed target and its empty-listing text are cmd's documented listing, not run here. The finishing security review of 2026-11-01 found the gap, and the coordinator persona ruled the form. The `cmd` templates print the string single-quoted whole, since Git Bash expands `$` and a backtick inside a double-quoted one and a reader copies a template as written. AU001 carries the quoting measurements and the report class.
- passage: - Before `git worktree remove`, list its reparse points with `cmd //c 'dir /AL /S <path>'`, the path in Windows form and "File Not Found" an empty listing, each link's path the `Directory of` path joined to the text between its tag and any ` [<target>]`, or `find <path> -type l` off Windows. Take the shallowest listed link and remove it only where `git -C <path> ls-files --error-unmatch <link>` exits 1, as a link, never recursively: `cmd //c 'rmdir <link>'` for a link tagged `<JUNCTION>` or `<SYMLINKD>`, `cmd //c 'del <link>'` only for one tagged `<SYMLINK>`, `rm <link>` elsewhere. A link tagged none of the three is left, with its worktree. List again until empty. Any other exit, a listing that errors, a link that will not go, or an unlinking that dirties the worktree leaves the worktree in place. The worktree path and each link name are written as single-quoted literals in `find`, `git -C` and `rm`, and the `cmd` string is single-quoted whole, since Git Bash expands `$` and a backtick inside a double-quoted one and hands a double quote inside it to `cmd` as `\"`. A path or link name holding a space, a tab, a comma, a semicolon or an equals sign is a report, since `cmd` splits an argument at each. So is one holding a quote character of either kind, or any of `&`, `|`, `<`, `>`, `^` and `%`, which `cmd` reads as its own whatever quotes the string. So is a `find` listing holding a line that does not open with the worktree path followed by `/`, since a link name holding a newline prints as two lines and `rm` takes the second from wherever the command runs. The link and its worktree are left.

### MR002
- key: Take worktrees deepest path first, remove a nested worktree the safe set admits before its parent, and prune only where every prunable entry sits under the reaped worktree.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:37
- provenance: docs/plans/claude-kit_merged-plan-reap_spec_v1.md section 1, 2026-11-01, from `git worktree list` in D:/Grimoire on 2026-10-31. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- reason: That listing showed worktrees at `.claude/worktrees/<plan>/.kit/scratch/<plan>/wt/<name>`, detached and marked prunable, cut by clean-worktree re-runs of the test gates inside a plan worktree. Git marks an entry prunable where its folder is gone from disk, so `git worktree prune` drops stale entries and deletes nothing present. It drops every prunable entry in the checkout at once, which is why it runs only where all of them sit under the reaped worktree. A nested worktree still on disk is taken first so that its own clean check runs before its parent's remove reaches its folder. A detached worktree sits on no branch, so the Safe Set's worktree sentence gains one case beside it, which takes the branch test as the ancestry of the tree's own HEAD. A clean check reads only uncommitted changes, so it passes a detached tree holding commits no branch reaches, and removing the tree leaves them reachable from no ref. `git merge-base --is-ancestor HEAD <integration-ref>`, run inside the tree, holds only where every such commit has landed. A nested worktree the Safe Set admits is still clean and under `.claude/worktrees/`, since the case replaces only the branch test. Any other nested worktree, dirty, on an unmerged branch, detached on unlanded commits or held for a live session, leaves its parent in place and in step 5's report (MR003's second passage). A parent left in place admits no child, so a tree left for the operator is left whole. A husk is a folder git no longer lists, the opposite object to a prunable entry, so this rule and MR001 meet on no object.
- passage: - Take worktrees deepest path first. A nested worktree the safe set admits goes before its parent, any child left in place leaves its parent in place, and a parent left in place admits no child. `git worktree prune` runs only where every prunable entry in the checkout sits under the reaped worktree.

### MR003
- key: Before removing any worktree, find every live session but the sweeping seat's own whose registry entry places it in the worktree's checkout, tell each, and remove after every clear or where none is live.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:34
- provenance: docs/plans/claude-kit_merged-plan-reap_spec_v1.md section 1, 2026-11-01, carrying the operator-tier memory record `a-reap-is-a-resource-act-on-the-reaped-seat` into the skill, with the state of the fleet's checkouts on 2026-10-31. Narrowed by `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, which leaves two entries out of the read (CB006). Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which restored the cut units the architect seat's review named; the passage quotes the file's text. The architect seat's ruling of 2026-12-10, record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-15, restored to the passage's `Workdir:` sentence the words naming an absolute path, `none` and an absent field.
- verdict: rewrite
- landed: 8311a3324 section 1
- landed: af75563f section 4
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: Git's readings make a reap safe for the work and say nothing about the seat. A live session whose working directory is the removed worktree falls into the shared primary checkout, where its own isolation rules cannot be followed. Which seat cut a worktree says nothing about which session sits in it now, so the check runs for every worktree. A session's checkout holds the worktree where its registry entry's `Repo:` names the worktree's repository and CB006 does not leave the entry out. Inside one clone that is the broad reading, since `Workdir:` takes the degraded form the role skill's `references/takeover.md` gates, and a primary checkout and its linked worktrees are one checkout. The broad reading can match several sessions, and any of them may sit in the tree, so the remove waits on a clear from each. The sweeping seat's own entry names the same repository, and a seat cannot wait on its own clear, so its entry is left out. The notice is a peer message under the peer-sessions skill, and a clear is that session's reply saying so. The plan's Approach sets the timing: the seat removes in the pass after a clear arrives, or in the same pass where no live session holds the checkout, and a notice with no reply leaves the tree reported for the next pass. So a tree stays in place while any live session has not cleared, and a seat that keeps a record records each notice and each clear where its next pass reads them, so a clear holds across later sweeps and no session is told twice. A bare liveness test would hold the tree forever, since the session that cleared can still be live in another worktree of the same repository. A clear rests on no notice time, since a clear says the session does not hold the worktree whenever it came. The record's place is the sweeping seat's own, the coordinator's a line on its board, which the plan's section 2 adds to the coordinator skill. A seat whose next pass reads no record of its own, such as a kit session sweeping alone whose report goes to the operator and whose next sweep is another session, cannot see a clear given in an earlier sweep and has no second timing that fits the pass-after rule, so it tells no one, since it could act on no reply, and removes no tree while any session it read by the `Repo:` match is live, reporting the tree in step 5 for the operator or a seat that keeps a record. So this skill names no carrier. Ruled 2026-11-01 by the architect persona, the coordinator persona cutting the notice-time qualifier from its text. A held tree keeps its branch, which `git branch -D` would refuse while the tree holds it, and goes in step 5's report (the second passage), so no wait is open-ended and no late remove needs a branch delete after it. A seat with no roster reads the registry alone, which "any roster" leaves open. A failed or partial registry or roster read matches no session and would read as none live, so it leaves the tree. An unknown heartbeat counts as live, as the coordinator's registry prune keeps such an entry, since this reading gates removing a tree under a session. The finishing security review of 2026-11-01 found both gaps, and the coordinator persona ruled the fix. The seat never runs `git switch` in a checkout it does not own, so a merged branch checked out in such a checkout is reported in step 5 and to that checkout's live session, and, since step 5's report goes to the operator, reaches the operator where that checkout has none, and `git branch -D` refuses it as the auto-delete rule (C030) reads. D:/Grimoire's primary checkout sat on a plan branch on 2026-10-31, so the case is live.
- passage: - Read the machine's registry, and any roster, for each live session but the seat's own whose `Repo:` names the worktree's repository. Two entries are no such session. One has a `Workdir:` that names another checkout of that repository. Such a field opens with a bare folder name: a run of letters, digits, `.`, `_` and `-`, with nothing before it, ending at the field's end or at a `/`, `\`, space or comma, and not ending in `.`. That name is not `none` and differs from the swept checkout's folder name, which is the folder name of the checkout's primary working tree and never a worktree's, and the field does not open with the swept folder name followed by the field's end or by a character outside that run's set, each compared without regard to letter case. The other has a `Name:` that is the roster name the seat itself carries as a fleet-launched session, which is its own earlier session. Every other `Workdir:`, an absolute path, `none` and an absent field among them, counts as in this one. A seat whose next pass reads a record of its own tells each live session that has not cleared, once, and keeps each notice and clear there, so a clear holds across later sweeps. A seat with no record of its own that its next pass reads tells no one and removes no worktree while any session it read above is live. A session counts as live unless its entry reads as exited, and a registry or roster read that fails or reads in part leaves the worktree. Leave the worktree and its branch in place for step 5 while any live session has not cleared. Never `git switch` a checkout the seat does not own.

### AU001
- key: Write the worktree path and each link name as single-quoted literals in `find`, `git -C` and `rm`, single-quote the `cmd` string whole, and report and leave a path or link name holding one of `cmd`'s argument separators, a quote character or one of `cmd`'s own characters, and a `find` listing a newline in a link name has split.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:38
- provenance: `docs/archive/claude-kit_quoted-host-and-link-operands_spec_v1.md` section 2, 2026-11-09, from STEWARD's proposal record ARCHITECT-d8dc8d0e-b843-444d-b6fc-80dbe160cb32-14 of 2026-11-09, relaying the section reviews of pull request 1108. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- landed: 88abd8360 section 2
- landed: 49350d678 finishing
- reason: A link's name is the worktree's own contents, chosen by whoever committed the tree or by what a plan wrote into it, and the worktree path is a host path. A shell expands `$(...)` and a backtick in an unquoted word before the program reads the line, as BQ001, a keep, measured for branch names. Git Bash expands `$` and a backtick inside a double-quoted string too, so a double-quoted `cmd` string is the wrong quote at the Git Bash level. The three `cmd` templates carry the quoting themselves, since their printed quote was the wrong one and a reader copies a template as written. The `find`, `git -C` and `rm` templates keep the bare placeholder every skill prints, and the rule sentence governs them. No quote reaches `cmd` through Git Bash, since a double quote inside the single-quoted string arrives as `\"`. So no quote can go inside the string, and `cmd` splits the operand at a space, a tab, a comma, a semicolon or an equals sign. `cmd` expands `%` and runs `&` whatever quotes the string, and reads `|`, `<`, `>` and `^` as its own, so quoting cannot hold a name holding one of them. Such a name is a report, and the link and its worktree are left, which fails safe as MR001's other leave-in-place cases do. Run in Git Bash over an empty scratch folder, `cmd //c "dir /AL /S <path>$(echo EXPANDED >&2)"` printed `EXPANDED`, so Git Bash ran the substitution before `cmd` read the line. The same line single-quoted printed no `EXPANDED`, and `cmd` read its `>&2` as its own redirection and sent the listing to stderr. `cmd //c 'echo "x"'` printed `\"x\"`, and `cmd //c 'echo %OS%'` printed `Windows_NT`. `cmd //c 'dir /AL /S D:\nope & echo RAN'` printed `File Not Found` and then `RAN`. In a scratch folder holding files `a`, `b` and `a;b`, `cmd //c 'del a;b'` removed `a` and `b` and left `a;b`, and a comma and an equals sign in place of the semicolon did the same. `cmd //c 'rmdir a;b'` split the same way over folders, and a tab between `a` and `b` removed both files. With no separator, `del ab` removed `ab` alone. Off Windows the listing is `find`'s, which prints one name to a line, so a link name holding a newline prints as two. The second line is no name the tree holds, and `rm` resolves it from the folder the command runs in, outside the worktree. A name holds no `/`, so the second line opens with `/` only where a folder's name ends in the newline, and it opens with the worktree's path and a `/` only where the tree nests a copy of that path under such a folder. Such a line names a path under the worktree's own text. No entry is named `..`, so `find` prints no tail that climbs out of it, and a line that did would fail `git -C <path> ls-files --error-unmatch` with exit 128, on which the bullet leaves the worktree. So a line that does not open with the worktree path followed by `/` marks every split that reaches outside the worktree. The `/` is the folder boundary, since a nested copy of a sibling worktree's path, one whose name extends this one's, opens with the path too. Run in Git Bash with GNU find 4.10.0 over a scratch folder holding a file named `a`, a newline, `victim`, `find <path> -type f` printed that name as two lines, the second reading `victim`. From another folder holding its own file `victim`, `rm` on that second line removed that file and exited 0. A folder holding one plainly named file printed no line that did not open with its path. A folder whose name ends in a newline printed its child as a second line reading `/sub/x`. Under such a folder, a nested copy of the scratch folder's own path printed a second line opening with that path and a `/`, and a nested copy of a sibling's path, the same path with `bar` appended, printed one opening with the path and no `/` after it. Given absolute paths, `git -C <path> ls-files --error-unmatch` exited 128 on `<path>/../../<name>` and on a sibling path extending the worktree's name, 1 on an untracked name inside the worktree and 0 on a tracked file.
- passage: The worktree path and each link name are written as single-quoted literals in `find`, `git -C` and `rm`, and the `cmd` string is single-quoted whole, since Git Bash expands `$` and a backtick inside a double-quoted one and hands a double quote inside it to `cmd` as `\"`. A path or link name holding a space, a tab, a comma, a semicolon or an equals sign is a report, since `cmd` splits an argument at each. So is one holding a quote character of either kind, or any of `&`, `|`, `<`, `>`, `^` and `%`, which `cmd` reads as its own whatever quotes the string. So is a `find` listing holding a line that does not open with the worktree path followed by `/`, since a link name holding a newline prints as two lines and `rm` takes the second from wherever the command runs. The link and its worktree are left.

### BD001
- key: Read a finished plan's worktree as cleared by step 10 of `finishing-work`, and reap a tree that step left, and each merged branch, only where the safe set admits it.
- class: pointer
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:8
- provenance: `docs/plans/claude-kit_cleanup-at-finish_spec_v1.md` section 2, 2026-11-10.
- verdict: retire
- landed: af75563f section 4
- landed: `docs/plans/claude-kit_cleanup-at-finish_spec_v1.md` section 2
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Step 10 removes a plan's worktree at the finish through `plugins/grimoire/scripts/plan-cleanup.js` and keeps its branch until the merge, so the sweep after a merge meets the branch and, only where step 10 left it, the tree. The sentence keeps a reader from taking this skill as the only place a plan's tree leaves. The safe set, the procedure and the hard rules are unchanged, and a left tree takes them like any other. A tree step 10 left is not always one its checks refused: a session launched inside the tree passes no `--worktree`, so no check ran on it. Status and the unforced `git worktree remove` do not see an edit behind the assume-unchanged or skip-worktree bit that the script refuses on, so the safe set's clean-tree test also reads those bits (BS001), and a tree the script left on them reads dirty here.
- passage: A finished plan's worktree is cleared by step 10 of `finishing-work`. This skill reaps a tree that step left, and each merged branch, only where Safe Set admits it.

### BF001
- key: Report and leave unreaped a local branch whose name is all digits, after an optional leading `#` and then an optional `+`, running no GitHub pull request read on it.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: `docs/plans/claude-kit_misread-branch-names-are-reported_spec_v1.md` section 1, 2026-11-11, from DEV-GRIMOIRE's findings on the reviews of pull request 1132, where a reviewer raised that a branch name of digits reaches `gh` as a pull request number. Made host-neutral by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4, 2026-12-20, which moved its pull request commands to finishing-work's `references/pull-request-host.md`.
- verdict: rewrite
- landed: e40102e4c section 1
- landed: `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4
- reason: `gh` reads a word that is all digits, after an optional leading `#` and then an optional `+`, as a pull request number, as the finishing-work ledger's BF001 records the measurement. A client repository can hold a local branch named for a ticket number, and the Safe Set read would then answer with another pull request's state and base, so the reap would weigh the branch against that base. A left branch costs nothing, and the report puts the name in front of a person. The sentence speaks of a branch the reap weighs, so it gives no outcome to a skill that borrows the read's command, and finishing-work's step 7 and executing-work's start walk take step 7's own rule for their names. The read's commands sit in finishing-work's `references/pull-request-host.md`, which gives each on GitHub and on Azure DevOps, so the sentence names the act and the repository's host picks the command.
- passage: A local branch whose name is all digits, after an optional leading `#` and then an optional `+`, is reported and left unreaped, and no GitHub pull request read is run on it, since `gh` reads such a word as a pull request number.

### BQ001
- key: Write every branch-name operand in this skill's commands, the integration ref's included, as a single-quoted literal, and report and leave a name holding a quote character.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:35
- provenance: pull request 1101's finishing security review, a Minor finding, relayed by STEWARD's record ARCHITECT-d8dc8d0e-b843-444d-b6fc-80dbe160cb32-5 of 2026-11-09, landed by docs/archive/claude-kit_quoted-branch-operands_spec_v1.md section 1. First written as C041, and renamed under the letter BQ by `docs/archive/claude-kit_untrue-passages-corrected_spec_v1.md` section 3 on 2026-11-13. Rewritten by section 4 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: af75563f section 4
- reason: The session writes these commands into a shell, which expands `$(...)`, a backtick and `;` in an unquoted word before git reads the line. In Git Bash on git 2.55.0.windows.3, `git rev-parse --verify refs/heads/a$(echo EXPANDED >&2)x` printed `EXPANDED` before git's refusal, and the same ref single-quoted printed git's refusal alone. Git does not refuse such a name: `git check-ref-format --branch 'a$(id)x;b'` exits 0, so a screen through it would screen nothing here. The names step 4 reads come from `git branch --merged` and the host's pull request list, so anyone who can push a branch chooses one. A single-quoted literal stops every expansion in Git Bash and PowerShell, but a quote inside the name ends the literal, and PowerShell also ends it on the typographic single quotes U+2018 to U+201B, which git admits in a branch name, so a name holding any quote character is reported and left rather than quoted. The rule sits at step 4 alone and reads over this skill's commands, so Hard rule 1's exception takes it without a second carrier.
- passage: Every branch-name operand in this skill's commands, the integration ref's included, is written as a single-quoted literal. A name holding a quote character, a typographic single quote from U+2018 to U+201B among them, is a report, not a delete.

### BS001
- key: Read a worktree as clean only where it also carries no index bit that hides an edit, `git -C '<path>' ls-files -v | grep -c '^[a-zS] '; echo "${PIPESTATUS[0]}"` printing two lines that each read `0`, and leave a tree on any other output, reported as dirty.
- class: mechanic
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:24
- provenance: `docs/plans/claude-kit_work-folders-and-git-reads_spec_v1.md` section 2, 2026-11-13, from a `docs/backlog.md` item deferred from the security review of pull request 1165 and the architect seat's probes of 2026-11-11 on git 2.55.0.windows.3.
- verdict: keep
- landed: 64e798b86 section 2
- reason: The probe found that `git worktree remove` with no flag exits 0 on a tree whose edited file carries the skip-worktree bit, while status prints nothing there and `git ls-files -v` prints `S a.txt`. So the clean-tree test (C008) and the unforced remove admit a tree whose only copy of an edit sits behind the bit. `plugins/grimoire/scripts/plan-cleanup.js` already leaves such a tree (BD001), and the reap after the merge then removed the tree step 10 left, so a rule one of two removers holds was not held. `ls-files -v` tags an assume-unchanged file with a lowercase letter and a skip-worktree file with `S`, so the pattern counts both. The pipeline's own exit code is `grep`'s, so the listing's exit code is read from `PIPESTATUS`, and a failed listing leaves the tree. The probe printed `0` and `0` on a clean tree, `1` and `0` with either bit set on one file, and `0` and `128` where the listing failed. Step 7 of `finishing-work` and the coordinator's merged-plan reap run this skill's steps by pointer, so both take the read with no edit of their own. The outcome is the Hard Rules line's: a dirty worktree is reported, never removed.
- passage: A clean working tree also carries no index bit that hides an edit: `git -C '<path>' ls-files -v | grep -c '^[a-zS] '; echo "${PIPESTATUS[0]}"` prints two lines that each read `0`. The first line counts the tracked files carrying the assume-unchanged or skip-worktree bit, which neither status nor `git worktree remove` reads past, and the second is the listing's exit code. Any other output leaves the worktree, reported as dirty.

### CB001
- key: Sweep the session's own checkout, whatever seat the session holds, without asking.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:14
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, on the operator's words of that date quoted in the plan's `## Intent`, after three of four workers declined the weekly cleanup on their own clones and the coordinator reaped by hand.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: The session that works in a checkout knows which of its branches have landed, and the ownership map gives this skill what may be deleted without asking (C039 under the map's heading in the operating-instructions ledger). So the sweep is the session's own upkeep and takes no ask. The sentence names every seat because the role skill bars a working-class session from a branch delete and a worktree remove only on a checkout that is not its own (AA001 under the role ledger's `SKILL.md` heading), and a worker that read that bar without a definition took its own clone for a barred one. The safe set and the hard rules bound this sweep as they bound any other.
- passage: A session sweeps its own checkout, whatever its seat, without asking.

### CB002
- key: Read a checkout, with its worktrees, as the session's own only where the session was launched in it or in a worktree of it and step 4's registry read finds no other live session in it, a read not made, one that fails or one that reads in part finding one, with no other checkout its own and none for a dispatched agent.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:14
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, whose `## Intent` ends its why chain on the constraint this definition answers.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: Whether another session works in a checkout can be read only from registry text each session writes about itself, which nothing validates. So the definition rests on two things the sweeping session can read, its own launch folder and step 4's registry read (MR003, with CB006 for the entries the read leaves out), and it fails toward a checkout that is not the session's own: a read not made, one that fails or one that reads in part counts as finding a session, and CB007 says when the read is made. A clone and its worktrees are one checkout because a branch delete and a worktree remove act on the whole clone. A dispatched agent works in its orchestrator's checkout and has none, so the role skill's bar reaches it everywhere. A session the registry does not show is not seen by the read, and the safe set bounds what a sweep can then remove: only a branch verified merged, each with a restore line, and only a clean worktree under `.claude/worktrees/` on a merged branch. The section does not use the role skill's word for the checkout its other four git acts are barred on, so those acts keep their own reading (AA001 under the role ledger's `SKILL.md` heading). `test/doctrine-parity.test.js` pins the heading with the words `launched in it`.
- passage: A checkout, with its worktrees, is a session's own where the session was launched in it, or in a worktree of it, and step 4's registry read finds no other live session in it.
- passage: A read not made, or one that fails or reads in part, finds one. No other checkout is its own, and a dispatched agent has none.

### CB003
- key: As a working-class session, sweep no checkout that is not the session's own, reap nothing there, and report what the reads found to the live coordinator, or to the operator where none is seated.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:16
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, holding the operator's ruling of 2026-10-18 that a working-class session gets no emergency carve-out, which `docs/archive/claude-kit_shared-state-authority_spec_v1.md` records.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: The role skill bars a working-class session from a branch delete and a worktree remove on a checkout that is not its own (AA001 under the role ledger's `SKILL.md` heading), and this skill states the same bound where a session decides whether to sweep. The reads change nothing, so the session still runs them and reports what is reapable, and a seat that may act there decides. The report goes where the role skill sends a working-class session's ask: the live coordinator, or the operator where none is seated.
- passage: A working-class session, as the `role` skill names the class, sweeps no checkout that is not its own, since that skill bars its branch delete and worktree remove there. It reaps nothing there and reports what its reads found to the live coordinator, or to the operator where none is seated.

### CB004
- key: As the Worker seat on its own checkout, send both parts of step 5's report to the live coordinator, or to the operator where none is seated, report a stranded branch first, run no step of Stranded Branch Recovery, then sweep, leaving the stranded branch in place.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:18
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, on the coordinator persona's relayed design ask the plan's `## Intent` records, which keeps a stranded branch's report going up.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: The relayed ask has a Worker report a stranded branch and not recover it, and the plan refuses a Worker recovering stranded commits itself. So for that seat the report stands where C004 puts recovery, before the sweep, and no recovery step runs. The sweep cannot remove the stranded branch, which is outside the merged set that Hard rule 1 (C030) makes the only delete trigger. The recipient is CB003's, the live coordinator or the operator where none is seated, since the coordinator orders the fleet's work and holds the reaps a worker cannot make. Every other session keeps the recovery C022 states.
- passage: On its own checkout the Worker seat sends both parts of step 5's report to the live coordinator, or to the operator where none is seated. It reports a stranded branch first, runs no step of Stranded Branch Recovery, then sweeps. The sweep leaves that branch, which is outside the merged set. Any other session recovers as this skill states.

### CB005
- key: Treat another seat's reminder to sweep as a prompt for the session's own upkeep and never as direction, and sweep on this skill's terms.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:20
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, from the second of the three causes the plan's Approach names.
- verdict: retire
- landed: af75563f section 4
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: One worker held the weekly cleanup for the operator's yes because it read a coordinator's reminder as direction to delete outside a plan's scope, which the role skill's delegation exclusions name. The sweep is not delegated work. This skill owns what may be deleted without asking (C039 under the map's heading in the operating-instructions ledger), so the reminder prompts an act the session may already run, and the skill's own bounds govern it whoever sent the reminder.
- passage: Another seat's reminder to sweep prompts the session's own upkeep and directs nothing, so the session sweeps on this skill's terms.

### CB006
- key: Leave out of step 4's read an entry whose `Workdir:` opens with a bare folder name, a run of letters, digits, `.`, `_` and `-` ended by the field's end or a `/`, `\`, space or comma and not ending in `.`, that is not `none` and differs from the folder name of the swept clone's primary working tree, where the field does not open with that folder name followed by the field's end or a character outside that set, each compared without regard to letter case, and an entry under the roster name the sweeping seat itself carries as a fleet-launched session, and count every other `Workdir:` as in this checkout.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:34
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, 2026-11-16, from the third of the three causes the plan's Approach names, read from the fleet's registry on 2026-11-16. The architect seat's ruling of 2026-12-10, record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-15, restored to the passage's `Workdir:` sentence the words naming an absolute path, `none` and an absent field.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: Two workers on one fleet each hold a full clone of one repository, so a read keyed on `Repo:` alone has each find the other live in its own checkout for good, and neither removes a worktree. The folder name tells the clones apart, since the role skill's `references/takeover.md` has `Workdir:` open with the folder name of the clone the session works in (c1.C052 under that file's heading in the role ledger). A restarted fleet session would also read its own earlier entry as another live session until that entry's stamp reads exited. The role skill's takeover ritual has a fleet-launched session keep its roster name on its entry's `Name:` line, and the persona plugin denies a claim on a persona a live session holds (`plugins/personas/README.md`, "When a session attempts to claim a persona held by a live session"). So two live sessions never share a roster name, and another entry under the seat's own is its earlier session. A self-named session's name carries no such guarantee, so the clause reaches a fleet-launched session alone. The skip is narrow and the count is the default, so a `Workdir:` that does not open with a plain folder name fails toward leaving the tree. An absolute `Workdir:`, which `references/takeover.md` allows under the coordinator skill's precondition, opens with a drive or root, so it is no bare folder name and counts. An entry reading `none`, or with no `Workdir:` at all, cannot be placed in another clone, so it counts too. The name is read whole up to a delimiter, so `Grimoire-old` is not read as `Grimoire`, and the comparison ignores letter case, since Windows does. Only a plain run of letters, digits, `.`, `_` and `-` ended by the field's end or one of four delimiters is read as a folder name, and a field opening with the swept folder's own name followed by any other character counts, so a quote, a colon, a semicolon, a trailing period or a folder name holding a space or comma fails toward leaving the tree, and `references/takeover.md` names the space or comma a worktree name follows. Both comparisons ignore letter case. A clone whose folder name is another's followed by a space or comma, `Grimoire 2` beside `Grimoire`, counts as in the shorter-named checkout, so that worker sweeps nothing while the other is live, which fails toward leaving the tree. A `Workdir:` of `none` is never skipped, whatever its case. A placeholder other than `none` that is or opens with a plain run, such as `n/a` or `unknown`, and a field opening with a repo-relative path, are off the field's form and read as naming another folder: they are the wrong-folder entries this entry's reason already bounds by the safe set, since the plan tests the folder name and builds no guard. The swept checkout's folder name is its primary working tree's, so a session launched in a worktree compares against the clone's folder and not its own worktree's. A `\` ends the name as a `/` does, so a name written with Windows separators is never read whole and skipped. An entry that names the wrong folder is misread, and the safe set bounds that as CB002 states. The reverse case holds for a while too. An entry written before this build, from a clone whose folder name differs from the repository name, opens with the repository's name, so a sweep of that clone reads it as another checkout and skips it. The window lasts until that session restarts onto the build, and the safe set bounds what a sweep then removes. `test/doctrine-parity.test.js` pins the words `names another checkout` and `its own earlier session` in the bullet.
- passage: Two entries are no such session. One has a `Workdir:` that names another checkout of that repository. Such a field opens with a bare folder name: a run of letters, digits, `.`, `_` and `-`, with nothing before it, ending at the field's end or at a `/`, `\`, space or comma, and not ending in `.`. That name is not `none` and differs from the swept checkout's folder name, which is the folder name of the checkout's primary working tree and never a worktree's, and the field does not open with the swept folder name followed by the field's end or by a character outside that run's set, each compared without regard to letter case. The other has a `Name:` that is the roster name the seat itself carries as a fleet-launched session, which is its own earlier session. Every other `Workdir:`, an absolute path, `none` and an absent field among them, counts as in this one.

### CB007
- key: Make step 4's registry read for the checkout once, before the sweep's first delete or remove.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:14
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, round 1 fix of 2026-11-16, from the section's review, which found that the definition rested on a read step 4 makes only for a worktree.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: Step 4 reads the registry in a sub-bullet reached only where the safe set admits a worktree, so a merged branch with no worktree goes to its delete with no read made. The definition (CB002) rests on that read, so a sweep of branches alone would have treated a checkout as its own unread. Making the read once for the checkout, before any delete or remove, puts it ahead of every act the role skill bars on a checkout that is not the session's own (AA001 under the role ledger's `SKILL.md` heading). CB002's passage counts a read not made as finding a session, so a sweep that skips it deletes nothing. Step 4 still makes its own read for each worktree (MR003).
- passage: The session makes that read for the checkout once, before the sweep's first delete or remove.

### CB008
- key: Read steps 4 and 5's "a checkout the seat does not own" under this section's definition.
- class: pointer
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:14
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, round 1 fix of 2026-11-16, whose section text says those two places keep their words and read under this definition.
- verdict: retire
- landed: af75563f section 4
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Step 4's bar on `git switch` and step 5's report of a merged branch checked out elsewhere name a checkout the seat does not own, and before this section no text said which that was. The clause ties both to CB002, so one definition answers every place the skill names ownership, and the two passages (MR003) keep their words.
- passage: Steps 4 and 5 read a checkout the seat does not own under this definition.

### CB009
- key: Read a plan's own worktree and branch, which `finishing-work` clears, as the session's own under that skill's per-worktree test, whoever else works in the clone.
- class: rule
- source: plugins/grimoire/skills/branch-hygiene/SKILL.md:14
- provenance: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1, round 1 fix of 2026-11-16, from the section's review, whose spec's Out of Scope keeps finishing-work's steps 7 and 10 reading true.
- verdict: keep
- landed: `docs/plans/claude-kit_worker-reaps-own-checkout_spec_v1.md` section 1
- reason: CB002 defines ownership over the whole clone, and the role skill's bar on a branch delete and a worktree remove points at that definition (AA001 under the role ledger's `SKILL.md` heading). Finishing-work's step 10 tests ownership per worktree instead: clearing the plan's own worktree takes no ask, and it is the session's own unless the registry shows another live session in that worktree. Its step 7 reaps the plan's own branch on the same footing. Without this sentence a session in a plan's worktree, with another live session registered elsewhere in the clone, would read the bar as forbidding the clearing finishing-work tells it to make. The sentence keeps both skills true and edits neither finishing-work nor the role skill.
- passage: A plan's own worktree and branch, which `finishing-work` clears, are the session's own under that skill's per-worktree test, whoever else works in the checkout.
