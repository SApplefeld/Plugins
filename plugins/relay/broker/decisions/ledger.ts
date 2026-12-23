// The ask ledger reader: each roster persona's `asks` array, read out of the same store file the
// board's queue reader opens, bounded and typed for the decisions card.
//
// The file is read through the board's one capped, last-good-reading file read (`readHeldFile` in
// `broker/board/queues.ts`), so a store over `MAX_STORE_FILE_BYTES`, a torn write or a file that
// is briefly gone costs a pass nothing but the last good reading. A file refused for its own bytes,
// over that cap, not JSON, or JSON that is not an object, is also named as refused on the reading.
// Nothing but `asks` is read out of the file. Every string in it is written by a worker and reaches
// a trusted channel later, so each is cut here and escaped by whatever renders it.
//
// A reader holds each persona's last good reading between passes, so it is a factory like
// `createQueueReader` and not a bare function: a function called afresh could not keep one.
import path from "node:path";
import { readCappedFile } from "../capped-read.ts";
import { visible } from "../sanitize.ts";
import { STORE_FILE_NAME, freshHeld, readHeldFile, storeRefusal } from "../board/queues.ts";
import type { HeldFile, PlanStat, QueueReaderOptions, StoreRefusal } from "../board/queues.ts";
import type { RosterPersona } from "../board/roster.ts";

/** A string field is cut to this many code points. */
export const MAX_ASK_FIELD_LENGTH = 1_000;

/** An entry's decision brief is cut to this many code points: wide enough to hold whole a brief the
 * kit writes as at most three parts, each under 1,800 UTF-16 units, joined by blank lines, which
 * the field cap above would cut. */
export const MAX_ASK_BRIEF_LENGTH = 6_000;

/** Each list the reader returns holds at most this many entries. */
export const MAX_ASKS_PER_LIST = 64;

/** An entry closed longer ago than this is not recently closed. */
export const RECENTLY_CLOSED_MS = 24 * 60 * 60 * 1000;

/** An entry counts as filed in the window when it was opened no longer ago than this, and not
 * after the pass clock. */
export const ASK_COUNT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * One ask as the ledger writes it. `id` and `question` are the two a reading cannot do without, so
 * an entry lacking either is dropped. Every other field is null where the file carries none or
 * carries the wrong type. `status`, `opener` and `closedBy` are strings and not closed sets, so a
 * value a later plugin writes passes through verbatim. Timestamps are epoch milliseconds. `brief`
 * is the decision brief the kit drafts for the ask, several lines of text, null until drafted.
 */
export type AskEntry = {
  id: string;
  nodeId: string | null;
  planPath: string | null;
  entryTitle: string | null;
  /** The ask's own short title, as the asking session wrote it; null where the ask has none, a blank
   * title included. `entryTitle` names the goal entry the ask sits on, which several asks may share. */
  title: string | null;
  question: string;
  recommend: string | null;
  opener: string | null;
  blocking: boolean | null;
  openedAt: number | null;
  reraisedAt: number | null;
  status: string | null;
  closedAt: number | null;
  closedBy: string | null;
  answer: string | null;
  brief: string | null;
};

export type LedgerReading = {
  name: string;
  /** The 64 newest entries whose status is `open`, newest `openedAt` first. */
  open: readonly Readonly<AskEntry>[];
  /** The 64 newest entries closed within a day of the pass, newest `closedAt` first. */
  recentlyClosed: readonly Readonly<AskEntry>[];
  /** The pass clock minus the modification time of the file the reading came from, or null when no
   * good reading is currently held. */
  fileAge: number | null;
  /** False for a file with no `asks` array: a persona on a plugin that writes no ledger. */
  hasLedger: boolean;
  /** Entries opened within `ASK_COUNT_WINDOW_MS` before the pass clock, open and closed alike, counted
   * over the whole `asks` array and not over the bounded lists. Zero where there is no ledger. */
  filedInWindow: number;
  /** Those of `filedInWindow` whose status is `open`. */
  openInWindow: number;
  /**
   * Why this pass's read of the store refused the file's bytes: `oversized` for a file over
   * `MAX_STORE_FILE_BYTES` and `unparseable` for one whose JSON is not an object, each from the first
   * pass that finds it, and `unparseable` for one that is not JSON from the second consecutive pass
   * refused for its JSON, one that fails to parse it after one that failed to parse it or found its
   * JSON not an object, since a pass landing mid-save reads a cut file once. The first pass that
   * fails to parse carries the pass before's refusal, so an oversized store keeps its mark through a
   * save, and is null after a pass with none. Null as well on a pass that read the store, one with no
   * key for this persona included, and on a store that is absent or would not open this instant. Set
   * whether or not a reading is held, so a reader built a moment ago reports an oversized or
   * non-object store on its first pass and one that does not parse on its second, and `hasLedger`
   * and `fileAge` keep their own meaning beside it. Optional so a reading built by hand without it
   * reads as not refused.
   */
  refused?: StoreRefusal | null;
  /** True where this pass got nothing out of the store and hands back an earlier pass's reading: the
   * file is refused, cut mid-save, absent or would not open. Left out of any other reading. */
  stale?: true;
};

