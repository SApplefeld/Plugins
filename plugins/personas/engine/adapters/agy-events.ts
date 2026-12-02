// agy-events.ts: the agy adapter's parsing, kept apart from its process code.
//
// Three pure functions turn a turn's text into agy's input line, and agy's
// output and the workspace gate's tool log into the contract's events
// (adapter.ts, AdapterEvent). The two that read agy's output and the tool log
// take a state and return the events and the next state, agyStateOf gives the
// state a process starts from, and the module holds no state of its own. It
// imports no value, only types, so the adapter can load it in any order.
//
// agy 1.5.18 on Windows writes three event names (docs/engine-portability.md,
// Launcher Facts on Windows, fact 2):
//   init         the session's id as a top-level conversation_id, and the
//                model under init.model; printed once per agy process
//   step_update  one step: step_type user_input, agent_response, tool,
//                error_message, system_message or subagent, with its
//                step_index and state
//   result       the turn's end: status, response and usage
// What each yields:
//   - The first init, result or step_update of a known step type holding a
//     non-empty string as its session id yields `ready`, whatever the id's
//     shape; a line counted as unknown takes no id. The state's readySent
//     records that `ready` went, so it comes once. The id is kept as the
//     state's sessionId, since `ready` carries no field, only where it is 1
//     to 64 characters of letters, digits and `-` and does not open with
//     `-`, so a sessionId that is not null is always an id of that shape.
//     An id of another shape leaves sessionId null, and its line is counted
//     under SESSION_ID_REFUSED. The stand-in's own session id is the one
//     every launcher record carries.
//   - A model, an init's or the one the adapter starts agy with, is taken
//     only where it is 1 to NAME_CHARS characters of printable ASCII.
//     Another model is not taken and no model is held, so the turn after it
//     carries no usage, and it is counted under MODEL_REFUSED. A model the
//     state held before is dropped, since it can be one an earlier agy
//     process or the start named, not the one this process runs.
//   - One model step, one step_index, yields one `step`. An agent_response or
//     error_message step streams its text as text_delta over several lines,
//     ACTIVE and then DONE, so the state holds the step's text and the step
//     is emitted once, with the joined text, when it reaches DONE or ERROR.
//     A held step that never reaches DONE or ERROR is emitted as its own
//     step before any line of a step of another index and before a result's
//     turnEnded, so the order holds. The held text is cut to its first
//     HELD_TEXT_MAX_CHARS characters, so the stand-in's line for the step
//     stays under the launcher's line bound, and text past that is dropped.
//     Below that bound no text is lost. An init drops a held
//     step: it belongs to an agy process that has ended, and its text must
//     not reach the turn the next process runs. A tool or subagent step
//     yields one step when it is ACTIVE, naming the tool, and nothing at
//     DONE or ERROR. A tool's arguments and result never leave this module,
//     so each call's input is undefined.
//   - A user_input or system_message step is known and yields nothing: the
//     first is agy taking the prompt and the second agy's own note, and
//     neither is a model step.
//   - A result yields one `turnEnded`: the response as the answer, and the
//     reason answer on status SUCCESS, aborted on another status whose error
//     reads `interrupted`, and error otherwise. An adapter that ends agy on
//     an interrupt emits `restarted` as that turn's end, and so drops a
//     `turnEnded` for the same turn (docs/engine-contract.md, the
//     `restarted` row and the interrupt rule). A result whose body is not an
//     object still ends the turn, with reason error, so the stand-in never
//     waits on a turn agy has ended.
//   - Anything else, a line that is not JSON, an event name the module does
//     not know or a step type it does not know, yields nothing and raises
//     the state's count under that name, which the adapter logs once per
//     name. A name is counted with each character outside printable ASCII
//     written `?`, under its first NAME_CHARS characters, and past MAX_NAMES
//     distinct names every new name is counted under OTHER_NAMES. The
//     module's own keys, OWN_KEYS, sit outside that bound, so foreign names
//     cannot push a refusal under OTHER_NAMES.
//
// The silence bound. docs/engine-contract.md lets a step reset the
// stand-in's silence bound, 900,000 ms by default. A streamed reply is one
// step, emitted at its DONE, so its ACTIVE lines reset nothing: a reply that
// streams for longer than the bound with no DONE reads as frozen and is
// interrupted.
//
// Usage. agy's result reports the running total of its process, not of the
// turn, and a process started again with --conversation counts from zero
// (fact 4's resumed turn). So the state holds the last total, each `init`
// clears it, and turnEnded carries the difference in the contract's TurnUsage
// shape: input_tokens, output_tokens, cache_read_input_tokens from agy's
// cache_read_tokens, cache_creation_input_tokens as 0, since agy reports no
// cache write, and the model. The model is the one the last init named, or
// before any init the one the adapter started agy with. Where neither is
// known the turn carries no usage, since TurnUsage requires a model. A total
// with a count below the one held cannot yield a turn's own use, so that
// turn carries no usage and the new total is held. agy reports no share of
// the context window, so contextShare is never set.
//
// The tool log. The workspace gate appends `<tool name> started` before a
// tool it allows runs and `<tool name> finished` after it, with a name in
// the gate's alphabet or `unnamed-tool`, and `PreInvocation proof` before
// each model call (test-personas/fixtures/agy-gate/gate.js). A tool line
// yields one `step` with no text, the long-tool keepalive's tick, and the
// state counts the tools running and holds since when the first of them
// ran. A proof line yields nothing and is counted, for the adapter's check
// that the gate ran at the turn. Any other line yields nothing and is
// counted under TOOL_LOG_OTHER.

