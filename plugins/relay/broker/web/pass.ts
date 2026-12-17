// The web surface's pass: the timer that runs the readers the views draw on, and the store of what
// each of them last read.
//
// The readers run here, on this surface's own timer, and never per request: the plans sweep opens up
// to 64 files per root, and two devices polling every few seconds would otherwise run it a dozen
// times a minute. The Discord board card runs the same readers on a timer of its own that exists only
// inside the Discord block; this one must outlive Discord, so the two share nothing.
//
// Each source keeps its own last good reading with the time it was read. A source whose read throws,
// or returns a reading it marks unusable, is recorded as held: the pass keeps the value it had and
// the views say so. Once the rollout source has read well, its `outside` list alone still follows each
// held cycle the reader completes. One source failing never touches another, and never fails the pass
// or a request.
// A source that has never read well has a null value and is held until it does, which is every source
// before the first pass.
//
// Nothing a failed reader throws is logged or carried: an error can quote the path or the text it was
// reading. A source going from read to held is logged once, by name, and again only after it has read
// well in between.
import path from "node:path";
import { comparablePath, initialEventState, initialTimelineEventState, readEvents, readTimelineEvents } from "../board/events.ts";
import type { EventReaderState, ReadEventsResult, ReadTimelineEventsResult, TimelineReaderState } from "../board/events.ts";
import { sweepArchivedPlans, sweepPlans, statPlanFile } from "../board/plans.ts";
import type {
  PlanDirectoryListing,
  PlanFailureReason,
  PlanParse,
  PlanReading,
  PlanSweep,
  SweepPlansOptions,
} from "../board/plans.ts";
import { HEARTBEAT_FILE_NAME, createQueueReader } from "../board/queues.ts";
import type { PersonaQueue } from "../board/queues.ts";
import { createRosterReader } from "../board/roster.ts";
import type { RosterPersona } from "../board/roster.ts";
import { relayState } from "../board/status.ts";
import type { RelayLookup } from "../board/status.ts";
import { EVENT_DRAIN_WINDOWS } from "../board/thread.ts";
import { createLedgerReader } from "../decisions/ledger.ts";
import type { LedgerReading } from "../decisions/ledger.ts";
import type { StateThresholds, ViewSignals } from "../discord/state.ts";
import type { SessionRecord } from "../registry.ts";
import { accountsWithLogins, readUsage } from "../usage/cache.ts";
import type { UsageAccount, UsageReading } from "../usage/cache.ts";
import type { BrokerConfig } from "../config.ts";
import { readBriefFile } from "./brief.ts";
import type { Brief, BriefHold } from "./brief.ts";
import { foldRootName } from "./config.ts";
import { readDirection } from "./direction.ts";
import type { DirectionReading } from "./direction.ts";
import { installedPluginsPath, readInstalledPlugins } from "./plugins.ts";
import type { InstalledRelease } from "./plugins.ts";
import { provenDirOf, readProven } from "./proven.ts";
import type { ProvenReading } from "./proven.ts";
import { createRolloutReader } from "./rollout.ts";
import type { RolloutReader, RolloutState } from "./rollout.ts";
import { SOURCES, blockedKeys, planIndex } from "./views.ts";
import type { PlansReading, QueueReading, Reading, Readings, RolloutReading, SourceName } from "./views.ts";

/** What a read returns when it got no usable reading and threw nothing, so the source is held. */
export const UNREADABLE = Symbol("unreadable");

/**
 * The reads one pass makes, ten of the eleven `SOURCES`, since the registry is read at each request.
 * Each is a seam a test replaces; `webPassSources` is production's.
 */
