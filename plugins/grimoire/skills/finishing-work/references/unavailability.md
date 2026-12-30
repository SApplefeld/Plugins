# Unavailability and the Wedge Hallmark

Part of the finishing-work skill, read at a session's first dispatch, before it stops, replaces or downgrades one, and at each cadence reading of one in flight.

**Unavailability is the gate failing to run at full strength, with no decision behind it:** the round cannot run at its assigned tier on this account or in this environment. Confirm it by one of the two triggers below, never from an expectation that a model is missing. A capacity reading that passes leaves this ladder live.

**The first is an actual dispatch failure:** attempt the override and read the error. A silent substitution, read per the resolved-model paragraph below, is this trigger with no error.

**The second is a pair of consecutive stopped dispatches at the model in question:** the original and its one same-model retry, each stopped by this rule in any shape. Read the model from the dispatch record you hold, never from the `.meta.json` sidecar.

**The resolved model lives on the transcript's assistant lines, and the dispatch record carries the requested one.** Read the `message.model` value on the `"type":"assistant"` lines of `agent-<id>.jsonl`, under the session's `subagents/` directory, or under `subagents/workflows/<run-id>/` for a Workflow round.

A distribution mixing the requested model with another never enters the ladder.

**The wedge hallmark is four observations of a dispatch, and all four must hold.** Its status still reads `running`. Its liveness reading has shown no sign of life for the window its shape sets, or that window has elapsed since dispatch with no usable reading. It has not answered a `SendMessage` probe within the probe window its shape sets. Its open-call reading below is zero.

The shape picks the reading and the windows. Read a dispatch that has taken a turn on byte growth, against its class's growth and probe windows. Read one whose two counts, per the never-started paragraph below, are both zero on those counts, against its own first-turn and probe windows. Read one whose instrument is unreadable on elapsed time since dispatch, against its class's windows.

Short of all four observations, a quiet running dispatch is working, so never kill it **for being quiet**. An unanswered probe is uninformative while a tool call is open, since it cannot land until the call returns. With all four, before the outer window closes, TaskStop only on the fault sign below. The outer window is four times the class's growth window, counted from the last sign of life in the shape's own reading. An open call is a sign at every wake that finds it open and at the first wake that finds it returned. When the outer window closes with status still `running`, TaskStop with the silence recorded. A kill on other grounds is executing-work's TaskStop, with no window to wait out. Three kills of this rule need no sign: the stop-first TaskStop before the synthetic-only fault's re-dispatch, the never-started stop, and the run-level stop below.

**The open-call reading is a set difference over the transcript's `assistant` and `user` lines, never its last line or a grep.** Read `node -e 'const s=new Set();require("fs").readFileSync(process.argv[1],"utf8").split("\n").forEach(l=>{let o;try{o=JSON.parse(l)}catch{return}const c=o.message&&o.message.content;if(!Array.isArray(c))return;for(const b of c){if(!b)continue;if(o.type==="assistant"&&b.type==="tool_use")s.add(b.id);else if(o.type==="user"&&b.type==="tool_result")s.delete(b.tool_use_id)}});console.log(s.size)' <transcript>`, or the host shell's JSON equivalent. A count above zero is an open call: hold the dispatch as working. Trust a `0` only once this command has printed above zero at a transcript holding an open call, the session's own read inside that call. That transcript is `~/.claude/projects/<launch directory, non-alphanumerics as dashes>/<session id>.jsonl`, the id being `CLAUDE_CODE_SESSION_ID`. With no agent id or file at the dispatch's path, the observation holds on elapsed time since dispatch. An unproven `0`, or no digit at a present file, is recorded, reported at each wake, and leaves the hallmark short.

**The positive sign of death is the fault sign, a closed list of one.** The last of the transcript's `"type":"assistant"` lines carries `"model":"<synthetic>"`, the harness's API-error placeholder.

**Transcript growth is a short-circuit, never a second vote on liveness.** Byte growth inside the class's growth window ends the inquiry with no probe spent. The window opens at the last observed growth, or at dispatch where none has been observed. From the probe send on, liveness is instead a rise in the non-synthetic assistant-line count above its value at the send.

