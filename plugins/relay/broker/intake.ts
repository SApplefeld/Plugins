// The HTTP intake. This listener is the project's main attack surface: anything that can post here
// can eventually put text in front of Claude, so every field arriving over it is untrusted data and
// is never treated as an instruction, interpolated, or executed.
//
// The wire shape, which the Section 3 hooks are written against:
//
//   POST /hook
//     X-Channel-Hook-Event:     SessionStart | PreToolUse | PostToolUse | Stop
//     X-Channel-Process-Token:  the CHANNEL_PROCESS_TOKEN GUID the launch wrapper minted
//     X-Channel-Session-Name:   the CHANNEL_SESSION human name (optional)
//     X-Channel-Lineage:        the CHANNEL_LINEAGE stable name (optional), set by a launcher that
//                               wants restart continuity - see docs/plans/channels_thread-rebinding_spec_v1.md
//     X-Channel-Mirror:         the per-session mirror switch, carried by the PreToolUse question
//                               hook alone among this route's entries, because its payload is the
//                               one on this route that carries conversation text
//     Content-Type:             application/json
//     body: the hook payload verbatim, exactly as Claude Code emits it, kept only as far as the
//     fields the registry stores, one of which is a bounded preview of the tool's input, so this
//     route carries a little session content and not none; a body past maxBodyBytes is drained and
//     dropped with a 202, because the Stop payload carries the turn's final assistant message and a
//     refusal there is a visible error inside the session at the end of its longest turns.
//     PreToolUse is matched to AskUserQuestion alone and is the question alert's emission-time
//     source: the transcript line for a question is withheld at least until its tool call ends, so
//     this post is the only signal that exists while the operator could still act
//     on it. Its tool_input is parsed with the tailer's own bounded reader and handed to the
//     tailer's question seam, which owns the mirror-verdict gate and the delivery; everything else
//     about the event is ordinary liveness. When a question desk is wired, a qualifying question post's
//     response is not answered here at all: the desk holds it open so the answer can ride back
//     through the hook response from the session's thread. Every disqualified or refused post
//     answers immediately: a watched session's question post on a host whose mirror is on with the
//     hand-back, which refuses the call and tells the session to ask in words, and every other
//     post with the liveness answer.
//
// The event name rides in a header rather than the body because two of the three hooks are `http`
// hooks, whose body is authored by Claude Code and cannot be wrapped. A header is static per hook
// declaration, so each declaration names its own event, and the SessionStart `command` hook posts
// its stdin with the same three headers. One shape for all three transports.
//
//   POST /mirror
//     the same three headers, with X-Channel-Hook-Event naming UserPromptSubmit or Stop, carrying
//     a console prompt or a turn's final assistant reply in the hook payload, plus one more:
//     X-Channel-Mirror, present only when the launching session set CHANNEL_SESSION_MIRROR
//     (wrapper's -NoMirror does), carrying that session's own escape from the host-wide mirror
//     switch. This is the one content-bearing route: a token-authenticated post has its prompt or
//     last_assistant_message extracted and handed to the routing layer for the session's bound
//     thread, and every drop path (no token, unknown token, mirroring off host-wide or for this
//     session, body over its own ceiling, field absent) answers 202, save a body run past the
//     drain limit, whose connection is cut with no answer, because the installed hooks
//     post here from every session on the machine and a non-2xx is a visible error inside that
//     session. The content itself never appears in the broker log at any level; see handleMirror.
//
//   GET /sessions  -> the registry as JSON, for debugging.
import type { IncomingMessage, ServerResponse } from "node:http";
import { FLAG_FALSE, UNC_ROOT } from "./config.ts";
import type { AskedQuestion } from "./discord/render.ts";
import type { Logger } from "./log.ts";
import { MAX_BACKGROUND_TASKS, MAX_BACKGROUND_TASK_ID_LENGTH } from "./registry.ts";
import type {
  BackgroundTaskKind,
  BackgroundTaskReading,
  HookEvent,
  HookIntake,
  Registry,
  SessionRecord,
} from "./registry.ts";
import type { MirrorKind } from "./routing/outbound.ts";
import type { StreamIdentity } from "./routing/relays.ts";
import { questionHandBack } from "./question-desk.ts";
import { clean } from "./sanitize.ts";
import { askedQuestions } from "./tail.ts";

const HOOK_EVENTS: readonly HookEvent[] = ["SessionStart", "PreToolUse", "PostToolUse", "Stop"];

/**
 * The mirror route's own event vocabulary, mapped to what each payload's text means. Deliberately
 * not HOOK_EVENTS and not the HookEvent type: those belong to the liveness path, no liveness hook
 * sends UserPromptSubmit, and widening either would let a mirror post masquerade as a liveness
 * event or the reverse.
 */
const MIRROR_EVENTS: Readonly<Record<string, { kind: MirrorKind; field: string }>> = {
  UserPromptSubmit: { kind: "prompt", field: "prompt" },
  Stop: { kind: "reply", field: "last_assistant_message" },
};

/** The only names this listener answers to. A port suffix is allowed on any of them. */
const ALLOWED_HOSTS: readonly string[] = ["127.0.0.1", "localhost", "[::1]"];

/**
 * True only for an address on the IPv4 loopback block, the IPv6 loopback, or an IPv4-mapped IPv6
 * form of either. An absent address fails closed: a request the socket cannot attribute is not one
 * to trust.
 *
 * Binding to 127.0.0.1 already makes an off-box connection impossible, so this is defense in depth
 * against a future bind change or a proxy placed in front of the port.
 */
export function isLoopback(remoteAddress: string | undefined): boolean {
  if (remoteAddress === undefined) return false;

  let address = remoteAddress.trim().toLowerCase();
  if (address === "") return false;

  // Node reports a link-local scope as ::1%lo0 and IPv4-mapped addresses as ::ffff:127.0.0.1.
  const scope = address.indexOf("%");
  if (scope !== -1) address = address.slice(0, scope);
  if (address === "::1") return true;
  if (address.startsWith("::ffff:")) address = address.slice("::ffff:".length);

  const octets = address.split(".");
  if (octets.length !== 4) return false;
  if (!octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)) return false;
  return octets[0] === "127";
}

/**
 * True only when the request addressed this listener by a loopback name.
 *
 * `isLoopback` cannot cover this on its own. In a DNS rebinding attack the browser genuinely
 * connects to 127.0.0.1, so the socket peer is honest; what identifies the attack is that the page
 * asked for `http://attacker.example:PORT/`, which is also what makes the browser treat this
 * listener as same-origin and skip the preflight. The Host header is the only place that name
 * survives, so it is checked here.
 *
 * A missing, array-valued, or unparseable Host fails closed. The port suffix is accepted but not
 * compared against the listening port: a page can only reach a port it connected to, so the port
 * carries no signal, while the hostname does.
 */
export function isAllowedHost(hostHeader: string | string[] | undefined): boolean {
  // Node keeps one Host header, but a rewriting proxy could present several, and a set of names
  // is not a name.
  if (typeof hostHeader !== "string") return false;

  const host = hostHeader.trim().toLowerCase();
  if (host === "") return false;

  // Split the port off, taking care not to cut an unbracketed IPv6 literal in half.
  const separator = host.lastIndexOf(":");
  const bracketed = host.endsWith("]");
  let name = host;
  if (!bracketed && separator !== -1) {
    const port = host.slice(separator + 1);
    if (!/^\d{1,5}$/.test(port)) return false;
    name = host.slice(0, separator);
  }

  return ALLOWED_HOSTS.includes(name);
}

/** How long a suppressed run of the same refusal reason is aggregated before its next flush. */
const REFUSAL_WINDOW_MS = 60_000;

/** Truncates a value logged verbatim from the wire, so a header cannot pad a log line without limit. */
function capped(value: string, limit = 200): string {
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
}

export type RefusalLog = { warn: (reason: string, detail: string) => void };

/**
 * Rate-limits refusal logging by reason, so a local process cannot flood the log with its own
 * refused requests to push earlier evidence of the same behavior out through rotation. The first
 * refusal of a given reason is logged immediately; a repeat within the window is counted instead
 * of logged, and the count is flushed as one summary line the next time that reason's window has
 * closed. No timer: the flush is lazy, on the next call, which keeps this free of anything to
 * clear on shutdown and keeps it drivable by an injected clock in a test.
 *
 * Exported for the spooled announcement's take-in (announce-spool.ts), which refuses under the
 * same reasons this route does and writes them through a writer of this same shape.
 */
export function createRefusalLog(log: Logger | undefined, now: () => number): RefusalLog {
  const state = new Map<string, { windowStart: number; suppressed: number }>();
  return {
    warn(reason, detail) {
      if (!log) return;
      const at = now();
      const entry = state.get(reason);
      if (entry !== undefined && at - entry.windowStart < REFUSAL_WINDOW_MS) {
        entry.suppressed += 1;
        return;
      }
      if (entry !== undefined && entry.suppressed > 0) {
        log.warn(
          `hook refused: ${reason} occurred ${entry.suppressed} more time(s) in the last ` +
            `${REFUSAL_WINDOW_MS}ms`,
        );
      }
      log.warn(`hook refused: ${reason} (${detail})`);
      state.set(reason, { windowStart: at, suppressed: 0 });
    },
  };
}

/**
 * Where an intake's headers come from: a function answering a lower-case header name with its raw
 * value, or undefined where there is none. The route answers from the request, and the spooled
 * announcement answers from the lines of its file with the process token supplied from the relay
 * pipe. Every value goes through one cleaning below, whichever source answered, so the two cannot
 * read the same header differently.
 */
