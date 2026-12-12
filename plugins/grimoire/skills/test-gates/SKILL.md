---
name: test-gates
description: "Which tests run after a change, how a red is read, what the clock means, and how a suite is audited. Use when choosing a lane after a fix or at section close, running the finishing gate, reading a red or a wall-clock figure, recording the gate line in a Chapter, mapping a repo's test layers by run cost, or auditing a suite or a suspicious section with mutation testing. Triggers: a fix round tempting a full-suite re-run, a suite that reds only beside a busy neighbor, a wall clock that grew, a gate past a few minutes, a prune plan, a reviewer asking whether a section's tests detect anything. Whether a change earns a test lives in testing-discipline."
---

# Test Gates

Nothing in this file is a command to run.

## Layer Map

**A repository's tests are mapped by what they cost to run, and the map is a per-repository fact beside the lane commands.** The map records the repository's own layer names against one ladder: in-process tests with no external resource, tests against a database, tests against a process or a port, tests driving a whole flow end to end.

## Test Lanes

The doctrine's gate bullet ("After each step, run the lane the moment calls for, and report the delta") names which moment takes which lane.

- **The targeted lane** is the changed files' tests plus any whole-tree pin whose subject those files are.
- **The whole gate** is the full suite. The finishing gate runs at finishing, before the plan's handoff, on the lane the lane script prints from the repository's lane map. The lane script prints `lane: whole` where the map cannot bound the delta or the daily gate below has no fresh green run. A stale record alone still prints the targeted lane, under a label, and the finishing gate stays whole. Finishing and the handoff are one moment. A plan pays one green finishing run, and every change after it takes the targeted lane over its own delta. The lane script sizes such a change with `report --base HEAD` before its commit, since that report lists every uncommitted path. The one finishing gate is the run that ends green, so a red of the plan's own is fixed and the gate re-run on a fresh lane-script report. A fix to a finishing-gate red runs the red files alone to green before the gate re-runs. A merge takes the whole gate only where a code file conflicted or both sides changed one. Any other merge takes the targeted lane over the files one side changed. Where the map cannot bound that delta, the side merged in serves, read with `--base` naming the receiving branch's tip before the merge. Where the map bounds neither side, the whole gate stands in for that lane. A code file is one that runs or is loaded by what runs. That covers a source file, a script, a hook, a test file, a query or schema file, and a config file a hook, script or program reads to decide what it does. Three kinds are not code files for this rule: markdown, a skill's `SKILL.md` and a probe included; plain text; and a budget or fixture file that only tests and the tool maintaining it read, as `test/size-budget.json` is. A merge whose delta touches the sources a local build artifact is stamped from rebuilds before it gates. In the kit repository those sources are the files under `plugins/grimoire/hooks/`, rebuilt with `build.ps1` or `build.sh`.
- **The contention lane** holds the tests whose subject is genuinely machine-shared state, each saying so in its own text. It runs serially, beside the finishing gate or any whole gate, and at section close whenever that section's delta touched the lane's subject. The lane map's `contention` key lists its tests, each under `test/contention/`, outside the whole gate's glob.
- **The whole gate's baseline is the base head.** No plan runs the whole gate at its start to record a baseline. The finishing gate runs once, after the plan's branch has taken in the integration branch. Where the gate reds any test file, add one worktree under the repository's `.kit/` scratch path at the integration branch's commit that merge took in, built first where the repository's tests read a build output. Run each red file there alone with the repository's own test command, then remove the worktree. Each base-head result rides the Chapter's `Gate:` line beside the gate's own counts, as `base head <sha>: <file> <pass>/<fail>`. A file red on the branch alone is the plan's, fixed on the plan's branch. A file red on both sides is the trunk's. The red protocol below still names it flake or regression, and then the session fixes it before the handoff, on a branch cut from the trunk with a pull request of its own. A red whose fix is a design of its own becomes a spec instead. The handoff waits on that pull request or that spec. A trunk red never goes to the kaizen inbox or the backlog, since a red left for later stays red for every plan after this one. A defect that reached the trunk or a live run past a green gate is recorded in the repository's escaped-defect set by the plan that fixes it, founding the set where the repository has none, as an entry where an offline check now sees it and otherwise with the reason none can.
- **The daily gate is the trunk's whole gate once a day, slow suites admitted, skipped where the day's delta holds no code file.** A red narrowed to one trunk commit takes the base-head bullet's trunk-red route that day. A commit with no fix draft by the next run is reverted by an architect plan, its work returning under a new plan. A finished run whose every failure sits in a test file that passed alone records green and names each one. A name that passes only alone in this run and in two or more of the nine gated runs before it records red under `repeat_flake`, which takes the trunk-red route.

