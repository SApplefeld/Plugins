# Rationale ledger: consult

This file is the rationale ledger for the documents the `consult` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/consult/SKILL.md

This document is the kit's escalation instrument: it tells a session how to convene one fresh-context judge, the `consultant` agent, to rule on a single question the session cannot settle on its own. It owns the moments where a session is stuck mid-execution and must decide whether and how to escalate: a second failed attempt at the same problem, a BLOCKED that turns on a decision, a systematic-debugging dead end, a hard-to-reverse or load-bearing decision the spec does not cover, and the design stop, which the floor carries as its own shape while executing-work's step 4 convenes its seat. It also owns the shape of the consult brief, the model and dispatch route for the consultant, the adjudication of the returned ruling, and the choice between the consult and its siblings (design-council, cold, the diff reviewers). Load class: `named-trigger` - the frontmatter says to use it mid-execution at the trigger floor and when the operator asks for a consult or a second opinion on a problem, so it is loaded before convening a consult rather than at session or plan start.

Extracted at `6bc07fb`: whole document (`skills.consult.SKILL.md`). Re-extracted at `d9540ad` over the hunks the Section 5 merge changed (`R` entries below). Re-extracted at `4b2e64c` over the hunks the Section 8 merge changed (`S` entries below). Redrafted on 2026-09-26 by section 9 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `3ba47390` with its fix round at `5288cfb5`, so every live entry's `passage:` line quotes the text at `5288cfb5` and the `flag:` lines record that pass's flags. Amended by `docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md` section 4 on 2026-10-19, which moved the operator's-gap test to the doctrine's intake bullet: C017 rewritten to the pointer that replaced its first sentence. Amended by `docs/plans/claude-kit_judge-brief-carries-what_spec_v1.md` section 2 on 2026-11-10, which added trigger (e)'s reverse sentence (`BA` entry below). Amended by `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2 on 2026-11-11, which names the Reviewer Dispatch template's agent type by the Agent tool's field, `subagent_type`: C030 rewritten to its passage as it now reads, and C028's reason reworded. Amended by `docs/archive/claude-kit_fable-underused-on-billed-sandboxes_spec_v1.md` section 2 on the operator's ruling of 2026-11-22, which moved executing-work's tier-escalation ladder to three failed review rounds in a row: R010 and R013 rewritten to their passages as they now read. Amended by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1 on the operator's ruling of 2026-11-22 that Fable "reads the failures and writes the direction, and Opus writes the fix": R010 rewritten to trigger (a)'s lead as it now reads, R013 retired, and CJ001 added under the plan's letter CJ for the ladder that convenes this consult at the third failed round in a row for every dispatched section. Amended by `docs/archive/claude-kit_fifth-round-takes-a-consult_spec_v1.md` section 2 on 2026-12-08, on the operator's ruling of 2026-12-07 that a consult answers the fifth review round: S004 rewritten to trigger (b)'s sentence that a design stop's ruling stands in for no consult, and S005 rewritten to trigger (a)'s pointer at executing-work's review-round backstop, which convenes this consult too, its `source:` line re-pointed to line 14. Each sentence sits inside its bullet's line, so no line of the source moved. Amended by `docs/archive/grimoire_judges-get-settled-facts_spec_v1.md` section 1 on 2026-12-23, from kit issue 1770: DV001 and DV002 added under the plan's letter DV for the held-finding judge's ask in trigger (b) and the pointer at its one exception. No entry was rewritten, since the sentences around the new ones read as they did. The sentences sit inside the bullet's line, so no line of the source moved.

### C001
- key: Convene a consult when you hit the trigger floor mid-execution or when the operator asks for a consult or second opinion on a problem.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 1d9c467 2026-08-15, the consult plan (docs/archive/claude-kit_consult_spec_v1.md) built after the sapplefeld-ai-os run where the in-context advisor confirmed a wrong framing; d6cd30d 2026-08-15 narrowed the description's trigger (b) to a BLOCKED that turns on a decision.
- verdict: retire
- superseded-by: R001, R003
- reason: The instruction survives verbatim at HEAD line 3, which 9f1ed1b rewrote (merged at d9540ad) to name the design stop; it continues as R003 with R001, and this id retires as the pre-merge duplicate. The passage itself is kept: the description is the harness's match surface and each enumerated trigger is a match term.

### C002
- key: Decide whether to consult by checking the trigger floor, never by how stuck the session feels.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 1d9c467 2026-08-15, the plan's trigger philosophy: stuck sessions feel almost done, so the triggers are a counted floor.
- verdict: retire
- superseded-by: R004
- reason: Survives verbatim at HEAD line 3 as R004 after the 9f1ed1b merge; this id retires as the pre-merge duplicate and the passage stands.

### C003
- key: Do not use the consult to review a diff; send diffs to the adversarial and blind reviewers instead.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 1d9c467 2026-08-15, the plan's sibling discriminator set (consult, design-council, cold, the reviewers).
- verdict: retire
- superseded-by: R005
- reason: Survives verbatim at HEAD line 3 as part of R005 after the 9f1ed1b merge; this id retires as the pre-merge duplicate and the passage stands.

### C004
- key: Do not use the consult for design-time divergence; use design-council instead.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 1d9c467 2026-08-15, the plan's sibling discriminator set.
- verdict: retire
- superseded-by: R005
- reason: Survives verbatim at HEAD line 3 as part of R005 after the 9f1ed1b merge; this id retires as the pre-merge duplicate and the passage stands.

### C005
- key: Dispatch exactly one read-only fresh judge, the `consultant` agent, on one question, without giving it this session's transcript.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 1d9c467 2026-08-15, the consult plan; the read-only half is enforced by plugins/grimoire/hooks/readonly-agent-guard.js, which governs `consultant` by name.
- verdict: retire
- superseded-by: R006
- reason: 9f1ed1b rewrote line 8 (merged at d9540ad) so the consultant is the seat at every floor shape but the design stop, whose judge executing-work step 4 names; the instruction survives at HEAD line 8 with that carve-out as R006, and this id retires as the pre-merge duplicate.

