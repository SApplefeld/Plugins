---
name: testing-discipline
description: "Discipline for which tests a change earns and keeps. Use when writing a test, deciding whether a change earns one, reading a section's Tests: line, spending or asking past a section's test allocation, or judging whether a test already in the tree still earns its keep. Triggers: a new test or test file, a test whose subject moved or was deleted, a suite audit, a test that reds on every intentional edit, a test reaching for a port, a spawn, a database or shared state, a test that waits out a real timeout, a test run that can hang, a tree-mutating probe, a `pending` probe marker left by an interrupted session. Lanes, reading a red, the clock and the mutation audit live in test-gates."
---

# Testing Discipline

A test is a liability bought on the hope of future information.

## Triage

**A change earns no test until a candidate passes two questions, in order.**

First, what defect would this test catch? The answer names a defect of the code, never a function. A candidate with no answer is not written.

Second, could a session make the change this test forbids on its own authority, with nothing else needing to change? If so, the test pins a choice, and it is not written. It pins a requirement where a caller, a guard, a reader of the same value, or a shipped surface that states or depends on the pinned thing would have to change.

**The section's `Tests:` line is the floor and the ceiling.** It names the contracts the section must pin and the allocation the section may spend on them, as a count of tests or of test lines by layer. The implementer spends inside it. A candidate the triage passes that the allocation cannot hold goes to the orchestrator as a request naming the contract and the second surface, and the orchestrator grants it from the plan's reserve or declines it with a reason. A candidate is never written first and justified after. A fix round draws from the reserve too, and only the regression test for a defect that actually happened draws without asking. That test alone draws past a spent reserve, where it pins a confirmed defect. The reserve is a plan header, and the brainstorming skill states how the architect sets both.

## What Earns a Test

Write a test for a contract whose break no gate short of a test reliably catches.

- **A cross-surface pin**: a writer and a reader share a value. Each side tested only against its own literal hides a mismatch.

**Write a requirement test from the contract before the code, against the public entry point.**

## What Retires a Test

A test in one of these classes retires, and a candidate in one is not written. Where the contract still needs cover, the repair replaces the deletion.

- **An implementation mirror**: a test restating a function's body.
- **A count pin a sibling leg already covers**: a hardcoded count that another assertion in the same suite already checks. A count each side derives independently stays, and so does one that is the only detector of a symmetric removal.
- **An exact-wording pin on prose no identity contract covers**: any assert on the wording of stderr, stdout or a curated sentence, whatever else the code offers to assert. Repair in order. First, pin an exit code, a stable token or a machine-read field the code already offers. Otherwise, assert the structural fact: what happened, never what was said. Otherwise, delete the test. Add no code or token to make prose checkable. A text two or more surfaces carry by design keeps its byte-identity pin. So does a pin the security model cites as the only mechanical trace of a prose-enforced rule, once it was seen red on a copy without its phrase.
- **A duplicate**: a test whose failure implies another's and which catches nothing the other misses.
- **An orphan**: a test whose contract no longer exists. Repoint a test whose contract merely moved.
- **A pin on a choice**: a test that forbids a change the second triage question lets a session make alone. A test `docs/security-model.md` cites as a control, or as the only mechanical trace of a prose-enforced requirement, retires only in a section that amends that document to say what replaces it. Search the document for the test's file name and read the citing paragraph. Where it describes another test in the file, or says the file is not the control, no amendment is owed, and the Chapter's retire line says so.

A control leg is none of these, per the doctrine's withheld-control bullet.

The six are instances of one class: a test whose maintenance cost is not paid for. Its red indicates no defect, it stays green while the behavior it pins breaks, its defect is caught elsewhere, or its contract is gone. No such test is written or kept, even where no item names it.

A section whose own change reddened or edited an existing test names each in its Chapter and rules it a defect, a contract change the plan names, or a choice. A red ruled a choice retires or reshapes the test in the same section. It is never settled by widening the assertion to admit the new value.

## Three Currencies

**Every test the Chapter adds carries one line: the contract, the second surface, and its cost.** List the tests the triage declined there too, with the declining question.

A test is priced in its lines, its clock, and the defects it alone would catch. The Chapter's gate line reports the first two, per the test-ledger and slowest-files bullets of `test-gates`. Only the mutation audit measures the third.

## Shared Setup

**Pay once any cost paid per test that could be paid once, at the widest scope the test's isolation allows.**

**When an area's setup is uniform, ask what hazard the uniformity avoids, and pin that hazard with one test that does not share the setup.** Otherwise green proves the behavior only where the defect cannot happen.

## Price the Shape at Authoring

Let each test own any shared resource that a test can own. For a test that spawns a process, directly or through a shared helper, or builds a fixture per test, the Chapter names the file it joins and the spawn sites it adds.

**A test never waits out a real timeout.** Inject the timeout.

**A test run that can hang carries a limit the runner itself enforces, set before the run starts.** The `test-hang-gate` guard refuses a call missing a flag its runner needs. It accepts, among others, `dotnet test --blame-hang-timeout 5m --blame-hang-dump-type none` and `node --test --test-timeout=<ms>`, with example limits. A Node run over code a probe broke, which may spin synchronously, also runs under an outer `timeout <seconds>` wrapper, the coreutils command Git Bash ships.

Run a tree-mutating probe as a wrapper whose restore runs in its exit path. Before the first mutation, the wrapper writes the file copies, a restore script and a `pending` marker to `.kit/scratch/probe/<slug>/`. The marker holds the mutated paths, one per line, and outlives a killed wrapper. The restore script deletes it once each restored file diffs clean against its copy. A session resuming after an interruption runs the restore script beside every `pending` marker before it reads the tree.
