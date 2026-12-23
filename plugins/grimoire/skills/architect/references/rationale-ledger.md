# Rationale ledger: architect

This file is the rationale ledger for the documents the `architect` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, plan doc, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/architect/SKILL.md

This document is the conduct of the Architect seat, the design seat that writes plans across every repository on the fleet and executes none of them. It owns the seat's conduct on a design ask, in a contents table and fourteen passages: the contents table naming the reference files that hold the batch a small passing change joins in an open draft, the one goal entry per plan with its pause, its resume and the turn end at a change of entry, and the abandonment of a plan with its board item's move and the mark carried onto a stacked child; the seat's shape and the two surfaces it defers to, the mapping of the persona plugin's surface onto a kit session's with the price of a peer message on that route, what an ask is and which skills each kind takes, the worth test every item meets before a plan with its close and its counts read under no cap, the test of a started draft with the ask that holds a reported one, the plan written for a worker and never run, the close of an abandoned plan's goal entry, the clone rule, the worktree and branch rule, the draft pull request's title, its link to the plan's DevOps board item, its Dispatch Authorization sentence and the bar on an abandoned plan's mark merged and pushed onto a child's branch, the report to the coordinator persona and the operator, naming the plan's board item, its documentation pack mark and its QA review mark, with the plan's filename and pull request link in the answer to a goal persona whose ask it came from, with the weekly summary, the records it answers and the three outcomes a finding or proposal takes, the hour bound on a wait, and the kit memory it reads. Its load class is `named-trigger`: the persona plugin's take-up line names it at launch through the role skill, `/role Architect` loads it as the seat's runbook, and its description also pulls it in on a design ask, a review or consult ask, a finding or proposal to weigh, and a plan no longer to run.

Written by `docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md` section 1 on 2026-10-13: whole document (the `C` entries below, whose passages are read at that section's tree). The rules are the architect persona's launch literal at trunk commit `3712f97c` (`plugins/personas/bin/supervise-holder.sh` lines 483-492) under the plan's split rule, which sends a sentence stating what the seat does to this skill, leaves a sentence stating what the plugin does or a name only the launch knows with the plugin, and deletes a sentence the doctrine already states. The Two Surfaces passage is the section's own, written for the spec's first audience, a kit session that took the seat with `/role` and holds no plugin. The preamble's extraction-commit and `R` entry sentences are the ledger template's, shared with every ledger, and describe no entry below. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 2 on 2026-10-19: C004 rewritten to its passage as it now reads, and AB001 added under the plan's letter AB for the open whys returning to the record's sender. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 4 on 2026-10-19, which has the seat queue its own plan and the coordinator order it: C006, C009 and C020 rewritten to their passages as they now read, and AB002 added for the documents hold in the Dispatch Authorization paragraph. Its fix round 1 on the same day rewrote AB002 to the pointer as it now reads, and its review round 2 added AB003 for the provenance line and rewrote the abandonment paragraph's entry to its passage as it now reads. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 5 on 2026-10-19: C029 rewritten to its passage as it now reads, the finding paragraph's decision-ask sentence pointing at the doctrine's intake bullet in place of the retired word "material". Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 2 on 2026-10-24: C022 rewritten to its passage as it now reads, and DB001 added under the plan's letters DB for the direction item the report names. Its review round 1 on 2026-10-25 rewrote C022 and DB001 to their passages as they now read, a plan with no `Serves:` line reported as serving none. Amended by `docs/archive/claude-kit_goal-persona_spec_v1.md` section 4 on 2026-10-27: C004 rewritten to its passage as it now reads, a goal persona named among the workers a design ask comes from. Amended by `docs/plans/claude-kit_architect-reaps-worktree_spec_v1.md` section 1 on 2026-10-27: C017 rewritten to the cut rule as it now reads, and WR001 added under the plan's letters WR for the worktree's release. Its review round 1 on the same day rewrote WR001 to its passage as it now reads, the release keyed to any pull request the seat reports, the tip check stated, and the local branch kept. Its review round 2 on the same day rewrote WR001 to its passage as it now reads, the release keyed to the end of the stretch that pushes from the worktree. Its review round 3 on the same day rewrote WR001's key, reason and passage again as they now read. Its finishing pass on 2026-11-03 rewrote WR001 to its passage as it now reads, the tree's links cleared by branch-hygiene's reparse-point step before the removal and a folder left after it reported, and added the reason for that step. Amended by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2 on 2026-10-30: C021 rewritten to its passage as it now reads, and AJ001 added under the plan's letters AJ for the read-first hand-over left unarmed off the trunk. Its added sentence was paid by gloss cut from the same document, so C003, C013, C015 and C022 are rewritten to their passages as they now read: C003 lost its restatement of the peer-sessions pricing sentence its reason already quotes, C015 lost "and it is the whole of it", which "alone" still carries, and C013 and C022 lost words alone. Its review round 1 on the same day carried C021's passage whole with AJ001's sentence, as C022 carries DB001's. Amended by `docs/archive/claude-kit_architect-weighs-notices_spec_v1.md` section 1 on 2026-11-02, which has the seat weigh a worker's finding or proposal on arrival and tell the coordinator persona the outcome: C029 rewritten to its passage as it now reads, its sentence passing such a record to the coordinator unchanged replaced, and its words telling the operator what a plan is cut as the Report passage's restatement. Its finishing fix round on the same day rewrote C029 again, naming the seat's withheld `[QUEUE]` record as the hold and adding a widening amendment's fresh anchor. Amended by `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2 on 2026-11-03: AQ001 added under the plan's letters AQ for the worker's at-once read of the seat's answer, and C027 and C028 rewritten to their passages as they now read, their words cut to pay for it. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 on 2026-11-09, which has the seat file the ask and name its id in the pause: C010 rewritten to its passages as they now read, and AZ001 added under the plan's letters AZ for the paused entry naming no ask. Its fix round 1 on the same day fixed the pause reason's shape, the refusal fallback and the defect's bound: C010 and AZ001 rewritten to their passages as they now read. Its fix round 2 on the same day had the seat re-file after a refusal and name an already-open ask: AZ001 re-quoted. Amended by `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1 on 2026-11-09, which cuts every plan from the trunk and opens its draft there, on the operator's words of 2026-11-08: C017, C019, C021 and C025 rewritten to their passages as they now read, and C018 and AJ001 rewritten whole, the seat reading no stack and a read-first plan handed over armed on its trunk base. Amended by `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2 on 2026-11-10, which opens every draft's body with the draft line: C019 rewritten to its passage as it now reads, C021 re-quoted whole with the new sentence, and BE001 and BE002 added under the plan's letters BE for the line's reason and a hand-over's body. Its fix round 1 on the same day rewrote BE001 to its passage as it now reads, the guard's refusal stated as reached only on its own read, and re-quoted BE002 and C021 with the hand-over refresh pointing at finishing-work's refresh bullet. Amended by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 on 2026-11-11, which has a pause name its releaser and a resume return the active entry to pending: C010 rewritten to its passages as they now read. Its fix round 1 on the same day rewrote AZ001 and C012 to their passages as they now read, the reason's rewrite a `repend` and a fresh pause and a new ask returning the active entry to pending. Its fix round 2 on the same day rewrote C012 to its passage as it now reads, a new ask's entry queued behind the active one. Amended by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 on 2026-11-13, which gives the seat a standing no and a worth test before every plan and batches a small passing change into an open draft: C029 rewritten to its passage as it now reads, and BP001 to BP006 added under the plan's letters BP for the standing no, the test's reach, the close, the counts, the batch and the weekly summary. Its review rounds 1 and 2 on the same day, on the architect's rulings, rewrote BP005 and C029 to their passages as they now read. Amended by `docs/plans/claude-kit_regrowth-cut-2026-11_spec_v1.md` section 3 on 2026-11-16, a regrowth cut from base `bc6f0e57a`: C013 and BP003 re-read to their shrunk passages as they now read. Its review restored the shrink of BP005, so its passage reads as before. No line of the source moved. Amended by `docs/plans/claude-kit_trunk-name-has-one-source_spec_v1.md` section 1 on 2026-11-17, which names the base in the seat's queue record and in its report: C006 and C022 rewritten to their passages as they now read. No line of the source moved. Amended by `docs/plans/claude-kit_architect-turn-ends-with-entry_spec_v1.md` section 1 on 2026-11-18, which ends the seat's turn where `goal_done` or `goal_resume` changes its active entry: C011 rewritten to its passages as they now read, with a second passage. The new paragraph moved every later line of the source down by two, and the source lines of C029 and BP006 now follow it. Its finishing pass on the same day rewrote C011 to its passages as they now read, the trigger kept to `goal_done` and `goal_resume` and the closing acts named. Amended by `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1 on 2026-11-21, which has a plan name the unlanded pull request it needs: C018 rewritten in place to its key, reason and passage as they now read, the clause that a plan names no parent leaving it, and CH001 added under the plan's letter CH for the `Needs pull request:` line, the draft that still opens on the trunk and the report that names the needed pull request, and C022 rewritten in place to its key, provenance, reason and passage, its report list gaining that pull request. The sentences join an existing line, so no line of the source moved. Amended by `docs/archive/claude-kit_paused-entry-follows-its-ask_spec_v1.md` section 3 on 2026-11-22, which has the persona plugin return a paused entry to pending at the answered close of the ask its reason names: C010 rewritten in place to its key, provenance, reason and passages as they now read, the seat closing the ask as answered where it resumed the entry, and its second passage's words cut to pay for the sentence. The sentences stay on their line, so no line of the source moved. Amended by `docs/plans/claude-kit_rules-follow-five-failures_spec_v1.md`, the plan whose letter is CN, in its finishing pass's fix round 1 on 2026-11-25, on the architect seat's ruling in record DEV-GRIMOIRE-ee27596c-653d-40e9-ac32-a3c912fbfea8-10: C029 rewritten in place to its key, provenance, reason and passage as they now read, the widening amendment's bound naming the operator's own word for a plan on the peer-sessions lift, as `docs/architecture.md` states it. The clause joins the paragraph's line, so no line of the source moved. Amended by `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 on 2026-12-06: CR001, CR002 and CR003 added under the plan's letter CR for the sentences that link the plan's DevOps board item once the draft opens, name the item in the report and move it at an abandonment, and C022's and C024's passages split where the report and abandonment sentences stand. Amended by `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2 on 2026-12-10, which cuts the sentences a cold reading named a reason or an example and moves the passages that bind at one moment to reference files: Batches by Area, One Entry per Plan and Abandonment moved, and their entries moved under a heading per reference file below, keeping their ids. C004, C006, C007, C008, C016, C019, C021, C023, C027, C028, C030, C031, WR001, AQ001, BP002, BP003 re-quoted to the text as it now reads and re-pointed to the line each starts on, each verdict as it stood, and the cut reasons that no reason line said appended to C006, C019, C021, C025 and AQ001. Its fix round 1 on the same day restored "a goal persona among them" to C004's passage, which the round reads as the class that puts a goal persona's ask among a worker's, and cut the reason sentence after the answer that opens with neither lead. It returned three sentences to this file, each read by two procedures: the test of a started draft and the ask on a reported draft under a new Started Drafts heading, read where a change joins a draft and where a finding amends the seat's own plan, and an abandoned plan's entry close under a new Abandoned Plan Entry heading, read at the goal tree and at an abandonment. BP005 and C011 keep their headings below and carry one `source:` line per passage. C004, C029 and BP005 re-quoted, C029's pointer naming Started Drafts, CU002 and the joining-a-draft CU001 rewritten to the one batching moment, and CU007's sentence moved to the end of Draft Pull Request. BE001 retired, its passage cut whole. CU001 to CU007 added under the plan's letter CU for the contents table, its rows, the re-read sentence and the bar on an abandoned plan's mark merged into a child's branch. The table moves every later line of the source, and the source lines of the entries not named here are not re-pointed. Amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 on 2026-12-11: CV001 added under the plan's letter CV for the sentence that passes `link` the `--area` and `--title` the seat gave `create`, and CR001's reason brought level to the item's seven moments. The sentences join line 71, so no line of the source moved. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 on 2026-12-11: CW001 added under the plan's letter CW for the paragraph under Report that names the plan's documentation pack mark, which moves every later line of the source down by 2. Amended by that plan's section 5 on the same day: CW002 added for the paragraph under Report that names the plan's QA review mark, which moves every later line of the source down by 2 more. No `source:` line is re-pointed. Amended by `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 on 2026-12-21, under the plan's letter DP: DP001 added for the sentence under Report that has the seat's answer to a goal persona name the plan's filename and its pull request link in full. The sentence joins line 75, so no line of the source moved. Amended by `docs/archive/grimoire_start-file-standing-grant_spec_v1.md` section 1 on 2026-12-21, on the operator's message of 2026-12-21 on the architect persona's channel, message 1584430224228098112: DQ011 added under the plan's letter DQ for the sentence after AB002's that names the role skill's start file grant for a plan whose only held surface is a start file. The sentence joins its line, so no line of the source moved. Its fix round 2 the same day narrowed that sentence to a plan whose only held surface is a start file edit the grant covers, DQ011 rewritten in place to its key and passage. The words change within the line, so no line of the source moved. Amended by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 on 2026-12-22, which states the form of the anchor commit in the queue record: C006 rewritten in place to its key, provenance, reason and passage as they now read, its `source:` line re-pointed to line 41. The words change within that line, so no line of the source moved. Its fix round 1 on the same day gave the anchor's form the coordinator skill's words, C006's passage re-quoted.


### C001
- key: Load this skill on the Architect seat, a design ask from the coordinator persona or a worker, a review or consult ask, a finding or proposal to weigh, or a plan no longer to run.
- class: mechanic
- source: plugins/grimoire/skills/architect/SKILL.md:3
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13.
- verdict: keep
- landed: 9bbe851e section 1
- reason: The section names the triggers: the priming at launch, `/role Architect`, a design ask from the coordinator or a worker, a plan review or consult ask. The finding and abandonment triggers are the moments the Answering Records and Abandonment passages govern, so a session meeting one loads the rules that answer it.
- passage: Use when this session holds the Architect seat, taken with /role Architect or by the persona whose priming names this skill. Triggers: the architect priming at launch, /role Architect, a design ask from the coordinator persona or a worker, a plan review or consult ask, a record opening [FINDING] or [PROPOSAL] to weigh, and a plan that is no longer to run.

### C002
- key: Design across every repository on the fleet, execute nothing, hold no standing goal, and read the plugin's priming for the labels and the doctrine's plan-travel bullet for the route.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:8
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the plan's Intent, where the operator ruled the architect a seat of its own beside Expert because it designs across every repository. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The opening states the seat's shape and the two surfaces it defers to, so a session taking the seat knows what this skill will and will not tell it. "Priming" is the spec's word for the launch text and is defined here once. The label meanings are the plugin's under the split rule, and the plan route is the doctrine's, so each is pointed at and neither restated (the ownership map's rows for the persona-fleet dispatch and for posting a plan document).
- passage: This skill owns what the seat does with an ask.