export type HeaderLookup = (name: string) => string | undefined;

/** The request's headers as a lookup, taking the first value where node kept several. */
export function requestHeaders(request: IncomingMessage): HeaderLookup {
  return (name) => {
    const value = request.headers[name];
    return Array.isArray(value) ? value[0] : value;
  };
}

function headerFrom(headers: HeaderLookup, name: string): string | null {
  const raw = headers(name);
  if (typeof raw !== "string") return null;
  const cleaned = clean(raw);
  return cleaned === "" ? null : cleaned;
}

function header(request: IncomingMessage, name: string): string | null {
  return headerFrom(requestHeaders(request), name);
}

/**
 * The session name and the lineage a request names for its session, from `X-Channel-Session-Name`
 * and `X-Channel-Lineage`. The one reading of the two headers: a hook post's, a spooled
 * announcement's and a relay's stream request all come through it, so the name a late registration
 * takes from a stream is cleaned and bounded exactly as the name a SessionStart carries is. A
 * missing header, or one empty once cleaned, is no value.
 */
export function sessionIdentity(headers: HeaderLookup): StreamIdentity {
  return {
    sessionName: headerFrom(headers, "x-channel-session-name"),
    // Opt-in only: absent for every launch that never set CHANNEL_LINEAGE, which the registry
    // reads as a session with no restart continuity to keep.
    lineage: headerFrom(headers, "x-channel-lineage"),
  };
}

/**
 * True when a hook payload is a subagent's: it arrives under the parent's session id, with the
 * subagent's own identity in `agent_id`. Presence only. Any present, non-null value counts,
 * whatever its shape, so a value of an unexpected type fails toward a subagent's post, which opens
 * no turn and registers no session. The value itself is never logged or stored.
 */
function fromSubagent(payload: Record<string, unknown>): boolean {
  return payload["agent_id"] !== undefined && payload["agent_id"] !== null;
}

/** Reads a payload string field, tolerating absence and rejecting anything that is not a string. */
function payloadString(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  if (typeof value !== "string") return null;
  const cleaned = clean(value);
  return cleaned === "" ? null : cleaned;
}

/**
 * The tool-input fields a preview is taken from, in the order they are tried.
 *
 * An ordered probe rather than a table keyed by tool name, so an MCP tool and a tool Claude Code
 * adds later still get a useful preview instead of nothing, and so there is no per-tool table to
 * keep in step with a harness this project does not control. The order runs from what identifies a
 * call most precisely to what identifies it least: a shell command before a path, a path before a
 * free-text description.
 */
const TOOL_INPUT_PREVIEW_KEYS: readonly string[] = [
  "command",
  "file_path",
  "pattern",
  "url",
  "path",
  "description",
  "query",
  "prompt",
];

/**
 * The first previewable field of a tool's input, cleaned like every other payload string.
 *
 * A `tool_input` that is absent, not a JSON object, or carries none of those keys previews nothing,
 * and so does one whose value is not a string: the read goes through `payloadString`, whose type
 * check is what keeps a nested object or an array out, prototype keys included. A field that is
 * empty once cleaned is not a preview either, so the probe goes on to the next key rather than
 * reporting a blank one.
 *
 * `tool_response` has no probe of its own and is dropped: it is unbounded, arrives after the work
 * it describes is already done, and says nothing the card's own state does not.
 */
function toolInputPreview(payload: Record<string, unknown>): string | null {
  const input = payload["tool_input"];
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const fields = input as Record<string, unknown>;
  for (const key of TOOL_INPUT_PREVIEW_KEYS) {
    const value = payloadString(fields, key);
    if (value !== null) return value;
  }
  return null;
}

/** The two kinds of background work the harness's table reports, and the only two kept. */
const BACKGROUND_TASK_KINDS: readonly BackgroundTaskKind[] = ["subagent", "shell"];

/**
 * The session's in-flight work, as the `Stop` payload's own task table reports it.
 *
 * Three answers, and they are not interchangeable. `null` is "this payload said nothing about the
 * table", which leaves whatever the session last reported standing: it covers every event but
 * `Stop`, an explicit JSON `null` (a claim of nothing rather than a claim of emptiness), and a
 * `background_tasks` that is not an array at all, where the shape is unreadable and inventing an
 * empty table from it would erase a live roster. An empty array is "the table is empty", which a
 * session that has finished its agents really reports, and it clears the roster, as does an absent
 * field, which is how a harness with no table to report at all shapes its payload. A populated
 * array replaces it.
 *
 * What the preserve path concedes, recorded rather than guarded: a token holder can pin its own
 * card at a waiting state by reporting one populated table and then garbage forever, since nothing
 * readable ever replaces the roster. That is bounded by the surfaces' exited backstop, and it sits
 * inside the accepted risk docs/security-model.md already records, that a token holder can distort
 * its own session's status.
 *
 * Per entry the discipline is the one every other payload field takes: an entry that is not an
 * object, carries no usable id, or names a kind outside the two above contributes nothing, while
 * the rest of the table still lands. `type` is compared against a list rather than used as a
 * lookup key, so a prototype name resolves to nothing. `status` is deliberately unread: the table
 * is what the harness is running, so filtering on a status vocabulary this broker does not own
 * would drop live work on a value upstream is free to rename. A repeated id keeps its first entry,
 * since the roster is keyed by id and a duplicate would otherwise count twice.
 */
function backgroundTasks(payload: Record<string, unknown>): readonly BackgroundTaskReading[] | null {
  const value = payload["background_tasks"];
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const tasks: BackgroundTaskReading[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (tasks.length >= MAX_BACKGROUND_TASKS) break;
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
    const fields = entry as Record<string, unknown>;
    const id = payloadString(fields, "id");
    if (id === null || id.length > MAX_BACKGROUND_TASK_ID_LENGTH || seen.has(id)) continue;
    const kind = payloadString(fields, "type");
    if (kind === null || !BACKGROUND_TASK_KINDS.includes(kind as BackgroundTaskKind)) continue;
    seen.add(id);
    tasks.push({
      id,
      kind: kind as BackgroundTaskKind,
      // Model-authored prose, bounded here by the same cleaner every other payload string takes
      // and neutralized again at the render site. `command` is not read: a shell task's own
      // description says what it is, and the command is the unbounded field.
      description: payloadString(fields, "description"),
      agentType: payloadString(fields, "agent_type"),
    });
  }
  return tasks;
}

/**
 * Longest absolute path accepted from a payload field (the transcript path and the working
 * directory). Well past the longest real transcript path observed on this machine (206 characters)
 * and past the classic Windows MAX_PATH, so a deep checkout still fits; what it bounds is storage,
 * not legitimate traffic.
 */
const MAX_TRANSCRIPT_PATH_LENGTH = 1024;

// C0 and DEL, the same class clean() strips; local because clean() also caps at MAX_FIELD_LENGTH,
// which is exactly what a path must not have done to it (see absoluteLocalPath).
const PATH_CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g;

/**
 * A value read as an absolute local path, under its own rules because it is an instruction to open
 * a file or a directory, not a display string. Control characters are stripped and the result
 * trimmed, as clean() does, but every other deviation is refused whole rather than normalized: a
 * path cut at a cap would never open and would leave only a rate-limited pass-failed line forever,
 * indistinguishable from a genuinely unreadable file, and a UNC path opened on Windows initiates an
 * outbound SMB connection carrying the operator's credentials, as a UNC directory would. Refused
 * means the reader returns null and the consumer never learns a path for that session, which is a
 * legible failure. Accepted shapes are exactly what the hooks send: an absolute local path,
 * drive-letter or POSIX.
 *
 * Exported because the registry snapshot's restore is a second hostile boundary for the same
 * values, and must refuse exactly what the wire refuses.
 */
export function absoluteLocalPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.replace(PATH_CONTROL_CHARACTERS, "").trim();
  if (path === "" || path.length > MAX_TRANSCRIPT_PATH_LENGTH) return null;
  // Any two leading separators, in either spelling or a mix of the two: Windows opens //host/share
  // and \\host\share alike, and \\?\ and \\.\ prefixed paths begin the same way. The shared pattern
  // rather than a local one, because this is the same share root the board's roster refuses and the
  // two must not drift.
  if (UNC_ROOT.test(path)) return null;
  if (!/^[A-Za-z]:[\\/]/.test(path) && !path.startsWith("/")) return null;
  return path;
}

/** One named payload field, read through `absoluteLocalPath`. */
function pathField(payload: Record<string, unknown>, name: string): string | null {
  return absoluteLocalPath(payload[name]);
}

/**
 * The payload's own `questions` array, untouched. Kept beside the bounded parse because an
 * answered hold passes it back verbatim inside `updatedInput`: Claude Code re-reads the whole tool
 * input from the hook response, so a rebuilt array would hand the tool an input the session never
 * wrote. Null whenever there is no array at all, in which case the bounded parse yields nothing
 * and no hold happens either.
 */
function rawQuestions(input: unknown): readonly unknown[] | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const questions = (input as Record<string, unknown>)["questions"];
  return Array.isArray(questions) ? questions : null;
}

export type IntakeFailure = { status: number; message: string };

export type ParsedIntake =
  | {
      intake: HookIntake;
      questions: readonly AskedQuestion[] | null;
      questionsInput: readonly unknown[] | null;
    }
  | { failure: IntakeFailure }
  | { unwatched: true };