import type { AdapterEvent } from "../adapter.ts";

// The keys the state's unknown counts use for a line that names nothing.
export const NOT_JSON = "(not JSON)";
export const NO_EVENT_NAME = "(no event name)";
export const TOOL_LOG_OTHER = "(tool log line)";
// The key every name past the first MAX_NAMES distinct ones is counted under.
export const OTHER_NAMES = "(other names)";
// The gate's proof line, written before each model call.
export const PROOF_LINE = "PreInvocation proof";
// The name a tool call takes where agy's name for it is outside the gate's
// alphabet, the gate's own word for such a call.
export const UNNAMED_TOOL = "unnamed-tool";
// The key a line is counted under where agy's id is outside SESSION_ID's
// shape.
export const SESSION_ID_REFUSED = "(session id refused)";
// The key a model is counted under where it is not taken.
export const MODEL_REFUSED = "(model refused)";
// The key a step_update with no step type is counted under.
const NO_STEP_TYPE = "step_update";
// The keys the module counts under by its own name, outside the MAX_NAMES
// bound on foreign names.
const OWN_KEYS: readonly string[] = [NOT_JSON, NO_EVENT_NAME, TOOL_LOG_OTHER, OTHER_NAMES, SESSION_ID_REFUSED, MODEL_REFUSED, NO_STEP_TYPE];

// An event or step type name is counted under at most this many characters
// of it, and at most this many distinct names are counted apart, so names a
// foreign process wrote cannot grow the log line or the state. A model name
// is held to the same character bound.
export const NAME_CHARS = 64;
export const MAX_NAMES = 32;
// The most characters of a text step's text that are held and emitted; the
// rest is cut. JSON writes one character as at most six, so a step's text of
// this length keeps the stand-in's record of it, with its envelope, under
// the launcher's line bound, LAUNCHER_LINE_MAX_CHARS in ../stream.ts,
// 4 * 1024 * 1024 characters. The bound is written here, not imported, since
// this module imports no value.
export const HELD_TEXT_MAX_CHARS = 512 * 1024;
// The gate's alphabet for a tool name, and its tool line: a name and one of
// two words.
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;
const TOOL_LINE = /^[A-Za-z0-9_.-]{1,128} (started|finished)$/;
// agy's session id: letters, digits and `-`, opening with no `-`.
const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;
// Each character outside printable ASCII, written `?` in a counted name.
const UNPRINTABLE = /[^\x20-\x7E]/gu;
// A model name agy's init may set: printable ASCII, within the name bound.
const MODEL_NAME = new RegExp(`^[\\x20-\\x7E]{1,${NAME_CHARS}}$`);
// The step types that come from the model, split by how they report, and
// the two that do not come from the model.
const TEXT_STEPS: readonly string[] = ["agent_response", "error_message"];
const TOOL_STEPS: readonly string[] = ["tool", "subagent"];
const PROMPT_STEPS: readonly string[] = ["user_input", "system_message"];
// The states that end a step.
const END_STATES: readonly string[] = ["DONE", "ERROR"];

// agy's running total, as its result's usage reports it.
export interface AgyTotals {
  readonly input_tokens: number;
  readonly output_tokens: number;
  readonly cache_read_tokens: number;
}

// A text step agy has streamed part of and not yet ended: its step_index,
// null where the line held no number, and its text so far.
export interface AgyHeldStep {
  readonly index: number | null;
  readonly text: string;
}

