// relay-client.ts: everything the engine stand-in says to the Channels relay,
// the program that carries a persona's thread. host.ts calls into it and
// holds no part of the relay's protocol.
//
// The switch. The stand-in has a thread only where three things hold: run.mjs
// was given --channel, CHANNEL_PROCESS_TOKEN is set and not blank, and the
// relay's registration is usable. The argument is the part no process
// inherits, so a stand-in started by a shell that holds a live persona's
// channel variables starts no relay unless its launcher asked for one. The
// five channel variables are read from the stand-in's own environment and
// never through the handle, whose env.get answers none of them.
// channelSwitchOf reads them and returns one log line naming whether the
// argument was given, which names are set and whether a registration was
// found, with no value of any.
//
// The registration. The relay's command is read once, at the stand-in's
// start, from <LOCALAPPDATA>\sapplefeld-channels\relay-mcp.json, at
// mcpServers["channel-relay"], and kept for the stand-in's life: a restart of
// the relay runs the command first read. The command, with white space
// trimmed from its ends, and its args are taken and nothing else, an `env`
// entry among what is ignored; the trimmed command is the one checked and the
// one started. The file's own path is kept too, for the dependency step's
// store. A command that is not a non-empty string, names a .cmd or .bat
// file, which node will not start without a shell, or args that are not a
// list of strings refuse the registration with one sentence. Where the
// argument or the token is missing, the file is not read at all.
//
// The dependency step. Before each start of the relay, the first and every
// restart, the client restores the relay's dependencies as the Channels
// relay's launch shim does for a Claude Code session, since a plugin update
// that re-clones the relay's folder leaves it with no node_modules. Where the
// registration's first argument ends in relay/index.ts under either
// separator, the checkout root is two folders up, resolved against the
// working directory: the shim's own rule, so the two agree on which
// registration is a checkout. Where <root>/install/ensure-dependencies.mjs
// exists, it runs under the stand-in's own node with --root <root>, and with
// --store <folder of the registration file>/dependencies where the root,
// resolved through its links, has among its ancestors a folder named
// marketplaces whose parent is named plugins, the names compared in lower
// case on Windows, and the helper's own text, read at each start, names
// --store. A root that cannot be resolved, or a helper whose text cannot be
// read, takes no --store. The helper runs with no shell, a hidden window,
// the working directory, and the relay's environment less the six names of
// CHANNEL_ENVIRONMENT, so the token never reaches npm or a package's install
// script. Its standard output and error go to relay.log, including any that
// arrives after its exit has judged the start; a judgement at the limit
// closes both pipes, and nothing after it is kept. The start waits on it without blocking
// the event loop, and is judged once, by the first of three events: the
// helper's exit, read from its exit code and not from the close of its
// output pipes, which a process it started can hold open; an error that kept
// it from starting; and HELPER_LIMIT_MS, or the test-only limit the caller
// passes in its place, passing with no exit. Every later event is ignored. A
// helper that exits 0 is followed by the relay's start. One that cannot
// start, exits other than 0, or reaches the limit stops that start:
// engine.log gains one line naming the helper's path and its exit code,
// signal or the limit, and the start is tried again after the restart delay.
// At the limit the helper is ended as stopNow ends the relay: its process
// tree by taskkill on Windows, and the helper alone where taskkill cannot
// run or fails, or elsewhere. Its output pipes are then closed, and the
// start is judged at once, so neither a process the helper started nor a
// helper that survives its ending holds the start, though either may run on.
// Where a helper runs on after taskkill failed at the limit, the next start's
// helper does not install beside it: the Channels helper holds its own lock
// in the checkout while it installs, and a second run waits on that lock
// while the process the lock names lives. An install left running by a
// helper ended alone is not that process, so the next run can take the lock
// as stale and install beside it.
// Any other registration shape, or a root with no helper, starts the relay
// at once with no line. `restored` settles once the first start's dependency
// step is judged, so host.ts starts its wait for the relay after it.
//
// The relay's process. The command starts with no shell, in the working
// directory, with an environment built new: each name on RELAY_ENVIRONMENT
// that the stand-in has set, with its value, and the six names of
// CHANNEL_ENVIRONMENT: the token, the session's name and its lineage, the
// stand-in's session id, the working directory, and CHANNEL_BROKER_PORT where
// the stand-in's own value is a whole number from 1 to 65535. On Windows,
// libuv adds a few names to a child's environment from its parent's where
// the given one lacks them; those not on either list are unset for the one
// synchronous spawn call and set back after it, so the relay's environment
// is the two lists' alone. The relay's error stream goes to relay.log in the
// child folder, renamed over relay.log.1 at the start and whenever it passes
// LOG_ROTATE_BYTES, so two files at most exist.
//
// The protocol. The client sends initialize, declaring no capability, then
// notifications/initialized, then tools/list, and keeps the instructions
// text and the reply tool's definition from the answers. `ready` settles
// once the first relay has answered both. A ping from the relay is answered;
// any other request takes the unknown-method error. Each
// notifications/claude/channel goes to the caller's onThreadMessage, read by
// threadMessageOf.
//
// The reply. callReply sends tools/call naming the relay's reply tool, with
// the arguments as given, to the relay that is running and has answered
// initialize, and resolves to the answer's text and its error mark, read by
// replyAnswerOf. It never rejects. With no such relay, for a call the
// relay's input cannot take, and for a call still in flight when the relay
// exits or stopNow ends it, it resolves to RELAY_NOT_RUNNING as an error.
// A relay that has not answered in REPLY_WAIT_MS resolves the call as an
// error saying so, since a reply call left open holds the persona tools
// call that made it, and the next turn waits on every such call.
//
// The relay's life. Where the relay exits, the client starts the same
// command again after RESTART_DELAY_MS, or the test-only delay the caller
// passes in its place, and again each time it exits, and
// reads its tool list afresh. stopNow ends the relay and every process it
// started, synchronously, by its process id: `taskkill /PID <id> /T /F` on
// Windows, waited on for at most TASKKILL_WAIT_MS, and a kill of the process
// alone where taskkill cannot run or fails, or elsewhere. Closing the relay's
// input does not end it, since the relay keeps running after its input
// closes. stopNow ends the dependency helper of the current start the same
// way, where it is still running. No restart follows stopNow.
//
// The broker posts. While the client runs, post sends one session event to
// the Channels broker, as the relay adapter in hooks/relay-adapter.ts posts
// a Claude Code session's: SessionStart each time a relay the client still
// runs answers initialize, and the events host.ts asks for. UserPromptSubmit
// goes on /mirror, and every other event on /hook alone: the stand-in sends
// no Stop on /mirror, since that post carries the turn's reply text and the
// fleet runs with the mirror off. The body is the given
// fields, the event's name, the stand-in's session id and the working
// directory, as JSON. The route, the headers and the race bound are the
// adapter's own entry for the event, its headers built by the adapter's
// relayHeadersOf from the token, the session's name, its lineage and the
// mirror value. The address is 127.0.0.1 on CHANNEL_BROKER_PORT where that
// is a whole number from 1 to 65535, and on the port of the adapter's
// BROKER_ORIGIN otherwise, as brokerAddressOf builds it. The posts go one at
// a time in the order asked, each once the one before was answered or ran
// past its entry's race bound, and nothing waits on them. Each post is sent
// once, SessionStart included, and never tried again. Any answer from 200 to
// 299 is taken. A post that fails, times out or is refused is dropped
// with one relay.log line naming the event and the attempt's class, never a
// body, a header or the token, and nothing is spooled. The adapter module
// loads on first use, since it loads only under the plugin's import rule,
// which a process importing this file need not have.

