// agy-complete.ts: the agy adapter's complete, the answerer, which answers
// the plugin's own model questions, each in one contained agy run: a run
// the call starts, or the standby, a run started ahead of the call.
// agy.ts builds it with its own process, environment and validator
// functions, so the answerer starts, ends and checks agy as the persona's
// session is started, ended and checked.
//
// The folders. prepare, which the adapter's start calls once it has found
// agy and before it launches the persona's session, removes each of
// <child-dir>/agy-answerer and <child-dir>/agy-answerer-2 where it exists
// and makes it again holding two files: refuse.mjs, a copy of
// agy-refuse.mjs, and .agents/hooks.json, which registers that folder's own
// refuse.mjs twice: as the one PreToolUse command, matching every tool,
// which prints a deny and exits 0, and as the one PreInvocation command,
// with the argument `proof`, which writes PROOF_FILE in that folder. Each
// command names the node this stand-in runs on and refuse.mjs by absolute
// path, each in double quotes and written with forward slashes, since agy
// drops each backslash before cmd.exe runs a hook. <child-dir>/agy-answerer-settings.json names the
// two folders as the trusted folders. prepare reads each folder's two files
// back and compares their bytes with what it wrote, then runs `agy plugin
// validate` on each folder's registration through the adapter's own
// validator. Where the bytes differ, the validator exits other than 0, or a
// write fails, for either folder, the answerer refuses every call for the
// life of the stand-in and logs one line. prepare never rejects, so a
// failed answerer never fails start. Each process runs in one folder, and
// every compare of a gate's files below is made on the folder of the
// process concerned.
//
// The proof. agy runs the PreInvocation command before each model call
// where it loaded the registration, so the proof is on disk by a turn's
// first line that is not a prompt line (isPromptLine, agy.ts: an init line,
// or a step_update whose step_type is user_input or system_message), the
// turn's check point. Launcher Facts on Windows, fact 8
// (docs/engine-portability.md), measured that order, and Answerer Facts on
// Windows, fact 10, measured it again for each of a call's two turns. Before
// each start the adapter draws a new random
// value and hands it to that process's agy alone, in its environment as
// PROOF_VALUE_NAME. A hook inherits agy's environment (Launcher Facts on
// Windows, fact 8; agy-hook.mjs reads the pipe token the same way), and
// refuse.mjs in proof mode writes the value as PROOF_FILE's whole content.
// A proof matches where the file holds this process's value, so a file
// another process's agy wrote, one that outlived its own end, does not
// pass. Where agy did not load the registration, which it does on a
// hooks.json it cannot parse while its startup line still reports the
// hooks loaded, no hook runs, so no matching proof is written. A proof file
// an earlier process left stays in place until the next process's ready
// turn ends: it holds that process's value, which no later process's
// matches, so removing it before a start would decide nothing.
//
// The ready turn. Each process's first user line is READY_LINE, the kit's
// own fixed words, which ask for a one-word reply and hold no character of
// any request, written as the process starts; the input stays open. agy
// answers each input line as its own turn with its own result (Answerer
// Facts on Windows, fact 9), and a question is held until the ready turn
// has proven the gate. At the ready turn's check point the proof must
// match. With a match the adapter reads on to that turn's result, whose
// response it never reads. A result of status SUCCESS, read while agy still
// runs, then sets off, in this order: the proof file is removed, so the
// question turn's check point reads a proof written for that turn; the
// gate's two files are compared with the bytes written; and, where a call
// holds the process, its question is written as the second user line,
// after which the input is closed. Where no call holds it, the process is a
// proven standby and waits with its input open, and the call that takes it
// compares its gate's two files again and then writes the question the
// same way. The question turn has its own check point, read as the ready
// turn's is, and the answer is the response of the result that follows the
// question. The question is never written where the ready turn's check
// point had no matching proof, its result is not SUCCESS or came only as
// agy exited, the gate's files changed, the proof file could not be
// removed, the call reached its limit, was aborted or was closed, or a
// write to agy's input failed.
//
// What the proof bounds. It detects an agy that failed to load the gate and
// ends that process before any question is written, so no text of a
// request reaches an agy that gave no proof. It does not keep the ready
// turn itself from running with no gate: where the gate did not load, a
// tool the model asks for in its reply to READY_LINE can run before the
// adapter reads the check point's line, on the kit's fixed words alone. The
// proof shows that agy ran the PreInvocation command, and not that it will
// ask the PreToolUse command before a tool. And the ready turn's
// PreInvocation command can still be running when the proof file is
// removed, and can then write the same value again, since a process has one
// value, so the question turn's proof can be the ready turn's. That holds
// where the ready turn makes a second model call, as after a tool the gate
// refused, and also for a ready turn of one model call: refuse.mjs in proof
// mode can wait up to DRAIN_MS, 2,000 ms, on its input before it writes,
// and no run measured whether agy waits for the PreInvocation command to
// finish before it goes on, which Answerer Facts on Windows, fact 10
// (docs/engine-portability.md), marks inferred. Every tool inherits agy's
// environment, the process's value among it, so the value is no secret
// against the model, and the proof holds against an agy that fails to load
// the registration, not against a model that sets out to forge it. The
// proof is read once for each turn, a standby's ready turn as a call's:
//   - at the check point, a matching proof sets the count of unproved ends
//     in a row to 0, and the turn goes on;
//   - at a check point that is an error line (isErrorLine, agy.ts: an
//     error_message step, or a result whose status is not SUCCESS), as where
//     agy fails to sign in or names an unknown model before any model call,
//     with no matching proof, the process tree is ended, the call it holds
//     rejects as failed, and one unproved end is counted;
//   - at any other check point with no matching proof, the process tree is
//     ended before any answer is read, the call it holds rejects, and the
//     answerer is unavailable for the life of the stand-in;
//   - a line past LAUNCHER_LINE_MAX_CHARS, whole or with no line end yet, is
//     dropped and read once as an empty line, as agy.ts reads such a line of
//     the persona's session, so before the check point it is a check point
//     that is not an error line, whatever the line held. With no matching
//     proof the answerer is unavailable, as at any other such check point,
//     and no unproved end is counted. Before a question is written, where
//     the proof matched, at an earlier line or at this one, such a line
//     ends the process tree at once, failing the call it holds as `answerer
//     failed`, since the input is still open and nothing else would end
//     the process before its limit. In the question turn the call goes on
//     and reads nothing more of agy's output. Where no answer was read
//     before the line, it settles as failed at agy's exit or as timed out at
//     its limit, so such a line before an answer fails the call either way;
//   - a process that ends before a turn's check point, at its limit, by an
//     abort, by a failed write to agy's input or by agy's exit after prompt
//     lines alone, reads the proof as it ends: a matching proof sets the
//     count to 0, none counts one unproved end, and the call it holds
//     settles as it would otherwise. A question write that fails after it
//     was handed to agy's input, so after the question turn began, also
//     reads the proof as it ends; the ready turn's end removed that file, so
//     where agy has not written it again the read finds none and counts one
//     unproved end. A process that close(), the adapter's stop, ends reads
//     no proof and is not counted, as agy.ts counts no deliberate stop of
//     the persona's session;
//   - a ready turn whose result is not SUCCESS, or whose proof file could
//     not be removed for a cause other than its being absent, ends the
//     process tree, failing the call it holds as `answerer failed`, and
//     counts no unproved end, since the gate was proven.
// At ERROR_EXIT_LIMIT unproved ends in a row, the bound agy.ts holds the
// persona's session to, the answerer is unavailable for the life of the
// stand-in and logs one line naming the count. A standby counts as a call's
// process does, and one starts beside a call's process only where both
// could end unproved without passing that count. So on the unproved route at
// most that many processes in a row run with no gate. A call's limit bounds
// the call, since its agy's process tree is ended there, and not a process
// an ungated tool started, which can outlive that end, as
// docs/persona-security-model.md says of the persona's session. The count is
// held in memory, so a new stand-in starts it at 0.
//
// Two processes with the gate loaded can still have no matching proof. A
// call can reach its limit after its proof is removed at the ready turn's
// end and before agy runs the question turn's PreInvocation command, so it
// ends before that turn's check point and counts one unproved end.
// And refuse.mjs in proof mode can wait up to DRAIN_MS (agy-refuse.mjs) on
// its input before it writes, so an earlier process's hook still running
// in the folder can overwrite the current process's proof with that
// process's value. The current process then fails closed as its check
// point says: at a check point that is not an error line, the answerer is
// unavailable for the life of the stand-in, and at an error line, or an
// end before the check point, one unproved end is counted.
//
// One process. Each process starts agy with the adapter's stream flags, the
// model AGY_ANSWERER_MODEL, --dangerously-skip-permissions, the settings
// file and --disable-slash-commands, since agy reads a prompt that opens
// with a slash as one of its own commands before the model sees it. The
// working folder is the one of the answerer's two folders it starts in.
// The environment is the stand-in's whole environment with the adapter's
// ENVIRONMENT names set over it, less the pipe token and the `persona`
// names CLAUDE_CODE_SESSION_ID and CLAUDE_PLUGIN_ROOT, with
// PROOF_VALUE_NAME added for this process alone, which agy.ts builds, so it
// holds no pipe token or session id of the persona's, its home is the
// stand-in's own, as the persona's session's is, and its five git and gh
// names make a command with no sign-in fail at once. READY_LINE is the first user line on agy's standard
// input. The question, written as the ready turn says, is the request's
// system, where it has one, a blank line and its prompt, as the second user
// line, after which the input is closed. The answer is the response of the
// question turn's result line, trimmed. The request's own model name is
// not read.
//
// The standby. At most one standby exists: a process started with no call,
// whose ready turn runs at once. None starts at prepare, so a host start
// spends no turn. One starts only as a call begins to run, whether that call
// took the standby or started its own process, and only where no standby
// exists, a folder is free and fewer than ERROR_EXIT_LIMIT - 1 unproved ends
// stand in a row, since the standby and the call's process could each end
// unproved; no timer and no end of a standby or a call starts one. A call
// that settles as it begins starts none. A call whose turn comes takes the
// standby where one exists: a proven one gets its question at once, and one
// whose ready turn has not ended gets it at that turn's end, under the
// call's own limit. Three bounds hold a standby no call has taken:
//   - a check point with no matching proof, or a ready turn whose result is
//     not SUCCESS, ends it as a call's process ends on the same finding,
//     with the same count of unproved ends and the same route to
//     unavailable, and it settles no call;
//   - a ready turn that has not ended STANDBY_START_LIMIT_MS, 30,000 ms,
//     after its start ends it as a call ends at its limit: its proof is read
//     as it ends, and one unproved end is counted where none matches. The
//     figure covers the longest ready turn measured, 28,824 ms (Answerer
//     Facts on Windows, fact 15), and is tunable; the count is not;
//   - a proven standby that exits by itself, or whose age from its ready
//     turn's end reaches STANDBY_AGE_MS, is ended and counts no unproved
//     end. STANDBY_AGE_MS is the longest idle hold measured to answer
//     (Answerer Facts on Windows, fact 14).
// One timer is set at the start for STANDBY_START_LIMIT_MS and one when the
// standby is proven for STANDBY_AGE_MS, and each is cleared once a call
// takes it or it ends. Once the answerer is unavailable the standby is
// ended as failed, its proof read as any end reads it, so a proven one
// counts no unproved end. A call that ends at its limit, by an abort or by a
// failed write ends its own process alone, and the standby is not ended for
// it. close() ends the standby, and counts nothing.
//
// The result. An answer resolves isAnswered true with the answer as text and
// usage holding the result line's input_tokens and output_tokens, 0 where
// either is not a number, and 0 for both cache counts. agy counts a
// session's usage from its start (Answerer Facts on Windows, fact 11), so
// the counts include the ready turn's tokens, a standby's among them. For a
// classify, the
// answer is the one label that appears in it as a whole word, case ignored,
// where exactly one does, and the answer as it is otherwise. Every refusal
// is a rejection, which the host reads as the engine's api-error result:
//   - "answerer unavailable" where prepare failed, the gate changed, before
//     a start, at a ready turn's end or before a standby's question, a turn
//     had no matching proof at a check point that is not an error line,
//     an overlong line among them, ERROR_EXIT_LIMIT processes in a row
//     ended with no matching proof, or close() ended or refused the call;
//   - "classify not served" for a classify asked inside a hook while
//     AGY_ANSWERER_SERVES_CLASSIFY is false, with no process started;
//   - "prompt too long" for a text over TEXT_MAX_CHARS, with no process
//     started, since a cut at either end drops the instructions or the
//     question;
//   - "answerer busy" where WAITING_MAX calls wait;
//   - "answerer timed out" at the call's limit;
//   - "answer too long" for an answer over ANSWER_MAX_CHARS, since a cut
//     answer of JSON parses as nothing and a cut sentence is written to
//     memory as a fact;
//   - "answerer failed" where agy gave no answer, among them a call ended
//     at an error line with no matching proof, a ready turn that failed as
//     the ready turn and the proof say, and a write to agy's input that
//     could not be made, threw or failed later, and "answerer aborted" where
//     the host aborted the call.
// No answer is cut.
//
// The bounds. One call runs at a time, and up to WAITING_MAX wait behind
// it. A call's limit runs from its arrival, its wait included: 5,000 ms for
// a classify asked inside a hook, CALL_LIMIT_MS for any other, or the
// request's timeoutMs less REQUEST_MARGIN_MS where that is shorter, and it
// covers every turn the call waits on. One process runs in a folder at a
// time: a process starts in a folder only once the process that last ran
// there has closed and the folder has been swept. So a call's turn comes
// when no call runs and either a standby exists or a folder is free, and a
// call that finds neither waits inside its limit. At the limit a waiting
// call leaves the queue, and a running call's process tree is ended through
// the adapter, its place freed as that end starts; its folder is free once
// the process has closed. A folder whose ended process never closes stays
// held, so a call that then finds no standby and no free folder waits and
// leaves at its limit as timed out. When its turn comes, a call that would
// start its own process or take a standby whose ready turn has not ended,
// with under START_FLOOR_MS left, starts no process and counts no unproved
// end; the floor is the shortest measured two-turn answer (Answerer Facts on
// Windows, fact 9). A call that would take a proven standby has
// PROVEN_FLOOR_MS as its floor, the shortest question turn measured beside
// another folder's ready turn (fact 16), rounded up to the next 100 ms. The
// 5,000 ms limit of a classify asked inside a hook is under START_FLOOR_MS,
// and AGY_ANSWERER_SERVES_CLASSIFY stays false whatever PROVEN_FLOOR_MS
// is, since a call's middle time to its answer is over what a hook's hold
// leaves. Before each start the gate's two files are read and compared
// with the bytes written; a change makes the answerer unavailable for good.
// When a process closes, every entry in its folder but the gate's two files
// and PROOF_FILE is removed, and each one removed is logged by its name
// alone. PROOF_FILE stays, as the proof says.
//
// The log. Each call writes one line through the adapter's log: its kind,
// the count of labels for a classify, its milliseconds, the ready turn's
// milliseconds from READY_LINE's write to that turn's result, whatever its
// status, or a dash where the turn ended with no result, the length of the
// text sent and of the answer, `waited` with the milliseconds from its
// arrival to its turn, `standby` with what it found then, one of `proven`,
// `starting` or `none`, and one of `answered`, `timed out`, `busy`, `not
// served` or `failed`. A call settled before its turn comes writes a dash
// for both `waited` and `standby`. For a call that took a standby the ready
// turn is the standby's. The ready turn's figure is the measure of the
// ready turn's time. It runs from READY_LINE's write, which is at the
// process start, so it holds agy's start-up too, which a process without
// the ready turn would pay as well. A standby that ends with no call
// writes one line of its own: `answerer standby ready`, its ready turn's
// milliseconds or a dash, and one of `aged out`, `exited`, `failed` or
// `closed`; a standby a call took writes none. No line holds the text of
// READY_LINE, a proof value, or a character of the text sent or the answer.

