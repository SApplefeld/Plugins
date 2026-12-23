// Discord to session: the one path a message from outside this machine takes to reach Claude.
//
// The sender gate is the first thing `deliver` does, and it is deliberately in front of everything
// else: the thread lookup, the verdict pattern, and the relay pipe all sit behind it, so a message
// from anyone the roster does not name is refused before this file has read anything but who wrote
// it. A verdict-shaped message is not a special case there, and it must not become one, because a
// verdict approves a tool call in a running session.
//
// Behind the gate, the paths that consume a message as the operator's act key on the sender's
// class and never on the author's name: a verdict and a held question's typed answer
// run only for an operator. A participant's message, whatever its shape, is delivered as
// the text it is.
//
// The response gate, where a host turns it on, is the last thing before the pipe: a message that
// every reading above has passed joins its thread's buffer instead of going down at once, and the
// buffer goes down whole when a message addresses the bot, a cap is reached, or the judge says the
// thread expects an answer. Nothing about who may say what moves; only when the session hears it.
// In shadow the message goes down at once, and the same buffer runs beside that
// delivery as a simulation whose every decision is journaled and none of which reaches the pipe.
//
// A held buffer survives the broker. In `live` the gate hands every change to what it holds to a
// file beside the journal, and this router reads that file once when it is built: a buffer whose
// session record restored is held again and delivered, under a line saying it was held across a
// restart, when that session's relay attaches; one whose session did not restore is dropped with
// the counted notice a session's end posts. In `off` and `shadow` the file is neither written nor
// read.
//
// An operator's line to a persona whose session cannot take it is held, where the host turns the
// message hold on: the record carries a lineage, the thread is a Discord thread, and the record is
// ended or has no pipe. The thread is told once, and the line goes to the lineage's next session
// with a pipe and a thread, under a line saying it was held, or is dropped at the time limit with a
// counted notice. The broker writes the held lines to a file, which the broker reads at its start.
//
// A process token identifies a pipe. It is not evidence about who sent a message, and no check
// here consults it for that.
import { readFileSync } from "node:fs";
import path from "node:path";
import { inertBlock, renderDoorLine, renderPageLine } from "../discord/render.ts";
import type { CallOutcome } from "../discord/transport.ts";
import { questionOf } from "../decisions/ledger.ts";
import { boundedAuthor, clean, oneLine, withoutInvisible } from "../sanitize.ts";
import { parseVerdict } from "../security/permission.ts";
import type { PermissionDesk, Verdict } from "../security/permission.ts";
import { SNOWFLAKE } from "../security/senders.ts";
import type { SenderClass, SenderGate } from "../security/senders.ts";
import type { RestartAnswer } from "../index.ts";
// A runtime import of a module that takes only types from the Discord code, so a host with no
// Discord still loads none of it through this line.
import { isLocalConversationId } from "../local-surface.ts";
import { liveByLineage } from "../registry.ts";
import type { Registry, SessionRecord } from "../registry.ts";
import { MAX_ATTACHMENTS_PER_MESSAGE, acceptedSource, reducedName, rootPrefix } from "./attachments.ts";
import type { AttachmentIntake, InboundAttachment, RefusalCause } from "./attachments.ts";
import { consoleCommand } from "./console-commands.ts";
import { writeSnapshot } from "../persistence.ts";
import {
  HOLD_FULL_NOTICE,
  HOLD_POLL_MS,
  MAX_HELD_LINES,
  MESSAGE_HOLDS_FORMAT_VERSION,
  declassedHoldNotice,
  expiredHoldNotice,
  heldNotice,
} from "./message-hold.ts";
import type { AdmittedLine, ExpiredHold, HeldLine, MessageHold, StoredHold, StoredLine } from "./message-hold.ts";
import type { TalkFile, TalkTap } from "../web/talk.ts";
import type { PageLine } from "./quote.ts";
import type { RelayEvent, RelayHub } from "./relays.ts";
import {
  DOOR_LINE_ID,
  DOOR_SENDER_PREFIX,
  HELD_BUFFERS_FORMAT_VERSION,
  REACTION_ID_PREFIX,
  WEB_SENDER_PREFIX,
  bufferedEvent,
  createResponseGate,
  overBudget,
  quotedText,
  saveHeldBuffers,
  utcSecond,
} from "./response-gate.ts";
import type {
  BufferDelivery,
  BufferedMessage,
  HeldBuffer,
  JournalRow,
  NotedRow,
  Quote,
  ResponseGate,
  ResponseGateJudge,
  ResponseGateMode,
} from "./response-gate.ts";
import type { ThreadWriter } from "./writer.ts";

/**
 * A message read off the Discord gateway, reduced to what routing needs.
 *
 * The text is untrusted data and stays data: it is passed to the relay verbatim, never interpolated
 * into anything the broker or the relay treats as a command, and never editorialized.
 */
export type InboundMessage = {
  /** The thread it was posted in, which is what identifies the session it is addressed to. */
  threadId: string;
  /**
   * The message's own Discord ID. Nothing in inbound routing reads it: it is the freshness signal
   * the outbound router's narration coalescing consumes, riding here because every message that
   * lands in a thread, this bot's own posts included, arrives over this one gateway event.
   */
  messageId: string;
  /** The author's Discord user ID. The allowlist over it is the only authority for anything here. */
  senderId: string;
  /**
   * The author's display name, already bounded by the gateway's `authorName` for the attribute it
   * rides on the delivered event. A label for the reader and never an authority: nothing here
   * decides anything on it.
   */
  author: string;
  /** True when a bot wrote it. This bot's own cards, replies and notices all come back over the gateway. */
  fromBot: boolean;
  /**
   * True when this bot's own user wrote it, which is narrower than `fromBot`: another bot or a
   * webhook in the thread is a bot and not the assistant. Read by the response gate's last-post
   * clock alone. False before the connection knows its own user.
   */
  fromSelf: boolean;
  /**
   * True when the message mentions this bot's own user directly. A role mention or an @everyone is
   * not one. Read by the response gate alone, which delivers a held buffer on it.
   */
  mentionsBot: boolean;
  /**
   * True when the message replies to one this bot wrote. A reply to anyone else's, or one whose
   * referenced message is gone, is not one. Read by the response gate alone, as the mention is.
   */
  repliesToBot: boolean;
  text: string;
  /**
   * Every attachment Discord listed on the message, as Discord gave it and in its order. Nothing
   * here is trusted and nothing is cut at the gateway: the intake decides what is taken in, and a
   * file it refuses is named back to the thread.
   */
  attachments: readonly InboundAttachment[];
  /**
   * The earlier message this one replied to, read by the gateway from the reply link: its author's
   * name as `authorName` gives it, its own creation time and its text as Discord gave it, or `gone`
   * where that message was deleted or could not be read. Absent where the message replied to none.
   * The text is untrusted data exactly as `text` is, and is bounded the same way before it is held.
   */
  repliedTo?: Quote;
};

/** Whether a reaction was put on a message or taken off it. */
export type ReactionAction = "added" | "removed";

/**
 * A reaction read off the Discord gateway, reduced to what routing needs. Every string in it is
 * untrusted data, as a message's text is, and reaches a session only inside a line the broker
 * composes around it.
 */
export type InboundReaction = {
  /** The thread the reacted-on message sits in. */
  threadId: string;
  /** The reacted-on message's own Discord id: the key the ask lookup and the two desks read. */
  messageId: string;
  /** The reactor's Discord user id. The allowlist over it is the only authority for anything here. */
  senderId: string;
  /** The reactor's display name, bounded by the gateway's `authorName`. A label, never a key. */
  author: string;
  /** The emoji as Discord names it: the character itself for a standard emoji, `:name:` for a custom one. */
  emoji: string;
  action: ReactionAction;
  /**
   * The reacted-on message: its author's name as `authorName` gives it, its own creation time in
   * epoch ms, its text as Discord gave it, and whether this bot's own user wrote it. Null where the
   * gateway could not read it.
   */
  target: { author: string; at: number; text: string; own: boolean } | null;
  /**
   * When the gateway listener took the reaction off the connection, in epoch ms, stamped before any
   * read. The hold counts from it, so the time a read takes is spent out of the hold and never
   * added to it.
   */
  arrivedAt: number;
};

/**
 * What a removal is matched to its addition by: the thread, the message, the reactor and the emoji,
 * each readable off the gateway's event with no read at all.
 */
export type ReactionKey = Pick<InboundReaction, "threadId" | "messageId" | "senderId" | "emoji">;

/**
 * How long a reaction is held before it is acted on or handed to a session, so a reaction taken off
 * again inside it, a swipe undone or a thumbs-up withdrawn, costs nothing at all.
 */
export const REACTION_HOLD_MS = 30_000;

/**
 * Most reactions one hold takes. A reaction past it is dropped, and logged once for the hold, so a
 * burst of reactions in one thread holds a bounded list in memory.
 */
export const MAX_HELD_REACTIONS = 50;

/**
 * Whether an emoji is Discord's thumbs-up, in any of its skin tones. A custom emoji is never one,
 * whatever it is named, since the gateway names it `:name:`.
 */
export function isThumbsUp(emoji: string): boolean {
  return /^\u{1F44D}[\u{1F3FB}-\u{1F3FF}]?$/u.test(emoji);
}

/** An ask a reacted-on message belongs to, as the ask lookup names it. */
export type ReactedAsk = {
  /** The ask's id in its persona's ledger. */
  id: string;
  /** The stored question, its recommendation segment not yet stripped. */
  question: string;
  /**
   * The recommendation as the ask's message in the decisions thread drew it, whole or cut as that
   * message cut it, or null where the ask's entry carries none.
   */
  recommend: string | null;
  /** The persona that raised it, which is the lineage its live session carries. */
  lineage: string;
};

/**
 * The line a reaction becomes, in one of three bracketed forms: on an ask's card or one of its
 * brief parts, the ask by id and question, with the recommendation its card drew where it drew
 * one; on a message that was read, its author, time and an excerpt; otherwise the unreadable form.
 * The relay's instructions name the line's opening, `[reaction`, and say the line is text a writer
 * could have typed. Every untrusted string in it is bounded as typed text is and made one line,
 * so none can leave its quote marks or start a line. Each is then cut by `quotedText` except the
 * recommendation, which the decisions-thread message already held to
 * `MAX_MESSAGE_RECOMMEND_LENGTH` and which a second cut would misquote. The names are the
 * gateway's `authorName`, as a quotation's author is.
 */
export function reactionText(
  reaction: Pick<InboundReaction, "emoji" | "action" | "target">,
  ask: Pick<ReactedAsk, "id" | "question" | "recommend"> | null,
): string {
  const emoji = quotedText(reaction.emoji);
  const verb = reaction.action === "added" ? "added on" : "removed from";
  if (ask !== null) {
    const question = quotedText(bounded(questionOf(ask.question)).text);
    const recommending =
      ask.recommend === null || ask.recommend === ""
        ? ""
        : // Already cut by the decisions-thread message's own bound, so it is collapsed to one line
          // and quoted with no second cut, which would misquote what that message showed.
          ` recommending "${oneLine(bounded(ask.recommend).text)}"`;
    return `[reaction ${emoji} ${verb} ask "${quotedText(ask.id)}": "${question}"${recommending}]`;
  }
  const target = reaction.target;
  if (target === null) return `[reaction ${emoji} ${verb} a message that could not be read]`;
  return (
    `[reaction ${emoji} ${verb} ${target.author}'s message at ${utcSecond(target.at)}: ` +
    `"${quotedText(bounded(target.text).text)}"]`
  );
}

/**
 * Ceiling on the text handed to a session, in code points. It matches Discord's own maximum
 * message length, the 4,000-character Nitro ceiling and the longest message any client can send,
 * so no message Discord delivers is cut. The slice below is the backstop for a future cap change,
 * not a working path. The pipe carrying the text is the session's own MCP transport, so the bound
 * stays the broker's to set rather than Discord's.
 */
export const MAX_INBOUND_TEXT_LENGTH = 4_000;

/**
 * Most messages one session is handed in a window, and the window. A session steered from a phone
 * receives a handful of messages an hour; a burst past this is a mistake or a stuck client, and
 * the ceiling keeps either from flooding a running session's context.
 */
export const MAX_INBOUND_PER_WINDOW = 20;
const INBOUND_WINDOW_MS = 60_000;

/**
 * What a line typed on the operator's web page became. `delivered` is the pipe took it or the live
 * response gate holds it; the rest name why nothing reached the session. `empty` is a text with no
 * visible words once the invisible class is stripped and no file beside it, which the route refuses
 * as a malformed body. `unknown-file` is a file id this broker does not hold from the page for the
 * session the line would reach, as after that session was replaced or the broker restarted; the
 * route answers it as a status, so the page sends its files again.
 */
export type WebDeliveryStatus =
  | "delivered"
  | "no-session"
  | "ended"
  | "no-thread"
  | "no-channel"
  | "rate"
  | "empty"
  | "unknown-file";

/**
 * What a line typed in the page's composer became: each status with the meaning
 * `WebDeliveryStatus` gives it, and two of the message hold's. `held` is that no session of the
 * lineage could take the line, so it was kept for the lineage's next session, and the thread is told
 * if it is dropped. `hold-full` is that no session could take it and the lineage's hold is full, so
 * nothing was kept or sent. Only the say route answers these; an act and a door line never do.
 */
export type WebSayStatus = WebDeliveryStatus | "held" | "hold-full";

/**
 * What a line handed in through the local door became: each status with the meaning
 * `WebDeliveryStatus` gives it. `unknown-file` is a file id the store does not hold as an upload
 * for the session the line would reach, whether the door or the page sent it.
 * `board-act` is the door's own refusal: at operator standing the line's words open as a
 * workers-board act does, and the door carries no board act, so nothing reached the session, its
 * thread or the talk ring.
 */
export type DoorDeliveryStatus = WebDeliveryStatus | "board-act";

/**
 * What a typed answer from the page did. `answered` resolved the session's held question with the
 * words; `no-question` found none the desk would answer with them, and delivered and posted nothing.
 * `too-long` is a line past the inbound ceiling, which is never an answer, as a cut Discord message
 * is not.
 */
export type WebAnswerStatus = "answered" | "no-session" | "ended" | "no-thread" | "empty" | "too-long" | "no-question";

/**
 * What a typed answer handed in through the local door did: each status with the meaning
 * `WebAnswerStatus` gives it. `refused` is the router's own answer on a host that does not give the
 * door operator standing: nothing was read and no desk was called. The door serves its answer path
 * only at operator standing, so no caller of the door reads `refused`.
 */
export type DoorAnswerStatus = WebAnswerStatus | "refused";

/**
 * What a verdict handed in through the local door did. `resolved` is the permission desk applied it
 * to the request it names, in the thread of the lineage's live session and under that request's own
 * nonce. `closed` is the desk holds no such request there under that nonce, and nothing was applied,
 * posted or shown to the talk ring. `no-session`, `ended` and `no-thread` name why no desk was asked.
 * `refused` is as `DoorAnswerStatus` gives it.
 */
export type DoorVerdictStatus = "resolved" | "closed" | "no-session" | "ended" | "no-thread" | "refused";

/**
 * The id a web line's event carries where its Discord post failed, so the line still reaches the
 * session under an id of its own. A line under one has no thread message, so the talk ring is given
 * no receipt key for it and the tracker's stage for it is never read.
 */
export const UNPOSTED_WEB_ID_PREFIX = "web-";

/**
 * The prefixes a reaction line's id, a page line's sender id and a door line's sender id carry. They
 * are declared in `response-gate.ts`, which reads them to tell an operator line from the rest and
 * which this module imports, and exported here too for this module's readers.
 */
export { DOOR_SENDER_PREFIX, REACTION_ID_PREFIX, WEB_SENDER_PREFIX };

/**
 * The label a door line's author rides under on its event, in the held buffer and in the talk ring:
 * the name bounded as the gateway bounds a display name and whole past an `@`, or the
 * door's own label where the bound leaves nothing, then ` (portal)`. The label runs past the author
 * bound, so a held line's label is built again from its sender id at a restore rather than read
 * back from the file, where the loader's bound would cut it.
 */
function doorAuthorLabel(name: string): string {
  return `${boundedAuthor(name) || "portal"} (portal)`;
}

/**
 * The prefixes a workers-board act opens with. A page line whose bounded words open with one, case
 * and all, and that carries no file is a control line for the session's plugin rather than part of
 * the conversation the response gate times, so it is handed over at once and alone, whatever the
 * gate's mode, and joins no buffer. A Discord line is never one, whatever its words.
 */
const BOARD_ACT_PREFIXES: readonly string[] = ["[PAUSE]", "[RESUME]"];

/** Whether a page line is a board act: its bounded, trimmed words open with a board act's prefix and it carries no file. */
function isBoardAct(words: string, fileIds: readonly string[]): boolean {
  return fileIds.length === 0 && BOARD_ACT_PREFIXES.some((prefix) => words.startsWith(prefix));
}

/**
 * Whether a session's plugin would read `words` as a workers-board act where they reach it alone in
 * an operator's event. The reader that owns the rule is the personas plugin's operator-line reader,
 * which trims the event's text and tests how it opens against these prefixes, case and all. The test
 * here copies that rule by hand, so it is never narrower than that reader only while the plugin's
 * prefixes and their reading stay as they are.
 */
function opensAsBoardAct(words: string): boolean {
  const opening = words.trim();
  return BOARD_ACT_PREFIXES.some((prefix) => opening.startsWith(prefix));
}

/** One code point that is a letter or a digit, by the Unicode classes L and N. */
const WORD_POINT = /^[\p{L}\p{N}]$/u;

/** Whether the code point is a letter or a digit; an absent one is neither. */
function isWordPoint(point: number | undefined): boolean {
  return point !== undefined && WORD_POINT.test(String.fromCodePoint(point));
}

/** The code point that ends just before `at`, read whole where it is a surrogate pair, or undefined at the start. */
function codePointBefore(text: string, at: number): number | undefined {
  if (at === 0) return undefined;
  const low = text.charCodeAt(at - 1);
  if (at >= 2 && low >= 0xdc00 && low <= 0xdfff) {
    const high = text.charCodeAt(at - 2);
    if (high >= 0xd800 && high <= 0xdbff) return text.codePointAt(at - 2);
  }
  return low;
}

/**
 * Whether a typed line's bounded words name the persona whose lineage is given, which admits the
 * line to the response gate as a mention on a local conversation, the one way a person typing there
 * has to say "answer now". Both are lowered, and the lineage names the session where it stands in the
 * words with no letter or digit on either side, so `@steward`, `Steward,` and `steward's` name
 * `STEWARD` and `stewardship` does not. Every occurrence is tried, so a failing one never hides a
 * passing one after it. The search is plain, never a pattern built from the lineage, so a lineage
 * such as `C++` matches as written. A null lineage, or one under two code points, names nothing.
 */
export function namesLineage(words: string, lineage: string | null): boolean {
  if (lineage === null || [...lineage].length < 2) return false;
  const name = lineage.toLowerCase();
  const text = words.toLowerCase();
  for (let at = text.indexOf(name); at !== -1; at = text.indexOf(name, at + 1)) {
    if (!isWordPoint(codePointBefore(text, at)) && !isWordPoint(text.codePointAt(at + name.length))) return true;
  }
  return false;
}

/** The name a web line is attributed to: the login's part before `@`, bounded as the gateway bounds a name. */
export function webAuthorName(login: string): string {
  const name = boundedAuthor(login.split("@")[0]);
  return name === "" ? "operator" : name;
}

/** The label a web line's author rides under on its event and in the talk ring. */
export function webAuthorLabel(login: string): string {
  return `${webAuthorName(login)} (page)`;
}

/** Free of anything that can hide or reorder what it says, and trimmed, and never cut. */
function visibleText(text: string): string {
  return withoutInvisible(text).trim();
}

/** A file the page sent, as a web line carries it: its id in the page's store and what it was saved as. */
type WebUpload = { id: string; path: string; name: string; contentType: string };

/**
 * The thread posts a web line's copy takes, in order. The text is rendered by the machinery a voice
 * line is rendered by. The messenger carries one file a post, so the first file rides the text's last
 * post, as a reply's file does, and each other file, or the first where there is no text, rides a
 * post of its own under the author label and the file's reduced name.
 */
function pagePosts(
  render: TypedLine["render"],
  name: string,
  words: string,
  uploads: readonly WebUpload[],
): Array<{ text: string; upload: WebUpload | null }> {
  const posts: Array<{ text: string; upload: WebUpload | null }> = render(name, words).map((part) => ({ text: part, upload: null }));
  for (const [index, upload] of uploads.entries()) {
    const last = posts[posts.length - 1];
    if (index === 0 && last !== undefined) last.upload = upload;
    else for (const part of render(name, upload.name).slice(0, 1)) posts.push({ text: part, upload });
  }
  return posts;
}

/**
 * What tells a page line from a door line on the one path that delivers both: who the line is
 * attributed to, the class it is delivered under, how its thread copy is rendered, whether its words
 * can make it a workers-board act, the word a log line names its surface by, and, for a door line
 * whose caller gave one, the line's id.
 */
type TypedLine = {
  name: string;
  author: string;
  senderId: string;
  senderClass: SenderClass;
  render: (name: string, text: string) => string[];
  boardActs: boolean;
  surface: "web" | "door";
  lineId?: string;
};

/**
 * What tells the page from the door on the one path a typed answer takes, and on the copy a door
 * verdict leaves: who the act is attributed to, the class its ring line carries, how its thread copy
 * is rendered, and the word a log line names its surface by.
 */
