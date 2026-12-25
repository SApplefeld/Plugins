# Rationale ledger: curating-docs

This file is the rationale ledger for the documents the `curating-docs` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, plan doc, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/curating-docs/SKILL.md

This document is the kit's rulebook for keeping a project's `docs/` folder a curated library rather than an attic of finished plans. It owns four moments: archiving a plan that has reached Complete or abandoned (the close path, with the move of an abandoned plan's DevOps board item where no Chapter records it), registering and cross-referencing a newly written plan (the create path, with the link from the plan's draft pull request to its DevOps board item), pruning and age-checking `docs/backlog.md`, and retrofitting an existing `docs/` tree into the three-zone taxonomy. It also owns the frozen v1 plan-doc header contract, stating the exact line shapes and value rules an external parser reads, and the placement rules for the `## Intent`, `## Assumptions` and `## Dispatch Authorization` headings. Its load class is `named-trigger`: its own description says to use it during finishing-work when a plan reaches Complete, when a new plan is written that should be indexed, or when someone asks to tidy, retrofit, or reorganize a project's `docs/` folder.

Extracted at `6bc07fb`: whole document (`skills.curating-docs.SKILL.md`). Amended by `docs/plans/claude-kit_goal-fit_spec_v1.md` section 1 on 2026-09-19 (C066 to C068 below). Redrafted on 2026-09-26 by section 8 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `27f3d471` with its fix round at `6f26f01a`, so every live entry's `passage:` line quotes the text at `6f26f01a` and the `flag:` lines record that pass's flags. Amended by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which removed the goal leash: C064 rewritten to its passage as it now reads, and the reasons of C032 and C037 reworded. Amended again by that section's fix round on 2026-10-06 (`J` entries below: J001 to J004, the kit-goal ledger's C029, C030, C031 and C038 moved with the section's definition). Amended by `docs/plans/claude-kit_verification-instrument_spec_v1.md` section 1 on 2026-10-17: F001 and F002 added under the plan's letter F for the catalog seed and the `Verify:` line's contract standing. Amended by `docs/plans/claude-kit_skill-terms-defined_spec_v1.md` section 2 on 2026-10-17: C015, C022, C027 and C030 rewritten to their passages as they now read, and C032 given a second passage for its blocker-set sentence. They point `docs-curator` at the finishing-work step that dispatches it, the session-start block at its hook and the blocker set at its file, register a new plan in both indexes the close path refreshes, and cut the knob sentence's alignment clause to pay. Amended by `docs/plans/claude-kit_queue-stacking_spec_v1.md` section 6 on 2026-10-19: the skill entries C018 and C022 retired with the close path's index step and the create path's list sentence, and the template entries C015 and C028 rewritten to the pointer sentences that replace the seeded plan lists. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 4 on 2026-10-19, which widened the trace to the architect seat's authorship and routed a gap the plan leaves by the doctrine's intake bullet: J002 and J004 rewritten to their passages as they now read. Its fix round 1 on the same day repointed C032's second passage at the blocker-set member as it now reads. Amended by `docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md` section 3 on 2026-10-21: AE001 added under the plan's letter AE for the create path's Failure by Area seed, and C056 rewritten to its passage as it now reads. Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 1 on 2026-10-24: DB001 added under the plan's letters DB for the taxonomy's direction ledger row and the intro sentence that names it. Amended by that plan's section 3 on 2026-10-25, which added the plan brief's folder: C004, C010 and DB001 rewritten to their passages as they now read, and DB002 to DB004 added under the same letters for the taxonomy's `docs/briefs/` row, the close path's brief move and the create path's brief check. Its round 1 fix made the brief move conditional on a brief existing and create the archive's `briefs/` folder first: C010 and DB003 rewritten to their passages as they now read. Amended by `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 on 2026-10-31, which names the three forms of the word a `## Dispatch Authorization` section records and bars a pending state: J001 and J002 rewritten to their passages as they now read. Its fix round 1 on the same day rewrote J001, adding the channel field, the quotation bar and the no-word definition as a second passage that closes the paragraph after J004, and J002, pointing the trace at J001's forms. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 on 2026-11-09, which bars a wait on the operator from the backlog: C005 rewritten to its row as it now reads. Amended by `docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md` section 1 on 2026-11-11, which added the changelog folder: DB001 rewritten to the intro sentence as it now reads, and BK001 and BK002 added under the plan's letters BK for the taxonomy's `docs/changelog/` row, its holdings and its append-only discipline. The new row at line 19 moved every row and passage below it down one line, and the `source:` lines of the entries citing them are not re-pointed. Amended by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 3 on 2026-11-13, which puts the worth test in front of the backlog: C024 and C062 rewritten to their passages as they now read. Amended by `docs/archive/claude-kit_archival-repoints-both-ways_spec_v1.md` section 1 on 2026-11-04: CA001 and CA002 added under the plan's letter CA for the close path's inbound repoint and the absent plans index, and C011 and C012 rewritten to their passages as they now read after the move step's last two sentences folded into one. Rewritten on 2026-11-14 under the operator's rulings of 2026-11-09 and 2026-11-11 and the section's review: CA001's passage now skips occurrences under `docs/archive/` and inside Chapters, searches the bare file name from the root as a fixed string with `--untracked`, repoints the brief's old path beside the plan's, counts the occurrences that stay, sorts once before any inbound repoint with a closing search for the old spellings, and calls an uncontrolled inbound count unproven. Its finishing pass on 2026-11-14 passed the file name through `-e` in single quotes and named the search outside git. The new sentence at line 24 moved every row and passage below it down two lines, and only C011, C012 and this plan's entries are re-pointed. Amended by `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5 on 2026-11-15, which has the Commit Model row name both endings of finishing-work's step 7: C065 rewritten to its passage as it now reads. Amended by `docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md` finishing pass on 2026-11-17, which lists each change of an entry as its own item: BK001 and BK002 rewritten to their passages as they now read. Amended by `docs/archive/claude-kit_direct-landing_spec_v1.md` section 3 on 2026-11-20, which has the host's answer to the landing push, and no read of the host's rule, pick a plan's ending: C065's reason now points at step 7 for that choice, with its provenance amended, its key and passage unchanged. Amended by `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 on 2026-11-23, which excepts a relay by the liaison persona from the first form of a `## Dispatch Authorization` section's word: J001 rewritten to its passage as it now reads. The clause joins an existing line, so no line of the source moved. Amended by `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2 on 2026-12-06: CR001 added under the plan's letter CR for the sentence that the `Board Item:` header line is the kit's own. The sentence joins an existing line, so no `source:` line moved. Amended by that plan's section 3 on 2026-12-06: CR002 added for the sentence that points at `references/board.md`, which joins the same line, so no `source:` line moved. Amended by that plan's section 4 on 2026-12-06: CR003 added for the sentence in the close path's step 1 that moves an abandoned plan's DevOps board item, which joins line 30, and CR004 for the create path's step 5, which links the plan's draft pull request to the item and moves every later line of the source down by 1. No `source:` line is re-pointed. Its fix round 1 on the same day rewrote CR003 in place to its key, provenance, reason and passage as they now read: the move runs before the archive for an abandoned plan whose Chapters record none. The words change within line 30, so no line of the source moved. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 on 2026-12-11: CW001 added under the plan's letter CW for the sentence naming the `Feature Pack:` header line as the kit's own, which joins line 88, so no line of the source moved. Amended by that plan's section 3 on 2026-12-11, which added the features folder: DB001 rewritten to the intro sentence as it now reads, and CW002 to CW004 added under the same letter for the taxonomy's `docs/features/` row, its update in place by a later plan, and its judged exit. The new row at line 20 moves every later line of the source down by 1. No `source:` line is re-pointed. Its fix round 1 on the same day, on the plan author's rulings in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33, rewrote CW002 to CW004 in place to their keys, provenance, reasons and passages as they now read, and added CW005 for the row's rewrite route: a marked plan always writes under its own stem and attaches, a later marked plan moves a feature's folder to its own stem, and a later unmarked plan updates in place and attaches nothing because it has no pack. The words change within line 20, so no line of the source moved. CW001 is re-pointed from line 88 to line 89, where the new row moved it, and no other plan's `source:` line is re-pointed. That plan's section 4 fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-35, rewrote CW005 in place to its key, provenance, reason and passage as they now read: the row states the moved folder's own link sweep in one clause in place of pointing at the close path's step 3, which is written for one archived plan file. The words change within line 20, so no line of the source moved. Its fix round 4 on the same day amended CW005's provenance, reason and passage as they then read: the sweep searched for the bare old stem from the repository root, untracked files included, so a link relative to its own file is found. Its fix round 5 on the same day, under the review backstop's consult recorded in that plan's Standing Brief Amendments, rewrote CW005 in place to its key, provenance, reason and passage as they now read: the clause points at the close path's step 3 for the search and the sort, names the bare old stem as that step's file name, the old folder as the old path and the new folder as the target, and skips `docs/changelog/` as append-only. The words change within line 20, so no line of the source moved. Its fix round 6 on the same day rewrote CW005 in place to its key, provenance, reason and passage as they now read: the clause calls the inbound count unproven, since step 3's control does not fit a folder. The words change within line 20, so no line of the source moved. That plan's section 5 on the same day rewrote CW001 in place to its key, provenance, reason and passage as they now read: the sentence names the `QA Review:` line and the `## QA Review` section beside the `Feature Pack:` line. The words change within line 89, so no line of the source moved. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 1 on 2026-12-13, on kit issue 1681, which bounds the close's aging check at ten: DF001 added under the plan's letter DF, and C027 split around it, its key narrowed to that bound and its passage unchanged. C029 rewritten in place to its key narrowed the same way, its passage unchanged. The sentences join line 46, so no line of the source moved, and C027 and C029 are re-pointed to line 46, where their passages now start. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 4 on 2026-12-13, which states again the retrofit's audit step that the cold-read cut of pull request 1743 removed: C031 restored from retire to its passage, the cut's section 4 `landed:` line dropped, since its provenance records the retirement, and its `source:` line re-pointed to line 52. The restored list item moves every later line of the source down by 1, and no entry below it had a `source:` line naming its passage's line, so no other entry is re-pointed.

