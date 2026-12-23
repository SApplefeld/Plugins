// The transport implemented against Discord's HTTP API, with the HTTP client itself injected.
//
// This file holds the wire shape: routes, request bodies, and the header parsing that turns a
// response into a rate-limit observation. It deliberately imports no Discord library, so the shape
// of every outgoing write is testable without a token, a network, or a gateway connection.
import { randomBytes } from "node:crypto";
import type {
  CallOutcome,
  ChannelPins,
  DiscordTransport,
  HistoryMessage,
  InteractionResponder,
  MessageFacts,
  MessageReactions,
  MessageReader,
  RateLimitObservation,
  ThreadMessage,
  ThreadHistoryReader,
  ThreadMessageDeleter,
  ThreadMessenger,
  ThreadTyping,
} from "./transport.ts";
import { HISTORY_PAGE_SIZE, NO_RATE_INFO } from "./transport.ts";

/**
 * What one HTTP request produced. A refusal for rate limiting is its own result, never an error.
 *
 * `unanswered` is present on a request that did not succeed and that Discord may have acted on all
 * the same, since a try of it was sent and its answer was lost or was a 5xx.
 */
export type RawResult = (
  | {
      kind: "response";
      status: number;
      /** Case-insensitive header lookup, as a fetch Headers object provides. */
      header: (name: string) => string | null;
      /** The parsed JSON body, or null when the response had none. */
      body: unknown;
    }
  | { kind: "rate-limited"; retryAfterMs: number }
  | { kind: "failed"; error: string }
) & { unanswered?: true };

export type RawRequest = (input: {
  route: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Absent on the verbs that carry none: the pin read, the pin, and the unpin. */
  body?: Record<string, unknown>;
  /**
   * Absent, never an empty list, on every write but a post that carries a file. A file makes the
   * request a multipart one, with `body` riding along as its JSON part.
   */
  files?: readonly { name: string; data: Uint8Array; contentType: string }[];
}) => Promise<RawResult>;

/**
 * No mention class is ever resolved from the content of any message this bot writes.
 *
 * A session name and a tool name arrive from a local process that can announce itself as
 * `@everyone`, and the text of a card is assembled from them. An empty `parse` list is what makes
 * every such string inert: it renders as the characters it contains and pings nobody. The only
 * mentions any write resolves are roster IDs the broker itself placed on a users whitelist beside
 * this list, in `postToThread` below: the operators on an alert, and the roster members a reply's
 * resolved list names, each under a per-thread window. Every other write carries this list alone.
 */
const NO_MENTIONS = { parse: [] as string[] };

/**
 * SUPPRESS_EMBEDS. A bare URL in a session or tool name still auto-links after the renderer has
 * escaped the markdown around it, and an unfurled embed means Discord's crawler fetches whatever
 * host the name named. Suppressing embeds keeps a card from reaching out to an attacker's server.
 */
const SUPPRESS_EMBEDS = 4;

/**
 * A fresh nonce for one thread message: 24 random hex characters, inside the 25 Discord allows.
 *
 * Discord answers a post whose nonce it has seen in the past few minutes with the message it already
 * made. So a post sent again under its first nonce, because its answer was lost, makes one message
 * inside that time. The REST client's repeats always keep it, and so do the repeats that go through
 * `postThroughRateLimits` and the router's one retry of a run that landed nothing. A caller that
 * posts again with no nonce makes a second message. Two messages never share one, since Discord
 * would drop the second.
 */
export function postNonce(): string {
  return randomBytes(12).toString("hex");
}

/**
 * The longest wait any layer above this file can act on.
 *
 * A wait is read for two decisions and neither one moves past this value. The router stops a run
 * rather than sit out more than `MAX_RUN_WAIT_MS` of refusals across it, and a budget holds its
 * bucket blocked for exactly as long as the wait it was handed names. So a larger number carries
 * no more information than this one and carries a hazard instead: a `blockedUntil` far enough in
 * the future is a block no clock reaches, and the bucket then refuses every write it is asked for
 * until the process restarts. On the create-message bucket that is every reply, every notice, and
 * every permission alert for the life of the broker. adapter.test.ts pins this against the router's
 * cap, because two literals with nothing holding them together are two literals that drift.
 */