type TypedAct = Pick<TypedLine, "name" | "author" | "senderId" | "senderClass" | "render" | "surface">;

/** What tells a page line apart, for the admitted `login`: the composer's line and an act's alike. */
function pageLine(login: string): TypedLine & { surface: "web" } {
  return {
    name: webAuthorName(login),
    author: webAuthorLabel(login),
    senderId: `${WEB_SENDER_PREFIX}${login}`,
    senderClass: "operator",
    render: renderPageLine,
    boardActs: true,
    surface: "web",
  };
}

/** A message the router built, carrying the paths saved from it, or no field where there are none. */
function withFiles(message: BufferedMessage, files: readonly string[]): BufferedMessage {
  return files.length === 0 ? message : { ...message, attachments: [...files] };
}

/**
 * Bounded, free of anything that can hide or reorder what it says, and cut on code points so a
 * truncation cannot leave a lone surrogate. Still entirely attacker-controlled text.
 *
 * The invisible class is stripped here rather than at a render site because this path has no render
 * site: the text goes to the model, while the operator reads the original in Discord. A bidi
 * override is exactly the character that would show those two different messages, and the whole
 * control this design rests on is a person deciding what is safe to send.
 *
 * Whether the cut fired rides along with the text, because announcing it is not this function's
 * call: the notice belongs only to a message that was actually delivered, and only the caller
 * knows whether one was.
 *
 * Exported for the quote reader, which screens a message it reads back from Discord exactly as a
 * delivered message's text is screened here.
 */
export function bounded(text: string): { text: string; truncated: boolean } {
  const visible = visibleText(text);
  const characters = [...visible];
  const truncated = characters.length > MAX_INBOUND_TEXT_LENGTH;
  return {
    text: truncated ? characters.slice(0, MAX_INBOUND_TEXT_LENGTH).join("") : visible,
    truncated,
  };
}

/**
 * A reply's referenced message as the buffer holds it: its text bounded as typed text is, then made
 * one line and cut by `quotedText`, so the buffer and its file hold no more of another author's
 * words than the session reads, and its name as the gateway bounded it.
 */
function heldQuote(quote: Quote): Quote {
  return quote.kind === "gone" ? quote : { ...quote, text: quotedText(bounded(quote.text).text) };
}

/** The two thread commands that put the bot in a voice channel and take it out. */
export type VoiceCommand = "on" | "off";

/**
 * The voice command a message is, or null. Whole-line and case-insensitive over the visible text, so
 * `Voice On` is the command and `voice on please` is words for the session.
 */
export function voiceCommand(text: string): VoiceCommand | null {
  const line = text.toLowerCase();
  if (/^voice[ \t]+on$/.test(line)) return "on";
  if (/^voice[ \t]+off$/.test(line)) return "off";
  return null;
}

/**
 * Whether a message is the thread command that restarts the broker. Whole-line and case-insensitive
 * over the visible text, as the voice commands are, so `Broker Restart` is the command and
 * `broker restart please` is words for the session.
 */
export function isBrokerRestart(text: string): boolean {
  return /^broker[ \t]+restart$/.test(text.toLowerCase());
}

/** What the thread is told when the broker accepts its restart, before the broker goes down. */
export const RESTARTING_NOTICE =
  "The broker is restarting. Sessions reconnect on their own once it is back.";

/** What the thread is told when the broker refuses its restart, carrying the broker's reason whole. */
export function restartRefusedNotice(reason: string): string {
  return `The broker did not restart: ${reason}.`;
}

/** What the thread is told when a restart it was told of is dropped before it began. */
export function restartCancelledNotice(reason: string): string {
  return `The broker did not restart after all: ${reason}.`;
}

/**
 * The voice module's command seam, present only while `CHANNEL_VOICE` is on. What reaches it is an
 * operator's command in the thread of a live session, and what it answers is the one notice the
 * thread is told, or null for none.
 */
export type InboundVoice = {
  command: (input: {
    threadId: string;
    sessionId: string;
    senderId: string;
    command: VoiceCommand;
  }) => Promise<string | null>;
};

/**
 * What a voice command is answered with while the voice is on but its module is not running: in
 * the moment between the gateway's login and the module's start, and once the broker is stopping.
 * Here rather than beside the module's own notices, so the broker reaches it without loading the
 * voice library.
 */
export const VOICE_NOT_READY_NOTICE =
  "The voice is not ready yet, so nothing was joined or left. Try again in a moment.";

/**
 * The command seam for a voice module that exists only part of the broker's life: each command
 * goes to the module `current` returns, and with none running is answered with the not-ready
 * notice rather than dropped in silence.
 */
export function voiceWhenReady(current: () => InboundVoice | null): InboundVoice {
  return {
    command: async (input) => {
      const voice = current();
      return voice === null ? VOICE_NOT_READY_NOTICE : voice.command(input);
    },
  };
}

/**
 * The response gate as the broker configures it. The router builds the gate from these rather than
 * taking one built elsewhere, because the gate's age-cap timer delivers into this router's own pipe
 * and thread, and only this file holds both.
 */
export type ResponseGateSettings = {
  mode: ResponseGateMode;
  /** A held buffer delivers on reaching this many messages. */
  maxMessages: number;
  /** A held buffer delivers once its oldest message is this old. */
  maxWaitMs: number;
  /** The judge's window, threshold and key. Absent, the gate has its certain triggers alone. */
  judge?: ResponseGateJudge;
  /**
   * Takes one row per gate decision and one per message a turn closed noted, in `shadow` and
   * `live` alike.
   */
  journal: (row: JournalRow | NotedRow) => void;
  /**
   * Where the held buffers are kept across a broker restart, and the floor a restored buffer's
   * age cap is re-armed to, the window a relay is given to reconnect after a restart. Read and
   * written in `live` alone: in `off` and `shadow` a file left by an earlier `live` run is
   * neither read nor touched.
   */
  buffers?: { file: string; graceMs: number };
  /**
   * Injected so a test fires the age cap, the quiet window and the reaction hold without sleeping.
   * The reaction hold takes these whatever the mode, `off` included.
   */
  setTimer?: (callback: () => void, ms: number) => NodeJS.Timeout;
  clearTimer?: (timer: NodeJS.Timeout) => void;
};

export type InboundRouterOptions = {
  registry: Registry;
  relays: RelayHub;
  /** The allowlist over message authors. Required: there is no permissive default to fall back to. */
  gate: SenderGate;
  /** Where a verdict goes, and the only thing that decides whether one names an open request. */
  permissions: PermissionDesk;
  /**
   * The question desk's typed-answer seam. Required, like the gate and the desk above: a router
   * wired without it would hand a parked session's answer to the model as chat and leave the
   * question waiting for a hold expiry nobody is watching for.
   */
  questions: {
    /** True when this text answered the session's held question, and is therefore spent. */
    answerTyped: (sessionId: string, response: string) => boolean;
    /**
     * The id of the question entry the session is held on, or null where none is held. Read only
     * for a door answer that names an entry. Absent, such an answer reads `no-question`.
     */
    heldEntry?: (sessionId: string) => string | null;
    /**
     * The recommended choice of the session's held question where `messageId` is that question's
     * alert and its stored question carries a recommendation, else null. Read by an operator's
     * thumbs-up on that alert. Absent, no thumbs-up answers a question.
     */
    recommendedAt?: (sessionId: string, messageId: string) => string | null;
  };
  /**
   * The ask a message in the broker's decisions thread belongs to, by the message's id: the ask's
   * own card or one of its brief parts. Read for a reaction's line, and for the session a reaction
   * in the decisions thread reaches, which no session's thread binding names. Absent, no reaction
   * names an ask.
   */
  asks?: { forMessage: (threadId: string, messageId: string) => ReactedAsk | null };
  /** The thread bound to a session, as the Discord surface currently holds it. */
  threadFor: (sessionId: string) => string | null;
  /** Writes a notice back into the thread a message could not be delivered from. */
  writer: ThreadWriter;
  /**
   * The response gate's mode, caps and judge. Absent, or in any mode but `live`, every admitted
   * message is delivered at once, which is the path a host with one account takes; in
   * `shadow` the gate runs beside that delivery and journals what it would have done.
   */
  responseGate?: ResponseGateSettings;
  /** Injected so a test drives the rate ceiling without sleeping. */
  now?: () => number;
  log?: (message: string) => void;
  /**
   * The receipt tracker's delivered stage, told once a message is actually handed to a session:
   * on the direct path, right after the pipe takes it, and on the response-gate path, once for
   * each message a released buffer hands over. Optional so a router built with no tracker, as on a
   * host with neither Discord nor the local mode and in every test that wires none, tracks nothing.
   */
  receipts?: { delivered: (threadId: string, messageId: string, at: number) => void };
  /**
   * The transcript ring the talk page and the local door read, present while the web surface or
   * the door is on. Shown one `inbound` line for each message handed to a session, with the author
   * and class the message carries, and one for each typed Discord answer or verdict the thread
   * consumes, which no session is handed. A rate-dropped, refused or ended-session message never
   * reaches it, and a throw out of it is caught and logged with the session and never the text.
   */
  talkTap?: TalkTap;
  /**
   * The thread messenger's post, for the copy of a web line or a door line that goes into the
   * session's Discord thread as the bot. The broker wires it whether the web surface is on or off.
   * Absent, `deliverWeb` and `deliverDoor` post nothing and every such line takes the unposted id.
   */
  page?: {
    post: (input: {
      threadId: string;
      text: string;
      file?: { name: string; data: Uint8Array; contentType: string };
    }) => Promise<CallOutcome<{ messageId: string | null }>>;
  };
  /**
   * The web files store, present only where attachments are on and the web surface or a door at
   * operator standing takes files. `upload` names the file the page or the door sent under an id,
   * `bytesOf` reads it back for its copy in the thread, and `linkFor` names the page's link to a
   * file by the path it was saved at, for the line the talk ring is shown. Absent, a web or door
   * line naming any file id is refused as `unknown-file`.
   */
  webFiles?: {
    upload: (id: string) => { sessionId: string; path: string; name: string; contentType: string } | null;
    bytesOf: (id: string) => Promise<Uint8Array | null>;
    linkFor: (file: string) => TalkFile | null;
  };
  /**
   * The web listener's login list, lower-cased, as the listener's gate admits against it. Read
   * only where a page line held across a restart is restored: the line is the operator's again
   * only where its login is still on this list. Absent, as on a broker with no web surface, no
   * held page line is admitted.
   */
  webOperators?: readonly string[];
  /**
   * Whether the local door is on. Read only where a door line held across a restart is restored:
   * true, the line is delivered again at the standing `doorStanding` names, and absent or false it
   * is dropped.
   */
  door?: boolean;
  /**
   * The standing the host gives the local door, its `CHANNEL_DOOR_STANDING` setting: `operator`
   * makes every door line the operator's, and `participant` or absent a participant's. It is the
   * only thing that decides a door line's class, at the delivery and at a restore alike, and the
   * broker passes it only where the door's routes exist. `answerDoor` and `settleDoor` act only
   * where it names `operator`.
   */
  doorStanding?: "participant" | "operator";
  /**
   * The attachment intake, which fetches a delivered message's files and saves them under the
   * attachments folder the broker's start settled. Absent, a message's attachments are ignored, and
   * a message with no typed text is dropped as one with nothing to hand a session. Its folder is
   * also the only place a path restored from the buffers file may point.
   */
  attachments?: AttachmentIntake;
  /**
   * The voice module, present only while it is on. Absent, `voice on` and `voice off` are text like
   * any other and reach the session.
   */
  voice?: InboundVoice;
  /**
   * The broker's restart, asked by an operator's `broker restart` in a thread holding a session
   * record. It names the thread and the operator's account, never the message text. Absent,
   * `broker restart` is text like any other and reaches the session.
   */
  restart?: (input: { threadId: string; senderId: string }) => RestartAnswer;
  /**
   * The message hold and its time limit, the host's `CHANNEL_MESSAGE_HOLD_MS`, present only where
   * that setting is above 0. An operator's line to a session of a lineage that cannot take it is
   * held here and handed to the lineage's next session that has a pipe and a thread. Absent, such a
   * line takes the ended or unreachable notice, as every line did before the hold.
   *
   * `restore` names the hold's file and the relay restart window. With it, the lines an earlier
   * broker process left in the file are restored when the router is built, before any line can be
   * admitted and write the file over. `armRestored` drops, with the expiry notice, each restored
   * lineage whose oldest line is then more than `holdMs` plus the window old, and starts every other
   * one's time limit no earlier than the window from then, as the gate's `buffers` are restored and
   * armed. Absent, nothing is read.
   */
  messageHold?: { hold: MessageHold; holdMs: number; restore?: { file: string; graceMs: number } };
  /**
   * The quote reader's page map, told each page line `deliverTyped` hands to a session at operator
   * class, with the id the event carries, its screened words and its file count. Only that live
   * hand-over tells it: a line held for a session that cannot take it is not noted at the hold or at
   * its later hand-over, since that hand-over reads the line back from the hold's file, and a line
   * restored from the buffers file is never noted, since a session can write either file. Required,
   * so a broker that stops handing the router its reader's map fails the typecheck. Null where no
   * reader is wired, and then nothing is noted.
   */
  notePageLine: ((line: PageLine) => void) | null;
};