import { spawn, spawnSync, type ChildProcess, type ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, realpathSync, renameSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PROTOCOL_VERSIONS } from "../mcp/server.ts";

// The relay adapter module, loaded on first use.
type RelayAdapterModule = typeof import("../hooks/relay-adapter.ts");
let adapterModule: Promise<RelayAdapterModule> | null = null;
const relayAdapter = (): Promise<RelayAdapterModule> => (adapterModule ??= import("../hooks/relay-adapter.ts"));

// The five channel variables the stand-in reads from its own environment.
export const CHANNEL_VARIABLES: readonly string[] = Object.freeze(["CHANNEL_PROCESS_TOKEN", "CHANNEL_SESSION", "CHANNEL_LINEAGE", "CHANNEL_SESSION_MIRROR", "CHANNEL_BROKER_PORT"]);

// The six names the client sets in the relay's environment itself.
export const CHANNEL_ENVIRONMENT: readonly string[] = Object.freeze(["CHANNEL_PROCESS_TOKEN", "CHANNEL_SESSION", "CHANNEL_LINEAGE", "CHANNEL_SESSION_ID", "CHANNEL_SESSION_CWD", "CHANNEL_BROKER_PORT"]);

// The names the relay's environment copies from the stand-in's where set:
// what Windows and node need to start and run a program, and nothing of the
// persona's.
export const RELAY_ENVIRONMENT: readonly string[] = Object.freeze([
  "SystemRoot", "SystemDrive", "windir", "ComSpec", "PATHEXT", "PATH", "TEMP", "TMP",
  "USERPROFILE", "HOMEDRIVE", "HOMEPATH", "HOME", "USERNAME", "USERDOMAIN", "COMPUTERNAME",
  "APPDATA", "LOCALAPPDATA", "ProgramData", "ProgramFiles", "ProgramFiles(x86)", "CommonProgramFiles",
  "OS", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE",
]);

