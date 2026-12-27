---
name: testing-discipline
description: "Discipline for which tests a change earns and keeps. Use when writing a test, deciding whether a change earns one, reading a section's Tests: line, spending or asking past a section's test allocation, or judging whether a test already in the tree still earns its keep. Triggers: a new test or test file, a test whose subject moved or was deleted, a suite audit, a test that reds on every intentional edit, a test reaching for a port, a spawn, a database or shared state, a test that waits out a real timeout, a test run that can hang, a tree-mutating probe, a `pending` probe marker left by an interrupted session. Lanes, reading a red, the clock and the mutation audit live in test-gates."
---

# Testing Discipline

A test is a liability bought on the hope of future information. This skill makes the maintenance cost visible at the moment of purchase.

## Triage

**A change earns no test until a candidate passes two questions, in order.**

The first question is what defect this test would catch. The answer names a defect of the code, never a function. A candidate with no answer is not written.

The second question is whether a session could make the change this test forbids on its own authority, with nothing else needing to change. Where it could, the test pins a choice rather than a requirement, and it is not written. Where a caller, a guard, a reader of the same value, or a shipped surface that states or depends on the pinned thing would have to change, it pins a requirement.

**The section's `Tests:` line is the floor and the ceiling.** It names the contracts the section must pin, and it names the allocation the section may spend on them, as a count of tests or of test lines by layer. The implementer spends inside it. A candidate the triage passes that the allocation cannot hold goes to the orchestrator as a request naming the contract and the second surface, and the orchestrator grants it from the plan's reserve or declines it with a reason. A candidate is never written first and justified after. A fix round draws from the reserve too, and only the regression test for a defect that actually happened draws without asking. That test alone draws past a spent reserve, where it pins a confirmed defect as the brainstorming skill states. The reserve is a plan header, and the brainstorming skill states how the architect sets both.

## What Earns a Test

A test is written for a contract whose break no gate short of a test reliably catches.

- **A cross-surface pin**: a writer and a reader share a value, and each side tested only against its own literal hides a mismatch.

**A requirement test is written from the contract before the code, against the public entry point.**

## What Retires a Test

A test in the tree retires when it falls in one of these classes, and a candidate that falls in one is not written. Where the contract still needs cover, the repair replaces the deletion.

- **An implementation mirror**: a test restating a function's body, which breaks on every intentional edit and sleeps through defects.
- **A count pin a sibling leg already covers**: a hardcoded count that another assertion in the same suite already checks. A count each side derives independently stays, and so does one that is the only detector of a symmetric removal.
- **An exact-wording pin on prose no identity contract covers**: any assert on the wording of stderr, stdout or a curated sentence, whatever else the code offers to assert. The repair runs in order. First, pin an exit code, a stable token or a machine-read field the code already offers. Otherwise, assert the structural fact: what happened, never what was said. A call refused, nothing written and a field holding a non-empty string are instances, and the list is open. Otherwise, delete the test. No code or token is added to make prose checkable. A text two or more surfaces carry by design keeps its byte-identity pin. So does a pin the security model cites as the only mechanical trace of a prose-enforced rule, once it was seen red on a copy without its phrase.
- **A duplicate**: a test whose failure implies another's and which catches nothing the other misses.
- **An orphan**: a test whose contract no longer exists; one whose contract merely moved earns a repointed test.
- **A pin on a choice**: a test that goes red on an edit a session could make on its own authority with nothing else needing to change. A test `docs/security-model.md` cites as a control, or as the only mechanical trace of a prose-enforced requirement, retires only in a section that amends that document to say what replaces it. Search the document for the test's file name and read the citing paragraph. Where it describes another test in the file, or says the file is not the control, no amendment is owed, and the Chapter's retire line says so.

A control leg is none of these, per the doctrine's withheld-control bullet ("A silent check earns its silence with a withheld control").

The six are instances of one class: a test whose maintenance cost is not paid for. Its red indicates no defect, or it stays green while the behavior it pins breaks, or the defect it would catch is caught elsewhere, or its contract is gone. A candidate in that class is not written and a test in it retires, even where no item names it.

A section whose own change reddened or edited an existing test names each in its Chapter and rules it a defect, a contract change the plan names, or a choice. A red ruled a choice retires or reshapes the test in the same section. It is never settled by widening the assertion to admit the new value.

## Three Currencies

**Every test the Chapter adds carries one line: the contract, the second surface, and its cost.** Tests the triage declined ride the same list, with the question that declined them.

A test's cost has two currencies and its worth has one. What it costs to keep is its lines, which the Chapter's gate line reports as test lines over production lines for the section, from `git diff --numstat` against the base, counting only files the whole-gate merge rule in `test-gates` calls code files. What it costs to run is its clock, which the gate line reports per the slowest-files bullet there. What it buys is the defects it alone would catch, which only the mutation audit measures.

## Shared Setup

**Any cost paid per test that could be paid once is paid once, at the widest scope the test's isolation allows.**

**When every test in an area shares the setup that avoids a hazard, green proves the behavior only under the one condition where the defect cannot happen.** So when an area's setup is uniform, ask what the uniformity avoids, and pin that hazard with one test that does not share the setup.

## Price the Shape at Authoring

Any shared resource that could be owned is owned. For a test that spawns a process, directly or through a shared helper, or builds a fixture per test, the Chapter names the file it joins and the spawn sites it adds.

**A test never waits out a real timeout.** The timeout is injected and the test spends milliseconds proving "we give up after N seconds".

**A test run that can hang carries a limit the runner itself enforces, set before the run starts.** The `test-hang-gate` guard refuses a call missing a flag its runner needs. It accepts, among others, `dotnet test --blame-hang-timeout 5m --blame-hang-dump-type none` and `node --test --test-timeout=<ms>`, with example limits. A Node run over code a probe broke, which may spin synchronously, also runs under an outer `timeout <seconds>` wrapper, the coreutils command Git Bash ships. A tree-mutating probe runs as a wrapper whose restore runs in its exit path, and the `pending` marker below covers a killed wrapper. Before the first mutation, the wrapper writes the file copies and a restore script to `.kit/scratch/probe/<slug>/`. Beside them sits a `pending` marker holding the mutated paths, one per line. The restore script deletes the marker once each restored file diffs clean against its copy. A session resuming after an interruption runs the restore script beside every `pending` marker before it reads the tree.
