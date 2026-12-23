# Rationale ledger: prose-register

This file is the rationale ledger for the documents the `prose-register` skill owns. Rule text says what happens; this ledger says why; git says when. Nobody loads it by default. A session about to change a rule in one of the documents below reads the entry for the claim it is changing first, so the reason a rule holds is not re-litigated at the next review.

Each document sits under its own heading, which opens with its inventory line (what the document is for, which moments it owns, and when a session loads it) and then carries one entry per claim, retired claims included so the next audit does not re-find them. An entry is keyed by the claim's imperative sentence and carries its class (rule, mechanic, pointer, or rationale-example), its source as file and line, its provenance (the commit, incident, memory or kaizen note that installed it, or `no provenance found`), and its verdict (keep, rewrite, or retire) with the reason. A `C` entry's source line is read at the extraction commit `6bc07fb`; an `R` entry is a claim re-extracted from a hunk the Section 5 merge changed, and its source line is read at the merged commit `d9540ad`. Claim numbers restart under every document heading, and inside a document read in chunks they restart per chunk, so an entry id is unique only under its heading and a chunked document carries the chunk in the id (`c2.C001` is claim C001 of the second chunk); a claim named inside a reason or provenance line of such a document carries the same prefix. A `C` entry whose source hunk the Section 5 merge rewrote reads `retire` and carries a `superseded-by:` line naming the `R` entry that holds the passage at the merged commit; the passage's own verdict is that entry's, so a count of retirements over this ledger leaves those records out. A reason may name the form the judge ruled toward (a pointer at the owner, a split, a fold into a neighbour), because that form is why the verdict is rewrite rather than keep or retire; what a passage becomes is the rewrite plan's to decide, and where the two differ the rewrite plan governs. The target wording a judge proposed rides on the entry's `proposed:` line, one line per distinct proposal, on rewrite and retire entries that retire a passage; a proposal that pointed at another ruling by id carries the resolved text marked `(via Annn)`. A rewrite or retire entry whose passage a plan actually landed carries a `- landed: <commit> section <n>` line, where `<commit>` is the commit that landed the passage and `section <n>` counts the sections of the plan that commit belongs to, so the commit names the plan and the section number counts within it. A rewrite or retire the judge flagged as behavior-shaping carries `baseline-test: yes`, which is what the rewrite plan's RED and GREEN step keys on. What a passage becomes is the rewrite plan's to decide (`claude-kit_corpus-rewrite_spec_v1.md` under `docs/plans/`), and where it and a proposal differ the rewrite plan governs.

The rules below bind every entry written from now on. A `proposed:` line quotes the target text as it will read once landed: a constraint the proposal states is already met inside the quote, and a fragment kept from the next sentence is quoted as it reads after the deletion, since a quote that breaks its own line's constraint cannot be followed literally. A reason that rests on another passage, a duplicate that stays, a rule the other line carries, or the target of a pointer it orders, names that passage's entry id and is written against that entry's verdict, so two entries never each retire or defer to the other. A citation into another file names the target's own text, never a line number alone: an assertion's text for a test, a step's bold lead for a sibling skill, the number at most a convenience, since a line number rots under any edit above it. An entry carries a `passage:` line with the source text verbatim, which is what makes a keep re-read mechanical. A keep's `passage:` line carries exactly the kept text and no more, so it marks where the kept passage ends and at what grain, since a re-read anchored on whole sentences flags a clause whose semicolon-joined neighbour retired, and a keep spanning a rule and its rationale tail respells by construction under a list-form rewrite. A reason that relocates a clause names the destination line as part of the changed-line set the landing is checked against. The verdict governs: a keep's reason never authorizes a passage change, and where a reason orders more than its verdict, the verdict is the ruling. The three format rules (the `passage:` line, the cite by the target's own text and the marked passage end) bind entries written after they landed and are not backfilled into the entries this ledger already carries.

This pass's rules, ruled by the operator on 2026-09-25 and 2026-09-26 for the corpus-compression plan, bind every entry that pass touches. A keep verdict protects a claim's meaning and never its wording, so a kept claim may land in new words. An entry the drafter flagged carries one `flag:` line from a set closed at four: `weak-reason` where the reason names no artifact a reader can open, `stale` where the named artifact no longer says what the reason says, `unfounded` where the named artifact cannot be found, and `environment` where the claim would be false or meaningless on an install that is not the operator's own machine, tools or accounts. An entry the operator ruled carries `ruled: <keep|cut|amend|move> YYYY-MM-DD`, the set closed at those four. A ruled move lands the claim as a kit memory store record and retires the entry with a `superseded-by:` line naming the record and its tier.

## plugins/grimoire/skills/scott-writing-style/SKILL.md

This document is a writing-style guide that tells a session how to draft prose in Scott Applefeld's voice, derived from samples of his technical proposals, benefit analyses, architecture documents, and email replies. It owns the moments of drafting and reviewing any document, draft, or written output that will be sent by Scott Applefeld or is meant to mimic his style: choosing the opener, ordering context before verdict, setting section count and nesting depth, naming and casing headers, sizing sections and sub-sections, applying the signature rhetorical patterns (thesis-first sections, "However" pivots, numbered versus bulleted lists, italic and bold emphasis, numeric anchoring, prose over bullets, parenthetical caveats, varied sentence length, first-person plural voice), writing the close, and avoiding a fixed list of banned constructions. It also owns the routing to a companion catalog of machine-prose tells for both the writer finishing a draft and the reviewer checking one. Load class: named-trigger, loaded before writing or reviewing a document in this voice, per its own description ("Use whenever asked for a document, draft, or other written output that will be sent by Scott Applefeld or intended to mimic his style").

Extracted at `6bc07fb`: whole document (`skills.scott-writing-style.SKILL.md`). Superseded on 2026-09-22 by section 2 of `docs/plans/claude-kit_prose-register_spec_v1.md`: each voice rule's entry below carries its new source in `plugins/grimoire/skills/prose-register/references/voice-scott.md`, each structure rule's entry is retired against the doctrine's structure bullet that replaces it (the `P` entries under the operating-instructions ledger's doctrine heading), and each prohibition that is a machine-prose tell is retired against the catalog's `P` entries under its heading below. The `P` entry under this heading carries a passage this plan landed in the voice reference. The voice rules under this heading were redrafted on 2026-09-26 by section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md` in `voice-scott.md`, landed at `f0069692` with its fix round at `bac21117`, so every live entry's `passage:` line quotes that file at `bac21117`; C023 and C075 retire to A001 under its heading. Amended by `docs/plans/claude-kit_sentence-shape-rule-tested_spec_v1.md` section 3 on 2026-11-11, whose fix round reworded P001's reason to say the shape sentences it named went in that section.

### C001
- key: Follow the rules in this document when drafting anything in Scott's voice.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:3
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. This sentence is the skill's scope statement and the tiebreak rule (dominant pattern first, exception flagged) that A026 and A063 lean on to resolve the contradictions section.
- passage: Each rule's dominant pattern comes first and any exception follows.
- flag: stale

### C002
- key: Open the piece with a blunt declarative statement of the core premise.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:7
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: The owner line for the opener; its copy in contradictions item 2 (C076) retires, so this line must stay whole with its email exception on line 21. No machinery reads it.
- passage: **Open with a blunt declarative statement of the core premise.**

### C003
- key: Keep the opening paragraph to 1 to 3 sentences and 25 to 55 words.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:9
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. A measured band from the samples that nothing else in the corpus states or enforces.
- passage: **Keep the opening paragraph to one to three sentences and 25 to 55 words.**
- flag: weak-reason

### C004
- key: Start the opening sentence with a frame-setter such as "First, it's fundamentally important to understand..." or "The most valuable resource to the business is...".
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:8
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 only to genericize sample names for team-sharing.
- verdict: keep
- reason: No finding. The frame-setter specimens are the voice itself and the only carrier of it; the genericization already stripped the client names.
- passage: **Lead the opening sentence with a frame-setter.** `"The most valuable resource to the business is
- passage: ` is one form.

### C005
- key: Never open with a question.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:7
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 dropped the "zero of five samples" count from the line.
- verdict: keep
- reason: This document owns the ban; the ai-tells catalog's "already prohibited" list names Section 1 by design (document-review-battery plan section 1), so any restating there is the catalog's defect, not this line's.
- passage: Never a question, a quote, an anecdote or a scene.
- flag: stale

### C006
- key: Never open with a quote, an anecdote, or scene-setting.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:7
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: The owner line; lines 107 and 144 were two more copies of it and retire (A005), with line 107's examples folded in here. The sentence itself is unchanged. Lands at line 20 (section 36's close) as "Never open with a quote, anecdote, or scene-setting (no "Picture this…", no customer quote).", the sentence whole with its period after the arriving parenthetical; the respell is the merge C063's retirement forces, so the verdict reads rewrite.
- proposed: Line 20 keeps its sentence and takes C063's examples as a parenthetical before the period.
- passage: Never a question, a quote, an anecdote or a scene.

### C007
- key: In an email reply, put a one-line personal acknowledgement such as "Thanks [Name]!" before the frame-setter.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:10
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 to replace two real first names with "[Name]".
- verdict: keep
- reason: The owner of the email exception; contradictions item 2 restated it and retires (A001), so this line is the only carrier. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- passage: **An email opens by the Email section instead.**

### C008
- key: Keep the email acknowledgement to one line.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:10
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. The bound on C007; nothing else states it. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- passage: **An email opens by the Email section instead.**

### C009
- key: After the opener, deliver context or definition before any verdict.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:25
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P002 (operating-instructions ledger, doctrine heading)
- reason: The contention with the doctrine's answer-first order is two audiences, not one rule: the doctrine governs prose the operator reads, this skill governs documents he sends in his voice, and the ownership map gives that moment here. The precedence between the two prose owners is an open backlog item recorded by the subtraction-bars plan, not a defect in this line. Superseded on 2026-09-22 by P002 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which replaces context before the verdict with the answer-first bullet; the verdict before it was keep).

### C010
- key: Make the second move one of a definitional clarification, a scope statement, or a goal statement.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:27
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P002 (operating-instructions ledger, doctrine heading)
- reason: No finding. The mechanic under C009; ai-tells:79 leans on this scope-statement licence to distinguish a boundary from a preview. Superseded on 2026-09-22 by P002 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which makes the second move the reasoning under the answer rather than a definition before it; the verdict before it was keep).

### C011
- key: Do not state the verdict or recommendation second; land verdicts at the end of a section or the end of the piece, after the reasoning.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:31
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P002 (operating-instructions ledger, doctrine heading)
- reason: As C009: the doctrine's lead-with-the-answer rule is the register for decision asks to the operator, and this is a property of his own documents. Two owners for two audiences; real conflict no. Superseded on 2026-09-22 by P002 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which opens a piece and a section with the verdict rather than closing on it; the verdict before it was keep).

### C012
- key: Default to 4 to 6 top-level sections.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:35
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: The default; C014 is its bound and C015 its remedy, and A014 merges the three into one sentence without changing any number. Lands at line 35 (section 36's close) as the opening clause "Default to **4 to 6 top-level sections**," of the merged sentence, the numbers and the bold unchanged; the respell is the merge A014 orders, so the verdict reads rewrite. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which places headings by lookup need rather than a count band; the verdict before it was rewrite).
- proposed: Merge line 35 into C015's one sentence as its opening clause, the colon form giving way.

### C013
- key: Treat 5 to 6 sections as typical for proposals and benefit docs, 4 major components plus sub-sections for architecture docs, and 4 for email replies (Goal, Approach, Cost, Timeframe).
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:36
- provenance: f8c0649 2026-06-10 as concrete per-document counts; 0918893 2026-06-28 genericized them into this description.
- verdict: retire
- landed: f02aa85 section 36
- reason: The default and its hard bounds are obeyed without the sample breakdown, which has carried no document names since the genericization. For the record: the samples ran 4 to 6 top-level sections; proposals and benefit docs 5 to 6, architecture docs 4 major components plus sub-sections, email replies 4 (Goal, Approach, Cost, Timeframe). Retired at section 36's close: line 36's sample breakdown is gone whole, the default and its bounds landing on line 35 in C015's merged sentence.
- proposed: Delete line 36; the ledger entry for C013 carries the sample range.

### C014
- key: Treat 4 top-level sections as a hard floor and 6 as a hard ceiling.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:37
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: The bound on C012, kept in the merged sentence A014 describes; a rule and its bound are not a duplicate. Lands at line 35 (section 36's close) as "4 a hard floor and 6 a hard ceiling, and collapse past 6.", the numbers unchanged; the respell is the merge A014 orders, so the verdict reads rewrite. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which places headings by lookup need rather than a floor and ceiling; the verdict before it was rewrite).
- proposed: Merge line 37 into C015's one sentence as the floor-and-ceiling clause with the collapse instruction after it.

### C015
- key: Collapse sections when the document exceeds 6 top-level sections.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:37
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: Merges with lines 35 and 37 into one sentence carrying the default, the floor and ceiling, and the collapse instruction; the numbers do not change, so the rewrite is safe, and it is flagged for baseline-testing because it is behavior-shaping wording. Lands at line 35 (section 36's close) as one sentence, "Default to **4 to 6 top-level sections**, 4 a hard floor and 6 a hard ceiling, and collapse past 6.", the digits and the bold kept from C012's line rather than the proposal's spelled-out numbers. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which places headings by lookup need rather than a collapse rule; the verdict before it was rewrite).
- proposed: Merge lines 35 and 37 into one sentence: default four to six top-level sections, four a hard floor and six a hard ceiling, collapse past six.
- baseline-test: yes

### C016
- key: Give most sections 2 to 3 nested sub-sections when the topic needs drill-down.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:38
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. Stays as the first sentence of line 38 while the nesting cap beside it is rewritten. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which places sub-sections by lookup need rather than a count band; the verdict before it was keep).

### C017
- key: Nest at most two levels deep (section to sub-section to bullet list) and never go three levels deep in prose.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:38
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: Line 109's copy retires into this line, bringing the field-and-parameter-catalog carve-out with it, and the sentence names the numbered 1-a-i list for steps, components and ranked items as the one licensed three-level structure, which settles the apparent collision with C035 that a careful read already resolves. Lands at line 36 (section 36's close): the nesting sentence reads "Nest at most two levels deep (section → sub-section → bullet list) and never three levels deep in prose." and a third sentence follows it, "Only two structures run three levels deep: the numbered 1 → a → i list for steps, components, and ranked items, and a field or parameter catalog.", carrying both proposals, the first landing's passive form ("Three levels are allowed only in the numbered 1 → a → i list ... and in field and parameter catalogs.") restated active at the close pass after round 1; line 109 (C065) is gone. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which lets depth follow lookup need rather than a nesting cap; the verdict before it was rewrite).
- proposed: In the merged nesting sentence, state that the numbered 1-a-i list for steps, components and ranked items is the one three-level structure allowed.
- proposed: (via A015) Move the catalog carve-out from line 109 into line 38 and delete line 109.
- baseline-test: yes

### C018
- key: Write headers as short noun phrases of 2 to 4 words in Title Case or ALL CAPS.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:42
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below)
- reason: The target band; C066's five-word ceiling folds in beside it (A019) as a bound rather than a rival. This document owns header form; ai-tells:121 points at it by design. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which has a heading name the thing found under it, the recipe carrying the noun-phrase form; the verdict before it was keep).

### C019
- key: Model headers on examples such as INTEGRATION DESIGN, DEMILITARIZED ZONE, END RESULT, Improving Retention, GOAL, APPROACH, COST, TIMEFRAME.
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:43
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: One specimen per case is enough to obey the rule; the full sample list for the record: INTEGRATION DESIGN, DEMILITARIZED ZONE, PROTECTING DATABASE, END RESULT, Improving Retention, Back Office Efficiencies, Driver Efficiencies, Safety Monitoring, GOAL, APPROACH, COST, TIMEFRAME. Lands at line 41 (section 36's close) as "Examples: `INTEGRATION DESIGN`, `Improving Retention`." Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which has a heading name the thing found under it and names no specimen; the verdict before it was rewrite).
- proposed: Trim line 43 to one ALL CAPS and one Title Case example; the ledger entry for C019 carries the full list.
- baseline-test: yes

### C020
- key: Never use question-form headers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:44
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 dropped the "zero of five samples" count from the line.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below)
- reason: The owner line; line 102 (verbatim) and line 144 (a clause) were copies and retire. The ai-tells catalog names Section 4 as owner by design. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which places the question form in a table column and the recipe bars it from a heading; the verdict before it was keep).

### C021
- key: Never use command or imperative headers such as "Do this" or "Fix that".
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:45
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 dropped the "zero of five samples" count from the line.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below)
- reason: No finding. Stated once, nowhere else in the corpus. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which has a heading name a thing, the recipe barring the imperative form; the verdict before it was keep).

### C022
- key: Never use full-sentence headers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:46
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below)
- reason: No finding. Stated once, nowhere else in the corpus. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) and P003 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which has a heading name a thing as a noun phrase; the verdict before it was keep).