## Reading a Red

A `personas-suites: load-only` line in a lane's or gate's output is the persona runner's own run alone: that suite counts as passed, the line rides the Chapter's `Gate:` line, and no worktree is added for it.

A red is discriminated by protocol, not by re-running the world:

1. **Capture the exit code and the discriminating output from the run itself**: a foreground run's own exit status, or a backgrounded run's marker and the error text in its own log. Where the environment refuses the marker compound, read the run's own summary output after the notification instead.
2. **Solo, then class, then a full re-run with no code change, then a clean tree.**
3. **Name it flake or regression, with the reason, before moving on.**

## Clock and Box

- **Capture the clock with the baseline.** Record the suite's wall clock beside the baseline's pass/fail counts, and name the lane the baseline ran on.
- **The gate line names the slowest files and the fixture time.** Beside the clock, the Chapter's `Gate:` line carries the five slowest test files by summed test time and the time spent in fixtures before any test ran, each with its figure.
- **The gate line carries the section's test ledger.** Tests added, tests retired, and test lines over production lines for the section's delta, counting only code files as the whole-gate bullet defines them.
- **Moment-pin a measured figure.** A measured figure recorded in a journal-layer artifact carries a moment-pin: what produced it, when, on which machine, and under what contention. The machine is part of the pin, since the configuration epoch a figure is read against is recorded per hostname, and the memory-system skill owns that record and the expiry rule that reads a figure against it. Where a rule of the project bars the machine's host name from its files, the pin names the machine by an alias, plain words that hold no part of the barred value. One project memory record, named `machine-alias-` followed by the alias in lowercase with hyphens for spaces, holds in its body the host name the alias stands for: the session that first writes the alias writes that record with `memq put`, and a reader of the pin reads the host name there. A pin that names its machine by such an alias is whole. Within a plan doc, pinned figures sit only in its Chapters, its interim board entries and its Evidence section. Deep evidence behind a figure lives in memory or in that Evidence section, and a journal line cites it there.
- **Record the contention beside the clock.** Every wall-clock figure carries the box's process count and free memory, captured at the run. Growth is a finding only against a baseline at comparable contention or a same-conditions trend.
- **Check the box before any suite.** Poll as the doctrine's machine-budget bullet ("One heavy process at a time is a per-machine budget, not a per-directory one") states, counting a runner or build whatever its engine, whether owned by another session or by a running engine. The poll is a sample, never a clearance. It cannot see in-process agent fan-out, which spawns no engine, and it cannot see a neighbor that starts after the sample and before the suite. A clean poll is a basis for starting and never proof the box is empty.

## Mutation Audit

**A mutation run measures what a test detects, and it is the only instrument that does.** The score is the share killed, and the score is not the useful part. The per-test kill sets are, since two of testing-discipline's retire symptoms fall out of them mechanically: a test that stays green while the behavior it pins breaks has an empty kill set, and a test whose defects are caught elsewhere has a kill set another test's contains.

**The run credits every failing test, or its per-test data is wrong in a known direction.** Stryker's `disable-bail` and its equivalents in other tools are on for every audit, and a kill set from a run without it is not read.

**The run is scoped, because its cost is the mutant count times the covering tests' clock.** The audit runs over one folder under a prune plan, or over one section's changed lines with the tests that section added when a reviewer flags it, with the tool's incremental mode where it has one.

**The audit produces three lists, and each list is a question, never a verdict.**

- A test that kills no mutant asks whether the defect it names is one the mutator can produce. A test that kills nothing where the mutator reaches is opened and read.
- A test whose kill set another test's contains asks whether it pins a contract the other does not name, and whether its red localizes a defect the other's red only reports.
- A survivor on a line a section changed asks whether the section's tests check the behavior they are named for. A test named for a rule whose boundary comparison survives under its coverage has an assertion too loose to see the rule, and the repair is to strengthen it, not retire it.
