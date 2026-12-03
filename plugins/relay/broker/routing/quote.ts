// The quote reader: how the broker checks one message the operator wrote, by its id, for a caller
// that names the persona whose thread it was written on.
//
// A record another session sends proves only what that session wrote, since every session runs as
// one operating-system user and can write any file on the machine. So nothing here is read from a
// file. A Discord message is read again from Discord at the moment of the check, in the named
// persona's own thread, and a line typed on the Channels page is answered from this process's
// memory of the lines the page delivered since it started. The answer is facts or a reason, never
// a judgment of what the words authorize: the caller's reader judges that.
//
// The module imports nothing from the gateway or the Discord library at run time, since the broker
// builds the reader on a host with no Discord too, where a page line still verifies.
import { createBudget } from "../discord/budget.ts";
import type { CallOutcome, MessageFacts, ThreadMessage } from "../discord/transport.ts";
import { MAX_FIELD_LENGTH, boundedAuthor, fit, oneLine } from "../sanitize.ts";
import { SNOWFLAKE } from "../security/senders.ts";
import type { SenderGate } from "../security/senders.ts";
import { bounded } from "./inbound.ts";
// The shape every id the relay hands a session takes: 1 to 64 letters, digits and hyphens. The
// relay keeps an event's ids by the same pattern, so an id a session was given always fits it.
import { DOOR_LINE_ID as ID_SHAPE } from "./response-gate.ts";

/** The oldest message a lookup verifies, measured from when it was written, a page line's alike. */
export const MAX_QUOTE_AGE_MS = 24 * 60 * 60 * 1000;

/** The most page lines the map keeps across the host. The oldest goes first. */
export const MAX_PAGE_LINES = 500;

/** How long one Discord read may take before the lookup answers `unavailable` without it. */
export const READ_TIMEOUT_MS = 3_000;

/**
 * The options the reader's own Discord client is built with: no retry, so one read sends one
 * request, and the library cancels a request that has been out to Discord for the reader's own
 * bound. The library starts that clock when the request goes out, not while it waits in the
 * thread's request queue, so a read queued behind a stalled one can still go out after its lookup
 * has answered `unavailable`.
 */
export const QUOTE_READ_REQUEST = { retries: 0, timeout: READ_TIMEOUT_MS } as const;

/** A page line as the router hands it over: the id its event carries and its screened words. */
export type PageLine = {
  id: string;
  lineage: string;
  /** The listed login that typed it, as the web listener admitted it. */
  login: string;
  /** Epoch milliseconds. */
  at: number;
  text: string;
  files: number;
};

/** Why a lookup did not verify. A closed list: a caller words each one for its reader. */
export type QuoteReason =
  | "bad-id"
  | "unknown-persona"
  | "not-found"
  | "bot-author"
  | "not-operator"
  | "too-old"
  | "unavailable";

/** The message a verified one replied to, or `gone` where Discord no longer holds it or would not say. */
export type RepliedTo =
  | { gone: true }
  | {
      author: string;
      /** Whether this bot's own account wrote it: false while that account is not yet known. */
      fromSelf: boolean;
      at: string;
      editedAt: string | null;
      text: string;
      files: number;
    };

/**
 * A lookup's answer. Times are ISO 8601 strings in UTC, and every text is screened as an inbound
 * message's text is. A failure carries its reason and no other key, so no fact about a message that
 * did not verify can reach a caller.
 */
export type QuoteAnswer =
  | {
      verified: true;
      source: "discord" | "page";
      lineage: string;
      at: string;
      editedAt: string | null;
      text: string;
      files: number;
      repliedTo: RepliedTo | null;
    }
  | { verified: false; reason: QuoteReason };

export type QuoteReaderOptions = {
  /** The live session carrying a lineage, with its thread or null where none is bound, or null. */
  liveSession: (lineage: string) => { threadId: string | null } | null;
  /**
   * One Discord message read by thread and id. The broker builds it over a request with no retry,
   * so one call sends one request. The reader does not check that, so the caller must supply such a
   * read. Null on a host with no Discord, where only the page map answers.
   */
  readMessage: ((input: { threadId: string; messageId: string }) => Promise<CallOutcome<ThreadMessage>>) | null;
  /** The sender roster, asked at each lookup, so an account it no longer names no longer verifies. */
  gate: SenderGate;
  /** This bot's own account id, or null until the gateway has identified. */
  selfId: () => string | null;
  /** The web listener's operator logins, lower-cased, as they stand at the lookup. */
  webOperators: () => readonly string[];
  now: () => number;
  log: (message: string) => void;
};

export type QuoteReader = {
  /** Checks one message. Never throws: every failure is an answer with a reason. */
  lookup: (lineage: string, messageId: string) => Promise<QuoteAnswer>;
  /** Records a page line the router handed to a session at operator class. */
  notePageLine: (line: PageLine) => void;
};

const GONE: RepliedTo = { gone: true };

