// The relay: the MCP channel server that runs as a stdio child of one Claude Code process.
//
// A channel server is never told what session it belongs to. The protocol hands it `content` and a
// `meta` bag it authors itself, and nothing anywhere in it carries a session ID or a name; a
// channel is a child of the *process*, so a `/clear` mints a new session underneath it without its
// knowing. That is the whole reason identity travels over hooks instead, and the reason this
// process joins the broker by the CHANNEL_PROCESS_TOKEN it inherited from the launch wrapper. The
// relay also tells the broker which session it serves, for a session whose hooks never reached the
// broker, from the variables a starter that is not Claude Code sets or else from the session file
// Claude Code keeps for its process; identity still reaches the broker over hooks first.
//
// Nothing is written to stdout: stdout is the protocol pipe. Diagnostics go to stderr.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import os from "node:os";
import path from "node:path";
import { DEFAULT_PORT } from "../broker/config.ts";
import { runDirectly } from "../broker/entrypoint.ts";
import { createBrokerClient, holdsControlCharacter } from "./broker.ts";
import type { BrokerClient, NotedStatus, ReplyOutcome, ReplyStatus, RestartOutcome } from "./broker.ts";
import {
  PermissionRequestNotificationSchema,
  UNREFERENCED_TIMERS,
  channelCapabilities,
  createPermissionKeeper,
  permissionNotification,
} from "./permission.ts";
import {
  INSTRUCTIONS,
  MAX_MENTION_LENGTH,
  MAX_REPLY_MENTIONS,
  REPLY_TOOL_NAME,
  RESTART_TOOL_NAME,
  TOOLS,
  channelNotification,
  isMentionList,
} from "./protocol.ts";
import { claudeProcessId, readAnnouncement } from "./session-file.ts";

/** The longest file path a reply may name, the same bound the broker reads a path under. */
const MAX_FILE_PATH_LENGTH = 1024;

/** What the model is told when its mentions argument is not a list the schema admits. */
export const MENTIONS_SHAPE_SENTENCE =
  `mentions must be a list of at most ${String(MAX_REPLY_MENTIONS)} display names, each a ` +
  `non-empty name of at most ${String(MAX_MENTION_LENGTH)} characters.`;

/**
 * The answer for a call the broker refused because it holds no session for this process, under the
 * opening its table uses. The broker holds none, for example, where the SessionStart hook never
 * reached it, or where the session it announced has ended. In the first case the broker may register the session
 * from a later hook post, under the late registration rule `docs/security-model.md` states. The
 * model can check none of that rule's conditions, so the answer offers one bounded try and says
 * what to expect if it fails, rather than restating the rule. A broker restart registers no
 * session, so the answer says not to call the restart tool or ask for a restart.
 */
function noSessionSentence(opening: string): string {
  return (
    `${opening}: the broker holds no session for this process, so there is no conversation. The ` +
    "broker may register this session from its next hook post, where this host's hooks post to " +
    "the broker, so this call is worth one more try after the next tool call. If that try gets " +
    "the same answer, do not keep retrying: the session may stay without a conversation until it " +
    "restarts. " +
    `A broker restart registers no session, so do not call ${RESTART_TOOL_NAME} or ask for a restart.`
  );
}

/** What the model is told when a reply had nowhere to land, or when nobody knows whether it landed. */
const REPLY_FAILURES: Record<string, string> = {
  "no-session": noSessionSentence("Not sent"),
  "no-thread": "Not sent: this session's conversation has not been opened yet.",
  failed: "Not sent: the broker could not post the message.",
  "too-large":
    "Not sent: this reply is too large for the broker to take. Nothing was posted. Send it again in shorter parts.",
  unconfirmed:
    "Not confirmed: the broker did not confirm what became of this reply, so it may be in this session's " +
    "conversation in whole, in part or not at all. Do not send the whole reply again. " +
    "Send one short message that says the reply before it may be cut short, and offer to repeat it.",
};

