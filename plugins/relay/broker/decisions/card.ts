// The `Fleet: Decisions` card: one line per persona whose store file the reader refused, then one
// count line per persona that filed an ask in the last seven days, then one line per open ask
// across every roster persona's ledger, oldest first, and the messages
// its thread carries for each ask, which draw the kit's decision brief where the entry carries one.
//
// Pure rendering: everything it draws arrives
// as an argument, the clock included, so the same readings compose the same bytes and the thread
// this card lives in is edited only when its text changes.
//
// Every string read from a ledger file is written by a worker and reaches a trusted channel here, so
// each takes `inertField`, the full escape for text a worker wrote, under the same expansion
// allowance. A brief's line keeps the kit's bold or small-text markers where the line carries them
// unescaped, and everything else on it takes `inertKitText` once: the kit's own escape class with
// `<` and `>` added, which leaves parentheses and a bare URL as the kit left them, so the line draws
// no wider than the kit counted it. A persona's name comes from the roster file and takes the full
// escape, as the board card gives it. The link is the one string here this module does not compose:
// `links` is the sightings module's `linkFor`, which checks every identifier it interpolates against
// `SNOWFLAKE`.
import {
  fit,
  heartbeat,
  inertField,
  inertKitText,
  MAX_CARD_LENGTH,
  MAX_MESSAGE_LENGTH,
  spacedRunEnds,
  span,
} from "../discord/render.ts";
import { MAX_ROSTER_PERSONA_NAME_LENGTH } from "../board/roster.ts";
import { visible } from "../sanitize.ts";
import { ASK_COUNT_WINDOW_MS, questionOf } from "./ledger.ts";
import type { AskEntry, LedgerReading } from "./ledger.ts";
import type { Unposted } from "./binding.ts";
import type { StoreRefusal } from "../board/queues.ts";

/**
 * Where an entry's ask was posted, resolved by the caller on every render: the sightings module's
 * `linkFor`, or null where the persona has no live session, its session no thread, or the guild is
 * not yet known.
 */
export type AskLink = (entry: Pick<AskEntry, "question">, persona: string) => string | null;

/**
 * Why an entry's ask record holds no message id, resolved by the caller on every
 * render from the ask records it holds: the reason the record carries, or null where the message
 * posted or no post has been tried yet.
 */
export type AskUnposted = (entry: Pick<AskEntry, "id">, persona: string) => Unposted | null;

/** The card's name where Discord draws a message's first line, inline beside the bot's own name,
 * and again at the largest heading Discord offers, for the two reasons the sibling cards' comments
 * give: that position reads as chrome, and a channel of cards needs a visible top edge. */
const PREVIEW = "🗳️ **Fleet: Decisions**";
const TITLE = "# 🗳️ Fleet: Decisions";

/** What a card with nothing open says, rather than being absent: an absent card and a fleet with
 * nothing outstanding look identical to a reader, and only one of them is good news. */
const EMPTY = "No open asks.";

const SEPARATOR = "·";
const BULLET = "-";
const SUB_BULLET = "  -";

/** The glyph an ask draws for what the worker is doing about it: stopped on it, or proceeding on
 * its own recommendation. An entry whose `blocking` the file left out draws as proceeding, since
 * the plugin writes the flag on every ask and only a stopped worker is worth the stronger mark. */
const BLOCKING_GLYPH = "⛔";
const PROCEEDING_GLYPH = "▶️";

/** What a persona on a plugin that writes no ledger draws, in place of its asks. */
export const NO_LEDGER = "no ledger";

/**
 * What a persona whose store file the reader refused draws beside its name, one mark for each class
 * of `StoreRefusal`: a file over the store cap, and one that does not parse or whose JSON is not an
 * object. Fixed broker text, so it takes no escape. The board card draws the same marks on the
 * persona's group label.
 */
export const STORE_OVERSIZED_MARK = "state file too large";
export const STORE_UNPARSEABLE_MARK = "state file damaged";

