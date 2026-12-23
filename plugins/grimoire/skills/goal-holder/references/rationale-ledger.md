# Rationale ledger: goal-holder

This file is the rationale ledger for the documents the `goal-holder` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, plan doc, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/goal-holder/SKILL.md

This document is the conduct of a goal persona, the worker-kind persona that holds one goal the operator gave it as its goal tree's root and sees it done through plans the architect persona writes and workers run. It owns the seat's conduct while it holds the goal, in seven passages: reading the root and its done statements, the design asks to the architect, the plan reports to the coordinator, the wait on their outcomes and the chase of a plan that sits, what it writes to memory, the turn budget, completing the root, and the acts it refuses. Its load class is `named-trigger`: the persona plugin's goal-holder priming names it at launch, and its description also pulls it in on a seeded root with done statements, a design ask, a returned plan, an outcome, a spent turn budget and a root whose statements all hold.

Written by `docs/archive/claude-kit_goal-persona_spec_v1.md` section 3 on 2026-10-26: whole document (the `C` entries below, whose passages are read at that section's tree). The plan's Approach, its second paragraph, states the conduct the skill owns, and its third and fourth paragraphs state the turn budget and the retire record the skill's Turn Budget and Completing the Goal passages read. C024 was written by `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 3 on 2026-11-11, and its passage is read at that section's tree. C010 was amended by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 on 2026-11-11, which has a pause name its releaser, and its passage is read at that section's tree. Its fix round 1 on the same day set C010's verdict to rewrite. C013 was rewritten by `docs/archive/claude-kit_quiet-records-open-no-turn_spec_v1.md` section 4 on 2026-11-13, which has a quiet record spend no turn, and its passage is read at that section's tree. C011 and C015 were rewritten by `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5 on 2026-11-15, which reads a plan that landed by a push as finished, and their passages are read at that section's tree. That section added BU001 under the plan's letter BU for the watch's reading of a closed pull request, inside the paragraph C009 quotes, whose passage is re-quoted as the two runs the insertion leaves. No line of the source moved. C012 was rewritten by `docs/plans/claude-kit_memory-earns-its-place_spec_v1.md` section 1 on 2026-11-15, which points the Memory passage at the memory-system skill's write bar, and its passage is read at that section's tree. C010 was amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 3 on 2026-12-13, which states again the pause and resume sentences that the cold-read cut of pull request 1743 removed, and its passage is read at that section's tree. The words change within line 28, so no line of the source moved. C013 was amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 4 on 2026-12-13, which states again the two turn-budget sentences that the cold-read cut of pull request 1743 removed, and its passage is read at that section's tree. The words change within line 38, so no line of the source moved. `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 on 2026-12-16 has the seat wait on a plan by a pause the plugin releases on the plan's pull request. It added DJ001 to DJ005 under the plan's letter DJ, retired C009 and C010 to them, split BU001 to the part it keeps with DJ005 holding the rest, and cut C013's clause on the quiet interval. Their passages are read at that section's tree. The words change within lines 26, 28 and 38, so no line of the source moved. That plan's finishing pass on 2026-12-16, on the plan author's ruling in record DEV-GRIMOIRE-a6c00f91-fa0a-4887-9312-f978e8df2818-5, added DJ006, which sends an answer saying neither to the operator as an ask, narrowed DJ005 to the close on landed or abandoned, and aligned BU001's reason. Its review rounds leave the step active, its note replaced, while the coordinator persona is asked, return a step blocked at its round cap before the operator's ask, and trim the passages C005 and C011 quote. Their passages are read at that pass's tree. The words change within lines 14, 28 and 30, so no line of the source moved. C009, C013, C015 and C017 were rewritten and C022 retired by `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md` section 3 on 2026-12-16, which has the closing report mark each statement's evidence `recorded` or `judged`, and their passages are read at that section's tree. That section added DK001 to DK004 under the plan's letter DK for the recorded exit code, the quoted detail, the judged evidence and the closing line's mark. C017's passage is re-quoted as the two runs DK004's clause leaves. The cut of C022's sentence removed the source's last line. C015 and C017 read lines 44 and 46 though their passages sat at 42 and 44, so their source lines are corrected to 42 and 44. C022 read line 54 though its passage sat at 50, so its source line is corrected to 50. That plan's finishing pass, in its fix round 1, rewrote DK001's passage so a line's `detail` must open with the check's name and ` exit`, which bounds the match at the name's end, and so `plan` is the entry's stored plan path. Its fix round 2 named that path as the returned plan's `docs/plans/` path, a path the seat holds from the plan the architect persona returns. The words change within line 42, so no line of the source moved. At the merge of the two plans, C009 takes the paused-entry plan's retirement to DJ001, and C013 keeps this plan's passage with both plans' landed lines. `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 on 2026-12-21 has the seat chase a plan that sits. It added DP001 to DP004 under the plan's letter DP for the chase, retired DJ004 to DP001, rewrote C013 in place to the Turn Budget passage as it now reads, aligned DJ002's reason with the 24 hour release that keeps the seat's note, and pointed DJ006's reason at DP001. The chase adds 10 lines after line 26, so every later line of the source moved down by 10, and no `source:` line of an earlier entry is re-pointed. DJ002 and DP001 were amended by `docs/archive/grimoire_pull-request-ready-wake_spec_v1.md` section 6 on 2026-12-22, which lets a pause also end on a ready pull request, and their passages are read at that section's tree. The words change within lines 26 and 28, so no line of the source moved. Amended by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 on 2026-12-22, under the plan's letter DS, which has the manager examine a goal's done statements: DS001 added for what the seat gives `goal_done` on the root and what each verdict does, C017 rewritten in place to its provenance, reason and first passage as they now read, and the reasons of C005, C015, DK002, DK003 and DK004 brought level with it. The words change within line 54, so no line of the source moved. Its fix round 1 on the same day rewrote DS001 in place to its key, reason and passage as they now read, with the calls after the first and the README's two parts. The words change within line 54, so no line of the source moved.

### C001
- key: Load this skill on the goal-holder priming, a root seeded from a roster entry, a design ask, a returned plan, an outcome, a spent turn budget or a root whose done statements all hold.
- class: mechanic
- source: plugins/grimoire/skills/goal-holder/SKILL.md:3
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26.
- verdict: keep
- reason: The priming's goal-holder branch in `plugins/personas/bin/supervise-holder.sh` names the skill at launch, and the other triggers are the moments the passages below govern, so a session meeting one of them loads the rule that answers it.
- passage: Use when this session's priming names this skill, or when a persona holds a root seeded from its roster entry. Triggers: the goal-holder priming at launch, a seeded root with done statements, a design ask to send to the architect persona, a plan the architect returns, an outcome to weigh against a done statement, a spent turn budget, and a root whose done statements all hold.

### C002
- key: Hold one goal, seeded as the goal tree's root from the roster entry, and see it done through plans other seats write and run.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:8
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's Intent, where the operator asks for a persona dedicated to one goal whose plans the architect writes. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: The plan's why chain keeps one goal per persona so each goal's context, budget and hold stay separate, and section 2 seeds the root at the first-launch branch, so the seat starts holding the goal rather than waiting for one.
- passage: A goal persona holds one goal and sees it done through plans other seats write and run.

### C003
- key: Reach the operator on the seat's own channel, or through the coordinator persona where no channel is attached.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:8
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Several passages below send the operator a question or the evidence, and a persona launched with no channel has no thread to post in, so the coordinator persona, whom every persona already reaches by `agentic_say`, is the route.
- passage: The seat reaches the operator on its own channel, or through the coordinator persona where no channel is attached.

### C004
- key: Read the tree with `goal_status` before any other act, at launch and after every restart.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:12
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach opens the conduct with reading the root and its done statements first. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: The goal's objective and done statements live on the root and in the goal context block, not in the priming, since the holder never reads `goal.json`, so every later act rests on this read.
- passage: Read the tree with `goal_status` before any other act, at launch and after every restart.

### C005
- key: Read each done statement as a check needing evidence, never rewrite it, and ask the operator about one that reads two ways before a design ask leans on it.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:14
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's Intent, where the done statements stay the persona's own judgement with evidence and no machine judge is added. Rewritten on 2026-12-12 by sections 5 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads. The manager's exam of the statements came later, by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 on 2026-12-22, which aligned the reason.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The completion passage (C015) rests on evidence the seat gathers before it asks for the manager's verdict (DS001), so it notes what would show each statement from the start. The statements are the operator's roster text, so a rewrite would move the goal's finish line without the operator, and an ambiguous one is settled before work is planned against a reading.
- passage: Read each done statement as a check, and note what evidence would show it. A statement is the roster's text, and the seat never rewrites it.

### C006
- key: Turn the goal into design asks for the architect persona, one per plan's worth of work, sent with `agentic_say` to the architect's name from the priming.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:18
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the seat turn the goal into design asks to the architect persona as records.
- verdict: keep
- reason: The architect is the seat that writes plans, and a goal persona writes none, so every change the goal needs starts as an ask. The priming's steer sentence splices the architect's name into its `agentic_say` clauses, so the seat reads the name there.
- passage: Turn the goal into design asks for the architect persona, one ask per piece of work one plan can carry. Send each ask with `agentic_say`, its `persona` argument set to the architect's name from the priming, or to the coordinator's where the priming names no architect.

### C007
- key: Name in each ask the goal, the repository, what done looks like for that piece and the done statement it moves, and leave the rest of the ask's path to the architect skill.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:20
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: The architect reads the record and nothing of the goal persona's context, so the record carries what the plan needs. What the architect does with an ask is the architect skill's, so the pointer keeps one owner for it.
- passage: The architect skill owns what happens to the ask.

### C008
- key: Report each plan the architect returns to the coordinator persona by `agentic_say`, naming its filename, pull request and goal, for the coordinator to order.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:24
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the seat report each returned plan to the coordinator for queueing. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: The coordinator orders plans against the fleet's other work, which the coordinator skill's Dispatch and Redirect Rule owns, so the seat hands the plan to that owner rather than ordering it.
- passage: Report each plan the architect returns to the coordinator persona by `agentic_say`, naming the plan's filename, its pull request and the goal it serves.

### C009
- key: Watch each plan's outcome on the controller tick, from its pull request's state and the goal tree, and send no record to a worker.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:26
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the seat watch outcomes and the tree. Amended in place by docs/archive/claude-kit_goal-persona_spec_v1.md finishing pass 2026-10-27, whose goal read found no runbook sends a goal persona an outcome record and whose design-stop ruling has the seat read outcomes itself. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut. Retired on 2026-12-16 by section 2 of `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md`, which moves the read of a plan's pull request from the seat's watch on each tick to the plugin's own read of a paused step's link.
- verdict: retire
- superseded-by: DJ001
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: The plugin reads a paused step's pull request on its own controller tick with no model call (`pullRequestReleaseStep` in `plugins/personas/hooks/controller-tick.ts`), so a seat that read it on each tick would spend a turn per read on what the plugin learns for free. DJ001 holds the wait in its place.
- reason: The plan's Out of Scope keeps the goal persona's cadence the controller tick, and no runbook sends it an outcome record, so the seat reads each plan's state where it lives, the pull request. A worker's queue is steered by the coordinator, so a record from the goal persona straight to a worker would be a second steer the coordinator never saw.
- passage: Watch each plan's outcome on the controller tick, from its pull request's state read with `gh pr view <number> --json state` and from the goal tree, since no record reports an outcome to the seat.

### C010
- key: Pause a step with `goal_edit` while its plan is out, naming the plan and giving the seat's own persona name as its `releasedBy`, and resume it with `goal_resume` in the turn that reads its plan's outcome.
- class: mechanic
- source: plugins/grimoire/skills/goal-holder/SKILL.md:28
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the `goal_edit` description in `plugins/personas/hooks/index.ts`, which reads "a pause is for stuck work that waits on someone". Amended in place by docs/archive/claude-kit_goal-persona_spec_v1.md finishing pass 2026-10-27, whose goal read found no runbook sends a goal persona an outcome record and whose design-stop ruling has the seat read outcomes itself. Rewritten by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 2026-11-11, where a pause names its releaser. Rewritten on 2026-12-12 by sections 5 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads. Restored on 2026-12-13 by section 3 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, which states again the pause and resume sentences that the cold-read cut of pull request 1743 removed while the kept sentence still speaks of a waiting step's cost. Retired on 2026-12-16 by section 2 of `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md`, which moves a paused step's return to pending from the seat's `goal_resume` to the plugin's release on the pull request's state, and lifts the bar on pausing a step whose next one waits on the same plan.
- verdict: retire
- superseded-by: DJ001
- superseded-by: DJ002
- superseded-by: DJ003
- landed: `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9; 4cb6e1bcd section 3
- reason: The plugin returns a step paused on its plan's pull request to pending when that pull request merges or closes (DJ002), so the seat makes no resume of its own. Each step that waits on the plan carries its own link and is paused the same way (DJ003), so no step stays active behind another that waits on the same plan. A paused step draws no nudge, so the skill states no cost for a waiting step.
- reason: An active step draws a nudge turn at each quiet interval, and `plugins/personas/hooks/turn-complete.ts`'s turn-budget comment counts a nudge among the turns spent, so a step left active while a plan is out spends the budget on waiting. The plugin refuses a pause with no `releasedBy`, and the releaser is the party whose act moves the entry (the plugin README's "Queued work stays pending"). The seat's own resume on reading the outcome is that act, so it names itself, and the coordinator's stall read (BK001 under the coordinator ledger) leaves the step to it.
- passage: Pausing a step with `goal_edit` while its plan is out lets the controller start the next pending step. So pause a step only where the next one does not wait on the same plan, name the plan in the reason, and give the seat's own persona name as its `releasedBy`. Resume a paused step with `goal_resume` in the turn that reads its plan's outcome. An active step waiting on a plan still spends a turn at each quiet interval.

### C011
- key: Close a step with `goal_done` once its plan merged, landed by a push or was abandoned, and leave a failed plan's step open with a new ask naming the failure.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:40
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26. The landing by a push is `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5, 2026-11-15, on the operator's words of 2026-11-11 and 2026-11-12 quoted in that plan's `## Intent`. Rewritten on 2026-12-12 by sections 5 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: 58cd6259a section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The root's completion gate needs every entry complete or abandoned (C016), so each step is closed as its plan settles. A failed plan has moved no statement, so its step stays open for the next ask. A plan that landed by a push, on the open ending of step 7 of the finishing-work skill, is finished as a merged one is, so its step closes as on a merge, and the coordinator persona's answer tells it from an abandoned plan (BU001).
- passage: Close a step with `goal_done` once its plan has merged, landed by a push or been abandoned, the note naming the plan and what it changed.

### C012
- key: Write to kit memory what the seat learns while holding the goal, each learning where it passes the memory-system skill's write bar.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:44
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the seat write what it learns to memory. Rewritten by `docs/plans/claude-kit_memory-earns-its-place_spec_v1.md` section 1 2026-11-15, whose sweep found this sentence inviting volume with no test. Rewritten on 2026-12-12 by section 5 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_memory-earns-its-place_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: A goal is long-lived and its persona's store and memory outlast its retirement, so what one goal taught reaches the next. Which learning earns a record, and how a record is written, are the memory-system skill's, so the passage points at its write bar in one clause and keeps its examples (BW001 under the memory-system ledger).
- passage: The memory-system skill owns how a record is written.

### C013
- key: Read the turns spent against the root's budget, where the next turn that would spend one after a release from a wait on a pull request or a record spends none, whatever opens it, a root already at its budget takes no free turn, one waited thing earns at most one free turn in 12 hours and none while one is still owed for it, so of several steps waiting on one plan's link only the first release each day is free, any other completed turn spends one, and a record marked quiet opens no turn and spends none.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:48
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's Approach, third paragraph, on the turn budget. Rewritten by `docs/archive/claude-kit_quiet-records-open-no-turn_spec_v1.md` section 4 2026-11-13. Rewritten on 2026-12-12 by sections 5 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads. Restored on 2026-12-13 by section 4 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, which states again the two turn-budget sentences that the cold-read cut of pull request 1743 removed, to the passage as it now reads. Narrowed on 2026-12-16 by section 3 of `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md`, which cut the clause setting the quiet mark apart from the quiet interval and the sentence pointing at the `agentic_say` description, for room for the check-result rule. Rewritten on 2026-12-21 by section 2 of `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md`, on the operator's words of 2026-12-20 quoted in that plan's `## Intent`, which has a turn that follows a release from a wait spend none and drops the sentence naming an early turn end as the seat's lever, to the passage as it now reads.
- verdict: rewrite
- landed: 2f6d3dc85 section 4
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- landed: af443b5cf section 3
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- reason: The plugin gives each release from a wait on a pull request or on a record one turn free of the budget, taken by the root's next turn that would spend one, whatever opens it (the plugin README's "The turn budget", built by that plan's section 1). A release from any other pause earns none, so the passage names those two waits. A root already at its budget takes none, so that turn counts and blocks the root, and a waited thing, a pull request link or a record id, earns no second free turn while one is owed and at most one in 12 hours, so a step paused again and again on a pull request already merged cannot run free. The bound is per waited thing, not per step (`FREE_TURN_GAP_MS`), so the passage says several steps on one link earn one free release a day, and no seat takes a wait for free. The passage states these bounds itself, since the goal persona's session cannot open the plugin README. The free turn still counts in the root's total, so the goal's whole cost stays on record. Every other completed turn counts against the budget. The sentence naming an early turn end as the seat's lever is dropped, since it led the seat to end each turn early and leave a plan that sits unchased, which the chase now asks it to act on (DP001). A quiet record opens no turn, so it spends none. The passage names the quiet mark with no gloss and no pointer, since the `agentic_say` description every session holds says when to mark a record, so the skill has room for the check-result rule (DK001).
- passage: The goal context block shows the turns spent against the root's budget. After a release from a wait on a pull request or a record, the next turn that would spend one spends none, whatever opens it. A root already at its budget takes no free turn, so that turn counts and blocks the root. One waited thing, such as a pull request link, earns at most one free turn in 12 hours, and none while one is still owed for it. So where several steps wait on one plan's link, only the first release each day is free, and the others spend turns. Any other completed turn spends one, a nudge and a record delivered as a prompt among them. A record its sender marked quiet opens no turn at its receiver and spends none there.

### C014
- key: Wait once the budget is spent, since the root's release is `goal_resume` in a turn the ask names and never a controller turn.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:40
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's Approach, third paragraph, which releases the budget with `goal_resume` in an operator- or coordinator-opened turn.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The block is the operator's stop on the goal's spend, and `goal_resume` lifts it only in a turn one of the named openers started, so a seat that kept working would spend turns the budget no longer grants.
- passage: When the budget is spent, the plugin blocks the root and opens an ask to the operator naming the count, and the seat waits. The ask names the turns that may release the root with `goal_resume`, and a turn the controller starts is not among them.

### C015
- key: Complete the root only when every done statement holds with checkable evidence.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:52
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the seat complete the root with `goal_done` only when every done statement holds with evidence named in the note. The landing by a push is `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5, 2026-11-15. Rewritten on 2026-12-16 by section 3 of `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md`, which names the third form as a command's exit code and leaves where the code was read to DK001 and DK003, to the passage as it now reads.
- verdict: rewrite
- landed: 58cd6259a section 5
- landed: af443b5cf section 3
- reason: The evidence is what lets the operator check the seat's call before it is made. The manager then examines the statements from one commit's files (DS001), which show it neither a merge nor a command's run, so the seat's evidence is the only account of those. The three forms named are ones a reader can open without the seat's context. A pull request that landed by a push is evidence as a merged one is, since the open ending of step 7 of the finishing-work skill lands a plan without a merge. A command's exit code is named by its form alone, since where the seat read the code decides its mark, `recorded` (DK001) or `judged` (DK003).
- passage: Complete the root only when every done statement holds with checkable evidence: a pull request merged or landed by a push, a file at a path, or a command's exit code.

### C016
- key: Treat `goal_done` naming the root as the one route to completing it, refused until every entry under it is complete or abandoned with at least one complete.
- class: mechanic
- source: plugins/grimoire/skills/goal-holder/SKILL.md:44
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's fifth Standing Brief Amendment, which holds a root carrying `doneWhen` from both automatic completions; the root branch of `goal_done` in `plugins/personas/hooks/tool-call.ts`, whose comment opens "The root completes by name on one admission".
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The plugin withholds the planner's zero-plan completion and the unplanned-root completion on a root carrying done statements, so the seat's own call is what completes it, and the tool's two descendant checks are the conditions the call must meet.
- passage: The plugin never completes a root carrying done statements on its own, so `goal_done` naming the root is the one route, and it refuses the root until every entry under it is complete or abandoned, with at least one complete.

### C017
- key: Call `goal_done` on the root only in a turn the operator, the coordinator persona or the architect persona's `[QUEUE]` record opened, which for the seat is the operator's answer to its evidence lines.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:54
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, at the main thread's adjudication of that section's first report; the deny text of `goal_done`'s root branch in `plugins/personas/hooks/tool-call.ts`, "the root closes only in a turn the operator, the coordinator persona or the architect persona's [QUEUE] record opened". Amended in place by docs/archive/claude-kit_goal-persona_spec_v1.md finishing pass 2026-10-27, whose goal read found no runbook sends a goal persona an outcome record and whose design-stop ruling has the seat read outcomes itself. Rewritten on 2026-12-12 by sections 5 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads. Rewritten on 2026-12-16 by section 3 of `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md`, which added DK004's clause inside the second sentence, so the passage is re-quoted as the two runs around it, and reworded "So once" to "Once" and "with the root's id" to "on the root". Amended on 2026-12-22 by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7, where the turn gates the call and the close comes later, on the manager's verdict (DS001).
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- landed: af443b5cf section 3
- landed: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7
- reason: The plan's Intent keeps every gate on turn origin, and the call that asks for the root's completion is one of them, so the passage states the gate on the call. The close itself comes on the verdict, in no turn of the seat's (DS001). No record reports an outcome to a goal persona, so the operator's answer to the seat's evidence lines is the turn it meets the gate in, which also tells the operator the evidence.
- passage: The plugin takes `goal_done` on the root only in a turn the operator, the coordinator persona or the architect persona's `[QUEUE]` record opened. Once every statement holds, send the operator one line per statement naming its evidence,
- passage: and call `goal_done` on the root in the turn the operator's answer opens.

### C018
- key: Take a statement that cannot be made to hold to the operator, and never complete the root around it.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:48
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The statements are the operator's finish line, so only the operator can change or drop one, and a root completed with one unmet would retire the persona under a goal lifetime with the goal undone.
- passage: A statement that cannot be made to hold goes to the operator, naming what blocks it. The seat never completes the root around it.

### C019
- key: Clone, edit, plan and run nothing in a repository.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:58
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach has the role text say the persona executes nothing in a repository itself.
- verdict: keep
- reason: Every change the goal needs reaches its repository through a plan the architect writes and a worker runs, which is where review happens, so a goal persona acting in a repository would land work nobody reviewed.
- passage: The seat clones, edits, plans and runs nothing in a repository.

### C020
- key: Never call `fleet_add` or `fleet_retire`.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:58
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26, whose Approach reserves both tools to the coordinator.
- verdict: keep
- reason: The roster is the coordinator's to change, and a goal persona's own retirement runs through the `[RETIRE]` record the plugin sends the coordinator, so the seat needs neither tool.
- passage: It never calls `fleet_add` or `fleet_retire`, which are the coordinator's.

### C021
- key: Never replace the root with `goal_create`.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:58
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26; the plan's Intent, where replacing a live goal stays a `goal_create` by the operator.
- verdict: keep
- reason: The root is the operator's roster text seeded once, and a replacement discards it along with its done statements and budget, which only the operator may do.
- passage: It never replaces its root with `goal_create`, since the root is the roster's text and a replacement discards it.

### C022
- key: Read the Worker seat's runbook in the peer-sessions skill's Roles bullet, and a delivery label's meaning in the priming.
- class: pointer
- source: plugins/grimoire/skills/goal-holder/SKILL.md:50
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 2026-10-26. Retired on 2026-12-16 by section 3 of `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md`, for room for the check-result rule.
- verdict: retire
- landed: af443b5cf section 3
- reason: room for the check-result rule (DK001). The role skill's ritual step 2, **Load the seat's runbook**, sends a seat with no runbook skill of its own to the peer-sessions Roles bullet, and the priming states what each delivery label carries itself, so the pointer restated two routes a goal persona already takes.
- reason: A goal persona is a worker-kind seat and its priming takes the Worker seat, so the worker runbook and the label meanings already have owners, and the pointer keeps this skill from restating them.
- passage: The Worker seat's runbook is the Roles bullet of the peer-sessions skill, and the priming states what each delivery label carries.

### C023
- key: Decline a record that queues a plan to the seat through `agentic_resolve`, and report it to the coordinator.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:58
- provenance: docs/archive/claude-kit_goal-persona_spec_v1.md section 3 fix round 1 2026-10-26.
- verdict: keep
- reason: The priming steer sentence a goal persona keeps tells a worker to add and start a queued plan, so the seat needs the specific case stated: a worker runs every plan, and the coordinator reroutes a plan queued to the wrong seat from the report.
- passage: A record that queues a plan to the seat, from the coordinator or the architect, is declined through `agentic_resolve` and reported to the coordinator, since a worker runs every plan.

### C024
- key: Send an ask for an act another seat performs to that seat, adding, retiring or restarting a persona to the coordinator, as the role skill's Authority Over Machine-Shared State section states the ask.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:8
- provenance: docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md section 3 2026-11-11; kaizen issue 1124 on the kit's repository.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 5
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A goal persona asked the operator on its own channel for a roster change and a worker's restart, and the coordinator, which performs the restart and takes the operator's word for it only where its own session hears it, asked him again on its thread, so one approval cost two answers. The roster field change in that incident stays the operator's own edit, as the coordinator skill's paragraph on `fleet_add` and `fleet_retire` states, so the passage names only the acts the coordinator performs. The seat that acts is the seat that asks, and the role skill's section owns what the ask names, so this passage points there and states no shape of its own. C003's route to the operator stands for every other question.
- passage: An ask for an act another seat performs is the exception. Adding, retiring or restarting a persona is the coordinator's act, so the seat asks the coordinator, as the role skill's Authority Over Machine-Shared State section states the ask, and the coordinator asks the operator on its own channel. The coordinator takes the operator's word for such an act only where its own session hears it, so a yes given on this seat's thread has to be given a second time. Where no coordinator is seated, that section sends the ask to the operator.

### BU001
- key: On each note reading `CLOSED`, ask the coordinator persona once whether the plan was abandoned or landed by a push, naming the plan and its pull request and asking for an answer not marked quiet.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:38
- provenance: `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5 2026-11-15, on the operator's words of 2026-11-11 and 2026-11-12 quoted in that plan's `## Intent`; the route through the coordinator persona is the architect persona's ruling of 2026-11-15 as that plan's author, record DEV-GRIMOIRE-c049e7e0-0b70-47ae-92f6-b21abc0a4f40-5, and the coordinator persona's answer is the same author's ruling in record DEV-GRIMOIRE-c049e7e0-0b70-47ae-92f6-b21abc0a4f40-6. Split on 2026-12-16 by section 2 of `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md`, which keeps the ask here, moves how the step waits for the answer to DJ005, and cuts the clause naming where step 7 runs its test.
- verdict: rewrite
- landed: 06ea3e45d section 5
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- reason: The open ending of step 7 of the finishing-work skill lands a plan by a fast-forward push and closes its pull request where the host has not marked it merged, so a CLOSED read alone cannot tell a finished plan from a dropped one. Step 7 owns the test that tells them apart (S209 in the finishing-work ledger), and it runs in a checkout, which this seat's Acts Refused keep it out of. The coordinator persona answers it, from the architect persona's word where it abandoned the plan and otherwise by running step 7's test itself (BU001 in the coordinator ledger). The goal persona may send a worker no record, so the coordinator is the one seat it can ask. The seat asks which of the two it was rather than whether the plan has not landed, so a pull request closed by mistake reads as neither and the step goes to the operator as an ask (DJ006). The ask goes once per `CLOSED` note, since the note that replaces it keeps a later turn from asking again (DJ005), and a pull request read closed after a later pause sets a new one. It asks for an answer not marked quiet, since a quiet record opens no turn at its receiver (C013) and the step waits on the turn that answer opens.
- passage: A note reading `CLOSED` does not say whether the plan was abandoned or landed by a push. Ask the coordinator persona once by `agentic_say` which it was, naming the plan's filename and its pull request and asking for an answer not marked quiet.

### DJ001
- key: Wait on each plan by pausing the step that waits on it with `goal_edit`, giving the plan's pull request link as `pullRequest`, the plan's name in the reason and the seat's own persona name as `releasedBy`.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:26
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 2026-12-16, on the operator's words of 2026-12-16 quoted in that plan's `## Intent`; the link and its release are that plan's section 1.
- verdict: keep
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- reason: A step left active while its plan is out draws a nudge, and every nudge spends a turn of the root's budget (C013). A paused step draws none, and the plugin reads the link's state on its own controller tick with no model call (`pullRequestReleaseStep` in `plugins/personas/hooks/controller-tick.ts`), so the wait spends no turn. The link takes the form the plugin holds a queued plan's link to (`QUEUE_PULL_REQUEST_LINK_FORM` in `plugins/personas/hooks/agent-state.ts`), since the seat holds no checkout and a bare number names no repository. The plugin refuses a pause with no `releasedBy`, whose value names the party whose act lets the entry move again (the plugin README's "Queued work stays pending"). The plugin's release is that act here and comes back to the seat's own session, so the seat names itself.
- passage: Wait on each plan by pausing the step that waits on it with `goal_edit`, giving the plan's pull request link as `pullRequest`, the plan's name in the reason and the seat's own persona name as `releasedBy`.

