// The seam between the surface logic and Discord.
//
// Every call reports what the response said about the rate-limit bucket, because the budget is the
// scarce resource this design is built around and Discord's real one for a thread rename is
// undocumented. Nothing above this interface knows about HTTP, discord.js, or a token; nothing
// below it knows about sessions or states.
import type { ActionRow } from "./question-message.ts";

/**
 * What one call learned about its bucket. All times are milliseconds, converted at the adapter:
 * Discord sends `X-RateLimit-Reset-After` and a 429 body's `retry_after` in seconds.
 */
export type RateLimitObservation = {
  /** `X-RateLimit-Remaining`: calls left in this bucket. Null when the response carried none. */
  remaining: number | null;
  /** `X-RateLimit-Reset-After`: how long until the bucket refills. */
  resetAfterMs: number | null;
  /**
   * How long to wait before trying again: `retry_after` from a 429, or the block the writer's own
   * pre-flight budget refusal already holds, which names a wait without a 429 having happened.
   * Null unless the call was refused for rate limiting.
   */
  retryAfterMs: number | null;
};

/** A response that said nothing about the bucket, which is how a transport error reports. */
export const NO_RATE_INFO: RateLimitObservation = {
  remaining: null,
  resetAfterMs: null,
  retryAfterMs: null,
};

/**
 * What one call came to. `unanswered`, on an outcome that is not `ok`, says that Discord may have
 * acted on the call all the same: the client sends a call more than once, and a try of this one was
 * sent and its answer was lost or was a 5xx.
 */
export type CallOutcome<T> =
  | { status: "ok"; value: T; rate: RateLimitObservation }
  | { status: "rate-limited"; rate: RateLimitObservation; unanswered?: true }
  | {
      status: "failed";
      error: string;
      rate: RateLimitObservation;
      unanswered?: true;
      /**
       * True when the credential itself was rejected. Retrying cannot fix it, and the REST client
       * discards the token on a 401, so every later call would fail with a message about a missing
       * token rather than a refused one.
       */
      fatal?: boolean;
      /**
       * True when Discord refused the request itself rather than the moment: a 4xx that is not a
       * 429. The same call will be refused the same way on every later pass, so a caller that
       * retries it forever is a caller that writes forever.
       */
      permanent?: boolean;
      /**
       * True when the object the call named is gone (404). Whatever identifier the call carried is
       * dead and cannot be reused.
       */
      missing?: boolean;
      /**
       * Discord's JSON error code from the refusal's body, present only when Discord's body carried
       * a numeric one. It tells a refusal of what the request said apart from a refusal of the
       * caller, which the status alone cannot.
       */
      code?: number;
    };

export type DiscordTransport = {
  /** Posts the card to the host's channel. The message a thread is later opened on. */
  postCard: (input: { card: string }) => Promise<CallOutcome<{ messageId: string }>>;
  /**
   * Opens a thread on a message this bot posted. Separate from posting it because the two can fail
   * independently: a broker that reposted the card whenever thread creation failed would fill the
   * channel with orphans, and a bot that creates a thread from its own message owns that message
   * permanently, so the posted one is worth keeping and retrying against.
   */
  openThread: (input: {
    messageId: string;
    name: string;
  }) => Promise<CallOutcome<{ threadId: string }>>;
  /** Rewrites the starter message in place. It is never re-posted. */
  editCard: (input: { messageId: string; card: string }) => Promise<CallOutcome<null>>;
  renameThread: (input: { threadId: string; name: string }) => Promise<CallOutcome<null>>;
  archiveThread: (input: { threadId: string }) => Promise<CallOutcome<null>>;
  /**
   * Reads the thread by its id and answers ok while Discord still has it, or `failed` with
   * `missing` set once it is gone. A thread outlives the message it was started from, so a card
   * edit that finds its message gone asks this before the thread is let go.
   */
  threadExists: (input: { threadId: string }) => Promise<CallOutcome<null>>;
};

/**
 * The channel's pin list and the notices pinning writes: one read and three writes, on their own
 * surface beside `DiscordTransport` because they are their own routes with their own buckets, and
 * because the read needs no permission grant while the two pin writes need Discord's `PIN_MESSAGES`
 * bit and the delete needs none at all.
 *
 * Channel-scoped, like every other route here: the pin that answers "what is running" lives in the
 * broker's channel. A thread's starter message cannot be pinned inside its own thread at all, on
 * either route and either permission, because the starter belongs to the parent channel; Discord
 * answers `400 Unknown Message`, so no thread-scoped pin is offered.
 */