/** The mark for a refusal's class, the one mapping both cards draw it through. */
export function refusalMark(refused: StoreRefusal): string {
  return refused === "oversized" ? STORE_OVERSIZED_MARK : STORE_UNPARSEABLE_MARK;
}

/** What a proceeding ask's second sub-bullet opens with, ahead of the worker's recommendation. */
const PROCEEDING_ON = "proceeding on:";

/** What an ask's line carries when its record holds no message id. Each form says only what the
 * record proves: a refusal means nothing is in the thread, while a post with no readable id may
 * be there. Fixed broker text, so it takes no escape. */
const NOT_POSTED = "not posted";
const REFUSED_FOR_CONTENT = "refused for its content";
const NO_MESSAGE_ID = "no message id";
const REASON_NOT_RECORDED = "reason not recorded";

/** What the thread message's recommendation line opens with. */
const RECOMMENDATION = "recommendation:";

/** What a closed ask's message ends with, and what one whose outcome the ledger no longer shows,
 * closed longer ago than the reader's recently-closed window, says alone. */
const CLOSED = "closed";

/** The status a closed entry with none draws. */
const UNKNOWN_STATUS = "unknown";

/** Room for an entry's title on the card: the line a reader scans by, beside the persona's name. */
export const MAX_ENTRY_TITLE_LENGTH = 40;

/** Room for the question on the card's sub-bullet, once cut at its recommendation segment. */
export const MAX_QUESTION_LENGTH = 160;

/** Room for the recommendation a proceeding ask draws on the card. */
export const MAX_RECOMMEND_LENGTH = 80;

/**
 * Room for the question and the recommendation on a thread message, which carries the question
 * whole. The ledger holds each to 1,000 code points and the full escape can double a field, so the
 * two bounds are on the escaped text. They are the most each line takes, not what keeps the message
 * under `MAX_MESSAGE_LENGTH`: the heading, the link and the outcome line take their own room, and
 * `fitMessage` gives the question what is left after them, then the recommendation.
 */
const MAX_MESSAGE_QUESTION_LENGTH = 1_200;
export const MAX_MESSAGE_RECOMMEND_LENGTH = 240;

/**
 * A recommendation as an ask's thread message draws it, with that draw's markdown escapes taken
 * back out: whole where the message showed it whole, and the part the message kept, with its
 * ellipsis, where the message cut it. Every backslash the escape writes opens a pair with the
 * character it escapes, so each pair reads back as that character, and a backslash the cut left
 * without its character goes with the character.
 */
export function drawnRecommendation(recommend: string): string {
  return messageRecommendation(recommend).replace(/\\(.)/gsu, "$1");
}

/** A recommendation as an ask's thread message draws it: escaped, then held to its bound. */
function messageRecommendation(recommend: string): string {
  return inertField(recommend, MAX_MESSAGE_RECOMMEND_LENGTH);
}

/**
 * Room for one line of a decision brief on a thread message, a bound on the escaped text as the
 * question's is, and how many of a part's non-blank lines are drawn. The kit's renderer
 * (`plugins/personas/hooks/ask-brief.ts` in the Grimoire repository) caps each field in its own
 * units with `ASK_BRIEF_CAPS` and `ASK_BRIEF_RECOMMEND_MAX`, counting the escapes and each `<` and
 * `>` twice, and the brief escape draws a kit unit as one unit at most, since it escapes what the
 * kit escaped, less the list-marker escapes the unescape drops, and gives `<` and `>` the one
 * backslash the kit counted. So a kit line draws no wider than the kit measured it, and 810 is a
 * ceiling no kit line reaches: the widest is the If unanswered sentence, 170 units of fixed text
 * with a wait of up to six digits of minutes, then the worker's recommendation (120 units) and the
 * unanswered text (200 units), which is under 500. A brings or
 * costs line is cut by the kit before its escape, at 350 characters, and draws to at most 708. The
 * bound still holds a line a writer other than the kit wrote. Neither bound keeps a message under
 * `MAX_MESSAGE_LENGTH`: the joined lines of a part are then held to the room its message has.
 */
const MAX_MESSAGE_BRIEF_LINE_LENGTH = 810;
const MAX_MESSAGE_BRIEF_LINES = 24;