**A zero-growth reading is an absence-proving check and earns its silence the same way any other does.** Take it as a byte count at the agent's own transcript, never by reading the file and never at a task's `.output` path. Tell a fan-out's transcripts apart by the dispatch record you hold, never by the `.meta.json`.

Probe an Agent-tool dispatch at its task id. Probe a Workflow round's agent at its agent id inside the run directory, since `SendMessage` to the run's own task id reaches no agent. Where the agent id cannot be recovered, wait out the class's growth window and then its probe window, on elapsed time since dispatch. With status still `running`, TaskStop the run's own task id. That ends the whole round, so first let every other dispatch in it complete and have its output read.

**A dispatch that never took a turn is its own shape, and the transcript names it.** Count two things over the `assistant` lines: those whose `message.model` is not `<synthetic>`, and the `<synthetic>` lines themselves. Both counts zero at the first-turn window's close is the never-started shape. A zero non-synthetic count beside a non-zero `<synthetic>` count is a synthetic-only fault. Its remedy is a stop-first re-dispatch rather than the ladder's downgrade, and it spends the ladder's one same-model retry.

Take both counts line-filtered, never with a whole-file Read, on the transcript the dispatch record's agent id names. First count the `"type":"user"` lines in the same file as the control: it prints no count at all for a missing path, where the counting pipeline prints a bare `0`.

**Evaluate the hallmark on a cadence rather than on a suspicion**, for every in-flight dispatch whatever its model. The wakes are three: the completion notification for any dispatch the `WAITING:` line named, a timer wake the session armed, and the session's first return to that dispatch after either, before anything else is done with it. Take the first-turn reading at the first wake at or after the first-turn window closes, and at every wake after. Send the probe at the first wake that finds the shape's window closed flat, and run the probe window from that send.

A session able to wake itself on a timer arms one for each named dispatch at its class's growth window before the `WAITING:` turn end.

**Set the windows from the asymmetry, which runs one way.** A TaskStop on a live agent discards its work, while waiting on a dead one costs only time, so err long, and longer for an unfamiliar class. A review-class dispatch, read-only and advisory with no build by charter, takes a growth window of fifteen minutes and a probe window of twelve. The `qa-verifier` and the `docs-curator` take thirty and twelve. Any other class sets its windows from its own cadence, with at least that much room.

The never-started shape takes five and five in every class, since a turn's assistant line appends before its first tool result returns. The first-turn window runs from the dispatch time the session holds, or else from the transcript's first `timestamp` field, read as `head -1 <transcript> | grep -ao '"timestamp":"[^"]*"' | tail -1`. With both counts zero five minutes after the probe, TaskStop and enter the ladder below.

**What follows a TaskStop is the wedged dispatch's own class.** Every class gets one same-model retry first, and where it runs, nothing is recorded against the model.

A review-class pair compensates per the route below. A per-section reviewer aimed below its lens's ceiling instead re-aims one tier up per executing-work's rule. Compensate only at a tier the chain has not ruled out. The compensating dispatch is the last rung, and whatever ends its route ends the round ungated.

A stopped `qa-verifier` or `docs-curator` retry hands its step to the orchestrator, which runs the step's commands in the main thread, recorded as self-run. The step is ungated only where the main thread cannot run them either. Re-dispatch a stopped read-only scout or drop it, naming the gap in the Chapter. Every other class returns to its own skill's ladder, executing-work's for an implementer.

**Compensating.** Re-dispatch at dispatch table row "Gate compensation".

Record a compensation, an Agent-tool dispatch at `model: 'opus'` with the reviewers' frontmatter effort, or an ungated end in the final Chapter with the trigger, the chain, each stopped dispatch's shape and the evidence. The evidence is the verbatim error, the `message.model` tally or the `<synthetic>` count pair, or for a wedge its time at `running`, liveness, open-call and fault-sign readings and the probe.