/** The route's parse: the request's own headers, through the one parse below. */
export function parseIntake(request: IncomingMessage, body: string): ParsedIntake {
  return parseIntakeHeaders(requestHeaders(request), body);
}

/**
 * The one parse of a hook post into an intake, from wherever its headers came. The route hands it
 * the request's headers; the spooled announcement hands it the file's header lines with the token
 * from the relay pipe. Both produce the same `HookIntake` for the same announcement, which is what
 * keeps the spool from becoming a second route with its own reading of the headers.
 */
export function parseIntakeHeaders(headers: HeaderLookup, body: string): ParsedIntake {
  const event = headerFrom(headers, "x-channel-hook-event");
  if (event === null || !HOOK_EVENTS.includes(event as HookEvent)) {
    return { failure: { status: 400, message: "unknown or missing X-Channel-Hook-Event" } };
  }

  const processToken = headerFrom(headers, "x-channel-process-token");
  if (processToken === null) {
    // The installed hooks fire in every session on the machine, and a session started without the
    // launch wrapper carries no process token. That is unwatched traffic, not malformed traffic:
    // it is dropped rather than refused, because Claude Code surfaces a non-2xx hook response as a
    // visible error after every tool call inside that session.
    return { unwatched: true };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return { failure: { status: 400, message: "body is not valid JSON" } };
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { failure: { status: 400, message: "body is not a JSON object" } };
  }
  const fields = payload as Record<string, unknown>;

  const sessionId = payloadString(fields, "session_id");
  if (event === "SessionStart" && sessionId === null) {
    return { failure: { status: 400, message: "SessionStart payload has no session_id" } };
  }

  const toolName = payloadString(fields, "tool_name");

  return {
    // The bounded reading of a PreToolUse AskUserQuestion's tool_input, beside the intake rather
    // than inside it: the registry has no use for question content, and the tailer's own reader
    // (imported, never duplicated, so the two surfaces cannot drift) already guarantees that a
    // malformed input parses to an empty array rather than a throw or a guess. Null for every
    // other event and tool, which is what lets the handler tell "not a question post" from "a
    // question post that parsed to nothing"; both are silent, and only silence needs telling
    // apart from delivery.
    questions:
      event === "PreToolUse" && toolName === "AskUserQuestion"
        ? askedQuestions(fields["tool_input"])
        : null,
    // The verbatim companion to the bounded parse above, which the desk keeps on the held entry.
    // Two consumers read its content: the desk's answered resolution, and `askedQuestionsWide` in
    // tail.ts, which the question line in index.ts reads for an ask the thread cannot answer;
    // `answerableFromThread` reads only its shape, the entry count and each entry's option count.
    // Any reader that shows this array goes through the shared reading code, `readAskedEntries`,
    // which screens it as the bounded reader does.
    questionsInput:
      event === "PreToolUse" && toolName === "AskUserQuestion"
        ? rawQuestions(fields["tool_input"])
        : null,
    intake: {
      event: event as HookEvent,
      processToken,
      ...sessionIdentity(headers),
      sessionId,
      // Recorded verbatim rather than checked against the known trigger names, so a value Claude
      // Code adds later lands in the registry instead of being refused.
      source: payloadString(fields, "source"),
      toolName,
      // One bounded field of tool_input is kept, for the card's `Last tool:` line; the rest of it,
      // and the whole of tool_response, are dropped as unbounded and of no use to any surface the
      // broker renders.
      toolInput: toolInputPreview(fields),
      // Through its own reader rather than payloadString: a path is opened, not displayed, so a
      // malformed one is refused whole instead of normalized into a different path (see
      // absoluteLocalPath). It is used only as an argument to a read: the tailer holds it in
      // memory and nothing persists or publishes it.
      transcriptPath: pathField(fields, "transcript_path"),
      // The session's launch directory, through the same reader and for the same reason: it is an
      // instruction to open a directory. Only a SessionStart's value is kept by the registry.
      workdir: pathField(fields, "cwd"),
      // Read from `Stop` alone, because that is the event whose payload carries the table. Every
      // other event says nothing about the roster and leaves it exactly as the last turn reported
      // it, which is what null means here.
      backgroundTasks: event === "Stop" ? backgroundTasks(fields) : null,
      // Presence only: the registry needs to know which of the session and its subagent spoke,
      // never who the subagent is.
      fromSubagent: fromSubagent(fields),
    },
  };
}

/**
 * Applies an intake to the registry and, where the registry declined it, writes the one refusal
 * line that names why. The route and the spooled announcement's take-in both decide here, so
 * which outcome logs which line is one reading rather than two copies that could drift, and the
 * one-route rule docs/security-model.md states holds for the spool because this is the route's
 * own decision applied to it. The record on acceptance, null on every refusal; the caller answers
 * the request, or deletes the file, on that alone.
 *
 * Each refusal carries its own reason string, which is its own bucket in the rate limiter, so a
 * run of the ordinary drops cannot be what turns a rarer line into a suppressed count. The process
 * token is logged on no path: it is the key a hook post is authenticated by, and a refused takeover
 * is exactly the traffic a stolen one produces.
 *
 * `late` is the route's alone, and the spool's take-in passes none. With it, a post the registry
 * credited to no session is put to the late registration test before the drop line is written, and
 * is then applied again the ordinary way, so a post whose session was just registered, from its
 * spool or from the post itself, is credited to that record like any other.
 */
export function applyIntake(
  registry: Registry,
  intake: HookIntake,
  refusals: RefusalLog,
  late?: LateContext,
): SessionRecord | null {
  const record = registry.apply(intake);
  if (record !== null) return record;
  if (registry.impostorStart(intake)) {
    // A SessionStart carrying a session ID another process token still holds: the takeover
    // docs/security-model.md names, refused by the registry rather than merged. The session named
    // is the one the post tried to claim, which is a record the broker already holds and
    // publishes.
    refusals.warn(
      "SessionStart naming a session another process token holds",
      `session=${intake.sessionId ?? "none"} name=${intake.sessionName ?? "none"} ` +
        "(the takeover is refused; the session stays with the token that announced it)",
    );
    return null;
  }
  if (registry.subprocessStart(intake)) {
    // A `claude` running as a subprocess of a wrapped session: it inherits CHANNEL_PROCESS_TOKEN
    // and announces a session of its own under it, and the registry declines to register it so
    // the parent keeps the token. Expected traffic rather than a fault, and it gets its own line
    // because the drop below names two causes that are both untrue of it, which would read as a
    // session mysteriously failing to register. The session named is unregistered and appears on
    // no other surface, which is why it is logged: it is the only handle anything has on this
    // drop.
    refusals.warn(
      "SessionStart from a subprocess",
      `session=${intake.sessionId ?? "none"} not registered; the session already ` +
        "holding this process token keeps it and goes on being mirrored",
    );
    return null;
  }
  // A tool or stop event the registry credited to no session. Where its token is an unannounced
  // pipe's, this is the post a stranded session is registered from: the test below creates the
  // record, or takes the session's spool in, and the post is then applied as any post is. A
  // SessionStart never reaches here, since each of its refusals returned above.
  if (late !== undefined) {
    const stream = unannouncedPipe(registry, late, intake.processToken);
    if (stream !== null) {
      const tested = registerLate(registry, late, refusals, stream, {
        processToken: intake.processToken,
        start: intake.event === "SessionStart",
        sessionId: intake.sessionId,
        sessionName: intake.sessionName,
        transcriptPath: intake.transcriptPath,
        fromSubagent: intake.fromSubagent === true,
      });
      // Refused as naming a session another token holds: its own line is written, and the drop
      // line below would only bury it under the commonest reason in the log.
      if (tested === "refused") return null;
      const credited = registry.apply(intake);
      if (credited !== null) return credited;
    }
  }
  // A tool or stop event from a process token with no session and no attached relay to register
  // one from, or one whose session ID and process token disagree (registry.route's session
  // keying). Accepted off the wire and dropped, so a replayed or misrouted post cannot conjure or
  // corrupt a session. Two very different things land here: a forged or replayed post, and the
  // ordinary tool and turn traffic of a subprocess whose SessionStart was declined above, which
  // names a session no record holds for as long as that subprocess runs. So the line reports the
  // cause and calls what it caught neither.
  refusals.warn(
    "hook dropped",
    `event=${intake.event} session=${intake.sessionId ?? "none"} ` +
      `name=${intake.sessionName ?? "none"} (no session holds this process token, or ` +
      "the session id and process token disagree)",
  );
  return null;
}

/** The two seams a credited post teaches its transcript path to, as `HandlerOptions` names them. */
export type TranscriptSeams = {
  tail?: { learn: (sessionId: string, path: string) => void };
  status?: { learn: (sessionId: string, path: string) => void };
};

/**
 * Teaches the tailer and the status reader where a credited session's transcript lives. The route
 * calls it after every post the registry credited, and the spooled announcement's take-in after an
 * accepted spool, so a session registered from its spool is tailed and status-read as one
 * registered live is.
 *
 * Called only with a record the registry credited: an unwatched, forged, or unroutable post must
 * not aim the tailer at a file of its choosing under a session it does not hold. Every credited
 * event carries the path, so a broker restarted mid-session re-learns it from the very next hook
 * post. The status reader learns on the same credited-post bar, and on its own seam, so a host with
 * no tailer still reads harness error lines, failed turns and pickups.
 */
