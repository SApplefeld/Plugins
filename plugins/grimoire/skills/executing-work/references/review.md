# Reviewing a Section

Part of the executing-work skill: step 3 of the section loop, with the dispatch table, the Reviewer Dispatch template and the Scope Adjudicator Brief.

3. **Review.** On round 1, dispatch the `adversarial-reviewer` and `blind-reviewer` in parallel, overlapping no run of yours. Step 2's targeted run has finished, and under Branch-and-PR its first-green commit has landed at step 7. Their fixes land in step 4, which runs the section's close gate after them, so the gate that closes the section covers what the round changed (the lanes and their moments are owned by the operating doctrine's gate bullet). The adversarial-reviewer gets the spec path, the base git ref and the changed-file list, the section name, and a REQUIRED `Amendments in effect:` line from the plan doc's `Standing Brief Amendments` block or explicitly `none`. A C# or T-SQL section adds the csharp-style or sql-style absolute paths, resolved by the Dispatch Brief template's style-skill ladder.

   Every sentence of the blind-reviewer's brief passes one test: would it read identically for every diff in this repository? So it gets the base git ref, the changed-file list and the `Threat model:` line below, never a captured diff. It never gets the spec path, the plan, the section name, or a line on what the change adds or where to focus. Omit docs/ paths from the list, since their hunks carry the intent story. These are the common leaks, not the rule. A brief withholding them all still fails if it says what the section was for. Where omitting them empties the list on a section with no `Audience:` line, skip the blind dispatch, run the adversarial-reviewer alone, and record `blind: no code diff` on the Chapter's review line. The blind boilerplate bars reading untracked paths under `.kit/`, the orchestrator's scratch, save the files the lens wrote there itself.

   **A section carrying an `Audience:` line is a deliverable document, and the document pair joins whatever the section's own content earns.** It replaces the code pair only where every changed file is a document. Dispatch `blind-reader` once per persona the `Audience:` line names, carrying only the document paths and its `Reader:` line, under the same property test. Dispatch `prose-reviewer` once with the full Document Review Brief below. Where the section also changed code, the code pair joins in the same round, over the list the paragraph below opening "A code lens's return answers" gives it.

   If the section touched input handling, authentication or authorization, SQL construction, secrets or configuration, shell or process execution, a command permission grant it composes or widens, a hook emitting an allow or deny decision, or an external boundary, or edited a security document as finishing-work's step 2 names one, also dispatch `security-reviewer`. If the section's delta spawns a process, runs on a per-tool-call path, walks the tree, holds a lock, waits on another process, or queries a store, also dispatch `performance-reviewer`.

   **The four code lenses run in two tiers, ranked adversarial, blind, performance, security.** The correctness tier, adversarial and blind, drives step 4's fix round, provenance read, design stop and round backstop. The advisory tier, performance and security, takes step 4's advisory disposition for its Criticals and Majors. Tier keys on the lens, never the finding. The advisory lenses ride round 1 and re-raised rounds where their triggers hold, and a decayed round only by the security summons below.

   **The `Amendments in effect:` line is sighted-only.** Every sighted dispatch in the round carries it, the prose-reviewer's as a Document Review Brief field and the scope adjudicator's as a heading of its what save its relevance brief. It never reaches the blind-reviewer or blind-reader. The `Adjudicated findings:` and `Step back:` lines ride the adversarial dispatch alone, a re-raised round's included. `Fix delta:` rides the same dispatches and the security summons, since its files met that lens's trigger.

   **The adversarial, security and performance lenses and the scope adjudicator carry a `Trace target:` line, and no other dispatch does.** It names the spec's Goal, its `## Intent` record where one exists, and its acceptance bullets as amended by any `Standing Brief Amendments` entry. Quote into the dispatch any bullet an amendment moved, since a by-path read returns it unamended. The adjudicator's is the What line of the Scope Adjudicator Brief below, and its relevance brief carries only the Goal, the `## Intent` record and the acceptance bullet a performance finding quotes.

   **The adversarial, security and performance lenses carry a `Failure by area:` line, and no other dispatch does.** It quotes the header and each row of the repository's `docs/verification.md` Failure by Area table whose Area holds a changed file, a file under a Skip path included, or reads `none written` where no such row exists. It closes with `Skip names context you need not read, never a changed file to pass over.` The blind-reviewer, blind-reader and scope adjudicator never carry it.

   **Every dispatch of the adversarial, blind and performance lenses carries a `Threat model:` line, and no other reviewer's dispatch does.** It names the repository-relative path of each security model, `docs/security-model.md` or similar as the security reviewer's charter has it, that holds a heading reading exactly `## Threat model`, then that heading and a commit, as in ``Threat model: `docs/persona-security-model.md`, `docs/security-model.md`, under `## Threat model`, at `<commit>` ``. The commit is the base ref finishing-work derives for the whole plan, resolved to its id and never the section's own base, so no section's edit to a model excuses a later section's fault. `git grep -lE '^## Threat model[[:space:]]*$' <commit> -- '*.md'` finds the files. List them in path order. Where no file at that commit holds the heading, the whole line reads `threat model: absent`, the words the security reviewer uses.

   **Every reviewer dispatch carries the standing absence-check clause as the Dispatch Brief states it, each sentence before `Build the control`, the blind lens included.** The control-building and probe sentences from there on bind a writer alone, since every reviewer runs read-only.

   **Trial: every code lens attaches a patch to each Critical and Major.** Each section round's code lens dispatch carries a `Patches:` line and the clause below, and no other does, finishing reviews included. Before every dispatch, re-dispatches included, the session makes an empty folder under the checkout's `.kit/scratch/patches/`, the line giving its absolute path in forward slashes, since Bash drops an unquoted backslash. Its name is a time stamp and lens, such as `20261127-141003-blind`, with no plan, section or round, since a round number tells the blind lens a Critical preceded. A Critical or Major closing in neither form is adjudicated as it stands, patch not offered.

   ```
   For each Critical and Major you report, write one proposed patch to a file of its own in the Patches folder, by its full path, named 1.patch, 2.patch and so on in the order of your findings. Write each file with a quoted heredoc, cat > "<full path>" <<'KIT_PATCH_END', in a Bash call of its own, with nothing after the terminator line, KIT_PATCH_END. One file holds one finding's patch. A patch is one or more edits in this form:
   === FILE <path from the repository root>
   --- OLD
   <the exact text to replace, copied from the file>
   +++ NEW
   <the text to put in its place>
   === END
   An edit that makes a new file leaves its OLD part empty, and one that only removes text leaves its NEW part empty. Patch your finding and nothing beside it.
   Close the finding's line with `patch: <full path>`. Where you cannot write one, close it with `patch: none - <why>`. Report every finding you would have reported with no patch asked: a finding you cannot patch is still a finding. Change nothing in the tree, and apply no patch.
   ```

   **No run of this session's overlaps the round, so any contention is somebody else's.** Where exactly one shared resource in this repo would block a reviewer's build or run, and anything holds it, a sibling session's suite or build included, carry the Dispatch Brief's workspace-constraint line into every reviewer brief.

   **A section's first review round runs every reviewer at opus over an opus writer or a Fable-led session's own section, and one tier up over a lower writer.** Every per-section lens's ceiling is Opus, the scope adjudicator's and the finding verifier's included. Round 1 is the full roster: the code pair, the document pair, or both where the Audience rule above summons both, plus each advisory lens whose trigger holds. Every later round is one dispatch at the writer tier, opus the ceiling and sonnet the floor: the prose-reviewer, carrying its round 1 brief, where the fix delta touched only deliverable documents and holds no control hunk, as the `findings.md` paragraph opening "A fix delta whose every hunk changes prose alone" defines one, else the adversarial-reviewer. A later round whose fix delta meets the security lens's trigger above summons that lens at its ceiling beside the one dispatch. The finishing pass is no stand-in, since its all-prose waiver does not share the trigger. The adversarial dispatch's round 1 brief gains `Fix delta:`, the files the fix round changed, from the fix writer's report or the orchestrator's edits. `Adjudicated findings:` lists each Critical and Major this section's earlier rounds returned, as the lens printed it, with its disposition from a closed set: fixed, justified-not-fixed, refused, refuted, declared, Minor-listed, held, deferred, routed-out. `refuted` entries carry the verifier's ground. From the fourth round of a section whose round file holds no restart line, a `Step back:` line names the rounds run and asks first whether the remaining findings share a cause in the approach, and that round reads the whole changeset. A section whose round file holds a restart line takes the `findings.md` paragraph opening "A ruling to continue is adopted as the ladder's ruling is".

   A correctness lens's Critical that survives adjudication unrefuted, in any round, save a settled record finding, re-raises the next round to round 1's roster, rows and tier, read against the writer tier in force when it dispatches. A re-raised round returning no such Critical hands the next round back to one lens.

   The writer tier is the session's model for an inline section and the tier that built an untiered one. The reviewer's tier rides as an explicit model override on every dispatch, save a Fable reviewer on a Fable-led session. A first-aim gate that could not be run at its fable tier is confirmed per finishing-work's unavailability rule or measured by step 1's capacity reading, compensated per dispatch table row "Gate compensation", and recorded. A gate aimed at its Opus ceiling that could not run there, confirmed per the unavailability rule, ends ungated with no lower compensation, recorded as finishing-work records an ungated end. A per-section reviewer below its lens's ceiling whose tier could not run, confirmed the same way, re-aims one tier up, one dispatch at a time with the ladder's one retry. A chain whose re-aim at that ceiling is itself ruled out ends that dispatch's gate ungated. A re-aim or an ungated end is neither pass nor failure for step 1's escalation ladder.

   **Never pre-judge the review:** do not tell a reviewer what to flag, what to ignore, or how to rate a finding ("treat as Minor", "the plan chose this"). Let each reviewer surface it and adjudicate per responding-to-review. **A repo-wide defect class is neither pre-judging nor contamination.** A standing property passes the blind-reviewer's test above and rides anywhere. A sentence that changes with the section is barred from the blind dispatch, and from all when it carries a rating. An `Adjudicated findings:` line is exempt, since it rates nothing new.

   **A code lens's return answers the changed-file list it was sent, or the lens is sent once more.** Every dispatch of a code lens carries the changed-file list beside the base ref. On a section round and on a `Step back:` round, take it with `git diff --name-only --no-renames <base ref>` unioned with `git ls-files --others --exclude-standard`, and on any other later round it is the `Fix delta:` files. On a round that also sends the document pair, the code lenses' list holds only the non-document files and any document holding a control hunk, as the `findings.md` paragraph opening "A fix delta whose every hunk changes prose alone" defines one. The blind lens's list omits `docs/` paths whatever they hold, as its brief above states. Before adjudicating any finding of a lens, compare the return's files block with the list it was sent. An incomplete return is one of three things, and the set is closed: a return with no files block, a listed file no line of the block names, or a line reading `not read`. Read the block's per-file lines alone. Its header's counts decide nothing, and a line naming a path the list does not hold is ignored. An incomplete return is an environment fault, neither a pass nor a failed round. Its findings stand and are adjudicated, and its verdict covers the files marked `read` alone. Dispatch that lens once more over the unaccounted files, at the same dispatch table row, with those files as its changed-file list. Once is once per lens per round. That dispatch completes the lens's own round, as `findings.md` says of a lens re-dispatched after the wedge hallmark finishing-work's unavailability rule defines. The round carries the more severe of the lens's two verdict lines, and the findings of both returns are adjudicated together. The Chapter's `Review Findings:` field names the lens sent once more and the files it was sent over. Check the second return against the list its own dispatch carried. A file still unaccounted for ends that lens's gate ungated over that file, recorded as `review: <lens> ungated (incomplete: <files>)`.

   **Bracket every round with a tree-state capture.** Run `git status --porcelain` before dispatch and on return, and compare them before acting on any finding. Two deltas are no incident. One is in a concurrent section's declared files while a live dispatch for that section covers them, checked against the live dispatches and what each was asked, as the interim board entry records them where one exists. The other is this session's own write under steps 4 through 8 or the interim-board ritual, its authorship read from the delta's content, never its path. Any other delta is an incident: restore the tree, record the delta and its agent in the Chapter, treat that agent's findings as suspect until re-reviewed against the restored tree, and jot a kaizen note.

   The per-section review pair is optional for a trivial, self-contained section, such as a rename, a comment or a one-line change with no logic, since finishing-work still covers it.

   **The Document Review Brief.** The document pair's dispatches fill this template. Add no field to the blind-reader's dispatch beyond what its input contract names.

   ```
   Document Review Brief:
   - blind-reader (one dispatch per persona the Audience: line names):
     - Document paths
     - Reader: the persona and its knowledge level
     - Nothing else that describes the documents' intent (a standing repo
       property may ride; anything that would change with the section may not)
   - prose-reviewer (one dispatch):
     - Spec path + document paths in scope
     - Amendments in effect: every entry from the plan doc's Standing Brief
       Amendments block, or explicitly "none"
     - Audience: each persona and its knowledge level, from the section
     - Voice: scott | company | other, naming a voice reference in the
       prose-register skill or naming none
     - Fact-base paths: the code, living docs, and the canonical numbers
       table where one exists
     - The prose-register skill's absolute path plus its
       references/ai-tells.md, resolved by the same ladder as the Dispatch
       Brief's style-skill bullet
     - The voice reference's absolute path where the Voice: value names
       one, resolved by the same ladder
   ```

   Where a prose-reviewer returns `NEEDS_CONTEXT`, supply a readable path to its rulebook and dispatch it once more at the same dispatch table row. A second such return ends the prose gate ungated, recorded with the path.

   **The dispatch table.** The model rule above sets each reviewer's model. Each kit dispatch takes its effort and route from its row. Other skills point at a row by its bold short name.

   | The dispatch | Model | Effort | Route |
   |---|---|---|---|
   | **Adversarial lens**: round 1 over an opus writer or a Fable-led session's own section, `adversarial-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Round 1 pair** over an opus writer or a Fable-led session's own section: `blind-reader`, `prose-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Round 1 blind** over an opus writer or a Fable-led session's own section, `blind-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Round 1 security** over an opus writer or a Fable-led session's own section, `security-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Later-round security summons** over any writer, `security-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Round 1 performance** over an opus writer or a Fable-led session's own section, `performance-reviewer` | opus | `medium` (frontmatter default) | Agent tool |
   | **Scope adjudicator**, in every shape step 4 and finishing-work dispatch it, `scope-adjudicator` | opus | `medium` (frontmatter default) | Agent tool |
   | **Finding verifier**, in every shape step 4 and finishing-work dispatch it, `finding-verifier` | opus | `medium` (frontmatter default) | Agent tool |
   | **Below-fable round 1**: reviewers one tier above a haiku- or sonnet-tier writer, whichever lens | sonnet or opus | `medium` | Agent tool |
   | **Below-fable later round**: one lens over any writer | the writer's tier, opus the ceiling and sonnet the floor | `medium` | Agent tool |
   | **Below-fable re-aim**: a per-section reviewer re-aimed after its tier was ruled out, landing below fable | one tier up | `medium` | Agent tool |
   | **Finishing reviews**: the document lenses and the final adversarial review, in the finishing pass's first round and in a round a surviving Critical re-raised | fable | `medium` | Agent tool, per finishing-work |
   | **Finishing advisory**: the security and performance lenses over the whole changeset | opus | `medium` | Agent tool, per finishing-work |
   | **Gate compensation** for a Fable gate ruled out | opus | `high` | Agent tool, per finishing-work |
   | **Opus implementer**, `implementer-opus` | opus | `medium` (frontmatter default) | Agent tool |
   | **Fable consultant**, `consultant` | fable | `high` (frontmatter default) | Agent tool |
   | **Consultant stand-in** where fable cannot run | opus | `high` | Agent tool |
   | **Plan review**, `plan-reviewer` | fable | `medium` | Agent tool |
   | **Spec blind read**, `blind-reader` | the session's | `medium` (frontmatter default) | Agent tool |
   | **Altitude interview**, `altitude-interviewer` | fable | `low` (frontmatter default) | Agent tool |
   | **Explainer builder**, `explainer-builder` | opus | `medium` (frontmatter default) | Agent tool |
   | **Explainer draft**, `explainer-builder` under a model override | sonnet | `medium` (frontmatter default) | Agent tool |
   | **Other below-fable dispatch** without a frontmatter effort | opus or sonnet | `medium` | Agent tool |
   | **Other fable dispatch**, the same at fable | fable | `medium` | Agent tool |

   An agent no row names runs at its frontmatter effort, if any, on its skill's route.

   **Passing a row's effort.** A row whose effort cell is not marked `(frontmatter default)` passes that effort on the Agent tool's `effort` argument, beside the row's model. The doctrine's standing-dispatch bullet is the explicit ask the tool's description requires, so no per-session ask is needed. Every such call fills this template:

   ```
   Reviewer Dispatch (all REQUIRED):
   - subagent_type: `grimoire:<seat>` for a seat `STRICT_SEAT` in the kit source's
     `plugins/personas/hooks/guards/agent-class.ts` names.
   - model: named explicitly, never left to inherit.
   - effort: named explicitly, never left to inherit.
   ```

   A dispatch carries the `Amendments in effect:`, `Trace target:`, `Failure by area:` and `Threat model:` lines the rules above give it, beside the template, not in it.

   The round stays one round: its dispatches go out together under the single tree-state capture and are awaited by the `WAITING:` turn end like any dispatch. Every input contract above still binds. Each blind prompt is its own literal, the blind boilerplate plus its contract inputs and nothing else. The property test judges the string each agent receives.

   Where the session's Agent tool carries no `effort` argument, which its own parameter list shows, the dispatch and any re-aim take the row's model override and the agent's frontmatter effort. The Chapter records the actual effort beside the row's.

   **Compensation belongs to gate-shaped work and never to plan-following work.** It reaches a Fable-aimed gate, the consultant among them, and never an implementer.

   **The reviewer reading contract.** The two passages below are the reviewers' own text, owned here and copied whole into their charters: the reading rule into the four code lenses, the finding verifier and the scope adjudicator, and the files block into the four code lenses alone. The orchestrator reads them as the contract it checks, never as an instruction to itself.

   <!-- KIT-DIFF-READ:BEGIN -->
   Read a changeset one file at a time. Take the changed-file list from your brief. Where the brief carries none, list the changed paths first with a name-only command. Then read each file's diff in a tool call of its own, with a command that names that one path, such as `git diff <base> -- <path>`. A listed path your charter excludes is not yours to read, by its diff or whole. Where the command prints nothing for any other listed file, the file is untracked, unchanged against the base, or gone from both, and your read is the file itself where one stands.

   A tool result that arrives as a notice that the output was saved or cut, with a preview in its place, is unread, however much the preview shows. Read it again with a narrower command, or, where the notice names a saved file in a tool-results folder, open that file and read it through in parts.

   A name list or a stat summary is no read of a file's changes.

   Where a file's changes could not be read whole, say so in your return and name the file.
   <!-- KIT-DIFF-READ:END -->

   <!-- KIT-FILES-BLOCK:BEGIN -->
   Close your return with this block, directly above your verdict line. After its header it holds one line per file of the changed-file list, the brief's or the one you listed, in the list's order:

   ```
   FILES: <n> listed, <r> read, <u> not read
   read: <path>
   not read: <path> - <why>
   ```

   A file is `read` where the whole output of its own diff command reached you, in one tool result or in parts by the routes above for a result that arrives saved or cut, whatever that output holds: hunks, a binary-file line, a mode change or a deletion. A listed file whose diff command printed nothing is `read` where you read the file itself through, or where no file stands at its path. Every other file is `not read`. Your verdict covers the files marked `read` alone.
   <!-- KIT-FILES-BLOCK:END -->

   **The Scope Adjudicator Brief.** Step 4's held finding and design stop and finishing-work's goal read fill this template.

   ```
   Scope Adjudicator Brief (all REQUIRED for the shape dispatched):
   - What, every shape: the plan's ## Goal, each ### N. section body less
     its Model:, Locus: and Method: lines and tier reason, ## Out of Scope,
     and ## Intent, ## Related, ## Standing Brief Amendments and the
     header's Test Reserve: line where the plan carries each, quoted or
     given by path.
   - Single finding: the finding verbatim with its lens and severity.
     Provenance: the base ref with the fix commits, or the latest
     fix-round capture path under .kit/.
   - Design stop: the finding, or the implementer's add-decision line in
     its place, and that line's first four parts, never its fifth.
     Provenance: as for a single finding.
   - Whole changeset: the charter's two questions. Provenance: the base
     ref and the plan's first own commit, <first>, the last line
     git rev-list --first-parent --no-merges <base>..HEAD
     prints, or none where it prints none. Where <first> is not none and
     git show --format= --name-only <first> -- docs/plans/<file>
     prints nothing, the provenance adds the words start unconfirmed.
   - Nothing else rides: no lean, no fifth add-decision part, no ruling
     the What line does not carry, no fix narrative, and no Approach,
     Decisions or Chapters.
   ```
