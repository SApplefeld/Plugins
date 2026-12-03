// The response gate: a per-thread buffer that holds admitted messages until one of them addresses
// the bot, the buffer ages or fills past a cap, or TypeSafe's Jev judges that the people have said
// enough to be worth answering, and then hands them over as one delivery.
//
// It sits behind everything the inbound router decides. A message reaches `admit` only after the
// sender gate admitted it, the operator-only readings declined it, its session was found live, and
// the rate ceiling took it, so nothing here is a check on standing: the buffer holds what the
// router would otherwise have delivered at once, and the only question it answers is when.
//
// The fourth trigger is a judgement. A held buffer waits for a quiet window since the thread's last
// message, and then one question goes to Jev with the buffered lines, the end of the session's last
// reply in the thread and the seconds since the bot last posted there: have the people said enough,
// for now, that the assistant should answer? At or above the threshold the buffer delivers; below
// it the buffer stays held and the next message's quiet window asks again. A call that fails
// delivers, since a missed ask costs more than a chatty reply. The certain triggers and the age cap
// never wait on the window or the call. A thread has at most one call in flight, and a window that
// elapses during it asks when the call settles.
//
// Every decision is journaled, one row each, so a week of rows can be labelled and scored before
// a threshold decides anything live. A row carries ids, a trigger, an outcome, a probability where
// a call ran and the lines that were held. No reply text, no key and no token ever enters one.
// Each message a session's turn closes noted adds a noted row beside them: the message's id, the
// time, the thread's id and the outcome `noted`, and no text, so the scoring tool can count the
// judged rows a session read and found nothing to answer in.
//
// The delivered event's class is the lowest class present, `operator` only when every buffered
// message is of operator class. A line's prefix is text: a message's own text can span lines, so a
// participant can type a line that reads as an operator's, and the line's class is never evidence
// of standing. The class the persona
// plugin acts on is the event's alone, and this is where it is computed from the accounts that
// wrote the event, never from what any line says.
//
// A buffer is held for the session it was admitted to, not for the thread alone. A thread moves to
// a session's replacement of the same lineage, and what was said to the old session is not said
// to the new one: a buffer whose session has gone is dropped, never handed to whoever holds the
// thread next. An operator's line to a session of a lineage that cannot take it is not buffered
// here at all: the message hold in `message-hold.ts` keeps it for the lineage's next session.
//
// A held buffer outlives the broker process. Every change to what is held, an admit, a delivery or
// a drop, is handed to the persist seam, which the router points at a file beside the journal; the
// broker stopping writes nothing, so the file stays as the last change left it. A restore at the
// next start hands the buffers back, each with its age cap re-armed from its oldest message's own
// time once a relay can reach the broker, and a restored buffer delivers on the trigger `restored`
// as soon as its session's relay attaches. Every event carrying a restored message opens with one
// line of the broker's own saying so, which is why the event budget below reserves that line on
// every buffer.
import { appendFileSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { MAX_JEV_CODE_POINTS, SECRET_SCREEN, createJevClient } from "../jev/client.ts";
import type { JevFetch } from "../jev/client.ts";
import { rotate } from "../log.ts";
import { writeSnapshot } from "../persistence.ts";
import type { RepeatLogSurface } from "../repeat-log.ts";
import { holdLine } from "./message-hold.ts";
import { fit, oneLine, sliceCodePoints } from "../sanitize.ts";
import type { SenderClass } from "../security/senders.ts";
import type { RelayEvent } from "./relays.ts";

/** The per-host mode. `off` and `shadow` deliver every message at once; `live` buffers. */
export type ResponseGateMode = "off" | "shadow" | "live";

/**
 * The most UTF-16 code units one delivered event may serialize to, its newline included.
 *
 * The relay reads its stream as a decoded string and guards the unterminated remainder after each
 * read against its own cap: a line the stream splits, whose remainder passes the cap before its
 * newline arrives, is dropped with no signal to either side. An event over that cap is therefore
 * a buffer lost in silence whenever the socket splits it, which a line that long is. This is that
 * cap, written here rather than imported because the relay is the other process and the broker's
 * runtime code does not reach into it; inbound.test.ts pins the two equal, and pins the
 * worst-case buffered event under it. The size cap below has a second reading against it: a
 * buffer delivers early rather than grow past what the pipe will carry.
 */
export const MAX_EVENT_UNITS = 64 * 1024;

/**
 * The earlier message a reply pointed at, as the event quotes it: its author's display name as the
 * gateway's `authorName` gives it, its own creation time in epoch ms, and its text, or `gone` where
 * that message was deleted or could not be read. The router holds the text bounded and already in
 * `quotedText`'s form, and the render applies `quotedText` again, which changes nothing it already
 * made, so every reader of the buffer gets the same cut whoever built the quote. Like a message's own
 * text it is the writer's words and carries no standing.
 */
export type Quote = { kind: "message"; author: string; at: number; text: string } | { kind: "gone" };

/** The most code points a quoted text contributes to its closing line or tag, the ellipsis included. */
export const MAX_QUOTE_CODE_POINTS = 200;

/**
 * A door line's id: 1 to 64 letters, digits and hyphens. `POST /door/line` refuses a body whose id
 * is not of this shape, and the buffers file's reader refuses an entry holding one that is not, so
 * the two read one pattern.
 */
export const DOOR_LINE_ID = /^[A-Za-z0-9-]{1,64}$/;

/**
 * The prefix of the id a reaction's line carries. A line under one names no message of its own in
 * the thread, so the receipt tracker is never told of it and the talk ring is given no receipt key.
 */
export const REACTION_ID_PREFIX = "reaction-";

/**
 * The prefix of the id a spoken voice turn's line carries, as `broker/voice/bridge.ts` builds it. A
 * line under one names no message of its own in the thread.
 */
export const VOICE_ID_PREFIX = "voice-";

/**
 * The sender id a page line carries: this prefix and the tailnet login the listener's gate
 * admitted. No Discord account's id takes this shape, so a held line's origin is read off its id.
 */
export const WEB_SENDER_PREFIX = "web:";

/**
 * The sender id a door line carries: this prefix and the bounded name its caller gave. No Discord
 * account's id takes this shape, so a held line's origin and a ring line's are read off the id.
 */
export const DOOR_SENDER_PREFIX = "portal:";

/** One admitted message as the buffer holds it: what its delivered line and the event read. */
export type BufferedMessage = {
  /** The message's own Discord id: the key a journal row carries and a label is written against. */
  id: string;
  /**
   * The account that wrote it. Never rendered and never in a journal row: it is kept so a buffer
   * restored across a broker restart can class each line again through the roster as it then
   * stands, since the class below is the roster's answer at admission and a restart is how a
   * roster change takes effect.
   */
  senderId: string;
  /** The display name, bounded by the gateway for the attribute it rides. A label, never a key. */
  author: string;
  /** The class the sender roster gives the account that wrote it. */
  senderClass: SenderClass;
  /**
   * Already bounded by the inbound router: invisible characters stripped, the ceiling applied to
   * the typed text, and a paste delivered inline after it, which the event budget bounds instead.
   */
  text: string;
  /** Whether the router cut it, so a delivery can announce each cut it carried and a drop none. */
  truncated: boolean;
  /**
   * The absolute paths of the files the broker saved from this message: the files the intake
   * saved, in the order they were listed, then a paste the router saved as a file instead of
   * delivering it inline. Absent where it saved none, so a message with no files is held, persisted and
   * delivered exactly as one always was, and a buffers file an older broker wrote reads the same.
   * Text may be empty where this is present: a message of files alone is still a message.
   */
  attachments?: readonly string[];
  /**
   * The message this one replied to. Absent where it replied to none, so a message that is no
   * reply is held, persisted and delivered exactly as one always was, and a buffers file an older
   * broker wrote reads the same. Set by the router from the gateway's reading of the reply link,
   * never from anything in the text.
   */
  quote?: Quote;
  /**
   * The id the door's caller chose for a door line, by which the door reports the line's receipt.
   * Absent on every other line, an answer to an ask the door hands in included, and on every message
   * an older broker wrote. Never rendered into the event and never in a journal row.
   */
  lineId?: string;
};

/**
 * What delivered a buffer. The first three are a message's own act, the fourth is the timer's, the
 * next two are the judge's, a verdict at or above the threshold or a call that failed, and the
 * last is the relay attaching after a broker restart to a session whose buffer was restored.
 */
export type BufferTrigger =
  | "mention"
  | "reply"
  | "size-cap"
  | "age-cap"
  | "judge"
  | "judge-failed"
  | "restored";

export type BufferDelivery = {
  /** Oldest first, and never empty. */
  messages: readonly BufferedMessage[];
  trigger: BufferTrigger;
  /**
   * Present where the buffer was restored across a broker restart, whatever delivered it: the
   * time its oldest message was admitted, epoch ms, which the restart line names.
   */
  restoredAt?: number;
};

/**
 * One held buffer as the buffers file carries it and as a restore hands it back: the thread, the
 * session it is held for, when its oldest message was admitted, and the messages as held.
 */
export type HeldBuffer = {
  threadId: string;
  sessionId: string;
  /** Epoch ms by the gate's clock. The age cap runs from it, across a restart included. */
  oldestAt: number;
  /** Oldest first, and never empty. */
  messages: readonly BufferedMessage[];
};

/** The buffers file's format. A file of another format restores nothing, as the registry's does. */
export const HELD_BUFFERS_FORMAT_VERSION = 1;

/**
 * One gate decision as the journal records it. The fields are closed at these: the id is the
 * newest buffered message's, the key a label names; `probability` is present only where a call
 * ran; `lines` is absent where the secret screen matches any of them, on every trigger, since a
 * row is on disk. The outcome is `delivered` or `held`, or `stale` for a verdict that returned
 * after its buffer had already gone, which delivers nothing. A judge row records what the call
 * was asked: the id and lines at the time of the ask. The event a verdict delivers carries the
 * buffer as it then stands, lines that arrived during the call included, so a label reads the
 * row's lines and the session may have read one or two more. The journal also holds `NotedRow`s,
 * one per message a turn closed noted, told apart by their `outcome` of `noted`.
 */
export type JournalRow = {
  id: string;
  time: string;
  threadId: string;
  sessionId: string;
  trigger: BufferTrigger;
  probability?: number;
  outcome: "delivered" | "held" | "stale";
  lines?: readonly string[];
};

/**
 * One message a session's turn closed noted, saying it asked nothing of the session. The fields
 * are closed at these four: the message's own id, which the scoring tool joins to a judged row's
 * `id`, the time by the gate's clock, the thread, and the outcome. No text, author, session,
 * trigger or probability.
 */
export type NotedRow = {
  id: string;
  time: string;
  threadId: string;
  outcome: "noted";
};

/** The judge's settings, present on a host whose gate asks Jev. */
export type ResponseGateJudge = {
  /** A held buffer asks once the thread has been quiet this long since its last message. */
  quietMs: number;
  /** A probability at or above this delivers the buffer. */
  threshold: number;
  /** The Jev key, read from the file `CHANNEL_JEV_KEY_FILE` names. Never logged, in whole or in part. */
  apiKey: string;
  /** Injected so a test drives the call without a network. */
  fetch?: JevFetch;
};

export type ResponseGateOptions = {
  /** A buffer holding this many messages delivers on reaching it. */
  maxMessages: number;
  /** A buffer whose oldest message is this old delivers on a timer, with or without another. */
  maxWaitMs: number;
  /**
   * The fourth trigger. Absent, the gate has its three certain triggers and the age cap alone,
   * which is the shape the router's own tests drive; a host with the gate on always supplies it.
   */
  judge?: ResponseGateJudge;
  /**
   * Takes one row per decision and one per message closed noted. A throw out of it is logged and
   * never reaches a delivery or the caller.
   */
  journal: (row: JournalRow | NotedRow) => void;
  /**
   * True where the gate runs beside an ungated delivery, as it does in `shadow`: nothing it holds
   * is withheld from anyone, so a buffer it drops is not a loss and is not logged as one.
   */
  simulated?: boolean;
  /**
   * Handed a buffer released with no message of its own to answer on, by the age cap or the
   * judge, and the session it was held for. The caller owns the pipe and the thread, so it
   * delivers and announces; this only says the wait is over.
   */
  onRelease: (threadId: string, sessionId: string, delivery: BufferDelivery) => void;
  /**
   * Told of a buffer `admit` dropped because its thread admitted a message for another session:
   * the thread, the session the buffer was held for, and how many messages it held. The caller
   * owns the thread and tells its readers; the gate has no writer and only names the drop in its
   * log.
   */
  onDrop?: (threadId: string, sessionId: string, count: number) => void;
  /**
   * Handed every held buffer after each change to what is held, an admit, a delivery or a drop,
   * less any whose lines the secret screen matches. A throw out of it is logged and never reaches
   * a delivery or an admission. Absent, nothing is persisted, which is the simulated gate's shape.
   */
  persist?: (buffers: readonly HeldBuffer[]) => void;
  /**
   * Injected so a test drives the age cap and the quiet window without sleeping. The default is a
   * real timer that does not hold the process open: a held buffer is not a reason for a broker
   * asked to stop to wait.
   */
  setTimer?: (callback: () => void, ms: number) => NodeJS.Timeout;
  clearTimer?: (timer: NodeJS.Timeout) => void;
  /** Where a drop, a failed call or a lost journal row is named: never a message's text. */
  log?: (message: string) => void;
  /** The clock a row's time and the seconds since the bot's last post are read from. */
  now?: () => number;
};

export type ResponseGate = {
  /**
   * Takes one admitted message into its thread's buffer, held for `sessionId`. Returns what the
   * message delivered, in order, which is nothing while the buffer is held, the whole buffer
   * with this message last when the message mentions the bot, replies to one of its messages or
   * fills the buffer to the cap, and two deliveries when the message would also have pushed the
   * held buffer past the event budget: the held buffer first, without this message, and then
   * whatever this message delivers on its own. A held message restarts its thread's quiet window.
   * A buffer restored across a broker restart delivers on none of these: the message joins it and
   * waits for the relay's attach, and a message the event budget will not add delivers alone.
   */
  admit: (
    threadId: string,
    sessionId: string,
    message: BufferedMessage,
    addressed: { mentionsBot: boolean; repliesToBot: boolean },
  ) => readonly BufferDelivery[];
  /**
   * The bot posted in the thread now. Memory only: the judge is told the seconds since this, and
   * `never` for a thread the bot has not posted in since the broker started.
   */
  notePost: (threadId: string) => void;
  /**
   * `sessionId`'s reply reached the thread. Memory only: the judge is sent its last
   * `MAX_REPLY_CODE_POINTS` while that session holds the thread's buffer, and `never` where the
   * thread has had no reply since the broker started, the reply was another session's, or the
   * secret screen matched anywhere in the whole reply.
   */
  noteReply: (threadId: string, sessionId: string, text: string) => void;
  /**
   * A session's turn closed noted over `messageId` in `threadId`: journals one `NotedRow`, its time
   * read from the gate's clock. A journal that throws loses the row with one log line naming the
   * thread, and this returns normally.
   */
  noteNoted: (threadId: string, messageId: string) => void;
  /**
   * Drops a thread's buffer, its timers, its last-post clock and its last reply, delivering
   * nothing, and returns
   * how many messages that dropped so the caller can say so. For a session that has ended. A
   * call in flight for the buffer is not aborted; its verdict is journaled as stale and delivers
   * nothing.
   */
  clear: (threadId: string) => number;
  /**
   * Drops every thread's buffer, timers and clock, delivering nothing and persisting nothing, so
   * the file stays as the last change left it. For the broker stopping. Nothing admitted after
   * it is persisted either: the gateway can still hand a message over while the broker drains,
   * and a write then would replace every buffer the file keeps with that one.
   */
  close: () => void;
  /** Every buffer held now, with the session each is held for, so the caller can drop the stale. */
  held: () => Array<{ threadId: string; sessionId: string }>;
  /**
   * Holds the buffers an earlier broker process left, each for its thread and session, with no
   * age-cap timer yet: `armRestored` starts those. Persists what is then held, so an entry the
   * caller dropped leaves the file. For startup, before the first admit: a thread already holding
   * a buffer keeps it and is logged.
   */
  restore: (buffers: readonly HeldBuffer[]) => void;
  /**
   * Starts the age cap of every restored buffer not yet armed, re-armed from its oldest message's
   * own time as of now and floored at `graceMs`, so a buffer whose cap passed while the broker
   * was down still gets one window for its relay to come back. For the moment a relay can first
   * reach the broker, which is later than the restore: measured then, so the time between the
   * two is not taken from the relay's window. A second call arms nothing more.
   */
  armRestored: (graceMs: number) => void;
  /**
   * Releases every restored buffer held for `sessionId` through `onRelease`, on the trigger
   * `restored`. For the session's relay attaching. A buffer opened since the restart is not one
   * and stays held: a relay reconnecting mid-run is no reason to deliver.
   */
  deliverRestored: (sessionId: string) => void;
};

/** The wire event a delivered buffer becomes. */
type MessageEvent = Extract<RelayEvent, { type: "message" }>;

/**
 * One buffered message as its line in the delivered text: `<author> (<class>): <text>`. The shape
 * the relay's instructions describe to the model, so the two are pinned against each other.
 */
export function bufferedLine(message: BufferedMessage): string {
  return `${message.author} (${message.senderClass}): ${message.text}`;
}

/**
 * The class the event carries: `operator` only when every message is an operator's. A mixed
 * buffer is a participant's, so an operator's ask mixed into participant chatter arrives without
 * standing and is re-asked, rather than participant lines arriving with an operator's.
 */
export function lowestClass(messages: readonly BufferedMessage[]): SenderClass {
  const allOperators = messages.every((message) => message.senderClass === "operator");
  return allOperators ? "operator" : "participant";
}

/**
 * Whether a message is an operator line, one the operator wrote whose id the event carries: of
 * operator class, not a door line, and neither a reaction's line nor a voice turn's, whose ids name
 * no message of their own. A page line is one, under the id its copy took in the thread, or under
 * its `web-` id where no copy posted, which names no Discord message.
 */
function isOperatorLine(message: BufferedMessage): boolean {
  return (
    message.senderClass === "operator" &&
    !message.senderId.startsWith(DOOR_SENDER_PREFIX) &&
    !message.id.startsWith(REACTION_ID_PREFIX) &&
    !message.id.startsWith(VOICE_ID_PREFIX)
  );
}

/**
 * The line a restored delivery opens with: the broker's own, saying the lines under it were held
 * across a restart and naming when the oldest was admitted, in UTC to the second. The envelope
 * carries no trigger, so this line is how the session learns the lines are late. It is not a
 * buffered message, is never shaped `<author> (<class>): <text>`, and is not counted in `buffered`.
 * Its width is fixed, which `overBudget` below relies on.
 */
export function restartLine(oldestAt: number): string {
  return `Lines held across a broker restart follow, the oldest held since ${utcSecond(oldestAt)}.`;
}

/** An epoch-ms time as the broker's own lines name one: ISO 8601 in UTC, to the second. */
export function utcSecond(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
}

/**
 * A quoted text as its closing line or tag carries it: made one line by `oneLine`, which also drops
 * the invisible class, makes every Unicode quotation mark a single ASCII quote and makes a run of
 * those quotes one, so it can neither start a line of the event nor leave the double quotes it is
 * set in, then cut by `fit`, which ends a cut in an ellipsis and holds both the code-point and the
 * UTF-16 bound. Both steps leave a text they already made unchanged, so the router holds a quote in
 * this form and the render applies it again, and every reader of the buffer gets the same cut
 * whoever built the quote.
 */
export function quotedText(text: string): string {
  return fit(oneLine(text), MAX_QUOTE_CODE_POINTS);
}

/**
 * The line a single message's text closes with when it replied to an earlier message, after a
 * blank line and after the files line where both come. It is text a writer could have typed, which
 * the relay's instructions say, so it carries no standing of its own.
 */
export function quoteLine(quote: Quote): string {
  if (quote.kind === "gone") return "(Replying to a message that is no longer available.)";
  return `(Replying to ${quote.author} at ${utcSecond(quote.at)}: "${quotedText(quote.text)}")`;
}

/** The tag a gathered line ends with when its message replied to one, after any attachments tag. */
export function quoteTag(quote: Quote): string {
  if (quote.kind === "gone") return "[replying to a message that is no longer available]";
  return `[replying to ${quote.author} at ${utcSecond(quote.at)}: "${quotedText(quote.text)}"]`;
}

/**
 * Most file paths one event may carry. The relay's event parser accepts the `attachments` field
 * only as a list of at most this many paths and otherwise leaves it out, so an event past it would
 * reach the session with its files silently gone. The event budget below holds a buffer under it.
 */
export const MAX_EVENT_ATTACHMENTS = 200;

/**
 * The line a single message's text closes with when the broker saved files from it, counting
 * them. It carries no path, so typing it forges nothing; it is how a session whose relay does not
 * render the `attachments` field still learns that a file came.
 */
export function closingLine(count: number): string {
  return `(${count === 1 ? "1 file" : `${String(count)} files`} attached to this message.)`;
}

/**
 * The event a delivered buffer becomes on the relay's pipe.
 *
 * A buffer of one message is the ungated event: that message's own text, author and class, and no
 * `buffered` count, so a lone mention on a host with the gate on is byte-identical on the wire to
 * one on a host with it off. The router's ungated path builds its event here too, for that reason.
 * A buffer of more is one line per message, oldest first, its author the newest message's, which
 * is the one that triggered it or, on the timer or the judge, the last to arrive. A restored buffer
 * takes the attributed shape whatever its count, under the restart line first, since the session
 * must be told the lines are late and told who wrote each.
 *
 * Saved files ride the `attachments` field, every path of every message in message order, and the
 * field is absent where there are none. The text names them without a path: the ungated shape
 * closes with `closingLine` after a blank line, and the attributed shape ends each line that had
 * files with their numbers in that field, as ` [attachments 1, 2]`, counted across the whole event.
 *
 * A message that replied to an earlier one carries it the same two ways: the ungated shape closes
 * with `quoteLine`, on the line after the files line where both come, and the attributed shape ends
 * the line with `quoteTag`, after the attachments tag where both come.
 *
 * The id of each operator line rides the `messageIds` field, one entry per message in message
 * order and null for a message that is not one, in both shapes. The restart line and the hold line
 * are no message and take no entry. The field is absent where every entry is null, so an event with
 * no operator line is the event this broker always wrote. No id ever rides in `text`, for the reason
 * no path does.
 *
 * `heldAt` is present on the message hold's hand-over alone: the time the oldest of the lines was
 * held. With it the event takes the attributed shape whatever its count, under `holdLine` first in
 * place of the restart line, since the session must be told the lines waited for it.
 */
export function bufferedEvent(
  chatId: string,
  messages: readonly BufferedMessage[],
  restoredAt?: number,
  heldAt?: number,
): MessageEvent {
  const newest = messages[messages.length - 1];
  const paths = messages.flatMap((message) => message.attachments ?? []);
  const files = paths.length === 0 ? {} : { attachments: paths };
  const ids = messages.map((message) => (isOperatorLine(message) ? message.id : null));
  const named = ids.every((id) => id === null) ? {} : { messageIds: ids };
  if (messages.length === 1 && restoredAt === undefined && heldAt === undefined) {
    const closings: string[] = [];
    if (paths.length > 0) closings.push(closingLine(paths.length));
    if (newest.quote !== undefined) closings.push(quoteLine(newest.quote));
    let text = newest.text;
    if (closings.length > 0) {
      const closing = closings.join("\n");
      text = text === "" ? closing : `${text}\n\n${closing}`;
    }
    return {
      type: "message",
      chatId,
      text,
      author: newest.author,
      senderClass: newest.senderClass,
      ...files,
      ...named,
    };
  }
  let numbered = 0;
  const lines = messages.map((message) => {
    const line = bufferedLine(message);
    const tags: string[] = [];
    const count = message.attachments?.length ?? 0;
    if (count > 0) {
      const numbers = Array.from({ length: count }, () => String((numbered += 1)));
      tags.push(`[attachments ${numbers.join(", ")}]`);
    }
    if (message.quote !== undefined) tags.push(quoteTag(message.quote));
    if (tags.length === 0) return line;
    // A line of files alone already ends in the space after its prefix.
    return message.text === "" ? `${line}${tags.join(" ")}` : `${line} ${tags.join(" ")}`;
  });
  if (heldAt !== undefined) lines.unshift(holdLine(heldAt));
  else if (restoredAt !== undefined) lines.unshift(restartLine(restoredAt));
  return {
    type: "message",
    chatId,
    text: lines.join("\n"),
    author: newest.author,
    senderClass: lowestClass(messages),
    buffered: messages.length,
    ...files,
    ...named,
  };
}

/**
 * Whether the event these messages would become is more than the pipe will carry, measured on the
 * serialized line the hub writes, in the units the relay's guard compares: the JSON text's UTF-16
 * length, plus the newline that ends the line. Measured as a restored delivery whether or not the
 * buffer is one. The restart line is a fixed width, and reserving it on every buffer is what lets a
 * buffer held under the cap be persisted, restored and delivered under it with the line in front.
 * The measure is the whole event, its `attachments` and `messageIds` lists and every quote tag
 * included, and a list of paths past `MAX_EVENT_ATTACHMENTS` is over the budget too, since the
 * relay would drop it. Exported for the
 * buffers file's reader, which bounds an entry by this and by nothing else, and for the router,
 * which delivers a paste inline only where the message carrying it passes.
 *
 * The attributed shape measured here is never shorter than the ungated shape of the same single
 * message: the restart line and the `<author> (<class>): ` prefix it adds outweigh what the ungated
 * shape spends in its place, the closing lines with the blank line and line breaks that set them
 * off where the attributed shape spends the tags with their leading spaces. The quote line is the
 * quote tag's own length, or one character longer in its gone form, so a quote widens that
 * difference by its line breaks and that one character at most. So a lone message that passes here
 * fits the pipe in either shape.
 *
 * With `heldAt`, the measure is the message hold's event, which opens with `holdLine` in place of
 * the restart line. The hold line is a fixed width too, and longer than the restart line, so a
 * measure taken without `heldAt` understates a hand-over's event. The router passes it wherever it
 * measures a line it will hand over: a held line's paste at its intake, and each line after the
 * first that joins a hand-over's event.
 */
export function overBudget(chatId: string, messages: readonly BufferedMessage[], heldAt?: number): boolean {
  const event = heldAt === undefined ? bufferedEvent(chatId, messages, 0) : bufferedEvent(chatId, messages, undefined, heldAt);
  if ((event.attachments?.length ?? 0) > MAX_EVENT_ATTACHMENTS) return true;
  return JSON.stringify(event).length + 1 > MAX_EVENT_UNITS;
}

/**
 * The lines the judge is sent: the newest buffered lines that fit the shared code point cut,
 * oldest first. The latest message is always sent, and is cut alone where it alone exceeds the
 * limit. A typed line cannot reach it: its name is bounded by the gateway's
 * `MAX_AUTHOR_NAME_LENGTH` and its text by the router's `MAX_INBOUND_TEXT_LENGTH`, whose sum with
 * the line's own prefix sits under `MAX_JEV_CODE_POINTS`, which the gate's test pins. A line
 * carrying a paste inline can, and is the one the cut-alone path serves: the judge reads its
 * beginning, and the session is still delivered the whole of it.
 */
export function conversationLines(
  messages: readonly BufferedMessage[],
  budget: number = MAX_JEV_CODE_POINTS,
): string[] {
  const lines: string[] = [];
  let remaining = budget;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const line = bufferedLine(messages[index]);
    const length = [...line].length;
    if (length > remaining) {
      if (lines.length === 0) lines.push(sliceCodePoints(line, remaining));
      break;
    }
    lines.push(line);
    remaining -= length;
  }
  return lines.reverse();
}