### C006
- key: Require the consultant to issue a ruling, test the querent's framing rather than ratify it, and end implementable.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 1d9c467 2026-08-15, the plan's mandate ("rule, don't survey; end implementable; every stated instinct is flagged to be tested"), which is what made the incident's fresh-context ruling work.
- verdict: retire
- superseded-by: R008
- reason: Survives verbatim at HEAD line 8 as R008 after the 9f1ed1b merge; this id retires as the pre-merge duplicate. The within-document duplicate of its test-not-ratify clause at line 28 (C024) is the copy that leaves.

### C007
- key: Treat the consultant's blindness to the transcript as the source of its value, since the framing reaches it as text it can test rather than as its own reasoning.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 1d9c467 2026-08-15, the plan's "Why the consult exists": the in-context advisor, sharing the transcript, confirmed the wrong framing in the 2026-08-15 incident.
- verdict: retire
- superseded-by: R007
- reason: Survives verbatim at HEAD line 8 as R007 after the 9f1ed1b merge; this id retires as the pre-merge duplicate. The rationale itself is kept in the document (see R007): withholding the transcript is an omission whose value is invisible from the act, and no hook reads brief contents.

### C008
- key: Use the consult as the kit's only escalation instrument, since the kit provides no in-context advisor.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: d6cd30d 2026-08-15 retired the advisor experiment as superseded (unmeasurable: server-side tool, no local record); 1d9c467 wrote the sentence as present-tense fact per the plan.
- verdict: retire
- superseded-by: R009
- reason: Survives verbatim at HEAD line 8 as R009 after the 9f1ed1b merge; this id retires as the pre-merge duplicate. The sentence is kept in the document (see R009) because the advisor is a live harness setting the kit never edits, so a session can meet it enabled.

### C009
- key: Treat the triggers as a counted floor a re-reader can recognize, because stuck sessions feel almost done rather than stuck.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:12
- provenance: 1d9c467 2026-08-15, the plan's trigger philosophy paragraph.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Without this sentence the floor's bullets read as symptoms to recognize in oneself, which is the under-firing the floor exists to defeat; the 2026-09-08 kaizen note (now a `migrated` kaizen issue) records a section that owed the consult at the second round and got it at the sixth, so the class is still live and no machinery counts the floor.
- passage: Stuck sessions feel almost done, not stuck, so the triggers are a counted floor a re-reader can recognize.

### C010
- key: Convene a consult on a second failed attempt at the same problem, whatever its shape.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: 1d9c467 2026-08-15 installed trigger (a); fb5d4fe 2026-09-07 added the review seesaw shape (review-loop-exit plan); 9f1ed1b 2026-09-09 added the design stop shape.
- verdict: retire
- superseded-by: R010
- reason: Survives at HEAD line 14 with five shapes as R010 after the 9f1ed1b merge; this id retires as the pre-merge duplicate and the passage stands.

### C011
- key: Where executing-work's tier-escalation ladder already owns the moment, follow that ladder instead of consulting.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: 1d9c467 2026-08-15, a review fix: trigger (a) as drafted conflicted with the tier-escalation ladder and was made to defer to it.
- verdict: retire
- superseded-by: R013, R014
- reason: Survives verbatim at HEAD line 14 as R013 after the 9f1ed1b merge, now bounded by R014 so it does not reach the design stop; this id retires as the pre-merge duplicate.

### C012
- key: Convene a consult on any BLOCKED that turns on a decision, before escalating.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, trigger (b), narrowed in the same commit's review fix from "any BLOCKED" after it mandated a consult before credential and destructive BLOCKEDs.
- verdict: retire
- superseded-by: S001
- reason: The gate it states is the operator's own preference, cost or risk-appetite call (class operator-decision), not loop upkeep; executing-work line 51 restates it for the BLOCKED path and names this skill as the owner of the mechanics. Both readers' compressions were the same length as the passage. Superseded at `4b2e64c` by S001 (the Section 8 merge; the verdict before it was keep).

### C013
- key: After the consult, send the operator only the preference, cost, or risk-appetite fork that survives, with the ruling attached.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, the plan's trigger (b) sentence.
- verdict: retire
- superseded-by: S002
- reason: At the trigger the routing promise is what makes "consult first" a filter rather than a delay before an inevitable escalation; C039 is the same routing at adjudication and both were kept apart deliberately. The gate is operator-decision class and stays. Superseded at `4b2e64c` by S002 (the Section 8 merge; the verdict before it was keep).

### C014
- key: Send an external dependency only the operator can satisfy, and a destructive action awaiting their yes, straight to the operator without a consult.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, the review fix that exempted the two shapes after the pre-BLOCKED rule proved over-broad.
- verdict: retire
- superseded-by: S003
- reason: Class blast-radius: the destructive arm is the doctrine's stop-for-a-yes on an irreversible act, and the dependency arm waits on something only the operator can supply. A gate on an irreversible act stays. Superseded at `4b2e64c` by S003 (the Section 8 merge; the verdict before it was keep).

### C015
- key: Convene a consult at a systematic-debugging dead end, before the stop-and-report.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:16
- provenance: 1d9c467 2026-08-15, trigger (c), wired from the systematic-debugging skill's side in the same commit.
- verdict: keep
- reason: The skill fixes the moment inside the debugging procedure; the consultant charter's description names the trigger only as its own match surface, which cannot point at the skill.
- passage: **(c) A systematic-debugging dead end**, before the stop-and-report.

### C016
- key: Convene a consult on a hard-to-reverse or load-bearing decision the spec does not cover, where you would otherwise be guessing.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:17
- provenance: 1d9c467 2026-08-15, trigger (d), the general license.
- verdict: keep
- reason: The skill carries the guessing bound the charter's description compresses to "weighty"; owner keeps the whole.
- passage: **(d) The general license:** a hard-to-reverse or load-bearing decision the spec does not cover, where you would otherwise be guessing.

