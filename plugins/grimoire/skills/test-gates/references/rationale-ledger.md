# Rationale ledger: test-gates

This file is the rationale ledger for the documents the `test-gates` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/test-gates/SKILL.md

This document is the kit-wide authority on what a test suite costs to consult and what it detects. It owns these moments: mapping a repository's test layers by run cost; choosing which lane runs at a fix round, a section close, a push, a merge, finishing, and a handoff; discriminating a red from a flake; recording, pinning and comparing wall-clock, fixture-time and contention figures, including the pre-suite check of the box and the gate line's test ledger; and auditing a suite with mutation testing. It states no runnable commands, since a repo's lane invocations are per-repo facts held in that project's memory tier. Load class: named-trigger, per its own frontmatter description, which lists the acts and events that call it (choosing a lane, running the finishing gate, reading a red or a wall-clock figure, recording the gate line, mapping layers, auditing a suite).

Created on 2026-10-27 by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md`, which moved the lanes, the red protocol and the clock and box here from `testing-discipline`. The entries keyed `C`, `X`, `A`, `B` and `AE` moved from the testing-discipline ledger with their ids and history, each with a provenance line naming the move and its source line re-read in this file. Claim ids are unique only under their heading, so an id a moved entry names in its reason or provenance resolves under the testing-discipline heading unless this ledger holds it. The `AG` entries are that section's new text. Amended by `docs/plans/claude-kit_test-hang-limit_spec_v1.md` section 1 on 2026-10-30, which added the mutation audit's hang-limit sentence (AK001 below). Amended by `docs/plans/claude-kit_lane-contention-key_spec_v1.md` section 2 on 2026-11-04, which added C077 to C081 below and amended C039, C041, C045 and C047 in place. Amended by `docs/plans/claude-kit_regrowth-cut-2026-11_spec_v1.md` section 7 on 2026-11-16, a regrowth cut from base `bc6f0e57a`: AG023 re-reads to its shrunk passage as it now reads. No line of the source moved. Amended by `docs/archive/claude-kit_suite-slots-per-machine_spec_v1.md` section 2 on 2026-11-21, which rewrote C081's reason to name the two rules that guard the installer test, its key and passage unchanged. No line of the source moved. Amended by `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 3 on 2026-11-21, which names the lane script's base for a change made after the finishing gate: CH001 added under the plan's letter CH, and C041's first passage split in two around it, its words unchanged. The sentence joins an existing line, so no line of the source moved. Amended by `docs/archive/grimoire_load-reds-settled-alone_spec_v1.md` section 3 on 2026-12-11, which states how the daily gate records a red that passes alone and how a session reads the persona runner's `load-only` line: CX001 and CX002 added under the plan's letter CX. CX001's two sentences join the daily gate's line, and CX002 is a new paragraph under Reading a Red, which moves each line after it down two. Amended by `docs/archive/grimoire_machine-alias-and-seeded-rows_spec_v1.md` section 1 on 2026-12-12, which lets a moment-pin name its machine by an alias where a project bars the host name: DE001 added under the plan's letter DE. Its three sentences join the moment-pin bullet's line, so no line of the source moved. Amended by that plan's finishing pass on 2026-12-12: DE001 rewritten to its passage as it now reads, naming the alias record by the alias in lowercase with hyphens for spaces, with the host name in its body. Amended by `docs/archive/grimoire_kit-follows-56-guides_spec_v1.md` section 2 on 2026-12-21, under the plan's letter DR, which adds the rule for a split suite: DR001 added, and C074 rewritten in place. Amended by `docs/archive/grimoire_lane-printed-for-fix-rounds_spec_v1.md` section 1 on 2026-12-23, which widens the stale-record sentence to every whole verdict whose list can be trusted and adds the `no row:` duty: C039 rewritten in place. No line of the source moved. Amended by `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 on 2026-12-24, under the plan's letter DZ, which states the CI gate as six nested parts of the whole-gate bullet: DZ001 to DZ006 added, and C039 rewritten in place to name the CI gate beside the lane script's lane. The parts move each later line of the source down by 6. Re-pointed to the line their passages now start on: C045, C046, C079, X002, B001, AE001, AG026, AG027, AG028, AG029, AG030, AG031, AG032, CX001, CX002, DE001, DR001. Its fix round 1 on the same day rewrote DZ001 to DZ006 in place to their keys, reasons and passages as they now read. No line of the source moved. Its fix round 2 on the same day rewrote DZ003 to hold a plan that loses its CI gate, and cut words from the passages of DZ001 and DZ005. Its last fix on the same day bounded DZ003's excuse to a green whole gate since step 1, and named the targeted-lane commands in DZ004. Its finishing pass's fix round 1 on the same day added DZ007 to DZ009 and rewrote DZ001 to DZ006 in place to their keys, reasons and passages as they now read. No line of the source moved. That pass's fix round 2 on the same day rewrote DZ006, DZ007 and DZ009 in place. No line of the source moved. Its fix round 3 on the same day added DZ010 and rewrote DZ006 and DZ009 in place. No line of the source moved. Its fix round 4 on the same day rewrote DZ006, DZ007, DZ009 and DZ010 in place, and cut words from a passage of DZ005. No line of the source moved. Its close pass on the same day rewrote DZ005, DZ006 and DZ009 in place. No line of the source moved.

### C001
- key: Read a repo's actual lane and suite commands from that project's memory tier wherever this skill names a lane.
- class: pointer
- source: plugins/grimoire/skills/test-gates/SKILL.md:8
- provenance: 27ac5d7 2026-08-27, the testing-discipline plan's Approach bullet "the skill is kit-wide; per-repo facts stay in memory", written so the skill states discipline and never a command. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The skill is loaded across repos, so any command it carried would be wrong somewhere; the lane commands live in the project tier where `test-suite-invocation` already did. Line 68's duplicate read clause retires (C053); this sentence is the one statement. Since section 4 of `docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md` on 2026-10-21 it also carries C054's record duty, folded in as that section's trim.
- passage: Lane commands are per-repo facts, recorded in that project's memory tier when a repo first defines its lanes and read from there.

