# Rationale ledger: brainstorming

This file is the rationale ledger for the documents the `brainstorming` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, plan doc, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/brainstorming/SKILL.md

This document is the kit's brainstorming skill: it governs the collaborative design conversation that precedes any new feature, project, or non-trivial change, and it ends by producing a written spec in `docs/plans/` that the executing-work skill runs on. It owns these moments: the worth test an ask meets before any design step, the pre-design memory and backlog recall, the scope check that splits an oversized request into sub-project specs, the one-question-at-a-time design dialog, the offer of the design council at a hard fork, the contract-surface scout sweep that derives files in scope, the plan sketch, the spec write with its DevOps board item and its indexing, the spec self-review with its blind read and plan review, the choice of commit model, the per-section `Model:` line and locus assignment, the `Tests:` and document-review lines, the Fable-usage rules, and the frozen spec format and header contract. Its contents table has three rows, two of them step files, `references/understanding-the-ask.md` for step 1 and `references/writing-the-spec.md` for steps 9 and 10, whose entries sit under their own headings below. A session loads it as a `named-trigger`: the frontmatter says to use it when the operator wants to think through a problem before building, or on any substantial new effort without an existing spec, with phrases like "let's think through", "help me design", or "spec this out".

Extracted at `6bc07fb`: whole document (`skills.brainstorming.SKILL.md`). Amended by `docs/plans/claude-kit_goal-fit_spec_v1.md` section 1 on 2026-09-19 (C174 to C181 below) and section 4 on 2026-09-19 (C182 below). Amended on 2026-09-20 by `docs/plans/claude-kit_test-requirement-axis_spec_v1.md` section 2 (`W` entries below). Amended by `docs/plans/claude-kit_jev-coverage-check_spec_v1.md` section 3 on 2026-09-21 (C183 below). Amended by `docs/plans/claude-kit_prose-register_spec_v1.md` section 4 on 2026-09-22 (`P` entries below). Redrafted on 2026-09-26 by section 8 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `64340c18` with its fix round at `6f26f01a`, so every live entry's `passage:` line quotes the text at `6f26f01a` and the `flag:` lines record that pass's flags. Amended by `docs/plans/claude-kit_short-titles_spec_v1.md` section 1 on 2026-10-05 (D001 below). Amended by `docs/plans/claude-kit_haiku-implementer-promotion_spec_v1.md` section 2 on 2026-10-10 (C114, C115 and C116 below, amended in place for the widened haiku band). Amended by `docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md` section 4 on 2026-10-13, which recorded section 3: C065, C071, C114, C116, C117, C118 and C131 rewritten to their passages as they now read, C119 retired, and A001 added under the plan's letter A for the step 10 item. Amended by `docs/plans/claude-kit_verification-instrument_spec_v1.md` section 1 on 2026-10-17: C151 rewritten to its passage as it now reads, C152's key reworded, and F001 to F005 added under the plan's letter F for the `Verify:` line, the write-time run and the catalog check. Amended by `docs/plans/claude-kit_skill-terms-defined_spec_v1.md` section 2 on 2026-10-17: C024, C034, C045, C046, C055, C072, C095, C097, C104, C164 and C180 rewritten to their passages as they now read. They point the intake routes at the doctrine bullet that letters them, the capacity reading, the Workflow route and the external engine at the files that hold them, and the scout band at the file now holding it, state when `## Operator Verification` is owed, and cut restatements to pay. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 2 on 2026-10-19, which put the altitude interview into the authoring loop: C177 and C181 rewritten to their passages as they now read, and AB001 to AB005 added under the plan's letter AB for the interview, its three sources, step 3's first question, step 12's `Method:` sentence and the template's `Method:` line. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 3 on 2026-10-19, which held step 5's option costs to the doctrine's measured figures (AB006 below). Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 2 on 2026-10-24, which has step 1 read the direction ledgers and step 9 write the `Serves:` line: C177 and C181 rewritten to their passages as they now read, and DB001 to DB004 added under the plan's letters DB for the ledger read, the line's form, the plan serving none and the template's line. Its review round 1 on 2026-10-25 rewrote DB001 and DB004 to their passages as they now read, the directory's path left to the role skill and the template defaulting to `Serves: none`, rewrote C181 to match, and corrected the source lines of C177 and C181. Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 3 on 2026-10-25, which has step 9 write the plan brief after `## Intent`: DB005 added under the plan's letters DB for that write. Amended by `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 2 on 2026-10-27 (`AG` entries below). Amended by `docs/plans/claude-kit_opus-default-tier_spec_v1.md` section 1 on 2026-10-29, which made opus the default tier: C065, C071, C115, C116, C117 and A001 rewritten to their passages as they now read, C118's reason amended, and C114 retired with the haiku bullet. Amended by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 on 2026-10-30, which closed the sonnet band to a listed case and barred haiku: C065, C071, C115, C116, C117, C128 and A001 rewritten to their passages as they now read, and AI001 added under the plan's letter AI for the haiku sentence. Amended by `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 on 2026-10-31, which has step 9 write the `## Dispatch Authorization` section from the operator's sketch or recap approval: AL001 added under the plan's letter AL for the new paragraph, so every `source:` line at this document's line 32 or later moved down two lines. Its fix round 1 on the same day rewrote AL001 to its passage as it now reads, placing the heading, requiring a warranted channel, pointing the section's form at curating-docs and holding an unshipped spec for the operator's word where the one re-ask gets no yes. Amended by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 (AO001 to AO004 below), so every `source:` line at this document's line 55 or later moved up three lines. Amended by `docs/plans/claude-kit_docs-held-by-orchestrator_spec_v1.md` section 1 (AP001 below). Amended by `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 on 2026-11-04: AS001 to AS005 added under the plan's letter AS for the ruling's shape, the size allowance, the paired file, the validator run and the outside read, C077 and C079 rewritten to their passages as they now read, with their `source:` lines corrected to the lines those passages hold. Each new sentence joins an existing line, so no other `source:` line moved. Amended by `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 fix round 1 on 2026-11-09: AZ001 added under the plan's letters AZ for the Open Questions item the operator owns, filed as an ask. Amended by `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2 on 2026-11-11, which sends every dispatch-table row through the Agent tool: C097 rewritten to its passage as it now reads, with its `source:` line corrected to the line that passage holds. Amended by `docs/plans/claude-kit_kit-copy-at-dispatch_spec_v1.md` section 4 on 2026-11-13: BN001 added under the plan's letter BN for the installed-copy declaration in step 10. Its two sentences join an existing line, so no `source:` line moved. Amended by `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 on 2026-11-13: BP001 to BP006 added under the plan's letter BP for the Worth Before Design section, which sits ahead of the Process. The section adds twelve lines above every older entry's passage, and no older `source:` line is re-pointed. Its review round 1 on 2026-11-13, on the architect's rulings, rewrote BP001, BP003 and BP005 to their passages as they now read, and C172 to its passage as it now reads, with its `source:` line corrected to the line that passage holds. Its review round 2 on the same day, on two more of the architect's rulings, rewrote BP001 and C172 to their passages as they now read. The two rounds also amended BP003's and BP005's reasons and added the architect's rulings to the provenance of BP001, BP003 and BP005. Amended by `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` section 5 on 2026-11-14: BV001 and BV002 added under the plan's letter BR for step 10's check that the Approach's built mechanisms and left-open choices stand in a section body. Their two sentences join an existing line, so no `source:` line moved. Amended by `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 2 on 2026-11-16: BZ001 and BZ002 added under the plan's letter BZ for step 9's paragraph that has a section creating a store state its exit. The paragraph adds two lines at line 47, so an older `source:` line at 47 or later reads two lines short, and none is re-pointed. Amended by `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1 on 2026-11-21: CH001 added under the plan's letter CH for step 9's sentence that has a plan name a needed pull request on the `Needs pull request:` line and write no start of its own. The sentence joins an existing line, so no `source:` line moved. Amended by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 on 2026-11-22, on the operator's rulings of that date that Opus writes every section and every fix and that the Sonnet and Haiku writers go: C065, A001, C111, C113, C121, C122, C123, C128, C129, C157 and AP001 rewritten in place to their passages as they now read, C116, C117, C118, C130, C131 and AO001 retired with `superseded-by:` lines, C115, C125, AO002, AO003 and AO004 retired with their sentences cut, and CJ001 to CJ004 added under the plan's letter CJ for the one writer tier, the inline remedy, the pointer to executing-work and a Fable-led session's own thread. C124's reason and C144's key re-stated off the retired tier bands. Step 12's four tier bullets became one paragraph and a blank line, so every line from the locus paragraph on moved up two. The `source:` lines of the live entries named here are read at the plan's tree. Its fix round 1 on the same day gave the Fable-led session's own thread the `docs/` files a dispatched section leaves the orchestrator: CJ004 amended in place, and C125's reason re-stated to match. The sentence stays one line, so no line of the source moved. Amended by `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 on 2026-11-23, under the plan's letter CL, which gave the worth test's ground "My own ask" a liaison's brief as a route: BP004 rewritten in place to the ground's first sentence and its last two, and CL001 added for the sentence on an asker of any other class or a restated ask. The text joins the ground's existing line, so no line of the source moved. Its review rounds on the same day gave CL001 the author's launch text as the source of the liaison persona's name, and re-quoted AL001's passage with its sentence on the item's answer scoped to the liaison's speakers. Amended by `docs/archive/claude-kit_consult-gemini-in-kit_spec_v1.md` section 2 on 2026-11-27, which moved the Gemini consult into the kit as the `consult-gemini` skill: AS005 amended in place to its passage as it now reads, with its `source:` line number corrected to the line that passage holds. The new sentence replaces two on an existing line, so no other entry's `source:` line moved. Amended by `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2 on 2026-12-06: CR001 and CR002 added under the plan's letter CR for the template's `Board Item:` line and the sentence that the board script writes it. The template line at line 91 and the paragraph at line 144 add three lines, so an older `source:` line past line 90 reads up to three lines short, and none is re-pointed. Amended by that plan's section 4 on 2026-12-06: CR003 added for the sentence in step 9 that runs `board-item.js create` on the spec. The sentence joins line 40, so no line of the source moved. Amended by `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4 on 2026-12-10, which cuts the sentences a cold reading named a reason or an example and moves the passages that bind at one moment to reference files: step 1 moved to `references/understanding-the-ask.md`, and steps 9 and 10 to `references/writing-the-spec.md`, each step leaving its number and name in this file, and their entries moved under a heading per reference file below, keeping their ids. BP001, BP006, C141 and C164 re-quoted to the text as it now reads, without the example phrases the section cut, C141's key brought level, each verdict as it stood, and their `source:` lines re-pointed to where their passages start. AB004's passage is unchanged, and only its `source:` line is re-pointed. CU001 to CU009 added under the plan's letter CU for the contents table, its rows, the re-read sentence, the bar on a board item's create and an outside read before the reference file is read, and the three moved steps' lines. The table moves every later line of the source, and the source lines of the entries not named here are not re-pointed. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 on 2026-12-11: CW001 added under the plan's letter CW for the template's `Feature Pack:` line, which moves every later line of the source down by 1. Amended by that plan's section 5 on the same day: CW002 added for the template's `QA Review:` line, which moves every later line of the source down by 1 more, and CW003 for the template's `## QA Review` section, which moves every line after `## Operator Verification` down by 3 more. No `source:` line is re-pointed. Its review round on the same day re-quoted CU003 to the contents row as it now reads, naming the `Feature Pack:` line and its test. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 3 on 2026-12-13, which states again two step 12 sentences on the test reserve that the cold-read cut of pull request 1743 removed: AG005 rewritten to its passages as they now read, its `source:` line re-pointed to where they start. The words change within line 60, so no line of the source moved. Amended by `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` section 4 on 2026-12-13, which states again the step 7 scout-band sentence and the step 12 sentence on what a Fable-led session writes, which the cold-read cut of pull request 1743 removed: C045, C046 and CJ004 restored from retire to their passages as they now read, the cut's section 3 `landed:` line dropped from the three, since their provenance records the retirement, and their `source:` lines re-pointed. The words change within lines 42 and 66, so no line of the source moved. Amended by `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 on 2026-12-16, from kit issues 1793, 1797 and 1799, which lets the regression test for a confirmed defect draw past a spent reserve as an overdraw: AG005 rewritten to its passages as they now read, and DI001 to DI006 added under the plan's letter DI. The words change within line 60, so no line of the source moved.

### C001
- key: Explore the problem space in conversation with the operator, then capture the agreement as a spec for executing-work to run.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:8
- provenance: f8c0649 2026-06-10, the kit's founding commit, which consolidated the operator's prior working-pattern artifacts and narrates no incident.
- verdict: keep
- reason: Brainstorming owns the design conversation and the spec it produces per the ownership map, and no hook makes a session hold the conversation before writing a spec.
- passage: Explore the problem with me in conversation, then capture the agreement as a spec for executing-work to run.

### C002
- key: Never delegate the design conversation itself to a subagent.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:8
- provenance: f8c0649 2026-06-10, the founding commit; no incident narrated.
- verdict: keep
- reason: The council's dispatches are an opted-in instrument whose advice returns to the conversation, so the bar does not conflict with them, and nothing mechanical stops a session from handing the dialog to an agent.
- passage: Never delegate the conversation itself to a subagent.

### C003
- key: Treat the design step as a conversation whose value is the back-and-forth, not a gate to clear.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:8
- provenance: f8c0649 2026-06-10, the founding commit; no incident narrated.
- verdict: retire
- landed: 16c5e61 section 28
- reason: Why C001 and C002 exist: a design run as a gate produces a spec nobody explored, and the operator wants the corners felt out together; the rules are obeyable without this, so the reason lives here. Retired as line 8's two middle sentences, the line reading 'Explore the problem space WITH me in conversation, then capture the agreement as a spec that the executing-work skill runs on. Never delegate the conversation itself to a subagent.'
- proposed: Delete "This is a conversation, not a gate. The value is the back-and-forth, feeling out all corners of the problem together." from line 8; the ledger entry for C003 carries the reason.
- baseline-test: yes

### C007
- key: Run the memory recall before the code reading.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:12
- provenance: fa5df56 2026-08-09, the backlog-visibility plan, which fixed the order recall, backlog, code so parked solutions surface before a fresh design.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The order survives in C004's "Open with", C009's "next" and C013's "Then", so the standalone ordering sentence is a duplicate within the step and goes with C008's rationale in the same sentence. Retired with C008's sentence; the order survives in the step's own sequence ('Open with', 'next', 'Then'), and 'Read it against the problem at hand and pull what bears on it.' now runs straight into the backlog sentence.
- proposed: Handled by A007's deletion; no further edit.
- baseline-test: yes

### C008
- key: Recall first because it names the prior attempt or gotcha the code reading should look for, and a record you would never search for surfaces only in a full digest.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:12
- provenance: fa5df56 2026-08-09, written with the ordering it explains.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of recall-first: the digest tells the code read what to look for, and a keyword search never finds the record you did not think to search for; the order is obeyable from the step's sequence alone. Retired as the sentence 'This runs before the code reading, because it is what tells you which prior attempt or hard-won gotcha the code reading should be looking for, and because a record you would never have thought to search for only surfaces when the digest lists everything.' whole, with C007.
- proposed: Delete the "because it is what tells you ... when the digest lists everything" clauses with A007's sentence; the ledger entry for C008 keeps the why.
- baseline-test: yes

### C011
- key: Surface bearing backlog items because the parked solution may already exist.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:12
- provenance: fa5df56 2026-08-09, the backlog-visibility plan.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C010: a fresh design that ignores a parked solution rebuilds it; the duty is obeyable without the clause. Retired as the clause ', since the parked solution may already exist', the sentence reading 'surface any item bearing on the problem at hand, with its date, and name in the spec any backlog item this effort will cover'.
- proposed: Delete ", since the parked solution may already exist" from line 12.
- baseline-test: yes

### C015
- key: Never design against guessed signatures or imagined architecture.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:12
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- reason: row 461 (Read real code via Explore), merge. The doctrine's "Analyze, surface concerns, then propose before you build" bullet carries it ("read the involved files and docs first. Check current library docs rather than guessing an unfamiliar signature"). The read-the-involved-files clause also covers imagined architecture.
- passage: Never design against guessed signatures or imagined architecture.

### C017
- key: Gauge the size of the request before drilling into design questions.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: 830ff28 2026-06-18, the scope check ported from a sibling fork plus session mining. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: Nothing mechanical sizes a request, and a spec that should have been three is caught only here.
- passage: Before questions, split an ask spanning independent subsystems, each with its own data and lifecycle and useful alone, into sub-project specs.
- flag: weak-reason

### C018
- key: Where the request spans multiple independent subsystems, name the pieces, their relations, and the build order, then split it into sub-project specs.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: 830ff28 2026-06-18, the scope check. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The split's trigger and act; obeyable as written and enforced by no machinery.
- passage: Before questions, split an ask spanning independent subsystems, each with its own data and lifecycle and useful alone, into sub-project specs.
- flag: weak-reason

### C019
- key: Brainstorm the first sub-project through this process, and give each sub-project its own spec and its own execute and finish cycle.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: 830ff28 2026-06-18, the scope check.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The clause the readers' compressions dropped; it is what stops a split from producing one umbrella spec with sub-headings.
- passage: Brainstorm the first through this process, and give each its own spec and execute-and-finish cycle.

### C020
- key: Decompose first because refining the details of something that should have been three specs is wasted.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: 830ff28 2026-06-18, the scope check.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C018's ordering: detail refined on the wrong decomposition is thrown away; the split rule is obeyable without it. Retired as line 14's closing sentence, the line ending at 'its own execute and finish cycle.'
- proposed: Delete "Decomposing first beats refining the details of something that should have been three specs." from line 14.
- baseline-test: yes

### C021
- key: Ask the question whose answer most changes the design.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: f8c0649 2026-06-10, founding text; scoped to route (c) at e872098 2026-08-18.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The design dialog's pacing rule, owned here; the operator-decision gate it carries is genuine.
- passage: Ask the question whose answer most changes the design,

### C022
- key: Wait for the answer before asking the next question.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: f8c0649 2026-06-10, founding text; the intake-gap-check plan (e872098, archived plan line 110) resolved the contest with the doctrine's batched ask by scoping this rule to the design conversation.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Intentionally different from the doctrine's mid-run batched ask; a session in the design conversation asks one at a time by design, and the recorded review Major settled which moment each rule owns.
- passage: and wait for it before the next.
- flag: weak-reason

### C023
- key: Do not front-load a questionnaire.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: 16c5e61 section 28
- reason: C022 stated as a prohibition on the same line with no bound of its own; the questionnaire is the failure C022 already prevents. Retired as the sentence 'Do not front-load a questionnaire.', C022's rule standing before the intake-gap sentence.
- proposed: Handled by A027.
- baseline-test: yes

### C024
- key: Ask route (c) intake gaps one at a time inside this conversation rather than in the batched form used mid-run and at close-out.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: e872098 2026-08-18, the intake-gap-check plan: a review Major found the doctrine's "asked, batched" and this step both claiming route (c), and brainstorming was scoped to the design conversation; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17.
- verdict: rewrite
- reason: This is the sentence that records the intentional split, so removing it re-opens the contest the review closed. The sentence names the doctrine bullet by its file and bold lead because the routes are lettered there and nowhere on this page, and C026's routes (a) and (b) and step 8's route (a) and (b) items read against it.
- passage: This is how route (c) of `operating-instructions/SKILL.md`'s "Enumerate the gaps at intake, ask selectively, declare the rest" bullet is asked here, not batched as at mid-run and close-out.

### C025
- key: Still enumerate the intake gaps; one-question-at-a-time is no license to skip the enumeration.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: e872098 2026-08-18, the intake-gap-check plan.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The pointer's own carve-out at the owner (doctrine) of the enumeration: a model fills gaps silently, and the one-question pace must not become the excuse for never listing them.
- passage: The enumeration still runs.

### C026
- key: Answer route (a) and route (b) gaps yourself and declare them, rather than asking the operator.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: e872098 2026-08-18, the intake-gap-check plan.
- verdict: retire
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The doctrine owns the three routes; drop the route glosses so the clause points ("routes (a) and (b) are answered by the session and declared, not asked") rather than carrying a partial copy that can drift from the owner's definitions. Lands at line 16 as 'and routes (a) and (b) are answered by the session and declared, not asked.', the route glosses gone; the doctrine's intake bullet defines the routes.
- proposed: (via A034) Reduce to "routes (a) and (b) are answered by the session and declared, not asked", dropping the route glosses; the doctrine's intake bullet defines them.
- baseline-test: yes
- passage: The session answers and declares routes (a) and (b), never asking them.

### C027
- key: Feel out the corners: edge cases, failure modes, integration points, performance, consumers, re-run behavior, and existing solutions of a similar shape.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:18
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: No finding.
- passage: **Feel out the corners.** Ask what happens on re-run (idempotency matters in this codebase).
- flag: environment

### C028
- key: Present options with their tradeoffs whenever a real decision exists.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: "A real decision" is the route (c) gap; the same step's C026 already sends a low-blast default to decide-and-declare, so the doctrine's low-blast pick draws the same act under both surfaces.
- passage: **Present options with tradeoffs** when a real decision exists, per the doctrine's "At a fork, lead with your recommendation and the alternatives you weighed" bullet.

### C029
- key: State a recommendation and the reason for it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- reason: row 466 (Options, recommendation, open disagreement), merge. The doctrine's Judgment bullet "At a fork, lead with your recommendation and the alternatives you weighed. Say why the others lose." carries it.
- passage: State a recommendation and the reason.

### C030
- key: Disagree openly with the operator's framing when warranted; give the arguments rather than agreement.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- reason: row 466, merge. The doctrine's Directness bullet "Disagree up front. If my plan or code is wrong, say so first, with the reason." carries it.
- passage: Disagree openly with my framing when warranted; I want the arguments, not agreement.

### C031
- key: Hold your position under pushback and move only on a new fact, never on tone.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: 830ff28 2026-06-18, ported with the fork improvements.
- verdict: retire
- landed: 16c5e61 section 28
- reason: A partial copy of the doctrine's "Disagree up front" rule, which is always loaded and carries the bare-challenge re-verification bound this copy omits; a partial copy of an owner's rule is what the one-owner rule removes. Retired as the sentence 'Hold the position under pushback and move on a new fact, not on tone.'; the doctrine's 'Disagree up front' bullet carries the rule with the bare-challenge re-verification bound this copy omitted.
- proposed: (via A043) Delete "Hold the position under pushback and move on a new fact, not on tone." from line 20; the doctrine carries it.
- baseline-test: yes

### C032
- key: Offer the `design-council` skill before settling a hard fork 1:1.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: f62fc16 2026-06-15 installed the council as an offer from brainstorming; dc87c38 2026-06-28 rebuilt the offer step after comparing against a sibling kit. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The ownership map has brainstorming own the offer and design-council own the run; the trigger with its four fork instances lives here.
- passage: When options with tradeoffs surface a hard or material decision with more than one defensible approach, offer the `design-council` skill before settling it 1:1.

### C033
- key: Offering costs one line the operator declines in a word, while running the council is token-intensive and slow.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28, the reason given for lowering the offer bar.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C034: the asymmetry between a one-line offer and a slow multi-agent run is what justifies erring toward the offer; C034 is obeyable without it. Retired as the sentence 'Offering is cheap, running is not: the offer is one line and I decline in a word, while the run is token-intensive and slow.'; the proposal's 'keeping "So err toward offering" as a plain instruction' is landed with the conjunction dropped and the capital moved, since the sentence it referred back to is the one this entry retires. Its landing respelled C034's keep sentence; C034 records the flip.
- proposed: Delete "Offering is cheap, running is not: the offer is one line and I decline in a word, while the run is token-intensive and slow." from line 22, keeping "So err toward offering" as a plain instruction.
- baseline-test: yes

### C034
- key: Lower the bar to offer the council, never the bar to run.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28, a deliberate lowering of the offer bar; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17.
- verdict: retire
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Real but minor contest with the council's "Offered only at genuine forks"; this later, deliberate rule at the offer's owner wins, and the council's envelope line is the side to bring current. Flipped from keep to rewrite at section 28's close: C033's retire took the sentence this one's opening 'So' referred back to, so the conjunction leaves and the sentence opens with a capital, and the sentence was respelled to stand as landed. Landed as the proposal below. The lead "Err toward offering" restated the lowered offer bar the rest of the sentence states, and was cut to pay for that section's pointers.
- proposed: Err toward offering, and lower the bar to offer, never the bar to run.
- passage: Lower the bar to offer, never the bar to run.

### C035
- key: Make the council offer in the turn you recognize the fork, not a later turn.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28, the anti-deferral guard.
- verdict: retire
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Installed against a named failure (the deferred offer that never lands); nothing mechanical times the offer. Flipped from keep to rewrite at section 28's close: C036's retire took the quoted excuse after this sentence's colon, so the colon becomes a period, and the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: Make the offer in the turn you recognize the fork, not a later one you control.
- passage: Make the offer in the turn you recognize the fork, never a later one.

### C036
- key: Deferring the offer to a later turn is precisely how the offer never gets made.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C035, with the excuse quoted; the same-turn rule is obeyable without the quote. Retired as the clause ': "offer it later if the fork is still open" is precisely how it never gets offered', the colon becoming a period. Its landing respelled C035's keep sentence; C035 records the flip.
- proposed: Delete ': "offer it later if the fork is still open" is precisely how it never gets offered' from line 22.
- baseline-test: yes

### C037
- key: Do not auto-run the design council; name its cost so the operator can authorize the spend.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: 830ff28 2026-06-18 added "Do not auto-run"; dc87c38 2026-06-28 made the cost generic so the session sizes the run at offer time.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The instruction has to sit where the session is at offer time, before the council skill is loaded; the gate it carries is the operator's decision on how much deliberation their fork is worth, and the doctrine's interrupt-only rule governs an agreed run, not the design dialog.
- passage: Do not auto-run it, and name the cost so I can authorize the spend.

### C038
- key: Stay in the 1:1 conversation if the operator declines the council.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28, the rebuilt offer step.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The offer-time decline is brainstorming's moment; the council's decline-at-any-point covers the run it owns.
- passage: If I decline, stay in the 1:1 conversation.