/**
 * What the model is told about one reply, from what the reply came to.
 *
 * Held apart from the server wiring so the mapping can be driven on its own: what a status becomes
 * is the whole of this tool's model-facing behavior, and `isError` is the load-bearing half of it.
 * An error is the signal that something is still owed, so it is set on every outcome that had
 * nowhere to land, on a reply that stopped partway and on one nobody can confirm, and withheld from
 * `still-posting`, whose messages may all be on their way.
 *
 * `report` is what the broker said about a sent reply's names: the ones that matched no single
 * account on this host's allowlist, and whether the conversation's ping window quieted the rest. Each adds one
 * sentence after the sent sentence and never an error, since the message is in the conversation and an
 * error would have the model send it again. An unresolved name is the model's own word handed
 * back, quoted as a JSON string so a name with spaces reads whole and any control character in
 * it is escaped rather than written into the result. On a failed reply it holds how many of the
 * reply's messages landed, where any did, and the words ask for the missing part alone. The rest is
 * called not confirmed rather than missing, because a post whose answer was lost may have landed. The
 * model never sees where the broker split its text, so the answer says how it splits and the safe
 * direction to be wrong in. A size alone would mislead: the broker breaks at paragraphs first, so a
 * message is often far shorter than its limit.
 */
export function replyToolResult(
  status: ReplyStatus,
  reason?: string,
  report?: { unresolved?: readonly string[]; quieted?: boolean; landed?: number; total?: number },
): CallToolResult {
  if (status === "sent") {
    const sentences = ["Sent to this session's conversation."];
    if (report?.unresolved !== undefined && report.unresolved.length > 0) {
      const names = report.unresolved.map((name) => JSON.stringify(name)).join(", ");
      sentences.push(`These names matched no single account on this host's allowlist and pinged nobody: ${names}.`);
    }
    if (report?.quieted === true) {
      sentences.push("The pings were quieted for volume, so the names were not pinged.");
    }
    return { content: [{ type: "text", text: sentences.join(" ") }] };
  }
  if (status === "still-posting") {
    // The broker was answering right up to the moment the wait ran out, so the messages may be
    // going up in the conversation now: sending them again is how the operator reads the whole answer
    // twice. The instruction leads, because it is the part that has to survive being skimmed.
    return {
      content: [
        {
          type: "text",
          text:
            "Do not send this message again. The broker is still posting it, so it may already " +
            "be in this session's conversation in whole or in part.",
        },
      ],
    };
  }
  if (status === "file-refused") {
    // The broker's sentence for why, carried as written, since it names what to fix and never the
    // file's path, only the session's own start directory where the file lies outside it. Without
    // one the model is still told the file was not attached and nothing posted.
    const text =
      typeof reason === "string"
        ? `Not sent: the file was not attached: ${reason}. Nothing was posted.`
        : "Not sent: the file was not attached. Nothing was posted.";
    return { content: [{ type: "text", text }], isError: true };
  }
  if (status === "failed" && report?.landed !== undefined && report.total !== undefined) {
    const text =
      `Partly sent: the first ${String(report.landed)} of ${String(report.total)} messages of this reply are in ` +
      "this session's conversation. The broker could not confirm the rest, which includes any attached file. " +
      "Do not send the whole reply again. Send on from where it stopped. The broker breaks a reply between " +
      "paragraphs where it can, so a message is often much shorter than its limit of about 1,900 characters. " +
      "Start from the earliest paragraph that could be missing, since repeated words cost less than lost ones.";
    return { content: [{ type: "text", text }], isError: true };
  }
  // Own properties only. `status` is a string off the wire, so a plain lookup would resolve
  // `constructor` or `toString` through the prototype chain and carry a function where the model
  // expects one of the sentences above.
  const text = Object.hasOwn(REPLY_FAILURES, status) ? REPLY_FAILURES[status] : REPLY_FAILURES.failed;
  return { content: [{ type: "text", text }], isError: true };
}

/** What the model is told when its noted argument is not a boolean. */
export const NOTED_SHAPE_SENTENCE = "noted must be true or false.";

/**
 * What the model is told when a noted close carries words. Refused rather than sent without them,
 * so no words are dropped without the model knowing.
 */
export const NOTED_WORDS_SENTENCE =
  "A noted close carries no message, file or mentions. Send the words with a plain reply, or call with noted alone.";

/**
 * What the model is told when a noted close was not marked. Each opens the same way, so the model
 * knows the mark did not land and can still answer in words.
 */
export const NOTED_FAILURES: Record<string, string> = {
  "no-session": noSessionSentence("Not marked"),
  "no-thread": "Not marked: this session's conversation has not been opened yet.",
  failed: "Not marked: the broker could not mark the messages.",
};

/**
 * What the model is told about one noted close, from what it came to.
 *
 * Only `noted` is no error. Every other outcome left the messages unmarked, and an error is what
 * invites the model to answer them in words instead. Nothing was posted on any of them.
 */
