// The persona queue reader: what each worker persona on this machine has queued, taken from the
// persona plugin's own store and heartbeat under that worker's working folder, plus the plan
// document each queue entry names.
//
// The store is written whole, with no rename and no lock, so a read can land mid-write. A store or
// heartbeat that fails to read or fails to parse keeps whatever the last good tick returned rather
// than going blank, and the instant that hold began rides out beside the reading so the card can say
// the group is stale. Both files are held on modification time and size as well, so a file that has
// not moved is not read or parsed again. A file whose open the machine refused is the exception:
// that refusal says nothing about the bytes at that stat, so the next tick opens the file again.
//
// Everything a persona's store holds is untrusted text. The persona writes that file, and this
// module runs in the broker's process under the operator's account, so a value taken out of it never
// becomes a path. The join below takes a file name and nothing else: a name that fails one fixed
// pattern yields no plan reading at all, and a name that passes it is looked for in exactly four
// places under that persona's own `workdir`, which came from the operator's roster rather than from
// the store. `path.join` is fed a name the pattern has already proved holds no separator and no
// parent segment, so no reading can reach outside `workdir` whatever the store says.
//
// That text is bounded here as well as distrusted. Every free-text field a queue entry carries on
// is held to an intake cap on the way out of this module, because everything downstream of it walks
// those values in full on every refresh tick while this module parses them only when the file moves.
// Without the caps one store's oversized value costs the status rule several folds and the renderer
// a spread of the whole value, on the broker's only event loop, for as long as the file stays as
// written. Two fields carry no such cap: `id` leaves as the store wrote it, since a prefix cut would
// fold two distinct ids into one identity, and `planSegment` is a reduction rather than a cut, so a
// separator-free `planPath` reaches it uncut. `textPlanName` is bounded by the pattern that finds it
// rather than by an intake cap, to about 254 code points. The join's search for a plan name runs at
// intake over the uncut text, so no cap narrows the search and no tick repeats it. Neutralizing the
// same values stays the renderer's job, as it is for a plan document's own prose: nothing is escaped
// here.
//
// Nothing here is logged but a static failure-class word. A `workdir`, a store path and a plan path
// all embed the operator's OS account name, and the log is a lower-trust surface than the card.
import path from "node:path";
import { readCappedFile } from "../capped-read.ts";
import type { CappedRead as SharedCappedRead } from "../capped-read.ts";
import {
  MAX_INTAKE_NEXT_LENGTH,
  bounded,
  isReadmeStem,
  parsePlan,
  planStem,
  readPlanFile,
  statPlanFile,
} from "./plans.ts";
import type { PlanParse, PlanRead, PlanReading } from "./plans.ts";
import type { RosterPersona } from "./roster.ts";

/** The persona plugin's store, under a persona's own working folder. Keyed by persona name. */
export const STORE_FILE_NAME = ".agentic-personas.json";

/** The persona plugin's heartbeat file, under that same folder. Keyed by persona name too. */
export const HEARTBEAT_FILE_NAME = ".agentic-heartbeat.json";

/**
 * Ceiling on the store and on the heartbeat. The store carries a persona's whole working memory
 * beside its queue, so it is the largest file this module opens by a wide margin. The ceiling is the
 * persona plugin's own: its host refuses to read a file over 4 MiB (`MAX_READ_BYTES` in the plugin's
 * `engine/handle.ts`), so a persona cannot load a larger store and cannot work from one. That host
 * checks the size on its read and not on its write, so a store past the ceiling can still be on
 * disk. Past it the file is refused whole rather than parsed as the prefix that fit, and the store's
 * readers name the refusal on their readings (`storeRefused`, `refused`).
 */
export const MAX_STORE_FILE_BYTES = 4 * 1024 * 1024;

/**
 * The most queue entries one persona contributes. The card draws a handful of entries and folds the
 * rest into one line, and the join costs a stat per entry, so a store whose queue has run away is cut
 * here rather than walked in full on every refresh tick.
 *
 * A store holding more keeps, in this order of claim, the entry `activeGoalId` names whatever its
 * status, then the entries that are not `finished`, earliest in queue order first, then the finished
 * entries, latest in queue order first. Open entries are taken earliest first because queue order is
 * running order, and finished ones latest first because every reader of finished work wants recent
 * work. The plugin keeps every finished entry, so a cut that kept the first in queue order would keep
 * the oldest work and drop the entry in hand. The kept entries come back in queue order.
 */
export const MAX_QUEUE_ENTRIES = 200;

/**
 * The store statuses that say an entry is finished, a closed set, each compared on the trimmed and
 * case-folded value. The plugin writes them lower case; folding costs nothing and keeps a store
 * written by hand from reading as unfinished. The entry cap's keep rule and the status rule in
 * `./status.ts` both read these two.
 */
export const ABANDONED = "abandoned";
export const COMPLETE = "complete";

/**
 * What the free-text values one queue entry carries are held to before they leave this reader.
 *
 * Each is a single value out of a file this module reads whole, so any of them can arrive as the
 * whole of what `MAX_STORE_FILE_BYTES` allows. They sit far below what a consumer could afford to
 * hold: a store reading is kept across ticks and folded back into every refresh, so a cap-sized
 * value reaching one is re-walked on every tick by everything downstream of here. The status rule
 * trims and case-folds `status`, `kind` and `lead.state` several times per entry per tick, and the
 * card measures `title` and a block reason in full before it cuts either.
 *
 * Every cap is a multiple of the bound the card draws that value at, so a value a worker really
 * wrote arrives here whole and is cut by the card alone. The plan name an entry's text carries is
 * taken before any cap applies, so a cap never decides whether an entry joins to its plan.
 */
export const MAX_INTAKE_TITLE_LENGTH = 240;
export const MAX_INTAKE_REASON_LENGTH = 480;

/**
 * What the identifier-shaped values are held to: a store status, an entry kind and a lead state.
 *
 * Each is compared on its trimmed, case-folded value against a short word and is never drawn, so a
 * prefix cut here cannot change any comparison's answer: a value longer than this cap differed from
 * every word it is compared against before the cut and still does after it.
 */
export const MAX_INTAKE_WORD_LENGTH = 60;

/**
 * The length a branch name and a pull request URL stay under. Each names something on a remote and
 * is drawn whole or not at all: a cut branch name names another branch and a cut URL opens another
 * page, so a value reaching this cap is absent rather than cut.
 */
export const MAX_INTAKE_REF_LENGTH = 200;

/**
 * The one shape a pull request URL may take: a pull request page on github.com, its owner and
 * repository in the characters GitHub admits, each starting with a letter, digit or underscore so no
 * segment reads as `.` or `..`, ending at the number. Anything else, an ssh remote, a path past the
 * number or another host, is no URL for the entry, so a store can send a reader nowhere but a pull
 * request page.
 */