import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ModelCompleteRequest, ModelCompleteResult } from "claude-code";
import type { CompleteCall } from "../adapter.ts";
import { LAUNCHER_LINE_MAX_CHARS } from "../stream.ts";
import { CMD_UNSAFE, ERROR_EXIT_LIMIT, LAUNCH_FLAGS, isErrorLine, isPromptLine } from "./agy.ts";
import { turnToAgy } from "./agy-events.ts";
import { forwardSlashed } from "./agy-hooks.ts";

// The model that answers: the smallest agy lists (docs/engine-portability.md,
// Answerer Facts on Windows, fact 2).
export const AGY_ANSWERER_MODEL = "gemini-4-neon-low";
// Whether a classify asked inside a hook is served. Off, since a call's
// middle time to its answer's last byte is over the 4,000 ms a hook's
// 6,000 ms hold leaves room for (docs/engine-portability.md, Answerer Facts
// on Windows, fact 3, holds the figure), whatever PROVEN_FLOOR_MS is. Its
// 5,000 ms limit is under START_FLOOR_MS, so a served one is refused at its
// start where no proven standby waits.
export const AGY_ANSWERER_SERVES_CLASSIFY = false;
// The ready line, each process's first user line, as the ready turn says:
// the kit's own words, asking for a one-word reply and naming no tool, file
// or person.
export const READY_LINE = "Reply with the one word ready, and nothing else.";
// The answerer's two folders under the child folder, each holding its own
// gate, so a process in one never reads the other's proof file.
export const ANSWERER_FOLDERS = ["agy-answerer", "agy-answerer-2"] as const;
export const ANSWERER_SETTINGS_FILE = "agy-answerer-settings.json";
const PROGRAM_FILE = "refuse.mjs";
// The file refuse.mjs writes in its own folder in proof mode, and the
// environment name whose value it writes there; agy-refuse.mjs holds both
// names too.
export const PROOF_FILE = "invocation.proof";
export const PROOF_VALUE_NAME = "AGY_ANSWERER_PROOF";
const PROGRAM_SOURCE = fileURLToPath(new URL("./agy-refuse.mjs", import.meta.url).href);
const GATE_GROUP = "agentic-answerer";
const IN_HOOK_CLASSIFY_LIMIT_MS = 5_000;
const CALL_LIMIT_MS = 18_000;
// How long a standby no call has taken may run its ready turn, from its
// start: past the longest ready turn measured, 28,824 ms (Answerer Facts on
// Windows, fact 15). Tunable; the count of unproved ends is not.
export const STANDBY_START_LIMIT_MS = 30_000;
const REQUEST_MARGIN_MS = 1_000;
const START_FLOOR_MS = 6_500;
const PROVEN_FLOOR_MS = 4_100;
// How long a proven standby waits for a call, from its ready turn's end.
export const STANDBY_AGE_MS = 600_000;
const WAITING_MAX = 4;
const TEXT_MAX_CHARS = 60_000;
const ANSWER_MAX_CHARS = 20_000;