### DJ002
- key: Read the step's return to pending, on a merge, a close, 24 hours or a ready pull request the pause named, from the ending of the step's note, and at `READY` start the step, or pause it again with no `outcomes` where it needs the merge.
- class: mechanic
- source: plugins/grimoire/skills/goal-holder/SKILL.md:26
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 2026-12-16; the release that section 1 of the same plan built. Amended by `docs/archive/grimoire_pull-request-ready-wake_spec_v1.md` section 6 2026-12-22, which adds the ready end.
- verdict: keep
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- landed: `docs/archive/grimoire_pull-request-ready-wake_spec_v1.md` section 6
- reason: The release ends the entry's note with `pull request <link> read <state>`, the state being `MERGED`, `CLOSED`, `READY at <commit>` or `24 hours` (`releasePullRequestWaiter` in `plugins/personas/hooks/agent-state.ts`), and the turn that starts on the entry shows that note. A `MERGED` or `CLOSED` release replaces the note, and a `READY` or `24 hours` release keeps the seat's own part before its text, which is where the seat keeps its chase count (DP001). A `READY` release comes only where the pause gave `outcomes`, since a step that needs the merge must not start on a finished branch. Such a step pauses again with no `outcomes`, since the pull request is still ready and a pause that names `ready` would end at the manager's next read. The seat's next act turns on which of the four it was (C011, BU001, DP001), and the seat reads the pull request no other way, so the passage names each ending the note can carry.
- passage: Where the step needs only the worker finished and not the merge, the seat adds `outcomes` `["ready"]` to that pause; the plugin returns the step to pending when the pull request merges or closes, after 24 hours or, under that argument alone, once it is ready, with a note ending `read MERGED`, `read CLOSED`, `read READY at <commit>` or `read 24 hours`. At a `READY` note the seat starts that step, and pauses again, with no `outcomes`, a step that needs the merge.

