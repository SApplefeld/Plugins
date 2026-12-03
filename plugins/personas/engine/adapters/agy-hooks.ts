// agy-hooks.ts: the agy adapter's hook pipe, which answers the hooks agy runs
// through agy-hook.mjs, kept apart from the adapter's process code.
//
// The pipe. startHookPipe listens on a pipe of its own, made fresh at each
// call: on Windows `\\.\pipe\agentic-guards-<32 random hex digits>`, and
// elsewhere a socket file `gh-<8 hex>.sock` in the child folder. It takes many
// short connections at once. A connection sends two lines and reads one
// back. The first line is the persona tools pipe's token, read from the
// context's pipe.token when the line arrives, so a token
// closePipeConnection replaced admits nothing; it is compared in constant
// time, and a first line longer than the token, or one that differs, closes
// the connection with no answer and nothing counted or decided. The second
// line, at most LAUNCHER_LINE_MAX_CHARS bytes, is
// {"event": "PreToolUse" | "PostToolUse" | "PreInvocation", "input": <the
// hook's input>}; one past that bound closes the connection, and one that is
// no JSON or names another event is answered with a deny. A connection still
// open CONNECTION_MS after it opened is closed, and one whose client ends its
// side before its second line is being decided is ended.
//
// What each event does:
//   PreToolUse     agyCallToEngine maps the input. Its deny, or its own
//                  allow, is the answer. A call goes to the context's
//                  beginToolCall with a bound of HOOK_BOUND_MS, the folder
//                  the adapter protects and the directory the call named,
//                  and its deny or allow is the answer. An allowed call is
//                  kept under agyCallKey, oldest first where two share a key,
//                  with its finish, and is dropped when the host abandons it.
//                  An allow from beginToolCall is neither kept nor counted,
//                  and is logged as dropped, where the connection closed or
//                  its client ended its side while the call was decided, or
//                  endTurn ran in that time, since its agy has given up on
//                  the answer or is being ended; the answer is then a deny,
//                  where it can still be written, and the allow is abandoned
//                  at once, which frees the plugin's held handler. The module
//                  adds no allow of its own.
//   PostToolUse    the oldest kept call under the input's key, where there
//                  is one, is finished with agyResultToEngine's result, and
//                  the answer is {} in every case, since no PostToolUse reply
//                  field reaches agy's model.
//   PreInvocation  counted as one proof, and answered {} so the client exits
//                  once the count has risen.
// Every authenticated connection, of any event, raises a count of its own,
// which the adapter reads to tell a turn that reached the pipe from one that
// did not.
//
// The tool's two ends. Every PreToolUse answered allow, the mapping's own
// allow among them, adds one to the count of tools running. A PostToolUse
// takes one off, never below zero, where it finds a kept call or its input
// maps to the mapping's own allow, which keeps no call. The host abandoning a
// kept call takes one off, unless endTurn ran since it was counted. endTurn
// sets it to zero. The
// adapter's step timer reads the count and the time the first running tool
// was allowed, and onToolsChanged tells it the count moved.
//
// The log. Each decided PreToolUse and each PostToolUse writes one line to
// engine.log through the context's log: the event, agy's tool name quoted
// and cut to NAME_CHARS, its class in the tool table, the verdict, where a
// deny came from (shape, table, bound, protected or plugin), and the
// milliseconds. It holds no argument and no reason text.
//
// The registration compare. watchRegistration reads a file every
// REGISTRATION_CHECK_MS and calls its callback once, and stops, where the
// file cannot be read or its bytes differ from the ones it was given. This
// interval is the module's one timer.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, unlinkSync } from "node:fs";
import { createServer, type Server, type Socket } from "node:net";
import { join } from "node:path";
import type { AdapterContext, ToolCallAnswer } from "../adapter.ts";
import { LAUNCHER_LINE_MAX_CHARS } from "../stream.ts";
import { AGY_TOOLS, agyCallKey, agyCallToEngine, agyResultToEngine, type AgyEngineCall } from "./agy-tools.ts";