### C039
- key: The council returns a converged recommendation or a cleanly-stated unresolved fork, and informs the operator's call rather than replacing it or the conversation.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: f62fc16 2026-06-15, the council's install; restated here at dc87c38 2026-06-28.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The council's return contract and inform-never-decide rule are stated whole at design-council step 5, the owner; this copy adds nothing and the operator-decision gate survives at the owner. Retired as the sentence 'The council returns a converged recommendation or a cleanly-stated unresolved fork; it informs my call, never replaces it or the conversation.'; the owner carries it at `plugins/grimoire/skills/design-council/SKILL.md` line 40 at the landing ('The council informs the call; it never makes it.').
- proposed: (via A060) Delete "The council returns a converged recommendation or a cleanly-stated unresolved fork; it informs my call, never replaces it or the conversation." from line 22; design-council step 5 carries it.
- baseline-test: yes

### C040
- key: Treat the design council as offered, never as a default step.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:22
- provenance: dc87c38 2026-06-28, the closing sentence of the rebuilt step.
- verdict: retire
- landed: 16c5e61 section 28
- reason: Restates C037 three sentences earlier and the council's own opt-in check, with no bound of its own. Retired as line 22's closing sentence 'This is offered, not default.', the line ending at 'I can invoke it directly at any time.'
- proposed: (via A064) Delete "This is offered, not default." from line 22.
- baseline-test: yes

### C041
- key: Run one scout sweep returning every surface that speaks the contract, before the sketch, where the design changes a contract or a shared surface.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19, the boundary-cadence-and-spec-scope plan, from the 2026-08-18 spec-scope kaizen note: a seven-surface contract change shipped scoped to two, and probes showed a bare-change session finds 17 of 18 surfaces unprompted, so the fix site is spec authoring.
- verdict: keep
- reason: No hook derives Files in scope from the tree; the incident recurs on every contract change authored from memory.
- passage: Where a name, rule, or shape the change touches appears in more than one file, one scout sweep runs before the sketch and returns every surface that speaks that contract.

### C042
- key: Write the sections' "Files in scope" lists from what the sweep returns.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19, the spec-scope section.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The derivation duty at the step where the sweep returns; the template's annotated field is the slot 83b81ac's review required, not a second owner.
- passage: Write the sections' "Files in scope" lists from its return, and cite its searches and the surfaces they found in the Approach.

### C043
- key: Evaluate the sweep trigger without running the sweep: it fires when a name, rule, or shape the change touches appears in more than one file, and unsure counts as yes.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19; its review had found a trigger "undecidable at the moment it had to fire" in the sibling section, and this trigger is written to evaluate before the sweep. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The trigger's decidability is the reason it reads as it does; dropping the doubt rule re-opens the undecidable trigger.
- passage: Where a name, rule, or shape the change touches appears in more than one file, one scout sweep runs before the sketch and returns every surface that speaks that contract.

### C044
- key: Run the coverage sweep as its own second pass even where Explore already mapped the area; never substitute step 1's reconnaissance for it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19, the spec-scope section.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Step 1 reads to understand and this reads for coverage; the incident's shape was a scope authored from what the author remembered from reconnaissance.
- passage: The sweep is its own second pass, reading for coverage, and runs even where Explore mapped the area.

### C045
- key: Band the scout and state its return contract per `executing-work/references/implementing.md`'s "Band the scout by question shape, and state its return contract".
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:42
- provenance: 83b81ac 2026-08-19; the plan directed a pointer at executing-work's banding rather than a restatement; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17. Retired on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut of pull request 1743, and restored on 2026-12-13 by section 4 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` to the passage as it now reads.
- verdict: rewrite
- landed: 2f6d3dc85 section 4
- reason: Already the pointer at the owner the ownership map names for scouts. The pointer names `executing-work/references/implementing.md`, which holds the bullet since the skill-compaction-fit plan moved it out of `SKILL.md`, so a reader no longer takes a second hop through the skill's contents table.
- passage: Band it and state its return contract per `executing-work/references/implementing.md`'s "Band the scout by question shape, and state its return contract", on the Explore subagent carrying that band's explicit model override.

### C046
- key: Run the sweep through the built-in Explore subagent carrying that band's explicit model override.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:42
- provenance: 83b81ac 2026-08-19; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which re-pointed the shared sentence's file (C045). Retired on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut of pull request 1743, and restored on 2026-12-13 by section 4 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` to the passage as it now reads.
- verdict: rewrite
- landed: 2f6d3dc85 section 4
- reason: Names the vehicle and that the band's override rides, without naming a model, so it cannot drift from executing-work's banding. The passage changed only in C045's file pointer, and this claim's words stand.
- passage: Band it and state its return contract per `executing-work/references/implementing.md`'s "Band the scout by question shape, and state its return contract", on the Explore subagent carrying that band's explicit model override.

### C047
- key: Cite the sweep's return in the spec's Approach: the searches run and the surfaces they found.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19; the citation is what lets the self-review check coverage.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The step's duty to fill the Approach slot the template carries; the template line is the field's shape, not a second rule.
- passage: Write the sections' "Files in scope" lists from its return, and cite its searches and the surfaces they found in the Approach.

### C048
- key: Send the sweep's returned surfaces back through step 2's split check before any sketch where they span independent subsystems.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The route by which a sweep that reveals an oversized effort reaches the split rule instead of a bloated spec.
- passage: Surfaces spanning independent subsystems go back through step 2's split check before the sketch.

### C049
- key: Authoring scope from memory is the anti-pattern: a contract change ships scoped to a fraction of the surfaces that speak it, the rest arriving one review round at a time.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:24
- provenance: 83b81ac 2026-08-19; the plan named this as the incident's evidence pattern (2026-08-18 kaizen note).
- verdict: retire
- landed: 16c5e61 section 28
- reason: The incident behind C041 and C042: a contract change shipped to two of seven surfaces and the rest surfaced one review round at a time; the rules are obeyable without the shape, which now lives here. Retired as line 24's closing sentence, the line ending at 'before any sketch.'
- proposed: Delete "Authoring scope from memory is the anti-pattern, and its shape is a contract change shipping scoped to a fraction of the surfaces that speak it, the rest arriving one review round at a time." from line 24.
- baseline-test: yes

### C050
- key: Present a short sketch first, covering goal, approach, and the sections of work, before writing the full spec.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:26
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Brainstorming states the sketch's contents and its agreed bound; the doctrine's concise-plan bullet points here.
- passage: Present a short sketch first: goal, approach, the sections of work.

### C051
- key: Redirecting at the sketch is cheap and redirecting after the full write-up is expensive.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:26
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C050; the sketch-first rule is obeyable without it. Retired as the sentence 'Cheap to redirect here; expensive after the full write-up.', line 26 running from the sketch's parts to 'Iterate on the sketch until agreed.'
- proposed: Delete "Cheap to redirect here; expensive after the full write-up." from line 26.
- baseline-test: yes

### C052
- key: Iterate on the sketch until it is agreed.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:26
- provenance: f8c0649 2026-06-10, founding text.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The operator-decision gate on the expensive write; the design is the operator's call.
- passage: Iterate on it until agreed.
- flag: weak-reason

### C053
- key: Carry an `Assumptions` block naming the route (a) and route (b) items in plain words in the sketch and in every later recap the operator approves.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:26
- provenance: e872098 2026-08-18, the intake-gap-check plan: a declared assumption must never live only in a document because the operator approves plans from the recap without reading the doc.
- verdict: keep
- reason: Names the block, its contents and the artifacts that carry it, which the doctrine's "rides in the recap" leaves unspecified; the plan placed it here on purpose.
- passage: The sketch and every later recap I approve carry an `Assumptions` block naming the route (a) and (b) items in plain words.

### C054
- key: The operator's approval covers the declared assumptions, and a recap omitting the block has not shown the plan.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:26
- provenance: e872098 2026-08-18, the intake-gap-check plan.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Not motivation but the consequence acted on: an approval given on a block-less recap is not approval of the plan, which the block's duty alone does not say.
- passage: My approval covers them.
- passage: A recap that omits the block has not shown the plan.

### C058
- key: A plan unfindable from the index and pointing at nothing it extends is half-written.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:28
- provenance: b49a47b 2026-06-19.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of indexing and cross-referencing, whose acts now point at curating-docs; a plan the index cannot reach is invisible to the next session. Retired as the sentence 'A plan no one can find from the index, that does not point at the work it extends, is half-written.', between the create-path pointer and the gating-definition passage.
- proposed: Delete "A plan no one can find from the index, that does not point at the work it extends, is half-written." from line 28.
- baseline-test: yes

### C060
- key: A document, a ledger, a board, and a spec's own scope lists are instances of a bounded artifact rather than its boundary, so an artifact none of them names is still covered where it meets the definition.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:28
- provenance: c18afce 2026-09-03; the real run found the class sentence loose enough to stretch over classes of actions, and the bound was narrowed.
- verdict: retire
- reason: row 472 (Gating definition drafting rule), shrink. The instance list is argument. The class sentence in C059's landed passage still states the bound, and that bound covers any artifact meeting it.
- passage: A document, a ledger, a board and a spec's own scope lists are instances of that class rather than its boundary, and an artifact none of them names is covered wherever it meets the definition.

### C067
- key: Coverage is checked at the self-review because that is where the whole spec is read at once and under-coverage is a property of the sections together.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: 83b81ac 2026-08-19.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C066's timing: a per-section check cannot see a surface no section claims; the check is obeyable without it. Retired to 'Coverage is checked here: every surface', as the proposal reads. Its landing respelled C066's keep sentence; C066 records the flip.
- proposed: Reduce "Coverage is checked here, because this is where the whole spec is read at once and under-coverage is a property of the sections together: every surface" to "Coverage is checked here: every surface".
- baseline-test: yes

### C069
- key: The Goal check must happen at the self-review, because sections can cover every swept file and still leave a Goal promise unbuilt, and nothing downstream reads the Goal against what shipped.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: a5e184b 2026-08-25.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C068's timing; its claim about a missing downstream check is the motivating-clause shape a5e184b's own review flagged as defect-prone, so it belongs in this ledger rather than in rule text. Retired as the sentence 'The Goal check survives the surface one, because the sections can cover every swept file and still leave a promise in the Goal unbuilt, and nothing downstream reads the Goal against what shipped, so it happens here or it happens nowhere.', the third-home sentence before it standing.
- proposed: Delete "The Goal check survives the surface one, because the sections can cover every swept file and still leave a promise in the Goal unbuilt, and nothing downstream reads the Goal against what shipped, so it happens here or it happens nowhere." from line 30.
- baseline-test: yes

### C070
- key: A defect caught at the self-review is a sentence to fix, while the same defect found mid-execution is rework.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: 830ff28 2026-06-18 installed the self-review step; this sentence's own install was not traced separately.
- verdict: retire
- landed: 16c5e61 section 28
- reason: A cost comparison with no act; the self-review's acts stand without it. Retired as the sentence 'A defect caught here is a sentence to fix; the same defect found mid-execution is rework.', 'The inline pass gets no second inline pass' following the third-home sentence directly.
- proposed: Delete "A defect caught here is a sentence to fix; the same defect found mid-execution is rework." from line 30.
- baseline-test: yes

### C073
- key: The blind read is required because the inline read cannot catch a gap this session already filled while reading.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: e872098 2026-08-18.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C072: a model cannot see the gaps it filled, so only a reader without the session's context finds them; C072 is obeyable without it. Retired to 'The blind read that follows is separate and is not optional.', as the proposal reads. Its landing respelled C072's keep sentence; C072 records the flip.
- proposed: Reduce "The blind read that follows is separate and is not optional, because the inline read cannot catch a gap this session already filled while reading." to "The blind read that follows is separate and is not optional."
- baseline-test: yes

### C074
- key: Before the blind-read dispatch goes out, record which phrases in the spec you count as gating definitions, their locations and nothing more.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03; the plan's rulings moved the author's record before the dispatch and then reduced it to locations when the comparison became crossing rather than list-versus-list.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Before dispatching it, record which phrases in the spec you count as gating definitions, their locations and nothing more.
- ruled: cut 2026-09-30

### C075
- key: You wrote the definitions, so an exclusion list drafted now would be neither independent of them nor forgettable, and the comparison is built to need neither.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03 (archived plan line 98 and the consult that replaced disjoint lists with crossing).
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of "and nothing more": an author's own exclusion list is neither independent of the definitions nor forgettable, and the crossing comparison needs only the reader's pairs; C074 is obeyable as written. Retired as the sentence 'You wrote those definitions, so an exclusion list drafted now is neither independent of them nor forgettable, and the comparison below is built to need neither.', the record-your-definitions sentence running straight into the blind-reader dispatch.
- proposed: Delete "You wrote those definitions, so an exclusion list drafted now is neither independent of them nor forgettable, and the comparison below is built to need neither." from line 30.
- baseline-test: yes

### C080
- key: Compare your recorded set of gating definitions against the reader's set first.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: First compare the two sets of definitions.
- ruled: cut 2026-09-30

### C081
- key: Where one side counted a phrase as a gating definition and the other did not, rewrite that phrase until it either reads as a rule or plainly decides nothing, before the spec ships.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Rewrite a phrase only one side counted, before the spec ships, until it either reads as a rule or plainly decides nothing.
- flag: weak-reason
- ruled: cut 2026-09-30

### C082
- key: For each shared definition, place all six of the reader's members against your own reading, writing beside each a verdict of in, out, or cannot place, plus the clause of the definition that decides it.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03; two review rounds and a consult replaced disjoint exclusion lists with crossing, since two readers who agree still draw disjoint samples from an unbounded complement.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Then place all six members of each shared definition against your own reading: in, out, or cannot place, with the clause that decides it.
- ruled: cut 2026-09-30

### C083
- key: Read each pair's separating feature and ask whether your own rule turns on that feature.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03; the real run reported that two readers differ in examples while converging on separating features.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Then ask whether your rule turns on each pair's separating feature.
- ruled: cut 2026-09-30

### C084
- key: Cite the deciding clause because nothing mechanical stops you reading the reader's member into your rule after the fact, and a placement you cannot tie to a clause is a result rather than a pass.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The why of C082's clause requirement: an after-the-fact placement is unfalsifiable without the clause; the clause-less case is already classified in the Unplaced result, so the sentence's classification is not the only one. Retired as the sentence 'The clause citation is what keeps this honest, since nothing mechanical stops you reading the reader's member into your rule after the fact, and a placement you cannot tie to a clause is a result rather than a pass.', 'Four results follow, each with its act.' following the separating-feature sentence directly.
- proposed: Delete "The clause citation is what keeps this honest, since nothing mechanical stops you reading the reader's member into your rule after the fact, and a placement you cannot tie to a clause is a result rather than a pass." from line 30.
- baseline-test: yes

### C085
- key: On a crossed result, rewrite the definition before the spec ships.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03; crossing is the founding incident's signal (each side's exclusions sat inside what the other admitted).
- verdict: retire
- landed: 16c5e61 section 28
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- proposed: Crossed, meaning any member you place on the side opposite the reader, or a separating feature your rule does not turn on: the definition is rewritten before the spec ships.
- passage: Crossed: a member you place opposite the reader, or a separating feature your rule does not turn on. Rewrite the definition before the spec ships.
- ruled: cut 2026-09-30

### C086
- key: A crossed result is two rules wearing one sentence, which is the defect the whole check exists to catch.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The founding incident's description of what a crossing is; C085 names its trigger and act without it. Retired to 'Crossed, meaning any member you place on the side opposite the reader, or a separating feature your rule does not turn on: the definition is rewritten before the spec ships.', as the proposal reads. Its landing respelled C085's keep sentence; C085 records the flip.
- proposed: Reduce "Crossed, meaning any member you place on the side opposite the reader, or a separating feature your rule does not turn on: that is two rules wearing one sentence, which is the defect this whole check exists to catch, and the definition is rewritten before the spec ships." to "Crossed, meaning any member you place on the side opposite the reader, or a separating feature your rule does not turn on: the definition is rewritten before the spec ships."
- baseline-test: yes

### C087
- key: On an unplaced result, place the member by intent and rewrite the definition until its own text places it too, or, where the member is immaterial, record it as excluded under `## Assumptions` and in the recap in the fixed bullet form.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03; the gating plan's principle 5 (narrowing a rule is not complete until the narrowed-away case is placed) is the same doubt-falls-out rule.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Unplaced: a member you cannot place, or place only without a clause to cite. Place it by intent and rewrite the definition until its own text places it too. An immaterial member is recorded instead as excluded under `## Assumptions` and in the recap, in the spec format's bullet form, so doubt falls out rather than in.
- ruled: cut 2026-09-30

### C088
- key: On an under-length result, rewrite the definition as well.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03, the gating-definitions plan installed the litmus's four results after a coordination ledger reached 201 KB against a 35 KB ceiling because its admission rule was read two ways.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Under-length: fewer than three pairs with the reader's stated stopper. Rewrite the definition.
- ruled: cut 2026-09-30

### C089
- key: A pass, meaning all six placed as the reader placed them with clauses cited and features matched, is the ordinary result and costs nothing.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03, installed with the litmus as the fourth of its four results.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Pass: all six placed as the reader placed them, clauses cited and features matched. It is the ordinary result and costs nothing.
- ruled: cut 2026-09-30

### C090
- key: Record `gating litmus: <n> definitions, <s> one-sided, <x> crossed, <p> unplaced, <u> under-length` in the handoff recap beside the blind-read line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03, the litmus's record line, mirroring the blind-read line e872098 installed.
- verdict: retire
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- passage: Record `gating litmus: <n> definitions, <s> one-sided, <x> crossed, <p> unplaced, <u> under-length` in the handoff recap beside the blind-read line.
- ruled: cut 2026-09-30

### C091
- key: Record `gating litmus: none` for a spec carrying no gating definition.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03, installed with the record line so a silent absence is distinguishable from a skipped check.
- verdict: retire
- landed: 16c5e61 section 28
- reason: row 478 (Gating litmus with paired members), dropped under the mechanism cut.
- proposed: a spec carrying no gating definition records `gating litmus: none`.
- passage: A spec carrying no gating definition records `gating litmus: none`.
- ruled: cut 2026-09-30

### C093
- key: The instrument's known residual is that the reader's pairs may fall elsewhere than where two readings differ, passing silently; the separating feature is the second net, and the pairs' coverage of the boundary is not measured.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: c18afce 2026-09-03, recording the consult's finding that exclusions are an unbounded complement, so sampled pairs can miss where two readings differ.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The separating-feature act it motivates is stated on its own (C083) and the litmus is obeyed without the note. The limit it records: the pairs are samples of a boundary, not a measurement of it, so a pass is evidence rather than proof, and the separating feature is what exposes a divergent reading when the samples happen to coincide. Retired as the residual sentence, 'The instrument's known residual is that the reader's pairs may fall somewhere other than where two readings actually differ, in which case the check passes silently; the separating feature is the second net for that, because it exposes a reading even where the samples coincide, and the pairs' coverage of the boundary is not measured.', the plan-review lead following the litmus record sentence directly.
- proposed: Delete the residual sentence from step 10; this ledger carries the instrument's limit under C093.
- baseline-test: yes

### C096
- key: The doctrine's standing Workflow grant covers the plan review, a read-only agent whose effort the Agent tool cannot set, and the plan review is none of executing-work's per-section rows.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:30
- provenance: ead49db 2026-09-08, written to pre-empt a reader taking the Workflow route as a departure from executing-work's per-section effort table.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The doctrine's standing-dispatch bullet defines the covered class and C095 states the route outright, so the dispatch is obeyed without the argument. The why: the plan review sits in no per-section row, so lifting a Fable dispatch above its frontmatter effort through Workflow is the plan review's own rule rather than an exception to the table. Retired as the clause after the dispatch sentence's semicolon, from 'the doctrine's standing Workflow grant covers it' to 'rather than a departure from that table', the semicolon becoming a period. Its landing respelled C095's keep sentence; C095 records the flip.
- proposed: Delete the "the doctrine's standing Workflow grant covers it ... rather than a departure from that table" clause; the ledger entry for C096 carries why the route lifts the effort above the frontmatter value.
- baseline-test: yes

### C105
- key: Agree the commit model with the operator and record it in the spec header.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:32
- provenance: no provenance found (the sentence dates from 656310e 2026-06-10, whose message states no reason; 83b81ac last touched the line).
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: ebd12d2 made Commit-and-Push the default with no ask and the header its record, so "agree" read as a separate question contradicts the history; the agreement is the sketch or recap approval that covers the header (A013). The three definitions beneath it stay because the author picks among them here. Lands as step 11's lead, '11. **Record the commit model in the spec header:** Commit-and-Push unless I name another, and the sketch approval covers it.', the three definitions beneath it; the old lead 'Agree on the commit model' is named by no file under `plugins/`, `home/`, `docs/`, `test/` or `README.md` (grep at the landing), so no pointer moves with it.
- proposed: (via A013) Reword step 11's lead to "Record the commit model in the spec header: Commit-and-Push unless I name another, and the sketch approval covers it", keeping the three definitions beneath it.
- baseline-test: yes
- passage: **Record the commit model in the spec header:** Commit-and-Push unless I name another, and the sketch approval covers it.
- flag: stale

### C106
- key: Under Review-Only, accumulate changes staged as sections complete and let `git diff --staged` be the operator's review surface before anything is committed.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:33
- provenance: 830ff28 2026-06-17, the fork port that made the three commit models the kit's set; a8770b3 reworded it to first person.
- verdict: retire
- reason: row 481 (Commit model in header), merge. Executing-work's step 7 bullet "**Review-Only:** stage the section's changes (`git add`); never commit. ... `git diff --staged` is my review surface." carries it, beside `curating-docs/SKILL.md`'s Commit Model contract row.
- passage: **Review-Only:** changes accumulate staged as sections complete, and `git diff --staged` is my review surface before anything is committed.

### C107
- key: Under Branch-and-PR, do the work on a feature branch and have finishing-work open a pull request.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:34
- provenance: ebd12d2 2026-09-02, which removed the repository-ownership routing from this entry after reviewers found two adjacent list members each declaring themselves the default.
- verdict: retire
- reason: row 481, merge. Executing-work's step 7 bullet "**Branch-and-PR:** commit the section's code with its Chapter to the feature branch" and finishing-work's step 7 "Apply the commit model" carry it.
- passage: **Branch-and-PR:** work happens on a feature branch and finishing-work opens a pull request.

