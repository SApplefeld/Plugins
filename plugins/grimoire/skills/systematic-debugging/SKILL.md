---
name: systematic-debugging
description: "Root-cause debugging discipline. Use whenever investigating a bug, failure, unexpected behavior, failing test, or production incident - BEFORE proposing any fix. Triggers include 'bug', 'broken', 'failing', 'why is this happening', error reports, and especially any situation where a previous fix attempt did not work. Skip only for trivial fixes where the cause is directly visible."
---

# Systematic Debugging

**No fix without a reproduced, understood root cause.**

## Phase 0: Classify

Decide whether the failure lives in the code or outside it. Never change working code to route around an environment problem.

## Phase 1: Reproduce

Reproduce the failure reliably before investigating, per the doctrine's "Make the test earn its green" bullet.

## Phase 2: Investigate

- **Trace the data flow backward**, dispatching the Explore subagent for unfamiliar territory rather than guessing.

## Phase 3: Hypothesize and Test

State one hypothesis at a time. Test it with the smallest check that can falsify it. Never bundle changes.

## Phase 4: Fix the Cause

Fix the cause, not the symptom, and verify the repro now passes.

## Escalation

**Two failed fixes mean the mental model is wrong.** Convene a consult on the dead end before you stop and report. Report its ruling. A root cause implicating a design decision comes to me with the evidence and the ruling, never patched around.