// The clock the bounds read, the system's unless the adapter is given one.
export interface AnswererClock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(timer: unknown): void;
}

// What the adapter's factory may be handed for its answerer.
export interface AnswererOptions {
  clock?: AnswererClock;
  servesClassify?: boolean;
}

export interface AnswererProcess {
  child: ChildProcessWithoutNullStreams;
  // Resolves once the process has exited and its pipes closed.
  closed: Promise<number | null>;
}

// What the answerer uses of the adapter.
export interface AnswererDeps<P extends AnswererProcess> {
  childDir: string;
  // Starts agy with `args` in `cwd`, with the adapter's environment less the
  // pipe token, CLAUDE_CODE_SESSION_ID and CLAUDE_PLUGIN_ROOT, and with
  // `extra`'s names added. Throws where agy cannot be started.
  start(args: readonly string[], cwd: string, extra: Readonly<Record<string, string>>): P;
  // Starts ending `proc`'s process tree.
  end(proc: P): unknown;
  // Runs `agy plugin validate` on a copy of `registration`, resolving with
  // its exit code, or null where it could not start.
  validate(registration: Buffer): Promise<number | null>;
  log(text: string): void;
}

export interface Answerer {
  prepare(): Promise<void>;
  complete(request: ModelCompleteRequest, signal?: AbortSignal, call?: CompleteCall): Promise<ModelCompleteResult>;
  // Refuses every waiting call and ends the running one and the standby, for
  // the adapter's stop.
  close(): void;
}