export interface AgyState {
  // agy's session id, from the first event that held one, where that id is
  // of SESSION_ID's shape; null before, or where it was of another shape.
  readonly sessionId: string | null;
  // Whether `ready` has been emitted.
  readonly readySent: boolean;
  // The model the last init named, or the one agy was started with; null
  // while neither is known, or where the last one named was refused.
  readonly model: string | null;
  // The last running total a result reported since the last init.
  readonly total: AgyTotals | null;
  // The text step being streamed; null while none is.
  readonly held: AgyHeldStep | null;
  // How many tools the gate reported started and not yet finished, and the
  // caller's clock when the first of them started; null while none runs.
  readonly toolsRunning: number;
  readonly toolSince: number | null;
  // How many proof lines the tool log has held.
  readonly proofLines: number;
  // The lines that yielded nothing, counted by event or step type name.
  readonly unknown: Readonly<Record<string, number>>;
}

export type AgyStep = { events: AdapterEvent[]; state: AgyState };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isName = (value: unknown): value is string => typeof value === "string" && value !== "";

// The state an agy process starts from. `model` is the model the adapter
// starts agy with, used for usage until an init names one, and taken by the
// init's rule: a model outside it is not held and is counted.
export function agyStateOf(model?: string): AgyState {
  const state: AgyState = {
    sessionId: null,
    readySent: false,
    model: null,
    total: null,
    held: null,
    toolsRunning: 0,
    toolSince: null,
    proofLines: 0,
    unknown: {},
  };
  return model === undefined ? state : withModel(model, state);
}

// `state` holding `model` where the model rule takes it, and otherwise
// holding no model, with the refusal counted.
function withModel(model: unknown, state: AgyState): AgyState {
  if (typeof model === "string" && MODEL_NAME.test(model)) return { ...state, model };
  return { ...counted(state, MODEL_REFUSED).state, model: null };
}