export const PULL_REQUEST_URL = /^https:\/\/github\.com\/[A-Za-z0-9_][A-Za-z0-9_.-]*\/[A-Za-z0-9_][A-Za-z0-9_.-]*\/pull\/([0-9]+)$/;

/**
 * One queue entry as the store holds it, with every field validated on its own.
 *
 * Only `id` is required: it is the handle `activeGoalId` names and the key a plan reading is filed
 * under, and an entry the controller wrote always carries one. Every other field is absent from real
 * stores today except `title`, `status`, `kind` and `createdAt`, so each is read as optional and a
 * value of the wrong type is dropped rather than carried on as itself.
 *
 * `title` is free text a harness seeded, not an operator-written label: it carries newlines and
 * markup, and neutralizing it is the renderer's job, as it already is for a plan doc's own `Next:`
 * value. The store's `objective` is free text too, and it is read at intake for the plan name it
 * may carry and not carried on at all. `kind`, `title`, `status`, `blockedReason` and both `lead`
 * strings arrive whitespace-collapsed and held to their own caps above, which is a bound on what
 * this reader hands on and not a claim about what the store holds. `id` arrives as the store wrote
 * it, and `planSegment` and `textPlanName` are names reduced out of the store's values rather than
 * cut from them.
 */
export type QueueEntry = {
  readonly id: string;
  readonly kind?: string;
  readonly title: string;
  readonly status?: string;
  readonly blockedReason?: string;
  readonly pausedByNudgeCap?: boolean;
  readonly sortKey?: number;
  readonly createdAt?: number;
  /**
   * What the store's `planPath` reduced to: its final path segment, a string. Null when the store
   * wrote a value that names no final segment, and absent when it wrote none, wrote something other
   * than a string, or wrote one that is empty or nothing but whitespace. The join reads all three
   * and takes `textPlanName` under the absent state alone.
   */
  readonly planSegment?: string | null;
  /**
   * The first plan name the store's `title` names, else the first its `objective` names, searched
   * in the values as the store wrote them before either is cut. Absent when neither is a string
   * naming one. The join reads it only when `planSegment` is absent.
   */
  readonly textPlanName?: string;
  readonly lead?: { readonly state?: string; readonly reason?: string };
  /**
   * The persona plugin's own count of this entry's closed Chapters, which it takes from the copy of
   * the plan the worker writes, a linked worktree's included. Absent unless the store wrote a
   * finite, non-negative integer. The readings map prefers it over a file reading that counts fewer.
   */
  readonly chapterCount?: number;
  /** The plugin's own count of the plan's sections, under the same rule as `chapterCount`. */
  readonly sectionCount?: number;
  /**
   * The plugin's own record of the plan's next step: free text, whitespace-collapsed and held to
   * `MAX_INTAKE_NEXT_LENGTH`, the bound a plan file's own `Next:` value takes.
   */
  readonly nextSection?: string;
  /** The plan's pull request number. Absent unless the store wrote a positive integer. */
  readonly pullRequest?: number;
  /**
   * The pull request's page, matching `PULL_REQUEST_URL` with `pullRequest`'s own number. Absent
   * where `pullRequest` is absent, or the store's value is any other shape.
   */
  readonly pullRequestUrl?: string;
  /** The plan's branch: a trimmed, non-blank name under `MAX_INTAKE_REF_LENGTH`, else absent. */
  readonly branch?: string;
};

/**
 * What the join found for one queue entry.
 *
 * A plan found under a live plans folder yields the existing `PlanReading`, with `root` set to the
 * persona's `workdir` rather than to a configured project root. One found only in an archive folder
 * yields the archived flag and no parse at all: the card draws such an entry as done, so the file's
 * contents would change nothing and reading them would cost the whole file.
 *
 * `heldSince` is null for a parse taken this tick, and for one whose document this tick confirmed
 * unmoved, which is as current as one read this tick. It is the instant the parse was last known to
 * describe the file when the reading is a hold handed back over a document that failed to read or
 * parse this tick, so the card can say how old what it draws from that entry is.
 *
 * A parsed reading's counts and next step are the store's own where the entry's `chapterCount` is
 * above the count the file gave, and an active entry whose plan is in none of the four places reads
 * a reading built from the store alone. That one carries `fromStore: true`, and a parse carries no
 * such field. A parse the store overrode on the entry it calls active carries `turnedAtMs`, the store
 * file's modification time, beside its own. `preferNewer` and `storeOnly` below state the two rules.
 */
export type QueuePlanReading =
  | ({
      readonly archived: false;
      readonly heldSince: number | null;
      readonly fromStore?: true;
      readonly turnedAtMs?: number;
    } & PlanReading)
  | {
      readonly archived: true;
      readonly root: string;
      readonly path: string;
      readonly stem: string;
    };

/** One persona's reading for one tick. */
export type PersonaQueue = {
  readonly name: string;
  readonly workdir: string;
  /** The entries the store holds for this persona, in queue order, at most `MAX_QUEUE_ENTRIES` of
   * them. Past the cap the active entry and every open entry are kept before any finished one, and
   * the newest finished entries fill the places left. */
  readonly entries: readonly QueueEntry[];
  /** The entry the plugin's controller counts as active, or null. The cap keeps the entry it names
   * first, yet it may still name an entry not in `entries` at all, since the store may hold none such
   * and the entry rules still bound what comes back. */
  readonly activeGoalId: string | null;
  /** `monitor.lastTurnComplete` from the store: when the worker last finished a turn. */
  readonly lastTurnComplete: number | null;
  /** The heartbeat's `turnStartedAt`: a number while the worker is inside a turn, null otherwise. */
  readonly turnStartedAt: number | null;
  /**
   * The heartbeat entry's `lastSeen`, the epoch milliseconds of the session's last stamp, or null
   * where the file is absent, is not an object, holds no entry for this persona, or the entry's value
   * is not a finite number. Optional so a queue built by hand without it reads as null.
   */
  readonly lastSeen?: number | null;
  /**
   * The heartbeat entry's `sessionId`, held to `MAX_HEARTBEAT_SESSION_ID_LENGTH`, or null on the
   * same terms as `lastSeen` and for an empty or overlong value. It is a persona session's own text,
   * so it is compared for equality and never drawn, logged or used to build a path. Optional so a
   * queue built by hand without it reads as null.
   */
  readonly sessionId?: string | null;
  /**
   * True when the heartbeat reading in hand is a held one: this tick's read of the file failed and
   * the last good reading was handed back. Separate from `heldSince`, which is the store file's
   * hold. Optional so a queue built by hand without it reads as not held.
   */
  readonly heartbeatHeld?: boolean;
  /** The plan reading for each entry that named one, by entry id. An entry naming no plan has no key
   * here, and neither has one whose plan is in none of the four places, unless `storeOnly` gives it
   * a reading from the store alone. */
  readonly readings: ReadonlyMap<string, QueuePlanReading>;
  /** When the store reading in hand began to be held, or null when it is this tick's own. Null as
   * well for a persona whose store has never once been read, since there is nothing being held. */
  readonly heldSince: number | null;
  /**
   * Why this tick's read of the store refused the file's bytes: `oversized` for a file over
   * `MAX_STORE_FILE_BYTES` and `unparseable` for one whose JSON is not an object, each from the first
   * tick that finds it, and `unparseable` for one that is not JSON from the second consecutive tick
   * refused for its JSON, one that fails to parse it after one that failed to parse it or found its
   * JSON not an object, since a tick landing mid-save reads a cut file once. The first tick that
   * fails to parse carries the tick before's refusal, so an oversized store keeps its mark through a
   * save, and is null after a tick with none. Null as well on a tick that read the store, a store
   * with no key for this persona included, and on a store that is absent or would not open this
   * instant, which is every new persona before its first turn. Set whether or not a reading is held,
   * so a reader built a moment ago reports an oversized or non-object store on its first pass and one
   * that does not parse on its second. Optional so a queue built by hand without it reads as not
   * refused.
   */
  readonly storeRefused?: StoreRefusal | null;
};