function notedToolResult(status: NotedStatus): CallToolResult {
  if (status === "noted") {
    return { content: [{ type: "text", text: "Nothing was posted. The messages this turn read are marked noted." }] };
  }
  // Own properties only, for the reason the reply's lookup gives: the status is a string off the
  // wire, and `constructor` must read as a failure rather than resolve through the prototype chain.
  const text = Object.hasOwn(NOTED_FAILURES, status) ? NOTED_FAILURES[status] : NOTED_FAILURES.failed;
  return { content: [{ type: "text", text }], isError: true };
}

/**
 * One call of the reply tool, from its arguments to what the model is told.
 *
 * Held apart from the server wiring, as the result mapping is, so the checks that answer the model
 * without asking the broker can be driven on their own. `watched` is whether this process holds a
 * process token from the launch wrapper. A call with `noted: true` is a noted close and goes to
 * `noted`; any other call is a reply and goes to `reply`.
 */
export async function replyToolCall(
  args: Record<string, unknown> | undefined,
  watched: boolean,
  reply: BrokerClient["reply"],
  noted: BrokerClient["noted"],
): Promise<CallToolResult> {
  // The noted argument is judged first, ahead of the message, since a noted close carries none. A
  // false one is the same as none. A true one beside any words is refused rather than sent without
  // them: a message that is not blank, whatever its type, a file key whatever it holds, or any
  // mentions but an empty list. A blank message and an empty list count as absent, since a model
  // passes them by habit. All of it is judged before the launch wrapper, as the reply's arguments are.
  const closeNoted = args?.noted;
  if (closeNoted !== undefined && typeof closeNoted !== "boolean") {
    return { content: [{ type: "text", text: NOTED_SHAPE_SENTENCE }], isError: true };
  }
  if (closeNoted === true) {
    const words = args?.message;
    const names = args?.mentions;
    if (
      (words !== undefined && !(typeof words === "string" && words.trim() === "")) ||
      args?.file !== undefined ||
      (names !== undefined && !(Array.isArray(names) && names.length === 0))
    ) {
      return { content: [{ type: "text", text: NOTED_WORDS_SENTENCE }], isError: true };
    }
    if (!watched) {
      return {
        content: [
          {
            type: "text",
            text: "Not marked: this session was not started through the launch wrapper, so it has no conversation.",
          },
        ],
        isError: true,
      };
    }
    return notedToolResult((await noted()).status);
  }
  const message = args?.message;
  if (typeof message !== "string" || message.trim() === "") {
    return { content: [{ type: "text", text: "reply needs a non-empty message." }], isError: true };
  }
  // Absent is no file. Present, only its shape is judged here, since the relay knows no session
  // and no disk: whether the path is absolute, local and inside the session's working directory
  // is the broker's to decide. Judged before the launch wrapper is, since the model can fix an
  // argument and cannot fix how its session was started.
  const file = args?.file;
  if (
    file !== undefined &&
    (typeof file !== "string" || file === "" || file.length > MAX_FILE_PATH_LENGTH || holdsControlCharacter(file))
  ) {
    return { content: [{ type: "text", text: "file must be a path of at most 1,024 characters." }], isError: true };
  }
  // Absent is no names. Present, only its shape is judged here, for the same reason the file's is:
  // which names match an account on the allowlist is the broker's to decide. Judged after the file
  // and before the launch wrapper, since the model can fix this argument too.
  const mentions = args?.mentions;
  if (mentions !== undefined && !isMentionList(mentions)) {
    return { content: [{ type: "text", text: MENTIONS_SHAPE_SENTENCE }], isError: true };
  }
  if (!watched) {
    // Answered here rather than by opening a socket the broker would have nothing to match: this
    // session was started without the launch wrapper, so no conversation exists anywhere for it.
    return {
      content: [
        {
          type: "text",
          text: "Not sent: this session was not started through the launch wrapper, so it has no conversation.",
        },
      ],
      isError: true,
    };
  }
  // Whatever chat_id was passed is left where it is. The broker routes by session, which is what
  // lets an unprompted reply, sent with no chat_id at all, still reach the right conversation.
  const result: ReplyOutcome = await reply(message, file, mentions);
  return replyToolResult(result.status, result.reason, {
    unresolved: result.unresolved,
    quieted: result.quieted,
    landed: result.landed,
    total: result.total,
  });
}

/** What the model is told when the restart tool was called by a session no broker watches. */
const RESTART_UNWATCHED: CallToolResult = {
  content: [
    {
      type: "text",
      text:
        "Not restarted: this session was not started through the launch wrapper, so it holds no " +
        "relay to the broker.",
    },
  ],
  isError: true,
};

