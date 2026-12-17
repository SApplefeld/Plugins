// The proven-done reader: what the kit's manager last said about itself and its record, taken from
// the manager's own files and from nothing else.
//
// The files are the kit's, under `.claude/proven-done` in the home folder of the account the broker
// runs as, beside the harness's credentials. This module takes a fixed list of fields by allowlist
// and never re-serializes any part of a file. From `heartbeat.json`: `ts`, `state`, `record`,
// `waiting`, and the length of `problems`. From `stop.json`: that it exists; it is never opened.
// From a line of a monthly `record-YYYY-MM.jsonl` file: `ts`, `type`, `id`, `outcome`, `method`,
// and the first seven characters of `commit`.
//
// The fields never taken, and why: a line's `detail` is free text that may hold a secret. A
// problem's text is written from file and repository errors and can hold a path with the account's
// name, so only the count of `problems` is taken. `prev`, `hash` and `seq` serve the record's chain
// alone, which the broker does not verify. The heartbeat's `pid` names a process and its `running`
// names a request file, and the card draws neither. A line's `check` repeats the last part of a check
// line's `id`. `v` is 1 on every line.
//
// No function here throws, whatever the folder holds. Nothing read here is logged: a parse error
// embeds an excerpt of its own source, so it is discarded unread, as is every file error, whose text
// carries the path.
import { closeSync, existsSync, fstatSync, openSync, readSync, readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readCappedFile } from "../capped-read.ts";
import { UNREADABLE } from "./pass.ts";

/** Ceiling on the heartbeat. The kit writes a few hundred bytes, so a file past this is not its own. */
export const MAX_HEARTBEAT_BYTES = 65_536;

/**
 * How much of a record file's end is read. A line runs to about 700 bytes, so the tail holds more
 * than 150 lines, many times the ten the card shows. A month's file grows without a bound this
 * repository sets, which is why the file is never read whole.
 */
export const RECORD_TAIL_BYTES = 131_072;

/** How many record lines the reading carries. */
const LINES_SHOWN = 10;

/** The most `problems` the kit writes; a longer list reads as this many. */
const MAX_PROBLEMS = 10;

/** The most requests `waiting` may count before the value is taken as off its form. */
const MAX_WAITING = 1_000_000;

/** An instant in the kit's one form, UTC with milliseconds, so `Date.parse` never reads local time. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

/** A record file's name, one for each UTC month; sorting the names sorts the months. */
const RECORD_FILE = /^record-\d{4}-\d{2}\.jsonl$/;

