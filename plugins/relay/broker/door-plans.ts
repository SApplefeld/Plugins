// The local door's reading of the plans on this host: one row per plan a roster persona's queue
// names, with the column that says where it stands. The door reads the roster, each persona's queue
// and each plan's document and brief itself, since it may run on a host with no web surface, and it
// works the column out from those records alone, so no reader moves a card and every reader of the
// door is told the same column.
//
// A plan has an entry on the design persona's goal tree while it is designed and another on its
// worker's while it is built, so the entries are grouped by plan stem, compared without case, and a
// group gives one row at most. The row reads a worker's entry where a worker holds one, since the
// worker's entry says where the plan stands once building has begun.
//
// A worker writes its plan in a linked worktree on the plan's branch, and the queue reader looks for
// a plan only in four folders under the persona's workdir. Where the files are not there, the plan
// and its brief are read from the plan's branch inside the workdir's own repository: a linked
// worktree shares its repository's branches, so the worker's last commit is there. The read is a
// bounded local one through the git runner the door is handed. On git 2.45 or later nothing is
// fetched; nothing is checked out and nothing is written, and a branch name reaches git only once `planBranchFault` has
// passed it, and only as one argument naming a fully qualified ref. A workdir is read from only where
// git names it as its repository's top level, since git run in a plain folder inside another
// repository reads that other repository's branches. Each plan read so costs up to three git calls
// beside the reading's one top-level check, and the first call that times out in a workdir ends its
// branch reads for the reading, so a workdir where git hangs costs a reading one timed-out call,
// however many plans it holds.
//
// A reading is reused for `DOOR_PLANS_REUSE_MS`: the roster, the queues, the status words and every
// document read for a row. The join to the open asks is made at each listing, from one read of each
// persona's open asks, so an ask answered leaves its row's Needs You column at the next listing. A
// read that throws keeps the last good reading and logs once, and logs again only after that same
// read has succeeded: the reading as a whole, one persona's asks, one plan's document, and, for a
// workdir, every failing branch read in it, whose one line waits until each of them has succeeded
// or is neither tried nor waiting on git. No log line carries a path, a branch or a plan name, since
// a workdir embeds the operator's account name.
//
// Every string a row carries is model-written text from this host's disk, screened here: a one-line
// field through `visible` and cut in code points at its bound, and a brief part's text with the
// invisible class stripped line by line.
//
// A reading also takes the kit's plan costs, where the broker hands a function that reads them, and
// joins them to each row by the group's whole stem compared without case. A row's `spend` and
// `estimate` carry numbers and one boolean only: the costs file's plan names are matched and never
// sent. The estimate is worked out from the `done` rows the listing kept, so it reads no document
// and prices nothing.
import { realpathSync } from "node:fs";
import path from "node:path";
import { comparablePath, initialEventState } from "./board/events.ts";
import { MAX_PLAN_FILE_BYTES, parsePlan, planStem, readPlanFile, statPlanFile } from "./board/plans.ts";
import type { PlanParse } from "./board/plans.ts";
import { planNameFor } from "./board/queues.ts";
import type { PersonaQueue, QueueEntry, QueuePlanReading } from "./board/queues.ts";
import type { RosterPersona, RosterReading } from "./board/roster.ts";
import { personaStatus } from "./board/status.ts";
import type { StatusWord } from "./board/status.ts";
import type { DoorOpenAsk } from "./door-asks.ts";
import type { PlanCostsReading } from "./door-plan-costs.ts";
import { sliceCodePoints, visible, withoutInvisible } from "./sanitize.ts";
import { MAX_BRIEF_FILE_BYTES, MAX_BRIEF_LABEL, briefPath, parseBrief, readBriefFile } from "./web/brief.ts";
import type { Brief, BriefFolder, BriefHold } from "./web/brief.ts";
import { LOCAL_READ, OVERFLOW } from "./web/git.ts";
import type { GitRunner } from "./web/git.ts";
import { planBranchFault } from "./web/rollout.ts";

/** A listing reuses a reading at most this old, in milliseconds by the reading's clock. */
export const DOOR_PLANS_REUSE_MS = 30_000;

/** The most rows a listing keeps whose column is not `done`. */
export const MAX_DOOR_PLAN_OPEN_ROWS = 40;

/** The most rows a listing keeps whose column is `done`, the newest by their entry's creation. */
export const MAX_DOOR_PLAN_DONE_ROWS = 20;

/** The most steps one row lists, in the document's order. */
export const MAX_DOOR_PLAN_STEPS = 60;

/** The bound in code points of a row's one-line fields: its plan, title, persona, a step's name and an ask's title. */
export const MAX_DOOR_PLAN_FIELD = 120;

/**
 * The fewest values of dollars for each section, one from each kept `done` row with a whole figure
 * and a section count, a listing needs before any row carries an estimate. A range drawn from one or
 * two plans would read as knowledge the host does not have.
 */
const MIN_DOOR_PLAN_ESTIMATE_SAMPLE = 5;

/**
 * Where a plan stands. `needs-you` is a plan not finished that an open ask of a persona holding it
 * is tied to; `building` is a worker on it, or stopped on it where `onHold` is true; `queued` is a
 * plan waiting for its worker; `designing` is the design persona on it; `done` is finished.
 */
