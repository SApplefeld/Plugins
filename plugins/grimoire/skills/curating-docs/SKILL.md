---
name: curating-docs
description: "Keeps a project's docs/ folder a curated library rather than an attic. Use when a plan reaches Complete during finishing-work, when a new plan is written that should be cross-referenced, or when asked to tidy, retrofit, or reorganize a project's docs/ folder. Symptoms: completed plans piling up in docs/plans/, a backlog doc that only grows, plans that never reference each other, a docs/ tree with no index."
---

# Curating Docs

## Docs Taxonomy

| Location | Holds | Discipline |
|---|---|---|
| `docs/` root | Stable docs about the solution, and the README, which indexes those docs and never plans | Update in place as the solution changes |
| `docs/plans/` | Active plans only (open or in progress) | A plan leaves the moment it is Complete or abandoned |
| `docs/briefs/` | The plan brief of each active plan that has one, named `<plan stem>.md`, in the form the `prose-register` skill's Plan Brief section states. A plan written before briefs gains one at its finishing pass | Moves to `docs/archive/briefs/` with its plan at the close path |
| `docs/changelog/` | One entry per finished plan whose change a user can see, at `docs/changelog/<YYYY-MM>/<YYYY-MM-DD>_<plan stem>.md` dated the day it is drafted, in the form the `prose-register` skill's Changelog Entry section states. A second close of one plan on the same day adds `_2` before `.md`, and work with no plan takes a short slug for the stem. Seed the folder's `README.md` from the templates with a new or retrofitted library, or, where it is missing, when the first entry is written | Append-only: never rewrite, move, archive or prune an entry. Answer a wrong entry with a new one carrying `Corrects:`, and add a single `Corrected by:` line to the wrong one. A reverted change writes an entry of kind `withdrawn` |
| `docs/features/` | One folder per feature, named `<plan stem>` after the marked plan that last remade it, holding `technical.md` and `user-guide.md` in the forms the `prose-register` skill's Technical Document and User Guide sections state | A plan marked `Feature Pack: yes` writes its feature's folder at its finishing pass, always under `docs/features/<its own stem>/`, and attaches the documents to its DevOps board item. A later plan with no mark that changes the feature updates the folder in place in its own documentation curation and attaches nothing. The finishing session of a plan whose change removes or replaces a feature deletes or rewrites that feature's folder in the same delivery, and names it in its final Chapter. A later marked plan that changes a feature with a folder rewrites the content under its own stem and removes the old folder, in the same delivery. It repoints the links into the old folder by the close path's step 3 search and sort, with the bare old stem as that step's `<file>`, `docs/features/<old stem>/` as the old path and the new folder as the target, skipping `docs/changelog/` beside that step's own skips. |
| `docs/archive/` | Finished and abandoned plans (Chapters intact), their briefs under `briefs/`, and dated backlog snapshots | Immutable history |
| `docs/backlog.md` | Active cross-effort next-steps only, never a wait on the operator | Move completed items to a dated snapshot |
| `docs/direction.md` | The operator's direction ledger for this repository, in the operator's own words and the line shape the role skill's coordinator-directory contract states | Sessions read it and never write it |

## Archiving a Completed Plan

Run this close path at the finishing pass, in order:

1. Confirm `Status: Complete` (or abandoned) and a final Chapter. If the plan is not done, stop. For an abandoned plan whose Chapters record no `DevOps:` line for `move --to abandoned`, run `board-item.js move --to abandoned` on its DevOps board item before step 2, as `references/board.md` states.
2. Move the file with `git mv docs/plans/<file> docs/archive/<file>`, and its brief, where one exists, with `git mv docs/briefs/<file> docs/archive/briefs/<file>`, creating `docs/archive/briefs/` first where it is missing. Then `git add` each moved file again if it carries unstaged edits.
3. Repoint the plan's own relative links, before or right after the move. After the move, before any inbound repoint, run `git grep -n -F --untracked -e '<file>'` from the repository root and sort each occurrence once. Skip one under `docs/archive/`, the files just moved included, or inside any plan's Chapters, as append-only history. One elsewhere that links to or spells the old path of the plan or its brief, from the root or from the file holding it, is inbound: repoint it to the archive. Any other stays. Record in the Chapter the outbound count and the inbound, skipped and stayed counts, which sum to the occurrences. Where no occurrence sorted as inbound, call the inbound count unproven there, since a search that missed a link prints the same zero. Last, confirm that `git grep -n -F --untracked -e 'plans/<file>' -e 'docs/briefs/<file>' -e '../briefs/<file>'` returns only skipped occurrences.
4. If the plan built on or superseded another, link both through a `## Related` section and mark a superseded plan in its header. If the other plan is already archived, only the moving plan gets the `## Related` section.
5. Prune the backlog, per Backlog Pruning below.