### DJ003
- key: Pause any next step waiting on the same plan the same way.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:26
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 2026-12-16, which reverses C010's bar on pausing a step whose next one waits on the same plan.
- verdict: keep
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- reason: A pause lets the controller start the next pending step, and a next step that waits on the same plan would otherwise sit active and draw nudges. Each step that waits on the plan carries its own link, so the plugin returns each one when the pull request settles.
- passage: Pause any next step waiting on that plan the same way.

### DJ004
- key: After a note reading `24 hours`, pause the step again with the same link.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:26
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 2026-12-16; the 24-hour fallback that section 1 of the same plan built (`PULL_REQUEST_WAIT_FALLBACK_MS` in `plugins/personas/hooks/agent-state.ts`). Retired on 2026-12-21 by section 2 of `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md`, which replaces the bare pause again with the chase of a plan that sits.
- verdict: retire
- superseded-by: DP001
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- reason: A pause again with nothing else left a plan nobody started sitting with no seat asking why, so DP001 keeps the pause again and adds a count and a read of whether a worker started the plan, and DP002 to DP004 hold what the seat sends at each count.
- reason: The plugin returns a step 24 hours after its pause with no read, so a read that never answers strands no step. That note says nothing of the pull request's state, and the seat reads the state no other way, so it pauses again on the note alone. A pull request that settled meanwhile is read at once and releases the step again. The release deleted the link, so a new pause with the same link starts the wait again, and the plugin reads it at once since the read time is keyed on the pause.
- passage: After a note reading `24 hours`, pause the step again with the same link.

