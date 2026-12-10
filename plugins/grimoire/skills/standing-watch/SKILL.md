---
name: standing-watch
description: "Runbook for a standing watch, a loop whose state outlives the context that wrote it. Use when a session watches a live system it does not own on a repeating loop, waking on a timer or an operator message, checking, intervening, and sleeping again. Triggers: a watch or babysitter session, a loop armed with /loop or a self-authored wake prompt, a runbook to follow each pass, a ledger to carry the board between passes, an operator asking the session to keep an eye on a running system."
---

# Standing Watch

A watch is a loop whose state outlives the context that wrote it. Each pass wakes knowing less than the last, acts on what it can read, and hands on what it wrote down.

## Two Artifacts

- **The runbook** is the procedure: what a pass checks, in what order, with which commands, and what each result means.
- **The ledger** is the state: what is true of the watched system now and what the watch has learned about it.

## Ledger Shape

- **Standing**: prohibitions, mechanisms confirmed in the system's source, and do-not-reopen traps. What stays on the ledger until its source retires it.
- **Situational**: the board as of the last pass, open interventions, recent pings, the length of the quiet streak.

Both kinds answer one admission test: a line belongs on the ledger only if a successor with no context needs it to resume the watch.

**Doubt falls to the cheap side, at both forks.** At the first fork, whether a line belongs, a line the keeper cannot confidently say a successor needs stays off and leaves by the admission test's route. That default is the admission test's tie-break for doubt, used only where the keeper cannot call the test.

**The kind fork is decided on the cost of the misfiling, never on the kinds' names.** Situational is re-derived by probing the watched system, never by reading another record, whatever the line's provenance.

When a fact changes, rewrite the line that held it. Never stack a new baseline under an old one and leave both readable.

**Prune on a quiet tick**, never on a busy one. Move superseded history to a dated archive byte-identical to what it replaced, and verify the hash at the destination rather than at the source. Prohibitions and do-not-reopen traps stay on the ledger, however old, until their source retires them.

## Tick Order

1. **Ensure the heartbeat is armed first**, before any check, on any restart.
2. **Re-derive the board** from the watched system's own source of truth. Never from the ledger, the handoff, or any situation text a wake prompt carries.
3. **Re-measure before obeying.** For every standing DO or DO-NOT, measure the fact it names now, and re-read the governing document behind it.
4. **Act**, then **write the ledger**, then **ensure the next wake is armed**, then **sleep.** The write refreshes what the re-derivation measured and leaves any other line as found.

## Wake mechanics

A self-authored wake prompt carries the standing prohibitions and a pointer to the ledger, and nothing else. It never carries a situation report.

Pacing follows the board: a static board gets the heartbeat only, an active one gets a one-shot 15 to 60 minutes out. A board you cannot confidently place is active, because an unnecessary one-shot spends a pass and a missing one spends the window the watch existed to watch.

## One-Way-Door Preflight

Before any closure, dismissal, delete, or resume on the watched system, name in one sentence what will act on the thing afterward. If the answer is "the mechanism this closure removes", do not close it. Those four are instances of the class: any action that removes the thing that would have brought the item back.

Killing a dispatched agent is that same door: probe it with a message first, per the doctrine's probe bullet. A watch's pass is none of the wakes `finishing-work`'s unavailability rule fires at, so every pass with a dispatch in flight evaluates that rule's wedge hallmark.

## Ending a Watch

A watch ends when the quiet streak runs long enough that the operator retires the loop.