const PREAMBLE =
  "The `conversation` is the newest part of a group chat between a few people and an AI " +
  "assistant, one message per line, oldest first, each line written as `<name> (<class>): " +
  "<text>`. `assistant_last_message` is the assistant's most recent message in this chat, or " +
  "`never`, and `seconds_since_assistant_posted` is how long ago it was written. The assistant " +
  "answers when it is wanted and stays out of the people's own exchanges with each other.";

/**
 * The one question, yes-or-no (`noul`), keyed by the name its answer comes back under. The
 * wording is the one measured against labelled shadow rows in
 * `docs/archive/plans/channels_gate-question-retune_spec_v1.md`, so a change to it is a change to
 * what that measurement vouches for.
 */
export const GATE_QUESTIONS = {
  worth_answering: {
    type: "noul",
    instructions:
      `${PREAMBLE} Have the people in the conversation said enough, for now, that the assistant ` +
      "should answer? Count a question or request, and also an answer, approval, decision, " +
      "correction, instruction or report of a finished step on something the assistant asked, " +
      "proposed or is working on, since the assistant acts on those. Do not count a thought, " +
      "paste or list that is still coming, an exchange between the people themselves, or a " +
      "closing thanks or praise after finished work that leaves the assistant nothing to do.",
    criteria: {
      true: "Yes, the people have said enough that the assistant should answer now.",
      false: "No, the assistant should wait or stay out of it.",
    },
  },
} as const;

