// agy-complete.ts: the agy adapter's complete, the answerer, which answers
// the plugin's own model questions with one contained agy run for each.
// agy.ts builds it with its own process, environment and validator
// functions, so the answerer starts, ends and checks agy as the persona's
// session is started, ended and checked.
//
// The folder. prepare, which the adapter's start calls once it has found agy
// and before it launches the persona's session, removes
// <child-dir>/agy-answerer where it exists and makes it again holding two
// files: refuse.mjs, a copy of agy-refuse.mjs, and .agents/hooks.json, which
// registers it twice: as the one PreToolUse command, matching every tool,
// which prints a deny and exits 0, and as the one PreInvocation command,
// with the argument `proof`, which writes PROOF_FILE in the folder. Each
// command names the node this stand-in runs on and refuse.mjs by absolute
// path, each in double quotes and written with forward slashes, since agy
// drops each backslash before cmd.exe runs a hook. <child-dir>/agy-answerer-settings.json names the
// folder as the one trusted folder. prepare reads both files back and
// compares their bytes with what it wrote, then runs `agy plugin validate`
// on the registration through the adapter's own validator. Where the bytes
// differ, the validator exits other than 0, or a write fails, the answerer
// refuses every call for the life of the stand-in and logs one line. prepare
// never rejects, so a failed answerer never fails start.
//
// The proof. agy runs the PreInvocation command before each model call
// where it loaded the registration, so the proof is on disk by a turn's
// first line that is not a prompt line (isPromptLine, agy.ts: an init line,
// or a step_update whose step_type is user_input or system_message), the
// turn's check point. Launcher Facts on Windows, fact 8
// (docs/engine-portability.md), measured that order, and Answerer Facts on
// Windows, fact 10, measured it again for each of a call's two turns. Before
// each start the adapter draws a new random
// value and hands it to that call's agy alone, in its environment as
// PROOF_VALUE_NAME. A hook inherits agy's environment (Launcher Facts on
// Windows, fact 8; agy-hook.mjs reads the pipe token the same way), and
// refuse.mjs in proof mode writes the value as PROOF_FILE's whole content.
// A proof matches where the file holds this call's value, so a file another
// call's agy wrote, one that outlived its own end, does not pass. Where agy
// did not load the registration, which it does on a hooks.json it cannot
// parse while its startup line still reports the hooks loaded, no hook
// runs, so no matching proof is written. A proof file an earlier call left
// stays in place until the call's ready turn ends: it holds that call's
// value, which no later call's matches, so removing it before a call would
// decide nothing.
//
// The ready turn. A call's first user line is READY_LINE, the kit's own
// fixed words, which ask for a one-word reply and hold no character of the
// request; the input stays open. agy answers each input line as its own
// turn with its own result (Answerer Facts on Windows, fact 9), and the
// question is held until the ready turn has proven the gate. At the ready
// turn's check point the proof must match. With a match the adapter reads
// on to that turn's result, whose response it never reads. A result of
// status SUCCESS, read while agy still runs, then sets off, in this order:
// the proof file is removed, so the question turn's check point reads a
// proof written for that turn; the gate's two files are compared with the
// bytes written; and the question is written as the second user line, after
// which the input is closed. The question turn has its own check point,
// read as the ready turn's is, and the answer is the response of the result
// that follows the question. The question is never written where the ready
// turn's check point had no matching proof, its result is not SUCCESS or
// came only as agy exited, the gate's files changed, the proof file could
// not be removed, the call reached its limit, was aborted or was closed, or
// a write to agy's input failed.
//
// What the proof bounds. It detects an agy that failed to load the gate and
// ends that call before its question is written, so no text of a request
// reaches an agy that gave no proof. It does not keep the ready turn itself
// from running with no gate: where the gate did not load, a tool the model
// asks for in its reply to READY_LINE can run before the adapter reads the
// check point's line, on the kit's fixed words alone. The proof shows that
// agy ran the PreInvocation command, and not that it will ask the
// PreToolUse command before a tool. And the ready turn's PreInvocation
// command can still be running when the proof file is removed, and can then
// write the same value again, since a call has one value, so the question
// turn's proof can be the ready turn's. That holds where the ready turn makes
// a second model call, as after a tool the gate refused, and also for a ready
// turn of one model call: refuse.mjs in proof mode can wait up to DRAIN_MS,
// 2,000 ms, on its input before it writes, and no run measured whether agy
// waits for the PreInvocation command to finish before it goes on, which
// Answerer Facts on Windows, fact 10 (docs/engine-portability.md), marks
// inferred. Every tool inherits agy's environment,
// the call's value among it, so the value is no secret against the model,
// and the proof holds against an agy that fails to load the registration,
// not against a model that sets out to forge it. The proof is read once for
// each turn:
//   - at the check point, a matching proof sets the count of unproved ends
//     in a row to 0, and the turn goes on;
//   - at a check point that is an error line (isErrorLine, agy.ts: an
//     error_message step, or a result whose status is not SUCCESS), as where
//     agy fails to sign in or names an unknown model before any model call,
//     with no matching proof, the call's process tree is ended, the call
//     rejects as failed, and one unproved end is counted;
//   - at any other check point with no matching proof, the call's process
//     tree is ended before its answer is read, the call rejects, and the
//     answerer is unavailable for the life of the stand-in;
//   - a line past LAUNCHER_LINE_MAX_CHARS, whole or with no line end yet, is
//     dropped and read once as an empty line, as agy.ts reads such a line of
//     the persona's session, so before the check point it is a check point
//     that is not an error line, whatever the line held. With no matching
//     proof the answerer is unavailable, as at any other such check point,
//     and no unproved end is counted. In the ready turn, where the proof
//     matched, at an earlier line or at this one, such a line fails the call
//     at once as `answerer failed` and ends its process tree, since the input
//     is still open and nothing else would end the call before its limit.
//     In the question turn the call goes on and reads nothing more of agy's
//     output. Where no answer was read before the line, it settles as
//     failed at agy's exit or as timed out at its limit, so such a line
//     before an answer fails the call either way;
//   - a call that ends before a turn's check point, at its limit, by an
//     abort, by a failed write to agy's input or by agy's exit after prompt
//     lines alone, reads the proof as it ends, before its place is freed: a
//     matching proof sets the count to 0, none counts one unproved end, and
//     the call settles as it would otherwise. A question write that fails
//     after it was handed to agy's input, so after the question turn began,
//     also reads the proof as it ends; ask removed that file, so where agy
//     has not written it again the read finds none and counts one unproved
//     end. A call that close(), the adapter's stop, ends reads no
//     proof and is not counted, as agy.ts counts no deliberate stop of the
//     persona's session;
//   - a ready turn whose result is not SUCCESS, or whose proof file could
//     not be removed for a cause other than its being absent, fails the
//     call as `answerer failed` and ends its process tree, and counts no
//     unproved end, since the gate was proven.
// At ERROR_EXIT_LIMIT unproved ends in a row, the bound agy.ts holds the
// persona's session to, the answerer is unavailable for the life of the
// stand-in and logs one line naming the count. So on the unproved route at
// most that many calls in a row run with no gate. A call's limit bounds the
// call, since its agy's process tree is ended there, and not a process an
// ungated tool started, which can outlive that end, as
// docs/persona-security-model.md says of the persona's session. The count is
// held in memory, so a new stand-in starts it at 0.
//
// Two calls with the gate loaded can still have no matching proof. A call
// can reach its limit after its proof is removed at the ready turn's end and
// before agy runs the question turn's PreInvocation command, so it ends
// before that turn's check point and counts one unproved end.
// And refuse.mjs in proof mode can wait up to DRAIN_MS (agy-refuse.mjs) on
// its input before it writes, so an earlier call's hook still running can
// overwrite the current call's proof with that call's value. The current
// call then fails closed as its check point says: at a check point that is
// not an error line, the answerer is unavailable for the life of the
// stand-in, and at an error line, or an end before the check point, one
// unproved end is counted.
//
// One call. Each call starts agy with the adapter's stream flags, the model
// AGY_ANSWERER_MODEL, --dangerously-skip-permissions, the settings file and
// --disable-slash-commands, since agy reads a prompt that opens with a slash
// as one of its own commands before the model sees it. The working folder
// is the answerer's. The environment is the adapter's ENVIRONMENT less the
// pipe token and the sign-in names, with PROOF_VALUE_NAME added for this
// call alone, which agy.ts builds, so it holds no token of the persona's and
// does not reach the operator's GitHub sign-in or git name, its home is the
// persona's scratch home, and its five git and gh names make a command with
// no sign-in fail at once. READY_LINE is the first user line on agy's
// standard input. The question, written as the ready turn says, is the
// request's system, where it has one, a blank line and its prompt, as the
// second user line, after which the input is closed. The answer is the
// response of the question turn's result line, trimmed. The request's own
// model name is not read.
//
// The result. An answer resolves isAnswered true with the answer as text and
// usage holding the result line's input_tokens and output_tokens, 0 where
// either is not a number, and 0 for both cache counts. agy counts a
// session's usage from its start (Answerer Facts on Windows, fact 11), so
// the counts include the ready turn's tokens. For a classify, the
// answer is the one label that appears in it as a whole word, case ignored,
// where exactly one does, and the answer as it is otherwise. Every refusal
// is a rejection, which the host reads as the engine's api-error result:
//   - "answerer unavailable" where prepare failed, the gate changed, before
//     a call or at its ready turn's end, a turn had no matching proof at a
//     check point that is not an error line,
//     an overlong line among them, ERROR_EXIT_LIMIT calls in a row ended
//     with no matching proof, or close() ended or refused the call;
//   - "classify not served" for a classify asked inside a hook while
//     AGY_ANSWERER_SERVES_CLASSIFY is false, with no process started;
//   - "prompt too long" for a text over TEXT_MAX_CHARS, with no process
//     started, since a cut at either end drops the instructions or the
//     question;
//   - "answerer busy" where one call runs and WAITING_MAX wait;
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
// covers both of the call's turns. At the
// limit a waiting call leaves the queue, and a running call's process tree
// is ended through the adapter, its place freed as that end starts, not
// when it returns. A call whose limit has under START_FLOOR_MS left when its
// turn comes starts no process and counts no unproved end. The floor is the
// shortest measured two-turn answer (Answerer Facts on Windows, fact 9). The
// 5,000 ms limit of a classify asked inside a hook is under it, so the
// answerer serves no such classify and AGY_ANSWERER_SERVES_CLASSIFY stays
// false. Before each start the gate's two files are
// read and compared with the bytes written; a change makes the answerer
// unavailable for good. After each process exits while no other call runs
// in the folder, every entry in the answerer's folder but the gate's two
// files and PROOF_FILE is removed, and each one removed is logged by its
// name alone. PROOF_FILE stays, as the proof says.
//
// The log. Each call writes one line through the adapter's log: its kind,
// the count of labels for a classify, its milliseconds, the ready turn's
// milliseconds from READY_LINE's write to that turn's result, whatever its
// status, or a dash where the turn ended with no result, the length of the
// text sent and of the answer, and one of `answered`, `timed out`, `busy`,
// `not served` or `failed`. The ready turn's figure is the measure of the
// ready turn's time. It runs from READY_LINE's write, which is at the
// process start, so it holds agy's start-up too, which a call without the
// ready turn would pay as well. No line holds the text of READY_LINE, or a
// character of the text sent or the answer.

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
// on Windows, fact 3, holds the figure), and since its 5,000 ms limit is
// under START_FLOOR_MS, so a served one is refused at its start.
export const AGY_ANSWERER_SERVES_CLASSIFY = false;
// The ready line, each call's first user line, as the ready turn says: the
// kit's own words, asking for a one-word reply and naming no tool, file or
// person.
export const READY_LINE = "Reply with the one word ready, and nothing else.";
export const ANSWERER_FOLDER = "agy-answerer";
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
const REQUEST_MARGIN_MS = 1_000;
const START_FLOOR_MS = 6_500;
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
  // pipe token and with `extra`'s names added. Throws where agy cannot be
  // started.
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
  // Refuses every waiting call and ends the running one, for the adapter's stop.
  close(): void;
}

