// adapter.ts: the adapter's shape, as docs/engine-contract.md states it, and
// the registry the host finds an engine's adapter in.
//
// An adapter gives the host five verbs, start, turn, interrupt, stop and an
// optional complete, and reports what the engine does as events. Its factory
// is handed the context below and nothing of the plugin's: no handle, no
// store and no state, so no rule about a goal, a record, a turn's standing or
// a tool can live in an adapter. The host holds every timing rule, so no
// adapter repeats one.
//
// The registry is this module's own map, so whoever registers and the host
// that reads must load this file by one URL. It imports nothing at run time,
// only types, so it loads the same before or after the resolve hook run.mjs
// registers.

import type { ModelCompleteRequest, ModelCompleteResult } from "claude-code";
import type { StepReport, TurnReason } from "./turns.ts";

// What an adapter reports, as docs/engine-contract.md names the events.
export type AdapterEvent =
  | { kind: "ready" }
  | ({ kind: "step" } & StepReport)
  | { kind: "turnEnded"; answer: string; reason: TurnReason; usage?: unknown; contextShare?: number }
  | { kind: "restarted" }
  | { kind: "exited"; code: number };

export interface AdapterContext {
  workdir: string;
  rundir: string;
  childDir: string;
  model: string;
  // The stand-in's session id, `engine-<uuid>`, made once at its start: the
  // id its stream names for the session.
  sessionId: string;
  // The --script file the host was started with, where it was given one.
  script?: string;
  // The persona tools pipe. The pipe lasts the host's life; the token lasts
  // until the adapter's next closePipeConnection call, and `token` always
  // reads the current one. The adapter hands the token to mcp/run.mjs in its
  // environment as PERSONAS_PIPE_TOKEN, never as an argument or in a file
  // under workdir.
  pipe: { readonly name: string; readonly token: string };
  // Closes the connection holding the pipe's place, where one does, and
  // discards what the host has not read from it: bytes held without a line
  // end, and any that arrive later, are never served. It also replaces the
  // pipe token with a new one of 32 random bytes and returns the new token.
  // From then on a connection whose first line is any earlier token is
  // closed and served nothing, whether it opened before the call or after
  // it. Where the adapter declares oneConnectionPerToken, the new token
  // admits one connection again. Calls already counted still run, under no
  // turn, behind the wait before the next turn.start. The duty is the
  // adapter's: before the adapter ends an engine it will start again, it
  // calls this function, so no line the ended engine wrote is served
  // afterwards. It starts the next engine with the token the call returned.
  // The host never calls it itself.
  closePipeConnection: () => string;
  emit: (event: AdapterEvent) => void;
  // Puts a tool call the engine is about to run to the plugin's own tool.call
  // handler, and holds that handler open until the tool's result is handed
  // back through the answer's finish. host.ts's beginEngineToolCall states
  // each answer. An adapter names only the folder to protect and the
  // directory a shell call named; the bounds themselves are the stand-in's.
  // The adapter calls finish before it emits turnEnded, since the host
  // abandons every call still held when the turn ends.
  beginToolCall: (e: EngineToolCall, options: ToolCallOptions) => Promise<ToolCallAnswer>;
  // Appends one line to engine.log, as the handle's ui.log does.
  log: (text: string) => void;
}

// A tool call the engine is about to run, in the tool.call event's shape:
// the Claude Code tool name the plugin reads, the call id the adapter gives,
// and the tool's arguments.
export type EngineToolCall = { tool: string; tool_use_id: string; agentId?: string; [argument: string]: unknown };

// What beginToolCall is told beside the call.
export interface ToolCallOptions {
  // How long tool.check and the tool.call handlers may take to pass the call
  // on, in milliseconds.
  boundMs: number;
  // A folder no Write or Edit may reach, such as the engine's own settings
  // folder inside the working directory.
  protect?: string;
  // The directory a shell call named to start in, where it named one.
  shellCwd?: string;
  // Called once where the call is abandoned, so the adapter drops it. A call
  // whose allow arrives after a sweep is abandoned and then denied, so this
  // can fire for a call whose answer is a deny.
  onAbandon?: () => void;
}