export function learnTranscript(seams: TranscriptSeams, sessionId: string, transcriptPath: string | null): void {
  if (transcriptPath === null) return;
  seams.tail?.learn(sessionId, transcriptPath);
  seams.status?.learn(sessionId, transcriptPath);
}

/**
 * The relay hub's two answers a late registration is decided on, as `RelayHub` names them: what
 * the stream attached under a token said of its session, and the spooled announcement's take-in.
 */
export type LateRegistration = {
  identity: (processToken: string) => StreamIdentity | null;
  takeIn: (processToken: string) => void;
};

/** A late registration's inputs with the handler's own logger and learn seams beside them. */
export type LateContext = LateRegistration & { log?: Logger; seams: TranscriptSeams };

/**
 * What a post says that a late registration reads, whichever route it arrived on. `/hook` fills it
 * from the parsed intake and `/mirror` from the three body fields it reads for this alone.
 */
type LatePostFields = {
  processToken: string;
  /** True for a SessionStart, which keeps its own path and never registers late. */
  start: boolean;
  sessionId: string | null;
  sessionName: string | null;
  transcriptPath: string | null;
  fromSubagent: boolean;
};

/**
 * The first two conditions of the late registration docs/security-model.md states, which need
 * nothing of the post but its token, so the mirror route decides on them whether a body is read at
 * all. The stream's identity where both hold, and null otherwise.
 *
 *   1. A relay stream is attached under the token. The pipe is the broker's proof that a live
 *      session holds the token, and without it a post is a stray, replayed or forged one.
 *   2. The token holds no record at all, an ended one included. Read before any file is touched, so
 *      a token that holds a record costs this lookup and nothing more.
 */
function unannouncedPipe(
  registry: Registry,
  late: LateRegistration,
  processToken: string,
): StreamIdentity | null {
  const stream = late.identity(processToken);
  if (stream === null) return null;
  if (registry.list().some((record) => record.processToken === processToken)) return null;
  return stream;
}

/**
 * The rest of the late registration test, for a post under a token `unannouncedPipe` answered for.
 * In order, and the first that fails ends it:
 *
 *   3. The post is not a SessionStart, names a session, and is not a subagent's. A SessionStart
 *      keeps its own path. A subagent speaks for itself, and the session's own next post follows
 *      within the turn.
 *   4. The spooled announcement's take-in runs, and the token still holds no record after it. A
 *      spool is the hook's real announcement and carries the launch directory, so it is preferred.
 *   5. No record that is not ended holds the session id under another token, which the registry
 *      decides and which is refused with a line of its own.
 *
 * `refused` is condition 5 alone, so the caller writes no drop line over it. `tested` is every
 * other outcome, a registration included: the caller applies the post the ordinary way and finds
 * whatever record now holds the token. The line a registration writes carries the session id the
 * route logs for any post, and neither the token nor any other part of a body.
 */
function registerLate(
  registry: Registry,
  late: LateContext,
  refusals: RefusalLog,
  stream: StreamIdentity,
  post: LatePostFields,
): "refused" | "tested" {
  if (post.start || post.sessionId === null || post.fromSubagent) return "tested";
  late.takeIn(post.processToken);
  if (registry.current(post.processToken) !== null) return "tested";
  const sessionName = post.sessionName ?? stream.sessionName;
  const outcome = registry.registerLate({
    processToken: post.processToken,
    sessionId: post.sessionId,
    sessionName,
    lineage: stream.lineage,
    // A hook post's `cwd` is wherever a tool call moved the shell, so it names no launch directory.
    workdir: null,
  });
  if ("refused" in outcome) {
    if (outcome.refused !== "impostor") return "tested";
    refusals.warn(
      "late registration naming a session another process token holds",
      `session=${post.sessionId} name=${sessionName ?? "none"} ` +
        "(refused; the session stays with the token that announced it)",
    );
    return "refused";
  }
  learnTranscript(late.seams, outcome.record.sessionId, post.transcriptPath);
  late.log?.info(
    `relay: session ${outcome.record.sessionId} registered from a hook post, since its SessionStart ` +
      "never reached the broker; it holds no launch directory, so a reply cannot attach a file " +
      "until the session restarts",
  );
  return "tested";
}

/**
 * What the broker answers the relay's announcement with. `registered` is a record created from it,
 * `filled` a record given its launch directory, `held` an announcement that changed nothing because
 * the token's records stand as they are, and `refused` one naming a session another token holds.
 */
export type AnnounceAnswer = "registered" | "filled" | "held" | "refused";

/** An announcement's answer, or the mark that its body named no usable session. */
export type AnnounceResult = AnnounceAnswer | "no-session-id";

/**
 * Decides the relay's announcement, `POST /relay/announce`: the session id and the launch folder
 * a relay read from its starter's variables, `CHANNEL_SESSION_ID` and `CHANNEL_SESSION_CWD`, or,
 * where its starter set no `CHANNEL_SESSION_ID`, from Claude Code's session file, sent under the
 * reply key, so the caller has already established that the request came from the process holding
 * the stream. It is the second source of the late registration docs/security-model.md states,
 * beside a hook post, and the one that registers a session which posts nothing.
 *
 * The two fields are read here, through the readers the hook route reads a `session_id` and a
 * SessionStart's `cwd` with, so an announced id is cleaned and bounded as a posted one is, and an
 * announced folder that is over length, not absolute or a UNC path is no folder at all. A body
 * naming no usable session is marked and changes nothing. Otherwise the first case that matches
 * gives the answer:
 *
 *   1. The token holds a current record. Where that record names the announced session and holds
 *      no launch directory, and the announcement carries a usable one, the record takes it:
 *      `filled`. In every other case `held`, so no session id and no directory a record holds is
 *      ever replaced.
 *   2. The token holds only ended records: `held`. A session the broker ended stays ended.
 *   3. The token holds no record. The stream's identity is read, and where the stream dropped after
 *      its key was checked there is none: `held`, with nothing created, since a record made now
 *      would be a live session with no pipe that nothing would end. Then the spooled
 *      announcement's take-in runs, as it does ahead of a hook post's late registration, since a
 *      spool is the hook's real announcement. Where a record now holds the token: `held`.
 *   4. The registry registers the session late, under the name and lineage the stream gave when it
 *      attached, never under anything the announcement carries. Its impostor refusal, a session id a
 *      record that is not ended holds under another token, is `refused`, with a line of its own
 *      and nothing created. Its other refusal cannot follow the cases above, and is `held`.
 *
 * No transcript path is learned: neither source holds one, and a session that has one teaches it
 * on its next hook post. Each line written carries the session id, and the refusal's the stream's
 * name. None carries the token, the lineage or the folder.
 */
export function announceSession(
  registry: Registry,
  late: LateRegistration,
  log: Logger | undefined,
  refusals: RefusalLog,
  processToken: string,
  fields: Record<string, unknown>,
): AnnounceResult {
  const sessionId = payloadString(fields, "sessionId");
  if (sessionId === null) return "no-session-id";
  const workdir = pathField(fields, "cwd");

  if (registry.current(processToken) !== null) {
    if (workdir === null || !registry.fillWorkdir(processToken, sessionId, workdir)) return "held";
    log?.info(`relay: session ${sessionId} took its launch directory from its relay's announcement`);
    return "filled";
  }
  if (registry.list().some((record) => record.processToken === processToken)) return "held";

  const stream = late.identity(processToken);
  if (stream === null) return "held";
  late.takeIn(processToken);
  if (registry.current(processToken) !== null) return "held";

  const outcome = registry.registerLate({
    processToken,
    sessionId,
    sessionName: stream.sessionName,
    lineage: stream.lineage,
    workdir,
  });
  if ("refused" in outcome) {
    if (outcome.refused !== "impostor") return "held";
    refusals.warn(
      "relay announcement naming a session another process token holds",
      `session=${sessionId} name=${stream.sessionName ?? "none"} ` +
        "(refused; the session stays with the token that announced it)",
    );
    return "refused";
  }
  log?.info(
    `relay: session ${outcome.record.sessionId} registered from its relay's announcement, since no ` +
      "SessionStart and no hook post registered it" +
      (outcome.record.workdir === null
        ? "; it holds no launch directory, so a reply cannot attach a file until the session restarts"
        : ""),
  );
  return "registered";
}

function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(text),
  });
  response.end(text);
}

/**
 * How far past a route's ceiling the drain keeps consuming before the connection is destroyed.
 * The drain exists so an honestly-oversized post still gets its quiet 2xx, but an unbounded drain
 * would let a local process stream an endless chunked body and hold the connection and this loop
 * forever. Past this multiple the sender is not an installed hook, and it loses the quiet answer
 * along with the socket.
 */
const DRAIN_LIMIT_FACTOR = 4;

/**
 * Reads a body up to the calling route's ceiling. Past the ceiling, what was buffered is released
 * and the rest of the stream is consumed and discarded, so an oversized post costs at most the
 * ceiling in memory while still leaving the connection drained and usable under keep-alive; past
 * the drain limit the connection is destroyed instead. Only the byte count comes back on the
 * over-ceiling paths: the caller logs the count, never the text.
 *
 * The hook intake's two routes, the relay's post routes, the quote lookup and the local door's post
 * routes read through this one function. Their ceilings differ, and nothing else about the read does.
 * For the hook routes the drain keeps the quiet answer: a post over either ceiling is a post from an
 * installed hook that fires in every session on the machine, and refusing one puts a visible error
 * inside that session at the end of exactly its longest turns. For the others the drain is what keeps
 * a 413 readable. The drain limit bounds what an oversized body read here costs. A body a route
 * refuses on its declared length never reaches this function, so that limit does not bound it.
 */