### C002
- key: Treat nothing written in this skill as a command to run.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:8
- provenance: 27ac5d7 2026-08-27, same install as C001. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: rewrite
- landed: 627ad10 section 32
- reason: The rule stays; the "two costs" framing before it is rationale (the skill's authoring and gate decisions are the two costs a suite pays) and the "This skill owns both, kit-wide" claim is the ownership map's row. Neither is obeyed, so dropping them changes no behavior. Lands at line 8 (section 32's close): "A specific repo's exact suite invocation and its lane commands are per-repo facts that live in that project's memory tier, so wherever this skill names a lane, look the command up there; nothing in this file is a command to run." The two-costs framing and the ownership sentence are gone.
- proposed: Line 8 keeps "nothing in this file is a command to run" and the memory-tier pointer; the two-costs framing moves to this ledger and the ownership sentence is dropped as the map's.
- passage: Nothing in this file is a command to run.

### C035
- key: Compose the targeted lane as the changed files' tests plus any whole-tree pin whose subject those files are.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:18
- provenance: efcfa16 2026-08-27 review finding (a lane of the changed files' tests structurally could not reach a whole-tree pin, which that diff itself demonstrated), restated at cceff11 2026-08-31. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: Deliberately stated in full on the doctrine and here and pinned as such for doctrine-only-reader visibility; a change to the definition lands on both copies or reds the lane-text pin.
- passage: **The targeted lane** is the changed files' tests plus any whole-tree pin whose subject those files are.

### C037
- key: Run a family's pin whatever file it sits in when a change touches a family member.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:18
- provenance: efcfa16 2026-08-27 review finding, as C035. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: 627ad10 section 32
- reason: The act that makes the targeted lane honest; the doctrine's copy gives the reason and this one gives the act, and the definition is pinned on both. Flipped from keep at section 32's close, a respell forced by C036: C036's retirement of its host sentence left this act to open its own, so "and a change" became "A change"; the act is word for word. Landed as the proposal below.
- proposed: A change to a family member runs the family's pin whatever file it sits in.
- passage: A change to a family member runs the family's pin whatever file it sits in.

### C039
- key: Run the finishing gate before the plan's handoff, on the lane the lane script prints or on a CI gate where one applies, and add to the targeted lane a whole verdict prints the tests that read each `no row:` path.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: a321af3 2026-08-30 (the moment) and 9784239 2026-08-30 (the one-moment reading), gate-cadence plan; `docs/plans/claude-kit_gate-sized-to-delta_spec_v1.md` section 3, 2026-10-17, on the operator's ruling that day. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text. Rewritten by section 1 of `docs/archive/grimoire_lane-printed-for-fix-rounds_spec_v1.md` on 2026-12-23, from kit issue 1812. Amended by `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1, 2026-12-24, on the operator's ruling of 2026-12-23 that a repository's CI run can be the finishing gate.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5; `docs/archive/grimoire_lane-printed-for-fix-rounds_spec_v1.md` section 1; `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: Pinned phrase on both copies; the doctrine names the moments, this skill the mechanics, finishing-work the run inside its pass. Amended on 2026-11-04 by section 2 of docs/plans/claude-kit_lane-contention-key_spec_v1.md, which cut the pointer at the script's header to pay for C077 and C078 in the same bullet. Amended on 2026-11-13 by section 4 of docs/plans/claude-kit_lane-script-and-map-repairs_spec_v1.md, which added the stale-record sentence after kit issues 883, 715 and 726 each found a worker rebuilding by hand a lane the script had withheld under a whole verdict. Amended on 2026-12-23 by section 1 of docs/archive/grimoire_lane-printed-for-fix-rounds_spec_v1.md, which widened that sentence to every whole verdict, after kit issue 1812 found one finishing pass building the list by hand four times over a change to the lane map. A fix round takes the targeted lane whatever the verdict, so the script prints it wherever the list can be trusted (`plugins/grimoire/scripts/gate-lane.js`, the header's "A list is unsound" paragraph). The sentence names those two moments, so a merge the map cannot bound still takes the lane C044 gives it and never this list. A `no row:` line names a path whose tests the map does not name, so the reader adds the tests that read it. One kind is a path no row places. The other is a path a `whole` entry holds that only a folder row places, since no test holds that row complete for the path. Where a CI gate applies a whole verdict sends no whole gate to the session's machine (DZ004), so the sentence on what the verdict leaves whole holds only where none does.
- passage: **The whole gate** is the full suite. The finishing gate runs at finishing, before the plan's handoff, on the lane the lane script prints from the repository's lane map, or on a CI gate where one applies, as the parts below state. The lane script prints `lane: whole` where the map cannot bound the delta or the daily gate below has no fresh green run. A whole verdict still prints the targeted lane for a fix round or a section close, where that list can be trusted. Where no CI gate applies, the finishing gate then stays whole. Add the tests that read each path on a `no row:` line.

### C041
- key: Treat finishing's own run as the handoff gate, pay it once per plan, and take the targeted lane over every change after it; the run that ends green is the one paid, and a trunk red's fix comes in on the targeted lane.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: 9784239 2026-08-30, gate-cadence Section 6: a reader took "at finishing, before the plan's handoff" as two moments. `docs/archive/claude-kit_fewer-full-runs_spec_v1.md` section 1 added the once-per-plan and ends-green sentences, and `docs/archive/claude-kit_base-head-baseline_spec_v1.md` section 2 the trunk-red one, both 2026-10-06 on operator rulings. `docs/plans/claude-kit_gate-sized-to-delta_spec_v1.md` section 3 cut the gloss and the trunk-red pointer's lane clause, 2026-10-17. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 3 split its first passage in two on 2026-11-21, setting CH001 between them, and changed none of its words. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: 4520e999 section 2, with its fix round at ec9371b8; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: The parity test asserts this sentence on this skill; the doctrine's sentence was left as approved because it reads correctly under this gloss. The once-per-plan sentence is pinned alike on this skill and both doctrine copies. A red the trunk carries too is fixed on its own pull request, so re-running the gate after it would buy the second run the one-gate rule removed. The re-run takes a fresh report, so a fix touching a `whole` path sends it whole. Amended on 2026-11-04 by section 2 of docs/plans/claude-kit_lane-contention-key_spec_v1.md, which set C077 and C078 between the re-run sentence and the trunk-red sentence, so the passage now quotes the two runs on either side of them.
- passage: Finishing and the handoff are one moment. A plan pays one green finishing run, and every change after it takes the targeted lane over its own delta.
- passage: The one finishing gate is the run that ends green, so a red of the plan's own is fixed and the gate re-run on a fresh lane-script report.

### C044
- key: Run the whole gate on a merge only where a code file conflicted or both sides changed one, reading each side's changed files against the merge base, and take the targeted lane over one side's changed files on any other merge, the receiving branch's own or else the side merged in.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: 9784239 2026-08-30, gate-cadence Section 6: post-merge lost its lane when the unconditional pre-push gate retired, and a merge's redness sits in files neither parent changed (the 27ac5d7 baseline's stale-stamp reds after merge ee7a336 are the recorded instance). The operator narrowed it on 2026-10-01, in the operator memory record `a-disjoint-code-merge-takes-targeted-lanes-not-the-whole-gate`, and confirmed on 2026-10-05 that a budget or fixture file is not a config file under it; section 1 of `docs/archive/claude-kit_fewer-full-runs_spec_v1.md` landed both on 2026-10-06. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. The operator narrowed it to one side on 2026-11-13, in answer to ask `ask-task-mweoccor-et13-1794562293184`, and `docs/plans/claude-kit_doctrine-and-review-rule-repairs_spec_v1.md` landed that. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: Pinned on both doctrine copies and this skill. A merged tree holds code no parent ran only where a code file conflicted or both sides changed one. The code-file definition decides the lane on every merge, and it leaves out the budget and fixture files nearly every plan edits, since counting `test/size-budget.json` would send every merge to the whole gate. A test can differ on the merged tree only where it reads a file from each side, so either side's lane holds every test the merge can turn red, and every other test ran on the same bytes at its own side's gate. The finishing gate was always sized by the branch's own side. Under both sides, 21 of the 22 restacks since pull request 1155 read whole, 14 of them on a path one side alone changed (kit issue 1209).
- passage: A merge takes the whole gate only where a code file conflicted or both sides changed one. Any other merge takes the targeted lane over the files one side changed. Where the map cannot bound that delta, the side merged in serves, read with `--base` naming the receiving branch's tip before the merge. Where the map bounds neither side, the whole gate stands in for that lane. A code file is one that runs or is loaded by what runs. That covers a source file, a script, a hook, a test file, a query or schema file, and a config file a hook, script or program reads to decide what it does. Three kinds are not code files for this rule: markdown, a skill's `SKILL.md` and a probe included; plain text; and a budget or fixture file that only tests and the tool maintaining it read, as `test/size-budget.json` is.

### C045
- key: Populate the contention lane with the tests whose subject is genuinely machine-shared state, such as a machine-global tier or a real shared lock, each saying so in its own text.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:26
- provenance: 27ac5d7 2026-08-27, the testing-discipline plan's Section 4 (the memq type-lock test's subject was the machine-global tier, so a sibling's write was indistinguishable from the rival under test); line reworded at a321af3. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: The only definition of the lane's membership in the kit; the finishing pass and the qa-verifier run the lane but read its membership from here. Amended on 2026-11-04 by section 2 of docs/plans/claude-kit_lane-contention-key_spec_v1.md, which cut the parenthetical example to pay for C079 to C081 in the same bullet; this sentence states what makes a test a member, and the lane map's `contention` key lists the members (C079).
- passage: **The contention lane** holds the tests whose subject is genuinely machine-shared state, each saying so in its own text.

### C046
- key: Run the contention lane serially, beside the finishing gate or any whole gate, and at a section close whenever that delta touched machine-shared state.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:26
- provenance: 27ac5d7 2026-08-27 review Major (the lane never ran at section close, so a machine-shared change could close green with its tests skipped); schedule restated at a321af3. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: Pinned schedule on both copies, with the finishing pass and the qa-verifier pinned at their points of action.
- passage: It runs serially, beside the finishing gate or any whole gate, and at section close whenever that section's delta touched the lane's subject.

### C047
- key: Move a main-gate test that needs the box to itself into the contention lane rather than retrying the main gate until it passes.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:20
- provenance: 27ac5d7 2026-08-27, from the evening where every red was a contention flake re-run rather than moved. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The repair the lane exists for; without it the main gate is retried until green, which is the incident. Amended on 2026-11-04 by section 2 of docs/plans/claude-kit_lane-contention-key_spec_v1.md, which cut the "which is the fix" aside to pay for C079 to C081 in the same bullet; the move still reads as the repair against the retry.
- passage: A main-gate test that needs the box to itself moves here rather than the main gate being retried until it passes.
- flag: weak-reason

### C054
- key: Record a repo's lane commands in that project's memory tier when the repo first defines its lanes.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:8
- provenance: 27ac5d7 2026-08-27; the plan's Section 4 landed the kit repo's own lane commands in its project memory as the close-out's memory work. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: 627ad10 section 32
- reason: no finding. Flipped from keep at section 32's close, a respell forced by C053: C053's retirement of the read clause left "record them there" with no referent, so the record duty names the tier itself; the duty is intact and the read stays with line 8. Landed as the proposal below. Folded into line 8 on 2026-10-21 by section 4 of `docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md` as that section's trim, so the record duty and the read share C001's sentence.
- proposed: The lanes' commands are the per-repo facts named at the top: record them in that project's memory tier when a repo first defines its lanes.
- passage: Lane commands are per-repo facts, recorded in that project's memory tier when a repo first defines its lanes and read from there.

### C055
- key: Discriminate a red by following the protocol rather than by re-running the world.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:27
- provenance: 27ac5d7 2026-08-27, the plan's Approach bullet of the same words, against the evening of four full re-runs. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- reason: no finding.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The red protocol is the procedure the doctrine's red-is-a-signal bullet sends a session to, only this file holds its steps, and this sentence opens it.
- passage: A red is discriminated by protocol, not by re-running the world:
- flag: weak-reason

### C056
- key: Capture the exit code and the discriminating output from the run itself: a foreground run's exit status, or a backgrounded run's own marker and log error text.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:29
- provenance: 27ac5d7 2026-08-27; the two forms were the fix for the review Minor that the marker requirement was unexecutable for a foreground run. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: The red protocol's first rung, owned here; the wrapper prohibition and the isolation fallback that follow it are the doctrine's background-task bullet's and become a pointer.
- passage: **Capture the exit code and the discriminating output from the run itself**: a foreground run's own exit status, or a backgrounded run's marker and the error text in its own log.

### C058
- key: Where an isolation screen refuses the marker compound, use a bare redirect plus the run's own summary output.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:29
- provenance: 27ac5d7 2026-08-27, the same review Minor's isolation-screen half. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: rewrite
- landed: 627ad10 section 32
- reason: No hook performs the fallback, so it is not superseded, but the doctrine owns the isolation screen and states the fallback twice; a pointer keeps the rung from stranding a worktree-isolated reader. Lands at line 74 as "Where an isolation screen refuses the marker compound, the doctrine's background-task bullet owns the fallback." The bullet at `plugins/grimoire/skills/operating-instructions/SKILL.md` line 180 states the fallback. Amendment 2 note: "states the fallback twice" describes the doctrine before section 1 (`a2ca9e5`); at HEAD the doctrine states the fallback once, at that bullet, with its gate bullet (line 100) and its route-around bullet (line 176) pointing there.
- proposed: (via A075) Replace the sentence with a pointer at the doctrine's background-task bullet for the isolation-screen fallback.
- baseline-test: yes
- passage: Where the environment refuses the marker compound, read the run's own summary output after the notification instead.
- flag: stale

### C059
- key: Run the test solo, then its class, then a full re-run with no code change, then check the integration branch's head in a clean worktree or the recorded lane baseline.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:30
- provenance: 27ac5d7 2026-08-27; the clean-tree rung was a review Major (no rung separated a regression you caused from a pre-existing red). Section 2 of `docs/archive/claude-kit_base-head-baseline_spec_v1.md` named the integration branch's head as the clean tree on 2026-10-06, on the operator's ruling of 2026-10-06 that a plan pays one whole gate and fixes a trunk red before its handoff. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored its bold lead on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the four sentences under the lead stay cut, and the passage quotes the text as it now reads.
- verdict: rewrite
- landed: 4520e999 section 2, with its fix round at ec9371b8; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: The protocol is this skill's; the doctrine's retained clause was re-synced to four rungs at efcfa16, and the qa-verifier's "run twice" is the surface that gives way. Amendment 2 note at section 32's close: "re-synced to four rungs at efcfa16" describes the doctrine before section 1, where the four rungs sat in the doctrine's gate bullet; section 1 removed them there, and at HEAD the doctrine's red-is-a-signal bullet (line 120) points at this skill's red protocol for them, so this skill is their only carrier, which strengthens the keep and A079.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The discriminating step is the procedure the doctrine's red-is-a-signal bullet sends a session to, and only this file holds it, so its lead stands as the protocol's second step.
- passage: **Solo, then class, then a full re-run with no code change, then a clean tree.**
- flag: stale

### C061
- key: Name the red a flake or a regression, with a reason citing the discriminating output, before moving on.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:31
- provenance: 27ac5d7 2026-08-27, the protocol's closing rung. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: Owner's rung; the doctrine's "A red is a signal" bullet is the principle, and a named flake is still filed as a finding under it, so the qa-verifier does not conflict.
- passage: **Name it flake or regression, with the reason, before moving on.**

### C062
- key: Record the suite's wall clock alongside the pass/fail counts at a baseline, and name the lane the baseline ran on; read the whole gate's clock against the daily gate's last run on the same machine, else the last `lane: whole` finishing Chapter, else the last with no verdict line.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:37
- provenance: 27ac5d7 2026-08-27 (a review Major) and efcfa16 2026-08-27 (the lane name, an unscoped-baseline Critical); `docs/archive/claude-kit_base-head-baseline_spec_v1.md` section 2 added the whole gate's reading on 2026-10-06. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored its first sentence on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the second sentence stays cut, and the passage quotes the text as it now reads.
- verdict: rewrite
- landed: 627ad10 section 32; 4520e999 section 2 of `docs/archive/claude-kit_base-head-baseline_spec_v1.md`, with its fix round at ec9371b8; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: The two rules stay; the purpose clause moves here: a later run needs a figure to diff against rather than a recollection, and a lane to diff it on, because a targeted run's clock says nothing about a whole gate's. A targeted finishing gate's clock compares with no whole run, so the fallback names the last whole one.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The bold lead "Capture the clock with the baseline." states nothing a session can act on without this sentence under it.
- proposed: Drop the purpose clause; the bullet reads as the two rules.
- baseline-test: yes
- passage: Record the suite's wall clock beside the baseline's pass/fail counts, and name the lane the baseline ran on.

### C063
- key: Route wall-clock growth past a few minutes as a finding, such as a fast lane for day-to-day edits, rather than absorbing it.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:37
- provenance: 27ac5d7 2026-08-27, designed with C072 as one rule; the operator-tier record on this box (three same-tree runs at 1,913 s to 2,607 s with the quiet box slowest) is why C072 must bound it. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: 627ad10 section 32
- reason: Reads as an absolute threshold; state that the growth is first established under the contention rule, then routed. Lands at line 82 as "Growth is established under the contention rule below before it is read. Established growth past a few minutes is a finding to route, a fast lane for day-to-day edits or the whole gate at the moments that earn it, never a fact of life to absorb."
- proposed: C063 states its dependency: growth established under the contention rule, past a few minutes, is a finding to route.
- baseline-test: yes
- passage: Growth past a few minutes, net of skipped slow suites, is a finding under the contention rule below.

### C064
- key: Give every measured figure recorded in a journal-layer artifact a moment-pin.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:40
- provenance: 7ef71e3 2026-09-01, instruments-not-prose Decision 1 (operator, 2026-08-29): six expired readings leaned on in one evening after the box's hardware changed under them. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: The convention's single owning site, pinned so a restatement anywhere in the shipped kit reddens; every other surface points here.
- passage: A measured figure recorded in a journal-layer artifact carries a moment-pin

### C065
- key: Make a moment-pin state what produced the figure, when, on which machine, and under what contention.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:40
- provenance: 7ef71e3 2026-09-01; the machine field is what lets a figure be placed against an epoch. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: The pin's form, and "under what contention" is the phrase the parity sweep counts.
- passage: what produced it, when, on which machine, and under what contention.

### C068
- key: In a plan doc, put pinned figures and dated evidence only in its Chapters, its interim board entries, and its Evidence section.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:40
- provenance: 7ef71e3 2026-09-01, Decision 1's sites ("a Chapter, a board line, an evidence entry"). Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: rewrite
- landed: 627ad10 section 32
- reason: "Dated evidence ... nowhere else" over-reaches the decision and bars the "decided YYYY-MM-DD" records the doctrine requires and the archived plans carry in Decisions sections; scope it to moment-pinned measured figures. Lands at line 83 as "A plan doc sitting in curated `docs/` therefore carries moment-pinned figures at its own journal-layer sites, which are its Chapters, its interim board entries and its Evidence section, and nowhere else in it." Its closing tail left with the scoping, beyond the proposal's letter, as the sentence's own rationale: the plan doc is that carve-out because it is the effort's own journal, never because the ban is weaker inside it, and C069's sentence carries the guard.
- proposed: Scope the sentence to moment-pinned measured figures; a dated decision record is the doctrine's decision-batch rule and is untouched.
- baseline-test: yes
- passage: Within a plan doc, pinned figures sit only in its Chapters, its interim board entries and its Evidence section.

### C070
- key: Keep the deep evidence behind a figure, such as a scatter analysis or multi-run comparison, in memory or in the plan's Evidence section, and cite it from a journal line.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:40
- provenance: 7ef71e3 2026-09-01, Decision 1 ("cited from the journal line, never restated in it"); the project memory holding the suite baseline was cut to a pointer and kept the scatter analysis it is the home for. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: Part of the single owning site; removing it reopens restated evidence at every journal line.
- passage: Deep evidence behind a figure lives in memory or in that Evidence section, and a journal line cites it there.

### C071
- key: Record the box's process count and free memory, captured at the run, beside every wall-clock figure.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:41
- provenance: 27ac5d7 2026-08-27, the comparable-contention rule (the suite at 333 s quiet and 816 s beside a neighbor at one commit). Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: rewrite
- landed: 627ad10 section 32
- reason: The rule, its bound and the procedure stay; the closing consequence sentence moves here: without a comparable-contention baseline a raw cross-load reading manufactures a finding out of a busy box. Lands at line 84 with the consequence sentence gone; the line ends on C073's procedure "and the two figures show how much of any growth the load alone accounts for."
- proposed: Drop "Without that comparison a raw cross-load reading manufactures a finding out of a busy box."; keep the rule, the bound and the procedure.
- baseline-test: yes
- passage: Every wall-clock figure carries the box's process count and free memory, captured at the run.

### C072
- key: Call wall-clock growth a finding only against a baseline at comparable contention or a same-conditions trend.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:41
- provenance: 27ac5d7 2026-08-27, as C071. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: The bound that keeps C063 honest; the operator-tier scatter record shows the between-run band exceeds the effects the bars were written to detect.
- passage: Growth is a finding only against a baseline at comparable contention or a same-conditions trend.

### C074
- key: Before starting a suite, check the process list for any foreign process holding the box's memory, CPU, or the repo's binaries, whatever its engine or owner.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:42
- provenance: 27ac5d7 2026-08-27, the engine-agnostic box check, after a session followed the doctrine's enumerated list exactly and missed a live node --test gate; d2e2f37 respelled "neighbour". Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten in place by `docs/archive/grimoire_kit-follows-56-guides_spec_v1.md` section 2 on 2026-12-21, which names the doctrine bullet by its new lead.
- verdict: rewrite
- reason: The same rule at two points of action by design, with the skill's bullet pinned on its class phrases and both blind spots so a session loading either copy gets the same check.
- landed: `docs/archive/grimoire_kit-follows-56-guides_spec_v1.md` section 2
- passage: Poll as the doctrine's machine-budget bullet ("Heavy runs share the machine's suite slots, a per-machine budget and never a per-directory one") states, counting a runner or build whatever its engine, whether owned by another session or by a running engine.

### C076
- key: Treat the pre-suite poll as a sample and never a clearance, since it cannot see in-process agent fan-out or a neighbor starting after the sample.
- class: rationale-example
- source: plugins/grimoire/skills/test-gates/SKILL.md:42
- provenance: 31faeb3 2026-08-28, review-and-record Section 10, from the coordinator's measured finding (three polls over two minutes returning three pictures of one stretch of work). Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: Pinned on this bullet as the rule's boundary rather than its reason; no machinery replaces the reading and the incident recurs on every shared box.
- passage: The poll is a sample, never a clearance. It cannot see in-process agent fan-out, which spawns no engine, and it cannot see a neighbor that starts after the sample and before the suite. A clean poll is a basis for starting and never proof the box is empty.

### C077
- key: Run a finishing-gate red's files alone to green after its fix, before the gate re-runs.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: section 2 of `docs/plans/claude-kit_lane-contention-key_spec_v1.md` 2026-11-04, from kit issue 541 (2026-10-08), as that plan's `## Intent` records it. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: After a whole-gate red was fixed, the next whole run surfaced a second red the first had hidden, and a third whole run was needed. A run of the red files alone takes seconds and shows every red those files still hold, so the re-run that follows is the one that ends green. The rule sits beside the re-run sentence C041 quotes, since both govern the moment between a red and the re-run.
- passage: A fix to a finishing-gate red runs the red files alone to green before the gate re-runs.

### C078
- key: Take the targeted lane the lane map's `always` list names, plus the tests of each script that loads a changed input, at a fix round or a section close, where the delta's only whole per-path lines read `is the lane gate's own input`.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: section 2 of `docs/plans/claude-kit_lane-contention-key_spec_v1.md` 2026-11-04, from kit issue 749 (2026-10-23), where a one-line restore of the lane map went whole and the coordinator ruled the targeted lane by hand, as that plan's `## Intent` records it.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The script reads the map, the script itself and the map's pin test as whole whatever the map says, printing `<path> is the lane gate's own input` (`plugins/grimoire/scripts/gate-lane.js`, the `SELF` check), so it cannot size such a delta. The doctrine's gate bullet gives a fix round and a section close the targeted lane whatever the delta touched, so the skill names which one. The `always` list holds the map's own pin, `test/gate-lanes.test.js`. It misses the tests of another script that loads an input, as `plugins/grimoire/scripts/gate-ledger.js` loads `readMap` from `gate-lane.js`, so the lane adds them. The script does not print that lane under the own-input reason, since that plan's Out of Scope leaves the printing to plan 885's design.
- passage: A delta whose only whole per-path lines read `is the lane gate's own input` takes, at a fix round or a section close, the targeted lane the map's `always` list names, plus the tests of each script that loads a changed input. That list holds the map's own pin, the test that checks those inputs.

### C079
- key: List the contention lane's tests in the lane map's `contention` key, each a file under `test/contention/`.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:26
- provenance: section 2 of `docs/plans/claude-kit_lane-contention-key_spec_v1.md` 2026-11-04, from kit issue 398 (2026-09-11), where nothing told an empty lane from a lane nobody built; section 1 of that plan added the key and the script's refusal. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: Whether a repository's lane is empty is a fact of that repository, and a skill shipped to every repository cannot hold it, so the lane map the script already reads holds it. A test under `test/contention/` sits outside the main gate's glob `test/*.test.js`, so it never runs beside the suite it must not share the box with. The script refuses an entry outside that folder as an unreadable map.
- passage: The lane map's `contention` key lists its tests, each under `test/contention/`, outside the whole gate's glob.

### C080
- key: Carry the lane script's `contention lane:` line, its serial command, `empty` or `none named`, into the finishing brief, or state there that the repository defines no lane where none prints.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:20
- provenance: section 2 of `docs/plans/claude-kit_lane-contention-key_spec_v1.md` 2026-11-04, from kit issue 398 (2026-09-11); section 1 of that plan made `gate-lane.js report` print the line on every verdict.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The finishing brief carries the lane's command or says the repository defines none, and the qa-verifier takes the command from the brief, never from the repository (finishing-work's step 1, "brief carries the contention lane's own command, or states that this repo defines none"). A printed line lets the brief copy the lane from the instrument rather than from memory. The three forms tell a lane with members from an empty one, and an empty one from a map that never named the lane.
- passage: The lane script prints the lane's serial command, `empty` where the key names none, or `none named` where the map has no key. The finishing brief carries that line, or states that the repository defines no lane where none prints.

### C081
- key: Read the kit's own contention lane as empty.
- class: rationale-example
- source: plugins/grimoire/skills/test-gates/SKILL.md:20
- provenance: section 2 of `docs/plans/claude-kit_lane-contention-key_spec_v1.md` 2026-11-04; section 1 of that plan wrote `"contention": []` into `test/gate-lanes.json`. Reason rewritten by `docs/archive/claude-kit_suite-slots-per-machine_spec_v1.md` section 2 on 2026-11-21.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The kit has no contention member, and `test/memory-database-install.test.js` stays in the main gate. The doctrine's one-heavy-process rule and the coordinator skill's rule on holders that share a test resource guard it, as `docs/architecture.md` states beside the `test/` folder. Naming the kit's reading lets a kit session tell the empty lane from a missing one without running the script.
- passage: The kit's own map reads empty.

### X001
- key: File a red seen under overlap that passes on a solo re-run to the kaizen inbox as a note naming which suite cannot share the box with what, whatever repository the suite belongs to.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:33
- provenance: docs/plans/claude-kit_heavy-process-claim-retirement_spec_v1.md section 1 2026-09-21, Decision 5; the operator retired the heavy-process claim everywhere on 2026-09-21 after three overlap rounds of four suites produced no red that passed solo. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: 658a62e7 section 1
- reason: With the claim gone, a suite starts on a clean poll, and an overlap red is the one evidence that the retirement was wrong for some suite. The note goes to the kaizen inbox rather than project memory so the count taken on or after 2026-10-05 finds it wherever the suite lives; the second sentence says so because the kaizen bar otherwise routes a project-specific gotcha to memory.
- passage: A red seen with another suite, build or embedding pass on the box that passes on a solo re-run is contention evidence. It goes to the kaizen inbox as a note stating which suite cannot share the box with what, whatever repository the suite belongs to.

### X002
- key: Run the trunk's whole gate once a day with the slow suites admitted, skip a day whose diff holds no code file, route a red narrowed to one commit as a trunk red that day, and revert a commit with no fix draft by the next run.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:28
- provenance: `docs/plans/claude-kit_daily-trunk-gate_spec_v1.md` section 3, from stage 4 of `docs/plans/claude-kit_review-verification_program_v1.md` and its decision 5, which fixes the cadence at once a day; the revert window of one run is the architect's default while the plan's Open Questions entry awaits the operator. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text. Section 6 of that plan restored the cut text on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_daily-trunk-gate_spec_v1.md` section 3; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: The finishing gate finds a trunk red only when the next plan finishes, on that plan's clock, and it admits the slow suites only where the changeset touches persona paths. A daily run on the trunk's tip finds the red the day it lands and names the commit that turned it red. The fix goes on the base-head bullet's trunk-red route, which already says why a trunk red is never left for later, so this bullet points there rather than restating it. The revert gives the fix one run first, since a revert is a pull request a person reviews.
- reason: `docs/review-verification-program.md` states that test-gates gains the revert norm the daily run triggers, and these two sentences are the only text that states the route and the revert.
- passage: **The daily gate is the trunk's whole gate once a day, slow suites admitted, skipped where the day's delta holds no code file.** A red narrowed to one trunk commit takes the base-head bullet's trunk-red route that day. A commit with no fix draft by the next run is reverted by an architect plan, its work returning under a new plan.

### A001
- key: Rebuild before gating when a merge's diff touches the sources a local build artifact is stamped from, the kit repository's `plugins/grimoire/hooks/` among them.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: `docs/plans/claude-kit_corpus-compression_spec_v1.md` section 12, 2026-09-26: the doctrine's hook-merge sentence (the operating-instructions ledger's c1.C146), relocated on the operator's ruling of that day (batch row 16) and generalized so it holds in any repository with a stamped build artifact. The mechanism is the project memory merging-hook-edits-staleness-the-build-stamp. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text. Section 6 of that plan restored the sentence naming the kit's hook sources on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the sentence on the stale stamp stays cut, and the passage quotes the text as it now reads.
- verdict: rewrite
- landed: `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: Git merges lines while the stamp hashes bytes, so a stamp built before a merge no longer matches the merged sources, and the merge raises no conflict to say so; a gate run on the stale build reads the old artifact. The rule sits beside the merge rule (C044) and binds whichever lane that rule gives the merge, and the probe `lane-choice-after-a-merge-touching-hooks` reads it from the doctrine-plus-test-gates shape.
- reason: That probe is the one scenario pair the trial moved: without the sentence naming `plugins/grimoire/hooks/` as the kit's build sources, the reader did not know a hook is one and chose the targeted lane with no rebuild.
- passage: A merge whose delta touches the sources a local build artifact is stamped from rebuilds before it gates. In the kit repository those sources are the files under `plugins/grimoire/hooks/`, rebuilt with `build.ps1` or `build.sh`.
- ruled: move 2026-09-26

### B001
- key: Read each red of the one finishing whole gate against the integration branch's head in a clean worktree, fix a trunk red before the handoff on its own branch and pull request, and run no plan-start whole gate.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:27
- provenance: Section 2 of `docs/archive/claude-kit_base-head-baseline_spec_v1.md`, 2026-10-06, written by the ARCHITECT persona on the DEV-PLUGIN worker's question from the finishing pass of `docs/archive/claude-kit_fewer-full-runs_spec_v1.md`, on the operator's ruling of 2026-10-06 that a plan pays one whole gate and fixes a trunk red before its handoff. Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: 4520e999 section 2, with its fix round at ec9371b8 and section 3's at a7122a73; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: A baseline splits the reds a plan caused from the reds it inherited, and the exact answer is to run the red file on the trunk the branch merged, which is on disk at the moment it is needed. A plan-start whole gate costs a second full run and reads a trunk the branch has moved past, and a stored failure list is stale once a peer merges. The re-run costs nothing on a green gate. A trunk red left to the inbox stays red for every later plan, so the plan that finds it fixes it. The merge taking that fix in takes the targeted lane over the fix's files on the operator's ruling of 2026-10-06, the merge rule's one exception, since the fix's own pull request has just run them.
- passage: **The whole gate's baseline is the base head.** No plan runs the whole gate at its start to record a baseline. The finishing gate runs once, after the plan's branch has taken in the integration branch. Where the gate reds any test file, add one worktree under the repository's `.kit/` scratch path at the integration branch's commit that merge took in, built first where the repository's tests read a build output. Run each red file there alone with the repository's own test command, then remove the worktree. Each base-head result rides the Chapter's `Gate:` line beside the gate's own counts, as `base head <sha>: <file> <pass>/<fail>`. A file red on the branch alone is the plan's, fixed on the plan's branch. A file red on both sides is the trunk's. The red protocol below still names it flake or regression, and then the session fixes it before the handoff, on a branch cut from the trunk with a pull request of its own. A red whose fix is a design of its own becomes a spec instead. The handoff waits on that pull request or that spec. A trunk red never goes to the kaizen inbox or the backlog, since a red left for later stays red for every plan after this one.

### AE001
- key: Record a defect that reached the trunk or a live run past a green gate in the repository's escaped-defect set, in the plan that fixes it: an entry where an offline check now sees it, and otherwise the reason none can.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:27
- provenance: docs/plans/claude-kit_escaped-defect-fixtures_spec_v1.md section 4 2026-10-21, stage 8 of the review-verification program (docs/review-verification-program.md), carrying its frame: "A fixture set of defects that passed the gate and reached the trunk or a live run, starting with the loader's spread refusal and the hung suite's exit 0, which any plan changing a reviewer charter or a static check runs against". Moved to this ledger from the testing-discipline ledger by section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` on 2026-10-27, when its sentence moved unchanged from `testing-discipline` to `test-gates`.
- verdict: keep
- reason: A defect that escaped a green gate is the evidence of what the gate could not see, and an entry that runs the check now seeing it keeps a later change to that check from silencing it with every gate green. The plan that fixes the defect holds its facts, so that plan writes the entry. The sentence names no path, since each repository holds its own set, and it founds the set where none exists so the first escape is not lost to a missing directory. An escape no offline check can see is still recorded, so the next reader knows it was weighed. It sits beside the trunk-red route because that route fixes an escape and this sentence keeps it fixed.
- passage: A defect that reached the trunk or a live run past a green gate is recorded in the repository's escaped-defect set by the plan that fixes it, founding the set where the repository has none, as an entry where an offline check now sees it and otherwise with the reason none can.

### AG021
- key: Read which tests a change earns and keeps from the testing-discipline skill.
- class: pointer
- source: plugins/grimoire/skills/test-gates/SKILL.md:8
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: The plan split authoring from gating, as its Approach bullet "Two skills replace one" records, so a reader here at an authoring moment needs the one path to the owner.
- passage: Which tests a change earns and keeps lives in `skills/testing-discipline/SKILL.md` under the kit plugin root.

### AG022
- key: Map a repository's tests by run cost onto one ladder, as a per-repo fact held as `layers` in the committed lane map where there is one, with each rung's count and measured clock, or `cost: unmeasured`; the map sizes no lane.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:12
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the plan's finishing pass corrected the draft's "memory fact" and "what the lane map below reads when bounding a delta" to the as-built lane script, which holds the layers in the lane map and sizes no lane by them, the contradiction section 4 routed to that pass. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text.
- verdict: rewrite
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1 and finishing pass; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5
- reason: The plan's Approach makes the layer map the lane map with a run-cost column. An allocation by layer on a Tests: line needs each layer's cost to be read rather than guessed, and a rung with no run reads unmeasured so no figure is invented for it.
- passage: A repository's tests are mapped by what they cost to run, and the map is a per-repository fact beside the lane commands.

### AG023
- key: Run the mutation audit as a lane under a prune plan or a reviewer's flag, never as a gate.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:23
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: 25 min 10 s for the default run and 14 min 40 s with `disable-bail`, over 2,240 production lines on 2 cores
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: A run over one small library took a quarter hour or more, so the audit cannot sit on a gate a section pays at every close. The plan's Approach names it a lane that never gates.
- passage: The audit lane is the mutation run below.
- passage: It runs on the scope stated below, and never as a gate.

### AG024
- key: Carry the five slowest test files and the fixture time on the Chapter's Gate: line.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:38
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the full run of a sibling .NET repository on the operator's machine recorded under that plan's Evidence: 578 s summed test time against 687 s wall, with 64 classes building a database in a fixture the runner charges to no test. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text. Section 6 of that plan restored the sentence under the bold lead on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: The summed test time fell short of the wall clock by the fixture cost, which the runner's per-test log never shows, so the figure has to be measured by a timer the project owns. The slowest files are where that cost concentrates: the top 5 of 622 classes carried 40% of summed time.
- reason: The bold lead states nothing a session can act on without the sentence under it, which names the files and the figures the gate line carries, and the testing-discipline skill points at this bullet for the gate line's clock.
- passage: The gate line names the slowest files and the fixture time.
- passage: Beside the clock, the Chapter's `Gate:` line carries the five slowest test files by summed test time and the time spent in fixtures before any test ran, each with its figure.

### AG025
- key: Carry tests added, tests retired and the test-line ratio on the Gate: line, reported and enforced by nothing.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:39
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records. Rewritten by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut, which removed the units both readers did not rank above the line, the examples they marked and the uneven terms they listed; the passage quotes the kept text. Section 6 of that plan restored the sentence under the bold lead on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 5; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: The plan's Goal is a Chapter whose gate line lets the operator see whether the suite is getting better. Its Intent refused a blocking hook on the ratio, since an enforced figure is gamed, so the figures are read against the allocation rather than checked by a hook.
- reason: The bold lead states nothing a session can act on without the sentence under it, which names the three figures the test ledger carries.
- passage: The gate line carries the section's test ledger.
- passage: Tests added, tests retired, and test lines over production lines for the section's delta, counting only code files as the whole-gate bullet defines them.

### AG026
- key: Read a mutation run's per-test kill sets rather than its score.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:52
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: a score of 75.22% on both runs while the count of tests credited with no kill moved from 26 to 15
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: The score did not move between the two pilot runs while what it said about individual tests did, so the kill sets are the reading and the score is not.
- passage: A mutation run measures what a test detects, and it is the only instrument that does.
- passage: The score is the share killed, and the score is not the useful part.

### AG027
- key: Run every audit with the tool's bail-at-first-failure off, and read no kill set from a run with it on.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:54
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: under the default 26 tests were credited with no kill and with `disable-bail` 15, and one hand-applied mutant at `InnovationHistory.cs:60` failed four of five tests the default run had credited with none. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: Bail stops a mutant at its first failing tests, so a later test is never credited and looks useless. Retiring tests on that data retires tests that work.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: The run credits every failing test, or its per-test data is wrong in a known direction.
- passage: Stryker's `disable-bail` and its equivalents in other tools are on for every audit, and a kill set from a run without it is not read.

### AG028
- key: Scope a mutation run to one folder or one section's changed lines.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:56
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: 14 min 40 s for 2,240 production lines on 2 cores with fast tests. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: The run's cost is the mutant count times the covering tests' clock, so a folder of fast tests takes a quarter hour and one whose tests build a database takes far longer. Scoping keeps a run inside a working session.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: The run is scoped, because its cost is the mutant count times the covering tests' clock.
- passage: The audit runs over one folder under a prune plan, or over one section's changed lines with the tests that section added when a reviewer flags it, with the tool's incremental mode where it has one.

### AG029
- key: Read the audit's three lists as questions, never verdicts.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:58
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: eight kill-nothing tests covered zero mutants and two pinned a pure operator's refusal to mutate its input. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: Tests the pilot's lists would have retired pinned defects the mutator cannot produce, so a list entry starts a reading and never ends one.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: The audit produces three lists, and each list is a question, never a verdict.

### AG030
- key: Ask of a test that kills no mutant whether the mutator can produce its defect, and open and read it where the mutator reaches.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:60
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: A record's shape and an enum's membership yield no mutant at all, so an empty kill set there says nothing about the test, while an empty kill set where the mutator reaches is the symptom AG013 in the testing-discipline ledger names.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: A test that kills no mutant asks whether the defect it names is one the mutator can produce.
- passage: A test that kills nothing where the mutator reaches is opened and read.

### AG031
- key: Ask of a test whose kill set another's contains whether it pins its own contract or localizes the red, and rule it under the duplicate class.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:61
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: 39 of 114 named tests have a kill set strictly inside another's. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: rewrite
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1; `docs/archive/claude-kit_cold-read-cut_spec_v1.md` section 6
- reason: A contained kill set is the duplicate symptom, and AG012 in the testing-discipline ledger keeps a fast test that localizes the red, so the list asks both questions and leaves the ruling to the class's owner.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: A test whose kill set another test's contains asks whether it pins a contract the other does not name, and whether its red localizes a defect the other's red only reports.

### AG032
- key: Strengthen a test whose named rule's boundary survives under its coverage rather than retire it.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:62
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence: `Speciate_AutoAdjustsThreshold_ToTargetSpeciesCount` asserted `BeGreaterThan(0.1)` while the rule's comparisons at `Speciator.cs:178` and `:182` survived under 17 and 18 covering tests. Retired by section 5 of `docs/archive/claude-kit_cold-read-cut_spec_v1.md` on 2026-12-08, the cold-read trial's cut. Section 6 of that plan restored it on 2026-12-08, on the architect seat's review in record DEV-GRIMOIRE-0163adec-4594-4f13-ab76-70515bf0189b-6, with the trial's term repairs and no example; the passage quotes the text as it now reads.
- verdict: keep
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: The test was named for the rule and pinned it too loosely to see a broken boundary, so the defect is in the assertion, and retiring the test would remove the one place the rule is named.
- reason: cut by the cold-read trial; not ranked above the line by both readers
- reason: The testing-discipline skill sends a session to the mutation audit, and only this file holds its steps.
- passage: A survivor on a line a section changed asks whether the section's tests check the behavior they are named for.
- passage: A test named for a rule whose boundary comparison survives under its coverage has an assertion too loose to see the rule, and the repair is to strengthen it, not retire it.

### AG033
- key: Read a fixture family with identical kill sets under testing-discipline's shared-setup rule.
- class: pointer
- source: plugins/grimoire/skills/test-gates/SKILL.md:58
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records; the mutation pilot on a sibling .NET repository (Neat library, Stryker.NET 5.0.0) recorded under that plan's Evidence
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: The identical-kill-set rule is an authoring rule and lives with Shared Setup (AG019 in the testing-discipline ledger), so the audit points there rather than restating it.
- passage: A family of tests on one fixture with identical kill sets is read under testing-discipline's shared-setup rule.

### AG034
- key: Run the mutation audit over the existing suite before the authoring rules land.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:60
- provenance: section 1 of `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` 2026-10-27, landing the draft written in that plan's design session of 2026-10-27 with the operator present, as its Intent records
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: `docs/plans/claude-kit_test-budget-and-gates_spec_v1.md` section 1
- reason: A session copies the shape of the files it joins, so a suite still full of the old pattern teaches it to every new test, whatever the skill says.
- passage: A prune plan runs the audit before the doctrine lands, or the suite keeps teaching the old pattern.
- passage: A session copies the shape it sees in the files it joins, so the retire pass over the existing suite is what makes the authoring rules take.

### AK001
- key: Bound a mutation tool's run by its own per-mutant timeout, and run a hand-rolled mutation under testing-discipline's hang-limit rule.
- class: pointer
- source: plugins/grimoire/skills/test-gates/SKILL.md:50
- provenance: `docs/plans/claude-kit_test-hang-limit_spec_v1.md` section 1 2026-10-30, from the incident that plan's `## Intent` records: on 2026-10-29 a both-ways probe with no bound grew a test host to 21.1 GB on a 16 GB guest and took the machine down.
- verdict: retire
- reason: cut by the cold-read trial; not ranked above the line by both readers
- landed: `docs/plans/claude-kit_test-hang-limit_spec_v1.md` section 1
- reason: A mutant is a deliberate defect, and a deliberate defect can be a program that never halts. A mutation tool's run carries its own per-mutant timeout, as that plan's Approach states, so it needs nothing more, and the `test-hang-gate` guard passes the tool's own command. A hand-rolled mutation has no such timer, so the sentence routes it to the owner of the hang-limit rule (AK001 in the testing-discipline ledger) rather than restating it.
- passage: A tool run is bounded by the tool's own per-mutant timeout, and a hand-rolled mutation run takes testing-discipline's hang-limit rule.

### CH001
- key: Size a change made after the finishing gate with the lane script's `report --base HEAD`, run before the change's commit.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:19
- provenance: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 3 2026-11-21, from kit issue 1480, where the worker on pull request 1473's finishing pass called the lane script's `classify()` by hand for four changes made after the gate.
- verdict: keep
- landed: `docs/archive/claude-kit_follow-up-start-early-restack_spec_v1.md` section 3
- reason: C041 gives a change after the finishing gate the targeted lane over its own delta, and no text named how the lane script is asked for that delta. The script's `report` diffs the merge base of HEAD and `--base` against the working tree and adds the untracked files (`plugins/grimoire/scripts/gate-lane.js`, the `report` verb), so `--base HEAD` before the commit lists every uncommitted path, which is that change alone where the tree holds no other uncommitted work. A `--files` option was refused under that plan's `## Intent`, since the existing base already lists one uncommitted change.
- passage: The lane script sizes such a change with `report --base HEAD` before its commit, since that report lists every uncommitted path.

### CX001
- key: Record a finished daily run green where every failure sits in a test file that passed alone, naming each one, and record red under `repeat_flake` a name that passes only alone in this run and in two or more of the nine gated runs before it, which takes the trunk-red route.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:28
- provenance: `docs/archive/grimoire_load-reds-settled-alone_spec_v1.md` section 3 2026-12-11, from kit issues 1597, 1598, 1599, 1600, 1607, 1654 and 1658, each a gate that went red on a test that passed alone. Section 2 of that plan built the reading into `tools/trunk-gate/run.mjs`, whose header comment states it.
- verdict: keep
- landed: `docs/archive/grimoire_load-reds-settled-alone_spec_v1.md` section 3
- reason: A file that fails in the gate and passes alone at the same commit is not a red a lane would have met, so it no longer turns the record red and makes every plan that day take a whole gate. That plan's `## Intent` records the cost: a red on five of the seven days the gate ran from 2026-12-03 to 2026-12-11, and six of nine failing-file verdicts since October reading "passed alone". The count keeps a real fault that shows only under load from hiding behind the excuse, so nothing passes only alone a third time in ten gated runs without a seat reading it. The repeat goes on the trunk-red route X002 already names, so this sentence points there rather than restating it.
- passage: A finished run whose every failure sits in a test file that passed alone records green and names each one. A name that passes only alone in this run and in two or more of the nine gated runs before it records red under `repeat_flake`, which takes the trunk-red route.

### CX002
- key: Count a persona suite on a `personas-suites: load-only` line in a lane's or gate's output as passed, carry the line on the Chapter's `Gate:` line, and add no worktree for it.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:32
- provenance: `docs/archive/grimoire_load-reds-settled-alone_spec_v1.md` section 3 2026-12-11. Section 1 of that plan built the run alone into `test/personas-offline.test.js`, on the operator's yes of 2026-12-11 to ask `ask-plan-mxjfvtgn-je8o-1797021046664`, recorded under that plan's `## Intent` rulings.
- verdict: keep
- landed: `docs/archive/grimoire_load-reds-settled-alone_spec_v1.md` section 3
- reason: The persona runner prints the line only for a suite whose first run failed and whose run alone, after the pack ended, passed, so the red protocol's solo rung has already run. A session that does not know this still adds the base-head worktree B001 describes for a suite the runner settled. The `Gate:` line is where a load-only suite in a plan's own gate is captured and filed, which is what the doctrine's red-is-a-signal bullet asks of a flake, and the daily record's `load_only` list, written by `tools/trunk-gate/run.mjs`, is where it is counted. The sentence sits before the protocol's steps because it settles a red before the first step is needed. B001's worktree rule needs no edit, since it names a file the gate reds and a load-only suite no longer reds it.
- passage: A `personas-suites: load-only` line in a lane's or gate's output is the persona runner's own run alone: that suite counts as passed, the line rides the Chapter's `Gate:` line, and no worktree is added for it.

### DE001
- key: Where a project's rule bars the machine's host name from its files, name the machine in a moment-pin by an alias whose host name sits in the body of the project memory record named `machine-alias-` and the alias in lowercase with hyphens for spaces, and read such a pin as whole.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:45
- provenance: `docs/archive/grimoire_machine-alias-and-seeded-rows_spec_v1.md` section 1 2026-12-12, from kit issues 1716 and 1710.
- verdict: keep
- landed: e18d86f13 section 1
- reason: C065 makes the machine part of the pin because the configuration epoch is recorded per host name. Kit issue 1716 asks for a pin form that keeps a barred host name out of committed files, and kit issue 1710 reports a client repository whose host name matches a name that project's leak check registers as a secret, so a session that followed the pin's form wrote a barred value into a committed Chapter, and a reviewer reading the form rated its absence a finding. The alias keeps the committed text free of the barred value, the memory record keeps the epoch reachable for the expiry rule, its name carries the alias so a reader holding only the pin fetches it by name and no record name repeats the barred value, and the last sentence tells both reviewer charters, which read the pin's form from this bullet, that such a pin is no missing machine.
- passage: Where a rule of the project bars the machine's host name from its files, the pin names the machine by an alias, plain words that hold no part of the barred value. One project memory record, named `machine-alias-` followed by the alias in lowercase with hyphens for spaces, holds in its body the host name the alias stands for: the session that first writes the alias writes that record with `memq put`, and a reader of the pin reads the host name there. A pin that names its machine by such an alias is whole.

### DR001
- key: Split a slow suite into independent parts started together with every test still run, run parts that share a test resource or write a common file one after another, narrow a split whose part reds beside its siblings and passes alone, count the parts of one run as one load that shares the slot where the run holds one, read each part's own exit code, and name the parts on the `Gate:` line.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:48
- provenance: `docs/archive/grimoire_kit-follows-56-guides_spec_v1.md` section 2 2026-12-21, on the operator's words of 2026-12-21 quoted in that plan's `## Intent`: "We tested and upped to THREE heavy slots at one time.  And I very much prefer breaking up and minimizing to only the affected tests when performing work."
- verdict: keep
- landed: `docs/archive/grimoire_kit-follows-56-guides_spec_v1.md` section 2
- reason: The slot figure was measured with whole gates as they run, and the kit's own gate already runs its persona suites several at a time inside one slot (`test/personas-offline.test.js`), so a split adds no holder. Parts that share a resource break each other whatever memory is free, by the coordinator bullet's definition of a test resource (CG006 under the coordinator ledger). That definition reads two runs in two worktrees, and leaves out what lies inside a run's own worktree. The parts of one run share that worktree, so the bullet adds a common file. No count of parts is fixed, since no measurement supports one: a part that reds beside its siblings and passes alone is the reading that says the split is too wide. One wrapper's exit code can hide a part's red, so each part's own code is read.
- passage: **Split a slow suite into independent parts.** Start the parts together, and every test of the suite still runs. Two parts are independent where they share no test resource, as the coordinator skill's machine-resource bullet defines one, and write no common file. Parts that share either run one after another. A split never overloads the machine or makes a result less reliable. Where a part reds beside its siblings and passes alone, the split is too wide: start fewer parts at once and run it again. The parts of one run are one load: where the run holds a slot, its parts share that one slot and take none each. Read each part's verdict from that part's own exit code. The run is green only where every part is. The Chapter's `Gate:` line names the parts.

### DZ001
- key: Read a CI gate as the row of `docs/verification.md` whose Instrument cell reads `CI gate`, whose cells name the check on whose red the host refuses the merge, the command that reads its result for a commit, the command that lists a red run's failed tests, the command that starts a run for a commit, the green and red readings, the usual time and the local lane.
- class: mechanic
- source: plugins/grimoire/skills/test-gates/SKILL.md:20
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that some hosts start no run on a draft pull request.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: That document is where a repository names each of its lanes by an Instrument cell, and a row there is tracked, reviewed in a pull request and written by someone who knows which check runs the whole suite. A session in another repository knows neither the host's commands nor the suite's time, so the cells carry what each later part reads. A red the host lets through would gate nothing, so the check is one that stops the merge. The start command is there because finishing-work opens the pull request as a draft, and a host that starts no run on one would send every such plan to the local whole gate.
- passage: **The CI gate row.** A CI gate is a row of the repository's `docs/verification.md` whose Instrument cell reads `CI gate`. Its command cell names the CI check that runs the repository's whole suite on every pull request, and three commands: one reads that check's result for a commit, one lists the tests a red run failed, and one starts a run of the check for a commit. The host refuses a merge on that check's red. Its pass and failure cells say how green and red read. Its cost cell gives the run's usual time and names one other row as the local lane.

### DZ002
- key: Read the CI gate row from origin's copy of the integration branch, never from the plan's own branch, and take the finishing gate as a repository with no row does where the plan's delta, or a base branch other than the trunk, changes the row or a file that sets what the named check runs.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:21
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that a stacked plan's parent can edit the workflow. The same round put prose in place of the full command line, since this file says nothing in it is a command to run.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: A plan that could write or change the row could pick its own gate. So could one that narrows what the named check runs, since a host can run a pull request's check from the pull request's own copy of the workflow. The integration branch's copy is outside the plan's own delta. On a stacked pull request that branch can be another plan's, and the stacked plan's check then runs with whatever that plan changed, so such a change counts as the plan's own. A plan that meets either pays the local gate once.
- passage: **Which copy of the row counts.** Fetch, then read the row with `git show` from origin's copy of the integration branch, never from the plan's own branch. A plan whose delta touches the row, or a file that sets what the named check runs, such as its workflow, takes the finishing gate as a repository with no row does. Where the pull request's base is not the trunk, a change that base makes to either, against the trunk, counts as the plan's own.

### DZ003
- key: Apply a CI gate only where the row exists and the plan is delivered through a pull request by finishing-work's Branch-and-PR ending, one its step 7 opens later and a Commit-and-Push plan on a feature branch under a launch text reserve included, and count the check's run on the commit at the pull request's head. Give every other plan the lanes of a repository with no row, one that loses its CI gate or whose unreadable run a whole gate replaced included, and run at step 7 the finishing gate a plan that lost its CI gate still owes, where no whole gate has run green since step 1.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:22
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the final prose review found that the doctrine's "the plan has a pull request" had no definition.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The check runs on pull requests, so a plan with none has no such run. Only the Branch-and-PR ending reads the check: a Commit-and-Push plan that keeps its own ending merges a draft with no read, and a Review-Only plan's work is not committed, so the head does not hold it. The clause on step 7 is there because step 1 picks its lane before step 7 opens a pull request that is not open yet, and a reader of the bare condition would run the whole gate locally on a plan about to have one. The run is tied to the head because the head is what the approval lands. Step 1 skips the whole gate on the word that CI runs it, so a later fix that edits the check's workflow would leave no whole run at all. After a stand-in no CI read follows, so a merge the map cannot bound has only the whole gate to read it, and the row's local lane is not enough. A whole gate before step 1 never read the edits the steps after it make, and a red one clears nothing, so neither excuses the gate. The doctrine's words are the operator's and short, so this part says which pull request they mean. A launch text reserve turns a Commit-and-Push plan on a feature branch into a Branch-and-PR plan at finishing-work's step 6 (BJ016 in its ledger), which is after step 1 picks its lane, so the part names that plan from step 1.
- passage: **When a CI gate applies.** It applies on two conditions. The row exists in the copy that counts. The plan has a pull request, which in the doctrine and here means one delivered by finishing-work's Branch-and-PR ending, including one its step 7 opens later. A Commit-and-Push plan on a feature branch under a launch text reserve ends that way, as finishing-work's step 6 states, so a CI gate can apply to it from step 1. The finishing gate is then the check's run on the commit at the pull request's head. Any other plan takes every lane as a repository with no row does: any other Commit-and-Push plan or a Review-Only plan, even with its draft open, a plan whose pull request cannot be opened, and a plan from the moment its delta takes the CI gate away or a whole gate stands in for a run that cannot be read. One that loses its CI gate after finishing-work's step 1, with no green whole gate since, runs its finishing gate at step 7, on a fresh lane-script report.

### DZ004
- key: Where a CI gate applies, run on the session's machine the lane script's printed targeted-lane commands or else the row's local lane, a documents-only change included, with the contention lane, and no whole gate as the finishing gate; keep the whole gate for a merge that conflicted in a code file or changed one on both sides, and give any other merge its targeted lane or the row's local lane.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:23
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: its lead and one sentence reworded to the doctrine's words, the rule unchanged.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The local run finds a red the change causes in minutes, before the push. A repository with no lane map gets `lane: whole (no map)` and no list, so the row names the lane. The sentences name the targeted-lane commands because the script can print the contention lane's command and withhold those. A documents-only change still runs it, since a lane that a reader may skip on judgment is skipped. The contention lane keeps its place beside the finishing gate (C046). The merge rule's whole gate (C044) stays, because it gates code no parent ran and is not the finishing gate. Its stand-in for a merge the map cannot bound does not: with no map every merge is unbounded, so each take-in of the trunk would run the whole suite CI runs again at the head.
- passage: **What runs on the session's machine.** No whole gate runs as the finishing gate, whatever the lane script's verdict. At finishing-work's step 1, run the targeted-lane commands the lane script prints, under either verdict. Where it prints no targeted-lane command, run the local lane the row names, even where the change is documents alone. That run is the targeted lane the doctrine says runs first. The contention lane, where the repository defines one, runs beside it. A merge where a code file conflicted or both sides changed one still takes the whole gate. Any other merge takes its targeted lane above, or the row's local lane where the map bounds neither side.

### DZ005
- key: Read the check for the head commit after the last commit is on the remote branch, count no other commit's result, and read again after any later push. On a red, run each red file alone at the branch's head first. One that passes there takes one more run of the check, and the red protocol only where that run is red again. One that is red there takes the base-head bullet's worktree run. Hold the ending until the head reads green, and park step 7 on a red that became a spec.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:24
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the key says the red protocol is owed only where the one more run is red again, and the passage points at finishing-work's step 7 for the review a code fix owes (DZ005 in that ledger). DZ007 to DZ010 hold the sentences set between its passages. Fix round 4 of that pass, 2026-12-24, cut the start command from the last passage, since the row's part names it (DZ001). The finishing pass's close pass, 2026-12-24, added the sentence on a run that executed no test.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: A push after the read moves the head, so an earlier green covers a commit nobody hands off. The base-head bullet's worktree run (B001) compares two runs on one machine. A test that fails only in CI passes in both places here, so with no run at the branch's head first the plan would be blamed for it. One more run of the check on the same commit clears a flake with no empty push. A runner can exit green when its filter matches no test, and that green says nothing of the red. The host refuses a merge on a red, so a trunk red has to land its fix and be taken in, and a red that became a spec has no end inside this pass.
- passage: **How the run is read.** After the last commit is on the remote branch, read the check's result for the head commit with the row's command.
- passage: A result for any other commit is no result, so a push after a green read owes a new read.
- passage: Green at the head is the plan's one green finishing run, and the ending waits for it. On a red, list the failed tests with the row's command.
- passage: Run each red file alone at the branch's head on the session's machine. A run that executed no test is no pass. A file that passes there takes one more run of the check on the same commit. One red again takes the red protocol before any fix. Only a file red on the session's machine takes the base-head bullet's worktree run, which says whether it is the plan's or the trunk's. Fix the plan's on the branch, under the review finishing-work's step 7 states, or take the trunk's fix in once it has landed, then push and read the check again. A red that became a spec parks finishing-work's step 7 on that spec.

### DZ006
- key: Run the whole gate on the session's machine, with the reason in the Chapter, in the five cases where the CI run cannot be read and in no other, the no-run case counted from the session's own last start on the commit being read, and count it as the plan's one green finishing run.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:25
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1 2026-12-24, on the operator's ruling of 2026-12-23 quoted in that plan's `## Intent` and on its `## Goal`, after kit issue 1861. Amended by that section's fix round 1, 2026-12-24. Amended by that plan's finishing pass, fix round 1, 2026-12-24, on its `## Standing Brief Amendments`: the 15 minutes also count from a start the session asked for. Amended by that plan's finishing pass, fix round 2, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that the start and the 15 minutes could fall due together, so the 15 minutes count from that start alone. Amended by that plan's finishing pass, fix round 3, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that a start on an older commit ended the wait on a new one. Fix round 4 of that pass, 2026-12-24, named DZ010 in the reason.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: No plan hands off on a suite that has not passed whole. The list is closed, because an open one lets a slow or red run be read as unreadable. The time bounds end a wait on a run that never comes. A pending or not yet listed check is a result, and the two no-run cases share one wait, because the host lists no check in the first moments after a push and a bare case would order the whole gate at once. It counts from the last start the session asked for on the commit being read and from nothing else, because DZ007 has the session ask for one there before this case can fall due. If a start on an older commit counted, a push made more than 15 minutes after it would order the whole gate at once, before the new commit had its own five minutes and start. The one more run of a red is such a start. It begins long after the commit, so a count from the commit would read it as never started at once. The red itself then counts as no run (DZ010). A start command that fails counts too, or a session whose command is broken would have no moment to count from. The last sentence is what lets such a plan finish: with the check still unreadable at every later commit, a rule asking for a new read after each push would order a new whole gate each time. One failed test with no usable name is enough for the last case, because a red file nobody can run alone is a red nobody has read.
- passage: **When the run cannot be read.** Run the whole gate on the session's machine, and say why in the Chapter, in each of these cases and no other: the row's command gives no result for the commit, where a pending or not yet listed check is a result; the host lists no such check, or shows no run started, 15 minutes after the last start the session asked for on that commit, even one whose command failed; a run is still going after twice the row's usual time, counted from its start; a finished run reads neither green nor red, such as cancelled or skipped; or a red run's failed tests cannot all be listed. That whole gate, once green, is the plan's one green finishing run.

### DZ007
- key: Start a run of the check with the row's command where the host lists no such check, or shows no run started, five minutes after the later of the commit reaching the remote and the pull request opening, unless the session already asked for one on that commit.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:24
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1, the finishing pass's fix round 1, 2026-12-24, on that plan's `## Standing Brief Amendments`: the final adversarial review found that some hosts start no run on a draft pull request. Amended by that plan's finishing pass, fix round 2, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that nothing said when the host is taken to start no run. Amended by that plan's finishing pass, fix round 4, 2026-12-24, on its `## Standing Brief Amendments`: a red whose re-run is asked for counts as no run (DZ010), which would have made this start due again.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: Step 7 of finishing-work opens the pull request as a draft and waits for a green check before the ready. On a host that runs the check only on a ready pull request the two wait on each other, and every plan there would end at the local whole gate. The wait keeps the session from starting a second run beside one the host is about to start. It counts from the pull request's opening too, since a check that runs on pull requests cannot start before it. The five minutes is a chosen figure, not a measured one. A check not yet listed is named beside a run not started, because the case in DZ006 names both and is counted from this start. A second start would begin that count again, so a commit the session has asked on takes none here.
- passage: Where the host lists no such check, or shows no run started, five minutes after the commit reached the remote or the pull request opened, whichever is later, start one with the row's command, unless the session already asked for one on that commit.

### DZ008
- key: After a push to a pull request already ready, read the check at the new head before arming or landing it, by the session that pushed.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:24
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1, the finishing pass's fix round 1, 2026-12-24, on that plan's `## Standing Brief Amendments`: the final adversarial review found that a merge pushed onto a ready pull request is read by nobody.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The pass that marked the pull request ready has ended, so its read covers an older commit and no later step reads the new one. The session that pushes is the one that knows the head moved. Step 7's stacked-child walk is one such push (DZ006 in the finishing-work ledger).
- passage: A push to a pull request already ready owes one too, by the session that pushes, before it arms or lands that pull request.

### DZ009
- key: Count a listed test only where its name is a tracked test file's path, or where a fixed-string search of the tracked test files for its class or title finds the file or files that define it. Leave its arguments out, search for the longest part of a title free of quotes and backslashes, keep listed text off the command line, run the path, or the class read from the matched file where the runner takes no path, as a single-quoted literal, match neither where it holds a quote character or opens with a dash, and count a test with no match as one that cannot be listed.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:24
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1, the finishing pass's fix round 1, 2026-12-24, on that plan's `## Standing Brief Amendments`: the security review found that names from a CI log reach a shell. Amended by that plan's finishing pass, fix round 2, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review and the security review found that a listed name that is no path fails the match. Amended by that plan's finishing pass, fix round 3, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that a quote anywhere in a listed name refused it, and the security review that the text searched for reached a shell. Amended by that plan's finishing pass, fix round 4, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review and the security review found that a runner that selects by class had no rule.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The names come from a CI run's log, which the code under test can write to. A runner such as `dotnet test` lists a class and a method and no path, so a match on paths alone would send every red there to the local whole gate. The search finds the file such a name comes from, and a class split over several files finds each of them. A runner prints arguments in a form the file need not hold. The searched text has matched nothing yet, so it stays off the command line, where a shell could run it. A quote or a dash in it is then harmless, and a title with an apostrophe is not refused. Source code can escape that quote, as `the plan\'s handoff` does, so the printed title is not in the file and its longest part without a quote is. A backslash is escaped in source the same way. The path does reach a command line. Its quotes are single, since a shell expands `$(...)` and a backtick inside double ones. A quote character in the path would end the literal, and PowerShell ends one on a typographic single quote too. A command reads a word that opens with a dash as an option whatever quotes it. So a path of either shape is refused. A runner such as `dotnet test` selects by class, so a class reaches the command line there under the same rule. It is read from the matched file, since the log chose the listed one. A test with no match goes to the fall back (DZ006), so it is never dropped in silence.
- passage: A listed test counts only where its name is a tracked test file's path, or where a fixed-string search of those files for its class or title, arguments left out, finds the file or files that define it. For a title holding a quote character or a backslash, search for its longest part without one. Match with a search tool or a pattern file, so no listed text reaches a command line. Write the path you run as a single-quoted literal. Where the runner takes a class and no path, read the class from the matched file, never the listing, and write it the same way. Either one holding a quote character, a typographic one included, or opening with a dash is no match. A test with no match counts as one that cannot be listed.

### DZ010
- key: Where a commit has more than one run of the check, read the newest, and count a red and any older run as no run once the session asks for one more run of that red.
- class: rule
- source: plugins/grimoire/skills/test-gates/SKILL.md:24
- provenance: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1, the finishing pass's fix round 3, 2026-12-24, on that plan's `## Standing Brief Amendments`: the amendment that settles the final adversarial review's finding on a start on an older commit (DZ006) also says which run of one commit counts. Amended by that plan's finishing pass, fix round 4, 2026-12-24, on its `## Standing Brief Amendments`: the final adversarial review found that the newest run is the old red until the new one is listed.
- verdict: keep
- landed: `docs/archive/grimoire_ci-run-is-finishing-gate_spec_v1.md` section 1
- reason: The one more run of a red (DZ005) leaves the old red listed. A start after five minutes (DZ007) can stand beside a run the host held in a queue. A session could otherwise read the old red again, or pick whichever run is green. Until the host lists the new run the old red is still the newest, so it counts as no run from the moment the session asks. A re-run that never starts then meets the no-run case (DZ006). An older run goes with the red, or it would become the newest, and a green one would clear the head.
- passage: Of several runs on one commit, the newest counts. Once the session asks for one more run of a red, that red and any older run count as no run.