### DJ005
- key: Leave the step active until the answer, each waiting step's note replaced to say the coordinator persona was asked, and close each by its id with `goal_done` on landed or abandoned, whatever its state.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:38
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2 2026-12-16, which splits it from BU001. Amended by that plan's finishing pass 2026-12-16, on the plan author's ruling in record DEV-GRIMOIRE-a6c00f91-fa0a-4887-9312-f978e8df2818-5, which moves an answer saying neither to DJ006 and names the turn as the answer's. Amended again in its fifth review round, on the backstop consultant's ruling, and in its sixth and eighth.
- verdict: keep
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` section 2
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` finishing pass
- reason: `goal_edit`'s pause refuses a paused node (`goal_edit` in `plugins/personas/hooks/tool-call.ts`), so only a step left active can be paused for the operator at once on an answer saying neither (DJ006). An active step draws a nudge each quiet interval, and each nudged turn spends a turn of the root's budget (C013) and a round of the step's own (`completedRounds` in `plugins/personas/hooks/turn-complete.ts`). So a silent coordinator ends in a hold: the step blocks with `Max rounds reached` at its round cap, or a spent turn budget pauses it until the root's resume. A late answer still settles it, since `goal_done` by id closes a paused, pending or blocked step, and `goal_resume` by id returns a step blocked at its round cap (DJ006). `note` replaces the release's `CLOSED` note with no budget check, so a later turn, a restart or a compaction reads that the coordinator persona was asked and does not ask again. The answer not marked quiet opens a turn (BU001). `goal_done` with no id closes only the active leaf, so the close names the step's id. The release writes `read CLOSED` into each waiting step's note (`releasePullRequestWaiter` in `plugins/personas/hooks/agent-state.ts`), and a step left with it asks again.
- passage: In the same turn, replace the note of each step waiting on that plan with `goal_edit`'s `note`, saying the coordinator persona was asked, and leave the step active until the answer. Where the answer says landed or abandoned, close each such step by its id with `goal_done`, whatever its state.