### C017
- key: Read which spec gaps are the operator's from the doctrine's intake bullet, and rule on a gap yourself where it turns on facts about the system.
- class: pointer
- source: plugins/grimoire/skills/consult/SKILL.md:19
- provenance: 1d9c467 2026-08-15, the plan's preference-versus-facts discriminator (decided 2026-08-15). Rewritten by docs/plans/claude-kit_altitude-and-autonomy_spec_v1.md section 4 2026-10-19, which moved the test to the doctrine's intake bullet (its H004).
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The test binds every session at intake, not only the consultant and a stuck session, so its one statement moved to the always-loaded bullet and this sentence points there by the bullet's lead. The facts clause stays, since it is what the consultant may rule on, and the mixed-question sentence after it still bounds what reaches the operator.
- passage: Whether a spec gap is the operator's is the test in the doctrine's intake bullet, opening "Enumerate the gaps at intake". Where it turns on facts about the system, it is rulable.

### C018
- key: Rule a mixed question first, so only the small real fork reaches the operator rather than the whole tangle.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:19
- provenance: 1d9c467 2026-08-15, the same discriminator paragraph.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Narrows the operator gate rather than creating one; what survives is still the operator's fork (operator-decision). Two seats apply it, so both surfaces carry it.
- passage: A mixed question is ruled first, so only the small real fork reaches the operator.

### C019
- key: State the decision plainly in the brief.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:25
- provenance: 1d9c467 2026-08-15, the plan's brief template.
- verdict: keep
- reason: Compose versus receive: the skill tells the session what to write, the charter tells the agent what to expect, and neither reader loads the other's surface.
- passage: The decision, stated plainly.

### C020
- key: Return NEEDS_CONTEXT, not a survey, for a consult that arrives without a decision to rule on.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:25
- provenance: 1d9c467 2026-08-15, the plan's brief template; the plan-reviewer's kindred rule (ead49db 2026-09-08) was modelled on it.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Two charters, two dispatches, two missing inputs; the consult's copy is the session-side statement of what a decision-less brief buys.
- passage: A brief without one gets NEEDS_CONTEXT back, not a survey.

### C021
- key: Put the evidence in the brief: for a review-failure consult the rounds' surviving findings, for a debugging consult the hypothesis history.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:26
- provenance: 1d9c467 2026-08-15, the plan's brief template; fb5d4fe 2026-09-07 trimmed the wording under the size ratchet.
- verdict: keep
- reason: Compose versus receive; the per-kind evidence is the session's to assemble and the charter says only "the evidence".
- passage: The evidence: a review-failure consult's surviving findings, or a debugging consult's hypothesis history.

### C022
- key: Name in the brief the repo paths worth reading.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:27
- provenance: 1d9c467 2026-08-15, the plan's brief template.
- verdict: keep
- reason: Compose versus receive, as C019.
- passage: The repo paths worth reading.

### C023
- key: State the querent's current lean in the brief and label it explicitly as an instinct to test.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:28
- provenance: 1d9c467 2026-08-15, the plan's brief template; the label is what the incident's ruling turned on.
- verdict: rewrite
- landed: 433c23d section 39
- reason: Compose versus receive; the label is the session's act and the charter's expectation. The trailing clause on this bullet is C024 and leaves. Flipped to rewrite at section 39's close by C024's retire, which took the bullet's trailing clause: the bullet now closes on a period after "an instinct to test".
- proposed: The querent's current lean, explicitly labeled as an instinct to test.
- passage: The querent's current lean, explicitly labeled as an instinct to test.

### C024
- key: Have the consultant check the querent's lean rather than ratify it.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:28
- provenance: 1d9c467 2026-08-15, the same plan sentence that produced line 8's mandate.
- verdict: retire
- landed: 433c23d section 39
- reason: A within-document duplicate: line 8 states the test-not-ratify mandate for the session and the charter's Test the framing bullet states it for the agent, and the lean bullet's own label ("an instinct to test") already carries the meaning. Safe because both owners keep the rule whole; the edit ends the bullet at the label and is flagged for baseline-testing. Retired at section 39's close: the bullet at line 28 ends "explicitly labeled as an instinct to test." and the checks-never-ratifies clause is gone; C023's entry records the bullet as landed.
- proposed: Same edit as A015: the lean bullet ends at "explicitly labeled as an instinct to test".
- proposed: Same edit as A015.
- baseline-test: yes

### C025
- key: State in the brief what an implementable answer would look like.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:29
- provenance: 1d9c467 2026-08-15, the plan's brief template.
- verdict: keep
- reason: Compose versus receive, as C019.
- passage: What an implementable answer would look like.

### C026
- key: Write bulky evidence to the gitignored `.kit/` scratch path and reference it in the brief by path, never pasted inline.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:31
- provenance: 1d9c467 2026-08-15, the plan's brief template.
- verdict: retire
- reason: row 517 (Bulky evidence to scratch path), merged. The owner text is executing-work's "**Hand bulky inputs over as files,** not pasted inline" (`plugins/grimoire/skills/executing-work/SKILL.md` line 462) and the doctrine's `.kit/` scratch rule.
- passage: Bulky evidence goes to the gitignored `.kit/` scratch path and rides in the brief as a path, never inline.

### C027
- key: Treat writing the brief as part of the mechanism, not overhead, since the briefing cost forces the problem outside the session's own reasoning loop.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:33
- provenance: 1d9c467 2026-08-15, the plan's discriminator against the advisor ("zero briefing cost" versus "the briefing cost is the mechanism"); the advisor was retired in d6cd30d.
- verdict: retire
- landed: 433c23d section 39
- reason: The contrast it drew lost its second term when the advisor left the kit, and the five brief fields plus the NEEDS_CONTEXT return are obeyable without it. The why is this: a brief written for a reader with no transcript forces the session to state the problem outside its own loop, which is where a wrong premise becomes visible. Retired at section 39's close: the paragraph and the blank line after it are gone, so the `## The model rule` heading follows the design-stop sentence pair with one blank line between.
- proposed: Delete the line "Writing the brief is itself part of the mechanism..." from the brief section; the rationale lives in this ledger under C027.
- baseline-test: yes

