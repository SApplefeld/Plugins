# Docs Library Templates

Seed a new or retrofitted `docs/` library from these skeletons. Replace `<project>` with the project name. Keep the kit's house style, which the doctrine's Style section owns.

## `docs/README.md`: Index

```markdown
# <project> Docs

## Folder map

- **Root (`docs/`)** holds this index and stable solution documents.
- **`plans/`** holds active plans only. See `plans/README.md`.
- **`briefs/`** holds the plan brief of each active plan that has one, named after its plan, and each moves to `archive/briefs/` with its plan.
- **`changelog/`** holds one entry per finished piece of work a user can see, each change an item, filed by month and never rewritten. See `changelog/README.md`.
- **`features/`** holds one folder per finished feature, named after the plan that last remade its feature, with a technical document and a user guide, each kept current as the feature changes.
- **`archive/`** holds finished and abandoned plans, their briefs and backlog snapshots. See `archive/README.md`.

## Living documents

- **`backlog.md`** is the living handoff and next-steps doc.
- **`verification.md`** is the instrument catalog.
- **`direction.md`**, where it exists, is the operator's direction ledger, in the operator's own words. Sessions read it and never write it.

## Active plans

See `plans/`, where each plan's `Status:` header is its state.

## Archive

See `archive/`.
```

## `docs/plans/README.md`

```markdown
# Active Plans

## Rules

- A plan moves to `../archive/` the moment it reaches `Status: Complete` or is abandoned.
- Naming: `<project>_<content-type>_v<n>.md`. Increment the version rather than overwriting a prior one.
- The `Status` header drives the lifecycle. `Ready` plans surface as authored and parked, with no resume push. `In Progress` plans surface for resume. A `Complete` plan still here is flagged as unarchived.
- When a plan relates to or supersedes another, cross-reference it in a `## Related` section.

## Current

Each plan in this folder carries its state in its `Status:` header.
```

## `docs/archive/README.md`

```markdown
# Archive

## Contents

- **Completed and abandoned plans**.
- **Plan briefs** (`briefs/`), each moved here with its plan.
- **Backlog snapshots** (`backlog-YYYY-QN.md`).

## Rules

- Edit no archived plan, and delete nothing here. New work gets a new plan in `../plans/`, cross-referenced to the archived plan it builds on or supersedes.
```

## `docs/changelog/README.md`

```markdown
# Changelog

Each file under a `<YYYY-MM>/` folder here is one entry: an account of finished work a person using the product can see, each change an item. No entry is rewritten, moved or deleted, save the single `Corrected by:` line a corrected entry gains.

- **Started:** <YYYY-MM-DD, the day this folder was seeded>
- **Products:** <the product names an entry's `Product:` line may take>
- **Counts as visible:** <what a person who uses, installs or deploys the product here observes>
- **Published:** <where a product or page shows this changelog, or `nowhere` until one does>
```

## `docs/backlog.md`

```markdown
# Backlog

Active cross-effort next-steps and handoffs only. Per-plan history stays in the plan's Chapters.

Every active item carries the date it was parked: `- **<item> (YYYY-MM-DD).** <body>`. Items age from the first date on their line, so a keep at the aging check writes its fresh date first and keeps the original beside it (`(2026-11-07, parked 2026-05-01)`). An undated item is past the threshold by definition, so the prune pass backfills its date and adjudicates it in the same pass. A close past the bound of ten does neither, and leaves both to a prune pass of its own.

An item that waits on the operator, a check only the operator can run or a decision only the operator can make, is never parked here. Its one record is an open ask on the operator's ledger.

## Active

- (Active next-steps and handoffs. Each item takes the dated shape above.)

## Snapshots

A done or retired item moves to `archive/backlog-YYYY-QN.md`, never struck through in place.
```

## `docs/verification.md`: Instrument Catalog

```markdown
# Verification Instruments

Each row is an instrument a section's `Verify:` line names.

| Instrument | Command or observation | Pass reads as | Failure here looks like | Cost and lane |
|---|---|---|---|---|

## Failure by Area

Each row is a top-level area of the repository. Area names its path prefixes, and Skip names paths there a reviewer need not read for context, or `none`. A changed file under a Skip path is still reviewed.

| Area | What failure looks like here | What sees it | Skip |
|---|---|---|---|
```

The `CI gate` row is optional, so the seed above leaves it out. A repository writes it only where its pull requests run the whole suite in CI, and the host refuses a merge on a red result. It joins the instrument table in this form:

```markdown
| CI gate | The check `<check name>` runs the whole suite on every pull request. Its result for a commit: `<command>`. The tests a red run failed: `<command>`. A new run for a commit: `<command>`. | <what a green result reads as> | <what a red result reads as> | <the run's usual time>. Local lane: <the Instrument cell of another row>. |
```

## Backlog Snapshot: `docs/archive/backlog-YYYY-QN.md`

```markdown
# Backlog Snapshot YYYY QN

Items moved out of `../backlog.md` this quarter. Append-only within the quarter.

- YYYY-MM-DD: <item, one line, with the outcome>
```