/**
 * How much of the assistant's last reply the judge is sent: its last code points, where a reply's
 * closing question sits. The measured value.
 */
export const MAX_REPLY_CODE_POINTS = 4_000;

/** The end of a reply the judge is sent, cut on code points so no surrogate pair is split. */
export function replyTail(text: string): string {
  const points = [...text];
  return points.length <= MAX_REPLY_CODE_POINTS
    ? text
    : points.slice(points.length - MAX_REPLY_CODE_POINTS).join("");
}

/**
 * The gate's repeat log, keyed by the failure kind; the thread rides beside it. The kinds are the
 * client's closed set plus a handler throw, so the map is bounded without a sweep.
 */
export const GATE_REPEAT_LOG: RepeatLogSurface<[threadId: string]> = {
  windowMs: 60_000,
  firstLine: (kind, threadId) => `response gate: ${kind} thread=${threadId}`,
  countLine: (kind, suppressed) =>
    `response gate: ${kind} occurred ${String(suppressed)} more time(s) in the last 60000ms`,
};

/**
 * The journal on disk: one JSON row per line, appended to `file` and rotated at the broker log's
 * size and file count through the log's own rotation. Written for the owning user only, since a
 * row holds message text, and the directory is the state file's, made the way the state file's
 * writer makes it: once, before the first row, and again only where an append finds it gone.
 * Throws on a failed write; the gate logs that and delivers regardless.
 */