/** The two ways a persona store's own bytes can be refused, as the readers report them. */
export type StoreRefusal = "oversized" | "unparseable";

export type QueueReaderOptions = {
  /** Injected so a test can pin what this module logs. Never carries a path or a `workdir`. */
  log?: (message: string) => void;
  /** The clock the hold instant is stamped from. Injected so a test can pin that instant. */
  now?: () => number;
  /** The one stat the join performs. Injected so a test can pin exactly which paths are tried. */
  statPlan?: (file: string) => PlanStat | null;
  /** The one read the join performs. Injected so a test can pin exactly which files are opened. */
  readPlan?: (file: string) => PlanRead;
  /** The one read the store and the heartbeat take. Injected so a test can pin what each failure
   * class costs the ticks after it, an open the operating system refuses among them. */
  readStore?: (file: string, maxBytes: number) => CappedRead;
};

export type QueueReader = {
  read: (personas: readonly RosterPersona[]) => readonly PersonaQueue[];
};

/** One file's modification time and size, which is the whole of what a hold is keyed on. */
export type PlanStat = { mtimeMs: number; sizeBytes: number };

/** What one capped read yields: the file's text, or why there is none. An alias of the shared
 * `CappedRead` in `broker/capped-read.ts`, kept exported under this name because the exported
 * `QueueReaderOptions.readStore` signature names it, so this module's public surface is unchanged. */
export type CappedRead = SharedCappedRead;

/**
 * The modification time and size of one file, or null when it cannot be stat'd or is not a regular
 * file. A directory, a symbolic link to one, or a FIFO standing at a plan's name is not a plan and
 * is never opened. The stat follows a symbolic link, so a link to a regular file is a regular file
 * here, where the sweep's own listing reads a dirent and refuses every link whatever it points at.
 *
 * A thin wrapper over the shared `statPlanFile` in `./plans.ts`, passing the regular-file check that
 * function turns off by default: a sweep only ever stats a name its own listing confirmed, where this
 * reader stats names taken from free-form store text.
 */
function statFile(file: string): PlanStat | null {
  return statPlanFile(file, true);
}

// The name kept from a queue entry, whatever it was taken from. Anchored whole: one leading
// alphanumeric, then name characters alone, then the `.md` suffix. No separator of either spelling
// and no bare parent segment can satisfy it, which is what makes the join's `path.join` safe.
//
// The flag reaches the suffix alone, both character classes already holding either case. It folds
// there because the sweep's own listing in `plans.ts` lists `SPEC_V1.MD` as a plan: a name the
// folder view draws and the join refuses would be two answers to what a plan file is called.
export const PLAN_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,250}\.md$/i;

// The name a queue entry's free text names, matched non-greedily and stopped before a trailing name
// character, so `docs/plans/a_b_v1.md, which lives on a branch` and `... a_b_v1.md.` both keep
// `a_b_v1.md` and leave the punctuation outside the name.
const PLAN_IN_TEXT = /docs\/plans\/([A-Za-z0-9][A-Za-z0-9._-]{0,250}?\.md)(?![A-Za-z0-9_-])/;

// Either separator spelling, because a store written on this platform carries both.
const PATH_SEPARATOR = /[\\/]/;

/** The one live place among the four below, which is also the path a store-only reading carries. */
const LIVE_PLANS: readonly string[] = ["docs", "plans"];

/**
 * The closed list of places a named plan is looked for, under that persona's own `workdir`, in this
 * order. The three archive shapes are all in use across the fleet today, and a name found under one
 * of them marks its entry done rather than being read: an archived plan's contents change nothing
 * the card draws.
 */