export type InboundRouter = {
  /** Routes one gateway message. Never throws: a failed notice is logged, not propagated. */
  deliver: (message: InboundMessage) => Promise<void>;
  /**
   * Takes one gateway reaction into a hold, after the sender gate classes its reactor. An
   * operator's thumbs-up holds alone, keyed by its thread and the message it sits on, and every
   * other reaction takes its thread's shared hold. A hold flushes `REACTION_HOLD_MS` after the
   * arrival of the first reaction it took, at once where that time has already passed. A removal
   * matching a held addition cancels both. At the flush an operator's thumbs-up on an open permission prompt
   * or on the held question's alert is spent as that verdict or answer, and every other reaction
   * becomes a line in the reactor's name, handed to the thread's session or, in the decisions
   * thread, to the session of the ask's persona. Never throws.
   */
  react: (reaction: InboundReaction) => void;
  /**
   * Cancels the held addition a removal names, by the same account, the same emoji and the same
   * message, and answers whether one was held. Synchronous and reading nothing, so the gateway
   * asks it the moment a removal arrives. Where it answers false the removal travels on to `react`
   * for its withdrawal line.
   */
  withdraw: (reaction: ReactionKey) => boolean;
  /**
   * Hands a line the operator typed on the web page to the live session carrying `lineage`, as an
   * operator's message. The caller has already established that `login` is an admitted operator:
   * this is the one path a web request becomes the operator's word, and it trusts the gate in front
   * of it as `deliver` trusts the sender gate. The line is posted into the session's thread as the
   * bot first, under the author label, and that post's id is the id the event and the receipts
   * carry; a failed post costs the line its receipts and nothing else. `fileIds` name files the
   * page sent before the line, each of which must be one the web files store saved for the session
   * the line reaches, else nothing is posted or delivered and the answer is `unknown-file`. The
   * event carries their saved paths, and the thread's copy carries the files. Never throws.
   */
  deliverWeb: (lineage: string, login: string, text: string, fileIds: readonly string[]) => Promise<WebDeliveryStatus>;
  /**
   * `deliverWeb` for the line the page's composer sends, which the message hold may keep. With a
   * hold, a line that names no file, is no workers-board act and has visible words is held where no
   * session of the lineage can take it now and a record of the lineage has a Discord thread: the
   * newest record ended, the live record's pipe gone, the live record's thread not yet bound while an
   * earlier record has one, or the lineage still holding lines after the hand-over this waits for.
   * Such a line is offered to that record's rate window, held under that thread, and answered `held`,
   * or `hold-full` where the lineage holds the most lines a hold takes, with the thread told on the
   * hold's rule. A held line is posted to the thread when it is handed over, never before. Every
   * other line takes `deliverWeb`'s path and answer. Never throws.
   */
  deliverSay: (lineage: string, login: string, text: string, fileIds: readonly string[]) => Promise<WebSayStatus>;
  /**
   * Hands a line `name` wrote, handed in through the local door, to the live session carrying
   * `lineage`, on the path a page line takes: the same bound on the text, the same rate window, and
   * a copy posted into the session's thread first. The line's class is the standing the host gives
   * the door, the router's `doorStanding` option: a participant's unless the host names `operator`,
   * whoever the caller says wrote it, and nothing the caller sends reaches the class. The door's key
   * is a file any session under the broker's account can read, so on a host that names `operator`
   * such a session can write a line the receiving session reads as the operator's. At either
   * standing the line is delivered as words, so it approves no tool call and answers no held
   * question. It is never a workers-board act either: the session's plugin reads one off an
   * operator's event by how its text opens, so at operator standing a line whose bounded words,
   * trimmed, open with `[PAUSE]` or `[RESUME]` is refused as `board-act`, unchanged and with
   * nothing handed over, held, posted or shown to the talk ring, and at participant standing the
   * same line is delivered, since no reader acts on a participant's. `fileIds` name files the door
   * took before the line, absent or empty for a line with none, and are judged as `deliverWeb`
   * judges its own: each must be an upload the web files store saved for the session the line
   * reaches, else nothing is posted or delivered and the status is `unknown-file`. `name` is
   * a display name the caller chose, bounded as the gateway bounds one. `truncated` is true where
   * the text ran past the inbound ceiling and was cut. `lineId` is the id the caller chose for the
   * line, which `POST /door/line` has already checked against `DOOR_LINE_ID`; the line keeps it
   * through a held buffer, and its talk ring line carries it as `lineId`, absent where none was
   * given. It does not read the router's `door` option: the door's routes, and so the calls to
   * this, exist only while the door is on. Never throws.
   */
  deliverDoor: (
    lineage: string,
    name: string,
    text: string,
    fileIds?: readonly string[],
    lineId?: string,
  ) => Promise<{ status: DoorDeliveryStatus; truncated: boolean }>;
  /**
   * Answers the question the live session carrying `lineage` is held on with a line the operator
   * typed on the page, through the desk's `answerTyped`, the seam a typed Discord answer takes. The
   * caller has established `login` is an admitted operator, as for `deliverWeb`. An answered line
   * is then posted into the session's thread under the author label, as a page line is, and shown
   * to the talk ring as an inbound line; it is never handed to the session as a message, since the
   * answer is its tool result. A line the desk refuses posts nothing. Never throws.
   */
  answerWeb: (lineage: string, login: string, text: string) => Promise<WebAnswerStatus>;
  /**
   * Answers the question the live session carrying `lineage` is held on with a line `name` wrote,
   * handed in through the local door, on the path `answerWeb` takes: the same bound on the text, the
   * same desk seam, the same thread's turn, and no rate window spent and no relay pipe read. The
   * router's `doorStanding` option gates it: where the host does not name `operator` the answer is
   * `refused`, and nothing is read and no desk is called. An answered line is posted into the
   * session's thread and shown to the talk ring under `<name> (portal)`, with the sender id
   * `portal:<name>`, the operator's class and the door's mark. `name` is a display name the caller
   * chose, bounded as `deliverDoor` bounds it, so the copy shows that the answer came through the
   * door and never who gave it. The words go to the held hook as the question's answer and never to
   * the session's channel as an event, so no reader of an operator's event sees them. Where
   * `entryId` is given and is not the id of the entry the session holds, nothing is answered and
   * the status is `no-question`. Never throws.
   */
  answerDoor: (lineage: string, name: string, text: string, entryId?: string) => Promise<DoorAnswerStatus>;
  /**
   * Settles a tool call the live session carrying `lineage` is waiting on with a verdict `name`
   * gave, handed in through the local door. The verdict goes to the permission desk's `resolve` for
   * that session's thread with `nonce`, the nonce of the request it names, inside the thread's turn.
   * The nonce is never null here: the desk skips its nonce check for a caller that states it has
   * none, and a door verdict always names the one its pending read carried. No sender gate stands
   * in front of this path. The router's `doorStanding` option gates it as it gates `answerDoor`, and
   * `refused` calls no desk. It spends no rate window. A resolved verdict is posted into the thread
   * and shown to the talk ring as a door line of the operator's class under `<name> (portal)`, its
   * text `y <requestId>` for allow and `n <requestId>` for deny, the words an operator types. A
   * failed thread post is logged and changes no verdict. A verdict the desk does not take reads
   * `closed`, and nothing is posted or shown. Never throws.
   */
  settleDoor: (lineage: string, name: string, verdict: Verdict, nonce: string) => Promise<DoorVerdictStatus>;
  /**
   * Drops the held buffer, and its timer, of every thread whose session has ended or left the
   * registry, delivering nothing. Called with the full record set on every registry mutation, the
   * seam a session's end reaches, because a session ends on several paths and that is the one
   * that sees them all. A no-op with the gate off. Never throws.
   */
  reconcile: (sessions: readonly SessionRecord[]) => void;
  /**
   * Drops every held buffer and its timer, delivering nothing and writing nothing, so the buffers
   * file keeps what was held for the next start to restore. For the broker stopping: a held
   * buffer is not a reason to wait, and its timer must not fire into pipes being torn down. The
   * message hold's timer stops the same way, and its held lines stay in its file with no notice
   * posted. A no-op with the gate off and no hold. Never throws.
   */
  close: () => void;
  /**
   * A relay attached for `processToken`. Delivers the buffer restored across a broker restart for
   * the session that token holds, if one is still held; a buffer opened since stays held. Called
   * by the relay hub's attach signal. With a message hold, every attach also starts a hand-over of
   * each lineage whose next session can now take its lines, with the gate off or on. The buffer's
   * part is a no-op with the gate off or in shadow. Never throws.
   */
  relayAttached: (processToken: string) => void;
  /**
   * Starts the age cap of every buffer restored across a broker restart, re-armed from its oldest
   * message as of now and floored at the relay restart window. For the moment the listener binds,
   * beside the relay hub's restart windows: the restore itself runs when the router is built,
   * before the Discord login is awaited, and a cap measured then would spend the login on the
   * window a relay has to come back. The message hold's restored lines are treated the same way:
   * restored when the router is built, their time limit starts here, no earlier than the restart
   * window from now, and the hold's poll is armed where the hold holds lines. A restored lineage
   * whose oldest line is already more than the time limit plus the restart window old is removed
   * from the hold before this returns, so no relay attaching after it is handed those lines, and its
   * threads are told with the expiry notice, posted after and not awaited. The buffer's part is a
   * no-op with the gate off or in shadow. Never throws.
   */
  armRestored: () => void;
  /**
   * The session's reply reached its thread. Hands the reply to the gate, which sends the judge
   * its end beside the held lines, and on a local conversation also stamps the last-post clock.
   * A no-op with the gate off or the session holding no thread. Never throws.
   */
  noteReply: (sessionId: string, text: string) => void;
  /**
   * A session's turn closed noted over `messageId` in `threadId`, as the receipt tracker marked
   * it. Hands the pair to the gate, which journals it. A no-op with the gate off. Never throws.
   */
  noteNoted: (threadId: string, messageId: string) => void;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * One segment of a path the intake writes: the session's folder or the file's own name. Both start
 * with a letter or digit and hold letters, digits, dot, dash and underscore alone, since the
 * session id is held to that alphabet before a path is formed and the file name is the message id,
 * its position and the reduced name.
 */
const SAVED_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Whether a path read back from the buffers file is one the intake could have written for this
 * entry's session: absolute, already in its resolved form, and exactly two segments of that
 * alphabet under the attachments folder, the first of them the session's own id, which is the
 * folder the intake names after it unchanged. A path anywhere else, another session's folder
 * included, is never handed to a session, since the file is writable by anything running as this
 * user and a session opens what an attachment attribute names.
 */
function savedPath(file: string, root: string | null, sessionId: string): boolean {
  if (root === null || !path.isAbsolute(file) || path.resolve(file) !== file) return false;
  const prefix = rootPrefix(root);
  if (!file.startsWith(prefix)) return false;
  const segments = file.slice(prefix.length).split(path.sep);
  if (segments.length !== 2 || segments[0] !== sessionId) return false;
  return segments.every((segment) => SAVED_SEGMENT.test(segment));
}

/**
 * One entry of the buffers file, parsed and never trusted: the file is an ordinary file anything
 * running as this user can rewrite. Every string is bounded again by the guard the router or the
 * gateway applies to a message on the way in, `boundedAuthor` for the name and the invisible strip
 * for the text, so a tampered file re-admits nothing the wire refuses; the ids take the registry
 * file's own normalization. The text is not cut to the typed-text ceiling, since a held paste rides
 * in it and a paste is never cut: the event budget below bounds it instead.
 *
 * A shape this broker never writes, a name that bounds to nothing, a text that bounds to nothing
 * on a message with no files, an `attachments` field that is not a non-empty list of strings, a
 * `lineId` field that is not a door line's id, a class that is not one of the two words, an empty
 * list, or a list whose restored event is more than the relay's pipe will carry, is null. A file
 * path that is not one the intake writes under `root` and the entry's own session folder is
 * dropped, counted in `dropped`, and its message kept, since the words beside it are still the
 * operator's; a message of files alone keeps its
 * line even where every path was dropped. A `quote` field this broker would not have written is
 * dropped and counted the same way, its message kept: the quotation is context beside the words,
 * and the message reads as itself without it.
 *
 * The list is bounded by that event budget and not by the size cap: the cap is a knob a config
 * edit lowers at a restart, which is the moment this reads, and an entry the gate held under the
 * old cap is still one the pipe carries. A time after the clock is clamped to it rather than
 * refused, since a clock stepped back across the outage is no reason to lose the host's every held
 * buffer; the clamp keeps the re-armed cap a delay Node's timers take, at most the larger of the
 * age cap and the relay restart window.
 */
function heldBufferOf(
  value: unknown,
  now: number,
  root: string | null,
  dropped: { paths: number; quotes: number },
): HeldBuffer | null {
  if (!isRecord(value)) return null;
  if (typeof value.threadId !== "string" || typeof value.sessionId !== "string") return null;
  const threadId = clean(value.threadId);
  const sessionId = clean(value.sessionId);
  // The thread must be a Discord id, whose thread a dropped buffer's notice is posted to, or a
  // local conversation's id, kept so that conversation's buffer survives a restart. The restore
  // posts no drop notice for a local id: its log line is the record.
  if (!(SNOWFLAKE.test(threadId) || isLocalConversationId(threadId)) || sessionId === "") return null;
  // Finite, not merely a number: JSON.parse turns 1e999 into Infinity.
  const oldestAt = value.oldestAt;
  if (typeof oldestAt !== "number" || !Number.isFinite(oldestAt) || oldestAt < 0) return null;
  if (!Array.isArray(value.messages) || value.messages.length === 0) return null;
  const messages: BufferedMessage[] = [];
  for (const entry of value.messages as unknown[]) {
    if (!isRecord(entry)) return null;
    if (
      typeof entry.id !== "string" ||
      typeof entry.senderId !== "string" ||
      typeof entry.author !== "string" ||
      typeof entry.text !== "string" ||
      typeof entry.truncated !== "boolean"
    ) {
      return null;
    }
    if (entry.senderClass !== "operator" && entry.senderClass !== "participant") return null;
    // Absent on a message that saved nothing, which is every message an older broker wrote.
    let files: string[] = [];
    if (entry.attachments !== undefined) {
      const listed: unknown = entry.attachments;
      if (!Array.isArray(listed) || listed.length === 0) return null;
      if (!listed.every((file): file is string => typeof file === "string")) return null;
      files = listed;
    }
    const id = clean(entry.id);
    const senderId = clean(entry.senderId);
    const author = boundedAuthor(entry.author);
    const text = visibleText(entry.text);
    if (id === "" || senderId === "" || author === "") return null;
    if (text === "" && files.length === 0) return null;
    const kept = files.filter((file) => savedPath(file, root, sessionId));
    dropped.paths += files.length - kept.length;
    // Absent on a message that replied to none, which is every message an older broker wrote.
    const quote = entry.quote === undefined ? undefined : heldQuoteOf(entry.quote);
    if (quote === null) dropped.quotes += 1;
    // Absent on every line but a door line given one, and on every message an older broker wrote.
    // Present, it holds the shape `POST /door/line` admits.
    const lineId: unknown = entry.lineId;
    if (lineId !== undefined && (typeof lineId !== "string" || !DOOR_LINE_ID.test(lineId))) return null;
    messages.push({
      id,
      senderId,
      author,
      senderClass: entry.senderClass,
      text,
      truncated: entry.truncated,
      ...(kept.length === 0 ? {} : { attachments: kept }),
      ...(quote === undefined || quote === null ? {} : { quote }),
      ...(lineId === undefined ? {} : { lineId }),
    });
  }
  // The gate's own budget check, restart line and paths included: an entry it would not have held
  // whole.
  if (overBudget(threadId, messages)) return null;
  return { threadId, sessionId, oldestAt: Math.min(oldestAt, now), messages };
}

/**
 * One message's `quote` field read back from the buffers file, or null where it is not a shape
 * this broker writes: the gone marker, or an author, a non-negative time a `Date` holds and a text.
 * A time past the latest a `Date` holds is refused with the rest, since the render names the time
 * through one and would throw. The author is bounded again by `boundedAuthor` and refused where
 * nothing is left, as a message's own name is, and the text as the router holds it: by `bounded`,
 * as typed text is on the wire, then by `quotedText`. An empty text stands, since a referenced
 * message of files alone quotes as nothing.
 */
function heldQuoteOf(value: unknown): Quote | null {
  if (!isRecord(value)) return null;
  if (value.kind === "gone") return { kind: "gone" };
  if (value.kind !== "message") return null;
  const { author, at, text } = value;
  if (typeof author !== "string" || typeof text !== "string") return null;
  if (typeof at !== "number" || at < 0 || Number.isNaN(new Date(at).getTime())) return null;
  const name = boundedAuthor(author);
  if (name === "") return null;
  return { kind: "message", author: name, at, text: quotedText(bounded(text).text) };
}

/**
 * The held buffers an earlier broker process left in `file`, read on `loadSessions`'s discipline
 * (`broker/persistence.ts`): a file that is missing, cannot be read, is not JSON, is not a
 * snapshot, is another format or holds an entry the file cannot vouch for restores nothing and
 * logs one line naming the file and never its content. The parse error is deliberately unread,
 * since its message embeds an excerpt of the file, which holds message text, and the format a
 * mismatched file claims is not repeated, since it is the file's own text. One bad entry refuses
 * the whole file, as one malformed record empties the registry: a file this broker did not write
 * is not one to restore from in part.
 */
export function loadHeldBuffers(
  file: string,
  options: {
    now: () => number;
    log: (message: string) => void;
    /** The attachments folder a restored path must sit under. Absent, every restored path is dropped. */
    attachmentsRoot?: string;
  },
): HeldBuffer[] {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") {
      options.log(`routing: no held buffers at ${file}, restoring none`);
      return [];
    }
    options.log(`routing: cannot read the held buffers at ${file}, restoring none: ${String(error)}`);
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    options.log(`routing: the held buffers at ${file} are not valid JSON, restoring none`);
    return [];
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.buffers)) {
    options.log(`routing: the held buffers at ${file} are not a snapshot, restoring none`);
    return [];
  }
  if (parsed.version !== HELD_BUFFERS_FORMAT_VERSION) {
    options.log(
      `routing: the held buffers at ${file} are not format ` +
        `${String(HELD_BUFFERS_FORMAT_VERSION)}, restoring none`,
    );
    return [];
  }

  const buffers: HeldBuffer[] = [];
  const threads = new Set<string>();
  const now = options.now();
  const root = options.attachmentsRoot ?? null;
  const dropped = { paths: 0, quotes: 0 };
  for (const entry of parsed.buffers as unknown[]) {
    const buffer = heldBufferOf(entry, now, root, dropped);
    // A thread holds one buffer, so a second entry for it is not something this broker wrote.
    if (buffer === null || threads.has(buffer.threadId)) {
      options.log(`routing: the held buffers at ${file} hold a malformed entry, restoring none`);
      return [];
    }
    threads.add(buffer.threadId);
    buffers.push(buffer);
  }
  // Counted and never named: a path is built from a file name the sender chose.
  if (dropped.paths > 0) {
    options.log(
      `routing: the held buffers at ${file} name ${String(dropped.paths)} attachment paths ` +
        "outside their session's attachments folder, or with no folder configured, which are " +
        "dropped and their messages kept",
    );
  }
  // Counted and never shown: a quote is a writer's words.
  if (dropped.quotes > 0) {
    options.log(
      `routing: the held buffers at ${file} hold ${String(dropped.quotes)} quotes this broker would ` +
        "not have written, which are dropped and their messages kept",
    );
  }
  return buffers;
}

/** The most code points a held file's id, name or content type may hold. */
const MAX_HELD_FILE_FIELD = 255;

/** The most code points a held file's link may hold. */
const MAX_HELD_FILE_URL = 2_048;

/** How many code points a text holds, so a bound is never met early by a surrogate pair. */
function codePoints(text: string): number {
  return [...text].length;
}

/**
 * One attachment description of a held Discord line, read back from the hold file, or null where it
 * is not one this broker writes. The link must pass `acceptedSource`, the check the intake applies
 * before it fetches one, since the hand-over fetches what this names: a planted link to another
 * host is refused here as the intake would refuse it there, and refuses the whole file with it.
 */
function heldFileOf(value: unknown): InboundAttachment | null {
  if (!isRecord(value)) return null;
  const { id, name, size, contentType, url } = value;
  if (typeof id !== "string" || typeof name !== "string" || typeof url !== "string") return null;
  if (codePoints(id) > MAX_HELD_FILE_FIELD || codePoints(name) > MAX_HELD_FILE_FIELD) return null;
  // Finite, not merely a number: JSON.parse turns 1e999 into Infinity.
  if (typeof size !== "number" || !Number.isFinite(size)) return null;
  if (contentType !== null && (typeof contentType !== "string" || codePoints(contentType) > MAX_HELD_FILE_FIELD)) {
    return null;
  }
  if (codePoints(url) > MAX_HELD_FILE_URL || !acceptedSource(url)) return null;
  return { id, name, size, contentType, url };
}

/**
 * One held line of the hold file, parsed and never trusted, on `heldBufferOf`'s discipline: every
 * string is bounded again by the guard the wire applies, and the ids take the shapes the buffers
 * file's reader accepts. A held line's thread is a Discord id, since the hold takes no line from a
 * local conversation, and its time is clamped to the clock, so a clock stepped back across the
 * outage keeps the time limit finite. Its text, once the invisible class is stripped, is within `MAX_INBOUND_TEXT_LENGTH`.
 *
 * A Discord line is an operator's message with a Discord id, a sender id, a name that bounds to
 * something and no saved file, and at most `MAX_ATTACHMENTS_PER_MESSAGE` files, each as
 * `heldFileOf` accepts it, with a text or a file. A quote it carries is one `heldQuoteOf` accepts.
 * A page line has a text, a sender id under `WEB_SENDER_PREFIX` naming a login, and a `copyId` and
 * `copyThreadId` that are both null, or a Discord message id and the Discord thread id its copy was
 * posted to; its name and author label are built again from that login, so the file's own labels
 * decide nothing.
 *
 * Anything else is null. The line is built again from the fields named here alone, so a field
 * this broker would not have written is left behind and decides nothing.
 */
function heldLineOf(value: unknown, now: number): StoredLine | null {
  if (!isRecord(value) || typeof value.threadId !== "string") return null;
  const threadId = clean(value.threadId);
  if (!SNOWFLAKE.test(threadId)) return null;
  const heldAt = value.heldAt;
  if (typeof heldAt !== "number" || !Number.isFinite(heldAt) || heldAt < 0) return null;
  const at = Math.min(heldAt, now);

  if (value.surface === "discord") {
    const { message, files } = value;
    if (!isRecord(message) || !Array.isArray(files) || files.length > MAX_ATTACHMENTS_PER_MESSAGE) return null;
    if (
      typeof message.id !== "string" ||
      typeof message.senderId !== "string" ||
      typeof message.author !== "string" ||
      typeof message.text !== "string" ||
      typeof message.truncated !== "boolean"
    ) {
      return null;
    }
    // The hold takes an operator's line alone, and takes it before any file is saved.
    if (message.senderClass !== "operator" || message.attachments !== undefined) return null;
    const id = clean(message.id);
    const senderId = clean(message.senderId);
    const author = boundedAuthor(message.author);
    const text = visibleText(message.text);
    // A Discord sender is a Discord id, so a page or door prefix cannot pass as one and be classed
    // again on that surface's rule at the hand-over.
    if (!SNOWFLAKE.test(id) || !SNOWFLAKE.test(senderId) || author === "") return null;
    if (codePoints(text) > MAX_INBOUND_TEXT_LENGTH) return null;
    const held: InboundAttachment[] = [];
    for (const file of files as unknown[]) {
      const read = heldFileOf(file);
      if (read === null) return null;
      held.push(read);
    }
    if (text === "" && held.length === 0) return null;
    const quote = message.quote === undefined ? undefined : heldQuoteOf(message.quote);
    if (quote === null) return null;
    return {
      surface: "discord",
      threadId,
      heldAt: at,
      message: {
        id,
        senderId,
        author,
        senderClass: "operator",
        text,
        truncated: message.truncated,
        ...(quote === undefined ? {} : { quote }),
      },
      files: held,
    };
  }

  if (value.surface === "web") {
    const { senderId: sender, name, author, text: words, truncated, copyId, copyThreadId: copyThread } = value;
    if (
      typeof sender !== "string" ||
      typeof name !== "string" ||
      typeof author !== "string" ||
      typeof words !== "string" ||
      typeof truncated !== "boolean"
    ) {
      return null;
    }
    // The copy and its thread are taken together or not at all, and the thread takes the line's own
    // thread's shape check, so the receipts never name a message without the thread that holds it.
    let copy: string | null = null;
    let copyThreadId: string | null = null;
    if (copyId !== null || copyThread !== null) {
      if (typeof copyId !== "string" || !SNOWFLAKE.test(copyId) || typeof copyThread !== "string") return null;
      copy = copyId;
      copyThreadId = clean(copyThread);
      if (!SNOWFLAKE.test(copyThreadId)) return null;
    }
    const senderId = clean(sender);
    const login = senderId.startsWith(WEB_SENDER_PREFIX) ? senderId.slice(WEB_SENDER_PREFIX.length) : "";
    const text = visibleText(words);
    if (login === "" || text === "" || codePoints(text) > MAX_INBOUND_TEXT_LENGTH) return null;
    return {
      surface: "web",
      threadId,
      heldAt: at,
      name: webAuthorName(login),
      author: webAuthorLabel(login),
      senderId,
      text,
      truncated,
      copyId: copy,
      copyThreadId,
    };
  }

  return null;
}

/**
 * The held lines an earlier broker process left in the message hold's file, read on
 * `loadHeldBuffers`'s discipline: a missing file is an empty hold, and a file that cannot be read,
 * is not JSON, is not a snapshot, is another format or holds an entry the file cannot vouch for
 * restores nothing and logs one line naming the file and never its content. One entry outside the
 * bounds refuses the whole file: a lineage named twice, a lineage that cleans to nothing, a list of
 * no lines or more than `MAX_HELD_LINES`, or a line `heldLineOf` refuses. The bounds are what keep a
 * planted file from filling a session's context or naming a link the broker would fetch.
 */
export function loadMessageHolds(
  file: string,
  options: { now: () => number; log: (message: string) => void },
): StoredHold[] {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") {
      options.log(`routing: no message holds at ${file}, restoring none`);
      return [];
    }
    options.log(`routing: cannot read the message holds at ${file}, restoring none: ${String(error)}`);
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    options.log(`routing: the message holds at ${file} are not valid JSON, restoring none`);
    return [];
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.holds)) {
    options.log(`routing: the message holds at ${file} are not a snapshot, restoring none`);
    return [];
  }
  if (parsed.version !== MESSAGE_HOLDS_FORMAT_VERSION) {
    options.log(
      `routing: the message holds at ${file} are not format ` +
        `${String(MESSAGE_HOLDS_FORMAT_VERSION)}, restoring none`,
    );
    return [];
  }

  const holds: StoredHold[] = [];
  const lineages = new Set<string>();
  const now = options.now();
  const malformed = (): StoredHold[] => {
    options.log(`routing: the message holds at ${file} hold a malformed entry, restoring none`);
    return [];
  };
  for (const entry of parsed.holds as unknown[]) {
    if (!isRecord(entry) || typeof entry.lineage !== "string" || !Array.isArray(entry.lines)) return malformed();
    const lineage = clean(entry.lineage);
    const listed = entry.lines as unknown[];
    if (lineage === "" || lineages.has(lineage)) return malformed();
    if (listed.length === 0 || listed.length > MAX_HELD_LINES) return malformed();
    const lines: StoredLine[] = [];
    for (const value of listed) {
      const line = heldLineOf(value, now);
      if (line === null) return malformed();
      lines.push(line);
    }
    lineages.add(lineage);
    holds.push({ lineage, lines });
  }
  return holds;
}

/**
 * The message hold's lines on disk, written whole through the registry snapshot's own atomic write,
 * as `saveHeldBuffers` writes the gate's, for the owning user only, since the file holds message
 * text. `loadMessageHolds` reads what this writes. Throws on failure; the hold logs that and holds on.
 */
export function saveMessageHolds(file: string, holds: readonly StoredHold[]): void {
  writeSnapshot(file, JSON.stringify({ version: MESSAGE_HOLDS_FORMAT_VERSION, holds }, null, 2));
}

/**
 * A session whose thread was never reached is not addressed by this message, and a session with no
 * thread at all cannot be. The registry is small (a handful of sessions per host, plus a day of
 * retained dead ones), so this is a scan rather than a second index that could fall out of step
 * with the surface's own bindings.
 *
 * A live session wins over an ended one holding the same thread, which is what a supersession looks
 * like for the moment before the old thread is retired.
 */
function sessionForThread(
  records: readonly SessionRecord[],
  threadFor: (sessionId: string) => string | null,
  threadId: string,
): SessionRecord | null {
  let ended: SessionRecord | null = null;
  for (const record of records) {
    if (threadFor(record.sessionId) !== threadId) continue;
    if (record.state !== "ended") return record;
    ended = record;
  }
  return ended;
}

/** What the thread is told when a message had nowhere to go. */
export const ENDED_NOTICE =
  "This session has ended, so the message was not delivered. Nothing is queued: start a new " +
  "session and it opens its own thread.";

export const UNREACHABLE_NOTICE =
  "This session has no channel connected, so the message was not delivered. It is still running; " +
  "it was started without the relay, or the relay is reconnecting.";

/**
 * Why a held buffer was dropped: its session ended or left the registry, or its thread now belongs
 * to a different live session, which is what a `/clear` does to a thread.
 */
export type DropCause = "ended" | "moved";

/**
 * Posted into a thread whose held buffer was dropped with its session, so the loss of the held
 * messages is never silent. It counts them, names the cause the router can tell apart, and asks
 * for a re-post; it never carries a message's text or an author's name, since a notice is a
 * broker-authored post in a thread several people read.
 */