export type ChannelPins = {
  /**
   * The messages currently pinned in the channel. `hasMore` reports that the page did not carry the
   * whole list, which a caller reading the list to drive it toward an intended set has to hold
   * against: what the page did not show cannot be reasoned about.
   */
  listPins: () => Promise<CallOutcome<{ messageIds: readonly string[]; hasMore: boolean }>>;
  /**
   * Pins a message in the channel. Writes a system message into the channel, one per pin, which is
   * the cost this carries; unpinning writes none.
   */
  pin: (input: { messageId: string }) => Promise<CallOutcome<null>>;
  unpin: (input: { messageId: string }) => Promise<CallOutcome<null>>;
  /**
   * Deletes a message in the host's configured channel, where the pin notices land. Its caller is
   * the gateway, which spends it on the system message Discord writes when this bot pins: deleting
   * one's own message needs no Manage Messages grant, so it works on the same permissions the pins
   * do.
   *
   * The notice a rename writes into a thread is not deletable this way. An application asking for
   * it is answered 403 with error 50021, whatever it holds, so nothing here asks.
   */
  deleteMessage: (input: { messageId: string }) => Promise<CallOutcome<null>>;
};

/**
 * The two writes that post and edit a message in a thread rather than the card. Separate from
 * `DiscordTransport` because the two have different callers and different cadences: the surfaces
 * reconcile passive state on a timer and must never post, while the message routing posts and
 * edits only what a person is meant to see or be pinged about. The verbs sit on different Discord
 * rate buckets (a create-message POST and a message PATCH), which is why a caller holding both
 * must budget them separately rather than folding one route's headers into the other's.
 */
export type ThreadMessenger = {
  /**
   * Posts a new message into the thread. The id it returns, when Discord's response carries one,
   * is the target of a later `editInThread`; a 2xx whose body carries no readable id still reports
   * `ok`, because the message landed regardless of what the caller can read back from it.
   */
  postToThread: (input: {
    threadId: string;
    text: string;
    /**
     * One file attached to this one message. Left unset on every write but a reply that named a
     * file, because a message with a file goes out as a multipart request and every other post
     * stays the plain JSON request it has always been.
     */
    file?: { name: string; data: Uint8Array; contentType: string };
    /**
     * The Discord users this one message may resolve as mentions, always roster IDs the broker
     * itself placed: every operator on the broker's alerts (the permission prompt, the question
     * alert, the blocked alert and the model-change alert), and the roster members a reply's
     * resolved list names on that reply's first message. Left unset on every other write.
     */
    mentionUserIds?: readonly string[];
    /**
     * The nonce Discord knows this message by, passed by a caller that keeps it for its own repeats
     * of the message. Left unset, the post makes a fresh one.
     */
    nonce?: string;
  }) => Promise<CallOutcome<{ messageId: string | null }>>;
  /**
   * Rewrites a message this bot posted into the thread. Never re-posts it.
   *
   * `components` replaces the message's rows whole, and an empty array is the only way to take
   * rows off a message: a PATCH that omits the field leaves the existing ones in place, so a
   * resolved question's message would keep buttons that answer a hold that has ended. Typed by the
   * one module that builds rows, imported for its type alone, so the shape a caller composes and
   * the shape that reaches the wire cannot drift.
   */
  editInThread: (input: {
    threadId: string;
    messageId: string;
    text: string;
    components?: readonly ActionRow[];
  }) => Promise<CallOutcome<null>>;
};

/**
 * The two writes that carry one message's receipt reaction in a thread: adding this bot's own
 * emoji and taking a previous one off.
 *
 * Its own surface, on its own Discord rate bucket, because `PUT`/`DELETE
 * .../reactions/{emoji}/@me` is a route neither `ThreadMessenger` nor `ChannelPins` uses: a caller
 * cycling a message through several stage emoji must not let that traffic starve, or be starved
 * by, the reply or the pin writes it runs beside.
 */
export type MessageReactions = {
  /** Adds this bot's own reaction to a message already in the thread. */
  addReaction: (input: {
    threadId: string;
    messageId: string;
    emoji: string;
  }) => Promise<CallOutcome<null>>;
  /** Removes this bot's own reaction from a message in the thread. */
  removeReaction: (input: {
    threadId: string;
    messageId: string;
    emoji: string;
  }) => Promise<CallOutcome<null>>;
};

/**
 * The one write that shows this bot's "is typing..." indicator in a thread.
 *
 * Its own surface, next to `MessageReactions`, because `POST .../typing` is a third route on the
 * thread no other surface here uses: a keeper calling it on a timer must not share a bucket with the
 * reactions a reply cycles through on the same message.
 */
export type ThreadTyping = {
  /** Shows the indicator for Discord's own ten-second window; no body, nothing read back. */
  sendTyping: (input: { threadId: string }) => Promise<CallOutcome<null>>;
};

/**
 * One message's facts as a read of it by id answers them. Every string is Discord's, unscreened:
 * the reader that answers a caller bounds the name and the text before either leaves the broker.
 */
