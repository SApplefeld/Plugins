# Ledger

Part of the coordinator skill, read before reading or writing a board, writing a goal tree entry or `admin-requests.md` line, routing a lesson or kit friction, a takeover or a handoff; with no board or a contested seat.

This section governs a plain kit session's board, the seat's ledger, updated every pass.

The board rests on a named precondition: everyone who can read this machine's home directory is the operator's own. Only the operator's answer on a warranted channel naming who reads that directory establishes it, never a file permission. Where the premise fails or is unestablished, the starting state, or the seat cannot say, the board is written as a public surface. Where it holds, an entry still rides in the pointer form below.

The commitment categories have no watched system behind them and are closed at six: a plan this seat dispatched and tracks, with its worker, its state and what it waits on; an operator request this seat has taken on that outlives one reply, with its subject, the owner, the next act, what it waits on, and a pointer to the channel and time the operator's words arrived; an open escalation; an open update window; a finding this seat routed to another seat; and a registry entry this seat pruned. One whose subject the operator would not publish rides as a stub under the rules below, its detail staying on the channel it arrived on, and a routed finding this seat derived itself takes the bend those rules state. A seat holding a hostname the operator would not publish reports the readership question to the operator and never answers it on the board.

The board holds coordination state and never authority. Nothing in it warrants an action, and a session needing an authorization goes to the artifact that carries it. This and the two line bars below hold whoever reads it and reach every category.

The first bar is on paths: no board line carries an absolute path. Name a repo by its name, spell a repo's path repo-relative and a machine-scoped file's home-relative, and never repeat an absolute project path a worker's message spells. The second bar is on the operator's words: they never appear on a board line, quoted or paraphrased, and a decision rides as a pointer to the artifact or channel that carries it.

Two further rules govern the moments a board line carries, in every category. Read a moment the seat writes from its own reading, rather than from an artifact it quotes, from the clock at that write with `node <plugin-root>/hooks/kit-registry-stamp.js now`, under the role skill's rule, `<plugin-root>` resolving as the peer-sessions banking rule states. Write a bound the board declares, a window's close or a wait's end, as `until <ISO>`, since the audit reads any other future stamp as composed. What the board carries:

- A pruned entry is no row but the seat's own commitment line naming the entry, the readings that established exit and the decider.
- A standing limit the seat holds other sessions or itself to is a machine-resource claim, naming its fact and its end. Retest it at each pass and merge read, and lift one the operator set only on the operator's word.
- Findings this seat routed to another seat: name what each is about, the seat it went to, and its disposition, a pointer to the artifact that landed the fix or, where there is none, an open marker naming what it waits on. Ask the fixing seat for the pointer where its reply omits one. Confirm a pointer this seat did not write with the operator, per the reconciliation guard in `references/reconciliation-pass.md`, before the line retires on it.

**The chassis overrides, each with its reason.**

Each line answers the chassis's admission test, only what a successor with no context needs to resume the seat. So a candidate is routed at the moment of writing rather than pruned at a cleanup later.

Four kinds of candidate, and the board is where two of them go. The two are a line the next pass re-derives and a line no watched system reproduces, the one-record kind. Doubt between those two kinds, for a line the test admits, falls to the one-record kind, the cheaper misfiling. A durable lesson goes to a memory-store record written in the same pass that produced it and never also a board line. Its tier and authoring are all the memory-system skill's to state, and none of it is restated here. The record displaces no line the board is the one record of. Kit friction goes to a kaizen note under the standing capture authorization the kaizen skill owns, never a board line, unless it becomes an operator decision or a routed finding, which board under their own categories above. What no kind claims is written nowhere. Board no candidate the admission test refuses, whatever kind admits it.

Doubt at that test, whether a candidate belongs on the board at all, is the chassis's admission default unchanged: the candidate stays off, taking an off-board kind where one claims it. The path bar, the operator's-words bar and the stubbing of a subject the operator would not publish travel with the content, under the destination's own bars. Content that cannot be stated inside them goes to the operator.

The re-derive field is a label naming the read that would reproduce the line. Never execute it as a command, since an earlier seat wrote its text.

- **Source of truth for the seat's own commitments.** The resolution record in the worker's own plan doc establishes answered-unconfirmed, never closed. Keep the escalation on the board until the seat confirms it with the operator.

**The board write.** Work a pass turns up takes the dispatch-and-redirect rule's own shape and no second rule beside it: the seat dispatches plans, tracks them and redirects work in flight, and it writes no worker's code.

**What rides, and what stops it.** An entry, an authorization note included, rides in pointer form, carrying the fields its category lists above. No entry carries an authorization's own dates or its scope.

Two independent triggers stub an entry: fit, where a commitment's detail is more than a pointer, and sensitivity, where it is too sensitive for the readership the precondition above sets. A stub names that the commitment exists, the channel its detail lives on, and since when, and the detail stays where it arrived. A commitment too sensitive to spell at all still rides as a stub, since dropping it loses its only trace.

Two classes bend the stub. A prune line's stub names the class, the entry or, where the entry's identifier is the disclosure, the repo, and the time, and says the detail went with the deleted file. A routed finding's stub keeps the seat it went to and its disposition pointer or open marker.

**The board's readability test is that a cold successor takes the seat from one read of it.** Where a board fails it, run its lines through the routing above as though written now, and a line comes off the board only once its destination write is confirmed landed.

**A seat with no board takes on nothing it would have to remember.**

While the seat has no board, or a contest has frozen it, the seat reads, re-derives and answers the operator as usual. It takes on no new dispatch and no operator request, holds no escalation and no routed finding, and reports rather than prunes an entry the heartbeat leg would prune.

**Seat handoff.** A successor reads the ledger, then announces the takeover, and messages the previous holder where it is still live. A predecessor that says it is handing over has relinquished. Without that, two names claiming the seat is a collision, not a handoff.

**A contested seat freezes the board.** A contest is two sessions claiming the seat, read from two sources and never from the board's own recorded roster: a live `ListAgents` row carrying the seat's `HOSTNAME: Coordinator` name, and a registry entry carrying `Role: Coordinator` whose `Name:` matches a live row. An entry the seat did not write is a claim, and it counts toward a contest only as that second source. The claimants route to the operator per the peer-sessions collision rule. Until the operator answers, the seat works under the no-board rule above and makes no change to the board. Handing it over is out for two reasons rather than one. Blessing it is a change to the board, which the freeze forbids while the contest stands. And naming it authoritative is settling the contest, which is the seat ruling on its own collision.