export type PassSources = {
  roster: () => readonly RosterPersona[];
  queues: (personas: readonly RosterPersona[]) => readonly PersonaQueue[];
  ledger: (personas: readonly RosterPersona[]) => readonly LedgerReading[];
  /** The live and archived plans under `roots`, the root list the pass hands its sweep. */
  plans: (roots: readonly string[]) => PlansReading;
  events: (previous: EventReaderState, roots: readonly string[]) => ReadEventsResult;
  /** The timeline fold over the same events file, on an offset of its own. */
  timeline: (previous: TimelineReaderState) => ReadTimelineEventsResult;
  usage: () => UsageReading;
  /**
   * The login watch's map, joined by the pass onto the usage accounts after the read, the held ones
   * included, so the views always carry the watch's current expiries. Absent where no watch runs, and
   * then every account's expiry stays null.
   */
  logins?: () => ReadonlyMap<number, number>;
  /** The relay plugin's release from the harness's install record, or `UNREADABLE` where it gave none. */
  plugins: () => InstalledRelease | typeof UNREADABLE;
  /**
   * The direction ledgers, or `UNREADABLE` where a file that exists could not be used. An absent
   * file is a reading with no items, not a failure.
   */
  direction: () => DirectionReading | typeof UNREADABLE;
  /**
   * The kit manager's folder, or `UNREADABLE` where it exists and cannot be listed. An absent folder
   * is a reading that says so, not a failure.
   */
  proven: () => ProvenReading | typeof UNREADABLE;
  /** Modification time of a persona's heartbeat file, null where there is none. */
  heartbeatAt: (workdir: string) => number | null;
  /**
   * The rollout reader, whose `read` runs its git calls off the tick and hands back the last
   * computed rows. The reader itself, not its read alone, so a route can re-fetch one repository.
   */
  rollout: RolloutReader;
};

export type WebPassConfig = Pick<
  BrokerConfig,
  | "host"
  | "staleAfterMs"
  | "boardProjects"
  | "boardCardRefreshMs"
  | "boardRosterPath"
  | "directionLedgerPath"
  | "boardEventsPath"
  | "usageCacheRoot"
  | "stateFile"
>;

export type WebPassOptions = {
  config: Pick<WebPassConfig, "host" | "staleAfterMs" | "boardProjects" | "boardCardRefreshMs" | "directionLedgerPath">;
  sources: PassSources;
  thresholds: StateThresholds;
  /** The registry's records, read in-process on each request. */
  records: () => readonly SessionRecord[];
  signals: (record: SessionRecord) => ViewSignals;
  /**
   * What each persona's relay state is read from beyond its queue: the broker's relay pipe lookup,
   * and how long ago the broker started, or null before it has, asked once per pass. The board card
   * is handed the same two. Absent, every persona's relay state is null.
   */
  relay?: { attached: RelayLookup; sinceStartMs: () => number | null };
  now?: () => number;
  log?: (message: string) => void;
  /** Injected so a test drives the interval without waiting on it. */
  setTimer?: (callback: () => void, ms: number) => NodeJS.Timeout;
  clearTimer?: (timer: NodeJS.Timeout) => void;
};

export type WebPass = {
  /** One pass over every source, now. */
  run: () => void;
  /** Runs one pass at once and begins the refresh. Calling it twice runs one timer, not two. */
  start: () => void;
  /** Clears the refresh timer. Passes are synchronous, so there is nothing to drain. */
  stop: () => void;
  /** The latest of every source with the registry read now, for the views. */
  readings: () => Readings;
};

type HeldParse = { parse: PlanParse; mtimeMs: number; sizeBytes: number };
type HeldFailure = { reason: PlanFailureReason; mtimeMs: number; sizeBytes: number };

/**
 * One sweep with the holds the Discord board card keeps (`broker/board/thread.ts`): a parse is handed
 * back only under the modification time and size it was read at, so an unchanged file costs a stat
 * and a changed one is read again; a failure and a directory listing are held on the same terms. A
 * file that fails to read or parse this pass keeps the parse held for it, so a plan caught mid-write
 * stays drawn from its last good text. The live and archive sweeps each take their own, so a name in
 * both folders never meets the other's hold.
 */