### C001
- key: Treat a plan as finished only once it is archived, the backlog is pruned, and related plans link each other.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:8
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan (docs/archive/claude-kit_docs-lifecycle_spec_v1.md), whose Goal records that plans were closed in place and docs/plans/ drifted into an attic.
- verdict: retire
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The definition is the owner's statement of finished and stays; the three sentences of failure narrative around it are the plan's Goal restated and are not needed to obey the definition. The class still recurs (memory plans-authored-elsewhere-never-reach-the-index, 2026-08-30), which is why the definition itself is not up for trimming. Lands at line 8 (section 33's close): "A plan is finished when it has moved to the archive, the backlog is pruned, related plans point at each other, and the index reflects reality. Closing a plan is not finishing it." The three sentences of failure narrative are gone and the definition opens the document. The index clause was dropped by `docs/plans/claude-kit_queue-stacking_spec_v1.md` on 2026-10-19, since the indexes no longer list plans and an archival changes nothing in them.
- proposed: Open the skill with the finished-plan definition and the one-line "closing is not finishing" sentence, dropping the three sentences of failure narrative, whose why now lives in the C001 ledger entry.
- baseline-test: yes
- passage: A plan is finished when it has moved to the archive, the backlog is pruned, and related plans point at each other. Closing a plan is not finishing it.

### C002
- key: Keep stable about-the-solution docs and the README index in the `docs/` root, updating them in place as the solution changes.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:16
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's taxonomy (Section 1). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The taxonomy row is the owner's text; the templates.md copy is the skeleton seeded into a project README whose reader never loads the skill, and the docs-curator charter carries the constraint because a dispatched agent starts blank. Neither copy is a reason to thin the row.
- passage: | `docs/` root | Stable about-the-solution docs and the README, the index of the stable docs rather than of plans | Updated in place as the solution changes |

### C003
- key: Keep only open or in-progress plans in `docs/plans/`, and move a plan out the moment it is Complete or abandoned.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:17
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan: plans closed in place filled docs/plans/ with finished work.
- verdict: keep
- reason: The owner's row; the hooks (session-start.js:1477, stop-docs-hygiene.js:173) nag on the Complete-but-unmoved shape but perform no move, so the rule is still what a session obeys. finishing-work and the doctrine point here per the ownership map.
- passage: | `docs/plans/` | Active plans only (open or in progress) | A plan leaves the moment it is Complete or abandoned |

### C004
- key: Put finished and abandoned plans with Chapters intact and dated backlog snapshots in `docs/archive/`, and treat it as immutable history.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:19
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's taxonomy. Amended by docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, which names the archived briefs under `briefs/` among what the archive holds.
- verdict: keep
- reason: Immutability is the property the archived-plan carve-out (C016) and the no-edit rule (C060) rest on, and it is what settled the create-path contention (C023) in the archive's favour. Nothing mechanical guards the archive. An archived brief is history as its plan is, which is why the em-dash sweep in `test/em-dash-sweep.test.js` leaves `docs/archive/briefs/` unwalked.
- passage: | `docs/archive/` | Finished and abandoned plans (Chapters intact), their briefs under `briefs/`, and dated backlog snapshots | Immutable history; nothing here is live |

### C005
- key: Keep `docs/backlog.md` to active items only, never a wait on the operator, moving completed items out to a dated snapshot as they finish.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan: the backlog grew without bound because items were struck through in place. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 2026-11-09, on the operator's words of 2026-11-08 quoted in that plan's `## Intent`.
- verdict: rewrite
- landed: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1
- reason: The owner's row; the doctrine states the principle and names this skill as owner. A wait on the operator has one record, the open ask the Channels page reads (AZ001 under the operating-instructions ledger), and a backlog line is a surface he never reads, so the row bars it here where the backlog's scope is stated. session-start.js reports the backlog's counts but prunes nothing.
- proposed: | `docs/backlog.md` | The handoff doc for cross-effort next-steps, active items only, never a wait on the operator | Pruned-live: completed items move to a dated snapshot |
- passage: | `docs/backlog.md` | The handoff doc for cross-effort next-steps, active items only, never a wait on the operator | Pruned-live: completed items move to a dated snapshot |

### C006
- key: Do not zone or move `docs/coordinator-board.md` during a curating pass; it belongs to the coordinator seat.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:21
- provenance: 33c0bed 2026-08-26, the coordinator plan: without a taxonomy row a curating pass reads the board as a stray, and without the charter line a finishing pass rewrites the seat's state; ebf5ee0 2026-08-28 reworded it when the board moved into the memory store.
- verdict: retire
- landed: 368ae03 section 33
- reason: row 621 (Coordinator-board file carve-out), dropped under the mechanism cut.
- proposed: Reduce the paragraph to the hands-off instruction and the seat-state reason, dropping the memory-store provenance and the same-words cross-note.
- baseline-test: yes
- passage: A curating pass neither zones nor moves a `docs/coordinator-board.md` in a project's `docs/`. That file belongs to the coordinator seat. It is a leftover of the seat's board from before it moved to the machine directory the role skill's directory contract names.
- ruled: cut 2026-09-30

### C007
- key: Keep the two append disciplines separate: a plan's Chapters are append-only and travel into the archive, while the backlog is pruned live.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:23
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Approach, which states the two disciplines verbatim and names conflating them as the endless-append cause.
- verdict: retire
- landed: 368ae03 section 33
- reason: row 622 (Separate append disciplines) merge. The taxonomy table carries both halves. The `docs/archive/` row has "Finished and abandoned plans (Chapters intact)" and "Immutable history", close path step 2 has "The Chapters travel untouched.", and the `docs/backlog.md` row (C005) has "Pruned-live" with its cross-effort scope.
- proposed: Fold the cross-effort scope of the backlog into the line 23 paragraph and drop the restatement at the end of line 54.
- proposed: One paragraph: Chapters are append-only and travel with the plan; the backlog is pruned live and holds cross-effort next-steps only.
- baseline-test: yes
- passage: Two append disciplines stay separate. A plan's Chapters are append-only history and travel with the plan into the archive. The backlog is pruned-live and holds cross-effort next-steps only.

### C008
- key: Run the six close-path steps in order as part of close-out.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:27
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan (Section 2, archive-on-complete as part of close-out). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: No finding. The order matters because step 2's move precedes the link repoint and the re-add that afc7790 and aeffbb2 added.
- passage: Run this close path at the finishing pass, in order:

### C009
- key: Confirm the plan reads `Status: Complete` (or abandoned) with a final Chapter written; stop if it is not actually done.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:29
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan.
- verdict: keep
- reason: No finding. The doc-closeout-discipline plan (2026-06-28) later made Complete the doc's terminal state at delivery regardless of commit model, which this step's check presupposes.
- passage: 1. Confirm `Status: Complete` (or abandoned) and a final Chapter. If the plan is not done, stop.

### C010
- key: Move the plan with `git mv docs/plans/<file> docs/archive/<file>` in a git-tracked repo, or a plain move otherwise.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:28
- provenance: b49a47b 2026-06-19 (the docs-lifecycle plan's "git mv, history preserved"), reworded by aeffbb2 2026-08-09. Amended by docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, which moves the plan's brief in the same step (DB003). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The owner's mechanic with its non-git fallback; finishing-work and the templates skeleton restate the `git mv` only. A kaizen note of 2026-09-04 records a project whose archive is nested (`docs/archive/plans/`), which the flat path here does not describe; that is a gap for the rewrite plan to weigh, not a reason to drop the step.
- passage: Move the file with `git mv docs/plans/<file> docs/archive/<file>`, and its brief, where one exists, with `git mv docs/briefs/<file> docs/archive/briefs/<file>`, creating `docs/archive/briefs/` first where it is missing, since `git mv` creates no folder.

### C011
- key: Re-run `git add` on the moved file whenever it carries unstaged edits, so the finalized content is what commits.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:31
- provenance: aeffbb2 2026-08-09, a close-out that finalized the doc, moved it, and committed the pre-finalization bytes because `git mv` stages index content. Rewritten by `docs/archive/claude-kit_archival-repoints-both-ways_spec_v1.md` section 1, its trim folding the move step's last two sentences into one. Rewritten on 2026-12-12 by sections 4 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: cbf310d90 section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The class recurred after the sentence shipped (operator memory git-mv-stages-the-index-content-not-your-edits, applied x6) and no hook catches it, so the rule stays at the point of action with its cause, that `git mv` stages the index content rather than the worktree, which keeps the re-add from reading as superstition beside a `git mv` that appears staged. The fold dropped the stated consequence, that unstaged edits miss the commit, since it follows from that cause.
- passage: Then `git add` each moved file again if it carries unstaged edits.

### C012
- key: Read the `RM` pair against the file in `git status --short` as the sign that the moved file still needs re-adding.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/SKILL.md:31
- provenance: aeffbb2 2026-08-09, same incident as C011. Rewritten by `docs/archive/claude-kit_archival-repoints-both-ways_spec_v1.md` section 1, folded into C011's sentence.
- verdict: retire
- landed: cbf310d90 section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: C011's condition is observable only through this tell, so the rule cannot be obeyed without it. The operator memory names a second tell after the commit (a 100% rename similarity in `git show --name-only` on a file you edited) the rewrite plan may add.
- passage: and an `RM` pair in `git status --short` is the tell.

### C013
- key: Repoint the moved plan's relative links by grepping it for `../archive/` and fixing every hit.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:31
- provenance: afc7790 2026-07-25, an archived plan whose `../archive/<file>` links to sibling plans broke once it sat in archive/ itself. Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The grep, the fix target (`<file>` once archived) and the timing are the rule and stay; the closing "not an edge case" clause argues for the step's existence, which this entry now does. Lands at line 31, the step now ending "Grep the moved file for `../archive/` and fix every hit."
- proposed: Keep the grep, the fix target and the timing; drop the not-an-edge-case clause.
- baseline-test: yes
- passage: Repoint the plan's own relative links, before or right after the move.

### C014
- key: Ensure a plan and any plan it built on or superseded link each other via a `## Related` section, and mark a superseded plan in its header.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:32
- provenance: b49a47b 2026-06-19 (cross-reference on close), extended by afc7790 2026-07-25 with the one-way carve-out. Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: Three duties (link both ways with the header mark, act on the curator's gaps, the archived-plan carve-out) share one step and all survive as separate sentences; the carve-out's restated archive rationale is C004's and drops. This step is the single statement the create path (C023) now points at. Lands at line 32 as three sentences after the step's label, the third "The pointers run one way when the other plan is already archived: the moving plan gets the `## Related` section and the archived one is left alone." The `## Related` name stays in the carve-out because it is the artifact the step names; the restated archive rationale is gone, and C016 is recorded as a flip forced by this entry.
- proposed: State the three duties as three sentences, with the carve-out worded as "the moving plan gets the section and the archived one is left alone" and no restated archive rationale.
- baseline-test: yes
- passage: 4. If the plan built on or superseded another, link both through a `## Related` section and mark a superseded plan in its header.

### C015
- key: Act on any cross-reference gap the `docs-curator` agent flagged at finishing-work's Documentation curation step.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:32
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Section 3 (finishing-work acts on the curator's cross-ref gaps via this skill); amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which points the agent at the finishing-work step that dispatches it.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The owner's duty; finishing-work restates it as the map's pointer surface. The sentence points at `skills/finishing-work/SKILL.md`'s Documentation curation step, which dispatches the agent and receives its report, whose `LIBRARY HYGIENE` block carries the cross-reference gaps, since this page never says what the agent is or when it runs.
- passage: Act on any cross-reference gap `docs-curator` flagged at `skills/finishing-work/SKILL.md`'s Documentation curation step.

### C016
- key: When the related plan is already archived, add the `## Related` section only to the moving plan and leave the archived one untouched.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:32
- provenance: afc7790 2026-07-25, "the cross-reference runs one way when the other plan is already archived".
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The carve-out is the later and more specific rule, consistent with the archive's immutability, and it is the side that wins the create-path contention (C023) and brainstorming's both-directions wording. It is a rule-plus-exception beside C014, not a contradiction. Flipped from keep at section 33's close, a respell forced by C014: C014's drop of the restated archive rationale "`docs/archive/` is append-only, so" from inside this sentence left the carve-out to follow the colon directly; the rule is word for word. Landed as the proposal below.
- proposed: The pointers run one way when the other plan is already archived: the moving plan gets the `## Related` section and the archived one is left alone.
- passage: If the other plan is already archived, only the moving plan gets the `## Related` section.

### C017
- key: Prune the backlog as part of the close path.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:33
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan, reworded by afc7790 2026-07-25.
- verdict: keep
- reason: A five-word step that already points at the prune section; finishing-work names it as the map's pointer.
- passage: 5. Prune the backlog, per Backlog Pruning below.

### C018
- key: Refresh both `docs/README.md` and `docs/plans/README.md` so each drops the plan from its active list and reflects the archive, including any "most recent" pointer.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:34
- provenance: afc7790 2026-07-25, which "names both index files rather than one".
- verdict: retire
- reason: The close path's step 6, which had both indexes drop the plan from their active lists and rewrite the four-plan recency line, is cut with the lists and the line it maintained, and the close path ends at step 5. Retired by docs/plans/claude-kit_queue-stacking_spec_v1.md section 6 on the operator's words of 2026-10-18: "I'm fine with retiring them wholesale. I don't read them, I just thought they helped you."
- passage: 6. Refresh the index. `docs/README.md` and `docs/plans/README.md` both drop the plan from their active list and reflect the archive. The most-recent chain is the `Most recent:` and `Before it:` entries on the line opening `Completed plans are in`. Where either index carries it, both name the same four most recently archived plans. An archival prepends the newly closed plan and drops the oldest.

### C019
- key: Move a Complete plan out of `plans/` rather than relying on the status header, because status is not location.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/SKILL.md:40
- provenance: b49a47b 2026-06-19, the excuses table written for the rule "that died last time" (plans closed in place).
- verdict: retire
- landed: 368ae03 section 33
- reason: The act is C003, and the signal this row invokes (a Complete plan polluting the resume scan) is now raised mechanically by session-start.js:1477 and stop-docs-hygiene.js:173, so the excuse is answered by a hook. The why: a Complete plan left in plans/ is listed as unarchived at every session start and turn end until moved. Retired at the old line 40 at section 33's close: the row is gone, and with C021's the whole table, its header rows and its "This is the rule that died last time" lead-in leaving with them; C020's sentence stands at line 36 where the table stood.
- proposed: Drop the "status says so" excuse row; C003 carries the act and the hooks carry the signal.
- baseline-test: yes

### C020
- key: Archive the plan in the same close-out that finished the work, never later or in a batch.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:41
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan: deferring the archive "to later or a batch" is how plans accumulated in docs/plans/.
- verdict: retire
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The timing bound is a rule the taxonomy row does not carry and survives as a sentence in the close path; "Later is where this rule died before" is change-narrative and its incident is recorded here and in the archived plan. Lands at line 36 as "Archive in the same close-out that finished the work, never later or in a batch.", the close path's own timing sentence directly under step 6, where the retired table stood.
- proposed: State the timing bound as one rule sentence in the close path and drop the history note.
- baseline-test: yes
- passage: Archive in the same close-out that finished the work, never later or in a batch.

### C021
- key: Do not fear losing history when moving a plan; `git mv` preserves history and the Chapters move with the file.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/SKILL.md:42
- provenance: b49a47b 2026-06-19, the excuses table.
- verdict: retire
- landed: 368ae03 section 33
- reason: Step 2 already states "so history is preserved" and "the Chapters travel with the file untouched" at the point of action, so this row is a second copy of the same reassurance. Retired at the old line 42: the row is gone with the table; step 2 at line 30 carries "so history is preserved" and "The Chapters travel with the file untouched."
- proposed: Drop the "moving loses history" excuse row; step 2 already answers it.
- baseline-test: yes

### C022
- key: Add a newly written spec to the active-plans lists in `docs/README.md` and `docs/plans/README.md` before handing it to `executing-work`.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:48
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Section 4 (brainstorming registers a new plan in the index); amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which names both indexes the close path refreshes.
- verdict: retire
- reason: The create path's sentence adding a new plan to the active lists in `docs/README.md` and `docs/plans/README.md` is cut, since neither index carries a per-plan list; step 1 keeps the `docs/verification.md` seeding. Retired by docs/plans/claude-kit_queue-stacking_spec_v1.md section 6 on the operator's words of 2026-10-18: "I'm fine with retiring them wholesale. I don't read them, I just thought they helped you."
- passage: 1. Add it to the active-plans lists in `docs/README.md` and `docs/plans/README.md`.

### C023
- key: For a new plan that builds on or supersedes another, add a `## Related` section linking both directions and note the supersession in the older plan's header.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:41
- provenance: b49a47b 2026-06-19, the create path, written before afc7790 2026-07-25 added the archived-plan carve-out to the close path.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: For an older plan already archived, this step's header note contradicts C004, C016, C060 and the archive README; the carve-out is the later rule and the archive is immutable, so the create path points at the close path's statement rather than restating it without the exception. brainstorming:28 restates the same both-directions wording and gives way on the same trace. Lands at line 43 as "If it builds on or supersedes another plan, cross-reference it per the close path's step 4 above, the new plan taking the moving plan's part there, the archived-plan carve-out included." Step 4 at line 32 states the three duties whole; the clause naming the new plan's part was added at round 1, since step 4 is written for a moving plan. Amendment 2 note: "brainstorming:28 restates the same both-directions wording" describes brainstorming before section 28 (`16c5e61`); at HEAD its line 28 points at this skill's create path rather than restating it, so the contention has one surface, this one, and the pointer lands on it.
- proposed: Make the create path's cross-reference step point at the close path's statement (both directions, header mark, and the archived-plan carve-out) instead of restating it without the carve-out.
- baseline-test: yes
- passage: 3. If it builds on or supersedes another plan, cross-reference it per the close path's step 4. The new plan takes the moving plan's part there, the archived-plan carve-out included.

### C024
- key: Add each cross-effort next-step that surfaced during design and passes `brainstorming`'s worth test to `docs/backlog.md`, and keep one that passes on no ground under the plan's `## Out of Scope` as a `Seen, not built:` line.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:43
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Section 4. Rewritten by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 3 2026-11-13, on the operator's rulings of that day quoted in that plan's `## Intent`.
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 3
- reason: No finding. It is the create-path half of the backlog's cross-effort scope. The backlog takes only what passes the worth test, since the operator ruled that a true finding stays in the plan where it was seen, and the plan's `## Out of Scope` is where the search reads a design-time sighting.
- passage: 4. Add each cross-effort next-step that surfaced during design and passes `brainstorming`'s worth test to `docs/backlog.md`. One that passes on no ground stays under the plan's `## Out of Scope` as a `Seen, not built:` line.

### C025
- key: Move a done backlog item into the quarter's snapshot at `docs/archive/backlog-YYYY-QN.md`, creating the file if absent and appending within the quarter.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:54
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan (backlog-prune to a dated quarterly snapshot). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The owner's mechanic with path, creation and append rule; finishing-work summarizes it and the templates skeletons carry the filename for project readers.
- passage: Move a completed item into the quarter's snapshot at `docs/archive/backlog-YYYY-QN.md`, creating it if absent and appending within the quarter.

### C026
- key: Do not strike backlog items through in place.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:54
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan: strikethrough in place is how the backlog grew without bound.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The prohibition and the snapshot mechanic are the prune section's own and stay; the paragraph's opening restatement of the taxonomy row and its closing restatement of the Chapters-versus-backlog split drop, the latter merging into line 23. The Antipatterns copy (C058) retires in favour of this line. Lands at line 48 as "When an item is done, move it into the quarter's snapshot at `docs/archive/backlog-YYYY-QN.md` (create it if absent; append within the quarter). Do not strike items through in place.", one edit with C061 and C007's first proposal on the old line 54: the "active items only" restatement and the trailing Chapters-versus-backlog clause are gone.
- proposed: Open the prune section with the snapshot mechanic and the no-strikethrough prohibition; drop the "active items only" restatement and the trailing Chapters-versus-backlog clause.
- baseline-test: yes
- passage: Do not strike items through in place.

### C027
- key: On each prune pass read every active item's parked date and name each item older than 90 days, with its date, for a promote, retire, or keep call, save at a plan's close where more than ten are past the threshold (DF001).
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:46
- provenance: fa5df56 2026-08-09, the backlog-visibility plan (docs/archive/backlog-visibility_spec_v1.md): parked items sat unseen, so the prune pass doubles as a 90-day aging check; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which cut the knob sentence's alignment clause. Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads. Split on 2026-12-13 by section 1 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, on kit issue 1681: its key narrowed to the close's bound of ten, which DF001 holds, and its passage unchanged.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The check and its three outcomes with their mechanics all stay; the paragraph is split one sentence per rule and loses only its summary sentence. The tunable-knob sentence stays because the doctrine's craft rule asks for the knob to be named. session-start.js reports the oldest parked date but adjudicates nothing. Lands at line 50 split one sentence per rule and outcome: "Promote it: spec it now. Retire it: move to the snapshot with the reason. Keep it: write the fresh adjudication date ahead of the original, `(YYYY-MM-DD, parked YYYY-MM-DD)`, with the reason it stays, so it ages from the adjudication." Every mechanic and the knob sentence stay; "An item never sits silently past the threshold;" is gone. C028, C062 and C063 are recorded as flips forced by this entry. The knob stays named. Its alignment with the quarterly snapshot cadence, the why of 90 days, lives in this reason, cut from the sentence to pay for that section's pointers. At a plan's close past ten, the check names a count rather than the items (DF001).
- proposed: Split the paragraph into one sentence per rule and outcome, keeping every mechanic and the knob, and drop the summary sentence.
- baseline-test: yes
- passage: The prune pass is also the aging check. Name every active item parked over 90 days, with its date, for a promote, retire or keep call.

### C028
- key: When keeping an aged item, write the fresh adjudication date ahead of the original as `(YYYY-MM-DD, parked YYYY-MM-DD)` with the reason it stays.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:56
- provenance: fa5df56 2026-08-09, the backlog-visibility plan.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The surfacing layer ages an item from the first date on its line (templates.md:85), so the order of the two dates is load-bearing and the form must be stated where the keep call is made. Flipped from keep at section 33's close, a respell forced by C027: C027's split made the keep outcome its own sentence with a capital and a period; the date form and its order are untouched. Landed as the proposal below.
- proposed: Keep it: write the fresh adjudication date ahead of the original, `(YYYY-MM-DD, parked YYYY-MM-DD)`, with the reason it stays, so it ages from the adjudication.
- passage: Keep: write the fresh adjudication date ahead of the original, `(YYYY-MM-DD, parked YYYY-MM-DD)`, with the reason it stays.

### C029
- key: Treat an undated active item as past the threshold: give it a parked date from git history or today's marked `backfilled`, and adjudicate it in the same pass, save at a plan's close past the bound of ten, which counts it and does neither (DF001).
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:46
- provenance: fa5df56 2026-08-09, the backlog-visibility plan (undated backfill). Narrowed in place on 2026-12-13 by section 1 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, on kit issue 1681, to the close's bound of ten, which DF001 holds; the passage is unchanged.
- verdict: rewrite
- reason: The rule stands because the templates skeleton states the same duty, sharing the operative phrase and the closing act: both surfaces read "past the threshold" and both give the backfill and the call to the same prune pass. That is one duty stated once and echoed, not two readings to reconcile. DF001 bounds it at a plan's close past ten, where the item is counted and neither dated nor adjudicated, and the templates skeleton states the same bound (DF001 under that document's heading).
- passage: An undated item is past the threshold: date it from git history, or today's marked `backfilled`, and adjudicate it in the same pass.

### C030
- key: Offer the prune pass in one line when `hooks/session-start.js`'s block reports an oldest item past the threshold and no close-out is near.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:56
- provenance: fa5df56 2026-08-09, the backlog-visibility plan ("a standalone trigger"); amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which names the hook that writes the block.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The session-start block (session-start.js) raises the signal and this sentence is what turns it into an offer; without it the block is a number nobody acts on outside a close-out. The sentence names `hooks/session-start.js`, the hook that writes the block, since this page never says what the session-start block is.
- passage: When no close-out is near and `hooks/session-start.js`'s block reports an oldest item past the threshold, offer the prune pass in one line.

### C031
- key: Start a retrofit with a read-only audit: list every doc, read each plan's `Status` header, and classify each as active plan, completed or abandoned plan, about-the-solution doc, or stray.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:52
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's retrofit mode (read-only proposal first). Retired on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut of pull request 1743, and restored on 2026-12-13 by section 4 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` to the passage as it now reads.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: 2f6d3dc85 section 4
- reason: The trailing "Read before proposing" restates the step's own label and the next step's order; dropping it changes nothing a session does.
- proposed: Drop the trailing "Read before proposing" sentence.
- baseline-test: yes
- passage: 1. **Audit, read-only.** List every doc, read each plan's `Status` header, and classify each: active plan, completed or abandoned plan, about-the-solution doc, or stray.

### C032
- key: Propose the migration, naming which plans move, what the index and backlog will hold, and which READMEs get seeded, then stop and move nothing until confirmed.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:57
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's retrofit mode ("read-only proposal first, apply on approval"); amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which points the blocker set at the file that lists it. Repointed by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, whose blocker-set member no longer says "material decision". Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The gate is a blast-radius stop over a library-wide batch of moves and it stays, because which plans leave the live library is the operator's call over the library's own shape; the stop is stated twice and collapses to one sentence that carries its reason. The gate is the member of executing-work's closed blocker set for an uncovered decision that is the operator's, since the library's shape turns on his preference under the doctrine's intake bullet, rather than the doctrine's stop-for-a-yes rule, whose two-part test a move inside the working tree meets on neither part, so a plan run reaching this stop has a member to declare it under. No standing grant covers a retrofit, so this is not a loop-maintenance gate. Landed at `368ae03` as the step ending "Move nothing until it is confirmed; this is a destructive-enough batch to earn the confirmation."; "Present it and stop." is gone. The sentence naming the gate's blocker-set member carries this reason's claim, so it is quoted as this entry's second passage, and it names `executing-work/SKILL.md`, the file that lists the blocker set.
- proposed: State the proposal contents and one stop sentence that names the batch as destructive enough to earn the confirmation.
- baseline-test: yes
- passage: **Propose the migration.** Move nothing until it is confirmed.
- flag: stale

### C033
- key: On approval, create the zones and READMEs from the templates, `git mv` completed and abandoned plans into the archive, seed the index and backlog, and report what moved.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:64
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's retrofit mode.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The release half of the retrofit gate (class blast-radius, same as C032); the readers' splits keep every word, so there is nothing to compress.
- passage: 3. **Apply on approval.** Create the zones and READMEs from the templates, `git mv` the completed and abandoned plans into the archive, seed the index and backlog, and report what moved.

### C034
- key: Never delete a file during a retrofit; relocate it instead.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:64
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan.
- verdict: keep
- reason: Governs a retrofit pass over a whole tree, where the archive README's "nothing is deleted here" governs one folder; neither contains the other.
- passage: Relocate a file, never delete it.

### C035
- key: Reproduce plan-doc header lines in their exact case and line-start position rather than rewording them, since a reworded line parses as absent.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:68
- provenance: 662e5e3 2026-08-01, fleet S6: the plan declaring the contract violated it twice, and "nothing in the kit told a plan author which lines are load-bearing".
- verdict: keep
- reason: No kit hook validates the rows, so the prose is the only guard, and the silent-default sentence is what makes a session check values rather than key shapes. The engine's name is what C051's coordinated-change rule needs.
- passage: A plan doc's header and structure are not just kit convention. An external engine, the AI OS Spine, parses every plan doc to drive its own fleet. Its parser is case-sensitive and anchored to the start of the line, so a reasonable-looking rewording parses as absent rather than as a variant. Several rows also carry a load-bearing value shape, not just a key shape. A line with the right key and a value the engine does not recognize is worse than a missing line, because it silently substitutes a default rather than failing loud. This is the frozen v1 contract:
- flag: environment

### C036
- key: Write the title as the first H1 (`# <Title>`) with a free-form value.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:72
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: No finding; a contract row.
- passage: | Title | `# <Title>` (first H1) | free-form |

### C037
- key: Write `Status: <value>` above the first `##` heading, and use exactly `Complete` with no trailing text for a plan to read as terminal.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:67
- provenance: 662e5e3 2026-08-01 for the terminality rule; 897d921 2026-08-29, the plan-lifecycle plan, added `Ready` after two finished drafts headed `Draft` went unseen by every recovery surface.
- verdict: keep
- reason: kit-plan-lib.js classifyPlanStatus and session-start.js read the value and nothing writes it, so the exact-value duty is still the author's. The skeleton and brainstorming restate the values by design because 897d921 found "readers and no producer".
- passage: must equal `Complete` exactly, whole string and case-insensitive, for the plan to read as terminal. `Complete (archived)` or any other trailing text does not terminate.
- passage: A `Status:` value with text after `Complete` still reads complete to the session-start push and the personas plugin's documentation check, so write the value exactly.
- passage: `scripts/plan-contract.js` refuses one with trailing text in a spec.

### C038
- key: Write `Commit Model: <value>` above the first `##` heading, opening with `Commit-and-Push`, `Branch-and-PR`, or `Review-Only`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:74
- provenance: 662e5e3 2026-08-01 for the row; 3dc5d86 2026-08-03 extended it "for automated execution ... with the kit-goal or the ai-os subsystems".
- verdict: keep
- reason: "Parks the run" is the engine's behavior on a bad value and the doctrine's ask-before-pushing is a kit session's, two consumers rather than a conflict; session-start.js:1203 reports such a value as unknown. The ownership map gives this skill the admissible values.
- passage: must open with `Commit-and-Push`, `Branch-and-PR`, or `Review-Only`, case-insensitive, trailing prose tolerated. Any other leading token, or an absent header, parks the run without dispatching.

### C039
- key: Under `Branch-and-PR`, name a pull request per section in the trailing prose to get per-section PRs; anything else takes the draft-per-plan default.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:74
- provenance: 3dc5d86 2026-08-03, the engine's reading of the trailing prose.
- verdict: keep
- reason: No finding on this claim; it states how the engine parses the value. Its default's kit-side meaning is C065's question. Whole at the clause grain at line 68 at section 33's close: the claim's words are unchanged, and the sentence's tail after "the draft-per-plan default" is C065's landed passage.
- passage: Under `Branch-and-PR` the trailing prose is also load-bearing. Prose naming a pull request per section opens each section's pull request ready for review. That prose reads `per-section PR` or `one PR per section`, in either word order, with `pull request` spelled out or not. Every other reading, absent prose included, is the draft-per-plan default.

### C040
- key: Write `Disjoint: yes` above the first `##` heading to declare a plan independent of other in-flight work; anything else or an absent header means not disjoint.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:75
- provenance: 3dc5d86 2026-08-03.
- verdict: keep
- reason: No finding; an engine-read row with a safe default.
- passage: `yes`, case-insensitive, declares the plan independent of whatever else is in flight. Anything else, an absent header included, means not disjoint, which is the safe default.

### C041
- key: Use the literal `## Sections of Work` heading and insert no other `##` heading inside that block, which would silently drop every later `### N.` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:76
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: The row states what bounds the block; the placement rules (C053, C054) rely on that consequence and add nothing to it.
- passage: | `## Sections of Work` heading | the literal text `Sections of Work` on a `##` line | bounds the block. Any other `##` heading inserted inside it ends the block early, silently dropping every later `### N.` section |

### C042
- key: Write each section heading as `### N. <Title>` (digits, a period, whitespace) inside `## Sections of Work`, with a free-form title.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:77
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: No finding. A kaizen note of 2026-09-08 records that every plan in the tree carries `Model:` on the heading line while the next row says "the first one following a section heading"; that gap in the row's shape statement is the rewrite plan's to weigh with the OS repo, since the shape is frozen.
- passage: | Section heading | `### N. <Title>` (one or more digits, a period, whitespace) inside `## Sections of Work` | free-form title |

### C043
- key: Write the section model line as `Model: haiku`, `sonnet`, `opus`, or `fable` as a bare token, since a decorated value silently dispatches at a default sonnet model.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:78
- provenance: 662e5e3 2026-08-01 (the plan's own sections carried a compound value and would have dispatched at sonnet), refined by c2114e9 2026-08-01, which split locus off the line.
- verdict: keep
- reason: The row owns the value rule and brainstorming's template instances it as bare tokens since c2114e9; the silent downgrade has no kit-side reader, so the prose is the guard.
- passage: must be exactly `haiku`, `sonnet`, `opus`, or `fable`, trimmed and case-insensitive. Anything else, including a decorated value like `fable (inline)` or a trailing rationale, silently dispatches at a default sonnet model with no error.

### C044
- key: Put whether a section is dispatched or built in the main thread on its own `Locus:` line, which no consumer parses.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:78
- provenance: c2114e9 2026-08-01: `fable (inline)` on the Model line downgraded the section on the engine side and never delivered Fable on the kit side.
- verdict: keep
- reason: The contract records that Locus is deliberately unparsed so the tier can stay bare; brainstorming carries the authoring rule. Each surface has its own half by c2114e9's design.
- passage: Whether a section is dispatched or built in the main thread rides on its own `Locus:` line. No consumer parses that line, precisely so the tier value can stay a bare token

### C045
- key: Use the literal `## Chapters` heading and never rename it, since it bounds the Chapters block and stops the approval-scoped fingerprint.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:79
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: The fingerprint detects drift after a rename and repairs nothing, so the literal-heading duty is the author's.
- passage: | `## Chapters` heading | the literal text `Chapters` on a `##` line | bounds the block, and also marks where the approval-scoped fingerprint stops. Renaming it makes that fingerprint cover the whole document, so every ordinary Chapter append then reads as approval drift |

### C046
- key: Write each Chapter heading as `### Chapter N` with N one or more digits, inside `## Chapters`; a trailing date is convention only.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:80
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: The row states what is parsed; executing-work's Chapter template writes the dated form and is the instance 662e5e3 placed "in the skill a session has loaded at the moment it writes the thing".
- passage: | Chapter heading | `### Chapter N` (only the word and the number are parsed; a trailing ` - <date>` is convention, not contract) inside `## Chapters` | N is one or more digits |

### C047
- key: Write the Chapter's `Completed:` value starting with the section number followed by a period or space, or equal to the section title exactly.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:81
- provenance: 662e5e3 2026-08-01: every Completed line in the declaring plan read "Section N, <title>" and matched none of the forms.
- verdict: keep
- reason: This row is the only statement of the registering forms the executing-work template's pointer lands on (the template itself writes `Completed: <section name>`), and the kaizen note of 2026-09-03 records the miss recurring; no hook rejects a bad value. Amendment 2 note at section 33's close: "the template itself writes `Completed: <section name>`" describes executing-work before section 4; at HEAD the template's line 498 writes `Completed: <N. section title, the bare section number leading; one section per Chapter>`, the bare-number form this row's first accepted shape requires, so the pointer lands on a template that complies.
- passage: must start with the section number followed by a period or a space, or equal the section title exactly, case-sensitive and never a substring. Anything else leaves the section permanently open.

### C048
- key: Read a Chapter's `Completed:` line, with every other contract row that binds the document, through `scripts/plan-contract.js`, which names each fault.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:75
- provenance: 662e5e3 2026-08-01, same incident as C047; amended in place by docs/plans/claude-kit_plan-contract-fails-loud_spec_v1.md section 2 2026-11-04, the checker replacing the hand check.
- verdict: keep
- reason: The near-miss example is the incident's shape and the class recurred on 2026-09-03, so the example is what a session checks against and stays in the cell.
- passage: `scripts/plan-contract.js` reads the rows that bind the document and names each fault. A phrasing like `Completed: Section 1, <title>` matches none of them

### C049
- key: Write the Chapter's `Next: <value>` line with a free-form value; the first one in the Chapter is read.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:82
- provenance: 662e5e3 2026-08-01, fleet S6.
- verdict: keep
- reason: The row fixes the shape; the Chapter template gives its conventional values. Same split as C046.
- passage: | Chapter next line | `Next: <value>`, the first one in the Chapter | free-form |

### C050
- key: Check a template-built plan's `Model:` lines against the bare-token rule, since the brainstorming pick-list includes a decorated value that silently downgrades.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:86
- provenance: 662e5e3 2026-08-01, which left the decorated pick-list value "open and unresolved by design"; c2114e9 2026-08-01 then dropped it from the template.
- verdict: retire
- landed: 368ae03 section 33
- reason: The premise is false at HEAD: brainstorming's pick-list at line 77 reads `haiku | sonnet | opus | fable`, so there is no decorated value to check for. The two instancing sentences around the clause stay, since C051's coordinated-change scope needs them. Retired at line 80: the pick-list clause is gone and the sentence ends "(`skills/brainstorming/SKILL.md`, Spec format)."; the two instancing sentences stand.
- proposed: Delete the "though its own Model: pick-list includes a decorated value ... checked against the bare-token rule" clause; keep the two instancing sentences.
- baseline-test: yes

### C051
- key: Treat any change to a row's shape or value rule as a coordinated, versioned change with the OS repo, never a drive-by edit to plan-doc prose.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:88
- provenance: 662e5e3 2026-08-01 for the freeze; 897d921 2026-08-29 added the bound that a value the row's rule already decides (`Ready`) is not a contract change.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The rule and the bound stay; the opening "This is a frozen v1 contract" restates the table's introduction. The why of the bound: `Ready` is non-terminal under the Status row exactly as every other non-Complete value is, so adding a kit-side meaning to it changes no answer the strict reader gives. Lands at line 82 as "Changing the shape or value rule of any row is a coordinated, versioned change with the OS repo, never a drive-by edit to plan-doc prose. A value a row's existing rule already decides, `Ready` under the Status row, is not such a change."
- proposed: Two sentences: the coordinated-change rule, and the bound that a value the row's rule already decides is not such a change.
- baseline-test: yes
- passage: Changing the shape or value rule of any row is a coordinated, versioned change with the OS repo, never a drive-by edit to plan-doc prose. A value a row's existing rule already decides, `Ready` under the Status row, is not such a change.
- flag: environment

### C052
- key: Add `## Assumptions` or `## Dispatch Authorization` to a plan with no contract version change, since neither appears in any contract row.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:90
- provenance: 2993ac4 2026-08-25 (the dispatch-authority plan added the section as inert to the contract); f75e235 2026-08-26 split the two headings' positions after a fix round over-strengthened the Assumptions rule.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The one act stays as one sentence. The why of the two-position split, now here: the spec template already fixes where `## Assumptions` goes (after `## Out of Scope`, below the sections block) and fixes nothing for `## Dispatch Authorization`, so only the second leaves the position to whoever adds it; reading the strict rule onto `## Assumptions` put every plan in this repository in violation. Lands at line 84 as "Neither `## Assumptions` nor `## Dispatch Authorization` appears in any row above, so a plan gains either with no contract version change."
- proposed: Reduce to the one-sentence rule; the distinction's why lives in the C052 ledger entry.
- baseline-test: yes
- superseded-by: C066
- passage: None of `## Intent`, `## Assumptions` and `## Dispatch Authorization` appears in any row above, so a plan gains any of them with no contract version change.

### C053
- key: Place `## Dispatch Authorization` above `## Sections of Work`, the one position that bounds no block.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:92
- provenance: 2993ac4 2026-08-25, which corrected "a placement rule that permitted a position which silently truncates a later section append".
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The position and its two failure modes (inside the block drops later sections; after `## Chapters` freezes the Chapters parse) are the rule and stay; the closing argument that naming one position is the whole rule is this entry's job. No template reserves a place for this heading, which is why the position must be stated. Lands at line 86 opening "`## Dispatch Authorization` goes **above** `## Sections of Work`, the one position that bounds nothing, which is stricter than outside it. Two blocks here are bounded by the next `##` heading of any kind, so a heading dropped in the wrong place truncates one with no error.", the two failure-mode sentences unchanged after it and the closing argument gone; "the one position that bounds nothing" moved into the rule sentence from the dropped argument, and the sentence was split at its reason at round 1.
- proposed: The position plus the two failure modes as its bound; drop the closing argument.
- baseline-test: yes
- passage: `## Dispatch Authorization` goes **above** `## Sections of Work`. `## Intent` and `## Assumptions` go outside `## Sections of Work` and above `## Chapters`. A misplaced heading truncates the parse silently. Inside `## Sections of Work` it drops every later `### N.` section, and after `## Chapters` every Chapter below it stops registering.

### C054
- key: Place `## Assumptions` outside `## Sections of Work` and above `## Chapters`.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:94
- provenance: f75e235 2026-08-26: a fix round strengthened "outside" to "above" without reading the spec template, and every plan in the repository was then in violation.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: The position and the template's satisfying placement stay; the four sentences of argument move here. The why: `## Out of Scope` already sits between the last section and `## Chapters` in every template-built plan, so the sections block is bounded there whatever `## Assumptions` does, and strengthening this rule is a cross-file change against the template even when the edit touches one file. Lands at line 88 as "`## Assumptions` takes the weaker rule, outside `## Sections of Work` and above `## Chapters`. The spec template's own placement already satisfies it: `skills/brainstorming/SKILL.md` puts the heading after `## Out of Scope`, which is below the sections block and above `## Chapters`."
- proposed: Two sentences: the position, and that the template's placement after `## Out of Scope` already satisfies it.
- baseline-test: yes
- superseded-by: C067
- passage: `## Intent` and `## Assumptions` go outside `## Sections of Work` and above `## Chapters`.

### C055
- key: Add either heading to an approved plan deliberately and name the addition in the Chapter, since it reads as approval drift.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:96
- provenance: 2993ac4 2026-08-25, the dispatch-authority plan.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: brainstorming:96 owns the general rule for any deliberate amendment above `## Chapters` and executing-work:73 applies it to header normalization; this paragraph becomes the two-heading instance pointing at that rule instead of restating the fingerprint mechanics C045's row already carries. Lands at line 90 as "Adding either heading to an approved plan mid-run is an edit above `## Chapters`: make it deliberately and record it in the Chapter, per the approval-drift rule in `skills/brainstorming/SKILL.md`'s spec format." That rule sits at `plugins/grimoire/skills/brainstorming/SKILL.md` lines 96 to 98 at HEAD. Amendment 2 note: "executing-work:73 applies it to header normalization" describes executing-work before section 4; at HEAD the normalization sits at line 75, under the bold lead "On an armed run, never stop to ask whether the plan was approved".
- proposed: (via A101) One sentence: adding either heading mid-run is an above-Chapters edit and is made and recorded per brainstorming's approval-drift rule.
- baseline-test: yes
- superseded-by: C068
- passage: Adding any of these headings to an approved plan mid-run is an edit above `## Chapters`. Make it deliberately and record it in the Chapter, per the freeze rule in `skills/brainstorming/SKILL.md`'s spec format.

### C056
- key: Seed every skeleton from `references/templates.md` rather than inventing a new shape per project.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:100
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Section 2 ("templates are referenced, not inlined into every caller"). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The pointer at the skeleton source names no list of skeletons, since a list here falls behind each skeleton the templates gain, as it fell behind the catalog's.
- passage: Seed every skeleton from `references/templates.md`, never inventing a new shape per repository.

### C057
- key: Do not close a plan in place by flipping status to Complete and never moving the file.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:104
- provenance: b49a47b 2026-06-19, the Antipatterns list of the docs-lifecycle plan's skill.
- verdict: retire
- landed: 368ae03 section 33
- reason: The negation of C003 and C020 in the same document, and its exact shape is caught by stop-docs-hygiene.js:173 (holds the turn once, naming the files) and session-start.js:1477, the hooks the docs-lifecycle plan's Sections 6 and 8 installed as the net for this failure. Retired at the old line 104: the bullet is gone; the list at lines 98 and 99 is C059's and C060's.
- proposed: (via A104) Drop the "closing a plan in place" antipattern line; C003 and C020 carry the rule and the hooks carry the catch.
- baseline-test: yes

### C058
- key: Do not let the backlog only grow by striking completed items through instead of moving them to a snapshot.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:105
- provenance: b49a47b 2026-06-19, the Antipatterns list.
- verdict: retire
- landed: 368ae03 section 33
- reason: A restatement of C026 from the prune section of the same document with no added bound and no hook; the owner line carries it. Retired at the old line 105: the bullet is gone; C026's line 48 carries the prohibition.
- proposed: Drop the "backlog that only grows" antipattern line; C026 carries the prohibition.
- baseline-test: yes

### C059
- key: Do not fork a parallel copy of a doc; update it in place.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:106
- provenance: b49a47b 2026-06-19, the Antipatterns list.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The skill's only explicit no-fork statement (C002's row says "updated in place" and names no forking); the docs-curator charter carries the same constraint because a dispatched curator loads no skill.
- passage: - Forking a parallel copy of a doc instead of updating it in place.

### C060
- key: Do not edit an archived plan to reflect new work; write a new plan cross-referenced to the one it builds on.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:107
- provenance: b49a47b 2026-06-19, the Antipatterns list, alongside the archive README skeleton's identical rule.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The skill's only statement of the act that C004's immutability implies, and the rule the create path (C023) now defers to for an archived older plan.
- passage: - Editing an archived plan for new work. New work gets a new plan, cross-referenced to the one it builds on.

### C061
- key: Keep the backlog scoped to cross-effort next-steps only, kept lean, distinct from per-plan Chapter history.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:54
- provenance: b49a47b 2026-06-19, the docs-lifecycle plan's Approach (the backlog is cross-effort next-steps; Chapters are the effort-level history).
- verdict: retire
- landed: 368ae03 section 33
- reason: row 622 (Separate append disciplines) merge. The backlog's cross-effort scope now sits in the taxonomy table's `docs/backlog.md` row (C005): "The living handoff doc for cross-effort next-steps, active items only".
- proposed: (via A020) Fold the cross-effort scope of the backlog into the line 23 paragraph and drop the restatement at the end of line 54.
- baseline-test: yes
- passage: The backlog is pruned-live and holds cross-effort next-steps only.

### C062
- key: When the aging-check call on an item is promote, write its spec now where it passes the worth test, and retire one that passes on no ground with a reason naming the test.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:49
- provenance: fa5df56 2026-08-09, the backlog-visibility plan's promote/retire/keep call. Rewritten by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 3 2026-11-13, which puts the worth test in front of a promote.
- verdict: rewrite
- landed: 368ae03 section 33
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 3
- reason: No finding of its own; the promote outcome's mechanic, kept whole by the C027 rewrite. Flipped from keep at section 33's close, a respell forced by C027: C027's split made the parenthetical "promote it (spec it now)" its own sentence with a capital and a period; the words are unchanged. It landed at section 33 as the proposal below. A promote now meets the worth test first, so an aged item with no ground retires rather than becoming a spec.
- proposed: Promote it: spec it now.
- passage: Promote: spec it now, where it passes `brainstorming`'s worth test. An item that passes on no ground retires instead, its reason naming the test.

### C063
- key: When the aging-check call on an item is retire, move it to the backlog snapshot along with the reason for retiring it.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:56
- provenance: fa5df56 2026-08-09, the backlog-visibility plan.
- verdict: rewrite
- landed: 368ae03 section 33
- reason: No finding of its own; the retire outcome's mechanic, kept whole by the C027 rewrite. Flipped from keep at section 33's close, a respell forced by C027: C027's split made the parenthetical "retire it (move to the snapshot with the reason)" its own sentence with a capital and a period; the words are unchanged. Landed as the proposal below.
- proposed: Retire it: move to the snapshot with the reason.
- passage: Retire: move it to the snapshot with the reason.

### C064
- key: When a worker runs under the external engine, do not touch the plan's Status header at all; setting it to In Progress at start is executing-work's own instruction, not this contract's guarantee.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:65
- provenance: 897d921 2026-08-29, the plan-lifecycle plan; the stand-down itself is the external-engine-standdown plan's (2026-07-22), which names executing-work's Run Mode check as the rule's owner.
- verdict: retire
- landed: 368ae03 section 33
- landed: 1aa3fff5 section 4
- reason: row 634 (Status header value rules) shrink removed the pointer. The act is carried by `plugins/grimoire/skills/executing-work/references/starting.md:9`, "A worker under an external engine (the stand-down below) leaves the header to its engine.".
- proposed: (via A115) Replace the cell's stand-down clause with a pointer at executing-work's external-engine stand-down.
- baseline-test: yes
- passage: A worker under an external engine leaves the header to its engine, per that skill's External-engine stand-down
- flag: stale

### C065
- key: Under the draft-per-plan default, open one draft PR at the first section close, refresh it each section, and flip it ready during the finishing pass.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:74
- provenance: 3dc5d86 2026-08-03, written "for automated execution ... with the kit-goal or the ai-os subsystems". The kit session's sentence names both endings under `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5, 2026-11-15. Amended by `docs/archive/claude-kit_direct-landing_spec_v1.md` section 3, 2026-11-20: the reason points at step 7 for the choice of ending, where it said step 7 reads the host's rule.
- verdict: rewrite
- landed: 5a3a6c2 section 2
- landed: 58cd6259a section 5
- reason: The sentence describes what the engine does with the trailing prose, but read as a kit instruction it contradicts executing-work:469 ("The PR happens in finishing-work") and finishing-work:89, and the ownership map lists the tension under Unowned or contested. Word it as the engine's value rule and point at finishing-work for the kit's own PR moment; the operator's ruling on the contested row is what closes it. Lands at line 68 under Decisions 3.1, the Commit Model row's value cell reading "is the draft-per-plan default, under which the engine opens one draft pull request at the first section close, refreshes it each section, and flips it ready at the finishing pass. A kit session opens its own pull request at `finishing-work`'s close, per that skill's Apply the commit model step." Ruling 4 of the corpus rewrite's rulings batch (docs/backlog.md, 2026-09-13) extends that sentence to the three acts finishing-work now performs, and it reads "A kit session opens its own pull request at `finishing-work`'s close where none is open, marks it ready for review and arms auto-merge, per that skill's Apply the commit model step.", the arm stated flat at the time because finishing-work then armed with no precondition, so a clause conditioning it here would restate the act narrower than its owner performs it. The engine's draft-per-plan clause before it is unchanged, and whether a kit session's draft opens earlier than finishing is undecided under that ruling. Amendment 2 note: "executing-work:469" is line 450 at HEAD, inside step 7's Branch-and-PR bullet, and "finishing-work:89" is line 93, inside step 7 "Apply the commit model" (lead at line 91). The ownership map's contested row for this moment is gone, its owned row naming `finishing-work` with this row in the pointer column. Amended by `docs/plans/claude-kit_restack-at-ready_spec_v1.md` section 3, 2026-10-30: finishing-work now arms only where the pull request's base is the trunk, so the row states that condition. The kit session's sentence names both endings in one clause and points at step 7 of `finishing-work`, which owns the choice between them, since a plan landed by a push is never marked ready.
- proposed: Word the draft-per-plan sentence as what the engine does with the value, and point at finishing-work for when a kit session opens its pull request; the operator's ruling on the map's contested row closes it.
- baseline-test: yes
- passage: Under it the engine opens one draft pull request at the first section close, refreshes it each section, and flips it ready at the finishing pass. A kit session opens its own pull request at `finishing-work`'s close where none is open, and that skill's Apply the commit model step, step 7, ends the plan either ready for review, armed where its base is the trunk, or landed by a push.
- flag: stale

### C066
- key: Add `## Intent`, `## Assumptions` or `## Dispatch Authorization` to a plan with no contract version change, since none of them appears in any contract row.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:92
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19, which added `## Intent` to the spec template; the rows are unchanged and the first two headings' standing is C052's.
- verdict: keep
- reason: C052's one-sentence act gains a third heading. `## Intent` sits between `## Goal` and `## Approach`, above the first bounded block, so it reaches no row and the contract stays at v1. The sentence has to say so, since a heading added to the template reads as a contract change to a reader who never opens the rows.
- passage: None of `## Intent`, `## Assumptions` and `## Dispatch Authorization` appears in any row above, so a plan gains any of them with no contract version change.

### C067
- key: Place `## Intent` and `## Assumptions` outside `## Sections of Work` and above `## Chapters`, which the template's placement of both satisfies.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:96
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; the weaker rule and its reason are C054's.
- verdict: keep
- reason: C054's weaker rule holds for both headings, and the two satisfy it from opposite sides of the sections block. The sentence names each placement so neither is read as the other's: a reader mirroring `## Assumptions`'s after-Out-of-Scope position onto `## Intent` would put a plan's why below its sections, so anyone reading the plan top to bottom meets the how before the why the how exists to serve. The other direction breaks nothing, since above the sections block also satisfies the weaker rule, so the sentence names it only to keep the template's order in one place.
- passage: `## Intent` and `## Assumptions` go outside `## Sections of Work` and above `## Chapters`.

### C068
- key: Add any of the three headings to an approved plan mid-run deliberately, as an edit above `## Chapters` recorded in the Chapter.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:98
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; the instance and its pointer are C055's.
- verdict: keep
- reason: C055's instance grows from two headings to three. A plan written before the template carried `## Intent` gains it mid-run as an edit above `## Chapters` like the other two, so the sentence names the class rather than a pair.
- passage: Adding any of these headings to an approved plan mid-run is an edit above `## Chapters`. Make it deliberately and record it in the Chapter, per the freeze rule in `skills/brainstorming/SKILL.md`'s spec format.

### J001
- key: Record a plan run's approval in a `## Dispatch Authorization` section by reference, quoting no words, naming who approved the run, when, on which channel, which persona relayed it and in which record where one did, and which sessions the grant covers, by default "any session holding this plan", and read it as an approval, never an instruction to start the run. Record a word that was given in one of three forms: the operator's approval of the plan's sketch or recap on a warranted channel, heard by the author or relayed in the peer-sessions relay form by any persona but the liaison, the architect seat's authorship under the standing delegation, or a chain handoff; never record a pending state, and read a section naming no given word as recording no word.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:88
- provenance: 2993ac4 2026-08-25, as the kit-goal ledger's C029; moved here from the deleted kit-goal skill's ledger by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which gave the section's definition to curating-docs. Rewritten by `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` (plan 845) section 1 2026-10-31, on the operator's ruling of 2026-10-30 recorded by reference under that plan's Intent, that a plan a worker writes from a brainstorm with him on his channel carries his approval from that brainstorm, recorded by the worker in the plan itself. Its fix round 1 on 2026-10-31 added the channel field, the quotation bar and the no-word definition here, on the section's prose review. The relayed form, with the relaying persona and its record among the fields, added by that section's fix round 4 the same day, on the operator's decision 6 of that date, relayed by the coordinator persona from its channel and recorded as relayed, by reference, under that plan's Intent. Its source moved to line 88 and its reason given the relaying-fields sentence by that section's fix round 15 the same day, and the first form given the hearing persona's warranted channel and the coordinator persona relaying for it by fix round 16, both on the coordinator persona's rulings of 2026-10-31 in its records to the architect persona. Its fix round 17 the same day named decision 6 by channel and hearer. Its fix round 18 the same day named the no-check ruling the record field rests on, by channel and hearer. Narrowed by `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 2026-11-23, on that section's security review, which excepted a relay by the liaison persona from the first form.
- verdict: rewrite
- landed: 1aa3fff5 section 4
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 1
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 4
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 15
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 16
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 17
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 18
- landed: `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2
- reason: Plans in this repository carry the section, so its fields need one owner, and this skill already owns the plan document's format and the section's placement (C043). The meaning is the one the section had before the move, which the plan's Approach keeps: an approval of the run, never an instruction to start it. The forms and the pending-state sentence exist because a worker's brainstormed plan shipped its section reading "None yet" and reached the operator for a second approval, as plan 845's `## Intent` records. The section records by reference and quotes no words, as `docs/backlog.md`'s by-reference entry settled, and both rules sit here at the format's owner so brainstorming's step 9 (AL001 under that ledger) and the coordinator's return of an empty section (AL001 under that ledger) point at one definition. The channel is a field because the brainstorm approval counts only on a warranted channel. The relaying persona and its record are fields because the first form admits an approval another persona heard and relayed in the peer-sessions relay form, on the operator's decision 6 of 2026-10-31, relayed by the coordinator persona from its channel and recorded as relayed, by reference, in plan 845's Intent, so the section names the hop the yes crossed and the record that carried it, the record being the whole evidence of the hop, since by his ruling of 2026-10-31 on the coordinator persona's channel, heard by it directly and recorded by reference in that Intent, no file verifies the relay. A relay by the liaison persona is excepted because the peer-sessions blocker paragraph names it no relayer (CL001 under that ledger), since the liaison skill sends a speaker's answer to the question's own item, which ties it to one question and to the person who gave it.
- passage: A `## Dispatch Authorization` section records a plan run's approval by reference and quotes no words: who approved it, when, on which channel, which persona relayed it and in which record where one did, and which sessions the grant covers, by default "any session holding this plan". It never instructs a run to start. Its word takes one of three forms. The first is the operator's approval of the plan's sketch or recap on a warranted channel, whether the author heard it or another persona heard it on its warranted channel and relayed it to the author, in its own record or the coordinator persona's, in the peer-sessions skill's relay form, a relay by the liaison persona excepted, as that skill's blocker paragraph states. The second is the architect seat's authorship under the machine's standing delegation, and the third a chain handoff.
- passage: It records a word already given and never a pending state. A section naming none records no word, its author's omission and not the plan's state. One reading "once the operator approves" is that case.

### J002
- key: Run a plan that arrives by peer message under its `## Dispatch Authorization` section only once the grant stands as the peer-sessions skill states, by a trace to the operator's word or to the architect seat's authorship under the standing delegation, or a chain handoff.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:86
- provenance: 2993ac4 2026-08-25, the review's Critical: a peer could author a section and have a receiver run work the operator never approved; f75e235 2026-08-26 found the same gap in the architecture doc. The kit-goal ledger's C030, moved here from the deleted kit-goal skill's ledger by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which gave the section's definition to curating-docs. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, which widened the trace's target as peer-sessions' H001 states. Reworded by `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` (plan 845) section 1 2026-10-31, on the operator's ruling of 2026-10-30 recorded by reference under that plan's Intent, whose forms sentence (J001) now names the standing delegation, so this sentence drops it. Its fix round 1 on 2026-10-31 pointed the sentence at J001's forms rather than listing them a second time, on the section's prose review.
- verdict: rewrite
- landed: 1aa3fff5 section 4
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 1
- reason: Any peer can commit such a section and no tool performs the trace, so a receiver that runs a plan on the section's presence alone lets whoever wrote the plan hand it work. The peer-sessions skill owns the trace and the chain handoff, and this sentence points there (J003). Widened on 2026-10-19 to the architect seat's authorship, which peer-sessions' H001 owns. The first two of J001's forms are the trace's targets and the third is the handoff, so the sentence names them by place. How a receiver other than the author reads a recorded sketch or recap approval is the peer-sessions ledger's AL002.
- passage: A plan arriving by peer message runs under it once the grant stands, by a trace to either of the first two forms or by a chain handoff.

### J003
- key: Read the peer-sessions skill for the trace, the chain handoff, the message's standing and the reply states.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:86
- provenance: 2993ac4 2026-08-25, as the kit-goal ledger's C031; moved here from the deleted kit-goal skill's ledger by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which gave the section's definition to curating-docs.
- verdict: keep
- landed: 1aa3fff5 section 4
- reason: No finding. The pointer the ownership map requires: its Dispatch Authorization row names peer-sessions for the trace and curating-docs for the format.
- passage: The peer-sessions skill owns the trace and the handoff, with the message's standing and the reply states.

### J004
- key: Route a gap the plan leaves by the doctrine's intake bullet, since a `## Dispatch Authorization` section supplies no live steering.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:86
- provenance: 61a9825 2026-08-29, as the kit-goal ledger's C038; moved here from the deleted kit-goal skill's ledger by `docs/plans/claude-kit_goal-leash-removal_spec_v1.md` section 4 on 2026-10-06, which gave the section's definition to curating-docs. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, which gave the intake bullet the test for a gap that is the operator's (its H004).
- verdict: keep
- landed: 1aa3fff5 section 4
- reason: The section is committed before the run starts, so it answers only what the plan already states. A gap it leaves is routed as any intake gap, by the doctrine's intake bullet, which decides whether the fleet or the operator closes it, and the grant is never read as licence past that.
- passage: The section supplies no live steering, so a gap the plan leaves takes the doctrine's intake routes, opening "Enumerate the gaps at intake".

### F001
- key: At the create path, seed a missing `docs/verification.md` from the templates with a row per instrument the spec's `Verify:` lines name.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:38
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: Brainstorming's self-review checks every `Verify:` line against the catalog (F004 under the brainstorming SKILL.md heading), so a repository without one gets it at the step that already runs when a spec is written. Seeding the rows the spec names keeps the catalog to instruments a plan uses.
- passage: Seed a missing `docs/verification.md` from the templates, and add a row per instrument the spec's `Verify:` lines name that it lacks.

### F002
- key: Treat a section's `Verify:` line as no contract change, since no row names it.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:82
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: No consumer parses the line, as none parses `Tests:` or `References:`, so the contract stays at v1. The sentence says so where the contract is stated, because a line added to the spec template reads as a contract change to a reader who never opens the rows (C066).
- passage: No row names a section's `Verify:` line either.

### AE001
- key: At the create path, seed the Failure by Area table where the catalog lacks it, and a row for each top-level area the spec's Files in scope touch that the table lacks.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:37
- provenance: docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md section 3 2026-10-21, stage 8 of the review-verification program (docs/review-verification-program.md), carrying its frame: "a per-area 'what failure looks like here' section in each repository's `docs/`, read by the reviewer brief."
- verdict: keep
- reason: Rows are each repository's own, so no skill can carry them, and the create path is the one step that runs when a spec is written. Seeding by the areas the spec touches grows the table where a reviewer will next read it, rather than all at once.
- passage: Seed the Failure by Area table, and a row per top-level area the spec's Files in scope touch, where either is missing.

### DB001
- key: List `docs/direction.md` in the taxonomy as the operator's direction ledger for the repository, operator-owned, read by sessions and never written by them.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 1 2026-10-24, the kit half of spec 4 of the standup program in the Channels repository. Amended by docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11, which names the changelog folder in the intro sentence (BK001). Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, which names the features folder in the intro sentence (CW002). Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: The role skill owns the ledger's line shape and writer rule (its DB001 and DB002), and the taxonomy names the repository form so a curation pass meeting `docs/direction.md` knows it is the operator's file rather than a stray root document to tidy or archive. The intro sentence names it beside the backlog because both are living root files outside the three zones, and names each folder the table adds outside them for the same reason.
- passage: | `docs/direction.md` | The operator's direction ledger for this repository, in the operator's own words, in the line shape the role skill's coordinator-directory contract states | Operator-owned: sessions read it and never write it |
- passage: Three zones, each with one job, plus the briefs folder, the changelog folder, the features folder, the backlog and the operator's direction ledger.
- landed: c2ea420f0 section 1
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3

### DB002
- key: List `docs/briefs/` in the taxonomy as the plan brief of each active plan that has one, named `<plan stem>.md` after its plan in the prose-register skill's Plan Brief form, moving to `docs/archive/briefs/` with its plan at the close path.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:18
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, the kit half of spec 4 of the standup program in the Channels repository; the folder is a default that plan's Assumptions record, chosen over the sketched `docs/plans/briefs/` because the em-dash write guard exempts every file under `docs/plans/` and the brief is operator-facing.
- verdict: keep
- reason: The taxonomy is where a curation pass learns what each folder holds and when a file leaves it, so a brief meeting a tidy or retrofit pass is read as its plan's companion rather than as a stray. The row names the brief's form by pointer because prose-register owns it (its DB001 to DB004), and names the move because the brief's lifecycle is its plan's: it exists while the plan is active and archives with it. The intro sentence names the folder beside the backlog and the ledger because it sits outside the three zones.
- passage: | `docs/briefs/` | The plan brief of each active plan that has one, named `<plan stem>.md` after its plan, in the form the `prose-register` skill's Plan Brief section states. A plan written before briefs gains one at its finishing pass | Moves to `docs/archive/briefs/` with its plan at the close path |

### DB003
- key: At the close path's move step, move the plan's brief, where one exists, with `git mv docs/briefs/<file> docs/archive/briefs/<file>` beside the plan's own move, creating `docs/archive/briefs/` first where it is missing, and re-add each moved file that carries unstaged edits.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:28
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25. Rewritten on 2026-12-12 by sections 4 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The brief shares its plan's file name, so the same step with the same verb moves it, and a brief left behind would show on the operator's page as an active plan after its plan archived. finishing-work's step 6 refreshes the brief just before this path runs (its DB001), so the moved brief is the refreshed one, and the re-add sentence covers it as it covers the plan, since `git mv` stages the index content and not the worktree. The move is conditional on the brief because the plans already open when briefs began carry none, and an unconditional `git mv` would fail closing or abandoning one. The folder is created first because `git mv` renames and never creates a missing destination folder, and `docs/archive/briefs/` exists nowhere until the first brief arrives.
- passage: and its brief, where one exists, with `git mv docs/briefs/<file> docs/archive/briefs/<file>`, creating `docs/archive/briefs/` first where it is missing, since `git mv` creates no folder.
- passage: Then `git add` each moved file again if it carries unstaged edits.

### DB004
- key: At the create path's first step, check that `docs/briefs/<plan stem>.md` exists for the new plan, and send a plan with none back to brainstorming step 9 before the path continues.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:39
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The create path is the one step that runs when a spec is written and before executing-work takes it, so it is where a missing brief is cheapest to catch: the design conversation is still in the window and the author who wrote the Intent can project it. The check is the first step because the later steps seed and cross-reference files the brief does not depend on, and a plan with no brief should not reach them as if complete. The form is pointed at rather than restated, since prose-register owns it and brainstorming's DB005 owns the write.
- passage: Check that `docs/briefs/<plan stem>.md` exists for the new plan, the brief `brainstorming` step 9 writes in the form the `prose-register` skill's Plan Brief section states. A plan with no brief goes back to that step before the path continues.

### BK001
- key: List `docs/changelog/` in the taxonomy as one entry per finished plan whose change a user can see, at `docs/changelog/<YYYY-MM>/<YYYY-MM-DD>_<plan stem>.md` dated the day it is drafted, in the prose-register skill's Changelog Entry form, a second close on one day taking `_2` and work with no plan a short slug, with the folder's README seeded from the templates with a new or retrofitted library, or where it is missing when the first entry is written.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:19
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11, on the operator's ask of 2026-11-11 recorded in that plan's Intent that changelogs live with the repository they maintain.
- verdict: keep
- reason: One file per entry keeps open branches from editing one file's top, which would make most landings conflict, and lets an entry travel with its change onto any branch, as the plan's Intent records in refusing one changelog file per repository. The month folder keeps a listing short, and the day and plan stem make the name unique and tie the entry to its plan with no index. The `_2` suffix covers a plan reopened and closed again the same day. The README is seeded with the rest of a new or retrofitted library, as every README is, and otherwise at the first entry, so a finishing pass in a library that predates the folder still finds it seeded before it writes. The form is pointed at because prose-register owns it (BK001 to BK008 under that ledger).
- passage: | `docs/changelog/` | One entry per finished plan whose change a user can see, at `docs/changelog/<YYYY-MM>/<YYYY-MM-DD>_<plan stem>.md` dated the day it is drafted, in the form the `prose-register` skill's Changelog Entry section states. A second close of one plan on the same day adds `_2` before `.md`, and work with no plan takes a short slug for the stem. The folder's `README.md` is seeded from the templates with a new or retrofitted library, or, where it is missing, when the first entry is written |
- landed: 4a913c619 section 1

### BK002
- key: Keep the changelog folder append-only: never rewrite, move, archive or prune an entry, answer a wrong entry with a new one carrying `Corrects:` while the wrong one gains a single `Corrected by:` line, and record a reverted change as an entry of kind `withdrawn`.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:19
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11, on the operator's words of 2026-11-11 in that plan's Intent that he scrolls back through the changelog to check older work.
- verdict: keep
- reason: The changelog is the running account a reader scrolls back through, so an entry rewritten in place would change what a tester already acted on with no trace. Unlike a brief, an entry is not archived with its plan, since its reader looks in the changelog and not in the archive. The `Corrected by:` line is the one edit allowed, so a reader landing on a wrong entry finds its correction. A revert gets its own entry because the change it undoes was announced.
- passage: Append-only history: an entry is never rewritten, moved, archived or pruned. A wrong entry is answered by a new one carrying `Corrects:`, and the wrong one gains a single `Corrected by:` line. A reverted change writes an entry of kind `withdrawn` |
- landed: c2ea420f0 section 1

### CA001
- key: At the close path's repoint step, after the move and before any inbound repoint, grep from the repository root with `git grep -n -F --untracked -e '<file>'` and sort each occurrence once: one under `docs/archive/`, the files just moved included, or inside any plan's Chapters is skipped and stays, one elsewhere that links to or spells the old path of the plan or its brief is inbound and repointed to the archive, and any other stays; record the outbound count and the inbound, skipped and stayed counts, summing to the occurrences, with a rationale ledger's amendment line naming the plan as the control that must sort as inbound and the inbound count called unproven without one; then check that a search for the old spellings returns only skipped occurrences, which tests those spellings alone.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:32
- provenance: docs/archive/claude-kit_archival-repoints-both-ways_spec_v1.md section 1 2026-11-04, closing kaizen issue 394: an archival that repointed only the moved plan's own links left 22 inbound pointers dead in one pass and three from earlier passes. Rewritten on 2026-12-12 by sections 4 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: cbf310d90 section 1, with its fix rounds at 6c6bf46b2, 396dbcdc9, b3e2764d3, 27d5dff20 and 5b7c5c08a, and its finishing pass
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: A pointer at the old path dies on the move whichever side holds it, and the step named only the moved file's outbound links, so the inbound side broke on every close. One search for the file name is the whole mechanism, which is why the plan refused an archival script. It searches the bare name as a fixed string, from the root because `git grep` searches only below the directory it runs in, and with `--untracked` so it reaches a pointer the close-out wrote and has not yet added. The bare name finds a sibling plan's `<file>` link, a document's `../plans/<file>` and the brief, which moves under the plan's own file name. That search matches a pointer as well after it is repointed as before, since `docs/archive/<file>` holds the name too, so the occurrences are sorted once, before any inbound repoint, and the control is an occurrence that must sort as inbound rather than one that stops matching. The closing search shows the repoint finished for the spellings it names; a sibling's bare `<file>` link holds none, so only the sort guards it. The archive and the Chapters are append-only history, so an occurrence there records where the plan stood and stays, counted as skipped, under the operator's rulings of 2026-11-09 (Option B) and 2026-11-11, the files just moved included, whose acceptance lines record their own old paths. The control is the amendment line because a plan that amended a ledger names itself there as `docs/plans/<file>`, while the ledger overview's table names a plan by its bare file name in a cell, a mention that stays, as does another file whose name ends the same way. The counts sum to the occurrences, which shows one left out of every count, though not one sorted into the wrong count. A project with no rationale ledgers, or a plan that amended none, has no control, and a silent search with no control proves nothing, so the Chapter calls the inbound count unproven rather than clean.
- passage: Then repoint every pointer at the old paths, since a moved file's inbound links die the same way. After the move, before any inbound repoint, run `git grep -n -F --untracked -e '<file>'` from the repository root and sort each occurrence once. One under `docs/archive/`, the files just moved included, or inside any plan's Chapters is skipped and stays, as append-only history. One elsewhere that links to or spells the old path of the plan or its brief, from the root or from the file holding it, is inbound and repointed to the archive. Any other stays. The Chapter records the outbound count and the inbound, skipped and stayed counts, which sum to the occurrences. A rationale ledger's amendment line naming the plan is the control that must sort as inbound, and without one the Chapter calls the inbound count unproven. Last, `git grep -n -F --untracked -e 'plans/<file>' -e 'docs/briefs/<file>' -e '../briefs/<file>'` returns only skipped occurrences.

### CA002
- key: Leave a missing `docs/plans/README.md` absent rather than seeding it, and read its absence as the repository's shape, never as drift.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:24
- provenance: docs/archive/claude-kit_archival-repoints-both-ways_spec_v1.md section 1 2026-11-04, closing the half of kaizen issue 751 that still stands: a close step naming an index file unconditionally made a curator report a chosen absence as drift and cost the closer a by-hand check.
- verdict: retire
- landed: cbf310d90 section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The taxonomy's `docs/` root row names the root README as the index of the stable documents rather than of plans (C002), so a plans index is a retrofit's choice the templates serve, never a required file. Seeding one wherever it is absent was refused for that reason. Saying so beside the table stops a curation pass from reporting the chosen absence as drift.
- passage: A repository that keeps no `docs/plans/README.md` is left absent one. The root README indexes the stable documents, and a plan index is a retrofit's choice the templates serve, so a curator reads a missing one as the repository's shape and never as drift.

### CR001
- key: Treat the `Board Item:` header line as the kit's own, which no contract row names and the engine does not read.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:87
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2 2026-12-06, on the operator's ask of 2026-12-06, quoted in that plan's Intent, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2
- reason: The engine's parser reads the rows the table lists and no other header line, so the line adds no contract version, as `## Intent` (C066) and a section's `Verify:` line (F002) add none. The sentence says so where the contract is stated, because a line added to the spec template reads as a contract change to a reader who never opens the rows. The kit's own checker, `scripts/plan-contract.js`, still reads the line's form as its Board Item header row, so a malformed value faults with no row in the table.
- passage: The `Board Item:` header line is the kit's own: no row names it, and the engine does not read it.

### CR002
- key: Point at `references/board.md` for the rule the `Board Item:` header line follows and the DevOps board item it names.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:87
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 1, which puts the rule in a reference file this skill names.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The rule runs from a plan's writing to its end, across five skills' moments, so it sits in one owner file and every other place points at it, as the doctrine's one-owner rule asks. The contract paragraph is where a reader meets the header line (CR001), so the pointer sits beside it and a reader of the line finds its rule in one step.
- passage: `references/board.md` states the rule for that line and the DevOps board item it names.

### CR003
- key: Before step 2 moves an abandoned plan whose Chapters record no `DevOps:` line for `move --to abandoned` to the archive, run `board-item.js move --to abandoned` on its DevOps board item, as `references/board.md` states.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:30
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 7, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking. Rewritten by that section's fix round 1 on the same day to the plan's amended section 3 item 8, so the act reaches every session that archives an abandoned plan.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: A plan the architect seat did not write is marked abandoned by a plain session, which reads this skill and not the architect skill (CR003 under that skill's ledger), and it may mark the plan in one stretch and archive it in another. The close path's step 1 is where this skill meets every abandoned plan, so the act is named there for a plan whose Chapters show the move never ran, and before step 2 so a `Board Item:` line the move writes is in the plan before it moves. The owner file sits beside this skill and states the rule whole (CR001 to CR010 under its heading below), so the sentence points there and restates none of what a printed line means, the records or the exclusions.
- passage: A session archiving an abandoned plan whose Chapters record no `DevOps:` line for `move --to abandoned` runs `board-item.js move --to abandoned` on its DevOps board item before step 2, as `references/board.md` states.

### CR004
- key: Where the session opens the plan's draft pull request, run `board-item.js link` with that pull request's address on the plan's DevOps board item, as `references/board.md` states.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/SKILL.md:46
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 7, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: A plain session opens its plan's draft and reads this skill's create path, not the architect skill (CR001 under that skill's ledger), so the act sits in the path it already runs. The contract table's Commit Model row also names the pull request a kit session opens, but a cell is read by the external engine, so the sentence goes in the create path rather than the row. The owner file states the rule whole (CR001 to CR010 under its heading below), so the sentence points there and restates none of what a printed line means, the records or the exclusions.
- passage: 5. Where the session opens the plan's draft pull request, it runs `board-item.js link` with that pull request's address on the plan's DevOps board item, as `references/board.md` states.

### CW001
- key: Treat the `Feature Pack:` and `QA Review:` header lines and the `## QA Review` section as the kit's own, which no contract row names and the engine does not read.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:89
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 2026-12-11, item 4, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for documentation for an entire feature. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 5, which names the `QA Review:` line and the `## QA Review` section beside it.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1
- reason: The engine's parser reads the rows the table lists and no other header line, so the line adds no contract version, as the `Board Item:` line adds none (CR001). The sentence says so where the contract is stated, because a line added to the spec template reads as a contract change to a reader who never opens the rows. The kit's own checker, `scripts/plan-contract.js`, still reads the line as its Feature Pack header row, so a value other than `yes` or `no`, or a second such line, faults with no row in the table. The same holds for the `QA Review:` line, which the checker reads as its QA Review header row, and for the `## QA Review` section, which it requires under a line reading `yes` as its QA Review section row; the table gains no row for either.
- passage: The `Feature Pack:` and `QA Review:` header lines and the `## QA Review` section are the kit's own too, and the engine does not read them.

### CW002
- key: List `docs/features/` in the taxonomy as one folder per feature, named `<plan stem>` after the marked plan that last remade it, holding `technical.md` and `user-guide.md` in the prose-register skill's Technical Document and User Guide forms, and name the folder in the table's lead sentence.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 4, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for technical and customer-facing documentation for an entire feature; the folder is the architect seat's call that plan's Intent records. Rewritten by that section's fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33 that a folder holds one feature and takes the stem of the plan that last remade it.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The taxonomy is where a curation pass learns what each folder holds, so a feature's documents meeting a tidy or retrofit pass are read as the feature's and not as strays. The folder takes a plan stem, as the brief and the changelog entry do, and it is the stem of the marked plan that last remade the feature, so the folder ties with no index to the plan whose DevOps board item carries the current documents (CW005). One folder per feature keeps one copy of the feature's documents. Committed documents travel with the code and reach a wiki whose feed lists their folder, with no drop, as that plan's Approach records. The forms are pointed at because prose-register owns them (CW001 to CW005 under that ledger's `SKILL.md` heading). The lead sentence names the folder because it sits outside the three zones, as DB001 states.
- passage: | `docs/features/` | One folder per feature, named `<plan stem>` after the marked plan that last remade it, holding `technical.md` and `user-guide.md` in the forms the `prose-register` skill's Technical Document and User Guide sections state |

### CW003
- key: Have a plan marked `Feature Pack: yes` write its feature's folder at its finish, always under `docs/features/<its own stem>/`, and attach the two documents to its DevOps board item, and have a later plan with no mark that changes the feature update the folder in place in its own documentation curation, attaching nothing.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 4. Rewritten by that section's fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33: "A plan marked Feature Pack: yes always writes under docs/features/<its own stem>/ and attaches", and "A plan with no mark updates the existing folder in place and attaches nothing." Rewritten on 2026-12-12 by section 4 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 4
- reason: A marked plan always writes under its own stem because the board script attaches a document only from `docs/features/<plan stem>/` of the plan's own checkout, as `board-item.js attach` checks on the resolved path, so a document written anywhere else could not reach the plan's item. The documents describe a feature as it is, and a later fix or change makes them false unless the plan that made it updates them, so a plan with no mark that changes the feature updates them too. It updates in place, which keeps one copy, as the antipattern on forking a parallel copy asks. It attaches nothing because an unmarked plan has no pack, and the attach verb refuses a document label on a plan not marked `Feature Pack: yes`.
- passage: A plan marked `Feature Pack: yes` writes its feature's folder at its finishing pass, always under `docs/features/<its own stem>/`, and attaches them to its DevOps board item. A later plan with no mark that changes the feature updates the folder in place in its own documentation curation and attaches nothing, since an unmarked plan has no pack.

### CW004
- key: Have the finishing session of a plan whose change removes or replaces a feature delete or rewrite that feature's folder in the same delivery and name it in its final Chapter, as the folder's judged exit.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 5, under the brainstorming skill's rule that a section creating a store states its exit (BZ001 under that ledger's `references/writing-the-spec.md` heading). Its passage and reason rewritten by that section's fix round 1 on the same day, since the cell no longer ends after it (CW005) and a folder now holds one feature (CW002).
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The folder is a store: sessions write a folder into it for each feature a marked plan delivers, and it grows without end. Its readers are people who open a file, so no use of a document can be recorded, and the exit is a step a session judges instead. The plan that removes or replaces the feature is the one that knows the documents went false, so its finishing session acts in the same delivery, before the false text reaches a reader. The final Chapter names the folder so a reviewer sees the deletion was meant. Git keeps the deleted text, so the deletion loses nothing a later reader cannot recover.
- passage: The finishing session of a plan whose change removes or replaces a feature deletes or rewrites that feature's folder in the same delivery, and names it in its final Chapter. No use of these documents can be recorded, so this judged step is their exit, and git keeps the deleted text.

### CW005
- key: Land a rewrite of a feature's folder by a marked plan under that plan's own stem, removing the old folder and rewriting its content in the new one, and have a later marked plan that changes a feature with a folder take that rewrite in the same delivery and repoint the links into the old folder by the close path's step 3 search and sort, with the bare old stem as that step's `<file>`, `docs/features/<old stem>/` as the old path and the new folder as the target, skipping `docs/changelog/` as append-only beside that step's own skips, and read its inbound count as unproven, since step 3's control fits no folder.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:20
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 fix round 1 2026-12-11, items 4 and 5, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33: "Where it changes a feature that already has a folder, it moves that feature's documents to its own stem in the same delivery: the old folder is removed and its content rewritten in the new one". Rewritten by that plan's section 4 fix round 1 on the same day, on a review finding that the close path's step 3 is written for one archived plan file, under the same ruling's allowance of "one pointing clause at most". Amended by that plan's section 4 fix round 4 on the same day, on a review finding that a search for `docs/features/<old stem>/` misses a link written relative to its own file and a file git does not track, so the clause takes the search the close path's step 3 runs. Rewritten by that plan's section 4 fix round 5 on the same day, under the review backstop's consult recorded in that plan's Standing Brief Amendments, on a review finding that the clause dropped step 3's sort and swept `docs/changelog/`: the clause points at step 3 for the search and the sort and names its substitutions. Amended by that plan's section 4 fix round 6 on the same day, on a review finding that step 3's control, a rationale ledger's amendment line naming the plan, does not fit a folder move: the cell calls the inbound count unproven.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: A marked plan attaches only from its own stem (CW003), so a rework of a feature that already has a folder would otherwise leave its documents on no item of its own, which is why the ruling refuses a plan that changes such a feature taking `no`. Moving the folder keeps one folder per feature (CW002), and the current documents sit on the item of the plan that last remade them. The move takes CW004's rewrite route rather than a rule of its own, since the old folder's text went false the same way. A link into the old folder dies on the move, as a moved plan's inbound links do. The close path's step 3 is written for one archived plan file and its brief, so the clause points at it and names its substitutions: the bare old stem as the file name, the old folder as the old path and the new folder as the target. Its search runs from the repository root for the bare name, untracked files included, since a link relative to its own file, such as `../<old stem>/technical.md`, does not spell the folder's full path, and a file not yet committed holds links too. Its sort repoints only an occurrence that links to or spells the old path, so a prose mention of the stem, or a path to another file whose name holds it, such as a ledger line naming the old plan's own file, stays. Step 3's control is a ledger amendment line naming the archived plan, which must sort as inbound, and no line of that kind links into a feature's folder, so the Chapter calls the inbound count unproven, as step 3 does where its control is missing. It skips the archive and the plans' Chapters, and the clause adds `docs/changelog/`, which is append-only history too, since an entry is never rewritten (BK002). Git keeps the old folder's text.
- passage: A rewrite by a marked plan lands under that plan's own stem: the old folder is removed and its content rewritten in the new one. A later marked plan that changes a feature with a folder takes that rewrite in the same delivery, and repoints the links into the old folder by the close path's step 3 search and sort, with the bare old stem as that step's `<file>`, `docs/features/<old stem>/` as the old path and the new folder as the target, skipping `docs/changelog/` as append-only beside that step's own skips. Its inbound count is unproven, since step 3's control fits no folder |

### DF001
- key: At a plan's close where more than ten active items are past the threshold, undated items counted among them, name their count and the oldest date among the dated ones in one line, saying so where none is dated, and make no call on any item and backfill no date, leaving both to a prune pass of its own.
- class: rule
- source: plugins/grimoire/skills/curating-docs/SKILL.md:46
- provenance: `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 1 2026-12-13, from kit issue 1681, where a backlog held about 190 items older than 90 days and a worker closing a four-section plan could not rule on them.
- verdict: keep
- landed: 734f38348 section 1
- reason: A worker closing one plan cannot rule on scores of aged items, so past ten the close names their count and the oldest date in one line and leaves the calls to a prune pass of its own (C027). That line keeps the aged items in front of the operator at one line's cost. An undated item is past the threshold (C029), so it counts toward the ten. Where every aged item is undated, no date can be named, and the line says so rather than leaving the date out unexplained. Ten is a second knob beside the 90-day threshold, and the paragraph names both.
- passage: At a plan's close, where more than ten active items are past the threshold, the pass names their count and the oldest date among the dated ones in one line, and where none is dated, the line says so. An undated item counts toward the ten and is in that count. That close makes no call on any item and backfills no date, since the calls belong to a prune pass of its own. The 90-day threshold and the bound of ten are the aging check's two knobs.

## plugins/grimoire/skills/curating-docs/references/templates.md

This document is a set of copy-ready skeletons for a project's `docs/` library: the index README, the active-plans README, the archive README, the living backlog, and the dated quarterly backlog snapshot. It owns the moment when a session seeds a new `docs/` library or retrofits an existing one, deciding what files exist, what headings and placeholder text each carries, where a plan or a backlog item lives at each point in its life, and how each is named. It also fixes the naming shapes (`<project>_<content-type>_v<n>.md`, `backlog-YYYY-QN.md`), the dated backlog item form, and the archive-on-close rule that the skeletons state to their own readers. A session loads it as a `plan-run` reference: it carries no frontmatter and no statement of when it loads, but its content is only usable at the specific act of creating or reorganizing the docs tree, which sits inside a plan run, so it is read immediately before that act rather than at session start.

Extracted at `6bc07fb`: whole document (`skills.curating-docs.references.templates.md`). Redrafted on 2026-09-26 by section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `2bef94c9` with its fix round at `bac21117`, so every live entry's `passage:` line quotes the text at `bac21117`. Amended by `docs/plans/claude-kit_verification-instrument_spec_v1.md` section 1 on 2026-10-17: F001 to F003 added under the plan's letter F for the catalog's index line and skeleton. Amended by `docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md` section 3 on 2026-10-21: AE001 added under the plan's letter AE for the Failure by Area table. Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 1 on 2026-10-24: DB001 added under the plan's letters DB for the index template's direction ledger line. Amended by that plan's section 3 on 2026-10-25, which added the plan brief's folder: C010 rewritten to its passage as it now reads, and DB002 and DB003 added under the same letters for the index template's `briefs/` line and the archive template's plan briefs line. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 on 2026-11-09: AZ001 added under the plan's letters AZ for the backlog template's line barring a wait on the operator. Amended by `docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md` section 1 on 2026-11-11: BK001 and BK002 added under the plan's letters BK for the index template's `changelog/` line and the changelog folder's README skeleton. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 on 2026-12-11: CW001 added under the plan's letter CW for the index template's `features/` line, which moves every later line of the source down by 1. No `source:` line is re-pointed. Its fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33, rewrote CW001 in place to its key, provenance, reason and passage as they now read: a folder is named after the plan that last remade its feature. The words change within line 16, so no line of the source moved. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 1 on 2026-12-13, on kit issue 1681: DF001 added under the plan's letter DF for the sentence that a close past the bound of ten neither backfills nor adjudicates an undated item and leaves both to a prune pass of its own, and C043 rewritten in place to its key narrowed to that bound, its passage unchanged. The sentence joins line 87, so no line of the source moved, and C043 is re-pointed to line 87, where its passage now starts. Amended by `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 on 2026-12-24, under the plan's letter DZ, which adds the optional `CI gate` row to the instrument catalog template: DZ001 and DZ002 added. The sentence and the row's form follow the instrument catalog's block and move each later line of the source down by 6. No other entry's `source:` line is re-pointed. Its fix round 1 on the same day moved both out of the seeded block and rewrote DZ001 and DZ002 in place. Its finishing pass's fix round 1 on the same day rewrote DZ002 in place for the command that starts a run.

### C001
- key: Build a new or retrofitted `docs/` library from the skeletons in this document.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:3
- provenance: b49a47b 2026-06-19, the commit that created the curating-docs skill and its templates so a project carries a seamless record of what is open, what was planned and what was done.
- verdict: keep
- reason: this is the file's only self-description, and the file carries no frontmatter and no load condition, so a session opening it needs the line to know the fences below are copy-ready output rather than rules to obey. The SKILL's retrofit step is the call site, not a duplicate.
- passage: Seed a new or retrofitted `docs/` library from these skeletons.

### C002
- key: Replace every `<project>` placeholder in the skeletons with the project's name.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:3
- provenance: b49a47b 2026-06-19, shipped with the skeletons it governs.
- verdict: keep
- reason: no finding. The placeholder is literal text in three skeletons and nothing else in the corpus says to substitute it.
- passage: Replace `<project>` with the project name.

### C003
- key: Write the seeded docs in the kit style: no em dashes, prose for the why, lists for catalogs.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:3
- provenance: b49a47b 2026-06-19, shipped with the skeletons; the traits it names are owned by doctrine's Style section and the house writing style, both of which predate and outlive this line.
- verdict: rewrite
- landed: 5f8b9b7 section 49
- reason: this is the one claim in the unit that instructs the session rather than a project's readers, and the session already has doctrine loaded, so a three-trait copy here can only drift from its owners. Replacing it with a pointer at the house style loses nothing and removes the drift surface. Lands at line 3 (section 49's close) as 'Keep the kit's house style, which the doctrine's Style section owns.', the three traits gone; the two proposed lines read as one instruction, and the pointer's owner is the doctrine's Style section (operating-instructions/SKILL.md line 22 at HEAD, its em-dash bullet at line 24), which also closes Standing Brief Amendment 1's named instance for this file.
- proposed: replace the style clause with a pointer at the house style, naming no individual traits.
- proposed: one pointer sentence at the house style in place of the three enumerated traits.
- baseline-test: yes
- passage: Keep the kit's house style, which the doctrine's Style section owns.

### C004
- key: Title the index file `docs/README.md` with the heading `# <project> Docs`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:10
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding. Fixed skeleton text; the index's path and heading are what the taxonomy's root row refers to.
- passage: # <project> Docs

### C005
- key: Open the index with a line stating the directory is the working library and project history: solution documents, active plans, and archived finished work.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:12
- provenance: b49a47b 2026-06-19.
- verdict: retire
- reason: row 657 (Stable-doc and plan purpose prose), dropped under the mechanism cut.
- passage: This directory is the working library and project history for <project>: the documents about the solution, the active plans, and the archived record of finished work.
- ruled: cut 2026-09-30

### C006
- key: Give the index a `## Folder map` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:14
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Folder map

### C007
- key: Keep stable solution documents in the `docs/` root, including architecture, design rationale, and any security model.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:16
- provenance: b49a47b 2026-06-19, the taxonomy's root zone shipped together with the skeleton that states it to a project.
- verdict: keep
- reason: the SKILL's taxonomy table is the rule and this fenced line is the artifact the rule produces, read by contributors who never load the kit. A pointer here would be a dangling reference in every seeded project.
- passage: - **Root (`docs/`)** holds this index and stable solution documents.

### C008
- key: Keep only open or in-progress plans in `plans/`, and move a plan to `archive/` the moment it is Complete or abandoned.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:17
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: shipped index text, not a second statement of the SKILL's rule; and the index, the plans README and the plans README's Rules list are three different generated files with three different readers. The line's three sentences carry three distinct things, so the proposed compressions each drop one.
- passage: - **`plans/`** holds active plans only.

### C009
- key: Read `plans/README.md` for the active-plans folder's own rules.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/references/templates.md:17
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding. This is the in-project pointer a seeded index is supposed to carry, and it points at a sibling in the same tree rather than at a kit skill.
- passage: See `plans/README.md`.

### C010
- key: Keep finished and abandoned plans with their Chapters, plus dated backlog snapshots, in `archive/`, and treat it as immutable history.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:18
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: as C008: shipped index text whose reader has no kit on the shelf. Its relation to C032 and C037 is one rule and, in two other generated files, the move that satisfies it and the act that violates it. Amended by docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25 to name the archived briefs, since the seeded index says what the folder holds and a brief archives with its plan (the SKILL.md heading's DB003).
- passage: - **`archive/`** holds finished and abandoned plans, their briefs and backlog snapshots.

### C011
- key: Read `archive/README.md` for the archive folder's own rules.
- class: pointer
- source: plugins/grimoire/skills/curating-docs/references/templates.md:18
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding. In-project pointer, as C009.
- passage: See `archive/README.md`.

### C012
- key: Give the index a `## Living documents` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:20
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Living documents

### C013
- key: Keep `backlog.md` as the single living handoff and next-steps doc carrying only active items, and prune completed items to a dated snapshot in `archive/`.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:22
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: shipped index text; it tells a contributor why the backlog is short, where the seeded `backlog.md` itself tells the person about to edit it what to do. Two files, two readers.
- passage: - **`backlog.md`** is the living handoff and next-steps doc.

### C014
- key: Give the index an `## Active plans` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:24
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Active plans

### C015
- key: Under the index's Active plans section, point at `plans/` and say that each plan's `Status:` header is its state.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:26
- provenance: b49a47b 2026-06-19.
- verdict: rewrite
- reason: The seeded per-plan list and its empty form are cut with the indexes' lists by `docs/plans/claude-kit_queue-stacking_spec_v1.md` section 6, on the operator's words of 2026-10-18, "I'm fine with retiring them wholesale. I don't read them, I just thought they helped you." One pointer sentence replaces them, so a seeded heading still carries an instruction.
- passage: See `plans/`, where each plan's `Status:` header is its state.

### C016
- key: Give the index an `## Archive` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:28
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Archive

### C017
- key: Fill the index's Archive section with a line directing the reader to `archive/` for completed plans and backlog snapshots.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:30
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: See `archive/`.

### C018
- key: Title `docs/plans/README.md` with the heading `# Active Plans`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:38
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: # Active Plans

### C019
- key: Hold only open or in-progress plan specs in the `plans/` folder.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:40
- provenance: b49a47b 2026-06-19.
- verdict: retire
- reason: one folder role stated twice (row 646). The survivors are C008's index line "- **`plans/`** holds active plans only." and C022's move rule.
- passage: This folder holds active plans only: specs that are open or in progress.

### C020
- key: Treat a plan as the single source of truth for one effort's intent and state, from which a fresh or post-compaction session resumes.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/references/templates.md:40
- provenance: b49a47b 2026-06-19; the failure it guards is recorded in the SKILL's own excuses table, which says archiving-later is "where this rule died before".
- verdict: retire
- reason: row 657 (Stable-doc and plan purpose prose), dropped under the mechanism cut.
- passage: A plan is the single source of truth for one effort's intent and state, and a fresh or post-compaction session resumes from it.
- ruled: cut 2026-09-30

### C021
- key: Give the plans README a `## Rules` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:42
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Rules

### C022
- key: Keep a plan in `plans/` while it is being worked, and move it to `../archive/` in the same close-out that reaches `Status: Complete` or abandons it.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:44
- provenance: b49a47b 2026-06-19; the same-close-out timing is the rule the SKILL's excuses table records as having died once already to "I will archive it later, or in a batch."
- verdict: keep
- reason: the seeded Rules list is what a session reads at the moment it is about to defer the move, which is exactly when the rule fails. Deleting it for a pointer removes the sentence from the only place the failure happens.
- passage: - A plan moves to `../archive/` the moment it reaches `Status: Complete` or is abandoned.

### C023
- key: Perform the move to the archive with `git mv` so history is preserved.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:44
- provenance: b49a47b 2026-06-19.
- verdict: retire
- reason: row 649 merge. The owner is curating-docs SKILL.md, Archiving a Completed Plan step 2, "Move the file with `git mv docs/plans/<file> docs/archive/<file>` in a git-tracked repo, so history is preserved". No pointer is left, because a seeded project file's reader has no kit to follow it to.
- passage: (via `git mv`, so history is preserved).

### C024
- key: Name a plan file `<project>_<content-type>_v<n>.md`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:45
- provenance: b49a47b 2026-06-19; the ownership map assigns the plan doc's name to `curating-docs`, of which this file is a reference.
- verdict: keep
- reason: this is the canonical general form, `v<n>`, of which doctrine's `v1` is the instance, so the naming shape rests here by ownership. The name shape and the versioning rule beside it state different things and share one bullet by design.
- passage: - Naming: `<project>_<content-type>_v<n>.md`.

### C025
- key: Increment the version number for a new plan rather than overwriting a prior one.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:45
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: the rule and its alternative are stated fully here where doctrine carries only a parenthetical; the pointer finding proposes doctrine give way, which is a change to doctrine and not to this line.
- passage: Increment the version rather than overwriting a prior one.

### C026
- key: Drive the plan lifecycle from the `Status` header: `Ready` plans surface as authored and parked with no resume push, `In Progress` plans surface for resume, and `Complete` plans still in `plans/` are flagged unarchived.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:46
- provenance: 897d921 2026-08-29, the section that added `Ready` after two finished plans on another machine went invisible to every recovery surface because their authors wrote `Draft`, a value the kit does not define.
- verdict: keep
- reason: no program writes the Status value, so nothing supersedes this; the surfacing layers only read it. The apparent clash with the external-engine stand-down is producer versus consumer, not two instructions: that rule says who may write the header, this says what every reader does with whatever value is there.
- passage: - The `Status` header drives the lifecycle. `Ready` plans surface as authored and parked, with no resume push. `In Progress` plans surface for resume. A `Complete` plan still here is flagged as unarchived.

### C027
- key: Cross-reference a plan that relates to or supersedes another in a `## Related` section.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:47
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: the SKILL carries the header mark and the archived-plan carve-out because it instructs the session at close-out; the seeded Rules list carries the cross-reference duty because that is what a plan author needs at authoring time.
- passage: - When a plan relates to or supersedes another, cross-reference it in a `## Related` section.

### C028
- key: Give the plans README a `## Current` section saying that each plan beside it carries its state in its `Status:` header.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:49
- provenance: b49a47b 2026-06-19.
- verdict: rewrite
- reason: The seeded per-plan list is cut with the indexes' lists by `docs/plans/claude-kit_queue-stacking_spec_v1.md` section 6, on the operator's words of 2026-10-18, "I'm fine with retiring them wholesale. I don't read them, I just thought they helped you." One pointer sentence replaces it under the heading.
- passage: ## Current
- passage: Each plan in this folder carries its state in its `Status:` header.

### C029
- key: Title `docs/archive/README.md` with the heading `# Archive`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:59
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: # Archive

### C030
- key: State in the archive README that the folder is immutable history and nothing in it is live or pending.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:61
- provenance: b49a47b 2026-06-19.
- verdict: retire
- reason: one immutability rule stated three times (row 651). The survivor is the archive README Rules line "- Edit or delete nothing here." (C037).
- passage: This folder is immutable history. Nothing here is live or pending.

### C031
- key: Give the archive README a `## Contents` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:63
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Contents

### C032
- key: Move completed and abandoned plans into the archive from `../plans/` with their Chapters intact.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:65
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: this is the archive README's `## Contents` line, and a contents section that points elsewhere for its contents is not a contents section. Rule versus its output against the taxonomy row.
- passage: - **Completed and abandoned plans**.

### C033
- key: Name a backlog snapshot file `backlog-YYYY-QN.md`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:66
- provenance: fa5df56 2026-08-09, the backlog-visibility section that added parked dates, the aging check and the quarterly snapshot cadence.
- verdict: keep
- reason: the archive README names the shape so a reader of `archive/` can tell a snapshot from a plan without consulting the kit; the SKILL keeps the path, the creation rule and the append discipline.
- passage: - **Backlog snapshots** (`backlog-YYYY-QN.md`).

### C034
- key: Move completed and retired backlog items into the quarter's snapshot rather than striking them through in place.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:66
- provenance: fa5df56 2026-08-09.
- verdict: retire
- reason: the backlog move rule stated four times (row 652). The survivor is C046's Snapshots line "A done or retired item moves to `archive/backlog-YYYY-QN.md`, never struck through in place.".
- passage: Completed and retired backlog items are moved into the quarter's snapshot rather than struck through in place.

### C035
- key: Give the archive README a `## Rules` section.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:68
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: ## Rules

### C036
- key: Do not edit an archived plan to reflect new work; write a new plan in `../plans/` cross-referenced to the archived one it builds on or supersedes.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:70
- provenance: b49a47b 2026-06-19, original to the document's archive-immutability discipline.
- verdict: keep
- reason: the apparent clash with the supersession-note rule is already carved out in `curating-docs` itself, whose close path says the pointers run one way when the other plan is archived. It is a real clash with `brainstorming` step 9, which states both directions with no carve-out; history and the ownership map put the archive rule on the right side, so brainstorming is the side that gives way, outside this unit.
- passage: New work gets a new plan in `../plans/`, cross-referenced to the archived plan it builds on or supersedes.
- flag: stale

### C037
- key: Delete nothing from the archive.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:71
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: the retrofit prohibition governs a pass over a whole tree and this governs the archive folder for all time, so neither states the other's scope and a retrofit can relocate a file this rule never sees. Both cold readers reached the same conclusion independently.
- passage: - Edit no archived plan, and delete nothing here.

### C038
- key: Title `docs/backlog.md` with the heading `# Backlog`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:79
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding, and the filename is read mechanically by the SessionStart backlog block, so the shape is machine-consumed as well as conventional.
- passage: # Backlog

### C039
- key: Carry only active items in the backlog, and move a done item out to a dated snapshot in `archive/` named `backlog-YYYY-QN.md` rather than striking it through in place.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:81
- provenance: b49a47b 2026-06-19, with the snapshot filename added by fa5df56 2026-08-09.
- verdict: keep
- reason: the seeded backlog is the file a contributor edits, so the rule about where done items go has to be in it. Both proposed compressions drop "handoff and next-steps", which is the scoping C040 then builds on, so neither is loss-free.
- passage: Active cross-effort next-steps and handoffs only.

### C040
- key: Keep per-plan history out of the backlog and let a plan's Chapters travel with the plan into `archive/`; use the backlog only for cross-effort next-steps belonging to no single open plan.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:83
- provenance: b49a47b 2026-06-19; the SKILL names conflating the two append disciplines as what produces the endless-append problem.
- verdict: keep
- reason: this states the split in the file where the conflation actually happens, rather than in the skill a person editing a project backlog is not reading. Its three sentences are the exclusion, where that history goes and when, and the positive scope; both compressions drop the "when it closes" timing.
- passage: Per-plan history stays in the plan's Chapters.

### C041
- key: Write every active backlog item in the dated shape `- **<item> (YYYY-MM-DD).** <body>`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:85
- provenance: c8e1059 2026-08-09, the finishing pass of the backlog-visibility plan, whose hook parses this exact shape.
- verdict: rewrite
- landed: 5f8b9b7 section 49
- reason: the rule is unchanged and stays; only the sentence boundaries around it move, when line 85's ninety-word sentence is split. The shape is machine-read by the SessionStart backlog block, and a cross-component pin test feeds this very template block to that hook, so any edit is run against `test/session-start-backlog.test.js` before it ships. Lands at line 85 (section 49's close) as the split's first sentence, word for word; test/session-start-backlog.test.js ran green in the section's lane before and after.
- passage: Every active item carries the date it was parked: `- **<item> (YYYY-MM-DD).** <body>`.

### C042
- key: When keeping an item at the aging check, write the fresh adjudication date first and preserve the original date beside it, as in `(2026-11-07, parked 2026-05-01)`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:85
- provenance: c8e1059 2026-08-09; the ordering exists because the hook installed by fa5df56 2026-08-09 ages an item from the first date on its line.
- verdict: rewrite
- landed: 5f8b9b7 section 49
- reason: the rule survives verbatim and moves into its own sentence in the line-85 split. Keep the first-date-ages clause beside it: without that reason the order is arbitrary and a session writes the dates the other way round, which silently resets the item's age. Lands at line 85 (section 49's close) as the split's second sentence, its text from 'The surfacing layers' through the closing parenthesis word for word, the trailing ', and' become a period.
- passage: Items age from the first date on their line, so a keep at the aging check writes its fresh date first and keeps the original beside it (`(2026-11-07, parked 2026-05-01)`).

### C043
- key: Backfill the date on an undated backlog item and adjudicate that item in the same prune pass, save at a plan's close past the bound of ten (DF001).
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:87
- provenance: c8e1059 2026-08-09, which also records the rule's first live exercise, on this repository's own two undated backlog items. Narrowed in place on 2026-12-13 by section 1 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, on kit issue 1681, to the close's bound of ten, which DF001 holds; the passage is unchanged.
- verdict: rewrite
- landed: 52b0fe8 section 6
- reason: the duty is unchanged and becomes the third sentence of the split. The change is safe because it moves no rule across a boundary and drops only the surfacing-layer account beside it, which C044 covers. Lands at line 85 (section 49's close) as three sentences on the one line: the item form, the first-date-ages rule with its keep-date order, and 'An item with no date at all is past the threshold by definition, so the prune pass backfills the date and adjudicates the item in the same pass.'
- proposed: split line 85 into three sentences, one for the item form, one for the first-date-ages rule with the keep-date order it motivates, and one for the undated backfill duty, keeping every rule intact.
- baseline-test: yes
- passage: An undated item is past the threshold by definition, so the prune pass backfills its date and adjudicates it in the same pass.

### C044
- key: Treat an undated backlog item as counted but ageless: the session-start block reports it only in the undated tally and the aging check cannot age it.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/references/templates.md:85
- provenance: fa5df56 2026-08-09, the section that shipped the SessionStart backlog block reporting the active count, the oldest parked date and the undated tally.
- verdict: rewrite
- landed: 52b0fe8 section 6
- reason: the half that says the surfacing ages an item from the first date on its line stays, because C042's ordering depends on it; the undated-tally half is an account of a hook's output that C043 is obeyable without, and its why now lives in this entry. Lands at line 85 as a substitution of the extracted clause rather than a plain deletion: the colon clause (': the session-start block reports it only in the undated tally, and the aging check cannot age what carries no date') is dropped and replaced with ', so', and the state-naming phrase is substituted from 'counted but ageless' to 'past the threshold by definition', together producing 'An item with no date at all is past the threshold by definition, so the prune pass backfills the date and adjudicates the item in the same pass.'
- proposed: keep the first-date-ages clause beside the keep-date rule and drop the undated-tally clause, whose why now lives in this ledger.
- baseline-test: yes
- passage: Items age from the first date on their line

### C045
- key: Give the backlog an `## Active` section holding the active next-steps and handoffs, each in the dated item shape.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:87
- provenance: b49a47b 2026-06-19, with the dated shape added by c8e1059 2026-08-09.
- verdict: keep
- reason: no finding, and the section heading bounds what the SessionStart hook counts, so the shape is pinned by `test/session-start-backlog.test.js`.
- passage: ## Active
- passage: - (Active next-steps and handoffs. Each item takes the dated shape above.)

### C046
- key: Give the backlog a `## Snapshots` section stating that completed and retired items are archived to `archive/backlog-YYYY-QN.md`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:91
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: this is what tells a contributor reading a short backlog where the rest of its history went; the pointer it would be replaced by is not a document the project holds.
- passage: ## Snapshots
- passage: A done or retired item moves to `archive/backlog-YYYY-QN.md`, never struck through in place.

### C047
- key: Title a dated backlog snapshot with the heading `# Backlog Snapshot YYYY QN` and state that it holds the completed and retired cross-effort items moved out of `../backlog.md` during that quarter.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:101
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: # Backlog Snapshot YYYY QN
- passage: Items moved out of `../backlog.md` this quarter.

### C048
- key: Treat a quarter's backlog snapshot as append-only within that quarter.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:103
- provenance: fa5df56 2026-08-09, which set the quarterly snapshot cadence the append rule bounds.
- verdict: keep
- reason: the snapshot states its own discipline to whoever opens it next quarter, the reader least likely to have the kit in hand. Four words inside a generated file are not a pointer candidate.
- passage: Append-only within the quarter.

### C049
- key: Write each snapshot entry as one line in the shape `- YYYY-MM-DD: <item, one line, with the outcome>`.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:105
- provenance: b49a47b 2026-06-19.
- verdict: keep
- reason: no finding.
- passage: - YYYY-MM-DD: <item, one line, with the outcome>

### C050
- key: Treat the archive as the project's memory, which is why nothing in it is deleted.
- class: rationale-example
- source: plugins/grimoire/skills/curating-docs/references/templates.md:71
- provenance: b49a47b 2026-06-19, whose stated purpose is a seamless record of what is open, what was planned and what was done.
- verdict: retire
- reason: row 657 (Stable-doc and plan purpose prose), dropped under the mechanism cut.
- passage: The archive is the project's memory.
- ruled: cut 2026-09-30

### F001
- key: List `verification.md` among the index template's living documents.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:19
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: The catalog is a living root document that plans read rather than finish, so the index names it beside the backlog.
- passage: - **`verification.md`** is the instrument catalog.

### F002
- key: Seed `docs/verification.md` with a title and one sentence saying each row is an instrument a section's `Verify:` line names.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:80
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: The sentence tells a reader of the seeded file what a row is for, which the table alone does not say.
- passage: Each row is an instrument a section's `Verify:` line names.

### F003
- key: Give the catalog table the columns Instrument, Command or observation, Pass reads as, Failure here looks like, and Cost and lane.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:80
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: Each column is a question a reader asks of an instrument: its name, what to run or look at, what a pass shows, what a failure in this area looks like, and what it costs and where it runs. A row may name an observation as well as a command, so a browser walk at a viewport has a home beside the tests.
- passage: | Instrument | Command or observation | Pass reads as | Failure here looks like | Cost and lane |

### AE001
- key: Give the catalog a Failure by Area table under the instrument table, with the columns Area, What failure looks like here, What sees it and Skip, one row per top-level area of the repository.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:94
- provenance: docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md section 3 2026-10-21, stage 8 of the review-verification program (docs/review-verification-program.md), carrying its frame: "a per-area 'what failure looks like here' section in each repository's `docs/`, read by the reviewer brief."
- verdict: keep
- reason: The instrument table says how one check fails, and a reviewer reading a diff asks how the area it touches fails, which in this kit is often silent: a plugin absent with the engine still answering, a suite at exit 0 with no summary. The table lives in the catalog rather than a second file, since the catalog already answers what failure looks like here. Skip names context a reviewer need not read, never a changed file, since a skip read as a pass would turn review off on the files a diff changed. Area names path prefixes, so a dispatch can match a changed file against it.
- passage: | Area | What failure looks like here | What sees it | Skip |

### DB001
- key: List `direction.md` among the index template's living documents, where it exists, as the operator's direction ledger that sessions read and never write.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:20
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 1 2026-10-24, the kit half of spec 4 of the standup program in the Channels repository.
- verdict: keep
- reason: The seeded index names every living root document, and the ledger is one wherever the operator keeps it. "Where it exists" keeps the seed from implying a file the operator has not written.
- passage: - **`direction.md`**, where it exists, is the operator's direction ledger, in the operator's own words. Sessions read it and never write it.

### DB002
- key: List `briefs/` in the index template's folder map as the plan brief of each active plan that has one, named after its plan and moving to `archive/briefs/` with it.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:14
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, the kit half of spec 4 of the standup program in the Channels repository.
- verdict: keep
- reason: The seeded index is the folder map a reader with no kit on the shelf opens (C008), so a folder the taxonomy adds (the SKILL.md heading's DB002) appears here or the seeded tree hides it. The line names the plan-name tie and the move, which are the two facts a reader of the index needs, and leaves the brief's form to the skill that owns it.
- passage: - **`briefs/`** holds the plan brief of each active plan that has one, named after its plan, and each moves to `archive/briefs/` with its plan.

### DB003
- key: List plan briefs under `briefs/` in the archive template's Contents, each moved there with its plan.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:57
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25.
- verdict: keep
- reason: A contents section that omits a kind of file the folder holds is not a contents section (C032), and the close path moves a brief into `archive/briefs/` with every archived plan (the SKILL.md heading's DB003). The line says the brief arrives with its plan, so a reader does not take a lone brief as live.
- passage: - **Plan briefs** (`briefs/`), each moved here with its plan.

### AZ001
- key: State in the seeded backlog that an item waiting on the operator, a check only the operator can run or a decision only the operator can make, is never parked there, its one record being an open ask on the operator's ledger.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:74
- provenance: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 2026-11-09, on the operator's words of 2026-11-08 quoted in that plan's `## Intent`.
- verdict: keep
- landed: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1
- reason: The seeded backlog is the file a contributor edits (C039), so the rule about what never goes in it has to be in it. The zone table's row (C005 under the SKILL.md heading) binds a kit session, and a contributor reading the project's backlog alone never sees that table. The ask is named as the record so the reader knows where the item went, not only that it is barred.
- passage: An item that waits on the operator, a check only the operator can run or a decision only the operator can make, is never parked here. Its one record is an open ask on the operator's ledger.

### BK001
- key: List `changelog/` in the index template's folder map as one entry per finished piece of work a user can see, each change an item, filed by month and never rewritten, pointing at its README.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:15
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Amended by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md finishing pass 2026-11-17, since an entry now lists each change as its own item.
- verdict: keep
- reason: The seeded index is the folder map a reader with no kit on the shelf opens (C008), so a folder the taxonomy adds (BK001 under the SKILL.md heading) appears here or the seeded tree hides it. The line names the month filing and the append-only rule, the two facts a reader of the index needs, and leaves the rest to the folder's own README.
- passage: - **`changelog/`** holds one entry per finished piece of work a user can see, each change an item, filed by month and never rewritten. See `changelog/README.md`.
- landed: c2ea420f0 section 1

### BK002
- key: Seed `docs/changelog/README.md` with a sentence saying what an entry is and that none is rewritten save its one `Corrected by:` line, then four lines: the day the folder was seeded, the product names an entry's `Product:` line may take, what counts as visible in the repository, and where the changelog is published, `nowhere` until a product or page shows it.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:66
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Amended by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md finishing pass 2026-11-17, since an entry now lists each change as its own item.
- verdict: keep
- reason: The README is what a tester opening the folder reads first, and the four lines are the facts that differ by repository. The product names give an entry's `Product:` line a closed set to take. The visible line is where each repository refines the plan's test for a visible change, since a product of instructions and a product of screens draw it differently. The published line says `nowhere` until a page exists, so no reader assumes the folder is shown somewhere it is not.
- passage: ## `docs/changelog/README.md`
- passage: Each file under a `<YYYY-MM>/` folder here is one entry: an account of finished work a person using the product can see, each change an item. No entry is rewritten, moved or deleted, save the single `Corrected by:` line a corrected entry gains.
- passage: - **Started:** <YYYY-MM-DD, the day this folder was seeded>
- passage: - **Products:** <the product names an entry's `Product:` line may take>
- passage: - **Counts as visible:** <what a person who uses, installs or deploys the product here observes>
- passage: - **Published:** <where a product or page shows this changelog, or `nowhere` until one does>
- landed: 4a913c619 section 1

### CW001
- key: List `features/` in the index template's folder map as one folder per finished feature, named after the plan that last remade its feature, holding a technical document and a user guide, each kept current as the feature changes.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:16
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 6. Rewritten by that section's fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33 that a folder is named after the plan that last remade its feature.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The seeded index is the folder map a reader with no kit on the shelf opens (C008), so a folder the taxonomy adds (CW002 under the SKILL.md heading) appears here or the seeded tree hides it. The line names what a folder holds, that it is kept current and whose name it takes, the facts a reader of the index needs to find a feature's documents, and leaves the mark, the forms, the move and the exit to the skill that owns them (CW002 to CW005 under the SKILL.md heading).
- passage: - **`features/`** holds one folder per finished feature, named after the plan that last remade its feature, with a technical document and a user guide, each kept current as the feature changes.

### DF001
- key: At a plan's close past the bound of ten, neither backfill an undated backlog item's date nor adjudicate it, and leave both to a prune pass of its own.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:87
- provenance: `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 1 2026-12-13, from kit issue 1681.
- verdict: keep
- landed: 734f38348 section 1
- reason: The skeleton states the backfill duty to the backlog's own reader (C043), and the SKILL bounds that duty at a plan's close past ten (DF001 under the SKILL.md heading). Without this sentence a reader of the template alone would expect such a close to date and adjudicate every undated item. Naming the prune pass of its own shows the duty is deferred to that pass, not dropped.
- passage: A close past the bound of ten does neither, and leaves both to a prune pass of its own.

### DZ001
- key: Write the `CI gate` row only where the repository's pull requests run the whole suite in CI and the host refuses a merge on a red result.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/templates.md:118
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. The operator approved the condition on 2026-12-24, message `1585702366303359119`.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The row moves a plan's last full test run off the session's machine, so it is true only where CI runs that whole suite and its red stops the merge. A check that runs less, or whose red the host lets through, would hand off a plan no whole run cleared. The sentence and the row's form stand after the seeded file and not in it, since a row left in a seed unfilled reads as a CI gate in a repository that has none.
- passage: The `CI gate` row is optional, so the seed above leaves it out. A repository writes it only where its pull requests run the whole suite in CI, and the host refuses a merge on a red result. It joins the instrument table in this form:

### DZ002
- key: Give the `CI gate` row all five cells: the check, the commands for a commit's result, for a red run's failed tests and for a new run; the green reading; the red reading; and the usual time with the local lane.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/templates.md:121
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that some hosts start no run on a draft pull request.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The test-gates skill reads each of these from the row (DZ001 in its ledger), and a row whose command gives no result, or cannot list a red run's failed tests, sends the session to the whole gate the row exists to spare. No case covers a missing reading, time or local lane, so the form asks for each. The command for a new run serves a host that starts none on a draft, and the one more run of a red.
- passage: | CI gate | The check `<check name>` runs the whole suite on every pull request. Its result for a commit: `<command>`. The tests a red run failed: `<command>`. A new run for a commit: `<command>`. | <what a green result reads as> | <what a red result reads as> | <the run's usual time>. Local lane: <the Instrument cell of another row>. |

## plugins/grimoire/skills/curating-docs/references/board.md

This document is the rule a plan's DevOps board item follows, from the plan's writing to its end. It owns the moment a session acts on the DevOps board for a plan: the one item per plan and its reader, a person on the team who knows nothing of the fleet, the two machine records that name a machine's DevOps board, the `Board Item:` header line's three values, the read of both machine records a session makes before its first act, the team notes a session writes for that reader, the final note's cost text among them, the moments with the board script's verb at each, the reopen of a plan taken up again among them, the ending's lines as a fill of the final Chapter and the landed move recorded on the pull request, what the session does on each line the script prints, the Coordinator seat's pass over owed updates and merged plans, and the closed list of acts the rule never reaches. A session loads it as a `named-trigger` reference: the curating-docs skill's header contract paragraph names it, and each skill whose moment carries an act on the DevOps board points at it at that moment.

Written on 2026-12-06 by `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3, items 1 to 11, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`: CR001 to CR010 below, one entry for each paragraph, list or table. Its fix round 1 on the same day rewrote CR004, CR008 and CR009 in place to their keys, provenance, reasons and passages as they now read: the read covers the value record's authorship and gates no run on a machine with no live switch, the `foreign` row bounds the other coordinator's move, and `--print` is stated as a create the Coordinator seat runs once. Its close pass on the same day rewrote CR009 in place to its key, provenance, reason and passage as they now read: an owed `--print` create that prints owed stays open for the next pass, an owed `move` or `comment` on an owed line is run as the owed create first, and the merged plan's `move --to landed` runs once for each plan. The words change within their line, so no `source:` line moved. Amended by that plan's section 4 fix round 1 on the same day, on the Architect seat's ruling recorded in that plan's Standing Brief Amendments: CR005 and CR006 rewritten in place to their keys, provenance, reasons and passages as they now read. The section's comment runs before its Chapter, a finishing pass that opens the pull request runs `link`, a Branch-and-PR plan's item goes to ready before its landing push and to landed after an accepted one, recorded on the pull request, the ending's lines are a fill of the final Chapter, and an archiving session runs an abandoned move no Chapter records. The words change within their lines, so no `source:` line moved. Its section 4 fix round 2 on the same day rewrote CR006 again in place to its key, reason and passage as they now read, and the passage of the Printed Lines entry: the runs after an accepted landing push take the item the header names and run on no owed or none header, a `behind` line after the push takes one more move, a failed comment's lines go to the close-out, and the ending's lines are committed before the ending's push or staged under Review-Only. The words change within their lines, so no `source:` line moved. Amended by `docs/archive/grimoire_board-item-lane-and-assignee_spec_v1.md` section 2 on 2026-12-10, on the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee, quoted in that plan's `## Intent`: CR002, CR008 and CR010 rewritten in place to their keys, provenance, reasons and passages as they now read. The value record may hold an assignee and three lane lines the script sets on the create call alone, a lane the board does not hold is an owed create, and the closed list bars a change to an assignee or a lane only after creation. The list's one item became two, which moved its last four lines down one; no `source:` line cites them, so none moved. Its finishing pass on the same day, on the Architect seat's ruling recorded in that plan's Standing Brief Amendments, rewrote CR008 in place to its key, reason and passage as they now read: a board answer whose row field is not a lane field is an owed create too. The words change within their line, so no `source:` line moved. Amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 on 2026-12-11, on the operator's ask of 2026-12-11 quoted in that plan's `## Intent`, that the board help everyone else on the team track the work and that an item close once its pull request is marked ready: CR001 and CR006 to CR010 rewritten in place to their keys, provenance, reasons and passages as they now read, and CV001 and CV002 added under the plan's letter CV for the Team Notes part and the Reopened moment. The item gains its reader and its built content, the section close sends a team note, the ending's `ready` move closes the item with the final note, a run by `--item` takes no note, an owed note stays the holding session's, the pass runs every `move` by `--item` with the landed move as its backstop, and the closed list bars any attached file but the plan document. The Team Notes part moved every later line of the source down by 8 and the Reopened bullet a further 1, so the `source:` lines of CR005 to CR010 are re-pointed to the lines their passages now start. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 4 on 2026-12-11, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, that a feature's video and documents be attached to its item: CR006, CR008 and CR010 rewritten in place to their keys, provenance, reasons and passages as they now read. A marked plan's finishing pass runs `attach` for each pack piece before the ending's `move`, the printed lines name `attach`'s, and the closed list bars any attached file but the plan document and a marked plan's three pack files. The words change within their lines, so no `source:` line moved. Its section 4 fix round 1 on the same day rewrote CR006 again in place to its key, provenance, reason and passage as they now read: the Ended moment names `attach` before the final note is written, since the note names each attach's result. The words change within their line, so no `source:` line moved. Its section 4 fix round 2 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-38, rewrote CR009 in place to its key, provenance, reason and passage as they now read: the Coordinator seat runs an owed `attach` only by the plan's path in a checkout that holds the plan and the file, and keeps the entry open until such a checkout exists. The words change within their line, so no `source:` line moved. Its section 4 fix round 3 on the same day, under that ruling and on a review finding the orchestrator confirmed, rewrote CR009 again in place to its key, provenance, reason and passage as they now read: the checkout for an owed `attach` sits at the plan branch's pushed head, or at the trunk once the plan has landed, and the pass's report names the entry while it waits. The words change within their line, so no `source:` line moved. Amended by that plan's section 5 on the same day, on the operator's yes recorded under its Rulings, which added the QA test guide: CR006, CR008 and CR010 rewritten in place to their keys, provenance, reasons and passages as they now read. A plan marked `QA Review: yes` attaches its guide at the Ended moment under the label `QA test guide`, which also tags the item `QA`, the printed lines name that label, and the closed list admits the guide. The words change within their lines, so no `source:` line moved. Amended by `docs/archive/grimoire_token-cost-per-plan_spec_v1.md` section 3 on 2026-12-12, on the operator's ask of 2026-12-11 quoted in that plan's `## Intent`, "Can the total estimated api token cost per feature be logged?": CV001 rewritten in place to its key, provenance, reason and passage as they now read. The final note gains a `Cost:` part, the final Chapter's `Token cost:` text copied from `memq plan-cost`, and the script refuses a final note without it. The words change within their line, so no `source:` line moved. Amended by `docs/archive/grimoire_board-item-placed-past-new_spec_v1.md` section 2 on 2026-12-18, on the operator's ask of 2026-12-18 quoted in that plan's `## Intent`, that a new item go past the New state, where the board drops its lane: CR002, CR006 and CR008 rewritten in place to their keys, provenance, reasons and passages as they now read, and CR010 to its provenance and reason. The script sets the lane on the create call, on one placing update after it and on that update's one lane-only resend, an item's creation is those calls, `create` places the item in its type's second Proposed state, and a placement that does not run, fails or does not hold changes no printed line, the wording its finishing pass gave CR008's passage and reason. The words change within their lines, so no `source:` line moved. Amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 on 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer: CR002, CR004, CR008 and CR009 rewritten in place to their keys, provenance, reasons and passages as they now read, CR006 to its key, provenance, reason and its Written, Started and Ended passages, and CR007 to its key, provenance and passage. Where a read of the session fails, `resolve` settles whether the machine has no DevOps board, since the script holds the list of reads that prove it. The script prints the owed line on an unanswered one and calls nothing. On any line of `resolve` but `board: none`, the session runs only what the script answers with `board: none` from the plan's header alone, records any other verb as owed and makes both reads again first. A plan an outage left with no `Board Item:` line stays owed past its landing, and the Coordinator seat closes an entry on `none` too. Sentences another passage of the document states were cut to pay for the words. The words change within their lines, so no `source:` line moved.

### CR001
- key: Give every plan a session writes or runs one item on its machine's DevOps board, read by a person on the team who knows nothing of the fleet, whose state follows the plan's, and make every act on it through `scripts/board-item.js`, which builds the item's content from the plan and its brief and takes the organization from the machine's records alone; a session writes only the notes, and no skill tells a session to call `az boards` itself.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:7
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 1, on the operator's ask of 2026-12-06 that he stop asking sessions to true up the boards; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 1, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "DevOps is about helping EVERYONE ELSE on the team track what's happening".
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The operator asked that the boards stay level with no one asking, so each plan carries its own item and each moment of its life moves it. One script holds every call so the organization is read from the machine's record and never chosen by a session, since the account under `az` reaches more than one organization and the operator refused a cross-organization write. A skill naming `az boards` would hand a session that choice back. The item is written for the team and not for the operator, who said "DevOps is about helping EVERYONE ELSE on the team track what's happening", so its reader is named as someone who has seen none of the fleet's work. The script builds the content from the plan and its brief because those files already hold it in words an outsider can follow, and a session typing it again would drift from them, so the session writes only what no file holds (CV001).
- passage: Every plan a session writes or runs has one item on its machine's DevOps board. The item's reader is a person on the team who knows nothing of the fleet, such as a tester, a project manager or another developer. The item's state follows the plan's state, so no one asks a session to bring the DevOps board level with the plan. `scripts/board-item.js` under the kit plugin root makes every act on a board item, and no skill tells a session to call `az boards` itself. The script builds the item's content from the plan and its brief, and a session writes only the notes, as Team Notes states. The script takes the organization from the machine's records alone, never from the account the session runs under or from a connector.

### CR002
- key: Name a machine's DevOps board by two operator-tier records, the hostname lowercased in both: the switch `<hostname>-board-updates-granted`, which arms the role skill's board grant and carries nothing, and the value record `machine-devops-board-<hostname>`, which names the machine and holds the `board:`, `organization:`, `project:` and `type:` lines and may hold an `assignee:` line and the `team:`, `lane-board:` and `lane:` lines together, the script setting the assignee on the create call and the lane on that call, on the placing update and on its one lane-only resend; read an item's creation as the create call, the one placing update after it in the same run and that resend, whichever verb runs `create`'s steps; read a machine where a read proves either absent or archived, or the value record names another machine, holds a bad line or holds the lane lines apart, as having no DevOps board, and a read the database did not answer as proving neither.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/board.md:11
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, from that plan's Approach paragraph "Two records for each machine", on the operator's words of 2026-12-06 that the board is locked in at a virtual machine level; amended by `docs/archive/grimoire_board-item-lane-and-assignee_spec_v1.md` section 2 2026-12-10, item 1, on the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee; amended by `docs/archive/grimoire_board-item-placed-past-new_spec_v1.md` section 2 2026-12-18, item 1, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: Each machine serves one organization, so the board is a per-machine fact the operator sets. The rail says a grant's record is only ever the switch (role ledger CR004), so the switch arms the grant and the address goes in a second record read as data. The four lines are what a create needs: a short name for the header line, the organization and project the call targets, and the item type. A record read and found absent, archived or broken reads as no DevOps board, so it stops every write rather than letting the script guess. A read the database did not answer stops every write too, and says nothing of the machine: read as no board, it dropped a section's note and could write `none` into a plan for life (issue 1924). A stored copy stays refused as a live record, since the operator may have withdrawn the switch since it was taken. The four optional lines answer the operator's ask of 2026-12-10 that items his machine creates land in his lane, assigned. The record names the lane by its team, board and row, since the field that holds a card's row belongs to one board and the script reads its name from that board at each create. The three lane lines stand together because a lane named without its board cannot be read. The script sets both at creation because creation is the one moment no person has yet placed the item (CR010). Creation is the create call, the one placing update after it and that update's one lane-only resend, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane: "It should go straight into one of the first columns on the board that is available as an assigned plan." The board keeps no lane for an item in its type's first state, so the update moves the item to the second Proposed state, as CR006's passage states, and sends the lane again. It runs in the same run as the create call, before any person has seen the item, so it is still the item's creation. The second Proposed state is the next column, where a plan known and not yet started waits. A type with fewer than two Proposed states keeps the item where the board creates it, since a move into the InProgress category would read a queued plan as started.
- passage: Two operator-tier records name a machine's DevOps board, the hostname lowercased in both names, and the operator sets both. The switch record, `<hostname>-board-updates-granted`, arms the role skill's board grant and carries nothing. The value record, `machine-devops-board-<hostname>`, names this machine in its `machine:` field, and its body holds four lines: `board:` a short name of 1 to 16 letters and digits, `organization:` the organization's address, `project:` the project's name, and `type:` the work item type a plan's item takes. The body may hold four more: `assignee:` the identity a new item is assigned to, and `team:`, `lane-board:` and `lane:` together, the team, its board and the row of that board a new item is placed in. A machine where a read proves either record absent or archived, or where the value record names another machine, lacks one of its four lines, holds a line that is empty or malformed, optional lines among them, or holds one or two of the three lane lines alone, has no DevOps board. A read the database did not answer proves neither. The script sets the assignee on the create call, and the lane on that call, on the placing update after it and on that update's one lane-only resend. An item's creation is those calls in one run, whether `create` or a verb taking `create`'s steps runs them.

### CR003
- key: Keep a plan's board item on one script-written `Board Item:` header line above the first `##` heading, holding `<board> <id>`, `none` for a plan written on a machine with no DevOps board and kept for life, or `owed <board>` for an item not yet created, naming the DevOps board of the machine where the plan was written.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/board.md:15
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 1, and the operator's ruling of 2026-12-06 recorded in that plan's `## Intent`, that a plan's item lives on the board of the machine where the plan was written.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: A plan moves between machines, so its header names which DevOps board holds its item, and a session on another machine reads the short name and leaves the item to its own machine's coordinator. `none` records a plan that never gets an item, so no later moment creates one on another machine's board. `owed` keeps the board name of a create that failed, so the retry lands where the plan was written. The script writes the line so its form is the one `scripts/plan-contract.js` reads.
- passage: A plan's header holds its board item on one line above the first `##` heading, which the script writes and an author never types. The line takes one of three values:
- passage: - `Board Item: <board> <id>`, such as `Board Item: Neo 1234`, the item's DevOps board by its short name and the item's id;
- passage: - `Board Item: none`, where the plan was written on a machine with no DevOps board, and the plan keeps it for its whole life;
- passage: - `Board Item: owed <board>`, where the item could not yet be created, naming the DevOps board of the machine where the plan was written.

### CR004
- key: Before its first act on the DevOps board, read the switch record and the value record, each with `memq get <name> --operator`, act on the DevOps board only on exit 0, a printed record and an empty stderr from each, account for each record's authorship from its `author:` line as the self-publish paragraph states, and where the session's own chain wrote either record act on nothing and ask the operator; read the script's own read as a second check; where either read fails, run `resolve`, which makes the script's own read and calls nothing; where that prints `board: none`, read the machine as having no DevOps board, where no run is gated and a run calls nothing; and on any other line, a board's name among them, run only what the script answers with `board: none` from the plan's header alone, such as any verb on a plan whose line reads `none` and `move --to abandoned` on a plan with no line, record any other verb as owed with the record's name in the Chapter's `DevOps:` line, the first Chapter's where none is written yet, or, for the plan's author, in its report, or, past an accepted landing push, in the pull request comment, make both reads again before the next board call and before the ending, run the verb once both pass, and tell the coordinator only of one still owed at the ending.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:23
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 11, as its fix round 1 amended it the same day to read both records and to let a machine with no live switch still run `create`; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The script reads both records but cannot tell who wrote them, and the rail refuses a grant whose record the seat's own chain wrote, so the session makes the read and the authorship account itself, as the board grant's resolution moment states (role ledger CR005). The value record is read and accounted for as the switch is because it names the organization every act reaches: a session that rewrote it could send every write to another organization the sign-in reaches. The read's tests point at the self-publish paragraph so a repair there reaches this read. A run on a machine where `resolve` prints `board: none` reaches no DevOps board, so it is no act on one and the read does not gate it. The session still runs `create` there, so a plan written there takes `none` for life (CR003) and no later move on a machine with a DevOps board creates its item on the wrong board. The session does not judge what its failed read proves, because the script alone holds the closed list of proving reads and a second list in prose drifts from it. A board's name from `resolve` clears nothing, because the script reads no `author:` line. Where a read fails and `resolve` prints any line but `board: none`, no verb that reads the records runs, because the script reads both again itself, so a database that recovers between the two reads would let it act with the authorship unchecked. One rule covers every such failed read, a refused one as well as an unanswered one, since neither tells the session who wrote the record. What the script answers from the plan's header alone stays free, because it reads no record and calls nothing. A verb on a plan whose line reads `none` owes nothing, so recording it as owed would name an item that can never exist. A `check` on a plan with no line is answered from the header too, but with `board: behind none`, which would hold the ending on an outage, so it is recorded as owed. `move --to abandoned` on a plan with no line writes `none`. Recorded as owed, that move would reach the Coordinator seat as an entry with no item, and the seat would create an item for an abandoned plan (CR009). The owed record is what brings the session back to the reads and the verb. It goes in the first Chapter where none is written yet, so a barred `move --to started` has a place that outlives its session. The author's goes in its report, since an author writes no Chapter, and one past an accepted landing push goes in the pull request comment, since a landed plan takes no edit.
- passage: Before its first act on the DevOps board, a session reads the switch record and the value record, each with `memq get <name> --operator`. It acts on the DevOps board only where each read exits 0, prints the record and writes nothing to stderr. It accounts for each record's authorship from its `author:` line, as the self-publish grant's paragraph in the role skill's `references/grants.md` states, since the value record names the organization every act reaches. A session whose own chain wrote either record makes no act on the DevOps board and asks the operator. The script's own read of both records at each run is a second check and never stands in for this one. Where either read fails, the session runs `resolve`, which makes the script's own read and calls nothing. Where that prints `board: none`, the machine has no DevOps board and no run is gated: the session still runs the script at each moment, which calls nothing there. On any other line, a board's name among them, the session runs only what the script answers with `board: none` from the plan's header alone, such as any verb on a plan whose line reads `none` and `move --to abandoned` on a plan with no line. It records any other verb as owed, naming the record, in the Chapter's `DevOps:` line, the first Chapter's where none is written yet. The plan's author records it in its report, and a session past an accepted landing push in the pull request comment. The session makes both reads again before its next board call and its ending, runs the verb once both pass, and tells the coordinator only of one still owed at the ending.

### CR005
- key: Record each run of the script in a Chapter as `DevOps:` and the words the script printed after `board:`, save where the Ended moment names the pull request as the record.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/board.md:35
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, items 5 and 6, and item 6 as the Architect seat's ruling of the same day, recorded in that plan's Standing Brief Amendments, amended it.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The Chapter is the plan's record of what each section did, so a reviewer and a later session read there whether the DevOps board moved. The line copies the script's own words, so it states what the run reported and never a session's summary of it. The landed move after an accepted landing push is recorded on the pull request instead, since a landed branch takes no further commit (CR006).
- passage: Each moment names who acts and the script's verb. A Chapter records each run as `DevOps:` and the words the script printed after `board:`, such as `DevOps: ok comment`, save where the Ended moment names the pull request as the record.

### CR006
- key: Act at the item's moments: the author runs `create` after the spec and its brief are written and before the plan's first commit, which builds the full item from them, attaches the plan and places the item in its type's second Proposed state where the type has one, passes `--area` with the pull request title's word and, where the plan's name would not tell a teammate what the item delivers, a `--title` of 3 to 8 words, and both again to `link`, where they take effect only on a plan with no item yet, runs it where it has no checkout on its own copy with `--repo`, held in a `docs/plans` folder with its brief in the `docs/briefs` folder beside it, inside a folder outside any git checkout, and names the item or the owed `create` in its report; the session opening the draft, or a finishing pass opening the plan's pull request where no draft was open, runs `link`; the worker runs `move --to started` in its start and, before each section's Chapter, writes the section's team note and runs `comment --section <n> --file <path>`, which with its note is owed at every section close whatever the item's state, a `none` header included; the finishing pass, on a plan marked `Feature Pack: yes`, first runs `attach` for each pack piece it made, and on a plan marked `QA Review: yes` for the QA test guide, which also tags the item `QA`, then writes the final note and runs `move` with `--notes` then `check` before the ending, with `ready`, which closes the item, at the moment the work passes to the operator, on the ready ending, on a Review-Only plan once staged and before a Branch-and-PR plan's landing push, and `landed` on a Commit-and-Push plan, their `DevOps:` lines and any `Board Item:` line they wrote being a fill of the final Chapter committed before the ending's push or staged under Review-Only, and after an accepted landing push runs `move --to landed` and `check --expect landed` on the item the header names, which changes nothing on an item the `ready` move closed, records their lines in the pull request comment that records the landed commit, runs the move once more on a `behind` line, sends an owed or foreign line to the coordinator without holding the close, runs neither on an owed or none header or on one with no line, has the close-out carry the lines where the comment's write fails, and runs nothing more on a refused push, where the item stays closed; the session taking up a plan sent back after its item closed runs `move --to reopened` (CV002); and the session marking a plan Abandoned runs `move --to abandoned`, as does a session archiving an abandoned plan whose Chapters record no such run.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:37
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, items 2 to 6 and 8, items 5, 6 and 8 as amended the same day, item 6 on the Architect seat's ruling in record DEV-GRIMOIRE-2c837a36-53fe-41c4-a837-c5950c09e029-11, recorded in that plan's Standing Brief Amendments; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, items 3 and 12 as Chapter 5's close pass amended them, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "When a PR is opened and marked Ready, responsibility moved to me, so the work item can be closed"; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 4 2026-12-11, item 4, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "attach that" and "attach that too"; reordered by that section's fix round 1 on the same day, on a review finding that the final note's `Delivered:` part needs each attach's result before the note is written; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 9, on the operator's yes recorded under that plan's Rulings, which adds the QA test guide's attach and its tag; amended by `docs/archive/grimoire_board-item-placed-past-new_spec_v1.md` section 2 2026-12-18, item 2, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: Each moment is a change in the plan's state that a reader of the board follows, and each is some session's, so the session that makes the change moves the item in the same stretch. The create comes after the spec and its brief because it builds the full item from both and attaches the plan, and before the first commit so the header line rides that commit. `create` places the item past its type's first state because the fleet writes an item only once a plan exists, so nothing waits to be groomed, and the board keeps no lane for an item in that state (CR002). An author with no checkout creates on its own copy, so a handed-over plan still carries its item, and the copy sits in a `docs/plans` folder with its brief beside it because the build attaches a plan only from there and reads its brief beside it. It sits outside any git checkout because the build reads the branch and origin from git in the copy's folder, so a copy inside the author's own checkout would put that checkout's branch on the item. `--area` and `--title` give the item a title a teammate can read its subject from, since the build writes a title only with `--area`, and they pass again to `link` because a `link` on a plan whose create stayed owed takes `create`'s steps first; on a plan already naming an item `link` adds only the link and its comment, so there they change nothing. The title's 3 to 8 words are the bounds the script's `--title` check holds, the upper one on the operator's ruling that a title too long confuses. The finishing word follows the ending: the operator said "When a PR is opened and marked Ready, responsibility moved to me, so the work item can be closed", so `ready` closes the item as `landed` does, and the final note it carries tells the team what was delivered and how to test it (CV001). The `AB#` link is optional because only a repository connected to the DevOps board reads it, and on the open ending it moves nothing. A finishing pass that opens the pull request runs `link` because no earlier moment had a pull request to link. The section's comment runs before its Chapter because the Chapter records its line, and it carries the section's team note, so a teammate reads what each section delivered; it is owed whatever the item's state because a plan taken up again after its item closed still reports each section, and on a `none` header because the script checks the note before it reads the header, so a `--section` run whose note file fails is a usage fault. On a Branch-and-PR plan the host settles the ending only at the landing push, so the item closes at ready before it, and a refused push takes the ready ending with the item still closed. The landed move after an accepted push changes nothing on an item the `ready` move closed, and stays so that an item whose `ready` move was owed still reaches its end. The runs before the ending come after the final Chapter is appended, so their lines and a header line they write are a fill, which the finishing pass admits and commits before the ending's push, or stages under Review-Only. A landed branch takes no further commit and its plan no further edit, so the landed lines go in the comment the pass already writes on the pull request, and an owed or foreign one goes to the coordinator as any owed update does. The runs after the push take the item from the header, since a run by the plan's path on an owed header would create the item, write the landed plan, and leave a later owed create to make a second item; so an owed header goes to the coordinator instead. A header with no line goes there too: an unanswered record leaves one, since it writes no line, and it holds no item for `--item` to name. A `behind` line after the push holds nothing, since no ending is left to hold, so it takes one more move and is named in the close-out, which also carries the lines where the comment's write fails. An archiving session runs an abandoned move no Chapter records, since a plain session may mark a plan abandoned in one stretch and archive it in another. A marked plan attaches its pack before the final note is written because the note's `Delivered:` part names each piece as attached or not, and before the `move` because the `ready` move closes the item the pieces go on. A plan marked `QA Review: yes` attaches its QA test guide at the same moment for the same reasons, and the attach tags the item `QA` so a tester finds the items there is something to test on.
- passage: - **Written.** The session that writes the plan runs `create` after the spec and its brief are written and before the plan's first commit, with the draft pull request's address as `--link` where it has one. `create` builds the full item from the plan and its brief and attaches the plan document. It places the new item in its type's second Proposed state, so the item does not rest in the first state. A type with fewer than two Proposed states keeps the item where the board creates it. The author passes `--area` with the word the plan's pull request title carries, and `--title` where the plan's name alone would not tell a teammate what the item delivers, of 3 to 8 words, and passes both again to `link`. There they take effect only on a plan with no item yet. An author with no checkout of the target repository runs it on its own copy of the plan, with `--repo`, before it hands the file over. That copy sits in a `docs/plans` folder with its brief in the `docs/briefs` folder beside it, inside a folder outside any git checkout, since the build attaches a plan only from a `docs/plans` or `docs/archive` folder, reads its brief beside it, and reads the branch and origin from git in the copy's folder. The author's report of the plan names the item as `<board> <id>` or the owed `create`, or says the machine has no DevOps board.
- passage: - **Draft opened.** The session that opens the draft pull request runs `link` with the pull request's address as its `--text`. A finishing pass that opens the plan's pull request, where no draft was open, runs `link` the same way. Where the plan holds an item, the pull request body's paragraph may end with `AB#<id>`, which links the two on a repository connected to the DevOps board. That link moves no item on the open ending, and no step relies on it.
- passage: - **Started.** The worker runs `move --to started` in its start, after its start walk. Where the record that handed it the plan carries a `Board Item:` line, it first writes that line into the plan's header in place of any owed line. It commits a header line the script wrote with its first Chapter.
- passage: - **Section closed.** Before the Chapter is written, the worker writes the section's note and runs `comment --section <n> --file <path>`, which sends the note and then builds the item with that section counted done. The note and the comment are owed at every section close, whatever the item's state, and on a plan whose header reads `none`, where the run prints `board: none`, since the script checks the note before it reads the header.
- passage: - **Ended.** In the finishing pass's commit-model step, before the ending, the session on a plan marked `Feature Pack: yes` first runs `attach` for each piece of the pack it made, and on a plan marked `QA Review: yes` for the QA test guide, under the label `QA test guide`, which also tags the item `QA`. finishing-work's `references/feature-pack.md` states both, and the final note names each attach's result. The session then writes the final note and runs `move` with `--notes <path>` and then `check`, each with one word. `ready` closes the item, so the session runs it at the moment the work passes to the operator: on the ready ending, on a Review-Only plan once its work is staged, and on a Branch-and-PR plan before its landing push. A Commit-and-Push plan takes `landed`. The final Chapter takes the `DevOps:` line of each run made before the ending. Those lines, and any `Board Item:` line those runs wrote into the plan's header, are a fill of the final Chapter, committed before the ending's push, or staged under Review-Only. On a Branch-and-PR plan whose landing push is accepted, the session then runs `move --to landed` and `check --expect landed` with `--item "<board> <id>"` read from the plan's header, so neither run writes the plan and the move changes nothing on an item the `ready` move closed, and records the `DevOps:` line of each in the pull request comment that records the landed commit, which on Azure DevOps leads the pull request's description. The session adds no second comment, makes no commit after the landing push and makes no edit to the plan. An `owed` or `foreign` line from that move goes to the machine's coordinator as any owed update does, and the pull request's close does not wait on it. A `behind` line from that `check` holds nothing, since the ending has passed: the session runs the `move` once more, the comment carries the last line as printed, and the close-out names the item, its state and the word `landed` to the operator. Where the header reads `owed <board>` or holds no line, the session runs neither and tells the machine's coordinator the owed `move landed` as any owed update, and where it reads `none`, the session runs neither. Where the comment's write fails, the close-out carries the lines. Where the landing push is refused, the session runs nothing more: the plan takes the ready ending, and the item stays closed.
- passage: - **Abandoned.** The session that marks a plan Abandoned runs `move --to abandoned` in the same stretch. A session archiving an abandoned plan whose Chapters record no `DevOps:` line for that move runs it before the plan moves to the archive.

### CR007
- key: Pass `--item "<board> <id>"` to `move`, `comment` and `check` in place of a path, and have `sync`, `link`, `comment` and `move` on a plan with no line or an owed line take `create`'s steps first, save `move --to abandoned` on a plan with no line, which writes `Board Item: none` and calls nothing.
- class: mechanic
- source: plugins/grimoire/skills/curating-docs/references/board.md:45
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, items 1 and 9, and the board script's verbs as `plugins/grimoire/scripts/board-item.js` takes them; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 4, and the `sync` verb and note flags that script takes; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, which leaves the note rule to CV001.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The Coordinator seat may hold no checkout of a plan it owes an update for, so the item's own name stands in for the path. A run by `--item` takes no note because the script reads a note only inside the checkout holding the plan (CV001). A plan written before the rule, or one whose create failed, gains its item at its next moment rather than never, and `sync` takes `create`'s steps as the other verbs on a plan's path do, since it builds an item that must first exist. An abandoned plan with no item gains none, since an item made only to close it tells a reader of the board nothing.
- passage: `move`, `comment` and `check` take `--item "<board> <id>"` in place of a plan's path. `sync`, `link`, `comment` and `move` on a plan with no `Board Item:` line, or with an owed line, take `create`'s steps first, so a plan written or started before this rule gains its item then. The one exception is `move --to abandoned` on a plan with no line, which writes `Board Item: none` and calls nothing.

### CR008
- key: Act on the script's one printed line by its exit code: go on at `ok`, a resolved name or `none`; at `behind` from `check`, move once more and report a still-behind item to the operator and wait; at `foreign`, go on, tell this machine's coordinator the plan's path and the board the line names, and leave the item to that board's machine's coordinator, which moves it only for a pull request read MERGED, or CLOSED and landed by a push, that its own records name in a repository it holds; at `owed`, go on, where the reason says a record was not answered let the rule for a verb Read Before Acting bars govern the rerun and the message to the coordinator (CR004), run an owed `comment` with `--file` or `move` with `--notes` again by the plan's path with the same file at the next board call and before the ending, handing the note to no coordinator, and where a final note is still owed at the end, naming it as not sent in the message to the coordinator and handing on the owed `move` with its word for the seat to run by `--item` with no note, tell the machine's coordinator of any other owed verb with the plan's path and branch, the item and each flag and value it took, and leave an owed create to the session's own next `sync`, `link`, `comment` or `move` on the plan's path; at `owed sync`, run `sync` and never the verb again, since the verb's work went through and its build failed; read `usage` as a fault in the call; read an `ok attach` under the label `QA test guide` as meaning the item also holds the tag `QA`; read `create --print` as a create that writes no file and prints the header line, `none` or the owed line as it stands where the machine has no DevOps board, and `board: ok create` or `board: none` on a plan already naming an item or reading `none`, and `board: owed create` with no header line on an unanswered record; read a lane the board does not hold in exactly one row, a row field that is not a lane field, or a board read that fails, as an owed create that makes no item; read a placing update that fails, or whose state or lane does not hold, as changing no printed line and no exit code, named on stderr; read an owed line whose reason says a record was not answered as a run that made no call, so a retry repeats nothing; and read any other owed line as a call that may have landed, so a retried comment or create can repeat.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:49
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, items 6 and 7, item 7 as its fix round 1 amended it the same day, the foreign and owed rows as the plan's finishing pass amended them the same day, and the lines and exit codes `plugins/grimoire/scripts/board-item.js` prints; amended by `docs/archive/grimoire_board-item-lane-and-assignee_spec_v1.md` section 2 2026-12-10, item 3, on the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 4, as its fix round 1 amended it the same day, and the owed lines that script prints for a note and a build; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 4 2026-12-11, item 4, and the lines that script's `attach` prints; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 9, and that script's `QA test guide` label, which also sets the tag; amended by `docs/archive/grimoire_board-item-placed-past-new_spec_v1.md` section 2 2026-12-18, item 4, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: A session acts on the printed line, so each line gets one action. Only `behind` holds an ending, because the finishing word is what the operator reads to review or to see work done, and an item left behind it misleads him. An owed update holds no ending because the DevOps board is a view of the plan, not its gate, and the Coordinator's pass clears it (CR009). A foreign item is on another machine's board, which this machine's records cannot reach. The session tells its own coordinator because the operator's ruling on where a plan's item lives asks it to. The row names the bound on that machine's coordinator because its pass reads only the pull requests its records name in repositories it holds, so a plan outside them keeps a stale item. It names a push-landed close beside a merge because a plan on the open ending lands by a push and its pull request closes unmerged. An owed note stays the holding session's because a run by `--item` takes no note and the seat may hold no checkout to read one from, so a note handed on would never be sent; a final note still owed at the end is named so the coordinator knows the item missed it. The owed final `move` still goes to the coordinator with its word, because the move needs no note and the seat outlives the session, so a plan that never lands, such as a Review-Only plan or a ready pull request left unmerged, still has its item closed; the landed move closes only a plan that lands (CR009). The owed message carries the flags and values because the seat runs the verb again from that message alone, and `link` and `comment` refuse a run with no `--text`; it names the branch because a seat with no checkout reads the plan from it. An owed create stays the session's while it holds the plan, because a second create, by the seat or the session, makes a second item (CR009). `owed sync` names the build alone because the verb's own work went through, so running the verb again would send its comment or its move twice. The `--print` sentence says the item is created because the Coordinator seat closes its entry on that line (CR009), and a reader who took `--print` for a dry run would run it again. The repeat warning is there because the script cannot tell a lost answer from a failed call. An unanswered record is outside the warning because the script stops before any call. The session runs that verb again itself because an outage often ends within its run, so a message for each one would hand the coordinator work the session can finish. It makes both reads again first because the script checks no authorship (CR004). It prints the owed line and not `none` because `none` tells the session to go on, which lost a section's note (issue 1924). The lane sentence answers the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee: a lane the board does not hold in exactly one row, a row field that is not a lane field, or a failed read, makes no create call, so a record the board does not match leaves the create owed rather than making an item in the default lane. A placement that does not run, fails or does not hold changes no printed line, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane: the item exists once the create call answers, so an owed line would lead a retry to make a second item, and the stderr line names the cause. `attach` prints the table's lines as every other verb does, so an `owed sync` from it means the file is on the item and only the build runs again. The guide's label is named with its mark and its tag because its `ok attach` reports a second change to the item, which a reader of the line would not otherwise expect.
- passage: The script prints one line and exits with its code. The caller acts on the line:
- passage: | `board: ok <verb>`, or `board: <name>` from `resolve` | 0 | Goes on |
- passage: | `board: none` | 0 | Goes on |
- passage: | `board: behind <id> <state>`, or `board: behind none`, from `check` alone | 1 | At the finish the ending holds: the session runs the `move` once more, and where `check` still prints `behind` it reports the item, its state and the expected word to the operator and waits. After an accepted landing push, the Ended moment's rule applies instead |
- passage: | `board: foreign <board>` | 2 | Goes on, writes no more than the Chapter's line, and tells its machine's coordinator in one message naming the plan's path and the board the line names. The item is on the other machine's DevOps board, and that machine's coordinator moves it to its end when its pass reads the plan's pull request as MERGED, or as CLOSED and landed by a push, which it reads only for a pull request its own records name in a repository it holds |
- passage: | `board: owed <verb>` | 3 | Goes on. Where the reason says a record was not answered, Read Before Acting's rule for a verb it bars governs the rerun and the message to the coordinator. An owed `comment` with `--file` or `move` with `--notes` stays the holding session's: the session runs it again by the plan's path with the same file, at its next board call and before its ending, and hands the note to no coordinator. Where the session ends with its final note still owed, its message to the coordinator names the note as not sent and hands on the owed `move` with its word, such as `--to ready`, as any other owed verb below, for the seat to run by `--item` with no note. The session tells its machine's coordinator of any other owed verb in one message naming the plan's path and branch, the item where there is one, and the owed verb with each flag and value it took, such as `--to landed` or `--text` and its text. An owed update holds no ending. An owed create stays the session's while it holds the plan. `board: owed sync` means the verb's own work went through and the build after it failed, so the session runs `sync`, never the verb again, or reports it as any owed update |
- passage: | `board: usage` | 4 | The call itself is at fault, and the reason line on stderr names the fault |
- passage: A `move` line carries its word after the verb, such as `board: owed move started`. The `attach` label `QA test guide` takes a plan marked `QA Review: yes`, and its `ok attach` means the item also holds the tag `QA`. A lane the board does not hold in exactly one row, a row field that is not a lane field, or a board read that fails, is an owed create and makes no item. A placement that does not run, fails or does not hold its state or lane changes no printed line and no exit code, and the script names the cause on stderr. `create --print` creates the item as `create` does and writes no file, and its one line is the header line the plan would take: `Board Item: <board> <id>` at exit 0, or `Board Item: owed <board>` at exit 3 where the call failed. On a plan whose line already names an item, or reads `none`, it calls nothing and prints `board: ok create` or `board: none` at exit 0. On a machine with no DevOps board it prints `Board Item: none`, or the plan's owed line as it stands, at exit 0. On an unanswered record it prints `board: owed create` at exit 3 and no header line. An unanswered record's owed line made no call, so a rerun adds nothing twice. Any other owed line means the call may still have reached the DevOps board. So a `comment` run again after one can add the same comment twice, and a `create` run again can make a second item the plan never records.

### CR009
- key: Have the Coordinator seat keep each reported owed update in its own record, its goal tree or the seat's board file, run the owed verb again on each reconciliation pass with the message's flags and values, by path or `--item`, every `move` by `--item` read from the header where it holds a checkout, an owed `sync` by the plan's path where it holds a checkout and otherwise on a copy read from origin with the entry's item written into its header, or as an owed create where the entry names no item, a final `move` a session hands on with its note not sent by `--item` with no note, an owed `link` by `--item` running as `comment --item` with the link's text, an owed `attach` only by the plan's path in a checkout that holds the plan and the file, at the plan branch's pushed head or at the trunk once the plan has landed, the entry staying open until such a checkout exists and the pass's report naming it while it waits, and close the entry on `ok`, and on `none`; run an owed `create`, or the create an owed `move` or `comment` takes first on a plan with no line or an owed line, only where no live session holds the plan; run it on a plan it cannot edit with `--print` over a copy read from the plan's branch on origin under the plan's own file name in a folder outside any git checkout, at the path it was read from, `docs/plans` or `docs/archive`, with the plan's brief from the same ref at the brief's path beside it, passing `--repo` with the plan's repository name, which creates the item, or from the trunk for a landed plan, keeping the entry open where no copy reads, then write the printed line into the copy's header and run `sync` on the copy with the create's `--repo`, `--area` and `--title`; hold the printed `Board Item:` line in its own record as the plan's item for every entry and retry, send it in the queue or take-in record that hands the plan on, for the Started moment to write into the header, and on a landed plan or with no such record send it to none; run each owed `move` or `comment` by `--item` from the kept line, never closing an entry at the create; keep an entry open on exit 3 for the next pass and on any other exit with the pass's report naming it; and run `move --to landed` by `--item` once for each plan, at the first pass that reads its pull request as MERGED, or CLOSED and landed by a push by step 7 of finishing-work's test, with a header naming an item on its machine's DevOps board or an item held in its own record, as the backstop for a plan that lands, closing an item whose final move stayed owed and changing nothing on one already at its end, recording that in its own records and keeping any run's owed result, and a run a failed read bars, as any owed update; give a landed plan no item where it has no line and the seat's record holds neither an item nor an owed entry for it; with no Coordinator seat, an owed update and the landed move rest until one is seated.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:64
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 9, as its fix round 1, its close pass, the plan's finishing pass and the Architect seat's ruling on an owed create at landing amended it the same day, the coordinator skill's Reconciliation Pass, which reads a pull request's state, and `plugins/grimoire/scripts/board-item.js`, whose `--item` refuses an owed value; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 4, as its fix round 1 and its close pass amended it the same day, that script's refusal of a `move` to `ready` or `landed` by a plan's path with no note on an item behind that word, its build's upload of a plan only from a `docs/plans` or `docs/archive` folder, and `create --print`'s exit 0 where the item was made and its build failed; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 4 fix round 2 2026-12-11, item 1, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-38, which let stand the worker's call that the seat runs an owed document attach only in a checkout holding the plan and the file, and that script's `attach`, which takes a plan path and no `--item`; amended by that section's fix round 3 on the same day, under that ruling, on a review finding the orchestrator confirmed: the checkout sits at the plan branch's pushed head, or at the trunk once the plan has landed, and the pass's report names an owed attach while it waits; amended by `docs/archive/grimoire_three-silent-losses_spec_v1.md` section 1 2026-12-24, on issue 1924, a section's note lost where the memory database did not answer.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: A `ready` move closes the item (CR006), so the landed move after a merge changes nothing on an item whose `ready` move went through. It stays as the backstop for an item whose final move stayed owed, since the plan's finishing session has ended by the merge, and the Coordinator's pass already reads every plan's pull request state. A final `move` a session hands on with its note not sent is run by `--item` with no note, because the note cannot be read outside the session's checkout (CV001) and the move needs none, so a plan that never lands, such as a Review-Only plan or a ready pull request left unmerged, still has its item closed. The seat runs every `move` by `--item` because a `move` to `ready` or `landed` by the plan's path refuses to run without a note on an item behind that word, and the seat writes none (CV001). `sync` takes only a plan's path, so a seat with no checkout runs an owed `sync` on a copy read from origin, with the entry's item written into the copy's header, since on an owed line `sync` takes `create`'s steps and would make a second item. An entry naming no item came from a `sync` whose create failed, or from a verb an outage left owed on a plan with no line, so it is an owed create. An entry closes on `none` too because the script prints `none` only where a read proves the machine has no board or the plan's line reads `none`, so the plan or the machine has no DevOps board and nothing is owed, and an entry an outage opened there would otherwise stay open for good (issue 1924). An owed update needs a holder that outlives the session that owed it, and the seat's own record is the one it already keeps. A `--print` create that succeeds makes the item and leaves the plan reading `owed`, so a second run, by the seat or by the plan's worker at its next moment, would make a second item: the seat keeps the line as the plan's item for every entry and retry, so it never creates again, and hands it to the next session in the record it already writes to hand the plan on. A landed plan takes no edit, and a session reached by no seat-written record cannot be handed the line, so there the seat's record is the one pairing of plan and item, and the seat runs the owed verbs and the landed move by `--item` from it, closing each entry on its verb's own line and never at the create. A landed plan's branch is often deleted, so its copy is read from the trunk. The same holds where the seat and a live session both run the create, since a session that reported an owed create goes on and its own next run on the plan's path takes `create`'s steps again; so the create has one owner, the session while one holds the plan and the seat once none does. A seat with no checkout reads the plan from its branch on origin, since `--print` still needs a plan to read, and writes it under the plan's own name because the item's description carries the file's name. It writes the copy in a `docs/plans` or `docs/archive` folder with the brief beside it because the script uploads a plan only from such a folder and reads the brief beside it, so a copy anywhere else makes an item with a one-line description and no plan attached. The folder is outside any git checkout, and the seat passes `--repo`, because the build reads the repository's name and the branch from git in the copy's own folder, so a copy inside the seat's checkout would put the seat's repository and branch on the item. An archived plan's copy keeps its `docs/archive` path because the item's description names the plan's path. A brief that cannot be read leaves out only the brief's parts, since the build reads a missing brief as none. It runs `sync` on the copy after the create because `create --print` prints the header line at exit 0 even where the build failed, naming that only on stderr, and on a landed plan nothing else builds the item again, since a `move` by `--item` never builds. `link` takes no `--item`, and it adds the one comment `comment` adds, so an owed link runs by `--item` as a comment with the same text. One that prints owed made no item the seat can name, so the entry stays open and the next pass tries again, as for any owed update. `attach` takes no `--item` and has no stand-in verb, and it uploads a document only from `docs/features/<plan stem>/` of the checkout holding the plan, so the seat runs it only in a checkout that holds both, and the entry waits for one rather than closing on a file the seat cannot reach. The checkout sits at the branch's pushed head, or at the trunk once the plan has landed, since a landed plan's branch is often deleted, so the file the seat attaches is the text the work carries and never an edit only a local checkout holds. The script takes an archived plan's path as it takes one under `docs/plans`. The pass's report names an owed attach while it waits, since an entry waiting on a checkout can stay open for good and no other surface shows it. An owed `move` or `comment` on an owed line has no item id to pass, and `--item` refuses an owed value, so a seat with no checkout could never close it; the owed create gives the item first. The landed move keys on the class the merged-plan reap reads, MERGED or CLOSED and landed by a push, because a plan on the open ending lands by a push and its pull request closes unmerged, and a stacked ready pull request closes after another plan's push lands it. The pass reads every landed plan on every pass, so without a record of the move it would repeat `move --to landed`, two reads of the DevOps board, for each landed plan for good; the seat runs it once and records it. A landed plan with no line gets no item because one made after the work is done records nothing a reader of the board needs. One with an owed entry is the exception: an outage left it with no line, and its moments did owe the item. The seat is a session, so a read of its own that fails bars its run too (CR004), and the entry waits for a later pass.
- passage: The Coordinator seat keeps each owed update a session reports in its own record of what it owes: an entry on its goal tree for a persona's seat, and a line on the seat's board file for a plain kit session's seat. On each reconciliation pass it runs the owed verb again with the flags and values the message named, by the plan's path where it holds a checkout and by `--item` otherwise, and closes the entry on `ok`, and on `none` too, since the plan or the machine then has no DevOps board. It runs every `move` by `--item`, read from the plan's header where it holds a checkout, since a `move` to `ready` or `landed` by the plan's path refuses to run without one on an item behind that word. `sync` takes only a plan's path, so the seat runs an owed `sync` on the plan's path where it holds a checkout of the plan. Where it holds none, it runs it on a copy written as the owed `create`'s copy below is, with the entry's item in its header. An entry that names no item is an owed `create`, run as below. `link` takes only a plan's path, so an owed `link` run by `--item` runs as `comment --item "<board> <id>" --text <the link's text>`, which adds the same one comment. `attach` takes only a plan's path, so the seat runs an owed `attach` only by the plan's path in a checkout that holds the plan and the file: one at the plan branch's pushed head, or at the trunk once the plan has landed. The entry stays open until such a checkout exists, and the pass's report names it while it waits. An owed `create`, and the create an owed `move` or `comment` takes first on a plan with no line or an owed line, has one owner: the seat runs it only where no live session holds the plan, as its registry and goal-tree reads show, such as after its finishing session has ended. A plan has landed where the pass reads its pull request as MERGED, or as CLOSED and landed by a push as step 7 of finishing-work tests it. The seat runs `create --print` on a copy of the plan under the plan's own file name, since the item's description takes that name. It writes the copy in a folder outside any git checkout, such as one under the system temp folder, so the build reads no branch or origin from the seat's own checkout, and it passes `--repo` with the plan's repository name at each run on the copy. Inside that folder the copy sits at the path it was read from, `docs/plans/<name>` or `docs/archive/<name>`, with its brief at `docs/briefs/<name>` or `docs/archive/briefs/<name>`, where the build finds it. It reads the copy from the plan's branch on origin with `git show origin/<branch>:<path>`, or, for a plan that has landed, from the trunk on origin at the plan's path there, its archived path where it was archived, and reads the brief from the same ref. Where it can read no brief, it writes the copy alone, and the item lacks the brief's parts. Where it can read no copy, the entry stays open. On exit 0 the printed `Board Item:` line is the plan's item for every entry the seat holds on that plan and for every retry of one, so no later pass creates again while the seat's record holds the line. The seat then writes that line into the copy's header and runs `sync` on the copy, with the `--repo`, `--area` and `--title` the create took. The `sync` builds the item again, since `create --print` exits 0 even where its build failed, naming that only on stderr. On a copy whose line names the item, `sync` takes no `create` step and writes no file. The seat keeps the line in its own record and sends it in the queue or take-in record that hands the plan to its next session, which writes it into the plan's header as the Started moment states. Where it writes no such record, and on a plan that has landed, which no session edits, it sends the line to none and the header stays as it is. The seat runs each owed `move` or `comment` on that plan with `--item` from its kept line, and never closes an entry at the create. Where the copy's line already names an item or reads `none`, the seat sends nothing, and runs an owed `move` or `comment` by `--item` from the copy's line where that line names an item. On exit 3 the entry stays open and the next pass runs it again. On any other exit the entry stays open and the pass's report names it. For each plan that has landed and whose header names an item on its machine's DevOps board, or whose item the seat's own record holds, it runs `move --to landed`, with `--item` from the header, or from that record where the header names none. That move is the backstop that closes an item whose final move stayed owed. The seat runs it once for each plan, at the first pass that reads the pull request so, and notes that in its own records. Any run's owed result, and a run a failed read bars, is kept as any owed update is. A landed plan with no `Board Item:` line and no item or owed entry in the seat's record gets no item. On a machine with no Coordinator seat, an owed update and the landed move rest where they are until one is seated.

### CR010
- key: Read the acts the rule never reaches as a closed list: an item for a section, a task or a finding, a write to any item but the plan's own, a delete of an item, a change to an item's assignee or lane after its creation, a change to an item's area, iteration or priority, a file attached to an item other than the plan document and a marked plan's three pack files and the QA test guide of a plan marked `QA Review: yes`, a read of the DevOps board for any use but the script's own verbs, a write through a connector or an MCP tool, a write by a session whose machine has no DevOps board, and a write to a DevOps board other than its machine's.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:68
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3 2026-12-06, item 10, and the Intent's list of what done does not need; amended by `docs/archive/grimoire_board-item-lane-and-assignee_spec_v1.md` section 2 2026-12-10, item 2, on the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee; amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 5, and the one attachment `plugins/grimoire/scripts/board-item.js` makes; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 4 2026-12-11, item 4, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "attach that" and "attach that too", and the three labels that script's `attach` takes; amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 9, on the operator's yes recorded under that plan's Rulings, and the fourth label that script's `attach` takes; amended by `docs/archive/grimoire_board-item-placed-past-new_spec_v1.md` section 2 2026-12-18, item 3, on the operator's ask of 2026-12-18 that a new item go past the New state, where the board drops its lane.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 3
- reason: The operator asked for one item a plan keeps level, and nothing past it. Each member is a reach a session could take with the same access: smaller items, another's item, a delete, the fields the operator plans with, a read for its own use, a write outside the script, and a write to another organization, which the operator refused. The board grant repeats the list and adds two calls of its own (role ledger CR003), so the grant reaches no further than the rule. The assignee and the lane are barred only after creation, on the operator's ask of 2026-12-10 that items his machine creates land in a lane with an assignee: creation is the one moment no person has yet placed the item, so the script sets both then and never again, and an item a person moves or reassigns stays as they left it. Creation is the create call, the one placing update after it in the same run and that update's one lane-only resend (CR002), so the lane those calls set is no change after creation, and the list's item reads against that definition. The area, the iteration and the priority stay barred at every moment. The build attaches the plan document, so a teammate can read the plan from the item. A marked plan's finishing pass also attaches its three pack files, since the operator asked for a feature's video and documents on its item. The list bars any other file so no session posts a file from its machine to a board the whole team reads, and the script holds each pack file to its label's name and folder. A plan marked `QA Review: yes` also attaches its QA test guide, since the operator asked for a guide a tester finds on the item, and the script holds it to a `.md` name under the checkout's `.kit/scratch` and to that mark. Setting the item's tags is not a member: the build already writes them, and the guide's attach adds `QA` and removes none.
- passage: The rule never reaches any of these acts, and the list is closed:
- passage: - an item for a section, a task or a finding; - a write to any item but the plan's own; - a delete of an item; - a change to an item's assignee or lane after its creation; - a change to an item's area, iteration or priority; - a file attached to an item other than the plan document and a marked plan's three pack files and the QA test guide of a plan marked `QA Review: yes`; - a read of the DevOps board for any use but the script's own verbs; - a write through a connector or an MCP tool; - a write by a session whose machine has no DevOps board; - a write to a DevOps board other than its machine's.

### CV001
- key: Write each team note for the item's reader in the prose register, with no persona names, session ids or Chapter terms; give a section note the `Delivered:`, `Changed from the plan:` and `Concerns:` parts and the final note the `Delivered:`, `How to test:`, `Follow-up:`, `Steps:` and `Cost:` parts, with one line for each section opening with its number and a period, `none` where a part has nothing to report, and as the `Cost:` part the final Chapter's `Token cost:` text, copied from the first line `memq plan-cost` prints with no figure of the session's own; write it as a plain text file of at most 8,000 characters under `.kit/scratch/<plan-slug>/` and pass it with `--file` or `--notes` on the plan's path, since the script reads a note only inside the `.kit/scratch` folder of the checkout holding the plan, takes none by `--item`, refuses one lacking a part or a section's line, sets the section's step line above a section note, and writes no part of a note.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:27
- provenance: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 2, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "DevOps is about helping EVERYONE ELSE on the team track what's happening", and the note checks `plugins/grimoire/scripts/board-item.js` makes. Amended by `docs/archive/grimoire_token-cost-per-plan_spec_v1.md` section 3 2026-12-12, item 2, on the operator's ask of 2026-12-11 quoted in that plan's `## Intent`, "Can the total estimated api token cost per feature be logged?", which added the final note's `Cost:` part and the script's check for it.
- verdict: rewrite
- landed: `docs/archive/grimoire_token-cost-per-plan_spec_v1.md` section 3
- reason: The operator said "DevOps is about helping EVERYONE ELSE on the team track what's happening", and the notes are the one part of the item a session writes, so they are written for a reader who never saw the run: a persona's name, a session id or a Chapter's term tells that reader nothing. Fixed parts let a tester find what was delivered and how to test it in the same place on every item, and `none` says a part was weighed rather than forgotten. The script refuses a note that lacks a part, so a hurried session cannot drop the test steps. The note is a file under the plan's scratch folder because the script reads a note nowhere outside the checkout's `.kit/scratch`, which keeps a run from posting an arbitrary file from the machine to the board. A run by `--item` takes none because the Coordinator seat may hold no checkout whose scratch folder it could read, so an owed note stays the session's (CR008). The `Cost:` part answers the operator's ask, "Can the total estimated api token cost per feature be logged?", on the item a teammate reads. The session copies the cost text from `memq plan-cost` and writes no figure of its own, so the board item and the final Chapter's `Token cost:` line give one figure (DD001 under the finishing-work SKILL.md heading of the finishing-work ledger), and that text always holds words, a not-measured reason among them, so the part never reads `none`.
- passage: A session writes each note for the item's reader, in the prose register: plain words, no persona names, no session ids and no Chapter terms. That reader has not seen the plan's run, so a word only the fleet uses tells them nothing.
- passage: A section note holds three parts, each label opening a line: `Delivered:` what the section delivered, `Changed from the plan:` what changed from the plan, and `Concerns:` any concern. The final note holds five: `Delivered:` what the plan delivered, `How to test:` how a tester checks it, step by step, `Follow-up:` what follow-up is left, `Steps:` one line for each section, opening with the section's number and a period, and `Cost:` the cost text of the final Chapter's `Token cost:` line. A part with nothing to report reads `none`. The session copies the cost text from the first line `memq plan-cost` prints and writes no figure of its own, so the board and the Chapter give one figure. The script refuses a note that lacks a part or a section's line, and sets `Step <n> of <m>: <the section's title>` above a section note.
- passage: The session writes the note as a plain text file of at most 8,000 characters under the plan's scratch folder, `.kit/scratch/<plan-slug>/`, and passes it with `--file` or `--notes` on the plan's path. The script reads a note only inside the `.kit/scratch` folder of the checkout holding the plan, takes none by `--item`, and writes no part of a note.

### CV002
- key: Have the session that takes up a plan again after its pull request went back to draft, was closed unmerged with work left, or after the operator sent the plan back, run `move --to reopened --text <reason>` after its start walk and before its first section's commit, so the next ending closes the item again; a fix pushed to a pull request that stays ready reopens nothing and takes one `comment --file <path>` naming the change.
- class: rule
- source: plugins/grimoire/skills/curating-docs/references/board.md:42
- provenance: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 3 as Chapter 5's close pass amended it, on the operator's words of 2026-12-11 quoted in that plan's `## Intent`, "When a PR is opened and marked Ready, responsibility moved to me, so the work item can be closed", and the `reopened` word `plugins/grimoire/scripts/board-item.js` takes.
- verdict: keep
- landed: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5
- reason: A `ready` move closes the item (CR006), on the operator's words "When a PR is opened and marked Ready, responsibility moved to me, so the work item can be closed". Work can still come back to a plan after that, so the session that takes it up reopens the item, and a teammate reading the board sees the plan active again. The move carries a reason because a closed item that comes back gives the team no other word on why. It runs after the start walk because the walk's merge can be the session's first commit, and before the first section's commit so the item is active while the work is. A fix pushed to a pull request that stays ready leaves the responsibility with the operator, so it reopens nothing, and its comment tells the team what changed. The script moves only a closed item back to active and refuses the move by the plan's path on an abandoned plan, so a reopen never revives abandoned work.
- passage: - **Reopened.** The session that takes up a plan again after its pull request went back to draft, or was closed unmerged with work left, or after the operator sent the plan back, runs `move --to reopened --text <reason>` after its start walk and before its first section's commit, and the next ending closes the item again. A fix pushed to a pull request that stays ready reopens nothing and takes one `comment --file <path>` naming the change.