### C028
- key: Dispatch the consult as a plain Agent-tool call to `consultant` with the fable model override, at dispatch table row "Fable consultant".
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:37
- provenance: 1d9c467 2026-08-15, the plan's static Fable-at-high rule (decided 2026-08-15); 42599a6 2026-08-24 reworded only the unavailability clause; test/dispatch-table.test.js's effort map pins the charter's effort.
- verdict: keep
- reason: The consult skill owns the model rule under the ownership map. The row is a plain Agent-tool dispatch because the charter's frontmatter effort is already the row's, so the call passes no effort, where the plan reviewer's row passes its own on the call. The two skills take one route, so their dispatches do not conflict.
- passage: The consultant runs at dispatch table row "Fable consultant", a plain Agent-tool dispatch with the fable model override, after executing-work's capacity reading.

### C029
- key: Where the fable tier is unavailable, or executing-work's capacity reading returned `-> downgrade`, dispatch at dispatch table row "Consultant stand-in" instead.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:37
- provenance: 1d9c467 2026-08-15, the operator's ruling that the cost hold dies and Opus at `max` is the standing stand-in; 42599a6 2026-08-24 aligned the condition to finishing-work's gate-level fact, pinned by test/doctrine-parity.test.js line 3769; docs/plans/claude-kit_capacity-gate_spec_v1.md section 4 2026-09-24 added the measured downgrade as a separate condition.
- verdict: keep
- reason: The contention with brainstorming's wait rule is two intentional semantics: memory `design-work-waits-for-its-specced-top-tier` (operator, 2026-08-18) draws the line at design and planning work, which waits. A gate-shaped mid-execution seat substitutes instead, at dispatch table row "Consultant stand-in". The condition's wording is pinned: any edit must keep "the stand-in is dispatch table row \"Consultant stand-in\"" and "could not be run at the fable tier".
- passage: Where this consult could not be run at the fable tier in this environment, per finishing-work's unavailability rule, or where that reading returned `-> downgrade`, the stand-in is dispatch table row "Consultant stand-in",