function heldSweep(
  sweep: (roots: readonly string[], options: SweepPlansOptions) => PlanSweep,
): (roots: readonly string[]) => PlanReading[] {
  let parses = new Map<string, HeldParse>();
  let failures = new Map<string, HeldFailure>();
  let listings = new Map<string, PlanDirectoryListing>();
  return (roots) => {
    const previousParses = parses;
    const previousFailures = failures;
    const previousListings = listings;
    const swept = sweep(roots, {
      heldParse: (file, mtimeMs, sizeBytes) => {
        const held = previousParses.get(file);
        return held === undefined || held.mtimeMs !== mtimeMs || held.sizeBytes !== sizeBytes ? undefined : held.parse;
      },
      heldFailure: (file, mtimeMs, sizeBytes) => {
        const failed = previousFailures.get(file);
        return failed === undefined || failed.mtimeMs !== mtimeMs || failed.sizeBytes !== sizeBytes
          ? undefined
          : failed.reason;
      },
      heldListing: (dir, mtimeMs) => {
        const listed = previousListings.get(dir);
        return listed === undefined || listed.mtimeMs !== mtimeMs
          ? undefined
          : { names: listed.names, dropped: listed.dropped };
      },
    });
    listings = new Map(swept.listings.map((listed): [string, PlanDirectoryListing] => [listed.dir, listed]));
    const keptParses = new Map<string, HeldParse>();
    const keptFailures = new Map<string, HeldFailure>();
    const readings: PlanReading[] = [];
    for (const reading of swept.readings) {
      keptParses.set(reading.path, { parse: reading, mtimeMs: reading.mtimeMs, sizeBytes: reading.sizeBytes });
      readings.push(reading);
    }
    for (const failure of swept.failures) {
      // A failure with no stat behind it is one whose stat is what failed: the next pass stats again.
      if (failure.stat !== undefined) {
        keptFailures.set(failure.path, {
          reason: failure.reason,
          mtimeMs: failure.stat.mtimeMs,
          sizeBytes: failure.stat.sizeBytes,
        });
      }
      const held = previousParses.get(failure.path);
      if (held === undefined) continue;
      keptParses.set(failure.path, held);
      readings.push({
        ...held.parse,
        root: failure.root,
        path: failure.path,
        stem: failure.stem,
        mtimeMs: held.mtimeMs,
        sizeBytes: held.sizeBytes,
      });
    }
    parses = keptParses;
    failures = keptFailures;
    return readings;
  };
}

/**
 * The briefs beside one sweep's plans, under `docs/<folder>/<plan stem>.md` in each plan's root. A
 * brief file is held at the modification time and size it was read at, so an unchanged one costs a
 * stat. A plan with no brief, an unreadable or oversized file and a text that is no brief are all
 * absent from the result, and none of them, nor a read that throws, touches the plans source.
 */
function heldBriefs(folder: readonly string[]): (plans: readonly PlanReading[]) => Map<string, Brief> {
  let holds = new Map<string, BriefHold>();
  return (plans) => {
    const kept = new Map<string, BriefHold>();
    const briefs = new Map<string, Brief>();
    for (const plan of plans) {
      try {
        const file = path.join(plan.root, "docs", ...folder, `${plan.stem}.md`);
        const hold = readBriefFile(file, holds.get(file));
        if (hold === null) continue;
        kept.set(file, hold);
        if (hold.brief !== null) briefs.set(plan.path, hold.brief);
      } catch {
        // A brief that cannot be read is no brief; the error is dropped unread.
      }
    }
    holds = kept;
    return briefs;
  };
}

/**
 * The production reads, over the same readers and files the Discord board card reads. `logins` is the
 * login watch's map, handed on as the sources' `logins` for the pass to join.
 */
export function webPassSources(
  config: WebPassConfig,
  log: (message: string) => void,
  logins?: () => ReadonlyMap<number, number>,
): PassSources {
  // Unset roster path reads nothing, as the board card's default does.
  const roster =
    config.boardRosterPath === "" ? null : createRosterReader(config.boardRosterPath, { log });
  const queues = createQueueReader({ log });
  const ledger = createLedgerReader({ log });
  const live = heldSweep(sweepPlans);
  const archived = heldSweep(sweepArchivedPlans);
  const liveBriefs = heldBriefs(["briefs"]);
  const archivedBriefs = heldBriefs(["archive", "briefs"]);
  return {
    roster: () => (roster === null ? [] : roster.read()),
    queues: (personas) => queues.read(personas),
    ledger: (personas) => ledger.read(personas),
    plans: (roots) => {
      const liveReadings = live(roots);
      const archivedReadings = archived(roots);
      return {
        live: liveReadings,
        archived: archivedReadings,
        briefs: new Map([...liveBriefs(liveReadings), ...archivedBriefs(archivedReadings)]),
      };
    },
    events: (previous, roots) => readEvents(previous, roots, { path: config.boardEventsPath }),
    timeline: (previous) => readTimelineEvents(previous, { path: config.boardEventsPath }),
    usage: () => readUsage(config.usageCacheRoot === null ? {} : { root: config.usageCacheRoot }),
    logins,
    plugins: () => readInstalledPlugins(installedPluginsPath()),
    direction: () => readDirection(config.directionLedgerPath, config.boardProjects) ?? UNREADABLE,
    proven: () => readProven(provenDirOf()),
    heartbeatAt: (workdir) => statPlanFile(path.join(workdir, HEARTBEAT_FILE_NAME), true)?.mtimeMs ?? null,
    // The bare repositories the reader fetches into live under the state root, beside the state file.
    rollout: createRolloutReader({ log, stateRoot: path.dirname(config.stateFile) }),
  };
}