export async function readCappedBody(
  request: IncomingMessage,
  maxBytes: number,
): Promise<{ body: string } | { droppedBytes: number; destroyed: boolean }> {
  const chunks: Buffer[] = [];
  let size = 0;
  let over = false;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > maxBytes) {
      if (!over) {
        over = true;
        chunks.length = 0;
      }
      if (size > maxBytes * DRAIN_LIMIT_FACTOR) {
        request.destroy();
        return { droppedBytes: size, destroyed: true };
      }
      continue;
    }
    chunks.push(buffer);
  }
  if (over) return { droppedBytes: size, destroyed: false };
  return { body: Buffer.concat(chunks).toString("utf8") };
}

/**
 * Reads a mirror-route body far enough to learn the `session_id` it names, for pickup credit
 * alone: nothing else in the payload is read here. Used on the two mirror paths that would
 * otherwise credit a stage reaction on the process token alone, which every process a wrapped
 * session spawns inherits: a subprocess of an older turn could then advance a message the current
 * turn never picked up. `sessionId` is null on anything that is not a usable session id: an
 * over-cap body, a parse failure, a non-object payload, or a payload naming none, all fail closed
 * the same way this route's own body reader does. Nothing here is logged; a parse failure embeds
 * source text the way JSON.parse's own message does elsewhere on this route. `destroyed` mirrors
 * `readCappedBody`'s own drain-cut signal: the connection is already gone, so a caller must not
 * write a response to it either.
 */
async function creditedSessionId(
  request: IncomingMessage,
  maxBytes: number,
): Promise<{ sessionId: string | null; destroyed: boolean }> {
  return creditedIn(await readCappedBody(request, maxBytes));
}

/** What `readCappedBody` came to: the body, or the count of a body past the ceiling. */
type CappedRead = Awaited<ReturnType<typeof readCappedBody>>;

/**
 * The payload object a mirror body read holds, and null on anything else: an over-cap body, a
 * parse failure, or JSON that is not an object. The parse error is discarded unread, since it can
 * quote the text that produced it.
 */
function payloadIn(read: CappedRead): Record<string, unknown> | null {
  if (!("body" in read)) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(read.body);
  } catch {
    return null;
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return null;
  return payload as Record<string, unknown>;
}

/** `creditedSessionId`'s answer from a body read already made, for a post read once for two uses. */
function creditedIn(read: CappedRead): { sessionId: string | null; destroyed: boolean } {
  const payload = payloadIn(read);
  return {
    sessionId: payload === null ? null : payloadString(payload, "session_id"),
    destroyed: !("body" in read) && read.destroyed,
  };
}

export type HandlerOptions = {
  registry: Registry;
  maxBodyBytes: number;
  /**
   * The spooled announcements (announce-spool.ts), told the token of every SessionStart this route
   * accepts, so a spool the hook left for a session that then announced itself live is dropped
   * unread rather than taken in behind it. Optional on the terms the logger is.
   */
  announceSpool?: { discard: (processToken: string) => void };
  /**
   * The relay hub, for the late registration: a session whose SessionStart never reached the
   * broker is registered from the first tool, stop or prompt post under its token, once its relay
   * has attached. Optional on the terms the logger is: with none wired no post but a SessionStart
   * creates a record, and a mirror post under a token no session holds is dropped unread. The
   * relay's announcement is the late registration's other source. It arrives on the relay's own
   * route and is decided by `announceSession`, which is handed the hub by its own caller, so it
   * registers a session whether or not this option is wired.
   */
  lateRegistration?: LateRegistration;
  /**
   * Where a refused, malformed, or silently-dropped hook post becomes visible. Optional so every
   * existing caller and test that does not pass one keeps working; a request is still served with
   * no logger at all, just with nothing written down about it.
   */
  log?: Logger;
  /** Drives the refusal-log rate limiter. Injected so a test can move the window without sleeping. */
  now?: () => number;
  /**
   * The transcript tailer's two seams. Optional because the tailer exists only while interim
   * mirroring is on: with no seam wired, no path is ever learned and no transcript is ever
   * opened, so "off" is the absence of the machinery rather than a check inside it.
   */
  tail?: {
    /** Teaches the tailer where a credited session's transcript lives. */
    learn: (sessionId: string, path: string) => void;
    /**
     * Reports a live session's mirror-on verdict. The tailer fails closed, so the affirmative
     * signal is load-bearing: without one, a learned path is never read.
     */
    allow: (sessionId: string) => void;
    /** Stops a session's transcript being read, on the session's own mirror-off switch. */
    suppress: (sessionId: string) => void;
    /**
     * Hands a credited PreToolUse AskUserQuestion's bounded questions to the tailer, which owns
     * the mirror-verdict gate, the delivery seam, and the dedupe digest the resolution-time
     * transcript yield consults. Required alongside the other three so a caller cannot wire the
     * seam and silently leave the emission-time alert unrouted. Reports whether a delivery was
     * dispatched, which the hold seam below reads.
     */
    question: (sessionId: string, questions: readonly AskedQuestion[]) => boolean;
  };
  /**
   * The question desk's hold seam. Optional for the reason the tailer seam is: with no desk wired,
   * every question post is answered immediately. A true return transfers ownership of the response
   * to the desk, and the handler must not write to it again on any path; false means the desk
   * refused and the handler answers it with the hand-back, `questionHandBack`, where the session
   * and the host both mirror.
   * The last argument carries the tailer's report of whether this post's alert was dispatched, so
   * the desk can hold a question that reached the operator and refuse one that reached nobody.
   */
  questionDesk?: {
    hold: (
      sessionId: string,
      questions: readonly AskedQuestion[],
      questionsInput: readonly unknown[],
      response: ServerResponse,
      dispatched: boolean,
    ) => boolean;
  };
  /**
   * The permission desk's clearing seam. Optional for the reason the tailer's is: with no desk
   * wired, a `Stop` is ordinary liveness and nothing else, which is what a broker with no Discord
   * configured has to do with one anyway.
   */
  permissions?: {
    /**
     * Reports that a session's own turn ended, which resolves every prompt it had open, with the
     * process token the `Stop` was credited to, whose relay is told so.
     */
    turnEnded: (sessionId: string, processToken: string, at: number) => void;
  };
  /**
   * The mirror route's knobs and its seam into the routing layer. Required rather than optional,
   * so a caller cannot wire the handler and silently leave the mirror unrouted: a mirror hook
   * posting into a route that drops everything looks identical to a session nobody typed in.
   */
  mirror: {
    /**
     * The host's mirror switch. Off, every mirror post is accepted, drained, and dropped; nothing is
     * delivered. The /hook route reads it too: only on a host whose mirror is on is a question post
     * the desk does not take handed back to be asked in words, since elsewhere those words would
     * reach no conversation anybody is shown.
     */
    enabled: boolean;
    /** The mirror route's own body ceiling. maxBodyBytes above keeps governing /hook alone. */
    maxBytes: number;
    /**
     * Hands one authenticated prompt or reply to the routing layer, with the session the payload
     * names (null when it names none) so the router can drop a straggler from a replaced session.
     * The returned promise is observed only to contain a rejection; the response is already
     * written when it settles, so the hook never waits on Discord.
     */
    deliver: (
      processToken: string,
      kind: MirrorKind,
      text: string,
      sessionId: string | null,
    ) => Promise<unknown>;
  };
  /**
   * The receipt tracker's picked-up stage, told from the `UserPromptSubmit` mapping alone, never
   * `Stop`: that hook fires at the start of every turn, mirror-on or off, which is what makes it
   * the one signal that reaches a mirror-off session too. Optional for the reason every other
   * seam here is: with nothing wired, no stage reaction is ever painted.
   */
  receipts?: { pickedUp: (sessionId: string, at: number) => void };
  /**
   * The open turn's two edges, for the typing keeper alone, so the broker wires it only where
   * Discord is configured. `receipts` is wired there and in the local mode, where a tracker is
   * built too.
   *
   * `opened` is told from the same credited `UserPromptSubmit` post as `receipts.pickedUp`, at the
   * same three call sites and under the same evidence gate. The credited-session-id read runs
   * whenever either seam is present, and each one wired is called.
   *
   * `closed` is told from a credited `Stop` whose payload names the very session it was credited
   * to, the gate `permissions.turnEnded` is called under, after the registry has already closed the
   * turn. It lets the keeper stop that thread's indicator at once instead of at the next refresh.
   */
  turns?: { opened: (sessionId: string) => void; closed: (sessionId: string) => void };
  /**
   * The status reader's one seam: where a credited session's transcript lives, taught from the same
   * credited post and under the same gate as `tail.learn`, and independent of it. The reader runs
   * for every session whose path it has been taught, mirror-on or mirror-off, and whether or not the
   * tailer exists on this host, so it needs its own seam rather than riding the tailer's. Optional
   * for the reason the `turns` seam is: the broker wires it only where Discord is configured.
   */
  status?: { learn: (sessionId: string, path: string) => void };
};