// The one line agy reads as a user turn, with no line end. JSON.stringify
// escapes `\n`, `\r` and every other character below U+0020, and leaves
// U+2028, U+2029 and U+0085 raw, so those three are written as JSON escapes
// here, since a reader that ends a line at them would cut the turn. The line
// stays valid JSON and parses back to `text`.
export function turnToAgy(text: string): string {
  return JSON.stringify({ event: "user", message: { content: text } })
    .replace(/[\u2028\u2029\u0085]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

function counted(state: AgyState, name: string): AgyStep {
  const named = name.replace(UNPRINTABLE, "?").slice(0, NAME_CHARS);
  const names = Object.keys(state.unknown).filter((k) => !OWN_KEYS.includes(k)).length;
  const key = OWN_KEYS.includes(named) || Object.hasOwn(state.unknown, named) || names < MAX_NAMES ? named : OTHER_NAMES;
  const held = Object.hasOwn(state.unknown, key) ? state.unknown[key] : 0;
  return { events: [], state: { ...state, unknown: { ...state.unknown, [key]: held + 1 } } };
}

// `events`, behind a `ready` where `id` is the first session id seen. An id
// outside SESSION_ID's shape is not held, and is counted.
function withSession(id: unknown, state: AgyState, events: AdapterEvent[]): AgyStep {
  if (state.readySent || !isName(id)) return { events, state };
  const shaped = SESSION_ID.test(id);
  const next = shaped ? state : counted(state, SESSION_ID_REFUSED).state;
  return { events: [{ kind: "ready" }, ...events], state: { ...next, sessionId: shaped ? id : null, readySent: true } };
}

// The held text step as its one `step`, where one is held.
function flushed(state: AgyState): AgyStep {
  if (state.held === null) return { events: [], state };
  const { text } = state.held;
  return { events: [{ kind: "step", ...(text !== "" ? { text } : {}) }], state: { ...state, held: null } };
}

const isCount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function totalsOf(usage: unknown): AgyTotals | null {
  if (!isRecord(usage)) return null;
  const { input_tokens, output_tokens, cache_read_tokens } = usage;
  if (!isCount(input_tokens) || !isCount(output_tokens) || !isCount(cache_read_tokens)) return null;
  return { input_tokens, output_tokens, cache_read_tokens };
}

function resultOf(body: unknown, before: AgyState): AgyStep {
  const flush = flushed(before);
  const state = flush.state;
  if (!isRecord(body)) return { events: [...flush.events, { kind: "turnEnded", answer: "", reason: "error" }], state };
  const answer = typeof body.response === "string" ? body.response : "";
  const reason = body.status === "SUCCESS" ? "answer" : body.error === "interrupted" ? "aborted" : "error";
  const totals = totalsOf(body.usage);
  const held = state.total ?? { input_tokens: 0, output_tokens: 0, cache_read_tokens: 0 };
  const fell = totals !== null && (totals.input_tokens < held.input_tokens || totals.output_tokens < held.output_tokens || totals.cache_read_tokens < held.cache_read_tokens);
  const usage = totals === null || fell || state.model === null ? undefined : {
    input_tokens: totals.input_tokens - held.input_tokens,
    output_tokens: totals.output_tokens - held.output_tokens,
    cache_read_input_tokens: totals.cache_read_tokens - held.cache_read_tokens,
    cache_creation_input_tokens: 0,
    model: state.model,
  };
  const event: AdapterEvent = { kind: "turnEnded", answer, reason, ...(usage !== undefined ? { usage } : {}) };
  return withSession(body.conversation_id, { ...state, total: totals ?? state.total }, [...flush.events, event]);
}

function stepOf(step: Record<string, unknown> & { step_type: string }, before: AgyState): AgyStep {
  const type = step.step_type;
  const index = typeof step.step_index === "number" && Number.isFinite(step.step_index) ? step.step_index : null;
  // A held step of another index has ended, whatever this line is.
  const flush = before.held !== null && (index === null || before.held.index !== index) ? flushed(before) : { events: [], state: before };
  const state = flush.state;
  const id = step.conversation_id;
  if (PROMPT_STEPS.includes(type)) return withSession(id, state, flush.events);
  if (TEXT_STEPS.includes(type)) {
    const delta = typeof step.text_delta === "string" ? step.text_delta : "";
    const text = ((state.held !== null ? state.held.text : "") + delta).slice(0, HELD_TEXT_MAX_CHARS);
    if (typeof step.state === "string" && END_STATES.includes(step.state)) {
      const ended = flushed({ ...state, held: { index, text } });
      return withSession(id, ended.state, [...flush.events, ...ended.events]);
    }
    return withSession(id, { ...state, held: { index, text } }, flush.events);
  }
  if (TOOL_STEPS.includes(type)) {
    if (step.state !== "ACTIVE") return withSession(id, state, flush.events);
    const name = typeof step.tool_name === "string" && TOOL_NAME.test(step.tool_name) ? step.tool_name : UNNAMED_TOOL;
    return withSession(id, state, [...flush.events, { kind: "step", toolCalls: [{ name, input: undefined }] }]);
  }
  const out = counted(state, `step_update ${type}`);
  return { events: flush.events, state: out.state };
}

// The contract's events for one line agy wrote, and the next state.
export function agyEventToAdapter(line: string, state: AgyState): AgyStep {
  let parsed: unknown;
  // The parse's own message can quote the line, so it is not kept.
  try {
    parsed = JSON.parse(line);
  } catch {
    return counted(state, NOT_JSON);
  }
  if (!isRecord(parsed) || typeof parsed.event !== "string") return counted(state, NO_EVENT_NAME);
  switch (parsed.event) {
    case "init": {
      const init = parsed.init;
      const named = isRecord(init) && init.model !== undefined;
      const base = named ? withModel(init.model, state) : state;
      return withSession(parsed.conversation_id, { ...base, total: null, held: null }, []);
    }
    case "step_update": {
      const step = parsed.step_update;
      if (!isRecord(step) || typeof step.step_type !== "string") return counted(state, NO_STEP_TYPE);
      return stepOf(step as Record<string, unknown> & { step_type: string }, state);
    }
    case "result":
      return resultOf(parsed.result, state);
    default:
      return counted(state, parsed.event);
  }
}

// The contract's events for one line of the gate's tool log, and the next
// state. `now` is the caller's clock in milliseconds, kept as toolSince when
// a tool starts with none running.
export function toolLineToAdapter(line: string, state: AgyState, now: number): AgyStep {
  if (line === PROOF_LINE) return { events: [], state: { ...state, proofLines: state.proofLines + 1 } };
  const match = TOOL_LINE.exec(line);
  if (match === null) return counted(state, TOOL_LOG_OTHER);
  const running = match[1] === "started" ? state.toolsRunning + 1 : Math.max(0, state.toolsRunning - 1);
  const since = running === 0 ? null : state.toolsRunning === 0 ? now : state.toolSince;
  return { events: [{ kind: "step" }], state: { ...state, toolsRunning: running, toolSince: since } };
}