/**
 * The roots the plan sweep reads each pass: the setting's roots, as given, then each roster persona's
 * working directory in roster order, so a persona added after the setting was written is still read. A
 * directory whose resolved path an earlier root has is dropped, and one whose folded last folder name
 * matches an earlier root's is skipped, logged once per pair. A page addresses a root by its last folder
 * name, so two roots sharing one would answer for each other; `broker/web/config.ts` refuses that pair
 * in the setting, and a roster can still hold one. The skip line names the persona and the earlier
 * persona or the setting, and neither folder, since a working directory typically carries the account
 * name. Each root keeps the spelling it was given. With no roster read, it is the setting alone.
 */
export function createSweepRoots(
  log: (message: string) => void,
): (boardProjects: readonly string[], personas: readonly RosterPersona[] | null) => readonly string[] {
  const skippedPairs = new Set<string>();
  return (boardProjects, personas) => {
    if (personas === null || personas.length === 0) return boardProjects;
    const seen = new Set<string>();
    // A setting root is named by the setting, since no persona owns it.
    const named = new Map<string, { key: string; persona: string | null }>();
    const roots: string[] = [];
    for (const root of boardProjects) {
      const rootKey = comparablePath(path.resolve(root));
      seen.add(rootKey);
      named.set(foldRootName(path.basename(root)), { key: rootKey, persona: null });
      roots.push(root);
    }
    for (const persona of personas) {
      const root = persona.workdir;
      const rootKey = comparablePath(path.resolve(root));
      if (seen.has(rootKey)) continue;
      seen.add(rootKey);
      const name = foldRootName(path.basename(root));
      const earlier = named.get(name);
      if (earlier !== undefined) {
        const pair = JSON.stringify([earlier.key, rootKey]);
        if (!skippedPairs.has(pair)) {
          const owner = earlier.persona === null ? "a CHANNEL_BOARD_PROJECTS root" : earlier.persona;
          log(`web pass: ${persona.name}'s folder skipped from the plan sweep (its last folder name matches ${owner}'s)`);
        }
        skippedPairs.add(pair);
        continue;
      }
      named.set(name, { key: rootKey, persona: persona.name });
      roots.push(root);
    }
    return roots;
  };
}

function sameRoots(left: readonly string[], right: readonly string[] | null): boolean {
  return right !== null && left.length === right.length && left.every((root, index) => root === right[index]);
}