### DJ006
- key: On a coordinator answer saying neither, note it where the turn budget blocks the root and act on it once the root resumes; return a step blocked at its round cap with `goal_resume` before each pause; file one ask to the operator, its `recommend` asking for the reopen before the answer, then pause each step waiting on the plan on that ask; on a refused ask, note the answer and ask in a later turn; on the operator's answer, close the ask where still open, then pause again with the link or close each by its id.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:38
- provenance: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` finishing pass 2026-12-16, on the plan author's ruling in record DEV-GRIMOIRE-a6c00f91-fa0a-4887-9312-f978e8df2818-5. Amended in that pass's fourth to eighth review rounds, the fifth and eighth on the backstop consultant's ruling.
- verdict: keep
- landed: `docs/archive/grimoire_paused-entry-wakes-on-pull-request_spec_v1.md` finishing pass
- reason: A step paused with no link and no ask is stranded with no record anyone reads: the 24-hour fallback reads only a linked pause (DP001), and the coordinator's lost-wait pass reads a pause against the ask its reason names (AZ001 under the coordinator ledger). A step paused again on its link instead spends a turn and a coordinator record each time the plugin reads the pull request still closed, and a fresh pause is read at the next controller tick, since the read time is keyed on the pause (DP001). A pull request closed by mistake needs a person either way, and the open ask is the one record both the coordinator's lost-wait pass and the operator's asks list read, so a goal entry paused on the operator names its ask's id (AZ001 under the operating-instructions ledger). The step is active when the answer arrives (DJ005), or blocked at its round cap, which the pause refuses and `goal_resume` by id returns to active in any turn of the seat's own (`resumeGoalNode` in `plugins/personas/hooks/agent-state.ts`). The ask comes first, so a refused `ask_open` leaves the step active rather than paused with no ask, and its note carries the answer to a later turn's ask. A pull request still closed at the new pause's first read returns the step with a `CLOSED` note and a second ask, hence the `recommend`. Where that second ask repeats the first, it is refused for ten minutes by default after the first closes (`openWorkerAsk` in `plugins/personas/hooks/ask-layer.ts`), and the refused-ask path takes it at a later nudge. Each step waiting on the plan pauses on the one ask, and its answered close releases every step tied to it. While the turn budget blocks the root, the pause of a step it paused and `goal_resume` on any entry but the root are refused, and `ask_open` is not, so the budget sentence comes first: an ask filed then would hold no step, and the note, which `note` sets with no budget check, carries the answer until the root resumes (`plugins/personas/hooks/tool-call.ts`). The ask's answered close by the owner's `ask_close`, or by an answer record on the coordinator's ground, which closes the ask itself, returns a step tied to it to pending, where the pause on a reopen takes it. A close on any other ground, the operator's `[PAUSE]` line or a yes the step awaits keeps it paused (`releaseAskWaiters` in `plugins/personas/hooks/agent-state.ts`).
- passage: Where the turn budget blocks the root when any other answer arrives, record it with `note` and act on it once the root resumes. Before each pause below, return a step blocked at its round cap with `goal_resume` by its id. On any other answer, file one ask with `ask_open`, not blocking, naming the pull request and its link, its `recommend` telling the operator to reopen the pull request before answering reopen, or to answer abandoned. Then pause each such step with no link, `operator` as `releasedBy` and the ask's id in the reason. Where `ask_open` is refused, record the answer with `note` and file the ask in a later turn, the step left active. On the operator's answer, close the ask with `ask_close` where it is still open, then pause each such step again with the link on a reopen, or close each by its id on an abandoned plan.

### DK001
- key: Mark an exit code `recorded` only where it is read from the newest `check-result` line in `~/.claude/kit-events.jsonl` or `kit-events.jsonl.old` whose `plan` is the returned plan's `docs/plans/` path and whose `detail` opens with the check's name and ` exit`, the name the plan's `Verify:` line or the worker's report gives.
- class: mechanic
- source: plugins/grimoire/skills/goal-holder/SKILL.md:52
- provenance: `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md` section 3 2026-12-16, on the operator's words of 2026-12-16 quoted in that plan's `## Intent`; the record's fields and the `.old` rotation are stated in `plugins/personas/README.md` under "The kit event stream", and the printed line in the opening comment of `plugins/grimoire/scripts/check-record.js`. Rewritten in that plan's finishing pass, fix round 1, which bounds the name match at the name's end and names the stored plan path, and in fix round 2, which names that path as the returned plan's `docs/plans/` path, to the passage as it now reads.
- verdict: keep
- landed: af443b5cf section 3
- landed: the finishing pass's fix rounds 1 to 3 of `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md`
- reason: The personas plugin writes a `check-result` line only where the shell line ends in `check-record.js` called in the recorder's shape, `--name` and `--code` with the shell's own status word, `$?` or `$LASTEXITCODE`, after a checked command of a form the hook accepts, and where the call's result holds a line of the recorder's form for that name, whoever printed it. So its code is the shell's status word as a script read it, not a model's reading of its own output, though where the recorder printed no line, a matching line the checked command printed itself can stand in for the recorder's. The plugin's writer renames a file over 1 MB to `kit-events.jsonl.old`, so a line can sit in either file. A line names its plan by the entry's stored `planPath`, the path the architect persona returned the plan under, and a check run again writes a later line, so the newest line for that plan and name is the current result. The detail is `<name> exit <code> <commit word>`, so a match on the name and ` exit` holds at the name's end, and a check named `gate` never takes a `gate-lint` line. A check is optional for each statement, by the operator's ruling in that plan's Intent, so the passage marks a code that has a line and requires none.
- passage: A code read from a `check-result` line in `~/.claude/kit-events.jsonl` or `kit-events.jsonl.old` beside it is `recorded`. Read the newest line whose `plan` is the returned plan's `docs/plans/` path and whose `detail` opens with `<check> exit`, `<check>` named in the plan's `Verify:` line or the worker's report.