// How long the plugin's handler may take to pass a PreToolUse call on: under
// the 31,000 ms agy was measured to wait on a hook with no timeout field, by
// more than the client's own CLIENT_GRACE_MS past it.
export const HOOK_BOUND_MS = 20_000;
// agy-hook.mjs's GRACE_MS: how long past the bound the client waits.
export const CLIENT_GRACE_MS = 1_000;
// How long a connection may stay open; the client has given up by then.
const CONNECTION_MS = HOOK_BOUND_MS + CLIENT_GRACE_MS;
// How often the registration file is compared with what the adapter wrote.
export const REGISTRATION_CHECK_MS = 30_000;
export const HOOK_EVENTS = ["PreToolUse", "PostToolUse", "PreInvocation"] as const;
export type HookEvent = (typeof HOOK_EVENTS)[number];
// The persona tools server's name as agy gives it: the plugin folder and the
// server's key, `<folder>_<key>`.
export const TOOLS_SERVER_NAME = "agentic-personas_tools";
// The most characters of agy's tool name a log line holds.
const NAME_CHARS = 64;

// The hook pipe's name: a Windows named pipe, or elsewhere a socket file in
// the child folder, whose name is short since a socket path stops near 104
// bytes on macOS. The name is no secret; the token admits a connection.
export function hookPipeNameOf(childDir: string): string {
  return process.platform === "win32"
    ? `\\\\.\\pipe\\agentic-guards-${randomBytes(16).toString("hex")}`
    : join(childDir, `gh-${randomBytes(4).toString("hex")}.sock`);
}

// `name` as a hook command names it: with every backslash a forward slash,
// since agy drops each backslash in a command before cmd.exe runs it. Node's
// net.connect reaches a Windows pipe by either spelling.
export function forwardSlashed(name: string): string {
  return name.replace(/\\/g, "/");
}

export interface HookPipe {
  readonly name: string;
  // The authenticated PreInvocation connections, the proofs, and the
  // authenticated connections of any event, since the pipe started.
  counts(): { proofs: number; connections: number };
  // The tools allowed and not yet ended, and the time the first of them was
  // allowed; null while none runs.
  toolsRunning(): number;
  toolSince(): number | null;
  // Sets the count of tools running to zero, and drops every allow
  // beginToolCall has not yet given, as the header says.
  endTurn(): void;
  // Compares `file` with `bytes` every REGISTRATION_CHECK_MS, as the header
  // says; a second call replaces the first.
  watchRegistration(file: string, bytes: Buffer, onDiffer: () => void): void;
  // Closes the listener and every connection, and stops the compare; a
  // second call does nothing.
  close(): void;
}

export interface HookPipeOptions {
  // The folder no Write or Edit may reach.
  protect: string;
  // Called after the count of tools running moved.
  onToolsChanged: () => void;
}

type Kept = { call: AgyEngineCall; answer: Extract<ToolCallAnswer, { allow: true }> };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

// The tool name and class a log line names for a hook input.
function toolOf(input: unknown): { name: string; kind: string } {
  const toolCall = isRecord(input) && isRecord(input.toolCall) ? input.toolCall : null;
  const name = toolCall !== null && typeof toolCall.name === "string" ? toolCall.name : "";
  const row = Object.hasOwn(AGY_TOOLS, name) ? AGY_TOOLS[name] : undefined;
  return { name: JSON.stringify(name.slice(0, NAME_CHARS)), kind: row?.class ?? "unknown" };
}

// How the module maps a hook input: on pwsh, with the persona tools server.
const MAPPING = { shell: "pwsh", server: TOOLS_SERVER_NAME } as const;

const DENY_LINE = (reason: string) => JSON.stringify({ decision: "deny", reason });
const ALLOW_LINE = JSON.stringify({ decision: "allow" });
const EMPTY_LINE = "{}";