/** The seams the queue reader takes, narrowed to the three this reader uses, and its own stat. */
export type LedgerSeams = Pick<QueueReaderOptions, "log" | "now" | "readStore"> & {
  /** The one stat a pass makes per persona. Injected so a test can pin which store files are tried. */
  statStore?: (file: string) => PlanStat | null;
  /** What the reader's log lines open with, naming the surface that reads the ledger. Defaults to
   * the decisions card's label. */
  label?: string;
};

export type LedgerReader = {
  read: (personas: readonly RosterPersona[]) => readonly LedgerReading[];
};

/** What one parse of the store file holds for one persona, before the pass clock is applied. */
type Parsed = {
  /** Null when the persona's value carries no `asks` array. */
  asks: { open: readonly Readonly<AskEntry>[]; closed: readonly Readonly<AskEntry>[] } | null;
  /** Every deduped entry with an `openedAt`, unbounded, so the window counts can be taken against
   * each pass's clock without reading the file again. */
  stamps: readonly { openedAt: number; open: boolean }[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The first `limit` code points of a string, as written. A cut never lands inside a surrogate pair. */
export function cut(text: string, limit: number): string {
  // A code point takes at most two UTF-16 units, so this prefix holds at least `limit` of them and
  // the array stays small whatever the value's size.
  return [...text.slice(0, limit * 2)].slice(0, limit).join("");
}

/**
 * The `? Recommend:` segment of a worker's ask line, read the way the plugin's own matcher reads it
 * (`ASK_MARKER_LINE` in `./ask.ts`): in any case, with any whitespace between the question mark and
 * the word. The ledger's `question` holds the worker's line whole, mark aside, and `recommend` the
 * segment after it, so every reader that draws the two apart cuts here.
 */
export const RECOMMEND_SEGMENT = /\?\s*Recommend:/i;

/** The question alone: the worker's line cut at its recommendation segment with the question mark
 * kept, or whole where it carries none. The one cut the decisions card and the web views share. */
export function questionOf(question: string): string {
  const match = RECOMMEND_SEGMENT.exec(question);
  return match === null ? question : question.slice(0, match.index + 1);
}

/** A cut that shows itself: the text whole where it fits in `limit` code points, else its first
 * `limit - 1` and the ellipsis `fit` in `../sanitize.ts` writes, so a reader sees the line goes on. */
export function markedCut(text: string, limit: number): string {
  const kept = cut(text, limit + 1);
  return [...kept].length <= limit ? kept : `${cut(text, limit - 1)}…`;
}

function textField(value: unknown): string | null {
  return typeof value === "string" ? cut(value, MAX_ASK_FIELD_LENGTH) : null;
}

/** A field the operator reads as prose. Ids, paths and states keep the plain prefix, since a mark
 * added to one would change what it matches. */
function proseField(value: unknown): string | null {
  return typeof value === "string" ? markedCut(value, MAX_ASK_FIELD_LENGTH) : null;
}

/** A one-line title the operator reads as prose: `visible` drops the characters that draw as
 * nothing and folds the whitespace to single spaces, and what is left empty reads as null, so a
 * title of spaces or zero-width characters means none. The cut shows itself, as `proseField`'s. */
function titleField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = visible(value);
  return text === "" ? null : markedCut(text, MAX_ASK_FIELD_LENGTH);
}

function numberField(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function entryOf(value: unknown): Readonly<AskEntry> | null {
  if (!isRecord(value)) return null;
  const id = textField(value.id);
  const question = proseField(value.question);
  if (id === null || question === null) return null;
  return Object.freeze({
    id,
    nodeId: textField(value.nodeId),
    planPath: textField(value.planPath),
    entryTitle: textField(value.entryTitle),
    title: titleField(value.title),
    question,
    recommend: proseField(value.recommend),
    opener: textField(value.opener),
    blocking: typeof value.blocking === "boolean" ? value.blocking : null,
    openedAt: numberField(value.openedAt),
    reraisedAt: numberField(value.reraisedAt),
    status: textField(value.status),
    closedAt: numberField(value.closedAt),
    closedBy: textField(value.closedBy),
    answer: textField(value.answer),
    brief: typeof value.brief === "string" ? cut(value.brief, MAX_ASK_BRIEF_LENGTH) : null,
  });
}

/** Newest first by one timestamp, an entry with none after every entry with one. */
function newestFirst(
  entries: Readonly<AskEntry>[],
  stamp: (entry: AskEntry) => number | null,
): Readonly<AskEntry>[] {
  const key = (entry: AskEntry): number => stamp(entry) ?? Number.NEGATIVE_INFINITY;
  return entries.sort((left, right) => {
    const a = key(left);
    const b = key(right);
    return a === b ? 0 : a < b ? 1 : -1;
  });
}

/**
 * One persona's ask entries out of the whole store file, or null when the file is not a JSON object
 * at all.
 *
 * The first entry per `id` in file order is kept, across open and closed together, before the
 * split. The split into open and closed is made before either list is bounded, so a run of closed
 * entries never pushes an open one out. An entry whose status is not `open`, an unknown word
 * included, is on the closed side. A closed-side entry with no `closedAt` is dropped here, since it
 * can never be recently closed. Every entry with an `openedAt` is also noted for the window counts
 * before either list is bounded. Only the 64 newest closed by `closedAt` are held, which is safe
 * because the pass clock only moves forward: an entry outside the newest 64 now is outside them
 * on every later pass.
 */
function parseStore(value: unknown, persona: string): Parsed | null {
  if (!isRecord(value)) return null;
  const own = value[persona];
  if (!isRecord(own) || !Array.isArray(own.asks)) return { asks: null, stamps: [] };

  const seen = new Set<string>();
  const open: Readonly<AskEntry>[] = [];
  const closed: Readonly<AskEntry>[] = [];
  const stamps: { openedAt: number; open: boolean }[] = [];
  for (const raw of own.asks) {
    const entry = entryOf(raw);
    if (entry === null || seen.has(entry.id)) continue;
    seen.add(entry.id);
    if (entry.openedAt !== null) stamps.push({ openedAt: entry.openedAt, open: entry.status === "open" });
    if (entry.status === "open") open.push(entry);
    else if (entry.closedAt !== null) closed.push(entry);
  }
  return {
    asks: {
      open: newestFirst(open, (entry) => entry.openedAt).slice(0, MAX_ASKS_PER_LIST),
      closed: newestFirst(closed, (entry) => entry.closedAt).slice(0, MAX_ASKS_PER_LIST),
    },
    stamps,
  };
}

/**
 * A reader over a roster's ask ledgers, holding each persona's last good reading between passes.
 *
 * A pass makes one stat and one read per persona at most, of that persona's store file under its
 * `workdir`, and takes the persona's entries from under its own name inside that file. State is
 * filed per persona and rebuilt from the roster on every pass, so a persona that leaves the roster
 * loses its held reading.
 */
export function createLedgerReader(seams: LedgerSeams = {}): LedgerReader {
  const log = seams.log ?? ((): void => {});
  const now = seams.now ?? Date.now;
  const readFile = seams.readStore ?? readCappedFile;
  const label = seams.label ?? "decisions card: ask ledger";
  let slots = new Map<string, HeldFile<Parsed>>();

  return {
    read: (personas) => {
      const at = now();
      const next = new Map<string, HeldFile<Parsed>>();
      const readings: LedgerReading[] = [];

      for (const persona of personas) {
        const key = `${persona.name}\u0000${persona.workdir}`;
        const slot = slots.get(key) ?? freshHeld<Parsed>();
        const parsed = readHeldFile(
          path.join(persona.workdir, STORE_FILE_NAME),
          slot,
          label,
          (value) => parseStore(value, persona.name),
          now,
          log,
          readFile,
          seams.statStore,
        );
        next.set(key, slot);

        const asks = parsed?.asks ?? null;
        const recentlyClosed =
          asks === null
            ? []
            : asks.closed
                .filter((entry) => entry.closedAt !== null && at - entry.closedAt <= RECENTLY_CLOSED_MS)
                .slice(0, MAX_ASKS_PER_LIST);
        // A stamp ahead of the clock is left out rather than counted, since it would never age out.
        const inWindow = (parsed?.stamps ?? []).filter(
          (stamp) => at - stamp.openedAt >= 0 && at - stamp.openedAt <= ASK_COUNT_WINDOW_MS,
        );
        readings.push({
          name: persona.name,
          open: asks === null ? [] : [...asks.open],
          recentlyClosed,
          fileAge: slot.held === null ? null : at - slot.held.stat.mtimeMs,
          hasLedger: asks !== null,
          filedInWindow: inWindow.length,
          openInWindow: inWindow.filter((stamp) => stamp.open).length,
          refused: storeRefusal(slot),
          ...(slot.held !== null && slot.tickFailure !== null ? { stale: true as const } : {}),
        });
      }

      slots = next;
      return readings;
    },
  };
}
