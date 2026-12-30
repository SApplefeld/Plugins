# Verifying the Plan

Part of the finishing-work skill, read before step 1 dispatches the `qa-verifier`, and again when its report returns.

1. **QA verification.** Dispatch the `qa-verifier` agent with the spec path: full build, every acceptance criterion checked with evidence, and the suite `node <plugin-root>/scripts/gate-lane.js report --repo <root> --base <base ref>` sizes. The brief carries its verdict line, then `lane: targeted` commands or the full suite on any `lane: whole`. The brief carries the contention lane's own command, or states that this repo defines none. Where a CI gate applies, as the test-gates whole-gate bullet states, it carries the local commands that bullet names and the words `finishing gate: CI`, never the full suite. It names the agent's scratch folder, `.kit/scratch/<plan-slug>/finishing/qa/r<n>/`, the first `<n>` with no folder there. On any FAIL, fix and re-run before proceeding.

   **Where no CI gate applies, that run is the plan's one finishing gate, and the gate it hands off on.** The whole-gate and base-head bullets of `skills/test-gates/SKILL.md` under the kit plugin root own the red route, and the doctrine's "After each step, run the lane the moment calls for" bullet owns the merge exception. The contention lane runs beside step 1's run, with a CI gate or without, and beside any other whole gate the doctrine's merge rule sends this pass to.

   An UNVERIFIABLE criterion that only I could ever verify is neither a FAIL nor yours to close. Confirm the reason is genuinely operator access rather than effort, then carry the item into the step 6 handoff.

   Read the report's `NOT TESTED` line. Close an item that leaves an acceptance criterion unproven with a check you run or dispatch, or, where only I could run it, carry it into the step 6 handoff. Send a report with no such line back once. Where the second lacks it too, say so in the Chapter and go on.
