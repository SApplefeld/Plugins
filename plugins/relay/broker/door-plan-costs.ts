// The reader of the kit's plan costs file, `~/.claude/kit-plan-costs.json`: what each plan has cost
// so far, as the kit prices it from its memory database and writes it on a timer. The door's plan
// reading joins the map this module gives to its rows by plan name. The kit writes the file by a
// temporary file and a rename, and this broker only ever reads it: nothing here writes, renames or
// deletes anything on disk.
//
// The file is another program's contract, so every check on it sits here in one place. The whole
// file is refused for a wrong `version`, a `written` that names no time, a time before 1970 or a
// time more than five minutes after this reader's clock, a `plans` that is not an array, a text
// that is not JSON, or a size over `MAX_PLAN_COSTS_BYTES`. One entry that fails its own checks is
// skipped and its neighbors kept. The reading's values are numbers and one boolean. Its map keys
// are the file's plan names, lowercased and checked against `PLAN_NAME`, and serve only to match a
// row: the caller, the door's plan reading, takes a row's `plan` from the queue and must never send
// a key. No other string from the file is kept.
//
// An absent file is the normal state of a host with no memory database, so it gives null and logs
// nothing. Every other failure logs one static line that carries no path, plan name or figure, and
// logs again only once a read has parsed a reading or found the file absent.
import { statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readCappedFile } from "./capped-read.ts";
import type { CappedRead } from "./capped-read.ts";

/** The largest costs file this reader opens, a bound of its own on the memory one read may take.
 * A larger file gives no reading. */
export const MAX_PLAN_COSTS_BYTES = 1_048_576;

/** The most entries the reader looks at, the first in file order, kept or skipped. The rest are
 * ignored, so a file of tiny bad entries costs a bounded walk. */
export const MAX_PLAN_COSTS_ENTRIES = 2_000;

/** How far after this reader's clock a file's `written` may stand before the file is refused as a
 * clock fault. A few minutes of drift between the kit's clock and the broker's is not a fault. */
const MAX_PLAN_COSTS_FUTURE_MS = 5 * 60 * 1000;

/** The one line this module logs. It names no path, plan or figure. */
const UNUSABLE_LINE = "local door: the plan costs file could not be used";

/** The plan name an entry must carry to be kept: the plan document's file name without `.md`. */
const PLAN_NAME = /^[A-Za-z0-9._-]{1,200}$/;

/** The most `dollars` an entry may carry. A figure past it is not a plan's spend. */
const MAX_PLAN_DOLLARS = 1_000_000;

/**
 * A plan's figures: the three values the reader keeps for one entry, and nothing else from it.
 *
 * `dollars` is the plan's spend at the vendor's list prices, rounded to the cent by the kit, or null
 * where no turn of the plan ran on a priced model. `turns` is the count of metered turns. `partial`
 * is true where the entry's `unpricedTokens` or `noCountTurns` is above 0, so `dollars` leaves
 * something out and is a floor.
 */
export type PlanFigures = {
  readonly dollars: number | null;
  readonly turns: number;
  readonly partial: boolean;
};

/**
 * One reading of the costs file. `asOf` is the file's `written`, in milliseconds since 1970-01-01
 * UTC. `plans` maps each kept plan's name, lowercased, to its figures; where two kept entries give
 * one lowercased name, the first in file order stands.
 */
export type PlanCostsReading = {
  readonly asOf: number;
  readonly plans: ReadonlyMap<string, PlanFigures>;
};

export type PlanCostsReaderOptions = {
  /** The costs file's path, `defaultPlanCostsPath()` in the running broker. */
  path: string;
  /** The clock a `written` is checked against. Defaults to `Date.now`. */
  now?: () => number;
  /** Where the one unusable-file line goes. Defaults to a function that does nothing. */
  log?: (line: string) => void;
  /** A test seam for the one read this module performs, so a test can make it fail for a reason
   * other than absence. Defaults to the shared capped read in `broker/capped-read.ts`. */
  readFile?: (file: string, maxBytes: number) => CappedRead;
};

export type PlanCostsReader = {
  /** The current reading, or null where the file is absent or unusable. Nothing the file holds or
   * any failure to read it makes this throw. */
  read: () => PlanCostsReading | null;
};

/**
 * Where the costs file lives: `~/.claude/kit-plan-costs.json`. Resolved the way `defaultEventsPath`
 * in `broker/board/events.ts` resolves the events file, with `env` a parameter so a test never reads
 * the operator's real home. No setting overrides it.
 */