/** A line's `id`: 1 to 160 characters, the length held separately. */
const LINE_ID = /^[A-Za-z0-9][A-Za-z0-9._/#-]*$/;
const MAX_ID_CHARS = 160;

/** A line's `commit` in full: 40 lower-case hexadecimal characters. The empty string is also on form. */
const COMMIT = /^[0-9a-f]{40}$/;

/** The characters of `commit` the reading keeps. */
const SHORT_COMMIT_CHARS = 7;

/** The heartbeat's states. Any other text reads as `unknown`. */
const BEAT_STATES = ["starting", "preparing", "checking", "idle"] as const;

/** The record health texts the card names. Any other value reads as `trouble`. */
const RECORD_HEALTHS = ["ok", "unreadable", "damaged"] as const;

/** Each record line type and the outcomes it has. */
const OUTCOMES: ReadonlyMap<string, readonly string[]> = new Map([
  ["check", ["pass", "fail", "broken"]],
  ["pull-request", ["merged", "closed"]],
  ["plan", ["landed", "abandoned"]],
  ["goal-entry", ["complete", "abandoned"]],
  ["ask", ["answered", "withdrawn"]],
  ["wait", ["timed-out"]],
]);

/** How a line's outcome was established. */
const METHODS: readonly string[] = ["script", "judge", "host", "store", "clock"];

/** The line feed that ends every record line. */
const LINE_FEED = 0x0a;

export type BeatState = (typeof BEAT_STATES)[number] | "unknown";
export type RecordHealth = (typeof RECORD_HEALTHS)[number] | "trouble";

/** The heartbeat's fields as the reading keeps them. `at` is epoch milliseconds. */
export type ProvenBeat = {
  at: number;
  state: BeatState;
  record: RecordHealth;
  waiting: number | null;
  problems: number;
};

/** One kept record line. `at` is epoch milliseconds; `commit` is seven characters or empty. */
export type ProvenLine = {
  at: number;
  type: string;
  id: string;
  outcome: string;
  method: string;
  commit: string;
};

/** The folder's reading: absent, or the heartbeat, the stop file, the newest lines and the count dropped. */
export type ProvenReading =
  | { present: false }
  | { present: true; beat: ProvenBeat | null; stop: boolean; lines: ProvenLine[]; dropped: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Epoch milliseconds from an instant on the kit's form, or null. */
function instantOf(value: unknown): number | null {
  if (typeof value !== "string" || !INSTANT.test(value)) return null;
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : null;
}

function oneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

/**
 * The manager's folder: `.claude/proven-done` under the home folder, or null where no home resolves.
 *
 * The home folder is `USERPROFILE` where it is set and not blank, else `os.homedir()`, the rule
 * `defaultEventsPath` in `broker/board/events.ts` uses. A blank `USERPROFILE` is treated as absent,
 * since taking it would build a relative path. On Windows `os.homedir()` throws where `USERPROFILE`
 * is the empty string, so that throw, a blank result and a relative one each give null. `homedir`
 * defaults to `os.homedir` and is injected so a test can reach that throw, which a passed `env` cannot.
 */
export function provenDirOf(
  env: NodeJS.ProcessEnv = process.env,
  homedir: () => string = os.homedir,
): string | null {
  try {
    const profile = env.USERPROFILE;
    const home = profile !== undefined && profile.trim() !== "" ? profile : homedir();
    if (home.trim() === "" || !path.isAbsolute(home)) return null;
    return path.join(home, ".claude", "proven-done");
  } catch {
    return null;
  }
}

/** The heartbeat in `dir`, or null where it cannot be read, is not one JSON object, or its `ts` is off form. */
function readBeat(dir: string): ProvenBeat | null {
  try {
    const capped = readCappedFile(path.join(dir, "heartbeat.json"), MAX_HEARTBEAT_BYTES);
    if ("failed" in capped) return null;
    const beat: unknown = JSON.parse(capped.text.replace(/^\uFEFF/, ""));
    if (!isRecord(beat)) return null;
    const at = instantOf(beat["ts"]);
    if (at === null) return null;
    const state = beat["state"];
    const record = beat["record"];
    const waiting = beat["waiting"];
    const problems = beat["problems"];
    return {
      at,
      state: oneOf(BEAT_STATES, state) ? state : "unknown",
      record: oneOf(RECORD_HEALTHS, record) ? record : "trouble",
      waiting:
        typeof waiting === "number" && Number.isInteger(waiting) && waiting >= 0 && waiting <= MAX_WAITING
          ? waiting
          : null,
      problems: Array.isArray(problems) ? Math.min(problems.length, MAX_PROBLEMS) : 0,
    };
  } catch {
    return null;
  }
}

/**
 * The last `RECORD_TAIL_BYTES` of `file`, read-only, and whether the read began past the file's
 * start; null where the file cannot be opened or read. The shared capped read does not serve here:
 * it refuses a file over its cap whole, and this read wants the end of such a file. The size is
 * taken from the open handle, so it is the size of the file being read. The read repeats until the
 * span fills or a read returns nothing, since one read may return fewer bytes than asked for.
 */
function readTail(file: string): { bytes: Buffer; cut: boolean } | null {
  let handle: number;
  try {
    handle = openSync(file, "r");
  } catch {
    return null;
  }
  try {
    const size = fstatSync(handle).size;
    const start = Math.max(0, size - RECORD_TAIL_BYTES);
    const buffer = Buffer.alloc(size - start);
    let filled = 0;
    while (filled < buffer.length) {
      const got = readSync(handle, buffer, filled, buffer.length - filled, start + filled);
      if (got === 0) break;
      filled += got;
    }
    return { bytes: buffer.subarray(0, filled), cut: start > 0 };
  } catch {
    return null;
  } finally {
    try {
      closeSync(handle);
    } catch {
      // A handle that will not close leaves the bytes in hand good; there is nothing left to do here.
    }
  }
}

/**
 * The whole lines of a tail, in file order, each without its line feed. Where the read began past the
 * file's start, the text before the first line feed is part of a line and is dropped. A last line with
 * no line feed may still be being written, so it is dropped too. The cut is made on bytes, before the
 * decode, so a character split by the tail's start is never decoded.
 */
function wholeLines(tail: { bytes: Buffer; cut: boolean }): string[] {
  const from = tail.cut ? tail.bytes.indexOf(LINE_FEED) + 1 : 0;
  if (tail.cut && from === 0) return [];
  const end = tail.bytes.lastIndexOf(LINE_FEED);
  if (end < from) return [];
  return tail.bytes.toString("utf8", from, end).split("\n");
}

/** One record line as the reading keeps it, or null where it is not well formed. */
function lineOf(text: string): ProvenLine | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const at = instantOf(parsed["ts"]);
  const type = parsed["type"];
  const id = parsed["id"];
  const outcome = parsed["outcome"];
  const method = parsed["method"];
  const commit = parsed["commit"];
  if (at === null || typeof type !== "string" || typeof outcome !== "string") return null;
  if (!(OUTCOMES.get(type) ?? []).includes(outcome)) return null;
  if (typeof id !== "string" || id.length > MAX_ID_CHARS || !LINE_ID.test(id)) return null;
  if (typeof method !== "string" || !METHODS.includes(method)) return null;
  if (typeof commit !== "string" || (commit !== "" && !COMMIT.test(commit))) return null;
  return { at, type, id, outcome, method, commit: commit.slice(0, SHORT_COMMIT_CHARS) };
}

/** One record file's kept lines, newest first, and how many whole lines it held that were not well formed. */
function readRecordFile(file: string): { kept: ProvenLine[]; dropped: number } {
  const tail = readTail(file);
  if (tail === null) return { kept: [], dropped: 0 };
  const kept: ProvenLine[] = [];
  let dropped = 0;
  for (const text of wholeLines(tail)) {
    const line = lineOf(text);
    if (line === null) dropped += 1;
    else kept.push(line);
  }
  return { kept: kept.reverse(), dropped };
}

/**
 * The newest ten well-formed lines across the newest record file and, where it gave fewer than ten,
 * the one file before it. No third file is read.
 */
function readLines(dir: string, names: string[]): { lines: ProvenLine[]; dropped: number } {
  const months = names.filter((name) => RECORD_FILE.test(name)).sort();
  const lines: ProvenLine[] = [];
  let dropped = 0;
  for (const name of months.slice(-2).reverse()) {
    const file = readRecordFile(path.join(dir, name));
    lines.push(...file.kept);
    dropped += file.dropped;
    if (lines.length >= LINES_SHOWN) break;
  }
  return { lines: lines.slice(0, LINES_SHOWN), dropped };
}

/** True for an error that says the path is not there, rather than that it could not be tested. */
function isAbsence(err: unknown): boolean {
  return isRecord(err) && (err["code"] === "ENOENT" || err["code"] === "ENOTDIR");
}

/**
 * The manager's folder at `dir`, read. A null `dir`, or one that does not exist, reads as absent. A
 * `dir` that exists and is not a folder, cannot be listed, or whose test fails for any reason but
 * absence, is `UNREADABLE`. A heartbeat or record file that cannot be read is no failure of the
 * folder: the reading carries what the rest gave.
 */
export function readProven(dir: string | null): ProvenReading | typeof UNREADABLE {
  if (dir === null) return { present: false };
  try {
    try {
      if (!statSync(dir).isDirectory()) return UNREADABLE;
    } catch (err) {
      return isAbsence(err) ? { present: false } : UNREADABLE;
    }
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch {
      return UNREADABLE;
    }
    const { lines, dropped } = readLines(dir, names);
    return {
      present: true,
      beat: readBeat(dir),
      stop: existsSync(path.join(dir, "stop.json")),
      lines,
      dropped,
    };
  } catch {
    return UNREADABLE;
  }
}