// The names libuv adds on Windows to a child's environment from the parent's
// where the given one lacks them.
const LIBUV_REQUIRED_ON_WINDOWS = ["HOMEDRIVE", "HOMEPATH", "LOGONSERVER", "PATH", "SYSTEMDRIVE", "SYSTEMROOT", "TEMP", "USERDOMAIN", "USERNAME", "USERPROFILE", "WINDIR"];

// The one line the stand-in writes above the relay's instructions in the
// first thread turn after each start of the engine. It is model-facing text.
export const RELAY_RULES_LINE = "The engine stand-in passes on, unchanged below this line, the Channels relay's rules for reading this thread; it writes a sender_class on every thread envelope, so the rule for an envelope with none never applies here.";

// The text placed ahead of a thread turn's envelope: the one line, then the
// relay's instructions as it returned them.
export function preambleOf(instructions: string): string {
  return `${RELAY_RULES_LINE}\n${instructions}`;
}

// The answer to a reply call made while no relay is running: the model's call
// and the plugin's alike take it as a tool error. It is model-facing text.
export const RELAY_NOT_RUNNING = "The reply was not sent, because the Channels relay is not running; it is worth one more try shortly.";

export const REGISTRATION_FOLDER = "sapplefeld-channels";
export const REGISTRATION_FILE = "relay-mcp.json";
const REGISTRATION_SERVER = "channel-relay";
export const RELAY_LOG_FILE = "relay.log";
const LOG_ROTATE_BYTES = 5_000_000;
export const RESTART_DELAY_MS = 5_000;
const TASKKILL_WAIT_MS = 5_000;
// The longest the dependency helper may run before one start of the relay.
export const HELPER_LIMIT_MS = 180_000;
// How long a reply call waits for the relay's answer.
export const REPLY_WAIT_MS = 30_000;
// The longest line the client keeps reading without a line end.
const LINE_MAX_CHARS = 4 * 1024 * 1024;
// The method of a thread message, and the reply tool's name as the relay
// serves it.
const THREAD_METHOD = "notifications/claude/channel";
export const RELAY_REPLY_TOOL = "reply";
// The name Claude Code gives the relay's reply tool, which the plugin's own
// reply calls name and its tool.call handler reads.
export const REPLY_TOOL_NAME = "mcp__plugin_relay_channel-relay__reply";
const CLIENT_INFO = Object.freeze({ name: "agentic-personas-engine-stand-in", version: "0.0.0" });
const WINDOWS = process.platform === "win32";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export interface Registration {
  command: string;
  args: string[];
  // The registration file's path.
  file: string;
}

// The registration read from the file, or why there is none: `absent` where
// no file or no server entry is found, `refused` where the entry is unusable.
export type RegistrationRead = { kind: "found"; registration: Registration } | { kind: "absent"; sentence: string } | { kind: "refused"; sentence: string };