/**
 * What the model is told about one restart request, from what it came to.
 *
 * Only the accepted answer is no error: it is the one outcome where the next step is to wait. A
 * refusal carries the broker's reason as written, because the reason names what to do about it,
 * and the broker already keeps message text out of it. A failure carries the relay's or the
 * broker's words for what went wrong, which never come from a message either.
 */
export function restartToolResult(outcome: RestartOutcome): CallToolResult {
  if (outcome.status === "restarting") {
    return {
      content: [
        {
          type: "text",
          text:
            "The broker is restarting onto the code and configuration on disk. This session's " +
            "relay and conversation reconnect on their own; wait before sending anything to the " +
            "conversation.",
        },
      ],
    };
  }
  if (outcome.status === "refused") {
    return { content: [{ type: "text", text: `Not restarted: ${outcome.reason}` }], isError: true };
  }
  return {
    content: [{ type: "text", text: `Not restarted: the broker did not decide (${outcome.error}).` }],
    isError: true,
  };
}

/**
 * The most of a notification's method name that is written, in code points, and the most distinct
 * names one relay process names at all.
 *
 * A line's length is never someone else's to choose, which is why the name is cut. The count bound
 * is what keeps the set below from being a map with nothing to remove it: past it the seam goes
 * quiet, having already recorded thirty-two methods nobody expected.
 */
const MAX_METHOD_LENGTH = 120;
const MAX_NAMED_METHODS = 32;

/**
 * Names every notification Claude Code sends that no registered handler claims, once each.
 *
 * What this channel carries is decided by Claude Code, not by this file, so a method arriving here
 * is one this relay does not implement. That makes this the one seam inside a session that can
 * report a capability the broker could be acting on and is not: a permission prompt resolved at the
 * console is invisible to the broker, and whether anything announces it is a question nothing else
 * observes.
 *
 * The method name is the whole record. A notification's params carry conversation content and this
 * line is written to disk, so nothing here reads them.
 *
 * Once per distinct name, because a notification that repeats every turn would otherwise restate
 * what its first line established. The writer is injected so the line can be read back without
 * capturing a process stream.
 */
export function unhandledNotifications(
  write: (line: string) => void,
): (notification: { method: string }) => Promise<void> {
  const named = new Set<string>();
  return (notification) => {
    const method = [...notification.method].slice(0, MAX_METHOD_LENGTH).join("");
    if (named.has(method) || named.size >= MAX_NAMED_METHODS) return Promise.resolve();
    named.add(method);
    write(`relay: unhandled notification ${method}\n`);
    return Promise.resolve();
  };
}

function port(env: NodeJS.ProcessEnv): number {
  const raw = env.CHANNEL_BROKER_PORT?.trim();
  if (!raw) return DEFAULT_PORT;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 && value <= 65535 ? value : DEFAULT_PORT;
}