type Outcome = "answered" | "timed out" | "busy" | "not served" | "failed";
// What a call found when its turn came.
type Found = "proven" | "starting" | "none";
// How a standby no call took ended.
type StandbyEnd = "aged out" | "exited" | "failed" | "closed";

const SYSTEM_CLOCK: AnswererClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (timer) => clearTimeout(timer as NodeJS.Timeout),
};

// The refusal of a gate path cmd.exe would read as more than text.
class UnsafeGatePath extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// A prompt or system as text: a string as it is, or its blocks' texts
// joined with nothing between them.
function textOf(part: ModelCompleteRequest["prompt"] | undefined): string {
  if (part === undefined) return "";
  return typeof part === "string" ? part : part.map((block) => block.text).join("");
}

// The one label of `labels` that appears in `answer` as a whole word, case
// ignored, where exactly one does; otherwise `answer`. A found label that
// another found label holds is not counted, since a hyphen is a word edge:
// `idle-gap-nudge` holds `nudge` as a whole word.
function labelIn(answer: string, labels: readonly string[]): string {
  const found = [...new Set(labels)].filter((label) => label !== "" && new RegExp(`(?<![\\p{L}\\p{N}_])${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`, "iu").test(answer));
  const outermost = found.filter((label) => !found.some((other) => other !== label && other.toLowerCase().includes(label.toLowerCase())));
  return outermost.length === 1 ? outermost[0] : answer;
}