/**
 * What `GET /sessions` publishes. The process token is withheld: it is the join key a hook post is
 * authenticated by, so anything that can read one can forge session traffic. The goal is withheld
 * too: it is operator prose off the transcript, held for the card and for the local door's status
 * read, which sits behind the door key at operator standing, and a debugging route that anything on
 * this machine can read is neither. The open-turn stamp is withheld the same way: it is held for
 * the typing keeper alone, and no consumer of this route reads it. The
 * harness notice is withheld too: it is held for the card alone. The working directory is withheld
 * as well: it is an instruction to open a directory, held for the broker's own reads. The launch
 * instant is withheld: it is held for the web kit card, and no consumer of this route reads it. The
 * title, unlike the goal, is published on purpose: it is session identity of the same class as
 * `name`, which this route already publishes, not operator prose held for the card and the door.
 */
export type PublicSessionRecord = Omit<
  SessionRecord,
  "processToken" | "goal" | "turnActiveAt" | "harnessNotice" | "workdir" | "launchedAt"
>;

export function redact(record: SessionRecord): PublicSessionRecord {
  // Field by field rather than by deleting from a copy, so a field added to SessionRecord has to
  // be published deliberately instead of arriving here on its own.
  return {
    sessionId: record.sessionId,
    name: record.name,
    lineage: record.lineage,
    host: record.host,
    source: record.source,
    state: record.state,
    lastTool: record.lastTool,
    lastToolInput: record.lastToolInput,
    toolCount: record.toolCount,
    turnCount: record.turnCount,
    startedAt: record.startedAt,
    lastHookAt: record.lastHookAt,
    // When a person or live work last drove the session, which is session state of the same class
    // as the hook stamp above and carries no conversation content.
    lastEngagementAt: record.lastEngagementAt,
    lastRelayAt: record.lastRelayAt,
    endedAt: record.endedAt,
    // The model the session opened with, the one running now, the context size, and the downgrade
    // record behind a change: session state of the same class as the tool fields above, carrying no
    // conversation content, published on the same loopback-only route.
    openingModel: record.openingModel,
    model: record.model,
    contextTokens: record.contextTokens,
    // The nested record is rebuilt field by field for the reason the flat fields are: published
    // by reference, any field ModelFallback later grows would reach the wire on its own, and this
    // route publishes only what is named here.
    downgrade:
      record.downgrade === null
        ? null
        : {
            cause: record.downgrade.cause,
            originalModel: record.downgrade.originalModel,
            fallbackModel: record.downgrade.fallbackModel,
            category: record.downgrade.category,
            choice: record.downgrade.choice,
          },
    // The roster, rebuilt entry by entry for the reason the downgrade record is: published by
    // reference, any field a task later grows would reach the wire on its own. What it carries is
    // the same class as `lastToolInput` above, a bounded preview of what the session is working on,
    // on the same loopback-only route.
    backgroundTasks: record.backgroundTasks.map((task) => ({
      id: task.id,
      kind: task.kind,
      description: task.description,
      agentType: task.agentType,
      since: task.since,
    })),
    // Published, unlike the goal: session identity of the same class as `name` above, not operator
    // prose held for the card and the door's status read.
    title: record.title,
  };
}