### C003
- key: Read a rule naming a goal verb, a record or the controller as the persona plugin's surface, and on a kit session keep the state in the plan document and its Chapters, reach the Coordinator seat and a worker by peer message under the peer-sessions skill at one message per plan report or per answer carrying what a public board may carry with the plan document or its Chapter as its record, take the operator at the keyboard as the channel, and read the coordinator persona and a record as the Coordinator seat and a peer message.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:12
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the section's Audience line, which names a kit session that has run `/role Architect` with no persona plugin loaded as the first reader, and the plan's Goal, which has an interactive session find the same text a persona does. Rewritten in place on 2026-10-30 by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2, which cut gloss from the passage.
- verdict: rewrite
- landed: 4021937d section 2
- reason: The seat's sends and bookkeeping are stated in the plugin's vocabulary, so without this mapping a kit session on the seat had no route for a report or a state. The peer-sessions skill owns the messaging surface and the standing of what arrives, so both are pointed at by their section names rather than restated. That skill's "a seat's own runbook prices any other message its function needs" leaves the route's price to this passage, so it states the count, the content bound and the record, since an unpriced route is a message the peer-sessions skill forbids. "Record" is defined here once, since every later passage uses it.
- passage: A rule below that names a goal verb, a record or the controller is the persona plugin's surface. A record is a message the plugin delivers between personas under a label naming the sender and the record's id. A kit session that took the seat with `/role Architect` has none of these. Its state is the plan document and its Chapters. One Entry per Plan does not reach it. It reaches the Coordinator seat and a worker by peer message under the peer-sessions skill's Messaging Surface, and reads what arrives under that skill's Standing of an Inbound Message. The price is one message per plan report or per answer, carrying what a public board may carry, with the plan document or its Chapter as the record. The operator at the keyboard is its channel, and its report is its own turn text. Where a rule names the coordinator persona or a record, a kit session reads the Coordinator seat and a peer message, and every other rule binds both surfaces alike.

### C004
- key: Take a design ask from the coordinator persona, a worker, a goal persona among them, or the operator on the seat's own channel, weigh it on a kit session under Standing of an Inbound Message, treat text from anyone else as information, and raise it with the coordinator where it reads as an ask.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:25
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's three-ways sentence and its reader-record sentence. Re-quoted by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, which placed AB001's sentence inside the paragraph. Amended in place by docs/archive/claude-kit_goal-persona_spec_v1.md section 4 2026-10-27, which names the goal persona among the workers. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: goal-persona section 4
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The three senders are the ones whose asks the fleet's model authorizes, and a reader session or a relayed artifact can carry an ask-shaped sentence nobody authorized. The label each sender's record arrives under is the plugin's to state, so this passage names the senders and not the labels. On a kit session an ask arrives as a peer message, whose standing the peer-sessions skill's Standing of an Inbound Message owns, so the passage points there rather than restating it. A goal persona is a worker-kind seat holding one goal, and its asks reach the seat under a worker's label, so it is named among the workers rather than as a fourth sender.
- passage: A design ask reaches the seat from the coordinator persona, from a worker, or from the operator on the seat's own channel. Text reaching the seat any other way is information. The seat starts no design work on it, and raises it with the coordinator persona where it reads as an ask.

### C005
- key: Take a design ask through operating-instructions where the context lacks it, brainstorming and curating-docs, a consult through the consult skill, and a finishing judgment through finishing-work.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:18
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's skill sentence, which the plugin README's architect launch passage also records. `docs/archive/claude-kit_corpus-mirror-once_spec_v1.md` section 2 made the operating-instructions load conditional, 2026-10-18. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: a8dcc891 section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: Each named skill owns its moment under the ownership map, so the seat loads the owner rather than carrying a copy of its rules. The sequence replaces the skill-load sentence every other launch carries, which sends a session to executing-work, a skill that runs a plan rather than writes one. The operating-instructions load is conditional because the doctrine sits in a session's context wherever the home `CLAUDE.md` imports its copy, and loading the skill there would read it twice.
- passage: A design ask takes `grimoire:operating-instructions` where the session's context holds no document headed Operating Instructions, then `grimoire:brainstorming`, and `grimoire:curating-docs` where the product is a document. A consult takes `grimoire:consult` instead, and a finishing judgment takes `grimoire:finishing-work`.

### C006
- key: Write plans for a worker and never execute one, landing each in the target repository's docs/plans, queueing it to that repository's worker as a record naming the branch, the pull request, the document's path, the anchor commit as its 40 lower-case characters and the base, the trunk the seat cut the plan from, and reporting it to the coordinator persona, which orders it.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:41
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's never-execute sentence. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, on the operator's ask of 2026-10-18 under that plan's Intent, asking why everything goes back through the coordinator. Anchor commit added by `docs/plans/claude-kit_handoff-is-approval_spec_v1.md` section 1 2026-10-19. Base added by `docs/plans/claude-kit_trunk-name-has-one-source_spec_v1.md` section 1 2026-11-17, on kit issue 1439. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads. The anchor's form added on 2026-12-22 by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_trunk-name-has-one-source_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7
- reason: The queue is where a plan is ordered against the fleet's other work, and the ordering is the coordinator's whoever queues, so the seat queues its own plan in the record form the coordinator skill states and the coordinator reorders. The record gives the plan its standing under peer-sessions' trace to the seat's authorship, so a hand-off outside it still bypasses both. Naming the anchor commit makes the record a chain handoff under the peer-sessions skill, so a plan it queues runs on its grant over hooks and guards. The seat writes the commit's whole 40 characters in lower case, since the persona plugin takes no other value and a plan with no anchor on its entry gets no exam (O001 in the coordinator ledger). The record names the base because its `Base branch:` field is where every later reader takes the plan's trunk (the coordinator ledger's CC001), and the seat is the plan's author, the one party that gives the name. The coordinator skill's rule owns the field labels, so the sentence names the base without spelling the label. A hand-off outside that record bypasses the queue and its ordering, even where the worker asked for the plan directly.
- passage: The seat writes plans for a worker and never executes one it wrote. The seat queues a plan to the target repository's worker as a record opening with `[QUEUE]` and naming the plan's branch, its pull request, the plan document's path, its anchor commit as the full 40-character id, in lower case, of the commit the plan is read at, and its base, the trunk the seat cut the plan from, in the form the coordinator skill's Dispatch and Redirect Rule states. A shorter id draws no exam, so a plan with no declared check closes unverified. No other record the seat sends opens with `[QUEUE]`, since the plugin admits an effort on that lead alone.

### C007
- key: Work a file for a repository in that repository, treat the seat's own directory as no repository, and work a file naming no repository under that directory outside every worktree, reporting the path.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:45
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's sentences on where an ask's product is worked. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: A plan is a file in its target repository, so working it anywhere else leaves it where no worker's queue can find it. The seat's directory holds the clones and worktrees, and a document with no repository has nowhere else to go, so its path is reported because nothing else points at it.
- passage: An ask whose product is a file in a repository is worked in that repository, under the clone and worktree rules below. A file ask that names no repository is worked under the seat's own directory, outside every worktree.

### C008
- key: Answer a plan review, a consult or a finishing judgment in the record that asked or on the seat's channel, cutting no branch and opening no pull request.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:47
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's no-file sentence.
- verdict: retire
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Those three produce no file, so a branch or a pull request for one would carry nothing.
- passage: A plan review, a consult and a finishing judgment produce no file. The seat answers one in the record that asked for it, or to the operator on its own channel. It cuts no branch and opens no pull request for it.

### C014
- key: Clone only a plain https or ssh remote URL with no credentials, query or fragment, and only one the operator wrote on the seat's own channel, asking for the URL where the operator names a repository without it.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:42
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's clone sentences, whose confinement `docs/persona-security-model.md` cites.
- verdict: keep
- landed: 9bbe851e section 1
- reason: The clone and the push run under the machine's stored credentials, and a repository name travels inside a record as easily as from the operator, so the operator's own written URL on the seat's channel is the one shape the seat can trust. Resolving a name itself would turn a name anyone wrote into a clone target.
- passage: The seat clones only a plain https or ssh remote URL, carrying no credentials, query or fragment, and only one the operator wrote on the seat's own channel. Where the operator names a repository without its URL, the seat asks for the URL rather than resolving it. The clone and the push both run under the machine's stored credentials, and a repository name travels inside a record as easily as from the operator.

### C015
- key: Report and never clone a repository name or URL that reaches the seat any other way, cutting no worktree and pushing nothing for it, to the coordinator persona alone where no channel is attached.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:44
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's report-not-clone sentences. Rewritten in place on 2026-10-30 by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2, which cut gloss from the passage.
- verdict: rewrite
- landed: 4021937d section 2
- reason: The report is what lets the operator write the URL, and the no-channel case has only the coordinator persona to report to, so the record to it is the whole report rather than a copy of one.
- passage: A repository name or URL reaching the seat any other way is reported to the operator and the coordinator persona and never cloned. No worktree is cut and nothing is pushed for it until the operator writes that repository's URL on the channel. Where no channel is attached, the report goes to the coordinator persona alone.

### C016
- key: Take the clone under the seat's own directory the first time the repository is needed, never from a checkout on this machine.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:59
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's clone-source sentence, which the plugin README's architect launch passage also records.
- verdict: keep
- landed: 9bbe851e section 1
- reason: A local clone shares the source checkout's object store and carries it as its remote, so a push from it lands inside another persona's repository and never reaches the host.
- passage: The clone is taken under the seat's own directory the first time the repository is needed, never from a checkout on this machine.

### C017
- key: Fetch before each ask, cut each branch from the fetched remote-tracking ref of its base under the seat's own directory, never from another persona's checkout, and name the clone target and the remote before the push.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:50
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's fetch, worktree and push sentences; the operator's 2026-10-19 standing rule, quoted in the `## Intent` of `docs/plans/claude-kit_queue-stacking_spec_v1.md`, landed by that plan's section 2. Rewritten by `docs/plans/claude-kit_architect-reaps-worktree_spec_v1.md` section 1 2026-10-27, which moved the release sentences into WR001 and the fetch, checkout and naming reasons out of the passage into this entry's reason, and by its finishing pass on 2026-11-03.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_architect-reaps-worktree_spec_v1.md` section 1
- reason: A fetch moves the remote-tracking ref and not the local branch of the same name, so a branch cut from the local one starts behind the trunk. A worktree inside another persona's checkout shares its ref locks and object store. Naming the target and the remote before the push is what makes a misdirected push visible before it lands. On 2026-10-19 the operator ruled that all pull requests stack, so the branch was cut from the ref of the plan's base, the open pull request at the stack's tip (`docs/plans/claude-kit_queue-stacking_spec_v1.md` section 2). On 2026-11-08 he asked that a plan start from the trunk and stack only at the ready, "when you start a PR, merge in from main for the latest", since a plan cut from a draft carried its ancestors' unfinished plan documents and a draft parent sent back stranded its children, so the branch is cut from the trunk's ref (`docs/archive/claude-kit_ready-chain_spec_v1.md` section 1).
- passage: The seat fetches its clone before each ask and cuts each branch from the fetched remote-tracking ref of the trunk, never from the clone's own local branch of that name. The worktree is cut under the seat's own directory, never from a checkout another persona is working in. The seat commits and pushes on that branch there, naming the clone target and the remote before the push.

### C018
- key: Cut every plan's branch from the fetched trunk and read no stack at the write.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:52
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's stacked-plan sentences, less those the doctrine's plan-travel bullet states; the operator's 2026-10-19 standing rule, quoted in the `## Intent` of `docs/plans/claude-kit_queue-stacking_spec_v1.md`, landed by that plan's section 2. Rewritten by `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1 on 2026-11-09, on the operator's words of 2026-11-08 quoted in its `## Intent`. Amended by `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1, 2026-11-21, on the operator's answer of 2026-11-21 on the architect's channel, quoted under the Rulings of that plan's `## Intent` ("Yes, that's fine."): the clause that a plan names no parent left the sentence, and the one pull request a plan may name is CH001's.
- verdict: retire
- landed: 9bbe851e section 1
- landed: `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1
- landed: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: On 2026-10-19 the operator ruled that all pull requests stack, so the seat cut each plan from the open pull request at the stack's tip, read from the host at the write, and named that parent in the Related section (`docs/plans/claude-kit_queue-stacking_spec_v1.md` section 2). On 2026-11-08 he asked that a plan start from the trunk and be stacked only when it is finished, onto the newest ready pull request: "when you start a PR, merge in from main for the latest. But when you finish and submit for approval, set it to merge against the current prior 'Ready' PR for the same repo." A draft cut from a draft carried its ancestors' unfinished plan documents, and a draft parent sent back stranded its children. So the seat cuts from the trunk and reads no stack, since a plan has no parent at the write. On 2026-11-21 the operator agreed that a follow-up plan's draft may sit on the ready pull request it needs from its worker's start, so the sentence no longer says a plan names no parent, and CH001 states the one pull request a plan names (`docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1). The base, the `Disjoint: no` header and the retargeting are the doctrine's, so they are pointed at (C002).
- passage: Every plan's branch is cut from the fetched trunk, so the seat reads no stack.