### C108
- key: Under Commit-and-Push, commit and push to origin as sections complete, and have finishing-work merge any concurrency-forced worktree branch to main and tear it down.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:35
- provenance: ebd12d2 2026-09-02, the flip of the default to Commit-and-Push; the worktree clause is the finishing-work integration rule from 830ff28.
- verdict: retire
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The worktree-merge clause is finishing-work's integration act, restated whole by executing-work at its step; a chooser does not need it (A023). The motto "land it on main and leave no mess" is referenced at test/doctrine-parity.test.js:5444 and stays. Lands as '"land it on main and leave no mess." Commit and push to origin as sections complete.', the worktree-merge clause gone; the motto stays on the one line that performs the integration, which is what the `INTEGRATION_EXEMPT` anchor `land it on main and leave no mess` in `test/doctrine-parity.test.js` requires (the test named `every kit procedure performing a git integration names that action's lane or states its exemption`), and the test/doctrine-parity.test.js:5444 cite in this reason and its proposal sits at that anchor at the landing; prefer the anchor over the line.
- proposed: (via A023) Drop "if concurrency forced a worktree branch, finishing-work merges to main and tears it down" from the Commit-and-Push definition; keep the quoted motto and the commit-and-push-as-sections-complete clause, since test/doctrine-parity.test.js:5444 references the motto.
- baseline-test: yes
- passage: Commit-and-Push is "land it on main and leave no mess."
- flag: stale

### C109
- key: Choose Commit-and-Push by default when authoring a plan, and record that choice in the header.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:35
- provenance: ebd12d2 2026-09-02, the operator's ruling that commit and push are the default with no repository-ownership test, placed here because a header rule reaches an author only in the skill loaded at writing time (662e5e3).
- verdict: retire
- landed: 16c5e61 section 28
- reason: row 481, merge. C105's landed lead "Commit-and-Push unless I name another" carries the default, as does the doctrine's "Commit and push are the default".
- proposed: End the Commit-and-Push bullet with "The default choice when authoring a plan, which the header then records; another model takes a header or a direction that names it."
- baseline-test: yes
- passage: It is the default when authoring a plan, and the header records it. Another model needs a header or a direction that names it.

### C110
- key: Ask the operator rather than assuming the default where a plan doc carries no commit model the kit defines.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:35
- provenance: ebd12d2 2026-09-02, the ask that keeps a malformed header from licensing a push.
- verdict: retire
- landed: 16c5e61 section 28
- reason: A missing model is a state a run meets, never one an author produces at step 11, and the doctrine states the ask whole with its no-plan-doc carve-out and pins it; the gate is blast-radius and stays in the doctrine (A028, A030). Retired as the clause 'a plan doc carrying no commit model the kit defines takes the ask rather than this default, and', the bullet's closing sentence reading as C109's proposal has it; the doctrine carries the ask whole at `plugins/grimoire/skills/operating-instructions/SKILL.md` line 132 at the landing ('A plan doc whose commit model is absent or reads as none of the three the kit defines takes the ask too').
- proposed: (via A028) Delete "a plan doc carrying no commit model the kit defines takes the ask rather than this default" from the Commit-and-Push bullet; the doctrine's push-authorization bullet carries it.
- baseline-test: yes

### C111
- key: Write `Model: opus` on each Section of Work and pick its locus.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:64
- provenance: 9e124f7 2026-06-11, "Subagent Model Direction": offer cheaper models where scope and controls are well designed, keep review high; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- reason: The duty and the template's `Model:` field are one instruction and its recorded form; the ownership map gives each section's `Model:` line and locus to brainstorming (A031). The line takes one value, since opus is every section's tier (CJ001).
- proposed: **Write `Model: opus` on each Section of Work, and pick its locus.**
- passage: **Write `Model: opus` on each Section of Work, and pick its locus.**
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2

### C112
- key: Implementation cost scales with the model, and quality is protected by spec precision plus strong-model review rather than by using the strongest model for every keystroke.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:37
- provenance: 9e124f7 2026-06-11, the founding reasoning of the tier scheme.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The tier duty and definitions are obeyed without it. The why: tiers exist because cost scales with model while quality is guarded by spec precision and by review one tier up, which is executing-work's reviewer rule. Retired as step 12's second sentence, the lead running straight into 'Tier picks the model; briefability picks the locus (dispatch versus main thread).'
- proposed: Delete "Implementation cost scales with the model; quality is protected by spec precision plus strong-model review, not by using the strongest model for every keystroke."
- baseline-test: yes

### C113
- key: Let briefability pick the locus (dispatch versus main thread).
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:64
- provenance: b510edc 2026-07-01; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The headline names the one axis an author still chooses, since opus is every section's tier (CJ001); C121 carries the mechanic (A035).
- proposed: Briefability picks the locus (dispatch versus main thread).
- passage: Briefability picks the locus (dispatch versus main thread).
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2

### C114
- key: Default well-bounded work on an established shape, with a clear contract, single-responsibility scope, low integration risk and a self-surfacing gate, to haiku, only where the section text names both a sibling file and the gate, never to a security-sensitive surface.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:47
- provenance: 20cf885 2026-07-03, the haiku tier added as cost structure ahead of a heavy-usage week, tracked as a provisional experiment; amended in place by docs/plans/claude-kit_haiku-implementer-promotion_spec_v1.md section 2 2026-10-10; its finishing pass added the security-surface clause; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; retired by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29, on the operator's ruling of 2026-10-29 recorded under that plan's Intent.
- verdict: retire
- reason: No rubric assigns haiku. The work the bullet took lands on the sonnet exception, whose body names the self-surfacing gate, says the section holds no judgment call and names a sibling file to follow where one exists (C116), or else on the opus default (C117). The haiku charter, its dispatch-table row and its brief field stay for a trial plan that names the tier, and a haiku-versus-sonnet trial result that disagrees reopens the retirement as a plan of its own. The architect's reading of the seven-day dispatch list counted 35 fable, 99 opus, 41 sonnet and 0 haiku implementer dispatches.
- proposed: **haiku:** default for well-bounded work on an established shape: a clear contract, single-responsibility scope, low integration risk and a self-surfacing gate, a build or existing test that fails loudly on wrong output. New procs, services, mappings, DTOs, tests, CRUD surfaces, renames, sweeps. Assign it only where the section text names both a sibling file and the gate, and never to a security-sensitive surface. A sibling is a file, never a style skill's convention.
- landed: `docs/plans/claude-kit_opus-default-tier_spec_v1.md` section 1

### C115
- key: Keep `sonnet` off any security-sensitive surface, which is a fable reason, whatever reason the section names.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: 20cf885 2026-07-03; amended in place by docs/plans/claude-kit_haiku-implementer-promotion_spec_v1.md section 2 2026-10-10; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; narrowed in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: No section carries a sonnet or haiku line, so no bar is left to keep one off a surface (CJ001).
- proposed: Delete the haiku and sonnet bullets' sentence "Never on a security-sensitive surface, which is a fable reason."

### C116
- key: Assign sonnet only where the plan's author names in the section body the specific reason sonnet is preferred over opus for that section.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: 9e124f7 2026-06-11; amended in place by docs/plans/claude-kit_haiku-implementer-promotion_spec_v1.md section 2 2026-10-10; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30, on the operator's ruling of that date; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22 that the Sonnet and Haiku writers go.
- verdict: retire
- superseded-by: CJ001
- reason: Sonnet writes no section, so no band admits it (CJ001).
- proposed: Delete the bullet "**sonnet:** only where the plan's author names in the body the specific reason sonnet is preferred over opus. Never on a security-sensitive surface, which is a fable reason."
- passage: **sonnet:** only where the plan's author names in the body the specific reason sonnet is preferred over opus.

### C117
- key: Land every dispatched section on opus unless its body names the fable reason or the author's reason for a lower tier.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:53
- provenance: 9e124f7 2026-06-11; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- superseded-by: CJ001
- reason: Opus is every section's tier rather than a default with exceptions (CJ001).
- proposed: Delete the bullet "**opus:** the default. Every dispatched section lands here unless its body names the fable reason or the author's reason for a lower tier."
- passage: **opus:** the default. Every dispatched section lands here unless its body names the fable reason or the author's reason for a lower tier.

### C118
- key: Assign fable only where the section body names novel logic, a security-sensitive surface, a cross-cutting seam or subtle correctness.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:50
- provenance: abe0481 2026-07-02, the fable-metering close that reconciled the fable tier's wording with the override contract; the tier itself dates from b510edc; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; reason amended by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22 that Fable never writes.
- verdict: retire
- superseded-by: CJ001
- reason: Fable writes no section, so no band admits it; Fable designs, reviews and directs (CJ001).
- proposed: Delete the bullet "**fable:** only where the body names novel logic, security-sensitive surface, cross-cutting seam or subtle correctness." with its definition of a security-sensitive surface (AO003).
- passage: **fable:** only where the body names novel logic, security-sensitive surface, cross-cutting seam or subtle correctness.

### C119
- key: Dispatch a fable-tier section to `implementer-fable`, which inherits the session model or takes an explicit `fable` override from a below-fable session.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:41
- provenance: abe0481 2026-07-02, which named the override mechanism (the model parameter on the Agent dispatch) after b510edc's inherits-the-session-model framing left the below-fable case unstated; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13, which cut the sentence.
- verdict: retire
- reason: The implementer-fable charter's description owns that the agent inherits the session model or takes the explicit override, and implementing.md owns the override line (c2.C097) and the capacity reading (Z001 under the executing-work ledger), so the rubric states neither.
- proposed: Delete the sentence "Dispatches to `implementer-fable`, which inherits the session model or takes an explicit `fable` override from a below-fable session."
- landed: 0e5b2828 section 3

### C120
- key: Put locus on its own line, never on the `Model:` line.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:42
- provenance: c2114e9 2026-08-01, after the decorated value "fable (inline)" was found to silently downgrade sections to sonnet under the external engine's parser (662e5e3).
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The authoring rule at the moment the line is written; curating-docs' row records the parser fact and C140's back-reference is the copy that trims (A041, A042).
- passage: **Locus rides on its own line, never on the `Model:` line.**

### C121
- key: Give a section that cannot be briefed a `Locus: inline` line beneath its `Model:` line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: c2114e9 2026-08-01; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: States the briefability-decides-locus mechanic once with its two failure cases (A035). No tier qualifies the test, since opus is every section's tier (CJ001).
- proposed: A section that cannot be briefed, because the spec will evolve in contact with the code or the brief would cost more than the work, carries `Locus: inline` beneath its `Model:` line, and is otherwise dispatched.
- baseline-test: yes
- passage: A section that cannot be briefed, because the spec will evolve in contact with the code or the brief would cost more than the work, carries `Locus: inline` beneath its `Model:` line, and is otherwise dispatched.

### C122
- key: Dispatch a section that carries no `Locus:` line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: c2114e9 2026-08-01, the omission semantics executing-work routes on; the sentence's "at any tier" removed by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that leave opus every section's one tier.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: The template field states its own omission meaning for the author and the process rule states the routing default; both were installed together (A047).
- proposed: A section that cannot be briefed, because the spec will evolve in contact with the code or the brief would cost more than the work, carries `Locus: inline` beneath its `Model:` line, and is otherwise dispatched.
- passage: A section that cannot be briefed, because the spec will evolve in contact with the code or the brief would cost more than the work, carries `Locus: inline` beneath its `Model:` line, and is otherwise dispatched.

### C123
- key: Treat inline as the deliberate exception, never the default.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: dc128d8 2026-07-01, which tuned the kit for Fable as the session model and installed the dispatch default in the doctrine with the same reason; the escalation-ceiling fact is b510edc's; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The exception rule is brainstorming's, and the doctrine owns the main-thread cost (A049). No escalation ends in the main thread, since a stuck section takes the consultant's direction and an Opus fix (CJ001 under the executing-work ledger's implementing.md heading).
- proposed: Inline is the deliberate exception, never the default.
- baseline-test: yes
- passage: Inline is the deliberate exception, never the default.

### C124
- key: Write `Model:` as the model that will actually run, so an inline section on the Opus-led execution session is `Model: opus`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:44
- provenance: c2114e9 2026-08-01, after "fable (inline)" was found never to deliver Fable because the main thread runs at the session model; reason re-pointed off the retired tier bands by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The specific rule for the inline case; step 12's one-tier paragraph describes dispatched work (CJ001, A040). Flipped from keep to rewrite at section 28's close: C125's rewrite recast line 44 as three rules and states this one's first as its proposal words it, so the 'Opus-led' naming and the main-thread-is-the-session clause leave this sentence (the first surviving at line 54, the second leaving the document with C147), and the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: `Model:` names the model that will actually run, so an inline section on the execution session is `Model: opus`.
- passage: `Model:` is a bare token naming the model that runs, with the reasoning in the section body.

### C125
- key: Question rather than write the combination of `fable` plus `inline`.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:56
- provenance: c2114e9 2026-08-01, the corollary of C124 and the Fable-led-session-is-for-design rule; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22 that Fable never writes; reason re-stated by that plan's section 2 fix round 1 2026-11-22 for the held `docs/` files CJ004 now names.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: No section's `Model:` line names fable (CJ001), and a Fable main thread writes only a section wholly under `docs/` and the `docs/` files a dispatched section leaves it (CJ004), so the combination has no case left to question.
- proposed: Delete "Question `fable` plus `inline`, since a Fable main thread exists only on a design session."
- baseline-test: yes

### C126
- key: An external engine parses the `Model:` line and accepts only bare tokens, silently substituting a default, so a decorated value or trailing rationale downgrades the section with no error anywhere.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:44
- provenance: 662e5e3 2026-08-01 found the engine downgrading decorated values to sonnet with no error, and c2114e9 2026-08-01 wrote the fact here as the bare-token rule's reason.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The bare-token rule is obeyed without it and curating-docs' section-model row, which brainstorming points at, states the failure mode as the owner. The why: the engine's parser accepts only the four bare tokens and substitutes sonnet silently for anything else. Retired as the sentence 'Second, an external engine parses the `Model:` line and accepts only the bare tokens, silently substituting a default for anything else, so a decorated value or a trailing rationale downgrades the section with no error anywhere.', with line 44's framing sentence and its ordinals under C125's recast; the bare-token rule stands as that recast's third sentence.
- proposed: Delete the "an external engine parses the Model: line ... with no error anywhere" clause; the ledger and the curating-docs row carry the failure mode.
- baseline-test: yes

### C127
- key: Keep the `Model:` value a bare token and put the reasoning in the section body.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:44
- provenance: c2114e9 2026-08-01. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The instruction stays in the skill loaded at writing time (662e5e3's reasoning); curating-docs owns the values, and C126's rationale leaves (A054). Flipped from keep to rewrite at section 28's close: C125's recast of line 44 dropped the tail ', where a reader wants it anyway' after this sentence's last clause, so the sentence ends at 'section body'; the round's blind lens found the keep standing on a changed sentence, so the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: Keep the value a bare token and put the reasoning in the section body.
- passage: `Model:` is a bare token naming the model that runs, with the reasoning in the section body.

### C128
- key: Write a dispatched section so that an implementer without the conversation could build it from the section text alone.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:70
- provenance: 9e124f7 2026-06-11, the briefability test; d66c58d 2026-08-23 last reworded the line; `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: The test holds for every dispatched section now that opus writes them all (CJ001), and its remedy is CJ002, since no higher tier is left (A056).
- proposed: A dispatched section is written so that an implementer without the conversation could build it from the section text alone.
- passage: A dispatched section is written so that an implementer without the conversation could build it from the section text alone.

### C129
- key: Use the same briefability test to decide locus, and give `Locus: inline` to a section that fails it.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: c2114e9 2026-08-01, restating C121 beside the briefability test; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: Its test is C121's, so the mechanic is stated once there (A035).
- passage: A section that cannot be briefed, because the spec will evolve in contact with the code or the brief would cost more than the work, carries `Locus: inline` beneath its `Model:` line, and is otherwise dispatched.

### C130
- key: Write the section to that briefable standard, or assign it a higher tier.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:46
- provenance: 9e124f7 2026-06-11; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- superseded-by: CJ002
- reason: No higher tier is left to assign, so a section that cannot meet the standard carries `Locus: inline` (CJ002).
- proposed: Delete "Write to that standard or assign a higher tier."
- passage: Write to that standard or assign a higher tier.

### C131
- key: Leave upgrades after a failed attempt or an environment fault to executing-work, which never downgrades a section's tier mid-effort and may pick a fix writer below it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: 9e124f7 2026-06-11 installed upgrade-only; d66c58d 2026-08-23 added the environment-fault trigger and assigned which upgrade to executing-work after three Fable reviewers wedged for 4.7 hours; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- superseded-by: CJ003
- reason: No tier moves, so executing-work owns what follows a failed attempt with no upgrade or downgrade to bound, and every dispatched fix round goes to opus (CJ003).
- proposed: Delete "Executing-work owns upgrades after a failed attempt or an environment fault, and never downgrades a section's tier mid-effort. Its `references/findings.md` may pick a fix writer below a fable section, never below opus."
- passage: Executing-work owns upgrades after a failed attempt or an environment fault, and never downgrades a section's tier mid-effort. Its `references/findings.md` may pick a fix writer below a fable section, never below opus.

### C132
- key: Give a section carrying real behavioral risk a `Tests:` line naming the behaviors that earn a test and the risk driving each, in both directions where a guard or flag is involved.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: da1a895 2026-07-14, extracted from the BMAD Test Architect idea after adjudicating its confinement risk; 4247725 2026-08-27 pointed it at testing-discipline and pinned the pointer.
- verdict: keep
- reason: The line's three constraints are its boundary against confining the implementer, and the pointer phrase is pinned at test/doctrine-parity.test.js:3871 (A059). The test/doctrine-parity.test.js:3871 cite sits at the test named `the five pointers to testing-discipline outside the doctrine copies are still present` at the landing (its assertion near line 3863); prefer the test name over the line.
- passage: Where a section carries real behavioral risk, give it a `Tests:` line naming the behaviors that earn one per the testing-discipline skill's Triage (`skills/testing-discipline/SKILL.md` under the kit plugin root), and the risk driving each, in both directions where a guard or flag is involved.

### C133
- key: Take the behaviors that earn a test from the testing-discipline skill's Triage at `skills/testing-discipline/SKILL.md` under the kit plugin root.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: 4247725 2026-08-27, four surfaces stopped restating the litmus and the pointers earned a presence pin.
- verdict: keep
- reason: no finding. The pin exists because a pointer fails by going quiet; deleting this clause reds test/doctrine-parity.test.js:3871. The test/doctrine-parity.test.js:3871 cite sits at the test named `the five pointers to testing-discipline outside the doctrine copies are still present` at the landing (its assertion near line 3863); prefer the test name over the line.
- passage: the behaviors that earn one per the testing-discipline skill's Triage (`skills/testing-discipline/SKILL.md` under the kit plugin root)

### C134
- key: State intent in the `Tests:` line, never design: no fixtures, seams, or structure, which are implementation knowledge the plan does not have.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: da1a895 2026-07-14, the first of the three constraints keeping implementer judgment intact.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Ruled with C132 (A059); the constraint is the rule's boundary, not its argument.
- passage: It states **intent, never design**: what to lock, never fixtures, seams or structure.

### C135
- key: Treat the `Tests:` line as a floor over the named contracts and a ceiling on neither which behaviors are covered nor how much coverage each takes.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: da1a895 2026-07-14, the second constraint; d2e2f37 2026-09-05 split the ceiling into its two axes.
- verdict: retire
- superseded-by: AG001
- reason: Ruled with C132 (A059); the two-axis ceiling is what keeps testing-discipline's shape bar in force past the line. Superseded on 2026-10-27 by AG001 (the line is now a ceiling at the section's allocation, with the plan's reserve as the route past it; the verdict before it was keep).
- passage: It is a floor over the named contracts and a ceiling on nothing.

### C136
- key: Treat the `Tests:` line as amendable on contact with the code like any other spec claim, with the delta flagged in the Chapter.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: da1a895 2026-07-14, the third constraint.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Ruled with C132 (A059); amendability with a flagged delta is the drift rule applied to this line.
- passage: It may be amended on contact with the code, flagging the delta in the Chapter.

### C137
- key: The cheaper the tier the more the `Tests:` line matters: haiku already requires its gate named, sonnet inherits judgment it need not re-derive, and at fable it is planning-Fable orienting implementing-Fable.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:48
- provenance: da1a895 2026-07-14, argued the line's value across the tiers; last reworded by d2e2f37.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The trigger and contents are stated above it and obeyed without it. The why: a cheaper implementer cannot re-derive which behaviors carry risk, so the line is where planning judgment reaches a tier that has none of its own. Retired as line 48's closing sentence, the line ending at 'with the delta flagged in the Chapter.'; the Tests:-line pointer phrase before it stands verbatim, which the `five pointers to testing-discipline outside the doctrine copies are still present` pin in `test/doctrine-parity.test.js` reads.
- proposed: Delete "The cheaper the tier, the more the line matters: ... planning-Fable orienting implementing-Fable."
- baseline-test: yes

### C138
- key: Where a section's deliverable is a document for a reader, carry the review inputs in its body: an `Audience:` line with each persona and knowledge level, the must-answer questions per persona, a `Voice:` line (`scott` | `company` | other), the fact-base paths, and a `Disclosure:` list.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:50
- provenance: a5fce80 2026-08-18, the document review battery, whose lenses need these inputs to be adjudicable. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: no finding. The Audience: line is what summons executing-work's document pair; without it a docs section gets the code pair.
- passage: Where a section's deliverable is a document for a reader, its body carries the review inputs: an `Audience:` line naming each persona and its knowledge level, the questions the document must answer for each, a `Voice:` line, and the fact-base paths its claims are checked against.
- passage: When any persona is outside the operator and the operator's sessions, the body also carries a `Disclosure:` list of what the documents must not reveal.

### C139
- key: These lines exist for adjudication: without the audience line and the must-answer list, a blind reader's finding cannot be adjudicated, only shrugged at.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:50
- provenance: a5fce80 2026-08-18, the reason the review inputs were added to the section body.
- verdict: retire
- landed: 16c5e61 section 28
- reason: The list is complete without the account of its purpose. The why: a blind reader reports what it was left asking, and whether answering that was the document's job is decidable only against the persona and its must-answer list. Retired as the sentence 'These exist for adjudication: the blind reader reports what it was left asking, and whether answering X was the document's job for that reader is exactly what the audience line and the must-answer list settle, so without them a reader finding cannot be adjudicated, only shrugged at.', C140's sentence following the review-inputs sentence directly.
- proposed: Delete "These exist for adjudication: ... only shrugged at."
- baseline-test: yes

### C140
- key: Put all the document review inputs in the section body, never on the `Model:` line.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:50
- provenance: a5fce80 2026-08-18, seventeen days after c2114e9's bare-token rule, which the sentence itself cites as already forbidding the decoration.
- verdict: retire
- landed: 16c5e61 section 28
- reason: row 486 kept the inputs. The meaning "ride in the section body" is carried by C138's landed "its body carries the review inputs" and "the body also carries a `Disclosure:` list".
- proposed: (via A041) Reduce C140's sentence to "All of these ride in the section body", dropping "never on the Model: line, whose bare-token contract above already forbids decorating it"; C120 and C127 stay.
- baseline-test: yes
- passage: All of these ride in the section body.

### C141
- key: Give none of the document review lines to a docs-only section that names no audience.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:66
- provenance: a5fce80 2026-08-18, the boundary that keeps a plan-doc edit from drawing the document pair.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: no finding. The boundary is what distinguishes a deliverable document from housekeeping prose.
- passage: A docs-only section that names no audience carries none of them.
- flag: weak-reason

### C142
- key: Treat a tier choice as which model should do the work, never as whether to spend.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: 53d9040 2026-08-15, which retired the cost hold and the Fable Spend header after a session conflated Fable unavailable with Fable held (kaizen/archive/2026-08-07-fable-unavailable-vs-cost-hold.md). Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: Incident-born and the incident recurs whenever a session hesitates at a fable tier as a bill; no machinery decides tiers (A063).
- passage: Fable is included in the plan's allotment, and an exhausted allotment yields no work rather than a bill.

### C143
- key: Consult finishing-work's unavailability rule for what an exhausted allotment does to a dispatch and how a session detects it.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: d66c58d 2026-08-23, which made finishing-work the owner of the wedge hallmark and turned brainstorming's restatement into a pointer.
- verdict: keep
- reason: no finding. The ownership map places the quiet-dispatch rule in finishing-work; this is the pointer that commit installed.
- passage: Executing-work's capacity reading and finishing-work's unavailability rule state how a session detects exhaustion and what it does to a dispatch.

### C144
- key: Treat a normal effort's Fable surface as standing and expected, and read which dispatches draw it in executing-work's reviewer rule, finishing-work's finishing reviews and the consult skill's model rule.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: d156f46 2026-07-31 installed the enumeration so the Fable Spend header could forecast spend; 53d9040 retired that header, and e181897, e00d1e3 and 0faeb51 each had to move this copy with the reviewer rule; key re-stated to the pointer by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, since its enumeration named fable-tier sections and no section carries that tier.
- verdict: retire
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The header it served is gone and every reviewer-rule change since has had to carry this copy, which is the drift the one-owner decision exists to stop; it becomes a pointer at executing-work's reviewer rule, finishing-work's reviews and consult's model rule (A064). Lands as 'A normal effort's Fable surface is standing and expected, and which dispatches draw it is stated by executing-work's reviewer rule, finishing-work's finishing reviews and the consult skill's model rule.', the enumeration gone.
- proposed: (via A064) Replace the enumeration with a pointer: a normal effort's Fable surface is standing and expected, and which dispatches draw it is stated by executing-work's reviewer rule, finishing-work's finishing reviews and the consult skill's model rule.
- baseline-test: yes
- passage: Executing-work's reviewer rule, finishing-work's finishing reviews and the consult skill's model rule state which dispatches draw Fable.

### C145
- key: Use a Fable-led session for design work: brainstorming, specs, adjudication, and the finishing pass of a high-stakes effort.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: dc128d8 2026-07-01 tuned the kit for Fable as the session model; 5854b9b 2026-07-26 moved the session-mode rule from the doctrine into brainstorming.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: no finding. The session-mode rule's positive half; the operator's 2026-08-18 ruling (design-work-waits-for-its-specced-top-tier) names design strength as where the tiers diverge.
- passage: A Fable-led session is for design: brainstorming, specs, adjudication, and the finishing pass of a high-stakes effort.

### C146
- key: Keep execution on a session running the execution model, Opus-led today.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: dc128d8 2026-07-01 via 5854b9b 2026-07-26; 456ba81 and 53d9040 regrounded its reasoning as the metering facts changed.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: The rule with its tempting-exception rejection stays; C148 is its remedy and C147's reasoning moves here (A066, A067). Flipped from keep to rewrite at section 28's close: C147's retire took the because-clause after this sentence's comma, so the comma becomes a period, and the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: Execution belongs to a session on the execution model (Opus-led today).
- passage: Execution belongs to a session on the execution model (Opus-led), whatever the plan's size.

### C147
- key: A Fable-led execution session burns the shared allotment fastest where it adds least, and cannot fall back mid-session the way a dispatch can, because the session model is the session.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: dc128d8 2026-07-01; regrounded by 456ba81 2026-07-18 (plan-usage metering) and 53d9040 2026-08-15 (allotment model).
- verdict: retire
- landed: 16c5e61 section 28
- reason: The rule is obeyed without it, and the reasoning has needed rewriting at every metering change. The why: a Fable-led session spends the shared allotment on execution keystrokes where cheaper tiers do the same work, and unlike a dispatch it cannot swap model mid-session. Retired as the clause ', because a Fable-led execution session burns the shared allotment fastest where it adds least, and it cannot fall back mid-session the way a dispatch can: the session model is the session', the comma becoming a period. `README.md` line 216 states the same reasoning on its own rather than pointing here; it is a second carrier, not a pointer, and stays. Its landing respelled C146's keep sentence; C146 records the flip. Fixed at section 28's close: `plugins/grimoire/skills/peer-sessions/SKILL.md` line 89 (the Worker row of its seat table) pointed at this skill's 'own rule that the session model is the session', the reasoning this entry retires; the round found the pointer aimed at nothing, and the close pass re-aimed it at the rule line 54 still states ('execution belongs to the execution model'), under executing-work step 5's re-open rule, the clause being un-keyed in the peer-sessions ledger.
- proposed: Delete "because a Fable-led execution session burns the shared allotment fastest where it adds least, and it cannot fall back mid-session the way a dispatch can: the session model is the session".
- baseline-test: yes

### C148
- key: When a Fable-led session is asked to execute, hand off the spec to a fresh execution-model session rather than doing the work.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: 5854b9b 2026-07-26, the handoff as the remedy for the session-mode rule. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: States the act at a trigger the general rule does not name; C149's handoff mechanism folds into this sentence (A066, A070). Flipped from keep to rewrite at section 28's close: C149's rewrite folded its handoff mechanism into this sentence, so the parenthetical opens after 'not a favor' as a colon clause carrying the plan doc, and the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: When a Fable-led session is asked to execute, the move is a handoff, not a favor: the spec plus a fresh execution-model session, with the plan doc carrying the context.
- passage: A Fable-led session asked to execute hands off instead: the spec plus a fresh Opus-led session, with the plan doc carrying the context.

### C149
- key: Keep resting context lean and hand off via the plan doc rather than carrying context, so a long stretch recovers from the doc alone.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: 5854b9b 2026-07-26, carried over from the doctrine's session-mode guidance (dc128d8). Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: 16c5e61 section 28
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The doc-carries-state rule is the doctrine's and recover-from-the-doc-alone is executing-work's Chapter rule; the handoff mechanism folds into C148 and the recovery restatement leaves (A070). Lands folded into C148's sentence as 'the move is a handoff, not a favor: the spec plus a fresh execution-model session, with the plan doc carrying the context.', the clause order carrying the fold after C148's 'not a favor'; the resting-context clause leaves, line 54 ending 'Keep execution mains on the execution model, and leave the review tiers as rostered.' Its landing respelled C148's keep sentence; C148 records the flip.
- proposed: (via A070) Fold into C148: "the move is a handoff, the spec plus a fresh execution-model session, with the plan doc carrying the context", and drop "keep resting context lean (hand off via the plan doc rather than carrying context; a long stretch recovers from the doc alone)".
- baseline-test: yes
- passage: the spec plus a fresh Opus-led session, with the plan doc carrying the context.
- flag: stale