## Registering a New Plan

This is the create path.

2. Seed a missing `docs/verification.md` from the templates, and add a row per instrument the spec's `Verify:` lines name that it lacks. Seed the Failure by Area table, and a row per top-level area the spec's Files in scope touch, where either is missing.
3. If it builds on or supersedes another plan, cross-reference it per the close path's step 4, taking the moving plan's part there, the archived-plan carve-out included.
4. Add each cross-effort next-step that surfaced during design and passes `brainstorming`'s worth test to `docs/backlog.md`. One that passes on no ground stays under the plan's `## Out of Scope` as a `Seen, not built:` line.
5. Where the session opens the plan's draft pull request, it runs `board-item.js link` with that pull request's address on the plan's DevOps board item, as `references/board.md` states.

## Backlog Pruning

Move a completed item into the quarter's snapshot at `docs/archive/backlog-YYYY-QN.md`, creating it if absent and appending within the quarter. Do not strike items through in place.

The prune pass is also the aging check. Name every active item parked over 90 days, with its date, for a promote, retire or keep call. Promote: spec it now, where it passes `brainstorming`'s worth test. An item that passes on no ground retires instead, its reason naming the test. Retire: move it to the snapshot with the reason. Keep: write the fresh adjudication date ahead of the original, `(YYYY-MM-DD, parked YYYY-MM-DD)`, with the reason it stays. An undated item is past the threshold: date it from git history, or today's marked `backfilled`, and adjudicate it in the same pass. At a plan's close, where more than ten active items are past the threshold, undated ones included, name their count and the oldest date among the dated ones in one line, or say in it that none is dated. That close makes no call on any item and backfills no date.

## Retrofitting an Existing Tree

When asked to tidy or retrofit a `docs/` that predates this structure:

1. **Audit, read-only.** List every doc, read each plan's `Status` header, and classify each: active plan, completed or abandoned plan, about-the-solution doc, or stray.
2. **Propose the migration.** Move nothing until it is confirmed.
3. **Apply on approval.** Relocate a file, never delete it.

## Plan Doc Machine Contract

An external engine, the AI OS Spine, parses every plan doc to drive its own fleet. Its parser is case-sensitive and anchored to the start of the line, so a reasonable-looking rewording parses as absent rather than as a variant. Match the value shape as well as the key, since an unrecognized value silently substitutes a default. This is the frozen v1 contract:

| Line or heading | Exact shape | Value rule |
|---|---|---|
| Title | `# <Title>` (first H1) | free-form |
| Status header | `Status: <value>`; the first occurrence above the first `##` heading is the one read | must equal `Complete` exactly, whole string and case-insensitive, for the plan to read as terminal. `Complete (archived)` or any other trailing text does not terminate. Three values carry a kit-side meaning beyond that: `In Progress`, `Complete`, and `Ready`. `Ready` marks a plan authored and parked before any run starts. It is non-terminal under this row's rule exactly as every other non-`Complete` value is, so it is a v1 value rather than a v1 change. It is a pre-run value under the kit's own rule: a kit-driven run sets the header to `In Progress` as part of starting. That is `executing-work`'s instruction to that run and not a guarantee this contract establishes. A worker under an external engine leaves the header to its engine, per that skill's External-engine stand-down |
| Commit Model header | `Commit Model: <value>`; the first occurrence above the first `##` heading is the one read (a Chapter's own `Commit Model:` line, required by `executing-work`'s template, is a later occurrence and is ignored) | must open with `Commit-and-Push`, `Branch-and-PR`, or `Review-Only`, case-insensitive, trailing prose tolerated. Any other leading token, or an absent header, parks the run without dispatching. `Review-Only` itself never dispatches. Under `Branch-and-PR` the trailing prose is also load-bearing. Prose naming a pull request per section opens each section's pull request ready for review. That prose reads `per-section PR` or `one PR per section`, in either word order, with `pull request` spelled out or not. Every other reading, absent prose included, is the draft-per-plan default. Under it the engine opens one draft pull request at the first section close, refreshes it each section, and flips it ready at the finishing pass. A kit session opens its own pull request at `finishing-work`'s close where none is open, and that skill's Apply the commit model step, step 7, ends the plan either ready for review, armed where its base is the trunk, or landed by a push. Prose about commits rather than pull requests, such as `one commit per section`, does not name the cadence and leaves the default in force |
| Disjoint header | `Disjoint: <value>`; the first occurrence above the first `##` heading is the one read | `yes`, case-insensitive, declares the plan independent of whatever else is in flight. Anything else, an absent header included, means not disjoint, which is the safe default. It is read only to decide whether the engine may start this plan beside another that is blocked on something outside its control. A wrong `yes` therefore surfaces as a merge conflict at the pull-request gate rather than as an engine error |
| `## Sections of Work` heading | the literal text `Sections of Work` on a `##` line | bounds the block. Any other `##` heading inserted inside it ends the block early, silently dropping every later `### N.` section |
| Section heading | `### N. <Title>` (one or more digits, a period, whitespace) inside `## Sections of Work` | free-form title |
| Section model line | `Model: <value>`, the first one following a section heading | must be exactly `haiku`, `sonnet`, `opus`, or `fable`, trimmed and case-insensitive. Anything else, including a decorated value like `fable (inline)` or a trailing rationale, silently dispatches at a default sonnet model with no error. Whether a section is dispatched or built in the main thread rides on its own `Locus:` line. No consumer parses that line, precisely so the tier value can stay a bare token |
| `## Chapters` heading | the literal text `Chapters` on a `##` line | bounds the block, and also marks where the approval-scoped fingerprint stops. Renaming it makes that fingerprint cover the whole document, so every ordinary Chapter append then reads as approval drift |
| Chapter heading | `### Chapter N` (only the word and the number are parsed; a trailing ` - <date>` is convention, not contract) inside `## Chapters` | N is one or more digits |
| Chapter completed line | `Completed: <value>`, the first one in the Chapter | must start with the section number followed by a period or a space, or equal the section title exactly, case-sensitive and never a substring. Anything else leaves the section permanently open. `scripts/plan-contract.js` reads the rows that bind the document and names each fault. A phrasing like `Completed: Section 1, <title>` matches none of them |
| Chapter next line | `Next: <value>`, the first one in the Chapter | free-form |

Write the `Status:` value exactly, with no text after `Complete`, since some readers still take such a value as complete. `scripts/plan-contract.js` refuses one with trailing text in a spec.

The Spec Format in `skills/brainstorming/SKILL.md` and the Chapter format in `skills/executing-work/references/closing.md` instance these rows.

Changing the shape or value rule of any row is a coordinated, versioned change with the OS repo, never a drive-by edit to plan-doc prose. A value a row's existing rule already decides is not such a change.

No row above names `## Intent`, `## Assumptions`, `## Dispatch Authorization` or a section's `Verify:` line, so a plan gains any of them with no contract version change. The `Board Item:`, `Feature Pack:` and `QA Review:` header lines, the `Needs pull request:` line and the `## QA Review` and `## Shipped Off` sections are the kit's own, and the engine does not read them. `references/board.md` states the rule for the `Board Item:` line and the DevOps board item it names.

`## Dispatch Authorization` goes **above** `## Sections of Work`. `## Intent` and `## Assumptions` go outside `## Sections of Work` and above `## Chapters`.

A `## Dispatch Authorization` section records a plan run's approval by reference and quotes no words: who approved it, when, on which channel, which persona relayed it and in which record where one did, and which sessions the grant covers, by default "any session holding this plan". It never instructs a run to start. Its word takes one of three forms. The first is the operator's approval of the plan's sketch or recap on a warranted channel, whether the author heard it or another persona heard it on its warranted channel and relayed it to the author, in its own record or the coordinator persona's, in the peer-sessions skill's relay form, a relay by the liaison persona excepted, as that skill's blocker paragraph states. The second is the architect seat's authorship under the machine's standing delegation, and the third a chain handoff. A plan arriving by peer message runs under it once the grant stands, by a trace to either of the first two forms or by a chain handoff. The peer-sessions skill owns the trace and the handoff, with the message's standing and the reply states. The section supplies no live steering, so a gap the plan leaves takes the doctrine's intake routes, opening "Enumerate the gaps at intake". Record a word already given, never a pending state. A section naming none records no word, its author's omission and not the plan's state. One reading "once the operator approves" is that case.

Adding any of these headings to an approved plan mid-run is an edit above `## Chapters`. Make it deliberately and record it in the Chapter, per the freeze rule in `skills/brainstorming/SKILL.md`'s spec format.

## Templates

Seed every skeleton from `references/templates.md`, never inventing a new shape per repository.