export function createWebPass(options: WebPassOptions): WebPass {
  const { config, sources } = options;
  const now = options.now ?? Date.now;
  const log = options.log ?? ((): void => {});
  const setTimer = options.setTimer ?? setInterval;
  const clearTimer = options.clearTimer ?? clearInterval;

  const roster: Reading<readonly RosterPersona[]> = { value: null, at: null };
  const queues: Reading<readonly QueueReading[]> = { value: null, at: null };
  const plans: Reading<PlansReading> = { value: null, at: null };
  const ledger: Reading<readonly LedgerReading[]> = { value: null, at: null };
  const events: Reading<EventReaderState> = { value: null, at: null };
  const timeline: Reading<TimelineReaderState> = { value: null, at: null };
  const usage: Reading<readonly UsageAccount[]> = { value: null, at: null };
  const plugins: Reading<InstalledRelease> = { value: null, at: null };
  const rollout: Reading<RolloutReading> = { value: null, at: null };
  const direction: Reading<DirectionReading> = { value: null, at: null };
  const proven: Reading<ProvenReading> = { value: null, at: null };
  // Every source is held until it first reads well. The registry is read in-process at each request
  // and is never held.
  const held = new Set<SourceName>(SOURCES.filter((name) => name !== "registry"));
  const loggedHeld = new Set<SourceName>();
  // The time of the first pass that saw each queue entry blocked. It is not kept across a restart.
  const blockedSince = new Map<string, number>();

  // The event reader is incremental, so its state outlives one pass whether or not a pass read well.
  let eventState = initialEventState();
  let eventRoots: readonly string[] | null = null;
  // The timeline fold reads the same file on its own offset, and its state outlives a pass the same way.
  let timelineState = initialTimelineEventState();
  let timer: NodeJS.Timeout | null = null;
  // The roots the latest pass handed the plan sweep, which the views join plans to a repo through.
  const sweepRoots = createSweepRoots(log);
  let planRoots: readonly string[] = config.boardProjects;

  /** Runs one source's read; a throw or an unusable reading holds the source and keeps its value. */
  function attempt<T>(name: SourceName, slot: Reading<T>, at: number, read: () => T | typeof UNREADABLE): void {
    let value: T | typeof UNREADABLE;
    try {
      value = read();
    } catch {
      value = UNREADABLE;
    }
    if (value === UNREADABLE) {
      // The error is dropped unread: it can quote the path or the text the reader was holding.
      if (!loggedHeld.has(name)) log(`web pass: ${name} could not be read, the last good reading stands`);
      loggedHeld.add(name);
      held.add(name);
      return;
    }
    slot.value = value;
    slot.at = at;
    held.delete(name);
    loggedHeld.delete(name);
  }

  function readEventStream(personas: readonly RosterPersona[]): EventReaderState | typeof UNREADABLE {
    // A persona enabled since the last pass widens the root list, and an event for its folder already
    // stepped over under the narrower list would never be seen again: a changed list sends the stream
    // back to its start, keeping the events already kept, and drains several windows to catch up.
    const roots = [...config.boardProjects, ...personas.map((persona) => persona.workdir)];
    const reset = !sameRoots(roots, eventRoots);
    let state = reset ? { ...initialEventState(), latest: eventState.latest } : eventState;
    let unreadable = false;
    for (let step = 0; step < (reset ? EVENT_DRAIN_WINDOWS : 1); step += 1) {
      const result = sources.events(state, roots);
      unreadable = result.unreadable;
      const advanced = result.state.offset > state.offset;
      state = result.state;
      if (unreadable || !advanced) break;
    }
    eventState = state;
    // The list is recorded only once a drain read well, so a reset that read badly resets again.
    if (unreadable) return UNREADABLE;
    eventRoots = roots;
    return state;
  }

  /**
   * One tick of the timeline fold, taken where the events fold ticks. It is one more reading of the
   * events source rather than a source of its own, so it is named in no `held` list: a read that
   * fails keeps the last good fold, as the events fold keeps its state. The first tick drains several
   * windows, since the fold starts at byte 0 and one window would draw a page from the file's oldest
   * lines alone.
   */
  function readTimelineStream(at: number): void {
    // The limit is fixed before the loop, since the first read sets `timeline.at`.
    const windows = timeline.at === null ? EVENT_DRAIN_WINDOWS : 1;
    for (let step = 0; step < windows; step += 1) {
      let result: ReadTimelineEventsResult;
      try {
        result = sources.timeline(timelineState);
      } catch {
        // The error is dropped unread, as a failed source's is: it can quote the path or the text.
        return;
      }
      if (result.unreadable) return;
      const advanced = result.state.offset > timelineState.offset;
      timelineState = result.state;
      timeline.value = timelineState;
      timeline.at = at;
      if (!advanced) return;
    }
  }

  function run(): void {
    const at = now();
    attempt("roster", roster, at, () => sources.roster());
    // A roster that failed this pass leaves the last good one for the sources that read per persona.
    // One that has never read well leaves none, and the sources that read per persona stay held,
    // unread and unlogged, until it does: the roster's own held line is the one that names the cause.
    const personas = roster.value;
    if (personas !== null) {
      const relay = options.relay;
      attempt("queues", queues, at, () => {
        // One reading of the broker's start for the whole pass, so every persona is judged against
        // the same instant, as the board card judges them. It and the pipe lookup run inside the
        // queues read, so a throw from either holds that source rather than failing the pass.
        const sinceStartMs = relay === undefined ? null : relay.sinceStartMs();
        return sources.queues(personas).map((queue) => ({
          queue,
          heartbeatAt: sources.heartbeatAt(queue.workdir),
          relay:
            relay === undefined
              ? null
              : relayState({
                  name: queue.name,
                  lastSeen: queue.lastSeen ?? null,
                  sessionId: queue.sessionId ?? null,
                  heartbeatHeld: queue.heartbeatHeld === true,
                  now: at,
                  sinceStartMs,
                  attached: relay.attached,
                }),
        }));
      });
      attempt("ledger", ledger, at, () => sources.ledger(personas));
    }
    // The reader's git calls run off this tick: the read starts a cycle where none is running and
    // hands back the last one's rows. Until a first cycle has completed, and while the source has
    // never read well, it is left unread and unheld, so no host draws a rollout marker before a
    // cycle has found one; a completed cycle that failed, or failed for any one repository, holds
    // it and keeps the last good rows. A host where no git is on the PATH (`spawn ENOENT` on every
    // origin read) and the source has never read well is likewise left unread and unheld, since it
    // has no rollout to read. Any other failure, a timeout, a signal kill, `spawn EACCES` or an
    // `exit <n>`, is git answering, so a host whose git hangs reads as held. A host that loses git
    // after a good read stays held with its rows.
    let rolloutState: RolloutState | null = null;
    try {
      rolloutState = sources.rollout.read([...config.boardProjects, ...(personas ?? []).map((persona) => persona.workdir)]);
    } catch {
      // A reader that throws is a failed read: held below, with the error dropped unread.
    }
    const noGit = rolloutState !== null && rolloutState.attempted && !rolloutState.reachedGit && rollout.at === null;
    const unstarted = rolloutState !== null && !rolloutState.attempted && rollout.at === null;
    // The source starts held, so a source with no cycle yet or no git is released without a reading.
    if (noGit || unstarted) {
      held.delete("rollout");
      loggedHeld.delete("rollout");
    }
    if (rolloutState === null || (rolloutState.attempted && !noGit)) {
      const state = rolloutState;
      attempt("rollout", rollout, at, () =>
        state === null || state.held
          ? UNREADABLE
          : { rows: state.rows, checkouts: state.checkouts, shared: state.shared, readAt: state.readAt, branches: state.branches, changelog: state.changelog, outside: state.outside },
      );
    }
    // A held reading keeps its last good rows, but `outside` is the reader's own evidence from the folders,
    // taken on every cycle with no fetch, so the reading takes the latest list.
    if (rolloutState !== null && rolloutState.held && rollout.value !== null && !sameRoots(rolloutState.outside, rollout.value.outside)) {
      rollout.value = { ...rollout.value, outside: rolloutState.outside };
    }
    // The setting's roots, then the folders of the roster's last good reading. The page joins
    // plans to a repo through these roots, so they move only with a sweep that read well, and an
    // unchanged list keeps its array.
    const roots = sweepRoots(config.boardProjects, personas);
    attempt("plans", plans, at, () => sources.plans(roots));
    if (!held.has("plans") && !sameRoots(roots, planRoots)) planRoots = roots;
    if (plans.value !== null) planIndex(plans.value);
    if (personas !== null) {
      attempt("events", events, at, () => readEventStream(personas));
      readTimelineStream(at);
    }
    attempt("usage", usage, at, () => {
      const reading = sources.usage();
      return reading.available ? reading.accounts : UNREADABLE;
    });
    // The expiries are joined after the hold, as the usage card joins them, so a held reading carries
    // the watch's current map and not the one of its last good read.
    if (sources.logins !== undefined && usage.value !== null) {
      usage.value = accountsWithLogins(usage.value, sources.logins());
    }
    attempt("plugins", plugins, at, () => sources.plugins());
    attempt("proven", proven, at, () => sources.proven());
    attempt("direction", direction, at, () => sources.direction());
    // Also the one run of the status rule over the queues: the views read its result for this reading.
    const blocked = new Set(blockedKeys(queues.value ?? [], events.value, at));
    for (const key of blocked) if (!blockedSince.has(key)) blockedSince.set(key, at);
    for (const key of [...blockedSince.keys()]) if (!blocked.has(key)) blockedSince.delete(key);
  }

  return {
    run,
    start() {
      if (timer !== null) return;
      timer = setTimer(run, config.boardCardRefreshMs);
      run();
    },
    stop() {
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
    readings() {
      return {
        now: now(),
        host: config.host,
        staleAfterMs: config.staleAfterMs,
        thresholds: options.thresholds,
        roots: planRoots,
        directionConfigured: config.directionLedgerPath !== "",
        records: options.records(),
        signals: options.signals,
        blockedSince: new Map(blockedSince),
        roster: { ...roster },
        queues: { ...queues },
        plans: { ...plans },
        ledger: { ...ledger },
        events: { ...events },
        timeline: { ...timeline },
        usage: { ...usage },
        plugins: { ...plugins },
        rollout: { ...rollout },
        direction: { ...direction },
        proven: { ...proven },
        held: SOURCES.filter((name) => held.has(name)),
      };
    },
  };
}