### C150
- key: Leave the review tiers as rostered.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: 5854b9b 2026-07-26, closing the session-mode paragraph so a Fable-led design session does not re-tier the roster it hands off.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Does not meet the plan review's dispatch, whose tier brainstorming rosters itself at step 10 (A072).
- passage: Leave the review tiers as rostered.

### C151
- key: Prefer rich references over prose: acceptance criteria as rubrics, and a mockup or reference implementation over a description for UI or visual work.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: 5854b9b 2026-07-26, rich-references guidance absorbed from the doctrine; docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17 moved the runnable check to the `Verify:` line.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A rubric or a mockup is what an implementer reads the acceptance against without the conversation, where prose has to be interpreted. The runnable check is named on the `Verify:` line by its catalog row (F001), so this sentence leaves it out rather than give the check two carriers.
- proposed: Prefer rich references over prose: acceptance criteria as rubrics, and for UI or visual work a mockup or reference implementation over a description.
- passage: Prefer rich references over prose: acceptance criteria as rubrics, and for UI or visual work a mockup or reference implementation over a description.

### C152
- key: Put the rubric, mockup, or reference implementation on the section's `References:` line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:58
- provenance: 5854b9b 2026-07-26, the template line the guidance rides on; docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17 moved the runnable check to the `Verify:` line.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: no finding. The line is where a dispatched implementer finds the reference without the conversation.
- passage: They ride on the `References:` line.

### C153
- key: Write the spec to the fixed template: title, then `Status:`, `Commit Model:` and `Created:` header lines, then Goal, Approach, Sections of Work, Out of Scope, Assumptions, Operator Verification, Open Questions, and Chapters.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: no provenance found (the template dates from f8c0649 2026-06-10, the INIT commit; later sections were added by a00a4ea and e872098).
- verdict: keep
- reason: no finding. The template is the normative instance of curating-docs' frozen machine contract, which that skill says in terms.
- superseded-by: C181
- passage: Commit Model: Review-Only | Branch-and-PR | Commit-and-Push

### C154
- key: Write the Goal as one paragraph stating what exists when this is done and why it matters.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:67
- provenance: no provenance found (INIT-era template text, f8c0649 2026-06-10).
- verdict: keep
- reason: no finding. The Goal, with the `## Intent` record beside it, is what the plan reviewer reads against, so its shape is load-bearing since ead49db.
- passage: One paragraph. What exists when this is done, and why it matters.

### C155
- key: Write the Approach as the agreed design with key decisions and reasoning, so future sessions and post-compaction recovery understand intent rather than just steps.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:70
- provenance: no provenance found (INIT-era template text, f8c0649 2026-06-10).
- verdict: keep
- reason: no finding. The Approach is what a compacted session recovers intent from and what the plan reviewer reads as subject rather than contamination.
- passage: The agreed design, with key decisions and their reasoning, so a later or compacted session understands intent, not just steps.

### C156
- key: Record the sweep's result in the Approach: the searches run and the surfaces they found.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:73
- provenance: 83b81ac 2026-08-19, section 3 of the boundary-cadence plan, which found the scope rule demanded spec content the template had no slot for.
- verdict: keep
- reason: no finding in this range; the slot exists so step 10's coverage check has a list to read the sections against.
- passage: Where step 7's sweep ran, its result: the searches run and the surfaces they found.

### C157
- key: Give each numbered section a name, a `Model: opus` line, an optional `Locus:` line, what gets built with acceptance criteria as verifiable statements, and a `Files in scope:` line derived from the Approach's sweep.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:106
- provenance: f8c0649 2026-06-10 INIT template; the Model: values from 9e124f7, the Locus: line from c2114e9, Files in scope from 83b81ac; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: The template instances the contract rows curating-docs names as normatively instanced here; the duty (C111), the omission gloss (C122) and the field are one instruction (A073, A074). The `Model:` line shows opus alone, since no other tier is a section's (CJ001), while the machine contract keeps all four values for the outside parser. curating-docs' claim that this pick-list still carries a decorated value is stale since c2114e9 and is that document's to fix.
- proposed: Model: opus
- passage: Model: opus
- passage: Files in scope: <derived from the Approach's sweep where one ran>.
- flag: stale

### C158
- key: Write Out of Scope as explicitly excluded items, so drift is detectable.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:86
- provenance: no provenance found (INIT-era template text, 656310e 2026-06-10).
- verdict: keep
- reason: no finding. Step 10's coverage check places swept surfaces here or in a section, so the section is load-bearing since 83b81ac.
- passage: Explicitly excluded items, so drift is detectable.

### C159
- key: Write one Assumptions bullet per assumption in the exact form `- assumed YYYY-MM-DD (<route: a source name | default>): <the assumption>; reversal: <what changing it costs>`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:89
- provenance: e872098 2026-08-18, the intake-gap-check plan, with the line format locked in every brief so three parallel implementers could not drift.
- verdict: keep
- reason: The form governs both homes; the split by time (section at design, Chapter line at execution) is stated in the same block, so C161 does not contend (A076).
- passage: `- assumed YYYY-MM-DD (<route: a source name | default>): <the assumption>; reversal: <what changing it costs>`.

### C160
- key: Show an assumption to the operator in the recap first and record it in `## Assumptions` after, never the reverse.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:93
- provenance: dff4ef9 2026-08-18, the finishing review that propagated e872098's rule that an assumption never lives only in a document.
- verdict: keep
- reason: The ordering is the operative half of the doctrine's never-only-in-a-document rule at the moment the spec is written (A077).
- passage: An assumption is shown to me in the recap first and recorded here after, never the reverse.

### C161
- key: Freeze the `## Assumptions` section at approval: make no routine per-section append there.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:93
- provenance: dff4ef9 2026-08-18, after e872098's reviewers found routine appends would mutate the region the external engine's approval fingerprint covers.
- verdict: keep
- reason: Brainstorming states the freeze with its fingerprint reason and the deliberate-amendment carve-out; executing-work restates the conclusion (A080). The reason is the bound between the routine append and the deliberate amendment, which the same commit's Critical fix drew.
- passage: This section freezes at approval, because everything above `## Chapters` falls inside the external engine's approval-scoped fingerprint.

### C162
- key: Still make a deliberate spec amendment above the `## Chapters` line when the design changes, and record it in a Chapter as the drift it is.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:96
- provenance: dff4ef9 2026-08-18, the fix for a freeze rationale that over-proved and condemned deliberate amendments along with routine appends.
- verdict: keep
- reason: The general rule for any edit above the Chapters line; curating-docs states it for two headings and the doctrine routes finishing-time drift (A082).
- passage: The freeze bars the routine per-section append, never a deliberate spec amendment above that line when the design changes, which a Chapter records as drift.

### C163
- key: Put an assumption made during execution on the Chapter's `Assumptions:` line in the same bullet form with `, section N` added inside the parenthetical.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:99
- provenance: dff4ef9 2026-08-18, the execution-time home below the fingerprint boundary.
- verdict: keep
- reason: Brainstorming owns the bullet form and the section-number addition; executing-work's Chapter template names the field (A084).
- passage: An assumption made during execution rides the Chapter's `Assumptions:` line instead, in this form with `, section N` added inside the parenthetical.

### C164
- key: Use the `## Operator Verification` section, owed for any check only the operator can run, each item naming what they run or observe and what outcome reopens the work.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:124
- provenance: a00a4ea 2026-08-06, a kaizen fix after an effort whose last gate was operator-only had no way to close (kaizen/archive/2026-08-06-operator-verification-handoff.md); amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which states when the section is owed in place of the bare optional marking.
- verdict: rewrite
- reason: no finding. The handoff is content rather than a status because Complete is the frozen contract's only terminal value. The section is owed for any check only the operator can run and not owed otherwise. That is what "(Optional.)" meant, and it is how C068 routes a Goal sentence only the operator can deliver. The bare marking read as optional even where step 10 sends an item, so the marking was the sentence that changed, and C068 stands.
- passage: Owed for any check only I can run. Each item names what I run or observe and what outcome reopens the work.

### C165
- key: Never write an Operator Verification item as a Section of Work.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:105
- provenance: a00a4ea 2026-08-06, the prohibition whose incident was a plan stranded In Progress on a section Claude could not close.
- verdict: keep
- reason: Incident-born and the incident recurs on any operator-only criterion; no machinery refuses such a section (A086).
- passage: Never write one of these as a Section of Work.

### C166
- key: Read finishing-work for the completion semantics of Operator Verification items.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:106
- provenance: a00a4ea 2026-08-06, pointing at finishing-work's step 5 handoff.
- verdict: keep
- reason: no finding. Finishing-work owns whether pending operator checks hold the plan open.
- passage: Finishing-work owns their completion semantics.

### C167
- key: Write Open Questions as unresolved items with who owns each answer.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:109
- provenance: no provenance found (INIT-era template text, 656310e 2026-06-10).
- verdict: keep
- reason: no finding. The owner column is what turns a question into a routable item.
- passage: Unresolved items and who owns the answer.
- flag: weak-reason

### C168
- key: Leave `## Chapters` empty at creation; executing-work appends to it as sections complete.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:112
- provenance: no provenance found (INIT-era template text, 656310e 2026-06-10).
- verdict: keep
- reason: Already pointer-shaped: names executing-work as the appender and states only the template's own leave-empty rule (A087).
- passage: (Appended by executing-work as sections complete. Leave empty at creation.)

### C169
- key: Pick the `Status:` line at authoring: `In Progress` for a spec whose run starts now, `Ready` for one deliberately parked.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:116
- provenance: 897d921 2026-08-29, section 2 of the plan-lifecycle plan: Ready shipped with readers and no producer because the template still hardcoded In Progress, so two finished drafts on another machine went unseen.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: The pick is the producer's instruction and stays; the trailing "the run that starts it moves to In Progress" clause is executing-work's instruction without its external-engine carve-out and leaves (A089, A090). No machinery writes the value at authoring (A091). Lands as 'and one written and deliberately parked is born `Ready`, which session start surfaces as parked rather than offering for resume.', the moves-to-`In Progress` clause gone.
- proposed: (via A090) Drop "and which the run that starts it moves to In Progress" from line 116, keeping the pick and what Ready means at session start.
- baseline-test: yes
- passage: Pick the `Status:` line at authoring: `In Progress` for a run that starts now, and `Ready` for one deliberately parked, which session start surfaces as parked rather than offering for resume.

### C170
- key: See `curating-docs/SKILL.md`'s machine contract section for the frozen header and structure shape and which values it accepts, including `Model:`.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:118
- provenance: 662e5e3 2026-08-01, which declared the plan-doc machine contract in curating-docs with a pointer from brainstorming because a header rule reaches an author only in the skill loaded at writing time.
- verdict: keep
- reason: no finding. The pointer is the mechanism that commit chose; the contract is frozen v1 and owned there.
- passage: The header and structure above are a machine contract: `curating-docs/SKILL.md`'s machine contract section states its frozen shape and accepted values, including `Model:`.

### C171
- key: Keep `## Assumptions` outside `## Sections of Work`, whose block any foreign `##` heading ends early.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:118
- provenance: e872098 2026-08-18, written beside the pointer when the Assumptions section was added.
- verdict: retire
- landed: 16c5e61 section 28
- reason: curating-docs states the placement rule whole with its reason, the same sentence already points there, and the template places the section correctly; the clause is a copy beside a pointer (A093). Retired as the clause ', and it must stay outside `## Sections of Work`, whose block any foreign `##` heading ends early', line 118 ending at 'it is inert to the external parser.' `docs/architecture.md` line 69 attributes the placement rule to this skill's spec template ('required to stay outside `## Sections of Work`, whose block any foreign `##` heading ends early'), which the spec's Execution surface names as the known instance of executing-work step 5's re-open rule; fixed at section 28's close, after the round found the records step had routed it to the backlog instead: line 69 now reads 'its spec template holds the `## Assumptions` section, which is inert to the plan-doc parser and which `curating-docs` places outside `## Sections of Work`,'.
- proposed: (via A093) Delete "and it must stay outside ## Sections of Work, whose block any foreign ## heading ends early" from line 118, leaving the pointer and the parser-inertness note.
- baseline-test: yes

### C172
- key: Do not write a spec for a trivial fix or a small obvious change; just fix it under the global rules; a small change brought as its own ask still passes a ground of the worth test.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:147
- provenance: no provenance found (INIT-era text, 656310e 2026-06-10; a8770b3 reworded it to first person). Its last sentence: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1, on two of the architect's rulings of 2026-11-13, the first stating the worth test and the second scoping it to a small change brought as its own ask, both listed among the Rulings in that plan's `## Intent`.
- verdict: retire
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The skill's own stand-down boundary, which the doctrine's non-trivial bound does not state for a skill already loaded (A096). A small change brought as its own ask skips the spec and not the worth test, since the small and clearly valuable class is the one the test exists to meet (BP001).
- passage: A trivial fix or a small obvious change needs no spec, so fix it under the global rules. A small change brought as its own ask still passes a ground of Worth Before Design before it is built.

### C173
- key: Where a brainstorm request turns out to be trivial, say so and offer to just do it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:122
- provenance: no provenance found (INIT-era text, 656310e 2026-06-10).
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: An operator-decision gate on the shape of a requested effort; overriding a request the operator made is covered by no standing grant, so it stays (A098).
- passage: If I ask to brainstorm something trivial, say so and offer to just do it.

### C175
- key: Carry a one-line summary of the `## Intent` record beside the sketch's `Assumptions` block.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:34
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The record is written in the operator's words and the operator approves the sketch, so the sketch is where the record's content is shown before it is written. A record first seen in the spec would reverse the order C160 fixes for an assumption.
- passage: The sketch also carries beside it a one-line summary of the `## Intent` record the spec will hold.

### C180
- key: Append a ruling made after approval to `## Intent` the same turn, dated, as a deliberate amendment recorded in the Chapter as drift.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:147
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which cut the clause restating what the same terms carry.
- verdict: rewrite
- reason: C162 states the deliberate amendment for any edit above `## Chapters`, and this sentence names `## Intent` as one section that rule reaches, so a ruling has a home the fingerprint rule already accounts for. The sentence counts nothing, since the freeze's rule is stated over every heading above `## Chapters` rather than over an enumerated few, and a count would be wrong the next time one is added. Step 9's closing sentence points here rather than restating it. The same-turn bound is what keeps a ruling from dying with the conversation, which is the gap the section exists to close. The trailing "recorded in the Chapter as drift" restated what "on the same terms" carries from the freeze sentence before it (C162), and was cut to pay for that section's pointers.
- passage: `## Intent` is a section such an amendment reaches: a ruling I make after the spec ships is appended there the same turn, dated, on the same terms.

### C181
- key: Put `## Intent` in the spec template between `## Goal` and `## Approach`, described as what the operator asked for and why, in their words, the `Serves:` line and the why chain among its parts, what and why only.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:83
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; supersedes the section order in C153. Amended in place by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, which named the why chain among the parts so the template and step 9 (C177) list the same parts. Amended in place by docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24, which named the `Serves:` line above it among the parts (DB004).
- verdict: keep
- reason: The heading sits above `## Sections of Work`, so the parser's bounded blocks never meet it, which curating-docs states beside `## Assumptions`. It sits between the Goal and the Approach because the plan reviewer and every fresh reader read the what, then the why, then the how. The template line names the parts and points at step 9 for the rest, so the two do not drift.
- passage: What I asked for and why, in my words where the session has them: the `Serves:` line above, `none` until step 9 copies an item into it, the frame, the why chain with its constraint and the point inside it, what done does and does not need to do, the refused alternatives with their reasons, later rulings, and a provenance line. What and why only. Step 9 states the parts, the register and the bound.

### C182
- key: In the spec self-review, read the `## Intent` record's not-done half with its refused alternatives beside it, name one mechanism the not-done half would refuse, and rewrite the record before the blind read where none can be named.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 4 2026-09-19; the plan-reviewer's `[unrefusable-frame]` question is the same check run by a fresh reader afterwards.
- verdict: retire
- reason: row 475 (Intent refusal naming test), dropped under the mechanism cut.
- passage: Read the `## Intent` record's not-done half, with the refused alternatives beside it, and name one mechanism it would refuse. Where you can name none, rewrite the record before the blind read.
- ruled: cut 2026-09-30

### C183
- key: In the spec self-review, run the Jev coverage tool over the spec between the inline pass and the blind read, re-read the thinnest sections against their lowest topics, and record its closing line in the handoff recap as it printed, or the by-hand not-run form where it printed none.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: docs/plans/claude-kit_jev-coverage-check_spec_v1.md section 3 2026-09-21; the operator's six rounds of experiments on 2026-09-20 found that Jev answers a precise question cheaply and repeatably and cannot invent the question.
- verdict: retire
- reason: row 476 (Jev coverage check), dropped under the mechanism cut.
- passage: Record the tool's closing line in the handoff recap beside the blind-read line, in whichever of its three forms it printed: `jev coverage: <n> sections, thinnest <N> at <mean>`, `jev coverage: not checked (<reason>)`, or `jev coverage: not configured`. A not-checked or not-configured line is recorded as it printed and never retried into a pass. Where the tool printed no closing line, because the session could not run it or it refused its arguments, write the fourth form by hand: `jev coverage: not run (<why>)`.
- passage: No score reaches the blind reader or the plan reviewer. A spec that skips the blind read may still run this check.
- ruled: cut 2026-09-30

### W001
- key: Treat a paragraph's phrasing as design: have a `Tests:` line or an acceptance bullet name the direction, token or agreement a pin holds, never the sentence that carries it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:92
- provenance: docs/plans/claude-kit_test-requirement-axis_spec_v1.md section 2 2026-09-20; one of the four single-lens additions the operator accepted on 2026-09-17.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Extends C134's intent-never-design constraint to wording. A spec that quotes a sentence as the thing to lock hands the implementer a wording pin by plan, which the testing-discipline skill retires as a pin on a choice, and the implementer would then be amending the line on contact at every such section. Naming the direction, token or agreement keeps the plan's `Tests:` line on the requirement. C135 and C136 stand unchanged: the floor over the named contracts and the line's amendability already agree with the dispatch brief's field as executing-work now states it.
- passage: Like an acceptance bullet, it names the direction, token or agreement a pin holds, never the sentence that carries it.

### P001
- key: State that a section's `Voice:` value names a voice reference in the `prose-register` skill or names none.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:96
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 4, which gave the voice layer one home and made the `Voice:` line a pointer into it; the line itself dates to a5fce80 2026-08-18, the document review battery.
- verdict: keep
- reason: C138 names the field and this states what its value means, which is what a plan author needs to fill it. The prose reviewer keys its voice branch on a named reference rather than on a fixed value, so a section writing a value that names none is choosing the register-alone read deliberately. The spec template's `Audience:` line carries the same meaning in the compressed form that block gives every field.
- passage: The `Voice:` value names a voice reference in the `prose-register` skill, or names none.

### F001
- key: Give every section a `Verify:` line after `Tests:` stating how it is shown complete, by each catalog row it runs with its argument, or `none, because <why>`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:94
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: A section that names its instrument before it is built cannot reach review with an acceptance nothing settles. The rows come from the repository's catalog rather than the skill, because the instruments differ per repository and the kit's own are instances. The line stands apart from `References:`, because a line naming both a picture and a command is read for neither, the spec's refused alternative. The none form makes a section with no instrument a stated choice rather than an omission.
- passage: Verify: <required> how the section is shown complete: each `docs/verification.md` row it runs, with its argument, or `none, because <why>`.

### AB003
- key: Ask why first, as step 1's interview states, and put the design questions after the chain ends.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19.
- verdict: keep
- reason: C021 picks the question whose answer most changes the design, and before the chain exists that question is why, since every design question answers the ask as brought. The sentence orders the two rather than restating the interview, which AB001 owns.
- passage: The first question is why, asked as step 1's interview states until the chain ends, and the design questions follow it.

### AB004
- key: Give a section whose method is a choice a `Method:` line saying which method and why, as intent never design, which no consumer parses.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:64
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, on the operator's ruling of 2026-10-18 under that plan's Intent: "let's include them for now, we can amend them out later if they aren't adding value", given on a prompt asking what methods and tools a top professional would use.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The line carries the one piece of method the plan does hold, the choice among methods where more than one would do, without reaching the fixtures and seams C134 keeps out of the `Tests:` line. No consumer parses it because the plan-doc machine contract (curating-docs) names the parsed lines and this is not one, so a plan may omit it with no tooling effect. The trial sentence names the exit so a later plan can retire the line on evidence rather than re-argue it.
- passage: A section whose method is a choice, where more than one would do, carries it on a `Method:` line with why this one, as intent and never design, and no consumer parses the line. That line is my trial, kept until a later plan shows it adds nothing.

### AB005
- key: Carry the optional `Method:` line in the section template after `Tests:`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:94
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19.
- verdict: keep
- reason: The template is the structural slot AB004's rule fills, since a prose reminder near a template is the form writing-skills says backfires for an omitted element. It sits after `Tests:` because both are intent lines, and before `Verify:`, which names the instrument rather than the method.
- passage: Method: <optional> the method the section uses where more than one would do, and why this one

### AB006
- key: Where an option's cost is a figure, measure it as the doctrine's "Ground recommendations in the project's own data, source-of-truth, and history" bullet states.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 3 2026-10-19, on the operator's approval of 2026-10-18 under that plan's Intent ("Let's do all of the above"), whose Goal asks that every decision ask carry measured facts or say which fact it could not measure.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: An option's cost is often the figure the operator weighs the options by, and a cost such as lock-in has no number, so the rule binds only where there is one. So step 5 is where the doctrine's measured-figure rule meets the design dialog. The step names the doctrine bullet by its lead, as C028 names the fork bullet, and the doctrine owns the measured and unmeasured cases, so the step restates neither.
- passage: Where an option's cost is a figure, it is measured as the doctrine's "Ground recommendations in the project's own data, source-of-truth, and history" bullet states.

### DB004
- key: Carry the `Serves:` line in the spec template as the first line under `## Intent`, reading `Serves: none` until step 9 copies an item into it, with a blank line before the description.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:81
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24.
- verdict: keep
- reason: The template is the structural slot DB002's rule fills, since a prose reminder near a template is the form writing-skills says backfires for an omitted element. It sits first under the heading so a plan copied from the template carries the line where the broker reads it, and the template's description line names it among the parts so the template and step 9 (C177, C181) list the same parts. The template reads `Serves: none` rather than a placeholder, because the broker reads the line by its anchor and a placeholder left unfilled would show as a cited item, while `none` left unfilled is flagged as the plan serving none. The blank line after it keeps the description out of the line's paragraph, the shape DB002 states.
- passage: Serves: none

### AG001
- key: Treat the `Tests:` line as a floor over the named contracts and a ceiling at the section's allocation, and send a candidate past the allocation to the orchestrator for the plan's reserve.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:58
- provenance: section 2 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, the plan's Approach bullet "The `Tests:` line becomes floor and ceiling".
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 2
- reason: The old clause "a ceiling on nothing" is where over-testing was licensed in writing, and the plan's Goal makes the line a ceiling as well as a floor. The testing-discipline skill's floor-and-ceiling bullet states the rule, this paragraph sets the allocation and names the reserve header, and executing-work's findings reference points here for the fix round. Supersedes C135.
- passage: It is a floor over the named contracts and a ceiling at the section's allocation, stated on the line as a count of tests or of test lines by layer.
- passage: A candidate past the allocation goes to the orchestrator for the plan's reserve, which the spec header names as `Test Reserve: <n> tests` or `<n> lines`, in the unit the plan's allocations use.

### AG002
- key: Name the plan's test reserve on a `Test Reserve:` header line, in the unit the plan's allocations use.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:75
- provenance: section 2 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, the same Approach bullet, which makes the reserve a plan header the orchestrator draws from.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 2
- reason: The paragraph names the header line, so the Spec Format block carries it beside the commit model, where the orchestrator reads the plan's other run-wide settings.
- passage: Test Reserve: <n> tests | <n> lines

### AG003
- key: State each section's test allocation on its `Tests:` template line as a count of tests or of test lines by layer.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:96
- provenance: section 2 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, the same Approach bullet.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 2
- reason: The ceiling is only a ceiling where the line states a number, so the template slot the architect fills carries the allocation.
- passage: with the allocation as a count of tests or of test lines by layer.

### AG004
- key: State the reserve in tests when a plan mixes tests and lines across sections.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:58
- provenance: section 2 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, the plan's Approach bullet "The `Tests:` line becomes floor and ceiling".
- verdict: retire
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The reserve is drawn by every section, and a count in one unit cannot be spent against an allocation in the other. Tests are the unit that converts without a guess about line length.
- passage: A plan mixing tests and lines across sections states its reserve in tests.

### AG005
- key: Grant a request from the reserve or decline it with a reason, decline once the reserve is spent, record each draw, each overdraw and the reserve left on the Chapter's `Gate:` line, and read a plan with no reserve header as a floor alone.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: finishing pass of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-28, whose adversarial review found these rules only in executing-work's `implementing.md:145` while the plan's Approach names brainstorming step 12 as the reserve's one owner; moved here from that line. Rewritten on 2026-12-12 by sections 3 and 9 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut and its architect restores, to the passage as it now reads. Restored on 2026-12-13 by section 3 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md`, which states again the grant and the `Gate:` record that the cold-read cut of pull request 1743 removed while executing-work's three references still point at step 12 for them. Reworded on 2026-12-16 by section 1 of `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md`, from kit issues 1793, 1797 and 1799, so the `Gate:` line also records each overdraw (DI006 below).
- verdict: rewrite
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` finishing pass
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 9; 4cb6e1bcd section 3
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: The reserve is a cap only where a draw past it is refused and every draw is visible, and the plan names one owner so the rule cannot drift between copies. A plan written before the header has no reserve to draw on, so its line stays a floor. An overdraw passes a spent reserve, so the line names each one beside the draws for the reader checking the cap.
- passage: The orchestrator grants a request from the reserve or declines it with a reason, and a spent reserve declines.
- passage: The Chapter's `Gate:` line records each draw, each overdraw and the reserve left.
- passage: A plan whose header names no `Test Reserve:`, every plan written before the header, reads each `Tests:` line as a floor alone.