### DK002
- key: Quote a recorded check's `detail` alone as its evidence.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:52
- provenance: `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md` section 3 2026-12-16.
- verdict: keep
- landed: af443b5cf section 3
- reason: The detail is `<name> exit <code> <commit word>`, a form the hook holds the line to, so quoting it whole and alone gives the operator the name, the code and the commit with no gloss from the seat. `docs/security-model.md`, in its paragraph that opens "The plugin also writes the kit's event stream", states that a session able to run a shell can forge a line, so the line guards against a misread and no more, and the operator's answer still opens the turn the seat asks for the root's close in (C017).
- passage: Quote that `detail` alone.

### DK003
- key: Mark every other piece of evidence `judged`, a command a worker or the coordinator reported among it.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:52
- provenance: `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md` section 3 2026-12-16, on the operator's ruling of 2026-12-16 quoted in that plan's `## Intent` that a check is optional for each done statement.
- verdict: keep
- landed: af443b5cf section 3
- reason: A reported exit code, a merged pull request or a file at a path is read by the seat or another seat, not printed by the recorder, so the mark tells the operator which evidence rests on a reading. Statements with no scripted check, such as fleet maintenance, stay completable on judged evidence, as the operator's ruling keeps them, though the goal closes unverified where the files do not settle them (DS001).
- passage: Other evidence is `judged`, a reported command among it.