export type DoorPlanColumn = "needs-you" | "building" | "queued" | "designing" | "done";

/** The order the columns are listed in. */
const COLUMN_ORDER: readonly DoorPlanColumn[] = ["needs-you", "building", "queued", "designing", "done"];

/** One part of a plan's brief: its label on one line and its text in lines. */
export type DoorPlanPart = { label: string; text: string };

/** One step of a plan: its section number, its name, and whether a Chapter registers it completed. */
export type DoorPlanStep = { number: number; name: string; done: boolean };

/** The open ask a row waits on: its id, and its title or, where it has none, its question. */
export type DoorPlanAsk = { id: string; title: string };

/**
 * What a plan has cost so far, as the kit's plan costs file states it: `dollars` at the vendor's
 * list prices, null where no turn of the plan ran on a priced model; `turns` the count of metered
 * turns; `partial` true where some of the plan's tokens or turns are not in `dollars`, so it is a
 * floor; and `asOf` when the kit wrote the file, in epoch milliseconds.
 */
export type DoorPlanSpend = { dollars: number | null; turns: number; partial: boolean; asOf: number };

/**
 * A range for what the whole plan costs, not for its sections left: its section count times the
 * lower and the upper quartile of dollars for each section over the listing's `done` rows with a
 * whole figure and a section count, each rounded to the cent. `from` is how many such rows there
 * were.
 */
export type DoorPlanEstimate = { low: number; high: number; from: number };

/**
 * One plan as the door lists it. `plan` is its stem; `title` its brief's title, else its goal
 * entry's title, else the stem; `summary` its brief's parts, empty with no brief; `stepsDone` and
 * `stepsTotal` the counts the queue reading holds, else the document's, else 0, the document's
 * also where a reading from the store alone holds no section count; `steps` the
 * document's sections, empty with no document; `persona` the persona whose entry the row reads;
 * `movedAt` when the document last moved, in epoch milliseconds, null with no document; `ask`
 * the open ask the plan waits on, null where it waits on none; `spend` what the costs file states
 * the plan has cost, null where the reading holds no costs or they do not name the plan; and
 * `estimate` the range `withEstimates` gives, null on a `done` row, on a row with no sections and
 * on every row while fewer than `MIN_DOOR_PLAN_ESTIMATE_SAMPLE` `done` rows have a whole figure
 * and a section count.
 */
export type DoorPlanRow = {
  plan: string;
  title: string;
  column: DoorPlanColumn;
  onHold: boolean;
  summary: DoorPlanPart[];
  stepsDone: number;
  stepsTotal: number;
  steps: DoorPlanStep[];
  persona: string;
  movedAt: number | null;
  ask: DoorPlanAsk | null;
  spend: DoorPlanSpend | null;
  estimate: DoorPlanEstimate | null;
};

/** A listing: the rows kept, and how many rows whose column is not `done` were left out. */
export type DoorPlanList = { plans: DoorPlanRow[]; dropped: number };

export type DoorPlansOptions = {
  /** The roster's personas and its design persona, read whole at each reading. */
  roster: () => RosterReading;
  /** The queues of those personas, from a queue reader of the door's own. */
  queues: (personas: readonly RosterPersona[]) => readonly PersonaQueue[];
  /** The open asks of one roster persona that no handled mark hides, read at each listing. */
  asks: (lineage: string) => readonly DoorOpenAsk[];
  /** The git runner a plan branch is read through, injected so a test records or answers the calls. */
  git: GitRunner;
  /** The clock a reading's age and the status words are measured by, in milliseconds. */
  now?: () => number;
  /**
   * Takes a log line. A failed read writes one, and none again for that read until it succeeds. A
   * reading made without it logs nothing.
   */
  log?: (line: string) => void;
  /**
   * The kit's plan costs, or null where there are none, read once for each reading and held with
   * it. A reading made without it, or whose call throws, holds no costs, so every row's `spend` and
   * `estimate` are null.
   */
  costs?: () => PlanCostsReading | null;
};

export type DoorPlans = {
  /**
   * The plans on this host, by column in `COLUMN_ORDER`, the open columns in the order the entries
   * were met and `done` newest first, at most `MAX_DOOR_PLAN_OPEN_ROWS` open rows and
   * `MAX_DOOR_PLAN_DONE_ROWS` done ones.
   */
  list: () => Promise<DoorPlanList>;
};

/** One queue entry that names a plan, as met in roster order and then queue order. */
type Met = {
  persona: RosterPersona;
  design: boolean;
  entry: QueueEntry;
  word: StatusWord;
  reading: QueuePlanReading | undefined;
  /** The plan file name the entry names, by the queue reader's own rule. */
  name: string;
  /** Where the entry was met among every entry of the reading. */
  at: number;
};

/** One plan's entries: the entry its row reads, and every persona's entries in the group. */
type Group = {
  /** The plan stem, case-folded, the group is keyed by. */
  key: string;
  read: Met;
  /** The entry ids each persona holding an entry in the group holds there, in roster order. */
  holders: ReadonlyMap<string, ReadonlySet<string>>;
};