/** The most parts a brief draws as messages: the kit writes a framing part and at most two option
 * parts, and a part past this count is dropped. */
export const MAX_BRIEF_PARTS = 3;

/** What the line opening each part of the kit's brief begins with, bare, since the kit escapes every
 * asterisk in a worker's words. */
const BRIEF_PART_MARKER = "**Decision brief:";
/** The label line the kit opens each option part of a brief with. */
const BRIEF_OPTIONS_LABEL = "**Options**";

/** The widest `heartbeat` draws: "just now" and "999d ago" are both eight characters. */
const MAX_HEARTBEAT_LENGTH = 8;

/**
 * The widest an outcome line can be, reserved on every posted message so a close can append the
 * line and stay under the ceiling: the closing word, two separators with their spaces, a status
 * escaped at the entry title's width, and the age.
 */
const MAX_OUTCOME_LINE_LENGTH =
  CLOSED.length +
  2 * (SEPARATOR.length + 2) +
  MAX_ENTRY_TITLE_LENGTH * 2 +
  MAX_HEARTBEAT_LENGTH;

/**
 * The widest a posted ask message is, in UTF-16 units: the message ceiling less the outcome line
 * and the newline that joins it on, so the close that appends the line stays under the ceiling.
 * What the ask map's loader bounds a stored body at, since nothing wider was ever posted.
 */
export const MAX_ASK_BODY_LENGTH = MAX_MESSAGE_LENGTH - 1 - MAX_OUTCOME_LINE_LENGTH;

/** The oldest a closed ask's age draws as, which keeps the age inside `MAX_HEARTBEAT_LENGTH`: a
 * stamp is any finite number the file carries, and an absurd one would draw a longer day count. */
const MAX_CLOSED_AGE_MS = 999 * 86_400_000;

/** A ledger file older than this carries a marker on its first line: the persona writing it has
 * not touched its store in as long, so what the card draws for it may be behind. */
export const STALE_LEDGER_MS = 10 * 60 * 1000;

/**
 * How much longer than its input the live-markdown escape can make a field, as a multiple of the
 * input's length in code points, on `../board/card.ts`'s own reasoning: every character the escape
 * touches is ASCII and every astral one it leaves untouched, so a field already held to N code
 * points renders whole under N times this.
 */
const MAX_ESCAPE_EXPANSION = 2;

/** Whether an entry carries a decision brief that draws any message: a string with at least one
 * line left once escaped, so a brief the escape strips to nothing draws none. The one test of it,
 * gating `renderBriefMessages` and the thread's parts pass. */
export function hasBrief<T extends Pick<AskEntry, "brief">>(entry: T): entry is T & { brief: string } {
  return typeof entry.brief === "string" && briefLines(entry.brief) !== "";
}

/**
 * The kit's own escape layer: a backslash before one of the characters the kit's `escapeMarkdown`
 * escapes (`plugins/personas/hooks/ask-brief.ts` in the Grimoire repository). Those are the
 * backslash, the asterisk, the underscore, the tilde, the backtick, the pipe, the hash, the square
 * brackets, and the three of a line-opening list marker: the hyphen, the plus and the full stop of
 * `1.`. A backslash before any other character is not the kit's and is kept. The three list-marker
 * escapes are stripped anywhere on the line, though the kit writes them only at a field's opening,
 * so only a direct ledger writer's mid-line one draws without its backslash.
 */