### C023
- key: Use ALL CAPS headers in technical and internal docs and Title Case headers in client-facing proposals and benefit docs.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:29
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: A001 (voice-scott.md heading below)
- landed: f02aa85 section 36
- reason: Its unconditional bound collides with contradictions item 1 on proposals, and history says item 1 is the intended resolution: at import the ALL CAPS proposal was the short goal-approach-cost-timeframe email, which the 0918893 genericization renamed "proposal-style enumerations". The rewrite states case by formality with that enumeration named, and item 1 (C075) retires into it. Lands at line 45 (section 36's close) as "Case follows formality: ALL CAPS for technical and internal docs and for a short proposal-style enumeration (an email listing goal, approach, cost, timeframe), Title Case for longer client-facing proposals and benefit docs.", C024's sentence following it; contradictions item 1 is gone and item 3 stands as the section's one paragraph with its list marker gone. Superseded on 2026-09-26 by A001 (voice-scott.md heading below) (section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, plan item 9, which rules heading case by where the text is read rather than by formality; the verdict before it was rewrite).
- proposed: Rewrite line 47 to case by formality, naming the short proposal-style enumeration (an email listing goal, approach, cost, timeframe) as ALL CAPS and longer client-facing proposals and benefit docs as Title Case; then delete contradictions item 1.
- baseline-test: yes

### C024
- key: Pick one header style per document and stay consistent with it.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:29
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: The rule itself is unchanged; it becomes the second sentence of the rewritten line 47 beside the case-by-formality sentence. This document owns it; ai-tells:121 restates it inside a pointer and that is the catalog's side. Lands at line 45 (section 36's close) as the second sentence, "Pick one style per document and stay consistent.", word for word.
- proposed: Line 47 becomes the case-by-formality sentence from A026 followed by the pick-one-and-stay-consistent sentence.
- baseline-test: yes
- passage: One case per document, held throughout.
- flag: stale

### C025
- key: Write sub-section headers as short noun phrases, often 2 to 3 words, in Title Case.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:48
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. The sub-section form, stated once. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which has a sub-section heading name the thing found under it as any heading does; the verdict before it was keep).

### C026
- key: Target 90 to 180 words of section body before any sub-sections or bullets.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:52
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. A measured band from the samples, stated once. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which sizes a section by what a reader looks up rather than a word band; the verdict before it was keep).

### C027
- key: Open each section with a single declarative sentence stating the section's thesis.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:53
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P002 (operating-instructions ledger, doctrine heading)
- reason: The owner line for thesis-first sections; line 61 (C032) and line 140 (C079) were copies and retire, with line 61's "the rest of the section supports it" folded in here. Superseded on 2026-09-22 by P002 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which already opens a section with its thesis; the verdict before it was keep).

### C028
- key: Follow the section thesis with 2 to 4 paragraphs of 2 to 4 sentences each.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:53
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: A range, not a fixed count, so a document varying inside it satisfies ai-tells' uniformity tell, which names Section 6's varied-length rule as its positive form. Real conflict no. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which sizes a section by lookup need rather than a paragraph band; the verdict before it was keep).

### C029
- key: Break a section into sub-sections rather than letting it run past roughly 220 words without structure.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:54
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. Stated once. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which breaks a section where a reader would look something up rather than past a word count; the verdict before it was keep).

### C030
- key: Keep sub-sections to 40 to 100 words.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:55
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. Stated once. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which sizes a sub-section by lookup need rather than a word band; the verdict before it was keep).

### C031
- key: Use the signature patterns listed in this section when drafting.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:59
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- reason: No finding. The section's framing sentence. Retired on 2026-09-22 with no successor by the prose register plan, section 2, which disperses the section this sentence framed into the voice reference, the register and the catalog, leaving no section to frame; the verdict before it was keep.

### C032
- key: Make every section's first sentence state the point of the section in plain language and use the rest of the section to support it.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:61
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A duplicate of C027 inside the same document; its one addition ("the rest supports it") moves into line 53, so nothing is lost. Retired at section 36's close: line 61 is gone, "The rest of the section supports it." is appended to line 51 after C027's and C028's sentence, and the STRONGEST PATTERNS section is gone.
- proposed: (via A030) Append "the rest of the section supports it" to line 53, delete line 61, and delete the STRONGEST PATTERNS section per A005.
- baseline-test: yes

### C033
- key: Build the case, then pivot with "However,", "By comparison,", or "Comparatively,".
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:21
- provenance: f8c0649 2026-06-10, the initial import of the skill; 830ff28 2026-06-17 changed an em dash on the line to a spaced hyphen.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: The owner of the pivot; line 142 (C081) was a copy and retires. The rewrite of C034 folds the set-up clause into this sentence without changing the markers. Lands at line 59 (section 36's close) as "Build the status quo the reader holds, then pivot with `However,` or `By comparison,` or `Comparatively,` to why it is not sufficient.", the markers word for word and "Build the case" respelled by C034's rewrite, so the verdict reads rewrite.
- proposed: Line 63 keeps its heading and its three markers, its set-up clause reading as C034's rewrite states it.
- passage: Build the status quo the reader holds, then pivot with `However,`, `By comparison,` or `Comparatively,` to why it falls short, after the answer is stated.

### C034
- key: Treat the pivot as the core rhetorical move: set up the reasonable-sounding status quo, then pivot to why it is not sufficient.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:21
- provenance: f8c0649 2026-06-10, the initial import of the skill; 830ff28 2026-06-17 changed an em dash on the line to a spaced hyphen.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: The set-up clause is load-bearing: ai-tells distinguishes the licensed pivot (against a position a real reader holds) from the straw-position tell, and the writer needs the set-up instruction to stay on the licensed side. The frequency claim ("appears in every sample, the core rhetorical move") is sample evidence and lives here now. Lands at line 59 (section 36's close) as "Build the status quo the reader holds, then pivot with `However,` or `By comparison,` or `Comparatively,` to why it is not sufficient.", the three markers kept from C033's sentence and the frequency sentence gone.
- proposed: Line 63 becomes one sentence: build the status quo the reader holds, then pivot with "However," or "By comparison," to why it is insufficient; the frequency sentence goes to the ledger.
- baseline-test: yes
- passage: **Pivot against the status quo.** Build the status quo the reader holds, then pivot with `However,`, `By comparison,` or `Comparatively,` to why it falls short, after the answer is stated.

### C035
- key: Use numbered lists with lettered sub-items (1 then a then i) when listing steps, components, or ranked items.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:65
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 only to drop the sample names that used it.
- verdict: retire
- superseded-by: P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below)
- reason: The 1-a-i form is the licensed three-level structure for enumerated mechanics; the rewrite of C017 names it so, which removes the apparent collision with the nesting cap. Superseded on 2026-09-22 by P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which decides list form by the catalog-versus-argument bound rather than by item kind; the verdict before it was keep).

### C036
- key: Use bulleted lists when listing non-ranked items such as fields, data points, or options.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:67
- provenance: f8c0649 2026-06-10, the initial import of the skill; 830ff28 2026-06-17 changed the bullet separator on the line from an em dash to a colon.
- verdict: retire
- superseded-by: P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below)
- reason: The heading and the sentence say one thing and merge; the bullet-format mechanic stays as its own sentence. Line 79 is the other half of the same division (reasoning in prose), not a duplicate. ai-tells:61 points at this licence by design. Lands at line 63 (section 36's close) as "Use them for non-ranked items such as fields, data points, and options." after the heading, C037's bullet-format sentence following it word for word. Superseded on 2026-09-22 by P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which licenses a bulleted catalog under the rule-then-reason bullet's bound; the verdict before it was rewrite).
- proposed: Line 67 becomes two sentences: bullets for non-ranked items such as fields, data points and options; each bullet a bold term, a colon or line break, then the explanation.
- baseline-test: yes

### C037
- key: Format each bullet as a bold term plus a colon or line break plus the explanation.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:67
- provenance: f8c0649 2026-06-10 as "bold term + em-dash or line break"; 830ff28 2026-06-17 made the separator a colon when the em-dash ban landed.
- verdict: retire
- superseded-by: P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below)
- reason: Bounded to catalog bullets by its heading, and line 79 bars argument bullets, so ai-tells' bold-on-every-bullet tell targets a case this line never licenses. Real conflict no. Superseded on 2026-09-22 by P004 (operating-instructions ledger, doctrine heading) and P004 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which carries the bold-term form as the rule-then-reason bullet's catalog lead; the verdict before it was keep).

### C038
- key: Italicize at most one word per sentence, to stress magnitude, universality, or a key technical term.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:22
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 only to genericize the specimens.
- verdict: keep
- reason: No finding. Stated once.
- passage: **Italicize at most one word per sentence.** It stresses a magnitude, a universal or a key technical term.

### C039
- key: Bold quantitative claims, bolding the number and its unit together.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:23
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 to replace real dollar figures with placeholders.
- verdict: keep
- reason: No finding. Stated once.
- passage: **Bold a number together with its unit.** `**X% reduction**` is one form.

### C040
- key: Back every claim of impact with a concrete number rather than an adjective.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:73
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 to replace the sample figures with kinds of number.
- verdict: retire
- superseded-by: P006 (operating-instructions ledger, doctrine heading)
- reason: The four inline kinds of number were sample figures made generic and say nothing the rule does not; the rule plus its one instance (C041) is the whole passage. Line 141's copy (C080) retires. Lands at line 69 (section 36's close) as "Back every claim of impact with a concrete number rather than an adjective.", C041's "significantly faster" sentence following it word for word; line 141 is gone with the recap section. Superseded on 2026-09-22 by P006 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which states the checkable-claim form, a number over an adjective; the verdict before it was rewrite).
- proposed: Line 73 becomes: back every claim of impact with a concrete number rather than an adjective; never write "significantly faster" without the figure beside it.
- proposed: (via A041) Delete line 141 with the STRONGEST PATTERNS section; line 73 keeps its "significantly faster" instance.
- baseline-test: yes

### C041
- key: Never write "significantly faster" without following it with the actual figure.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:73
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P006 (operating-instructions ledger, doctrine heading)
- reason: The one example the lean bar allows C040, so it is not a duplicate; ai-tells:163 carries the adverbial form and names Section 8 as owner. Superseded on 2026-09-22 by P006 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which states the checkable-claim form and names no specimen; the verdict before it was keep).

### C042
- key: End each section with a 1 to 2 sentence summary paragraph restating the conclusion, then move on.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:75
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- reason: The doctrine's "no redundant summaries" governs artifacts the operator reads, not his own documents, and ai-tells:101 says in its own text that this summary paragraph is the licensed version differing in kind from the restating close it flags. Real conflict no. Retired on 2026-09-22 with no successor by the prose register plan, section 2, which holds that a section opening with its thesis owes no closing restatement, the catalog already naming a closing paragraph that restates the body as a tell; the verdict before it was keep.

### C043
- key: After stating an abstract rule, introduce a single named concrete example, walk through it, and resolve it.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:77
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 to genericize the "Stops" example.
- verdict: retire
- superseded-by: P005 (operating-instructions ledger, doctrine heading)
- reason: No finding. Stated once. Superseded on 2026-09-22 by P005 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which lands a case at the close of a passage and names an instance only where the rule needs one; the verdict before it was keep).

### C044
- key: Carry the reasoning in prose paragraphs and reserve bullets for catalogs and field lists, not for decomposing arguments.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:79
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P004 (operating-instructions ledger, doctrine heading)
- reason: The heading's "wall-of-bullets" figure gives way to the literal failure; the two rule sentences stay. Line 108's copy (C064) retires. Lands at line 75 (section 36's close) under the heading "Prose paragraphs, not bulleted arguments." as "Carry the reasoning in prose paragraphs, even in technical docs. Reserve bullets for catalogs and field lists."; line 108 (C064) is gone. Superseded on 2026-09-22 by P004 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which carries the prose-over-bulleted-argument rule as the rule-then-reason bullet's bound; the verdict before it was rewrite).
- proposed: Line 79 becomes: carry the reasoning in prose paragraphs, even in technical docs; reserve bullets for catalogs and field lists.
- proposed: (via A049) Delete line 108.
- baseline-test: yes

### C045
- key: Do not use em dashes; use commas, periods, parentheses, or colons instead.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:81
- provenance: 830ff28 2026-06-17, replaced the samples' "em dashes used sparingly" pattern with the ban in the commit that put the no-em-dash rule into CLAUDE.md.
- verdict: retire
- superseded-by: c1.C024 (operating-instructions ledger, doctrine heading)
- reason: The doctrine owns the ban and its replacement list, and this copy is stale: the doctrine added the spaced hyphen at c800e05 (2026-06-26) after this line was written, and the skill's own title uses one. Becoming a pointer ends the drift; no hook or test enforces the ban, so it is not superseded. Lands at line 77 (section 36's close) as "**No em dashes.** Per the doctrine's style rule, which owns the replacement list.", a pointer at the doctrine's Style bullet whose lead reads "No em dashes on any outward-facing surface." (skills/operating-instructions/SKILL.md line 24 at HEAD); the parenthetical (C046) is gone. Amendment 2 note: the spaced hyphen entered the doctrine's replacement list at 830ff28 (2026-06-17), the commit that also wrote this line without it, so the copy was born without the hyphen rather than drifting after c800e05, which moved the already-hyphenated bullet into the operating-instructions skill. Superseded on 2026-09-22 by c1.C024 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which leaves the em-dash ban with the doctrine's Style bullet, which the line only pointed at; the verdict before it was rewrite).
- proposed: (via A052) Line 81 becomes a pointer: no em dashes, per the doctrine's style rule, which owns the replacement list.
- baseline-test: yes

### C046
- key: Drop the samples' sparing em-dash use because em dashes now read as an AI-writing tell.
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:81
- provenance: 830ff28 2026-06-17, the same commit as C045.
- verdict: retire
- landed: f02aa85 section 36
- reason: The reason lives in the doctrine's own rule; the parenthetical is change narrative. For the record: the original samples used em dashes sparingly (0 to 2 per section) and the kit dropped them because they read as a machine-writing tell. Retired at section 36's close: the parenthetical is gone from line 77, which carries C045's pointer alone.
- proposed: (via A056) Delete the parenthetical on line 81.

### C047
- key: Put scope-limiting caveats in parentheses rather than in a new sentence.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:83
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 only to genericize a specimen.
- verdict: retire
- superseded-by: P001
- reason: A property of the operator's own voice from his samples; the doctrine's ban on nested qualifications governs prose written for him to read, and the ownership map gives operator-voice documents here. Real conflict no. Superseded on 2026-09-22 by P001 (the prose register plan, section 2, which keeps the caveat's brevity and its placement and leaves the parenthetical form to the doctrine's plain-prose bullet that bars it; the verdict before it was keep).

### C048
- key: Vary sentence length deliberately, interleaving long explanatory sentences of 30 to 50 words with short landing sentences of 5 to 12 words at paragraph ends.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:85
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 only to genericize a specimen.
- verdict: retire
- superseded-by: c1.C022 (operating-instructions ledger, doctrine heading)
- reason: The subtraction-bars plan scoped the kit's twenty-word bar to the kit's own voice precisely because this line licenses thirty-to-fifty-word explanatory sentences for operator-voice documents; the difference is a recorded decision. Real conflict no. Superseded on 2026-09-22 by c1.C022 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which leaves sentence-length variation with the doctrine's plain-prose bullet, the sentence layer of the register; the verdict before it was keep).

### C049
- key: Default to first-person plural voice in technical and proposal writing, switching to first-person singular only for subjective framing.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:14
- provenance: f8c0649 2026-06-10, the initial import of the skill; reworded at 0918893 2026-06-28 to genericize a specimen.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: Absorbs contradictions item 4's bound ("I" runs freely only in a direct one-to-one email; a company deliverable uses it only for subjective framing) and drops two of three quoted specimens. C068's "you" ban is a different pronoun and stays separate. Lands at line 83 (section 36's close) as "Default to "we" (`"We create a new role with restricted permissions."`). Use "I" for subjective framing (`"In my opinion…"`), and freely only in a direct one-to-one email.", one specimen kept per case; contradictions item 4 (C078) is gone. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- proposed: (via A063) Line 87 becomes: default to "we" in technical and proposal writing; use "I" for subjective framing ("In my opinion") and freely only in a direct one-to-one email; then delete contradictions item 4.
- baseline-test: yes
- passage: **Default to "we" in technical and proposal writing.**
- passage: **Use "I" for subjective framing.** An email follows the Email section's pronoun rule.

### C050
- key: Close with a restatement of the end state or net result, not a gut punch, a rhetorical question, or a rallying cry.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:40
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: The owner of the close; line 143 (C082) was a copy and retires, and ai-tells:87 and :141 name Section 7 as the rule they build on.
- passage: **Close on the end state.** In two to four short sentences, in past tense or present indicative, state what the reader now has after applying the design. Never close on a future promise, a gut punch, a rhetorical question or a rallying cry.
- flag: stale

### C051
- key: Label the final section END RESULT, Aftermath, or Resolution, or let it function as a summary without an explicit header.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:41
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: Stated once here; the recap line's "END RESULT-style" was its copy and retires.
- passage: **Label the final section `END RESULT`, `Aftermath` or `Resolution`, or leave the close unlabeled.**

### C052
- key: Structure the close as 2 to 4 short sentences telling the reader what they now have, in past tense or present-indicative, not future-promise.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:40
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. Stated once.
- passage: In two to four short sentences, in past tense or present indicative, state what the reader now has after applying the design.

### C053
- key: Model the close on patterns such as "The ultimate result of this design is that we have..." or "This creates a model where...".
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:40
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: One pattern is enough beside C052's sentence count and tense. For the record, the three: "The ultimate result of this design is that we have...", "This creates a model where...", "That fixed the issue since the initial change, and for all punches moving forward." Lands at line 90 (section 36's close) as "Example pattern: `"The ultimate result of this design is that we have…"`".
- proposed: Trim line 94 to one example pattern; the ledger entry for C053 carries the rest.
- baseline-test: yes
- passage: `"The ultimate result of this design is that we have
- passage: ` is one pattern.