export function createAnswerer<P extends AnswererProcess>(deps: AnswererDeps<P>, options: AnswererOptions = {}): Answerer {
  const clock = options.clock ?? SYSTEM_CLOCK;
  const servesClassify = options.servesClassify ?? AGY_ANSWERER_SERVES_CLASSIFY;
  // Each folder's paths, and whether a process started there has not yet
  // closed.
  const folders = ANSWERER_FOLDERS.map((name) => {
    const path = join(deps.childDir, name);
    return { path, registrationFile: join(path, ".agents", "hooks.json"), programFile: join(path, PROGRAM_FILE), proofFile: join(path, PROOF_FILE), open: false };
  });
  type Folder = (typeof folders)[number];
  // Processes in a row that ended with no matching proof, as the proof says.
  let unprovedEnds = 0;
  const settingsFile = join(deps.childDir, ANSWERER_SETTINGS_FILE);

  interface GateBytes {
    registration: Buffer;
    program: Buffer;
  }
  // The bytes written to each folder's gate files once prepare checked
  // them, in the folders' order; null before, and for good once a check
  // failed.
  let gate: GateBytes[] | null = null;
  let unavailableLogged = false;
  let closed = false;

  interface Call {
    arrived: number;
    deadline: number;
    text: string;
    kind: CompleteCall["kind"];
    labels: readonly string[];
    // The ready turn's milliseconds from READY_LINE's write to its result;
    // null where the turn ended with no result.
    readyMs: number | null;
    // The milliseconds from arrival to the call's turn, and what it found
    // then; null where the call settled before its turn came.
    waited: number | null;
    found: Found | null;
    settled: boolean;
    settle(outcome: Outcome, result: ModelCompleteResult | Error, answerLength?: number): void;
  }
  // One agy process: the call it serves, null for a standby no call has
  // taken, and the state its reads share with the answerer.
  interface Run {
    folder: Folder;
    proc: P;
    call: Call | null;
    readyMs: number | null;
    // Whether its ready turn passed every check while no call held it.
    proven: boolean;
    // Whether the answerer started ending it.
    ended: boolean;
    // A standby's limit timer: its start's, then its age's once proven.
    timer: unknown;
    // Reads the proof where the current turn has not reached its check
    // point, counting an unproved end where none matches.
    endUnchecked(): void;
    // Compares the gate's files and writes the call's question, for a call
    // that took a proven standby.
    askTaken(): void;
  }
  const waiting: Call[] = [];
  // The run that serves the running call, and the standby.
  let running: Run | null = null;
  let standby: Run | null = null;

  const unavailable = (why: string) => {
    gate = null;
    // No call can take a standby once the answerer is unavailable, so it is
    // ended; endStandby clears `standby` first, so a call to this from the
    // standby's own reads or end finds none.
    if (standby !== null) endStandby(standby, "failed");
    if (unavailableLogged) return;
    unavailableLogged = true;
    deps.log(`answerer unavailable: ${why}, so every model call of the plugin is refused`);
  };

  // Counts one unproved end, and at ERROR_EXIT_LIMIT in a row makes the
  // answerer unavailable.
  const countUnproved = () => {
    unprovedEnds += 1;
    if (unprovedEnds >= ERROR_EXIT_LIMIT) unavailable(`${unprovedEnds} processes in a row ended with no proof that agy loaded its gate`);
  };

  const holds = (folder: Folder, bytes: GateBytes): boolean => {
    try {
      return readFileSync(folder.registrationFile).equals(bytes.registration) && readFileSync(folder.programFile).equals(bytes.program);
    } catch {
      return false;
    }
  };
  // Whether `folder`'s gate files still hold the bytes prepare checked.
  const gateHolds = (folder: Folder): boolean => gate !== null && holds(folder, gate[folders.indexOf(folder)]);

  // The registration's bytes for `folder`: one group holding one
  // PreInvocation entry, in the flat list agy reads for that event, that
  // runs the folder's refuse.mjs in proof mode, and one PreToolUse entry
  // that matches every tool and runs it as the gate, each on this
  // stand-in's node. Throws an UnsafeGatePath where a path holds a
  // character cmd.exe reads as more than text inside double quotes; its
  // message names the two paths' lengths and no character of either.
  const registrationOf = (folder: Folder): Buffer => {
    const node = forwardSlashed(process.execPath);
    const program = forwardSlashed(folder.programFile);
    if (CMD_UNSAFE.test(node) || CMD_UNSAFE.test(program)) {
      throw new UnsafeGatePath(`a path of its gate holds a character cmd.exe reads as more than text inside double quotes (node path ${node.length} characters, refuse.mjs path ${program.length} characters)`);
    }
    const body = {
      [GATE_GROUP]: {
        PreInvocation: [{ type: "command", command: `"${node}" "${program}" proof` }],
        PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: `"${node}" "${program}"` }] }],
      },
    };
    return Buffer.from(`${JSON.stringify(body, null, 2)}\n`, "utf8");
  };

  // Removes every entry in `folder` but the gate's two files and the proof,
  // logging each by its name alone.
  const sweep = (folder: Folder) => {
    const keep = new Set([".agents", PROGRAM_FILE, ".agents/hooks.json", PROOF_FILE]);
    const found: string[] = [];
    try {
      for (const name of readdirSync(folder.path)) found.push(name);
      for (const name of readdirSync(join(folder.path, ".agents"))) found.push(`.agents/${name}`);
    } catch {
      // A folder that cannot be listed is found changed at the next start.
    }
    for (const name of found) {
      if (keep.has(name)) continue;
      try {
        rmSync(join(folder.path, ...name.split("/")), { recursive: true, force: true });
        deps.log(`answerer removed ${name} from its folder`);
      } catch {
        deps.log(`answerer could not remove ${name} from its folder`);
      }
    }
  };

  // Starts ending `run`'s process tree, its proof read first where its turn
  // had not reached its check point. Its folder stays held until it closes.
  const endRun = (run: Run) => {
    run.endUnchecked();
    run.ended = true;
    deps.end(run.proc);
  };

  // Ends `call` where it has not settled: out of the queue, or with its
  // process tree being ended and its place freed.
  const drop = (call: Call, outcome: Outcome, reason: string) => {
    if (call.settled) return;
    if (running?.call === call) {
      const run = running;
      running = null;
      endRun(run);
    } else {
      const at = waiting.indexOf(call);
      if (at >= 0) waiting.splice(at, 1);
    }
    call.settle(outcome, new Error(reason));
    pump();
  };

  const logStandby = (run: Run, how: StandbyEnd) => deps.log(`answerer standby ready ${run.readyMs ?? "-"} ${how}`);

  // Ends the standby `run`, which no call has taken, and logs its line.
  const endStandby = (run: Run, how: StandbyEnd) => {
    if (standby !== run) return;
    standby = null;
    clock.clearTimeout(run.timer);
    endRun(run);
    logStandby(run, how);
  };

  // Starts a process in `folder` for `call`, or as the standby where `call`
  // is null, and writes READY_LINE to it. Returns null where agy could not
  // be started.
  const launch = (folder: Folder, call: Call | null): Run | null => {
    // This process's proof value, which only its own agy's environment
    // holds.
    const value = randomBytes(16).toString("hex");
    let proc: P;
    try {
      proc = deps.start([...LAUNCH_FLAGS, "--model", AGY_ANSWERER_MODEL, "--dangerously-skip-permissions", "--settings", settingsFile, "--disable-slash-commands"], folder.path, { [PROOF_VALUE_NAME]: value });
    } catch {
      return null;
    }
    folder.open = true;
    const run: Run = { folder, proc, call, readyMs: null, proven: false, ended: false, timer: null, endUnchecked: () => {}, askTaken: () => {} };
    let answer: { text: string; input: number; output: number } | null = null;
    let buffered = "";
    // Whether a line past LAUNCHER_LINE_MAX_CHARS, whole or with no line end
    // yet, was read as empty, after which nothing more is read.
    let overflowed = false;
    // Whether the question has been written, which ends the ready turn.
    let asked = false;
    // Whether the current turn's proof has been read, at its check point or
    // at an end before it.
    let checked = false;
    // When READY_LINE was written, on the answerer's clock.
    let readyAt = 0;
    // Reads the proof once for the turn: whether PROOF_FILE holds this
    // process's value. A match sets the count of unproved ends to 0.
    const proved = (): boolean => {
      checked = true;
      let matches = false;
      try {
        matches = readFileSync(folder.proofFile, "utf8") === value;
      } catch {
        matches = false;
      }
      if (matches) unprovedEnds = 0;
      return matches;
    };
    // At an end before the check point, an unproved end is counted, unless
    // close() ended the process.
    run.endUnchecked = () => {
      if (!checked && !closed && !proved()) countUnproved();
    };
    // Ends the process on a failed finding: the call it holds settles with
    // `reason`, and a standby no call took ends as failed.
    const failed = (reason: string) => {
      if (run.call !== null) drop(run.call, "failed", reason);
      else endStandby(run, "failed");
    };
    if (call !== null) running = run;
    else {
      standby = run;
      run.timer = clock.setTimeout(() => endStandby(run, "failed"), STANDBY_START_LIMIT_MS);
    }
    const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
    // Writes `line` as one input line, closing the input after it where
    // `last`. Where the input is not writable, or the write throws or fails
    // later, the process fails as `answerer failed`. Returns whether the
    // write was handed to the input.
    const send = (line: string, last: boolean): boolean => {
      const fail = () => failed("answerer failed");
      if (!proc.child.stdin.writable) {
        fail();
        return false;
      }
      try {
        proc.child.stdin.write(`${line}\n`, (err) => {
          if (err) fail();
        });
        if (last) proc.child.stdin.end();
      } catch {
        fail();
        return false;
      }
      return true;
    };
    // Writes the call's question as the second user line and closes the
    // input; the question turn's proof is then read at its own check point.
    const question = (held: Call) => {
      if (!send(turnToAgy(held.text), true)) return;
      asked = true;
      checked = false;
    };
    // The ready turn's SUCCESS result read while agy runs: the proof file is
    // removed and the gate's files are compared, in that order, as the ready
    // turn says; then the question is written where a call holds the
    // process, and otherwise the standby is proven and waits.
    const readyEnded = () => {
      try {
        unlinkSync(folder.proofFile);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "ENOENT") {
          failed("answerer failed");
          return;
        }
      }
      if (!gateHolds(folder)) {
        unavailable("its gate's files no longer hold the bytes the stand-in wrote");
        failed("answerer unavailable");
        return;
      }
      if (run.call !== null) {
        question(run.call);
        return;
      }
      run.proven = true;
      clock.clearTimeout(run.timer);
      run.timer = clock.setTimeout(() => endStandby(run, "aged out"), STANDBY_AGE_MS);
    };
    run.askTaken = () => {
      if (!gateHolds(folder)) {
        unavailable("its gate's files no longer hold the bytes the stand-in wrote");
        failed("answerer unavailable");
        return;
      }
      if (run.call !== null) question(run.call);
    };
    // Reads one line of agy's output; `atExit` where it is what agy left as
    // it exited.
    const read = (line: string, atExit = false) => {
      if (run.ended || run.call?.settled === true) return;
      // Once the answer is read nothing more of agy's output changes the call.
      if (answer !== null) return;
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(line);
      } catch {
        parsed = null;
      }
      const event = isRecord(parsed) ? parsed : null;
      const ended = event?.event === "result";
      // A result ends the ready turn, whatever its status, so its time is
      // taken before the check point reads it.
      if (ended && !asked && !run.proven) {
        run.readyMs = clock.now() - readyAt;
        if (run.call !== null) run.call.readyMs = run.readyMs;
      }
      if (!checked && !isPromptLine(line) && !proved()) {
        if (isErrorLine(line)) {
          countUnproved();
          failed("answerer failed");
        } else {
          unavailable("no proof that agy loaded its gate was in its folder by agy's first line that was not a prompt line");
          failed("answerer unavailable");
        }
        return;
      }
      if (!ended) return;
      const result = event?.result;
      if (!asked) {
        // A proven standby's ready turn has ended; a later result before its
        // question decides nothing.
        if (run.proven) return;
        // agy has exited, so no question is written, and a call it holds
        // settles as failed with no answer.
        if (atExit) return;
        if (!isRecord(result) || result.status !== "SUCCESS") {
          failed("answerer failed");
          return;
        }
        readyEnded();
        return;
      }
      if (!isRecord(result) || result.status !== "SUCCESS" || typeof result.response !== "string") return;
      const usage = isRecord(result.usage) ? result.usage : {};
      answer = { text: result.response.trim(), input: count(usage.input_tokens), output: count(usage.output_tokens) };
    };
    proc.child.stdout.setEncoding("utf8");
    // Drops a line past the longest read, whole or still open, and reads it
    // once as an empty line, which before the check point is the check
    // point; nothing more of the process's output is read. Before a
    // question is written a process that line did not end fails at once,
    // since agy's input is open and agy would not exit before the limit.
    const overflow = () => {
      buffered = "";
      overflowed = true;
      read("");
      if (!asked) failed("answerer failed");
    };
    proc.child.stdout.on("data", (chunk: string) => {
      if (overflowed) return;
      buffered += chunk;
      for (let at = buffered.indexOf("\n"); at >= 0; at = buffered.indexOf("\n")) {
        const line = buffered.slice(0, at).replace(/\r$/, "");
        buffered = buffered.slice(at + 1);
        if (line.length > LAUNCHER_LINE_MAX_CHARS) return overflow();
        read(line);
      }
      if (buffered.length > LAUNCHER_LINE_MAX_CHARS) overflow();
    });
    readyAt = clock.now();
    send(turnToAgy(READY_LINE), false);
    void proc.closed.then(() => {
      if (!overflowed && buffered !== "") read(buffered, true);
      buffered = "";
      run.endUnchecked();
      if (standby === run) {
        standby = null;
        clock.clearTimeout(run.timer);
        logStandby(run, run.proven ? "exited" : "failed");
      }
      if (running === run) running = null;
      // The folder is free once its process has closed and it is swept.
      sweep(folder);
      folder.open = false;
      const held = run.call;
      if (held !== null) {
        const got = answer as { text: string; input: number; output: number } | null;
        if (got === null) held.settle("failed", new Error("answerer failed"));
        else if (got.text.length > ANSWER_MAX_CHARS) held.settle("failed", new Error("answer too long"), got.text.length);
        else {
          const text = held.kind === "classify" ? labelIn(got.text, held.labels) : got.text;
          held.settle("answered", { isAnswered: true, text, usage: { input_tokens: got.input, output_tokens: got.output, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }, text.length);
        }
      }
      pump();
    });
    return run;
  };

  // The first folder no process holds, or null.
  const freeFolder = (): Folder | null => folders.find((folder) => !folder.open) ?? null;

  // Starts a standby where none exists and a folder is free, as a call
  // begins to run, and only where the process that call runs on and the
  // standby could both end unproved without passing ERROR_EXIT_LIMIT, so at
  // most that many processes in a row run with no gate.
  const prime = () => {
    if (standby !== null || gate === null || closed) return;
    if (unprovedEnds + 2 > ERROR_EXIT_LIMIT) return;
    const folder = freeFolder();
    if (folder === null) return;
    if (!gateHolds(folder)) {
      unavailable("its gate's files no longer hold the bytes the stand-in wrote");
      return;
    }
    launch(folder, null);
  };

  // Gives the next waiting call its turn while no call runs and either a
  // standby exists or a folder is free.
  const pump = () => {
    while (running === null && waiting.length > 0) {
      const call = waiting[0];
      if (gate === null || closed) {
        waiting.shift();
        call.settle("failed", new Error("answerer unavailable"));
        continue;
      }
      const folder = standby === null ? freeFolder() : null;
      if (standby === null && folder === null) return;
      waiting.shift();
      const now = clock.now();
      call.waited = now - call.arrived;
      call.found = standby === null ? "none" : standby.proven ? "proven" : "starting";
      if (call.deadline - now < (call.found === "proven" ? PROVEN_FLOOR_MS : START_FLOOR_MS)) {
        call.settle("timed out", new Error("answerer timed out"));
        continue;
      }
      if (standby !== null) {
        const run = standby;
        standby = null;
        clock.clearTimeout(run.timer);
        run.call = call;
        running = run;
        if (run.proven) {
          call.readyMs = run.readyMs;
          run.askTaken();
        }
      } else {
        const own = folder as Folder;
        if (!gateHolds(own)) {
          unavailable("its gate's files no longer hold the bytes the stand-in wrote");
          call.settle("failed", new Error("answerer unavailable"));
          continue;
        }
        if (launch(own, call) === null) {
          call.settle("failed", new Error("answerer failed"));
          continue;
        }
      }
      // A call that settled as it began, as on a failed write, starts no
      // standby.
      if (!call.settled) prime();
    }
  };

  return {
    async prepare() {
      try {
        const program = readFileSync(PROGRAM_SOURCE);
        const written: GateBytes[] = [];
        for (const folder of folders) {
          rmSync(folder.path, { recursive: true, force: true });
          mkdirSync(join(folder.path, ".agents"), { recursive: true });
          writeFileSync(folder.programFile, program, { flag: "wx" });
          const registration = registrationOf(folder);
          writeFileSync(folder.registrationFile, registration, { flag: "wx" });
          written.push({ registration, program });
        }
        writeFileSync(settingsFile, `${JSON.stringify({ trustedWorkspaces: folders.map((folder) => folder.path) })}\n`);
        if (!folders.every((folder, at) => holds(folder, written[at]))) {
          unavailable("its gate did not read back as the bytes the stand-in wrote");
          return;
        }
        for (const bytes of written) {
          const code = await deps.validate(bytes.registration);
          if (code !== 0) {
            unavailable(`agy plugin validate exited ${code ?? "with no code"} on its gate's registration`);
            return;
          }
        }
        if (!closed) gate = written;
      } catch (err) {
        // A gate path that fails cmd.exe's check logs its own line, which
        // holds lengths alone. Any other failure logs the error's code alone,
        // never its message, which can quote a path.
        if (err instanceof UnsafeGatePath) unavailable(err.message);
        else unavailable(`its folder could not be made (${(err as { code?: unknown } | null)?.code ?? "error"})`);
      }
    },
    complete(request, signal, about) {
      const arrived = clock.now();
      const kind = about?.kind ?? "complete";
      const inHook = about?.inHook === true;
      const labels = kind === "classify" ? about?.labels ?? [] : [];
      const system = textOf(request.system);
      const text = system === "" ? textOf(request.prompt) : `${system}\n\n${textOf(request.prompt)}`;
      return new Promise<ModelCompleteResult>((resolve, reject) => {
        let timer: unknown = null;
        const onAbort = () => drop(call, "failed", "answerer aborted");
        const call: Call = {
          arrived,
          deadline: arrived,
          text,
          kind,
          labels,
          readyMs: null,
          waited: null,
          found: null,
          settled: false,
          settle(outcome, result, answerLength = 0) {
            if (call.settled) return;
            call.settled = true;
            if (timer !== null) clock.clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            deps.log(`answerer ${kind}${kind === "classify" ? ` labels ${labels.length}` : ""} ${clock.now() - arrived} ms ready ${call.readyMs ?? "-"} prompt ${text.length} answer ${answerLength} waited ${call.waited ?? "-"} standby ${call.found ?? "-"} ${outcome}`);
            if (result instanceof Error) reject(result);
            else resolve(result);
          },
        };
        if (gate === null || closed) return call.settle("failed", new Error("answerer unavailable"));
        if (kind === "classify" && inHook && !servesClassify) return call.settle("not served", new Error("classify not served"));
        if (text.length > TEXT_MAX_CHARS) return call.settle("failed", new Error("prompt too long"));
        if (signal?.aborted === true) return call.settle("failed", new Error("answerer aborted"));
        if (waiting.length >= WAITING_MAX) return call.settle("busy", new Error("answerer busy"));
        let limit = kind === "classify" && inHook ? IN_HOOK_CLASSIFY_LIMIT_MS : CALL_LIMIT_MS;
        if (typeof request.timeoutMs === "number" && request.timeoutMs - REQUEST_MARGIN_MS < limit) limit = Math.max(0, request.timeoutMs - REQUEST_MARGIN_MS);
        call.deadline = arrived + limit;
        timer = clock.setTimeout(() => drop(call, "timed out", "answerer timed out"), limit);
        signal?.addEventListener("abort", onAbort, { once: true });
        waiting.push(call);
        pump();
      });
    },
    close() {
      closed = true;
      for (const call of waiting.splice(0)) call.settle("failed", new Error("answerer unavailable"));
      if (running?.call) drop(running.call, "failed", "answerer unavailable");
      if (standby !== null) endStandby(standby, "closed");
    },
  };
}