// The tool's result as the engine reports it, which the held handler's next
// resolves to.
export type EngineToolResult = { result: unknown; isError?: boolean; text?: string; context?: readonly string[] };

// Who refused a call: one of the stand-in's bounds, the protected folder, or
// the plugin, its time limit included.
export type ToolCallDenySource = "bound" | "protected" | "plugin";

// A deny, which the engine gives the model in place of the tool's run; or an
// allow, after which the engine runs the tool and hands its result to
// `finish`, which resolves with the lines the plugin adds after the result
// and never rejects. `abandon` drops a call the engine will not finish.
export type ToolCallAnswer =
  | { deny: string; source: ToolCallDenySource }
  | { allow: true; finish(result: EngineToolResult): Promise<string[]>; abandon(reason: string): void };

// An adapter keeps its engine's stdout off the host's stdout, which carries
// only the records the launcher reads. An engine child the adapter starts has
// its stdout piped to the adapter or discarded, never inherited.
export interface Adapter {
  // Who runs the tools. The host builds only the `engine` mode and refuses
  // to start an adapter that declares `stand-in`.
  toolRunner: "engine" | "stand-in";
  // True where the persona tools pipe admits one connection for each token:
  // the first connection that sends the current token is admitted, and a
  // later one that sends it is closed and served nothing, while the admitted
  // one keeps its place. Left out, a newly admitted connection takes the
  // place. The pipe reads it each time it judges a connection.
  readonly oneConnectionPerToken?: boolean;
  // Resolves once the engine can take a turn; a rejection says why the
  // engine was refused.
  start(): Promise<void>;
  // Hands the engine one turn's text; the turn's progress arrives as events.
  turn(text: string): Promise<void>;
  // Stops the running turn: a turnEnded event follows, or the adapter ends
  // the engine, starts it again and emits restarted.
  interrupt(): Promise<void>;
  // Ends the engine.
  stop(): Promise<void>;
  // Answers one question outside the conversation, for the plugin's own
  // model calls, in the shape the engine's model.complete resolves. The
  // request's timeoutMs is the host's deadline for it, and the adapter ends
  // its work for that request when `signal` aborts. `call` says what the
  // request is for; an adapter may ignore it.
  complete?(request: ModelCompleteRequest, signal?: AbortSignal, call?: CompleteCall): Promise<ModelCompleteResult>;
}

// What the host tells an adapter's complete about the call it serves: the
// handle member it serves, the labels where that is model.classify, which
// puts them in the request's system alone, and whether the call arrived
// inside a tool call or in the async chain of a handler the host fired that
// had not yet settled (events.ts, insideHook), where its caller holds it for
// a short time. A clock run, such as a controller tick, reads outside.
export interface CompleteCall {
  kind: "complete" | "classify" | "fork";
  labels?: readonly string[];
  inHook: boolean;
}

export type AdapterFactory = (ctx: AdapterContext) => Adapter;

const registry = new Map<string, AdapterFactory>();

// Registers `factory` as the adapter of the engine called `name`. A name
// registered once is never replaced, so a second registration throws.
export function registerAdapter(name: string, factory: AdapterFactory): void {
  if (typeof name !== "string" || name === "") throw new Error("an adapter is registered under a name that is not empty");
  if (typeof factory !== "function") throw new Error(`the adapter ${JSON.stringify(name)} is registered with no factory`);
  if (registry.has(name)) throw new Error(`an adapter is already registered for the engine ${JSON.stringify(name)}`);
  registry.set(name, factory);
}

// The factory registered for `name`, or undefined where none is.
export function adapterFactoryFor(name: string): AdapterFactory | undefined {
  return registry.get(name);
}