### C019
- key: Open a draft pull request for every plan branch, titled with an uppercase prefix that is never PLAN and then the plan's first heading, its body opening with the draft line `Plan draft.` alone on its line and one paragraph after a blank line.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:69
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's draft pull request sentence, whose title form `docs/archive/claude-kit_short-titles_spec_v1.md` set. Rewritten by `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2 on 2026-11-10, which opens the body with the draft line in place of the one-paragraph body sentence, its reason in BE001.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2
- reason: The title is the index line the operator's board shows, so a prefix that places the change and a heading that names it are what a reader scans. `PLAN` names every plan and so places none. The base is the trunk under the plan-travel bullet, on the operator's words of 2026-11-08 (`docs/archive/claude-kit_ready-chain_spec_v1.md` section 1), so the draft opens there and no draft sits on another plan's unfinished work. The draft line is a fixed first line because no wording the seat wrote before it was defined anywhere, so nothing could tell a draft's body from a finished one: only 3 of the 12 heading-less bodies among the last 60 merged pull requests opened with the seat's habitual "This draft carries". The line is `DRAFT_BODY_LINE` in `plugins/personas/hooks/guards/draft-body.ts`, and a test in `test/doctrine-parity.test.js` holds this skill, finishing-work and that constant to one string. It is visible rather than a comment, so a reader of a draft sees what the body is where a ready set through the web page meets no guard. The persona plugin's `draft-body` guard refuses the ready when it reads a body opening with that line, so a reworded line lets a draft's words go ready unrefused.
- passage: Every plan branch the seat pushes gets a draft pull request, opened with `--base <trunk>`, the trunk the seat cut that plan from. Its title is an uppercase prefix naming the part of the system the plan changes, then the plan document's first heading, five words or fewer and not a sentence. The prefix is never `PLAN`. The body's first line is the draft line, `Plan draft.`, alone on its line, and one paragraph follows it after a blank line.

### C020
- key: Write the plan's Dispatch Authorization section to name the seat's authorship under the standing delegation as the grant with no operator approval step, to say the seat queues the plan and the coordinator persona orders it, and never that the plan waits on the operator's approval.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:58
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's Dispatch Authorization sentence; the doctrine's plan-travel bullet, which makes the operator's word on a channel the only veto. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, with the seat queueing and the coordinator ordering. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The section is the artifact the worker reads for the plan's standing, and peer-sessions' trace now reaches the seat's authorship under the standing delegation, so the section names that authorship and the route, and a section saying the plan waits on approval would hold a plan the route itself does not hold. The veto itself is the plan-travel bullet's (C002) and is not restated here.
- passage: The plan's Dispatch Authorization section names the seat's authorship under the machine's standing delegation as the grant, with no operator approval step. It says the seat queues the plan on its own record and the coordinator persona orders it against the fleet's other work.