export async function startHookPipe(ctx: Pick<AdapterContext, "childDir" | "pipe" | "beginToolCall" | "log">, options: HookPipeOptions): Promise<HookPipe> {
  const name = hookPipeNameOf(ctx.childDir);
  const kept = new Map<string, Kept[]>();
  const connections = new Set<Socket>();
  let proofs = 0;
  let admitted = 0;
  let running = 0;
  // Raised by endTurn, so an allow decided across it is dropped.
  let generation = 0;
  let since: number | null = null;
  let watch: NodeJS.Timeout | null = null;
  let closed = false;

  const setRunning = (count: number) => {
    const next = Math.max(0, count);
    if (next > 0 && running === 0) since = Date.now();
    if (next === 0) since = null;
    running = next;
    options.onToolsChanged();
  };

  // Removes `entry` from the calls kept under `key`; true where it was kept.
  const drop = (key: string, entry: Kept): boolean => {
    const list = kept.get(key);
    if (list === undefined) return false;
    const at = list.indexOf(entry);
    if (at >= 0) list.splice(at, 1);
    if (list.length === 0) kept.delete(key);
    return at >= 0;
  };

  // `open` reads whether the connection can still take the answer.
  const preToolUse = async (input: unknown, open: () => boolean): Promise<{ line: string; verdict: string; source?: string }> => {
    const mapped = agyCallToEngine(input, MAPPING);
    if ("deny" in mapped) return { line: DENY_LINE(mapped.deny), verdict: "deny", source: mapped.source };
    if ("allow" in mapped) {
      setRunning(running + 1);
      return { line: ALLOW_LINE, verdict: "allow" };
    }
    const key = agyCallKey(input);
    let entry: Kept | null = null;
    let abandoned = false;
    const begun = generation;
    const answer = await ctx.beginToolCall(mapped.call, {
      boundMs: HOOK_BOUND_MS,
      protect: options.protect,
      ...(mapped.cwd !== undefined ? { shellCwd: mapped.cwd } : {}),
      // A kept call the host abandons is no longer running: it leaves the
      // kept calls and, where endTurn has not set the count to zero since it
      // was counted, takes one off the count, so its later PostToolUse,
      // which finds no kept call, takes nothing more.
      onAbandon: () => {
        abandoned = true;
        if (entry !== null && drop(key, entry) && generation === begun) setRunning(running - 1);
      },
    });
    if ("deny" in answer) return { line: DENY_LINE(answer.deny), verdict: "deny", source: answer.source };
    if (generation !== begun || !open()) {
      answer.abandon("the turn the call belongs to ended, or the hook client gave up, while the call was decided");
      return { line: DENY_LINE("the turn this call belongs to ended, or the hook client gave up, while the call was decided, so the call is refused"), verdict: "dropped" };
    }
    if (!abandoned) {
      entry = { call: mapped.call, answer };
      const list = kept.get(key) ?? [];
      list.push(entry);
      kept.set(key, list);
    }
    setRunning(running + 1);
    return { line: ALLOW_LINE, verdict: "allow" };
  };

  const postToolUse = async (input: unknown): Promise<string> => {
    const key = agyCallKey(input);
    const entry = kept.get(key)?.[0];
    if (entry === undefined) {
      if ("allow" in agyCallToEngine(input, MAPPING)) setRunning(running - 1);
      return "none";
    }
    setRunning(running - 1);
    drop(key, entry);
    await entry.answer.finish(agyResultToEngine(input, entry.call));
    return "finished";
  };

  // The answer to one authenticated connection's second line.
  const decide = async (text: string, open: () => boolean): Promise<string> => {
    const started = Date.now();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const event = isRecord(parsed) ? parsed.event : undefined;
    if (!isRecord(parsed) || typeof event !== "string" || !(HOOK_EVENTS as readonly string[]).includes(event)) {
      ctx.log(`hook (unread) deny shape ${Date.now() - started} ms`);
      return DENY_LINE("the hook pipe got a line it could not read, so the call is refused");
    }
    if (event === "PreInvocation") {
      proofs++;
      return EMPTY_LINE;
    }
    const tool = toolOf(parsed.input);
    try {
      if (event === "PreToolUse") {
        const decided = await preToolUse(parsed.input, open);
        ctx.log(`hook PreToolUse ${tool.name} ${tool.kind} ${decided.verdict}${decided.source !== undefined ? ` ${decided.source}` : ""} ${Date.now() - started} ms`);
        return decided.line;
      }
      const ended = await postToolUse(parsed.input);
      ctx.log(`hook PostToolUse ${tool.name} ${tool.kind} ${ended} ${Date.now() - started} ms`);
      return EMPTY_LINE;
    } catch {
      ctx.log(`hook ${event} ${tool.name} ${tool.kind} ${event === "PreToolUse" ? "deny plugin" : "failed"} ${Date.now() - started} ms`);
      return event === "PreToolUse" ? DENY_LINE("the hook pipe failed while it decided the call, so the call is refused") : EMPTY_LINE;
    }
  };

  // Serves one connection: the token line, compared as the header says, then
  // one line to decide and one answer, after which the connection ends. The
  // bytes read and not yet taken as a line are kept as chunks, every one but
  // the last holding no newline, so only the newest chunk is searched, and
  // they are joined once a newline arrives.
  const serve = (socket: Socket) => {
    let chunks: Buffer[] = [];
    let size = 0;
    let authed = false;
    let deciding = false;
    let ended = false;
    const timer = setTimeout(() => socket.destroy(), CONNECTION_MS);
    socket.on("close", () => clearTimeout(timer));
    socket.on("end", () => {
      ended = true;
      if (!deciding && !socket.destroyed) socket.end();
    });
    const open = () => !ended && !socket.destroyed && socket.writable;
    socket.on("data", (chunk: Buffer) => {
      if (socket.destroyed || deciding) return;
      chunks.push(chunk);
      size += chunk.length;
      while (!socket.destroyed && !deciding) {
        const token = Buffer.from(ctx.pipe.token);
        const cap = authed ? LAUNCHER_LINE_MAX_CHARS : token.length + 1;
        const last = chunks.at(-1);
        const inLast = last === undefined ? -1 : last.indexOf(0x0a);
        const at = last === undefined || inLast < 0 ? -1 : size - last.length + inLast;
        if (at < 0 ? size > cap : at > cap) {
          socket.destroy();
          return;
        }
        if (at < 0 || last === undefined) return;
        const buffered = chunks.length === 1 ? last : Buffer.concat(chunks, size);
        let line = buffered.subarray(0, at);
        const rest = buffered.subarray(at + 1);
        chunks = rest.length > 0 ? [rest] : [];
        size = rest.length;
        if (line.length > 0 && line[line.length - 1] === 0x0d) line = line.subarray(0, line.length - 1);
        if (!authed) {
          if (line.length !== token.length || !timingSafeEqual(line, token)) {
            socket.destroy();
            return;
          }
          authed = true;
          admitted++;
          continue;
        }
        deciding = true;
        chunks = [];
        size = 0;
        void decide(line.toString("utf8"), open).then((answer) => {
          if (!socket.destroyed && socket.writable) socket.end(`${answer}\n`);
        }, () => socket.destroy());
      }
    });
  };

  const server: Server = createServer({ allowHalfOpen: true }, (socket) => {
    connections.add(socket);
    socket.on("error", () => {
      // A connection that fails is closed; the pipe goes on.
    });
    socket.on("close", () => connections.delete(socket));
    serve(socket);
  });
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(name, () => {
      server.off("error", fail);
      done();
    });
  });
  server.on("error", () => {
    // The listener failing after its start leaves the hooks unanswered, and
    // each client then prints its failure line.
  });

  const stopWatch = () => {
    if (watch !== null) clearInterval(watch);
    watch = null;
  };

  return {
    name,
    counts: () => ({ proofs, connections: admitted }),
    toolsRunning: () => running,
    toolSince: () => since,
    endTurn() {
      generation++;
      if (running !== 0) setRunning(0);
    },
    watchRegistration(file, bytes, onDiffer) {
      stopWatch();
      watch = setInterval(() => {
        let same = false;
        try {
          same = readFileSync(file).equals(bytes);
        } catch {
          same = false;
        }
        if (same) return;
        stopWatch();
        onDiffer();
      }, REGISTRATION_CHECK_MS);
    },
    close() {
      if (closed) return;
      closed = true;
      stopWatch();
      server.close();
      for (const socket of connections) socket.destroy();
      if (process.platform !== "win32") {
        try {
          unlinkSync(name);
        } catch {
          // Already gone.
        }
      }
    },
  };
}