/** A plan's document as found: its parse, its brief, and when it last moved. */
type Found = { parse: PlanParse; brief: Brief | null; movedAt: number };

/**
 * A reading: the groups in the order their read entries were met, each group's document once read,
 * the workdirs where a branch read's git call timed out, which the reading asks no more, and the
 * plan costs read with it, or null.
 */
type Reading = { groups: readonly Group[]; documents: Map<string, Promise<Found | null>>; stuck: Set<string>; costs: PlanCostsReading | null };

/**
 * A branch read's answer, and how it stands: `holds` for the commit; `absent`, a plan the commit
 * does not hold, for this reading alone and no failure; `failed`, a failure, for this call alone;
 * `timeout`, a failure where git did not answer in time, for this call alone.
 */
type BranchFound = { found: Found | null; outcome: "holds" | "absent" | "failed" | "timeout" };

/** A field screened as one line: `visible`, then cut plainly at `limit` code points. */
function screenedLine(value: string, limit: number): string {
  return sliceCodePoints(visible(value), limit);
}

/** The message of a git runner's error, which names its kind alone. */
function kindOf(error: unknown): string {
  return error instanceof Error ? error.message : "unknown";
}

/**
 * The entry a group's row reads, from its entries in the order met: the first worker entry whose
 * word is not `done`, else the first worker entry; with no worker entry, the design persona's first
 * entry whose word is not `done`, else its first.
 */
function readEntry(entries: readonly Met[]): Met {
  const workers = entries.filter((met) => !met.design);
  const from = workers.length > 0 ? workers : entries;
  return from.find((met) => met.word !== "done") ?? (from[0] as Met);
}

/**
 * The column a worker's word gives, with whether the plan is on hold. Blocked and stalled are
 * building on hold, since the reason a plan stopped is the fleet's free text and is not sent.
 */
function workerColumn(word: StatusWord): { column: DoorPlanColumn; onHold: boolean } {
  switch (word) {
    case "done":
      return { column: "done", onHold: false };
    case "in flight":
    case "started, parked":
      return { column: "building", onHold: false };
    case "blocked":
    case "stalled":
      return { column: "building", onHold: true };
    case "up next":
    case "queued":
      return { column: "queued", onHold: false };
  }
}

/** Whether a document's own `Status:` value says its plan was abandoned. */
function abandonedStatus(status: string): boolean {
  return status.trim().toLowerCase() === "abandoned";
}

/** Whether a document found says its plan was abandoned. */
function abandoned(found: Found | null): boolean {
  return found !== null && abandonedStatus(found.parse.status);
}

/** The read of whether a workdir is its repository's top level, among the branch reads of that workdir. */
const TOP_LEVEL_READ = "\u0000top-level";

/**
 * Whether `ask` is tied to the group: its `nodeId` is an entry the persona holds in the group, or
 * the last segment of its `planPath`, split on both separators, has the group's stem compared
 * without case.
 */
function tied(ask: DoorOpenAsk, ids: ReadonlySet<string>, key: string): boolean {
  if (ask.nodeId !== null && ids.has(ask.nodeId)) return true;
  if (ask.planPath === null) return false;
  const segments = ask.planPath.split(/[\\/]/);
  const last = segments[segments.length - 1] ?? "";
  return last !== "" && planStem(last).toLowerCase() === key;
}