export const MAX_USABLE_WAIT_MS = 60_000;

/**
 * Seconds on the wire, milliseconds everywhere above this file, bounded like every other wait here.
 *
 * The bounding happens after the multiplication rather than before it, because the multiplication
 * is itself a producer: `1e306` is a finite number of seconds and an infinite number of
 * milliseconds. Text that is not a number at all stays null, which is a different answer from a
 * wait of zero: null is what tells the budget this response said nothing about its bucket.
 */
function secondsToMs(raw: string | null): number | null {
  if (raw === null) return null;
  const seconds = Number(raw);
  return Number.isFinite(seconds) ? usableWaitMs(seconds * 1000) : null;
}

/**
 * A reported rate-limit wait, reduced to a number the layers above can do arithmetic with:
 * milliseconds, never negative, never `NaN` or infinite, and never longer than
 * `MAX_USABLE_WAIT_MS`.
 *
 * The value arrives from Discord or from the library that speaks to it, so neither its shape nor
 * its size is this process's to assume, and both fail the same way. Folded into a budget the wait
 * becomes a `blockedUntil`, and a `blockedUntil` no clock reaches drops every later write that
 * bucket pays for until the process restarts. A non-finite value reaches that state on shape alone:
 * it passes a `> 0` test, so a blind-fallback branch does not catch it, and it fails every `>` a cap
 * is checked with, so no cap catches it either. A merely enormous one reaches it on size, with
 * nothing overflowing anywhere. Zero is the answer an absent wait already gives, and a refusal
 * naming no usable wait is sat out blind by the router.
 *
 * Exported because two other producers hand a wait to the same budgets and the same retry loop: the
 * discord.js boundary, which reports its own refusal in milliseconds, and the thread writer, whose
 * pre-flight refusal computes the wait off a bucket rather than reading it off the wire.
 */
export function usableWaitMs(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(Math.max(raw, 0), MAX_USABLE_WAIT_MS);
}

function count(raw: string | null): number | null {
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : null;
}

function observe(header: (name: string) => string | null): RateLimitObservation {
  return {
    remaining: count(header("x-ratelimit-remaining")),
    resetAfterMs: secondsToMs(header("x-ratelimit-reset-after")),
    retryAfterMs: null,
  };
}

/**
 * A 429's wait, preferring the body's `retry_after` and falling back to the `Retry-After` header.
 *
 * Every path returns a usable wait, because this is the value a 429 hands straight to the budget
 * that a reply, a notice, and a permission alert all spend. The bounding sits after the conversion
 * from seconds for the reason it does in `secondsToMs`: the conversion is where a finite number of
 * seconds becomes an infinite number of milliseconds.
 */
function retryAfterMs(result: {
  header: (name: string) => string | null;
  body: unknown;
}): number {
  const body = result.body;
  if (typeof body === "object" && body !== null && "retry_after" in body) {
    const seconds = Number((body as Record<string, unknown>).retry_after);
    if (Number.isFinite(seconds)) return usableWaitMs(seconds * 1000);
  }
  return secondsToMs(result.header("retry-after")) ?? 0;
}

function readId(body: unknown, field = "id"): string | null {
  if (typeof body !== "object" || body === null) return null;
  const value = (body as Record<string, unknown>)[field];
  return typeof value === "string" ? value : null;
}

/**
 * One page of the channel's pin list, as the route answers it: `{ items, has_more }`, where each
 * item carries the pinned message under `message`. An item whose message carries no readable id is
 * dropped rather than guessed at; a body that is not a page at all is no page, which the caller
 * reports as a refusal rather than as an empty channel.
 */
function readPinPage(body: unknown): { messageIds: string[]; hasMore: boolean } | null {
  if (typeof body !== "object" || body === null) return null;
  const page = body as Record<string, unknown>;
  if (!Array.isArray(page.items)) return null;
  const messageIds: string[] = [];
  for (const item of page.items) {
    if (typeof item !== "object" || item === null) continue;
    const messageId = readId((item as Record<string, unknown>).message);
    if (messageId !== null) messageIds.push(messageId);
  }
  return { messageIds, hasMore: page.has_more === true };
}

/** Discord's message type for a reply, and its reference type for a forward. */
const REPLY_MESSAGE_TYPE = 19;
const FORWARD_REFERENCE_TYPE = 1;