export function droppedBufferNotice(count: number, cause: DropCause): string {
  const held = count === 1 ? "the message" : `the ${String(count)} messages`;
  const them = count === 1 ? "it" : "them";
  if (cause === "ended") {
    return (
      `This session has ended, so ${held} it was still holding ${count === 1 ? "was" : "were"} ` +
      `not delivered. Nothing is queued: start a new session and re-post ${them} in its thread.`
    );
  }
  return (
    `This thread now belongs to a new session, after a /clear, so ${held} held for the old one ` +
    `${count === 1 ? "was" : "were"} not delivered. Nothing is queued: re-post ${them} here and ` +
    "the new session will read " +
    `${them}.`
  );
}

/**
 * The unreachable notice for what was dropped: the single-message notice above, byte for byte,
 * for one message, and a count for a held buffer of more, since a dropped buffer loses every
 * message in it and a notice about one would understate the loss.
 */
export function unreachableNotice(count: number): string {
  if (count === 1) return UNREACHABLE_NOTICE;
  return (
    `This session has no channel connected, so ${String(count)} messages were not delivered. It ` +
    "is still running; it was started without the relay, or the relay is reconnecting."
  );
}

/**
 * How long a hold's drop or lost-standing notice is posted again on each tick while the thread's
 * floor refuses it or it fails. Past it the notice is given up with one log line.
 */
const OWED_NOTICE_MS = 600_000;

/**
 * Posted after a cut message was delivered, so the loss of the tail is never silent. Only the
 * delivered path earns it: a cut on text that reached no session is noise about a message nobody
 * received.
 */
export const TRUNCATED_NOTICE =
  `This message was cut at ${MAX_INBOUND_TEXT_LENGTH.toLocaleString("en-US")} characters, so ` +
  "the session received only the beginning. The rest was not delivered: resend it as its own " +
  "message.";

/** Posted when an operator's message opens with one of Claude Code's own commands. */
function consoleCommandNotice(name: string): string {
  return (
    `Claude Code did not run /${name}. A message in this thread reaches the session as words, so ` +
    "a command sent here never runs. Type it at the session's console."
  );
}

/**
 * Why a file on a message was not delivered: the intake's own causes, and `consumed`, which is the
 * router's. A message one of the readings in front of delivery takes as an answer to a prompt is
 * spent on that prompt, and none of its files is fetched.
 */
export type NoticeCause = RefusalCause | "consumed";

/** One file the thread is told about, by its reduced name and its cause. */
export type NoticeRefusal = { name: string; cause: NoticeCause };

/** Each cause in the words the thread reads. Closed, so a cause with no words is a type error. */
export const REFUSAL_WORDS: Readonly<Record<NoticeCause, string>> = {
  disabled: "attachments are turned off on this host",
  sender: "attachments from this account are not delivered",
  count: "more than ten files on one message",
  kind: "this kind of file is not accepted",
  size: "the file is larger than the limit",
  source: "the file's address was not one of Discord's",
  fetch: "the file could not be downloaded",
  consumed: "the message was read by the broker as an answer or a command, so its files were not delivered",
};

/**
 * The one notice a message's refused files earn: a lead line, then one line per file, its reduced
 * name in inline code and its cause in words. The reduced name holds letters, digits, dot, dash
 * and underscore alone; it still passes through the fenced-text guard, which is what keeps any
 * backtick from closing the code span, since no escape holds inside one.
 */
export function refusalNotice(refusals: readonly NoticeRefusal[]): string {
  const lead =
    refusals.length === 1
      ? "A file on this message was not delivered:"
      : `${String(refusals.length)} files on this message were not delivered:`;
  const lines = refusals.map(({ name, cause }) => `\`${inertBlock(name)}\`: ${REFUSAL_WORDS[cause]}`);
  return [lead, ...lines].join("\n");
}