/** A value rounded to the cent. */
function cents(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * `rows` with each row's `estimate` set, in the same order. The sample is one value for each `done`
 * row whose `spend` is a whole figure, `dollars` above 0 and `partial` false, and whose `stepsTotal`
 * is 1 or more: its dollars divided by its `stepsTotal`. With fewer than
 * `MIN_DOOR_PLAN_ESTIMATE_SAMPLE` values every row's `estimate` is null. Otherwise, with the `n`
 * values sorted from least to greatest, the low value is the one at index `floor((n - 1) / 4)` and
 * the high the one at `ceil(3 * (n - 1) / 4)`, nothing interpolated, and a row not `done` whose
 * `stepsTotal` is 1 or more carries each times its `stepsTotal`, rounded to the cent, with `from`
 * as `n`. A `done` row and a row with no sections carry null. The range is for the whole plan, not
 * for the sections left.
 */
export function withEstimates(rows: readonly DoorPlanRow[]): DoorPlanRow[] {
  const values: number[] = [];
  for (const row of rows) {
    const { spend } = row;
    if (row.column !== "done" || row.stepsTotal < 1 || spend === null || spend.partial) continue;
    if (spend.dollars === null || !(spend.dollars > 0)) continue;
    values.push(spend.dollars / row.stepsTotal);
  }
  const n = values.length;
  if (n < MIN_DOOR_PLAN_ESTIMATE_SAMPLE) return rows.map((row) => ({ ...row, estimate: null }));
  values.sort((left, right) => left - right);
  const low = values[Math.floor((n - 1) / 4)];
  const high = values[Math.ceil((3 * (n - 1)) / 4)];
  return rows.map((row) => ({
    ...row,
    estimate: row.column === "done" || row.stepsTotal < 1 ? null : { low: cents(low * row.stepsTotal), high: cents(high * row.stepsTotal), from: n },
  }));
}

/** Makes the door's reading of plans. Called once for a broker process, so one reading is reused. */
export function createDoorPlans(options: DoorPlansOptions): DoorPlans {
  const now = options.now ?? Date.now;
  const log = options.log ?? ((): void => {});
  const { git } = options;
  // The last good reading, and when the latest reading was tried, whether or not it read well.
  let held: Reading | null = null;
  let triedAt: number | null = null;
  let loggedReading = false;
  // The plans, by group key, whose document read threw and has been logged.
  const loggedDocument = new Set<string>();
  // The last good open asks of each persona, so a persona whose asks fail to read keeps its join.
  const heldAsks = new Map<string, readonly DoorOpenAsk[]>();
  // The personas whose asks read threw and has been logged.
  const loggedAsks = new Set<string>();
  // For each workdir with a failing branch read, those reads: the top-level check, and each branch
  // and plan name read there. The workdir logs once when its first read fails, and is clear again
  // only when every one of them has succeeded or been let go.
  const failingBranch = new Map<string, Set<string>>();
  // The branch reads tried in each workdir while the current reading stands, each marked when its
  // read starts, before any git call. When the next reading starts, a failing read is let go where
  // the current reading did not try it and no call of it is waiting on git, so a plan no longer
  // read leaves no read standing that keeps its workdir's next failure from logging. A read's
  // answer marks nothing, so a late one keeps no read for the next reading.
  let triedBranch = new Map<string, Set<string>>();
  // For each workdir, the branch reads waiting on git, each with how many calls of it are waiting,
  // whichever reading started them. A read is counted from the start of its call until it answers,
  // and leaves the map at zero. A failing read counted here is never let go, so a read waiting
  // across reading starts that fails late finds its workdir still failing and logs nothing more.
  const waitingBranch = new Map<string, Map<string, number>>();
  // Whether each workdir is its repository's top level, asked once for each reading.
  let topLevels = new Map<string, Promise<boolean>>();
  // Brief files and branch reads, each held by the reading that last used it and the one before,
  // so a file or a commit that has not moved is not read again and one no longer named is let go.
  // `keepFiles` holds a branch read on through readings that do not learn its branch's commit.
  let briefs = new Map<string, BriefHold>();
  let briefsBefore = new Map<string, BriefHold>();
  let branches = new Map<string, Promise<BranchFound>>();
  let branchesBefore = new Map<string, Promise<BranchFound>>();

  /**
   * The roster, the queues and the status words, grouped by plan, the groups in the order their read
   * entries were met. Throws where any of those reads throws.
   */
  function groupsNow(at: number): Group[] {
    const { personas, designPersona } = options.roster();
    const queues = options.queues(personas);
    // A host with no events file gives the status rule this empty state, and the door reads none.
    const events = initialEventState();
    const grouped = new Map<string, Met[]>();
    let count = 0;
    for (const queue of queues) {
      const persona: RosterPersona = { name: queue.name, workdir: queue.workdir };
      const design = designPersona !== null && queue.name === designPersona;
      // A store that wrote two goals under one id gives the first the reading, as the queue reader does.
      const byId = new Map<string, QueueEntry>();
      for (const entry of queue.entries) if (!byId.has(entry.id)) byId.set(entry.id, entry);
      for (const status of personaStatus(queue, events, at).entries) {
        const entry = byId.get(status.id);
        if (entry === undefined) continue;
        const name = planNameFor(entry);
        if (name === null) continue;
        const key = planStem(name).toLowerCase();
        const met: Met = { persona, design, entry, word: status.word, reading: queue.readings.get(entry.id), name, at: count };
        count += 1;
        const group = grouped.get(key);
        if (group === undefined) grouped.set(key, [met]);
        else group.push(met);
      }
    }
    const groups: Group[] = [];
    for (const [key, entries] of grouped) {
      const holders = new Map<string, Set<string>>();
      for (const met of entries) {
        const ids = holders.get(met.persona.name);
        if (ids === undefined) holders.set(met.persona.name, new Set([met.entry.id]));
        else ids.add(met.entry.id);
      }
      groups.push({ key, read: readEntry(entries), holders });
    }
    return groups.sort((left, right) => left.read.at - right.read.at);
  }

  /**
   * The plan costs for a new reading, or null where none were handed or the call throws. A throw is
   * the costs reader's own to log, so it is dropped here unlogged and never fails the reading.
   */
  function costsNow(): PlanCostsReading | null {
    if (options.costs === undefined) return null;
    try {
      return options.costs();
    } catch {
      return null;
    }
  }

  /**
   * Takes a new reading and holds it for the listings that follow. A read that throws leaves the
   * last good reading standing, or none, and logs one line until a reading succeeds, its error
   * dropped unread, since it can quote a path.
   */
  function fresh(at: number): Reading | null {
    triedAt = at;
    let groups: Group[];
    try {
      groups = groupsNow(at);
    } catch {
      if (!loggedReading) log("local door: the plans could not be read, the last good reading stands");
      loggedReading = true;
      return held;
    }
    loggedReading = false;
    briefsBefore = briefs;
    briefs = new Map();
    branchesBefore = branches;
    branches = new Map();
    topLevels = new Map();
    // A failing read stands where the outgoing reading tried it or a call of it is still waiting
    // on git, and is let go otherwise.
    for (const [workdir, failing] of failingBranch) {
      const tried = triedBranch.get(workdir);
      const waiting = waitingBranch.get(workdir);
      for (const read of failing) if (tried?.has(read) !== true && waiting?.has(read) !== true) failing.delete(read);
      if (failing.size === 0) failingBranch.delete(workdir);
    }
    triedBranch = new Map();
    held = { groups, documents: new Map(), stuck: new Set(), costs: costsNow() };
    return held;
  }

  /**
   * The held reading, or none, where the latest reading was tried recently enough to reuse, else a
   * new one. A reading that failed is not tried again inside that time either.
   */
  function current(): Reading | null {
    const at = now();
    if (triedAt !== null) {
      // An age below zero is a clock set back, and is no reading to keep listing from.
      const age = at - triedAt;
      if (age >= 0 && age <= DOOR_PLANS_REUSE_MS) return held;
    }
    return fresh(at);
  }

  /**
   * The open asks of `lineage`, or its last good ones where the read throws. A throwing read logs
   * once for the persona, and again only after that persona's asks have read.
   */
  function asksOf(lineage: string): readonly DoorOpenAsk[] {
    try {
      const asks = options.asks(lineage);
      heldAsks.set(lineage, asks);
      loggedAsks.delete(lineage);
      return asks;
    } catch {
      if (!loggedAsks.has(lineage)) log("local door: the asks for the plans could not be read, the last good reading stands");
      loggedAsks.add(lineage);
      return heldAsks.get(lineage) ?? [];
    }
  }

  /** The open asks of every persona holding an entry in a group of `reading`, each persona's read once. */
  function asksNow(reading: Reading): Map<string, readonly DoorOpenAsk[]> {
    const asks = new Map<string, readonly DoorOpenAsk[]>();
    for (const group of reading.groups) {
      for (const lineage of group.holders.keys()) if (!asks.has(lineage)) asks.set(lineage, asksOf(lineage));
    }
    return asks;
  }

  /**
   * The first brief among `folders` under `workdir` for `stem`: a folder whose file is absent or
   * gives no brief passes to the next. A file is held at the stat it was read at.
   */
  function briefIn(workdir: string, folders: readonly BriefFolder[], stem: string): Brief | null {
    for (const folder of folders) {
      const file = briefPath(workdir, folder, stem);
      const hold = readBriefFile(file, briefs.get(file) ?? briefsBefore.get(file));
      if (hold === null) continue;
      briefs.set(file, hold);
      if (hold.brief !== null) return hold.brief;
    }
    return null;
  }

  /** Notes that the current reading tried the branch read `read` in `workdir`. */
  function branchTried(workdir: string, read: string): void {
    const tried = triedBranch.get(workdir);
    if (tried === undefined) triedBranch.set(workdir, new Set([read]));
    else tried.add(read);
  }

  /** Counts one more call of the branch read `read` in `workdir` waiting on git. */
  function branchWaits(workdir: string, read: string): void {
    const waiting = waitingBranch.get(workdir);
    if (waiting === undefined) waitingBranch.set(workdir, new Map([[read, 1]]));
    else waiting.set(read, (waiting.get(read) ?? 0) + 1);
  }

  /** Counts one call of the branch read `read` in `workdir` as answered, dropping a count at zero. */
  function branchAnswered(workdir: string, read: string): void {
    const waiting = waitingBranch.get(workdir);
    if (waiting === undefined) return;
    const count = (waiting.get(read) ?? 0) - 1;
    if (count > 0) {
      waiting.set(read, count);
      return;
    }
    waiting.delete(read);
    if (waiting.size === 0) waitingBranch.delete(workdir);
  }

  /**
   * Notes that the branch read `read` failed in `workdir`. The workdir logs where it had no failing
   * read, so it logs once however many of its reads fail and however often.
   */
  function branchFailed(workdir: string, read: string): void {
    const failing = failingBranch.get(workdir);
    if (failing !== undefined) {
      failing.add(read);
      return;
    }
    failingBranch.set(workdir, new Set([read]));
    log("local door: a plan branch could not be read, the plan shows with no document");
  }

  /** Notes that the branch read `read` succeeded in `workdir`, which clears that read alone. */
  function branchRead(workdir: string, read: string): void {
    const failing = failingBranch.get(workdir);
    if (failing === undefined) return;
    failing.delete(read);
    if (failing.size === 0) failingBranch.delete(workdir);
  }

  /**
   * Keeps the files held for the plan `name` in `workdir` for the next reading, where this one could
   * not learn which commit the plan's branch is at.
   */
  function keepFiles(workdir: string, name: string): void {
    for (const [key, files] of branchesBefore) {
      if (key.startsWith(`${workdir}\u0000`) && key.endsWith(`\u0000${name}`) && !branches.has(key)) branches.set(key, files);
    }
  }

  /**
   * Whether git names `workdir` as its repository's top level, asked once for each reading. A plain
   * folder inside another repository is not one, and neither is a folder in no repository. The top
   * level git prints is compared with the real path the git runner hands git, the way the event
   * reader compares roots.
   */
  function topLevel(workdir: string): Promise<boolean> {
    let answer = topLevels.get(workdir);
    if (answer === undefined) {
      answer = (async (): Promise<boolean> => {
        let real: string;
        try {
          real = realpathSync(workdir);
        } catch {
          return false;
        }
        let printed: string;
        try {
          printed = await git(workdir, ["rev-parse", "--show-toplevel"], LOCAL_READ);
        } catch {
          return false;
        }
        const top = printed.trim();
        return top !== "" && comparablePath(path.resolve(top)) === comparablePath(real);
      })();
      topLevels.set(workdir, answer);
    }
    return answer;
  }

  /**
   * The plan and its brief at `commit`, each read with `cat-file blob` as one argument naming the
   * commit and the path. A plan read that exits 128 gives no document for this reading alone and is
   * no failure: git exits so for a path the commit does not hold, the common case, and also for a
   * fatal such as a missing object, so a later reading tries again. A plan past
   * `MAX_PLAN_FILE_BYTES` or cut by the runner, and one that is no plan, give no document, and that
   * answer holds for the commit. A brief the commit does not hold, one past `MAX_BRIEF_FILE_BYTES`
   * and one that is no brief give no brief. Any other failure gives no document for this call alone.
   */
  async function atCommit(workdir: string, commit: string, movedAt: number, name: string, stem: string): Promise<BranchFound> {
    let plan: string;
    try {
      plan = await git(workdir, ["cat-file", "blob", `${commit}:docs/plans/${name}`], LOCAL_READ);
    } catch (error) {
      const kind = kindOf(error);
      if (kind === "exit 128") return { found: null, outcome: "absent" };
      if (kind === OVERFLOW) return { found: null, outcome: "holds" };
      return { found: null, outcome: kind === "timeout" ? "timeout" : "failed" };
    }
    if (Buffer.byteLength(plan, "utf8") > MAX_PLAN_FILE_BYTES) return { found: null, outcome: "holds" };
    const parse = parsePlan(plan);
    if (parse === null) return { found: null, outcome: "holds" };
    let brief: Brief | null = null;
    try {
      const text = await git(workdir, ["cat-file", "blob", `${commit}:docs/briefs/${stem}.md`], LOCAL_READ);
      brief = Buffer.byteLength(text, "utf8") > MAX_BRIEF_FILE_BYTES ? null : parseBrief(text);
    } catch (error) {
      const kind = kindOf(error);
      if (kind !== "exit 128" && kind !== OVERFLOW) return { found: { parse, brief: null, movedAt }, outcome: kind === "timeout" ? "timeout" : "failed" };
    }
    return { found: { parse, brief, movedAt }, outcome: "holds" };
  }

  /**
   * The document on the plan branch `branch` of the repository whose top level is `workdir`:
   * `refs/heads/<branch>` resolved by its exact name, else `refs/remotes/origin/<branch>`, in one
   * `for-each-ref` that also gives the commit's time, and then the files at that commit. A commit
   * already read is not read again, so a branch that has not moved costs the one ref resolution
   * beside the reading's one top-level check of the workdir. A workdir that is not its repository's
   * top level reaches no ref read, and the branch read stands as failing beside the check. It, a
   * failed git call and a ref that is absent give no document, and each is a failing branch read of
   * the workdir until that same read succeeds or is let go. A plan read that `atCommit` answers as
   * absent gives no document and is no failing read.
   * The top-level check and the branch read are marked tried here, before the first git call, in the
   * reading that stands when the call starts, and each is counted as waiting on git from then until
   * it answers, the check when its answer is in and the branch read on every way out of this call.
   * A ref resolution or a file read that times out adds the workdir to `stuck`, the set of the
   * reading this call reads for, and no other failure does. A call that starts in a workdir `stuck`
   * holds gives no document and reaches no git call. It stands as a failing read of a workdir that
   * has one, with no line of its own, so a workdir where git hangs on another plan at each reading
   * logs once. Where the branch's commit is not learned, the files held for the plan stay held.
   */
  async function onBranch(workdir: string, branch: string, name: string, stem: string, stuck: Set<string>): Promise<Found | null> {
    const read = `${branch}\u0000${name}`;
    if (stuck.has(workdir)) {
      branchTried(workdir, read);
      failingBranch.get(workdir)?.add(read);
      keepFiles(workdir, name);
      return null;
    }
    branchTried(workdir, TOP_LEVEL_READ);
    branchTried(workdir, read);
    branchWaits(workdir, TOP_LEVEL_READ);
    branchWaits(workdir, read);
    try {
      let top: boolean;
      try {
        top = await topLevel(workdir);
      } finally {
        branchAnswered(workdir, TOP_LEVEL_READ);
      }
      if (!top) {
        keepFiles(workdir, name);
        branchFailed(workdir, TOP_LEVEL_READ);
        failingBranch.get(workdir)?.add(read);
        return null;
      }
      branchRead(workdir, TOP_LEVEL_READ);
      const heads = `refs/heads/${branch}`;
      const remote = `refs/remotes/origin/${branch}`;
      let listing: string;
      try {
        listing = await git(workdir, ["for-each-ref", "--format=%(refname)%09%(objectname)%09%(committerdate:unix)", heads, remote], LOCAL_READ);
      } catch (error) {
        if (kindOf(error) === "timeout") stuck.add(workdir);
        keepFiles(workdir, name);
        branchFailed(workdir, read);
        return null;
      }
      const tips = new Map<string, { commit: string; seconds: number }>();
      for (const line of listing.split(/\r?\n/)) {
        const [refname = "", commit = "", seconds = ""] = line.split("\t");
        if ((refname === heads || refname === remote) && /^[0-9a-f]{40,64}$/.test(commit)) {
          tips.set(refname, { commit, seconds: Number(seconds) });
        }
      }
      const tip = tips.get(heads) ?? tips.get(remote);
      if (tip === undefined) {
        branchFailed(workdir, read);
        return null;
      }
      const ref = tips.has(heads) ? heads : remote;
      const key = `${workdir}\u0000${ref}\u0000${tip.commit}\u0000${name}`;
      let files = branches.get(key) ?? branchesBefore.get(key);
      if (files === undefined) {
        const movedAt = Number.isFinite(tip.seconds) ? tip.seconds * 1000 : 0;
        files = atCommit(workdir, tip.commit, movedAt, name, stem);
      }
      branches.set(key, files);
      const answer = await files;
      if (answer.outcome !== "holds") {
        if (branches.get(key) === files) branches.delete(key);
        if (branchesBefore.get(key) === files) branchesBefore.delete(key);
      }
      if (answer.outcome === "timeout") stuck.add(workdir);
      if (answer.outcome === "failed" || answer.outcome === "timeout") branchFailed(workdir, read);
      else branchRead(workdir, read);
      return answer.found;
    } finally {
      branchAnswered(workdir, read);
    }
  }

  /**
   * The document for the entry a row reads. A parsed queue reading is the document, with its brief
   * from the live folder, else the archived one. An archived reading's file is read here, under the
   * plan file cap, with its brief from the archived folder, else the live one. A reading from the
   * store alone, or none, is read from the entry's plan branch where `planBranchFault` passes its
   * name, and gives no document otherwise. `stuck` is the reading's set of stuck workdirs.
   */
  async function documentFor(met: Met, stuck: Set<string>): Promise<Found | null> {
    const { reading } = met;
    const { workdir } = met.persona;
    const stem = planStem(met.name);
    if (reading !== undefined && !reading.archived && reading.fromStore !== true) {
      return { parse: reading, brief: briefIn(workdir, ["live", "archived"], stem), movedAt: reading.mtimeMs };
    }
    if (reading !== undefined && reading.archived) {
      // The stat is taken before the read, so the time names bytes no newer than those parsed.
      const stat = statPlanFile(reading.path, true);
      if (stat === null) return null;
      const text = readPlanFile(reading.path);
      if ("failed" in text) return null;
      const parse = parsePlan(text.text);
      if (parse === null) return null;
      return { parse, brief: briefIn(workdir, ["archived", "live"], stem), movedAt: stat.mtimeMs };
    }
    const { branch } = met.entry;
    if (branch === undefined || planBranchFault(branch) !== null) return null;
    return onBranch(workdir, branch, met.name, stem, stuck);
  }

  /**
   * The group's document, read once for the reading. A read that throws gives none and logs once
   * for the plan, and again only after that plan's document has read.
   */
  function documentOf(reading: Reading, group: Group): Promise<Found | null> {
    let found = reading.documents.get(group.key);
    if (found === undefined) {
      found = documentFor(group.read, reading.stuck).then(
        (document) => {
          loggedDocument.delete(group.key);
          return document;
        },
        () => {
          if (!loggedDocument.has(group.key)) log("local door: a plan's document could not be read, the plan shows with no document");
          loggedDocument.add(group.key);
          return null;
        },
      );
      reading.documents.set(group.key, found);
    }
    return found;
  }

  /**
   * The oldest open ask tied to the group among those of every persona holding an entry in it, by
   * `openedAt`, an ask with none counting as newest and the ledger's order settling a tie, or null.
   * `asks` is the listing's one read of each persona's open asks.
   */
  function askFor(group: Group, asks: ReadonlyMap<string, readonly DoorOpenAsk[]>): DoorPlanAsk | null {
    let best: { ask: DoorOpenAsk; at: number } | null = null;
    for (const [lineage, ids] of group.holders) {
      for (const ask of asks.get(lineage) ?? []) {
        if (!tied(ask, ids, group.key)) continue;
        const at = ask.openedAt ?? Number.POSITIVE_INFINITY;
        if (best === null || at < best.at) best = { ask, at };
      }
    }
    if (best === null) return null;
    return { id: best.ask.id, title: screenedLine(best.ask.title ?? best.ask.question, MAX_DOOR_PLAN_FIELD) };
  }

  /**
   * The row for a group, from its column, its document and the reading's costs. Its `spend` is
   * joined by the group's key, the whole stem lowercased, never by the row's `plan`, which is cut at
   * its bound. Its `estimate` is null here, and `withEstimates` sets it over the listing's rows.
   */
  function rowOf(group: Group, column: DoorPlanColumn, onHold: boolean, ask: DoorPlanAsk | null, found: Found | null, costs: PlanCostsReading | null): DoorPlanRow {
    const { entry, reading, name } = group.read;
    const stem = planStem(name);
    // A store-only reading with no section count names no total, so a document found counts both.
    const totalless = reading !== undefined && !reading.archived && reading.fromStore === true && reading.sections === 0 && found !== null;
    const counted = reading !== undefined && !reading.archived && !totalless ? reading : (found?.parse ?? null);
    const title = [found?.brief?.title ?? "", entry.title, stem]
      .map((value) => screenedLine(value, MAX_DOOR_PLAN_FIELD))
      .find((value) => value !== "");
    const figures = costs?.plans.get(group.key);
    return {
      plan: screenedLine(stem, MAX_DOOR_PLAN_FIELD),
      title: title ?? "",
      column,
      onHold,
      summary: (found?.brief?.parts ?? []).map((part) => ({
        label: screenedLine(part.label, MAX_BRIEF_LABEL),
        text: withoutInvisible(part.text),
      })),
      stepsDone: counted?.completed ?? 0,
      stepsTotal: counted?.sections ?? 0,
      steps: (found?.parse.sectionList ?? []).slice(0, MAX_DOOR_PLAN_STEPS).map((section) => ({
        number: section.number,
        name: screenedLine(section.name, MAX_DOOR_PLAN_FIELD),
        done: section.done,
      })),
      persona: screenedLine(group.read.persona.name, MAX_DOOR_PLAN_FIELD),
      movedAt: found?.movedAt ?? null,
      ask,
      spend:
        costs === null || figures === undefined
          ? null
          : { dollars: figures.dollars, turns: figures.turns, partial: figures.partial, asOf: costs.asOf },
      estimate: null,
    };
  }

  return {
    async list() {
      const reading = current();
      if (reading === null) return { plans: [], dropped: 0 };
      const asks = asksNow(reading);

      // Each group's column. A parsed reading's own status leaves an abandoned plan out here, with
      // no read. Only a design persona's finished entry with no archived reading needs its document
      // to say its column, so that document is read here, ahead of the cut. Every archived reading
      // is worded `done`, so its column is `done` and the walk after the sort reads it.
      type Placed = { group: Group; column: DoorPlanColumn; onHold: boolean; ask: DoorPlanAsk | null };
      const placed: Placed[] = [];
      for (const group of reading.groups) {
        const { read } = group;
        const from = read.reading;
        if (from !== undefined && !from.archived && from.fromStore !== true && abandonedStatus(from.status)) continue;
        let column: DoorPlanColumn;
        let onHold = false;
        if (!read.design) {
          ({ column, onHold } = workerColumn(read.word));
        } else if (read.word !== "done") {
          column = "designing";
        } else if (read.reading !== undefined && read.reading.archived) {
          column = "done";
        } else {
          const found = await documentOf(reading, group);
          if (found === null || abandoned(found)) continue;
          column = found.parse.terminal ? "done" : "queued";
        }
        let ask: DoorPlanAsk | null = null;
        if (column !== "done") {
          ask = askFor(group, asks);
          if (ask !== null) {
            column = "needs-you";
            onHold = false;
          }
        }
        placed.push({ group, column, onHold, ask });
      }

      // The open columns keep the order the entries were met in; `done` is newest first by the
      // read entry's creation, an entry without one last. The sort is stable.
      const rank = (column: DoorPlanColumn): number => COLUMN_ORDER.indexOf(column);
      const created = (item: Placed): number => item.group.read.entry.createdAt ?? Number.NEGATIVE_INFINITY;
      placed.sort((left, right) => {
        const byColumn = rank(left.column) - rank(right.column);
        if (byColumn !== 0) return byColumn;
        if (left.column !== "done") return left.group.read.at - right.group.read.at;
        const leftAt = created(left);
        const rightAt = created(right);
        return leftAt === rightAt ? 0 : leftAt > rightAt ? -1 : 1;
      });
      const open = placed.filter((item) => item.column !== "done");
      // The `done` rows, newest first, until the bound is filled. An archived reading's document is
      // read as its row comes up, and an abandoned one takes no place, so a row past the bound is
      // never read.
      const done: Placed[] = [];
      for (const item of placed) {
        if (done.length >= MAX_DOOR_PLAN_DONE_ROWS) break;
        if (item.column !== "done") continue;
        const from = item.group.read.reading;
        if (from !== undefined && from.archived && abandoned(await documentOf(reading, item.group))) continue;
        done.push(item);
      }
      const kept = [...open.slice(0, MAX_DOOR_PLAN_OPEN_ROWS), ...done];

      // The documents of the rows kept, read one after another, the held ones costing nothing. A
      // document read from a branch is known only here, so its abandoned plan leaves a place empty.
      const plans: DoorPlanRow[] = [];
      for (const item of kept) {
        const found = await documentOf(reading, item.group);
        if (abandoned(found)) continue;
        plans.push(rowOf(item.group, item.column, item.onHold, item.ask, found, reading.costs));
      }
      // The estimate reads the rows kept, so its sample is at most the `done` bound and reads no
      // document of its own.
      return { plans: withEstimates(plans), dropped: Math.max(0, open.length - MAX_DOOR_PLAN_OPEN_ROWS) };
    },
  };
}