/** An ISO 8601 time as epoch milliseconds, or null for anything that is not a readable time. */
function readTime(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : null;
}

/**
 * One message object's facts, each field's type checked before it is read, or null where any the
 * answer needs is missing or of another type. The body is untrusted JSON: a field read without its
 * check would carry whatever Discord, or anything between it and this process, put there.
 */
function readFacts(body: unknown): MessageFacts | null {
  if (typeof body !== "object" || body === null) return null;
  const message = body as Record<string, unknown>;
  const author = message.author;
  if (typeof author !== "object" || author === null) return null;
  const { id, username, global_name: globalName, bot } = author as Record<string, unknown>;
  if (typeof id !== "string" || typeof username !== "string") return null;
  if (globalName !== undefined && globalName !== null && typeof globalName !== "string") return null;
  if (typeof message.content !== "string") return null;
  const createdAt = readTime(message.timestamp);
  if (createdAt === null) return null;
  const edited = message.edited_timestamp;
  const editedAt = edited === undefined || edited === null ? null : readTime(edited);
  if (editedAt === null && edited !== undefined && edited !== null) return null;
  const listed = (value: unknown): number => (Array.isArray(value) ? value.length : 0);
  return {
    authorId: id,
    authorName: typeof globalName === "string" && globalName !== "" ? globalName : username,
    authorBot: bot === true,
    createdAt,
    editedAt,
    content: message.content,
    files: listed(message.attachments) + listed(message.embeds),
  };
}

/**
 * A message read by id, with the message it replies to. A reply is a message of the reply type
 * whose reference names a message and is not a forward. Discord sends the replied-to message inline
 * as `referenced_message`, and null there where it is deleted; an inline object that does not read
 * as a message is taken as absent, so the caller reads it on its own.
 */
function readThreadMessage(body: unknown): ThreadMessage | null {
  const facts = readFacts(body);
  if (facts === null) return null;
  const message = body as Record<string, unknown>;
  const reference = message.message_reference;
  if (message.type !== REPLY_MESSAGE_TYPE || typeof reference !== "object" || reference === null) {
    return { ...facts, reply: null };
  }
  const { message_id: messageId, type } = reference as Record<string, unknown>;
  if (typeof messageId !== "string" || type === FORWARD_REFERENCE_TYPE) return { ...facts, reply: null };
  const inline = message.referenced_message;
  const referenced = inline === null ? "deleted" : readFacts(inline);
  return { ...facts, reply: { messageId, referenced } };
}

/**
 * One page of a thread's history, as the route answers it: a list of message objects, newest first.
 * An element is read by `readFacts` with its id and its channel id, and one missing any of them is
 * left out rather than guessed at, while `returned` counts every element the list held. A body that
 * is not a list is no page, which the caller reports as a refusal rather than as an empty thread.
 */
function readHistoryPage(
  body: unknown,
): { messages: HistoryMessage[]; returned: number; lastId: string | null } | null {
  if (!Array.isArray(body)) return null;
  const messages: HistoryMessage[] = [];
  for (const element of body) {
    const facts = readFacts(element);
    const messageId = readId(element);
    const channelId = readId(element, "channel_id");
    if (facts === null || messageId === null || channelId === null) continue;
    messages.push({ ...facts, messageId, channelId });
  }
  const last: unknown = body.length === 0 ? null : body[body.length - 1];
  return { messages, returned: body.length, lastId: readId(last) };
}

/** How much of Discord's own refusal message rides in an outcome, past which a log line is noise. */
const MAX_REASON_CHARS = 120;

/**
 * Discord's own reason for a refusal, as `(<code>: <message>)`, and null for a body that does not
 * carry both. The code is the thing to look up and the message is what makes the line readable
 * without one, which is the difference between a refusal diagnosable from the log and one that
 * takes a live probe.
 *
 * The message is network-supplied text reaching two sinks, the broker's log and the reply result the
 * relay hands back to the session that asked for the write. Both take it because it is Discord's own
 * fixed error catalog, stripped to printable ASCII and bounded; nothing else about the body is read.
 * A message with nothing printable in it leaves no reason at all, so the error stays the bare status
 * rather than an empty parenthetical.
 */