export async function startRelay(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const processToken = env.CHANNEL_PROCESS_TOKEN?.trim();
  if (!processToken) {
    // A session started without the launch wrapper is not being watched. The server still runs, so
    // the reply tool exists and reports honestly rather than the session failing to start.
    process.stderr.write("relay: no CHANNEL_PROCESS_TOKEN, this session is not being watched\n");
  }

  const server = new Server(
    { name: "channel-relay", version: "0.1.0" },
    {
      capabilities: { experimental: channelCapabilities(Boolean(processToken)), tools: {} },
      instructions: INSTRUCTIONS,
    },
  );

  // The claude process this relay serves, whose session file Claude Code keeps under `.claude` in
  // the home folder. The plugin's launcher passes the process id, since it stands between that
  // process and this one; a relay registered directly is the claude process's own child. A starter
  // that sets `CHANNEL_SESSION_ID` names its session itself, and this process id is then unused.
  const claudePid = claudeProcessId(env.CHANNEL_CLAUDE_PID, process.ppid);

  const broker = createBrokerClient({
    port: port(env),
    processToken: processToken ?? "",
    // Inherited from the launcher beside the token, as the SessionStart hook inherits them. The
    // client sends each on its stream request where it is printable ASCII.
    sessionName: env.CHANNEL_SESSION,
    lineage: env.CHANNEL_LINEAGE,
    onMessage: (text, chatId, attribution) => {
      // Fire and forget: an inbound message is not something the broker waits on, and a failed
      // write must not take the pipe down.
      void server.notification(channelNotification(text, chatId, attribution)).catch((error: unknown) => {
        process.stderr.write(`relay: could not deliver a channel message: ${String(error)}\n`);
      });
    },
    onVerdict: (verdict) => {
      // Fire and forget, for the same reason an inbound message is: the operator's answer is not
      // something the broker waits on, and a failed write must not take the pipe down. The keeper
      // forgets the prompt once the verdict is sent, and offers it again where the send failed.
      void keeper.verdict(verdict.requestId, () => server.notification(permissionNotification(verdict)));
    },
    onConnected: () => keeper.connected(),
    onTurnEnded: (at) => keeper.turnEnded(at),
    log: (message) => process.stderr.write(`${message}\n`),
    // Read afresh at each announcement, from the starter's variables where `CHANNEL_SESSION_ID` is
    // set and from Claude Code's session file otherwise, so the client tells the broker what the
    // source says then. The home folder is resolved only for the file, at each attempt, so an
    // account with none fails an attempt and never the relay's start, and reads as no file, so the
    // client still writes its once-per-connection line.
    announcement: () => readAnnouncement(env, claudePid, () => path.join(os.homedir(), ".claude", "sessions")),
  });

  // Holds each permission prompt until it is answered or the session's turn ends, and offers it to
  // the broker until the broker takes it. The client above reaches it only from a stream line or a
  // prompt, each of which arrives after both are built.
  const keeper = createPermissionKeeper({
    offer: (prompt, again) => broker.permissionRequest(prompt, again),
    timers: UNREFERENCED_TIMERS,
    now: Date.now,
    retryMs: broker.permissionRetryMs,
    log: (line) => process.stderr.write(`${line}\n`),
  });

  if (processToken) {
    // Registered with the capability above and never without it. The prompt is handed to the
    // keeper, which offers it to the broker and never decides it: this process is a child of the
    // session the prompt is about, so it is the last thing that should be deciding whether the tool
    // call is allowed.
    server.setNotificationHandler(PermissionRequestNotificationSchema, (notification) => {
      const params = notification.params;
      keeper.hold({
        requestId: params.request_id,
        toolName: params.tool_name,
        description: params.description ?? "",
        inputPreview: params.input_preview ?? "",
      });
    });
  }

  server.fallbackNotificationHandler = unhandledNotifications((line) => process.stderr.write(line));

  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [...TOOLS] }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === RESTART_TOOL_NAME) {
      // Answered here for the same reason a reply is: a session started without the launch wrapper
      // holds no pipe, so the broker would refuse the ask before deciding it.
      if (!processToken) return RESTART_UNWATCHED;
      return restartToolResult(await broker.restart());
    }
    if (request.params.name !== REPLY_TOOL_NAME) {
      return { content: [{ type: "text", text: `Unknown tool ${request.params.name}.` }], isError: true };
    }
    return replyToolCall(request.params.arguments, Boolean(processToken), broker.reply, broker.noted);
  });

  // The stream is opened only once the connection is initialized. Claude Code probes a stdio
  // server's protocol revision by starting it, closing it, and respawning it pinned to the legacy
  // one; the probed process never gets this far, so it never registers a pipe whose closing the
  // broker would read as the session dying.
  server.oninitialized = (): void => {
    if (processToken) broker.start();
  };
  // A relay whose starter named its session in `CHANNEL_SESSION_ID` ends with its client: such a
  // starter owns this process. It ends where its input ends, which the stdio transport never
  // reports, and where the transport closes, which pauses the input so its end never comes. Either
  // way it stops its stream first, so the broker reads the session as gone, and exits 0 once,
  // whatever closed the transport, an error that closes it included: the starter that owns it reads
  // the exit, not its code, and owns the relay's lifetime. A relay without the variable keeps its
  // existing behavior and stays up: its starter's lifetime is not tied to its input.
  const endsWithClient = "CHANNEL_SESSION_ID" in env;
  let ending = false;
  const endWithClient = (): void => {
    if (ending) return;
    ending = true;
    broker.stop();
    process.exit(0);
  };
  server.onclose = (): void => {
    broker.stop();
    if (endsWithClient) endWithClient();
  };
  if (endsWithClient) process.stdin.once("end", endWithClient);

  await server.connect(new StdioServerTransport());
}

// Claude Code, or another program that starts a session, runs this as a child process. The guard
// is what lets a test import the module without it seizing stdio, which is the MCP pipe.
if (runDirectly(import.meta.url)) {
  await startRelay();
}