type Outcome = "answered" | "timed out" | "busy" | "not served" | "failed";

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
  const folder = join(deps.childDir, ANSWERER_FOLDER);
  const registrationFile = join(folder, ".agents", "hooks.json");
  const programFile = join(folder, PROGRAM_FILE);
  const proofFile = join(folder, PROOF_FILE);
  // Calls in a row that ended with no matching proof, as the proof says.
  let unprovedEnds = 0;
  const settingsFile = join(deps.childDir, ANSWERER_SETTINGS_FILE);

  // The bytes written to the gate's two files once prepare checked them;
  // null before, and for good once a check failed.
  let gate: { registration: Buffer; program: Buffer } | null = null;
  let unavailableLogged = false;
  let closed = false;

  interface Call {
    deadline: number;
    text: string;
    kind: CompleteCall["kind"];
    labels: readonly string[];
    // The ready turn's milliseconds from READY_LINE's write to its result;
    // null where the turn ended with no result.
    readyMs: number | null;
    settled: boolean;
    settle(outcome: Outcome, result: ModelCompleteResult | Error, answerLength?: number): void;
  }
  const waiting: Call[] = [];
  // The running call, its process, and the read of its proof at an end
  // before its check point.
  let running: { call: Call; proc: P; endUnchecked: () => void } | null = null;

  const unavailable = (why: string) => {
    gate = null;
    if (unavailableLogged) return;
    unavailableLogged = true;
    deps.log(`answerer unavailable: ${why}, so every model call of the plugin is refused`);
  };

  // Counts one unproved end, and at ERROR_EXIT_LIMIT in a row makes the
  // answerer unavailable.
  const countUnproved = () => {
    unprovedEnds += 1;
    if (unprovedEnds >= ERROR_EXIT_LIMIT) unavailable(`${unprovedEnds} calls in a row ended with no proof that agy loaded its gate`);
  };

  const gateHolds = (bytes: { registration: Buffer; program: Buffer }): boolean => {
    try {
      return readFileSync(registrationFile).equals(bytes.registration) && readFileSync(programFile).equals(bytes.program);
    } catch {
      return false;
    }
  };

  // The registration's bytes: one group holding one PreInvocation entry,
  // in the flat list agy reads for that event, that runs refuse.mjs in proof
  // mode, and one PreToolUse entry that matches every tool and runs
  // refuse.mjs as the gate, each on this stand-in's node. Throws an
  // UnsafeGatePath where a path holds a character cmd.exe reads as more than
  // text inside double quotes; its message names the two paths' lengths and
  // no character of either.
  const registrationOf = (): Buffer => {
    const node = forwardSlashed(process.execPath);
    const program = forwardSlashed(programFile);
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

  // Removes every entry in the folder but the gate's two files and the
  // proof, logging each by its name alone.
  const sweep = () => {
    const keep = new Set([".agents", PROGRAM_FILE, ".agents/hooks.json", PROOF_FILE]);
    const found: string[] = [];
    try {
      for (const name of readdirSync(folder)) found.push(name);
      for (const name of readdirSync(join(folder, ".agents"))) found.push(`.agents/${name}`);
    } catch {
      // A folder that cannot be listed is found changed at the next call.
    }
    for (const name of found) {
      if (keep.has(name)) continue;
      try {
        rmSync(join(folder, ...name.split("/")), { recursive: true, force: true });
        deps.log(`answerer removed ${name} from its folder`);
      } catch {
        deps.log(`answerer could not remove ${name} from its folder`);
      }
    }
  };

  // Ends `call` where it has not settled: out of the queue, or with its
  // proof read where it had not reached its check point, then its process
  // tree being ended and its place freed.
  const drop = (call: Call, outcome: Outcome, reason: string) => {
    if (call.settled) return;
    if (running?.call === call) {
      const { proc, endUnchecked } = running;
      endUnchecked();
      running = null;
      deps.end(proc);
    } else {
      const at = waiting.indexOf(call);
      if (at >= 0) waiting.splice(at, 1);
    }
    call.settle(outcome, new Error(reason));
    pump();
  };

  const run = (call: Call) => {
    // This call's proof value, which only its own agy's environment holds.
    const value = randomBytes(16).toString("hex");
    let proc: P;
    try {
      proc = deps.start([...LAUNCH_FLAGS, "--model", AGY_ANSWERER_MODEL, "--dangerously-skip-permissions", "--settings", settingsFile, "--disable-slash-commands"], folder, { [PROOF_VALUE_NAME]: value });
    } catch {
      call.settle("failed", new Error("answerer failed"));
      return;
    }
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
    // call's value. A match sets the count of unproved ends to 0.
    const proved = (): boolean => {
      checked = true;
      let matches = false;
      try {
        matches = readFileSync(proofFile, "utf8") === value;
      } catch {
        matches = false;
      }
      if (matches) unprovedEnds = 0;
      return matches;
    };
    // At an end before the check point, an unproved end is counted, unless
    // close() ended the call.
    const endUnchecked = () => {
      if (!checked && !closed && !proved()) countUnproved();
    };
    running = { call, proc, endUnchecked };
    const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
    // Writes `line` as one input line, closing the input after it where
    // `last`. Where the input is not writable, or the write throws or fails
    // later, the call fails as `answerer failed`. Returns whether the write
    // was handed to the input.
    const send = (line: string, last: boolean): boolean => {
      const failed = () => drop(call, "failed", "answerer failed");
      if (!proc.child.stdin.writable) {
        failed();
        return false;
      }
      try {
        proc.child.stdin.write(`${line}\n`, (err) => {
          if (err) failed();
        });
        if (last) proc.child.stdin.end();
      } catch {
        failed();
        return false;
      }
      return true;
    };
    // The ready turn's SUCCESS result read while agy runs: the proof file is
    // removed, the gate's files are compared, and the question is written,
    // in that order, as the ready turn says.
    const ask = () => {
      try {
        unlinkSync(proofFile);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "ENOENT") {
          drop(call, "failed", "answerer failed");
          return;
        }
      }
      if (gate === null || !gateHolds(gate)) {
        unavailable("its gate's files no longer hold the bytes the stand-in wrote");
        drop(call, "failed", "answerer unavailable");
        return;
      }
      if (!send(turnToAgy(call.text), true)) return;
      asked = true;
      checked = false;
    };
    // Reads one line of agy's output; `atExit` where it is what agy left as
    // it exited.
    const read = (line: string, atExit = false) => {
      if (call.settled) return;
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
      if (ended && !asked) call.readyMs = clock.now() - readyAt;
      if (!checked && !isPromptLine(line) && !proved()) {
        if (isErrorLine(line)) {
          countUnproved();
          drop(call, "failed", "answerer failed");
        } else {
          unavailable("no proof that agy loaded its gate was in its folder by agy's first line that was not a prompt line");
          drop(call, "failed", "answerer unavailable");
        }
        return;
      }
      if (answer !== null || !ended) return;
      const result = event?.result;
      if (!asked) {
        // agy has exited, so the question is not written, and the call
        // settles as failed with no answer.
        if (atExit) return;
        if (!isRecord(result) || result.status !== "SUCCESS") {
          drop(call, "failed", "answerer failed");
          return;
        }
        ask();
        return;
      }
      if (!isRecord(result) || result.status !== "SUCCESS" || typeof result.response !== "string") return;
      const usage = isRecord(result.usage) ? result.usage : {};
      answer = { text: result.response.trim(), input: count(usage.input_tokens), output: count(usage.output_tokens) };
    };
    proc.child.stdout.setEncoding("utf8");
    // Drops a line past the longest read, whole or still open, and reads it
    // once as an empty line, which before the check point is the check
    // point; nothing more of the call's output is read. In the ready turn a
    // call that line did not settle fails at once, since agy's input is open
    // and agy would not exit before the call's limit.
    const overflow = () => {
      buffered = "";
      overflowed = true;
      read("");
      if (!asked) drop(call, "failed", "answerer failed");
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
      endUnchecked();
      if (running?.proc === proc) running = null;
      // A call ended at its limit or by an abort frees its place before its
      // tree exits, so the next call can already run in the folder. Its
      // files are left to that call's own exit, which sweeps them.
      if (running === null) sweep();
      const got = answer as { text: string; input: number; output: number } | null;
      if (got === null) call.settle("failed", new Error("answerer failed"));
      else if (got.text.length > ANSWER_MAX_CHARS) call.settle("failed", new Error("answer too long"), got.text.length);
      else {
        const text = call.kind === "classify" ? labelIn(got.text, call.labels) : got.text;
        call.settle("answered", { isAnswered: true, text, usage: { input_tokens: got.input, output_tokens: got.output, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }, text.length);
      }
      pump();
    });
  };

  // Starts the next waiting call while none runs.
  const pump = () => {
    while (running === null && waiting.length > 0) {
      const call = waiting.shift() as Call;
      if (gate === null || closed) {
        call.settle("failed", new Error("answerer unavailable"));
        continue;
      }
      if (call.deadline - clock.now() < START_FLOOR_MS) {
        call.settle("timed out", new Error("answerer timed out"));
        continue;
      }
      if (!gateHolds(gate)) {
        unavailable("its gate's files no longer hold the bytes the stand-in wrote");
        call.settle("failed", new Error("answerer unavailable"));
        continue;
      }
      run(call);
    }
  };

  return {
    async prepare() {
      try {
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(join(folder, ".agents"), { recursive: true });
        const program = readFileSync(PROGRAM_SOURCE);
        writeFileSync(programFile, program, { flag: "wx" });
        const registration = registrationOf();
        writeFileSync(registrationFile, registration, { flag: "wx" });
        writeFileSync(settingsFile, `${JSON.stringify({ trustedWorkspaces: [folder] })}\n`);
        if (!gateHolds({ registration, program })) {
          unavailable("its gate did not read back as the bytes the stand-in wrote");
          return;
        }
        const code = await deps.validate(registration);
        if (code !== 0) {
          unavailable(`agy plugin validate exited ${code ?? "with no code"} on its gate's registration`);
          return;
        }
        if (!closed) gate = { registration, program };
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
          deadline: arrived,
          text,
          kind,
          labels,
          readyMs: null,
          settled: false,
          settle(outcome, result, answerLength = 0) {
            if (call.settled) return;
            call.settled = true;
            if (timer !== null) clock.clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            deps.log(`answerer ${kind}${kind === "classify" ? ` labels ${labels.length}` : ""} ${clock.now() - arrived} ms ready ${call.readyMs ?? "-"} prompt ${text.length} answer ${answerLength} ${outcome}`);
            if (result instanceof Error) reject(result);
            else resolve(result);
          },
        };
        if (gate === null || closed) return call.settle("failed", new Error("answerer unavailable"));
        if (kind === "classify" && inHook && !servesClassify) return call.settle("not served", new Error("classify not served"));
        if (text.length > TEXT_MAX_CHARS) return call.settle("failed", new Error("prompt too long"));
        if (signal?.aborted === true) return call.settle("failed", new Error("answerer aborted"));
        if (running !== null && waiting.length >= WAITING_MAX) return call.settle("busy", new Error("answerer busy"));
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
      if (running !== null) drop(running.call, "failed", "answerer unavailable");
    },
  };
}