### C054
- key: Close an email with an invitation to respond plus a signoff, and place a call to action nowhere else.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:42
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. The email close, stated once. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- passage: **An email closes by the Email section instead.**

### C055
- key: Do not write motivational closes.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:40
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: Line 96 already carries one sentence per prohibition; the proposed compression reworded it without shortening it, which is taste.
- passage: Never close on a future promise, a gut punch, a rhetorical question or a rallying cry.
- flag: weak-reason

### C056
- key: Do not put exclamation marks at the end of a document body.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:35
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: As C055; the email-signoff exception stays with it. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- passage: **No exclamation marks in a document body.** An email places them by the Email section.
- flag: weak-reason

### C057
- key: Do not use hand-holding signposts such as "Remember:" or "The takeaway is:".
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:96
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P014 (ai-tells.md heading below)
- reason: A closing-specific ban from the import; ai-tells:65 catalogues mid-sentence throat-clearing with a deletion test, a different phrase class the document-review-battery plan placed in the catalog while leaving Section 7 intact. Each owner keeps its own. Superseded on 2026-09-22 by P014 (ai-tells.md heading below) (the prose register plan, section 2, which folds the hand-holding forms into the catalog's signposting entry; the verdict before it was keep).

### C058
- key: Never use question-form headers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:102
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A verbatim duplicate of C020 (line 44) inside the same document. Retired at section 36's close: line 102 is gone; C020's line stays, at line 42.

### C059
- key: Do not use rhetorical questions in body prose.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:103
- provenance: f8c0649 2026-06-10, the initial import of the skill; 830ff28 2026-06-17 changed an em dash on the line to a spaced hyphen.
- verdict: retire
- superseded-by: P004 (ai-tells.md heading below)
- reason: This document owns the ban and its once-per-document self-answer exception; the ai-tells "already prohibited" list names Section 8 by design. Superseded on 2026-09-22 by P004 (ai-tells.md heading below) (the prose register plan, section 2, which moves the rhetorical-question ban into the catalog as a tell; the verdict before it was keep).

### C060
- key: Use no emoji at all.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:104
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P005 (ai-tells.md heading below)
- reason: The owner line; the recap line's clause was a copy and retires. Superseded on 2026-09-22 by P005 (ai-tells.md heading below) (the prose register plan, section 2, which moves the emoji ban into the catalog as a tell; the verdict before it was keep).

### C061
- key: Do not use motivational language such as unlock, leverage, empower, transform, revolutionize, game-changer, world-class, or cutting-edge.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:105
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P006 (ai-tells.md heading below)
- reason: The owner of the vocabulary list; the ai-tells "already prohibited" entry carries a shortened copy, and any drift between the two is the catalog's to fix by pointing. Superseded on 2026-09-22 by P006 (ai-tells.md heading below) (the prose register plan, section 2, which moves the motivational-vocabulary ban into the catalog as a tell; the verdict before it was keep).

### C062
- key: Do not use marketing hype adjectives unsupported by numbers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:106
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P007 (ai-tells.md heading below)
- reason: The owner line with its "significant plus figure" carve-out, which the recap copy dropped; ai-tells:163 covers the adverbial form and says so. Superseded on 2026-09-22 by P007 (ai-tells.md heading below) (the prose register plan, section 2, which moves the hype-adjective ban into the catalog as a tell; the verdict before it was keep).

### C063
- key: Do not open with an anecdote, a story, a customer quote, or a scene.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:107
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A duplicate of C006 (line 20) with extra examples ("Picture this", a customer quote), which move into line 20 so nothing is lost. Retired at section 36's close: line 107 is gone and its examples sit on line 20 as "(no "Picture this…", no customer quote)".

### C064
- key: Do not produce listicle-only documents; let prose carry the argument and bullets support it.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:108
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A duplicate of C044 (line 79) inside the same document. Retired at section 36's close: line 108 is gone; C044's rule lands on line 75.

### C065
- key: Do not nest bullets three levels deep in prose sections.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:109
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A duplicate of C017 (line 38); its field-and-parameter-catalog carve-out moves into line 38 with the rewrite, so nothing is lost. Retired at section 36's close: line 109 is gone and its catalog carve-out sits on line 36 in C017's sentence.

### C066
- key: Do not write headers longer than about 5 words.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:110
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: The ceiling on C018's two-to-four-word target, so it belongs beside the target on line 42 rather than in a separate list where it reads as a rival limit. Lands at line 40 (section 36's close) as "Never longer than about 5 words." after C018's sentence; line 110 is gone. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which has a heading name the thing found under it rather than fit a word ceiling; the verdict before it was rewrite).

### C067
- key: Do not use "In conclusion" or "To summarize" signposting; let the final section simply state the result.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:111
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P008 (ai-tells.md heading below)
- reason: This document owns the ban; the ai-tells "already prohibited" list names it by design. Superseded on 2026-09-22 by P008 (ai-tells.md heading below) (the prose register plan, section 2, which moves the signposting ban into the catalog as a tell; the verdict before it was keep).

### C068
- key: Do not use second person as the primary voice; keep "we" dominant in proposal and technical work.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:16
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: Bans "you" as primary voice, a different pronoun and failure from C049's we-versus-I default; not a duplicate.
- passage: **Use "you" only for instructions, never as the primary voice.**

### C069
- key: Do not use contractions in technical documentation.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:33
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: keep
- reason: No finding. Stated once, with its email carve-out. Repointed on 2026-10-24 by the `E` amendment, which gathers every email rule into the Email section; this line now points there.
- passage: **No contractions in technical documentation.** An email follows the Email section.

### C070
- key: Pick an Oxford-comma convention and apply it consistently throughout a document.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:34
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- reason: row 1087 (Oxford comma consistency), dropped under the mechanism cut.
- passage: **One Oxford-comma convention per document.**
- ruled: cut 2026-09-30

### C071
- key: Write in active construction by default rather than passive voice.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:17
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: rewrite
- landed: f02aa85 section 36
- reason: Three specimens of active construction reduce to one; the rule and its third-party-system passive carve-out are unchanged. Lands at line 106 (section 36's close) as "Write in active construction ("We create…") and reserve passive voice for describing third-party system behavior." after the bold lead.
- proposed: Line 115 becomes: write in active construction by default ("We create ..."); reserve passive voice for describing third-party system behavior.
- baseline-test: yes
- passage: **Write in active construction.** Passive voice is for a third-party system's behavior.

### C072
- key: Use at most one hedge per claim, such as "typically", "usually", or "in most cases".
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:116
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P010 (ai-tells.md heading below)
- reason: The violation specimen ("it could potentially perhaps in some cases") is a second example and drops; the limit and two of its three allowed-hedge examples stay. This document owns the limit; the ai-tells "already prohibited" list names it. Lands at line 107 (section 36's close) as "Use at most one hedge per claim, such as `"typically"` or `"usually"`." after the bold lead. Superseded on 2026-09-22 by P010 (ai-tells.md heading below) (the prose register plan, which gives the stacked-hedge limit to the tells catalog outright and drops the voice reference's bullet; the verdict before it was rewrite).
- proposed: Line 116 becomes: use at most one hedge per claim, such as "typically" or "usually".
- baseline-test: yes

### C073
- key: Read references/ai-tells.md beside this skill before finishing a draft in this voice.
- class: pointer
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:122
- provenance: a5fce80 2026-08-18, section 1 of docs/archive/claude-kit_document-review-battery_spec_v1.md installed the machine-prose catalog and this pointer at it.
- verdict: retire
- superseded-by: P011 (prose-register/SKILL.md heading below)
- reason: Already the pointer form the plan specified ("SKILL.md points at it; both a writer and a reviewer read it"); the catalog owns the writer's duty. Superseded on 2026-09-22 by P011 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which states the writer's duty toward the catalog in the skill the catalog now sits in; the verdict before it was keep).

### C074
- key: Read references/ai-tells.md and hunt its patterns by name when reviewing a document in this voice.
- class: pointer
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:122
- provenance: a5fce80 2026-08-18, section 1 of docs/archive/claude-kit_document-review-battery_spec_v1.md.
- verdict: retire
- superseded-by: P011 (prose-register/SKILL.md heading below)
- reason: As C073 for the reviewer half; the quote-the-passage duty sits in the catalog and the prose-reviewer charter. Superseded on 2026-09-22 by P011 (prose-register/SKILL.md heading below) (the prose register plan, section 2, which states the reviewer's duty toward the catalog in the skill the catalog now sits in; the verdict before it was keep).

### C075
- key: Pick header case by formality: ALL CAPS for internal or technical documents and proposal-style enumerations, Title Case for longer Title Case reports.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:31
- provenance: f8c0649 2026-06-10 naming the KNX email as the ALL CAPS proposal; 0918893 2026-06-28 genericized it to "proposal-style emails".
- verdict: retire
- superseded-by: A001 (voice-scott.md heading below)
- landed: f02aa85 section 36
- reason: The formality rule merges into line 47 (C023) with the short proposal-style enumeration named, and the three sample sentences before it live here: technical PDFs used ALL CAPS, benefit and integration docs Title Case, and the one proposal email ALL CAPS for its goal-approach-cost-timeframe headers. Lands at line 45 (section 36's close) inside C023's sentence; contradictions item 1 (line 130) is gone and item 3 stands as the section's one paragraph with its list marker gone. Superseded on 2026-09-26 by A001 (voice-scott.md heading below) (section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, plan item 9, which rules heading case by where the text is read rather than by formality; the verdict before it was rewrite).
- proposed: (via A026) Rewrite line 47 to case by formality, naming the short proposal-style enumeration (an email listing goal, approach, cost, timeframe) as ALL CAPS and longer client-facing proposals and benefit docs as Title Case; then delete contradictions item 1.
- baseline-test: yes

### C076
- key: Give emails the one-line courtesy opener and open formal documents cold with the thesis.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:132
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 dropped the "three of five" sample counts.
- verdict: retire
- landed: f02aa85 section 36
- reason: Contradictions item 2 resolves to exactly Section 1's rule (C002) and its email exception (C007), which stay whole; for the record, the formal samples opened cold and the two email samples opened with a thank-you line. Retired at section 36's close: item 2 (line 132) is gone.
- proposed: (via A001) Delete contradictions item 2 (line 132); Section 1 already carries the rule and the email exception.
- baseline-test: yes

### C077
- key: Nest more in status and review writing and keep proposal or explanatory writing flatter.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:134
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 genericized the weekly-review sample name.
- verdict: retire
- superseded-by: P007 (operating-instructions ledger, doctrine heading)
- reason: No finding. The only place the status-versus-proposal nesting difference is stated; it survives the retirement of the other contradictions items. Line 134's item lands at line 121 (section 36's close) word for word; the implementer renumbered its list marker from 3 to 1, and the close pass after round 1 dropped the marker, the item standing as the section's one paragraph rather than a one-item numbered list. Superseded on 2026-09-22 by P007 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which scales the register with the piece and gives the status-versus-proposal note no successor sentence; the verdict before it was keep).

### C078
- key: Use "I" only when the piece is a direct one-to-one communication expressing personal judgment, and "we" for company-voice deliverables.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:136
- provenance: f8c0649 2026-06-10, the initial import of the skill; 0918893 2026-06-28 genericized the sample names.
- verdict: retire
- landed: f02aa85 section 36
- reason: Its one-to-one bound moves into line 87 (C049) so nothing is lost; for the record, the benefit analysis used "In my opinion" once, the direct 1:1 email used "I" freely, and the technical docs stayed in "we". Retired at section 36's close: item 4 (line 136) is gone and its bound sits on line 83 in C049's sentence.
- proposed: (via A063) Line 87 becomes: default to "we" in technical and proposal writing; use "I" for subjective framing ("In my opinion") and freely only in a direct one-to-one email; then delete contradictions item 4.
- baseline-test: yes

### C079
- key: Open every section with a one-sentence thesis, then support it.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:140
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A restatement of C027 in the STRONGEST PATTERNS recap, which retires whole as a copy of rules the same document owns; no incident installed the recap and no machinery reads it. Retired at section 36's close with the STRONGEST PATTERNS section (lines 138 to 144), the document ending at the one surviving contradictions item on line 121.

### C080
- key: Anchor every impact claim to a specific number.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:141
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A restatement of C040 in the recap section, which retires whole. Retired at section 36's close with the recap section.

### C081
- key: Use "However," or "By comparison," as the core pivot: set up, then pivot.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:142
- provenance: f8c0649 2026-06-10, the initial import of the skill; 830ff28 2026-06-17 changed an em dash on the line to a spaced hyphen.
- verdict: retire
- landed: f02aa85 section 36
- reason: A restatement of C033 in the recap section, which retires whole. Retired at section 36's close with the recap section.

### C082
- key: Close with an END RESULT-style net-state paragraph rather than a call to action.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:143
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A restatement of C050 and C051 in the recap section, which retires whole. Retired at section 36's close with the recap section.

### C083
- key: Use no questions as headers, no emoji, no hype adjectives, and no opening anecdote.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:144
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- landed: f02aa85 section 36
- reason: A one-line restatement of C020, C060, C062 and C006 that drops C062's carve-out; the recap section retires whole and each owner line stays. Retired at section 36's close with the recap section; C020 (line 42), C060 (line 99), C062 (line 101) and C006 (line 20) stay.

### C084
- key: Apply the never-question, never-imperative, never-full-sentence header bans to sub-section headers as well as top-level headers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/SKILL.md:48
- provenance: f8c0649 2026-06-10, the initial import of the skill, its rules drawn from samples of the operator's own writing; no incident narrated.
- verdict: retire
- superseded-by: P003 (operating-instructions ledger, doctrine heading)
- reason: No finding. Line 48's "follow the same rule" is what extends Section 4's bans to sub-section headers; nothing else states it. Superseded on 2026-09-22 by P003 (operating-instructions ledger, doctrine heading) (the prose register plan, section 2, which has every heading name the thing found under it, sub-section headings included; the verdict before it was keep).

### P001
- key: Keep a scope-limiting caveat to one clause and land it as its own sentence after the claim.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:24
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The caveat rule as this plan landed it, under the plan's assumption line for a rule the implementer finds classified wrongly. The voice contributes the caveat's brevity and its placement, one clause landing after the claim it limits. The parenthetical form C047 carried is not admitted, since a voice reference carries no sentence rule and this rule lands the caveat as its own sentence. The doctrine's plain-prose bullet also barred a qualification nested in parentheses until `docs/plans/claude-kit_sentence-shape-rule-tested_spec_v1.md` section 3 retired that sentence on 2026-11-11.
- passage: **Keep a scope-limiting caveat to one clause, as its own sentence after its claim.** `"Not every customer does."` is one form.

## plugins/grimoire/skills/prose-register/references/ai-tells.md

This document is a named catalog of the prose patterns that make a document read as machine-written, held as a reference in the `prose-register` skill. It owns two moments: drafting any piece for a reader, where the writer avoids each catalogued pattern, and reviewing one, where the reviewer hunts each pattern by name, quotes the offending passage, and says whether the finding is about frequency and uniformity or about a single line, whatever the voice. It also fixes the licensed exceptions that keep a legitimate use of each pattern from being flagged, owns the flat prohibitions in its Banned outright list, and points at the doctrine for the one of those owned elsewhere. Load class: named-trigger - it is loaded before drafting or reviewing a piece for a reader, not at session start and not on every plan run.

Extracted at `6bc07fb`: whole document (`skills.scott-writing-style.references.ai-tells.md`). Moved to `plugins/grimoire/skills/prose-register/references/ai-tells.md` by `git mv` on 2026-09-22 under section 2 of `docs/plans/claude-kit_prose-register_spec_v1.md`, so a `C` entry's source line reads the old path at `6bc07fb`. Amended by that section (`P` entries below), which rewrote the prohibitions block to own its items, repointed each pointer into the superseded skill at the register bullet or the voice reference that now carries the rule, and retired the licence for a section-closing summary. Redrafted on 2026-09-26 by section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `4f936ddf` with its fix round at `bac21117`, so every live entry's `passage:` line quotes the text at `bac21117`. The `A` entry below is that section's, landing plan item 8's reconciliation of the over-parallel tell.

### C001
- key: When drafting a document in this voice, avoid every pattern this catalog names.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:3
- provenance: a5fce80 2026-08-18, the document review battery effort, whose Section 1 created this catalog and directed a pointer section in SKILL.md beside it so writer and reviewer work from one list.
- verdict: retire
- superseded-by: P001
- reason: SKILL.md:111-113 says when to load the catalog and this line says what the writer does with it, which are two moments. Collapsing them would put the writer's duty in a file the writer may not open. Superseded on 2026-09-22 by P001 (the prose register plan, section 2, which makes the writer's duty voice-independent; the verdict before it was keep).