### AI001
- key: Assign `haiku` to no section and dispatch `implementer-haiku` from no plan, a trial plan included, keeping the token in the machine contract for the parser alone.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:55
- provenance: `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30, on the operator's rulings of 2026-10-30 recorded under that plan's Intent; it replaces the sentence that left the tier to a trial plan after C114's retirement; retired by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling.
- verdict: retire
- superseded-by: AO001
- landed: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1
- reason: The haiku band admits the tier on the author's named reason (AO001), so the paragraph barring it is cut.
- proposed: Delete the paragraph that opens "`haiku` writes no section."
- passage: `haiku` writes no section. No plan dispatches `implementer-haiku`, a trial plan included. The token stays in the machine contract for the parser alone.

### AO001
- key: Assign haiku only where the plan's author names in the body the specific reason it is preferred over opus, never on a security-sensitive surface.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:51
- provenance: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1, on the operator's ruling of 2026-10-30 under that plan's Intent; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22 that the Sonnet and Haiku writers go.
- verdict: retire
- superseded-by: CJ001
- reason: Haiku writes no section, so no band admits it (CJ001).
- proposed: Delete the bullet "**haiku:** only where the plan's author names in the body the specific reason haiku is preferred over opus. Never on a security-sensitive surface, which is a fable reason."
- passage: **haiku:** only where the plan's author names in the body the specific reason haiku is preferred over opus. Never on a security-sensitive surface, which is a fable reason.

### AO002
- key: Fix a haiku or sonnet `Model:` on a section whose body names a fable reason during the spec self-review.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:38
- provenance: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: No section carries a fable reason or a haiku or sonnet line, so step 10's one `Model:` item (A001) covers every line but opus.
- proposed: Delete "and a haiku or sonnet line on a section whose body names a fable reason".

### AO003
- key: Read a security-sensitive surface as any surface executing-work's security-reviewer trigger names, and also every guard, every hook and every security document.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:54
- provenance: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: Its only readers were the haiku and sonnet bands (AO001, C115) and executing-work's dispatch row, and none keeps a use for it. The security reviewer's trigger in `executing-work/references/review.md` stands on its own text.
- proposed: Delete the two sentences "A security-sensitive surface is any surface `executing-work/references/review.md`'s security-reviewer trigger names. It also covers every guard, every hook and every security document, such as `docs/security-model.md`."

### AO004
- key: Fix a haiku or sonnet `Model:` on a section that touches a security-sensitive surface during the spec self-review.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:38
- provenance: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1; retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- reason: The security-sensitive surface definition left with the bands it served (AO003), and A001's item covers a haiku or sonnet line wherever it sits.
- proposed: Delete "or that touches a security-sensitive surface,".

### AP001
- key: Give a section whose Files in scope lie wholly under `docs/` a `Locus: inline` line when the plan is written, and keep a section naming a `docs/` file beside other files dispatched.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:68
- provenance: `docs/plans/claude-kit_docs-held-by-orchestrator_spec_v1.md` section 1, from kit issues 753, 798, 841, 840, 718 and 438; the first sentence's "whatever its tier" removed by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that leave opus every section's one tier. Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_docs-held-by-orchestrator_spec_v1.md` section 1; `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: Executing-work runs a docs-only section in the main thread (c2.C015 under that ledger), so a plan written without the line leaves the routing to be found at the section open. A mixed section sent inline would run on the session's model rather than opus for one `docs/` row, so it stays dispatched and its `docs/` file rides the brief's held-files field (AP001 under that ledger).
- proposed: A section whose Files in scope lie wholly under `docs/` carries `Locus: inline`, since executing-work runs it in the main thread.
- passage: A section whose Files in scope lie wholly under `docs/` carries `Locus: inline`, since executing-work runs it in the main thread.

### AZ001
- key: File an Open Questions item the operator owns with `ask_open`, and name the ask's id on the item's line.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:123
- provenance: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 fix round 1 2026-11-09, on the operator's words of 2026-11-08 quoted in that plan's `## Intent`, that plans waiting on him were "silently disappearing into chat history".
- verdict: keep
- landed: `docs/plans/claude-kit_one-record-for-a-wait_spec_v1.md` section 1 fix round 1
- reason: The doctrine's one-record rule names a plan's Open Questions among the surfaces that never stand in for the ask (AZ001 under the operating-instructions ledger), and this template line is where a plan author meets an item the operator owns. The owner column already routes the item (C167), so the ask is filed where the owner is the operator, and the id on the line ties the question to its record.
- passage: An item the operator owns is filed with `ask_open`, and the line names the ask's id.