### C030
- key: Fill executing-work's Reviewer Dispatch template naming all three fields explicitly: `subagent_type` as `grimoire:consultant`, `model`, and `effort`.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:37
- provenance: 1d9c467 2026-08-15, the plan's model rule; d6cd30d 2026-08-15 made executing-work's template name `grimoire:consultant`; rewritten by `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2 2026-11-11, which names the agent type by the Agent tool's field, as the template does.
- verdict: rewrite
- landed: 433c23d section 39
- landed: `docs/plans/claude-kit_agent-effort-reference-corrected_spec_v1.md` section 2
- reason: Executing-work owns the Reviewer Dispatch template and its three required fields, so the enumeration here is a partial copy the ownership map calls a defect; the consult-specific value (`subagent_type` `grimoire:consultant`) rides with the pointer, under the field name the template gives. Safe because the template already marks all three REQUIRED and the pointer remains; flagged for baseline-testing. Landed at line 37 (section 39's close) under the field's earlier name, `agentType`, the consult-specific value riding on a pointer, with C031's sentence, the Fable-at-high default, the unavailability clause and the standing-dispatch sentence word for word.
- passage: filling executing-work's Reviewer Dispatch template with `subagent_type` `grimoire:consultant`.

### C031
- key: Read executing-work's Reviewer Dispatch template for why each dispatch field is required; a consult dispatch only fills it in.
- class: pointer
- source: plugins/grimoire/skills/consult/SKILL.md:37
- provenance: 1d9c467 2026-08-15, the plan's model rule.
- verdict: retire
- reason: row 519 (Fable high with Opus fallback), shrink. Executing-work's Reviewer Dispatch template carries why each field is required, and C030's landed pointer still names the template.
- passage: and that template owns why each field is required.

### C032
- key: Convene a consult at the triggers autonomously, with no per-plan and no per-session ask.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:37
- provenance: d6cd30d 2026-08-15: both reviewers found the fallback route citing an authorization that excluded it; the doctrine's covered class was widened first and this sentence was added to point at it.
- verdict: retire
- reason: row 519 (Fable high with Opus fallback), shrink, standing-dispatch restatement. The doctrine's "**Dispatch is requested standing...**" bullet carries the act: "so is a consult at the consult skill's triggers, with no per-session ask" (`home/grimoire-doctrine.md` line 169).
- passage: The doctrine's standing-dispatch bullet covers both routes, so a consult at the triggers needs no per-plan or per-session ask.

### C033
- key: Keep the consult's model choice static; never pick a tier dynamically at dispatch time.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:39
- provenance: 1d9c467 2026-08-15, "Why static Fable-at-high, never dynamic (decided 2026-08-15)".
- verdict: retire
- landed: 433c23d section 39
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A rule with no machinery behind it (nothing stops a session choosing a lower tier for a consult) whose incident class recurs whenever a stuck session judges its own question simple. Flipped to rewrite at section 39's close by C034's retire, which took the colon clause: the opening clause now stands as the whole sentence, closing on a period.
- proposed: The model choice is static, never dynamic.
- passage: The model choice is static, never set by how hard the question looks.

### C034
- key: Treat any rule asking the stuck session to pick a tier as failing exactly when needed, since the consult fires when the session's judgment is compromised.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:39
- provenance: 1d9c467 2026-08-15, the same decision paragraph.
- verdict: retire
- landed: 433c23d section 39
- reason: C033 states the rule in the same sentence's opening clause and is obeyable without the reason. The why is this: the consult fires at the moment the session's judgment is compromised, so a rule that asks that session to choose a tier correctly fails precisely when it is needed. Retired at section 39's close: the colon clause is gone from line 39, and C033's sentence closes on a period, which C033's entry records.
- proposed: Cut the sentence after "The model choice is static, never dynamic"; the why lives in this ledger under C034.
- baseline-test: yes

### C035
- key: Give the consultant the compensation notch because it is gate-shaped: a shallow ruling gets adopted and steers the section with nothing downstream re-asking.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:39
- provenance: 1d9c467 2026-08-15, a review fix that recast the notch rule on gate-shaped versus plan-following ground in executing-work step 4 so it covers the consultant.
- verdict: retire
- landed: 433c23d section 39
- reason: The ground is executing-work's (line 402) and this sentence is a copy applied to one seat; C028 names the tier outright. The why is this: the consultant is gate-shaped, so an under-powered ruling is adopted silently with nothing downstream re-asking the question, which is what the top tier compensates for. Retired at section 39's close: the gate-shaped sentence is gone from line 39, C028 still naming the tier at line 37.
- proposed: Delete the sentence "And the consultant is gate-shaped, which is why it earns the compensation notch..."; the why lives in this ledger under C035 and in executing-work step 4.
- baseline-test: yes

### C036
- key: Have the consultant return a RULING with its EVIDENCE and CONFIDENCE, plus an OPERATOR FORK when one survives.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:43
- provenance: 1d9c467 2026-08-15, the plan's adjudication section and the charter's output contract.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The charter owns the output contract; this one sentence names the sections the session must adjudicate, without which C037 to C039 cannot be stated. The OPERATOR FORK carries an operator-decision gate that stays.
- passage: The consultant returns a RULING with its EVIDENCE and CONFIDENCE, plus an OPERATOR FORK when one survives.

### C037
- key: Treat the ruling as a hypothesis and check it against the real code before acting on it.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:43
- provenance: 1d9c467 2026-08-15; the incident was a ruling adopted on a wrong premise.
- verdict: keep
- reason: The consult skill owns how a ruling is adjudicated (executing-work line 473 says so by name), so this is the doctrine's hypothesis rule applied at the owned moment rather than a copy; the charter's version binds the consultant's own evidence.
- passage: Check the ruling against the real code,

### C038
- key: Adopt what holds, and record in the Chapter both the ruling and what was discarded and why.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:43
- provenance: 1d9c467 2026-08-15, the plan's adjudication section.
- verdict: keep
- reason: The Chapter destination is consult-specific and executing-work's Chapter template (Review Findings, Metrics) reads what this tells the session to record.
- passage: adopt what holds, and record in the Chapter both the ruling and what was discarded and why.

### C039
- key: When the ruling leaves a genuine preference fork, send that fork to the operator as the BLOCKED with the ruling attached.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:43
- provenance: 1d9c467 2026-08-15, the plan's trigger (b) routing stated at adjudication.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The routing act at the moment it happens; operator-decision class, guarding the operator's call. C013 is its anticipation at the trigger and both were kept apart deliberately.
- passage: A surviving preference fork goes to the operator as the BLOCKED, with the ruling attached.

### C040
- key: Use the consult when you need the frame checked by fresh context in a single seat, convenable mid-execution.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:47
- provenance: 1d9c467 2026-08-15, the plan's discriminator set, born of the incident where the right instrument was not found mid-execution.
- verdict: retire
- reason: row 522 (Consult versus sibling instruments), merged. The frontmatter carries it, and so does executing-work line 452: "Use the consult for a question whose framing may be wrong".
- passage: **The consult** checks the frame: fresh context, a single seat, convenable mid-execution.

### C041
- key: Use design-council instead for multi-lens divergence at design time with the operator present to adjudicate.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:48
- provenance: 1d9c467 2026-08-15, the plan's discriminator set.
- verdict: retire
- reason: row 522 (Consult versus sibling instruments), merged into the frontmatter's R005: "not design-time divergence (design-council)".
- passage: **design-council** is multi-lens divergence at design time, with the operator present to adjudicate.

### C042
- key: Use cold instead when the operator's own preference contaminates the framing and fresh judgment is needed.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:49
- provenance: 1d9c467 2026-08-15, the plan's discriminator set.
- verdict: retire
- landed: c57e40a section 3
- reason: The cold skill is gone from the tree, so the pointer has no target; the sibling list stands on its three remaining members, C040, C041 and C043.

### C043
- key: Use the reviewers instead when the subject is a diff rather than a question.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:50
- provenance: 1d9c467 2026-08-15, the plan's discriminator set.
- verdict: retire
- reason: row 522 (Consult versus sibling instruments), merged. R005 in the frontmatter carries it: "Not a diff review (the adversarial and blind reviewers)". So does executing-work line 452: "the reviewers for a diff".
- passage: **The reviewers** judge diffs, not questions.

### R001
- key: Convene one fresh-context judge to rule on a question this session cannot settle.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 9f1ed1b 2026-09-09, section 3 of the review-loop provenance plan (docs/plans/claude-kit_review-loop-provenance_spec_v1.md), merged at d9540ad; the sentence itself dates from 1d9c467 2026-08-15.
- verdict: keep
- reason: The HEAD form of C001's opening clause; the description is the harness's match surface and this is its lead term.
- passage: Convenes one fresh-context judge to rule on a question this session cannot settle:

### R002
- key: Use the `consultant` agent for every shape the trigger floor sends to a consult except the design stop.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 9f1ed1b 2026-09-09, the design stop: a judge that must never receive the querent's lean, so its seat is the scope adjudicator or the live Expert seat rather than the consultant.
- verdict: keep
- reason: The seat carve-out stated on the match surface so a session at a design stop does not dispatch the consultant with a lean the judge must not see; executing-work step 4 owns the design stop and this is the pointer-sized statement.
- passage: the consultant agent at every floor shape but the design stop, whose judge executing-work convenes.

### R003
- key: Convene a consult mid-execution at any trigger-floor shape this skill takes, and when the operator asks for a consult or a second opinion.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the instruction is 1d9c467 2026-08-15, the consult plan's trigger philosophy.
- verdict: keep
- reason: The HEAD form of C001; the four enumerated triggers are the match terms the harness keys on, and d6cd30d records that the description is the trigger surface.
- passage: Use when, mid-execution, the session reaches a second failed attempt at the same problem, any BLOCKED that turns on a decision, a debugging dead end or a weighty decision the spec does not cover, and when the operator asks to 'get a consult on X' or wants a 'second opinion on this problem'.

### R004
- key: Decide whether to consult by checking the trigger floor, never by whether the session feels stuck.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the instruction is 1d9c467 2026-08-15, the trigger philosophy.
- verdict: keep
- reason: The HEAD form of C002; the load decision itself, placed where the session decides whether to load, and the 2026-09-08 kaizen note shows the under-firing class is still live.
- passage: The session that needs this feels almost done rather than stuck, so check the floor, not the feeling.

### R005
- key: Do not use a consult to review a diff or to run design-time divergence; those go to the reviewers and to design-council.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:3
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the exclusions are 1d9c467 2026-08-15, the discriminator set.
- verdict: keep
- reason: The HEAD form of C003 and C004; exclusions on the match surface, with the body's sibling lines as the pointers at the owners.
- passage: Not a diff review (the adversarial and blind reviewers) and not design-time divergence (design-council).

### R006
- key: Dispatch one read-only fresh judge on one question, the `consultant` agent at every consult shape but the design stop.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 9f1ed1b 2026-09-09 added the design-stop carve-out; the rule is 1d9c467 2026-08-15, with the read-only half enforced by plugins/grimoire/hooks/readonly-agent-guard.js.
- verdict: keep
- reason: The HEAD form of C005 with the carve-out executing-work step 4 owns; the no-transcript half has no machinery behind it and is what the blindness rationale (R007) keeps obeyed.
- passage: One read-only fresh judge, the `consultant`, rules on one question the session could not settle.

### R007
- key: Keep the judge blind to this session's transcript, because a framing that arrives as text can be tested rather than merely extended.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the rationale is 1d9c467 2026-08-15, "Why the consult exists": the advisor confirmed the wrong framing because it shared the transcript.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The HEAD form of C007. Withholding the transcript is an omission whose value is invisible from the act, no hook reads brief contents, and the incident (a shared-context judge ratifying a wrong frame) recurs the first time a session pastes its reasoning in.
- passage: It never sees this session's transcript, so it can test the framing rather than extend it.

### R008
- key: Have the consult rule rather than survey, test the querent's framing rather than ratify it, and end implementable.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the mandate is 1d9c467 2026-08-15.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The HEAD form of C006; the session-side statement of the mandate the charter owns, one sentence, which the session adjudicating a return needs on its own surface.
- passage: It rules rather than surveys, tests the querent's framing rather than ratifying it, and ends implementable.

### R009
- key: Escalate through the consult; do not reach for an in-context advisor, as the kit provides none.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:8
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the sentence is 1d9c467 with the advisor retired in d6cd30d 2026-08-15.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The HEAD form of C008; the advisor is a live harness setting the kit never edits, so the sentence is what fixes the escalation route for a session that meets it enabled.
- passage: The kit has no in-context advisor, and the consult is its escalation instrument.

### R010
- key: Convene a consult on a second failed attempt at the same problem, whatever the attempt's shape, a review seesaw's second reversal included.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: 9f1ed1b 2026-09-09 added the design stop shape; 1d9c467 installed the trigger and fb5d4fe 2026-09-07 the seesaw shape. goal-fit section 3 2026-09-19 moved the design stop out of this bullet into its own bullet (e), so the shapes this key reaches are the implementation round, the debugging hypothesis, the review round and the seesaw. docs/plans/claude-kit_fold-admits-owed-surfaces_spec_v1.md section 1 2026-11-04 added the rule-text floor. Amended in place by `docs/archive/claude-kit_fable-underused-on-billed-sandboxes_spec_v1.md` section 2 on the operator's ruling of 2026-11-22, which moved executing-work's ladder to three failed review rounds in a row: the review round is now counted by the ladder alone, and the rule-text floor fires at the third failed round in a row. Amended in place by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1 on the operator's ruling of 2026-11-22, which cut the rule-text floor once the ladder convenes this consult for every dispatched section (CJ001).
- verdict: rewrite
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1
- reason: The HEAD form of C010; the skill owns the shapes and the charter's description names the trigger only as its own match surface. A failed review round is counted by executing-work's ladder instead (CJ001), so the lead's "second" reaches every other shape and the review seesaw. No rule-text floor is needed, since the ladder brings every dispatched section here at its third failed round in a row.
- proposed: **(a) A second failed attempt at the same problem**, whatever its shape, a review seesaw's second reversal of one passage's fix included.
- passage: **(a) A second failed attempt at the same problem**, whatever its shape, a review seesaw's second reversal of one passage's fix included.

### R011
- key: Carry the design stop as its own floor bullet, and let executing-work's step 4 convene the judge it names instead of the `consultant`.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:18
- provenance: 9f1ed1b 2026-09-09, the design stop, added so a re-reader counting second-attempt shapes finds it. goal-fit section 3 2026-09-19 moved it out of bullet (a) into its own bullet (e), the stop no longer being a second failed attempt but a question put before the first one.
- verdict: retire
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The one shape on the floor whose seat is not the consultant; stated here because a session counting the floor would otherwise dispatch the consultant with the lean that judge must never receive. Executing-work step 4 owns the stop and this is the pointer.
- passage: Executing-work's step 4 convenes its judge, never the `consultant`, because that judge must never receive the querent's lean.

### R012
- key: Expect the design stop not to be the only shape routing elsewhere, since the repeating-class Critical branch goes to the tier ladder.
- class: rationale-example
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: 9f1ed1b 2026-09-09, the design stop paragraph.
- verdict: retire
- landed: 433c23d section 39
- reason: R011 is obeyable without it and executing-work step 4 owns the design stop whole. The why is this: the design stop is listed on the floor, not only in executing-work, because a re-reader counting second-attempt shapes has to find it, and it is not the only shape that routes away from the consultant, the repeating-class Critical branch going to the tier ladder. Retired at section 39's close: the sentence is gone from line 14 and its neighbours are joined with one space, the sentence before it still ending "because that judge must never receive the querent's lean."
- proposed: Delete "It is not alone in routing elsewhere, the repeating-class Critical branch below going to the tier ladder, and it is listed here because a re-reader counting the second-attempt shapes has to find it." from line 14.
- baseline-test: yes

### R013
- key: Where executing-work's tier-escalation ladder owns the moment, follow the ladder rather than convening a consult.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: 9f1ed1b 2026-09-09 rewrote the line; the deferral is the 1d9c467 review fix that resolved trigger (a)'s conflict with the ladder. Amended in place by `docs/archive/claude-kit_fable-underused-on-billed-sandboxes_spec_v1.md` section 2 on the operator's ruling of 2026-11-22, which moved the ladder to three failed review rounds in a row and handed it every failed review round. Retired by `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1 on the operator's ruling of 2026-11-22.
- verdict: retire
- superseded-by: CJ001
- reason: The ladder no longer owns the moment in this consult's place: it convenes this consult at the third failed round in a row (CJ001).
- passage: A failed review round is counted by executing-work's tier-escalation ladder instead, which acts at the third in a row.