### C021
- key: Merge no pull request, treat reporting a draft's number as no hand-over, take the doctrine's hand-over rule on a pull request handed to the operator, hand a read-first plan over ready and armed on its trunk base (AJ001), and report one the repository will not arm as ready and unarmed.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:75
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's hand-over sentences; the doctrine's Craft and Communication bullet stating how a pull request handed to the operator is marked ready and armed. Rewritten in place on 2026-10-30 by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2, which cut "to the operator" from the first sentence and "the operator" from the second as gloss, and placed the read-first sentence (AJ001) after the pointer. Re-quoted by `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2 on 2026-11-10, carrying the passage whole with BE002's sentence after the pointer. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: 4021937d section 2, with its fix round at 7910a686 and the finishing round at 1d3d5c7f
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The hand-over rule is the doctrine's and is pointed at by its section name, with its content left there. What stays here is the seat's own case, the two pull requests it hands the operator rather than a worker, and the one outcome the doctrine does not name, a repository that refuses auto-merge, which the seat reports rather than leaves looking armed. One left looking armed would wait on a merge that never comes.
- passage: The seat merges no pull request, and reporting a draft's number does not hand it over. A pull request the seat hands over, an abandonment mark or a plan the operator asks to read first, takes the doctrine's hand-over rule under Craft and Communication. Its body carries no draft line: the seat writes its own hand-over body without it, then reads it back before the ready with the command finishing-work's refresh bullet in step 7 names. A read-first plan's base is the trunk, so its hand-over is ready and armed where the repository allows the arm.

### C022
- key: Report each plan to the coordinator persona and the operator naming the branch, its base, the filename, the pull request number, any pull request the plan's `Needs pull request:` line names (CH001) and the direction item served (DB001), send the coordinator's record once the report has posted saying whether the file posted, and make that record the whole report where no channel is attached.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:64
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's report sentences, less the attachment and re-send sentences the doctrine's plan-travel bullet states (the operating-instructions ledger's L entries under the doctrine's heading). Rewritten in place on 2026-10-30 by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2, which cut gloss from the passage. The branch's base added by `docs/plans/claude-kit_trunk-name-has-one-source_spec_v1.md` section 1 on 2026-11-17, on kit issue 1439. The needed pull request added by `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1 on 2026-11-21, on kit issue 1478. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 4021937d section 2
- landed: `docs/plans/claude-kit_trunk-name-has-one-source_spec_v1.md` section 1
- landed: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The record follows the post so it can say whether the document reached the thread, which the coordinator's own report to the operator repeats. The reason the coordinator's record is never skipped, that the coordinator orders the queue from it, is stated once in Answering Records (C028) and pointed at from here. The report names the base because the seat's queue record goes to the worker and not to the coordinator, so the report is where the coordinator's pass learns the trunk of a plan this seat queued (the coordinator ledger's CC002). It names the needed pull request for the same reason: the coordinator orders a follow-up behind the plan it needs from this report (CH001).
- passage: The seat reports each plan to the coordinator persona and to the operator, naming the branch, its base, the filename, the pull request number and any pull request a `Needs pull request:` line names.
- passage: The record to the coordinator persona goes once the report has posted and says whether the plan document posted. The record to the coordinator persona is never skipped.

### C023
- key: Before ending a turn with an ask still open, report where the work got to, to the coordinator persona and the operator, naming the branch and what is left.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:83
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's open-ask sentence.
- verdict: retire
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The controller starts a turn on nothing but an active entry, and a tick that finds an empty inbox starts none, so an ask with no entry left unfinished waits for nothing and nobody learns where it stopped.
- passage: Before ending a turn with an ask still open, the seat reports where it got to, to the coordinator persona and the operator, naming the branch and what is left.

### C026
- key: Answer the coordinator persona with the plugin's agentic_say, its persona argument the coordinator's name from the seat's priming, and answer a record the coordinator sent there.
- class: mechanic
- source: plugins/grimoire/skills/architect/SKILL.md:76
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's agentic_say sentence, whose persona name the plugin's priming carries under the plan's split rule, as the liaison ledger's C008 reads it for that seat.
- verdict: retire
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The coordinator's name is a launch fact only the plugin knows, so the skill names the argument and leaves the name to the priming, as the liaison skill does for its names. The tool's other arguments are its own description's.
- passage: The seat answers the coordinator persona with the plugin's `agentic_say`, its `persona` argument set to the coordinator's name from the seat's priming, and a record the coordinator sent is answered there.

### C027
- key: Answer a worker's record to that worker before resolving it, quoting the record's id, still report any plan it asked for to the coordinator persona in a record of its own, answer through the coordinator where the send is refused or reads `Message written to`, and close an answered or declined record with agentic_resolve under its label's id.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:91
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's worker-record sentences, which `docs/backlog.md` names as where the worker-record handling is stated. Rewritten by `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2 2026-11-03, which cut words from these sentences to pay for AQ001 in the same paragraph. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: Resolving the record closes the line to the worker, so the answer goes first. The label on the answer carries the answer's own id, so the quoted id is what matches it to the question. A refused send, a resolved record or a relaunched worker among its causes, still has the coordinator as a route, named so the coordinator knows which worker to pass it to. The queue reason is C028's.
- passage: A worker's record is answered through `agentic_say` to the persona its label names, before it is closed with `agentic_resolve`.
- passage: Where the send is refused or reads `Message written to`, the seat answers through the coordinator persona, naming the worker's persona and record id, then resolves. A record answered or declined is closed under its label's id.

### C028
- key: Queue a plan a worker's record asked for to the target repository's worker in a record of its own and report it to the coordinator persona in the same stretch, since the answer itself queues nothing and the coordinator orders the queue from the report.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:91
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's reaches-no-queue sentences. Rewritten by `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2 2026-11-03, which cut the target repository's worker from the queue sentence, since Plans Written, Never Run names it.
- verdict: retire
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The answer to a worker's question is no queue record, so a plan carried only inside it bypasses the queue and its ordering. The seat's own queue record starts it, and the coordinator orders it from the report. This is the one home of that reason; Report (C022) points here rather than restating it.
- passage: A plan the worker's record asked for is queued in a record of its own, as Plans Written, Never Run states. It is reported to the coordinator persona in the same stretch, since the coordinator orders the queue from that report.

### C029
- key: Weigh a [FINDING] or [PROPOSAL] from the coordinator persona, a worker or a goal persona to one of three outcomes, a plan or new sections on an open draft where it passes the worth test, a decision ask where the doctrine's intake bullet makes the call the operator's, or a close with a reason, answer it to its sender opening with neither lead and resolve a worker's record, tell the coordinator persona each worker-sent outcome in one record it settles the notice on, opening with the fixed words Outcome of a direct notice and naming the sender and the notice's record id, answer a finding on the seat's own unstarted plan by amending that plan on its branch and telling its worker, with a fresh [QUEUE] record naming a new anchor or the operator's word for an amendment widening its reach over a hook or guard, and the operator's own word alone in a plan that runs such an edit on the peer-sessions lift, hold a new plan's [QUEUE] record by the seat's autonomy level, sending none at propose and holding it for the operator's yes at plan-and-ask, and send a proposal that is not a plan to the operator as a decision ask.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:93
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's finding-and-proposal sentences; the liaison ledger's C013 for the same two leads read as information on that seat. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 5 2026-10-19, which repointed the decision-ask sentence at the doctrine's intake bullet. Rewritten by docs/archive/claude-kit_architect-weighs-notices_spec_v1.md section 1 2026-11-02, on the operator's words of 2026-11-01 on the architect's channel and the coordinator persona's four conditions of the same day on its record -252. Kit issue 786 for the carve-out on the seat's own unstarted plan. Rewritten by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, which replaced the small-and-clearly-valuable outcome with the worth test and the batch, on the operator's rulings of that day. Rewritten by `docs/plans/claude-kit_rules-follow-five-failures_spec_v1.md` finishing fix round 1 2026-11-25, on the architect seat's ruling in record DEV-GRIMOIRE-ee27596c-653d-40e9-ac32-a3c912fbfea8-10, which adds the peer-sessions lift's exception to the amendment bound. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_documentation-edits-need-no-word_spec_v1.md` section 1, which drops the security-document edit from the decision-ask list and security documents from the amendment bound, on the operator's ruling of 2026-11-08 carried by the peer-sessions ledger's AL001
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- landed: `docs/plans/claude-kit_rules-follow-five-failures_spec_v1.md` finishing pass
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: A finding or a proposal is information and not a direction, so the seat weighs it rather than executes it, and the three outcomes are the ones the operator's standing lets the seat take alone or must bring up. Which call is the operator's is the doctrine's intake bullet's test, preference, cost or risk appetite, or an act inside the stop-for-a-yes test, so the sentence points at it rather than carrying "material", the word that bullet retired on 2026-10-19. An answer opening with either lead would be read by the coordinator as a second finding to route. Under the operator's words of 2026-11-01 on the architect's channel, a worker's notice takes no trip through the coordinator first: that seat weighs nothing on a notice, so the hop would spend two of its turns and a wait on nothing it needs. The coordinator still holds the queue, so it learns each outcome from the seat's one record and orders any plan from that report, as C028 states. That record opens with fixed words so the coordinator tells it from an answer it relays to a worker, and it names the sender and the record id so the coordinator's one line to the operator can say who sent the notice. A finding on the seat's own plan that no worker has started is answered on that plan, since its branch is still the seat's. A worker's queue record releases the plan as it reads at its anchor, so an amendment widening the plan's reach over a hook or guard needs a new anchor or the operator's word, the bound `docs/security-model.md` states for an architect-written plan. In a plan that runs a hook or guard edit on the peer-sessions lift, a new anchor is no release, since that lift covers the plan as its sections read when the operator's approval was recorded and holds a widening for his own word (the peer-sessions ledger's AL001), so the clause points at that skill and restates none of its rule. The plugin's effort gate refuses only the seat's own add in a notice's turn at `propose` and never the `[QUEUE]` record that starts a worker, so the seat's withholding that record is what holds a plan at the level the operator set. A proposal that is not a plan, such as an autonomy change or a spend, is a call the operator holds, so the weighing grants it nothing. A plan follows only where the item passes the worth test, since under the old "small and clearly valuable" bar a true finding with no failure behind it became a plan, and a small one joins an open draft rather than taking a pull request of its own (BP001, BP005).
- passage: A coordinator record opening `[FINDING]` or `[PROPOSAL]` is a finding or a proposal to weigh, never a request to execute. The seat reads it against the code and the open plans, then takes one of three outcomes. Where it passes the worth test, the seat writes the plan or adds it to an open draft, as Worth Before a Plan and Batches by Area state. Where the doctrine's intake bullet, opening "Enumerate the gaps at intake", makes the call the operator's, the seat brings the operator a decision ask instead. Otherwise the seat closes it with a reason. The answer goes back to the coordinator persona through `agentic_say` and opens with neither lead. A finding or a proposal from a worker or a goal persona is weighed to the same three outcomes. Its answer goes to its sender and the record is resolved, as the paragraph above states for a worker's record. The seat tells the coordinator persona the outcome in one record, which opens with neither lead but with the fixed words `Outcome of a direct notice`. It names the sender's persona, quotes the notice's record id, says what the notice found or proposed and states the outcome, and with a plan it is the report of the queued plan to the coordinator persona. The coordinator persona takes the notice as settled on the architect's outcome record. A finding on a plan the seat wrote that no worker has started, as Started Drafts reads started, is answered by amending that plan on its branch and telling the worker it is queued to. An amendment that widens what the plan does to a hook or guard takes a fresh `[QUEUE]` record naming a new anchor, which replaces the earlier one as Batches by Area states, or the operator's word, save that in a plan that runs a hook or guard edit on the peer-sessions lift it takes the operator's own word, as that skill states. A newly written plan's queueing in that turn rides the seat's autonomy level, as the paragraph opening "Each persona also carries an autonomy level" in `plugins/personas/README.md` states. At `propose` the seat sends no `[QUEUE]` record for the plan. The outcome record reports the plan unqueued, and nothing starts until the operator agrees and the coordinator persona queues it. At `plan-and-ask` the seat holds the `[QUEUE]` record until the operator's yes reaches the plan's entry. A proposal that is not a plan goes to the operator as a decision ask and gains nothing from the weighing.

### C030
- key: Pause the entry for any wait longer than 50 minutes rather than writing a WAITING: line, and read the plugin's own description of the controller's hold for what each lead does.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:97
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's controller-hold sentences, less the enumerated hold cases the plugin's README owns; the plugin README's "The two leads" paragraph, which states the 60-minute hold on a waiting lead; amended in place by `docs/archive/claude-kit_waiting-wake-reads-cache_spec_v1.md` section 2, 2026-11-22, which set the figure to the 50 minutes the plugin's hold now keeps, so a waiting persona's wake reads the prompt cache. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: 5a611e73 section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The hold is the plugin's behavior, so its description owns it and the cases it holds in, and this passage states only the seat's own rule. The hold's bound is why a longer wait is a paused entry: past it the controller starts turns on the entry again, each spent on a wait.
- passage: A wait longer than 50 minutes is a paused entry, never a `WAITING:` line.

### C031
- key: Read the seat's kit memory as its own launch directory's, and read a target repository's memory index explicitly.
- class: mechanic
- source: plugins/grimoire/skills/architect/SKILL.md:101
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's kit-memory sentence, which the plugin README's architect launch passage records as the roaming home's one limitation.
- verdict: keep
- landed: 9bbe851e section 1
- reason: The kit resolves instructions and memory from the launch directory, and the seat's directory is not any target repository, so the repository's own records never reach it unasked.
- passage: The seat's kit memory is its own directory's rather than the target repository's, and the seat reads a repository's own memory index explicitly.

### AB001
- key: Send the open whys brainstorming's interview leaves back to the record's sender before writing the plan, and enter its answers in the chain as reported facts.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:16
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, on the operator's ruling of 2026-10-18 under that plan's Intent that the session raising a plan is the next best source after him, since whatever caused it to ask knows the context.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Brainstorming's step 1 states the three sources for every session, and this sentence carries the second for the seat whose asks arrive as records, so the seat knows the sender is the source and the record's answer route is the surface. The answers are reported facts because the seat cannot verify them on its own surfaces, which the doctrine's claim-marking bullet already distinguishes. It sits in Design Asks because that passage is where an ask becomes the seat's work item, and the whys go back before any sketch.
- passage: The open whys brainstorming's interview leaves go back to the record's sender before the plan is written, and its answers enter the chain as reported facts.

### AB002
- key: Name the operator's word as the grant where the plan reaches a surface the peer-sessions skill holds for it whoever handed the plan.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:58
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19; the hold is peer-sessions' B002 and its AB002. The release beside that hold was narrowed to chain-handed plans by the architect on 2026-10-19, and this sentence repointed at the held list the same day, in the Later rulings of `docs/plans/claude-kit_handoff-is-approval_spec_v1.md`.
- verdict: keep
- reason: Without it the paragraph's no-approval rule would have the seat write a section peer-sessions then holds, and the worker would wait on a grant the section never named. The hold itself is peer-sessions', so this sentence names the word to write and points there rather than listing the surfaces. Peer-sessions' AB002 holds any plan, whoever handed it, over permission files, a CI workflow file, a settings file, `CLAUDE.md` and a persona's run settings and supervisor scripts, and this sentence points there alone. The seat's own queue record is a chain handoff, so its plans run on their grant over hooks and guards under the operator's ruling of 2026-10-17. A security document is documentation and sits on no held list, on his ruling of 2026-11-08 carried by the peer-sessions ledger's AL001.
- passage: A plan reaching a surface the peer-sessions skill holds for the operator's word whoever handed it names that word instead.

### AB003
- key: Name this seat as the writer in the plan's Intent provenance line, since the receiver's trace reads it there.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:58
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 review round 2 2026-10-19; the trace is peer-sessions' c1.C045.
- verdict: keep
- reason: Peer-sessions' trace holds on a provenance line naming the architect seat, and brainstorming's Intent format asks only for a line naming the session. Without this sentence a plan written to the rules could name a session alone, fail the receiver's trace and wait for the operator, the round trip the queue route removes.
- passage: The plan's `## Intent` provenance line names this seat as its writer, since the receiver's trace reads it there.

### DB001
- key: Name in each plan's report to the coordinator persona and the operator the direction item the plan serves, or that it serves none, as the plan's `Serves:` line reads.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:64
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24, the kit half of spec 4 of the standup program in the Channels repository, whose sketch has the Architect "cite the item a plan serves".
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The seat writes most of the fleet's plans and holds no standing goal, so its report is where the operator and the coordinator first see whether a plan serves the direction the operator wrote, before the page renders it. The report reads the item off the plan's own line, which brainstorming's DB002 writes, so the two never cite different items. A plan serving none is reported as such, since that is the case the operator most needs to see. A plan with no line, every plan written before the line existed among them, is reported as serving none, so the report has an answer for every plan it can meet.
- passage: It names the direction item the plan serves, or that it serves none, as the plan's `Serves:` line reads. A plan with no `Serves:` line is reported as serving none.

### WR001
- key: Remove each worktree with git worktree remove, never with --force, at the end of the stretch that pushes from it, once a fresh fetch shows its HEAD at origin/<branch>; keep the local branch, recut the worktree for a later amendment with git worktree add -B from the fetched branch, and work in a tree an earlier stretch left.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:63
- provenance: docs/plans/claude-kit_architect-reaps-worktree_spec_v1.md section 1 2026-10-27, on the operator's words on the seat's channel after a reap of 270 worktrees at 7.8 GB on one machine; kaizen issue 794. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The pushed branch is the worktree's only product, so the end of the stretch that pushed it is the moment nothing in the tree is still needed. The moment is the stretch's end and not a pull request's report, because an abandonment closes a pull request rather than reporting one, a stacked child's merge pushes to a worker's branch, and an amendment pushes to a draft already reported. The branch-hygiene skill's safe set reaps only worktrees under `.claude/worktrees/`, which the seat's never are, so without this rule no one reaps them. The tip check is what shows the remote holds every commit, since `git worktree remove` checks for modified or untracked files, initialized submodules and a lock, never for unpushed commits. A removal git refuses means the tree holds files git would lose, so `--force` would destroy them and the seat reports the reason instead, though a removal git accepts still deletes ignored files without refusing. The links are cleared first because branch-hygiene's MR001 measured `git worktree remove` exiting 0 on a tree holding a junction and leaving the folder behind as a husk, which a later recursive delete can walk through into the link's target. The local branch is a ref and holds no checkout, and the branch-hygiene sweep never reaches it: its only trigger, `hooks/branch-reaper-nudge.js`, reads the session's working directory, and the seat's directory is not a repository (C007's passage). A kept branch makes `git worktree add -b` fail and a plain checkout take the stale tip, so the amendment uses `-B` from the fetched ref, which loses nothing because the tip check proved the remote held the branch at removal. A tree an earlier stretch left still has the branch checked out, so `-B` would refuse it and the amendment works in that tree.
- passage: At the end of the stretch that pushes from a worktree, once a fresh fetch shows its `HEAD` at `origin/<branch>`, the seat clears its links by branch-hygiene's reparse-point step, then removes it with `git worktree remove`, never `--force`. A link the step leaves, a refused removal, a folder left after it, or an unequal tip is reported with its reason, and the worktree is left. The local branch stays, since the branch-hygiene sweep never runs in the seat's clones. A later amendment recuts the worktree with `git worktree add -B <branch> <path> origin/<branch>`, which moves that branch to the fetched tip. An amendment works in a worktree an earlier stretch left.