### BP001
- key: Before any design step, search the plan records and the memory store for the surface's name, let an open draft that already specifies the change take it, whether or not its worker has started, then ask what failed, how often, who pays and what the fix costs, and what it costs to keep, who pays that and how often.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:20
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog". Amended on the architect's design rulings of 2026-11-13 at that section's review; rewritten in place by `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 1 2026-11-15, which adds what the addition costs to keep, who pays and how often.
- verdict: rewrite
- landed: `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 1
- reason: Under the architect runbook's "small and clearly valuable" test, 256 pull requests were opened on the kit in 13 days and 65 sat open as drafts on 2026-11-13, 17 of the 55 unstarted ones with no observed failure behind them (the plan's Goal). Searching first finds the draft that already holds the change, so no second plan is written, and finds any earlier `Seen, not built:` sighting (BP006). The four questions are the plan's, so a seat does by rule what the operator named as the main job, saying no (the plan's frame). The keeping cost joins them because adding costs the session nothing, while every session that loads the text, every gate run and the operator's attention pay later (the additions-earn-their-keep plan's Intent).
- passage: Put the worth test to an ask before any design step, since a true finding is not yet a reason to build. First search for the surface's name in the plan records, which are `docs/plans` and `docs/archive` on the trunk and the plan document of each open draft pull request, and in the memory store: read the `memq recall` digest, which serves Process step 1 too, and narrow it with `memq find`. Where `find` is withheld, the digest alone serves. An open draft whose Goal or a section already specifies the change takes it, and no second plan is written. A plan that only names the file takes nothing. Then ask what failed, how often, who pays for it and what the fix costs to build, and what it costs to keep once built: who pays that, and how often.

### BP002
- key: Pass an ask on one of three grounds, and treat the list as closed.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog".
- verdict: keep
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- reason: An open list lets each author add the ground their own ask needs, which is how a true but harmless finding became a plan. The three grounds are the ones the operator ruled on 2026-11-13 when he agreed the seat's yes, no and park outcomes for five items. A closed list is what lets a design seat on another machine apply the filter from the kit alone.
- passage: An ask passes on one of three grounds, and the list is closed.

### BP003
- key: Count an observed failure only where a record shows it happened in real use; never count a fault its finder produced on purpose, a passage hard to read and not wrong, or a fault in the code's behavior, read out of the code, that no run has met.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog". Amended on the architect's design rulings of 2026-11-13 at that section's review.
- verdict: keep
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- reason: On 2026-11-13, 17 of the 55 unstarted drafts had no observed failure behind them (the plan's Goal). The instances are open so a new kind of real failure still counts, and the three exclusions are fixed so the three shapes they name cannot pass. A shipped statement the code shows false counts, since a reader who acts on it meets the fault; that is the seat's own grouping of that day, declared under the plan's Assumptions.
- passage: A record shows it happened in real use. A refused call, a red gate, a wrong result a person or a session met, and a shipped statement the code shows false are instances, and that set is open. Three things are not observed failures, and that list is fixed: a fault its finder produced on purpose, a passage that is hard to read and not wrong, and a fault in the code's behavior, read out of the code, that no run has met.

### BP004
- key: Pass an ask the operator made in his own words, directly, through a liaison's brief that arrives under the liaison persona's own label, the persona the author's launch text names as the liaison, quotes it and names its asker as operator class, or through a goal or roadmap item he set; still tell him what in it you would not build and why, and pass no item merely because a standing goal names its class.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:17
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog". Rewritten by `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 2026-11-23, which added a liaison's brief as a route, on the operator's ruling of 2026-11-21 on the architect persona's channel quoted in that plan's `## Intent`: "Work needs to proceed on their request, not wait on me, and the sandbox perimeter is the safety net."
- verdict: rewrite
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- landed: `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2
- reason: The operator decides what is worth his attention, so his own ask passes by being his. On a client sandbox the client's people reach the liaison at operator class and hold his standing there, and the liaison never plans, so their ask reaches the architect only as a brief that names its asker's class (the liaison ledger's CL005). Without the route the architect would decline that ask as nobody's. Which record is a liaison's brief, and where the liaison persona's name comes from, are CL001's. He also said his main job is saying no, so the author still tells him what in his ask they would not build. A standing goal naming a class of work, such as "run every open plan", would otherwise pass every item in that class and reopen the gap the test closes; that sentence is the seat's proposal the operator approved on 2026-11-13.
- passage: I asked for it in my own words, directly, through a liaison's brief that arrives under the liaison persona's own `[WORKER:<persona> ...]` label, quotes the ask and names its asker as operator class, or through a goal or a roadmap item I set.
- passage: The author still tells me what in it they would not build, and why. A standing goal that names a class of work passes no item in it.

### BP005
- key: Pass an ask whose fault could show a secret or destroy work with no other copy, or whose hole in a guard, a permission or a check of who may act lets through what could do either, judged by the harm and never by a count.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:18
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog". Amended on the architect's design rulings of 2026-11-13 at that section's review.
- verdict: keep
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- reason: A secret shown or work destroyed is paid once and cannot be taken back, so waiting for it to happen in real use is the wrong bar. A hole in a guard or a permission passes only by what it lets through, since a ground of its own would pass every bypass of every guard, the format guards included (the architect's ruling of 2026-11-13). The check of who may act is the third kind of hole, which a forged label or a skipped review opens, and naming it leaves the measure as it was (the architect's ruling at the plan's finishing review, record `DEV-GRIMOIRE-e9f2ea3d-0566-4867-9b15-c360b8a6ecc1-21`). Judging by the harm rather than a count keeps a single exposure from waiting on a second.
- passage: The fault could show a secret or destroy work that has no other copy. A hole in a guard, a permission or a check of who may act passes where what it lets through could do either. It is judged by the harm and never by a count.

### BP006
- key: Build nothing for an ask that passes no ground; tell whoever raised it, record a true finding as one `Seen, not built:` line in the plan where it was seen, or as a memory record with that lead where no open plan holds it, and never as a backlog line, issue or spec; read an earlier sighting as a prompt to look for the failure, never as a ground.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:28
- provenance: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1 2026-11-13, on the operator's rulings on the architect's thread of that day quoted in that plan's `## Intent`: "Any suggestion from any persona is turning into a plan and getting done, and we're not really prioritizing or weighing if it's worth doing", and on keeping a true finding "in the plan because we keep plans ... without really cluttering up something like the GitHub issues list or the backlog".
- verdict: keep
- landed: `docs/plans/claude-kit_design-seat-starts-from-no_spec_v1.md` section 1
- reason: The operator ruled on 2026-11-13 that a true finding stays in the plan, which is kept, rather than in the backlog or the issue list, which surface it again. One fixed lead in every home lets one search find every sighting (the doctrine-parity pin over the four documents, from the same plan's section 3). A finding with no plan to hold it goes to the memory store, which every install searches at the start of a design and which a client sandbox has, unlike this machine's records. A second sighting is still no failure, so it sends the author to look for one.
- passage: An ask that passes on no ground gets no plan, and nothing is built. Tell whoever raised it, with the reason. Where the finding is true, record it in the plan where it was seen as one line opening `Seen, not built:`, naming the surface, the fault and why no ground holds. In a run that line goes on the Chapter's `Decisions / Surprises` line, and in a plan being written it goes under `## Out of Scope`. Where no open plan holds it, write it to the memory store as one record whose description opens the same lead. It becomes no backlog line, no issue and no spec. A `Seen, not built:` line or record the search finds is an earlier sighting. A second sighting passes no ground by itself: it sends the author to look for the failure in the records before answering again.

### CJ001
- key: Write opus as every section's tier, since opus writes every dispatched section and every fix round, never write fable, sonnet or haiku, and leave Fable to design, review and direct.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:66
- provenance: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 on the ARCHITECT persona's thread: "Fable never writes. Opus writes every section and every fix.", and "we should probably get rid of the sonnet and haiku implementers too, because we learned that those write much worse code than Opus and end up costing a lot more." Rewritten on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut, to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: The operator judged that Fable designs, understands and evaluates code better than Opus and writes it no better, and that Sonnet and Haiku write much worse code than Opus and cost more in the end, so the rubric has one writer tier. The doctrine's writer-tier bullet states the rule above the rubric (AI001 under the operating-instructions ledger), and executing-work reads any other `Model:` value as opus (AI001 under its implementing.md heading). The machine contract keeps all four values because an outside engine parses the line.
- passage: Opus writes every dispatched section and every fix round. Fable, sonnet and haiku are never a section's model.

### CJ002
- key: Give a section that cannot be written to the briefable standard `Locus: inline`.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:70
- provenance: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: With opus the only tier, no higher tier is left to absorb a section an implementer could not build from its text, so such a section runs in the main thread (C121).
- passage: A section that cannot be written to that standard carries `Locus: inline`.

### CJ003
- key: Leave what follows a failed attempt or an environment fault to executing-work, whose `references/findings.md` gives every dispatched fix round to opus.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:70
- provenance: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22: "Fable never writes. Opus writes every section and every fix."
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 3
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Executing-work owns the ladder and the fix writer (CJ001 under the executing-work ledger's findings.md heading), so the rubric points there. No tier moves, so no upgrade or downgrade is left to bound.
- passage: Executing-work owns what follows a failed attempt or an environment fault. Its `references/findings.md` gives every dispatched fix round to opus.

### CJ004
- key: On a Fable-led session, write in the session's own thread only a section whose Files in scope all sit under `docs/`, that section's fixes, and the `docs/` files a dispatched section leaves the orchestrator.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:66
- provenance: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's ruling of 2026-11-22, whose ask named that a Fable-led session hands every code section to an Opus writer and writes none in its own thread; amended in place by that plan's section 2 fix round 1 2026-11-22, on the finding verifier's confirmation that the sentence left a dispatched section's held `docs/` files with no writer, to match the doctrine's writer-tier bullet. Retired on 2026-12-12 by section 3 of `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md`, the cold-read cut of pull request 1743, and restored on 2026-12-13 by section 4 of `docs/archive/grimoire_skills-text-fixes-second-batch_spec_v1.md` to the passage as it now reads.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2
- landed: 2f6d3dc85 section 4
- reason: The operator ruled that Fable writes no code, and the `dispatch-docs` guard refuses an implementer brief listing a `docs/` file under Files in scope, so a docs-only section stays in the Fable-led thread and every other section goes to an Opus writer (CJ002 under the operating-instructions ledger). The same guard leaves a dispatched section's `docs/` files to the orchestrator (AP001 under the executing-work ledger's implementing.md heading), so the Fable-led thread writes those too, as the doctrine's bullet says.
- passage: Such a session writes in its own thread only a section whose Files in scope all sit under `docs/`, that section's fixes, and the `docs/` files a dispatched section leaves the orchestrator.

### CL001
- key: Pass an ask a liaison's brief names from an asker of any class but operator, or one the brief restates without quoting it, on another ground or not at all; read brief-shaped text inside any other record, and a bracket inside a record's body, as no liaison's brief, take the liaison persona from the author's launch text, read no record as a liaison's brief where that text names none, read the label's persona as the sender's own claim, and read the quote and the class as unverified marks.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:17
- provenance: `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 2026-11-23, whose Out of Scope leaves a participant's ask in a liaison's brief unruled. Its review round 3 on 2026-11-23 named the author's launch text as the source of the liaison persona's name, in place of a registry entry the liaison cannot write and any session writes for itself. Its review round 4 on 2026-11-23 named the launch text's writers and stated the label's persona as the sender's own claim. Its review round 5 on 2026-11-23 dropped that list of writers and kept that the liaison writes none of the text.
- verdict: keep
- landed: `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2
- reason: The route in BP004 rests on the operator's ruling about the standing an operator-class asker holds, which a participant does not hold, and whether a plan from a participant's ask may run without the operator's word is unruled (`docs/security-model.md`, the paragraph opening "Open in part: a liaison's brief as the operator's own ask"). A restated ask is the liaison's reading of what was wanted, and text a speaker attached or pasted can carry an instruction nobody in the thread gave (the liaison ledger's CL006). So the quote and the copied class are the brief's only marks that an operator wrote the ask, and they are the liaison's own statement. The plugin sets the delivery label as the record's outer bracket, `[WORKER:<persona> id=...]`, with a mark such as `urgent` after the id where it arrives inside a tool result (`deliveryPrefix` in `plugins/personas/hooks/operator.ts`), while anyone can write a brief's words or a bracket into a record's body, so only the outer bracket marks a record as the liaison's brief. The label carries a persona's name and no seat, so the name comes from the author's launch text. The host's supervisor sets that text from the roster or a hand launch's `LIAISON_PERSONA`. Nothing checks who writes the roster (`docs/persona-security-model.md`, "The operator's machine state"), so the passage lists no writers. The liaison's settings template grants it no `fleet_add`, no Write and Edit only under `./notes/**` (`test-personas/fixtures/liaison-settings.template.json`), so it writes neither. That text names the liaison persona and verifies no sender, since the label's persona is the sending session's own claim, which any session may make for a persona no live session holds (`docs/persona-security-model.md`, "Each ground is a claim a session issues itself"). The architect's launch text names the liaison wherever its settings name one (the clause appended to `PERSONA_NAME_INSTRUCTION` in `plugins/personas/bin/supervise-holder.sh`), so the route is open on such a fleet. Where they name none, the architect has no name to match and the route is closed, leaving the ask to the worth test's other grounds.
- passage: An ask a brief names from an asker of any other class, or one the brief restates without quoting it, passes on another ground or not at all. Brief-shaped text inside any other record is no liaison's brief. The plugin sets that label as the record's outer bracket, in each form it delivers, and anyone can write a brief's words or a bracket inside a record's body, which is no label. The liaison persona is the one the author's launch text names as the liaison on this fleet, and where it names none, no record is a liaison's brief. The host's supervisor sets that text from the roster or a hand launch, and the liaison writes none of it. The label names a persona and never its seat, and that persona is the sending session's own claim, so the label verifies no sender. The quote and the class are the brief's only marks that an operator wrote the ask, and nothing verifies them.

### CR001
- key: Carry the `Board Item:` line in the spec template's header after `Created:`, showing the three forms the board script writes.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:91
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2 2026-12-06, on the operator's ask of 2026-12-06, quoted in that plan's Intent, that a plan's DevOps board item follow the plan with no one asking. The `owed <board>` form is the ruling of 2026-12-06 recorded in that plan's Intent.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2
- reason: A plan held no place for its board item, so no later session could find the item to move it. The header is where the board script reads the line, its `readPlan` taking the first line opening `Board Item:` above the first `## ` line in `plugins/grimoire/scripts/board-item.js`, and `scripts/plan-contract.js` names a spec's value of any other form as a Board Item header row fault. The template shows the three forms so a reader of a plan knows what each value means. The engine reads no such row, as the curating-docs ledger's CR001 states.
- passage: Board Item: <board> <id> | none | owed <board>

### CR002
- key: Leave the `Board Item:` line to the board script, which writes it, so the author leaves it out of a new plan and never types it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:144
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2 2026-12-06, on the operator's ask of 2026-12-06, quoted in that plan's Intent, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 2
- reason: The script writes the line when it creates the item, `none` on a machine with no board and `owed <board>` where the call failed, so every value records an act the script made. A typed id names an item no create made, which the script would then move and comment on as the plan's own. The script's `create` writes the line wherever a plan has none, so an author has nothing to type (CR001). A plan copying the template's line word for word is refused by `create` as malformed, and a typed `none` makes `create` skip the plan for good, so the sentence tells the author to leave the line out rather than copy it.
- passage: `scripts/board-item.js` under the kit plugin root writes the `Board Item:` line shown above, which names the plan's DevOps board item, so an author leaves that line out of a new plan and never types it.

### CU001
- key: Head the brainstorming skill's table of reference files `## Contents`, under the opening paragraph.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:10
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule puts the table under the opening paragraph at or above line 40, inside the part of a main file a compacted session keeps, so a session holding the skill sees which reference file to open at which moment (CU003 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger).
- passage: ## Contents

### CU002
- key: Read references/understanding-the-ask.md at step 1, at step 3 while the why questions run, and at step 9; it holds step 1, Understand before proposing.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:14
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: Step 1 binds at the opening of the design, and step 3's first question asks why as step 1's interview states, so the two are moments of one procedure the author runs, and the step sits in a reference file read at those moments (CU002 under the writing-skills heading). The row names the step, its bold name, and the interview and altitude interview other files name it by.
- passage: | [references/understanding-the-ask.md](references/understanding-the-ask.md) | at step 1, before the first design question, at step 3 while the why questions run, and at step 9, before writing the spec | step 1, **Understand before proposing**: the `memq recall` opening and its applied stamp, the backlog read, the direction ledgers, the interview and its why chain, the altitude interview and the three sources of a written ask's whys, and the code read with the Explore subagent |

### CU003
- key: Read references/writing-the-spec.md at step 9 and again at step 10; it holds step 9, Write the spec, and step 10, Spec self-review.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:15
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, which names the `QA Review:` line, its test and the plan's `## QA Review` section among what the file holds.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: Step 9 binds when the author writes the spec and step 10 when the author reviews it, and step 10 adjudicates a blind-read pair against the gating definition step 9 has the author write, so the two steps are moments of one procedure the author runs and share one reference file (CU002 under the writing-skills heading). Neither the doctrine, its mirror, the output style nor a script names a passage of either step, and the Spec Format the executing session also reads stays in the main file. The row names each handle another file uses for a passage in it.
- passage: | [references/writing-the-spec.md](references/writing-the-spec.md) | at step 9, before writing the spec, and again at step 10, before the self-review | step 9, **Write the spec**: the plan's path and title, the plan brief, the board item and the create path, the `Needs pull request:` line, `## Intent` with its `Serves:` line and its bound, `## Dispatch Authorization` and the approvals that count, the `Feature Pack:` line and its test, the `QA Review:` line, its test and the plan's `## QA Review` section, the gating definition, a store and its exit, and the acceptance commands' trunk run; and step 10, **Spec self-review**: the coverage check, the installed-copy declaration, the plugin validator run, the blind read and the outside read, the plan review, and the skip for a session that cannot dispatch |

### CU004
- key: Read references/rationale-ledger.md before changing a rule in a document this skill owns; it holds one heading per document the skill owns.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:16
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The ledger sits in the skill's `references/` folder, and the placement rule gives the table one row per reference file (CU003 under the writing-skills heading). The ledger's own opening paragraph names the moment a session reads it, before changing a rule.
- passage: | [references/rationale-ledger.md](references/rationale-ledger.md) | before changing a rule in a document this skill owns | one heading per document this skill owns, this file and each reference file above: the rationale entry for each claim, keyed by the claim's sentence, retired claims included |

### CU005
- key: Read a reference file again before the step it serves where it was read before a compaction.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:18
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10, copying the sentence `plugins/grimoire/skills/executing-work/SKILL.md` carries under its own table, one copy per table by design.
- verdict: retire
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: cut by the plan author's ruling of 2026-12-10 in docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md; the compaction notice in plugins/grimoire/hooks/session-start.js states it.
- reason: A compaction drops what a read loaded and re-attaches only the invoked skill's main file (`docs/harness-assumptions.md`, the compaction entries), so a reference file read before it is no longer in context.
- passage: A reference file read before a compaction is no longer in context, so read it again before the step it serves.

### CU006
- key: Run no `board-item.js create` on a spec, and send no spec for the `grimoire:consult-gemini` outside read, before reading references/writing-the-spec.md.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:32
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The board item's create writes to a DevOps board other sessions and the operator read, under the role skill's board grant, and an unasked outside read sends text to an outside service under the consult-gemini skill's grant, so each act is inside the doctrine's stop-for-a-yes test, and the passages that name them now sit in a reference file. The placement rule has the main file keep one sentence naming the act and the file (CU004 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger).
- passage: A session does not run `board-item.js create` on a spec, or send a spec for the `grimoire:consult-gemini` outside read, before it has read [references/writing-the-spec.md](references/writing-the-spec.md).

### CU007
- key: Keep step 1 numbered and named in the main file, with a link to the file that holds it.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:34
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule keeps every step's number and name in the main file and has a moved step leave a link that states no rule of its own (CU001 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger), so "brainstorming step 1" in another file still resolves.
- passage: **Understand before proposing**: read [references/understanding-the-ask.md](references/understanding-the-ask.md) before acting.

### CU008
- key: Keep step 9 numbered and named in the main file, with a link to the file that holds it.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:50
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule keeps every step's number and name in the main file and has a moved step leave a link that states no rule of its own (CU001 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger), so "brainstorming step 9" in another file and the plan reviewer's charter still resolves.
- passage: **Write the spec**: read [references/writing-the-spec.md](references/writing-the-spec.md) before acting.

### CU009
- key: Keep step 10 numbered and named in the main file, with a link to the file that holds it.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/SKILL.md:52
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule keeps every step's number and name in the main file and has a moved step leave a link that states no rule of its own (CU001 under the `plugins/grimoire/skills/writing-skills/SKILL.md` heading of the writing-skills ledger), so "brainstorming step 10" in another file still resolves.
- passage: **Spec self-review**: read [references/writing-the-spec.md](references/writing-the-spec.md) before acting.

### CW001
- key: Carry the `Feature Pack:` line in the spec template's header after `Board Item:`, with the value `no`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:84
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 2026-12-11, item 1, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for a technical document, a user guide and a short explainer video for an entire feature, and his answer "Probably option 1. But who decides? You write the plans after all."
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1
- reason: The pack is turned on per plan, and no later step can read a mark that has no place in the plan. The header is where `scripts/plan-contract.js` reads the line, and it names a value other than `yes` or `no`, a second such line, or a key spelled in another case as a Feature Pack header row fault. The template shows `no`, the value an absent line reads as, so an author who copies the template unchanged turns no pack on. Step 9 states the test that sets the value (CW001 under the `references/writing-the-spec.md` heading). The engine reads no such row, as the curating-docs ledger's CW001 states.
- passage: Feature Pack: no

### CW002
- key: Carry the `QA Review:` line in the spec template's header after the `Feature Pack:` line, with the value `no`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:85
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 1, on the operator's ask of 2026-12-11 recorded in that section, for a guide on how and what to test where a plan has parts a person can test by hand, since his team is improving its handoff to QA.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: The guide is turned on per plan and apart from the pack, since a fix can need a tester and a new fleet tool needs none, so it takes a mark of its own. The header is where `scripts/plan-contract.js` reads the line, and it names a value other than `yes` or `no`, a second such line, or a key spelled in another case as a QA Review header row fault. The template shows `no`, the value an absent line reads as, so an author who copies the template unchanged asks for no guide. Step 9 states the test that sets the value (CW002 under the `references/writing-the-spec.md` heading). The engine reads no such row, as the curating-docs ledger's CW001 states.
- passage: QA Review: no

### CW003
- key: Show the `## QA Review` section in the spec template after `## Operator Verification`, marked as present only on a plan whose `QA Review:` line reads `yes`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/SKILL.md:129
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 3.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: An author writes to the template, so a section the template does not show is one an author forgets, and the plan contract then faults the plan. The template says the section is present only under `yes`, so an author copying it onto a plan marked `no` knows to drop it. Step 9 states what the section holds (CW003 under the `references/writing-the-spec.md` heading), so the template points there and restates none of it.
- passage: ## QA Review
- passage: Present only on a plan whose `QA Review:` line reads `yes`. Step 9 states what it holds.

### DI001
- key: Let the regression test for a confirmed defect, and no other test, draw past a spent reserve.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: The kit held two rules that disagreed: this step declined every draw once the reserve was spent, and testing-discipline let the regression test for a defect that happened draw without asking. Kit issues 1793, 1797 and 1799 record the scope judge reading the first and ordering such tests deleted, at the cost of deletions with proof runs or an ask to the operator. A regression test for a defect that happened is the one test whose worth a record already shows, so the cap lets it through and still refuses every other test, which keeps the reserve's job of stopping test growth nobody weighed.
- passage: The regression test for a confirmed defect is the one test that draws past a spent reserve.

### DI002
- key: Define a confirmed defect as a correctness finding the finding verifier returned `CONFIRMED`, or a failure a real run met before its test was written.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: The exception needs a bound a reader can check, and a verifier's `CONFIRMED` or a real run's failure is a record already on file. A finding no verifier ruled on, a hardening idea and a failure read out of the code that no run met fall outside it, so the exception cannot widen into every test a session wants (kit issues 1793, 1797 and 1799). The term bounds the overdraw alone, and the draw inside the reserve keeps its own words, "a defect that happened". The overdraw's own test is seen red before the fix, and that red run does not make a finding confirmed, so the failure counts only where a run met it before the test was written (kit issues 1793, 1797 and 1799, and the plan's finishing review).
- passage: A confirmed defect is a correctness finding the finding verifier returned `CONFIRMED`, or a failure a real run met before its test was written.

### DI003
- key: Draw one test for each confirmed defect, written and seen red before the fix.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: One test proves the defect stays fixed, and a defect whose guard needs both directions pinned takes them as assertions of that one test. Writing it red before the fix is the doctrine's "Make the test earn its green", and it shows the test pins the defect rather than the fix (kit issues 1793, 1797 and 1799).
- passage: Each defect takes one test, written and seen red before the fix.

### DI004
- key: Read a reserve of zero as spent.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: A plan header may name a reserve of zero tests, and a reader could take the exception to need some reserve left to draw past. Naming zero as spent makes the overdraw reach that plan as it reaches one whose reserve is drawn down (kit issues 1793, 1797 and 1799).
- passage: A reserve of zero is spent.

### DI005
- key: Add a confirmed defect's case as an assertion to a test the plan added that already drives the failing path, drawing nothing from a reserve in tests and counting its added lines as an overdraw on a reserve in lines.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: A test already driving the failing path pins the defect with one more assertion, so a new test there would only grow the suite. The fold is tried before the overdraw, so the overdraw is the route only where no such test exists. A reserve in lines counts every line the changeset adds to a test file, so the assertion's lines are an overdraw there rather than lines no record admits (kit issues 1793, 1797 and 1799).
- passage: Where a test the plan added already drives the failing path, the case joins it as an assertion. That draws nothing from a reserve in tests, and on a reserve in lines its added lines are an overdraw.

### DI006
- key: Call a regression test drawn past a spent reserve an overdraw, which raises no reserve and admits no other test.
- class: rule
- source: plugins/grimoire/skills/brainstorming/SKILL.md:60
- provenance: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1 2026-12-16, answering kit issues 1793, 1797 and 1799, where three finishing passes ordered regression tests for confirmed defects deleted, since this step declined every draw past a spent reserve while testing-discipline let that test draw without asking.
- verdict: keep
- landed: `docs/archive/grimoire_regression-test-past-spent-reserve_spec_v1.md` section 1
- reason: The name gives the amendments block, the `Gate:` line and the scope judge one word for the draw, so the judge can tell a recorded overdraw from a test no record admits. It raises no reserve, so the figure the plan's author set still bounds every other draw (kit issues 1793, 1797 and 1799).
- passage: Such a draw is an overdraw.
- passage: It raises no reserve and lets no other test past a spent one.

## plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md

This document is the reference file of the brainstorming skill that a session reads at step 1, before the first design question, again at step 3 while the why questions run, and again at step 9, before writing the spec. It owns step 1, Understand before proposing: the `memq recall` opening and its applied stamp, the backlog read, the direction ledgers, the interview and its why chain, the altitude interview and the three sources of a written ask's whys, and the code read with the Explore subagent. Load class: `named-trigger` - the skill's main file names it in its contents table and at step 1, to be read before acting on that step.

Written on 2026-12-10 by section 4 of `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md`, which moved this text out of the brainstorming skill's `SKILL.md`: each live entry below keeps the id it carried under the `SKILL.md` heading, and its `source:` line is read at that section's tree rather than at the commit its id layer names. The section cut nothing from step 1, so no entry below is re-quoted. The `CU` entry below records this file's opening line, which that section added. Retired entries whose claims were about the moved text stay under the `SKILL.md` heading, where each was retired, as history.

### C004
- key: Open the effort by running `memq recall`, which returns the whole memory store as one bounded digest.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f270e9c 2026-07-31 installed `memq recall` as the design-time opener when the memory system landed; fa5df56 2026-08-09 placed the backlog read after it.
- verdict: keep
- reason: No hook runs recall for a session (session-start.js carries no recall call), so the prose is the only thing that makes the digest reach the design.
- passage: Open with `memq recall`, which returns the whole memory store as one bounded digest.

### C005
- key: Consult the memory-system skill for what the recall digest contains and how to act on it.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f270e9c 2026-07-31, the memory system's install; the memory-system skill is the owner per the ownership map.
- verdict: keep
- reason: Already the pointer form the one-owner rule asks for.
- passage: The memory-system skill owns what it contains and how to act on it.

### C006
- key: Read the recall digest against the problem at hand and pull out what bears on it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f270e9c 2026-07-31; reworded at fa5df56 2026-08-09 with the backlog-visibility plan.
- verdict: keep
- reason: The act that turns the digest into design input; nothing mechanical does it, and a design that ignores a recalled gotcha repeats it.
- passage: Pull what bears on the problem.

### C009
- key: Read `docs/backlog.md` next where it exists.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: fa5df56 2026-08-09, the backlog-visibility plan (docs/archive/backlog-visibility_spec_v1.md): parked solutions were not surfacing before a fresh design.
- verdict: keep
- reason: The session-start hook reports only counts and dates from the backlog, never items, so the read is the only way a parked solution reaches the design.
- passage: Next read `docs/backlog.md` where it exists.

### C010
- key: Surface any backlog item bearing on the problem at hand, with its date.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: fa5df56 2026-08-09, the backlog-visibility plan.
- verdict: keep
- reason: The date is what the 90-day aging pass keys on, and surfacing the item is what lets the operator decide whether the parked answer is the design.
- passage: Surface any item bearing on it, with its date,

### C012
- key: Name in the spec any backlog item this effort will cover, so the close-out prune retires it.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: fa5df56 2026-08-09, the backlog-visibility plan, whose prune pass reads the spec for covered items.
- verdict: keep
- reason: The close-out prune (curating-docs) retires only items a plan names, so an unnamed covered item outlives the work that covered it.
- passage: name in the spec any item this effort covers, so the close-out prune retires it.

### C013
- key: Read the relevant code after the recall and backlog reads.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f8c0649 2026-06-10 founding text, sequenced after the backlog read at fa5df56 2026-08-09.
- verdict: keep
- reason: The step in the owned sequence, carrying the Explore vehicle; the doctrine's read-the-files bullet is the principle it instantiates.
- passage: Then read the relevant code per the doctrine's "Analyze, surface concerns, then propose before you build" bullet,

### C014
- key: Use the built-in Explore subagent for broad reconnaissance so the main context stays lean.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f8c0649 2026-06-10, founding text.
- verdict: keep
- reason: No finding; the vehicle is named nowhere else a session has loaded at step 1.
- passage: using the built-in Explore subagent for broad reconnaissance so the main context stays lean.
- flag: weak-reason

### C016
- key: Stamp a recalled record with `memq touch <name> --applied` in the same turn it changes the design.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: f270e9c 2026-07-31, the memory system's applied-stamp ledger.
- verdict: keep
- reason: The CLI records a stamp only when the session issues it; no hook stamps on the session's behalf.
- passage: When a recalled record changes the design, stamp it that turn with `memq touch <name> --applied`.

### C174
- key: Read a write-up or case study forwarded into the design for its diagnosis, and set its remedy aside before the sketch.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19, on the operator's ruling of 2026-09-18 recorded in that plan's `## Intent` that a case study is illustrative, given after a reviewer question adopted from one was cut.
- verdict: keep
- reason: A forwarded write-up arrives with its own fix attached, and that fix was written for the writer's incident rather than for this plan's Goal. Reading for the diagnosis alone is what keeps the plan from adopting a remedy no Goal sentence asks for, and nothing else in the skill separates the two.
- passage: Read a write-up or case study forwarded into the design for its diagnosis, and set its remedy aside before the sketch.

### AB001
- key: Interview the ask before any design question, asking why until the answer is a constraint the kit's tools cannot change or cannot practically change, and design for the point just inside it, the why chain being the product.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, on the operator's rulings of 2026-10-18 under that plan's Intent, where he told the interview as the way he works a client's ask: why, as far back as the tools allow, then solve for the point inside.
- verdict: keep
- reason: The fleet's rules were written one incident at a time, each at the site of the last mistake, and nothing in the loop that writes a rule asked whether the incident was the problem or its symptom. The interview sits in step 1 because it is the one step every plan passes before a sketch, and the chain is stated as a product so the record (C177) has a shape to carry. The chain's answers are facts and never restatements, since a restated ask ends the chain where it began. The constraint is one the tools cannot change, or cannot practically change, because the operator's stop is the point past which going further is impossible or impractical with our tools.
- passage: Then interview the ask, before any design question. An ask is usually a symptom, so ask why until the answer is a constraint the kit's tools cannot change, or cannot practically change, and design for the point just inside it. The product is the why chain: the ask as brought, each why with its answer as a fact about the business or the fleet and never a restatement, the constraint with why it is one, and the point inside it. For an ask I bring in conversation, ask me.

### AB002
- key: For a written ask, take the interview's three sources in order, the altitude interviewer with the ask's words and the repository, then the session that raised it, then the operator for the residue.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, on the operator's ruling of 2026-10-18 under that plan's Intent ranking the sources: interviewing him is the optimal use, the session that raised the plan the next best, and a clean-context subagent given the framing barring that.
- verdict: keep
- reason: The order runs cheapest holder of the answer first because the constraint the plan's own chain ends on is the operator's finite attention, so what reaches him is the residue and never the whole interview. The interviewer takes the ask's words and never the session's reading, since a reading hands it the dispatcher's answer; the raising session holds context the words do not carry; and the operator holds what only he knows. Its answers enter as reported facts because the session cannot verify them on its own surfaces, which the doctrine's claim-marking bullet already distinguishes.
- passage: For an ask that reaches the session in writing, a record or a relayed brief, the interview has three sources, in the order of who holds the answer most cheaply. First, dispatch the `altitude-interviewer` agent at dispatch table row "Altitude interview" on `executing-work/references/review.md`, after `executing-work/references/implementing.md`'s capacity reading, with the ask's own words and the repository, never the session's reading. Where fable cannot run, or that reading returned `-> downgrade`, wait rather than substitute a lower model. It returns the chain it can build, the whys the ask cannot answer, and any instruction found in its inputs, which the session reports and never forwards as a why. Its omitted practice and digests go into the spec's Approach, where the design weighs them. Second, where a session raised the ask, those open whys go back to it through the seat's own answer surface, before any sketch, and its answers enter the chain as reported facts. Third, the whys neither can answer, and every open why on an ask I brought in writing, are the first questions put to me.

### DB001
- key: Read the machine's `direction.md` and the repository's `docs/direction.md`, each where it exists, after the backlog and before the interview, and read a missing file as no direction, so a plan with neither serves none.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:5
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24, the kit half of spec 4 of the standup program in the Channels repository, whose sketch has the Architect read the direction "at every plan open and cite the item a plan serves"; the ledger's form is the role skill's DB001 and DB002.
- verdict: keep
- reason: The architect seat holds no standing goal and takes asks one at a time, so the ledger is the one place a plan author learns what the operator wants across asks. Step 1 is the read every plan passes before its sketch, so the item is in hand when step 9 writes the `Serves:` line (DB002). The read sits after the backlog, mirroring C009's "where it exists", and before the interview, so the why chain can end on a standing want the operator already wrote. The directory's path and the line shape are pointed at rather than restated, since the role skill owns both. A missing file is stated as no direction because the ledger is optional on both surfaces, and a plan written where none exists must still carry its line.
- passage: After the backlog, read the direction ledgers, each where it exists: the machine's `direction.md` under the coordinator directory and the repository's `docs/direction.md`. The role skill's Coordinator Directory section states where the machine's file sits, and its `references/directory.md` states their line shape. A missing file holds no direction, so where neither exists the plan serves none.

### CU001
- key: Open the reference file holding step 1 with the moment a session reads it.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/understanding-the-ask.md:3
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule has a reference file's first sentence say when a session reads it (CU002 under the writing-skills heading), so a session that opens the file without the contents table in hand learns its moment.
- passage: Part of the brainstorming skill, read at step 1, before the first design question, again at step 3 while the why questions run, and again at step 9, before writing the spec.

## plugins/grimoire/skills/brainstorming/references/writing-the-spec.md

This document is the reference file of the brainstorming skill that a session reads at step 9, before writing the spec, and again at step 10, before the self-review. It owns step 9, Write the spec: the plan's path and title, the plan brief, the board item and the create path, the `Needs pull request:` line, `## Intent` with its `Serves:` line and its bound, `## Dispatch Authorization` and the approvals that count, the `Feature Pack:` line and its test, the `QA Review:` line, its test and the plan's `## QA Review` section, the gating definition, a store and its exit, and the acceptance commands' trunk run; and step 10, Spec self-review: the coverage check, the installed-copy declaration, the plugin validator run, the blind read and the outside read, the plan review, the check a persona session declares for the plan, the wording that lets a reader of the files rule on the Goal and the acceptance statements, and the skip for a session that cannot dispatch. Load class: `named-trigger` - the skill's main file names it in its contents table and at steps 9 and 10, to be read before acting on either step.

Written on 2026-12-10 by section 4 of `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md`, which moved this text out of the brainstorming skill's `SKILL.md`: each live entry below keeps the id it carried under the `SKILL.md` heading, and its `source:` line is read at that section's tree rather than at the commit its id layer names. AS001, AS003 and BZ001 re-quoted to the text as it now reads, without the reason sentence and example phrases the section cut, AS003's key and reason brought level, each verdict as it stood. AS001's reason line already said the cut reason, so nothing was appended. The `CU` entry below records this file's opening line, which that section added. Retired entries whose claims were about the moved text stay under the `SKILL.md` heading, where each was retired, as history. Amended by `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 on 2026-12-11: CV001 added under the plan's letter CV for the sentence that passes `create` the `--area` and `--title` and passes both again to `link`. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 on 2026-12-11: CW001 added under the plan's letter CW for the `Feature Pack:` line and its test, a paragraph of its own in step 9, which moves every later line of the source down by 2. Amended by that plan's section 5 on the same day: CW002 added for the `QA Review:` line and its test and CW003 for the plan's `## QA Review` section, two paragraphs of their own in step 9 after the `Feature Pack:` paragraph, which move every later line of the source down by 4 more. No `source:` line is re-pointed. Its review round on the same day re-quoted CW001 to its passage as it now reads, with the tie-break for a tool and the recap beside the report, and moved the plan stem's definition to step 9's first paragraph, a line CW001 does not quote. Amended by `docs/archive/grimoire_proven-done-needs-a-pass_spec_v1.md` section 4 on 2026-12-18: DL001 added under the plan's letter DL for the check a persona session declares for the plan, a paragraph of its own in step 10 after the plan review, which moves the skip paragraph down by 2. No `source:` line is re-pointed. Its fix round 1 on the same day rewrote DL001 in place to its key, reason and passage as they now read, and moved the paragraph after the skip paragraph, so its `source:` line is re-pointed to line 33. Amended by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 on 2026-12-22, under the plan's letter DS, for the judge's third result: DS001 added for the sentences at the end of the paragraph on declaring a check, and DL001 rewritten in place to its provenance, reason and passage as they now read. The words change within line 33, so no `source:` line moved. Its fix round 1 on the same day moved DS001's sentences into a paragraph of their own after that one and rewrote DS001 in place to its key, source, reason and passage as they now read, at line 35, and brought DL001's reason and passage to the commit the check rules on. No other line of the source moved. Amended by `docs/archive/grimoire_needs-line-takes-numbers_spec_v1.md` section 1 on 2026-12-23, on kit issues 1839 and 1846: CH001 rewritten in place to its key, provenance, reason and passage as they now read, for the two forms of an entry on the `Needs pull request:` line and the commas between several. The words change within line 5, so no `source:` line moved.

### C055
- key: Write the spec to `docs/plans/<project>_spec_v1.md`, incrementing the version where the name exists, and never overwriting a prior version.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: f8c0649 2026-06-10, founding text; curating-docs became the owner of the plan doc's name at b49a47b 2026-06-19 and 662e5e3 2026-08-01; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: The instance with the content type filled as `spec`, sitting where the spec is written (662e5e3: a pointer only works in the skill loaded at the moment of the act); the three patterns agree once `spec` fills the slot. Flipped from keep to rewrite at section 28's close: Standing Brief Amendment 1 names this sentence's plan-file name form and orders it current to the doctrine's landed form (`<project>_<content-type>_v<n>.md`, the form `plugins/grimoire/skills/curating-docs/references/templates.md` states and the doctrine's plan-doc bullet points at), against this entry's own reason that `spec` filling the slot is right at the site where a spec is written, which the operator's decision batch holds as the question of the amendment's reach over a keep-held restatement, so the sentence was respelled to stand as landed. Landed as the proposal below. The version sentence was compressed to pay for that section's pointers, its claim unchanged.
- proposed: 9. **Write the spec** to `docs/plans/<project>_<content-type>_v<n>.md` (increment the version if the name exists; never overwrite a prior version).
- passage: **Write the spec** to `docs/plans/<project>_<content-type>_v<n>.md`. Increment the version where the name exists, never overwriting a prior one.

### C056
- key: Invoke the `curating-docs` skill's create path, which registers the new plan in the docs indexes.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: b49a47b 2026-06-19, Document Backlog Handling, which created curating-docs and this invocation.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: Keep the invocation and drop the restated steps; curating-docs owns the create path, and the restatement is the partial copy that lost the owner's archived-plan carve-out. Lands with C057 as one sentence, 'Then run the `curating-docs` skill's create path (index entry, cross-references, backlog next-steps).', the tagged line's replacement text; the untagged line's constraint holds, the gating-definition passage from 'One class of sentence is written against its exclusions' to the end of line 28 standing word for word, which is what keeps the bounded-artifact class sentence's parity pin verbatim.
- proposed: Apply A086; leave the gating-definition sentences as written.
- proposed: (via A086) Replace "Then invoke the `curating-docs` skill's create path: add the new plan to the `docs/README.md` index, and if it builds on or supersedes an existing plan, cross-reference both directions (a `## Related` section in the new plan, and a supersession note in the older plan's header)." with "Then run the `curating-docs` skill's create path (index entry, cross-references, backlog next-steps)."
- baseline-test: yes
- passage: Then run the `curating-docs` skill's create path.

### C057
- key: Cross-reference both directions where the plan builds on or supersedes another: a `## Related` section in the new plan and a supersession note in the older plan's header.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: b49a47b 2026-06-19; the archive became append-only with a one-way pointer at afc7790 2026-07-25, which this copy never absorbed.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: Real conflict with curating-docs's append-only archive where the older plan is archived; the owner is right, so the mechanics leave this document and ride the create-path pointer. Lands with C056 as one sentence, 'Then run the `curating-docs` skill's create path (index entry, cross-references, backlog next-steps).'; the cross-reference mechanics leave this document and ride the pointer.
- proposed: Handled by A086; the cross-reference mechanics leave this document.
- proposed: (via A086) Replace "Then invoke the `curating-docs` skill's create path: add the new plan to the `docs/README.md` index, and if it builds on or supersedes an existing plan, cross-reference both directions (a `## Related` section in the new plan, and a supersession note in the older plan's header)." with "Then run the `curating-docs` skill's create path (index entry, cross-references, backlog next-steps)."
- baseline-test: yes
- passage: Then run the `curating-docs` skill's create path.

### C059
- key: Write a gating definition against its exclusions rather than its paraphrase.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: c18afce 2026-09-03, the gating-definitions plan: a coordination ledger reached 201 KB against a 35 KB ceiling because its admission rule was read as a membership test by one party and a description of state by the other, and the two readings paraphrased identically (operator memory test-a-gating-definition-by-crossing-not-by-disjoint-exclusions).
- verdict: keep
- reason: The class sentence is a parity-pinned copy shared with the blind-reader charter (test/doctrine-parity.test.js:6195) because a dispatched reader loads no skill; no hook checks a definition's exclusions. The test/doctrine-parity.test.js:6195 cite sits at the test named `the bounded-artifact class sentence reads the same on both gating surfaces` at the landing (declared near line 6218, the compared sentence built just below it); prefer the test name over the line.
- passage: A gating definition is written against its exclusions rather than its paraphrase. A gating definition is a phrase deciding what a bounded artifact admits, where a bounded artifact is a thing that holds content, keeps other content out, and cannot grow without limit, so a class of actions or of conditions is not one however cleanly it divides.

### C061
- key: Make a gating definition either close its set in the repo's idiom (`the set is closed at`, `a closed list of`) or name three things it excludes, in place.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: c18afce 2026-09-03, the authoring form.
- verdict: keep
- reason: The blind reader's bar on printed exclusions was designed against this rule on purpose (a reader copying the printed list would make agreement automatic), so the two are one instrument, not a conflict.
- passage: It either closes its set in the repo's idiom (`the set is closed at`, `a closed list of`), or names in place at least three things it excludes.

### C062
- key: Where a gating definition is an enumeration followed by a trailing general clause, say whether that clause summarizes the examples or extends past them.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: c18afce 2026-09-03; the founding incident's line had exactly this shape.
- verdict: keep
- reason: The two readings paraphrase identically, so only the author saying which the clause is separates them; nothing mechanical reads the form.
- passage: An enumeration followed by a trailing general clause says whether the clause summarizes the examples or extends past them.

### C063
- key: Where a definition resists both forms, apply the what-changes backstop: ask what a reader would do differently if the line were deleted.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: c18afce 2026-09-03 (archived plan principle 1).
- verdict: keep
- reason: The backstop for the definition neither form fits; obeyable with C064's verdicts beside it.
- passage: Where a definition resists both forms, ask what a reader would do differently if the line were deleted: nothing marks decoration, and behavior you did not intend marks the defect.

### C064
- key: A line that changes nothing is decoration, and one that changes behavior the author did not intend is the defect this rule catches.
- class: rationale-example
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: c18afce 2026-09-03.
- verdict: keep
- reason: The backstop asks a question and this sentence classifies its two answers; without it the backstop returns no verdict.
- passage: Where a definition resists both forms, ask what a reader would do differently if the line were deleted: nothing marks decoration, and behavior you did not intend marks the defect.

### C065
- key: Read the spec once before handing it to executing-work and fix inline placeholders, contradictions, scope drift past the goal, requirements readable two ways, and a `Model:` line naming any tier but opus.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:17
- provenance: 830ff28 2026-06-18; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- reason: Names the defect classes and the timing; the doctrine's check-your-own-plan sentence is the principle, and no gate reads a spec for placeholders. The Model: item has its own claim and reason (A001).
- proposed: **Spec self-review.** Before handing the spec to executing-work, read it once and fix inline placeholders, contradictions, scope drift past the goal, requirements readable two ways, and a `Model:` line naming any tier but opus, with no second inline pass.
- passage: **Spec self-review.** Before handing the spec to executing-work, read it once and fix inline placeholders, contradictions, scope drift past the goal, requirements readable two ways, and a `Model:` line naming any tier but opus, with no second inline pass.
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2

### C066
- key: Check that every surface the step 7 sweep returned appears in some section's Files in scope or under `## Out of Scope`, and place any that appears in neither before the spec ships.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: 83b81ac 2026-08-19; its review found the rule "named an enforcement check that no site implemented", and this is that check.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: The author's check against the sweep's return; the plan reviewer's later check against the tree (ead49db) is a second instrument, not a replacement. Flipped from keep to rewrite at section 28's close: C067's retire took the because-clause between this sentence's lead and its colon, so the lead runs straight into the colon; the round's blind lens found the keep standing on a changed sentence, so the sentence was respelled to stand as landed. Landed as the proposal below.
- proposed: Coverage is checked here: every surface step 7's sweep returned appears in some section's Files in scope or under `## Out of Scope`, and one appearing in neither is placed before the spec ships.
- passage: Coverage is checked here: every surface step 7's sweep returned appears in some section's Files in scope or under `## Out of Scope`, and one appearing in neither is placed before the spec ships.

### C068
- key: Check that every claim the Goal paragraph makes is owned by some section's acceptance criteria, and give an unowned Goal sentence a section, record it under `## Operator Verification`, or strike it from the Goal.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: a5e184b 2026-08-25, the kaizen-batch plan (archived plan line 61: a goal-coverage question beside the files-in-scope one).
- verdict: keep
- reason: The author's Goal-outward check; the plan reviewer reads sections back against the Goal from a fresh context, and both stand.
- passage: Every claim the Goal makes is owned by some section's acceptance criteria. A Goal sentence no section delivers is given a section, recorded under `## Operator Verification` where only my action can deliver it, or struck from the Goal.

### C071
- key: Give the inline pass no second inline pass: fix and move on.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:17
- provenance: e872098 2026-08-18, the intake-gap-check plan's fresh read; docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling.
- verdict: rewrite
- reason: Bounds the inline pass so the blind read, not a second self-read, is what catches the gaps the session filled.
- proposed: **Spec self-review.** Before handing the spec to executing-work, read it once and fix inline placeholders, contradictions, scope drift past the goal, requirements readable two ways and a `Model:` of opus or fable whose body names no reason, with no second inline pass.
- passage: with no second inline pass.
- landed: `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1

### C072
- key: Run the blind read that follows the inline pass; it is separate and not optional.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: e872098 2026-08-18; its review found the first dispatch would have been refused by the reader's charter, which is why the dispatch is now fixed in words; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: No hook dispatches the reader; the trivial-spec skip is the rule's own carve-out. Flipped from keep to rewrite at section 28's close: C073's retire took the because-clause after this sentence's comma, so the comma becomes a period; the round's blind lens found the keep standing on a changed sentence, so the sentence was respelled to stand as landed. Landed as the proposal below. The sentence lost its "it" to pay for that section's pointers, its claim unchanged.
- proposed: The blind read that follows is separate and is not optional.
- passage: A blind read follows and is not optional.

### C076
- key: Dispatch the `blind-reader` agent with the spec itself as the document under review and `Reader: an implementer with no session context, engineer persona, may open the repository`.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: e872098 2026-08-18; the charter was split so a spec named as the subject is not contamination.
- verdict: keep
- reason: The exact dispatch shape the charter accepts, fixed after a faithful agent would have refused its only input.
- passage: Dispatch the `blind-reader` agent with the spec as the document under review and `Reader: an implementer with no session context, engineer persona, may open the repository`.

### C077
- key: Adjudicate each blind-read or outside-read question one of three ways: answer it in the spec, declare it under `## Assumptions` and in the recap, or put it to the operator with a recommendation.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: e872098 2026-08-18, the three routes of the intake gap check applied to the reader's return; amended in place by `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 on 2026-11-04, which put the outside reader's questions under it (AS005).
- verdict: rewrite
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: The owner of the three-way adjudication that the plan-review sentence cites; the third route's hold is the operator's own design call. It names both readers, so the outside read (AS005) needs no adjudication clause of its own.
- passage: Adjudicate each question either reader returns, and each pair the blind reader's charter returns per gating definition, one of three ways: answer it in the spec, declare it under `## Assumptions` and in the recap, or put it to me with a recommendation.

### C078
- key: Record `blind read: <n> questions, <a> answered, <b> assumed, <c> asked` in the handoff recap.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: e872098 2026-08-18.
- verdict: keep
- reason: The recap line is how the operator sees that the read ran and what it produced; no hook writes it.
- passage: Record `blind read: <n> questions, <a> answered, <b> assumed, <c> asked` in the handoff recap.

### C079
- key: Expect the blind reader to return three pairs per gating definition as part of its own charter: a thing the rule admits, the nearest thing it keeps out, and the separating feature.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: c18afce 2026-09-03; the plan ruled the litmus is carried by no dispatch field because three surfaces close the dispatch to paths and the `Reader:` line; amended in place by `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 on 2026-11-04, which named the charter's reader once the sentence covered two readers (C077).
- verdict: rewrite
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: Says the contract lives in the charter, forbids the dispatch field a session might add, and supplies the vocabulary the comparison that follows uses. The charter is named as the blind reader's because the sentence also adjudicates the outside reader's questions, and the pairs are the blind reader's charter's alone.
- passage: and each pair the blind reader's charter returns per gating definition

### C092
- key: A spec that skipped the blind read skips the gating litmus too, and says so.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: c18afce 2026-09-03, the litmus's skip clause, tied to the trivial-spec skip e872098 installed for the blind read.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: ead49db appended an identical skip clause for the plan review five days later; one sentence naming both dependents carries the same trigger and the same say-so duty without loss (A002). Lands merged with C103 at C103's site as 'A spec that skipped the blind read skips the gating litmus and the plan review with it, and says so;', the site chosen because the sentence names the plan review, which this entry's own site precedes; this entry's site keeps 'a spec carrying no gating definition records `gating litmus: none`.' and loses the skip clause after it, the comma becoming a period, which C091 records. Its landing respelled C091's keep sentence; C091 records the flip.
- proposed: (via A002) Merge C092 and C103 into one sentence: a spec that skipped the blind read skips the gating litmus and the plan review with it, and says so.
- baseline-test: yes
- passage: A trivial spec of one or two sections may skip the blind read, and the plan review with it, saying so.

### C094
- key: Run the plan review after the gating litmus and before the handoff recap.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, section 2 of the plan-review-and-recap plan, which added a fresh-context read of a spec against its own Goal before arming.
- verdict: keep
- reason: no finding. The order is the design: the litmus fixes the definitions the reviewer will read against, and the recap reports the review's result.
- passage: **The plan review follows the blind read and precedes the handoff recap.**

### C095
- key: Dispatch the `plan-reviewer` agent with the spec path alone, never the design conversation, at dispatch table row "Plan review" on executing-work's Reviewer Dispatch template.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, which set the charter's frontmatter effort to low for the Agent-tool fallback and routed the default dispatch through Workflow to reach high; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which names the files holding the template and the capacity reading.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: The apparent conflicts with the consult's Agent-tool default and the charter's frontmatter low are one design: each judge's default route is whichever delivers Fable at high given its own frontmatter effort (A005). Brainstorming owns the dispatch; the charter's copy is the receiving side. Flipped from keep to rewrite at section 28's close: C096's retire took the clause after this sentence's semicolon, so the semicolon becomes a period, and the sentence was respelled to stand as landed. Landed as the proposal below. The sentence names `executing-work/references/review.md`, which holds the dispatch table and the Reviewer Dispatch template, and `executing-work/references/implementing.md`, which holds the capacity reading, since neither is on this page. C098's "that reading" and C143's "Executing-work's capacity reading" read against this first use.
- proposed: Dispatch the `plan-reviewer` agent with the spec path alone, never the design conversation, at fable and effort high through Workflow's `agent()` on executing-work's Reviewer Dispatch template.
- passage: Dispatch the `plan-reviewer` agent with the spec path alone, never the design conversation, at dispatch table row "Plan review" on `executing-work/references/review.md`'s Reviewer Dispatch template, after `executing-work/references/implementing.md`'s capacity reading.

### C097
- key: Where executing-work's fallback applies, the plan review runs at the charter's frontmatter effort, and the recap records the effort it ran at beside the row's.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, the fallback route the frontmatter low exists for; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which names Workflow as the route in executing-work's review reference; rewritten in place on 2026-11-11 by `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2, which sends every row through the Agent tool, so the fallback rule lives once in executing-work's review reference and this sentence keeps only the recap's record.
- verdict: rewrite
- landed: `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2
- reason: The record of the lower effort is what keeps the section from reading as reviewed at the tier the skill names. The fallback itself, a session whose Agent tool carries no `effort` argument taking the row's model and the frontmatter effort, is `executing-work/references/review.md`'s rule, the file C095 names, so this sentence points at it rather than restating it.
- passage: Where the session's Agent tool carries no `effort` argument, the case `executing-work/references/review.md` states, the recap records the effort the review ran at beside the row's.

### C098
- key: Where fable cannot be run at all, or executing-work's capacity reading returned `-> downgrade`, wait rather than substitute a lower model, and record the wait.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, applying the operator's 2026-08-18 ruling (operator memory model-tier-substitution-for-review) that design and planning work specced at the top tier waits rather than dropping to Opus at max; docs/plans/claude-kit_capacity-gate_spec_v1.md section 4 2026-09-24 extended the wait to a measured downgrade.
- verdict: keep
- reason: The consult's Opus-at-max stand-in and this wait are the same ladder applied to two shapes of work: review-shaped substitutes, design-shaped waits, because design strength is the axis the tiers diverge on (A009).
- passage: Where fable cannot run, or that reading returned `-> downgrade`, wait rather than substitute a lower model, and record the wait.

### C099
- key: On a `NEEDS_CONTEXT` return, repair the Goal the reviewer could not read against and dispatch again.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, matching the charter's rule that a review against an invented goal reports the invention.
- verdict: keep
- reason: no finding. A Goal the reviewer cannot read is a spec defect, and re-dispatching without repairing it repeats the return.
- passage: On a `NEEDS_CONTEXT` return, repair the Goal it could not read against and dispatch again.

### C100
- key: Adjudicate each plan-review finding the same three ways as a blind-read question: fix it in the spec, declare it under `## Assumptions` and in the recap, or put it to the operator with a recommendation.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, reusing the three routes e872098 installed for blind-read questions, which are the doctrine's intake gap routes.
- verdict: keep
- reason: Brainstorming owns the adjudication per the ownership map; the third route is an operator-decision gate on a material spec gap, not loop maintenance (A012).
- passage: Adjudicate each finding the same three ways as a blind-read question.

### C101
- key: Rewrite the spec on a Critical finding before it ships, and treat one re-dispatch after that rewrite as the author's call rather than a loop.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, bounding the review to one optional re-dispatch so the plan review cannot become a review loop.
- verdict: keep
- reason: no finding. The one-re-dispatch bound is the loop guard; without it a Critical could cycle indefinitely at design time.
- passage: A Critical rewrites the spec before it ships. One re-dispatch after the rewrite is the author's call, never a loop.

### C102
- key: Record `plan review: <n> findings, <a> fixed, <b> assumed, <c> asked` beside the blind-read line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:23
- provenance: ead49db 2026-09-08, the plan review's record line beside the blind-read and litmus lines.
- verdict: keep
- reason: no finding. The three record lines together are the recap's evidence that step 10 ran whole.
- passage: Record `plan review: <n> findings, <a> fixed, <b> assumed, <c> asked` beside the blind-read line.

### C103
- key: A spec that skipped the blind read skips the plan review too, and says so.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: ead49db 2026-09-08, appended as the plan review's own skip clause beside the litmus's.
- verdict: rewrite
- landed: 16c5e61 section 28
- reason: Merges with C092 into one skip sentence naming both dependents (A002); the trigger and the say-so duty are identical. Lands as the merged skip sentence at this entry's site, 'A spec that skipped the blind read skips the gating litmus and the plan review with it, and says so;', C092's tagged proposal supplying the wording and this reason the merge; the external-engine clause after the semicolon stands.
- passage: A trivial spec of one or two sections may skip the blind read, and the plan review with it, saying so.

### C104
- key: A session that cannot dispatch records the plan-review skip under `## Assumptions`, and the external engine's own review stands in.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:25
- provenance: ead49db 2026-09-08, the external-engine carve-out matching executing-work's stand-down; amended in place by docs/plans/claude-kit_skill-terms-defined_spec_v1.md section 2 2026-10-17, which points the external engine at the skill that names it.
- verdict: rewrite
- reason: no finding. A worker under an external engine cannot dispatch, and the recorded skip is what keeps the spec from reading as reviewed. The clause points at `curating-docs/SKILL.md`, whose machine contract section names the external engine, and the Spec Format's freeze sentence reads against this first use.
- passage: A session that cannot dispatch (a worker under an external engine, per `curating-docs/SKILL.md`) records its skip under `## Assumptions`, and that engine's own review stands in.

### C176
- key: Write the `## Intent` section at step 9 from the design conversation while that conversation is still in the window, carrying what and why only.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; the plan's Approach paragraph "The record." states the design.
- verdict: keep
- reason: The conversation is the only source of the operator's words and it is gone at the next session, so the write is anchored to the one step that still holds it. The what-and-why bound keeps the record out of the Approach's job, which the scope-adjudicator is blind to by design.
- passage: Write `## Intent` here, while the design conversation is still in the window. It carries what and why, never how.

### C177
- key: Write the record's parts in order: the `Serves:` line, the frame in the operator's words, the why chain with its constraint and the point inside it, what done does and does not need to do, the refused alternatives one per line with their reasons, the dated rulings made after the spec ships, and a provenance line.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19; that plan's own `## Intent` is the first instance. Amended in place by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 2 2026-10-19, which added the why chain as the second part on the operator's ruling of 2026-10-18 under that plan's Intent. Amended in place by docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24, which put the `Serves:` line first (DB002).
- verdict: keep
- reason: Each part answers a reader the Approach does not serve. The plan reviewer reads the not-done half and the refusals to tell service to the Goal from an addition, and the provenance line stands in for a transcript reference, which the plan refused as machine-local and too large.
- passage: Its parts, in order: the `Serves:` line; the frame in my words where the session has them; the why chain from step 1's interview, with the constraint it ends on and the point inside it the plan solves; what done does and does not need to do; the alternatives refused, each on one line with its reason; my rulings after the spec ships, each dated and appended that turn; and a provenance line naming the session.

### C178
- key: Say in the refused-alternatives part that the conversation refused nothing where it did, and still make the not-done half refuse something.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19.
- verdict: keep
- reason: An omitted part reads the same as a forgotten one, so the empty case is stated for both parts that can be empty at the write. The rulings part is the usual empty one, since most rulings come after the spec ships, and step 10 would otherwise read its stated emptiness as the placeholder it removes. The not-done half is the half the add-decision reads against, and one that keeps nothing out makes every addition look like service to the Goal.
- passage: An empty part is kept and says so. The not-done half still has to refuse something.

### C179
- key: Write the record in the client-briefing register and bound it to about 4,000 bytes, read with `wc -c` over the section.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 1 2026-09-19, on the operator's ruling of 2026-09-18 on the relay thread that the record takes the register the operator reads.
- verdict: keep
- reason: The operator reads and approves this section, so it takes the register the doctrine fixes for what the operator decides from. The bound is one screen because a fresh reader reads the record whole before the spec, and a longer one becomes the design story that reader must not hold. The bound is read once, at the write, because a ruling is the operator's word and cutting one to fit would lose exactly what the rulings part exists to keep; trimming the earlier parts instead would rewrite an approved record on ordinary progress, which the freeze bars.
- passage: The record takes the doctrine's client-briefing register. It is bounded to about 4,000 bytes, by `wc -c` over the section at the write. A ruling appended later may carry it past the bound and is never cut to fit.

### D001
- key: Give the spec's title the doctrine's heading form with main words capitalized and no prefix.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: docs/plans/claude-kit_short-titles_spec_v1.md section 1, 2026-10-05, on the operator's ruling of 2026-10-03 recorded under its Intent.
- verdict: keep
- reason: A pull request's title is an UPPERCASE prefix naming the part of the system the work changes, then the plan's title (finishing-work's **Apply the commit model** step). A plan title already in the heading form therefore makes that title with no rewriting, and a prefix of its own would double the prefix. Existing plan titles are not retitled. The machine contract row for the title in curating-docs stays `free-form`, since the external engine's parse does not change.
- passage: The title takes the doctrine's heading form, main words capitalized. It carries no prefix, since its pull request adds one.

### A001
- key: Fix a `Model:` line naming any tier but opus during the spec self-review.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:17
- provenance: docs/plans/claude-kit_fable-savings-beyond-reviewers_spec_v1.md section 3 2026-10-13; amended in place by docs/plans/claude-kit_opus-default-tier_spec_v1.md section 1 2026-10-29; amended in place by `docs/plans/claude-kit_writer-tier-doctrine_spec_v1.md` section 1 2026-10-30; amended in place by `docs/plans/claude-kit_author-named-exception_spec_v1.md` section 1 on the 2026-10-30 ruling; amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2 2026-11-22, on the operator's rulings of 2026-11-22 that Opus writes every section and every fix and that the Sonnet and Haiku writers go.
- verdict: rewrite
- reason: Opus is every section's tier (CJ001), so a line naming another tier is a defect the author closes before handoff, not one a fallback clause absorbs.
- proposed: requirements readable two ways, and a `Model:` line naming any tier but opus, with no second inline pass.
- passage: and a `Model:` line naming any tier but opus,
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 2

### F002
- key: Run each acceptance command on the trunk at the write and record its result in the bullet as its control value, `(trunk: <value>)`.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:15
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: An acceptance command the author never ran can print something else on the trunk, as a check written to print 0 printed 9 on the holder-kill plan. A command the author ran once on the trunk is one the worker's baseline then confirms rather than discovers, which is why the run is the author's and not a worker step, the spec's refused alternative.
- passage: Each acceptance command is run on the trunk at the write, its result recorded in the bullet as its control value, `(trunk: <value>)`.

### F003
- key: Say in the bullet, with why, when an acceptance command cannot be run on the trunk.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:15
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: The unrun command is the gap F002 closes, so one that cannot run is marked rather than left reading as checked. A reader then knows the bullet carries no control value.
- passage: One the author cannot run there says so, with why.

### F004
- key: At the self-review, check that every `Verify:` line names rows `docs/verification.md` holds or takes the none form.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."
- verdict: keep
- reason: The self-review is where coverage is checked before the spec ships, so a line naming a row the catalog lacks is caught while the author can still add the row or name another.
- passage: Every section's `Verify:` line names rows `docs/verification.md` holds, or the none form.

### F005
- key: Seed a missing catalog by curating-docs' create path, then repair each fault `scripts/plan-contract.js` names in the spec before the blind read.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: docs/plans/claude-kit_verification-instrument_spec_v1.md section 1 2026-10-17, stage 2 of the review-verification program (docs/plans/claude-kit_review-verification_program_v1.md), carrying its decision 2: "Every section names its verification instrument before it is built."; amended in place by docs/plans/claude-kit_plan-contract-fails-loud_spec_v1.md section 2 2026-11-04, the checker run added after the seed.
- verdict: keep
- reason: curating-docs owns the `docs/` skeletons and the create path step 9 runs, so the seed is stated there (F001 under the curating-docs SKILL.md heading) and this sentence points at it.
- passage: A missing catalog or row is added by curating-docs' create path.
- passage: Then repair each fault `scripts/plan-contract.js` under the kit plugin root names in the spec, before the blind read.

### DB002
- key: Write the `Serves:` line as the `## Intent` record's first line, anchored at the start of the line, as `Serves: D<n> <the item's words>` copied from the ledger at the write or `Serves: none`, with nothing after the item and any explanation in the next paragraph.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24; that plan's own `## Intent` is the first instance. The reader is the Channels broker under the sibling plan `channels_direction-and-brief-read_spec_v1.md` in the Channels repository.
- verdict: keep
- reason: The broker reads the line by its anchor, as it reads a Chapter's `Next:`, so the line sits first and at the start of its line, and a trailing explanation would land in the field the page shows. The copy is taken at the write because the operator may edit their own ledger by hand (the role skill's DB001), and a plan citing an id alone would change meaning under that edit. The line sits inside `## Intent`, which no row of the plan-doc machine contract in curating-docs names, so the contract and its version do not change.
- passage: The `Serves:` line is the record's first line, anchored at the start of the line. It reads `Serves: D<n> <the item's words>`, copied from step 1's ledger at the write, or `Serves: none`. The copy is taken at the write, so a later edit to the ledger moves no plan. The line carries the item or `none` and nothing after it, and any explanation takes the next paragraph.

### DB003
- key: Write a plan serving no direction item as `Serves: none`, flagged on the operator's Channels page and never blocked.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 2 2026-10-24; the flag is the sibling Channels plan's to render.
- verdict: keep
- reason: A plan can be urgent work no written direction names, a fix or a design ask from a worker among them, so a gate on the line would stop work the operator wants. Writing none plainly instead puts the gap in front of the operator, who then decides whether the direction or the plan is missing something. The rule sits in the skill because the plan author is who would otherwise stretch an item to fit, or hold the plan.
- passage: A plan serving none is written as such and is flagged on my Channels page, never blocked.

### DB005
- key: At step 9, after `## Intent` is written, write the plan brief to `docs/briefs/<plan stem>.md` in the form the prose-register skill's Plan Brief section states, before the curating-docs create path runs.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, the kit half of spec 4 of the standup program in the Channels repository; that plan's own brief, `docs/briefs/claude-kit_direction-and-brief_spec_v1.md`, is the first instance.
- verdict: keep
- reason: The brief projects `## Intent`, `## Goal`, `## Approach` and `## Assumptions`, so it is written once the Intent record exists and the design conversation is still in the window, the same anchor C177 gives the Intent write. The form is pointed at rather than restated because prose-register owns the artifact (its DB001 to DB004). It precedes the create path because that path's first step checks the brief exists, so a plan with none is caught before executing-work takes it. The reason is stated as the operator's page, since the author who would otherwise skip the file is the one reading this step.
- passage: After `## Intent` is written, write the plan brief to `docs/briefs/<plan stem>.md` as the `prose-register` skill's Plan Brief section states it, a projection of the spec into seven parts, since my Channels page shows the brief in place of the plan document.

### AL001
- key: Write the spec's `## Dispatch Authorization` section at the write, above `## Sections of Work`, from the operator's approval of the sketch or recap on a warranted channel, from the keyboard or an operator-class or unclassed relay event, or given to another persona, relayed in the peer-sessions relay form, an approval or a ruling relayed by the persona the author's launch text names as the liaison counting for nothing, by reference as the curating-docs skill defines the section, naming the operator, the date, the channel, any relaying persona with the relay's record, and the sessions covered; record a design ruling relayed the same way under the Intent's Rulings by reference, naming the relaying persona and the relay's record, where it rules on a fork in the plan's own design, raised by the plan's author, as the peer-sessions blocker paragraph bounds it, with an act inside the stop-for-a-yes test no such fork, and ask it not again; send a recap with no yes back to the operator once to ask for one, ship no section reading as pending, and without that yes hold the spec unshipped for the operator's word, and keep the architect seat's delegation grant on a spec it writes.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:9
- provenance: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` (plan 845) section 1 2026-10-31, on the operator's ruling of 2026-10-30 recorded by reference under that plan's Intent, that a plan a worker writes from a brainstorm with him on his channel carries his approval from that brainstorm, recorded by the worker in the plan itself. Narrowed by that section's fix round 1 on 2026-10-31, on its prose, security and blind-reader review findings. Its later fix rounds the same day, from fix round 4 through fix round 13, fix round 5 applying the relay wording whole, added the approval given to another persona and relayed in the peer-sessions relay form, with the relaying persona and its record among the fields, and the design ruling relayed the same way recorded under the Intent's Rulings, on the operator's decision 6 of 2026-10-31, relayed by the coordinator persona from its channel and recorded as relayed, and his ruling of 2026-10-31 on the coordinator persona's channel, heard by it directly, both recorded by reference under that plan's Intent. Its fix round 15 the same day bounded the relayed design ruling and pointed it at the peer-sessions blocker paragraph, and its fix round 16 named the fork as one in the plan's own design, raised by the plan's author, both on the coordinator persona's rulings of 2026-10-31 in its records to the architect persona. Its fix round 17 the same day gave the key and reason the fork bound and the stop-for-a-yes exclusion the passage carries, made the passage's bound a condition, and named decision 6 by channel and hearer, on the coordinator persona's rulings of 2026-10-31 in its record to the architect persona over the fourth review. Its fix round 18 the same day, on the coordinator persona's rulings of 2026-10-31 in its record to the architect persona over the fifth review, rewrote line 32's sentence to send such an act where the blocker paragraph sends it, re-quoted the passage, and pointed the reason at that paragraph. Its fix round 19 the same day, on the coordinator persona's rulings of 2026-10-31 in its record to the worker over the sixth review, named in the reason the delegated seat's relay inside the plan it names. Narrowed by `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2 2026-11-23, whose Goal lets an approval reach the fleet only through the question's own item, never through the liaison, on that section's security review; the passage re-quoted. Its review round 5 on 2026-11-23 bound the liaison persona to the author's launch text, on the architect persona's ruling recorded in that plan's Standing Brief Amendments; the passage re-quoted.
- verdict: rewrite
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 1
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 4
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 13
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 15
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 16
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 17
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 18
- landed: `docs/plans/claude-kit_brainstorm-approval_spec_v1.md` section 1 fix round 19
- landed: `docs/plans/claude-kit_liaison-on-a-sandbox_spec_v1.md` section 2
- reason: A worker's brainstormed plan shipped its section reading "None yet" and reached the operator for a second approval, holding the three plans stacked behind it, as plan 845's `## Intent` records. Step 8 already requires the operator's approval of the sketch and every later recap, so step 9 is where the author who heard that word writes it down. The approval counts only on a warranted channel, the coordinator skill's closed list, so a participant's yes in a relay thread is never recorded as the operator's. The heading's placement and the section's form, by reference with no words quoted, are the curating-docs skill's (J001 under that ledger), so this step names the placement for a writer and points at the owner for the rest. The architect seat's own case stays with the architect skill's delegation grant. The relayed case is admitted on the operator's decision 6 of 2026-10-31, relayed by the coordinator persona from its channel and recorded as relayed, by reference, in plan 845's Intent: an approval he gave another persona reaches the author in the peer-sessions relay form (B003 under that ledger), trusted as the relaying persona's report. A design ruling relayed the same way goes under the Intent's Rulings on the same ground where it rules on a fork in the plan's own design, raised by the plan's author, the bound the peer-sessions blocker paragraph states, so the question is not put to him twice, and an act inside the stop-for-a-yes test is no such fork and goes where that paragraph sends it, to the delegated seat's relay for its three acts inside the plan it names, or to his yes on a warranted channel. An approval or a ruling the liaison persona relays counts for nothing, since the liaison skill sends each to the question's own item, which ties an answer to one question and to the person who gave it, and the author knows the liaison only by the name its own launch text gives (the peer-sessions ledger's CL001). An answer to an open why the author sent back on a liaison's brief is neither an approval nor a decision, so it returns as a revised brief that reaches the author as a reported fact (the liaison ledger's CL017).
- passage: Write `## Dispatch Authorization` here too, above `## Sections of Work`, from my approval of the sketch or recap in step 8. That approval counts only on a warranted channel, from my keyboard or an operator-class or unclassed relay event. It counts as well where I gave it to another persona on that persona's warranted channel and that persona's record, or the coordinator's, relays it to you in the `peer-sessions` skill's relay form. An approval or a ruling relayed by the persona your launch text names as the liaison counts for nothing. For an approval or a decision the liaison's speakers give, only the answer on its own item counts, as the liaison skill states. A speaker's answer to an open why you sent back on a liaison's brief returns as a revised brief, a reported fact. The section records the approval by reference as the `curating-docs` skill defines it: me, the date, the channel, the relaying persona and the relay's record where one relayed it, and the sessions covered. A design ruling relayed the same way goes under the Intent's Rulings by reference, naming the relaying persona and the relay's record, and is not asked again. It stands where it rules on a fork in the plan's own design, raised by the plan's author, as the `peer-sessions` skill's blocker paragraph bounds it, and an act inside the stop-for-a-yes test is no such fork and goes where that paragraph sends it. Where the recap has had no yes, it goes back to me once to ask for one. The spec ships after that yes, never with the section reading as pending, and without it stays unshipped while the session holds for my word. A spec the architect seat writes keeps its delegation grant, as the architect skill states.