export function createResponseGateJournal(options: {
  file: string;
  maxBytes: number;
  maxFiles: number;
}): (row: JournalRow | NotedRow) => void {
  let directoryMade = false;
  const append = (line: string): void => {
    if (!directoryMade) {
      mkdirSync(path.dirname(options.file), { recursive: true, mode: 0o700 });
      directoryMade = true;
    }
    appendFileSync(options.file, line, { encoding: "utf8", mode: 0o600 });
  };
  return (row) => {
    const line = `${JSON.stringify(row)}\n`;
    try {
      append(line);
    } catch (error) {
      if ((error as { code?: unknown }).code !== "ENOENT") throw error;
      // The directory was removed under the running broker: made again, once, for this row.
      directoryMade = false;
      append(line);
    }
    if (statSync(options.file).size >= options.maxBytes) rotate(options.file, options.maxFiles);
  };
}

/**
 * The held buffers on disk, written whole through the registry snapshot's own atomic write, so a
 * crash mid-write leaves the previous set rather than a truncated file, and for the owning user
 * only, since the file holds message text. Throws on failure; the gate logs that and holds on.
 */
export function saveHeldBuffers(file: string, buffers: readonly HeldBuffer[]): void {
  writeSnapshot(file, JSON.stringify({ version: HELD_BUFFERS_FORMAT_VERSION, buffers }, null, 2));
}

