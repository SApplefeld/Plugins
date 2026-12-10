# Holding a Blocker

Part of the peer-sessions skill, read while the worker holds a declared blocker: when an answer to it arrives, when the coordinator asks after it, and when it is woken with no answer.

The worker records a resolution in the plan doc it owns, with the date and the artifact holding the answer, else the channel it arrived on. It quotes the operator's words where it holds them, marked reported where they arrived relayed. A self-verified answer cites its source or reproduction. With no answer, the worker holds, and its reply to the coordinator names the warranted channel it waits on. A worker woken with no answer re-reads its own record through `agentic_inbox` on the addressed persona, then declares `BLOCKED:` again. A record gone from the store or marked `skipped` is named in the declaration, and that turn the ask goes to the operator on the worker's own channel.