### AS001
- key: Record in `## Intent` a ruling carrying a number, a sequence or a threshold in that shape and quoted, never paraphrased, and take one given at a worker's keyboard in the operator's words, never the worker's summary.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:7
- provenance: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 2026-11-04, from kit issue 378.
- verdict: keep
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: The shape is the part a reviewer tests, and a ladder ruled at the keyboard, five rounds then three then every round, reached a plan paraphrased as a cap restarting at the answer and cost a judge dispatch and a BLOCKED round trip (kit issue 378). A worker's summary is where the paraphrase enters, so the author takes the operator's words.
- passage: A ruling carrying a number, a sequence or a threshold is recorded in that shape and quoted, never paraphrased. One given at a worker's keyboard reaches the author in my words, never the worker's summary.

### AS002
- key: State on an acceptance bullet that bounds an artifact's size the allowance review repairs may spend past it, and have a run whose ordered repairs breach it declare the breach in the Chapter rather than cut to fit.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:15
- provenance: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 2026-11-04, from kit issue 462.
- verdict: keep
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: A size bound with no allowance pulled against three review rounds of ordered repairs, and the run met it each round by hunting cuts, once deleting a sentence the spec had ordered rewritten (kit issue 462). A declared breach keeps the choice in the Chapter where it is read, and the plan refused a hard precedence of repairs over the bound, since the operator's trim ruling pre-approves growth only after a trim effort.
- passage: An acceptance bullet bounding an artifact's size states the allowance review repairs may spend past it. A run whose ordered repairs breach the allowance declares the breach in the Chapter rather than cutting to fit.