export type MessageFacts = {
  authorId: string;
  /** The author's global name, or the user name where none is set. Never a server nickname. */
  authorName: string;
  /** True for any bot's message, this bot's own included. */
  authorBot: boolean;
  /** Epoch milliseconds, read from Discord's ISO 8601 times. */
  createdAt: number;
  /** Null for a message never edited. */
  editedAt: number | null;
  content: string;
  /** The count of attachments and embeds the message carries. */
  files: number;
};

/**
 * One message in a thread, read by id. `reply` is null for a message that replies to nothing, a
 * forward included. For a reply, `referenced` holds the replied-to message where Discord sent it
 * inline, `"deleted"` where Discord says it is gone, and null where the answer held neither.
 */
export type ThreadMessage = MessageFacts & {
  reply: { messageId: string; referenced: MessageFacts | "deleted" | null } | null;
};

/**
 * The one read of a single message by id, on its own surface because `GET
 * /channels/{id}/messages/{id}` is a route no write here uses. A message the thread does not hold
 * answers `failed` with `missing` set, and an answer that is not a readable message answers `failed`
 * and permanent.
 */
export type MessageReader = {
  readMessage: (input: { threadId: string; messageId: string }) => Promise<CallOutcome<ThreadMessage>>;
};

/**
 * The delete of one message in a named thread, on its own surface because `DELETE
 * /channels/{threadId}/messages/{messageId}` is addressed to the thread, where `ChannelPins`'s
 * `deleteMessage` is addressed to the host's channel, and because its caller budgets it apart from
 * every other route. A message the thread no longer holds answers `failed` with `missing` set.
 *
 * Its one caller is the restart notice keeper, which hands it only ids its own posts of the restart
 * line returned, ids read back from its own file, and ids its one read of the thread's history found
 * on messages this bot wrote that carry no attachment or embed and whose whole content equals the
 * restart line it has just posted there, each checked against `SNOWFLAKE`. That source of the ids is
 * the guard. Deleting this bot's own message needs no Manage Messages grant. Discord refuses the
 * delete of a message another account wrote unless the bot holds Manage Messages in the broker's
 * channel, whose threads take their permissions from it, by a channel override, a server role or
 * Administrator, and the install guide asks for none of those. The optional Pin Messages override
 * permits pinning and unpinning only.
 */
export type ThreadMessageDeleter = {
  deleteInThread: (input: { threadId: string; messageId: string }) => Promise<CallOutcome<null>>;
};

/** The most messages one page of a thread's history carries, the most Discord's `limit` allows. */
export const HISTORY_PAGE_SIZE = 100;

/**
 * One message of a page of a thread's history: its id and the channel Discord says it was posted in,
 * beside the facts a read by id answers. Every string is Discord's, unscreened.
 */
export type HistoryMessage = MessageFacts & { messageId: string; channelId: string };

/**
 * One page of a thread's messages, newest first, on its own surface because `GET
 * /channels/{threadId}/messages` is a route no other verb here uses and its caller budgets it apart.
 * Asked with no `before`, the page holds the newest messages; with one, the messages older than it.
 *
 * An element that does not read as a message is left out of `messages`, and `returned` still counts
 * it, since a page shorter than `HISTORY_PAGE_SIZE` as Discord returned it is what says the thread has
 * no older messages. `lastId` is the id of the page's last element as returned, the one the next page
 * is asked before, and null where that element carries none. A body that is not a list answers
 * `failed` and permanent.
 *
 * Its one caller is the restart notice keeper, which reads a thread whose history it has not read
 * whole. A bot without the Read Message History permission is answered an empty page, which reads
 * exactly as an empty thread, so the caller proves each read against the line it has just posted.
 */
export type ThreadHistoryReader = {
  readHistory: (input: { threadId: string; before?: string }) => Promise<
    CallOutcome<{ messages: readonly HistoryMessage[]; returned: number; lastId: string | null }>
  >;
};

/**
 * The interaction callback: how a component press is answered.
 *
 * Its own surface beside `ThreadMessenger`, and its own rate bucket at every caller, because
 * `POST /interactions/{id}/{token}/callback` is a different Discord route from the message verbs and
 * reports its limits independently. A callback is also time-bounded in a way a message write is
 * not: Discord gives three seconds before the operator's client reports the interaction as failed,
 * so nothing here is queued or retried.
 */
export type InteractionResponder = {
  /**
   * Acknowledges a component press without changing the message: the deferred message update. What
   * follows it, an edit or nothing at all, is the caller's own decision, so one acknowledgement
   * covers a selection that only accumulates and one that resolves the whole ask.
   */
  acknowledge: (input: { interactionId: string; token: string }) => Promise<CallOutcome<null>>;
  /**
   * Answers with a message only the operator who pressed can see. What an incomplete Send and a
   * press against an ask that is no longer open are told: both are answers to that one person and
   * neither belongs in the thread.
   */
  ephemeral: (input: {
    interactionId: string;
    token: string;
    text: string;
  }) => Promise<CallOutcome<null>>;
};