const PLAN_PLACES: readonly { segments: readonly string[]; archived: boolean }[] = [
  { segments: LIVE_PLANS, archived: false },
  { segments: ["docs", "archive", "plans"], archived: true },
  { segments: ["docs", "archive"], archived: true },
  { segments: ["docs", "plans", "archive"], archived: true },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/**
 * One store field held to a cap, or `undefined` when the store wrote something other than a string.
 *
 * A field that is absent stays absent and a field that is present stays present: a value of nothing
 * but whitespace bounds to the empty string, which is the field still being there and saying
 * nothing, and is what a reader testing it for blankness already treated it as.
 */
function boundedField(value: unknown, limit: number): string | undefined {
  const text = stringField(value);
  return text === undefined ? undefined : bounded(text, limit);
}

function numberField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * One store count, or `undefined` when the store wrote anything but a finite, non-negative integer.
 *
 * A count stands in for what the card would otherwise count out of a plan file, so it takes the shape
 * that count has. A string of digits, a negative, a fraction, `NaN` and an infinity are each a value
 * no Chapter count can be, and each is dropped rather than rounded or clamped into one.
 */
function countField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** One pull request number, or `undefined` when the store wrote anything but a positive integer. */
function pullRequestField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

/**
 * One pull request URL, or `undefined` unless it is a string under the ref cap matching
 * `PULL_REQUEST_URL` whose number is `pullRequest`. A URL carrying another number names another
 * pull request than the entry's, so it is no URL for this entry.
 */
function pullRequestUrlField(value: unknown, pullRequest: number | undefined): string | undefined {
  const text = stringField(value);
  if (pullRequest === undefined || text === undefined || text.length >= MAX_INTAKE_REF_LENGTH) return undefined;
  const matched = PULL_REQUEST_URL.exec(text);
  return matched !== null && Number(matched[1]) === pullRequest ? text : undefined;
}

/**
 * One branch name, its whitespace runs collapsed as a title's are, or `undefined` when it is not a
 * string, is blank, or reaches the ref cap. The collapse cuts at the cap, so a value reaching it is
 * caught by the length check and is absent rather than cut.
 */
function branchField(value: unknown): string | undefined {
  const text = boundedField(value, MAX_INTAKE_REF_LENGTH);
  return text === undefined || text.length === 0 || text.length >= MAX_INTAKE_REF_LENGTH ? undefined : text;
}

/**
 * The plan file name one queue entry names, or null when it names none this module will act on.
 *
 * `planSegment` wins outright when the entry carries one: it is what the persona plugin's own record
 * of the plan reduced to, so an entry that has one does not take the name found in its prose, which
 * intake already searched for regardless. A segment that fails the pattern therefore yields no name
 * at all rather than falling back to the text, which is what keeps one field the answer.
 *
 * The field's three states are all read here. A segment is the record naming something. Null is the
 * record naming nothing, which a value of `..\..\` or one ending in a separator leaves behind, and
 * it yields no name and does not take the name found in its prose: the entry has a record either
 * way. Absent is no record at all, and only that state takes the name intake found in the entry's
 * text, `textPlanName`.
 *
 * The reduction to a segment is belt to the pattern's braces: the pattern below refuses a separator
 * and a bare parent segment outright, so neither route can produce a name that leaves `workdir`.
 */
export function planNameFor(entry: QueueEntry): string | null {
  const segment = entry.planSegment;
  if (segment === null) return null;
  const candidate = segment === undefined ? entry.textPlanName : segment;
  if (candidate === undefined || !PLAN_NAME.test(candidate)) return null;
  if (isReadmeStem(candidate)) return null;
  return candidate;
}

function lastSegment(value: string): string | null {
  const segments = value.split(PATH_SEPARATOR);
  const last = segments[segments.length - 1];
  return last === undefined || last.length === 0 ? null : last;
}

/**
 * One store `planPath` reduced to its final path segment, in the three states `QueueEntry` carries.
 *
 * Both spellings of the separator are cut, because a store written on this platform carries both,
 * so a value like `..\..\secret.md` reduces to `secret.md` here and nothing downstream sees the
 * rest of it. The reduction sits beside the other intake bounds for the same reason they do: it
 * runs once per store read, behind the store's own hold, where the join runs over every entry on
 * every refresh tick.
 *
 * A value that is not a string, and one that is empty or nothing but whitespace, are all the absent
 * state: a field that names nothing is not the record that displaces the text search. A value that
 * is there and reduces to no segment is null rather than absent, because collapsing those two
 * states would send an entry carrying the field off to find a plan named in its prose.
 */
function planSegmentField(value: unknown): string | null | undefined {
  const text = stringField(value)?.trim();
  if (text === undefined || text.length === 0) return undefined;
  return lastSegment(text);
}

/**
 * The plan name one store value names in its prose, or undefined when the value is not a string or
 * names none.
 *
 * This runs over the value as the store wrote it, before its intake cap cuts it, because a cap
 * sized for display would otherwise decide which entries join: live objectives run to several
 * hundred characters and name their plan near the end. The search sits beside the other intake
 * reductions for the reason `planSegmentField` gives, once per store read behind the store's hold
 * rather than on every refresh tick. Whitespace is left uncollapsed because the name holds no
 * whitespace and the lookahead treats whitespace and end of value alike, so collapsing first could
 * not change what matches.
 */
function textPlanNameField(value: unknown): string | undefined {
  const text = stringField(value);
  return text === undefined ? undefined : PLAN_IN_TEXT.exec(text)?.[1];
}

/**
 * One queue entry, or null when the value is not one this module can file a reading under. Every
 * field is taken only when it holds the type the card reads it at, so a store that writes a number
 * where a string belongs draws as a missing field rather than as itself. Every free-text string but
 * three is held to its own intake cap here, which is the only place any of those is bounded: past
 * this point a value is walked by the status rule and by the renderer on every refresh tick.
 *
 * `id` is the one string that leaves here as the store wrote it. A prefix cut is the wrong shape
 * for it: two distinct ids sharing a cut's worth of prefix would become one identity. `planSegment`
 * carries no cap either: it is `planPath`'s last segment, reduced rather than cut, so a
 * separator-free path reaches it whole however long it runs. `textPlanName` is bounded by the
 * pattern that finds it rather than by a cap here, to about 254 code points. `title` and
 * `objective` are searched for a plan name before `title` is cut, the title first, and `objective`
 * is read for nothing else and so goes no further than this function.
 *
 * `chapterCount`, `sectionCount` and `nextSection` are the plugin's own reading of the plan, taken
 * from whichever copy of it the worker writes. The two counts pass `countField` and the next step
 * takes the plan file's own `Next:` bound, so a store value reaches the card no wider than the file
 * value it stands in for. None of the three is ever used as a path.
 */
function entryOf(value: unknown): QueueEntry | null {
  if (!isRecord(value)) return null;
  const id = stringField(value.id);
  if (id === undefined || id.length === 0) return null;

  const lead = isRecord(value.lead)
    ? {
        state: boundedField(value.lead.state, MAX_INTAKE_WORD_LENGTH),
        reason: boundedField(value.lead.reason, MAX_INTAKE_REASON_LENGTH),
      }
    : undefined;

  const pullRequest = pullRequestField(value.pullRequest);
  return {
    id,
    kind: boundedField(value.kind, MAX_INTAKE_WORD_LENGTH),
    title: boundedField(value.title, MAX_INTAKE_TITLE_LENGTH) ?? "",
    status: boundedField(value.status, MAX_INTAKE_WORD_LENGTH),
    blockedReason: boundedField(value.blockedReason, MAX_INTAKE_REASON_LENGTH),
    pausedByNudgeCap:
      typeof value.pausedByNudgeCap === "boolean" ? value.pausedByNudgeCap : undefined,
    sortKey: numberField(value.sortKey),
    createdAt: numberField(value.createdAt),
    planSegment: planSegmentField(value.planPath),
    textPlanName: textPlanNameField(value.title) ?? textPlanNameField(value.objective),
    lead,
    chapterCount: countField(value.chapterCount),
    sectionCount: countField(value.sectionCount),
    nextSection: boundedField(value.nextSection, MAX_INTAKE_NEXT_LENGTH),
    pullRequest,
    pullRequestUrl: pullRequestUrlField(value.pullRequestUrl, pullRequest),
    branch: branchField(value.branch),
  };
}

/**
 * An entry's place in the queue: its own `sortKey` when it has one, else its own `createdAt`. An
 * entry with neither sorts last rather than first, so a store missing both keys never lets an entry
 * take the up-next place from one the operator can actually order. The sort is stable, so entries
 * sharing a key keep the order the store wrote them in.
 *
 * The standing-in key is the largest safe integer rather than an infinity, because two infinities
 * subtract to a comparator result of `NaN` and a comparator that returns one orders nothing.
 */
export function queueKey(entry: QueueEntry): number {
  return entry.sortKey ?? entry.createdAt ?? Number.MAX_SAFE_INTEGER;
}

/** Whether an entry's store status is `COMPLETE` or `ABANDONED`. Any other status, or none, is open. */
function finished(entry: QueueEntry): boolean {
  const status = entry.status?.trim().toLowerCase();
  return status === COMPLETE || status === ABANDONED;
}

/**
 * The entries `MAX_QUEUE_ENTRIES` keeps out of `sorted`, which is in queue order, by the keep rule
 * that constant states, returned in queue order. A store at or under the cap is kept whole.
 *
 * Places are claimed by position, so an entry is counted once: the active entry is the first in
 * queue order carrying the id `activeGoalId` names, the one a reader looking it up by id finds, and
 * an entry sharing that id is judged open or finished like any other.
 */
function keptEntries(sorted: readonly QueueEntry[], activeGoalId: string | null): QueueEntry[] {
  if (sorted.length <= MAX_QUEUE_ENTRIES) return [...sorted];
  const active = activeGoalId === null ? -1 : sorted.findIndex((entry) => entry.id === activeGoalId);
  const open: number[] = [];
  const done: number[] = [];
  for (const [index, entry] of sorted.entries()) {
    if (index === active) continue;
    (finished(entry) ? done : open).push(index);
  }
  const claims = [...(active < 0 ? [] : [active]), ...open, ...done.reverse()];
  const kept = new Set(claims.slice(0, MAX_QUEUE_ENTRIES));
  return sorted.filter((_, index) => kept.has(index));
}

/** One persona's slice of the store: everything the card reads out of it. */
type StoreReading = {
  entries: readonly QueueEntry[];
  activeGoalId: string | null;
  lastTurnComplete: number | null;
};

/**
 * One persona's reading of the whole store file, or null when the file is not a JSON object at all.
 *
 * A store holding no key for this persona is an ordinary reading with no entries, not a failure:
 * most of the fleet has never had a store written for it. Null is reserved for a file that read and
 * parsed to something other than an object, which a torn write of a JSON object cannot produce, so
 * it is an operator's or a plugin's mistake rather than a write in progress.
 */
function storeReading(value: unknown, persona: string): StoreReading | null {
  if (!isRecord(value)) return null;
  const own = value[persona];
  if (!isRecord(own)) return { entries: [], activeGoalId: null, lastTurnComplete: null };

  const goals = Array.isArray(own.goals) ? own.goals : [];
  const entries: QueueEntry[] = [];
  for (const goal of goals) {
    const entry = entryOf(goal);
    if (entry !== null) entries.push(entry);
  }
  entries.sort((left, right) => queueKey(left) - queueKey(right));

  const activeGoalId = stringField(own.activeGoalId) ?? null;
  const monitor = isRecord(own.monitor) ? own.monitor : {};
  return {
    entries: keptEntries(entries, activeGoalId),
    activeGoalId,
    lastTurnComplete: numberField(monitor.lastTurnComplete) ?? null,
  };
}

/**
 * The longest heartbeat `sessionId` kept. A session id the plugin writes is far shorter; a longer
 * value is no session id this broker can tie to a record, and it is read as absent rather than cut.
 */
const MAX_HEARTBEAT_SESSION_ID_LENGTH = 200;

/** What the heartbeat says of one persona's session. */
type HeartbeatReading = {
  turnStartedAt: number | null;
  lastSeen: number | null;
  sessionId: string | null;
};

/** A heartbeat `sessionId` of 1 to `MAX_HEARTBEAT_SESSION_ID_LENGTH` characters, else null. */
function sessionIdField(value: unknown): string | null {
  const text = stringField(value);
  return text === undefined || text.length === 0 || text.length > MAX_HEARTBEAT_SESSION_ID_LENGTH
    ? null
    : text;
}

/** The heartbeat's reading for one persona: a file with no key for it is inside no turn, and says
 * nothing of when the session last stamped or which session it is. */
function heartbeatReading(value: unknown, persona: string): HeartbeatReading | null {
  if (!isRecord(value)) return null;
  const own = value[persona];
  if (!isRecord(own)) return { turnStartedAt: null, lastSeen: null, sessionId: null };
  return {
    turnStartedAt: numberField(own.turnStartedAt) ?? null,
    lastSeen: numberField(own.lastSeen) ?? null,
    sessionId: sessionIdField(own.sessionId),
  };
}

/** The four ways a tick's reading of one file can fail, or null on a tick that read and parsed. */
type FailureClass = "unreadable" | "oversized" | "unparseable" | "not an object" | null;

/** What one held file's state is between ticks: the last good reading with the stat it was read at,
 * the stat one failed tick observed, when the hold began, and the last line logged about it. */
export type HeldFile<T> = {
  held: { stat: PlanStat; value: T } | null;
  /**
   * The modification time and size a tick failed at, with the class it failed as and whether that
   * class clears the hold. Null when the last tick to open the file got a reading out of it, and
   * null as well after an open the machine refused, which says nothing about the bytes at that
   * stat. A file that has not moved since its own bytes failed fails the same way again, and
   * learning that by reading it costs the whole file on every refresh tick, which is what
   * `heldFailure` spares the sweep in `plans.ts`.
   *
   * It is kept apart from `held.stat` rather than written into it. `held.stat` is the stat a good
   * reading was taken at, and the short-circuit above it hands that reading back as this tick's
   * own; a failure's stat standing there would make a stale reading look current and clear the
   * hold instant the card draws the group as stale from.
   */
  failedAt: { stat: PlanStat; cls: NonNullable<FailureClass>; clears: boolean } | null;
  /**
   * The class the last tick's read ended in, null on a tick that handed back a reading of its own.
   * Set on every tick, the ticks that found the file unmoved included, so it always describes the
   * latest tick. `failedAt.cls` is not this: it outlives a later tick on which the file could not be
   * stat'd, and is null after an open the machine refused.
   */
  tickFailure: FailureClass;
  /** The class the tick before the latest one ended in, which `storeRefusal` reads on a tick that
   * failed to parse, to tell a second consecutive failure to parse from a first and to carry the
   * tick before's refusal through a first. Null on the slot's first tick, and on a tick after one
   * that handed back a reading of its own. */
  priorTickFailure: FailureClass;
  heldSince: number | null;
  loggedLine: string | null;
};

/**
 * One plan document the join opened and got no parse out of, with the stat it failed at.
 *
 * This is the failure hold the join runs on, pointed the same way as `HeldFile.failedAt` is for the
 * store: a document that has not moved since it failed fails the same way again, so the join is told
 * that by a stat rather than by opening the file. Without it every failing document in the fleet
 * costs a full read on every refresh tick for as long as it stays that way, and once per entry that
 * names it, because no parse of it matches the stat and nothing else stops the read.
 *
 * `durable` is false for a failure that is a condition of the environment rather than of the bytes:
 * a document that could not be opened at all may open on the next tick with nothing about the file
 * having changed. Such a failure still bars a second read inside this tick, where the stat and the
 * environment are the same instant, and it is dropped rather than carried to the next one.
 */
type PlanFailureHold = { stat: PlanStat; durable: boolean };

/**
 * One plan document's last good parse, with the stat it was read at and when that parse was last
 * known to describe the file.
 *
 * `stat` is what a later tick's stat is compared against, and a difference in either field sends
 * the document back to the reader. `readAt` is the instant a hold handed back over that document
 * is stamped with, and it moves on every tick the document is confirmed unmoved, because an unmoved
 * file's parse is as current as one read this tick.
 */
type PlanParseHold = { stat: PlanStat; parse: PlanParse; readAt: number };

/** One persona's state across ticks: both held files, the plan parses the join already has, and the
 * stats the join's failures were reached at. */
type PersonaState = {
  store: HeldFile<StoreReading>;
  heartbeat: HeldFile<HeartbeatReading>;
  parses: Map<string, PlanParseHold>;
  failures: Map<string, PlanFailureHold>;
};

export function freshHeld<T>(): HeldFile<T> {
  return {
    held: null,
    failedAt: null,
    tickFailure: null,
    priorTickFailure: null,
    heldSince: null,
    loggedLine: null,
  };
}

/** The refusal one tick's class names on its own: `oversized` for a file over the cap, `unparseable`
 * for one that is not JSON or whose JSON is not an object, and null for a read or a file absent or
 * unopenable, since neither of those says the bytes are refused. */
function refusalOf(cls: FailureClass): StoreRefusal | null {
  if (cls === "oversized") return "oversized";
  if (cls === "unparseable" || cls === "not an object") return "unparseable";
  return null;
}

/**
 * What a store slot's last tick says about the file's own bytes: `oversized` for a file over the
 * cap and `unparseable` for one whose JSON is not an object, each on the tick that finds it;
 * `unparseable` for one that is not JSON only when the tick before failed to parse it as well or
 * found its JSON not an object; and null for a tick that read the store or found it absent or
 * unopenable.
 *
 * The persona plugin saves its store by truncating the file and writing it again, so a tick landing
 * mid-save reads a cut file once, and a cut file always fails to parse and never parses to something
 * other than an object. A tick that fails to parse therefore reports what the tick before it
 * reported on its own class: null after a read, `oversized` after an oversized file, so a store
 * already marked keeps its mark through a save, and `unparseable` after a file that would not parse
 * or was not an object. On a tick that fails to parse, the reader hands back the reading it holds,
 * where it holds one; a tick whose JSON is not an object drops that reading instead. A tick between
 * that is absent or unopenable breaks the run. Both store readers report through this one mapping.
 */
export function storeRefusal(slot: HeldFile<unknown>): StoreRefusal | null {
  return slot.tickFailure === "unparseable" ? refusalOf(slot.priorTickFailure) : refusalOf(slot.tickFailure);
}

function freshState(): PersonaState {
  return { store: freshHeld(), heartbeat: freshHeld(), parses: new Map(), failures: new Map() };
}

/**
 * One tick's reading of a held file: this tick's own when the file moved and read and parsed, the
 * last good one when it did not, and null when there has never been a good one.
 *
 * A file whose modification time and size both match the stat the held reading was taken at is not
 * opened at all, which is what keeps a store nobody has written from being parsed on every refresh.
 * That is a current reading rather than a held one, so it clears the hold instant.
 *
 * A file that has not moved since its own bytes failed a tick is not opened either, and fails as it
 * failed before. Without that, a store over the cap, not valid JSON, or parsed to something other
 * than an object costs a full open and read of up to `MAX_STORE_FILE_BYTES` on every refresh tick
 * for as long as it stays that way, which is exactly the cost the hold on a good reading exists to
 * avoid. An open the machine refused is not one of those classes and is retried, for the reason the
 * read below carries.
 *
 * Only the class of a failure is logged, and only when the line changes, so a broker pointed at a
 * folder with no store does not write that line on every tick for as long as it runs. The class is
 * recorded on the slot's `tickFailure` on every tick, logged or not, for the readers to report.
 *
 * The store, the heartbeat and the ask ledger reader in `broker/decisions/ledger.ts` all read through
 * this one function. `subject` carries the caller's whole log prefix, such as `fleet queue: persona
 * store`. `statOf` is the one stat it performs and defaults to the regular-file stat. Only the ledger
 * reader injects it, so a test can count the stats a pass costs.
 */
export function readHeldFile<T>(
  file: string,
  slot: HeldFile<T>,
  subject: string,
  parse: (value: unknown) => T | null,
  now: () => number,
  log: (message: string) => void,
  readFile: (file: string, maxBytes: number) => CappedRead,
  statOf: (file: string) => PlanStat | null = statFile,
): T | null {
  const note = (cls: FailureClass, keepsHeld: boolean): void => {
    const line =
      cls === null
        ? null
        : `${subject} ${cls}, ` +
          (keepsHeld ? "keeping the last good reading" : "nothing read this tick");
    if (line !== slot.loggedLine) {
      if (line !== null) log(line);
      slot.loggedLine = line;
    }
  };

  // Every return below goes through exactly one of `fail`, `clear` and `succeed`, so this runs once
  // a tick and the previous tick's class moves to `priorTickFailure` before this tick's replaces it.
  const record = (cls: FailureClass): void => {
    slot.priorTickFailure = slot.tickFailure;
    slot.tickFailure = cls;
  };

  const fail = (cls: FailureClass): T | null => {
    note(cls, slot.held !== null);
    record(cls);
    if (slot.held === null) return null;
    slot.heldSince ??= now();
    return slot.held.value;
  };

  const clear = (cls: FailureClass): null => {
    note(cls, false);
    record(cls);
    slot.held = null;
    slot.heldSince = null;
    return null;
  };

  const succeed = (stat: PlanStat, value: T): T => {
    note(null, false);
    record(null);
    slot.held = { stat, value };
    slot.failedAt = null;
    slot.heldSince = null;
    return value;
  };

  // The terminal failures the bytes at that stat decide, each recording the stat it was reached at
  // so the tick after it spends a stat rather than the whole file learning the same thing. A failure
  // the bytes do not decide never comes here: see the read below.
  const failAt = (stat: PlanStat, cls: NonNullable<FailureClass>): T | null => {
    slot.failedAt = { stat, cls, clears: false };
    return fail(cls);
  };

  const clearAt = (stat: PlanStat, cls: NonNullable<FailureClass>): null => {
    slot.failedAt = { stat, cls, clears: true };
    return clear(cls);
  };

  const stat = statOf(file);
  // A file that cannot be stat'd at all is not opened either, so there is nothing here to spare and
  // no stat to record the failure under.
  if (stat === null) return fail("unreadable");
  if (
    slot.held !== null &&
    slot.held.stat.mtimeMs === stat.mtimeMs &&
    slot.held.stat.sizeBytes === stat.sizeBytes
  ) {
    return succeed(stat, slot.held.value);
  }
  const failed = slot.failedAt;
  if (
    failed !== null &&
    failed.stat.mtimeMs === stat.mtimeMs &&
    failed.stat.sizeBytes === stat.sizeBytes
  ) {
    return failed.clears ? clear(failed.cls) : fail(failed.cls);
  }

  const read = readFile(file, MAX_STORE_FILE_BYTES);
  // A file over the cap is refused by its own bytes, so the stat it was refused at is worth
  // recording. A file that would not open is not: an open refused while another process holds the
  // file, or while the broker is out of descriptors, is a condition of the machine at that instant
  // and the file itself need never move again. Recording that stat would stop this file ever being
  // opened again, and the whole group would hold its previous reading for as long as the broker ran.
  if ("failed" in read) {
    if (read.failed === "oversized") return failAt(stat, read.failed);
    // The stat any earlier failure was recorded at is gone, since the file has moved off it to reach
    // this read, so it is dropped rather than left to refuse a later tick that lands back on it.
    slot.failedAt = null;
    return fail(read.failed);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(read.text);
  } catch {
    return failAt(stat, "unparseable");
  }

  const value = parse(parsed);
  if (value === null) return clearAt(stat, "not an object");
  return succeed(stat, value);
}

/**
 * The plan reading for one name under one persona's `workdir`, or null when the name is in none of
 * the four places or its document cannot be read or parsed this tick and no earlier parse of it is
 * held.
 *
 * `name` has already passed `PLAN_NAME`, so it carries no separator and no parent segment and every
 * path below stays under `workdir` by construction. Nothing outside those four paths is stat'd or
 * opened, whatever the store that supplied the name says.
 *
 * A document the join already parsed at exactly this modification time and size is folded in from
 * the persona's own hold rather than opened again, so a queue sitting still costs one stat per
 * entry and no reads at all. This tick's own parses are consulted ahead of the last tick's, so a
 * document two hundred entries name is opened once for the tick however many of them moved it.
 *
 * A document that fails to read or fails to parse keeps its last good parse, which is what a plan
 * doc caught mid-write by a live session needs. That parse is handed back whole, under the stat it
 * was read at as well as its contract fields, because a held parse's status describes those bytes
 * and no others: wearing the current document's modification time it would outrank a genuinely
 * newer document in the card's in-flight rule and draw the wrong entry as running. It carries the
 * instant it was last known good as well, which is `at` on the last tick that parsed the document
 * or confirmed it unmoved, so the card can age itself by a reading it redraws.
 *
 * The stat a failure was reached at is held too, so a document that has not moved since it failed is
 * not opened again, whether that is a second entry naming it inside this tick or the tick after.
 *
 * A name in none of the four places answers with what `absent` returns, which is the store-only
 * reading where the entry earns one and null otherwise. A document that is there and failed with no
 * parse held is a file found, and answers null without asking `absent`.
 */
function joinPlan(
  workdir: string,
  name: string,
  state: PersonaState,
  parses: Map<string, PlanParseHold>,
  failures: Map<string, PlanFailureHold>,
  at: number,
  stat: (file: string) => PlanStat | null,
  read: (file: string) => PlanRead,
  absent: () => QueuePlanReading | null,
): QueuePlanReading | null {
  const stem = planStem(name);
  for (const place of PLAN_PLACES) {
    const file = path.join(workdir, ...place.segments, name);
    const moved = stat(file);
    if (moved === null) continue;
    if (place.archived) return { archived: true, root: workdir, path: file, stem };

    const where = {
      root: workdir,
      path: file,
      stem,
      mtimeMs: moved.mtimeMs,
      sizeBytes: moved.sizeBytes,
    };

    // An unmoved document's parse is as current as one read this tick, so the hold's instant moves
    // up to this tick and the reading is handed back as this tick's own.
    const holding = parses.get(file) ?? state.parses.get(file);
    if (
      holding !== undefined &&
      holding.stat.mtimeMs === moved.mtimeMs &&
      holding.stat.sizeBytes === moved.sizeBytes
    ) {
      parses.set(file, { ...holding, readAt: at });
      return { archived: false, heldSince: null, ...holding.parse, ...where };
    }

    // The hold, kept and handed back at the stat it was parsed at and stamped with the instant it
    // was last known good, or nothing at all when this document has never parsed.
    const held = (): QueuePlanReading | null => {
      if (holding === undefined) return null;
      parses.set(file, holding);
      return {
        archived: false,
        heldSince: holding.readAt,
        ...holding.parse,
        root: workdir,
        path: file,
        stem,
        mtimeMs: holding.stat.mtimeMs,
        sizeBytes: holding.stat.sizeBytes,
      };
    };

    // A document that has not moved since it failed fails the same way again, so the hold, or
    // nothing, is the answer and the file is not opened. The in-tick record is consulted ahead of
    // the last tick's, so a document two hundred entries name is opened once for the tick whether
    // it parsed or failed.
    const failed = failures.get(file) ?? state.failures.get(file);
    if (
      failed !== undefined &&
      failed.stat.mtimeMs === moved.mtimeMs &&
      failed.stat.sizeBytes === moved.sizeBytes
    ) {
      failures.set(file, failed);
      return held();
    }

    // A failure the bytes at this stat decide is held past this tick. One the environment decided,
    // a document that would not open, is held for this tick alone: it bars the entries after this
    // one from opening the same file at the same instant, and the next tick tries it again.
    const failAt = (durable: boolean): QueuePlanReading | null => {
      failures.set(file, { stat: moved, durable });
      return held();
    };

    const text = read(file);
    if ("failed" in text) return failAt(text.failed === "oversized");
    const parsed = parsePlan(text.text);
    if (parsed === null) return failAt(true);
    parses.set(file, { stat: moved, parse: parsed, readAt: at });
    return { archived: false, heldSince: null, ...parsed, ...where };
  }
  return absent();
}

/** The store status that says the worker is on an entry, compared on the case-folded value. The
 * intake has already collapsed and trimmed it. */
const STORE_ACTIVE = "active";

/**
 * One file reading with the store's own figures in place of the file's, where the store's are newer.
 *
 * The plugin counts Chapters in the copy of the plan the worker writes, which for a worker in a
 * linked worktree is not the copy under `workdir` that the join read. Chapters are append-only, so
 * the higher count is the newer reading whichever copy it came from. Where the entry's `chapterCount`
 * is above the file's `completed`, the reading takes that count, held at or below the section total
 * where there is one; it takes `sectionCount` where the store wrote one above zero, else keeps the
 * file's, since a store total of zero says the store has none and the file's is known; and
 * it takes `nextSection` where the store wrote one, else null, since the file's `Next:` names a
 * Chapter the worker has passed. Where the file's count is equal or higher, the file is returned
 * unchanged: a Chapter written under `workdir` after the worker's last turn is the newer reading.
 *
 * An archived reading is returned unchanged too, because the card has already called that entry done,
 * and so is a reading `storeOnly` built, which already holds the store's figures.
 *
 * The reading keeps its own path, stat and `heldSince`, a held parse's included, so the blocked rule
 * still ages it by the document it came from. Where the store calls the entry `active`, it also
 * carries `turnedAtMs`, the store file's own modification time, which the in-flight rule weighs
 * beside the file's: the store is rewritten at every turn end, so it says the worker is taking turns
 * on this entry even while the file under `workdir` stays where the worktree was cut. Any other
 * entry goes without it, because a write made on the active entry's turn says nothing of the rest.
 */
function preferNewer(
  reading: QueuePlanReading,
  entry: QueueEntry,
  storeMtimeMs: number | null,
): QueuePlanReading {
  if (reading.archived || reading.fromStore === true) return reading;
  const count = entry.chapterCount;
  if (count === undefined || count <= reading.completed) return reading;
  const sections =
    entry.sectionCount !== undefined && entry.sectionCount > 0 ? entry.sectionCount : reading.sections;
  return {
    ...reading,
    sections,
    completed: sections > 0 ? Math.min(count, sections) : count,
    next: entry.nextSection ?? null,
    ...(storeMtimeMs === null || entry.status?.toLowerCase() !== STORE_ACTIVE
      ? {}
      : { turnedAtMs: storeMtimeMs }),
  };
}

/**
 * The reading the store alone gives an entry whose plan is in none of the four places, or null when
 * the entry does not earn one.
 *
 * Only an entry the store calls `active` and that carries a `chapterCount` earns one. The store
 * carries no document status of its own, and `active` is the one store status that says the worker
 * is on the entry, so the reading reads `In Progress` and draws as in flight. `sections` is the
 * store's `sectionCount` or 0, `completed` its `chapterCount` held at or below that total where
 * there is one, as `preferNewer` holds it, and `next` its `nextSection` or null.
 *
 * Nothing is stat'd or opened for it. Its stat is the store file's own, the one the store reading in
 * hand was taken at, since the reading is exactly as fresh as the store, and its `heldSince` is the
 * store's hold instant. Its `path` is the first place the join already looked for the name, built and
 * never touched again, because the in-flight rule takes a reading's path as its document's identity:
 * two store-only plans of one persona sharing the store file's path would read as one document.
 */
function storeOnly(
  entry: QueueEntry,
  workdir: string,
  name: string,
  store: HeldFile<StoreReading>,
): QueuePlanReading | null {
  if (entry.chapterCount === undefined) return null;
  if (entry.status?.toLowerCase() !== STORE_ACTIVE) return null;
  if (store.held === null) return null;
  const sections = entry.sectionCount ?? 0;
  return {
    archived: false,
    heldSince: store.heldSince,
    fromStore: true,
    status: "In Progress",
    terminal: false,
    sections,
    completed: sections > 0 ? Math.min(entry.chapterCount, sections) : entry.chapterCount,
    next: entry.nextSection ?? null,
    goal: null,
    sectionList: [],
    chapterList: [],
    root: workdir,
    path: path.join(workdir, ...LIVE_PLANS, name),
    stem: planStem(name),
    mtimeMs: store.held.stat.mtimeMs,
    sizeBytes: store.held.stat.sizeBytes,
  };
}

/**
 * A reader over one fleet's personas, holding each persona's store and heartbeat reading between
 * ticks so a torn write never blanks a group, and holding each plan document's parse so a queue that
 * has not moved costs no reads at all.
 *
 * State is filed per persona and rebuilt from the roster on every tick, so a persona the operator
 * disables stops costing memory on the tick after it leaves the roster, and two readers in one
 * process never see each other's holds.
 */
export function createQueueReader(options: QueueReaderOptions = {}): QueueReader {
  const log = options.log ?? ((): void => {});
  const now = options.now ?? Date.now;
  const stat = options.statPlan ?? statFile;
  const read = options.readPlan ?? readPlanFile;
  const readFile = options.readStore ?? readCappedFile;
  let states = new Map<string, PersonaState>();

  return {
    read: (personas) => {
      // One instant for the tick, which every parse taken or confirmed unmoved this tick is stamped
      // with, so two entries naming one document agree on when it was last known good.
      const at = now();
      const next = new Map<string, PersonaState>();
      const queues: PersonaQueue[] = [];

      for (const persona of personas) {
        // Both the name and the folder are part of the key: the name is what the store is keyed by
        // inside the file, and the folder is which file that is.
        const key = `${persona.name}\u0000${persona.workdir}`;
        const state = states.get(key) ?? freshState();

        const store = readHeldFile(
          path.join(persona.workdir, STORE_FILE_NAME),
          state.store,
          "fleet queue: persona store",
          (value) => storeReading(value, persona.name),
          now,
          log,
          readFile,
        );
        const heartbeat = readHeldFile(
          path.join(persona.workdir, HEARTBEAT_FILE_NAME),
          state.heartbeat,
          "fleet queue: worker heartbeat",
          (value) => heartbeatReading(value, persona.name),
          now,
          log,
          readFile,
        );

        const entries = store?.entries ?? [];
        const readings = new Map<string, QueuePlanReading>();
        const parses = new Map<string, PlanParseHold>();
        const failures = new Map<string, PlanFailureHold>();
        const joined = new Set<string>();
        for (const entry of entries) {
          // A store that wrote two goals under one id gets one reading between them, and it is the
          // first goal's. The readings are keyed by id, so a second write under that key would hand
          // the later entry's document to the earlier one as well, and a borrowed reading is worse
          // on the card than none: it draws one plan's progress against another plan's title.
          if (joined.has(entry.id)) continue;
          joined.add(entry.id);
          const name = planNameFor(entry);
          if (name === null) continue;
          const absent = (): QueuePlanReading | null =>
            storeOnly(entry, persona.workdir, name, state.store);
          const reading = joinPlan(
            persona.workdir,
            name,
            state,
            parses,
            failures,
            at,
            stat,
            read,
            absent,
          );
          if (reading !== null) {
            readings.set(entry.id, preferNewer(reading, entry, state.store.held?.stat.mtimeMs ?? null));
          }
        }
        // Only the documents this tick actually joined to are held, so a queue that drops an entry
        // drops its parse with it rather than keeping it for as long as the broker runs. A failure
        // the environment decided is dropped here as well, so the next tick opens that file again.
        state.parses = parses;
        state.failures = new Map([...failures].filter(([, failure]) => failure.durable));

        next.set(key, state);
        queues.push({
          name: persona.name,
          workdir: persona.workdir,
          entries,
          activeGoalId: store?.activeGoalId ?? null,
          lastTurnComplete: store?.lastTurnComplete ?? null,
          turnStartedAt: heartbeat?.turnStartedAt ?? null,
          lastSeen: heartbeat?.lastSeen ?? null,
          sessionId: heartbeat?.sessionId ?? null,
          // The read above stamps the slot's hold instant when it hands back the last good reading
          // and clears it on a reading of its own, so a set instant is a held reading this tick.
          heartbeatHeld: state.heartbeat.heldSince !== null,
          readings,
          heldSince: state.store.heldSince,
          // Only the store's class is reported: the heartbeat's failures stay with its own hold.
          storeRefused: storeRefusal(state.store),
        });
      }

      states = next;
      return queues;
    },
  };
}