### DK004
- key: Mark each statement's evidence `recorded` or `judged` in the line the seat sends the operator before the root closes.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:54
- provenance: `docs/archive/grimoire_check-results-in-event-stream_spec_v1.md` section 3 2026-12-16, whose `## Intent` has the goal persona's report tell the operator which evidence was recorded.
- verdict: keep
- landed: af443b5cf section 3
- reason: The operator's answer to these lines opens the turn the seat asks for the root's close in (C017), so the mark on each line is what lets the operator weigh a script's figure apart from a reading before answering.
- passage: marked `recorded` or `judged`,

### DP001
- key: At each note reading `24 hours`, add one to a count written first in the step's note with `goal_edit`'s `note`, the state named beside it and a few words of the coordinator persona's answer kept once it answers, the seat's words kept under 250 characters, or 230 less the link's length under `outcomes`, so the release text fits beside them in 300; where several steps wait on one plan, let the first in the tree's order keep the count and chase and the others pause again and send nothing; at each such note search `~/.claude/kit-events.jsonl` and `kit-events.jsonl.old` for whether a worker started the plan, from a `plan-started` line whose `plan` matches `docs/plans/` followed by the plan's filename, both cut to their first 120 characters, and whose `project` is not a persona's own folder, the seat's or another beside it in the same parent; act on the count, then pause the step on its link again.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:28
- provenance: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 2026-12-21, on the operator's words of 2026-12-20 quoted in that plan's `## Intent`; the 24 hour release that keeps the seat's note is the operator's yes of 2026-12-21, relayed by the architect seat (message 1584430913742311476) and recorded in that plan's Interim board 2. Amended by `docs/archive/grimoire_pull-request-ready-wake_spec_v1.md` section 6 2026-12-22, which adds the limit under `outcomes`.
- verdict: keep
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- landed: `docs/archive/grimoire_pull-request-ready-wake_spec_v1.md` section 6
- reason: The operator wants a goal persona to see a plan through, and a pause again with nothing else let a plan nobody started sit with no seat asking why. The count lives in the step's note because the seat holds no other store across turns, and the 24 hour release keeps the seat's part of the note before its own text and replaces an earlier release text there (`noteWithRelease` in `plugins/personas/hooks/agent-state.ts`). The note holds 300 code points (`OWNER_NOTE_MAX`), and where the seat's part leaves the release text too little room the release shortens its link, and where not one character of the link fits, a seat's part of 271 code points or more, it drops every release text and keeps the seat's part alone. The step still goes pending, but its note no longer reads `24 hours`, so the seat cannot tell that wake from any other and does not count that day. The release text without its link takes 29 code points with the `; ` before it, so a seat's part under 250 characters always leaves the link room, and the passage states that number in place of a bare ask to keep the note short. A `READY` release keeps its whole text, 68 code points and the link, and the `; ` before it, 2 more, and cuts the seat's part at its end, so the seat's part keeps 230 less the link's length. The count comes first, so the seat reads it before anything else in the note. The state is named beside the count because the count restarts once for a plan (DP003), and a seat that lost its context reads from the note alone whether it already restarted. The few words of the coordinator persona's answer ride in the note for the same reason, since the message to the operator two days later names that answer (DP002). The release comes once a day while the pull request stays open, so the count is in days. The count is kept per step and the bound of one record and one message is per plan (DP004), so where several steps wait on one plan only the first chases and the others send nothing. The events log names a plan by its `docs/plans/` path, and the seat knows the plan by the filename the architect returned, so the passage spells the path from that filename. The seat searches the event files at each `24 hours` note, since that note is the turn the chase acts in. It searches rather than reads them whole, since together they run near 2 MB, more than a whole read returns. The events log holds a `plan-started` line when a worker takes the plan, and the writer cuts the `plan` field at 120 characters and moves the file to `.old` once it passes 1 MB (the plugin README's "The kit event stream" and its row for `bin/kit-events-append.mjs`), so the seat searches both files and compares the line's `plan` with the plan's path cut the same way. A persona's own plan entry writes the line too: the architect persona adds a plan entry for each plan it writes, and that entry going active writes `plan-started` before any worker takes the plan. Read 2026-12-21 from the live events log, 82 of the 224 `plan-started` lines on the operator's machine carry the architect persona's folder, while a worker's line carries the repository folder it runs in, so a line counts as a start only where its `project` is not a persona's own folder. The seat takes its own folder's parent as the place persona folders sit. That layout is an assumption no kit text guarantees, and the passage names it as one. Where it fails, the coordinator persona's answer to the count 2 record is the check, since that seat compares the line with the worker's `workdir` (DP001 under the coordinator ledger). Where several steps wait on one plan, the first in the tree's order keeps the count, so the seat finds the same step at each note with no record of which one it chose. The pause again keeps what DJ004 held: the release deleted the link, a new pause with the same link starts the wait again, and the plugin reads it at the next controller tick since the read time is keyed on the pause.
- passage: A note reading `24 hours` means the plan sits, and the seat chases it. The release keeps the seat's own note before its text, so the seat keeps a count for the plan in the step's note, set with `goal_edit`'s `note`. The note opens with the count and names the state beside it, as in `count 2, not started` and `count 1, running`, so a seat that lost its context still knows whether the count has restarted. After the coordinator persona answers the record below, the note keeps a few words of that answer, so the message to the operator can name it. The seat keeps its own words under 250 characters, since the release text shares the note's 300 characters, and longer words can lose it and with it the day's count. Under `outcomes` the limit is 230 less the link's length, since a `READY` release cuts longer words. Where several steps wait on one plan, the first of them in the tree's order keeps the count and chases, and the others pause again and send nothing. The plan's path is `docs/plans/` followed by the filename the architect gave. At each `24 hours` note, the seat searches `~/.claude/kit-events.jsonl` and `kit-events.jsonl.old` beside it for a `plan-started` line naming the plan's path. It is a start line only where its `project` is no persona's folder: the seat's own, or one beside it in the same parent, as the architect persona's is. This reading assumes the fleet keeps its personas' folders side by side under one parent. Where a fleet does not, the coordinator persona's answer to the count 2 record is the check, since that seat compares the line with the worker's own folder. A line's `plan` holds the path cut to its first 120 characters, so the seat compares it with the plan's path cut the same way. Each `24 hours` note adds one to the count, so each count is a day, save the note that first shows the plan started. The seat acts on the count, then pauses the step on its link again:

### DP002
- key: For a plan not started, send nothing at counts 1 and 3 and past 4, send the coordinator persona one record not marked quiet at count 2 naming the plan's filename, its pull request and the days waited and asking its place in the order and what holds it, and tell the operator once in the seat's own thread at count 4.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:32
- provenance: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 2026-12-21, on the operator's words of 2026-12-20 quoted in that plan's `## Intent`; the ages are the architect seat's pick, recorded in that plan's Assumptions.
- verdict: keep
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- reason: The coordinator persona orders every worker's queue, so it is the one seat that can say why a plan has not started, and the seat may send no worker a record (BU001). The record is not marked quiet, since a quiet record opens no turn at its receiver (C013) and the answer must reach the seat. The seat may ask for a move up with its goal's reason, since the coordinator weighs ordering questions and the seat has no say over a worker (DP001 under the coordinator ledger). The operator hears once, two days after the coordinator was asked, of any plan still not started then, whatever the coordinator answered, a move up included, so a plan that sits past the coordinator's answer reaches him with that answer beside it. Later counts send nothing, so a plan that sits for weeks does not repeat its record or its message.
- passage: Not started, count 1, count 3 or any count past 4: send nothing.
- passage: Not started, count 2: send the coordinator persona one record by `agentic_say`, not marked quiet, naming the plan's filename, its pull request and the days it has waited. Ask the plan's place in the order and what holds it. The record may ask for the plan to be moved up, with the reason from the goal.
- passage: Not started, count 4: tell the operator once in the seat's own thread, naming the plan, the days and the coordinator's answer in one or two sentences, or that the coordinator gave none.

### DP003
- key: Set the count to 0 and the state to running once, at the first `24 hours` note whose read finds a start line or in the turn the coordinator's answer opens where that answer says a worker started the plan, so the next `24 hours` note is count 1 of the running state; then send the coordinator persona the record at count 3 of that state, naming the days since the plan started, the operator the message at count 5, and nothing at any other count.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:34
- provenance: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 2026-12-21; the ages are the architect seat's pick, recorded in that plan's Assumptions.
- verdict: keep
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- reason: A plan a worker runs on another machine writes its `plan-started` line to that machine's events log, which the seat cannot read, so the coordinator's answer that a worker started it counts as a start, and the reset falls in the turn that answer opens as well as at the `24 hours` note whose read finds the start line. The seat searches the event files only at those notes (DP001), so a start shows at the next note after the worker takes the plan. The plugin writes `plan-started` each time the plan's entry goes from pending to active (the plugin README's "The kit event stream"), so a plan returned to pending and started again writes a later line; the count restarts once and no later line restarts it, or a plan that goes back to pending daily would keep the chase at count 0. The running record names the days since the plan started, since that age is what the coordinator weighs for a plan a worker holds. A running plan earns a day longer at each step than a plan not started, since a run takes time a queue does not.
- passage: Started: at the first `24 hours` note whose read finds a start line, set the count to 0 and the state to running, so the next `24 hours` note is count 1 of the running state. Where the coordinator's answer says a worker started the plan, as for a plan run on another machine, do the same in the turn that answer opens. The count restarts once for a plan. A later `plan-started` line, written when the plan goes back to pending and starts again, restarts nothing.
- passage: Running, count 3: send the coordinator persona the record above, naming the days since the plan started. At count 5, send the operator the one message above. At any other count, send nothing.