### R014
- key: Fire the design stop beside the tier ladder rather than deferring to it.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:18
- provenance: 9f1ed1b 2026-09-09; executing-work states the same from the owner's side (the ladder keys on Criticals, the stop on the add-decision). goal-fit section 3 2026-09-19 re-keyed the stop and moved this bound onto bullet (e) with it.
- verdict: retire
- reason: row 514 (Design stop routing), merged. Executing-work step 4 carries it at line 363: "It fires on that line alone, never on severity, provenance or a round count, at the adjudication that wrote it and before anything is built.".
- passage: It fires beside the tier-escalation ladder rather than deferring to it.

### R015
- key: Do not apply this brief section or the three sections below it to the design stop.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:33
- provenance: 9f1ed1b 2026-09-09, the design stop.
- verdict: retire
- landed: 433c23d section 39
- reason: row 518 (Section scope excludes design stop), dropped under the mechanism cut.
- proposed: This section and the three below it are the `consultant`'s, so none of them reaches the design stop.
- passage: This section and the three below it are the `consultant`'s, so none of them reaches the design stop.
- ruled: cut 2026-09-30

### R016
- key: For the design stop, take the brief from the scope adjudicator's charter, dispatch as executing-work's step 4 states, and adopt its bucket as a ruling.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:33
- provenance: 9f1ed1b 2026-09-09, the design stop.
- verdict: retire
- landed: 433c23d section 39
- reason: row 514 (Design stop routing), merged. Bullet (e) now carries the pointer at step 4 (R011's landed text). The owner text is executing-work line 363: "The held-finding judge rules, never the `consultant`... Its brief is the charter's fixed one".
- proposed: Keep "This section and the three below it are the `consultant`'s, so none of them reaches the design stop" and replace the rest of the sentence with a pointer at executing-work step 4 as the owner of the design stop's brief, dispatch and ruling.
- baseline-test: yes
- passage: Executing-work's step 4 owns that stop's brief, dispatch and ruling.

### S001
- key: Convene a consult on any BLOCKED that turns on a decision, before taking that BLOCKED to the operator.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, trigger (b), narrowed in the same commit's review fix from "any BLOCKED" after it mandated a consult before credential and destructive BLOCKEDs; cf78ef5 2026-09-09 rewrote line 15 by appending the backstop-substitution pointer and left this clause verbatim.
- verdict: keep
- reason: The gate it states is the operator's own preference, cost or risk-appetite call, not loop upkeep; executing-work line 51 restates it for the BLOCKED path and names this skill as the owner of the mechanics, so the owner's copy holds.
- passage: **(b) Any BLOCKED that turns on a decision.** Consult first,

### S002
- key: Send the operator only the preference, cost, or risk-appetite fork that survives the consult, and attach the ruling to it.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, the plan's trigger (b) sentence; cf78ef5 2026-09-09 rewrote line 15 by appending the backstop-substitution pointer and left this clause verbatim.
- verdict: keep
- reason: At the trigger the routing promise is what makes "consult first" a filter rather than a delay before an inevitable escalation; C039 is the same routing at adjudication and both were kept apart deliberately. Operator-decision class with no machinery routing the fork.
- passage: and send the operator only the preference, cost or risk-appetite fork that survives, ruling attached.

### S003
- key: Take an external dependency only the operator can satisfy, or a destructive action awaiting their yes, straight to the operator without ruling on it.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: 1d9c467 2026-08-15, the review fix that exempted the two shapes after the pre-BLOCKED rule proved over-broad; cf78ef5 2026-09-09 rewrote line 15 by appending the backstop-substitution pointer and left this clause verbatim.
- verdict: keep
- reason: Class blast-radius: the gated arm is an act the doctrine's stop-for-a-yes rule gates and no proceed-ahead covers, and the dependency arm waits on something only the operator can supply, so neither is a decision to rule on and the gate on such an act stays. The arm reads as the rule's own class rather than as a destructive act, since the doctrine gates on a consequence test rather than on a named category. Executing-work line 51 restates the two shapes from the BLOCKED side and this skill's copy is the owner's.
- passage: An external dependency only the operator can satisfy, or an act the stop-for-a-yes rule gates and no proceed-ahead covers, goes straight up.

### S004
- key: Accept no design stop's ruling in place of a consult this BLOCKED trigger orders.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:15
- provenance: cf78ef5 2026-09-09, Chapter 8 of the review-loop provenance plan: trigger (b) stated no carve-out, so a session that loaded this skill would dispatch a consultant beside the judge the review-round backstop had already convened. Rewritten by `docs/archive/claude-kit_fifth-round-takes-a-consult_spec_v1.md` section 2 2026-12-08, on the operator's ruling of 2026-12-07 that a consult answers the fifth review round, which ended the substitution this entry accepted.
- verdict: rewrite
- landed: `docs/archive/claude-kit_fifth-round-takes-a-consult_spec_v1.md` section 2
- reason: A design stop's judge rules whether a mechanism serves the Goal, which answers no question a consult on this trigger puts, so its ruling stands in for none. The review-round backstop's consult sits under trigger (a), and `skills/executing-work/references/findings.md` says in the backstop paragraph that a design stop's ruling "stands in for nothing here" (T144 under the executing-work ledger's findings.md heading). The sentence keeps the design stop named in bullet (b) without the add-decision, which `test/review-loop-provenance.test.js` subject 5's control reads, so that control's withheld axis is the add-decision rather than the phrase.
- passage: A design stop's own ruling stands in for no consult this trigger orders.