### C002
- key: When reviewing a document in this voice, hunt the catalogued patterns by name and quote the offending passage.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:3
- provenance: a5fce80 2026-08-18, same effort; the prose-reviewer charter is dispatched with this file's path and is forbidden to hunt from memory when it cannot read the file.
- verdict: retire
- superseded-by: P002
- reason: The reviewer-side duty, including quoting the passage, has to live in the file the reviewer opens, and SKILL.md does not carry the quoting duty at all. Superseded on 2026-09-22 by P002 (the prose register plan, section 2, which makes the reviewer's duty voice-independent; the verdict before it was keep).

### C003
- key: State in each finding whether the defect is frequency and uniformity across the document or a single line.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:5
- provenance: a5fce80 2026-08-18, the catalog's opening frame, written so a reviewer can tell a pattern from an instance.
- verdict: keep
- reason: The surrounding clauses are the criterion, not decoration: one triad is a sentence and a triad in every paragraph is a signature is what tells the reviewer which finding to raise.
- passage: A finding is usually about frequency and uniformity rather than one line, and it says which it is.
- passage: one triad is a sentence, a triad in every paragraph is a signature.

### C004
- key: Use no em dashes.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:11
- provenance: a5fce80 2026-08-18; the spec directed that an item already on the NEVER DO list be named in one line here and pointed back, so the hunt list is complete.
- verdict: retire
- superseded-by: P009
- reason: The line states no rule of its own and named Section 6 as the owner at the extraction commit, Section 6 itself deferring to the kit's global style rule, so the chain to the doctrine is intact. Flipped from keep to rewrite at section 48's close under Standing Brief Amendment 4 on Chapter 36's hand-off: section 36's C045 landed SKILL.md line 77 as a pointer at the doctrine's style rule and its C046 removed the replacement list, so the line's claim that Section 6 owns the rule and the replacements no longer held. Lands at line 11 as '- Em dashes. Section 6's "No em dashes" pattern points at the doctrine's style rule, which owns the rule and the replacements.'; Section 6 names the ban and points at the doctrine for the rule and its replacements, so the chain this reason names stays intact; as authored, this reason's opener said the line names Section 6 as the owner, corrected in place at section 48's close. Superseded on 2026-09-22 by P009 (the prose register plan, section 2, which points the em-dash item at the doctrine's Style bullet directly; the verdict before it was rewrite).
- proposed: Line 11 keeps its item form and says that Section 6's pattern points at the doctrine's style rule, which owns the rule and the replacements.

### C005
- key: Write no rhetorical questions in body prose, no opening on one, and no question-form headers.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:12
- provenance: a5fce80 2026-08-18, with the cross-references corrected in ba1060b after a finishing review found two misattributions in this file.
- verdict: retire
- superseded-by: P004
- reason: All three attributions check out against Sections 8, 1 and 4, and the licensed self-answer device has to sit beside the ban or a reviewer flags a sanctioned device. Superseded on 2026-09-22 by P004 (the prose register plan, section 2, which makes the catalog the owner of the rhetorical-question ban; the verdict before it was keep).

### C006
- key: Avoid motivational and hype vocabulary such as unlock, leverage, empower, transform, game-changer, and world-class.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:13
- provenance: a5fce80 2026-08-18, the same one-line-and-point-back section, except that this item carried a copy of the word list rather than a pointer.
- verdict: retire
- superseded-by: P006
- reason: The copy has already drifted, six words here against eight at SKILL.md:105, and this line names no owning section while line 9 promises every item does. Making it a pointer removes the drift surface without losing the pattern name a reviewer hunts by. Lands at line 13 (section 48's close) as '- Motivational and hype vocabulary. Section 8's "No motivational language" rule owns the word list.', the six-word copy gone; the ruling A011 lands through it. Section 8's rule sits at SKILL.md line 100 at HEAD after section 36's rewrite at f02aa85, eight words as this reason says. Superseded on 2026-09-22 by P006 (the prose register plan, section 2, which makes the catalog the owner of the motivational-vocabulary ban; the verdict before it was rewrite).
- proposed: (via A011) Replace the shortened word list with a one-line pointer at Section 8's motivational-language ban, in the same form the em dash and rhetorical question items already take.
- baseline-test: yes

### C007
- key: Never stack more than one hedge on a single claim.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:14
- provenance: a5fce80 2026-08-18, same section.
- verdict: retire
- superseded-by: P010
- reason: The limit matches SKILL.md:116 exactly, so nothing about the rule changes; only the missing Section 8 attribution that line 9 promises is added, which is what makes the checkable examples reachable. Lands at line 14 (section 48's close) as '- Hedges stacked more than one deep on a single claim. Section 8's "No hedging stacked deep" rule owns the limit.', the item's own words unchanged; the tagged ruling A013 lands through it. Section 8's rule sits at SKILL.md line 107 at HEAD, the limit still matching exactly. Superseded on 2026-09-22 by P010 (the prose register plan, section 2, which points the hedge item at the voice reference; the verdict before it was rewrite).
- proposed: (via A013) Name Section 8 as the owner on the hedges line, as the other items in this section do.

### C008
- key: Do not signpost a closing section with "In conclusion" or "To summarize".
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:15
- provenance: a5fce80 2026-08-18, same section.
- verdict: retire
- superseded-by: P008
- reason: The two phrases are the pattern's own name and cannot drift, so they stay; only the missing Section 8 attribution is added. Lands at line 15 (section 48's close) as '- "In conclusion" and "To summarize" signposting on the closing section. Section 8 owns the ban.', the plain attribution rather than the quoted-lead form the other items take, since Section 8's own lead carries quotation marks; the tagged ruling A015 lands through it. Section 8's rule sits at SKILL.md line 102 at HEAD. Superseded on 2026-09-22 by P008 (the prose register plan, section 2, which makes the catalog the owner of the signposting ban; the verdict before it was rewrite).
- proposed: (via A015) Name Section 8 as the owner on the signposting-the-close line.

### C009
- key: Do not let three-item lists and three-clause sentences become the document's default cadence.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:22
- provenance: a5fce80 2026-08-18, the first catalogued tell, named in the spec's minimum list of patterns.
- verdict: keep
- reason: No finding. The rule is the cadence one, not a ban on triads, and its bound at line 27 keeps a genuine three-member set legal.
- passage: Three-item lists and three-clause sentences are the machine's resting cadence.

### C010
- key: Treat "The service is fast, reliable, and secure. It handles authentication, authorization, and auditing across the web, mobile, and API surfaces." as the triadic-rhythm tell.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:24
- provenance: a5fce80 2026-08-18; the spec's acceptance for this file required a before and after rewrite for every pattern.
- verdict: keep
- reason: The specimens are the acceptance rather than illustration. A finishing review raised as a Major that two patterns were described and not shown, and the fix was to add specimens, so retiring one re-creates a defect already adjudicated.
- passage: Tell: "The service is fast, reliable, and secure. It handles authentication, authorization, and auditing across the web, mobile, and API surfaces.
- flag: weak-reason

### C011
- key: Rewrite the triadic tell as "The service handles authentication and authorization. It also writes an audit record for every call, which is the part that matters when a customer disputes a charge."
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:26
- provenance: a5fce80 2026-08-18, same acceptance.
- verdict: keep
- reason: The after half is the half the finishing Major was about; a described pattern with no shown fix is what it named as unmet.
- passage: Rewrite: "The service handles authentication and authorization. It also writes an audit record for every call, which is the part that matters when a customer disputes a charge.
- flag: weak-reason

### C012
- key: The rewrite works because it drops one item, keeps two, and spends the saved words on why the second earns its place.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:28
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: This is the recipe, not commentary: without it the pair shows a fix and never names the move the writer repeats.
- passage: The rewrite drops one item, keeps two, and spends the saved words on why the second earns its place.

### C013
- key: When a real set has three members, write three.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:28
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: This is the carve-out that stops the cadence rule from becoming a ban on triads, and it already sits in nineteen words beside its threshold.
- passage: A real three-member set takes three.

### C014
- key: Raise the triadic-rhythm finding only when nearly every set in the document has three members.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:28
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. It is the threshold that makes the tell raisable and is the frequency half of the opening frame applied to this pattern.
- passage: The finding is a document where nearly every set has three.

### C015
- key: Do not use the "it is not X, it is Y" negation-then-correction construction.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:32
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: No finding. Note that this rule is the one line 81 of this same document violates, which is why C032 is a rewrite.
- passage: It is not X, it is Y" stages a reversal against a view no reader proposed.
- flag: stale

### C016
- key: Replace "This is not a configuration change. It is a change to how the system thinks about identity." with "The change moves identity resolution out of the config file and into the token itself."
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:36
- provenance: a5fce80 2026-08-18, the file's before-and-after acceptance.
- verdict: keep
- reason: Per C010, the specimen pairs are what a finishing review already ruled this file owes for every pattern.
- passage: Rewrite: "The change moves identity resolution out of the config file and into the token itself.

### C017
- key: Use the "However," pivot only against a real position a real reader holds, never against a straw position invented one clause earlier.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:38
- provenance: a5fce80 2026-08-18, written as the carve-out that keeps Section 6's licensed pivot from being flagged as this tell.
- verdict: keep
- reason: The family-resemblance sentence is the carve-out, and a ban read without it costs the writing skill its core rhetorical move. It is a different test from line 71, which asks whether the marker survives deletion.
- passage: The tell argues against a straw position invented one clause earlier.

### C018
- key: Vary paragraph and sentence length rather than writing every paragraph three sentences and every sentence the same length.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:42
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list as uniform paragraph and sentence length.
- verdict: keep
- reason: No conflict with SKILL.md:51, which sets a band of two to four sentences rather than a fixed three, so variation inside the band satisfies both. The pointer at Section 6 is already one line below, and the spread measurement at line 43 exists nowhere else.
- passage: Every paragraph three sentences, every sentence the same length.
- flag: unfounded

### C019
- key: Measure the tell by taking the sentence lengths in a section and looking at the spread; sentences all within a few words of each other read as generated.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:42
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. This is the catalog's whole contribution over the doctrine and Section 6, which both say to vary length and neither says how to measure it.
- passage: To measure the tell, take a section's sentence lengths and read the spread. Sentences all within a few words of each other read as generated.

### C020
- key: Three consecutive 26-to-31-word sentences, with the next two paragraphs built the same way, is the uniform-length tell.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:42
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: Per C010, and this specimen is also the only calibration of the spread measurement, showing what a too-narrow spread looks like on the page.
- passage: Three 23-word sentences in a row, paragraph after paragraph, is the tell.

### C021
- key: The rewrite merges two long sentences, then follows with "Every write lands in the audit table." and "That last part is what an auditor actually asks for."
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:47
- provenance: a5fce80 2026-08-18.
- verdict: retire
- reason: row 1064 (Uniform sentence length measurement) is a shrink, and it removes the worked rewrite. C019's landed measure and C020's landed calibration ("Three 23-word sentences in a row, paragraph after paragraph, is the tell.") still carry the act.
- passage: Every write lands in the audit table. That last part is what an auditor actually asks for.

### C022
- key: Do not put a bolded lead-in term on every bullet, especially on bullets carrying an argument.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:46
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: No conflict with SKILL.md:63, which says bullets are typically bold term plus explanation and is bounded to non-ranked field lists; SKILL.md:75 independently bars bullets for decomposing arguments, which is the same boundary this rule draws.
- passage: Every bullet opens on a **Bold term:** lead, argument bullets included, so the list reads as labels.
- flag: unfounded

### C023
- key: A list reading "Performance: Queries return faster. / Reliability: Fewer failures occur. / Cost: Spend goes down." is the bolded-lead-in tell.
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:55
- provenance: a5fce80 2026-08-18; this is one of the two patterns a finishing review found described rather than shown.
- verdict: retire
- reason: row 1065 (Bold lead-in overuse tell) merges this into the doctrine's rule-then-reason bullet, "A bold lead on every line turns argument into labels." The specimen is absorbed there.
- passage: - **Performance:** Queries return faster.
- flag: weak-reason

### C024
- key: Replace the label rack with prose: "The cache is keyed on tenant, so a cross-tenant read cannot hit. Eviction is manual... The cache is process-local and does not survive a restart."
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:59
- provenance: ba1060b 2026-08-18, the finishing pass, added as the fix for the Major that two of the fourteen patterns were described rather than shown.
- verdict: retire
- reason: row 1065 merge, absorbed by the same doctrine bullet, "The rule leads in bold in a catalog a reader scans, and plain in an argument.".
- passage: Rewrite: "The cache is keyed on tenant, so a cross-tenant read cannot hit. Eviction is manual, because nothing here changes often enough to earn a timer. The cache is process-local and does not survive a restart.
- flag: weak-reason

### C025
- key: Keep bullets and bold terms only where the reader will scan for that term later, as in a catalog entry or lookup table.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:61
- provenance: ba1060b 2026-08-18, added in the same finishing fix.
- verdict: retire
- reason: row 1065 merge. The doctrine's rule-then-reason bullet carries the scan test: "The rule leads in bold in a catalog a reader scans, and plain in an argument.".
- passage: Keep the bullets and the bold only where the reader will scan for that term later, as in a catalog entry or a lookup table.
- flag: unfounded

### C026
- key: Cut signposting and throat-clearing phrases such as "It is worth noting that", "importantly", "in essence", "at its core", "simply put", and "that said".
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:50
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: SKILL.md:92 bars two hand-holding phrases in a close; this line states the body-prose class and the deletion test that decides membership, which is the only place that test exists.
- passage: It is worth noting that", "importantly", "in essence", "at its core", "simply put", "that said". Each spends a clause telling the reader how to receive the next.
- flag: unfounded

### C027
- key: Test a signpost by deleting it; if the sentence is unchanged, it was throat-clearing.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:50
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. The test is what makes the phrase list open-ended rather than a closed enumeration a writer can route around.
- passage: The test is to cut it: if the sentence is unchanged, it was throat-clearing.

### C028
- key: Replace "It is worth noting that the migration is reversible." with "The migration is reversible."
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:54
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: Per C010; it is the cheapest pair in the file and shows the deletion test being run.
- passage: Rewrite: "The migration is reversible.

### C029
- key: Keep a contrast marker such as "However," when it has an antecedent, because removing it changes the logical relation.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:56
- provenance: a5fce80 2026-08-18, the survivor clause of the deletion test.
- verdict: keep
- reason: This is the exception the deletion test owes, and it is a different test from line 37: this one asks whether the marker survives deletion, that one asks whether the position it argues against is real.
- passage: A contrast marker with an antecedent, such as `However,`, survives the test, because removing it changes the logical relation.

### C030
- key: Do not write a paragraph that describes the structure of the section following it.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:60
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: No finding. Note that line 111's "Two notes for a reviewer" opener is this document's own instance of it, which is why C041 is a rewrite.
- passage: A paragraph previewing the structure of the section that follows, which the reader can see.
- flag: stale

### C031
- key: Delete a structural preview and start with the section's thesis sentence instead.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:60
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. It is the rewrite half of C030 and names the replacement, without which a writer deletes the preview and has no opener.
- passage: Delete it and open on the section's thesis.

### C032
- key: Allow one early scope statement saying what the piece will and will not cover, and flag previews repeated at the head of every section.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:81
- provenance: a5fce80 2026-08-18, the licensed exception for Section 2's scope statement.
- verdict: retire
- superseded-by: P015
- reason: Both the licence and the every-section threshold stay; only "That is a boundary, not a preview." goes, because it is an instance of the negation-then-correction construction this same file bars at line 31. A catalog that commits its own tell teaches the pattern it forbids. Lands at line 81 (section 48's close) as 'Section 2 licenses one narrow version: a scope statement early in the document that says what the piece will and will not cover, which draws a boundary rather than previewing the structure. The tell is the preview repeated at the head of every section.', the middle sentence gone and its distinction folded into the licence sentence as a clause. Superseded on 2026-09-22 by P015 (the prose register plan, section 2, which makes the scope-statement licence the catalog's own; the verdict before it was rewrite).
- proposed: Fold the boundary-versus-preview distinction into the licence sentence and delete "That is a boundary, not a preview.", keeping both the licence and the every-section tell.
- baseline-test: yes

### C033
- key: Do not close with a summary paragraph whose every sentence appeared earlier in different words.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:64
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: rewrite
- landed: 4b8969b section 48
- reason: The rule holds and does not conflict with SKILL.md:75, which governs a section close rather than the document close. The change is placement: the Section 6 licence sits at line 101 under a different tell, so a reviewer meeting this ban does not see its carve-out, and naming it here is what makes the stop readable with its exception. Lands at line 85 (section 48's close) as 'The summary that adds nothing, recognizable because every sentence in it appeared earlier with different words. Section 6's short summary paragraph closing a section is licensed. This tell is the close of the whole document.', two sentences after the ban; line 101's licence sentence stands word for word beside its own tell. Section 6's licence sits at SKILL.md line 71 at HEAD after section 36's rewrite. The passage is the ban's one sentence; the licence for a section-closing summary that followed it is retired with no successor under the prose register plan, section 2, since a section that opens with its thesis owes no closing restatement.
- proposed: Name Section 6's section-close summary as licensed beside the line 85 ban, so the stop is read with its exception rather than two sections apart from it.
- baseline-test: yes
- passage: A closing summary whose every sentence appeared earlier in different words.
- flag: unfounded

### C034
- key: Close by stating the end state the reader now has after applying the design, which is new information arrived at by the body.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:66
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: The line names Section 7 as the owner and adds the discriminator, that the end state is arrived at rather than repeated, which is what separates the licensed close from the tell above it.
- passage: The end-state close in `voice-scott.md` is the opposite move: it states what the reader now has after applying the design. That is new information the body arrived at, not repeated from it.
- flag: stale

### C035
- key: Replace "In summary, the design separates the two roles, restricts the permissions on each, and audits the boundary between them." with "The result is an operator who can run every report and cannot read a single card number."
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:70
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: Per C010.
- passage: Rewrite: "The result is an operator who can run every report and cannot read a single card number.

### C036
- key: Do not end every section on a one-line aphoristic moral set off alone.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:74
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: The "set off alone" recognizer is what separates an aphorism closing a section from an ordinary last sentence, and the once-versus-every-section threshold is the frequency bound the whole catalog runs on.
- passage: An aphoristic sentence, set off alone, telling the reader what the section meant. Once is emphasis. At the foot of every section it is a template.

### C037
- key: End a section on the concrete consequence instead of a moral.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:78
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. It is the replacement for the deleted moral, without which the rule says only what not to write.
- passage: Rewrite: end on the concrete consequence instead.

### C038
- key: Where a short summary paragraph closes a section, make it restate the section's conclusion about its subject, not a portable maxim that would fit any document.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:101
- provenance: a5fce80 2026-08-18, the licensed exception for Section 6's section-close summary.
- verdict: retire
- reason: The differentiator is the whole content of the carve-out; a bare pointer at Section 6 would leave the licensed summary and the one-line moral indistinguishable to a reviewer. Retired on 2026-09-22 with no successor by the prose register plan, section 2, which retires the licence for a section-closing summary, since a section that opens with its thesis owes no closing restatement; the verdict before it was keep.

### C039
- key: Avoid the generated-prose vocabulary set: delve, robust, seamless, comprehensive, streamline, crucial, figurative landscape, realm, myriad, testament to, figurative navigate, "in today's [adjective] world", and ensure where a plain verb serves.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:82
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list.
- verdict: keep
- reason: No conflict with C041. Line 105 is a recognizer list, not an instruction to avoid the words, and line 111 is its bound; the imperative reading came from the extraction, not the passage.
- passage: These words read as generated: `delve`, `robust`, `seamless`, `comprehensive`, `streamline`, `crucial`, `landscape` (figurative), `realm`, `myriad`, `testament to`, `navigate` (figurative), `in today's [adjective] world`, and `ensure` where a plain verb would do.

### C040
- key: Replace "In today's fast-moving compliance landscape, a comprehensive audit trail is crucial to ensuring seamless reporting." with a sentence asserting a fact about what an auditor needs.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:84
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: Per C010, and line 111's second note refers back to this pair when it says swapping the word and keeping the empty sentence fixes nothing.
- passage: Tell: "In today's fast-moving compliance landscape, a comprehensive audit trail is crucial to ensuring seamless reporting.

### C041
- key: Do not treat these words as banned; raise the finding on density and figurative use, since robust in statistics and ensure in a contract clause are correct.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:88
- provenance: a5fce80 2026-08-18, written as the bound on the vocabulary recognizer above it.
- verdict: rewrite
- landed: 4b8969b section 48
- reason: The note itself stays whole, counterexamples included, because they are what stops a correct use of robust or ensure being flagged. Only the "Two notes for a reviewer" opener goes, since it is this document's own instance of the structural-preview tell it bars at line 75. Lands at line 111 (section 48's close) with the opener gone and the line opening 'First, these words are not banned:', every other word unchanged; C042's recipe stands word for word.
- proposed: Delete the "Two notes for a reviewer" opener and let the two notes stand as written, keeping the counterexamples and the assert-a-fact recipe whole.
- baseline-test: yes
- passage: They are not banned: `robust` in statistics and `ensure` in a contract clause are right. The finding is density and figurative use.

### C042
- key: Fix a vocabulary tell by making the sentence assert a fact, not by swapping the word and keeping the empty sentence.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:88
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: The rewrite at C041 deletes only the paragraph's opener; this sentence is the fix recipe and is untouched.
- passage: Swapping the word fixes nothing. The rewrite works because it adds a fact.

### C043
- key: Do not build headers from one template such as repeated "Understanding X", all gerunds, or the same syllable count.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:92
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list as over-parallel headers.
- verdict: keep
- reason: No finding. Section 4 sets the header form and says nothing about headers being too alike, which is what this rule catches.
- passage: Headers built from one template, such as five sections all reading "Understanding X" or all gerunds. Forcing one shape bends a section to fit its label.
- flag: unfounded

### C044
- key: Replace headers "Understanding the Problem / Understanding the Solution / Understanding the Tradeoffs" with "The Failure / Split Permissions / Cost At Volume".
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:117
- provenance: a5fce80 2026-08-18.
- verdict: retire
- reason: row 1069 (Over-parallel headers tell) is a shrink, and it keeps one instance where the class is already named. C043's landed sentence still carries the "Understanding X" instance.
- passage: Rewrite: `Original Failure` / `Split Permissions` / `Cost At Volume`

### C045
- key: Write headers as short noun phrases with one case convention per document, and check separately that they are not too alike.
- class: mechanic
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:121
- provenance: a5fce80 2026-08-18.
- verdict: retire
- superseded-by: P018
- reason: The line already names Section 4 as the owner and states its own contribution, that the too-alike tell passes Section 4's checks; the parenthetical restating the form is what makes that claim readable in place. Superseded on 2026-09-22 by P018 (the prose register plan, section 2, which names the doctrine's heading bullet for a header's form and the voice reference for its case; the verdict before it was keep).

### C046
- key: Avoid comma-plus-participle tails such as ", ensuring that", ", allowing teams to", ", making it easy to", ", providing a foundation for".
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:98
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. Nothing else in the corpus names this construction, and the reason it is catalogued, that it appends a benefit without arguing for it, is a defect no other rule reaches.
- passage: It appends a benefit to a fact without arguing for it, and it stacks without limit.

### C047
- key: Replace "The gateway caches the token, reducing round trips and allowing downstream services to authorize locally, ensuring consistent latency." with two sentences naming the removed network hop.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:102
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: Per C010; it shows the stacked form and the two-sentence fix.
- passage: Rewrite: "The gateway caches the token. Downstream services authorize against the cached copy, which removes a network hop from every call after the first.

### C048
- key: Accept one participial tail in a document; treat three in a paragraph as the pattern.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:104
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: No finding. It is the frequency threshold that keeps a single legitimate tail from being raised as a finding.
- passage: One tail in a document is fine. Three in a paragraph is the pattern.

### C049
- key: Do not close by listing options, assigning each a merit, and declining to pick.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:108
- provenance: a5fce80 2026-08-18, named in the spec's minimum pattern list as the non-committal verdict.
- verdict: keep
- reason: No conflict with the doctrine's decision-ask rule, which requires a marked and argued recommendation and says a bare pick is not one. Presenting the options and getting the call is options plus a recommendation, which is what this rule asks for rather than what it bars.
- passage: A close that lists options, gives each a merit, and declines to pick.

### C050
- key: Replace "Both approaches have their merits, and the right choice depends on your specific needs and priorities." with "Take the queue," plus its cost and the reason it wins.
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:137
- provenance: a5fce80 2026-08-18.
- verdict: retire
- reason: row 1071 (Non-committal verdict tell) merges this into the doctrine. Its answer-first bullet ("A piece opens with its conclusion") and its "At a fork, lead with your recommendation" bullet carry the verdict close.
- passage: Rewrite: "Take the queue. It costs an extra service to run, and it is the only option that survives the warehouse being offline for a shift.

### C051
- key: Make the closing paragraph state the net result, and treat a document that reaches its last paragraph without a verdict as a defect against Section 7.
- class: rule
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:141
- provenance: a5fce80 2026-08-18.
- verdict: retire
- superseded-by: P019
- reason: The contribution over Section 7 is the reviewer's diagnosis, that a document without a verdict in its last paragraph usually did not have one, which turns a writing rule into a finding a reviewer can raise. Superseded on 2026-09-22 by P019 (the prose register plan, section 2, which names the doctrine's answer-first bullet as the rule a verdict-less close breaks; the verdict before it was keep).

### C052
- key: Do not follow a prose paragraph with a bullet list that repeats the same points as fragments.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:112
- provenance: a5fce80 2026-08-18; this is the second of the two patterns the finishing review found described rather than shown.
- verdict: keep
- reason: No finding. Its specimens and disposition at line 159 arrived in ba1060b as the fix for that Major.
- passage: A bullet list right after a prose paragraph repeats its points as fragments. It looks like structure and carries nothing new.

### C053
- key: A staged-rollout paragraph followed by Canada / United Kingdom / United States bullets restating its order is the tell; bullets carrying dates and owners the paragraph never had are not.
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:147
- provenance: a5fce80 2026-08-18, with the paired additive list and its disposition added in ba1060b.
- verdict: retire
- reason: row 1072 (Bullets restating the paragraph) is a shrink, and it removes the paired specimen lists. C054's landed sentence still draws the boundary: "Keep whichever carries the detail, such as a list of dates and owners the paragraph never had.".
- passage: - **Canada:** 3 March, owned by Priya.

### C054
- key: Keep whichever of the paragraph and the list carries the detail.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:112
- provenance: ba1060b 2026-08-18, added in the finishing pass as the fix for the described-rather-than-shown Major.
- verdict: keep
- reason: The middle sentence a compression would drop is the one that walks the paired specimens and draws the boundary C053 names, and the whole line is an adjudicated review fix.
- passage: Keep whichever carries the detail, such as a list of dates and owners the paragraph never had.

### C055
- key: Cut the list where it would only re-say the sentence.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:112
- provenance: ba1060b 2026-08-18, same fix.
- verdict: keep
- reason: It is not C054 restated: C054 decides which member to keep when both carry something, and this decides the case where the list carries nothing, which C054 alone does not dispose of.
- passage: Where the list would only re-say the paragraph, cut it.

### C056
- key: Avoid weightless intensifiers: truly, really, incredibly, highly, vital, essential, powerful, and significantly with no figure behind it.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:13
- provenance: a5fce80 2026-08-18.
- verdict: keep
- reason: The line names Section 8 and says why it reaches further, that the adverbial form survives the adjective ban by attaching to ordinary words. Dropping "significantly" to leave a pointer would break the by-name hunt list for the one word a reviewer meets most.
- passage: - Hype adjectives and weightless intensifiers unsupported by a figure: `truly`, `really`, `incredibly`, `highly`, `vital`, `essential`, `powerful` and `significantly` among them.
- flag: stale

### C057
- key: Replace "This is a highly effective approach that significantly reduces load." with "The approach cuts read load on the primary by about 60 percent at peak."
- class: rationale-example
- source: plugins/grimoire/skills/scott-writing-style/references/ai-tells.md:165
- provenance: a5fce80 2026-08-18.
- verdict: retire
- reason: row 1059 (Hype and generated vocabulary lists) shrinks the three sections to one list plus the add-a-fact reason. The figure requirement is carried by C056's landed bullet ("unsupported by a figure") and by C042's "The rewrite works because it adds a fact.".
- passage: Rewrite: "The approach cuts read load on the primary by about 60 percent at peak.

### P001
- key: Avoid every pattern this catalog names before finishing a draft, whatever the voice.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:3
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The writer's duty, now voice-independent: the register governs every piece, so the catalog reads over every draft rather than over the operator's voice alone.
- passage: A writer avoids them before finishing a draft; a reviewer hunts them by name and quotes the passage, whatever the voice.

### P002
- key: When reviewing any piece, hunt the catalogued patterns by name and quote the offending passage, whatever the voice.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:3
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The reviewer's duty with the quoting, voice-independent for the same reason; the prose-reviewer charter's tell hunt runs whatever the voice and reads this file for its list.
- passage: A writer avoids them before finishing a draft; a reviewer hunts them by name and quotes the passage, whatever the voice.

### P003
- key: Treat each item in the Banned outright list as a finding on one instance rather than a frequency, and read this catalog as its owner except for the two items that point elsewhere.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:9
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The block's frame. The items are flat bans rather than cadence tells, so the frequency test at the catalog's head does not apply to them, and the catalog owns them because the skill that owned them is superseded.
- passage: Each item here is a finding on one instance rather than on frequency.

### P004
- key: Write no rhetorical questions in body prose, no opening on one, and no question-form heading, the self-answer device at most once per document being the one licensed form.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:11
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: Owned here now. The question form's one home, a table's column heading, is the doctrine's heading bullet's and is pointed at rather than restated.
- passage: - Rhetorical questions in body prose, an opening on a question, and a question-form heading other than a table's column headings. The one licensed form is the self-answer device (`"The answer to solve this? Impersonation."`), at most once per document.

### P005
- key: Use no emoji.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:12
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1057 (Emoji ban), dropped under the mechanism cut.
- passage: Emoji, anywhere.
- ruled: cut 2026-09-30

### P006
- key: Avoid motivational vocabulary such as unlock, leverage, empower, transform, revolutionize, game-changer, world-class and cutting-edge.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:13
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: Owned here now with the superseded skill's eight-word list, written as open with "among them" since the list does not close the class.
- passage: Motivational vocabulary: "unlock", "leverage", "empower", "transform", "revolutionize", "game-changer", "world-class
- passage: cutting-edge" among them.

### P007
- key: Do not use hype adjectives unsupported by a figure; "significant" stays where the figure that justifies it follows.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:14
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1059 merges the hype-adjective ban and the weightless intensifiers into one bullet, and C056 is the survivor. Its "unsupported by a figure" carries the carve-out that "Significant" stays where a figure follows.
- passage: Hype adjectives unsupported by a figure. "Significant" stays where its figure follows.

### P008
- key: Do not signpost a closing section with "In conclusion" or "To summarize"; the final section states the result.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:15
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: Owned here now; the two phrases are the pattern's own name and cannot drift.
- passage: In conclusion
- passage: To summarize" signposting on a closing section. The final section states the result.

### P009
- key: Use no em dashes.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:16
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: A pointer at the doctrine's Style bullet, which owns the rule and the replacements, listed so the hunt list is complete.
- passage: - Em dashes, which the doctrine's Style bullet owns.

### P010
- key: Never stack more than one hedge on a single claim.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:17
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The catalog owns the stacked-hedge limit outright. The hunt runs whatever the voice, and a piece naming no voice reference would otherwise meet no limit at all. C072 under the SKILL.md heading above retires into it, and the voice reference routes a writer here rather than restating the rule.
- passage: Hedges stacked more than one deep on a single claim. One hedge claims confidence, and a stack claims nothing.

### P011
- key: Distinguish this tell from the "However," pivot the voice reference licenses, which argues against a position a real reader holds.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:39
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The carve-out's owner moved with the pivot into the voice reference, and the sentence points there; the test that separates the licensed pivot from the straw-position tell is unchanged.
- passage: The `However,` pivot `voice-scott.md` licenses is different: it argues against a position a real reader holds.

### P012
- key: Read the positive rule, that sentence length varies, from the doctrine's plain-prose bullet.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:45
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1064 shrink drops the sentence saying where else the rule is said. The doctrine's plain-prose bullet carries the positive rule: "Vary sentence length.".
- passage: The doctrine's plain-prose bullet (Directness and Register) states the positive rule, that sentence length varies.

### P013
- key: Read the licence for the bold-term form, and its bound, from the doctrine's rule-then-reason bullet.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:53
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The plan's Approach names the bold-term licence as the same licence with the same bound as the register's rule-then-reason move, so that bullet is cited as the owner of the bound rather than the superseded skill's list rule.
- passage: The doctrine's rule-then-reason bullet owns the rule and its bound.

### P014
- key: Treat "Remember:" and "The takeaway is:" on a close as the signposting tell, judged by the same deletion test.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:67
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The superseded skill's closing-specific ban, folded into the signposting entry under the plan's classification, since the deletion test already decides it.
- passage: The hand-holding forms on a close, "Remember:
- passage: The takeaway is:", are the same tell and fail the same test.

### P015
- key: Allow one early scope statement saying what the piece will and will not cover, and flag previews repeated at the head of every section.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:83
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The licence is the catalog's own: the superseded skill's second-move rule that granted it is replaced by the answer-first bullet, which says nothing about scope statements, and a scope statement is a boundary rather than a preview by the entry's own test.
- passage: An early scope statement of what the piece will and will not cover is licensed, since it draws a boundary. The tell is the preview repeated at the head of every section.

### P016
- key: Distinguish the restating close from the end-state close the voice reference carries, which states new information the body arrived at.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:89
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The end-state close is a voice rule and moved with the voice, so the sentence points there. It stays a pointer rather than a licence, since a piece in another voice takes no end-state close and the tell reads the same.
- passage: The end-state close in `voice-scott.md` is the opposite move: it states what the reader now has after applying the design. That is new information the body arrived at, not repeated from it.

### P017
- key: "leverage" sits in the Banned outright list above.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:105
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1059 shrink. The pointer was only a within-file pointer, and `leverage` now sits in the Banned Outright motivational bullet (P006), which is the same list.
- passage: `leverage` is in the Banned Outright list above.

### P018
- key: Read what a header names from the doctrine's heading bullet and its case from the voice reference, and check separately that the headers are not too alike.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:121
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The two checks this tell passes are owned in two places, the form by the register and the case by the voice, and the sentence names both.
- passage: A header set can pass the doctrine's heading bullet and the case `voice-scott.md` sets and still be this tell.

### P019
- key: Treat a close with no verdict as a defect against the doctrine's answer-first bullet as well as a tell, since a piece opens with its verdict.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:141
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: Under the register the verdict opens the piece, so the diagnosis reads that a document with none at its close usually never had one to open with. The superseded skill's net-result close is a voice rule and no longer the defect's owner.
- passage: The doctrine's answer-first and fork bullets own the rule.

### P020
- key: Read the ban on hype adjectives unsupported by a figure from the Banned outright list above.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:163
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1059 merges the intensifiers into the hype bullet, and C056's landed bullet is the survivor. The within-file pointer is now redundant.
- passage: This is the adverbial form of the Banned Outright hype-adjective ban, and it slips past that ban by attaching to ordinary words.

### A002
- key: Do not read a standard name reused for a recurring section as the over-parallel tell; it is the doctrine heading bullet's own rule.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/ai-tells.md:119
- provenance: docs/plans/claude-kit_corpus-compression_spec_v1.md section 11, 2026-09-26, the reconciliation plan item 8 orders between this tell and the heading bullet's fifth trait.
- verdict: keep
- reason: Plan item 8 gives the doctrine's heading bullet a fifth trait, a recurring section takes a standard name across pieces. Without this boundary a reviewer applying the tell would flag the same "Test Coverage" section across pull requests as headers too alike, and the two rules would contradict. The tell is every heading in one piece bent into one shape. The standard name is one heading kept stable across pieces.
- passage: A standard name reused for a recurring section across pieces, such as "Test Coverage", is never this tell.

## plugins/grimoire/skills/prose-register/SKILL.md

This document is the `prose-register` skill body: the recipe for applying the doctrine's structure bullets and checking them, the scaling that decides how much of the register a piece takes, the routing of a `Voice:` value to its reference, and the pointer at the tells catalog. It owns the moments of writing or reviewing any prose for a reader beyond a single passage and of any piece that names a voice, and it keeps out the rule (the doctrine's), the sentence bars (writing-skills') and the review procedure (the prose-reviewer charter's). Load class: named-trigger, per its description.

Written on 2026-09-22 by section 2 of `docs/plans/claude-kit_prose-register_spec_v1.md` (`P` entries below). Redrafted on 2026-09-26 by section 9 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `41e70e7b` with its fix round at `5288cfb5`, so every live entry's `passage:` line quotes the text at `5288cfb5` and the `flag:` lines record that pass's flags. Amended by `docs/plans/claude-kit_direction-and-brief_spec_v1.md` section 3 on 2026-10-25, which added the Plan Brief section: P001 rewritten to its passage as it now reads, and DB001 to DB004 added under the plan's letters DB for the brief as a projection with its seven parts, its register and bound, its path and the steps that write and refresh it, and the sentence separating it from the other briefs. Its round 1 fix added DB005, for a part whose source is empty, and moved DB002 to DB004 to the line the Plan Brief paragraph now sits on. Amended by `docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md` section 1 on 2026-11-11, which added the Changelog Entry section: P001 rewritten to its passage as it now reads, and BK001 to BK008 added under the plan's letters BK for the entry as a projection, its header, its five parts and their sources, the `None recorded.` rule, the Out of Scope routing, the register, bound and disclosure rule, the no-plan form, and the shared part shape with the owners of the folder and the write. Amended by `docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md` section 1 on 2026-11-17, which gave the brief's labels Title Case and rewrote the Changelog Entry section to the listed form: DB001 and BK001 to BK008 rewritten in place, BK001, BK003, BK006 and BK008 as splits whose reversed halves CE003 and CE007 record, and CE001 to CE007 added under the plan's letters CE for the title's form, Title Case labels, a part's own line, the What Changed list, the other parts' lists, the example entry and the absent byte bound. Amended by `docs/archive/grimoire_cold-read-restores_spec_v1.md` section 2 on 2026-12-10, which restored the units the architect seat's review named: P007, DB002, DB005, BK001, BK002, BK003, BK005, BK007, CE001 and CE002 returned to their text before the cut, each passage quoting the restored words, and DB001, BK004, BK006 and CE003 rewritten to their passages as they now read, each with its `source:` line re-pointed to where its passage now starts. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 on 2026-12-11, which added the Technical Document and User Guide sections after the Changelog Entry section: P001 rewritten to its passage as it now reads, and CW001 to CW005 added under the plan's letter CW for each form's reader and parts, what each leaves out, and the source both are read from. The sections sit below every older passage, so no `source:` line moved. Its fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33, rewrote CW004 in place to its key, provenance, reason and passage as they now read: a user guide may show a command the person types, and a path only where the person must open a file. The words change within line 98, so no line of the source moved. Amended by that plan's section 5 on the same day, on the operator's words of 2026-12-11 recorded in that plan's Section 5, which added the QA Test Guide section after the User Guide section: P001 rewritten to its passage as it now reads, and CW006 to CW008 added under the plan's letter CW for the guide's reader and parts, its test cases, and its words and the source of each expected result. The section sits below every older passage, so no `source:` line moved. Its fix round 1 on the same day rewrote CW008 in place to its key, provenance, reason and passage as they now read: the guide may show a command the tester types, and names no credential, internal host or weakness's detail. The words change within line 114, so no line of the source moved. Amended by that plan's finishing pass on the same day, on review findings the orchestrator confirmed, which added CW009 for the bar on a credential, an internal host and a weakness's detail in the Technical Document and User Guide forms. The words change within lines 87 and 98, so no line of the source moved. Amended by `docs/archive/grimoire_skills-text-fixes-third-batch_spec_v1.md` section 1 on 2026-12-23, which settles the Out of Scope routing against the bar on a security weakness's detail: BK005 rewritten to its passage as it now reads. The words change within one line, so no line of the source moved.

### P001
- key: Hold the recipe, the scaling, the voice references, the tells catalog, the plan brief, the changelog entry, the technical document, the user guide and the QA test guide in this skill, and keep out the rule, the sentence bars and the review procedure, each owned elsewhere.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:8
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog. Amended by `docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md` section 1 2026-11-11, which names the changelog entry among what the skill holds. Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Amended by `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, which names the technical document and the user guide among what the skill holds. Amended by that plan's section 5 on the same day, which names the QA test guide among them.
- verdict: rewrite
- reason: The scope statement is a gating definition written against its exclusions, so a sentence that states a rule, a bar or a review step is routable to its owner on sight. Without the exclusions the skill would drift into restating the doctrine, which is the one-owner defect the plan's Approach names. The list names each form the skill states, so a reader looking for the changelog entry's form learns from the first paragraph that it is here.
- passage: This skill holds the recipe, the scaling, the voice layer, the tells catalog, the plan brief, the changelog entry, the technical document, the user guide and the QA test guide.
- landed: c2ea420f0 section 1
- landed: ea0de55a section 6
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3

### P002
- key: Apply the answer-first bullet by moving each unit's arrived-at point to its front, check it by reading first sentences alone, and take the marketing override only from a declaration on the piece, withholding that bullet alone.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:16
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The writer's move and the reviewer's check for the doctrine's answer-first bullet, which the doctrine states and this skill never restates. The override's three parts sit here so the reviewer reads a declaration rather than infers one, and a piece with none takes the bullet.
- passage: **The answer comes first, at every scale.** The writer reads the last sentence of the piece and of each section, paragraph and bullet, and moves a point found there to the front. The reviewer reads first sentences alone, and one missing its unit's point is a finding. Marketing copy takes the override only by declaring itself so in one sentence on the piece. The reviewer then withholds this bullet alone.

### P003
- key: Place a heading only after naming what a reader would open the piece to find there, name it as a noun phrase, keep the question form for table columns, and check the headings as a table of contents.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:17
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The recipe's header guidance, carried here under the heading bullet. The noun-phrase form and the bans on question-form and imperative headings that the superseded voice skill stated are this item's, since the doctrine's bullet places the question form in a table column and says nothing more about form.
- passage: **Structure follows what the reader will look for, never the word count.** A heading is never a question or an instruction. The reviewer reads the headings alone as a table of contents, and a heading naming nothing a reader looks up is a finding.
- flag: stale

### P004
- key: Write the rule and its reason as consecutive sentences, read each rule for a reason riding inside its clause, bold a lead only where the passage is a catalog, and check a bolded passage as a list of labels.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:18
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The writer's move and the reviewer's check for the rule-then-reason bullet. The catalog-versus-argument decision is made before bolding so the bound rides with the move, which is the plan's reason for stating the bound in the same sentence as the licence.
- passage: **A rule is stated, then its reason, as separate sentences.** The writer hunts each rule for a "because" or a "so that" riding inside it. Bold leads a reader would not scan are a finding, and so is a reason inside its rule.

### P005
- key: Write the rule and reason first, add at most one case as the closing sentence marked illustrative where it could be taken for the boundary, write an open list as open, and hunt the four opposite shapes.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:19
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog. Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- reason: The writer's move and the reviewer's check for the case-lands bullet. The open-list clause points at writing-skills' close-every-enumeration rule rather than restating it, since that skill owns the closure of a fact base's lists.
- passage: **A concrete case lands a passage and never leads one.** The reviewer hunts a leading case, a second case where one would do, an unmarked case passing for the boundary, and a closed list whose class is open.
- landed: 241d6a4e section 6

### P006
- key: Supply for each claim what the reader would need to verify it from where they sit, the number, the name, the path and the status, and check claims from the piece alone.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:20
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The writer's move and the reviewer's check for the checkable-claim bullet; the status marking is Verify before you claim's and is pointed at.
- passage: **A claim is written in the form a reader can check.** The reviewer checks claims from the piece alone, and one needing a research pass is a finding.

### P007
- key: Decide how much of the register a piece takes by two readings: whether a reader will open it to look something up, and whether it carries an argument or a catalog.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:22
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The scaling's two readings are what let a writer place any piece without a list of artifact kinds, which the operator's decision of 2026-09-18 bars from closing. The doctrine's scaling bullet fixes what its three sizes take and names this section as the owner of the rest.
- passage: Two readings set a piece's share: is it looked up, and does it carry an argument or a catalog?

### P008
- key: Give a passage the rule, its reason and at most one case with plain leads; a short list the same with bold leads; a titled piece those plus the title's own rule; and a document every layer.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:26
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The four combinations of the two readings, each naming artifact kinds as instances. The title's own rule is stated here because the doctrine's scaling bullet names it and leaves its content to the recipe.
- passage: **Not looked up, an argument.** A passage, with plain leads.
- passage: **Not looked up, a catalog.** A short list: a passage with a bold lead and its reason on each item.
- passage: **Looked up, an argument.** A titled piece: a passage plus a title stating its point, and headings only where the heading bullet places them.
- passage: **Looked up, a catalog.** A document: a titled piece plus every heading and column the heading bullet governs, and bold catalog leads.

### P009
- key: Make the two readings per piece and again per passage, treat the named artifact kinds as instances of a combination rather than the boundary, and let the voice layer ride on whichever combination the piece takes.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:31
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: Closes the combinations' enumeration with its class, per writing-skills, so a kind named nowhere still takes the readings, and states that the voice is orthogonal to size, which is what keeps the voice reference out of the scaling.
- passage: The readings are made per piece and again per passage. The voice layer rides on any combination.
- landed: 241d6a4e section 6

### P010
- key: Route `Voice: scott` to `references/voice-scott.md`, admit voice rules only to a voice reference, give every other `Voice:` value the register alone, and add a reference for a new name as a sibling file under the same admission.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:35
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The voice layer's routing and its gating admission. The admission is written against the three exclusions so a structure rule, a sentence rule or a tell cannot re-enter through a voice file, which is how the superseded skill came to mix all four.
- passage: `Voice: scott` names `references/voice-scott.md`, the operator's voice, and every other `Voice:` value names no reference and takes the register alone. A voice reference admits only rules that change with whose name is on the piece, never a structure rule, a sentence rule or a tell. A new name's reference is a sibling file under `references/` under the same admission, added when a piece needs it.

### P011
- key: Read `references/ai-tells.md` before finishing a draft and hunt its patterns by name when reviewing, whatever the voice.
- class: pointer
- source: plugins/grimoire/skills/prose-register/SKILL.md:39
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog. Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- reason: The writer's and reviewer's duties toward the catalog, stated in the skill the catalog now sits in. Both duties are voice-independent, which the superseded skill's pointer was not.
- passage: A writer reads `references/ai-tells.md`, the catalog of machine-written tells the other rules leave standing, before finishing a draft. A reviewer hunts them by name and quotes the passage, whatever the voice.
- landed: 241d6a4e section 6

### DB001
- key: Write a plan brief as a projection of the plan document into seven labelled parts in a fixed order, each a bold label ending in a period and one or two sentences drawn from a named plan section, never as a fresh composition.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:39
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25, the kit half of spec 4 of the standup program in the Channels repository, whose sketch has "every plan carry a seven-line brief" the operator's page shows in place of the plan document; the plan's Intent refuses a brief composed fresh, "because the plan's Intent, Goal and Assumptions already hold five of its seven parts, and a second composition drifts from the first". Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, which gave the labels Title Case. Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten on 2026-12-10 by section 2 of `docs/archive/grimoire_cold-read-restores_spec_v1.md`, the cold-read restores, to the passage as it now reads.
- verdict: rewrite
- reason: The brief is read where the plan document cannot be opened, so it must say what the plan says, and a projection with a named source per part is checkable against the plan while a composition is not. The parts are listed with their sources so a writer fills slots rather than summarizes, the positive-recipe form writing-skills gives a wrong-shaped output. The label-and-period shape is the program mockup's, which renders each part as a label with sentences, so the broker's rendering and the file agree. The labels' letter case is CE002's. The order ends on `Serves` because the page shows that part as the plan's direction and a plan serving none reads `None.` there, flagged and never blocked.
- passage: A plan brief is a projection of its plan into seven labelled parts, never a fresh composition. Each part is a bold Title Case label ending in a period, then one or two sentences. The parts, in order, with the plan section each is drawn from:
- passage: - **Serves.** The `Serves:` line, the item's words or `None.`
- landed: 4bf64741d section 1
- landed: ea0de55a section 6
- landed: e857d9353 section 2

### DB002
- key: Open the brief with `# Brief: <plan title>`, write it in the doctrine's client-briefing register addressed to the operator with no `Voice:` layer and every internal identifier resolved, and bound it to about 1,500 bytes by `wc -c`.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:51
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25; the register and the bound are defaults that plan's Assumptions record, the register because the voice layer is for a piece carrying the operator's name and this one is written to the operator, the bound because the program mockup renders each part as a label with sentences rather than seven lines.
- verdict: keep
- reason: The reader is the operator on a phone with no session context, which is the client-briefing register's reader, and the doctrine owns that register so the skill names it rather than restating it. No `Voice:` layer because P010's admission keeps voice rules to a piece under the operator's name, and the brief is addressed to the operator, not signed by them. The bound is what fits the page's brief field and a phone screen, and `wc -c` is the same instrument brainstorming's step 9 bounds the Intent record by. The title line gives the broker and a reader one anchor naming the plan.
- passage: The first line is `# Brief: <plan title>`. The brief takes the doctrine's client-briefing register, addressed to the operator, with no `Voice:` layer, so every internal identifier is resolved to what it does. It is bounded to about 1,500 bytes by `wc -c`, since the operator reads it on a phone in place of the plan.

### DB003
- key: Keep the brief at `docs/briefs/<plan stem>.md`, moving to `docs/archive/briefs/` with its plan, written by brainstorming step 9 at plan open and refreshed by finishing-work step 6 from the closed plan.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:53
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25; the folder is a default that plan's Assumptions record, chosen over the sketched `docs/plans/briefs/` because the em-dash write guard exempts every file under `docs/plans/` and the brief is operator-facing.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The folder sits outside `docs/plans/` so every plan sweep in the kit and the broker is untouched, the plan-path pattern never admits a brief as a plan, and the em-dash guard and the whole-tree sweep both reach it. The stem ties the brief to its plan by name with no index. The two steps are named here because this section states the artifact and the owning map routes the write and the refresh to those skills, and a writer reading only this section learns when the file is touched. The refresh is finishing-work's because the Chapters and their `Assumptions:` lines change during the run, and that pass is where every record is finalized before the pull request goes ready.
- passage: It lives at `docs/briefs/<plan stem>.md`, the stem being the plan file's name without `.md`, and moves to `docs/archive/briefs/` with its plan, as `curating-docs` states. `brainstorming` step 9 writes it at plan open, and `finishing-work` step 6 refreshes it from the closed plan.
- landed: 241d6a4e section 6

### DB004
- key: Treat the decision brief, the dispatch brief and the kaizen brief as artifacts distinct from the plan brief.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:53
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 2026-10-25; the plan's scout sweep searched every existing use of the word brief in the tree and found these three.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The kit already uses "brief" for three other things, so a reader meeting the word in a dispatch or a kaizen note would otherwise look here for its form. One sentence naming each by what it is keeps the four apart without this section owning any of the other three.
- passage: The decision brief, the dispatch brief and the kaizen brief are different artifacts: a question put to the operator, a subagent's instructions and the kaizen skill's note, none of them a plan brief.
- landed: 241d6a4e section 6

### DB005
- key: Where a brief part's source section is empty or absent, say so in that part's own sentence rather than filling it from another part's source.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:49
- provenance: docs/plans/claude-kit_direction-and-brief_spec_v1.md section 3 round 1 2026-10-25, from a review Minor that the parts name one source each and say nothing where that source holds nothing, as a plan with no `## Assumptions` or a Goal-only Intent does.
- verdict: keep
- reason: A writer facing an empty slot borrows from the nearest full one, and the brief then says one thing twice while hiding that the plan never stated the other, which is the gap the operator most needs to see. Saying so in the part keeps every part a projection of its own source and makes the absence visible on the page.
- passage: A part whose source is empty or absent says so in its own sentence rather than borrowing from another part's source.

### BK001
- key: Write a changelog entry as a projection of its finished plan into a header and five labelled parts, addressed to a person who uses or checks the product and has read neither the plan nor the repository.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:55
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11, on the operator's ask of 2026-11-11 recorded in that plan's Intent, after a tester checking a product met changes no document he reads had told him of. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, a split that keeps the projection and its reader, the parts' one-line shape being reversed by CE003.
- verdict: rewrite
- reason: The readers are a tester, the team and the operator scrolling back, none of whom opens the plan, so the entry must say what the plan says in their terms. A projection keeps it checkable against its plan, as the plan brief's DB001 argues, and the form sits beside the brief because both are projections of one document.
- passage: A changelog entry is a projection of a finished plan into a header and five labelled parts. It is addressed to a person who uses or checks the product and has read neither the plan nor the repository.
- landed: 4bf64741d section 1

### BK002
- key: Open the entry with `# Change: <title>`, then the header lines `Date:`, `Product:`, `Kind:` (one of `new`, `changed`, `fixed`, `removed` and `withdrawn`), `Plan:` (the archived plan path or `none`) and, on a correcting entry only, `Corrects:`, with a `Corrected by:` line, where one is gained, as the last header line.
- class: mechanic
- source: plugins/grimoire/skills/prose-register/SKILL.md:55
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11; the plan's Established Practice Weighed names Keep a Changelog's fixed change kinds as the model for `Kind:`. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, which names the title line's slot `<title>` and states the title's form in CE001.
- verdict: rewrite
- reason: A fixed kind lets a reader scan for what was removed or fixed without reading every entry. The `Plan:` line names the archived path because that is the path the plan keeps once the entry is read, and it is known before the archive. `Corrects:` and `Corrected by:` exist because the folder is append-only (BK002 under the curating-docs ledger's SKILL.md heading), so a correction is a new entry and the pair links the two. The `Corrected by:` line sits last so the header lines an entry is written with keep their order when it gains one. The `# Change: ` opening stays because `plugins/grimoire/scripts/changelog.js` reads it, and the title after it takes the form CE001 holds.
- passage: Its first line is `# Change: <title>`.
- passage: Four header lines follow, in this order, and a correcting entry adds a fifth, `Corrects:`:
- passage: - `Date:` the day the entry is drafted, as `YYYY-MM-DD`.
- passage: - `Product:` one of the product names the changelog folder's README lists.
- passage: - `Kind:` one of `new`, `changed`, `fixed`, `removed` and `withdrawn`.
- passage: - `Plan:` the plan's archived path, `docs/archive/<plan file name>`, or `none`.
- passage: - `Corrects:` the entry this one corrects, on a correcting entry only.
- passage: A `Corrected by:` line, where an entry gains one, is its last header line.
- landed: 4bf64741d section 1

### BK003
- key: Write the five parts in order, each opening with a bold label ending in a period, drawn from the named plan sections: What Changed, Why, By Design, What to Check and Not Included.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:63
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11; the plan's Intent records that the tester's questions were what to test again and whether a behavior was intended. Amended by the finishing pass of docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md 2026-11-12, which has What changed draw on the section Chapters' `Completed:` and `Decisions / Surprises:` lines, since `Recap:` is a finishing Chapter field and the entry is drafted before that Chapter exists. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, a split that keeps the parts, their order and their sources, the one-line shape being reversed by CE003 and the parts' lists stated in CE004 and CE005.
- verdict: rewrite
- reason: Each part answers one question the tester asked or the operator scrolling back asks, and naming its source makes the writer fill slots from the plan rather than summarize, the positive-recipe form writing-skills gives a wrong-shaped output. By Design draws on every place a plan records an intended limit, since an intended oddity is what a tester otherwise files as a defect.
- passage: and its text follows on that line or on the lines under it. The parts, in order, with the plan section each is drawn from:
- passage: - **What Changed.** A list with one item for each change a user now sees or can do, from `## Goal` and the `Completed:` and `Decisions / Surprises:` lines of the Chapters the plan's sections closed.
- passage: - **Why.** One sentence, from the frame in `## Intent`.
- passage: - **By Design.** Behavior that may look like a defect and is intended, from what `## Intent` says done does not need, `## Out of Scope`, `## Assumptions`, and the Chapters' `Decisions / Surprises:` and `Assumptions:` lines.
- passage: - **What to Check.** A list of where to look and what to test again, one check to an item, from the Chapters the plan's sections closed.
- passage: - **Not Included.** A list of what the plan left out, from `## Out of Scope`.
- landed: 4bf64741d section 1

### BK004
- key: Where the plan records no intended oddity, write By Design as `None recorded.`
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:73
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11; the plan's Assumptions record that plans often name no intended oddity, read from the call transcript behind its Intent. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, which writes the part's name in Title Case. Retired by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 2 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- reason: The tester's questions were about behavior no plan had specified, so the part cannot promise an answer for every surprise. A guess dressed as intent would tell a tester to stop reporting a real defect. The sentence leaving out an oddity known only from the code stays cut, with its reason.
- passage: Where the plan records no such behavior, By Design reads `None recorded.` and nothing is invented.
- landed: 4bf64741d section 1
- landed: 241d6a4e section 6
- landed: e857d9353 section 2

### BK005
- key: Route each `## Out of Scope` item to one part: to By Design where it leaves behavior a user will meet looking broken or odd, and to Not Included where it is a feature the plan did not build, save an item that tells a reader what still passes a security refusal, which is left out.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:73
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, which writes the parts' names in Title Case. Rewritten by section 1 of `docs/archive/grimoire_skills-text-fixes-third-batch_spec_v1.md` on 2026-12-23, from kaizen note 1826, which states that the bar on a security weakness's detail wins.
- verdict: rewrite
- reason: Out of Scope feeds both parts, so without a rule one item would land in both or in whichever the writer reached first. The test is what the reader meets: an odd behavior needs the word that it is intended, and an absent feature only needs naming. An item naming what a security refusal still lets through met this rule and BK006's bar with opposite orders, and the bar wins because a published entry cannot be called back. An ordinary validation limit is no security weakness, so it keeps its part.
- passage: An `## Out of Scope` item goes to one part. One that leaves behavior a user will meet looking broken or odd goes to By Design, and one that is a feature the plan did not build goes to Not Included. The bar below on a security weakness's detail wins over this rule, so an item that tells a reader what still passes a security refusal is left out of the entry.
- landed: 4bf64741d section 1; b108d7400 section 1; c30d5e456 section 1

### BK006
- key: Write the entry in the client-briefing register with no `Voice:` layer, and name no customer, person, credential or internal host, nor any detail of a security weakness beyond that one was fixed.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:75
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, a split that keeps the register and the disclosure rule, the byte bound being reversed by CE007. Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text. Rewritten on 2026-12-10 by section 2 of `docs/archive/grimoire_cold-read-restores_spec_v1.md`, the cold-read restores, to the passage as it now reads.
- verdict: rewrite
- reason: The reader stands outside the session and the code, which is the client-briefing register's reader, and the entry carries no one's name, so no voice applies. The entry lands in the repository and may later be published, so it carries nothing a stranger reading it should not see. The sentence saying the writer holds the disclosure rule, since no check measures it, stays cut.
- passage: The entry takes the doctrine's client-briefing register with no `Voice:` layer.
- passage: The entry names no customer, no person, no credential or internal host, and no detail of a security weakness beyond that one was fixed.
- landed: 4bf64741d section 1
- landed: ea0de55a section 6
- landed: e857d9353 section 2

### BK007
- key: Write an entry for work with no plan as the header and the What Changed and What to Check parts alone.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:75
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, which writes the parts' names in Title Case.
- verdict: rewrite
- reason: Work with no plan has no Intent, Out of Scope or Assumptions to draw Why, By Design and Not Included from, and BK004's rule bars inventing them. What Changed and What to Check are the two a tester needs and the session that made the change can state.
- passage: An entry for work with no plan holds the header and the What Changed and What to Check parts.
- landed: 4bf64741d section 1

### BK008
- key: Read the folder an entry lives in from `curating-docs` and its write from `finishing-work`.
- class: pointer
- source: plugins/grimoire/skills/prose-register/SKILL.md:101
- provenance: docs/plans/claude-kit_changelog-entry-per-visible-change_spec_v1.md section 1 2026-11-11. Rewritten by docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, a split that keeps the two pointers, the parts' one-line shape shared with the plan brief being reversed by CE003.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: The folder and the write each have one owner under the doctrine's one-owner bullet, so this section names them rather than restating the path or the step.
- passage: `curating-docs` states the folder an entry lives in, and `finishing-work` writes it at a plan's close.
- landed: 4bf64741d section 1
- landed: 241d6a4e section 6

### CE001
- key: Write the entry's title in the doctrine's heading form in Title Case, naming the effect in a user's words in two to five words, with no prefix.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:55
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent: the first asks that the changelog read as well as a pull request body and forwards a product repository's brief, which reports his ruling that the title and labels follow the heading rules, and the second asks that What to Check and Not Included be lists.
- verdict: keep
- reason: A reader scrolling the changelog meets the title before anything else, so it takes the form the doctrine's structure bullet gives every heading a reader scans, and the sentence points at that bullet rather than restating it. The `Product:` line names the product, so a prefix would spend the title's few words saying it twice. The `# Change: ` opening is BK002's.
- passage: The title takes the doctrine's heading form in Title Case: it names the effect in a user's words, in two to five words, and takes no prefix, since `Product:` names the product.
- landed: 4bf64741d section 1

### CE002
- key: Write every label of a plan brief and of a changelog entry in Title Case, the entry's part labels and its What Changed items' labels alike.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:39
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent, and the operator-tier memory record `scott-labels-title-case` of 2026-11-04, "Labels should always be Title Case, that's my preference in all documentation, screen design, and writing."
- verdict: keep
- reason: Title Case is the operator's standing preference for every label, and the brief and the entry are the kit's two projections of a plan, read on the same page, so both take it. One stated case also lets a reader that finds a part by its label find it in every entry, where each writer picking a case would split a label into two spellings. The brief keeps its parts of one or two sentences and its bound (DB001, DB002), so only its labels' case changes.
- passage: Each part is a bold Title Case label ending in a period, then one or two sentences.
- passage: Each part opens with a bold Title Case label ending in a period
- landed: 4bf64741d section 1

### CE003
- key: Open each part of an entry with its label at the start of its own line with no list marker before it, the part's text following on that line or on the lines under it, the skill's bullets naming the parts and never marking an entry's labels.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:63
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent; the Channels entries are reported in that plan's Approach. Retired by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line, and rewritten by section 2 of `docs/archive/grimoire_cold-read-restores_spec_v1.md` on 2026-12-10, which put back the cut units the architect seat's review named; the passage quotes the restored text.
- verdict: rewrite
- reason: The Channels page finds a part by the line its label starts, so a label behind a list marker is a part the page cannot find. The Channels worker copied the skill's bulleted part list into its ten entries, and the page drew all ten with no parts, which is why the section says in words that the bullets only name the parts. The example entry that showed an entry without them (CE006) stays cut. A part's text may run onto the lines under its label because a part with several changes needs room for each. That replaces the one-line shape BK001, BK003 and BK008 held, under which a plan with eight fixes wrote its What Changed part as one sentence of eight clauses.
- passage: Each part opens with a bold Title Case label ending in a period, at the start of its own line with no list marker before it, and its text follows on that line or on the lines under it.
- passage: The bullets above name the parts, and an entry writes no marker before a part's label.
- landed: 4bf64741d section 1
- landed: ea0de55a section 6
- landed: e857d9353 section 2

### CE004
- key: Write What Changed as a list with one item for each change a user now sees or can do, each item opening with a bold label ending in a period, otherwise in the heading form, Title Case and five words at most, then one to three short full sentences.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:67
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent; the forwarded brief reports his ruling that each change gets its own bullet with a short bold label and two or three short full sentences.
- verdict: keep
- reason: A tester checks each change on its own, and a part that joins several changes in one sentence hides where one ends. One labelled item per change is the pull request body's form, which the operator calls the template, and it matches Keep a Changelog's one bullet per change. The label lets a reader scan the changes, and the sentences state each one. Three sentences is a ceiling, so an item holds one where one states the change.
- passage: A list with one item for each change a user now sees or can do
- passage: Each item opens with a bold label ending in a period, otherwise in the heading form, Title Case and five words at most, then one to three short full sentences.
- landed: 4bf64741d section 1

### CE005
- key: Write What to Check as a list with one check to an item and Not Included as a list, write By Design as sentences or as a list where its behaviors are separate, and let a part that holds one item write it on the label's line.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:69
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent, the second reporting the team's ask "to make the "What to Check" and the "Not Included" sections be bullet points as well, to help them guide a list of checkable items and be a bit easier to digest." Rewritten by section 6 of `docs/archive/claude-kit_cold-read-cut-ten-skills_spec_v1.md` on 2026-12-10, the cold-read cut of ten skills, which removed the units both readers did not rank above the line and repaired the pointers and uneven terms they left; the passage quotes the kept text.
- verdict: rewrite
- reason: A tester works through What to Check one check at a time, so a list gives each check its own line to tick off, and Not Included is a set of separate omissions. By Design often explains one intent across sentences, so it takes a list only where it holds separate behaviors. A list of one adds a line and says nothing more, so a part with one item may sit on its label's line, and an entry for one small change stays as short as the one-line form made it. Why stays one sentence under BK003.
- passage: Sentences, or a list where the behaviors are separate.
- passage: A list of where to look and what to test again, one check to an item
- passage: A list of what the plan left out
- landed: 4bf64741d section 1
- landed: 241d6a4e section 6

### CE006
- key: Show one whole invented entry in the listed form as the section's example, naming no real product, person or customer.
- class: rationale-example
- source: plugins/grimoire/skills/prose-register/SKILL.md:73
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent; the example is that plan's, copied whole.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A writer copies a shown form more reliably than a described one, and without an example the bulleted part list would be the only form on the page, the form the Channels worker copied (CE003). The example is invented so the skill names no customer, under the disclosure rule BK006 holds.
- passage: An entry reads as this one does:
- passage: # Change: Invoice Exports Stay Consistent
- passage: - **Exports Keep Column Order.** Every export of an invoice now lists its columns in the order the invoice screen shows. Two exports of one invoice match.
- landed: 4bf64741d section 1
- landed: ea0de55a section 6

### CE007
- key: Bound no entry by a byte count: an item's three sentences are its limit, and a longer entry reports more changes.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:101
- provenance: docs/plans/claude-kit_changelog-entry-lists-its-changes_spec_v1.md section 1 2026-11-17, on the operator's two messages of 2026-11-17 on the architect channel recorded in that plan's Intent; the forwarded brief reports the first entry in the listed form on its machine at about 2,700 bytes.
- verdict: retire
- reason: cut by the cold-read cut; not ranked above the line by both readers
- reason: A byte count fixes one size for every entry whatever it reports, so an entry with many changes squeezes each into a clause. No check measures an entry's size, so the limit is one a writer holds while writing, and three sentences can be counted at the item, where a byte total can be read only once the entry is whole. That replaces the bound of about 1,500 bytes BK006 held. The plan brief keeps that bound (DB002), since it has seven fixed parts and the operator reads it on a phone in place of the plan.
- passage: No byte count bounds it: an item's three sentences are its limit, and a longer entry reports more changes.
- landed: 4bf64741d section 1
- landed: ea0de55a section 6

### CW001
- key: Write a technical document for a developer who works on the product and knows nothing of the fleet, as a titled document in the prose register whose parts are, in order, the `##` headings What It Does, How It Is Built, How to Set It Up, How to Test It and Limits, How It Is Built naming the components, the data and the interfaces, each by its name in the code and its path.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:79
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 1, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for "technical and end user/customer facing documentation" for an entire feature.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: A session asked for technical documentation with no form writes a Chapter in longer words, and the Chapters are written for sessions, the alternative that plan's Intent refuses. The parts are the questions a developer new to the feature opens the document with, in the order they meet them: what it does, where it lives, how to run it, how to check it and where it stops. How It Is Built names each part by its name in the code and its path, so the reader goes from the document to the file in one step. The parts are shown as literal `##` headings rather than bold labels behind list markers, since a writer copies a shown form, and the changelog entry's bulleted labels were copied with their markers (CE003).
- passage: A technical document is written for a developer who works on the product and knows nothing of the fleet. It is a titled document in the prose register, and its parts, in order, are each a `##` heading:
- passage: 1. `## What It Does`
- passage: 2. `## How It Is Built`, naming the components, the data and the interfaces, each by its name in the code and its path.
- passage: 3. `## How to Set It Up`
- passage: 4. `## How to Test It`
- passage: 5. `## Limits`

### CW002
- key: Name no persona, session, plan section or Chapter in a technical document, and give any path in it as a repository path.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:87
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 1.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The reader works on the product and not in the fleet, so a persona, a session or a Chapter is a name with nothing behind it for them, and a plan section is in a document they never open. A repository path holds in every clone, where a machine path names one machine.
- passage: It names no persona, session, plan section or Chapter, and a path it gives is a repository path.

### CW003
- key: Write a user guide for a person who uses the product and has never seen its code, as a titled document in the prose register whose parts are, in order, the `##` headings What It Is For, Before You Start, Steps and If Something Goes Wrong, Steps being a numbered list with one act to a step, each step naming what the person sees after it.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:91
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 2, on the operator's words of 2026-12-11 quoted in that plan's Intent, asking for "end user/customer facing documentation" for an entire feature.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The reader opens the guide to do a task, so the parts follow the task: why to use the feature, what to have ready, how to do it, and what to do when it fails. One act to a step, each naming what the person sees, lets the reader check after each act that they are on track. The parts are shown as literal `##` headings for the reason CW001 gives.
- passage: A user guide is written for a person who uses the product and has never seen its code. It is a titled document in the prose register, and its parts, in order, are each a `##` heading:
- passage: 1. `## What It Is For`
- passage: 2. `## Before You Start`
- passage: 3. `## Steps`, a numbered list with one act to a step, each step naming what the person sees after it.
- passage: 4. `## If Something Goes Wrong`

### CW004
- key: Write a user guide in the words the product's own screens use, or, for a product with no screen, the words its commands and messages print, and put in it no code but a command the person types, no path but one the person must open, and no name of a persona, a session, a plan or a skill.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:98
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 2. Rewritten by that section's fix round 1 on the same day, on the plan author's ruling in record DEV-GRIMOIRE-b4263d0a-9b01-42f5-903b-521937763158-33 that the guide may show a typed command and a path the person must open, in the words the plan's QA Test Guide form uses.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The reader matches the guide's words against what is in front of them, so a word the screen does not show is one they cannot find. A product with no screen shows its commands and messages instead. For such a product the command the person types is the step itself, so it is the one code the guide shows, and a file the person must open is the one path. Other code, other paths and the fleet's own names are things this reader has never seen and cannot act on.
- passage: It uses the words the product's own screens use, or, for a product with no screen, the words its commands and messages print. It holds no code but a command the person types, and no name of a persona, a session, a plan or a skill. It gives a path only where the person must open a file.

### CW005
- key: State in a technical document and in a user guide only what the built product does, read from the code and the plan's Chapters at the finish, and leave out a claim the session cannot confirm in the code.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:87
- source: plugins/grimoire/skills/prose-register/SKILL.md:98
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3 2026-12-11, item 3.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 3
- reason: The documents go to people outside the fleet and onto the plan's board item, and the doctrine's "Nothing untrue ships" bullet bars a claim about behavior the code does not have. A plan states what was meant and its Chapters what each section built, so the code is the check, and a planned behavior the code lacks never reaches a customer as fact. The sentences stand in each section because each form is read on its own.
- passage: It states only what the built product does, read from the code and the plan's Chapters at the finish. A claim the session cannot confirm in the code is left out.
- passage: It states only what the built product does, read from the code and the plan's Chapters at the finish. A claim the session cannot confirm in the code is left out.

### CW006
- key: Write a QA test guide for a tester who knows the product and has seen neither its code nor the plan, as a titled document in the prose register whose parts are, in order, the `##` headings What Changed, Where to Test It, Before You Test, Test Cases, Check Nearby, Not Testable by Hand and Known Limits, each part from Where to Test It naming what its sentence names.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:102
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 6, on the operator's ask of 2026-12-11 recorded in that section, for a guide on how and what to test where a plan has parts a person can test by hand, since his team is improving its handoff to QA.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: A tester who opens a board item finds acceptance criteria that are commands a session runs, and nothing saying where to go in the product, what to do there and what to expect. The parts follow a test session in the order a tester meets it: what to look for, where it starts, what to set up, the cases, what must still behave as before, what no one asks the tester for, and what the guide could not confirm. Not Testable by Hand keeps a tester from spending time on what only the automated tests reach. The parts are shown as literal `##` headings for the reason CW001 gives.
- passage: A QA test guide is written for a tester who knows the product and has seen neither its code nor the plan. It is a titled document in the prose register, and its parts, in order, are each a `##` heading:
- passage: 1. `## What Changed`
- passage: 2. `## Where to Test It`, naming the build or environment and the screen or command where the change starts.
- passage: 3. `## Before You Test`, naming each account, role, device, setting and piece of data the cases need.
- passage: 4. `## Test Cases`
- passage: 5. `## Check Nearby`, naming what the change touches that must behave as before, each as one short case.
- passage: 6. `## Not Testable by Hand`, naming what only the automated tests cover, so no tester is asked for it.
- passage: 7. `## Known Limits`

### CW007
- key: Give each test case a name, numbered steps with one act to a step, and the expected result, and cover a refusal the change makes with at least one case.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:112
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 6.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: One act to a step lets a tester say at which step a result went wrong, and the expected result is what the tester checks against. A refusal is behavior a person meets as often as the success, and a guide that tests only the path that works leaves the wrong input and the person with no right to the act untried.
- passage: Each test case has a name, numbered steps with one act to a step, and the expected result. Where the change refuses something, such as a wrong input or a person with no right to the act, at least one case covers the refusal.

### CW008
- key: Write a QA test guide in the words the product's own screens use, with no code but a command the tester types with no machine path in it, no name of a persona, a session, a plan section or a skill, no path but one the tester must open, and no credential, internal host or detail of a security weakness beyond that one was fixed, read each expected result from the built code or a run, and move a case whose result the session cannot confirm from Test Cases to Known Limits.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:114
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5 2026-12-11, item 6. Amended by that section's fix round 1 on the same day, on review findings the orchestrator confirmed, which carved out a command the tester types and added the bar on a credential, an internal host and a weakness's detail.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` section 5
- reason: The tester matches the guide's words against the screen, as the user guide's reader does (CW004), and the fleet's own names mean nothing to them. For a product with no screen the typed command is the step, so the guide may show one, as the user guide may. The guide is attached to the board item, which the whole DevOps organization can fetch, and Before You Test names the accounts the cases need, so the bar takes the Changelog Entry form's words for a document a person outside the fleet reads. An expected result the code does not produce sends a tester to file a defect against correct behavior, the claim the doctrine's "Nothing untrue ships" bullet bars (CW005). A case the session could not confirm is still worth naming, so Known Limits holds it rather than the guide dropping it.
- passage: It uses the words the product's own screens use. It holds no code but a command the tester types with no machine path in it, and no name of a persona, a session, a plan section or a skill, and it gives a path only where the tester must open a file. It names no credential or internal host, and no detail of a security weakness beyond that one was fixed. Each expected result is read from the built code or from a run. A case whose result the session cannot confirm is left out of Test Cases and named under Known Limits.

### CW009
- key: Name in a technical document and in a user guide no credential or internal host, and no detail of a security weakness beyond that one was fixed.
- class: rule
- source: plugins/grimoire/skills/prose-register/SKILL.md:87
- source: plugins/grimoire/skills/prose-register/SKILL.md:98
- provenance: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` finishing pass 2026-12-11, on review findings the orchestrator confirmed that the two forms lacked the bar the QA Test Guide form carries.
- verdict: keep
- landed: `docs/archive/grimoire_feature-documentation-pack_spec_v1.md` finishing pass
- reason: Both documents are attached to the board item, which the whole DevOps organization can fetch, and reach a wiki from the trunk, so each is read by people outside the fleet as the QA test guide is (CW008). The finishing-work skill's closed list already bars these in either document, but a writer reads the form it writes to, so each form states the bar in the Changelog Entry form's words. The sentence stands in each section because each form is read on its own (CW005).
- passage: It names no credential or internal host, and no detail of a security weakness beyond that one was fixed.
- passage: It names no credential or internal host, and no detail of a security weakness beyond that one was fixed.

## plugins/grimoire/skills/prose-register/references/voice-scott.md

This document is the operator's voice reference, named by `Voice: scott` on a piece: the opener, the pronouns, the moves inside the reasoning, the header case, the page mechanics and the close, drawn from a half-dozen samples of his own writing, plus a closing section naming the owner of each structure concern the voice once carried. It owns the moment of writing or reviewing a piece in the operator's voice, under an admission of voice rules only. Load class: named-trigger, loaded when a piece carries `Voice: scott`. The entries for its voice rules sit under the superseded `scott-writing-style/SKILL.md` heading above, each carrying its source line in this file; the entries below are the claims this file adds.

Written on 2026-09-22 by section 2 of `docs/plans/claude-kit_prose-register_spec_v1.md` (`P` entries below). Redrafted on 2026-09-26 by section 11 of `docs/plans/claude-kit_corpus-compression_spec_v1.md`, landed at `f0069692` with its fix round at `bac21117`, so every live entry's `passage:` line quotes the text at `bac21117`. The `A` entry below is that section's, landing plan items 9 and 10 on heading case. Amended on 2026-10-23 and 2026-10-24 on the operator's channel asks, the `E` entries below. The first folded the edits the operator made to a Claude-drafted client email into the rules they bear on. The second gathered every email rule into an Email section from a pattern analysis of the operator's outbound emails another session made and the operator relayed, and repointed four lines at it. Two items of that analysis were not admitted, since the doctrine owns them: the answer or status in the first sentence, and paragraphs of one to four sentences.

### P001
- key: Admit to this reference only a voice rule, meaning what changes with whose name is on the piece, and keep out a structure rule, a sentence rule and a tell whatever voice they are written for.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:3
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The gating admission the plan's section 2 sets for every voice reference, so the file stays a small overlay on the register rather than a second style. A sibling reference for another name is written under the same admission.
- passage: It admits only rules that change with whose name is on the piece.

### P002
- key: Where the samples disagree, state the dominant pattern first and the exception after it.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:3
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: keep
- reason: The tiebreak the superseded skill's scope statement carried (its C001), kept because each rule here still carries an email exception and a reader needs to know which reading is the default.
- passage: Each rule's dominant pattern comes first and any exception follows.

### P003
- key: Read the owner of a structure concern from the closing section rather than expecting a rule for it here.
- class: pointer
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:46
- provenance: docs/plans/claude-kit_prose-register_spec_v1.md section 2, on the operator's decision of 2026-09-18 recorded in that plan's Approach: the register supersedes the operator's voice skill, its voice rules moving into a reference, its structure rules replaced by the register, and its prohibitions that are machine-prose tells moving into the catalog.
- verdict: retire
- reason: row 1091 (Pointer map to other layers) shrinks the section to one sentence. The act is still carried by the landed sentence "Structure, sentence shape and em dashes are not voice rules, so the doctrine's Directness and Register and Style sections and this skill's `SKILL.md` recipe own them.".
- passage: A writer in this voice who looks here for a structure concern finds its owner rather than a rule.

### A001
- key: Pick heading case by where the text is read: Title Case where it displays as formatted markdown, repository markdown included, ALL CAPS where it is read raw, and a heading inside C# or SQL by that language's house style skill.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:29
- provenance: docs/plans/claude-kit_corpus-compression_spec_v1.md section 11, 2026-09-26, landing plan items 9 and 10: the operator's relayed ruling that case follows where the text is read, and their ratification the same day that repository markdown is displayed text.
- verdict: keep
- reason: The operator's own rewrite of an internal pull request's headings was Title Case, and their ruling names why: rendered markdown needs no uppercase to mark a heading, while raw text has nothing else to mark one. Repository markdown already carries the `##` marker when read raw, so it takes Title Case and reads one way rendered and raw (plan item 10). It supersedes the case-by-formality rule (C023 and C075 under the retired skill heading above). Case is a display preference secondary to the doctrine heading bullet's naming traits, so a deviation rates Minor at most.
- passage: **Case follows where the text is read.** Title Case where it displays as formatted markdown, repository markdown included, and ALL CAPS where it is read raw, such as plain text or a code comment no house style skill owns.
- passage: A heading inside C# or SQL follows that language's house style skill.


### E001
- key: Open an email reply with a one-line thanks to the person, on its own line, no comma after Thanks.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:48
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: Both sources open a reply the same way: the reply acknowledgement of C007 kept, now with the operator's own punctuation. The name is a placeholder because the skill is public.
- passage: - **Open a reply with a one-line thanks to the person, on its own line.** `"Thanks [Name]!"` is one form, and no comma follows "Thanks".

### E002
- key: Open a new email thread with a time-of-day greeting to one named person, even where others are copied.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:49
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: The operator greeted the one person addressed where the draft greeted everyone on the thread, and the outbound analysis found the time-of-day form across threads. Warm, one name, placeholder in the skill.
- passage: - **Open a new thread with a time-of-day greeting to one named person, even where others are copied.** `"Good morning [Name],"` is one form.

### E003
- key: Say what was checked before giving the finding.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:50
- provenance: the operator's channel ask of 2026-10-24: a pattern analysis of the operator's outbound emails another session made, relayed on the channel with its proposed Email section.
- verdict: keep
- reason: An ordering habit of the operator's replies, distinct from the doctrine's rule that a claim names its evidence: the check comes first, as its own sentence, then the finding.
- passage: - **Say what was checked before giving the finding.**

### E004
- key: In an email, "I" is what the operator did, saw or thinks and "we" is what the operator's company does, whatever the number of recipients.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:51
- provenance: the operator's channel ask of 2026-10-24: a pattern analysis of the operator's outbound emails another session made, relayed on the channel with its proposed Email section.
- verdict: keep
- reason: Supersedes the one-to-one carve-out of the older "I" rule, which the analysis found did not hold: the split is by subject, not by recipient count. The company is named by role because the skill is public.
- passage: - **Use "I" for what the operator did, saw or thinks, and "we" for what the operator's company does or will do, whatever the number of recipients.**

### E005
- key: Mark one honest uncertainty where it applies, once, with asterisks for emphasis in plain text.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:52
- provenance: the operator's channel ask of 2026-10-24: a pattern analysis of the operator's outbound emails another session made, relayed on the channel with its proposed Email section.
- verdict: keep
- reason: The analysis found one marked uncertainty per email where one existed, never a stack of hedges, which the tells catalog bans whatever the voice.
- passage: - **Mark one honest uncertainty where it applies, once.** In plain text, emphasis takes asterisks.

### E006
- key: Credit Claude plainly wherever Claude did work the reader relies on, and set carried Claude text between horizontal rules.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:53
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: The operator opened the client email with a disclosure and fenced the drafted summary between horizontal rules, and the analysis found the credit across emails. Honest accounting that changes with whose name is on the piece, so a draft never drops it.
- passage: - **Credit Claude plainly wherever Claude did work the reader relies on.** Where Claude's own text is carried, it sits between horizontal rules as a summary it prepared. The credit is honest accounting, so a draft never drops it.

### E007
- key: Soften the opening line's verb and use no contraction there; elsewhere an email may use contractions.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:54
- provenance: the operator's channel ask of 2026-10-23: the edits the operator made to a client email Claude drafted, keeping every fact and question and changing only the voice and layout.
- verdict: keep
- reason: The operator rewrote "We're adding" as "We are working on adding". The contraction allowance for emails stands, with the opening line as its exception, carried here from Page Mechanics.
- passage: - **Soften the opening line's verb and use no contraction there.** `"We are working on adding"` over `"We're adding"`. Elsewhere an email may use contractions.

### E008
- key: Group a long technical email reply under bold Title Case labels with a list beneath each, numbered where the reader will answer by item.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:55
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: The operator replaced sentence-case lines with bold Title Case headings and turned the questions into a numbered list, and the analysis found the labels-with-bullets shape across long replies. A001 sets the case for displayed text; this entry adds the bold, the brevity and which lists are numbered.
- passage: - **Group a long technical reply under bold Title Case labels, with a list beneath each, after the thanks and the frame.** A list the reader will answer is numbered, so the reader answers by number, and any other list takes bullets.

### E009
- key: Short lead-ins such as "That said…" and "Full disclosure…" belong to this voice, and an ellipsis may mark the pause.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:56
- provenance: the operator's channel ask of 2026-10-24: a pattern analysis of the operator's outbound emails another session made, relayed on the channel with its proposed Email section.
- verdict: keep
- reason: A recurring opener shape in the operator's replies. It is a voice rule because the kit's own prose takes no such lead-in and no ellipsis.
- passage: - **Short lead-ins such as `"That said…"` and `"Full disclosure…"` belong to this voice, and an ellipsis may mark the pause.**

### E010
- key: Close an email with a thanks and a well-wish, a "Let me know if…" line before it only where a reply is needed.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:57
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: The operator replaced a bare name signoff with "Thanks, and have a great day!", and the analysis found the thanks-plus-well-wish close across emails. The invitation-to-respond rule stands, now conditional on a reply being needed.
- passage: - **Close with a thanks and a well-wish.** `"Thanks again [Name].  Have a great day!"` is one form. A `"Let me know if…"` line comes before it only where a reply is needed, and a call to action appears nowhere else.

### E011
- key: Exclamation marks go on the greeting, the thanks and the well-wish, never on a technical sentence.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:58
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed.
- verdict: keep
- reason: The operator's greeting and signoff carry one; the analysis found none on a technical sentence. Widens the older signoff-only allowance and bounds it.
- passage: - **Exclamation marks go on the greeting, the thanks and the well-wish.** A technical sentence never carries one.

### E012
- key: Two spaces follow every period in every piece in this voice, a document and an email draft alike.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:36
- provenance: the operator's channel asks of 2026-10-23 and 2026-10-24: the edits the operator made to a Claude-drafted client email, and the pattern analysis of the operator's outbound emails another session made and the operator relayed; widened from drafts to all documentation in the operator's voice by the operator's channel ruling of 2026-10-25.
- verdict: keep
- reason: The operator names it the steadiest habit of their hand. The analysis scoped it to drafts and the operator widened it to every document in their voice, so it sits under Page Mechanics rather than Email. The kit's own prose takes one space, so it is a voice rule.
- passage: - **Two spaces follow every period.** A document, a repository markdown page and an email draft alike take them, and the kit's own prose takes one.

### E013
- key: Leave relationship warmth, honorifics and praise, out of a draft for the operator to add by hand.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:59
- provenance: the operator's channel ask of 2026-10-24: a pattern analysis of the operator's outbound emails another session made, relayed on the channel with its proposed Email section.
- verdict: keep
- reason: The analysis found warmth that turns on the relationship, which a drafter cannot judge; leaving it out keeps a draft honest and lets the operator add what the relationship earns.
- passage: - **Leave relationship warmth out of a draft.** An honorific or praise turns on the relationship, so the operator adds it by hand.

### E014
- key: Leave out an internal decision the reader never asked about.
- class: rule
- source: plugins/grimoire/skills/prose-register/references/voice-scott.md:25
- provenance: the operator's channel ask of 2026-10-23: the edits the operator made to a client email Claude drafted, keeping every fact and question and changing only the voice and layout.
- verdict: keep
- reason: The operator deleted a sentence telling the client what we had decided not to ask of them, since the client had never asked. A general reasoning move, not email-only, so it stays under Reasoning Moves.
- passage: - **Leave out an internal decision the reader never asked about.** It explains us to a reader who wrote about their own matter.