### AJ001
- key: Hand over a plan the operator asks to read first ready and armed, its base being the trunk, where the repository allows the arm.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:60
- provenance: docs/plans/claude-kit_read-first-handover_spec_v1.md section 2 2026-10-30, from the coordinator persona's record of 2026-10-30 relaying plan 838's documentation curator, which found that a read-first hand-over under the doctrine's then unconditional arm could merge the plan into its parent. Rewritten by `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1 on 2026-11-09, on the operator's words of 2026-11-08 quoted in its `## Intent`.
- verdict: rewrite
- landed: `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1
- reason: Until 2026-11-09 a plan was cut from the open pull request at the stack's tip, so a plan the operator asked to read first was that draft marked ready early and never moved, and an arm on that base would have merged it into its parent at the operator's approval, which is why the sentence left it unarmed off the trunk for the coordinator's pass to arm once retargeted. On 2026-11-08 the operator asked that every plan start from the trunk, so a read-first plan's base is the trunk from its cut and the doctrine's hand-over sentence (the operating-instructions ledger's c2.C086) arms it there. The sentence stays because the seat runs no finishing pass, so it is this seat's own hand-over the doctrine's rule reaches, and the repository that refuses the arm is the one case the next sentence keeps.
- passage: A read-first plan's base is the trunk, so its hand-over is ready and armed where the repository allows the arm.

### AQ001
- key: Expect a worker to read the seat's answer at once through its own `agentic_inbox` read of the record it sent, beside the answer's delivery at a turn boundary.
- class: mechanic
- source: plugins/grimoire/skills/architect/SKILL.md:85
- provenance: `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2 2026-11-03, from kit issue 764, where a worker read the seat's resolve notes at once and its answers hours later, and implemented from the notes' summaries.
- verdict: retire
- landed: `docs/plans/claude-kit_sender-reads-fate_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The answer is a record under the seat's label, which never breaks into a running turn and lands one per turn boundary, so a worker mid-section would otherwise read the resolve note long before the answer. The plugin attaches each answer to the record it answers as `answerRecords` on the worker's own `agentic_inbox` read, as the `agentic_inbox` entry under "Tools" in `plugins/personas/README.md` states. So the seat can rely on the answer being read on arrival, beside the delivery C027 describes.
- passage: The worker reads the answer at once in its own `agentic_inbox` read of the record it sent, beside the turn-boundary delivery.

### BE001
- key: Write the draft line knowing the persona plugin's `draft-body` guard refuses the ready when it reads a body opening with it, so a reworded line lets a draft's words go ready unrefused.
- class: rationale-example
- source: plugins/grimoire/skills/architect/SKILL.md:56
- provenance: `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2 2026-11-10, from the ASSISTANT persona's finding on pull request 1159 and the operator's words it relayed, quoted in that plan's `## Intent`; the guard is that plan's section 1.
- verdict: retire
- landed: `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The draft line and its fixed wording are C019's passage, and why a reworded line lets a draft go ready unrefused is on C019's reason line, so the rule text carries no sentence for it.
- reason: The host writes the body into the trunk's merge commit when the operator approves, and the trunk is never rewritten: trunk commit 07c16fdb0, the merge of pull request 1159, opens "This draft carries the plan". Six of the last 60 merged pull requests were finished plan runs whose body was never edited, so the finishing step's refresh alone did not hold. The sentence names the guard so the seat knows the line is load-bearing, since a reworded line leaves the guard refusing nothing. The guard and its failed-read direction are the persona plugin's and are not restated here.
- passage: The persona plugin's `draft-body` guard refuses the ready when it reads a body opening with that line, so a reworded line lets a draft's words go ready unrefused.

### BE002
- key: Give a pull request the seat hands over no draft line, writing that body without it or refreshing and reading back the body before the ready as finishing-work's refresh bullet states.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:60
- provenance: `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2 2026-11-10, its Approach passage The Draft Line.
- verdict: keep
- landed: `docs/plans/claude-kit_draft-body-never-goes-ready_spec_v1.md` section 2
- reason: The seat runs no finishing pass, so the finishing step's refresh never reaches the two pull requests it hands the operator itself, an abandonment's mark and a read-first plan (C021). A body still opening with the draft line would make the `draft-body` guard refuse the seat's own ready, and on a ready set through the web page it would show the operator a draft's words on a pull request he is meant to approve. A plan's draft stays a worker's, so an amendment pushed to it leaves the line in place and this rule does not reach it.
- passage: Its body carries no draft line: the seat writes its own hand-over body without it, then reads it back before the ready with the command finishing-work's refresh bullet in step 7 names.

### BP001
- key: Answer an item no by default, and let it earn a plan only by passing the worth test `grimoire:brainstorming` states under Worth Before Design.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:22
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`.
- verdict: keep
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- reason: The operator's frame of 2026-11-13, quoted in the plan's `## Intent`, is that the main job is saying no, and that plans were being written and run with no weighing of worth. A design seat that starts from yes writes a plan for every true finding; one that starts from no writes only what passes a ground. The test itself is the brainstorming skill's (its ledger's BP001 to BP006), so this sentence points at it and does not restate the grounds.
- passage: The seat's standing answer to an item is no, and an item earns a plan by passing the worth test `grimoire:brainstorming` states under Worth Before Design.

### BP002
- key: Put the worth test to every item before any design work, whatever brought it, and run its search over every repository the seat writes plans for.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:31
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The test meets an item whatever brought it, so no source is read as exempt: a backlog line or the seat's own reading is the source most likely to carry no failure. The seat writes plans across the fleet's repositories, so an earlier sighting or an open draft that already specifies the change may sit in any of them, and a search of one repository would miss it.
- passage: The worth test meets every item before any design work, whatever brought it.

### BP003
- key: Close an item that passes no ground with the reason in the answer, tell a sender with an open run to record a true finding as `Seen, not built:` in that run's Chapter, and write a true finding with no open plan to the seat's own memory store.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:33
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The operator ruled that a true finding stays in the plan where it was seen rather than in the backlog or an issue list. A sender's open run holds it on its Chapter, where the worth test's search finds it later. The seat's own reading and a sender with no open run have no plan to hold it, so the seat writes the memory record the worth test names, since a sender with no run may hold no store write. The record sits in the seat's own store, since memq resolves the store from the launch directory, so a session in the target repository weighs the same finding afresh and fails the same ground (the architect's ruling at the plan's finishing review, record `DEV-GRIMOIRE-e9f2ea3d-0566-4867-9b15-c360b8a6ecc1-22`).
- passage: Where an item that passes on no ground is true, the answer tells the sender to record it as `Seen, not built:` in the Chapter of the run that saw it, where that run is still open.

### BP004
- key: Set no cap on the plans the seat writes, read the counts of items weighed, plans written, changes batched and items declined as a reading, and answer a climbing count with a stricter test, never a quota.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:26
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`.
- verdict: retire
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The operator ruled against a fixed budget: ten urgent things in three days should all be done. A quota would refuse a passing item for a count's sake, so the counts inform the test's strictness instead of replacing it.
- passage: No cap bounds the plans the seat writes. The counts of items weighed, plans written, changes batched and items declined are a reading, and a count that climbs is answered with a stricter test, never with a quota.

### BP006
- key: Send the operator one weekly summary of items weighed, plans written, changes batched and items declined with each reason, and open drafts against the week before, by a `routine_add` routine on the persona surface or on ask in a kit session, keeping no separate declined list.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:86
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The operator ruled that a weekly summary is more than adequate. It is the one place the operator sees what the seat declined, so each declined item carries its reason, and the summary is read from the records rather than from a second list that could drift from them. A kit session has no routine, so it gives the summary when asked.
- passage: Once a week the seat sends the operator one summary: the items it weighed, the plans it wrote, the changes it batched and the items it declined, each declined item with its reason, and the count of open drafts against the week before. On the persona surface a weekly routine carries it, added with `routine_add`. A kit session gives it when the operator asks.

### CH001
- key: Name the unlanded pull request a plan needs on brainstorming step 9's `Needs pull request:` line, still open the plan's draft on the trunk, and name that pull request in the report to the coordinator persona so the coordinator can order the plan behind it.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:70
- provenance: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1 2026-11-21, on the operator's answer of 2026-11-21 on the architect's channel, quoted under the Rulings of that plan's `## Intent` ("Yes, that's fine."), from kit issue 1478, where the seat wrote two plans on 2026-11-21 each with a start of its own.
- verdict: retire
- landed: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The seat wrote plans that need another plan's unlanded pull request and had no rule for them, so each carried a start the seat invented. The line and its owner are stated at the spec write (the brainstorming ledger's CH001), and this sentence points there and restates none of the walk. The draft still opens on the trunk because the needed pull request can still be a draft at the write, and a draft never sits on a draft; the worker's start walk moves it once that pull request reads ready. The report names the needed pull request because the coordinator orders the worker's queue from the seat's report, and a follow-up started ahead of the plan it needs meets a draft and stops with a `BLOCKED` (the executing-work ledger's CH003 under the starting.md heading).
- passage: A plan needing an unlanded pull request names it on `brainstorming` step 9's `Needs pull request:` line, and its draft still opens on the trunk. The seat's report to the coordinator persona names that pull request, so the coordinator can order the plan behind it.

### CR001
- key: Once the plan's draft pull request opens, run `board-item.js link` with its address on the plan's DevOps board item, as `curating-docs/references/board.md` states.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:71
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 2, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: The seat opens the draft for every plan it writes, and the draft opened is one of the item's seven moments, so the seat meets the act where it opens the draft. The owner file, the curating-docs skill's `references/board.md`, states the rule whole (CR001 to CR010, CV001 and CV002 under its heading in the curating-docs ledger), so this sentence names the act and points there, and restates none of what a printed line means, the records or the exclusions.
- passage: Once the draft opens, the seat runs `board-item.js link` with its address on the plan's DevOps board item, as `curating-docs/references/board.md` states.

### CV001
- key: Pass `link` the `--area` given to `create`, the word the draft's title carries, and the `--title` given there, which is given only where the plan's name alone would not tell a teammate what the item delivers and kept to 3 to 8 words.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:71
- provenance: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 12 as Chapter 5's close pass amended it, on the operator's ruling of 2026-12-11, "Yes, they can be slightly longer, because other people need to understand from it, but if it's too long it's confusing.", relayed by the plan's author in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-25, and the `--area` and `--title` checks `plugins/grimoire/scripts/board-item.js` makes.
- verdict: retire
- landed: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The seat runs `link` once the draft opens (CR001), and a `link` on a plan whose create stayed owed takes `create`'s steps, so it passes the words it gave `create` or the item it makes takes another title. The area word is the draft title's, so a teammate reads one subject on the board and on the pull request. The title is given only where the plan's name would not tell a teammate what the item delivers, and its 3 to 8 words are the bounds the script's `--title` check holds, the upper one on the operator's ruling that a title too long confuses. The owner file, the curating-docs skill's `references/board.md`, states the rule whole (CR006 under its heading in the curating-docs ledger), so this sentence states only the seat's act.
- passage: It passes `link` the `--area` it gave `create`, the word the draft's title carries, and the `--title` it gave there, which it gives only where the plan's name alone would not tell a teammate what the item delivers and keeps to 3 to 8 words.

### CR002
- key: Name the plan's board item in the seat's report of the plan, in the form `curating-docs/references/board.md` gives.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:84
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 2, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: The report is where the operator and the coordinator persona learn what the seat wrote, so naming the item there lets them find it on the DevOps board. The owner file gives the form, the item as its board and id or the words that the machine has no DevOps board (CR006 under its heading in the curating-docs ledger), so the sentence points there.
- passage: The report also names the plan's board item, in the form `curating-docs/references/board.md` gives.

### CU001
- key: Head the architect skill's table of reference files `## Contents`, under the opening paragraph.
- class: mechanic
- source: plugins/grimoire/skills/architect/SKILL.md:10
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The placement rule puts the table under the opening paragraph at or above line 40, inside the part of a main file a compacted session keeps, so a session holding the skill sees which reference file to open at which moment (CU003 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger).
- passage: ## Contents

### CU002
- key: Read references/joining-a-draft.md before a passing change joins an open draft the seat wrote; it holds Batches by Area.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:14
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: Batches by Area binds at one moment, a passing change about to join a draft the seat wrote, so it sits in a reference file read at that moment (CU002 under the writing-skills heading). The test of a started draft and the ask on a reported draft are read at that moment and also where a finding amends a plan of the seat's own, a moment of a different procedure, so they stay in the main file under Started Drafts and the row names neither (BP005). The row names the heading, since Answering Records and `docs/architecture.md` point at the passage by it.
- passage: | [references/joining-a-draft.md](references/joining-a-draft.md) | before a passing change joins an open draft the seat wrote | `## Batches by Area`: the draft a change joins, the join on the coordinator persona's answer and the end of its hold, the amended draft's sections, queue record and task entry, and the ten-section bound |

### CU003
- key: On the persona surface, read references/goal-tree.md before adding, pausing, resuming or closing a goal entry or filing an ask, and after a restart; it holds One Entry per Plan.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:15
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: One Entry per Plan binds only on the persona surface, at the seat's acts on its goal tree and at a restart, and Two Surfaces says it does not reach a kit session, so the moments are one procedure one seat runs (CU002 under the writing-skills heading). The row names the heading Two Surfaces points at.
- passage: | [references/goal-tree.md](references/goal-tree.md) | on the persona surface, before the seat adds, pauses, resumes or closes a goal entry or files an ask, and after a restart | `## One Entry per Plan`: the plan entry and its add, the ask that pauses it and its return to pending, its close with `goal_done`, the turn that ends at a change of entry, the `goal_status` read after a restart, and the entry a worker's record or a relayed finding admits |

### CU004
- key: Read references/abandonment.md when a plan the seat wrote is no longer to run; it holds Abandonment.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:16
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: Abandonment binds at one moment, a plan the seat wrote no longer to run, so it sits in a reference file read at that moment (CU002 under the writing-skills heading). The row names the heading.
- passage: | [references/abandonment.md](references/abandonment.md) | when a plan the seat wrote is no longer to run | `## Abandonment`: the coordinator persona told first, the Abandoned mark, the pull request closed and the board item moved, the mark for a plan already on the trunk, and the child retargeted with the marked branch merged into its branch |

### CU005
- key: Read references/rationale-ledger.md before changing a rule in a document this skill owns; it holds one heading per document the skill owns.
- class: pointer
- source: plugins/grimoire/skills/architect/SKILL.md:17
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The ledger sits in the skill's `references/` folder, and the placement rule gives the table one row per reference file (CU003 under the writing-skills heading). The ledger's own opening paragraph names the moment a session reads it, before changing a rule.
- passage: | [references/rationale-ledger.md](references/rationale-ledger.md) | before changing a rule in a document this skill owns | one heading per document this skill owns, this file and each reference file above: the rationale entry for each claim, keyed by the claim's sentence, retired claims included |