### S005
- key: Expect executing-work's review-round backstop to convene this consult as well as the ladder, at the round the backstop's own paragraph names.
- class: pointer
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: cf78ef5 2026-09-09, the pointer clause at trigger (b), installed so the consult skill and executing-work agree on the one moment a judge stood in for the consultant. Rewritten by `docs/archive/claude-kit_fifth-round-takes-a-consult_spec_v1.md` section 2 2026-12-08, on the operator's ruling of 2026-12-07 that a consult answers the fifth review round, which moved this skill's pointer at the backstop paragraph to trigger (a).
- verdict: retire
- landed: `docs/archive/claude-kit_fifth-round-takes-a-consult_spec_v1.md` section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The backstop convenes this consult at its own count, so a re-reader counting the floor's shapes finds that route on the floor, beside the ladder's (CJ001). A loop still open after the backstop's count is a repeated failure at one problem, which is trigger (a)'s shape. The sentence names no round and no number, since `test/review-loop-provenance.test.js` subject 3 holds the backstop's ordinal and numbers to one carrier, the backstop's own paragraph in executing-work.
- passage: Executing-work's review-round backstop convenes this consult too, at the round its own paragraph names.

### C044
- key: Carry the plan's `## Goal` and `## Intent` by path in the brief where a plan exists, saying so where the plan carries no record.
- class: mechanic
- source: plugins/grimoire/skills/consult/SKILL.md:28
- provenance: docs/plans/claude-kit_goal-fit_spec_v1.md section 2 2026-09-19, which admits the record to every fresh-context seat that holds the plan's what.
- verdict: keep
- reason: C023 already labels the querent's lean an instinct to test, and this field is what the seat tests it against. By path rather than quoted, because the record is bounded to about one screen and the seat holds Read; quoting it into every brief would put the orchestrator between the judge and the operator's own words. The explicit no-record case stops a seat reading a missing section as a defective brief.
- passage: The plan's `## Goal` and `## Intent` by path, where a plan exists, so the consultant tests the frame against the operator's own words. Where the plan has no `## Intent`, the Goal rides alone and the brief says so.