const KIT_ESCAPE = /\\([\\*_~`|#[\]+.-])/gu;

/** Text with the kit's escape layer removed, so the brief escape after it puts each character behind
 * one backslash at most. */
function unescapeKit(text: string): string {
  return text.replace(KIT_ESCAPE, "$1");
}

/** The two markers of the line shapes the kit writes a brief's structure in. */
const BOLD = "**";
const SMALL = "-# ";

/**
 * One line of a decision brief as a message line. The line takes `spacedRunEnds` and then `visible`
 * first. A URL run then ends where the kit's does, and a planted invisible character cannot defeat
 * the shape read. The shape is read on that line before anything else, so only markers the kit
 * wrote bare qualify: the kit escapes every marker in a worker's words, which therefore never open
 * a shape. A line opening and closing with two asterisks around at least one character draws bold,
 * and one opening with a hyphen, a hash and a space draws as small text. Either keeps its markers;
 * what is between them loses the kit's escape layer and then takes the brief escape,
 * `inertKitText`, so each character the kit escaped draws behind one backslash, `<` and `>` draw
 * behind one, and a mention, a link, a heading or a fence inside the shape still draws as text.
 * Parentheses and a bare URL's own characters draw as the kit left them, bare, which is what keeps
 * the line no wider than the kit counted it. That is cut to the line's bound less the markers'
 * room. Every other line, and a shape with nothing left once escaped, loses the kit's escape layer
 * and takes the brief escape whole.
 */
function briefLine(raw: string): string {
  const line = visible(spacedRunEnds(raw));
  if (line.length > 2 * BOLD.length && line.startsWith(BOLD) && line.endsWith(BOLD)) {
    const inner = inertKitText(unescapeKit(line.slice(BOLD.length, -BOLD.length)));
    if (inner !== "") return `${BOLD}${fit(inner, MAX_MESSAGE_BRIEF_LINE_LENGTH - 2 * BOLD.length)}${BOLD}`;
  } else if (line.startsWith(SMALL)) {
    const rest = inertKitText(unescapeKit(line.slice(SMALL.length)));
    if (rest !== "") return `${SMALL}${fit(rest, MAX_MESSAGE_BRIEF_LINE_LENGTH - SMALL.length)}`;
  }
  return fit(inertKitText(unescapeKit(line)), MAX_MESSAGE_BRIEF_LINE_LENGTH);
}

/**
 * A decision brief as message lines: each of its lines drawn on its own by `briefLine`, since the
 * escape folds a text onto one line; a line left blank dropped; and the first
 * `MAX_MESSAGE_BRIEF_LINES` of the rest rejoined. Each line is trimmed and its runs of whitespace
 * folded to one space, so an indented line draws flush left. A line opening with a hyphen still
 * draws as a bullet, since the unescape drops the kit's backslash before it and the brief escape's
 * class does not put one back.
 */
function briefLines(brief: string): string {
  return brief
    .split("\n")
    .map(briefLine)
    .filter((line) => line !== "")
    .slice(0, MAX_MESSAGE_BRIEF_LINES)
    .join("\n");
}

/**
 * A brief's parts as raw text: a part runs from one line opening `**Decision brief:` to the next
 * such line, and the lines before the first such line are the first part's opening, so a brief with
 * none is one part. The marker is read on `visible(line)`, so an invisible character cannot hide or
 * forge a split. `briefLine` reads `visible(spacedRunEnds(raw))` instead. A tab reads as a space in
 * both, turned by `spacedRunEnds` in one and collapsed by `visible` in the other, so the two reads
 * differ only where an ASCII control from the vertical tab to the carriage return, or a byte order
 * mark, sits inside a bare marker, which the kit never writes. Nothing is escaped here: the split
 * reads the bare markers the kit wrote.
 */
function briefParts(brief: string): string[] {
  const parts: string[][] = [[]];
  let marked = false;
  for (const line of brief.split("\n")) {
    if (visible(line).startsWith(BRIEF_PART_MARKER)) {
      if (marked) parts.push([]);
      marked = true;
    }
    parts[parts.length - 1]?.push(line);
  }
  return parts.map((lines) => lines.join("\n"));
}

/**
 * A brief as the page draws it: each part's title line, read as `briefParts` reads it, is dropped,
 * with the `-# ask <id>` line under it and one blank line after those. A thread needs them to tell its
 * parts apart, and the page already names the ask. A later option part's `**Options**` label under
 * a dropped title goes too, so the options read as one list. Where a title line was dropped, blank lines left
 * at the start are dropped too, and null is returned where nothing but blank lines is left. A brief
 * with no title line is returned as it is.
 */
export function pageBrief(brief: string): string | null {
  const lines = brief.split("\n");
  const kept: string[] = [];
  let dropped = false;
  for (let at = 0; at < lines.length; at++) {
    if (!visible(lines[at] ?? "").startsWith(BRIEF_PART_MARKER)) {
      kept.push(lines[at] ?? "");
      continue;
    }
    dropped = true;
    if (visible(lines[at + 1] ?? "").startsWith("-# ask ")) at++;
    if ((lines[at + 1] ?? "x").trim() === "") at++;
    const label = (line: string): boolean => visible(line).trim() === BRIEF_OPTIONS_LABEL;
    if (label(lines[at + 1] ?? "") && kept.some(label)) at++;
  }
  if (!dropped) return brief;
  while (kept.length > 0 && (kept[0] ?? "").trim() === "") kept.shift();
  return kept.join("\n").trim() === "" ? null : kept.join("\n");
}

/**
 * The messages a brief draws as, one per part in order, each finished: escaped line by line by
 * `briefLines` and held with the ellipsis cut to its message's room. At most `MAX_BRIEF_PARTS` parts
 * are drawn and the rest dropped, and a part that draws to nothing is omitted. The last message
 * takes the closing line, so it is held to `MAX_ASK_BODY_LENGTH`; a message before it is never
 * edited and is held to `MAX_MESSAGE_LENGTH`. An entry with no brief draws none.
 */
export function renderBriefMessages(entry: Readonly<AskEntry>): string[] {
  if (!hasBrief(entry)) return [];
  const drawn = briefParts(entry.brief)
    .slice(0, MAX_BRIEF_PARTS)
    .map(briefLines)
    .filter((part) => part !== "");
  return drawn.map((part, index) => fit(part, index === drawn.length - 1 ? MAX_ASK_BODY_LENGTH : MAX_MESSAGE_LENGTH));
}

/** An untrusted field already bounded by its own producer: escaped and guarded, never re-cut. */
function field(value: string, cap: number): string {
  return inertField(value, cap * MAX_ESCAPE_EXPANSION);
}

/** An untrusted field this card holds to a cap of its own: cut, then escaped. */
function cutField(value: string, cap: number): string {
  return inertField(fit(value, cap), cap * MAX_ESCAPE_EXPANSION);
}

function glyphFor(entry: Readonly<AskEntry>): string {
  return entry.blocking === true ? BLOCKING_GLYPH : PROCEEDING_GLYPH;
}

/** The persona and the entry in bold, or the persona alone where the entry has no title. */
function heading(persona: string, entry: Readonly<AskEntry>): string {
  const name = field(persona, MAX_ROSTER_PERSONA_NAME_LENGTH);
  const title = entry.entryTitle === null ? "" : cutField(entry.entryTitle, MAX_ENTRY_TITLE_LENGTH);
  const named = title === "" ? name : `${name} ${SEPARATOR} ${title}`;
  return `${glyphFor(entry)} **${named}**`;
}

/** What a card that ran out of room ends with, naming how many refused-store lines, count lines,
 * asks and personas without a ledger it left out rather than cutting silently. */
function overflowTail(refused: number, counts: number, asks: number, personas: number): string {
  const parts: string[] = [];
  if (refused > 0) parts.push(`${String(refused)} refused state file${refused === 1 ? "" : "s"}`);
  if (counts > 0) parts.push(`${String(counts)} count line${counts === 1 ? "" : "s"}`);
  if (asks > 0) parts.push(`${String(asks)} ask${asks === 1 ? "" : "s"}`);
  if (personas > 0) parts.push(`${String(personas)} persona${personas === 1 ? "" : "s"} without a ledger`);
  return `(+${parts.join(" and ").replace(" ", " more ")} not shown)`;
}

/** The window every count line is drawn over, named in the line. */
const COUNT_WINDOW = `${String(ASK_COUNT_WINDOW_MS / 86_400_000)}d`;

/** One persona's count line: how many asks it filed in the window and how many of them are open. */
function countLine(ledger: LedgerReading): string {
  const filed = `${String(ledger.filedInWindow)} ask${ledger.filedInWindow === 1 ? "" : "s"} in ${COUNT_WINDOW}`;
  const open = ledger.openInWindow > 0 ? ` ${SEPARATOR} ${String(ledger.openInWindow)} open` : "";
  return `${BULLET} ${field(ledger.name, MAX_ROSTER_PERSONA_NAME_LENGTH)} ${SEPARATOR} ${filed}${open}`;
}

/** What a run of lines costs the card: each line's own text and the newline that joins it on. */
function spent(lines: readonly string[]): number {
  return lines.reduce((sum, line) => sum + 1 + line.length, 0);
}

/** One open ask with the persona it belongs to. */
export type OpenAsk = { persona: string; entry: Readonly<AskEntry> };

/** Every open ask across the readings, oldest opened first, an unstamped one after every stamped
 * one, and the readings' own order between equals. */
export function openAsks(ledgers: readonly LedgerReading[]): OpenAsk[] {
  const all: OpenAsk[] = [];
  for (const ledger of ledgers) {
    for (const entry of ledger.open) all.push({ persona: ledger.name, entry });
  }
  const key = (ask: OpenAsk): number => ask.entry.openedAt ?? Number.POSITIVE_INFINITY;
  return all.sort((left, right) => key(left) - key(right));
}

/** The marker for an ask whose record holds no message id, naming why where that is known. */
function unpostedMarker(unposted: Unposted): string {
  switch (unposted.reason) {
    case "refused":
      return `${NOT_POSTED}, ${REFUSED_FOR_CONTENT}`;
    case "no-id":
      return NO_MESSAGE_ID;
    case "unknown":
      return `${NO_MESSAGE_ID}, ${REASON_NOT_RECORDED}`;
  }
}

/**
 * One ask's lines: its heading, its age, a marker where its record holds no message id, its
 * link where one is known and, where this is the first line drawn for a persona whose ledger file is
 * stale, how old that file is; then a sub-bullet with the question, and for a proceeding ask a second
 * with what the worker is proceeding on. An ask whose message posted draws no marker, so its line is
 * the same bytes whatever the asks beside it carry.
 */
function askLines(
  ask: OpenAsk,
  link: string | null,
  unposted: Unposted | null,
  stale: number | null,
  now: number,
): string[] {
  const parts = [heading(ask.persona, ask.entry)];
  // Drawn from when the ask opened: the lines draw oldest
  // opened first, and the age beside each is what makes that order legible.
  if (ask.entry.openedAt !== null) parts.push(heartbeat(Math.max(now - ask.entry.openedAt, 0)));
  if (unposted !== null) parts.push(unpostedMarker(unposted));
  if (link !== null) parts.push(link);
  if (stale !== null) parts.push(`ledger ${span(stale)} old`);
  const lines = [
    `${BULLET} ${parts.join(` ${SEPARATOR} `)}`,
    `${SUB_BULLET} ${cutField(questionOf(ask.entry.question), MAX_QUESTION_LENGTH)}`,
  ];
  if (ask.entry.blocking !== true && ask.entry.recommend !== null && ask.entry.recommend !== "") {
    lines.push(`${SUB_BULLET} ${PROCEEDING_ON} ${cutField(ask.entry.recommend, MAX_RECOMMEND_LENGTH)}`);
  }
  return lines;
}

/** Whether a reading's file is old enough to carry the marker. */
function staleAge(ledger: LedgerReading): number | null {
  return ledger.fileAge !== null && ledger.fileAge > STALE_LEDGER_MS ? ledger.fileAge : null;
}

/**
 * The card's closing line: how old the information on it is.
 *
 * Anchored to the oldest stale ledger behind a line the card draws rather than to the clock, on the
 * board card's own discipline: this card is edited only when its text changes, and a footer carrying
 * a clock would rewrite even an empty card on every refresh. A card with an ask open is rewritten
 * as its line's age moves anyway. A card every ledger of which is fresh is as of
 * just now, and one drawing an ask off a ledger that has gone stale is as of that ledger, which is
 * what a reader cannot see from the lines. A stale ledger with no open ask draws no ask line, so it
 * ages nothing. Its count line, where it draws one, is left out of the footer too: that line changes
 * only when the persona files, an ask closes or an entry leaves the window, and the reader counts
 * the window against the clock on every pass, so a quiet ledger's counts are current.
 */
function footerLine(ledgers: readonly LedgerReading[]): string {
  const oldest = ledgers.reduce((age, ledger) => {
    const stale = staleAge(ledger);
    return stale === null || ledger.open.length === 0 ? age : Math.max(age, stale);
  }, 0);
  return `card as of ${heartbeat(oldest)}`;
}

/**
 * The whole card: a title heading, one line per persona whose store file the reader refused, in
 * roster order, then one count line per persona that filed an ask in the window, most filed first,
 * then one bullet per open ask oldest first across every persona, or the fixed empty line, then one
 * line per persona with no ledger and no refusal, then the footer, bounded to one message the way
 * every card here is. A refused persona's asks, where the reader still holds them, draw as any
 * other's, since the refused line already says they may be behind; one with no held reading draws
 * its refused line in place of the no-ledger line, which would read as a persona on an old plugin.
 * The refused lines draw first so a full card cuts asks before it cuts a refusal.
 *
 * Composed line by line against a running budget rather than assembled whole and cut, so a stop
 * names how many refused lines, count lines and asks it left out instead of dropping the last one
 * silently; the tail's room is reserved against every item, the last included, on the board card's
 * own reasoning: one rule with no branch to get wrong, at the price of at most one tail's width of
 * unused room on a full card. The fixed empty line and the footer are reserved before the first
 * refused line, so no item pushes either off the card.
 *
 * Nothing here reads a clock or anything else the arguments do not carry, so two renders of the
 * same readings compose the same bytes.
 */
export function renderDecisionsCard(
  ledgers: readonly LedgerReading[],
  links: AskLink,
  unposted: AskUnposted,
  now: number,
): string {
  const lines: string[] = [PREVIEW, TITLE];
  const asks = openAsks(ledgers);
  const refused = ledgers.flatMap((ledger) =>
    ledger.refused === undefined || ledger.refused === null
      ? []
      : [`${BULLET} ${field(ledger.name, MAX_ROSTER_PERSONA_NAME_LENGTH)} ${SEPARATOR} ${refusalMark(ledger.refused)}`],
  );
  const noLedger = ledgers
    .filter((ledger) => !ledger.hasLedger && (ledger.refused ?? null) === null)
    .map((ledger) => `${BULLET} ${field(ledger.name, MAX_ROSTER_PERSONA_NAME_LENGTH)} ${SEPARATOR} ${NO_LEDGER}`);
  const footer = footerLine(ledgers);
  const empty = asks.length === 0 ? [EMPTY] : [];
  const counts = ledgers
    .filter((ledger) => ledger.filedInWindow > 0)
    .sort((left, right) =>
      left.filedInWindow !== right.filedInWindow
        ? right.filedInWindow - left.filedInWindow
        : left.name < right.name
          ? -1
          : left.name > right.name
            ? 1
            : 0,
    )
    .map(countLine);

  // Every line under the heading is one item against one budget, the refused lines first, then the
  // count lines, then the asks and the no-ledger lines after them, each paid for together with the
  // tail that would name it and everything after it. The footer and the empty line are reserved
  // before the first item, so no item pushes either off the card. The empty line is drawn after the
  // count lines.
  let used = spent(lines) + spent(empty) + spent([footer]);
  let shownRefused = 0;
  let shownCounts = 0;
  let shownAsks = 0;
  let shownPersonas = 0;
  const tail = (): string =>
    overflowTail(
      refused.length - shownRefused,
      counts.length - shownCounts,
      asks.length - shownAsks,
      noLedger.length - shownPersonas,
    );
  const fits = (drawn: readonly string[]): boolean => used + spent(drawn) + spent([tail()]) <= MAX_CARD_LENGTH;
  const stop = (pending: readonly string[] = []): string => {
    lines.push(...pending, tail(), footer);
    return lines.join("\n");
  };

  for (const line of refused) {
    if (!fits([line])) return stop(empty);
    lines.push(line);
    used += spent([line]);
    shownRefused += 1;
  }
  for (const line of counts) {
    if (!fits([line])) return stop(empty);
    lines.push(line);
    used += spent([line]);
    shownCounts += 1;
  }
  lines.push(...empty);

  const marked = new Set<string>();
  for (const ask of asks) {
    const ledger = ledgers.find((held) => held.name === ask.persona);
    const stale = ledger !== undefined && !marked.has(ask.persona) ? staleAge(ledger) : null;
    const drawn = askLines(ask, links(ask.entry, ask.persona), unposted(ask.entry, ask.persona), stale, now);
    if (!fits(drawn)) return stop();
    marked.add(ask.persona);
    lines.push(...drawn);
    used += spent(drawn);
    shownAsks += 1;
  }
  for (const line of noLedger) {
    if (!fits([line])) return stop();
    lines.push(line);
    used += spent([line]);
    shownPersonas += 1;
  }
  lines.push(footer);
  return lines.join("\n");
}

/**
 * One thread message held to `MAX_MESSAGE_LENGTH` less the widest outcome line: the heading and the
 * link are kept whole, the recommendation takes its own bound, and the question takes what is left,
 * so a message whose every field is at its bound still ends with the link, and the close that later
 * appends the outcome line stays under the ceiling. The question gives up room first because it is
 * the one line the card already draws a cut of. An entry's brief never reaches this message: it is
 * drawn as messages of its own by `renderBriefMessages`.
 */
function fitMessage(persona: string, entry: Readonly<AskEntry>, link: string | null): string {
  const head = heading(persona, entry);
  const recommendation =
    entry.recommend === null || entry.recommend === ""
      ? null
      : `${RECOMMENDATION} ${messageRecommendation(entry.recommend)}`;
  const rest = [recommendation, link].filter((line): line is string => line !== null);
  // `spent` charges each line with the newline that joins it on, and a message of n lines carries
  // n - 1 of them, so the room left is the ceiling less every other line's cost, the question's own
  // newline paid out of that count. The outcome line is charged as if present, newline included.
  const room = MAX_ASK_BODY_LENGTH - spent([head, ...rest]);
  const question = inertField(questionOf(entry.question), Math.min(MAX_MESSAGE_QUESTION_LENGTH, room));
  return [head, question, ...rest].join("\n");
}

/**
 * The message the card's thread carries for one ask: the heading the card draws, the question whole
 * but for its recommendation segment, the recommendation where the worker gave one, and the link to
 * where it was asked where one is known. It draws the same bytes whether or not the entry carries a
 * decision brief, which `renderBriefMessages` draws as messages after it.
 */
export function renderAskMessage(
  persona: string,
  entry: Readonly<AskEntry>,
  link: string | null,
): string {
  return fitMessage(persona, entry, link);
}

/**
 * What the message a close edits is edited to once the ledger shows the ask closed: the body that
 * message holds, which is the ask's message or, once the brief's parts are posted, the last part's
 * message, then one line with the outcome, the entry's status and how
 * long ago it closed. An ask whose outcome the ledger no longer shows, closed longer ago than the
 * reader's recently-closed window, keeps the same body and gains the closing word alone, with no
 * status it cannot know. The body was posted with the outcome line's room reserved, so the edit
 * stays under the ceiling.
 */
export function renderClosedMessage(body: string, entry: Readonly<AskEntry> | null, now: number): string {
  if (entry === null) return `${body}\n${CLOSED}`;
  const status =
    entry.status === null || entry.status === "" ? UNKNOWN_STATUS : field(entry.status, MAX_ENTRY_TITLE_LENGTH);
  const age = heartbeat(
    entry.closedAt === null ? 0 : Math.min(Math.max(now - entry.closedAt, 0), MAX_CLOSED_AGE_MS),
  );
  return `${body}\n${CLOSED} ${SEPARATOR} ${status} ${SEPARATOR} ${age}`;
}