### CU006
- key: Read a reference file again before the step it serves where it was read before a compaction.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:19
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10, copying the sentence `plugins/grimoire/skills/executing-work/SKILL.md` carries under its own table, one copy per table by design.
- verdict: retire
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: cut by the plan author's ruling of 2026-12-10 in docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md; the compaction notice in plugins/grimoire/hooks/session-start.js states it.
- reason: A compaction drops what a read loaded and re-attaches only the invoked skill's main file (`docs/harness-assumptions.md`, the compaction entries), so a reference file read before it is no longer in context.
- passage: A reference file read before a compaction is no longer in context, so read it again before the step it serves.

### CU007
- key: Close no abandoned plan's pull request, move no board item to abandoned, retarget no child pull request, and merge the marked branch into no child's branch or push it, before reading references/abandonment.md.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:77
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: Closing the pull request, the board move, the retarget, and the merge into a child's branch with its push each write to a surface the operator or another session depends on, so each is inside the doctrine's stop-for-a-yes test, and the passages that bound them now sit in a reference file. The placement rule has the main file keep one sentence naming the acts and the file (CU004 under the writing-skills heading), so a session that has not opened the file does not take an act on the main file alone.
- passage: The seat does not close an abandoned plan's open pull request, move its board item to abandoned, retarget a child pull request to the abandoned plan's base, merge the marked branch into that child's branch or push that child's branch before it has read `references/abandonment.md`.

### CW001
- key: Name the plan's `Feature Pack:` mark in the report as `documentation pack: yes` or `documentation pack: no` with one line of reason, and have the session holding the plan edit the header line when the operator's word changes the mark.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:83
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 2026-12-11, item 3, on the operator's question of 2026-12-11 quoted in that plan's Intent, "But who decides? You write the plans after all.", which the seat answered that the author decides by a stated test and his word overrules it. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The author sets the mark by step 9's test (CW001 under the `references/writing-the-spec.md` heading of the brainstorming ledger), and the operator reads the report, not the plan's header, so the report is where he sees the call and can overrule it before the finish spends the pack's tokens. The one line of reason lets him judge the call from the report alone, and it carries the close-call note step 9 asks for. The session that holds the plan edits the line because the plan document is the source of truth a later step reads, and a word on a channel alone never reaches it.
- passage: The report names the plan's `Feature Pack:` mark as `documentation pack: yes` or `documentation pack: no`, with one line of reason.

### CW002
- key: Name the plan's `QA Review:` mark in the report as `QA review: yes` or `QA review: no` with one line of reason, have the session holding the plan edit the header line when the operator's word changes the mark and write the `## QA Review` section on a change to `yes`, and read a section left under a line changed to `no` as no fault.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:85
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 4, on the operator's ask of 2026-12-11 recorded in that section, for a guide on how and what to test where a plan has parts a person can test by hand. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9
- reason: The author sets the mark by step 9's test (CW002 under the `references/writing-the-spec.md` heading of the brainstorming ledger), and the operator reads the report, not the header, so the report is where he sees the call and overrules it, as for the pack's mark (CW001). A change to `yes` needs the section, since the plan contract faults a plan marked `yes` without one and the guide at the finish is written from it. A change to `no` leaves the section harmless, so the session spends no edit removing it and the contract reads no fault there.
- passage: Beside it the report names the plan's `QA Review:` mark as `QA review: yes` or `QA review: no`, with one line of reason.

### DP001
- key: Where a plan was written on a goal persona's ask, name the plan's filename and its pull request link in full in the answer to that persona.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:75
- provenance: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2 2026-12-21, on the operator's words of 2026-12-20 quoted in that plan's `## Intent`.
- verdict: keep
- landed: `docs/archive/grimoire_goal-personas-wait-chase-close_spec_v1.md` section 2
- reason: The goal persona waits on a plan by pausing its step with the plan's pull request link as `pullRequest` (DJ001 under the goal-holder ledger), and the pause refuses a value off the link form, so a bare number leaves it nothing to pause on. It holds no checkout and reads the pull request no other way. Its chase matches the plan's `docs/plans/` path against the events log's `plan-started` lines (DP001 under the goal-holder ledger), so the filename is what it reads a start by.
- passage: Where a plan was written on a goal persona's ask, the seat's answer to that persona names the plan's filename and its pull request link in full, since the persona pauses on that link.

### DQ011
- key: Have a plan in the kit's repository whose only held surface is a start file edit the role skill's start file grant covers name that grant in place of the operator's word, say the merge is the operator's own read and the pull request is not armed, and say the worker asks the operator where the grant does not resolve.
- class: rule
- source: plugins/grimoire/skills/architect/SKILL.md:67
- provenance: `docs/archive/grimoire_start-file-standing-grant_spec_v1.md` section 1 2026-12-21, on the operator's message of 2026-12-21 on the architect persona's channel, message 1584430224228098112, and his page answer of the same day, message 1584465418775564359, both quoted in that plan's `## Intent`, that a plan using the grant keeps its merge for his own hand.
- verdict: keep
- landed: `docs/archive/grimoire_start-file-standing-grant_spec_v1.md` section 1
- reason: AB002 has the seat name the operator's word for a held surface, which would send every start file plan to him and leave the grant unused. The grant's further condition reads the plan's Branch-and-PR model and a `Dispatch Authorization` that reserves the merge (DQ007 under the role ledger's `references/grants.md` heading), so the seat writes that reserve, or the worker cannot run on the grant. The fallback line tells the worker what holds where the record, its author or a condition fails, so a plan written for the grant never reads as needing no word. A plan reaching any other held surface, or a start file edit the grant does not cover, still names the operator's word, as AB002 states.
- passage: A plan in the kit's repository whose only such surface is a start file edit the role skill's start file grant covers names that grant in its place, says the merge is the operator's own read and the pull request is not armed, and says the worker asks the operator where the grant does not resolve.

## plugins/grimoire/skills/architect/references/joining-a-draft.md

This document is the reference file of the architect skill that the seat reads before a passing change joins an open draft it wrote. It owns Batches by Area: the draft a change joins, the join on the coordinator persona's answer and the end of its hold, the amended draft's new or widened sections, queue record and task entry, and the ten-section bound. Load class: `named-trigger` - the skill's main file names it in its contents table, to be read before a passing change joins an open draft.

Written on 2026-12-10 by section 2 of `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md`, which moved this text out of the architect skill's `SKILL.md`: each live entry below keeps the id it carried under the `SKILL.md` heading, and its `source:` line is read at that section's tree rather than at the commit its id layer names. BP005 re-quoted to the text as it now reads, without the reason sentences and example phrases the section cut, each verdict as it stood. Its fix round 1 on the same day returned the test of a started draft and the ask on a reported draft to the main file, which reads them also where a finding amends the seat's own plan, so BP005 carries one `source:` line per passage and the file's moment is the one batching procedure. The `CU` entry below records this file's opening line, which that section added. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 2 on 2026-12-13, from kit issue 1460, which lets a joining change widen a section whose list it extends: DF001 added under the plan's letter DF, and BP005 narrowed in place to the other changes, its fourth passage split around DF001's sentences and its `SKILL.md` source re-pointed to line 37, where that passage now starts. The sentences join line 9, so no line of the source moved.

### BP005
- key: Add a passing change of one or two sections to an unstarted open draft in its area and repository, a reported draft only once the coordinator persona answers whether it is queued and, where the seat queues on its own, that no worker has taken it and its entry is held, and at a lower level only a draft not yet queued, which takes no hold, as new sections, save a change extending a list a section already owns, which widens that section (DF001), with its why, rulings, Goal sentence, brief and Test Reserve brought level, its queue record riding the autonomy level and replacing the earlier one, worked as one task entry, holding a batch to at most ten sections; give a larger change, one past ten or one with no such draft its own plan.
- class: rule
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:7
- source: plugins/grimoire/skills/architect/SKILL.md:37
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:7
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:9
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:9
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:11
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`, and on the architect's rulings of the same day, record `DEV-GRIMOIRE-e9f2ea3d-0566-4867-9b15-c360b8a6ecc1-18`, on section 2's review, which gave the started test its ask, the queue record its autonomy level and the batch its task entry, and on the rulings of its round 2, record `DEV-GRIMOIRE-e9f2ea3d-0566-4867-9b15-c360b8a6ecc1-20`, which made the ask a hold on any reported draft, and on the ruling at the plan's finishing review, record `DEV-GRIMOIRE-e9f2ea3d-0566-4867-9b15-c360b8a6ecc1-22`, which stated the self-queue and lower-level cases apart. Narrowed in place on 2026-12-13 by section 2 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, from kit issue 1460, to a change that extends no list a section already owns, which DF001 holds; its fourth passage is split around DF001's sentences, its words unchanged.
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 2; 8915c9ebd section 2
- reason: The operator ruled that batching by area would help, since each plan pays its own reviews, finishing run and approval. A started draft is excluded because its worker reads the plan at its anchor and a new section would land under a run already in flight. The new sections keep their own review so a batch skips no review. Ten sections bound a batch so one worker run finishes it. A reported draft's worker may have pushed nothing yet, so the branch alone cannot show it unstarted and the coordinator, which holds the queue, answers instead, and holds the entry until the fresh record arrives so no worker starts while the seat writes. Below the self-queue level a draft joined is not yet queued, so it has no entry to hold and is queued at the anchor the seat's report names once the operator says yes. The handshake states the practice the seat ran on five draft folds on 2026-11-13. The queue record rides the autonomy level because a batch into a queued draft widens a plan the operator agreed to, and the fresh record replaces the earlier one because `goal_add` holds no check for a plan path already on the tree. The batch is a task entry because the draft keeps its one plan entry and the controller starts a turn only on an active entry (C023). The area is the title's prefix because every draft's title already names it (Draft Pull Request, C019).
- passage: A passing change of one or two sections joins an open draft in its area before it gets a pull request of its own. The draft is one the seat wrote, in the same repository as the change, and its area is the part of the system its pull request title names in its prefix. Before a change joins a draft, the seat reads the draft's branch.
- passage: A draft whose plan holds a Chapter, or whose branch holds a file outside the plan and its brief, is started and takes no new section. Before it touches a reported draft the seat asks the coordinator persona whether the draft is queued and, where it is, to hold its entry.
- passage: Where the level lets the seat queue on its own, it joins the change only on the coordinator persona's answer that no worker has taken the draft and that its entry, where it has one, is held. That hold ends when the fresh `[QUEUE]` record arrives or the seat tells the coordinator persona it has left the draft as it was.
- passage: The change goes in as new sections on the draft's branch.
- passage: Each new section opens with its why in one paragraph, and the change's rulings are appended to the draft's Rulings. The draft's Goal gains one sentence for the change, its brief is brought level, and its Test Reserve rises by what the new or widened sections need. Its title and file name stay. The new or widened sections take the review they would have taken as a plan of their own. The amended draft's queue record rides the seat's autonomy level, as Answering Records states for a newly written plan. Where the level lets the seat queue on its own, it sends a fresh `[QUEUE]` record naming the new anchor, and that record says it takes the place of the draft's earlier one and the worker drops the earlier entry. At a lower level a change joins only a draft the coordinator's answer says is not yet queued. Such a draft has no entry and takes no hold. It waits for the operator's yes as it did, and it is then queued at the anchor the seat's report of the amended draft names. A change whose area holds only queued drafts takes its own plan. The batch is one entry on the seat's goal tree while it is worked, of kind task, since the draft keeps the one plan entry it has. Its objective names the repository, the branch, the draft and the change, and it closes with `goal_done` in the turn that reports the amended draft.
- passage: A batch holds at most ten sections in all, so one worker finishes it in one run. A change that would carry it past ten takes its own plan, and so does a larger passing change, and one with no such draft open.

### CU001
- key: Open the reference file holding Batches by Area with the moment a session reads it.
- class: mechanic
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:3
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The placement rule has a reference file's first sentence say when a session reads it (CU002 under the writing-skills heading), so a session that opens the file without the contents table in hand learns its moment.
- passage: Part of the architect skill, read before a passing change joins an open draft the seat wrote.

### DF001
- key: Where a joining change extends a list an existing section of the draft already owns, widen that section in place and bring its acceptance figures and the Goal's figures level, that being the whole test of a change of the same kind; give it all a new section owes, the Goal's sentence among them, save that its own why paragraph gains the change's why, count it as one added section toward the one or two sections a change holds and the ten a batch holds, and widen no started draft.
- class: rule
- source: plugins/grimoire/skills/architect/references/joining-a-draft.md:9
- provenance: `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 2 2026-12-13, from kit issue 1460, where the seat joined 160 more retired items to an open draft whose section 1 already owned the list, widened that section and declared the departure from the rule's one form.
- verdict: keep
- landed: eed3d4ccd section 2
- reason: New sections for a change that extends a list a section already owns would leave that section's acceptance figures counting the old list, so five of them would have read false in the draft issue 1460 reports. Widening the section keeps one owner for the list and its figures. The test is the list alone, so the seat judges no other likeness and any other change takes new sections as BP005 states. A widened section owes what a new one owes, since it changes the plan the worker runs as much as a new section does, and the review, the rulings, the brief, the Test Reserve and the fresh queue record guard that change the same way. Its why paragraph gains the change's why, since the section already opens with one and a second would split its reasons. It counts as one added section toward both bounds, since the bounds keep a batch to one worker run and a widening adds work to that run. A started draft's worker reads the plan at its anchor, so a widening there lands under a run in flight, as a new section would.
- passage: A change that extends a list an existing section already owns instead widens that section in place, and the section's acceptance figures and the Goal's figures are brought level. That is the whole test of a change of the same kind, and any other change takes new sections. A widened section owes all a new section owes below, the Goal's one sentence among them, save that its own why paragraph gains the change's why, and it counts as one added section toward the one or two sections a change holds and the ten a batch holds. A started draft takes no widening, as it takes no new section.

