---
name: writing-skills
description: "The kit's rulebook for authoring and amending behavior-shaping prose, from a skill to any curated document the kit ships. Use when creating a skill for this kit, editing one, or deciding whether a wording change to a behavior-shaping skill will actually change behavior. Also use when amending curated prose the kit ships: a skill, an agent charter, the output style, a README, a plan doc, or a doc under docs/, or deciding whether a sentence already in one still earns its place. Triggers: adding a new SKILL.md, reworking a skill's rules, correcting a claim a curated document states, a prose audit of a curated document, a skill that reads well but agents ignore under pressure, or a kaizen change to the kit's own skills."
---

# Writing Skills

A skill is behavior-shaping prose, not documentation.

## When to Create a Skill

- **Do not create** for a one-off, a restatement of standard practice, or anything a hook or regex can enforce.
- **A rule enters by displacing what it supersedes.** Before adding to curated prose, sweep it for every passage the addition supersedes, contradicts or restates, and cut or reword each in the same change. A plan's Approach lists each passage cut with its word count, or says the sweep found none.
- **The size budget is a ledger rather than a ceiling.** A file that grows raises its cap in `test/size-budget.json` in the same change, and one that shrinks lowers it. Move the caps with `node <plugin-root>/scripts/kit-size.js sync --repo <the project's root> <path>...`, naming the files the change touched, a new file's first cap included, tracked or not. The `corpus-cap` key only falls by a `sync`: a change that adds words to a file the budget lists outside `test/` cuts as many in the same change, and a `sync` that would raise the key is refused. Only the operator's word raises it, by a hand edit of the number, his word quoted in that change.

## Anatomy

- **What a main file holds.** This bullet and the next three bind a skill on either list of `test/skill-compaction-fit.test.js` and a skill a plan splits under this rule, and they put no other skill out of rule. A moment is one act, one step or one condition a session can tell it has reached, and that one row of a contents table can name. The main file holds these parts, and the set is closed: the frontmatter; the opening paragraph; a `## Contents` section; each rule that binds at two or more moments no single row can name together; each passage the doctrine, its mirror, the output style or a script names by a heading, a bold lead or a handle; each passage a section's scenario run returned to it, named in that section's Chapter; each guarded act's bar; and, for an ordered procedure, every step's number and name. A passage so named that meets the next bullet's test may sit in a reference file where the main file keeps the name the pointer uses, as a step's number and bold lead or as a bold lead of its own, with one sentence that says when the passage binds and a link to the file. A session that follows the pointer loads the skill and meets the name and the link.
- **What a reference file holds.** A reference file holds the passages a session needs at one moment, or at the moments of one procedure that one seat runs, and it is named for that moment.
- **The contents table.** The contents table has one row per reference file, in three columns: the file as a relative link, when to read it, and what it holds.
- **A guarded act keeps its bar in the main file.** Where a reference file holds a passage that says a session may take, or may not take, an act the doctrine's stop-for-a-yes test gates, the main file keeps one sentence that names the act and the file and says the session does not take the act before it has read the file.
- **One owner per rule.** When editing a rule, grep its key phrases across the kit and fix the owner, not the nearest copy.
- `curating-docs/SKILL.md`'s "Plan Doc Machine Contract" section owns the plan-doc header and structure.

## Description Field

Open with a third-person clause saying what the skill does, then "Use when..." and its symptoms, and stop. Write "the operator", never first- or second-person pronouns outside quoted utterances. Stay within 1,024 characters.

## Rule Forms by Failure

Name the failure first, then pick the form that fixes it.

| What fails? | What fixes it? | What backfires? |
|---|---|---|
| Knows the rule, skips it under pressure | Prohibition, rationalization table and red-flags list | Soft guidance |
| Complies, but the output is wrong-shaped | Positive recipe: what the output IS, its parts in order | Prohibition list |
| Omits a required element | Structural slot: a REQUIRED field in the template it fills | Prose reminder near the template |

Three rules govern any rule you write:

- **No nuance clauses.** Write a real exception as its own conditional on something observable.
- **Exemption clauses do not scope.** Where part of the output must be exempt, restructure so the rule cannot reach it.
- **Close every list with its class.** Where the list ends, state its class, so a novel variant meets the rule.

## What a Sentence Must Earn