function refusalReason(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const refusal = body as Record<string, unknown>;
  if (typeof refusal.code !== "number" || typeof refusal.message !== "string") return null;
  const message = refusal.message.replace(/[^\x20-\x7E]/gu, "").slice(0, MAX_REASON_CHARS);
  if (message === "") return null;
  return `(${String(refusal.code)}: ${message})`;
}

/**
 * Discord's JSON error code from a refusal's body, and undefined for a body that carries no numeric
 * one. Read apart from `refusalReason`, which needs a readable message as well: a caller deciding
 * what a refusal means needs the code whether or not the message survives the strip.
 */
function refusalCode(body: unknown): number | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const code = (body as Record<string, unknown>).code;
  return typeof code === "number" ? code : undefined;
}

/** Folds one request into an outcome, leaving the caller to read the body of a successful one. */
function classify(result: RawResult): CallOutcome<unknown> {
  const outcome = classifyAnswer(result);
  return outcome.status !== "ok" && result.unanswered === true
    ? { ...outcome, unanswered: true }
    : outcome;
}

function classifyAnswer(result: RawResult): CallOutcome<unknown> {
  if (result.kind === "failed") {
    return { status: "failed", error: result.error, rate: NO_RATE_INFO };
  }
  if (result.kind === "rate-limited") {
    return {
      status: "rate-limited",
      rate: { ...NO_RATE_INFO, retryAfterMs: usableWaitMs(result.retryAfterMs) },
    };
  }
  const rate = observe(result.header);
  if (result.status === 429) {
    return { status: "rate-limited", rate: { ...rate, retryAfterMs: retryAfterMs(result) } };
  }
  if (result.status === 401) {
    return { status: "failed", error: "the bot token was rejected", rate, fatal: true, permanent: true };
  }
  if (result.status >= 400 && result.status < 500) {
    // Discord refused the request, not the moment. Retrying it unchanged writes forever, and a
    // 404 says the identifier the call carried no longer names anything. The reason rides along
    // when the body carries one, because a refusal of the request is one a reader has to fix, and
    // so does Discord's code, which tells a caller what was refused.
    const reason = refusalReason(result.body);
    const code = refusalCode(result.body);
    return {
      status: "failed",
      error: reason === null ? `HTTP ${result.status}` : `HTTP ${result.status} ${reason}`,
      rate,
      permanent: true,
      missing: result.status === 404,
      ...(code === undefined ? {} : { code }),
    };
  }
  if (result.status < 200 || result.status >= 300) {
    return { status: "failed", error: `HTTP ${result.status}`, rate };
  }
  return { status: "ok", value: result.body, rate };
}

/**
 * Interaction callback types, from Discord's own numbering: 4 is a message the caller composes and
 * 6 acknowledges a component press leaving the message as it is.
 */
const CHANNEL_MESSAGE_WITH_SOURCE = 4;
const DEFERRED_MESSAGE_UPDATE = 6;

/** EPHEMERAL. A message flagged with it is visible only to the user whose press provoked it. */
const EPHEMERAL = 64;

/**
 * The interaction callback route, implemented against the same injected HTTP client every other
 * write here uses.
 *
 * Separate from `createDiscordTransport` because it is a separate rate surface and its caller
 * budgets it separately: a callback and a message write report their limits independently, so a
 * budget folding them together would let one route's headroom clear the other's block. The route
 * takes the interaction's own id and token rather than a channel, and the token is a credential for
 * that one interaction, so it is never logged.
 */
export function createInteractionResponder(request: RawRequest): InteractionResponder {
  async function callback(
    interactionId: string,
    token: string,
    body: Record<string, unknown>,
  ): Promise<CallOutcome<null>> {
    const answered = classify(
      await request({
        route: `/interactions/${interactionId}/${token}/callback`,
        method: "POST",
        body,
      }),
    );
    return answered.status === "ok" ? { status: "ok", value: null, rate: answered.rate } : answered;
  }

  return {
    acknowledge: ({ interactionId, token }) =>
      callback(interactionId, token, { type: DEFERRED_MESSAGE_UPDATE }),

    ephemeral: ({ interactionId, token, text }) =>
      callback(interactionId, token, {
        type: CHANNEL_MESSAGE_WITH_SOURCE,
        // The same two suppressions every write in this file carries. The text is broker-composed,
        // but the flags are a property of the route rather than of one message's provenance.
        data: { content: text, allowed_mentions: NO_MENTIONS, flags: EPHEMERAL | SUPPRESS_EMBEDS },
      }),
  };
}