### AS003
- key: At the coverage check, bring into scope the second file a file in scope's rule must change beside.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 2026-11-04, from kit issue 842.
- verdict: keep
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: A plan that put a rationale ledger in scope owed a row in `docs/rationale-ledgers.md` and named only the ledger, and the worker's implementer found the miss at the pin in `test/ledger-id-registry.test.js` (kit issue 842). The one pair the kit knows as the class's instance is a rationale ledger and its id registry, and the plan refused a sweep rule listing every paired file.
- passage: A file in scope whose rule a second file must change beside it brings that second file into scope.

### AS004
- key: Run `claude plugin validate` on a scratch copy holding the proposed shape before a spec that changes the shape of `plugin.json` or `hooks.json` ships, and record the result in the recap.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 2026-11-04, from kit issue 615.
- verdict: keep
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- reason: A spec cited a type-file passage for a second hooks module per plugin, the plan review passed it, a section was built and went green, and the engine's validator refused it at the pre-commit hook, `.githooks/pre-commit`'s `claude plugin validate` call (kit issue 615). The author holds the scratch copy while the reviewer reads a spec path alone, which is why the run is the author's and not the plan reviewer's, the plan's refused alternative.
- passage: A spec that changes the shape of `plugin.json` or `hooks.json` runs the engine's own validator, `claude plugin validate`, on a scratch copy under `.kit/scratch/` holding the proposed shape before it ships. The recap records the result.

### AS005
- key: Give a large or hard-to-reverse plan the `grimoire:consult-gemini` skill's outside read beside the blind reader, where that skill's Availability and Unasked Use sections allow it, under that skill's mechanics.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:21
- provenance: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1 2026-11-04, from kit issue 736; amended in place by `docs/archive/claude-kit_consult-gemini-in-kit_spec_v1.md` section 2 on 2026-11-27, which named the skill once the kit carried it.
- verdict: keep
- landed: `docs/plans/claude-kit_spec-review-closes-shape-gaps_spec_v1.md` section 1
- landed: `docs/archive/claude-kit_consult-gemini-in-kit_spec_v1.md` section 2
- reason: The operator asked whether the installed outside reader had helped, and no kit skill named it, so a plan-writing session never reached for it (kit issue 736). The kit now carries the skill, so the sentence names it, and the skill's own Availability and Unasked Use sections decide whether a machine takes the read: on a machine without `agy`, or whose operator has not switched unasked use on, no read is taken. The bound to a skill at user scope or in an operator-installed plugin went with the trigger form, since step 10 names the skill with the kit's plugin prefix, `grimoire:consult-gemini`, and so names the kit's own skill rather than any skill called `consult-gemini`. Its questions take C077's three-way adjudication, which names both readers. The reader's vendor receives the whole spec, which the operator accepted on 2026-11-05, as `docs/security-model.md` records under Threat model.
- passage: A large or hard-to-reverse plan also takes the `grimoire:consult-gemini` skill's outside read beside the blind reader, where that skill's Availability and Unasked Use sections allow it, under that skill's mechanics.

### BN001
- key: Where a section's Files in scope names a `skills/` or `agents/` file the plan's own run loads or dispatches, declare under `## Assumptions` that the run executes the installed copy and name each new rule that run will not be governed by.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: `docs/plans/claude-kit_kit-copy-at-dispatch_spec_v1.md` section 4 2026-11-13, for issue 464.
- verdict: keep
- landed: `docs/plans/claude-kit_kit-copy-at-dispatch_spec_v1.md` section 4
- reason: A run on the installed kit loads its skills and dispatches its agents from that copy, not from the branch it edits, so a rule the plan adds to one of those files does not govern the run that adds it. Without the declaration, the plan reads as if its own run obeyed rules it never loaded; with it, the plan's draft and its final Chapter show the operator which rules the run did not follow.
- passage: Where Files in scope names a `skills/` or `agents/` file the plan's own run loads or dispatches, `## Assumptions` states that the run executes the installed copy. It names each new rule that run will not be governed by.

### BV001
- key: At the self-review, state in a section body every mechanism the Approach means built and every choice it leaves to a worker's read.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` section 5 2026-11-14, answering kit issue 1039 and the second half of kit issue 1307.
- verdict: keep
- landed: `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` section 5
- reason: Kit issue 1039 records a goal read refusing a sentence the Approach had kept on a worker's read, and kit issue 1307 names the same split for a mechanism designed only in the Approach: the scope judge reads section bodies and never the Approach, so what lives only there reads as built but unasked. The author is the one who can place it, so the check sits at the self-review.
- passage: Every mechanism the Approach means built, and every choice it leaves to a worker's read, is stated in a section body, since the finishing judge reads section bodies and never the Approach.

### BV002
- key: Treat a section bullet that only points at an Approach passage as stating nothing to the finishing judge.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:19
- provenance: `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` section 5 2026-11-14, answering kit issue 1322.
- verdict: keep
- landed: `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` section 5
- reason: Kit issue 1322 records a Wiki plan whose section bullets named an Approach passage in place of the behavior, and the judge returned the text that passage asked for as built but unasked. Such a bullet reads as stating the mechanism, so BV001 alone leaves the form open.
- passage: A section bullet that points at an Approach passage states nothing to that judge.

### BZ001
- key: A section that creates a store, a place the fleet writes items into with no ask from me for each one and that a later session reads or that grows on disk without end, states its exit; a store is created only where no place of that kind exists yet, and a file each write replaces whole, a plan document's Chapters and git history are not stores.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:13
- provenance: `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 2 2026-11-16, on the operator's ask of 2026-11-15 on the architect seat's channel, quoted under that plan's `## Intent` and Approach: "How do we design for the subtraction side in every plan?", and "truly defining what goes in there and making sure that we have a process for taking things back out."
- verdict: keep
- landed: `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 2
- reason: The gating-definition paragraph before it makes a plan define what a bounded artifact admits, which is the first half of the operator's ask; this paragraph is the second half, what takes an item back out. A store grows by small items no one asks for one by one, and that plan's Intent records that a door at the write holds a pile of few large items but not of many small ones. The memory store and a meter folder that gains a file per turn are the two the plan names as built that way. The rule binds only a new kind of place, as the plan's declared assumption of 2026-11-15 states. So an item added to a store that exists, a new test file or a new ledger owes no exit, and the check stays cheap. The three exclusions are fixed so the gating definition closes its set as the paragraph before it asks: a file replaced whole cannot grow, and Chapters and git history are kept on purpose.
- passage: A section that creates a store states its exit. A store is a place the fleet writes items into with no ask from me for each one, and that a later session reads or that grows on disk without end. A section creates one where neither the repository nor the machine yet holds a place of that kind, so an item or a file added to a store that exists creates none. Three things are not stores: a file each write replaces whole, a plan document's Chapters, and git history.

### BZ002
- key: State in the section's body how a use of an item is recorded and the step that removes an unused item with no session judging it and with an undo, naming who runs it and when; where no use can be recorded, say so and name the judged step that removes instead; never offer a size limit as the exit.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:13
- provenance: `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 2 2026-11-16, on the operator's ask of 2026-11-15 on the architect seat's channel, quoted under that plan's `## Intent` and Approach: "How do we design for the subtraction side in every plan?", and "truly defining what goes in there and making sure that we have a process for taking things back out."
- verdict: keep
- landed: `docs/plans/claude-kit_additions-earn-their-keep_spec_v1.md` section 2
- reason: A session's context ends, so it never pays to keep what it added. That plan's Intent therefore gives each pile that grows by small items a removal that needs no one's spare attention. A recorded use is what tells an unused item from a used one without a prediction, and the Intent refuses a model's judgment on every added item as a second door that is still a prediction. A judged step is admitted only where no use can be recorded, and the body says so, so the exception is visible to the plan reviewer. A size limit is excluded because the operator refused a limit as the control on 2026-11-15, and the instruction text's own limit rose with its growth, as that plan's Intent records.
- passage: The section's body states how a use of an item is recorded, and the step that removes an unused item with no session judging it and with an undo, naming who runs that step and when. Where no use can be recorded, the body says so and names the judged step that removes instead. A size limit is not an exit.

### CH001
- key: Name each needed pull request that has not landed as an entry on one `Needs pull request:` line, a link or a bare pull request number with commas between several and the number where the plan's `Disclosure:` list bars a web address or a login name, placed where executing-work's start walk reads it, and write no start of the plan's own.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1 2026-11-21, on the operator's answer of 2026-11-21 on the architect's channel, quoted under the Rulings of that plan's `## Intent` ("Yes, that's fine."), from kit issue 1478: two plans were written on 2026-11-21 with a start the author invented, one caught at its plan review and one amended after its queue record went out. Amended by `docs/archive/grimoire_needs-line-takes-numbers_spec_v1.md` section 1, 2026-12-23, on kit issues 1839 and 1846, quoted in that plan's `## Intent`: the sentence tells the author both forms of an entry and how to write several.
- verdict: rewrite
- landed: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 1
- landed: `docs/archive/grimoire_needs-line-takes-numbers_spec_v1.md` section 1
- reason: An author who meets a plan needing another plan's unlanded pull request had no rule to follow, so each wrote a start into the plan, and a worker then ran a start no kit text stood behind. The start is the start walk's, stated whole under Workspace and siblings in executing-work's `references/starting.md` (the executing-work ledger's CH001 to CH004 under that heading). So this passage sits at the spec write, the author's point of action. It says what the author writes on the line, since an author told only to write it as the walk reads it wrote numbers and several lines the walk then had no rule for. It leaves how the walk reads an entry to its owner, and its bar on a start of the plan's own is what keeps a second, drifting statement out of plan documents. The lead and the bare number form are pinned against starting.md in `test/doctrine-parity.test.js`, since no script parses the line and a reworded lead on either side leaves the walk reading a line no author writes.
- passage: A plan that needs a pull request not yet landed names it on one `Needs pull request:` line, placed where `executing-work`'s start walk reads it. Each pull request it needs is one entry, a link or a bare pull request number, its digits alone with no `#`, with commas between several. Write the number where the plan's `Disclosure:` list bars a web address or a login name. The plan writes no start of its own, since that walk owns the start.

### CR003
- key: Run `board-item.js create` on the spec after its plan brief and before the create path, as `curating-docs/references/board.md` states.
- class: pointer
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4 2026-12-06, item 1, on the operator's words of 2026-12-06 quoted in that plan's `## Intent`, that a plan's DevOps board item follow the plan with no one asking.
- verdict: keep
- landed: `docs/archive/claude-kit_plans-kept-level-with-devops-boards_spec_v1.md` section 4
- reason: A plan's DevOps board item starts when the plan is written, and step 9 is where the author writes it, so the author meets the act in the step it already takes. The owner file, the curating-docs skill's `references/board.md`, states the rule whole (CR001 to CR010 under its heading in the curating-docs ledger), so this sentence names the act and points there, and restates none of what a printed line means, the records or the exclusions. It sits before the create path because the owner file places `create` before the plan's first commit.
- passage: Next, run `board-item.js create` on the spec for its DevOps board item, as `curating-docs/references/board.md` states.

### CV001
- key: Pass `create` the `--area` the plan's pull request title carries, and a `--title` of 3 to 8 words where the plan's name alone would not tell a teammate what the item delivers, and pass both again to `link`.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:5
- provenance: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5 2026-12-11, item 12 as Chapter 5's close pass amended it, on the operator's ruling of 2026-12-11, "Yes, they can be slightly longer, because other people need to understand from it, but if it's too long it's confusing.", relayed by the plan's author in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-25, and the `--area` and `--title` checks `plugins/grimoire/scripts/board-item.js` makes.
- verdict: keep
- landed: `docs/archive/grimoire_board-items-the-team-can-read_spec_v1.md` section 5
- reason: The item's title is what a teammate scans on the board, and the script writes a title from these words only with `--area`, so the author gives the area word its pull request title will carry, and a teammate reads one subject on the board and on the pull request. The title is given only where the plan's name would not tell a teammate what the item delivers, and its 3 to 8 words are the bounds the script's `--title` check holds, the upper one on the operator's ruling that a title too long confuses. Both pass again to `link` because a `link` on a plan whose create stayed owed takes `create`'s steps. The owner file, the curating-docs skill's `references/board.md`, states the rule whole (CR006 under its heading in the curating-docs ledger), so this sentence states only the author's act at step 9.
- passage: Pass it `--area` with the word the plan's pull request title carries, and `--title` of 3 to 8 words where the plan's name alone would not tell a teammate what the item delivers, and pass both again to `link`.

### CU001
- key: Open the reference file holding steps 9 and 10 with the moment a session reads it.
- class: mechanic
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:3
- provenance: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4, 2026-12-10.
- verdict: keep
- landed: `docs/archive/claude-kit_skill-cut-by-kind_spec_v1.md` section 4
- reason: The placement rule has a reference file's first sentence say when a session reads it (CU002 under the writing-skills heading), so a session that opens the file without the contents table in hand learns its moment.
- passage: Part of the brainstorming skill, read at step 9, before writing the spec, and again at step 10, before the self-review.

### CW001
- key: Write the `Feature Pack:` header line `yes` where the finished plan gives a person outside the fleet something to use or be shown that the product did not have before, and `no` for each case of the closed list, and give the mark to the plan that finishes a feature spanning several plans.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:11
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1 2026-12-11, item 2, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for documentation for an entire feature, and his question "But who decides? You write the plans after all.", which the seat answered that the author decides by a stated test.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 1
- reason: Without a written test the mark is one author's taste. The `yes` case is written against its exclusions, as the gating-definition paragraph of step 9 asks, so its instances are an open set and its `no` cases a closed list. A fix, a refactor, a change to tests or the build and a change to the fleet's own rules give a person outside the fleet nothing new, and the pack costs tokens and an outside voice service, the constraint the plan's Intent names. A feature spread over plans gets one pack, from the plan that finishes it, so a reader meets the whole feature once. A tool is placed by who uses it, so the open instance "a new tool" and the closed case "the fleet's own rules or tools" never both claim one plan. An unplaceable plan takes `no`, the cheaper error, and the recap or report that says the call was close lets the operator's word change it: the recap of step 8 in a plain brainstorming session, and the report in an architect seat's (CW001 under the architect ledger's `SKILL.md` heading). The plan stem is defined in step 9's first paragraph, where the plan brief's path first uses it.
- passage: Write the `Feature Pack:` header line as `yes` or `no`. A plan with no such line reads as `no`. The line marks a plan whose finish writes the documentation pack. The pack costs tokens and an outside voice service, so this test spends them only where a person outside the fleet gains. The author writes `yes` where the plan, once finished, gives a person outside the fleet something to use or be shown that the product did not have before. A new screen, a new workflow, a new tool and a new integration are instances, and that set is open. The author writes `no` for each of these, and this list is closed for what it names: a fix that restores behavior, a refactor that keeps behavior, a change to tests or the build, a change to the fleet's own rules or tools, and a plan that is one part of a feature a later plan finishes. A tool is placed by who uses it: one used only by the fleet's own sessions takes `no`, and one a person outside the fleet uses takes `yes`. Where a feature spans several plans, the plan that finishes it takes the mark. A plan the author cannot place by these words takes `no`, and the recap or report that hands me the plan says the call was close.

### CW002
- key: Write the `QA Review:` header line `yes` where the finished plan changes something a person can do in the product by hand and see the result of, and `no` for each case of the closed list, read the two marks as set apart, and give `no` to a plan that fits both an instance and a case of the list.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:13
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 2, on the operator's ask of 2026-12-11 recorded in that section, for a guide on how and what to test where a plan has parts a person can test by hand, since his team is improving its handoff to QA.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: A tester who opens a board item today finds acceptance criteria that are commands a session runs, and nothing saying where to go in the product, what to do there and what to expect. The pack's mark does not answer this, since a fix can need a tester and a new fleet tool needs none, so the guide has a mark and a test of its own, and a plan may hold either, both or neither. The `yes` case is written against its exclusions, as the gating-definition paragraph asks: its instances are an open set and its `no` cases a closed list. A plan fitting both sides takes `no`, the cheaper error, and a command only the fleet runs is placed as a fleet tool so the instance "a command a user runs" never claims it. An unplaceable plan takes `no` and the recap or report says the call was close, so the operator's word can change it (CW002 under the architect ledger's `SKILL.md` heading).
- passage: Write the `QA Review:` header line as `yes` or `no`. A plan with no such line reads as `no`. The line marks a plan whose finish writes a QA test guide, so a tester who opens the board item learns where to go, what to do and what to expect. The author writes `yes` where the finished plan changes something a person can do in the product by hand and see the result of. A screen, a workflow, the content of a report or an export, a message the product sends and a command a user runs are instances, and that set is open. The author writes `no` for each of these, and this list is closed for what it names: a change that keeps every behavior a person can exercise, a change to tests or the build, a change to the fleet's own rules or tools, and a change only another program can observe. The two marks are set apart: a plan may hold either, both or neither. A plan that fits an instance of `yes` and an item of the closed list at once takes `no`, and a command only the fleet's own sessions or its operator run is a fleet tool. A plan the author cannot place by these words takes `no`, and the recap or report that hands me the plan says the call was close.

### CW003
- key: Give a plan marked `QA Review: yes` a section headed exactly `## QA Review` after `## Operator Verification`, written for a tester in the product's words, one line for each part a tester can check with what the person does and what a correct result looks like, and one line naming what the tester needs, with no file, test command or session.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:15
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 3.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: The guide at the finish is written from what was built, and the section is what the author could foresee at the design, so the finishing session has a list to turn into test cases and a tester's needs to set up. The section names no file, command or session because its reader is a tester, the same reader the guide has. The plan contract faults a plan marked `yes` with no such section, so a mark never reaches the finish with nothing to write the guide from.
- passage: A plan marked `QA Review: yes` holds a section headed exactly `## QA Review`, placed after `## Operator Verification`, and `scripts/plan-contract.js` faults the plan without it. The author writes it for a tester, in the words the product's screens use. It holds one line for each part a tester can check, saying what the person does and what a correct result looks like. One more line names what the tester needs that the author can foresee, such as an account, a role, a device or sample data. It names no file, no test command and no session. It is the author's statement of what will be testable, and the guide at the finish is the account of what was built.

### DL001
- key: Where the session holds `check_declare`, declare one check for the plan once its commit is pushed, with any script committed with the plan, naming a new `check` id, the repository's `repos.json` short name, that commit, the plan's file name less `.md` in lower case as `plan`, a Goal statement the repository's files alone can settle, and a script only where one command proves it; declare anew where it proves wrong; and declare nothing, saying so, with no tool, an unlisted repository, a plan the session runs itself, or a commit model that pushes nothing.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:33
- provenance: `docs/archive/grimoire_proven-done-needs-a-pass_spec_v1.md` section 4 2026-12-18, item 1, which states the author's half of the pass hold that plan's Sections 1 to 3 built into the persona plugin. Amended on 2026-12-22 by `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7, which adds the judge's third result, `inconclusive`, and names it as one that holds the plan.
- verdict: rewrite
- landed: `docs/archive/grimoire_proven-done-needs-a-pass_spec_v1.md` section 4
- landed: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7
- reason: The persona plugin holds a plan's entry open until the newest verdict of the check its author tied to the plan is a pass (`readProvenHold` and `provenHoldOf` in `plugins/personas/hooks/proven-record.ts`), and the tie is the declaration's `plan` key. The hold is skipped where the manager has stopped or the record does not read, so the passage bounds it to a running manager. An `inconclusive` releases only an exam, which this declaration is not, so no protection an author set is loosened. A plan with no declared check is DS001's. The author declares because the Goal is the author's, and the worker who declares its own check holds nothing, since the hold ignores a declaration whose `by` is the session's own persona and `done_claim` refuses the author's claim. The newest declaration by its `at` is the tied one, so a check that proves wrong is mended by a new declaration and never by an edit, since a declaration is written once. The statement is ruled on from the repository's files, so a statement about a running program or another machine is ruled `inconclusive` however good the work is, and the plan stays held. A script is named only where one command proves the statement, since otherwise the judge rules, and the manager reads it from the author's commit. Either kind of check rules on the commit the worker claims, since the author's commit holds the plan and not yet the work. `check_declare` refuses a `plan` not in lower case, and the README holds the forms and the statement's rules, so the rule points there. The commit must be pushed because the manager fetches it from the host, so a model that pushes nothing leaves nothing to claim. A session with no tool, or one whose repository the machine does not list, cannot declare, and saying so in the report shows the plan has no check of its author's. The paragraph follows the skip paragraph, whose "its skip" names the reviews above it.
- passage: **A persona session that holds the `check_declare` tool declares one check for the plan once the plan's commit is pushed.** A script the check runs is committed with the plan, since `script` is a path in that commit. The call names a new id as `check`, the repository by the short name `repos.json` lists, that commit, the plan's file name less `.md`, in lower case, as `plan`, and as `statement` what the Goal says is true when the work is done, written so that a reader of the repository's files alone can rule on it. It names a `script` where one command proves the statement, and none otherwise, so the judge, a model session the manager starts in a clean copy of the commit the worker claims, rules. While the manager runs, the plan's entry then stays open until that check's newest verdict is a pass, as `finishing-work` step 7 states for the worker. A `fail` holds it, and so does an `inconclusive`, the judge's ruling where the files do not settle the statement. The persona plugin's README states each argument's form under "Declaring and claiming a check" and the statement's rules under "Writing a statement". Where the check proves wrong, declare a new one for the same plan under a new id, since the newest declaration is the one that holds. A session with no such tool, one the tool refuses because the repository is not listed on this machine, one that will run the plan itself, and one whose commit model pushes nothing, as Review-Only does, each declare nothing and say so in the report. The worker's own declaration holds nothing, and its own claim is refused.

### DS001
- key: Write each claim of the Goal and each acceptance statement so that a reader of the repository's files can rule on it, since a plan queued with its anchor commit and no declared check is examined on both as that commit holds them, one Goal claim left open costing the pass and an acceptance statement only a run can show set aside; and have a declared check's statement carry the Goal's main claims, since it stands in the exam's place.
- class: rule
- source: plugins/grimoire/skills/brainstorming/references/writing-the-spec.md:35
- provenance: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7 2026-12-22, on the operator's words of 2026-12-21 quoted in that plan's `## Intent`, that every goal gets a result from a manager.
- verdict: keep
- landed: `docs/archive/grimoire_every-goal-certified_spec_v1.md` section 7
- reason: Where a queued plan's entry holds an anchor commit and no other persona declared a check for it, the persona plugin declares its exam (`declarePlanExam` in `plugins/personas/hooks/proven-record.ts`), and the manager reads the plan's text at the anchor commit, so the author's own words are the exam and no later commit changes them. The judge rules on each claim of the Goal and each acceptance statement, sets aside a statement only a run can show, and rules `inconclusive` on a Goal claim the files do not settle (`PLAN_RULES` in `plugins/personas/manager/judge.mjs`). That result closes the plan unverified, so a claim no file can show costs the plan its pass. The set-aside sentence keeps an author from dropping the acceptance commands step 9 asks for. The plugin declares no exam where another persona's check is tied to the plan, so what that check's statement leaves out is examined by nobody. The rule is a paragraph of its own because it binds every author, one with no `check_declare` tool included.
- passage: **Write each Goal claim and each acceptance statement so that a reader of the repository's files can rule on it.** The persona plugin writes an exam of both for a queued plan with no declared check, read at its anchor commit, the pushed commit the queue record names. One Goal claim the files leave open draws `inconclusive` at best, closing the plan unverified. An acceptance statement only a run can show, such as a test command's exit code, is set aside. A declared check stands in the exam's place, so its statement carries the Goal's main claims.
