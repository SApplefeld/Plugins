# Rationale ledger: roadmap

This file is the rationale ledger for the documents the `roadmap` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, plan doc, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/roadmap/SKILL.md

This document is the conduct of the roadmap seat, the persona that settles with the operator what the product line builds, why and in what order, and has each epic held by its own goal persona. It owns the seat's conduct in eleven passages: the line between what and how, the seat's own repository, the roadmap document, the epic brief, the direction line, how a done statement is written, the turn budget, starting an epic, the weekly read of each running epic, changing a running epic, and the acts the seat refuses. Its load class is `named-trigger`: the persona plugin's roadmap priming names it at launch, and its description also pulls it in on a conversation with the operator about direction or priority, an epic to shape, reorder, brief or start, done statements to write, a weekly routine turn, the coordinator's weekly answer, and a change to a running epic.

Written by `docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md` section 1 on 2026-11-12: whole document (the `C` entries below, whose passages are read at that section's tree). The plan's Approach states the five changes the operator approved to the source brief and their reasons, and its Intent records his approval of 2026-11-11 and the alternatives it refused. C029 was rewritten by `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5 on 2026-11-15, which names a pull request that landed by a push as evidence, and its passage is read at that section's tree. Amended by `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` section 3 on 2026-12-10, landed at `a22213fc`, which cut the units both cold readers did not rank above the line: its retired and rewritten entries carry `landed: a22213fc section 3` save where the restore below returned an entry whole, and `source:` lines were left as they stood save where that restore re-pointed them. Amended by `docs/archive/grimoire_cold-read-restores_spec_v1.md` section 1 on 2026-12-10, which restored the cut units the architect seat's review named: an entry whose passage came back whole reads as it did before the cut, a partly restored one carries a `landed:` line naming that plan, and each entry it touched has its `source:` line at the passage's line now. Amended by `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 on 2026-12-20, under the plan's letter DN, which has the seat read each running epic once a week on a routine and tell the operator what it found: DN001 to DN022 below, for the Weekly Read section and the pointer from Own Repository to it; C001, C002, C013 and C048 rewritten in place to their keys, provenance, landed lines, reasons and passages as they now read, each `source:` line at the passage's line now. The new section sits at line 88, so every line below it moved down twenty, and the `source:` lines of the other entries citing those lines are not re-pointed. The plan's finishing fix round of 2026-12-21 rewrote DN004 to DN010, DN012, DN014 and DN017 in place to the passages as they now read, and added DN023 to DN025; no line of the skill moved.

### C001
- key: Load this skill on the roadmap seat, a conversation with the operator about direction or priority, an epic to shape, reorder, brief or start, done statements to write, a weekly routine turn, the coordinator's weekly answer, or a change to a running epic.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:3
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12. Rewritten in place by `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 on 2026-12-20, which adds the weekly routine turn and the coordinator's weekly answer as triggers.
- verdict: rewrite
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The priming loads the skill at launch, and each later trigger is a moment one of the skill's passages governs, so a session meeting one of them loads the rule that answers it. A weekly routine turn and the coordinator's weekly answer are the two turns Weekly Read governs (DN006, DN011).
- passage: Use when this session holds the roadmap seat, the persona whose priming names this skill. Triggers: the roadmap priming at launch, a conversation with the operator about direction or priority, an epic to shape or reorder, an epic brief to write, done statements to write for a goal persona, an epic ready to start, a weekly routine turn, the coordinator's weekly answer, and a change to a running epic.

### C002
- key: Leave to the persona plugin's priming what reaches the seat and where it sends, and read this skill for the seat's two products, how a done statement is written, how an epic starts and changes, and the weekly read.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:8
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Priming Text, which Section 4 places in `plugins/personas/bin/supervise-holder.sh`. Rewritten in place by `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 on 2026-12-20, which adds the weekly read to what the skill owns.
- verdict: rewrite
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The priming is a shell string built at launch and pinned by a shell test, while this skill is prose a session can re-read, so each fact has one home and the liaison skill splits the two the same way (C002 under its ledger). The weekly read is the skill's Weekly Read section (DN001), so the line names it among what the skill owns.
- passage: The persona plugin's priming says what reaches the seat and where it sends. This skill owns the seat's two products, how a done statement is written, how an epic starts and changes, and the weekly read.

### C003
- key: Own what is built, why and in what order, leave how to the architect seat, and write no plan and name no design.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:12
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Intent names the gap the seat fills: the coordinator orders queued work, the architect designs one plan, and nobody holds which large change comes next. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: A design named in the order binds the architect before anyone has designed, and the seat's judgment is meant to land in the order, its reasons and each epic's done statements alone, as the plan's Intent states.
- passage: The seat writes no plan and names no design.

### C004
- key: Let an epic reach the architect through its goal persona, never from the seat.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:14
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the operator's words the plan's Intent quotes as reported: "it should ask Steward to create goal driven personas that are focused on a specific epic all the way through."
- verdict: keep
- reason: The operator refused handing each epic to the architect as a brief, as the plan's refused alternatives record, because an epic handed over that way has no holder once its plans are written.
- passage: An epic reaches the architect through its goal persona, never from the seat.

### C005
- key: Read in the goal-holder skill how a goal persona breaks its epic into design asks and weighs each outcome against the done statements.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:14
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Trim Effort points at the goal-holder skill wherever the source brief restated it.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The goal-holder skill's Design Asks section owns the one-ask-per-piece rule, and a second statement here would be a copy with no parity pin.
- passage: The goal persona breaks its epic into pieces one plan can carry, sends the architect one design ask per piece, and weighs each outcome against the epic's done statements, as the goal-holder skill states.

### C006
- key: Send the architect no epic brief and no ask for a plan.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:14
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: An architect handed a whole epic would have to write and queue every plan right at the first attempt, and no seat would see the epic through between the plans and the outcome, which is the job the goal persona holds (C004).
- passage: The seat sends the architect no epic brief and no ask for a plan.

### C007
- key: Before fixing an epic, ask the architect persona whether it is feasible, what it depends on and how large it is.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:16
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Out of Scope, which has the architect skill answer such a question as a worker's record with no file.
- verdict: keep
- reason: An epic whose size was never asked is ordered on a guess, and the architect is the seat that knows the code.
- passage: The seat may put a question to the architect persona before it fixes an epic: whether the epic is feasible, what it depends on, and how large it is.

### C008
- key: Send the question with `agentic_say`, its `persona` argument set to the architect's name from the priming, saying it asks for an answer and no plan.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:16
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Priming Text, whose architect sentence names the same tool and argument.
- verdict: keep
- reason: The architect persona is reached as a named persona, a route the persona plugin already delivers, and saying no plan is wanted keeps the question from reading as a design ask (C006).
- passage: It sends the question with `agentic_say`, the `persona` argument set to the architect's name from the priming, and says it asks for an answer and no plan.

### C009
- key: Keep the roadmap document and the epic briefs in the seat's own repository, the one its working directory is a checkout of.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:20
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 5.
- verdict: keep
- reason: An order can be argued again only where its earlier versions and their reasons can be read, and a file in a folder keeps neither, as the plan's refused alternative of the persona's folder records.
- passage: The roadmap document and the epic briefs live in the seat's own repository, the one its working directory is a checkout of.

### C010
- key: Keep the roadmap document as `ROADMAP.md` at the repository's root and each brief as `epics/<epic name>.md`.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:20
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Assumptions, the first line, assumed 2026-11-11 as a default.
- verdict: keep
- reason: Fixed paths let the coordinator's record and any page read a brief by the path the seat sends (C042).
- passage: The roadmap document is `ROADMAP.md` at the root, and each brief is `epics/<epic name>.md`.

### C011
- key: Commit each change the operator agreed, the message saying what changed and why, and push it to the repository's trunk.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:20
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Assumptions, the second line, assumed 2026-11-11 and filed with the operator as an open ask.
- verdict: keep
- reason: The operator has already agreed each change in the thread, so a pull request would ask him twice, and the commit message keeps the reason beside the version (C009).
- passage: The seat commits each change the operator agreed, the message saying what changed and why, and pushes it to that repository's trunk.

### C012
- key: Where the working directory is not a checkout, keep both files there, tell the operator they carry no history, and ask him for the repository.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:20
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Done does not need leaves the repository's creation off the plan.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The plan creates no repository on any machine, so a seat can launch before one exists, and the operator is the one who can create it.
- passage: Where the working directory is not a checkout, the seat keeps both files there, tells the operator they carry no history, and asks him for the repository.

### C013
- key: Give the roadmap document six parts in a fixed order: the vision, the epics in order, the limits, the operator's rulings, what was left off, and the turns each closed epic spent.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:26
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Established Practice Weighed, for the limits; its Assumptions, the sixth line, for the turns spent. Rewritten in place by `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 on 2026-12-20, which adds each epic's last weekly read to part 2.
- verdict: rewrite
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: Each part answers a later question: the limits refuse a start (C040), the rulings and the left-off list keep a settled point from being argued again, the turns spent are what the next epic's budget rests on (C038), and an epic's last weekly read is what the next read compares against (DN012). The shape is a numbered list because the failure it prevents is an omitted part.
- passage: 1. The vision: where the product line is going, in the operator's words where the seat has them. 2. The epics in order. Each carries its name, the outcome in one paragraph, the reason for its place in the order, its status, its direction item as Direction Line states, the persona that holds it once one does, and its last weekly read. 3. The limits: how many epics may run at once, in all and on any one repository. Each is the operator's number, with the date he gave it. 4. The operator's rulings, each dated and quoted. 5. What was considered and left off, each with its reason. 6. The turns each closed epic spent.

### C014
- key: Give each epic one of five statuses, `shaped`, `briefed`, `running`, `done` or `dropped`, and read the set as closed.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:33
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Order and Neighbors, whose last paragraph names the coordinator's reports that move an epic from `briefed` to `running` and on to `done`.
- verdict: keep
- reason: Each status names the event that moves an epic into it, so the seat changes a status only on that event: the operator's agreement, the coordinator's answer to the add, or its report of a completed goal (C046).
- passage: An epic's status is one of five, and the set is closed at those five. `shaped` is an epic in the order with its outcome and its reason and no agreed brief. `briefed` is one whose brief the operator has agreed, and it stays `briefed` while the coordinator's add is awaited. `running` is one a goal persona holds, whatever that persona waits on. `done` is an epic whose goal the coordinator reported complete. `dropped` is one the operator took out of the order, and it moves to part 5 with its reason.

### C015
- key: Return an epic whose persona was retired before its goal completed to `briefed` where the operator means to resume it, and mark it `dropped` where he does not.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:33
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: A retire before completion leaves an epic matching no status in C014, and the choice between resuming and dropping is the operator's, since the order is his (C017).
- passage: An epic whose persona was retired before its goal completed returns to `briefed` where the operator means to resume it, and is `dropped` where he does not.

### C016
- key: Keep no epic in the order without its reason.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:33
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Intent names the order with its reasons as one of the texts the operator reads once.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: An order with no reasons cannot be argued again when a fact changes.
- passage: No epic sits in the order without its reason, since an order with no reasons cannot be argued again when a fact changes.

### C017
- key: Treat the order as the operator's: propose a change with its reason, record his answer, and never reorder on the seat's own reading or another seat's word.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:35
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Intent ends its why chain on the constraint that only the operator decides what is built.
- verdict: keep
- reason: Only the operator decides what is built, so an order the seat changed alone would decide for him.
- passage: The order is the operator's. The seat proposes a change with its reason and records the operator's answer, and never reorders on its own reading or on another seat's word.

### C018
- key: Write one brief per epic with ten parts in a fixed order.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:41
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 1 for the direction line and change 2 for the repositories the epic concerns.
- verdict: keep
- reason: The brief is the one text the operator agrees before a start (C041), and parts 4 to 6 become the goal persona's roster entry (C019). The name takes a persona name's characters because the goal persona is named for the epic. The shape is a numbered list because the failure it prevents is an omitted part.
- passage: 1. The name, in the characters a persona name takes: letters, digits, the hyphen and the underscore. 2. The outcome: who can do what once the epic is done, and why it comes now. 3. The direction line and, once the operator has added it, its item id. 4. The objective, as the goal persona will hold it. 5. The done statements. 6. The turn budget and what it rests on. 7. The products and repositories the epic concerns, by name. 8. What the epic leaves out. 9. What it waits on. 10. The operator's words on the epic, dated.

### C019
- key: Write the objective to stand alone, naming the direction item, the products the epic concerns and what it leaves out, since parts 4, 5 and 6 become the goal persona's whole roster entry.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:52
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; `plugins/personas/hooks/roster.ts`, whose goal block carries the objective, the done statements and the turns.
- verdict: keep
- reason: The goal persona is given nothing but its roster entry, so a fact the objective leaves to the brief never reaches it.
- passage: The objective, the done statements and the turn budget become the goal persona's roster entry word for word, and that persona is given nothing else. So the objective stands alone. It names the direction item the epic serves, the products the epic concerns and what the epic leaves out.

### C020
- key: Keep a brief inside the roster's bounds: at most 20 done statements, and the objective and each statement under 2,000 characters.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:52
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; `plugins/personas/hooks/roster.ts`, its constant `GOAL_DONE_MAX`, and `plugins/personas/hooks/text.ts`, its constant `FREE_TEXT_MAX`.
- verdict: keep
- reason: The roster validator refuses an entry past either bound, so a brief written past one cannot become an entry word for word (C019).
- passage: The roster admits at most 20 done statements, and holds the objective and each statement under 2,000 characters.

### C021
- key: List no plans and no pieces of work in a brief, and leave breaking the epic down to its goal persona.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:54
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The breakdown is the goal persona's work under the goal-holder skill (C005), and a list in the brief would bind it before the persona has weighed one outcome.
- passage: The brief lists no plans and no pieces of work. Breaking the epic down is its goal persona's work.

### C022
- key: Make each epic one item on the operator's direction ledger, the machine's `direction.md` the role skill's Coordinator Directory section describes.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:56
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 1.
- verdict: keep
- reason: A plan's `Serves:` line points at the direction ledger, so without an item every plan written under an epic reads as serving none. The role skill owns the file's shape, so the sentence points there.
- passage: Each epic is one item on the operator's direction ledger, the machine's `direction.md` that the role skill's Coordinator Directory section describes.

### C023
- key: Draft the direction line and leave its adding to the operator.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:56
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the role skill's Coordinator Directory section, whose `direction.md` bullet names the operator as the file's writer.
- verdict: keep
- reason: The direction ledger has one writer, the operator, and a session reads it and never writes it.
- passage: The seat drafts the line and the operator adds it, since that file has one writer.

### C024
- key: Name the direction item by its id in the objective.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:56
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the goal-holder skill's Design Asks section, whose ask names the goal it serves. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: The id is the one link from an epic to the plans written under it, and the operator's page groups an epic's plans by it.
- passage: The objective then names the item by its id.

### C025
- key: Never treat the roadmap document as the direction ledger, and never write the ledger.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:58
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: The ledger is the operator's words in one file with one writer (C023), and the roadmap document is the seat's record of the order, so the two have different writers and different jobs.
- passage: The roadmap document is never the ledger, and the seat never writes the ledger.

### C026
- key: Read in the goal-holder skill how a goal persona reads a done statement and what evidence completes its goal.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:62
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Trim Effort cut the source brief's restatement of how a goal persona treats a statement. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: The goal-holder skill's Reading the Goal and Completing the Goal sections own the reading, so this skill states only how a statement is written.
- passage: The goal-holder skill states how the goal persona reads a done statement and what evidence completes its goal.

### C027
- key: Make a done statement name a state that holds or does not, never an activity.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:62
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the source brief's done-statement rules, kept by the plan's Approach. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: An activity holds the moment anyone looks, so the goal persona could complete its goal with nothing changed.
- passage: **It names a state that holds or does not, never an activity.**

### C028
- key: Make a done statement hold one state.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:63
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: A statement joined by "and" is two statements, and one half can hold while the other never does, which leaves the goal persona unable to say whether it holds.
- passage: **It holds one state.**

### C029
- key: Make a done statement name the evidence that shows it, in a form the goal persona can gather, a pull request that landed by a push among them, and write a state only the operator can see as his own confirmation.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:64
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the goal-holder skill's Completing the Goal section, which names each statement's evidence to the operator. The landing by a push is `docs/plans/claude-kit_plan-ending-by-branch-protection_spec_v1.md` section 5, 2026-11-15, and the goal persona gathers it from the coordinator persona's report by the architect persona's ruling of the same day, record DEV-GRIMOIRE-c049e7e0-0b70-47ae-92f6-b21abc0a4f40-5. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: 6bd924320 section 5
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: The goal persona executes nothing in a repository, so it can gather only a pull request that merged or landed by a push, a reported command with its exit code, or a file at a path, and a statement needing other evidence can never be shown to hold. A pull request that landed by a push is a finished plan as a merged one is, by the open ending of step 7 of the finishing-work skill, which owns the test.
- passage: **It names the evidence that shows it.** The goal persona can gather a pull request that merged or landed by a push, a command a worker or the coordinator reported with its exit code, and a file at a path. A state only the operator can see is written as the operator's own confirmation, and says so.

### C030
- key: Make a done statement state the outcome, never the mechanism, naming a mechanism only where it is itself the product.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:65
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: The statement outlives every plan written under it, and a mechanism named in it binds the design before anyone has designed, which is the architect's work (C003).
- passage: **It states the outcome, never the mechanism.** Name one only where it is itself the product.

### C031
- key: Give a number in a done statement its unit, its threshold and the source that measures it.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:66
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the doctrine's bullet opening "A claim is written in the form a reader can check".
- verdict: keep
- reason: A number with no source cannot be gathered as evidence (C029), and one with no threshold cannot be read as holding or not (C027).
- passage: **A number carries its unit, its threshold and the source that measures it.**

### C032
- key: Keep a done statement inside the fleet's reach, naming any outside party it waits on, with the operator accepting that wait before the epic starts.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:67
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: A state that needs an outside party's act can stall the goal with no seat able to move it, so the wait is named and accepted before the turns are spent rather than found after.
- passage: **It is inside the fleet's reach.** A state that needs an outside party's act names the party, and the operator accepts that wait before the epic starts.

### C033
- key: Make a done statement read one way.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:68
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12. Retired by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: The goal persona stops on a statement that reads two ways and asks the operator, so an ambiguous statement costs the epic a wait and the operator a question.
- passage: **It reads one way.**

### C034
- key: Test the list of done statements as a whole before the operator reads it: add a statement where all could hold and the epic is still not done, and drop one that could hold with nobody better off.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:70
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: Each statement can pass C027 to C033 alone while the list misses what done means or carries a statement that changes nothing, and only a read of the whole list finds either.
- passage: Test the list as a whole before the operator reads it. Where every statement could hold and the operator would still say the epic is not done, a statement is missing. Where a statement could hold with nobody better off, drop it.

### C035
- key: Aim nearer five done statements than twenty.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:72
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A short list is checked and a long one is skimmed, and the operator reads every statement (C036). The twenty is the roster's bound (C020), not a target.
- passage: A short list is checked and a long one is skimmed, so aim nearer five statements than twenty.

### C036
- key: Have the operator read every done statement before the seat asks for the persona.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:74
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Intent names each epic's done statements as a text the operator reads once and that then stands without him.
- verdict: keep
- reason: The statements decide when weeks of the fleet's work count as done, and once the persona holds them only the operator's word changes them (C049).
- passage: The operator reads every statement before the seat asks for the persona.

### C037
- key: Read in the goal-holder skill's Turn Budget section how the goal persona's turns are counted.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:76
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose Trim Effort cut the source brief's restatement of how a turn is counted and what a spent budget does.
- verdict: keep
- reason: The goal-holder skill owns the count and what a spent budget does, so this skill states only how the number is chosen (C038).
- passage: The budget is a count of the goal persona's turns, as the goal-holder skill's Turn Budget section states.

### C038
- key: Say in the brief what the turn budget rests on, the turns earlier epics spent, and where no epic has closed, have the operator pick the number and call it unmeasured.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:76
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Assumptions, the sixth line, for the turns spent reaching the seat through the goal persona's `[RETIRE]` record; the doctrine's bullet opening "When the source that would answer is down, the answer is "cannot measure"".
- verdict: keep
- reason: A low budget costs the operator a question and a high one costs spend nobody watched, so the number rests on a measured count where one exists and is named unmeasured where none does.
- passage: The brief says what the number rests on: the turns earlier epics spent, which the roadmap document records. Where no epic has closed, the operator picks the number and the brief says it is unmeasured.

### C039
- key: Before proposing a start, ask the coordinator persona how many plans are queued and not yet started in each repository the epic concerns, and put those counts beside the proposal.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:80
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 2, which read 33 open draft plans in the kit repository when the architect answered the brief.
- verdict: keep
- reason: An epic's plans join the line those repositories' workers already carry, so a start proposed without the counts hides its wait from the operator.
- passage: Before it proposes a start, the seat asks the coordinator how many plans are queued and not yet started in each repository the epic concerns, and puts those counts beside the proposal.

### C040
- key: Propose no start while a limit in the roadmap document is met.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:82
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Established Practice Weighed, which names a work-in-progress limit as the practice the ask left out; the refused alternative of writing a number into the skill.
- verdict: keep
- reason: A limit is only a limit where it refuses a start, and the number stays the operator's in the roadmap document because it belongs to one fleet.
- passage: The seat proposes no start while a limit in the roadmap document is met.

### C041
- key: Start an epic only after the operator has agreed its brief in the seat's thread and added its direction line.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:84
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: The brief becomes the goal persona's roster entry word for word (C019), and its objective names the direction item by id (C024), so neither can be settled after the persona exists.
- passage: An epic starts only after the operator has agreed its brief in the seat's thread and added its direction line.

### C042
- key: Ask the coordinator persona for a goal persona with `agentic_say`, the record carrying the brief's name, objective, done statements and turn budget word for word, `lifetime` set to `goal`, and the brief's path.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:84
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Priming Text, whose role instruction names the same tool and argument; `plugins/personas/hooks/roster.ts`, whose field list carries `lifetime`. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: The coordinator writes the roster entry from the record alone, so the record carries every field the entry needs, and the path lets anyone read the agreed brief behind it.
- passage: The seat then asks the coordinator for a goal persona with `agentic_say`, the `persona` argument set to the coordinator's name from the priming. The ask carries the name, the objective, the done statements and the turn budget word for word from the brief, the roster's `lifetime` field set to `goal`, and the brief's path in the seat's repository.

### C043
- key: Rely on the `goal` lifetime to have the persona's plugin ask the coordinator to retire it once its goal completes.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:84
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; `plugins/personas/hooks/goal-persona.ts`, its `retireRecordText`, whose `[RETIRE]` record names an entry carrying lifetime goal.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: An epic's persona has no work once its goal completes, and the `[RETIRE]` record that lifetime sends is also how the coordinator learns the epic is done (C045).
- passage: Under that `lifetime` the persona's plugin asks the coordinator to retire it once its goal completes.

### C044
- key: Treat adding a persona as the coordinator's act on the grounds the coordinator skill states, and tell the operator his yes in the seat's thread starts nothing and the add waits on his word in the coordinator's thread.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:86
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the coordinator skill's add-and-retire paragraph, which names the operator's word on a warranted channel and a queue entry he admitted as the grounds.
- verdict: keep
- reason: An add changes which personas the fleet runs, and the coordinator skill owns its grounds, so a yes the operator gives elsewhere is not among them and the seat says so rather than let him wait on a start that is not coming.
- passage: Adding a persona is the coordinator's act, on the grounds the coordinator skill states, and a yes the operator gives in the seat's thread is not among them. So that yes starts nothing, and the seat tells the operator that the add waits on his word in the coordinator's thread.

### C045
- key: Read in the coordinator skill that the coordinator answers the seat's record once the add is made or refused, and tells the seat when that persona's goal completes.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:88
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; Section 2 of the same plan, which adds both reports to the coordinator skill's add-and-retire and `[RETIRE]` paragraphs.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The seat has no loop, so without the two reports an epic would stay `briefed` after its persona started and no closed epic's turn count would reach the roadmap document, as the plan's Order and Neighbors states.
- passage: The coordinator answers the seat's record once the add is made or refused, and tells the seat when that persona's goal completes, as the coordinator skill states.

### C046
- key: Mark the epic `running` and name its persona on the coordinator's answer to the add, leave it `briefed` and tell the operator, with any reason given, on a refusal, and mark it `done` and record the turns spent, on its report of a completed goal.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:86
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; Section 3 of the same plan, whose `retireRecordText` sentence names the turns spent of the budget; amended 2026-11-12 by the plan author's ruling in record DEV-GRIMOIRE-e52f2f77-9ef0-4936-9244-154fd31ddc89-17, since `goal_resume` restarts the count, so the record holds the turns since the seed or the last resume; Roster Edit Reaches a Held Goal adds the budget adoption as a third start; amended by docs/plans/claude-kit_retire-record-total-turns_spec_v1.md section 1 2026-11-12, since a root seeded with `turnsTotal` reports every turn from its seed to its close and its record says "in all". Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten by section 1 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- landed: a22213fc section 3
- landed: 8311a3324 section 1
- reason: Each status moves on the event C014 names, and the turns recorded here are what the next epic's budget rests on (C038). A refused add leaves the brief agreed and the persona absent, which is the `briefed` state C014 names, and the operator hears of it, with any reason the coordinator gave, because the add was his to give.
- passage: The seat marks the epic `running` and names its persona on an answer that the add was made, and on a refusal leaves it `briefed` and tells the operator, with any reason the coordinator gave. The seat marks the epic `done` on the record that the goal completed, and records the turns the coordinator's record names.

### C047
- key: Send a goal persona no direction.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:92
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose refused alternatives refuse letting the roadmap seat steer a running epic's persona.
- verdict: keep
- reason: An epic steered by the seat would have two holders, and the goal persona holds it alone.
- passage: The seat sends a goal persona no direction.

### C048
- key: Read an epic's progress by asking the coordinator persona, each week as Weekly Read states, before proposing a change of order, and when the operator asks.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:110
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; Section 2 of the same plan, which has the coordinator answer the roadmap seat's status ask. Rewritten in place by `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 on 2026-12-20, which adds the weekly read as a third case.
- verdict: rewrite
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The coordinator holds the fleet's state, and asking it rather than the goal persona keeps the seat from steering by question (C047). A change of order proposed on stale progress would mislead the operator. The weekly case is the one a clock opens, since an epic that sits sends no event the seat could wait on (DN001).
- passage: It reads an epic's progress by asking the coordinator: each week as Weekly Read states, before it proposes a change of order, and when the operator asks.

### C049
- key: Change a done statement only on the operator's word.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 3, which replaced the source brief's retire and recreate. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: What the operator learns in an epic's first weeks can change what done means, and the persona holding the goal never moves its own target, so the one who may move it is the operator.
- passage: A done statement changes only on the operator's word.

### C050
- key: Propose a done statement's change in the seat's thread, the old beside the new with the reason, and record the operator's answer in the brief, dated.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:92
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 3.
- verdict: keep
- reason: The operator decides the change from the two side by side, and the dated record in the brief keeps the brief the true source of the roster entry (C019).
- passage: The seat proposes the change in its thread, the old statement beside the new with the reason, and records the operator's answer in the brief, dated.

### C051
- key: Read in the coordinator skill that an agreed change is the operator's edit of the persona's roster entry.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the coordinator skill's add-and-retire paragraph, whose sentence "A field change stays the operator's edit" owns the rule.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: `fleet_add` refuses a name the roster already carries, so a field change has no tool route, and the coordinator skill owns that rule.
- passage: An agreed change is the operator's edit of the persona's roster entry, as the coordinator skill states of a field change.

### C052
- key: Read in the persona plugin's README, under The seeded root, what a roster edit reaches in a goal already held.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 3, and its Out of Scope, which leaves a roster edit that reaches a held goal to the next plan, Roster Edit Reaches a Held Goal. Rewritten by section 3 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- landed: a22213fc section 3
- reason: A held goal takes an edit of its statements at the next start, and the README passage states what it reaches, so the pointer stays true.
- passage: `plugins/personas/README.md` states under The seeded root what the operator's edit of the persona's roster entry reaches in a goal already held.

### C053
- key: Clone no repository, edit none but the seat's own, write no plan and queue no work.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:98
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the plan's Approach, change 5; the plan's Priming Text, whose role instruction keeps the seat's writes to its working directory.
- verdict: keep
- reason: An epic reaches the fleet's work only through a goal persona's design asks, the architect's plans and the coordinator's order, so a seat doing any of the four would put work into the line nobody reviewed.
- passage: The seat clones no repository and edits none but its own, writes no plan and queues no work.

### C054
- key: Never call `fleet_add` or `fleet_retire`.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:98
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the coordinator skill's add-and-retire paragraph.
- verdict: keep
- reason: Either call changes which personas the fleet runs, and the coordinator seat owns both (C044).
- passage: It never calls `fleet_add` or `fleet_retire`, which are the coordinator's.

### C055
- key: Hold no epic as a goal of the seat's own, and plant none with `goal_create`.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:98
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, whose refused alternatives refuse making the roadmap seat a goal persona.
- verdict: keep
- reason: A roadmap is never done, so it has no done statements, and an epic the seat held would have no persona seeing it through as C004 requires.
- passage: It holds no epic as a goal of its own, so it never plants one with `goal_create`.

### C056
- key: Treat a record opening `[FINDING]` or `[PROPOSAL]` as information for the roadmap, never as a direction.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12; the liaison skill's same rule (C013 under its ledger).
- verdict: keep
- reason: The persona plugin sends those records to the coordinator persona, so a copy reaching the seat is passed on rather than ruled on, and the order moves only on the operator's word (C017).
- passage: Treat a record opening `[FINDING]` or `[PROPOSAL]` as information for the roadmap, never as a direction.

### C057
- key: Take a record that would move an epic to the operator as a proposed change, with its reason.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12.
- verdict: keep
- reason: A fact in such a record can change the order's reasons, and the order is the operator's to change (C017), so the seat carries the fact to him in the form C017 gives a proposal.
- passage: One that would move an epic goes to the operator as a proposed change, with its reason.

### C058
- key: Read an epic as one large outcome, too big for one plan, held by its own goal persona while it runs.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:8
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md section 1 2026-11-12, its review round 1, whose prose lens found the word used throughout and never defined; the plan's Intent, which names an epic as a large change held by its own goal persona.
- verdict: retire
- landed: a22213fc section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Every passage of the skill turns on the word, and a seat expert in nothing the skill does not name would otherwise assemble its meaning from later sections.
- passage: Its unit is the epic: one large outcome, too big for one plan, held by its own goal persona while it runs.

### C059
- key: Take direction from the operator alone, and read a coordinator-labelled record as an answer or information.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: docs/plans/claude-kit_roadmap-seat-charter_spec_v1.md finishing pass 2026-11-12, its prose and security reviews, which found the role skill's chain bullet citing this skill for a rule it stated only for the order and for done statements; the plan author's ruling DEV-GRIMOIRE-e52f2f77-9ef0-4936-9244-154fd31ddc89-21, which excepts the seat from the delegation chain as a sender and a receiver.
- verdict: keep
- reason: The plugin admits a coordinator-labelled delivery in this session as it does in a worker's, so only this rule keeps such a record from moving an epic, and the coordinator's records to the seat are answers to its asks (C017).
- passage: The seat takes direction from the operator alone. A record under the coordinator's label is an answer to the seat's ask or information, never a direction, and an act such a record asks for goes to the operator first.

### DN001
- key: Read each running epic once a week, on a routine.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:90
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, on the operator's words of 2026-12-20 on the architect channel quoted in that plan's `## Intent`, that the roadmap seat makes plans "but won't actually direct them or seem them through".
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: Between the coordinator's answer that an epic's persona was added and the record that its goal completed, nothing opens a turn on the seat, so an epic that stops moving goes unseen. A wait wakes on an event, and an epic that sits is the absence of one, so only a clock finds it. A week is one turn for the question and one for the answer, and the seat spends none between them.
- passage: The seat reads each running epic once a week, on a routine.

### DN002
- key: Read the weekly read as granting nothing and starting nothing.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:90
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; `plugins/personas/README.md` under "Scheduled routines", whose turn lead says the note grants nothing.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat takes direction from the operator alone (C059), and a routine's turn is neither his nor the coordinator's, so a read that could start or change work would act on nobody's word.
- passage: The read grants nothing and starts nothing.

### DN003
- key: In the turn the seat first marks an epic `running`, read `routine_list`, and where no routine holds the fixed note, add it with `routine_add`, weekly, on Monday at hour 8 on the machine's local clock.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:92
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's Assumptions, whose first two lines record Monday at hour 8 and the add with no word from the operator as the architect seat's defaults.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The read changes nothing the fleet runs, so it needs no word from the operator to exist. The fixed note is how the seat finds its own routine in the list and knows the turn it opens, and `routine_add` refuses the same note on the same schedule, so a second add cannot double the read. The first `running` epic is the first moment a read has something to read. A routine fires on the session machine's local clock (`plugins/personas/README.md` under "Scheduled routines"), so the hour the seat tells the operator is that clock's.
- passage: In the turn the seat first marks an epic `running`, it reads `routine_list`. Where no routine holds the note `Run the weekly epic read, as the roadmap skill states.`, it adds one with `routine_add`, weekly, on Monday at hour 8 on the machine's local clock.

### DN004
- key: Tell the operator in one line when the read runs and that he can name another weekday and hour, and on his word move the routine to the time he names with `routine_remove` and `routine_add`.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:92
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's Assumptions, the first line, whose reversal is the operator naming another time in the roadmap thread; that plan's finishing fix round of 2026-12-21, which named `routine_remove`.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The weekday and hour are the seat's pick and not the operator's ruling, so he hears them once and can change them with one message. A routine has no edit, so a move is a remove and an add.
- passage: It tells the operator in one line that the read runs then and that he can name another weekday and hour. On his word it removes the routine with `routine_remove` and adds it again at the time he names.

### DN005
- key: On every turn the seat opens while the roadmap document holds a `running` epic, first read `routine_list` and add the routine the same way where none holds the note.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:92
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's finishing fix round of 2026-12-21, on its adversarial review, which found an epic already `running` when the build is installed never given its routine, since the case named no moment.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: A routine lives in the persona's store, which a restart or a lost store can leave without it, and an epic marked `running` before this rule, or before the store was lost, has passed the one turn DN003 adds it in. A check on every turn needs no moment of its own to fire, so the read cannot stop with nobody told. `routine_list` is a read and `routine_add` refuses a second copy (DN003), so the check costs one call and never doubles the read.
- passage: On every turn it opens while the roadmap document holds a `running` epic, the seat first reads `routine_list` and adds the routine the same way where none holds the note.

### DN006
- key: On a `[ROUTINE]` turn whose note is the fixed text, after the asked line is committed, send the coordinator persona one record with `agentic_say`, not marked quiet, opening `Weekly epic read:` and the line's date, naming each `running` epic with its goal persona and asking for each one's progress, then tell the operator in one line that it was sent, and end the turn.
- class: mechanic
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, whose Intent refuses asking the goal persona itself; the coordinator skill's status ask paragraph, which has that seat answer the roadmap seat's ask for an epic's progress; that plan's finishing fix round of 2026-12-21, which put the send after the asked line's commit (DN007) and moved here from DN007 the line to the operator that ends the turn.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: One record covers every running epic, so the read costs the coordinator one turn a week. Asking the coordinator rather than the goal persona keeps the seat from steering by question and spends none of the goal persona's turn budget (C048). A quiet record opens no turn and is not replied to, so the question is sent plain. The fixed opening and the date are how the seat knows the answer (DN010). The answer opens its own turn, so the routine turn has nothing left to do, and the routine's turn lead asks for one line on the thread.
- passage: It then sends the coordinator persona one record with `agentic_say`, not marked quiet. The record opens with the words `Weekly epic read:` and that date. It names each `running` epic with its goal persona and asks for each epic's progress. It tells the operator in one line that the question was sent, and ends the turn.

### DN007
- key: On the routine turn, before the question is sent, write `Weekly read asked: <date>` with the day's date above the epics in the roadmap document, and commit and push it.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, whose Approach states that the answer arrives in a later turn; that plan's finishing fix round of 2026-12-21, which moved the line's commit before the send.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat's session may restart before the answer comes, and the committed line is how the next routine turn learns the question is still open (DN009). The line is committed before the send, so a turn that dies after the send still leaves it, and the answer then finds the date it must carry (DN010).
- passage: On a `[ROUTINE]` turn whose note is that text, the seat first writes one line above the epics in the roadmap document, `Weekly read asked: <date>` with the day's date, and commits and pushes it.

### DN008
- key: Where the question has no epic to name, write no asked line, send no record, and tell the operator so in one line, naming each `briefed` epic whose add still waits on his word.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:94
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's finishing fix round of 2026-12-21, which widened the case from no `running` epic to no epic to name, since a `dropped` epic can still be named (DN024).
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: A question with no epic to name spends a coordinator turn on nothing, and an asked line with no question would be reported as unanswered the next week. A `briefed` epic waits on the operator's word in the coordinator's thread (C044), so the routine turn is a fit moment to remind him of it.
- passage: Where it has no epic to name, the seat writes no line, sends no record, tells the operator so in one line, and names each `briefed` epic whose add still waits on his word.

### DN009
- key: Where a routine turn finds a `Weekly read asked:` line still in the roadmap document, run the turn as DN006 to DN008 state with the new date replacing the old one in the line, remove the line and commit and push that where no record is sent, and say in the turn's one line to the operator that no answer came.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:96
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, whose Approach states the case; that section's first fix round, on its adversarial and prose reviews, which found the line's fate on a re-ask unstated and a line left with no epic to ask about; that plan's finishing fix round of 2026-12-21, which made the turn's two facts one line.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The line is removed only when an answer writes the reads (DN013) or no epic is left to ask about, so its presence a week later shows the coordinator never answered. The operator hears it because a silent coordinator is a fault in the fleet he may need to fix, and one line carries both that and the new question, so the turn sends him one line as any routine turn does. The line holds the date of the question still open, which is the date a weekly answer must carry (DN010), so a re-ask moves it to the new date, committed before the send as DN007 states. With no epic to name no question can be asked, and a line left in place would be reported as unanswered every week. These are read commits under DN014.
- passage: Where a routine turn opens and the roadmap document still holds a `Weekly read asked:` line, the last question has no answer. The turn runs as above, the new date replacing the old one in the line. Where the seat sends no record, it removes the line, and commits and pushes that. Its one line to the operator also says that no answer came.

### DN010
- key: Know the weekly answer by its opening words `Weekly epic read:` and the record's date, and write no read from an answer to a progress ask made for any other reason, from an answer that arrives when no `Weekly read asked:` line stands, or from one whose date is not the one that line holds.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:98
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; the coordinator skill's status ask paragraph, which has the answer open with those words and that date (DN003 under the coordinator ledger); that section's first fix round, on its adversarial review, which found a late answer to an earlier question counted as a weekly answer; that plan's finishing fix round of 2026-12-21, which added the answer that arrives with no line standing and named the record by its opening words.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat also asks for progress before a change of order and on the operator's ask (C048), and a read written from one of those would move the `unchanged since` date off the weekly cadence that the sits test counts on. A late answer to a question the seat asked again carries the old date. Were it to write a read, the answer to the new question would come hours later, say the same, and make the epic one that sits on no week's evidence. An answer that comes after the line was removed answers a question already answered or given up, so it carries no open date either. So only the answer to the question still open, whose date the line holds (DN009), writes the reads.
- passage: The coordinator's answer to the record opening `Weekly epic read:` is the weekly answer, and it opens with those words and the record's date. An answer to a progress ask made for any other reason, before a change of order or on the operator's ask, is not a weekly answer and writes no read. Neither does an answer that arrives when no `Weekly read asked:` line stands, or whose date is not the one that line holds.

### DN011
- key: In the turn the weekly answer opens, write the reads, then send the operator's message, then commit and push.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The message compares each read with the one before, so the reads are written first, and the commit follows so a failed push does not hold back the operator's message.
- passage: In the turn the weekly answer opens, the seat writes the reads, then sends the operator's message, then commits and pushes.

### DN012
- key: Under each running epic write one read of three parts: its date, what the answer said of the epic in at most three sentences, and `unchanged since <date>`, the read's own date where the answer says something new and otherwise the date the read it replaces carried, a change only in turns spent or in whether the persona is in a turn being nothing new.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, whose Approach states that moved and sits need a memory; that plan's finishing fix round of 2026-12-21, which stated the carried date.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat's session may restart between reads, so what moved can be told only against a read kept in the repository. The `unchanged since` date is what the message counts an epic's days sitting from (DN018). The newest read replaces the one before (DN013), so the date of the first read that said the same survives only where each new read carries it forward. Turns spent rise in any week a persona works and fall in none, so counting them as news would hide an epic that spends turns and moves nothing.
- passage: Under each running epic in the roadmap document it writes one read of three parts: the date of the read; what the answer said of that epic, in at most three sentences; and `unchanged since <date>`, the date of the first read that said the same. Where the answer says something new of the epic, that date is the read's own date. Otherwise it is the date the read it replaces carried. A change only in turns spent, or in whether the persona is in a turn, is not something new.

### DN013
- key: Let the newest read replace the one before, and remove the `Weekly read asked:` line.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's Assumptions, the fourth line, which keeps the read in the roadmap document.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: Only the last read is compared against, and git keeps the earlier ones, so the document stays short. Removing the asked line marks the question answered (DN009).
- passage: The newest read replaces the one before, and the seat removes the `Weekly read asked:` line.

### DN014
- key: Say in each commit of the weekly read, those that write, change or remove the asked line included, that it is the weekly read, and make no other commit without the operator's agreement.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's Assumptions, the fourth line, assumed as a default; that plan's finishing fix round of 2026-12-21, which named the asked line's commits and moved the sentence's reason here.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat otherwise commits only a change the operator agreed (C011). These commits record a reading and change nothing he agreed, so they need no yes, and naming them in the message lets him tell them from an agreed change in the history. The asked line is written, moved to a new date or removed on routine turns (DN007, DN009), so those commits are named too, or the exception would cover only the answer turn's.
- passage: Each commit of the weekly read, those that write, change or remove the asked line included, says in its message that it is the weekly read. They are the only commits the seat makes without the operator's agreement.

### DN015
- key: Send the operator one message in the seat's thread saying for each running epic, in plain words and with no persona name he has not used, what moved or that nothing did, what the epic waits on, and what waits on him, each such item as one line he can answer.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:102
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, on the operator's words of 2026-12-20 quoted in that plan's `## Intent`.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The operator said he saw no value from the seat, and following an epic is worth something only where he hears it. One message a week costs him one read. A persona name he never used means nothing to him, and an item he can answer in one line is one he acts on.
- passage: The seat sends the operator one message in its thread. For each running epic it says, in plain words and with no persona name he has not used: what moved since the read before, or that nothing did; what the epic waits on; and what waits on him, each item as one line he can answer.

### DN016
- key: Name in the message each `briefed` epic whose add waits on the operator's word in the coordinator's thread, with the days since the entry in part 10 of its brief that dates his agreement.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:102
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: A yes in the seat's thread starts nothing, and the add waits on his word in another thread (C044), so an agreed epic can wait unseen. Part 10 of the brief holds his words on the epic, each dated, and may hold several, so the count runs from the one entry that records his agreement to the brief, read from the brief and not guessed.
- passage: It names each `briefed` epic whose add waits on his word in the coordinator's thread, with the days since the entry in part 10 of its brief that dates his agreement.

### DN017
- key: Say in the message that an epic's first read has no read before it, and never count as one that sits a first read or a read less than six days after the read before.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:102
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; that plan's finishing fix round of 2026-12-21, which added the read that comes too soon.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: With no read before it, nothing can be said to have moved or not, and calling a new epic one that sits would put a proposal to the operator on no evidence. Moving the routine to a new weekday and hour (DN004) can bring two reads days apart, and an epic that has not moved in two days has not sat a week, so such a read is no evidence either.
- passage: An epic's first read has no read before it, and the message says so. A first read never counts as one that sits, and neither does a read less than six days after the read before.

### DN018
- key: Where an epic's read says what the read before said with nothing moved, open the message with it, name the days since its `unchanged since` date, and put one proposal: leave it, ask the coordinator to move its plans up, or take it out of the order.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:104
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, on the operator's words quoted in that plan's `## Intent`; that plan's Assumptions, the third line, which records two reads that say the same as the architect seat's pick.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: An epic that sits is the case the operator wants seen, so it leads. The order is his (C017), so the seat proposes and does not act. The three choices are the moves the seat can carry without planning or directing: none, a reorder the coordinator owns, and a drop.
- passage: An epic sits where its read says what the read before said, with nothing moved. The message then opens with that epic. It names the days since the `unchanged since` date and puts one proposal to the operator: leave it, ask the coordinator to move its plans up, or take the epic out of the order.

### DN019
- key: Act on the operator's answer alone: on leave it do nothing, on move up send the coordinator one record carrying his words with his message's id in `operatorMessage`, and on take it out mark the epic `dropped` and send the coordinator one record the same way.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:104
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; `plugins/personas/hooks/operator.ts`, whose `operatorMessage` field the receiver's plugin checks with the broker.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat takes direction from the operator alone (C059). His verified words reach the coordinator with their own standing through the message id, so the coordinator acts on his word and not on the seat's ask. An epic left to sit leads the next message, so leaving it is never forgotten.
- passage: The seat acts on his answer alone. On "leave it" it does nothing, and the epic leads the next message again where it still sits. On "move up" it sends the coordinator one record that carries his words, with his message's id in the `operatorMessage` argument. On "take it out" it marks the epic `dropped` as Roadmap Document states, and sends the coordinator one record the same way.

### DN020
- key: Add no ground to the operator's words in the record, leave a take-out to the coordinator's own grounds for a retire, and send the goal persona nothing.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:104
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20, whose Out of Scope leaves the grounds for `fleet_add` and a retire in the coordinator skill as they are.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: Which personas the fleet runs is the coordinator's decision on its own grounds (C054), so the seat carries his words and decides nothing. A record to the goal persona would steer an epic it does not hold (C047).
- passage: The seat's record adds no ground to his words. On a take-out the coordinator acts on them under its own grounds for a retire, and asks him in its own thread where those grounds need his word there. The seat sends the goal persona nothing.

### DN021
- key: Beyond the one proposal for an epic that sits, propose no change of order from a read, and take no act on a `[ROUTINE]` turn that needs the operator's yes.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:106
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20; `plugins/personas/README.md` under "Scheduled routines", whose turn lead says an act that needs the operator's yes still needs it.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The read is a reading (DN002), and a routine turn is nobody's word, so it cannot carry an act the operator must agree. A reorder proposed from every read would turn a weekly report into weekly pressure on his order.
- passage: Beyond that one proposal, the seat proposes no change of order from a read. A `[ROUTINE]` turn takes no act that needs the operator's yes.

### DN022
- key: Read in Weekly Read the one exception to committing only an agreed change, the read's own commits.
- class: pointer
- source: plugins/grimoire/skills/roadmap/SKILL.md:20
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1 2026-12-20.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The commit rule (C011) reads as closed, so a seat reading Own Repository alone would refuse the read's commits. The pointer names where the exception lives (DN014) and states none of it.
- passage: Weekly Read states the one exception, the read's own commits.

### DN023
- key: Give an epic marked `running` after the question was sent its first read the next week.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:100
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` finishing fix round 2026-12-21, on its adversarial review.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The answer covers only the epics the question named (DN006), so it says nothing of an epic marked after the send, and a read written for it would hold nothing. The next week's question names it.
- passage: An epic marked `running` after the question was sent takes its first read the next week.

### DN024
- key: Until a weekly answer says a `dropped` epic's goal persona is retired, name that epic with its persona in the weekly question, and report it in the message as taken out with its persona still running.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:104
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` finishing fix round 2026-12-21, on its adversarial review, which found a dropped epic whose persona still runs gone from the question and the message; the plan author's ruling in that round, which keeps the `dropped` mark at the take-out.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: The seat marks the epic `dropped` at the take-out (DN019), but the retire is the coordinator's later act on its own grounds (DN020), and it may wait on the operator's word there. A persona that still runs spends turns on an epic he took out, so he hears it each week until the coordinator's answer says it is retired.
- passage: Until a weekly answer says a `dropped` epic's goal persona is retired, the weekly question still names that epic with its persona, and the message reports it as taken out with its persona still running.

### DN025
- key: On a record that a `dropped` epic's goal completed, record its turns and leave it `dropped`.
- class: rule
- source: plugins/grimoire/skills/roadmap/SKILL.md:104
- provenance: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` finishing fix round 2026-12-21, the plan author's ruling in that round.
- verdict: keep
- landed: `docs/archive/grimoire_roadmap-seat-follows-epics_spec_v1.md` section 1
- reason: A persona still running after the take-out (DN024) can complete its goal, and C046 marks an epic `done` on that record. The operator took the epic out of the order, so it stays out, and the turns it spent still feed the next turn budget, which reads the turns earlier epics spent (C038).
- passage: A record that a `dropped` epic's goal completed records its turns and leaves it `dropped`.