### BA001
- key: Never let a consult's no-fork ruling settle the scope adjudicator's `ASK` on the same mechanism, and send the ask up with the consult attached.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:18
- provenance: `docs/plans/claude-kit_judge-brief-carries-what_spec_v1.md` section 2, 2026-11-10, answering kit issue 523, on the architect's ruling of 2026-10-07 in that issue that the adjudicator's bucket governs over a consult's no-fork ruling.
- verdict: retire
- landed: 1e73e145a section 2
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The two seats rule different questions. The adjudicator rules whether a mechanism is on the Goal's path, and the consultant how it is built within it, so a consult finding no fork in the build answers nothing about whether the mechanism was asked for. The consult rides with the ask because it is the evidence the operator decides the build from once the scope is answered.
- passage: A consult's no-fork ruling never settles the adjudicator's `ASK` on the same mechanism, so the ask goes up with the consult attached. The adjudicator rules whether the mechanism is in the Goal, and the consultant how it is built.

### CJ001
- key: Let executing-work's ladder count a failed review round, and convene this consult at the third failed round in a row for every dispatched section.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:14
- provenance: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1 2026-11-22, on the operator's ruling of 2026-11-22 on the ARCHITECT persona's thread that "After three failed review rounds in a row, Fable reads the failures and writes the direction, and Opus writes the fix."
- verdict: retire
- landed: `docs/archive/claude-kit_fable-designs-opus-writes_spec_v1.md` section 1
- landed: `docs/archive/grimoire_cold-read-cut-remaining-skills_spec_v1.md` section 6
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The consultant is the kit's one Fable seat that rules on a stuck session, so the ladder's three failed rounds in a row bring every dispatched section here (CJ001 under executing-work's implementing.md heading). The ladder still counts the rounds, so a second failed review round draws no consult under the lead's "second".
- passage: A failed review round is counted by executing-work's ladder, which convenes this consult at the third in a row for every dispatched section.

### DV001
- key: Send an ask the held-finding judge returned up whatever the consult rules, with the ruling attached.
- class: rule
- source: plugins/grimoire/skills/consult/SKILL.md:13
- provenance: `docs/archive/grimoire_judges-get-settled-facts_spec_v1.md` section 1 2026-12-23, answering kit issue 1770, where this trigger's surviving-fork filter and the held-finding paragraph sent one held ask two ways. The retired BA001 under this heading is the rule's earlier home, where it named a design stop's `ASK` alone, installed on the architect's ruling of 2026-10-07 on kit issue 523 that the adjudicator's bucket governs over a consult's no-fork ruling.
- verdict: keep
- landed: `docs/archive/grimoire_judges-get-settled-facts_spec_v1.md` section 1
- reason: The trigger's first rule sends the operator only the fork that survives (S002), and a held ask is no such fork: its judge ruled on scope, which the consultant is not asked. Without the sentence, a ruling that no fork survives reads as closing the ask. It names every ask that judge returns, a design stop's among them, since the first rule would close either.
- passage: An ask the held-finding judge returned goes up whatever the consult rules, ruling attached.

### DV002
- key: Read the one exception to that, for an ask on a held finding, in executing-work's `references/findings.md`.
- class: pointer
- source: plugins/grimoire/skills/consult/SKILL.md:13
- provenance: `docs/archive/grimoire_judges-get-settled-facts_spec_v1.md` section 1 2026-12-23, answering kit issue 1770.
- verdict: keep
- landed: `docs/archive/grimoire_judges-get-settled-facts_spec_v1.md` section 1
- reason: The exception is a step of the review loop, a finding verifier dispatch, so executing-work owns it whole (DV001 to DV006 under the findings.md heading of its ledger). A reader here needs to know that one exists and where it is.
- passage: The one exception, for an ask on a held finding, is in executing-work's `references/findings.md`, in the paragraph opening "An ask on a held finding goes up".