## plugins/grimoire/skills/architect/references/goal-tree.md

This document is the reference file of the architect skill that the seat reads on the persona surface at its acts on its goal tree. It owns One Entry per Plan: the plan entry and its add, the entries an approved effort's later plans take, the ask that pauses it with the fixed reason and its return to pending, the refused ask, the entry closed with `goal_done`, the turn that ends where the active entry changes, the `goal_status` read after a restart, and the entry a worker's record or a relayed finding admits. Load class: `named-trigger` - the skill's main file names it in its contents table, to be read on the persona surface before the seat adds, pauses, resumes or closes a goal entry or files an ask, and after a restart.

Written on 2026-12-10 by section 2 of `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md`, which moved this text out of the architect skill's `SKILL.md`: each live entry below keeps the id it carried under the `SKILL.md` heading, and its `source:` line is read at that section's tree rather than at the commit its id layer names. C011, C012 re-quoted to the text as it now reads, without the reason sentences and example phrases the section cut, each verdict as it stood. Its fix round 1 on the same day returned an abandoned plan's entry close to the main file, which reads it also at an abandonment, so C011 carries one `source:` line per passage. The `CU` entry below records this file's opening line, which that section added. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 2 on 2026-12-13, on the operator's ask of 2026-12-12, which has the seat add an entry for every later plan of an approved effort in the turn it adds the first: DF001 added under the plan's letter DF for the new paragraph after C009's, and C009 narrowed in place to save that later plan's entry, which DF001 names the plan's one entry. The paragraph moves every later line of the source down by 2, so the `source:` lines of C010, C011, C012, C013 and AZ001 are re-pointed to the lines their passages now start.

### C009
- key: Add one goal entry per plan, create the tree first where none exists, and report rather than work an entry the seat did not add.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:7
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's goal_create and goal_add sentences and its planner sentence; the plugin README's architect launch passage, which states that the plugin's promotion of a turn record into a plan entry skips the architect. Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, which dropped the turn bound. Rewritten in place on 2026-11-10 by `docs/archive/claude-kit_architect-entry-on-worker-record_spec_v1.md` at its finishing pass, which added the refused create with an ask open. Narrowed in place on 2026-12-13 by section 2 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, on the operator's ask of 2026-12-12, to save a later plan's entry, which DF001 holds.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: eed3d4ccd section 2
- reason: The plugin promotes no turn record into a plan entry for this seat, so the explicit add is the only route to an entry, and an entry the seat did not add is the planner's rather than a plan anyone asked for. The objective's facts are what a restarted seat reads to take the entry up again (C012). A later plan's entry is added before its plan has a branch or a draft pull request, so its objective cannot name them, and DF001 states where they go instead. The turn bound went on 2026-10-19: the operator sets the seat's level to plan-and-start under that plan's Operator Verification, so `goal_add` succeeds in any turn, and the promotion route still skips the seat (`promotePlanTouchingRecord` in `plugins/personas/hooks/records.ts`).
- passage: Every plan the seat writes is one entry on its goal tree, from ask to draft pull request. The seat adds it with `goal_add`, kind plan, its `planPath` the plan's path under `docs/plans` and its objective naming the repository, the branch and the draft pull request, save a later plan's entry the next paragraph states. Where the store holds no tree, the seat creates one first with `goal_create` in the same turn, its objective the seat's design work for the fleet. Where an ask is open and no tree exists, the plugin refuses that create in a turn a worker's record started, so the seat works the ask with no entry and its answer says so. The plugin promotes no turn record into a plan entry for this seat. The add is the only route. An entry on the tree the seat did not add is the planner's. The seat reports it to the operator and the coordinator persona rather than working it.

### C010
- key: File the question with `ask_open` when the plan's ask needs the operator, pause the entry in the same turn with `releasedBy` `operator` and the reason `waits on the operator: ask <id>`, close the ask as answered in the turn that brings the answer so the plugin returns the entry to pending, and leave an entry a resume displaced to restart from the queue.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:11
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's pause and resume sentences. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 2026-11-09, on the operator's words of 2026-11-08 quoted in that plan's `## Intent`. Amended by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 2026-11-11, where a pause names its releaser and a resume returns the active entry to pending. Amended by `docs/archive/claude-kit_paused-entry-follows-its-ask_spec_v1.md` section 3 2026-11-22, where the plugin returns a paused entry to pending at the answered close of the ask its reason names.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1
- landed: `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6
- landed: `docs/archive/claude-kit_paused-entry-follows-its-ask_spec_v1.md` section 3
- reason: The controller starts a turn on an active entry after a quiet interval, so an active entry waiting on the operator spends turns on nothing. A pause reason in prose shows the operator "paused" with nothing to act on, while the ask carries the question, a recommendation and a closing act, so the ask is the wait's one record (AZ001 under the operating-instructions ledger) and the reason names its id for the coordinator's lost-wait check (AZ001 under the coordinator ledger). The reason takes a fixed shape because the plugin writes pause reasons of its own, so the coordinator's lost-wait check (AZ001 under the coordinator ledger) matches the shape and the id rather than the operator's name. The plugin refuses a pause with no `releasedBy`, and the seat names `operator` because his answer releases the entry, which the coordinator's stall read (BK001 under the coordinator ledger) reads. A resume returns whatever was active to pending, and the plugin restarts it once the resumed entry completes or is paused (the plugin README's "Queued work stays pending"), so the seat takes no step for it. The plugin ties a pause to the one open ask its reason names, and that ask's answered close by the owner's `ask_close` returns the entry to pending in place (the plugin README's "A pause tied to an ask"), so the seat closes the ask and takes no resume. An answer record on a reader's or a worker's ground closes the ask and releases nothing (the answer record's close in `plugins/personas/hooks/controller-tick.ts`), and a close with no answer never releases, so an ask closed either way over a paused entry is filed again and the entry tied to it by a `repend` and a fresh pause: a pause is refused on a paused entry (`goal_edit` in `plugins/personas/hooks/tool-call.ts`) and the load links only an entry holding no link (`enforceInvariants` in `plugins/personas/hooks/agent-state.ts`). An entry no pause tied to the ask is not returned by its close, which `ask_close`'s `released` list shows by leaving it out, so the seat repends that entry by hand. A `goal_resume` after that close finds the entry pending and changes nothing (`goal_resume` in `plugins/personas/hooks/tool-call.ts`). A resume in its place would start the entry at once and set the active entry aside in the middle of its turn, the alternative the plan's `## Intent` refuses.
- proposed: When the plan's ask needs the operator, for a decision or a repository's remote URL, the seat files the question with `ask_open`. In the same turn it pauses the entry with `goal_edit`, its `releasedBy` `operator` and the reason naming the ask's id in the fixed shape `waits on the operator: ask <id>`. It closes the ask as answered in the turn that brings the answer, and the plugin returns the entry to pending where the pause named that ask. Where the entry stays paused and `ask_close`'s result names it nowhere in `released`, no pause named the ask, and the seat returns the entry with `goal_edit` `repend`. Where `goal_status` prints the entry paused with its ask closed or gone, the entry still waits on the operator's answer. The seat files the ask again and ties the entry to it as a refused ask below is tied, and the closed-recently refusal below stands on no such answer.
- passage: When the plan's ask needs the operator, for a decision or a repository's remote URL, the seat files the question with `ask_open`. In the same turn it pauses the entry with `goal_edit`, its `releasedBy` `operator` and the reason naming the ask's id in the fixed shape `waits on the operator: ask <id>`. It closes the ask as answered in the turn that brings the answer, and the plugin returns the entry to pending where the pause named that ask. Where the entry stays paused and `ask_close`'s result names it nowhere in `released`, no pause named the ask, and the seat returns the entry with `goal_edit` `repend`. Where `goal_status` prints the entry paused with its ask closed or gone, the entry still waits on the operator's answer. The seat files the ask again and ties the entry to it as a refused ask below is tied, and the closed-recently refusal below stands on no such answer.
- passage: The controller starts turns on an active entry after a quiet interval, and none on a paused one. A `goal_resume` returns the active entry to pending. The plugin restarts it once the resumed entry completes or is paused, so the seat leaves it to the queue.

### C011
- key: Close the entry with goal_done in the turn that reports the draft pull request number, close an abandoned plan's entry with goal_done saying abandoned and why, never with a drop, and end the turn where goal_done or goal_resume leaves active an entry other than the one the turn started on.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:13
- source: plugins/grimoire/skills/architect/SKILL.md:53
- source: plugins/grimoire/skills/architect/references/goal-tree.md:15
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's goal_done and abandonment-entry sentences; the plugin README's root-completion passage, which completes a root by itself only where at least one entry under it is complete. Amended by `docs/plans/claude-kit_architect-turn-ends-with-entry_spec_v1.md` section 1 2026-11-18, from kit issues 1248 and 1249, where the seat ends its turn when `goal_done` or `goal_resume` changes its entry.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: e375b36f section 1
- reason: A root completes by itself only once an entry under it is complete, so a dropped entry leaves nothing that completes the root, while a completion with a note leaves a record of why the plan ended. The literal's own reason, that a root with no completed entry is planned by the controller, has no source in the plugin README and is not carried. The plugin records the entry a turn started on at the turn's start and holds it until the turn ends (`turnLeafId` in `plugins/personas/hooks/index.ts`). It files an ask under that entry, and under the entry active at the act only where the turn started on none (the `ask_open` serve in `plugins/personas/hooks/tool-call.ts`). It records a pull request going ready only for the plan that entry sits under, and not where the host answers that the pull request does not change that plan's document (`turnPlanHolderOf`, and `prReadyHook` in `plugins/personas/hooks/guards/after-hooks.ts`). So a pull request of another plan made ready in that turn is recorded for no plan, or for the start entry's plan where the host could not be asked, and a turn that started on no entry records none. A record the plugin labels a coordinator's at delivery, sent with neither `urgent` nor `quiet`, waits for the running turn to end (the plugin README's "Reach it while it is busy"). The rule is wider than the plugin's own end-the-turn sentence, which `goal_done` prints only where one plan hands over to another. A turn that started on one entry and works another files the second's asks under the first, records no ready for the second's plan where the two sit under different plans, and holds the coordinator's record back until it ends. A turn that started on no entry has no entry to misfile under: its asks follow the active entry, so it carries on, though it records no ready and holds the record back like any other. It was seen three times: on 2026-11-11 on SCOTT-CLAUDE an ask landed under an earlier, complete plan's entry and a `pr-ready` event under the plan the turn started on (issue 1248); on 2026-11-12 on NEO-CLAUDE a coordinator's record with a security-class item waited hours behind one turn (issue 1249); on 2026-11-17 on SCOTT-CLAUDE a turn that closed a groom task carried on into a plan entry, and its next ask stands under the closed task. The turn closes with neither lead, as `goal_done`'s own hand-over sentence asks, since the turn is neither waiting nor blocked: a lead lands on the entry the turn started on, so after `goal_resume` it can hold that entry once it is active again.
- passage: The entry closes with `goal_done` in the turn that reports the draft pull request number, the note naming the number.
- passage: An abandoned plan's entry on the seat's goal tree closes with `goal_done`, as a reported plan's entry does, in the stretch that closes its draft, the note saying abandoned and why, never with a drop.
- passage: The seat works the active entry only in a turn that started on it or on no entry. Where `goal_done` or `goal_resume` leaves active an entry other than the one the turn started on, the seat ends the turn, whatever the result says. First it finishes any report it owes and a closed entry's remaining acts. Its closing text opens with neither `WAITING:` nor `BLOCKED:`. It takes up the entry now active only in the next turn that starts on it. A turn that started on no entry carries on through every change of entry. In a turn that started on an entry, the plugin files an ask under that entry. It records a pull request going ready for no plan but that entry's. A coordinator's record sent without `agentic_say`'s `urgent` or `quiet` flag waits for the running turn to end.