export function registrationOf(localAppData: string | undefined): RegistrationRead {
  if (localAppData === undefined || localAppData === "") return { kind: "absent", sentence: "LOCALAPPDATA is not set, so no relay registration was found" };
  const file = join(localAppData, REGISTRATION_FOLDER, REGISTRATION_FILE);
  let text: string;
  try {
    text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  } catch {
    return { kind: "absent", sentence: `no relay registration was found at ${file}` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { kind: "refused", sentence: `the relay registration at ${file} holds no JSON` };
  }
  const servers = isRecord(parsed) ? parsed.mcpServers : undefined;
  const entry = isRecord(servers) ? servers[REGISTRATION_SERVER] : undefined;
  if (!isRecord(entry)) return { kind: "absent", sentence: `the relay registration at ${file} names no ${REGISTRATION_SERVER} server` };
  const command = typeof entry.command === "string" ? entry.command.trim() : entry.command;
  if (typeof command !== "string" || command === "") return { kind: "refused", sentence: `the relay registration at ${file} gives no command as a non-empty string` };
  // Windows drops trailing dots and spaces from a file name, so `relay.cmd.`
  // names relay.cmd; the extension is read with them removed.
  if (/\.(cmd|bat)$/i.test(command.replace(/[.\s]+$/, ""))) return { kind: "refused", sentence: `the relay registration at ${file} names a batch file, which cannot start without a shell` };
  const args = entry.args ?? [];
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string")) return { kind: "refused", sentence: `the relay registration at ${file} gives args that are not a list of strings` };
  return { kind: "found", registration: { command, args: [...args], file } };
}

// A name as the platform compares it: in lower case on Windows, as given
// elsewhere.
const fold = (name: string): string => (WINDOWS ? name.toLowerCase() : name);

// The checkout root a registration's args name, or undefined for any other
// shape: the first argument ends in relay/index.ts under either separator,
// the folder exactly `relay`, and the root is two folders up. The Channels
// relay's launch shim reads the root by this rule.
function checkoutRootOf(args: readonly string[]): string | undefined {
  const first = args[0];
  if (typeof first !== "string") return undefined;
  const parts = first.split(/[\\/]/);
  if (parts.length < 3 || fold(parts[parts.length - 1] ?? "") !== "index.ts" || fold(parts[parts.length - 2] ?? "") !== "relay") return undefined;
  return dirname(dirname(first));
}

// Whether `root`, resolved through its links, has among its ancestors a
// folder named marketplaces whose parent is named plugins. A root that
// cannot be resolved has none.
function underMarketplaces(root: string): boolean {
  let parts: string[];
  try {
    parts = realpathSync.native(root).split(/[\\/]/).filter((part) => part !== "").map(fold);
  } catch {
    return false;
  }
  for (let at = 1; at < parts.length - 1; at++) if (parts[at] === "marketplaces" && parts[at - 1] === "plugins") return true;
  return false;
}

// Whether the helper's own text names --store, so it takes that argument. A
// helper that cannot be read takes none.
function namesStore(helper: string): boolean {
  try {
    return readFileSync(helper, "utf8").includes("--store");
  } catch {
    return false;
  }
}

// Runs `spawnIt` with `env` as the child's whole environment: on Windows the
// names libuv adds from the stand-in's own environment where `env` lacks them
// are unset for the one synchronous spawn call and set back after it.
function withOwnEnvironment<T>(env: Record<string, string>, spawnIt: () => T): T {
  const held = WINDOWS ? LIBUV_REQUIRED_ON_WINDOWS.filter((name) => !Object.keys(env).some((key) => key.toUpperCase() === name) && process.env[name] !== undefined).map((name) => [name, process.env[name] as string] as const) : [];
  for (const [name] of held) delete process.env[name];
  try {
    return spawnIt();
  } finally {
    for (const [name, value] of held) process.env[name] = value;
  }
}

// Ends `proc` and every process it started, synchronously: taskkill on
// Windows, waited on for at most TASKKILL_WAIT_MS, and a kill of the process
// alone where taskkill cannot run or fails, or elsewhere.
function endTree(proc: ChildProcess): void {
  if (proc.exitCode !== null || proc.signalCode !== null) return;
  const root = process.env.SystemRoot;
  try {
    if (WINDOWS && proc.pid !== undefined && root !== undefined && root !== "") {
      const killer = spawnSync(join(root, "System32", "taskkill.exe"), ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore", shell: false, windowsHide: true, timeout: TASKKILL_WAIT_MS });
      if (killer.status !== 0) proc.kill();
    } else proc.kill("SIGKILL");
  } catch {
    // Nothing is left to report to: the stand-in is ending, or the process
    // is already gone.
  }
}

// The port the broker is on where `value` is a whole number from 1 to 65535,
// written from the number; otherwise undefined.
export function brokerPortOf(value: string | undefined): string | undefined {
  if (value === undefined || !/^[0-9]{1,5}$/.test(value)) return undefined;
  const port = Number(value);
  return port >= 1 && port <= 65_535 ? String(port) : undefined;
}

// The broker's address: 127.0.0.1 on `value` where brokerPortOf takes it, and
// on the port of the relay adapter's BROKER_ORIGIN otherwise. The address is
// written from the number, never from `value`'s text.
export async function brokerAddressOf(value: string | undefined): Promise<string> {
  const { BROKER_ORIGIN } = await relayAdapter();
  const port = brokerPortOf(value) ?? brokerPortOf(new URL(BROKER_ORIGIN).port);
  if (port === undefined) throw new Error("the relay adapter's broker origin names no port");
  return `http://127.0.0.1:${port}`;
}

// The session events the stand-in posts to the broker.
export type BrokerEvent = "SessionStart" | "UserPromptSubmit" | "PostToolUse" | "Stop";

export interface ChannelSwitch {
  // Whether the stand-in has a thread.
  on: boolean;
  // The one start line for engine.log, which holds no value.
  line: string;
  // The registration, where the switch is on.
  registration?: Registration;
  // The sentence of a registration absent or refused, logged once.
  sentence?: string;
  // The channel values, where the switch is on.
  token?: string;
  session?: string;
  lineage?: string;
  mirror?: string;
  brokerPort?: string;
}

// Reads the switch: `argument` is whether run.mjs was given --channel, `env`
// the stand-in's own environment.
export function channelSwitchOf(argument: boolean, env: NodeJS.ProcessEnv): ChannelSwitch {
  const set = CHANNEL_VARIABLES.filter((name) => env[name] !== undefined);
  const token = env.CHANNEL_PROCESS_TOKEN;
  const tokenUsable = token !== undefined && token.trim() !== "";
  const read = argument && tokenUsable ? registrationOf(env.LOCALAPPDATA) : null;
  const found = read === null ? "not read" : read.kind === "found" ? "found" : read.kind;
  const line = `--channel ${argument ? "given" : "not given"}; channel names set: ${set.length > 0 ? set.join(", ") : "none"}; relay registration: ${found}`;
  if (read === null || read.kind !== "found") return { on: false, line, ...(read !== null ? { sentence: read.sentence } : {}) };
  return {
    on: true,
    line,
    registration: read.registration,
    token,
    session: env.CHANNEL_SESSION ?? "",
    lineage: env.CHANNEL_LINEAGE ?? "",
    mirror: env.CHANNEL_SESSION_MIRROR ?? "off",
    ...(brokerPortOf(env.CHANNEL_BROKER_PORT) !== undefined ? { brokerPort: brokerPortOf(env.CHANNEL_BROKER_PORT) } : {}),
  };
}

// The relay's environment: RELAY_ENVIRONMENT's names from `own`, then the six.
export function relayEnvironmentOf(own: NodeJS.ProcessEnv, channel: ChannelSwitch, sessionId: string, workdir: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of RELAY_ENVIRONMENT) {
    const value = own[name];
    if (value !== undefined) env[name] = value;
  }
  env.CHANNEL_PROCESS_TOKEN = channel.token ?? "";
  env.CHANNEL_SESSION = channel.session ?? "";
  env.CHANNEL_LINEAGE = channel.lineage ?? "";
  env.CHANNEL_SESSION_ID = sessionId;
  env.CHANNEL_SESSION_CWD = workdir;
  if (channel.brokerPort !== undefined) env.CHANNEL_BROKER_PORT = channel.brokerPort;
  return env;
}

// A thread message as openExternalTurn takes it: the notification's text as
// the body, the class read from meta's sender_class alone where meta is an
// object and the field a string, and the envelope's other attributes:
// chat_id, then author, each where meta holds it, then every other field of
// meta in the order received. The body is never read for a class.
export function threadMessageOf(params: unknown): { body: string; senderClass: string | undefined; attributes: [string, unknown][] } {
  const body = isRecord(params) && typeof params.content === "string" ? params.content : "";
  const meta = isRecord(params) && isRecord(params.meta) ? params.meta : null;
  if (meta === null) return { body, senderClass: undefined, attributes: [] };
  const senderClass = typeof meta.sender_class === "string" ? meta.sender_class : undefined;
  const attributes: [string, unknown][] = [];
  for (const name of ["chat_id", "author"]) if (Object.hasOwn(meta, name)) attributes.push([name, meta[name]]);
  for (const [name, value] of Object.entries(meta)) {
    if (name !== "chat_id" && name !== "author" && name !== "sender_class") attributes.push([name, value]);
  }
  return { body, senderClass, attributes };
}

// The reply tool's definition as the relay returned it, where its name is
// the reply tool's, its description a string and its input schema an object.
export interface ReplyToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export function replyToolOf(tools: unknown): ReplyToolDefinition | null {
  if (!Array.isArray(tools)) return null;
  const tool: unknown = tools.find((item) => isRecord(item) && item.name === RELAY_REPLY_TOOL);
  if (!isRecord(tool) || typeof tool.description !== "string" || !isRecord(tool.inputSchema)) return null;
  return { name: RELAY_REPLY_TOOL, description: tool.description, inputSchema: tool.inputSchema };
}

// What a reply call answers: the text the model or the plugin reads, and
// whether it is a tool error.
export interface ReplyAnswer {
  text: string;
  isError: boolean;
}

// The answer a relay's response to tools/call gives: a JSON-RPC error as a
// tool error naming the relay's message; a result whose content is a list
// as its text items joined by line ends, with the result's own error mark;
// anything else as a tool error saying the answer was out of shape.
export function replyAnswerOf(response: Record<string, unknown>): ReplyAnswer {
  if (isRecord(response.error)) {
    const message = typeof response.error.message === "string" && response.error.message !== "" ? response.error.message : "no reason given";
    return { text: `The relay refused the reply call: ${message}`, isError: true };
  }
  const result = response.result;
  if (!isRecord(result) || !Array.isArray(result.content)) return { text: "The relay's answer to the reply call was out of shape, so whether the reply was sent is not known.", isError: true };
  const text = result.content.filter((item): item is { text: string } => isRecord(item) && item.type === "text" && typeof item.text === "string").map((item) => item.text).join("\n");
  return { text, isError: result.isError === true };
}

export interface RelayClientOptions {
  channel: ChannelSwitch & { registration: Registration };
  sessionId: string;
  workdir: string;
  childDir: string;
  // The wait before the relay starts again once it exits: RESTART_DELAY_MS,
  // or a shorter bound from run.mjs's test-only argument.
  restartDelayMs?: number;
  // The longest the dependency helper may run before one start:
  // HELPER_LIMIT_MS, or a shorter bound from run.mjs's test-only argument.
  helperLimitMs?: number;
  // One line to engine.log.
  log: (text: string) => void;
  onThreadMessage: (message: ReturnType<typeof threadMessageOf>) => void;
  // Told the instructions text each time a relay returns its answers.
  onInstructions: (instructions: string | null) => void;
}

export interface RelayClient {
  // Settles once the first start's dependency step is judged, at once where
  // no helper runs, or at stopNow.
  restored: Promise<void>;
  // Settles once the first relay has answered initialize and tools/list.
  ready: Promise<void>;
  // The reply tool's definition from the latest answer, or null.
  replyTool(): ReplyToolDefinition | null;
  // Calls the relay's reply tool with `args`; never rejects.
  callReply(args: Record<string, unknown>): Promise<ReplyAnswer>;
  // Ends the relay's process tree now, and starts no other.
  stopNow(): void;
  // Puts one session event, with `fields` in its body, on the broker post
  // chain, and returns at once.
  post(event: BrokerEvent, fields?: Record<string, unknown>): void;
}

export function startRelayClient(options: RelayClientOptions): RelayClient {
  const { channel, log } = options;
  const restartDelayMs = options.restartDelayMs ?? RESTART_DELAY_MS;
  const helperLimitMs = options.helperLimitMs ?? HELPER_LIMIT_MS;
  const logFile = join(options.childDir, RELAY_LOG_FILE);
  const env = relayEnvironmentOf(process.env, channel, options.sessionId, options.workdir);
  // The dependency helper's environment: the relay's, less the six names.
  const helperEnv = Object.fromEntries(Object.entries(env).filter(([name]) => !CHANNEL_ENVIRONMENT.includes(name)));
  const rootOfArgs = checkoutRootOf(channel.registration.args);
  const checkoutRoot = rootOfArgs === undefined ? undefined : resolve(options.workdir, rootOfArgs);
  let logBytes = 0;
  const rotate = () => {
    try {
      renameSync(logFile, `${logFile}.1`);
    } catch {
      // There was no log to rename, or it is held; lines go on into it.
    }
    logBytes = 0;
  };
  rotate();
  const writeLog = (chunk: Buffer) => {
    try {
      appendFileSync(logFile, chunk);
      logBytes += chunk.length;
      if (logBytes > LOG_ROTATE_BYTES) rotate();
    } catch {
      // A line the log could not take is lost; the relay goes on.
    }
  };
  let stopped = false;
  let child: ChildProcessWithoutNullStreams | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let replyTool: ReplyToolDefinition | null = null;
  // The reply call of the relay that is running and has answered
  // initialize, or null while none is.
  let replyCall: ((args: Record<string, unknown>) => Promise<ReplyAnswer>) | null = null;
  let settleReady: () => void = () => {};
  const ready = new Promise<void>((done) => { settleReady = done; });
  let settleRestored: () => void = () => {};
  const restored = new Promise<void>((done) => { settleRestored = done; });
  // The dependency helper while it runs, or null.
  let helperChild: ChildProcess | null = null;

  // The broker post chain: each post starts once the one before settled.
  let posting: Promise<void> = Promise.resolve();
  // One attempt's class, in the relay adapter's words: delivered, timeout,
  // network, or `status <n>`. No error's text is read, since it can echo the
  // request.
  const attemptPost = async (url: string, headers: Record<string, string>, body: string, raceMs: number): Promise<string> => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), raceMs);
    // The bound never holds the process open on its own.
    timer.unref();
    try {
      const res = await fetch(url, { method: "POST", headers, body, signal: stop.signal });
      // The answer's body is not read, and is cancelled so the connection frees.
      void res.body?.cancel().catch(() => {});
      return res.status >= 200 && res.status <= 299 ? "delivered" : `status ${res.status}`;
    } catch {
      return stop.signal.aborted ? "timeout" : "network";
    } finally {
      clearTimeout(timer);
    }
  };
  const postOnce = async (event: BrokerEvent, body: string): Promise<void> => {
    const adapter = await relayAdapter();
    const route = event === "UserPromptSubmit" ? "/mirror" : "/hook";
    const entry = adapter.RELAY_ENTRIES.find((e) => e.event === event && e.path === route);
    if (entry === undefined) return;
    const headers = adapter.relayHeadersOf(entry, {
      token: channel.token ?? "",
      sessionName: adapter.printableAsciiOrNull(channel.session),
      lineage: adapter.printableAsciiOrNull(channel.lineage),
      mirror: adapter.printableAsciiOrNull(channel.mirror) ?? "",
    });
    const url = (await brokerAddressOf(channel.brokerPort)) + entry.path;
    const outcome = await attemptPost(url, headers, body, entry.raceMs);
    if (outcome !== "delivered") writeLog(Buffer.from(`broker post ${adapter.relayEntryLabel(entry)} dropped: ${outcome}\n`));
  };
  const post = (event: BrokerEvent, fields: Record<string, unknown> = {}): void => {
    if (stopped) return;
    const body = JSON.stringify({ ...fields, hook_event_name: event, session_id: options.sessionId, cwd: options.workdir });
    posting = posting.then(() => postOnce(event, body)).catch((err: unknown) => {
      log(`a broker post of ${event} could not be made (${err instanceof Error ? err.name : "error"})`);
    });
  };

  // The dependency step, then the relay's start. Each restart comes back
  // here.
  const start = () => {
    if (stopped) return;
    const helper = checkoutRoot === undefined ? undefined : join(checkoutRoot, "install", "ensure-dependencies.mjs");
    if (checkoutRoot === undefined || helper === undefined || !existsSync(helper)) {
      settleRestored();
      startRelay();
      return;
    }
    // One line for a helper that stopped the start, then the next try.
    const failed = (what: string) => {
      settleRestored();
      if (stopped) return;
      log(`the dependency helper ${helper} ${what}, so the relay was not started, and the start is tried again in ${restartDelayMs} ms`);
      restartTimer = setTimeout(start, restartDelayMs);
    };
    const helperArgs = [helper, "--root", checkoutRoot, ...(underMarketplaces(checkoutRoot) && namesStore(helper) ? ["--store", join(dirname(channel.registration.file), "dependencies")] : [])];
    let proc: ChildProcess;
    try {
      proc = withOwnEnvironment(helperEnv, () => spawn(process.execPath, helperArgs, { cwd: options.workdir, env: helperEnv, stdio: ["ignore", "pipe", "pipe"], shell: false, windowsHide: true }));
    } catch (err) {
      failed(`could not be started (${(err as { code?: unknown } | null)?.code ?? "error"})`);
      return;
    }
    helperChild = proc;
    // The start is judged once, by the first of the helper's exit, its start
    // error and the limit; every later event is ignored.
    let judged = false;
    const judge = (verdict: () => void) => {
      if (judged) return;
      judged = true;
      clearTimeout(limit);
      verdict();
    };
    const limit = setTimeout(() => {
      judge(() => {
        endTree(proc);
        // A process the helper started can hold the output pipes past the
        // helper's end; closing them here lets nothing of this run wait on it.
        proc.stdout?.destroy();
        proc.stderr?.destroy();
        failed(`was still running at its limit of ${helperLimitMs} ms and was ended`);
      });
    }, helperLimitMs);
    // Output that arrives after an exit judged the start still goes to
    // relay.log; the limit closes the pipes.
    proc.stdout?.on("data", (chunk: Buffer) => writeLog(chunk));
    proc.stderr?.on("data", (chunk: Buffer) => writeLog(chunk));
    proc.on("error", (err) => {
      if (proc.pid === undefined) judge(() => failed(`could not be started (${String((err as { code?: unknown } | null)?.code ?? "error")})`));
    });
    // The verdict reads the exit, not the close, since the close waits for
    // every holder of the output pipes, the helper's own children included.
    proc.on("exit", (code, signal) => {
      if (helperChild === proc) helperChild = null;
      // A helper that never started is judged by its error.
      if (proc.pid === undefined) return;
      judge(() => {
        if (code !== 0) failed(`exited (${code ?? signal ?? "no code"})`);
        else {
          settleRestored();
          startRelay();
        }
      });
    });
  };

  const startRelay = () => {
    if (stopped) return;
    const { command, args } = channel.registration;
    let proc: ChildProcessWithoutNullStreams;
    try {
      proc = withOwnEnvironment(env, () => spawn(command, args, { cwd: options.workdir, env, stdio: ["pipe", "pipe", "pipe"], shell: false, windowsHide: true }));
    } catch (err) {
      log(`the relay could not be started (${(err as { code?: unknown } | null)?.code ?? "error"}), so it is tried again in ${restartDelayMs} ms`);
      restartTimer = setTimeout(start, restartDelayMs);
      return;
    }
    child = proc;
    let initialized = false;
    let listed = false;
    let buffered = "";
    // Set where a line passed LINE_MAX_CHARS, so its rest is dropped up to
    // the next line end rather than read as a line of its own.
    let discarding = false;
    // The code of an error that kept the relay from starting, for its close.
    let startError: string | null = null;
    // Writes one message to the relay's input. Where the input is not
    // writable, or the write throws or fails later, `failed` is told.
    const send = (message: Record<string, unknown>, failed: () => void = () => {}) => {
      if (!proc.stdin.writable) {
        failed();
        return;
      }
      try {
        proc.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`, (err) => {
          if (err) failed();
        });
      } catch {
        failed();
      }
    };
    // This relay's reply calls awaiting an answer, by request id. Ids 1 and
    // 2 are initialize and tools/list, so a reply call's id starts at 3.
    const pending = new Map<number, (answer: ReplyAnswer) => void>();
    let nextId = 3;
    const callOnThis = (args: Record<string, unknown>) => new Promise<ReplyAnswer>((done) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        done({ text: `The relay did not answer the reply call in ${REPLY_WAIT_MS} ms, so whether the reply was sent is not known.`, isError: true });
      }, REPLY_WAIT_MS);
      // The wait never holds the process open on its own.
      timer.unref();
      pending.set(id, (answer) => {
        clearTimeout(timer);
        pending.delete(id);
        done(answer);
      });
      // A call the relay's input cannot take was not sent, so it answers
      // RELAY_NOT_RUNNING at once rather than waiting out REPLY_WAIT_MS.
      send({ id, method: "tools/call", params: { name: RELAY_REPLY_TOOL, arguments: args } }, () => pending.get(id)?.({ text: RELAY_NOT_RUNNING, isError: true }));
    });
    const take = (message: unknown) => {
      if (!isRecord(message)) return;
      if (message.id === 1 && message.method === undefined) {
        initialized = true;
        // An answer from a relay the client already replaced or stopped
        // neither takes reply calls nor announces the session.
        if (!stopped && child === proc) {
          replyCall = callOnThis;
          post("SessionStart");
        }
        const result = isRecord(message.result) ? message.result : {};
        options.onInstructions(typeof result.instructions === "string" && result.instructions !== "" ? result.instructions : null);
        send({ method: "notifications/initialized" });
        send({ id: 2, method: "tools/list" });
        return;
      }
      if (message.id === 2 && message.method === undefined) {
        listed = true;
        replyTool = replyToolOf(isRecord(message.result) ? message.result.tools : undefined);
        if (initialized && listed) settleReady();
        return;
      }
      if (message.method === undefined && typeof message.id === "number" && pending.has(message.id)) {
        pending.get(message.id)?.(replyAnswerOf(message));
        return;
      }
      if (typeof message.method !== "string") return;
      if (message.id !== undefined) {
        if (message.method === "ping") send({ id: message.id, result: {} });
        else send({ id: message.id, error: { code: -32601, message: `the method ${message.method} is not served` } });
        return;
      }
      if (message.method === THREAD_METHOD) options.onThreadMessage(threadMessageOf(message.params));
    };
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk: string) => {
      buffered += chunk;
      for (let at = buffered.indexOf("\n"); at >= 0; at = buffered.indexOf("\n")) {
        const line = buffered.slice(0, at).trim();
        buffered = buffered.slice(at + 1);
        if (discarding) {
          discarding = false;
          continue;
        }
        if (line === "") continue;
        let message: unknown;
        try {
          message = JSON.parse(line);
        } catch {
          // A line that is not JSON is the relay's own noise; it is dropped.
          continue;
        }
        try {
          take(message);
        } catch (err) {
          log(`a message from the relay could not be taken: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      if (buffered.length > LINE_MAX_CHARS) {
        buffered = "";
        if (!discarding) log(`a line from the relay passed ${LINE_MAX_CHARS} characters with no line end, so it is dropped up to its next line end`);
        discarding = true;
      }
    });
    proc.stderr.on("data", (chunk: Buffer) => writeLog(chunk));
    proc.stdin.on("error", () => {
      // A write to a relay that ended is lost; its close starts the next.
    });
    proc.on("error", (err) => {
      // A relay that could not start ends in its close, which logs the code.
      if (proc.pid === undefined) startError = String((err as { code?: unknown } | null)?.code ?? "error");
    });
    proc.on("close", (code) => {
      if (child === proc) child = null;
      if (replyCall === callOnThis) replyCall = null;
      for (const settle of [...pending.values()]) settle({ text: RELAY_NOT_RUNNING, isError: true });
      if (stopped) return;
      if (startError !== null) log(`the relay could not be started (${startError}), and the same command starts again in ${restartDelayMs} ms`);
      else log(`the relay exited (${code ?? "no code"}), and the same command starts again in ${restartDelayMs} ms`);
      restartTimer = setTimeout(start, restartDelayMs);
    });
    send({ id: 1, method: "initialize", params: { protocolVersion: PROTOCOL_VERSIONS[0], capabilities: {}, clientInfo: CLIENT_INFO } });
  };

  const stopNow = () => {
    if (stopped) return;
    stopped = true;
    replyCall = null;
    settleRestored();
    if (restartTimer !== null) clearTimeout(restartTimer);
    if (helperChild !== null) endTree(helperChild);
    if (child !== null) endTree(child);
  };

  const callReply = async (args: Record<string, unknown>): Promise<ReplyAnswer> => replyCall === null ? { text: RELAY_NOT_RUNNING, isError: true } : await replyCall(args);

  start();
  return { restored, ready, replyTool: () => replyTool, callReply, stopNow, post };
}