### DP004
- key: Count the not-started and running states apart, send at most one record to the coordinator persona and one message to the operator for each plan in each state, and still queue nothing and send no worker a record.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:36
- provenance: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 2026-12-21, whose `## Intent` keeps the seat from any new right over a worker or a queue.
- verdict: keep
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- reason: A plan that starts and then sits again is a second thing to chase, so the running state takes its own counts, and the bound of one record and one message per state keeps the chase from flooding the coordinator or the operator. The operator approved the division of labor in which one seat writes plans and one seat orders workers (that plan's `## Intent`), so the chase gives the seat a voice and no right to queue or to direct a worker (C019, C023).
- passage: The two states are counted apart, so a plan chased while not started is chased again by the running counts once it starts and then sits. The seat sends at most one record to the coordinator persona and one message to the operator for each plan in each state. It still queues nothing and sends no worker a record.

### DS001
- key: Give `goal_done` on the root the repository's `repos.json` short name and the 40 lower-case characters of the pushed commit at which every statement holds, asking the coordinator persona for both where no report gives them; the root closes by itself on the manager's verdict, verified on `pass` and unverified on `inconclusive`, whose reason the next message to the operator gives; with no manager able to examine, the call closes the root at once, unverified, unless the newest ruling on the statements is a `fail`; after a `fail`, have a plan change the work and call again with the new pushed commit; after a `broken` or a claim ended with no verdict, call again with the same commit; meet what a refusal says it needs; and make each call in a turn opened as the first was.
- class: rule
- source: plugins/grimoire/skills/goal-holder/SKILL.md:54
- provenance: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 2026-12-22, on the operator's words of 2026-12-21 quoted in that plan's `## Intent`, that every goal gets a result from a manager; that plan's section 5 built the exam.
- verdict: keep
- landed: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7
- reason: The manager examines the statements from one commit of one repository, so the call names both, and the plugin refuses it without them where a manager can examine (`claimGoalExam` in `plugins/personas/hooks/proven-record.ts`). The plugin completes the root on its own controller tick once the record holds a `pass` or an `inconclusive` for that commit, so the seat makes no second call on either. The seat reads no repository, so it asks for a name or a commit no report gave it. The operator last heard that every statement holds, so the reason for an unverified close goes in the next message the seat sends him. A ruling is final for its commit, so a `fail` is answered by changed work at a new commit, and the seat changes no repository itself (C019), so that work goes through a plan. A `fail`, a `broken` and 25 hours with no verdict each end the claim and leave the root open (`done_claim_ended` in `plugins/personas/hooks/controller-tick.ts`), so only a new call closes it. A `broken` and an ended claim rule nothing, so the same commit is still open to an exam and the work needs no change. A refusal's own text names what the next call needs. The plugin admits every call on the root in one of three kinds of turn alone (`rootRefusal` in `plugins/personas/hooks/tool-call.ts`), the second as well as the first. The passage bounds the wait to a manager that can examine, since with none the call itself closes the root unverified. It is refused there where the judge's newest ruling on the statements is a `fail`, so a goal ruled false never closes because the manager stopped. A late heartbeat or a record that does not read refuses it too, and the README holds each case, so the passage points there.
- passage: Give it `repo`, the repository's short name in `~/.claude/proven-done/repos.json`, and `commit`, the 40 lower-case characters of the pushed commit where every statement holds. Where no report gives these, ask the coordinator persona. The root closes itself: verified on `pass`, unverified on `inconclusive`, whose reason you tell the operator next. With no examining manager, the call closes it, unverified, unless last ruled `fail`. On a `fail`, have a plan change the work and call with its new pushed commit. After a `broken` or no verdict, call with the same commit. A refusal says what it needs. Each call takes a turn opened as above. See the persona plugin's README, "A goal's close" and "A goal with no examiner".