export function defaultPlanCostsPath(env: NodeJS.ProcessEnv = process.env): string {
  // A blank `USERPROFILE` is treated as absent: taking it would build a relative path, which
  // resolves against whatever directory the broker was launched from rather than against a home
  // directory.
  const profile = env.USERPROFILE;
  const home = profile !== undefined && profile.trim() !== "" ? profile : os.homedir();
  return path.join(home, ".claude", "kit-plan-costs.json");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A count the kit writes: a finite number of 0 or more. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * Whether a thrown stat names a file that is not there. ENOTDIR counts too: a path whose folder is a
 * file holds no costs file either, and no retry or person's look would find one there.
 */
function isAbsent(error: unknown): boolean {
  return isRecord(error) && (error["code"] === "ENOENT" || error["code"] === "ENOTDIR");
}

/** One entry's lowercased name and figures, or null where the entry fails any of its checks. */
function entryOf(value: unknown): { key: string; figures: PlanFigures } | null {
  if (!isRecord(value)) return null;
  const plan = value["plan"];
  const dollars = value["dollars"];
  const turns = value["turns"];
  const unpriced = value["unpricedTokens"];
  const noCount = value["noCountTurns"];
  if (typeof plan !== "string" || !PLAN_NAME.test(plan)) return null;
  if (dollars !== null && !(isCount(dollars) && dollars <= MAX_PLAN_DOLLARS)) return null;
  if (typeof turns !== "number" || !Number.isSafeInteger(turns) || turns < 0) return null;
  if (!isCount(unpriced) || !isCount(noCount)) return null;
  return {
    key: plan.toLowerCase(),
    figures: { dollars, turns, partial: unpriced > 0 || noCount > 0 },
  };
}

/** The file's text as a reading, or null where the text fails any of the file's checks. */
function parseReading(text: string, now: number): PlanCostsReading | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(value) || value["version"] !== 1) return null;
  const written = value["written"];
  if (typeof written !== "string") return null;
  const asOf = Date.parse(written);
  if (!Number.isFinite(asOf) || asOf < 0 || asOf > now + MAX_PLAN_COSTS_FUTURE_MS) return null;
  const entries = value["plans"];
  if (!Array.isArray(entries)) return null;

  const plans = new Map<string, PlanFigures>();
  const looked = Math.min(entries.length, MAX_PLAN_COSTS_ENTRIES);
  for (let index = 0; index < looked; index += 1) {
    const kept = entryOf(entries[index]);
    if (kept !== null && !plans.has(kept.key)) plans.set(kept.key, kept.figures);
  }
  return { asOf, plans };
}

/**
 * A reader of the costs file at `options.path`. `read()` is synchronous, since the door's plan
 * reading that calls it is, and nothing the file holds or any failure to read it makes it throw.
 *
 * The reader keeps the last reading it gave and the size and modification time of the file that
 * reading was parsed from. Where both are unchanged it returns that reading without opening the
 * file. Only a reading is held this way: an unusable file is read again at each call, so a file
 * whose `written` stood a few minutes ahead becomes usable once the clock passes it. The size and
 * time are taken before the read, so a file the kit replaced between the two is parsed again at the
 * next call rather than held under the older file's stat.
 *
 * - An absent file gives null, logs nothing and drops the last reading, whether the stat finds it
 *   absent or a read that fails is followed by a stat that does.
 * - A stat or read that fails for any other reason returns the last reading, or null where there is
 *   none. A rename by the kit's writer while the broker opens the file can fail this way on Windows,
 *   and the figures should not vanish for one such call.
 * - An oversize file, a text that is not JSON and a file that fails the file's checks give null and
 *   drop the last reading, since the file on disk is the kit's latest word and it is unusable.
 *
 * A failed read and an unusable file each log the one line, and the line is logged again only after
 * a read has parsed a reading or found the file absent. A failed read that returns the last reading
 * re-arms nothing.
 */
export function createPlanCostsReader(options: PlanCostsReaderOptions): PlanCostsReader {
  const file = options.path;
  const now = options.now ?? Date.now;
  const log = options.log ?? ((): void => {});
  const readFile = options.readFile ?? readCappedFile;

  let last: PlanCostsReading | null = null;
  let held: { size: number; mtimeMs: number } | null = null;
  let armed = true;

  const say = (): void => {
    if (!armed) return;
    armed = false;
    log(UNUSABLE_LINE);
  };
  const failed = (): PlanCostsReading | null => {
    say();
    return last;
  };
  const unusable = (): null => {
    last = null;
    held = null;
    say();
    return null;
  };
  const absent = (): null => {
    last = null;
    held = null;
    armed = true;
    return null;
  };
  /** Whether a stat taken now finds the file absent. Any other stat outcome is not an absence. */
  const goneNow = (): boolean => {
    try {
      statSync(file);
      return false;
    } catch (error) {
      return isAbsent(error);
    }
  };

  const read = (): PlanCostsReading | null => {
    let size: number;
    let mtimeMs: number;
    try {
      const stat = statSync(file);
      size = stat.size;
      mtimeMs = stat.mtimeMs;
    } catch (error) {
      return isAbsent(error) ? absent() : failed();
    }

    // The held reading is keyed on size and modification time alone. That holds because the kit
    // replaces the file by a rename, which gives the path a new modification time.
    if (last !== null && held !== null && held.size === size && held.mtimeMs === mtimeMs) return last;
    if (size > MAX_PLAN_COSTS_BYTES) return unusable();

    // The capped read refuses a file that grew past the bound after the stat. It reports every
    // other failure as "unreadable", without the error that would carry the path, so a second stat
    // tells a file deleted after the first one, an absence, from a read that failed.
    const got = readFile(file, MAX_PLAN_COSTS_BYTES);
    if ("failed" in got) {
      if (got.failed === "oversized") return unusable();
      return goneNow() ? absent() : failed();
    }

    const reading = parseReading(got.text, now());
    if (reading === null) return unusable();
    last = reading;
    held = { size, mtimeMs };
    armed = true;
    return reading;
  };

  return { read };
}