### C012
- key: After a restart, read goal_status before any new ask and take up the active entry where its objective says it stopped.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:17
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's restart sentence. Rewritten by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 2026-11-11, where a new ask's entry queues behind the active one.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6
- reason: The tree outlives the session, so an ask half-worked before a restart is still active there. A plan entry's `goal_add` activates the new entry only where no entry is active and leaves an active one as it is (`plugins/personas/hooks/records.ts`, the add's activation step), so a new ask taken first queues its entry pending behind the old one. Every turn the seat then spends on the new ask runs with the old entry active, the entry the `[GOAL TREE]` block names (the plugin README's "Queued work stays pending"), so the old entry reads worked on while it is not.
- passage: After a restart the seat reads `goal_status` before any new ask and takes up the active entry where its objective says it stopped.

### C013
- key: Read the plugin's goal tool descriptions and the README's plan-entries passage for what the plugin does with the entry, take an entry on a worker's record and none on a reader record, and work a coordinator-relayed finding or proposal at propose with none, saying so in the answer.
- class: pointer
- source: plugins/grimoire/skills/architect/references/goal-tree.md:19
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's sentences on the round budget, the propose-level admission, the document read and the root's completion, which the plugin README's "Plan entries: judged from the record" section and its architect launch passage state. Rewritten in place on 2026-10-30 by `docs/plans/claude-kit_read-first-handover_spec_v1.md` section 2, which cut gloss from the passage. Rewritten in place on 2026-11-09 by `docs/archive/claude-kit_architect-entry-on-worker-record_spec_v1.md` section 1, which replaced the no-entry clause once the plugin's gate admitted the entry on a worker's record, and kept it for a finding or proposal the coordinator persona relays at propose.
- verdict: rewrite
- landed: 4021937d section 2
- reason: Those sentences state what the plugin does, so under the plan's split rule they stay with the plugin and the skill points at the surface a session holding the tools reads. The worker's-record and reader-record clause stays here because it is the seat's conduct on what the plugin admits.
- passage: The plugin's goal tool descriptions and the "Plan entries: judged from the record" passage of `plugins/personas/README.md` state what it does with the entry. A design ask that arrives as a worker's record takes its entry at `propose` as one from the coordinator persona does, and at the two higher levels under the level's hold or record, and a reader record takes none, since the seat starts no design work on it. A finding or proposal the coordinator persona relays still admits no entry at `propose`, so the seat works it with none and its answer says so.

### AZ001
- key: Treat an entry the seat itself paused on a wait for the operator, whose reason names neither an ask nor a refusal, as a defect and fix it in the turn it is found, by filing the ask or resuming the entry; where the ledger refuses the ask, carry the question in the turn-closing text, name in the reason the already-open ask's id where the refusal points at one and otherwise the refusal, count that entry no defect, file the ask in the first turn the ledger admits one and in that turn `repend` the entry and pause it again with the reason in the fixed shape, and resume the entry on the standing answer where the refusal says the same question closed recently.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:11
- provenance: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 2026-11-09, on the operator's words on the architect channel of 2026-11-08 quoted in that plan's `## Intent`, and the screenshot he sent the same day of a plan reported as "paused on me" whose release had been given to the coordinator and lost between personas. Rewritten by `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6 2026-11-11, where the reason's rewrite is a `repend` and a fresh pause.
- verdict: rewrite
- landed: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1
- landed: `docs/archive/claude-kit_stalled-entries-visible-and-recoverable_spec_v1.md` section 6
- reason: A paused entry with no ask is a wait with no record the operator can act on, the case his screenshot showed: a plan reported as paused on him whose release reached the coordinator and never the worker. The seat that finds it holds the entry, so it can file the ask or resume the entry at once, where the coordinator's pass (AZ001 under the coordinator ledger) can only report it. The fix is either act because a pause whose wait has ended should resume, and one still waiting should have its record. The defect covers only an entry the seat paused on a wait for the operator, since the plugin pauses entries from the operator's line, on a plan switch and at the turn budget with reasons naming no ask, and resuming one of those would undo the operator's own pause. The ledger refuses asks past 16 open, 20 if blocking or report (`plugins/personas/hooks/agent-state.ts`), so the refusal is named in the reason and the question goes out in the turn-closing text, the doctrine's fallback, and the entry waits with its record on the thread. The refusal is not permanent, so the seat files the ask at the first admitting turn and rewrites the reason, which is what moves the entry off the coordinator's refused-wait line (AZ001 under the coordinator ledger) and onto the one-record shape. No tool rewrites a paused entry's reason, `repend` clears it and a pause is refused on a paused entry (`goal_edit` in `plugins/personas/hooks/tool-call.ts`), so the rewrite is a `repend` and a fresh pause in one turn. `ask_open` also refuses where the same question is already open or closed recently (`tool-call.ts`, the `already-open` and `reask` refusals): an open twin is the wait's record, so the reason names its id, and a recent answer stands, so the entry resumes on it. A release is given only by the operator's answer (AZ001 under the operating-instructions ledger), so a re-ask refusal resumes the entry only on an answer he gave, and a release whose ask closed without one is filed again; that sentence came from the plan's finishing goal read on 2026-11-09.
- passage: Where the ledger refuses the ask, the seat's turn-closing text carries the question. The reason names the open ask's id where the refusal points at one already open, and otherwise the refusal. That entry is not a defect. The seat files the ask in the first turn the ledger admits one. In that turn it returns the entry to pending with `goal_edit` `repend` and pauses it again with the reason in the fixed shape. Where the refusal says the same question closed recently, the entry resumes on the operator's answer where he gave one, and a release closed without his answer is filed again once the ledger admits it.
- passage: An entry the seat itself paused on a wait for the operator, whose reason names neither an ask nor a refusal, is a defect. The seat fixes it in the turn it finds it, by filing the ask or resuming the entry.

### CU001
- key: Open the reference file holding One Entry per Plan with the moment a session reads it.
- class: mechanic
- source: plugins/grimoire/skills/architect/references/goal-tree.md:3
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The placement rule has a reference file's first sentence say when a session reads it (CU002 under the writing-skills heading), so a session that opens the file without the contents table in hand learns its moment.
- passage: Part of the architect skill, read on the persona surface before the seat adds, pauses, resumes or closes a goal entry or files an ask, and after a restart.

### DF001
- key: Where the operator approves an effort of more than one plan, add a goal entry for every later plan in the turn the first is added, each of kind plan with its `planPath` the path the plan will take under `docs/plans` and its objective naming the repository and what the plan is to do, each waiting pending in the tree's order and closing as any plan entry closes; when the seat writes that plan, take the entry as the plan's one entry with no second `goal_add`, and name the plan's branch and draft pull request on it with `goal_edit`'s `note` action.
- class: rule
- source: plugins/grimoire/skills/architect/references/goal-tree.md:9
- provenance: `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 2 2026-12-13, on the operator's ask on the architect's channel of 2026-12-12, quoted in that plan's `## Intent`, that the seat's habit of adding every later plan of an approved effort as a goal entry go into the kit.
- verdict: keep
- landed: eed3d4ccd section 2
- reason: C009 adds an entry for a plan the seat writes, so a later plan of an approved effort had no entry until its turn came to be written, and nothing drove it there: two plans the operator had approved were carried by no entry and neither was driven. Adding every later entry in the turn of the first puts the whole effort on the tree while the approval is fresh. `goal_add` checks a plan entry's `planPath` against the path form and reads no file at the add (the `goal_add` serve in `plugins/personas/hooks/tool-call.ts`), so the path the plan will take is enough. A plan entry added while another is active waits pending (C012's reason), so the later entries run in the tree's order, and each closes by C011 like any plan entry. `goal_add` refuses no second entry for a plan path already on the tree (that serve, and `addGoalEntry` in `plugins/personas/hooks/records.ts`), so a seat writing the later plan would add a duplicate unless the text names the first as the plan's one entry. The branch and draft pull request go on the entry's note because `goal_edit` changes no objective: its actions are drop, pause, repend, reprioritize and note, and note sets only the entry's note, which later prompts show with the entry.
- passage: Where the operator approves an effort of more than one plan, the seat adds an entry for every later plan in the turn it adds the first. Each is kind plan, its `planPath` the path the plan will take under `docs/plans` and its objective naming the repository and what the plan is to do. Each waits pending in the tree's order and closes as any plan entry closes. When the seat writes that plan, the entry is the plan's one entry and takes no second `goal_add`. No tool changes an objective, so the seat names the plan's branch and draft pull request on the entry with `goal_edit`'s `note` action.

## plugins/grimoire/skills/architect/references/abandonment.md

This document is the reference file of the architect skill that the seat reads when a plan it wrote is no longer to run. It owns Abandonment: the coordinator persona told first, the Abandoned mark, the open pull request closed and the board item moved, the mark for a plan already on the trunk, and the retarget and merge that carry the mark onto a child's branch. Load class: `named-trigger` - the skill's main file names it in its contents table, to be read when a plan the seat wrote is no longer to run, and its main file keeps the bar on the push onto a child's branch.

Written on 2026-12-10 by section 2 of `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md`, which moved this text out of the architect skill's `SKILL.md`: each live entry below keeps the id it carried under the `SKILL.md` heading, and its `source:` line is read at that section's tree rather than at the commit its id layer names. C024, C025 re-quoted to the text as it now reads, without the reason sentences and example phrases the section cut, each verdict as it stood, and the cut reason that C025's reason line did not say appended to it. The `CU` entry below records this file's opening line, which that section added. Amended on 2026-12-20 by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4: C025 rewritten in place to its key, provenance, reason and passage as they now read, its base read and retarget pointing at finishing-work's `references/pull-request-host.md` for each host's command. The words change within their line, so no `source:` line moved.

### C024
- key: When a plan is no longer to run, tell the coordinator persona first, mark the plan Abandoned naming the successor or the reason, and close its open pull request with a note, all in the stretch that reaches the decision.
- class: rule
- source: plugins/grimoire/skills/architect/references/abandonment.md:7
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's abandonment sentences.
- verdict: keep
- landed: 9bbe851e section 1
- reason: The seat queued that plan to a worker and the coordinator orders that queue, so the coordinator hears first. The mark and the close land together so no open pull request outlives the plan it carries on the operator's board.
- passage: When a plan the seat wrote is no longer to run, the seat tells the coordinator persona first. It then marks the plan Abandoned in its header, naming the successor or the reason, and closes any open pull request with a note saying the same, in the stretch that reaches the decision.
- passage: No open pull request outlives the plan it carries.

### C025
- key: Put an abandonment mark for a plan already on the trunk on a fresh branch under its own pull request handed to the operator, and for an open pull request based on the abandoned plan's branch retarget it to the abandoned plan's own base, read before that plan's pull request closes, merge the marked branch into it and push, telling the coordinator persona both acts; take the base read's and the retarget's commands for the repository's host from finishing-work's references/pull-request-host.md.
- class: rule
- source: plugins/grimoire/skills/architect/references/abandonment.md:9
- provenance: docs/plans/claude-kit_persona-priming-takes-the-role_spec_v1.md section 1 2026-10-13; the literal's on-trunk and stacked-child sentences, which the plugin README's architect launch passage also records. Made host-neutral by `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4, 2026-12-20, which moved its pull request commands to finishing-work's `references/pull-request-host.md`.
- verdict: rewrite
- landed: 9bbe851e section 1
- landed: `docs/archive/grimoire_source-control-host-owner_spec_v1.md` section 4
- reason: A plan on the trunk has no worker to carry the mark, so the seat's own pull request does, handed to the operator under C021. A child based on the abandoned branch would carry its parent as a live plan in its diff and lose its base when the parent's branch went, so the seat does both by hand and tells the coordinator so the child's worker pulls. That the host retargets a child only on its parent's merge is the plan-travel bullet's and is not restated. Since `docs/archive/claude-kit_ready-chain_spec_v1.md` section 1 cut every plan from the trunk on 2026-11-09, the child is a ready pull request the finishing pass restacked onto the abandoned plan's, and the retarget still moves it off a branch about to close. The child's diff then shows that plan as Abandoned. The base read and the retarget name their acts and point at finishing-work's `references/pull-request-host.md`, which gives each command on GitHub and on Azure DevOps, so the seat finds the command for the repository's host.
- passage: Where the plan is already on the trunk, the mark goes on a fresh branch cut from the fetched trunk under its own pull request, which the seat hands the operator. No worker runs it. Where an open pull request is based on the abandoned plan's branch, the seat reads the abandoned plan's own base before closing its pull request, and retargets that child to that base in the same stretch. finishing-work's `references/pull-request-host.md` gives both commands for the repository's host. It then merges the marked branch into the child's branch and pushes it. It tells the coordinator persona both acts.

### CR003
- key: In the stretch that marks a plan Abandoned, run `board-item.js move --to abandoned` on the plan's DevOps board item, as `curating-docs/references/board.md` states.
- class: pointer
- source: plugins/grimoire/skills/architect/references/abandonment.md:7
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 2, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: An abandoned plan's item would otherwise stay open on the DevOps board, and the seat is the one that marks the plans it wrote Abandoned, so the act sits in the same stretch as the mark. The owner file, the curating-docs skill's `references/board.md`, states the rule whole (CR001 to CR010 under its heading in the curating-docs ledger), so this sentence names the act and points there, and restates none of what a printed line means, the records or the exclusions.
- passage: In that stretch it also runs `board-item.js move --to abandoned` on the plan's DevOps board item, as `curating-docs/references/board.md` states.

### CU001
- key: Open the reference file holding Abandonment with the moment a session reads it.
- class: mechanic
- source: plugins/grimoire/skills/architect/references/abandonment.md:3
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 2
- reason: The placement rule has a reference file's first sentence say when a session reads it (CU002 under the writing-skills heading), so a session that opens the file without the contents table in hand learns its moment.
- passage: Part of the architect skill, read when a plan the seat wrote is no longer to run.