export function createQuoteReader(options: QuoteReaderOptions): QuoteReader {
  const { gate, log, now } = options;
  // Process memory alone: nothing writes it to disk and a restart empties it, since a session can
  // write every file the broker reads back. A Map keeps insertion order, so the first key is the
  // oldest line.
  const pages = new Map<string, PageLine>();
  // The reader's own budget, apart from every write's, so a run of lookups never spends the bucket
  // a reply or an alert needs, and a refusal Discord reports holds further reads off.
  const budget = createBudget();

  const iso = (at: number): string => new Date(at).toISOString();
  const tooOld = (at: number): boolean => now() - at > MAX_QUOTE_AGE_MS;
  const screened = (text: string): string => bounded(text).text;

  /**
   * The failure answer, logged with its reason and the lineage, and never the message's text. The
   * lineage is the caller's string, so the line takes it made one line with the invisible class
   * dropped, and cut to `MAX_FIELD_LENGTH`, the bound the registry holds a lineage to.
   */
  function refuse(lineage: string, reason: QuoteReason): QuoteAnswer {
    log(`quote: a lookup for lineage ${JSON.stringify(fit(oneLine(lineage), MAX_FIELD_LENGTH))} did not verify: ${reason}`);
    return { verified: false, reason };
  }

  /**
   * One read, made only where the budget affords it and raced against `READ_TIMEOUT_MS`, never
   * tried again. Null where the budget refused it, the bound passed or the read threw. The answer's
   * rate reading is folded into the budget whenever it lands, after the bound included.
   */
  async function read(
    readMessage: NonNullable<QuoteReaderOptions["readMessage"]>,
    threadId: string,
    messageId: string,
  ): Promise<CallOutcome<ThreadMessage> | null> {
    if (!budget.affordable(now())) return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const call = readMessage({ threadId, messageId }).then((outcome) => {
        budget.observe(outcome.rate, now());
        return outcome;
      });
      const bound = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), READ_TIMEOUT_MS);
      });
      return await Promise.race([call, bound]);
    } catch {
      return null;
    } finally {
      // Cleared on every path, so a finished read leaves no timer holding the process open.
      clearTimeout(timer);
    }
  }

  /** The author's name as a reply's quotation carries it, falling to the account id where none is left. */
  function nameOf(facts: MessageFacts): string {
    return boundedAuthor(facts.authorName) || boundedAuthor(facts.authorId);
  }

  /**
   * The message a verified one replied to. Where Discord's answer held it inline it is read from
   * there; where it held neither the message nor word of its deletion, it is read once more in the
   * same thread, under the same budget and bound. A deleted message and a failed read are both gone,
   * and neither fails the lookup.
   */
  async function repliedToOf(
    readMessage: NonNullable<QuoteReaderOptions["readMessage"]>,
    threadId: string,
    reply: NonNullable<ThreadMessage["reply"]>,
  ): Promise<RepliedTo> {
    let referenced = reply.referenced;
    if (referenced === null) {
      // The id is Discord's and goes into a route, so it is held to a snowflake's shape first.
      if (!SNOWFLAKE.test(reply.messageId)) return GONE;
      const outcome = await read(readMessage, threadId, reply.messageId);
      referenced = outcome !== null && outcome.status === "ok" ? outcome.value : "deleted";
    }
    if (referenced === "deleted") return GONE;
    const self = options.selfId();
    return {
      author: nameOf(referenced),
      fromSelf: self !== null && referenced.authorId === self,
      at: iso(referenced.createdAt),
      editedAt: referenced.editedAt === null ? null : iso(referenced.editedAt),
      text: screened(referenced.content),
      files: referenced.files,
    };
  }

  /** The checks, in order: the first that fails names the reason. */
  async function check(lineage: string, messageId: string): Promise<QuoteAnswer> {
    if (!ID_SHAPE.test(messageId)) return refuse(lineage, "bad-id");
    const session = options.liveSession(lineage);
    if (session === null) return refuse(lineage, "unknown-persona");

    // A page line the map holds is answered by the map alone, and Discord is never asked: Discord
    // holds only the bot's copy of it, which a session could also have posted.
    const page = pages.get(messageId);
    if (page !== undefined) {
      if (page.lineage !== lineage) return refuse(lineage, "not-found");
      if (!options.webOperators().includes(page.login.toLowerCase())) return refuse(lineage, "not-operator");
      if (tooOld(page.at)) return refuse(lineage, "too-old");
      return {
        verified: true,
        source: "page",
        lineage,
        at: iso(page.at),
        editedAt: null,
        text: page.text,
        files: page.files,
        repliedTo: null,
      };
    }

    if (!SNOWFLAKE.test(messageId)) return refuse(lineage, "not-found");
    const readMessage = options.readMessage;
    // The thread is the named persona's own, never one the caller names, so a message on any other
    // thread is not found.
    if (readMessage === null || session.threadId === null) return refuse(lineage, "unavailable");
    const outcome = await read(readMessage, session.threadId, messageId);
    if (outcome === null) return refuse(lineage, "unavailable");
    if (outcome.status !== "ok") {
      return refuse(lineage, outcome.status === "failed" && outcome.missing === true ? "not-found" : "unavailable");
    }
    const message = outcome.value;
    // A bot's message never verifies, whatever account the roster gives its id: a session can post
    // as this bot, and a page line read back from Discord is this bot's post.
    if (message.authorBot) return refuse(lineage, "bot-author");
    if (gate.classOf(message.authorId) !== "operator") return refuse(lineage, "not-operator");
    if (tooOld(message.createdAt)) return refuse(lineage, "too-old");
    return {
      verified: true,
      source: "discord",
      lineage,
      at: iso(message.createdAt),
      editedAt: message.editedAt === null ? null : iso(message.editedAt),
      text: screened(message.content),
      files: message.files,
      repliedTo: message.reply === null ? null : await repliedToOf(readMessage, session.threadId, message.reply),
    };
  }

  return {
    async lookup(lineage, messageId) {
      try {
        return await check(lineage, messageId);
      } catch {
        return refuse(lineage, "unavailable");
      }
    },

    notePageLine(line) {
      pages.delete(line.id);
      pages.set(line.id, { ...line });
      for (const oldest of pages.keys()) {
        if (pages.size <= MAX_PAGE_LINES) break;
        pages.delete(oldest);
      }
    },
  };
}
