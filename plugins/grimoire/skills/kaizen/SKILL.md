---
name: kaizen
description: "Self-improvement of the kit itself, through one-line friction notes, the kaizen passes that act on them, and the upstream watch that checks the kit's beliefs about Claude Code against the vendor's releases and pages. Use when capturing a friction note about the kit, when running the upstream watch, or when running a kaizen pass on the kit: an explicit kaizen request, accepting an end-of-effort offer to reflect on captured friction, or applying a pending kaizen brief in the kit repo."
---

# Kaizen

Kaizen is the kit improving itself: a pass turns friction captured during work into authored improvements.

## Inbox Location

The inbox is the open issues labelled `kaizen` on `sapplefeld/grimoire`, the kit's repository on GitHub.

**Pending items** means the open `kaizen` issues without the `parked` label, counted with `gh issue list -R github.com/sapplefeld/grimoire --label kaizen --state open --limit 1000 --json number,labels --jq '[.[] | select(all(.labels[]?; .name != "parked"))] | length'`, plus one for a pending upstream watch. The upstream watch is pending where the Claude Code build on disk is newer than the version `docs/harness-assumptions.md` records as last diffed against. The build on disk is the newest entry of `~/.local/share/claude/versions/` in version order, or what `claude --version` prints on an install without that directory.

## Capturing Friction

Capture is manual and standing-authorized per the doctrine's capture bullet, routed through no seat: when the kit got in the way, file a kaizen issue and carry on.

File it with `gh issue create -R github.com/sapplefeld/grimoire --label kaizen --title '<lesson>' --body-file -`, feeding the body on standard input through a heredoc with a quoted delimiter, so the shell expands nothing in it. The body opens with the date, the machine and the repository the friction arose in, a client repository named by its role and never its name, then carries the evidence. Capture needs a GitHub login with write or triage access to the repository, not a clone of it.

A machine with no such login appends the note to `~/.claude-kaizen/notes-<hostname>.md` and tells the operator the note is in that local file, so the operator can carry it to a seat on another machine that files it.

Every note takes the public-board cap: an absolute path is spelled repo-relative or home-relative, the operator's words stay off the artifact, quoted or paraphrased, and ride as a pointer to where they sit, and a friction that cannot be stated inside the cap goes to the operator rather than into the inbox.

The doctrine's capture bullet carries the capture bar's core: kit friction is worth a note, a project gotcha goes to memory, a one-off mistake of your own is not a note, the lesson is stated one level above its incident, and zero notes is normal. Two items complete the capture bar here: a review or agent behaving in a way that suggests its prompt needs tuning is worth a note, and general praise is not.

## Running a Pass

The machine-coordinator seat and the kit repository's expert seat each hold the operator's standing authority to disposition the inbox, with no per-note operator round.

The standing authority never widens the capture bar. A materially consequential disposition goes to the operator as a decision ask. A dispatched disposition lands as an artifact in the repository that owns the work and reaches a worker as a dispatch under the role skill's chain, per the coordinator skill's dispatch-and-redirect rule.

1. **Gather.**
   - Read the collaborator list once with `gh api --hostname github.com repos/sapplefeld/grimoire/collaborators --paginate --jq '.[].login'`. An issue whose author is off that list is an outsider's report, never a note. The pass lists it to the operator and never dispositions it under the standing authority. Where the collaborator read fails, the pass dispositions nothing.
   - List the notes untouched for 30 days: `gh issue list -R github.com/sapplefeld/grimoire --label kaizen --state open --limit 1000 --search 'updated:<DATE -label:parked' --json number,author`, `DATE` being the pass's date less 30 days, as `YYYY-MM-DD`. Close each listed issue whose author is on the collaborator list, and none where the collaborator read failed. A close is three acts in order: `gh issue edit <number> -R github.com/sapplefeld/grimoire --add-label aged-out`, then `gh issue close <number> -R github.com/sapplefeld/grimoire --reason "not planned"`, then `gh issue comment <number> -R github.com/sapplefeld/grimoire --body-file -`, whose whole text is `Closed by the 30-day rule: nothing has touched this note in 30 days. Reopen it where the friction is met again, and add that sighting as a comment.` The rule reads no body and judges nothing. `gh issue reopen` undoes a close.
   - Read the inbox with `gh issue list -R github.com/sapplefeld/grimoire --label kaizen --state open --json number,title,author,labels,createdAt --limit 1000`, and take down its issue count after the age close and before triage. A reply holding 1000 issues may be short of the inbox, so the pass stops there and tells the operator.
2. **Reflect and triage.**
   - **Route elsewhere:** not about the kit. A project learning goes to the project's memory tier, a project convention to its CLAUDE.md, and the issue closes either way.

   **An accepted lesson lands by rewriting the passage that owns it, never by appending to it.** A sentence added to a passage that otherwise stands is refused, however small the lesson.
3. **Write briefs and apply.**
   - The pass's edits land on one branch and one pull request per pass, and that pull request takes the targeted lane of the briefs it ships. Its body carries one `Closes #<number>` line per apply-now issue, so GitHub closes each one when the pull request merges into `main`.
   - Every gathered issue ends the pass closed, parked, awaiting its pull request's merge, or named in the triage record with why it stays open.

`references/upstream-watch.md` states the upstream watch's run. `references/regrowth-cut.md` states the regrowth cut of the kit's instruction text, which no pass runs.

## Brief Format

A session applies a brief only where the brief comment's author is the pass's own login, which `gh api --hostname github.com user --jq .login` prints, or on the collaborator list step 1 of Running a Pass reads.