Curated prose in the kit's own voice meets three sentence-shape bars:

- **One idea.** A sentence is one idea, about twenty words.
- **The literal phrase.** Where a literal phrase for the thing exists, the sentence uses it.
- **A pointer where another site owns the rule.**

## Correcting a Curated Claim

**When an amendment corrects a claim a curated document states, the edit unit is the paragraph, never the sentence.** Re-derive the whole paragraph from the corrected claim. The unit spans the claim's carriers: the neighbouring clauses that qualified or restated it, and every surface stating the same behavior, whether or not anything here names it. A lesson or a review finding's fix lands the same way: rewrite the passage that owns the rule, never by appending to it. A case the passage cannot hold goes to a script or a test, or other words leave to make room.

An insertion anchored on a block's tail, or on the next entry's first line, restores every byte of that anchor in the replacement. It then re-greps the neighbour's lead-in, with a control at HEAD proving the pattern matches the intact form.

- A deliberate byte-identical set lands every copy in one edit or none, and the set is as large as the parity pin says.
- A deliberate restatement across surfaces the section's scope already covers lands on all of them in the same edit.
- A carrier in a file the section's `Files in scope:` never listed takes the fix-round step's route in `skills/executing-work/SKILL.md` under the kit plugin root, never an in-place edit.

A carrier fitting none of these is named and routed, never edited in place by default.

## Testing a Skill

1. **RED:** give a fresh subagent a realistic task that tempts the failure, without the new wording. Watch it fail and record the rationalization verbatim. If it does not fail, there is nothing to fix, so stop.
2. **GREEN:** rewrite the passage with the minimal wording for that specific failure, and re-run until the agent complies.
3. **REFACTOR:** counter each new loophole and re-run until it holds.

Run several reps, since one sample lies. Read every flagged result yourself, since template echoes masquerade as failures and successes.

## Probe Runner Pair

In the kit's own repository, a change to a passage a probe's scenario turns on, in a file that probe's shape under `test/probes/` names, runs the probe runner's before-and-after pair. Match the changed and untracked paths since `<sha>` against the shapes' `files:` lists, then the changed hunks against those probes' scenarios. A hunk no scenario turns on runs nothing.

For a `ruled` probe, the pair stands in for the reps as the RED and GREEN. A before leg that matches is not step 1's nothing-to-fix case.

The before leg is `node tools/probe-corpus/run.mjs --only <moments> --before <sha>`, over the `ruled` moments the check kept. The after leg is the same command without `--before`, over every kept moment. `<sha>` is the parent of the change's first commit resolved to a sha, or `HEAD` for an uncommitted change.

Read each row by `tools/probe-corpus/README.md`'s "What a row counts for" section, after the re-runs finishing-work's step 6 directs. A pair that errors again stands in for nothing, and the reps run.

The intent test covers a ruled probe's after-leg mismatch the before leg lacks. A move the change intended is a re-ruling to ask the operator for, and any other is a finding.

The pair runs once at the section's close over its whole change, never at each fix round, and inside a finishing pass only finishing-work's step 6 runs the set. Record the reading, or both where a pair ran, on the line executing-work's Chapter template holds for it in `Decisions / Surprises`, or in the close-out status where no section Chapter exists.

## Doctrine Probes

A GREEN probe for a doctrine change runs in a fresh session (a headless `claude -p`), never as a subagent of the session that made the edit. Do not stage probe wording in `~/.claude/grimoire-doctrine.md`. Where the probe pair does not supply the GREEN, stage the candidate wording in the installed plugin cache's copy of the operating-instructions skill for the probe run and restore it after. A headless run that loads a checkout with `--plugin-dir` beside an installed copy reads the installed copy's doctrine, never the checkout's, since the refresh hook leaves an existing doctrine file alone there.

**Doctrine-adjacent rules have a contaminated RED.** A subagent loads the user's CLAUDE.md by default, so absence of failure is weak evidence, not proof the rule is dead weight. A RED is genuine from an agent that loads no user CLAUDE.md, such as the built-in Explore agent or one whose agent file sets `omitClaudeMd: true` in its frontmatter. Such a rule may ship on its point-of-action value, surviving compaction and reaching contexts the doctrine does not, and the record says it stands on that rationale. A rule with neither a reproduced RED nor that rationale is left out.