export function createHandler(
  options: HandlerOptions,
): (request: IncomingMessage, response: ServerResponse) => void {
  const now = options.now ?? Date.now;
  const refusals = createRefusalLog(options.log, now);
  const late: LateContext | undefined =
    options.lateRegistration === undefined
      ? undefined
      : {
          identity: options.lateRegistration.identity,
          takeIn: options.lateRegistration.takeIn,
          log: options.log,
          seams: options,
        };

  /**
   * The late registration test for a mirror post whose token holds no current record. Null where
   * the token is not an unannounced pipe's holding no record at all, and then the body is
   * untouched, so a forged, replayed or subprocess post stays unread as it always was. Otherwise
   * the body is read once, under the mirror route's own cap, and three fields are taken from it for
   * the test alone: `session_id`, `transcript_path`, and whether an `agent_id` is present. The
   * read is handed back for the caller to go on with, since a body is read once. Nothing is logged
   * of a body that does not parse.
   *
   * The first two conditions are asked again once the read ends, since the read awaits the client.
   * A pipe that closed during it leaves a token no relay holds, and its detach opened no grace
   * window, since the token held no record then. A record created now would be a live session with
   * no pipe that nothing would end. So the post registers nothing and goes on with its read, as
   * any post under such a token does.
   */
  async function mirrorLate(
    request: IncomingMessage,
    processToken: string,
  ): Promise<{ read: CappedRead; refused: boolean } | null> {
    if (late === undefined) return null;
    if (unannouncedPipe(options.registry, late, processToken) === null) return null;
    const read = await readCappedBody(request, options.mirror.maxBytes);
    const stream = unannouncedPipe(options.registry, late, processToken);
    if (stream === null) return { read, refused: false };
    const payload = payloadIn(read);
    if (payload === null) return { read, refused: false };
    const tested = registerLate(options.registry, late, refusals, stream, {
      processToken,
      // The mirror's vocabulary holds no SessionStart.
      start: false,
      sessionId: payloadString(payload, "session_id"),
      sessionName: sessionIdentity(requestHeaders(request)).sessionName,
      transcriptPath: pathField(payload, "transcript_path"),
      fromSubagent: fromSubagent(payload),
    });
    return { read, refused: tested === "refused" };
  }

  // The content-bearing intake. This function is the one place broker code holds mirror content,
  // and the invariant every branch of it upholds is that the content never appears in the broker
  // log at any level: not in a refusal line, not in an error path, not truncated, not as a byte
  // preview. Every log call here carries a static message or a byte count, and every caught error
  // object is discarded unread, because a thrown error can quote the text that produced it.
  async function handleMirror(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // An event outside the mirror's own vocabulary is refused with the same 400 the /hook route
    // gives the same class of malformed post. The installed mirror hooks carry one of these two
    // values as a static header, so whatever sent this is not a hook and the 400 cannot surface
    // as an in-session error. The logged detail is static; nothing captured from the wire rides
    // in it.
    //
    // Object.hasOwn, never a bare index: MIRROR_EVENTS is a plain object, and a bare lookup
    // answers prototype keys, so a header naming "constructor" or "__proto__" would skip this 400
    // and run the authenticated path with an undefined mapping.
    const event = header(request, "x-channel-hook-event");
    const mapping =
      event !== null && Object.hasOwn(MIRROR_EVENTS, event) ? MIRROR_EVENTS[event] : undefined;
    if (mapping === undefined) {
      request.resume();
      refusals.warn("mirror event rejected", "unknown or missing X-Channel-Hook-Event");
      send(response, 400, { error: "unknown or missing X-Channel-Hook-Event" });
      return;
    }

    // Off means accepted, drained, and dropped: the hooks are installed machine-wide and keep
    // posting whether or not the operator wants content mirrored, so the off switch has to be
    // quiet at the socket rather than refusing anything.
    //
    // A broker-wide-off host still owes pickup: with the mirror off, this route never reaches the
    // /hook UserPromptSubmit-firing logic either (there is none; pickup lives here), so without
    // this a message on such a host never advances past 📨 at all. Read only when a receipts or
    // turns seam is wired and this is the turn-opening event, and credit only when the payload
    // names the very session the token holds, the same evidence bar the mirror-on path below uses.
    // No log lines on this path: it is deliberately quiet at the socket, on or off.
    //
    // The one other read on this half is the late registration's, which depends on neither seam and
    // on neither event: a post of either kind under an unannounced pipe's token has three fields
    // read from its body, so a session whose SessionStart was lost is registered on a host that
    // mirrors nothing. A post with no token, and one under a token that holds a record or no
    // attached relay, is still drained unread. The one line this half can write is that test's own:
    // its registration, or its refusal of a session another token holds.
    if (!options.mirror.enabled) {
      const processToken = header(request, "x-channel-process-token");
      let holder = processToken !== null ? options.registry.current(processToken) : null;
      const early =
        processToken !== null && holder === null ? await mirrorLate(request, processToken) : null;
      if (processToken !== null && early !== null) {
        // The connection is already gone: there is no response to write.
        if (!("body" in early.read) && early.read.destroyed) return;
        holder = options.registry.current(processToken);
      }
      if (
        holder !== null &&
        mapping.kind === "prompt" &&
        (options.receipts !== undefined || options.turns !== undefined)
      ) {
        const credited =
          early !== null ? creditedIn(early.read) : await creditedSessionId(request, options.mirror.maxBytes);
        // The connection is already gone: there is no response to write, mirroring the
        // mirror-on path's own drain-cut handling below.
        if (credited.destroyed) return;
        if (credited.sessionId !== null && credited.sessionId === holder.sessionId) {
          options.receipts?.pickedUp(holder.sessionId, now());
          options.turns?.opened(holder.sessionId);
        }
      } else if (early === null) {
        request.resume();
      }
      send(response, 202, { ignored: true });
      return;
    }

    // The token header is checked before any of the body is read. An unwrapped session on this
    // machine posts its full prompt and reply here on every turn, and that content must transit
    // the socket and be discarded unread, never assembled into a string in broker memory. Nothing
    // is logged: tokenless mirror traffic is the steady state of every unwrapped session, not a
    // fault, and a per-prompt log line would say nothing but that someone is using the machine.
    const processToken = header(request, "x-channel-process-token");
    if (processToken === null) {
      request.resume();
      send(response, 202, { ignored: true });
      return;
    }

    // A token no live session holds. Where it is an unannounced pipe's, this is the post a stranded
    // session is registered from, ahead of the per-session switch below, so a session running
    // with its own mirror off registers from its prompt too: the late registration test reads the
    // body for its three fields, and the post then goes on as any post under the record it found.
    // Every other such post is decided before the body is read. It is accepted off the wire and
    // dropped, exactly as /hook drops the same traffic, so a replayed or forged post learns
    // nothing from the response. The process token itself is never logged; it is the forgery key,
    // and this is exactly the traffic a forged one would produce.
    let holder = options.registry.current(processToken);
    const early = holder === null ? await mirrorLate(request, processToken) : null;
    if (early !== null) holder = options.registry.current(processToken);
    if (holder === null) {
      if (early === null) request.resume();
      // A body cut off at the drain limit left no connection to answer, and its line names that.
      if (early !== null && "droppedBytes" in early.read && early.read.destroyed) {
        refusals.warn(
          "mirror drain cut off",
          `${early.read.droppedBytes} bytes in; the connection was destroyed`,
        );
        return;
      }
      // A post refused as naming a session another token holds wrote its own line.
      if (early?.refused !== true) {
        refusals.warn("mirror post dropped", "no live session holds this process token");
      }
      send(response, 202, { ignored: true });
      return;
    }

    // The per-session escape: wrapper/Enter-ClaudeSession.ps1's -NoMirror sets
    // CHANNEL_SESSION_MIRROR in the launched session's own environment, and the mirror hooks
    // forward it as this header. Checked here, after the token has identified a live session,
    // rather than alongside the anonymous checks above: it is a property of a known session, not
    // of an arbitrary request, and checking it earlier would let an off header on a forged or
    // unrecognized token take the same quiet 202 path as a legitimate suppression, swallowing the
    // "no live session holds this process token" line above, which is the only record of that
    // traffic.
    //
    // The off vocabulary is FLAG_FALSE, imported from broker/config.ts rather than re-listed here,
    // so the header and the config knob read one shared spelling of "off" rather than two that
    // could drift. The read is deliberately permissive where the config knob's strictFlag is not:
    // CHANNEL_MIRROR the env var refuses an unrecognized spelling at broker startup, where a thrown
    // error is the operator's to see and fix before anything runs. This header arrives per request
    // from a session's own environment, and the only way to refuse a request is a non-2xx response,
    // which Claude Code surfaces as a visible error inside that session on every prompt and every
    // turn end. So an absent header (every session that never set CHANNEL_SESSION_MIRROR, the
    // overwhelming majority) and an unrecognized spelling both fall through to mirroring normally;
    // only a value in FLAG_FALSE turns this one post off.
    const sessionMirror = header(request, "x-channel-mirror");
    if (sessionMirror !== null && FLAG_FALSE.includes(sessionMirror.toLowerCase())) {
      // The same switch covers the transcript tailer: a session that opted out of having its
      // content mirrored must not have its mid-turn transcript text published either, and the
      // header only ever arrives on this route. UserPromptSubmit fires at the start of every
      // turn, so the suppression is recorded before that turn can produce any interim text.
      options.tail?.suppress(holder.sessionId);
      // Static and session-identifying only, never content and never the token: without this line,
      // a session the operator suppressed and a mirror that is silently broken both read as total
      // silence in the log, with no way to tell which is happening.
      refusals.warn("mirror post suppressed by session switch", `session=${holder.sessionId}`);
      // The one pickup signal a mirror-off session ever produces: this hook fires at the start of
      // every turn regardless of mirroring. Every process a wrapped session spawns inherits its
      // process token, so the token alone is not evidence this post is the current turn speaking;
      // the body is read, past the point above where every other branch of it drains unread,
      // and pickup is credited only when the payload names the very session the token holds, the
      // same bar the mirror-on path below uses. A body that fails to parse, or names no session,
      // credits nothing and logs nothing: a parse failure embeds source text.
      if (
        mapping.kind === "prompt" &&
        (options.receipts !== undefined || options.turns !== undefined)
      ) {
        // A post the late registration test already read is credited from that read.
        const credited =
          early !== null ? creditedIn(early.read) : await creditedSessionId(request, options.mirror.maxBytes);
        // The connection is already gone: there is no response to write, mirroring the
        // mirror-on path's own drain-cut handling below.
        if (credited.destroyed) return;
        if (credited.sessionId !== null && credited.sessionId === holder.sessionId) {
          options.receipts?.pickedUp(holder.sessionId, now());
          options.turns?.opened(holder.sessionId);
        }
      } else if (early === null) {
        request.resume();
      }
      send(response, 202, { ignored: true });
      return;
    }

    const read = early !== null ? early.read : await readCappedBody(request, options.mirror.maxBytes);
    if ("droppedBytes" in read) {
      if (read.destroyed) {
        // The connection is already gone, so there is no response to write; the log line is the
        // only witness. The count is logged; the text is not.
        refusals.warn(
          "mirror drain cut off",
          `${read.droppedBytes} bytes in; the connection was destroyed`,
        );
        return;
      }
      // Drained and dropped with a 202, never a 413: a 413 is a visible error inside the session
      // at the end of exactly the longest turns. Up to the ceiling was buffered and released; only
      // the excess was never buffered. The count is logged; the text is not.
      refusals.warn(
        "mirror post over the size cap",
        `${read.droppedBytes} bytes dropped unposted`,
      );
      send(response, 202, { ignored: true });
      return;
    }

    // Each refusal cause carries its own rate-limiter reason key: the limiter suppresses by
    // reason, so a shared key would let one cause's burst mask the other causes' first
    // occurrences for the length of the window.
    let payload: unknown;
    try {
      payload = JSON.parse(read.body);
    } catch {
      // The parse error is discarded, not logged or echoed: V8 embeds an excerpt of the source
      // text in its message, and here the source text is mirror content. The 400 matches /hook's
      // answer for the same malformation, which no installed hook produces.
      refusals.warn("mirror body not JSON", "the body does not parse; its text is not logged");
      send(response, 400, { error: "body is not valid JSON" });
      return;
    }
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      refusals.warn("mirror body not an object", "the body is JSON but not an object");
      send(response, 400, { error: "body is not a JSON object" });
      return;
    }
    const fields = payload as Record<string, unknown>;

    // The session the payload says it belongs to, forwarded so the router can drop a straggler
    // from a session that a /clear has since replaced under the same process token. An identity
    // field, so payloadString's cap is correct here.
    const sessionId = payloadString(fields, "session_id");

    // The affirmative half of the mirror verdict, and the tailer's whole permission to read. The
    // tailer fails closed, so a normal session is re-allowed at the first UserPromptSubmit of every
    // turn while a -NoMirror session, which only ever reaches the off branch above, is never read.
    //
    // The two halves are deliberately asymmetric about what evidence they need. Suppression is
    // recorded on the token alone, before the body is read, because failing closed on weak evidence
    // costs at most some narration. Permission requires the payload to name the very session the
    // token holds, which is the same straggler gate routing/outbound.ts applies before it posts:
    // every process a wrapped session spawns inherits the token, so a post that names another
    // session, or names none, is not this session speaking and is not its verdict to give.
    if (sessionId !== null && sessionId === holder.sessionId) options.tail?.allow(holder.sessionId);

    // The same pickup signal as the suppressed branch above, for a mirror-on session: this post is
    // still the `UserPromptSubmit` hook firing at the start of a turn, told once per post so a
    // turn opening while other messages sit queued behind it advances all of them together. Gated
    // on the same evidence bar as the allow call just above, and for the same reason: every process
    // a wrapped session spawns inherits the token, so a straggler naming another session, or none,
    // must not advance a message this turn never picked up.
    if (mapping.kind === "prompt" && sessionId !== null && sessionId === holder.sessionId) {
      options.receipts?.pickedUp(holder.sessionId, now());
      options.turns?.opened(holder.sessionId);
    }

    // Extracted raw rather than through payloadString: clean() caps at MAX_FIELD_LENGTH, and a
    // mirrored reply is exactly the string that must survive whole. Rendering safety belongs to
    // the posting side, which neutralizes the text at the Discord boundary. An absent or empty
    // field is a real case, not an error: a turn can end with an empty final message.
    const value = fields[mapping.field];
    const text = typeof value === "string" ? value.trim() : "";
    if (text === "") {
      send(response, 202, { ignored: true });
      return;
    }

    // Answered before delivery, so the session's hook never waits on Discord: the mirror hook's
    // timeout is small, and a slow post charged against it would surface inside the session on
    // every prompt. The body is byte-identical to every drop's answer, so the response carries no
    // token-validity oracle; what remains is the timing difference the token-before-body ordering
    // buys, and that trade is deliberate, because the ordering is what keeps an unwrapped
    // session's content out of broker memory. A delivery failure is the routing layer's to
    // report; the rejection observed here is recorded without its detail, which can quote the
    // text it failed to post.
    send(response, 202, { ignored: true });
    void options.mirror.deliver(processToken, mapping.kind, text, sessionId).catch(() => {
      refusals.warn("mirror delivery failed", "the error detail is withheld; it can carry content");
    });
  }

  return (request, response) => {
    // Both checks run before the body is read, so a refused request cannot reach the registry.
    if (!isLoopback(request.socket.remoteAddress)) {
      refusals.warn("non-loopback remote address", `remote=${capped(request.socket.remoteAddress ?? "none")}`);
      send(response, 403, { error: "loopback only" });
      return;
    }

    // Closes DNS rebinding, where the socket peer is loopback but the page that opened it is not.
    if (!isAllowedHost(request.headers.host)) {
      refusals.warn("unrecognized Host header", `host=${capped(String(request.headers.host ?? "none"))}`);
      send(response, 403, { error: "unrecognized host" });
      return;
    }

    // A second, quieter defense against a cross-site POST: X-Channel-Hook-Event is not a CORS
    // simple header, so a browser must preflight to send it, and this server answers no OPTIONS
    // request. Adding an OPTIONS handler, or moving the event name into the body, removes that
    // property silently. The Host check above is what this rests on; keep both.
    const route = (request.url ?? "/").split("?")[0];

    if (request.method === "GET" && route === "/sessions") {
      send(response, 200, { sessions: options.registry.list().map(redact) });
      return;
    }

    if (request.method === "POST" && route === "/mirror") {
      void handleMirror(request, response).catch(() => {
        // The error is discarded, never stringified into a log line: a throw out of the mirror
        // path can quote the body text that produced it. A rate-limited refusal line records that
        // it happened, and the 202 keeps even a broken mirror path invisible inside the session.
        refusals.warn("mirror intake failed", "the error detail is withheld; it can carry content");
        if (!response.headersSent) send(response, 202, { ignored: true });
      });
      return;
    }

    if (request.method !== "POST" || route !== "/hook") {
      send(response, 404, { error: "not found" });
      return;
    }

    void (async () => {
      // Read before the body is, because it is what a `Stop` orders the open permission prompts
      // against: a prompt raised while this post was still being read is not one this turn's end
      // can have resolved, and stamping the clear from after the read would take it with the rest.
      const arrivedAt = now();
      const read = await readCappedBody(request, options.maxBodyBytes);
      if ("droppedBytes" in read) {
        if (read.destroyed) {
          // The connection is already gone, so there is no response to write; the log line is the
          // only witness. The count is logged; the body is not.
          refusals.warn(
            "hook drain cut off",
            `${read.droppedBytes} bytes in; the connection was destroyed`,
          );
          return;
        }
        // Drained and dropped with a 202, never a 413. The Stop payload carries the turn's final
        // assistant message, so the longest turns are the ones that push a liveness post past this
        // ceiling, and a refusal there is a visible error inside the session at the end of exactly
        // those turns. What the drop costs is one tick of the status card, which the next hook post
        // supplies, and, when the drop was a Stop, the roster that only a Stop carries: the
        // previous table stands until the next turn end reports one, which is why the wiring
        // floors this route's ceiling at the mirror route's, where the same payload already fits.
        // The count is logged; the body is not, and nothing here has parsed it.
        refusals.warn(
          "hook post over the size cap",
          `${read.droppedBytes} bytes dropped unread`,
        );
        send(response, 202, { ignored: true });
        return;
      }

      const parsed = parseIntake(request, read.body);
      if ("unwatched" in parsed) {
        refusals.warn(
          "hook without a process token",
          "dropped; a session started without the launch wrapper is not watched",
        );
        send(response, 202, { ignored: true });
        return;
      }
      if ("failure" in parsed) {
        refusals.warn("hook rejected", parsed.failure.message);
        send(response, parsed.failure.status, { error: parsed.failure.message });
        return;
      }

      const record = applyIntake(options.registry, parsed.intake, refusals, late);
      if (record === null) {
        // Every refusal is answered with the same quiet 2xx: the line naming why is already
        // written, and a non-2xx would surface inside the session as a visible error.
        send(response, 202, { ignored: true });
        return;
      }
      // The session announced itself live, so a spool its hook left from an earlier failed
      // attempt under this token is stale: dropped unread, never taken in behind this one.
      if (parsed.intake.event === "SessionStart") options.announceSpool?.discard(parsed.intake.processToken);
      // A turn that ended is a session no longer parked on a permission prompt, so every request it
      // had open has been resolved, and Claude Code reports a prompt answered at its own console
      // nowhere else. Behind the same gate the question seam's allow is behind, a credited post
      // whose payload names the very session it was credited to: the token-only route credits an
      // event to whatever session holds the token, and clearing on that evidence would drop a live
      // session's open prompt on a straggler. A `Stop` that arrives without a session id therefore
      // clears nothing and leaves the entry for the ended-session sweep, which is the direction
      // this surface fails in.
      // The typing keeper's release rides the same gate, and the registry closes the turn on the
      // same bar, so a straggler's `Stop` credited on the token alone neither cuts the indicator
      // nor closes the turn the session is running now. Both also pass over a subagent's `Stop`,
      // which ends the subagent rather than the turn; releasing on it would only have the next
      // reconcile restart the indicator for the turn still open. The permission clear passes over
      // a subagent's `Stop` too: a session can be parked on a prompt while a background agent
      // finishes, and clearing on that would drop a prompt the operator has yet to answer.
      if (
        parsed.intake.event === "Stop" &&
        parsed.intake.sessionId === record.sessionId &&
        parsed.intake.fromSubagent !== true
      ) {
        options.permissions?.turnEnded(record.sessionId, parsed.intake.processToken, arrivedAt);
        options.turns?.closed(record.sessionId);
      }
      learnTranscript(options, record.sessionId, parsed.intake.transcriptPath);
      // The emission-time question alert, from a credited PreToolUse post alone. The question
      // hook carries the per-session mirror switch because its payload is conversation text, and
      // both halves of the header are read as /mirror reads the same header. The off half: a
      // value in the recognized off vocabulary suppresses, so a -NoMirror session's question
      // post arms nothing and disarms the tailer besides. The allow half: any other value, the
      // absent header included, is the session mirroring normally, recorded as the mirror-on
      // verdict under /mirror's own evidence bar, a payload naming the very session the post was
      // credited to. The allow half is load-bearing for the parked-session restart: /mirror's
      // verdict rides prompts and turn ends, a session sitting on an open picker produces
      // neither, so this post is the only thing that can re-arm a fresh tailer before the alert
      // it carries. The questions then go to the tailer's question seam, which owns the verdict
      // gate and the dedupe; a parse that yielded nothing hands over nothing, and the seam call
      // sits behind the same payload-names-the-credited-session gate as the allow: the CLI
      // retries a refused post for hours, a retry can outlive the session that emitted it, and
      // one credited by process token alone would otherwise post a predecessor session's
      // question into the thread of whatever session holds the token now. The suppress half
      // stays on token evidence alone, its parity with /mirror. The seam itself returns before
      // delivery, so the session's hook never waits on Discord; what may wait is the response,
      // which the question desk holds open when the post qualifies, so the answer can arrive
      // from the thread instead of the console picker. Every part of this that reads the tailer
      // runs only where one exists; the hand-back at its end runs on a host with none too.
      if (parsed.intake.event === "PreToolUse") {
        const sessionMirror = header(request, "x-channel-mirror");
        if (sessionMirror !== null && FLAG_FALSE.includes(sessionMirror.toLowerCase())) {
          options.tail?.suppress(record.sessionId);
        } else if (parsed.intake.sessionId !== null && parsed.intake.sessionId === record.sessionId) {
          if (options.tail !== undefined) {
            options.tail.allow(record.sessionId);
            if (parsed.questions !== null && parsed.questions.length > 0) {
              const dispatched = options.tail.question(record.sessionId, parsed.questions);
              // The hold, behind every gate the alert above is behind (mirror-on, credited,
              // payload names the credited session, parse yielded questions) plus the desk's own
              // acceptance. Seam order is load-bearing twice over. The seam call runs first so a
              // synchronous throw out of it reaches this function's catch while the response is
              // still the handler's to answer with a 500, never after the desk owns it. The hold
              // runs before this synchronous stretch yields so it is registered ahead of the
              // alert's delivery outcome, whose failure path releases the session's hold: the
              // delivery is asynchronous, so no release can run between these two calls, and a
              // window-dropped or unwritable alert releases a hold that exists rather than
              // missing one that does not. A true return ends this request here: the desk owns
              // the response from handoff onward, and the send below must never race its later
              // resolution.
              //
              // The seam's own report rides along, because the alert's gates are the tailer's:
              // a post whose alert the tailer dropped (an unseen or suppressed session, a
              // question already outstanding from an earlier post) has nothing to answer a new
              // hold, and the desk creates no entry for one. A retry of an ask still held is the
              // exception the desk makes for itself, and it needs no alert of its own.
              if (
                options.questionDesk !== undefined &&
                parsed.questionsInput !== null &&
                options.questionDesk.hold(
                  record.sessionId,
                  parsed.questions,
                  parsed.questionsInput,
                  response,
                  dispatched,
                )
              ) {
                return;
              }
            }
          }
          // The hand-back, for a watched session's question tool post the desk did not take: its
          // parse yielded no question, no desk is wired, no tailer exists because the interim
          // mirror is off, or the desk refused it. Nothing will answer that call later, and the
          // liveness answer below would draw the console's picker, a question nobody sees. Gated
          // on the host's mirror, since on a host that mirrors nothing the question asked in words
          // would reach no conversation anybody is shown, and on the parse's own tool-name test,
          // which reads the payload's `tool_name` rather than trusting the hook's matcher:
          // refusing another tool's call would break the session.
          if (options.mirror.enabled && parsed.questions !== null) {
            send(response, 200, questionHandBack());
            return;
          }
        }
      }
      send(response, 200, { sessionId: record.sessionId, state: record.state });
    })().catch((error: unknown) => {
      if (!response.headersSent) send(response, 500, { error: "intake failed" });
      console.error(`broker: intake error: ${String(error)}`);
    });
  };
}