/**
 * A thread's held messages, the session they are held for, when the oldest was admitted, whether
 * the buffer was restored across a broker restart, the age-cap timer that delivers them, null on
 * a restored buffer until `armRestored` starts it, the quiet-window timer that asks about them,
 * whether that window has elapsed with the ask still owed because a call was in flight, and
 * whether the buffer's omission from the file has been logged, so a buffer holding a secret is
 * named once rather than on every change.
 */
type Held = {
  sessionId: string;
  messages: BufferedMessage[];
  oldestAt: number;
  restored: boolean;
  timer: NodeJS.Timeout | null;
  quiet: NodeJS.Timeout | null;
  quietElapsed: boolean;
  screenedLogged: boolean;
};

/** What one call was asked about, carried back with its verdict: the buffer, its newest id, the lines sent. */
type Asked = { buffer: Held; id: string; lines: string[] };

export function createResponseGate(options: ResponseGateOptions): ResponseGate {
  const setTimer =
    options.setTimer ??
    ((callback: () => void, ms: number): NodeJS.Timeout => setTimeout(callback, ms).unref());
  const clearTimer = options.clearTimer ?? clearTimeout;
  const log = options.log ?? ((): void => {});
  const now = options.now ?? Date.now;
  const held = new Map<string, Held>();
  /** When the bot last posted in each thread, by the gate's clock. */
  const lastPost = new Map<string, number>();
  /**
   * The session's last reply in each thread, keyed by the session that wrote it so a successor
   * holding the thread is never sent it. `text` is the end the judge is sent, or null where the
   * secret screen matched the whole reply.
   */
  const lastReply = new Map<string, { sessionId: string; text: string | null }>();
  /** The threads with a call out. A window elapsing on one of these asks when the call settles. */
  const inFlight = new Set<string>();
  /** Set by `close`: from then on nothing reaches the persist seam, whatever is admitted. */
  let closed = false;

  /**
   * One row. The lines are screened here, on every trigger, so a pasted secret is kept off disk
   * as the client keeps it off the wire; a row that would have carried one carries no lines. The
   * journal's failure is logged and stops nothing: a delivery never waits on disk.
   */
  function record(
    threadId: string,
    sessionId: string,
    id: string,
    trigger: BufferTrigger,
    outcome: JournalRow["outcome"],
    detail: { probability?: number; lines?: readonly string[] },
  ): void {
    const lines =
      detail.lines === undefined || detail.lines.some((line) => SECRET_SCREEN.test(line))
        ? undefined
        : detail.lines;
    const row: JournalRow = {
      id,
      time: new Date(now()).toISOString(),
      threadId,
      sessionId,
      trigger,
      ...(detail.probability === undefined ? {} : { probability: detail.probability }),
      outcome,
      ...(lines === undefined ? {} : { lines }),
    };
    try {
      options.journal(row);
    } catch (error) {
      log(`routing: the response gate journal lost a row for thread ${threadId}: ${String(error)}`);
    }
  }

  /** A delivered buffer's row: its newest id and every line it held. */
  function recordDelivery(threadId: string, sessionId: string, delivery: BufferDelivery): void {
    const newest = delivery.messages[delivery.messages.length - 1];
    record(threadId, sessionId, newest.id, delivery.trigger, "delivered", {
      lines: delivery.messages.map(bufferedLine),
    });
  }

  /**
   * What is held, to the persist seam, after each change to it. The lines are screened here as
   * `record` screens a row's, so a pasted secret is kept off disk: a buffer any of whose lines
   * matches is left out, held in memory alone, and named once by thread and count, never by text.
   * The seam's failure is logged and stops nothing: a delivery never waits on disk. Nothing after
   * `close`, so a message the gateway hands over while the broker drains cannot write its one
   * buffer over the file the stop left for the next start.
   */
  function save(): void {
    if (options.persist === undefined || closed) return;
    const buffers: HeldBuffer[] = [];
    for (const [threadId, buffer] of held) {
      // A quoted text rides the file beside the line, so it is screened beside the line.
      const screened = (message: BufferedMessage): boolean =>
        SECRET_SCREEN.test(bufferedLine(message)) ||
        (message.quote?.kind === "message" && SECRET_SCREEN.test(message.quote.text));
      if (buffer.messages.some(screened)) {
        if (!buffer.screenedLogged) {
          buffer.screenedLogged = true;
          log(
            `routing: the buffer held for thread ${threadId} matches the secret screen, so its ` +
              `${String(buffer.messages.length)} messages are held in memory only and would not ` +
              "survive a broker restart",
          );
        }
        continue;
      }
      buffers.push({
        threadId,
        sessionId: buffer.sessionId,
        oldestAt: buffer.oldestAt,
        messages: [...buffer.messages],
      });
    }
    try {
      options.persist(buffers);
    } catch (error) {
      log(`routing: the response gate could not write its held buffers: ${String(error)}`);
    }
  }

  /** A buffer's delivery on `trigger`, carrying its oldest time where it was restored. */
  function deliveryOf(buffer: Held, trigger: BufferTrigger): BufferDelivery {
    return {
      messages: buffer.messages,
      trigger,
      ...(buffer.restored ? { restoredAt: buffer.oldestAt } : {}),
    };
  }

  /** Takes a thread's buffer out of the map with both timers stopped, or nothing if none is held. */
  function release(threadId: string): Held | undefined {
    const buffer = held.get(threadId);
    if (buffer === undefined) return undefined;
    held.delete(threadId);
    if (buffer.timer !== null) clearTimer(buffer.timer);
    if (buffer.quiet !== null) clearTimer(buffer.quiet);
    return buffer;
  }

  /** The age cap: the buffer is handed over as it stands, and the thread starts empty again. */
  function expire(threadId: string): void {
    const buffer = held.get(threadId);
    if (buffer === undefined) return;
    held.delete(threadId);
    if (buffer.quiet !== null) clearTimer(buffer.quiet);
    const delivery = deliveryOf(buffer, "age-cap");
    recordDelivery(threadId, buffer.sessionId, delivery);
    save();
    options.onRelease(threadId, buffer.sessionId, delivery);
  }

  // The judge, built only where the host asks Jev. Its verdicts arrive through `onResult`, which
  // reads the thread's buffer again rather than trusting the one the call was made about: a
  // certain trigger, the age cap or a drop may have emptied it while the call was out.
  const threshold = options.judge?.threshold ?? 1;
  const judge =
    options.judge === undefined
      ? null
      : createJevClient<"worth_answering", Asked>({
          apiKey: options.judge.apiKey,
          questions: GATE_QUESTIONS,
          repeatLog: GATE_REPEAT_LOG,
          ...(options.judge.fetch === undefined ? {} : { fetch: options.judge.fetch }),
          log,
          now,
          onResult: (threadId, asked, result) => {
            inFlight.delete(threadId);
            const trigger: BufferTrigger = result.ok ? "judge" : "judge-failed";
            const detail = {
              ...(result.ok ? { probability: result.answers.worth_answering } : {}),
              lines: asked.lines,
            };
            try {
              const current = held.get(threadId);
              if (current !== asked.buffer) {
                record(threadId, asked.buffer.sessionId, asked.id, trigger, "stale", detail);
              } else if (result.ok && result.answers.worth_answering < threshold) {
                record(threadId, current.sessionId, asked.id, trigger, "held", detail);
              } else {
                // At or above the threshold, or a call that failed: the buffer goes as it stands,
                // with whatever arrived while the call was out, since those lines continue the
                // ask the verdict answered.
                release(threadId);
                record(threadId, current.sessionId, asked.id, trigger, "delivered", detail);
                save();
                options.onRelease(threadId, current.sessionId, deliveryOf(current, trigger));
              }
            } finally {
              // A window that elapsed while this call was out, on this buffer or on one that
              // opened since, owes its ask now, whatever the release above did. A throw out of
              // `onRelease` is the client's to log, and must not strand a buffer waiting on it.
              if (held.get(threadId)?.quietElapsed === true) ask(threadId);
            }
          },
        });

  /** Asks Jev about the thread's buffer as it stands now. Only ever called with no call out. */
  function ask(threadId: string): void {
    const buffer = held.get(threadId);
    if (buffer === undefined || judge === null) return;
    buffer.quietElapsed = false;
    inFlight.add(threadId);
    // The reply is the buffer's own session's, never a predecessor's in the same thread, and its
    // length comes out of the request's shared code point budget so the lines and it fit together.
    const noted = lastReply.get(threadId);
    const reply =
      noted !== undefined && noted.sessionId === buffer.sessionId && noted.text !== null
        ? noted.text
        : null;
    const lines = conversationLines(
      buffer.messages,
      MAX_JEV_CODE_POINTS - (reply === null ? 0 : [...reply].length),
    );
    const posted = lastPost.get(threadId);
    const seconds =
      posted === undefined ? "never" : String(Math.max(0, Math.floor((now() - posted) / 1000)));
    judge.submit(
      threadId,
      {
        conversation: lines,
        assistant_last_message: reply ?? "never",
        seconds_since_assistant_posted: seconds,
      },
      { buffer, id: buffer.messages[buffer.messages.length - 1].id, lines },
    );
  }

  /**
   * The quiet window elapsed: ask now, or note that the ask is owed once the call out settles.
   * Only the buffer's current window counts, so a timer a later message retired asks nothing
   * even where it fires regardless.
   */
  function quietElapsed(threadId: string, timer: NodeJS.Timeout): void {
    const buffer = held.get(threadId);
    if (buffer === undefined || buffer.quiet !== timer) return;
    buffer.quiet = null;
    if (inFlight.has(threadId)) {
      buffer.quietElapsed = true;
      return;
    }
    ask(threadId);
  }

  return {
    admit(threadId, sessionId, message, addressed) {
      const deliveries: BufferDelivery[] = [];
      let buffer = held.get(threadId);
      // Whether what is held changed, which is what earns the persist seam a call: a lone message
      // delivered on its own act into an empty thread held nothing before and holds nothing after.
      let changed = false;

      // A buffer held for a session the thread no longer belongs to is dropped, not handed to the
      // newcomer. `reconcile` drops it at the mutation that moved the thread; this is the same
      // answer for a router nothing reconciles.
      if (buffer !== undefined && buffer.sessionId !== sessionId) {
        release(threadId);
        changed = true;
        if (options.simulated !== true) {
          log(
            `routing: dropped ${String(buffer.messages.length)} buffered messages held for session ` +
              `${buffer.sessionId}, thread ${threadId} now admits for session ${sessionId}`,
          );
        }
        options.onDrop?.(threadId, buffer.sessionId, buffer.messages.length);
        buffer = undefined;
      }

      // A restored buffer is waiting on its session's relay, which is not back yet: the attach
      // delivers it, and that is what ends it being restored. Neither a certain trigger nor the
      // judge hands it over before then, since a pipe that is not there would drop every line the
      // restart kept. A message joins it and waits with it under the re-armed age cap, which bounds
      // the wait; one the event budget will not take goes on its own, and the restored lines stay.
      if (buffer?.restored === true) {
        if (overBudget(threadId, [...buffer.messages, message])) {
          let trigger: BufferTrigger = "size-cap";
          if (addressed.mentionsBot) trigger = "mention";
          else if (addressed.repliesToBot) trigger = "reply";
          const delivery: BufferDelivery = { messages: [message], trigger };
          recordDelivery(threadId, sessionId, delivery);
          deliveries.push(delivery);
          return deliveries;
        }
        buffer.messages.push(message);
        save();
        return deliveries;
      }

      // The second reading of the size cap. A buffer this message would push past the event
      // budget is delivered first, as it stands, so that no event the gate writes is one the relay
      // drops; the message then opens a fresh buffer and is read on its own below, so its own
      // mention, reply or count still delivers it.
      if (buffer !== undefined && overBudget(threadId, [...buffer.messages, message])) {
        release(threadId);
        changed = true;
        const delivery = deliveryOf(buffer, "size-cap");
        recordDelivery(threadId, sessionId, delivery);
        deliveries.push(delivery);
        buffer = undefined;
      }

      const messages = buffer?.messages ?? [];
      messages.push(message);

      // A mention outranks a reply and both outrank the cap, so the trigger names the message's
      // own act where it made one. Either address is certain, which is why neither waits on the
      // cap, the timer or the judge: the person asked the bot, and the buffer goes with the ask.
      let trigger: BufferTrigger | null = null;
      if (addressed.mentionsBot) trigger = "mention";
      else if (addressed.repliesToBot) trigger = "reply";
      else if (messages.length >= options.maxMessages) trigger = "size-cap";

      if (trigger !== null) {
        const delivery: BufferDelivery = { messages, trigger };
        if (buffer !== undefined) {
          release(threadId);
          changed = true;
        }
        recordDelivery(threadId, sessionId, delivery);
        deliveries.push(delivery);
        if (changed) save();
        return deliveries;
      }
      // The timer runs from the oldest message and is never restarted by a later one, so a held
      // ask is late by at most the cap however steadily the thread keeps talking.
      if (buffer === undefined) {
        buffer = {
          sessionId,
          messages,
          oldestAt: now(),
          restored: false,
          timer: setTimer(() => expire(threadId), options.maxWaitMs),
          quiet: null,
          quietElapsed: false,
          screenedLogged: false,
        };
        held.set(threadId, buffer);
      }
      // The quiet window runs from the newest message and restarts on each, so a person typing
      // several lines is not cut mid-thought. A restart also retracts an ask the window had
      // already earned but not made, since the thread was not quiet after all.
      if (options.judge !== undefined) {
        if (buffer.quiet !== null) clearTimer(buffer.quiet);
        const quiet: NodeJS.Timeout = setTimer(() => quietElapsed(threadId, quiet), options.judge.quietMs);
        buffer.quiet = quiet;
        buffer.quietElapsed = false;
      }
      // Held: the buffer opened or grew, and the file must hold it as it now stands.
      save();
      return deliveries;
    },

    notePost(threadId) {
      lastPost.set(threadId, now());
    },

    noteReply(threadId, sessionId, text) {
      if (closed) return;
      // Screened whole, before the cut: a secret straddling the cut would lose the prefix the
      // screen anchors on and be sent unscreened.
      lastReply.set(threadId, { sessionId, text: SECRET_SCREEN.test(text) ? null : replyTail(text) });
    },

    noteNoted(threadId, messageId) {
      const row: NotedRow = { id: messageId, time: new Date(now()).toISOString(), threadId, outcome: "noted" };
      try {
        options.journal(row);
      } catch {
        // The thread alone: the row carries nothing else worth naming, and the error is the disk's.
        log(`routing: the response gate journal lost a noted row for thread ${threadId}`);
      }
    },

    clear(threadId) {
      // The clock goes with the buffer: the session the thread held is over. A thread the bot
      // posted in and whose session ended with nothing held keeps its entry until `close`.
      lastPost.delete(threadId);
      lastReply.delete(threadId);
      const buffer = release(threadId);
      if (buffer === undefined) return 0;
      save();
      return buffer.messages.length;
    },

    close() {
      // Released without a save, and with the seam shut behind it: what was held stays in the
      // file for the next start to restore, whatever the gateway still hands over.
      closed = true;
      for (const threadId of [...held.keys()]) release(threadId);
      lastPost.clear();
      lastReply.clear();
    },

    held: () => [...held].map(([threadId, buffer]) => ({ threadId, sessionId: buffer.sessionId })),

    restore(buffers) {
      for (const entry of buffers) {
        if (held.has(entry.threadId)) {
          log(
            `routing: thread ${entry.threadId} already holds a buffer, so the ` +
              `${String(entry.messages.length)} restored messages held for session ` +
              `${entry.sessionId} are not taken`,
          );
          continue;
        }
        held.set(entry.threadId, {
          sessionId: entry.sessionId,
          messages: [...entry.messages],
          oldestAt: entry.oldestAt,
          restored: true,
          timer: null,
          quiet: null,
          quietElapsed: false,
          screenedLogged: false,
        });
      }
      save();
    },

    armRestored(graceMs) {
      const at = now();
      for (const [threadId, buffer] of held) {
        if (!buffer.restored || buffer.timer !== null) continue;
        // The cap runs on from where the outage found it, and never under the grace: a buffer
        // whose cap passed while the broker was down expires one window after this moment, which
        // is the window its relay has to come back and take it.
        const remaining = Math.max(graceMs, buffer.oldestAt + options.maxWaitMs - at);
        buffer.timer = setTimer(() => expire(threadId), remaining);
      }
    },

    deliverRestored(sessionId) {
      for (const [threadId, buffer] of [...held]) {
        if (buffer.sessionId !== sessionId || !buffer.restored) continue;
        release(threadId);
        const delivery = deliveryOf(buffer, "restored");
        recordDelivery(threadId, sessionId, delivery);
        save();
        options.onRelease(threadId, sessionId, delivery);
      }
    },
  };
}