export function createInboundRouter(options: InboundRouterOptions): InboundRouter {
  const log = options.log ?? ((): void => {});
  const now = options.now ?? Date.now;
  const recent = new Map<string, number[]>();

  /** True while this session has room in the window, which it then spends. */
  function withinRate(sessionId: string): boolean {
    const at = now();
    const stamps = (recent.get(sessionId) ?? []).filter((when) => at - when < INBOUND_WINDOW_MS);
    if (stamps.length >= MAX_INBOUND_PER_WINDOW) {
      recent.set(sessionId, stamps);
      return false;
    }
    stamps.push(at);
    recent.set(sessionId, stamps);
    // A session that has gone quiet leaves its window behind. Sessions are pruned from the registry
    // at the retention horizon and this map has no such horizon, so anything that ages out of every
    // window is dropped rather than held for the life of the daemon.
    for (const [other, when] of recent) {
      if (other !== sessionId && when.every((stamp) => at - stamp >= INBOUND_WINDOW_MS)) {
        recent.delete(other);
      }
    }
    return true;
  }

  /**
   * Posts a notice through the writer's per-thread floor and says what became of it: written,
   * floored, or failed, the last logged here. Most callers post and move on; a caller whose notice
   * is the only in-thread record of a loss reads the outcome to log a floored one.
   */
  async function notice(threadId: string, text: string): Promise<"posted" | "floored" | "failed"> {
    try {
      return (await options.writer.notice(threadId, text)) ? "posted" : "floored";
    } catch (error) {
      log(`routing: could not post a notice into thread ${threadId}: ${String(error)}`);
      return "failed";
    }
  }

  /**
   * Tells a thread that a held buffer was dropped with its session, once, counted, and never with
   * the text. The floor is the writer's: a second drop notice inside the interval is refused, the
   * log line is then its only record, and nothing retries it, since the next message into the
   * thread provokes the next notice. An empty buffer posts nothing.
   */
  async function announceDrop(threadId: string, count: number, cause: DropCause): Promise<void> {
    if (count === 0) return;
    const outcome = await notice(threadId, droppedBufferNotice(count, cause));
    if (outcome === "floored") {
      log(
        `routing: the drop notice for thread ${threadId} was floored, the log line is its record`,
      );
    }
  }

  /**
   * Announces one cut after the text it was cut from reached a live session. Only the delivered
   * path earns it: on every undelivered path (no thread, ended session, over the rate ceiling, no
   * relay, a buffer dropped with its session), a cut is noise about text nobody received.
   *
   * Posted as a reply rather than a notice, deliberately: the notice floor would let a recent
   * failure notice swallow this announcement, or let this announcement swallow the next failure
   * notice, and a suppressed announcement recreates the silent loss it exists to kill. Its volume
   * is bounded without the floor: the inbound rate ceiling caps deliveries per minute, and the
   * writer's post budget paces the wire.
   */
  async function announceCut(threadId: string): Promise<void> {
    try {
      const outcome = await options.writer.reply(threadId, TRUNCATED_NOTICE);
      if (outcome.status !== "ok") {
        log(`routing: could not announce a truncation in thread ${threadId}: ` + outcome.status);
      }
    } catch (error) {
      log(`routing: could not announce a truncation in thread ${threadId}: ` + String(error));
    }
  }

  /**
   * Tells a thread that the command its operator typed did not run. Posted as a reply, outside the
   * notice floor, for the reason `announceCut` gives, and bounded the same way.
   */
  async function announceConsoleCommand(threadId: string, name: string): Promise<void> {
    try {
      const outcome = await options.writer.reply(threadId, consoleCommandNotice(name));
      if (outcome.status !== "ok") {
        log(`routing: could not announce a command that did not run in thread ${threadId}: ` + outcome.status);
      }
    } catch (error) {
      log(`routing: could not announce a command that did not run in thread ${threadId}: ` + String(error));
    }
  }

  /**
   * Tells a thread what became of the restart its operator asked for. Posted as a reply, outside the
   * notice floor, for the reason `announceCut` gives. Only an operator's own line asks, one answer
   * each, and the writer's post budget paces the wire.
   */
  async function answerRestart(threadId: string, text: string): Promise<void> {
    try {
      const outcome = await options.writer.reply(threadId, text);
      if (outcome.status !== "ok") {
        log(`routing: could not answer the restart asked in thread ${threadId}: ` + outcome.status);
      }
    } catch (error) {
      log(`routing: could not answer the restart asked in thread ${threadId}: ` + String(error));
    }
  }

  /**
   * Tells the thread which files on one message were not delivered and why, in one post. Posted
   * as a reply rather than a notice, on `announceCut`'s reasoning: the floor would let a recent
   * failure notice swallow it, and a swallowed refusal is the silent drop it exists to prevent.
   * Its volume is bounded the same way, one post per message. The log line names the thread and
   * the outcome, never a file.
   */
  async function announceRefusals(threadId: string, refusals: readonly NoticeRefusal[]): Promise<void> {
    if (refusals.length === 0) return;
    try {
      const outcome = await options.writer.reply(threadId, refusalNotice(refusals));
      if (outcome.status !== "ok") {
        log(`routing: could not post a refused-file notice in thread ${threadId}: ` + outcome.status);
      }
    } catch (error) {
      log(`routing: could not post a refused-file notice in thread ${threadId}: ` + String(error));
    }
  }

  /**
   * A message one of the readings in front of delivery consumed: none of its files is fetched,
   * and each is named back to the thread under the cause `consumed`, whoever sent it.
   */
  async function refuseConsumed(
    threadId: string,
    files: readonly InboundAttachment[],
  ): Promise<void> {
    if (files.length === 0) return;
    log(`routing: refused ${String(files.length)} attachments on a message the broker consumed`);
    await announceRefusals(
      threadId,
      files.map((file) => ({ name: reducedName(file.name), cause: "consumed" as const })),
    );
  }

  // The tail of each thread's delivery order: settled once the last message admitted into the
  // thread has reached the pipe or the gate, and gone from the map once nothing is waiting.
  const turns = new Map<string, Promise<void>>();

  /**
   * Runs `step` once every earlier message in the thread has reached the pipe or the gate, so a
   * thread's messages arrive in the order Discord delivered them even where an earlier one waits
   * on its files' download. A thread with nothing waiting runs `step` at once, in the same tick,
   * which keeps a message with no files on exactly the timing it always had. Another thread never
   * waits on this one. `step` returns what remains to do after its pipe write, the notices and
   * announcements, wrapped so it is not awaited inside the turn: the next message waits for the
   * write, never for a Discord round trip.
   */
  async function inTurn(
    threadId: string,
    step: () => Promise<{ after: Promise<void> }> | { after: Promise<void> },
  ): Promise<{ after: Promise<void> }> {
    const prior = turns.get(threadId);
    let settle = (): void => {};
    const turn = new Promise<void>((resolve) => {
      settle = resolve;
    });
    turns.set(threadId, turn);
    try {
      if (prior !== undefined) await prior;
      return await step();
    } finally {
      settle();
      if (turns.get(threadId) === turn) turns.delete(threadId);
    }
  }

  /**
   * One delivered message's files taken in and its text composed: the typed text, then the paste
   * after a blank line where the message carrying both passes the event budget with its saved
   * paths on it, measured as the gate measures a held buffer; a paste that does not pass is saved
   * as a file instead, so no paste is ever cut. The log line carries counts, the declared bytes
   * and the causes, never a name, a URL or any of the text. `heldAt` is the held line's time on the
   * message hold's hand-over, whose event opens with the wider `holdLine`, so the paste is measured
   * with that line in front.
   */
  async function takeIn(
    intake: AttachmentIntake,
    message: InboundMessage,
    held: BufferedMessage,
    sessionId: string,
    heldAt?: number,
  ): Promise<{ held: BufferedMessage; refusals: NoticeRefusal[] }> {
    const files = message.attachments;
    const result = await intake.take(files, held.senderClass, sessionId, message.messageId);
    const saved = [...result.saved];
    const refusals: NoticeRefusal[] = [...result.refusals];
    let text = held.text;
    let paste = "none";
    if (result.paste !== null) {
      // The intake already stripped the invisible class, so only the trim is left to do here.
      const pasted = result.paste.text.trim();
      const joined = text === "" ? pasted : `${text}\n\n${pasted}`;
      const candidate = withFiles({ ...held, text: joined }, saved);
      if (pasted !== "" && !overBudget(message.threadId, [candidate], heldAt)) {
        text = joined;
        paste = `inline (${String([...pasted].length)} code points)`;
      } else {
        // Over the budget, or words that strip to nothing, which would otherwise vanish with no
        // trace: saved whole as a file either way. Its path follows the files the intake saved.
        const outcome = await result.paste.saveAsFile();
        if (outcome.path !== null) saved.push(outcome.path);
        else refusals.push(outcome.refusal);
        const why = pasted === "" ? "with no visible words" : "over the event budget";
        paste = outcome.path !== null ? `saved ${why}` : "refused";
      }
    }
    const declared = files.reduce((total, file) => total + (Number.isFinite(file.size) ? file.size : 0), 0);
    const causes = new Map<string, number>();
    for (const { cause } of refusals) causes.set(cause, (causes.get(cause) ?? 0) + 1);
    const refused = [...causes].map(([cause, count]) => `${cause} ${String(count)}`).join(", ");
    log(
      `routing: took in ${String(files.length)} attachments of ${String(declared)} declared ` +
        `bytes for session ${sessionId}: ${String(saved.length)} saved, paste ${paste}, ` +
        `${String(refusals.length)} refused${refused === "" ? "" : ` (${refused})`}`,
    );
    return { held: withFiles({ ...held, text }, saved), refusals };
  }

  /**
   * Writes one event down the session's pipe, or tells the thread the session is unreachable and
   * how many messages that cost. True when the pipe took it.
   */
  async function handOver(
    record: SessionRecord,
    threadId: string,
    event: RelayEvent,
    count: number,
  ): Promise<boolean> {
    if (options.relays.deliver(record.processToken, event)) return true;
    log(`routing: session ${record.sessionId} has no relay attached, rejecting in-thread`);
    await notice(threadId, unreachableNotice(count));
    return false;
  }

  /**
   * Delivers the buffers the gate released, on a message's own act or on the timer, and announces
   * each cut they carried.
   *
   * Every event is written first, back to back with nothing awaited between, and only then is
   * anything posted or logged. The gateway does not await a delivery, so a message posted during
   * a Discord round trip is routed before that round trip returns: an announcement awaited between
   * two writes would let a later message's event reach the pipe ahead of an earlier one's, and the
   * session would read the thread out of order. A pipe that took nothing earns the unreachable
   * notice per delivery, counting what that delivery lost. Resolves to the messages the pipe did not
   * take, which is empty where there was no delivery.
   */
  async function handOverBuffers(
    record: SessionRecord,
    threadId: string,
    deliveries: readonly BufferDelivery[],
  ): Promise<readonly BufferedMessage[]> {
    // Read once for the whole batch, and before the writes: every message this call hands over
    // lands in the pipe in the same back-to-back pass below, so they are delivered at the same
    // instant as far as a stage reaction is concerned, and the tailer places a message injected
    // mid-turn against its transcript line's own timestamp, written as the harness injects what
    // the pipe just carried. An instant read after the write could sit past that timestamp, and
    // the message would then look delivered after its own injection.
    const deliveredAt = now();
    const outcomes = deliveries.map((delivery) => ({
      delivery,
      written: options.relays.deliver(
        record.processToken,
        bufferedEvent(threadId, delivery.messages, delivery.restoredAt),
      ),
    }));
    // Every written message is registered delivered here, ahead of this function's first await:
    // a pickup racing this call in the gap an awaited notice or cut announcement opens must see
    // every message this batch wrote as already delivered, not the ones a still-running loop
    // below has merely reached so far.
    for (const { delivery, written } of outcomes) {
      if (!written) continue;
      for (const message of delivery.messages) {
        markDelivered(threadId, message.id, deliveredAt);
        tapTalk(record, threadId, message);
      }
    }
    for (const { delivery, written } of outcomes) {
      if (!written) {
        log(`routing: session ${record.sessionId} has no relay attached, rejecting in-thread`);
        await notice(threadId, unreachableNotice(delivery.messages.length));
        continue;
      }
      if (delivery.messages.length > 1) {
        log(
          `routing: delivered ${String(delivery.messages.length)} buffered messages to session ` +
            `${record.sessionId} on ${delivery.trigger}`,
        );
      }
      for (const message of delivery.messages) {
        if (message.truncated) await announceCut(threadId);
      }
    }
    return outcomes.flatMap(({ delivery, written }) => (written ? [] : delivery.messages));
  }

  /**
   * Why a buffer held for `sessionId` has nowhere to go, read off the records and never off the
   * thread binding. A `/clear` ends the session and registers its replacement in one registry
   * mutation, and the surface moves the thread to the replacement only on a later refresh, by
   * lineage, so at the moment of the drop the thread still resolves to the ended session. What
   * tells a `/clear` from a plain end is the replacement itself: a live record sharing the ended
   * session's lineage and started after it, the same rule the surface rebinds on, since only a
   * newer session takes a lineage over. A session with no lineage has nothing to link it to a
   * replacement, so its drop is an end.
   */
  function dropCause(records: readonly SessionRecord[], sessionId: string): DropCause {
    const held = records.find((record) => record.sessionId === sessionId);
    if (held === undefined || held.lineage === null) return "ended";
    const replaced = records.some(
      (record) =>
        record.sessionId !== sessionId &&
        record.state !== "ended" &&
        record.lineage === held.lineage &&
        record.startedAt > held.startedAt,
    );
    return replaced ? "moved" : "ended";
  }

  /**
   * Whether a buffer held for `sessionId` in `threadId` still has that session to go to: one that
   * is live and is the session the thread resolves to now. A session that ended, left the
   * registry, or handed its thread to its replacement leaves the buffer with nowhere to go, and
   * it is dropped rather than delivered to whoever holds the thread next, with the cause the
   * thread's readers are told.
   */
  function holdFor(
    records: readonly SessionRecord[],
    threadId: string,
    sessionId: string,
  ): { record: SessionRecord } | { record: null; cause: DropCause } {
    const record = sessionForThread(records, options.threadFor, threadId);
    if (record !== null && record.state !== "ended" && record.sessionId === sessionId) {
      return { record };
    }
    return { record: null, cause: dropCause(records, sessionId) };
  }

  /**
   * The age cap or the judge released a thread's buffer. The session is looked up again rather
   * than trusted from the buffer, because it may have ended or been superseded while the buffer
   * waited: `reconcile` drops such a buffer the moment the registry says so, and this is the same
   * answer for a router nothing reconciles.
   */
  async function released(
    threadId: string,
    sessionId: string,
    delivery: BufferDelivery,
  ): Promise<void> {
    const hold = holdFor(options.registry.list(), threadId, sessionId);
    if (hold.record === null) {
      log(
        `routing: dropped ${String(delivery.messages.length)} buffered messages held for session ` +
          `${sessionId}, which no longer holds thread ${threadId}`,
      );
      await announceDrop(threadId, delivery.messages.length, hold.cause);
      return;
    }
    await handOverBuffers(hold.record, threadId, [delivery]);
  }

  // Built for `live` and `shadow`, and absent for `off`: the absence of a gate is what keeps the
  // off path the one it always was rather than a gate with a pass-through mode. In shadow the gate
  // is a simulation. Every message still goes down at once through the ungated path below, and
  // what the gate releases or drops reaches no pipe and no thread; the journal is its only output.
  const mode = options.responseGate?.mode ?? "off";
  const simulated = mode === "shadow";
  const settings = options.responseGate;
  // The buffers file, in live alone. Shadow's simulated buffer withholds nothing from anyone, so
  // there is nothing of it to keep across a restart.
  const buffersFile = settings?.buffers === undefined || simulated ? null : settings.buffers.file;
  const gate: ResponseGate | null =
    settings !== undefined && mode !== "off"
      ? createResponseGate({
          maxMessages: settings.maxMessages,
          maxWaitMs: settings.maxWaitMs,
          ...(settings.judge === undefined ? {} : { judge: settings.judge }),
          journal: settings.journal,
          simulated,
          // Fire and forget, on the timer's or the verdict's own tick: the delivery never rejects
          // by construction, and the catch is the same backstop the gateway puts behind `deliver`.
          onRelease: (threadId, sessionId, delivery) => {
            if (simulated) return;
            void released(threadId, sessionId, delivery).catch((error: unknown) => {
              log(`routing: delivering a released buffer failed: ${String(error)}`);
            });
          },
          // The gate dropped a buffer because its thread admitted a message for a different
          // session. The gate logged it; the thread's readers are told here, since the writer is
          // this router's, with the cause read off the records as on every other drop. Not in
          // shadow, where nothing was withheld from the thread.
          onDrop: (threadId, sessionId, count) => {
            if (simulated) return;
            const cause = dropCause(options.registry.list(), sessionId);
            void announceDrop(threadId, count, cause).catch((error: unknown) => {
              log(`routing: announcing a dropped buffer failed: ${String(error)}`);
            });
          },
          ...(buffersFile === null
            ? {}
            : { persist: (buffers) => saveHeldBuffers(buffersFile, buffers) }),
          ...(settings.setTimer === undefined ? {} : { setTimer: settings.setTimer }),
          ...(settings.clearTimer === undefined ? {} : { clearTimer: settings.clearTimer }),
          log,
          now,
        })
      : null;

  /**
   * The class of every door line: the operator's where the host's `CHANNEL_DOOR_STANDING` setting
   * names `operator`, and a participant's otherwise, the setting unset included. The class is the
   * broker's one authority mark, so this is the only code that decides a door line's, at its
   * delivery and at its restore, and it reads the router's own option alone: no request field, no
   * held file and no roster entry reaches it.
   */
  function doorClass(): SenderClass {
    return options.doorStanding === "operator" ? "operator" : "participant";
  }

  /**
   * Whether a door line of these bounded words is refused as a workers-board act: the door's class
   * is the operator's, the one class whose events a session's plugin reads a board act off, and
   * the words open as one. The door carries no board act at either standing, so such a line is
   * refused whole and never rewritten. This is the one test for it, at a delivery and at a restore.
   */
  function doorBoardAct(words: string): boolean {
    return doorClass() === "operator" && opensAsBoardAct(words);
  }

  /**
   * A restored line classed again through the list that admitted it, as that list stands now, or
   * null for a sender it no longer admits. The class in the file is the list's answer at
   * admission, and a list change takes effect at a restart, so a line held across one is
   * delivered under the class its sender holds today and never under one it has lost: the same
   * guard the inbound path applies, on the same id. A Discord line is classed by the roster. A
   * page line, whose sender is a tailnet login under `WEB_SENDER_PREFIX`, was admitted by the web
   * listener's login list and is the operator's again only where that login is still on it. Its
   * device is not checked again, since the held file carries no node: the line passed the device
   * list and the host-node refusal when it was written. A door line, whose sender is a name under
   * `DOOR_SENDER_PREFIX`, is dropped while the door is off, and while it is on takes the class
   * `doorClass` gives, the standing the host gives the door today. It is read ahead of the roster
   * and never from the class in the file, so neither a roster entry of that shape nor a rewritten
   * file decides its class, and a line held under a standing the host has since withdrawn restores
   * as a participant's. A door line that `doorBoardAct` refuses at today's standing is dropped as
   * well, since a door line that would be a board act at the class it takes is never handed to a
   * session, whatever shape the restored event has. A door line restored at participant standing
   * loses its files' paths, since the door at that standing carries no file, and a line with no
   * text is dropped, since a door line with no text was a line of files alone: the live path holds
   * no line with no text and no file. That holds where the loader already dropped every path, so
   * such a line never reaches the session as an empty participant's line. Its author label is built
   * again from the name in its sender id, since the loader cuts the label in the file at the author
   * bound and the label runs past it.
   */
  function reclassed(message: BufferedMessage): BufferedMessage | null {
    if (message.senderId.startsWith(DOOR_SENDER_PREFIX)) {
      if (options.door !== true) return null;
      if (doorBoardAct(message.text)) return null;
      const author = doorAuthorLabel(message.senderId.slice(DOOR_SENDER_PREFIX.length));
      const senderClass = doorClass();
      if (senderClass === "operator") return { ...message, author, senderClass };
      if (message.text === "") return null;
      if (message.attachments === undefined) return { ...message, author, senderClass };
      const { attachments, ...words } = message;
      return { ...words, author, senderClass };
    }
    if (message.senderId.startsWith(WEB_SENDER_PREFIX)) {
      const login = message.senderId.slice(WEB_SENDER_PREFIX.length).toLowerCase();
      return options.webOperators?.includes(login) === true ? { ...message, senderClass: "operator" } : null;
    }
    const senderClass = options.gate.classOf(message.senderId);
    return senderClass === null ? null : { ...message, senderClass };
  }

  // What an earlier broker process held, read once here and in live alone. An entry is held again
  // for its thread and session where its session record restored with a state other than ended
  // and the thread is that session's bound thread, with each line classed again through the
  // roster and a line from an account no longer admitted dropped. An entry whose session did not
  // restore is dropped with the counted notice the same drop posts mid-run, its cause read off the
  // records, save one under a local conversation id, whose log line is its only record; one whose
  // thread is not its session's is dropped with a log line alone, since the
  // thread's readers are not that session's. The restore runs before the first message; the age
  // caps are armed later, by `armRestored`, at the bind. In production the listener binds after
  // this router is built, so a session's relay attaching is what delivers a restored buffer; the
  // already-attached branch serves a second router over one state directory, which the tests
  // drive. The file is read only where it held something: a missing or unusable file is one log
  // line from the loader and no write, so an unusable file is left for the operator to read until
  // the first admit, delivery or drop writes the file over.
  if (gate !== null && buffersFile !== null && settings?.buffers !== undefined) {
    const records = options.registry.list();
    const entries = loadHeldBuffers(buffersFile, {
      now,
      log,
      ...(options.attachments === undefined ? {} : { attachmentsRoot: options.attachments.root }),
    });
    const kept: Array<{ entry: HeldBuffer; record: SessionRecord }> = [];
    for (const entry of entries) {
      const count = String(entry.messages.length);
      const record = records.find((held) => held.sessionId === entry.sessionId);
      if (record === undefined || record.state === "ended") {
        log(
          `routing: dropped ${count} buffered messages held for session ${entry.sessionId}, ` +
            "which did not survive the broker restart",
        );
        // A local conversation's notice would land nowhere, since the local surface keeps no post,
        // so the log line above is its record and nothing is posted under its id.
        if (isLocalConversationId(entry.threadId)) continue;
        // Fire and forget, as on every other drop: the announcement never rejects by construction.
        const cause = dropCause(records, entry.sessionId);
        void announceDrop(entry.threadId, entry.messages.length, cause).catch((error: unknown) => {
          log(`routing: announcing a dropped buffer failed: ${String(error)}`);
        });
        continue;
      }
      if (options.threadFor(entry.sessionId) !== entry.threadId) {
        log(
          `routing: dropped ${count} buffered messages held for session ${entry.sessionId}, ` +
            `whose thread is not ${entry.threadId}`,
        );
        continue;
      }
      // Each dropped line is counted under what stopped admitting it, the roster, the web listener's
      // list, the local door being off, the door's refusal of a board act or the door carrying no
      // file at its standing, so the log says which changed. With the door on, those last two are
      // the only causes a door line is dropped for. No count names a login, an account, a name or
      // any of the text.
      const messages: BufferedMessage[] = [];
      let fromRoster = 0;
      let fromPage = 0;
      let fromDoor = 0;
      let doorBoardActs = 0;
      let doorFilesAlone = 0;
      for (const message of entry.messages) {
        const classed = reclassed(message);
        const door = message.senderId.startsWith(DOOR_SENDER_PREFIX);
        if (classed !== null) messages.push(classed);
        else if (door && options.door === true && doorBoardAct(message.text)) doorBoardActs += 1;
        else if (door && options.door === true) doorFilesAlone += 1;
        else if (door) fromDoor += 1;
        else if (message.senderId.startsWith(WEB_SENDER_PREFIX)) fromPage += 1;
        else fromRoster += 1;
      }
      if (fromRoster > 0) {
        log(
          `routing: dropped ${String(fromRoster)} of ${count} buffered messages held for session ` +
            `${entry.sessionId}, written from accounts the roster no longer admits`,
        );
      }
      if (fromPage > 0) {
        log(
          `routing: dropped ${String(fromPage)} of ${count} buffered messages held for session ` +
            `${entry.sessionId}, page lines whose login the web listener no longer admits`,
        );
      }
      if (fromDoor > 0) {
        log(
          `routing: dropped ${String(fromDoor)} of ${count} buffered messages held for session ` +
            `${entry.sessionId}, door lines written through the local door, which is off`,
        );
      }
      if (doorBoardActs > 0) {
        log(
          `routing: dropped ${String(doorBoardActs)} of ${count} buffered messages held for session ` +
            `${entry.sessionId}, door lines that open as a workers-board act at the door's standing`,
        );
      }
      if (doorFilesAlone > 0) {
        log(
          `routing: dropped ${String(doorFilesAlone)} of ${count} buffered messages held for session ` +
            `${entry.sessionId}, door lines of files alone, which the door does not carry at its standing`,
        );
      }
      if (messages.length > 0) kept.push({ entry: { ...entry, messages }, record });
    }
    if (entries.length > 0) {
      gate.restore(kept.map(({ entry }) => entry));
      for (const { record } of kept) {
        if (options.relays.attached(record.processToken)) gate.deliverRestored(record.sessionId);
      }
    }
  }

  /**
   * Registers a written line with the receipt tracker, which paints its stages on the thread
   * message the id names. A web line whose thread post failed carries an unposted id that names no
   * message, so it is not registered: a stage queued on it would be a reaction on a message that
   * does not exist.
   */
  function markDelivered(threadId: string, messageId: string, at: number): void {
    if (messageId.startsWith(UNPOSTED_WEB_ID_PREFIX) || messageId.startsWith(REACTION_ID_PREFIX)) return;
    options.receipts?.delivered(threadId, messageId, at);
  }

  /**
   * Shows the talk ring one line a session is being handed. Nothing awaits it and a throw out of it
   * changes nothing the delivery returns, posts or logs on its own paths; the line it logs carries
   * the session and never the text. A session with no lineage is not shown.
   */
  function tapTalk(record: SessionRecord, threadId: string, buffered: BufferedMessage): void {
    if (options.talkTap === undefined || record.lineage === null) return;
    try {
      options.talkTap.push(record.lineage, {
        kind: "inbound",
        author: buffered.author,
        senderClass: buffered.senderClass,
        text: buffered.text,
        // A file the page or the door sent carries its link; a file the Discord intake saved has
        // none, since the files store never held it.
        files: (buffered.attachments ?? []).flatMap((file) => {
          const link = options.webFiles?.linkFor(file) ?? null;
          return link === null ? [] : [link];
        }),
        // The thread message the tracker stages this line under. A web line whose post failed has
        // none, and neither has a reaction's line, which already sits in the thread as the
        // reaction, so its receipt reads null rather than the stage of a message that does not exist.
        tracked:
          buffered.id.startsWith(UNPOSTED_WEB_ID_PREFIX) || buffered.id.startsWith(REACTION_ID_PREFIX)
            ? null
            : { threadId, messageId: buffered.id },
        // The door's mark, so the door's reader can tell a line the door itself handed in.
        ...(buffered.senderId.startsWith(DOOR_SENDER_PREFIX) ? { door: true } : {}),
        // The id the door's caller chose, by which the door reports this line's receipt.
        ...(buffered.lineId === undefined ? {} : { lineId: buffered.lineId }),
      });
    } catch {
      log(`routing: the talk tap could not take a line for session ${record.sessionId}`);
    }
  }

  /**
   * Hands one admitted message to the session, or to its thread's buffer where the gate is live,
   * and returns what follows the write: the receipts, the cut announcement, the notice for
   * `command`, the console command the message opens with, and the refusal notice. Everything up to
   * the pipe write runs before this returns, with nothing awaited, which is what lets the caller
   * close the thread's turn on the write.
   */
  function deliverTaken(
    record: SessionRecord,
    message: InboundMessage,
    buffered: BufferedMessage,
    addressed: { mentionsBot: boolean; repliesToBot: boolean },
    refusals: readonly NoticeRefusal[],
    command: string | null,
  ): Promise<void> {
    return deliverTakenWritten(record, message, buffered, addressed, refusals, false, command).then(
      () => undefined,
    );
  }

  /**
   * `deliverTaken`, resolving to whether the line reached the session. Off the gate that is the
   * pipe write's own answer, read for the page, which is told `no-channel` where the pipe refused
   * a line both reads of `attached` had passed. On the live gate the line joined its thread's
   * buffer or went down with it, and the answer is true: a pipe refusing a released buffer is
   * announced in the thread, as it is for a Discord line, and is not the page's to hear.
   *
   * A board act takes the off-gate path in every mode and is admitted to no buffer, the simulated
   * one included: it is a control line the plugin acts on alone, and one held behind the gate would
   * reach the session late and as one attributed line among several. A buffer already held for the
   * thread stays held and delivers on its own trigger, without the act in it.
   *
   * A `command` is announced once the pipe took the message or the message joined the buffer: it
   * will not run whenever the buffer goes down. Where the pipe refused it, the unreachable notice
   * stands alone. Only a thread message brings one: a line from the page or the door passes none.
   */
  function deliverTakenWritten(
    record: SessionRecord,
    message: InboundMessage,
    buffered: BufferedMessage,
    addressed: { mentionsBot: boolean; repliesToBot: boolean },
    refusals: readonly NoticeRefusal[],
    boardAct = false,
    command: string | null = null,
  ): Promise<boolean> {
    if (gate === null || simulated || boardAct) {
      // Shadow: the message joins the simulated buffer here, before the delivery below awaits
      // anything, as it would join the live buffer. The gateway does not await one delivery
      // before firing the next, so an admission after the pipe write and its notices could
      // take a later message first. The pipe's outcome is never read: live admission does not
      // read it either. What the gate decides is journaled by the gate and reaches nothing else.
      if (!boardAct) gate?.admit(message.threadId, record.sessionId, buffered, addressed);
      // Read before the pipe write, on `handOverBuffers`'s reasoning: the tailer compares this
      // instant with the transcript line the harness writes as it injects the message, and a
      // read after the write could sit past that line's own timestamp.
      const deliveredAt = now();
      // The gate's own single-message event, so the same message is the same bytes on the wire
      // with the gate on or off.
      const written = handOver(record, message.threadId, bufferedEvent(message.threadId, [buffered]), 1);
      return (async () => {
        const taken = await written;
        if (taken) {
          tapTalk(record, message.threadId, buffered);
          markDelivered(message.threadId, message.messageId, deliveredAt);
          // Announced only here, after the truncated text reached a live session.
          if (buffered.truncated) await announceCut(message.threadId);
          if (command !== null) await announceConsoleCommand(message.threadId, command);
        }
        await announceRefusals(message.threadId, refusals);
        return taken;
      })();
    }

    // The gate is live, so the message joins its thread's buffer rather than going down at once.
    //
    // A rate-dropped message never reaches here, so it joins no buffer and counts toward no cap.
    const deliveries = gate.admit(message.threadId, record.sessionId, buffered, addressed);
    // Held, when there are none. Nothing is announced then, a cut included: the announcement
    // belongs to a delivery, and this one has not happened yet. A refused file is announced
    // either way, since what was refused will not arrive with the buffer. Two deliveries, when
    // this message pushed the held buffer past the event budget and then delivered on its own:
    // written in order, so the session reads the thread in the order it was written.
    const written = handOverBuffers(record, message.threadId, deliveries);
    return (async () => {
      const lost = await written;
      // The pipe can refuse an older buffer this message pushed out while the message itself is held.
      if (command !== null && !lost.includes(buffered)) await announceConsoleCommand(message.threadId, command);
      await announceRefusals(message.threadId, refusals);
      return true;
    })();
  }

  // Numbers the unposted ids this process hands out, so two web lines whose thread posts failed in
  // the same millisecond still carry distinct ids into the gate's buffer and the journal.
  let unposted = 0;

  // The reaction hold's timers: the response gate's own seam, read whatever the mode, so a test
  // fires the hold without sleeping. The default does not hold the process open, since a held
  // reaction lives in memory alone and is no reason for a broker asked to stop to wait.
  const setHoldTimer =
    settings?.setTimer ??
    ((callback: () => void, ms: number): NodeJS.Timeout => setTimeout(callback, ms).unref());
  const clearHoldTimer = settings?.clearTimer ?? clearTimeout;
  // The open holds. Each thread's shared hold is keyed by the thread the reactions were placed in,
  // and each operator's thumbs-up holds alone, keyed by its thread and the message it sits on. A
  // hold carries the reactions it took, in arrival order, each with the class the roster gave its
  // reactor, the timer that flushes it, and whether it has refused a reaction past its cap.
  type ReactionHold = {
    threadId: string;
    timer: NodeJS.Timeout | null;
    held: Array<{ reaction: InboundReaction; senderClass: SenderClass }>;
    capped: boolean;
  };
  const sharedHolds = new Map<string, ReactionHold>();
  const thumbsUpHolds = new Map<string, ReactionHold>();
  const thumbsUpKey = (threadId: string, messageId: string): string => `${threadId} ${messageId}`;
  // Numbers the reaction ids this process hands out, since one flush names several lines in the
  // same millisecond and the gate's buffer, its file and the journal key a line by its id.
  let reactionLines = 0;

  /**
   * Cancels the held addition `key` names, by the same account, the same emoji and the same
   * message, in the thread's shared hold or in the hold of the message's thumbs-up. A thumbs-up's
   * hold left with nothing in it is cleared, since it holds nothing else.
   */
  function withdrawHeld(key: ReactionKey): boolean {
    const places: Array<[Map<string, ReactionHold>, string]> = [
      [sharedHolds, key.threadId],
      [thumbsUpHolds, thumbsUpKey(key.threadId, key.messageId)],
    ];
    for (const [holds, name] of places) {
      const open = holds.get(name);
      if (open === undefined) continue;
      const index = open.held.findIndex(
        ({ reaction: held }) =>
          held.action === "added" &&
          held.senderId === key.senderId &&
          held.emoji === key.emoji &&
          held.messageId === key.messageId,
      );
      if (index === -1) continue;
      open.held.splice(index, 1);
      if (holds === thumbsUpHolds && open.held.length === 0) {
        if (open.timer !== null) clearHoldTimer(open.timer);
        holds.delete(name);
      }
      return true;
    }
    return false;
  }

  /**
   * Puts one classed reaction into a hold. A removal matching an addition a hold still takes
   * cancels it, and neither reaches anything. An operator's thumbs-up takes the hold of the message
   * it sits on, and every other reaction its thread's shared hold. A reaction joins the hold open
   * for it, which it does not extend, or opens one that flushes `REACTION_HOLD_MS` after the
   * reaction's arrival at the gateway, at once where its reads have already spent that.
   */
  function holdReaction(reaction: InboundReaction, senderClass: SenderClass): void {
    if (reaction.action === "removed" && withdrawHeld(reaction)) return;
    const alone = reaction.action === "added" && senderClass === "operator" && isThumbsUp(reaction.emoji);
    const holds = alone ? thumbsUpHolds : sharedHolds;
    const name = alone ? thumbsUpKey(reaction.threadId, reaction.messageId) : reaction.threadId;
    const threadId = reaction.threadId;
    const open = holds.get(name);
    if (open !== undefined) {
      if (open.held.length >= MAX_HELD_REACTIONS) {
        if (!open.capped) {
          open.capped = true;
          log(
            `routing: a reaction hold in thread ${threadId} is full at ${String(MAX_HELD_REACTIONS)}, ` +
              "dropping what joins it",
          );
        }
        return;
      }
      open.held.push({ reaction, senderClass });
      return;
    }
    const hold: ReactionHold = { threadId, timer: null, held: [{ reaction, senderClass }], capped: false };
    holds.set(name, hold);
    const flush = (): void => {
      // A hold cleared or already flushed is no longer the one under its name.
      if (holds.get(name) !== hold) return;
      holds.delete(name);
      void flushReactions(hold).catch((error: unknown) => {
        log(`routing: flushing the reactions held in thread ${threadId} failed: ${String(error)}`);
      });
    };
    const left = reaction.arrivedAt + REACTION_HOLD_MS - now();
    if (left <= 0) {
      flush();
      return;
    }
    hold.timer = setHoldTimer(flush, left);
  }

  /**
   * An operator's thumbs-up spent as the verdict or the answer the message it sat on asks for, read
   * by that message and never by recency: an open permission prompt in the thread whose message it
   * is, resolved as allowed through the typed verdict's own call and its no-nonce reasoning, or else
   * the held question whose alert it is, answered with that question's recommended choice through
   * the typed answer's seam. A thumbs-up on a held question with no recommendation answers nothing.
   * Shown to the talk ring as the typed verdict and answer are, and handed to no session. False for
   * every other reaction, which bypasses both, and for a thumbs-up neither desk takes.
   */
  function spentAsVerdict(
    threadId: string,
    reaction: InboundReaction,
    senderClass: SenderClass,
    record: SessionRecord | null,
    line: BufferedMessage,
  ): boolean {
    if (reaction.action !== "added" || senderClass !== "operator" || !isThumbsUp(reaction.emoji)) return false;
    const requestId = options.permissions.requestAt?.(threadId, reaction.messageId) ?? null;
    if (requestId !== null && options.permissions.resolve(threadId, { requestId, behavior: "allow" }, null)) {
      log(
        `routing: permission request ${requestId} in thread ${threadId} was allowed by a reaction, ` +
          `a thumbs-up from ${reaction.senderId} on message ${reaction.messageId}`,
      );
      if (record !== null) tapTalk(record, threadId, line);
      return true;
    }
    if (record === null) return false;
    const choice = options.questions.recommendedAt?.(record.sessionId, reaction.messageId) ?? null;
    if (choice === null || !options.questions.answerTyped(record.sessionId, choice)) return false;
    log(
      `routing: session ${record.sessionId}'s held question was answered by a reaction, ` +
        `a thumbs-up from ${reaction.senderId} on message ${reaction.messageId}`,
    );
    tapTalk(record, threadId, line);
    return true;
  }

  /**
   * Flushes one hold, a thread's shared hold and a thumbs-up's alike. Each reaction becomes a line
   * under an id of its own, in the reactor's name and class, after the verdict reading has had it.
   * A line goes to the session holding the thread, or, in a thread no session holds, to the live
   * session of the persona whose ask the reacted-on message belongs to, found by lineage as a page
   * line is. A reaction with neither, or whose session has ended or is over its rate ceiling, is
   * dropped and logged, and one whose handling throws is logged and the rest still go. The lines
   * bound for one session take one hand-over together.
   */
  async function flushReactions(hold: ReactionHold): Promise<void> {
    const threadId = hold.threadId;
    const records = options.registry.list();
    const holder = sessionForThread(records, options.threadFor, threadId);
    const outgoing = new Map<
      string,
      { record: SessionRecord; threadId: string; lines: Array<{ line: BufferedMessage; own: boolean }> }
    >();
    for (const { reaction, senderClass } of hold.held) {
      try {
        const ask = options.asks?.forMessage(threadId, reaction.messageId) ?? null;
        reactionLines += 1;
        const line: BufferedMessage = {
          id: `${REACTION_ID_PREFIX}${String(now())}-${String(reactionLines)}`,
          senderId: reaction.senderId,
          author: reaction.author,
          senderClass,
          text: reactionText(reaction, ask),
          truncated: false,
        };
        if (spentAsVerdict(threadId, reaction, senderClass, holder, line)) continue;
        let record = holder;
        let to = threadId;
        if (record === null) {
          const live = ask === null ? null : liveByLineage(records, ask.lineage);
          const bound = live === null ? null : options.threadFor(live.sessionId);
          if (live === null || bound === null) {
            log(`routing: dropped a reaction in thread ${threadId}, which reaches no live session`);
            continue;
          }
          record = live;
          to = bound;
        }
        if (record.state === "ended") {
          log(`routing: dropped a reaction for the ended session ${record.sessionId}`);
          continue;
        }
        if (!withinRate(record.sessionId)) {
          log(`routing: session ${record.sessionId} is over its inbound rate ceiling, dropping a reaction`);
          continue;
        }
        const group = outgoing.get(record.sessionId) ?? { record, threadId: to, lines: [] };
        group.lines.push({ line, own: reaction.target?.own === true });
        outgoing.set(record.sessionId, group);
      } catch (error) {
        log(`routing: a reaction held in thread ${threadId} could not be handled: ${String(error)}`);
      }
    }
    for (const group of outgoing.values()) await handOverReactions(group.record, group.threadId, group.lines);
  }

  /**
   * Hands one session its flushed reaction lines, in the thread's turn, as a message is handed
   * over. Off the gate they go down at once as one event of those lines alone. On the live gate
   * each joins the thread's buffer as a message does. A group holding a reaction on this bot's own
   * message takes the reply trigger once, on its last line, which delivers the buffer at once with
   * the whole group, and a group holding none rides the next delivery.
   * The receipt tracker is told nothing of a reaction's line.
   */
  async function handOverReactions(
    record: SessionRecord,
    threadId: string,
    lines: ReadonlyArray<{ line: BufferedMessage; own: boolean }>,
  ): Promise<void> {
    const { after } = await inTurn(threadId, () => {
      const messages = lines.map(({ line }) => line);
      if (gate === null || simulated) {
        // Shadow: each line joins the simulated buffer as a message does, and is journaled there.
        for (const { line, own } of lines) {
          gate?.admit(threadId, record.sessionId, line, { mentionsBot: false, repliesToBot: own });
        }
        const written = handOver(record, threadId, bufferedEvent(threadId, messages), messages.length);
        return {
          after: written.then((taken) => {
            if (taken) for (const message of messages) tapTalk(record, threadId, message);
          }),
        };
      }
      // The group takes the reply trigger once, on its last line, so reactions on several of this
      // bot's messages in one hold are one delivery and not one each.
      const anyOwn = lines.some(({ own }) => own);
      const deliveries = lines.flatMap(({ line }, index) =>
        gate.admit(threadId, record.sessionId, line, {
          mentionsBot: false,
          repliesToBot: index === lines.length - 1 && anyOwn,
        }),
      );
      return { after: handOverBuffers(record, threadId, deliveries).then(() => undefined) };
    });
    await after;
  }

  // The message hold, present where the host's `CHANNEL_MESSAGE_HOLD_MS` is above 0. An operator's
  // Discord line to a session of a lineage that cannot take it is held here, by lineage, and handed
  // to the lineage's next session that is live, has a pipe and has a thread. Three callers start a
  // hand-over: a relay attaching, the poll while anything is held, and a live line to a lineage that
  // holds lines, which waits for it before entering its thread's turn.
  const messageHold = options.messageHold?.hold ?? null;
  const holdMs = options.messageHold?.holdMs ?? 0;
  // The hand-over running for each lineage, so a caller that finds one waits for it and starts none.
  const handing = new Map<string, Promise<void>>();
  // The notices hand-overs left posting after their writes, each gone once settled, so the poll's
  // tick can wait for them where a live line does not.
  const handNotices = new Set<Promise<void>>();
  // The poll's timer, null while none is armed. A tick that is running arms the next one itself, and
  // nothing arms one once the router is closed.
  let holdTimer: NodeJS.Timeout | null = null;
  let ticking = false;
  let holdClosed = false;
  // The hold's notices the thread's floor refused or that failed, kept in memory alone and posted
  // again on each tick: at most one held notice for a lineage, and each drop or lost-standing notice
  // with its thread, its count and when it was first owed. A batch of drop or lost-standing notices
  // is listed whole before its first post, each marked `posting` until its own first post settles,
  // so a held notice for any of their threads waits behind them and the poll does not post one twice.
  const owedHeld = new Map<string, { threadId: string; text: string }>();
  type OwedNotice = {
    threadId: string;
    text: string;
    count: number;
    since: number;
    what: string;
    posting: boolean;
  };
  const owed: OwedNotice[] = [];
  // The lineages whose thread has been told of the hold, by a held notice posted or owed, since the
  // lineage last held nothing. `forgetTold` takes a lineage out wherever lines leave the hold and
  // where a line is about to be admitted, so the set keeps a lineage only while it holds lines.
  const told = new Set<string>();
  // What an earlier broker process held, read once here, when the router is built, so no line is
  // admitted before it and no admit writes the file over before it is read. Each restored lineage's
  // time limit waits, unset, for `armRestored` at the bind, as the gate's restored buffers' age caps
  // do; there a lineage already older than the limit plus the restart window is dropped with the
  // expiry notice, and every other one takes its limit. A missing or unusable file is one log line
  // from the loader and no write. A restored lineage counts as told, so a restart never tells its
  // thread a held notice a second time.
  if (messageHold !== null && options.messageHold?.restore !== undefined) {
    messageHold.restore(
      loadMessageHolds(options.messageHold.restore.file, { now, log }),
      Number.POSITIVE_INFINITY,
    );
    for (const { lineage } of messageHold.lineages()) told.add(lineage);
  }

  /** Whether the hold holds any line for `lineage`. */
  function holdsLines(lineage: string): boolean {
    return messageHold !== null && messageHold.lines(lineage).length > 0;
  }

  /**
   * The session a lineage's held lines go to now, with its thread, or null where none can take
   * them: the lineage's newest record that is not ended, with a pipe attached and a thread bound.
   */
  function deliverable(lineage: string): { record: SessionRecord; threadId: string } | null {
    const record = liveByLineage(options.registry.list(), lineage);
    if (record === null || !options.relays.attached(record.processToken)) return null;
    const threadId = options.threadFor(record.sessionId);
    return threadId === null ? null : { record, threadId };
  }

  /**
   * The line `line` is held as, read through `heldLineOf`, the hold file's own reader, or null where
   * that reader would refuse it: one such line would make the next start refuse the whole file. On
   * either surface the thread is a Discord id and the text is within the bound. A Discord line's
   * message and sender are Discord ids, its name bounds to something, its quote is one the reader
   * takes, and its files are at most `MAX_ATTACHMENTS_PER_MESSAGE`, each with the field bounds and a
   * link that passes `acceptedSource`. A page line's sender is a `web:` login that cleans to
   * something, its text has visible words, and its copy id and copy thread are null; its name and
   * author are built again from the login, as the reader builds them. The lineage is one the reader
   * keeps as it is.
   */
  function holdable(lineage: string, line: AdmittedLine): AdmittedLine | null {
    if (lineage === "" || clean(lineage) !== lineage) return null;
    const at = now();
    const read = heldLineOf({ ...line, heldAt: at }, at);
    if (read === null || read.surface !== line.surface || read.threadId !== line.threadId) return null;
    const { heldAt, ...kept } = read;
    return kept;
  }

  /**
   * Forgets that `lineage`'s thread was told of the hold, and drops any held notice still owed to
   * it, where the lineage holds nothing, so the next line it holds is told afresh. Called before a
   * line is admitted and after every removal from the hold.
   */
  function forgetTold(lineage: string): void {
    if (holdsLines(lineage)) return;
    told.delete(lineage);
    owedHeld.delete(lineage);
  }

  /**
   * Tells `lineage`'s thread `threadId` that its lines are held, and counts the lineage as told
   * before the post, so no other caller tells it meanwhile. A notice the floor refuses or that fails
   * is owed to the poll, but only while the lineage is still told: a lineage emptied during the post
   * owes nothing. Where a drop or lost-standing notice for the thread is being posted or is owed, the
   * held notice is owed at once and waits behind it, so the thread never reads that nothing is held
   * after it was told this line is.
   */
  async function tellHeld(lineage: string, threadId: string): Promise<void> {
    told.add(lineage);
    const text = heldNotice(holdMs);
    if (dropOwedTo(threadId)) {
      owedHeld.set(lineage, { threadId, text });
      armHoldTimer();
      return;
    }
    if ((await notice(threadId, text)) === "posted" || !told.has(lineage)) return;
    owedHeld.set(lineage, { threadId, text });
    armHoldTimer();
  }

  /**
   * Holds one operator's line, offered to the record's rate window first, and tells the thread on
   * the hold's rule. The held notice goes where no held notice has been posted or owed for the
   * lineage since it last held nothing, and no other session of the lineage can take the line now,
   * live with a pipe and a thread. A line another session can take is held for the poll to hand to
   * it, with no notice, since the notice would say no session can be reached; where that session
   * goes first, the poll's tick tells the thread. A restored lineage counts as told. A line where the
   * lineage holds `MAX_HELD_LINES` takes the full notice. A held notice the floor refuses or that
   * fails is owed. The full notice is not, and its log line is its record. The one path a Discord
   * line and a page line are held by, answering what became of the line: `rate` where the window
   * refused it, which nothing is posted for, `full`, or `held`.
   */
  async function holdMessage(
    hold: MessageHold,
    record: SessionRecord,
    lineage: string,
    threadId: string,
    line: AdmittedLine,
  ): Promise<"held" | "full" | "rate"> {
    if (!withinRate(record.sessionId)) {
      log(`routing: session ${record.sessionId} is over its inbound rate ceiling, dropping`);
      return "rate";
    }
    forgetTold(lineage);
    if (hold.admit(lineage, line, now()) === "full") {
      log(`routing: the hold for lineage ${lineage} is full, so a line in thread ${threadId} was not kept`);
      if ((await notice(threadId, HOLD_FULL_NOTICE)) === "floored") {
        log(`routing: the hold-full notice for thread ${threadId} was floored, the log line is its record`);
      }
      return "full";
    }
    log(`routing: held a line for lineage ${lineage}, whose session ${record.sessionId} cannot take it`);
    armHoldTimer();
    if (told.has(lineage) || deliverable(lineage) !== null) return "held";
    await tellHeld(lineage, threadId);
    return "held";
  }

  /** Whether a drop or lost-standing notice for `threadId` is being posted or is owed. */
  function dropOwedTo(threadId: string): boolean {
    return owed.some((entry) => entry.threadId === threadId);
  }

  /**
   * Posts a batch of drop or lost-standing notices in order. Every one is listed as owed before the
   * first post, so a held notice for a thread later in the batch waits behind its notice, and each
   * stays owed where the floor refuses it or it fails. Each one's 10 minutes count from its own first
   * post. A router closed during the batch posts the rest of it no more.
   */
  async function tell(notices: ReadonlyArray<Pick<OwedNotice, "threadId" | "text" | "count" | "what">>): Promise<void> {
    const entries: OwedNotice[] = notices.map((item) => ({ ...item, since: now(), posting: true }));
    owed.push(...entries);
    for (const entry of entries) {
      if (holdClosed) return;
      entry.since = now();
      const result = await notice(entry.threadId, entry.text);
      entry.posting = false;
      const at = owed.indexOf(entry);
      if (at === -1) continue;
      if (result === "posted") owed.splice(at, 1);
      else armHoldTimer();
    }
  }

  /**
   * Reports lineages the time limit took out of the hold, by the poll's `expire` or by the bind's
   * `release`: each logged with its lineage and count alone, forgotten as told where it now holds
   * nothing, and told once to
   * each thread its lines were held under, with that thread's count.
   */
  async function tellDropped(dropped: readonly ExpiredHold[]): Promise<void> {
    const notices: Array<Pick<OwedNotice, "threadId" | "text" | "count" | "what">> = [];
    for (const { lineage, lines } of dropped) {
      log(`routing: dropped ${String(lines.length)} held lines of lineage ${lineage} at the time limit`);
      const counts = new Map<string, number>();
      for (const line of lines) counts.set(line.threadId, (counts.get(line.threadId) ?? 0) + 1);
      forgetTold(lineage);
      for (const [threadId, count] of counts) {
        notices.push({ threadId, text: expiredHoldNotice(count, holdMs), count, what: "drop" });
      }
    }
    if (notices.length > 0) await tell(notices);
  }

  /**
   * Posts a typed line's copy into `threadId` as the bot, the one copy a page or door line leaves in
   * the thread whether it is delivered live or handed over from the hold. Answers whether the first
   * post landed, as `posted`, and its message id, null where nothing was posted or the post answered
   * no id; with no page seam nothing is posted and `posted` is false. The copy is
   * rendered by the machinery a voice line is rendered by, so a typed line cannot draw an
   * angle-bracket chip, such as a mention pill, a timestamp chip, a channel link or a custom emoji,
   * or open a quoted block in the thread, and split where it is longer than one post. Only the first
   * post is awaited: its id is the line's, the message the receipts are painted on. The posts after
   * it follow outside the caller's wait, in order and stopped at the first refusal as a refused first
   * post stops them all, so a slow file post neither holds the thread's turn nor runs the page's
   * request past its timeout into a second Send of the same line. Each failure is logged with the
   * session and never the words.
   */
  async function postCopy(
    threadId: string,
    sessionId: string,
    line: Pick<TypedLine, "name" | "render" | "surface">,
    words: string,
    uploads: readonly WebUpload[],
  ): Promise<{ posted: boolean; id: string | null }> {
    const page = options.page;
    if (page === undefined) return { posted: false, id: null };
    const posts = pagePosts(line.render, line.name, words, uploads);
    const post = async (part: { text: string; upload: WebUpload | null }): Promise<{ ok: boolean; messageId: string | null }> => {
      let file: { name: string; data: Uint8Array; contentType: string } | undefined;
      if (part.upload !== null) {
        const data = (await options.webFiles?.bytesOf(part.upload.id)) ?? null;
        // The session still gets the path; the thread's copy goes without the file.
        if (data === null) log(`routing: a file of the ${line.surface} line for session ${sessionId} could not be read for its thread copy`);
        else file = { name: part.upload.name, data, contentType: part.upload.contentType };
      }
      try {
        const outcome = await page.post({ threadId, text: part.text, ...(file === undefined ? {} : { file }) });
        if (outcome.status !== "ok") {
          log(`routing: the thread refused the ${line.surface} line's post for session ${sessionId}: ${outcome.status}`);
          return { ok: false, messageId: null };
        }
        return { ok: true, messageId: outcome.value.messageId };
      } catch {
        log(`routing: posting the ${line.surface} line for session ${sessionId} failed`);
        return { ok: false, messageId: null };
      }
    };
    const first = posts.length === 0 ? null : await post(posts[0]);
    if (first?.ok === true && posts.length > 1) {
      void (async () => {
        for (const part of posts.slice(1)) {
          if (!(await post(part)).ok) break;
        }
      })();
    }
    return { posted: first?.ok === true, id: first?.messageId ?? null };
  }

  /**
   * A held line as the event carries it to a session in thread `threadId`. A Discord line is its
   * message. A page line takes its posted copy's id where that copy was posted to `threadId`, and an
   * unposted id otherwise, as a live page line whose post failed does, until a copy is posted there.
   */
  function heldMessage(line: HeldLine, threadId: string): BufferedMessage {
    if (line.surface === "discord") return line.message;
    unposted += 1;
    return {
      id:
        line.copyId !== null && line.copyThreadId === threadId
          ? line.copyId
          : `${UNPOSTED_WEB_ID_PREFIX}${String(now())}-${String(unposted)}`,
      senderId: line.senderId,
      author: line.author,
      senderClass: "operator",
      text: line.text,
      truncated: line.truncated,
    };
  }

  /**
   * The lines ready to hand over, split into as few events as the budget allows, in order: each is
   * measured as `overBudget` measures a hold event, with `holdLine` reserved in front.
   */
  function holdEvents(
    threadId: string,
    ready: ReadonlyArray<{ line: HeldLine; message: BufferedMessage }>,
  ): Array<Array<{ line: HeldLine; message: BufferedMessage }>> {
    const events: Array<Array<{ line: HeldLine; message: BufferedMessage }>> = [];
    let event: Array<{ line: HeldLine; message: BufferedMessage }> = [];
    for (const item of ready) {
      const candidate = [...event, item];
      const oldest = Math.min(...candidate.map(({ line }) => line.heldAt));
      if (event.length > 0 && overBudget(threadId, candidate.map(({ message }) => message), oldest)) {
        events.push(event);
        event = [item];
      } else {
        event = candidate;
      }
    }
    if (event.length > 0) events.push(event);
    return events;
  }

  /**
   * Hands one lineage's held lines to its next session, where that session is live, has a pipe and
   * has a thread, inside that thread's turn. Each line's class is computed again as a restored line's
   * is, and a line whose sender is no longer an operator is removed and counted to the thread it was
   * held under. A Discord line's files are taken in for the receiving session, and a line left with
   * no text and no file is removed. A page line with no copy in the receiving thread has its copy
   * posted there, as a live page line's is, and one whose copy an earlier hand-over posted to that
   * thread rides under that copy's id with no second post. The copies go in held order, and the
   * first one the thread refuses or fails to post ends what this hand-over carries: that line and
   * every line after it stay held for the next check, save that a refused first line itself goes
   * under an unposted id, so each check carries one line at the least. With no page seam, or to a
   * local conversation, no copy is posted and a page line rides under an unposted id. A caller waits
   * for at most the posts the thread's post budget admits, plus one. The lines carried go as events
   * opening with `holdLine`, written back to back. A line stays held until the event carrying it is
   * taken, so a refused write leaves it and every line after it held, in order, with no notice. No
   * rate window is spent and the response gate is passed by, since every line is an operator's and
   * was counted when it was held. Answers once the writes are done, with the notices still to post
   * as `after`, as `inTurn`'s step does.
   */
  async function handOverHold(hold: MessageHold, lineage: string): Promise<{ after: Promise<void> }> {
    const nothing = { after: Promise.resolve() };
    const receiver = deliverable(lineage);
    if (receiver === null) return nothing;
    const { record, threadId } = receiver;
    return inTurn(threadId, async () => {
      // A router closed while this hand-over waited for the turn writes nothing and posts nothing.
      if (holdClosed) return nothing;
      // The thread that holds a line's message, where its receipts are painted and its cut is
      // announced: a Discord line's own thread, and the receiving thread for a page line, since the
      // one copy a page line rides under is always in the receiving thread: one posted there before,
      // or one this hand-over posts there. A page line with no copy there rides under an unposted id.
      const copyThread = (line: HeldLine): string => (line.surface === "web" ? threadId : line.threadId);
      const declassed = new Map<string, number>();
      const lost: string[] = [];
      const classed: Array<{ line: HeldLine; message: BufferedMessage }> = [];
      for (const line of hold.lines(lineage)) {
        const message = reclassed(heldMessage(line, threadId));
        if (message?.senderClass === "operator") {
          classed.push({ line, message });
          continue;
        }
        lost.push(line.key);
        declassed.set(line.threadId, (declassed.get(line.threadId) ?? 0) + 1);
      }
      if (lost.length > 0) {
        hold.remove(lineage, lost);
        forgetTold(lineage);
        log(`routing: dropped ${String(lost.length)} held lines of lineage ${lineage}, whose sender is no longer an operator`);
      }

      const refused: Array<{ threadId: string; refusals: NoticeRefusal[] }> = [];
      const empty: string[] = [];
      const ready: Array<{ line: HeldLine; message: BufferedMessage }> = [];
      // A page line's copy is posted only through the page seam and only to a Discord thread; a
      // local conversation keeps no copy, and its line rides under its unposted id.
      const copies = options.page !== undefined && !isLocalConversationId(threadId);
      // The lines this hand-over leaves held for the next check, from the first refused copy on.
      let waiting = 0;
      for (const [index, { line, message }] of classed.entries()) {
        let buffered = message;
        if (line.surface === "web" && copies && (line.copyId === null || line.copyThreadId !== threadId)) {
          // A page line with no copy in the receiving thread has one posted there, inside the turn and
          // before the event is built, through the post a live page line takes, and its id is the
          // line's. The id and the thread are recorded on the held line at once, where the id is a
          // Discord id, the one shape the hold's file takes, so a write the pipe refuses below leaves
          // the copy recorded and the next hand-over to that thread rides under it with no second
          // post, while one to another thread posts a copy there. A copy posted with no Discord id
          // rides under the unposted id.
          //
          // The copies go in held order, and the first one the thread refuses or fails to post stops
          // the walk: that line and every line after it, of either surface, stay held in order for
          // the next check, and no later Discord line's files are taken in. Where the refused line is
          // the first this hand-over carries, it goes under its unposted id, as a live page line whose
          // post failed does, and the walk stops after it, so a thread that refuses every post still
          // lets one line through each check. A caller waiting on the hand-over therefore waits for at
          // most the posts the thread's post budget admits, plus one.
          if (holdClosed) return nothing;
          const copy = await postCopy(threadId, record.sessionId, { name: line.name, render: renderPageLine, surface: "web" }, line.text, []);
          if (!copy.posted) {
            if (ready.length > 0) {
              waiting = classed.length - index;
              break;
            }
            ready.push({ line, message: buffered });
            waiting = classed.length - index - 1;
            break;
          }
          if (copy.id !== null && SNOWFLAKE.test(copy.id)) {
            hold.setCopyId(lineage, line.key, copy.id, threadId);
            buffered = { ...buffered, id: copy.id };
          }
        }
        if (line.surface === "discord" && line.files.length > 0 && options.attachments !== undefined) {
          // The message as the gateway gave it, for the intake: its own id names the saved files,
          // and the receiving thread is the chat the paste's budget is measured against.
          const taken = await takeIn(
            options.attachments,
            {
              threadId,
              messageId: line.message.id,
              senderId: line.message.senderId,
              author: line.message.author,
              fromBot: false,
              fromSelf: false,
              mentionsBot: false,
              repliesToBot: false,
              text: line.message.text,
              attachments: line.files,
            },
            message,
            record.sessionId,
            line.heldAt,
          );
          buffered = taken.held;
          if (taken.refusals.length > 0) refused.push({ threadId: line.threadId, refusals: taken.refusals });
        }
        if (buffered.text === "" && (buffered.attachments?.length ?? 0) === 0) {
          empty.push(line.key);
          continue;
        }
        ready.push({ line, message: buffered });
      }
      if (empty.length > 0) {
        hold.remove(lineage, empty);
        forgetTold(lineage);
      }
      if (waiting > 0) {
        log(`routing: the thread refused a held page line's copy, so ${String(waiting)} held lines of lineage ${lineage} wait for the next check`);
      }
      // Closed during the file intake or a copy's post: the lines stay held for the next start, and
      // nothing more is written or posted.
      if (holdClosed) return nothing;

      // Read once before the writes, on `handOverBuffers`'s reasoning.
      const deliveredAt = now();
      const carried: Array<{ line: HeldLine; message: BufferedMessage }> = [];
      let left = 0;
      const events = holdEvents(threadId, ready);
      for (const [index, event] of events.entries()) {
        const oldest = Math.min(...event.map(({ line }) => line.heldAt));
        const written = options.relays.deliver(
          record.processToken,
          bufferedEvent(threadId, event.map(({ message }) => message), undefined, oldest),
        );
        if (!written) {
          left = events.slice(index).reduce((total, rest) => total + rest.length, 0);
          break;
        }
        hold.remove(lineage, event.map(({ line }) => line.key));
        forgetTold(lineage);
        for (const { line, message } of event) {
          markDelivered(copyThread(line), message.id, deliveredAt);
          tapTalk(record, threadId, message);
        }
        carried.push(...event);
      }
      if (carried.length > 0) {
        log(`routing: handed ${String(carried.length)} held lines of lineage ${lineage} to session ${record.sessionId}`);
      }
      if (left > 0) {
        log(`routing: session ${record.sessionId} refused ${String(left)} held lines of lineage ${lineage}, which stay held`);
      }
      return {
        after: (async () => {
          if (declassed.size > 0) {
            await tell(
              [...declassed].map(([held, count]) => ({
                threadId: held,
                text: declassedHoldNotice(count),
                count,
                what: "lost-standing",
              })),
            );
          }
          for (const { threadId: held, refusals } of refused) await announceRefusals(held, refusals);
          for (const { line, message } of carried) if (message.truncated) await announceCut(copyThread(line));
        })(),
      };
    });
  }

  /**
   * Starts a hand-over for each lineage the hold lists, or for `only`, and waits for each one's
   * writes. A lineage whose hand-over is already running is waited for and not started again. The
   * notices a hand-over posts after its writes are not waited for here, so a live line that waits
   * on a hand-over never waits on a Discord round trip; they are kept in `handNotices` for the
   * poll's tick to wait on, and a failure among them is logged. Nothing starts once the router is
   * closed.
   */
  async function flushHolds(only?: string): Promise<void> {
    const hold = messageHold;
    if (hold === null || holdClosed) return;
    const lineages = hold
      .lineages()
      .map(({ lineage }) => lineage)
      .filter((lineage) => only === undefined || lineage === only);
    await Promise.all(
      lineages.map((lineage) => {
        const running = handing.get(lineage);
        if (running !== undefined) return running;
        const run: Promise<void> = handOverHold(hold, lineage)
          .then(({ after }) => {
            const posting: Promise<void> = after
              .catch((error: unknown) => {
                log(`routing: posting the notices of a hand-over for lineage ${lineage} failed: ${String(error)}`);
              })
              .finally(() => handNotices.delete(posting));
            handNotices.add(posting);
          })
          .catch((error: unknown) => {
            log(`routing: handing over the lines held for lineage ${lineage} failed: ${String(error)}`);
          })
          .finally(() => {
            if (handing.get(lineage) === run) handing.delete(lineage);
          });
        handing.set(lineage, run);
        return run;
      }),
    );
    // A hold emptied by its hand-overs, with no notice owed, has nothing left for the poll to check.
    if (holdTimer !== null && hold.lineages().length === 0 && owedHeld.size === 0 && owed.length === 0) {
      clearHoldTimer(holdTimer);
      holdTimer = null;
    }
  }

  /** Arms the poll where the hold lists a lineage or a notice is owed, and none is armed or running. */
  function armHoldTimer(): void {
    if (messageHold === null || holdClosed || ticking || holdTimer !== null) return;
    if (messageHold.lineages().length === 0 && owedHeld.size === 0 && owed.length === 0) return;
    holdTimer = setHoldTimer(() => {
      holdTimer = null;
      void holdTick().catch((error: unknown) => {
        log(`routing: the message hold's check failed: ${String(error)}`);
      });
    }, HOLD_POLL_MS);
  }

  /**
   * One tick of the poll: every lineage's hand-over first, waited for, then the time limit, then the
   * owed drop notices, then the owed held notices, then the held notice for each lineage that still
   * holds lines, has not been told, and has no session that can take them, posted to the thread of
   * its oldest held line. The time limit runs only once no hand-over is running and no hand-over's
   * notices are posting, a hand-over an attach, a live line or a page line started during the flush
   * or during those posts included, and it runs in the same turn as that check, so nothing starts
   * between the two and no line is both delivered and reported dropped. Each
   * drop is told once to each thread its lines were held under, with that thread's count, and logged
   * with the lineage and the count alone. A lineage held for a session that went before taking its
   * lines is told here, with no later line needed. The tick posts no held notice for a restored
   * lineage, which counts as told. A held notice waits while a drop notice for its thread is owed,
   * so a thread reads that its lines were dropped before it reads that a later line is held.
   */
  async function holdTick(): Promise<void> {
    const hold = messageHold;
    if (hold === null || holdClosed) return;
    ticking = true;
    try {
      await flushHolds();
      // A hand-over can start while another's notices post, so the two are waited for until both
      // are empty at one look. From that look to `expire` below nothing awaits.
      while (handing.size > 0 || handNotices.size > 0) {
        await Promise.all(handing.values());
        await Promise.all(handNotices);
      }
      if (holdClosed) return;
      // What was owed before this tick's drops, so a drop notice floored just now is not asked again
      // in the same tick.
      const due = owed.filter((entry) => !entry.posting);
      await tellDropped(hold.expire(now(), holdMs));
      for (const entry of due) {
        if (holdClosed) return;
        if (now() - entry.since >= OWED_NOTICE_MS) {
          owed.splice(owed.indexOf(entry), 1);
          log(
            `routing: gave up the ${entry.what} notice owed to thread ${entry.threadId} for ` +
              `${String(entry.count)} held lines, refused for ten minutes`,
          );
          continue;
        }
        entry.posting = true;
        const result = await notice(entry.threadId, entry.text);
        entry.posting = false;
        if (result === "posted" && owed.includes(entry)) owed.splice(owed.indexOf(entry), 1);
      }
      for (const [lineage, entry] of [...owedHeld]) {
        if (!holdsLines(lineage)) {
          owedHeld.delete(lineage);
          continue;
        }
        if (dropOwedTo(entry.threadId)) continue;
        if ((await notice(entry.threadId, entry.text)) === "posted") owedHeld.delete(lineage);
      }
      for (const { lineage } of hold.lineages()) {
        // A router closed during an earlier post in this tick posts nothing for held lines.
        if (holdClosed) break;
        const oldest = hold.lines(lineage)[0];
        if (oldest === undefined || told.has(lineage) || deliverable(lineage) !== null) continue;
        await tellHeld(lineage, oldest.threadId);
      }
    } finally {
      ticking = false;
      armHoldTimer();
    }
  }

  /**
   * The record and Discord thread a page line is held against, or null where the line is not held.
   * `live` is the lineage's live record, or null where none is. With none, it is the lineage's newest
   * record, where its thread is a Discord thread. With a live record whose thread is not yet bound, it
   * is the newest other record of the lineage whose thread is a Discord thread, passing over a newer
   * one with no thread, which covers the window between a new session's announcement and its thread.
   * With a live record on a Discord thread, it is that record, where its pipe is gone or the lineage
   * still holds lines. A local conversation's thread holds nothing.
   */
  function holdTarget(
    records: readonly SessionRecord[],
    live: SessionRecord | null,
    lineage: string,
  ): { record: SessionRecord; threadId: string } | null {
    /**
     * The newest record of the lineage other than `live`, with its thread, where that thread is a
     * Discord thread; or, with `threaded`, the newest such record whose thread is a Discord thread.
     */
    const earlier = (threaded: boolean): { record: SessionRecord; threadId: string } | null => {
      let newest: SessionRecord | null = null;
      let found: { record: SessionRecord; threadId: string } | null = null;
      for (const held of records) {
        if (held.lineage !== lineage || held === live) continue;
        if (newest !== null && held.startedAt <= newest.startedAt) continue;
        const threadId = options.threadFor(held.sessionId);
        const discord = threadId !== null && !isLocalConversationId(threadId);
        if (threaded && !discord) continue;
        newest = held;
        found = discord ? { record: held, threadId } : null;
      }
      return found;
    };
    if (live === null) return earlier(false);
    const threadId = options.threadFor(live.sessionId);
    if (threadId === null) return earlier(true);
    if (isLocalConversationId(threadId)) return null;
    return !options.relays.attached(live.processToken) || holdsLines(lineage) ? { record: live, threadId } : null;
  }

  /**
   * The one path a line typed outside Discord takes to a session, a page line and a door line
   * alike, from finding the live session to the hand-over: `line` carries everything that tells
   * the two apart. The answer is the line's status and whether its text was cut at the inbound
   * ceiling, which reads false where the line was refused before its text was bounded. A line that
   * names no file is never answered `unknown-file`, and only a door line is answered `board-act`,
   * so a page line's answer is typed without it. Only a page line whose caller passes `holds` is
   * answered `held` or `hold-full`, so the page's act routes and the door are typed without them.
   * Never throws.
   */
  function deliverTyped(
    lineage: string,
    text: string,
    fileIds: readonly string[],
    line: TypedLine & { surface: "web" },
    holds: true,
  ): Promise<{ status: WebSayStatus; truncated: boolean }>;
  function deliverTyped(
    lineage: string,
    text: string,
    fileIds: readonly string[],
    line: TypedLine & { surface: "web" },
  ): Promise<{ status: WebDeliveryStatus; truncated: boolean }>;
  function deliverTyped(
    lineage: string,
    text: string,
    fileIds: readonly string[],
    line: TypedLine,
  ): Promise<{ status: DoorDeliveryStatus; truncated: boolean }>;
  async function deliverTyped(
    lineage: string,
    text: string,
    fileIds: readonly string[],
    line: TypedLine,
    holds = false,
  ): Promise<{ status: DoorDeliveryStatus | WebSayStatus; truncated: boolean }> {
    /** A refusal made before the text was bounded, or of a text with nothing to cut. */
    const short = (status: WebDeliveryStatus): { status: WebDeliveryStatus; truncated: boolean } => ({ status, truncated: false });
    // A lineage that holds lines is handed them first, and the hand-over's writes are waited for,
    // never its notices, before anything below reads the session or enters the thread's turn, which
    // the hand-over takes. A line the hold does not take is delivered below as before, ahead of the
    // held lines where the hand-over was refused.
    if (holdsLines(lineage)) await flushHolds(lineage);
    // The session is found by lineage, never by thread: the caller names the persona, and the
    // thread is read off the session that carries it. An ended newest record is told apart from a
    // lineage no record carries, since the two read differently to whoever sent the line.
    const records = options.registry.list();
    const record = liveByLineage(records, lineage);

    // The message hold, for the page's composer alone: a page line that names no file, since the
    // page's files are saved for one session, and is no workers-board act, which is handed over at
    // once and alone and joins no buffer. Where no session of the lineage can take it and a record of
    // the lineage has a Discord thread, it is held under that thread and against that record, and the
    // answer is the hold's. A line that would be held and has nothing visible is `empty` and holds
    // nothing. A line the hold's file could not carry, or with no such thread, takes the path below
    // and its answer, so an empty line to a lineage with no hold target is answered there, after the
    // session lookup.
    if (holds && messageHold !== null && line.surface === "web" && fileIds.length === 0) {
      const { text: words, truncated } = bounded(text);
      const target = line.boardActs && isBoardAct(words, fileIds) ? null : holdTarget(records, record, lineage);
      if (target !== null) {
        if (words === "") return short("empty");
        const admitted = holdable(lineage, {
          surface: "web",
          threadId: target.threadId,
          name: line.name,
          author: line.author,
          senderId: line.senderId,
          text: words,
          truncated,
          copyId: null,
          copyThreadId: null,
        });
        if (admitted !== null) {
          const outcome = await holdMessage(messageHold, target.record, lineage, target.threadId, admitted);
          return { status: outcome === "full" ? "hold-full" : outcome, truncated };
        }
        log(`routing: a page line for lineage ${lineage} is not one the hold's file could carry, so it is not held`);
      }
    }

    if (record === null) return short(records.some((held) => held.lineage === lineage) ? "ended" : "no-session");
    const threadId = options.threadFor(record.sessionId);
    if (threadId === null) return short("no-thread");

    // Bounded exactly as a Discord line is, and the same emptiness rule: nothing visible and no
    // file is nothing to hand a session.
    const { text: words, truncated } = bounded(text);
    if (words === "" && fileIds.length === 0) return short("empty");

    // A door line that would be a workers-board act at the door's standing is refused here, read
    // off the bounded words the session would be handed, before anything is posted, spent, held or
    // shown to the talk ring. The log line names the session and none of the words.
    if (line.surface === "door" && doorBoardAct(words)) {
      log(`routing: refused a door line for session ${record.sessionId}, which opens as a workers-board act`);
      return { status: "board-act", truncated };
    }

    // Each id must name a file the page or the door sent for this very session: an id the store
    // never handed out, and one saved for another session, deliver nothing, before anything is
    // posted or spent.
    const uploads: WebUpload[] = [];
    for (const id of fileIds) {
      const upload = options.webFiles?.upload(id) ?? null;
      if (upload === null || upload.sessionId !== record.sessionId) return short("unknown-file");
      uploads.push({ id, path: upload.path, name: upload.name, contentType: upload.contentType });
    }

    // Read before anything is posted or spent: a line that would reach no pipe should neither
    // appear in the thread as delivered nor spend the session's window. `relays.deliver` answers
    // false for exactly this token state, so this is that answer read ahead of the write.
    if (!options.relays.attached(record.processToken)) return { status: "no-channel", truncated };

    // The one window the session has, shared with its Discord lines, so a flood from the page or
    // the door and a flood from the thread are the same flood.
    if (!withinRate(record.sessionId)) {
      log(`routing: session ${record.sessionId} is over its inbound rate ceiling, dropping a ${line.surface} line`);
      return { status: "rate", truncated };
    }

    const { author, senderId } = line;

    // In the thread's turn, as a Discord message is, so the session reads the line in the order
    // it landed against the thread's own. The thread post comes first, inside the turn,
    // because its id is the id the event and the receipts carry.
    let channel = true;
    // Whether the pipe took the line, read off the write itself: `attached` can answer true
    // inside the turn and the pipe still refuse the write that follows the thread post.
    let written = true;
    // The id the event carries and when it was built, for the page map below.
    // Declared through `as` so the check after the turn is not narrowed to the initial null: the
    // assignment happens inside the turn's callback, which control-flow narrowing does not follow.
    let handed = null as { id: string; at: number } | null;
    const { after } = await inTurn(threadId, async () => {
      // Read again here, since the turn can wait on an earlier message's download and the pipe
      // can go while it does. A line read as deliverable above but with no pipe now is neither
      // posted nor handed over, and the caller is told no-channel, the same answer the early read
      // gives. The window spent above stays spent, as it does for a Discord line the pipe refuses.
      if (!options.relays.attached(record.processToken)) {
        channel = false;
        return { after: Promise.resolve() };
      }
      // The thread's copy, through the post a held page line's copy takes at its hand-over, so the
      // copy a held line leaves in the thread is the copy a live line leaves. Its first post's id is
      // the line's.
      const copy = (await postCopy(threadId, record.sessionId, line, words, uploads)).id;
      // An unposted id carries the time and this process's count, since one millisecond can
      // hold two failed posts.
      unposted += 1;
      const id = copy ?? `${UNPOSTED_WEB_ID_PREFIX}${String(now())}-${String(unposted)}`;
      handed = { id, at: now() };
      const buffered = withFiles(
        {
          id,
          senderId,
          author,
          senderClass: line.senderClass,
          text: words,
          truncated,
          ...(line.lineId === undefined ? {} : { lineId: line.lineId }),
        },
        uploads.map((upload) => upload.path),
      );
      // The gateway's own shape with the flags a plain Discord line carries, so the response gate
      // and the relay see this line as they see a Discord line of its class. On a local
      // conversation, where no line carries a mention, a line whose words name the persona is one;
      // on a Discord thread a typed line is never a mention, whatever its words. No typed line is a
      // reply.
      const mentionsBot = isLocalConversationId(threadId) && namesLineage(words, record.lineage);
      const message: InboundMessage = {
        threadId,
        messageId: id,
        senderId,
        author,
        fromBot: false,
        fromSelf: false,
        mentionsBot,
        repliesToBot: false,
        text: words,
        attachments: [],
      };
      // A board act is read off the bounded words, the text the session is handed, never the raw
      // text the page sent, and only for a surface whose lines can be one.
      const taken = deliverTakenWritten(
        record,
        message,
        buffered,
        { mentionsBot, repliesToBot: false },
        [],
        line.boardActs && isBoardAct(words, fileIds),
      );
      return {
        after: taken.then((outcome) => {
          written = outcome;
        }),
      };
    });
    await after;
    const delivered = channel && written;
    // A page line handed on at operator class is noted under the id its event carries, so the quote
    // reader can vouch for it from this process's memory. Handed on means the pipe write took it, or,
    // with the response gate live, the gate's buffer accepted it and delivers it on its own trigger.
    // This is the one call: the hold's hand-over and a restored buffer reach the session on other
    // paths and are never noted.
    if (
      options.notePageLine !== null &&
      delivered &&
      handed !== null &&
      line.surface === "web" &&
      line.senderClass === "operator"
    ) {
      const { id, at } = handed;
      options.notePageLine({
        id,
        lineage,
        login: senderId.slice(WEB_SENDER_PREFIX.length),
        at,
        text: words,
        files: uploads.length,
      });
    }
    return { status: delivered ? "delivered" : "no-channel", truncated };
  }

  /**
   * The copy an act a desk has taken leaves, a typed answer and a door verdict alike: `words`
   * posted into the session's thread as the surface renders a line, then shown to the talk ring as
   * an inbound line under the act's author and class. The ring line's id is the first post's, or an
   * unposted id where no post landed. A refused or failed post is logged with the session and never
   * the words, stops the posts after it, and changes nothing the desk did.
   */
  async function copyTaken(
    record: SessionRecord,
    threadId: string,
    words: string,
    line: TypedAct,
    act: "answer" | "verdict",
  ): Promise<void> {
    let messageId: string | null = null;
    if (options.page !== undefined) {
      for (const part of line.render(line.name, words)) {
        try {
          const outcome = await options.page.post({ threadId, text: part });
          if (outcome.status !== "ok") {
            log(`routing: the thread refused the ${line.surface} ${act}'s post for session ${record.sessionId}: ${outcome.status}`);
            break;
          }
          if (messageId === null && outcome.value.messageId !== null) messageId = outcome.value.messageId;
        } catch {
          log(`routing: posting the ${line.surface} ${act} for session ${record.sessionId} failed`);
          break;
        }
      }
    }
    unposted += 1;
    const id = messageId ?? `${UNPOSTED_WEB_ID_PREFIX}${String(now())}-${String(unposted)}`;
    tapTalk(record, threadId, {
      id,
      senderId: line.senderId,
      author: line.author,
      senderClass: line.senderClass,
      text: words,
      truncated: false,
    });
  }

  /**
   * The one path a typed answer takes to the question desk, the page's and the door's alike:
   * `line` carries everything that tells the two apart. Never throws.
   */
  async function answerHeld(lineage: string, text: string, line: TypedAct, entryId?: string): Promise<WebAnswerStatus> {
    const records = options.registry.list();
    const record = liveByLineage(records, lineage);
    if (record === null) return records.some((held) => held.lineage === lineage) ? "ended" : "no-session";
    const threadId = options.threadFor(record.sessionId);
    if (threadId === null) return "no-thread";

    // Bounded exactly as a Discord line is. A cut line is no answer on any surface: it would put
    // words its writer did not finish into the session's tool result.
    const { text: words, truncated } = bounded(text);
    if (words === "") return "empty";
    if (truncated) return "too-long";

    let answered = false;
    // In the thread's turn, as a typed Discord answer is, so the answer and its thread copy land in
    // order against the thread's own messages. No rate window is spent and no pipe is read: the
    // answer goes to the held hook, never to the session's channel.
    const { after } = await inTurn(threadId, async () => {
      // An answer that names the entry its writer read is applied only to that entry, so a late
      // answer never lands on a newer question. Read in the turn, with no await before the desk.
      if (entryId !== undefined && (options.questions.heldEntry?.(record.sessionId) ?? null) !== entryId) {
        return { after: Promise.resolve() };
      }
      if (!options.questions.answerTyped(record.sessionId, words)) return { after: Promise.resolve() };
      answered = true;
      await copyTaken(record, threadId, words, line, "answer");
      return { after: Promise.resolve() };
    });
    await after;
    return answered ? "answered" : "no-question";
  }

  return {
    async deliver(message) {
      // Everything this broker writes into a thread arrives back over the same gateway. Without
      // this, the first reply would be routed straight back into the session that prompted it.
      // It stands in front of the gate because it is a drop and not a pass: a bot's own ID is
      // never the allowlisted one, so the gate below would refuse it a line later either way.
      // Before the drop, this bot's own post stamps the thread's last-post clock, which the judge
      // is told the seconds since: the writer's replies and the mirror's posts alike arrive here
      // under the bot's own user. Another bot's post is dropped the same way and stamps nothing.
      if (message.fromBot) {
        if (message.fromSelf) gate?.notePost(message.threadId);
        return;
      }

      // Everything below this line is what a rostered Discord account is trusted to do, and the
      // class decides how much. Gating on the thread instead would make access to the room the
      // credential, and every member of the channel could steer a session and approve its tool
      // calls.
      const senderClass: SenderClass | null = options.gate.classOf(message.senderId);
      if (senderClass === null) {
        log(`routing: refused a message from ${message.senderId}, who is not the allowed sender`);
        return;
      }
      // Whether this message can be the operator's act: a verdict or a held question's answer. A
      // participant talks to the session and answers nothing on the operator's behalf, so every
      // one of those paths is skipped for them and their message flows on as text.
      const operator = senderClass === "operator";

      const { text, truncated } = bounded(message.text);
      // A router with no intake ignores attachments, as a broker before them did.
      const files = options.attachments === undefined ? [] : message.attachments;
      // A sticker, or a message whose whole content was invisible, with no file beside it. There is
      // nothing to hand a session, and a notice would only be noise. A message of files alone goes
      // on: what it carries is taken in below, once it is known to reach a session.
      if (text === "" && files.length === 0) return;

      const record = sessionForThread(options.registry.list(), options.threadFor, message.threadId);

      // The message as the gate holds it: the text as bounded above and the name as the gateway
      // bounded it, so what a delivered line carries is exactly what a delivered message carries,
      // and nothing is sanitized twice. Its files and any paste join it once they are taken in.
      // Built here, ahead of the verdict and the typed answer, because a line either consumes is
      // shown to the talk ring in this same shape: the page carries the operator's own Discord
      // answer or verdict as it carries their steering.
      const typed: BufferedMessage = {
        id: message.messageId,
        senderId: message.senderId,
        author: message.author,
        senderClass,
        text,
        truncated,
        ...(message.repliedTo === undefined ? {} : { quote: heldQuote(message.repliedTo) }),
      };

      // A verdict that names a request this thread has open is consumed as a verdict and nothing
      // else. Forwarding it as chat as well would hand the model a message the operator wrote for
      // the broker, in the middle of a turn parked on the very prompt it answers. The pattern is
      // anchored, so ordinary prose that happens to carry a verdict is not one and falls through to
      // the session below.
      //
      // A verdict shape that resolved nothing is not consumed here. The pattern is a word and five
      // letters, which is also an ordinary English reply, so the message stays in play for the
      // readings below and is reported as an unknown request only once they have all declined it.
      //
      // A truncated message is never parsed as a verdict: the message the operator actually sent
      // was not one, and the pattern tolerates enough interior whitespace that a cut can land on
      // an exact match, which would approve a tool call on words the full text never said. The cut
      // text flows to the session as chat instead, announced below.
      //
      // A participant's message is never parsed as a verdict either: a verdict approves a tool
      // call, which is the operator's authority alone, so a participant's `y abcde` is words for
      // the session like any other and is neither resolved nor reported as naming nothing.
      //
      // Each reading here sees the typed text alone, and a message with none is offered to none of
      // them: a paste or a file is never an answer to a prompt. A message one of them consumes is
      // spent on that prompt, so its files are not fetched and the thread is told each was not
      // delivered.
      //
      // No nonce goes with it: this is a message composed now, in this thread, by an account this
      // broker acts for, so the ID it names is the ID the operator is looking at. The nonce is the
      // button path's control over a tap on a message of any age.
      const verdict = text === "" || truncated || !operator ? null : parseVerdict(text);
      if (verdict !== null && options.permissions.resolve(message.threadId, verdict, null)) {
        // Shown to the ring as the operator's line, so the page reads the verdict the thread read.
        // A thread no session holds has no lineage to show it under.
        if (record !== null) tapTalk(record, message.threadId, typed);
        await refuseConsumed(message.threadId, files);
        return;
      }

      // `voice on` and `voice off` from an operator in a session's thread are the voice module's
      // commands, consumed as a verdict is: the operator wrote them to the broker, not to the
      // session. The guards are the verdict's and the typed answer's: never a participant's line,
      // which is words for the session like any other; never a truncated message, which the
      // operator did not send as written; never a message with no typed text. `voice on` needs a
      // live session, since the voice is bound to it, and in a thread whose session has ended it
      // takes the text path below. `voice off` is the command whatever the session's state: a voice
      // joined from this thread outlives its session, and until the idle window closes it meters the
      // channel, so the operator must be able to end it from the thread that started it. Ahead of
      // the typed answer, so a held question is never answered with a command meant for the broker.
      const voice = options.voice;
      const command = voice === undefined || !operator || truncated ? null : voiceCommand(text);
      if (
        voice !== undefined &&
        command !== null &&
        record !== null &&
        (command === "off" || record.state !== "ended")
      ) {
        let reply: string | null = null;
        try {
          reply = await voice.command({
            threadId: message.threadId,
            sessionId: record.sessionId,
            senderId: message.senderId,
            command,
          });
        } catch (error) {
          log(`routing: the voice command in thread ${message.threadId} failed: ${String(error)}`);
        }
        if (reply !== null) await notice(message.threadId, reply);
        await refuseConsumed(message.threadId, files);
        return;
      }

      // `broker restart` from an operator is the broker's own command, consumed as a voice command
      // is and under the same guards: never a participant's line, never a truncated message, never
      // a message with no typed text. It is the command in any thread holding a session record,
      // live or ended, since the broker is the host's and not the session's. The thread is told the
      // outcome as a reply rather than a notice, on `announceCut`'s reasoning: a notice posted in the
      // last minute would floor it, and the operator would hear nothing of the restart they asked
      // for. An accepted restart begins only once the thread's posts have settled, whether each
      // posted or failed, because the restart closes the gateway they are written through. The
      // begin is not awaited: it settles only once the broker has stopped, and in a running broker
      // the exit that follows means it never settles at all.
      const restart = options.restart;
      if (
        restart !== undefined &&
        operator &&
        !truncated &&
        record !== null &&
        isBrokerRestart(text)
      ) {
        const answer = restart({ threadId: message.threadId, senderId: message.senderId });
        if (!answer.accepted) {
          log(`routing: refused the restart asked in thread ${message.threadId}: ${answer.reason}`);
        }
        await answerRestart(
          message.threadId,
          answer.accepted ? RESTARTING_NOTICE : restartRefusedNotice(answer.reason),
        );
        await refuseConsumed(message.threadId, files);
        if (answer.accepted) {
          answer
            .begin()
            .then(async (outcome) => {
              // The thread was told the broker is restarting, so a drop is told too.
              if (typeof outcome === "object") {
                await answerRestart(message.threadId, restartCancelledNotice(outcome.dropped));
              }
            })
            .catch((error: unknown) => {
              log(`routing: the restart asked in thread ${message.threadId} failed: ${String(error)}`);
            });
        }
        return;
      }

      // A message typed while this session's question is held is that question's answer, in the
      // operator's own words, for the whole ask. It is consumed here and not also delivered, for
      // the reason a verdict is: the session is parked inside the tool call this answers, so the
      // same text as steering would reach the model as a second, contextless copy of an answer it
      // is already being given.
      //
      // Ahead of the ended branch, because a held response is an HTTP socket the desk owns and
      // owes an answer whatever became of the relay pipe: a session whose relay dropped can still
      // be parked on a question, and telling the operator their answer was not delivered while the
      // desk would have taken it leaves that question to expire. Ahead of the rate ceiling for the
      // reason a verdict is exempt from it too: the ceiling bounds what a flood puts into a
      // session's context, and at most one message per hold is spent this way.
      //
      // A truncated message is never an answer, the rule the verdict pattern above follows: what
      // the operator sent was longer than what a cut leaves, and injecting the beginning of it
      // would answer the session's question with a sentence that stops mid-thought. The cut text
      // flows on as chat instead, announced, and the question stays held and answerable.
      //
      // Only an operator's message is an answer. A participant speaking while the session is parked
      // is delivered as chat below and leaves the question held for an operator to answer.
      //
      // A verdict shape that resolved no request reaches here and is submitted as the answer it
      // reads as. The trade this accepts: a genuine verdict whose request was lost, which a broker
      // restart between the prompt and the answer does, becomes the answer to whatever question the
      // session is holding. Deliberate, because the request that verdict named is already gone and
      // no reading of the message can approve anything, while the operator sees exactly what was
      // submitted in the thread message's own terminal edit.
      if (
        record !== null &&
        operator &&
        !truncated &&
        text !== "" &&
        options.questions.answerTyped(record.sessionId, text)
      ) {
        // Shown to the ring as the operator's line, as a typed page answer is, so the page reads
        // the answer the thread read.
        tapTalk(record, message.threadId, typed);
        await refuseConsumed(message.threadId, files);
        return;
      }

      // Nothing else could take it, so the operator is told their answer named no open request.
      // Ahead of the ended, rate, and delivery branches below: a verdict shape is never handed to a
      // session as chat, so it can never be one of their delivery failures either, and reporting it
      // as one would answer a message about permissions with a notice about steering.
      if (verdict !== null) {
        await options.permissions.reportUnknownVerdict(message.threadId, verdict);
        await refuseConsumed(message.threadId, files);
        return;
      }

      // A thread this broker does not own, or one whose session has been pruned. Silence is right:
      // the operator is talking in some other thread of their own.
      if (record === null) return;

      // The message hold, directly ahead of the ended branch, so every reading above keeps its
      // place. A live line to a lineage that holds lines waits for that lineage's hand-over to write
      // first, outside the thread's turn, which the hand-over takes, and never for its notices. An operator's line is then held where
      // the record carries a lineage, the thread is a Discord thread, and the record is ended, has no
      // pipe, or its lineage still holds a line, so an operator's new line never reaches the session
      // ahead of an older held one. Any other line, and one the hold file could not carry, takes
      // the path below, its notices included.
      const lineage = record.lineage;
      if (messageHold !== null && lineage !== null) {
        if (holdsLines(lineage)) await flushHolds(lineage);
        if (
          operator &&
          !isLocalConversationId(message.threadId) &&
          (record.state === "ended" || !options.relays.attached(record.processToken) || holdsLines(lineage))
        ) {
          const line = holdable(lineage, { surface: "discord", threadId: message.threadId, message: typed, files });
          if (line !== null) {
            await holdMessage(messageHold, record, lineage, message.threadId, line);
            return;
          }
          log(`routing: a line for lineage ${lineage} is not one the hold's file could carry, so it is not held`);
        }
      }

      if (record.state === "ended") {
        log(
          `routing: a message reached the ended session ${record.sessionId}, rejecting it in-thread`,
        );
        await notice(message.threadId, ENDED_NOTICE);
        return;
      }

      // Checked after the thread is resolved, so a flood into an unrelated thread cannot spend a
      // session's allowance, and before the pipe, so a flood cannot reach the model.
      if (!withinRate(record.sessionId)) {
        log(`routing: session ${record.sessionId} is over its inbound rate ceiling, dropping`);
        return;
      }

      const addressed = { mentionsBot: message.mentionsBot, repliesToBot: message.repliesToBot };
      const intake = options.attachments;

      // In the thread's turn: a message with files waits for its own intake, and every later
      // message in the thread waits for it, so the session reads the thread in Discord's order.
      // The pipe write is the last thing done inside the turn; what follows it is not.
      const { after } = await inTurn(message.threadId, async () => {
        let buffered = typed;
        let refusals: NoticeRefusal[] = [];
        if (intake !== undefined && files.length > 0) {
          ({ held: buffered, refusals } = await takeIn(intake, message, typed, record.sessionId));
        }
        // Every file refused and no words beside them: nothing reaches the session, and the
        // thread is told why.
        if (buffered.text === "" && (buffered.attachments?.length ?? 0) === 0) {
          return { after: announceRefusals(message.threadId, refusals) };
        }
        // Only an operator is told: a participant has no console to run the command at.
        const command = operator ? consoleCommand(text) : null;
        return { after: deliverTaken(record, message, buffered, addressed, refusals, command) };
      });
      await after;
    },

    react(reaction) {
      // The sender gate, as a message's author meets it: a reactor the roster does not name is
      // refused before anything else reads the reaction.
      const senderClass = options.gate.classOf(reaction.senderId);
      if (senderClass === null) {
        log(`routing: refused a reaction from ${reaction.senderId}, who is not the allowed sender`);
        return;
      }
      holdReaction(reaction, senderClass);
    },

    withdraw(reaction) {
      return withdrawHeld(reaction);
    },

    async deliverWeb(lineage, login, text, fileIds) {
      const { status } = await deliverTyped(lineage, text, fileIds, pageLine(login));
      return status;
    },

    async deliverSay(lineage, login, text, fileIds) {
      const { status } = await deliverTyped(lineage, text, fileIds, pageLine(login), true);
      return status;
    },

    async deliverDoor(lineage, name, text, fileIds = [], lineId) {
      // The caller's name for the writer, bounded as the gateway bounds a display name and whole
      // past an `@`. One the bound leaves nothing of reads as the door's own label.
      const person = boundedAuthor(name) || "portal";
      return deliverTyped(lineage, text, fileIds, {
        ...(lineId === undefined ? {} : { lineId }),
        name: person,
        author: doorAuthorLabel(person),
        senderId: `${DOOR_SENDER_PREFIX}${person}`,
        // The standing the host gives the door, and nothing a caller sends. This path parses no
        // verdict and answers no held question at either standing, and `deliverTyped` refuses a door
        // line that opens as a workers-board act at operator standing, as `doorBoardAct` reads it.
        senderClass: doorClass(),
        render: renderDoorLine,
        // At either standing: a door line never skips the response gate as a page's board act does.
        boardActs: false,
        surface: "door",
      });
    },

    async answerWeb(lineage, login, text) {
      return answerHeld(lineage, text, {
        name: webAuthorName(login),
        author: webAuthorLabel(login),
        senderId: `${WEB_SENDER_PREFIX}${login}`,
        senderClass: "operator",
        render: renderPageLine,
        surface: "web",
      });
    },

    async answerDoor(lineage, name, text, entryId) {
      // The class is decided here, where every door class is, so the rule holds whatever serves the
      // door's paths: a host that does not give the door operator standing answers no question.
      const senderClass = doorClass();
      if (senderClass !== "operator") return "refused";
      // Bounded as `deliverDoor` bounds the caller's name for the writer.
      const person = boundedAuthor(name) || "portal";
      return answerHeld(lineage, text, {
        name: person,
        author: doorAuthorLabel(person),
        senderId: `${DOOR_SENDER_PREFIX}${person}`,
        senderClass,
        render: renderDoorLine,
        surface: "door",
      }, entryId);
    },

    async settleDoor(lineage, name, verdict, nonce) {
      // Gated as `answerDoor` is: a host that does not give the door operator standing settles no
      // tool call through it, and the desk is never asked.
      const senderClass = doorClass();
      if (senderClass !== "operator") return "refused";
      const records = options.registry.list();
      const record = liveByLineage(records, lineage);
      if (record === null) return records.some((held) => held.lineage === lineage) ? "ended" : "no-session";
      const threadId = options.threadFor(record.sessionId);
      if (threadId === null) return "no-thread";

      const person = boundedAuthor(name) || "portal";
      let resolved = false;
      // In the thread's turn, so the verdict and its thread copy land in order against the thread's
      // own messages. No rate window is spent: the verdict goes to the desk, never to the session's
      // channel as a message. The desk is keyed by this thread and the request id and checks the
      // nonce, so a request another session holds, and one under another nonce, resolve nothing.
      const { after } = await inTurn(threadId, async () => {
        if (!options.permissions.resolve(threadId, verdict, nonce)) return { after: Promise.resolve() };
        resolved = true;
        // The words an operator types for the same verdict, so the thread and the ring read a door
        // verdict as they read a typed one.
        const words = `${verdict.behavior === "allow" ? "y" : "n"} ${verdict.requestId}`;
        await copyTaken(
          record,
          threadId,
          words,
          {
            name: person,
            author: doorAuthorLabel(person),
            senderId: `${DOOR_SENDER_PREFIX}${person}`,
            senderClass,
            render: renderDoorLine,
            surface: "door",
          },
          "verdict",
        );
        return { after: Promise.resolve() };
      });
      await after;
      return resolved ? "resolved" : "closed";
    },

    reconcile(sessions) {
      if (gate === null) return;
      for (const { threadId, sessionId } of gate.held()) {
        const hold = holdFor(sessions, threadId, sessionId);
        if (hold.record !== null) continue;
        const dropped = gate.clear(threadId);
        // The simulated buffer clears as the live one would, and that is all: nothing was
        // withheld from the thread, so there is no loss to log or to tell its readers of.
        if (simulated) continue;
        log(
          `routing: dropped ${String(dropped)} buffered messages held for session ${sessionId}, ` +
            `which no longer holds thread ${threadId}`,
        );
        // Fire and forget, on the registry's own mutation tick: the announcement never rejects by
        // construction, and this seam is synchronous.
        void announceDrop(threadId, dropped, hold.cause).catch((error: unknown) => {
          log(`routing: announcing a dropped buffer failed: ${String(error)}`);
        });
      }
    },

    close() {
      // No notice for these drops: the broker is shutting down, and a post from a process on its
      // way out is one it may not be there to finish. What was held is in the file, for the next
      // start to restore. A held reaction lives in memory alone and goes with the process.
      gate?.close();
      for (const holds of [sharedHolds, thumbsUpHolds]) {
        for (const open of holds.values()) if (open.timer !== null) clearHoldTimer(open.timer);
        holds.clear();
      }
      // The message hold's lines stay in its file for the next start, and nothing is posted for
      // them. Its owed notices live in memory alone and go with the process, counted in one log
      // line, since that line is then the only record that a thread was never told.
      holdClosed = true;
      if (holdTimer !== null) clearHoldTimer(holdTimer);
      holdTimer = null;
      const lostNotices = owedHeld.size + owed.length;
      if (lostNotices > 0) {
        const lostLines = owed.reduce((total, entry) => total + entry.count, 0);
        log(
          `routing: ${String(lostNotices)} owed hold notice(s) lost at shutdown, ` +
            `${String(owedHeld.size)} held and ${String(owed.length)} for ${String(lostLines)} dropped line(s)`,
        );
      }
      owedHeld.clear();
      owed.length = 0;
    },

    relayAttached(processToken) {
      if (gate !== null && !simulated) {
        const record = options.registry.current(processToken);
        if (record !== null) gate.deliverRestored(record.sessionId);
      }
      // Every attach, with the gate off, in shadow or live: the pipe may be the one a lineage's
      // held lines were waiting for. Not awaited, since the attach signal is synchronous. Each
      // lineage's hand-over logs its own failure, and anything else the call throws is logged here.
      if (messageHold !== null) {
        void flushHolds().catch((error: unknown) => {
          log(`routing: handing over held lines on an attach failed: ${String(error)}`);
        });
      }
    },

    armRestored() {
      // The lines restored into the hold when the router was built. A lineage whose oldest line is
      // more than the limit plus the restart window old is removed here, synchronously, so no relay
      // that attaches after the bind can be handed it, and its threads are told by the expiry's
      // notice, posted after and not awaited. Every other one's limit applies no earlier than the
      // restart window from now, and the poll checks them from here on.
      if (messageHold !== null && options.messageHold?.restore !== undefined) {
        const dropped = messageHold.release(now(), options.messageHold.restore.graceMs, holdMs);
        if (dropped.length > 0) {
          void tellDropped(dropped).catch((error: unknown) => {
            log(`routing: telling the threads of held lines dropped at the bind failed: ${String(error)}`);
          });
        }
      }
      armHoldTimer();
      if (gate === null || buffersFile === null || settings?.buffers === undefined) return;
      gate.armRestored(settings.buffers.graceMs);
    },

    noteReply(sessionId, text) {
      if (gate === null) return;
      const threadId = options.threadFor(sessionId);
      if (threadId === null) return;
      gate.noteReply(threadId, sessionId, text);
      // A local conversation has no gateway to echo the reply, so the reply stamps the last-post
      // clock itself. A Discord thread's clock is stamped by the gateway's echo alone.
      if (isLocalConversationId(threadId)) gate.notePost(threadId);
    },

    noteNoted(threadId, messageId) {
      if (gate === null) return;
      gate.noteNoted(threadId, messageId);
    },
  };
}