export type AdapterOptions = {
  /** The host's channel. Every thread this broker owns is opened in it. */
  channelId: string;
  request: RawRequest;
};

export function createDiscordTransport(
  options: AdapterOptions,
): DiscordTransport &
  ThreadMessenger &
  ChannelPins &
  MessageReactions &
  ThreadTyping &
  MessageReader &
  ThreadMessageDeleter &
  ThreadHistoryReader {
  const { channelId, request } = options;

  async function write(
    route: string,
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    file?: { name: string; data: Uint8Array; contentType: string },
  ): Promise<CallOutcome<unknown>> {
    // `files` is left off entirely when there is no file, as `body` is left off the verbs that
    // carry none.
    return classify(
      await request({ route, method, body, ...(file === undefined ? {} : { files: [file] }) }),
    );
  }

  return {
    postCard: async ({ card }): Promise<CallOutcome<{ messageId: string }>> => {
      const posted = await write(`/channels/${channelId}/messages`, "POST", {
        content: card,
        allowed_mentions: NO_MENTIONS,
        flags: SUPPRESS_EMBEDS,
      });
      if (posted.status !== "ok") return posted;

      const messageId = readId(posted.value);
      if (messageId === null) {
        return { status: "failed", error: "the posted message carried no id", rate: posted.rate };
      }
      return { status: "ok", value: { messageId }, rate: posted.rate };
    },

    openThread: async ({ messageId, name }): Promise<CallOutcome<{ threadId: string }>> => {
      // The auto-archive window is the longest Discord offers, in minutes, from the documented set
      // 60 / 1440 / 4320 / 10080. Left unset, a thread takes the channel's default, commonly one
      // day. Nothing this broker writes counts as thread activity, since the card is edited in the
      // parent channel, so the window runs from creation: at the default, a session running
      // overnight drops out of the active thread list that is the whole dashboard, and an archived
      // thread cannot be renamed, so its state silently stops updating.
      const opened = await write(
        `/channels/${channelId}/messages/${messageId}/threads`,
        "POST",
        { name, auto_archive_duration: 10080 },
      );
      if (opened.status !== "ok") return opened;

      const threadId = readId(opened.value);
      if (threadId === null) {
        return { status: "failed", error: "the opened thread carried no id", rate: opened.rate };
      }
      return { status: "ok", value: { threadId }, rate: opened.rate };
    },

    // The card lives in the parent channel, so it is edited there.
    editCard: async ({ messageId, card }): Promise<CallOutcome<null>> => {
      const edited = await write(`/channels/${channelId}/messages/${messageId}`, "PATCH", {
        content: card,
        allowed_mentions: NO_MENTIONS,
        flags: SUPPRESS_EMBEDS,
      });
      return edited.status === "ok" ? { status: "ok", value: null, rate: edited.rate } : edited;
    },

    // A channel modification carries the name alone. `allowed_mentions` is a message field: a
    // thread title resolves no mentions whatever it contains, and sending the field on a route
    // that does not define it risks a rejected rename in exchange for nothing.
    renameThread: async ({ threadId, name }): Promise<CallOutcome<null>> => {
      const renamed = await write(`/channels/${threadId}`, "PATCH", { name });
      return renamed.status === "ok" ? { status: "ok", value: null, rate: renamed.rate } : renamed;
    },

    // A thread is a channel, so a message posted into one goes to the same route the card does,
    // addressed to the thread instead of the parent. It carries the same two suppressions every
    // other write here does: the text is Claude's own output, steered by whatever arrived from
    // Discord, so it is no more trusted than a session name.
    postToThread: async ({
      threadId,
      text,
      mentionUserIds,
      file,
      nonce = postNonce(),
    }): Promise<CallOutcome<{ messageId: string | null }>> => {
      const posted = await write(
        `/channels/${threadId}/messages`,
        "POST",
        {
          content: text,
          // The empty `parse` list still stands: no mention class is resolved from the content, so
          // `@everyone`, `@here`, a role, and any user the text happens to name all stay inert. A
          // caller adds roster IDs to the users list, which is a whitelist and not a widening: an
          // alert names the operators, and a reply names the roster members its resolved list
          // matched, each under a per-thread window, and the broker placed every one of them.
          // Those IDs are the only mentions Discord will resolve, and the renderer has escaped the
          // mention syntax out of every untrusted field, so the only mentions in the message are
          // the ones the broker wrote. An empty list resolves nobody, as an absent one does.
          allowed_mentions:
            mentionUserIds === undefined || mentionUserIds.length === 0
              ? NO_MENTIONS
              : { ...NO_MENTIONS, users: [...mentionUserIds] },
          flags: SUPPRESS_EMBEDS,
          // Built into the body once, so every repeat the REST client makes of this request carries
          // the same one. A repeat of a message Discord already made comes back as a 2xx with that
          // message, which reads here as landed.
          nonce,
          enforce_nonce: true,
        },
        file,
      );
      if (posted.status !== "ok") return posted;

      // Unlike postCard, a body with no readable id is not a failure: the message already landed
      // in the thread, the id only feeds the append optimization, and reporting a landed write as
      // failed is what invites the caller to resend text the operator can already see.
      return { status: "ok", value: { messageId: readId(posted.value) }, rate: posted.rate };
    },

    // The edit counterpart to postToThread: it rewrites a message this bot already posted into the
    // thread rather than posting a new one, on the same route `editCard` uses with the thread as
    // the channel. It carries the same two suppressions every write in this file does, for the same
    // reason: the text being replaced in is Claude's own output, steered by whatever arrived from
    // Discord, and no more trusted than a session name.
    editInThread: async ({ threadId, messageId, text, components }): Promise<CallOutcome<null>> => {
      const edited = await write(`/channels/${threadId}/messages/${messageId}`, "PATCH", {
        content: text,
        allowed_mentions: NO_MENTIONS,
        flags: SUPPRESS_EMBEDS,
        // Sent only when the caller named rows, an empty array included: an omitted field leaves
        // the message's existing rows alone, which is what an edit that is only rewriting text
        // means, while `[]` is what takes them off.
        ...(components === undefined ? {} : { components }),
      });
      return edited.status === "ok" ? { status: "ok", value: null, rate: edited.rate } : edited;
    },

    archiveThread: async ({ threadId }): Promise<CallOutcome<null>> => {
      const archived = await write(`/channels/${threadId}`, "PATCH", { archived: true });
      return archived.status === "ok"
        ? { status: "ok", value: null, rate: archived.rate }
        : archived;
    },

    // A thread is a channel, so it is read on the channel route by its own id, with no body. Only
    // whether the read was answered matters to the caller, so nothing is read from the body.
    threadExists: async ({ threadId }): Promise<CallOutcome<null>> => {
      const read = await write(`/channels/${threadId}`, "GET");
      return read.status === "ok" ? { status: "ok", value: null, rate: read.rate } : read;
    },

    // The pin routes are the message-scoped ones under `/messages/pins` rather than the legacy
    // `/channels/{id}/pins/{id}`. The legacy pair answers `403 Missing Permissions` to a bot holding
    // Manage Messages without Pin Messages, which names a permission the operator has granted, while
    // these accept either bit. The read needs neither.
    listPins: async (): Promise<
      CallOutcome<{ messageIds: readonly string[]; hasMore: boolean }>
    > => {
      const listed = await write(`/channels/${channelId}/messages/pins`, "GET");
      if (listed.status !== "ok") return listed;

      const page = readPinPage(listed.value);
      if (page === null) {
        // Reported permanent because the shape is the route's own: a response that is not a page is
        // one a later identical read answers the same way, and a caller that treats it as an empty
        // channel would pin messages that are already pinned, each of which writes a system message.
        return {
          status: "failed",
          error: "the pin list was not a page",
          rate: listed.rate,
          permanent: true,
        };
      }
      return { status: "ok", value: page, rate: listed.rate };
    },

    pin: async ({ messageId }): Promise<CallOutcome<null>> => {
      const pinned = await write(`/channels/${channelId}/messages/pins/${messageId}`, "PUT");
      return pinned.status === "ok" ? { status: "ok", value: null, rate: pinned.rate } : pinned;
    },

    unpin: async ({ messageId }): Promise<CallOutcome<null>> => {
      const unpinned = await write(`/channels/${channelId}/messages/pins/${messageId}`, "DELETE");
      return unpinned.status === "ok"
        ? { status: "ok", value: null, rate: unpinned.rate }
        : unpinned;
    },

    // The reaction routes, one PUT and one DELETE on the same path: Discord names this bot's own
    // reaction as `@me`, so adding and removing never need this bot's user id. The emoji rides
    // percent-encoded in the path, which is where a raw unicode character such as an emoji has to
    // go on this route; Discord accepts no other form there.
    addReaction: async ({ threadId, messageId, emoji }): Promise<CallOutcome<null>> => {
      const added = await write(
        `/channels/${threadId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`,
        "PUT",
      );
      return added.status === "ok" ? { status: "ok", value: null, rate: added.rate } : added;
    },

    removeReaction: async ({ threadId, messageId, emoji }): Promise<CallOutcome<null>> => {
      const removed = await write(
        `/channels/${threadId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`,
        "DELETE",
      );
      return removed.status === "ok" ? { status: "ok", value: null, rate: removed.rate } : removed;
    },

    // The typing indicator. A thread is a channel, so this is the same route a direct-message
    // client calls; it carries no body and nothing is read back from it.
    sendTyping: async ({ threadId }): Promise<CallOutcome<null>> => {
      const sent = await write(`/channels/${threadId}/typing`, "POST");
      return sent.status === "ok" ? { status: "ok", value: null, rate: sent.rate } : sent;
    },

    // One message read by id, in the thread named, with no body. A 404 reaches the caller as a
    // missing message, and an answer that is not a readable message as a permanent refusal: the
    // same read would answer it the same way, and a guess at its fields would vouch for a message
    // nobody read.
    readMessage: async ({ threadId, messageId }): Promise<CallOutcome<ThreadMessage>> => {
      const read = await write(`/channels/${threadId}/messages/${messageId}`, "GET");
      if (read.status !== "ok") return read;
      const message = readThreadMessage(read.value);
      if (message === null) {
        return { status: "failed", error: "the message was not readable", rate: read.rate, permanent: true };
      }
      return { status: "ok", value: message, rate: read.rate };
    },

    // The message route rather than the pin one: this removes the message itself, and the only
    // messages it is pointed at are the pin notices this bot's own pins cause, which live in the
    // configured channel.
    deleteMessage: async ({ messageId }): Promise<CallOutcome<null>> => {
      const deleted = await write(`/channels/${channelId}/messages/${messageId}`, "DELETE");
      return deleted.status === "ok" ? { status: "ok", value: null, rate: deleted.rate } : deleted;
    },

    // The same message route addressed to the thread rather than the channel, since a thread is its
    // own channel and a message in one is not reachable under the parent's id. No body. A 404
    // reaches the caller as a missing message, the way a read by id reports one.
    deleteInThread: async ({ threadId, messageId }): Promise<CallOutcome<null>> => {
      const deleted = await write(`/channels/${threadId}/messages/${messageId}`, "DELETE");
      return deleted.status === "ok" ? { status: "ok", value: null, rate: deleted.rate } : deleted;
    },

    // The thread's message list, addressed to the thread, a page at a time. The query rides in the
    // route, which the REST client places in the URL as written; `before` is sent only when the
    // caller names one. An answer that is not a list is reported permanent: read as an empty thread
    // it would pass for a thread holding nothing to clear.
    readHistory: async ({
      threadId,
      before,
    }): Promise<CallOutcome<{ messages: readonly HistoryMessage[]; returned: number; lastId: string | null }>> => {
      const query =
        before === undefined
          ? `limit=${String(HISTORY_PAGE_SIZE)}`
          : `limit=${String(HISTORY_PAGE_SIZE)}&before=${encodeURIComponent(before)}`;
      const read = await write(`/channels/${threadId}/messages?${query}`, "GET");
      if (read.status !== "ok") return read;
      const page = readHistoryPage(read.value);
      if (page === null) {
        return { status: "failed", error: "the message list was not a list", rate: read.rate, permanent: true };
      }
      return { status: "ok", value: page, rate: read.rate };
    },
  };
}
