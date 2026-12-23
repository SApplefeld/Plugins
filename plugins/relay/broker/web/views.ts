// The web surface's view models: four pure functions over one `Readings` object, each returning the
// JSON a page draws. Nothing here reads a file, a clock or the registry; the pass in `./pass.ts` holds
// the last good reading of each source and the request handler hands the latest of them in, so the
// same readings always answer the same views.
//
// Two kinds of fact meet in a view. A source's reading is as old as the pass that took it, and its
// `asOf` says when. A measure against the clock, such as a heartbeat's age or whether an account's
// numbers have gone stale, is taken here from `readings.now`, because a reading cached at the pass
// would age wrong between passes.
//
// A source that has never been read, or whose latest read failed with nothing good behind it, has a
// null value. A list drawn from it is empty and a count drawn from it is null, and the source is in
// `held` so the page can say "no reading yet".
import path from "node:path";
import { eventPlanName, lastSegment, planName } from "../board/card.ts";
import { capTimeline, comparablePath, initialEventState } from "../board/events.ts";
import type { EventReaderState, TimelineEvent, TimelineEventKind, TimelineReaderState } from "../board/events.ts";
import { isReadmeStem, parsePlan, planStem } from "../board/plans.ts";
import type { PlanReading } from "../board/plans.ts";
import { PLAN_NAME } from "../board/queues.ts";
import type { PersonaQueue, QueueEntry, QueuePlanReading, StoreRefusal } from "../board/queues.ts";
import type { RosterPersona } from "../board/roster.ts";
import { RELAY_ATTACHED, RELAY_NONE, RELAY_NOT_RUNNING, personaStatus } from "../board/status.ts";
import type { PersonaStatus, RelayState, StatusWord } from "../board/status.ts";
import { pageBrief } from "../decisions/card.ts";
import { questionOf } from "../decisions/ledger.ts";
import type { AskEntry, LedgerReading } from "../decisions/ledger.ts";
import { DEFAULT_EXITED_AFTER_MS, DEFAULT_IDLE_AFTER_MS } from "../discord/config.ts";
import { deriveSurfaceState, toView } from "../discord/state.ts";
import type { StateThresholds, SurfaceState, ViewSignals } from "../discord/state.ts";
import { liveByLineage } from "../registry.ts";
import type { SessionRecord } from "../registry.ts";
import { clean, fit, oneLine } from "../sanitize.ts";
import type { UsageAccount } from "../usage/cache.ts";
import { loginNote } from "../usage/logins.ts";
import { PACE_PERIOD_MS, aheadOfPace, measuredAt, projectExhaustion, rolledWeekly } from "../usage/pace.ts";
import { foldRootName } from "./config.ts";
import { MAX_BRIEF_FILE_BYTES, parseBrief } from "./brief.ts";
import type { Brief, BriefPart } from "./brief.ts";
import type { ChangelogKind, ChangelogRecord } from "./changelog.ts";
import { headingOf } from "./direction.ts";
import type { DirectionReading, Heading } from "./direction.ts";
import type { InstalledRelease } from "./plugins.ts";
import type { BeatState, ProvenReading, RecordHealth } from "./proven.ts";
import { SHARED_ROW_CAP, planBranchFault } from "./rollout.ts";
import { EMPTY_MARKS, answers, blockedHandledKey, blockedHides, handledHides, handledKey, planMarkKey, reviewEntryHandledKey, reviewHandledKey } from "./watermarks.ts";
import type { BlockedReasons, HandledHow, Marks } from "./watermarks.ts";

/**
 * The sources a view draws from, in the order `asOf` and `held` list them: eleven, of which the pass
 * reads ten, since the registry is read at each request.
 */
export const SOURCES = ["registry", "roster", "queues", "plans", "ledger", "events", "usage", "rollout", "plugins", "direction", "proven"] as const;
export type SourceName = (typeof SOURCES)[number];

/** One source's last good value and when it was read; both null until a read has succeeded. */
export type Reading<T> = { value: T | null; at: number | null };

/**
 * One roster persona's queue with the modification time of its heartbeat file, and its relay state
 * by `relayState`, which the pass computes when it reads the queue. A null or absent state is a pass
 * built with no relay inputs or a rule with nothing to say, and the health view then judges the
 * persona by its heartbeat file and the registry alone.
 */
export type QueueReading = { queue: PersonaQueue; heartbeatAt: number | null; relay?: RelayState | null };

/** The plans swept under the configured roots: the live ones, and those filed in the archive. */
export type PlansReading = {
  live: readonly PlanReading[];
  archived: readonly PlanReading[];
  /** The brief each swept plan has, by the plan file's path; a plan with no usable brief has no entry. */
  briefs?: ReadonlyMap<string, Brief>;
};

/** One first-parent commit a client branch carries past its last rollout tag. */
export type RolloutCommit = {
  sha: string;
  title: string;
  /** The committer date. */
  at: string;
  /** Whether the default branch also contains the commit. */
  fromDefault: boolean;
};

/**
 * One client branch of one repository: its last rollout tag and what has merged since. `lastTag`
 * and `lastTagDate` are null on a branch with no tag, whose commits count from its merge base with
 * the default branch. `commits` holds at most `ROLLOUT_COMMIT_CAP` of them; `toRollOut` is the count.
 */
export type RolloutRow = {
  repo: string;
  branch: string;
  /** The branch name after `clients/`, the segment the tag convention uses. */
  client: string;
  lastTag: string | null;
  /** The tag's date segment, `YYYY-MM-DD`. */
  lastTagDate: string | null;
  toRollOut: number;
  oldestAt: string | null;
  newestAt: string | null;
  commits: RolloutCommit[];
  /** When the repository's refs were read for this row. */
  readAt: string;
};

/**
 * One first-parent commit on a repository's default branch from the shared window, with how far it
 * has fanned out: `fannedOut` client branches contain it and `atClients` have a latest rollout tag
 * that does, each by ancestry. `clients` is the number of client branches the repository has, a
 * sandbox sibling counting as one. `at` is the committer date.
 */
export type SharedRow = {
  repo: string;
  sha: string;
  title: string;
  at: string;
  fannedOut: number;
  atClients: number;
  clients: number;
};

/** Which branch a root has checked out, for the repo page's row; null where HEAD is detached. */
export type RolloutCheckout = { root: string; repo: string; branch: string | null };

/**
 * One repository's open branches as its mirror last saw them. `repo` is the name the rows carry,
 * `fetchedAt` is when the last successful fetch started, as ISO, and `open` holds every branch
 * the default branch does not contain, its name without `refs/open/`. The names come from
 * the remote and serve only as a set to test membership in.
 */
export type OpenBranches = { repo: string; fetchedAt: string; open: readonly string[] };

/** The rollout reader's last good computation: every repository's rows and every root's checkout. */
export type RolloutReading = {
  rows: readonly RolloutRow[];
  checkouts: readonly RolloutCheckout[];
  /** Every repository's shared rows, in the order its rows come. */
  shared: readonly SharedRow[];
  /** The latest time any repository's refs were read, null where none has been. */
  readAt: string | null;
  /** Every repository's open branches, one record each, from the repositories with a default branch and a successful fetch. */
  branches: readonly OpenBranches[];
  /** Every repository's changelog record, one each, from the repositories whose changelog read has run at least once, well or not. */
  changelog: readonly ChangelogRecord[];
  /** The roots that hold no repository, whose personas' reviews no page lists. */
  outside: readonly string[];
};

/** The standup page's rollout card: every row, with the counts the card's heading draws. */
export type RolloutSummary = {
  rows: RolloutRow[];
  /** Client rows with something to roll out. */
  waiting: number;
  /** The sum of `toRollOut` over the client rows. */
  changes: number;
  oldestAt: string | null;
  readAt: string | null;
};

export type Readings = {
  /** The request's clock. Every age in a view is taken against it. */
  now: number;
  /** `CHANNEL_HOST_NAME`. */
  host: string;
  /** `CHANNEL_STALE_AFTER_MS`: a heartbeat younger than this is fresh. */
  staleAfterMs: number;
  thresholds: StateThresholds;
  /** `CHANNEL_BOARD_PROJECTS`, as configured. */
  roots: readonly string[];
  /** Whether `CHANNEL_DIRECTION_LEDGER` is set: the standup heading is null only where it is not. */
  directionConfigured: boolean;
  /** The registry's records, read in-process for this request. */
  records: readonly SessionRecord[];
  /** The signals no record carries, per record, as the Discord surfaces take them. */
  signals: (record: SessionRecord) => ViewSignals;
  /**
   * When the pass first saw each blocked queue entry blocked, in epoch milliseconds, keyed by
   * `blockKey`. No reader carries a block's start for a store or lead block, so this is the time of
   * the first pass that saw it, and it is lost when the broker restarts.
   */
  blockedSince: ReadonlyMap<string, number>;
  /** The operator's caught-up times and seen snapshots; absent reads as none set. */
  marks?: Marks;
  roster: Reading<readonly RosterPersona[]>;
  queues: Reading<readonly QueueReading[]>;
  plans: Reading<PlansReading>;
  ledger: Reading<readonly LedgerReading[]>;
  events: Reading<EventReaderState>;
  /** The timeline fold over the events file, read beside `events` and held with it; no source of its own. */
  timeline: Reading<TimelineReaderState>;
  usage: Reading<readonly UsageAccount[]>;
  rollout: Reading<RolloutReading>;
  plugins: Reading<InstalledRelease>;
  direction: Reading<DirectionReading>;
  /** The kit manager's folder: its heartbeat, whether its stop file is there, and its newest record lines. */
  proven: Reading<ProvenReading>;
  /** The sources whose latest read failed, in `SOURCES` order. */
  held: readonly SourceName[];
};

export type AsOf = Record<SourceName, string | null>;

export type RepoState = "asking" | "blocked" | "stalled" | "working" | "idle" | "dormant";

export type Item = {
  kind: "ask" | "blocked" | "hands";
  repo: string | null;
  text: string;
  recommend: string | null;
  blocking: boolean;
  openedAt: string | null;
  /** When an ask was last raised again, as `drawnAsk` writes it, so an act names the version drawn; null on every kind but an ask. */
  reraisedAt: string | null;
  planPath: string | null;
  askId: string | null;
  /** An ask's own short title, as the ledger reads it; null where the ask has none and on every kind but an ask. `text` stays the question. */
  askTitle: string | null;
  /** The queue entry's id on a blocked item, so a Dismiss can name the entry; null on an ask and a hands item. */
  entryId: string | null;
};

export type Worker = {
  lineage: string;
  surfaceState: SurfaceState | null;
  lastTurnAt: string | null;
  leaseOpen: false;
};

export type RepoRow = {
  name: string;
  state: RepoState;
  queueDepth: number;
  worker: Worker;
  unseen: number;
  lastDoneAt: string | null;
  oldestOpenAt: string | null;
  /** The step of the newest live plan under the repository's folder that reads In Progress; null where none does. */
  step: RepoStep | null;
  /** Why the broker refused the persona's store file, as `fleet()` reads it; null where it read the file or holds no refusal. */
  storeRefused: StoreRefusal | null;
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * A plan as a row. A queue entry whose plan is in no swept root has null counts, and null root and
 * path unless the entry names its plan file and the repository's root is configured, in which case
 * they address the file under `docs/plans/` for a read from `branch`.
 */
export type PlanRow = {
  root: string | null;
  path: string | null;
  /** The entry's branch, the one a queued plan is read from; null on a swept plan and an entry with none. */
  branch: string | null;
  title: string;
  status: string | null;
  section: number | null;
  sectionCount: number | null;
  next: string | null;
  changedAt: string | null;
  prState: null;
  /** The direction item the plan serves, as its `Serves:` line reads, or `none`; null where no line reads or no swept plan backs the row. */
  serves: string | null;
};

/** Where a repository's current plan stands: the Chapters closed, the sections it has, and its `Next:` line. */
export type RepoStep = { section: number; sectionCount: number; next: string | null };

export type HealthLine = {
  expected: number | null;
  reporting: number | null;
  holes: number;
  hands: number;
  held: number;
};

export type StandupView = {
  sandbox: string;
  /** The machine direction ledger's newest item; null only where no ledger path is configured. */
  heading: Heading | null;
  needsYou: Item[];
  rollout: RolloutSummary | null;
  repos: RepoRow[];
  /** The default branches' recent commits, null while the rollout source is unread or no repository has any. */
  shared: { rows: SharedRow[]; readAt: string | null } | null;
  health: HealthLine;
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * A review waiting on the operator: a queue entry with a `pr-ready` timeline line on its plan, whatever
 * lines follow it, and that no review mark on its pull request number or entry id hides. `pullRequest`, `pullRequestUrl` and
 * `branch` are the entry's, null where the store wrote none the reader admits; `readyAt` is the
 * newest `pr-ready` line's stamp.
 */
export type ReviewItem = {
  kind: "review";
  repo: string;
  title: string;
  planPath: string | null;
  pullRequest: number | null;
  pullRequestUrl: string | null;
  branch: string | null;
  readyAt: string;
  entryId: string;
};

/**
 * The Needs-me page's view: every item the standup view's `needsYou` holds, in three groups the
 * page draws in this order, then the reviews waiting, and `rollout`, the client branches with
 * something to roll out.
 */
export type NeedsMeView = {
  sandbox: string;
  groups: { blocked: Item[]; ask: Item[]; hands: Item[]; review: ReviewItem[] };
  rollout: RolloutRow[] | null;
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * The ask page's view: one open ask as the persona's ledger holds it, with the fields the Needs-me
 * item drops. `askTitle` is the ask's own short title, as the item carries it, null where the ask has
 * none. `title` is the ledger entry's `entryTitle`, which names the goal entry the ask sits on and not
 * the ask. `brief` is the kit's decision brief through `pageBrief`, without its part title and ask id
 * lines. The kit scrubs the brief with its redactor where one is present and the ledger reader only
 * caps it in length, so it may still hold a secret and is drawn as text and sent nowhere else.
 * `thread` is the Discord link of the thread of the persona's session that has not ended, null where
 * none exists or the link cannot be built.
 */
export type AskView = {
  repo: string;
  askId: string;
  askTitle: string | null;
  question: string;
  recommend: string | null;
  blocking: boolean;
  openedAt: string | null;
  reraisedAt: string | null;
  title: string | null;
  planPath: string | null;
  brief: string | null;
  thread: string | null;
  /**
   * Whether a handled mark hides the ask on every other page, when its line was delivered, and which
   * act sent it; the ask page still draws the ask. The time and the act are null where no mark hides it.
   */
  handled: boolean;
  handledAt: string | null;
  how: HandledHow | null;
  asOf: AsOf;
  held: readonly SourceName[];
};

export type RepoView = {
  name: string;
  /** The newest item of the repository's own `docs/direction.md`; null where the folder is no `CHANNEL_BOARD_PROJECTS` root or has none. */
  heading: Heading | null;
  /** The row of the client branch the persona's checkout is on; null off a client branch. */
  rollout: RolloutRow | null;
  changed: PlanRow[] | null;
  upNext: PlanRow[];
  worker: Worker;
  unseenSince: string | null;
  asOf: AsOf;
  held: readonly SourceName[];
};

/** Where a plan read from its branch came from: the branch, and the commit it was read at. */
export type PlanSource = { branch: string; commit: string; committedAt: string };

export type PlanView = {
  root: string;
  path: string;
  title: string;
  status: string;
  goal: string | null;
  /** The same value `PlanRow.serves` carries for this plan. */
  serves: string | null;
  /** The plan's brief, null where it has none, or its file cannot be used. */
  brief: Brief | null;
  sections: { number: number; name: string; done: boolean }[];
  chapters: { number: number; completed: string | null; next: string | null }[];
  next: string | null;
  openAsks: Item[];
  /** The branch and commit the plan was read from; null on a plan the pass swept from disk. */
  source: PlanSource | null;
  asOf: AsOf;
  held: readonly SourceName[];
};

/** A Workers row's state: the repo's, or `paused` where the entry in hand reads paused by the operator rather than by the nudge cap. */
export type WorkerState = RepoState | "paused";

/** One timeline line as a row draws it: the kind, its stamp, the plan it names and the kit's detail. */
export type TimelineLine = { event: TimelineEventKind; ts: string; plan: string; detail: string | null };

/**
 * One roster persona on the Workers page. The entry in hand is the one `activeGoalId` names, else
 * the first in queue order whose word is in flight, blocked or stalled or whose status reads paused
 * and is not done; its title and store fields
 * fill the row, each null where the queue holds no such entry or the store wrote none the reader
 * admits. `step` is the repo row's. `timeline` holds the newest lines of the persona's sessions,
 * ended ones included, oldest first, under the fold's three caps counted apart: at most
 * `MAX_TIMELINE_EVENTS_PER_SESSION` lines of the first eleven, and at most
 * `MAX_TIMELINE_EVENTS_PER_CHECK_KIND` `check-result` lines and as many `guard-refused` lines.
 */
export type WorkerRow = {
  name: string;
  state: WorkerState;
  title: string | null;
  step: RepoStep | null;
  lastTurnAt: string | null;
  pullRequest: number | null;
  pullRequestUrl: string | null;
  branch: string | null;
  /** The entry in hand's `blockedReason` where its status reads paused; null otherwise. */
  pausedReason: string | null;
  /** The repo row's `storeRefused`. */
  storeRefused: StoreRefusal | null;
  timeline: TimelineLine[];
};

/**
 * The Workers page's view: one row per roster persona in the standup page's state order, a paused
 * row taking an idle row's place, and the tiles the page heads with: how many rows read working,
 * asking and blocked, and how many personas have a review waiting that no mark hides.
 */
export type WorkersView = {
  sandbox: string;
  tiles: { working: number; asking: number; blocked: number; ready: number };
  rows: WorkerRow[];
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * A Today item's kind, in the order acting on it unblocks the most: a stopped worker or an account
 * needing sign-in, then a pull request marked ready, then a blocking ask, then a non-blocking one.
 */
export type TodayKind = "unblock" | "approve" | "decide" | "answer";

/** An act a Today item takes, as the Needs me detail draws it for the same item, a review's Dismiss read as Done. */
export type TodayAct = "agree" | "answer" | "discuss" | "dismiss" | "open-pr" | "done";

/**
 * One item of the Today list. `number` runs from 1 in list order. `who` names the repository's
 * folder, the persona and, on an approve item, the pull request number; `title` is the ask's own
 * title where it has one and its question where it has none, the plan's title or the blocked entry's
 * title; `effect` says what acting on it does.
 * `item` is the Needs me item it stands for, unchanged, so an act posts the body it posts today.
 */
export type TodayItem = {
  kind: TodayKind;
  number: number;
  who: string;
  title: string;
  effect: string;
  acts: TodayAct[];
  item: Item | ReviewItem;
  /**
   * On an approve item alone: the configured root the plan reading takes for the plan, the
   * repository's folder's last name where that folder is one of the plan sweep's roots, else empty.
   * The page reads no plan for an empty root.
   */
  root?: string;
};

/** A worker the Today screen lists as running: its Workers row's name, state, entry title, step and last turn. */
export type RunningRow = { name: string; state: WorkerState; title: string | null; step: RepoStep | null; lastTurnAt: string | null };

/**
 * A plan finished recently: the persona, the title of the queue entry on the plan where the queue
 * still holds one, the plan's file name and the newest `goal-complete` line's stamp.
 */
export type FinishedRow = { name: string; title: string | null; plan: string; at: string };

/**
 * The Today page's view: the count sentence above the list and the time of the oldest item that
 * names one, from which the page draws the age, the items waiting on the operator in the order
 * acting on them unblocks the most, the workers running, the plans finished in the last 48 hours,
 * and the capacity verdict's word.
 */
export type TodayView = {
  lede: string;
  oldestAt: string | null;
  first: TodayItem[];
  running: RunningRow[];
  finished: FinishedRow[];
  health: Verdict["word"];
  asOf: AsOf;
  held: readonly SourceName[];
};

export type Hole = { name: string; reason: "no-heartbeat" | "stale-heartbeat" | "no-relay" };

export type SessionLine = {
  name: string;
  lineage: string | null;
  surfaceState: SurfaceState;
  idleFor: number;
};

export type WindowLine = { pct: number; resetsAt: string | null };

export type AccountLine = {
  number: number;
  email: string | null;
  organizationName: string | null;
  active: boolean;
  fiveHour: WindowLine | null;
  sevenDay: WindowLine | null;
  spend: UsageAccount["spend"];
  scoped: (WindowLine & { name: string })[];
  fetchedAt: string | null;
  consecutiveFailures: number;
  failing: boolean;
  backoffUntil: string | null;
  /** The window with the highest percentage among the five-hour, the seven-day and `Fable`. */
  binding: (WindowLine & { name: string }) | null;
  /** The share of the binding window already elapsed, from its reset time and its length. */
  elapsedPct: number | null;
  /** The card's seven-day pace marker, read as the card reads it, whichever window binds. */
  aheadOfPace: boolean;
  /** The instant the binding window reaches 100 percent at its average rate, read at `fetchedAt`. */
  projectedExhaustionAt: string | null;
  /** Whether that instant falls at or after the binding window's reset; null with no projection. */
  lastsToReset: boolean | null;
  /** The card's login warning, `re-login in <countdown>` or `re-login needed`, read at the view's clock; null outside the window. */
  loginNote: string | null;
};

/**
 * Whether this week's remaining budget across the counted accounts covers the plans queued, with the
 * figures behind the word. Budget and spend are in account-weeks, the cost per plan in account-weeks
 * a plan, and every figure is rounded to one decimal. `unknown` carries its reason and no cost, plans
 * left, margin or lever; the week's figures are null only where no account counts. The reasons, the
 * first that holds winning: `no-accounts` where no account counts, `no-completed-plans` where no plan
 * finished in the window, and `no-queue` where the roster or the queues source has never read, so
 * the queue is unknown rather than empty.
 */
export type Verdict = {
  word: "underused" | "balanced" | "overcommitted" | "unknown";
  reason: "no-accounts" | "no-completed-plans" | "no-queue" | null;
  /** The accounts whose reading carries a seven-day window, whatever their active flag or failing state. */
  accounts: number;
  budgetWeeks: number | null;
  spentWeeks: number | null;
  /** The Complete plans, live or archived, whose file changed in the 7 days before the request. */
  completedPlans: number;
  /** Spent over completed; 0 where plans finished and nothing was spent, beside a null plans left and margin. */
  costPerPlan: number | null;
  /**
   * Null on every unknown verdict, and where nothing was spent on the plans completed, which leaves no
   * cost to divide by.
   */
  plansLeft: number | null;
  /** The queue entries across the roster whose status word is `up next` or `queued`. */
  queued: number;
  /** One third of plans left: the excess over queued beyond which the week reads underused. */
  marginPlans: number | null;
  lever: string | null;
  estimate: true;
};

/**
 * The plugin release and which live sessions run in a process started before it. Plugins load once
 * per process, so a session is behind when its record's `launchedAt`, the launch the registry carries
 * across every /clear, compact and resume, is before the release's update instant; a harness that
 * reloaded plugins without a restart would make this over-report. The page never claims to have read
 * a session's own version. `sessions` is the live records the health view lists, in the same order,
 * and each one's `startedAt` is its own record's.
 */
export type Kit = {
  /** The release commit's first 12 characters. */
  sha: string;
  updatedAt: string;
  sessions: { name: string; lineage: string | null; startedAt: string; behind: boolean }[];
  behind: number;
  total: number;
};

/** One record line of the kit manager's, as the Health screen's card draws it; `at` is an ISO text. */
export type ProvenLineView = { at: string; type: string; id: string; outcome: string; method: string; commit: string };

/**
 * The kit manager as its own files describe it. `manager` is `running` where the heartbeat is within
 * `PROVEN_FRESH_MS` of the source's read time, before or after; otherwise `off` where the stop file is
 * there and `stopped` where it is not. With no heartbeat, `seenAt` is null and `state`, `record`,
 * `waiting` and `problems` read `unknown`, `trouble`, null and 0. `lines` is newest first.
 */
export type Proven = {
  manager: "running" | "stopped" | "off";
  seenAt: string | null;
  state: BeatState;
  record: RecordHealth;
  waiting: number | null;
  problems: number;
  lines: ProvenLineView[];
  dropped: number;
};

export type HealthView = {
  expected: number | null;
  reporting: number | null;
  holes: Hole[];
  sessions: SessionLine[];
  kit: Kit | null;
  /** The kit manager's card, or null where its folder is absent or the source is held or has never read. */
  proven: Proven | null;
  capacity: AccountLine[];
  verdict: Verdict;
  hands: Item[];
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * One repository on the Changelog screen's filter: its name, the rows its record holds, unreadable
 * ones included, whether a later read failed, and when its last good read ran, null before one has.
 */
export type ChangelogRepo = { repo: string; count: number; stale: boolean; readAt: string | null };

/**
 * One row of the Changelog screen: the repository, the file's path, the landing commit's committer
 * time, and the entry's fields. An unreadable row, a file that is no entry or was not read, carries
 * null fields, no parts and `unreadable` true.
 */
export type ChangelogLine = {
  repo: string;
  path: string;
  at: string;
  title: string | null;
  kind: ChangelogKind | null;
  product: string | null;
  corrects: string | null;
  correctedBy: string | null;
  parts: BriefPart[];
  unreadable: boolean;
};

/**
 * The Changelog screen's view. `repos` lists every repository holding a changelog record, whatever
 * the filter. `repo` is the filter applied, or null. `entries` is the first `count` rows of the
 * merged list, `total` the rows after the filter, `more` whether `total` is above `count`, and
 * `older` the files past each filtered record's kept rows.
 */
export type ChangelogView = {
  repos: ChangelogRepo[];
  repo: string | null;
  entries: ChangelogLine[];
  total: number;
  more: boolean;
  older: number;
  asOf: AsOf;
  held: readonly SourceName[];
};

/**
 * How far the kit manager's heartbeat may sit from the read time, either way, for the manager to read
 * as running: the age past which the kit's own tools read a manager as stopped.
 */
export const PROVEN_FRESH_MS = 180_000;

/** A persona whose heartbeat is older than this, or absent, and which has nothing queued is dormant. */
export const DORMANT_AFTER_MS = 24 * 60 * 60 * 1000;

/** An account whose numbers were fetched longer ago than this needs signing in again. */
export const ACCOUNT_STALE_MS = 60 * 60 * 1000;

/** A plan counts as changed when its file moved inside this window, until a watermark replaces it. */
export const CHANGED_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * The windows a session line's state is derived under when Discord is not configured, which are the
 * Discord surfaces' own defaults, so a session reads the same on either surface.
 */
export const DEFAULT_THRESHOLDS: StateThresholds = {
  idleAfterMs: DEFAULT_IDLE_AFTER_MS,
  exitedAfterMs: DEFAULT_EXITED_AFTER_MS,
};

/** The sentence a blocked item carries where its source gave no reason. */
export const BLOCKED_FALLBACK_TEXT = "Run stopped needing a person";

/** A Complete plan whose file changed inside this window before the request counts as completed. */
export const COMPLETED_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** The share of plans left the queue may fall short by and still read balanced rather than underused. */
export const UNDERUSED_MARGIN = 1 / 3;

/** The lever sentence each verdict word carries, page copy held here so the page and the view agree. */
export const UNDERUSED_LEVER = "Queue more plans, or run fewer accounts";
export const OVERCOMMITTED_LEVER = "Hold the queue or add an account before the week runs out";
export const BALANCED_LEVER = "Nothing to change this week";

const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const FABLE_WINDOW = "Fable";

const ARCHIVE_DIR = "docs/archive/plans/";
const PLANS_DIR = "docs/plans/";

function iso(ms: number | null | undefined): string | null {
  if (ms === null || ms === undefined) return null;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function asOf(readings: Readings): AsOf {
  return {
    registry: iso(readings.now),
    roster: iso(readings.roster.at),
    queues: iso(readings.queues.at),
    plans: iso(readings.plans.at),
    ledger: iso(readings.ledger.at),
    events: iso(readings.events.at),
    usage: iso(readings.usage.at),
    rollout: iso(readings.rollout.at),
    plugins: iso(readings.plugins.at),
    direction: iso(readings.direction.at),
    proven: iso(readings.proven.at),
  };
}

/** The name `root` goes by in a request: the last segment of the configured path. */
export function rootName(root: string): string {
  return path.basename(root);
}

/** Whether two paths name one folder, by the comparison the event join and the root list use. */
function sameFolder(left: string, right: string): boolean {
  return comparablePath(path.resolve(left)) === comparablePath(path.resolve(right));
}

/** The key `blockedSince` holds a queue entry under. */
export function blockKey(persona: string, entryId: string): string {
  return JSON.stringify([persona, entryId]);
}

/** Whether the status rule calls an entry blocked: the one test the views and the pass share. */
function isBlocked(entry: { word: StatusWord }): boolean {
  return entry.word === "blocked";
}

/**
 * The keys of the queue entries the status rule calls blocked, so the pass can time them with the
 * rule the views apply and no copy of it.
 */
export function blockedKeys(queues: readonly QueueReading[], events: EventReaderState | null, now: number): string[] {
  const statuses = statusesOf(queues, events, now);
  return queues.flatMap(({ queue }) =>
    (statuses.get(queue)?.entries ?? []).filter(isBlocked).map((entry) => blockKey(queue.name, entry.id)),
  );
}

type Statuses = { events: EventReaderState | null; byQueue: ReadonlyMap<PersonaQueue, PersonaStatus> };
const statusMemo = new WeakMap<readonly QueueReading[], Statuses>();

/**
 * The status of every queue in a queues reading, computed once for that reading and the events it was
 * read with: the pass calls this when it takes the reading, and a request finds the result held. A
 * status word turns on the kept events and the queue alone, and `now` reaches a word only to cap an
 * event's own timestamp, so the reading's time stands for the request's for every view that reads the
 * words. The worker line a status also carries is as of the pass. The events are compared by identity,
 * which holds because the event reader hands back a new state for every read and never changes one.
 */
export function statusesOf(
  queues: readonly QueueReading[],
  events: EventReaderState | null,
  now: number,
): ReadonlyMap<PersonaQueue, PersonaStatus> {
  const held = statusMemo.get(queues);
  if (held !== undefined && held.events === events) return held.byQueue;
  const state = events ?? initialEventState();
  const byQueue = new Map(queues.map(({ queue }) => [queue, personaStatus(queue, state, now)] as const));
  statusMemo.set(queues, { events, byQueue });
  return byQueue;
}

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------

export type StateInput = {
  /** Open asks the ledger holds for the persona. */
  openAsks: number;
  /** The status word of each of the persona's queue entries. */
  words: readonly StatusWord[];
  /** Modification time of the persona's heartbeat file, null when there is none. */
  heartbeatAt: number | null;
  now: number;
};

/**
 * The state of one repo, the first that holds in this order: an open ask, a blocked entry, a
 * stalled one, one in flight; otherwise idle, or dormant when the heartbeat is older than a day or
 * absent and nothing is up next or queued. An open ask outranks everything, a dormant-looking
 * persona included, because the operator owes it an answer whatever the worker is doing.
 */
export function repoState(input: StateInput): RepoState {
  if (input.openAsks > 0) return "asking";
  if (input.words.includes("blocked")) return "blocked";
  if (input.words.includes("stalled")) return "stalled";
  if (input.words.includes("in flight")) return "working";
  const waiting = input.words.some((word) => word === "up next" || word === "queued");
  const cold = input.heartbeatAt === null || input.now - input.heartbeatAt > DORMANT_AFTER_MS;
  return cold && !waiting ? "dormant" : "idle";
}

// ---------------------------------------------------------------------------------------------
// The fleet: one record per roster persona, joined once per view
// ---------------------------------------------------------------------------------------------

type Repo = {
  persona: RosterPersona;
  queue: PersonaQueue | null;
  heartbeatAt: number | null;
  /** The relay state the queue reading carries, null where it carries none. */
  relay: RelayState | null;
  status: PersonaStatus | null;
  /** Every open ask the persona's ledger lists, a handled one included; only the ask page reads it. */
  open: readonly AskEntry[];
  /** The open asks no handled mark hides: what every list and count of asks reads. */
  asks: readonly AskEntry[];
  record: SessionRecord | null;
  state: RepoState;
  /**
   * Why the persona's store file was refused: the ledger reading's class, or the queue's where the
   * ledger source holds no reading for the persona; null where neither names one.
   */
  storeRefused: StoreRefusal | null;
};

function fleet(readings: Readings): Repo[] {
  const personas = readings.roster.value;
  if (personas === null) return [];
  const statuses = statusesOf(readings.queues.value ?? [], readings.events.value, readings.now);
  return personas.map((persona) => {
    const held = readings.queues.value?.find(
      (item) => item.queue.name === persona.name && item.queue.workdir === persona.workdir,
    );
    const queue = held?.queue ?? null;
    const status = queue === null ? null : (statuses.get(queue) ?? null);
    const reading = readings.ledger.value?.find((item) => item.name === persona.name);
    const open = reading?.open ?? [];
    const handled = (readings.marks ?? EMPTY_MARKS).handled;
    const asks = open.filter((ask) => !handledHides(handled.get(handledKey(persona.name, ask.id)), ask));
    const heartbeatAt = held?.heartbeatAt ?? null;
    return {
      persona,
      queue,
      heartbeatAt,
      relay: held?.relay ?? null,
      status,
      open,
      asks,
      record: liveByLineage(readings.records, persona.name),
      state: repoState({
        openAsks: asks.length,
        words: status?.entries.map((entry) => entry.word) ?? [],
        heartbeatAt,
        now: readings.now,
      }),
      storeRefused: reading === undefined ? (queue?.storeRefused ?? null) : (reading.refused ?? null),
    };
  });
}

function workerOf(readings: Readings, repo: Repo): Worker {
  let surfaceState: SurfaceState | null = null;
  if (repo.record !== null) {
    const view = toView(repo.record, readings.signals(repo.record));
    surfaceState = deriveSurfaceState(view, readings.now, readings.thresholds);
  }
  return {
    lineage: repo.persona.name,
    surfaceState,
    lastTurnAt: iso(repo.queue?.lastTurnComplete),
    leaseOpen: false,
  };
}

// ---------------------------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------------------------

type FoundPlan = { reading: PlanReading; dir: string; rel: string };

/** The swept plans keyed each way a view looks one up, so a request does lookups and no walk. */
export type PlanIndex = {
  /** By the folder a plan's root names, as `folderKey` writes it. */
  byRoot: ReadonlyMap<string, readonly FoundPlan[]>;
  /** By the plan file's path, as `folderKey` writes it. */
  byFile: ReadonlyMap<string, FoundPlan>;
  /** By the root's folded name and the plan's relative path, the first sweep order winning. */
  byName: ReadonlyMap<string, FoundPlan>;
};

const planIndexMemo = new WeakMap<PlansReading, PlanIndex>();
const rootsMemo = new WeakMap<readonly string[], ReadonlySet<string>>();

function folderKey(folder: string): string {
  return comparablePath(path.resolve(folder));
}

function nameKey(rootFolder: string, rel: string): string {
  return JSON.stringify([foldRootName(rootName(rootFolder)), rel]);
}

/**
 * The index of one plans reading, built the first time it is asked for and held for as long as the
 * reading is. The pass asks when it takes a reading, so a request finds it built.
 */
export function planIndex(plans: PlansReading): PlanIndex {
  const held = planIndexMemo.get(plans);
  if (held !== undefined) return held;
  const byRoot = new Map<string, FoundPlan[]>();
  const byFile = new Map<string, FoundPlan>();
  const byName = new Map<string, FoundPlan>();
  const add = (dir: string) => (reading: PlanReading) => {
    const plan: FoundPlan = { reading, dir, rel: dir + path.basename(reading.path) };
    const key = folderKey(reading.root);
    const list = byRoot.get(key);
    if (list === undefined) byRoot.set(key, [plan]);
    else list.push(plan);
    byFile.set(folderKey(reading.path), plan);
    const named = nameKey(reading.root, plan.rel);
    if (!byName.has(named)) byName.set(named, plan);
  };
  plans.live.forEach(add(PLANS_DIR));
  plans.archived.forEach(add(ARCHIVE_DIR));
  const built = { byRoot, byFile, byName };
  planIndexMemo.set(plans, built);
  return built;
}

const NO_PLANS: PlanIndex = { byRoot: new Map(), byFile: new Map(), byName: new Map() };

function indexOf(readings: Readings): PlanIndex {
  return readings.plans.value === null ? NO_PLANS : planIndex(readings.plans.value);
}

/** Whether some root the plan sweep reads is this folder: the join of a plan to a repo, and its absence. */
function rootMatches(readings: Readings, workdir: string): boolean {
  let keys = rootsMemo.get(readings.roots);
  if (keys === undefined) {
    keys = new Set(readings.roots.map(folderKey));
    rootsMemo.set(readings.roots, keys);
  }
  return keys.has(folderKey(workdir));
}

function plansOf(readings: Readings, workdir: string): readonly FoundPlan[] {
  return indexOf(readings).byRoot.get(folderKey(workdir)) ?? [];
}

/**
 * The machine ledger's heading, null only where no path is configured. Before the source's first
 * good read it is the heading of no items, so a held source still draws the card.
 */
function machineHeading(readings: Readings): Heading | null {
  if (!readings.directionConfigured) return null;
  return headingOf(readings.direction.value?.machine ?? null);
}

/**
 * The heading of the ledger under a folder that is a `CHANNEL_BOARD_PROJECTS` root, null where it has
 * none, since the direction read takes the setting's roots alone.
 */
function repoHeading(readings: Readings, workdir: string): Heading | null {
  const reading = readings.direction.value;
  if (reading === null || !rootMatches(readings, workdir)) return null;
  const key = folderKey(workdir);
  const found = reading.repos.find((repo) => folderKey(repo.root) === key);
  return found === undefined ? null : headingOf(found.ledger);
}

function planRow(plan: FoundPlan): PlanRow {
  const { reading } = plan;
  return {
    root: rootName(reading.root),
    path: plan.rel,
    branch: null,
    title: reading.stem,
    status: reading.status,
    section: reading.chapterList.length,
    sectionCount: reading.sections,
    next: reading.next,
    changedAt: iso(reading.mtimeMs),
    prState: null,
    serves: reading.serves ?? null,
  };
}

/**
 * The row for a queue entry: its swept plan where the path joins one, else what the queue holds.
 * `workdir` is the repository's folder. A joined row is the swept plan's row with a null branch, so
 * its link opens the swept copy and never a branch read that fails once the branch is deleted. An
 * unjoined entry carries its branch, and is addressed under `docs/plans/` only where its branch is
 * one `planBranchFault` admits, its plan segment passes the queue join's own test of a plan file
 * name, `PLAN_NAME` and no README stem, and ends in a lower-case `.md` as the route's suffix rule
 * reads it, and that folder is a configured root, so the row can be opened from its branch.
 * Otherwise the root and path stay null: the plan route reads a branch plan only from a branch that
 * screen admits, and admits a configured root alone, so a row it would refuse is never linked.
 */
function entryRow(
  readings: Readings,
  workdir: string,
  entry: QueueEntry,
  reading: QueuePlanReading | undefined,
  swept: ReadonlyMap<string, FoundPlan>,
): PlanRow {
  const joined = reading === undefined ? undefined : swept.get(folderKey(reading.path));
  if (joined !== undefined) return planRow(joined);
  const branch = entry.branch ?? null;
  const parsed = reading !== undefined && !reading.archived ? reading : null;
  const segment = entry.planSegment ?? null;
  const addressed =
    branch !== null &&
    planBranchFault(branch) === null &&
    segment !== null &&
    segment.endsWith(".md") &&
    PLAN_NAME.test(segment) &&
    !isReadmeStem(segment) &&
    rootMatches(readings, workdir);
  return {
    root: addressed ? rootName(workdir) : null,
    path: addressed ? PLANS_DIR + segment : null,
    branch,
    title: entry.title,
    status: parsed?.status ?? null,
    section: entry.chapterCount ?? null,
    sectionCount: entry.sectionCount ?? null,
    next: entry.nextSection ?? null,
    changedAt: iso(parsed?.mtimeMs),
    prState: null,
    serves: null,
  };
}

function planRelative(reading: QueuePlanReading): string {
  return (reading.archived ? ARCHIVE_DIR : PLANS_DIR) + path.basename(reading.path);
}

// ---------------------------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------------------------

/** The absolute path an ask's plan names, read against the repo's folder, or null where it names none. */
function askPlanFile(workdir: string, ask: AskEntry): string | null {
  return ask.planPath === null ? null : path.resolve(workdir, ask.planPath);
}

/** `file` as a forward-slash path under `workdir`, or null where it lies outside that folder. */
function relativeUnder(workdir: string, file: string): string | null {
  const relative = path.relative(workdir, file);
  if (relative === "" || relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join("/");
}

/**
 * The three fields of an ask the page draws and an act on it sends back: the question as `questionOf`
 * cuts it at its recommendation segment, and the times the ask was opened and last raised again as
 * ISO strings, null where the ledger holds none. The Needs me item and the ask view take these fields
 * from here, and the act routes compare a body's against it, so the text compared is the text drawn.
 */
export function drawnAsk(ask: Pick<AskEntry, "question" | "openedAt" | "reraisedAt">): { question: string; openedAt: string | null; reraisedAt: string | null } {
  return { question: questionOf(ask.question), openedAt: iso(ask.openedAt), reraisedAt: iso(ask.reraisedAt) };
}

/** An ask as an item. The text is the question cut at its recommendation segment, which the item carries apart. */
function askItem(repo: Repo, ask: AskEntry): Item {
  const file = askPlanFile(repo.persona.workdir, ask);
  const drawn = drawnAsk(ask);
  return {
    kind: "ask",
    repo: repo.persona.name,
    text: drawn.question,
    recommend: ask.recommend,
    blocking: ask.blocking === true,
    openedAt: drawn.openedAt,
    reraisedAt: drawn.reraisedAt,
    planPath: file === null ? null : relativeUnder(repo.persona.workdir, file),
    askId: ask.id,
    askTitle: ask.title,
    entryId: null,
  };
}

/** When the kit last reported the run on this entry's plan blocked, or null where it has not. */
function blockEventAt(
  events: EventReaderState,
  workdir: string,
  reading: QueuePlanReading | undefined,
): number | null {
  if (reading === undefined || reading.archived) return null;
  const wanted = comparablePath(workdir);
  const name = planName(reading.stem);
  let latest: number | null = null;
  for (const event of events.latest.values()) {
    if (event.event !== "goal-blocked") continue;
    if (comparablePath(event.root) !== wanted || eventPlanName(event.plan) !== name) continue;
    const at = Date.parse(event.ts);
    if (Number.isFinite(at) && (latest === null || at > latest)) latest = at;
  }
  return latest;
}

type BlockedEntry = { repo: string; title: string; reason: string | null; item: Item };

/** The text a blocked entry's item draws: the reason `personaStatus` carries, or the fallback sentence. */
function blockedText(status: { reason: string | null }): string {
  return status.reason ?? BLOCKED_FALLBACK_TEXT;
}

const blockedMemo = new WeakMap<ReadonlyMap<PersonaQueue, PersonaStatus>, BlockedReasons>();

/**
 * Every blocked queue entry in the readings, by persona name and entry id, with the text its item
 * draws: the one reading of the blocked rule that the merge of the handled marks and the Dismiss route
 * share with `blockedEntries`. Built once per statuses reading. Null where the queues have never been read.
 */
export function blockedReasons(readings: Pick<Readings, "queues" | "events" | "now">): BlockedReasons {
  if (readings.queues.value === null) return null;
  const statuses = statusesOf(readings.queues.value, readings.events.value, readings.now);
  const held = blockedMemo.get(statuses);
  if (held !== undefined) return held;
  const byRepo = new Map<string, ReadonlyMap<string, string>>();
  for (const [queue, status] of statuses) {
    byRepo.set(queue.name, new Map(status.entries.filter(isBlocked).map((entry) => [entry.id, blockedText(entry)])));
  }
  blockedMemo.set(statuses, byRepo);
  return byRepo;
}

/**
 * The blocked queue entries of one repo, each with the item that stands for it. An entry is blocked
 * where `personaStatus` gives it the word blocked, and the reason is the one `personaStatus` carries
 * for it, so the item and the card cannot disagree. An entry a handled mark hides, by the text its item
 * draws, is left out, and the hands item derived from it with it; the repo's state still reads the
 * status word. The block's start is the kit event's time where one names the plan, else the time the
 * pass first saw the entry blocked, else null.
 */
function blockedEntries(readings: Readings, repo: Repo): BlockedEntry[] {
  if (repo.queue === null || repo.status === null) return [];
  const queue = repo.queue;
  const events = readings.events.value ?? initialEventState();
  const entries = new Map(queue.entries.map((entry) => [entry.id, entry]));
  const handled = (readings.marks ?? EMPTY_MARKS).handled;
  const found: BlockedEntry[] = [];
  for (const status of repo.status.entries) {
    if (!isBlocked(status)) continue;
    const text = blockedText(status);
    if (blockedHides(handled.get(blockedHandledKey(repo.persona.name, status.id)), text)) continue;
    const reading = queue.readings.get(status.id);
    const at =
      blockEventAt(events, queue.workdir, reading) ??
      readings.blockedSince.get(blockKey(repo.persona.name, status.id)) ??
      null;
    found.push({
      repo: repo.persona.name,
      title: entries.get(status.id)?.title ?? "",
      reason: status.reason,
      item: {
        kind: "blocked",
        repo: repo.persona.name,
        text,
        recommend: null,
        blocking: true,
        openedAt: iso(at),
        reraisedAt: null,
        planPath: reading === undefined ? null : planRelative(reading),
        askId: null,
        askTitle: null,
        entryId: status.id,
      },
    });
  }
  return found;
}

function handsItems(readings: Readings, repos: readonly Repo[]): Item[] {
  const items: Item[] = [];
  for (const repo of repos) {
    for (const blocked of blockedEntries(readings, repo)) {
      if (blocked.reason === null || !blocked.reason.toLowerCase().includes("operator")) continue;
      items.push({
        kind: "hands",
        repo: repo.persona.name,
        text: `Queue entry ${blocked.title} waits on your yes`,
        recommend: null,
        blocking: false,
        openedAt: blocked.item.openedAt,
        reraisedAt: null,
        planPath: null,
        askId: null,
        askTitle: null,
        entryId: null,
      });
    }
  }
  for (const account of readings.usage.value ?? []) {
    const stale = account.fetchedAt === null || readings.now - account.fetchedAt > ACCOUNT_STALE_MS;
    if (!account.failing && !stale) continue;
    items.push({
      kind: "hands",
      repo: null,
      text: `Account ${account.email ?? `#${String(account.number)}`} needs sign-in`,
      recommend: null,
      blocking: false,
      openedAt: iso(account.fetchedAt),
      reraisedAt: null,
      planPath: null,
      askId: null,
      askTitle: null,
      entryId: null,
    });
  }
  return items;
}

function needsYou(readings: Readings, repos: readonly Repo[]): Item[] {
  const asks = repos.flatMap((repo) => repo.asks.map((ask) => askItem(repo, ask)));
  const blocked = repos.flatMap((repo) => blockedEntries(readings, repo).map((entry) => entry.item));
  return [...asks, ...blocked, ...handsItems(readings, repos)];
}

// ---------------------------------------------------------------------------------------------
// Workers and reviews
// ---------------------------------------------------------------------------------------------

/** The store status that reads paused, compared as the status rule compares a status word. */
const PAUSED_STATUS = "paused";

function readsPaused(entry: QueueEntry): boolean {
  return entry.status?.trim().toLowerCase() === PAUSED_STATUS;
}

/**
 * The entry a persona has in hand: the one `activeGoalId` names, else the first in queue order whose
 * word is in flight, blocked or stalled or whose status reads paused and is not done; null where the
 * queue holds none such. A paused entry is looked for by its status because the plugin's pause leaves
 * no entry active, so `activeGoalId` names none while the worker is paused.
 */
function entryInHand(repo: Repo): QueueEntry | null {
  const queue = repo.queue;
  if (queue === null) return null;
  const named = queue.activeGoalId === null ? undefined : queue.entries.find((entry) => entry.id === queue.activeGoalId);
  if (named !== undefined) return named;
  const entries = new Map(queue.entries.map((entry) => [entry.id, entry]));
  for (const status of repo.status?.entries ?? []) {
    const entry = entries.get(status.id);
    if (entry === undefined) continue;
    if (status.word === "in flight" || status.word === "blocked" || status.word === "stalled") return entry;
    if (status.word !== "done" && readsPaused(entry)) return entry;
  }
  return null;
}

/**
 * The timeline lines of every session the registry records under `lineage`, an ended session's
 * included, since a plan's `pr-ready` line is often its session's last: oldest first and uncut, so a
 * review is found however many lines follow its `pr-ready`. Each session is looked up by the `clean`
 * key the fold stores it under.
 */
function timelineOf(readings: Readings, lineage: string): TimelineEvent[] {
  const fold = readings.timeline.value;
  if (fold === null) return [];
  const lines: TimelineEvent[] = [];
  for (const record of readings.records) {
    if (record.lineage !== lineage) continue;
    lines.push(...(fold.latest.get(clean(record.sessionId)) ?? []));
  }
  lines.sort((left, right) => left.tsMs - right.tsMs);
  return lines;
}

/**
 * The reviews waiting in one repo, none where the rollout reading lists the persona's working folder
 * as holding no repository: each queue entry with a `pr-ready` line among `lines` on its plan,
 * the entry's `planSegment` and the line's plan compared by `eventPlanName`, and whose pull request
 * number no review mark hides, and whose id no entry mark drawn from its newest `pr-ready` line or a later one hides. An entry that names a branch also leaves once a fetch newer than the newest such line shows that branch's tip contained in the default branch or the branch absent from
 * the mirror, as `branchGone` reads it. A squash or rebase merge leaves the tip outside the default
 * branch, so such an entry stands until its branch is deleted on the remote and pruned.
 * The newest line keys the review whatever lines follow it, since the kit writes `goal-complete`
 * minutes after `pr-ready` in the same finishing pass: a later line never retires a review. A done entry still counts: a merged pull request's plan is
 * complete.
 */
function reviewsOf(readings: Readings, repo: Repo, lines: readonly TimelineEvent[]): ReviewItem[] {
  const queue = repo.queue;
  if (queue === null || lines.length === 0) return [];
  // A persona whose folder holds no repository has no mirror to retire a review by, so none is listed.
  const outside = readings.rollout.value?.outside ?? [];
  if (outside.some((root) => sameFolder(root, repo.persona.workdir))) return [];
  const handled = (readings.marks ?? EMPTY_MARKS).handled;
  const items: ReviewItem[] = [];
  for (const entry of queue.entries) {
    if (entry.planSegment === null || entry.planSegment === undefined) continue;
    const name = eventPlanName(entry.planSegment);
    let newest: TimelineEvent | null = null;
    for (const line of lines) {
      if (line.event !== "pr-ready" || eventPlanName(line.plan) !== name) continue;
      if (newest === null || line.tsMs >= newest.tsMs) newest = line;
    }
    if (newest === null) continue;
    const pullRequest = entry.pullRequest ?? null;
    if (pullRequest !== null && handled.get(reviewHandledKey(repo.persona.name, pullRequest))?.kind === "review") continue;
    // An entry mark hides the review the page drew, number or none, and no pr-ready line newer than the one drawn.
    const entryMark = handled.get(reviewEntryHandledKey(repo.persona.name, entry.id));
    if (entryMark?.kind === "review-entry" && newest.tsMs <= entryMark.readyAt) continue;
    const branch = entry.branch ?? null;
    if (branch !== null && branch !== "" && branchGone(readings, repo.persona.workdir, branch, newest.tsMs)) continue;
    const reading = queue.readings.get(entry.id);
    items.push({
      kind: "review",
      repo: repo.persona.name,
      title: entry.title,
      planPath: reading === undefined ? null : planRelative(reading),
      pullRequest,
      pullRequestUrl: entry.pullRequestUrl ?? null,
      branch,
      readyAt: newest.ts,
      entryId: entry.id,
    });
  }
  return items;
}

/**
 * The review `reviewsOf` lists for the queue entry `entryId` under the roster persona `persona`, or
 * undefined where it lists none: no such persona or entry, no `pr-ready` line on its plan, or a mark,
 * merge or outside folder that retires it. A Dismiss by entry id reads its ready stamp here.
 */
export function listedReview(readings: Readings, persona: string, entryId: string): ReviewItem | undefined {
  const repo = fleet(readings).find((one) => one.persona.name === persona);
  if (repo === undefined) return undefined;
  return reviewsOf(readings, repo, timelineOf(readings, persona)).find((one) => one.entryId === entryId);
}

/**
 * Whether the mirror shows `branch` gone from the repository the checkout at `workdir` reads: that
 * repository's branch record was fetched strictly after `readyMs`, the review's newest `pr-ready`
 * stamp, and does not list the branch as open. The record lists a branch as open while the mirror
 * holds it and the default branch does not contain its tip, so the branch counts as gone when its
 * tip is contained in the default branch or the mirror no longer holds it. A squash or rebase merge
 * leaves the tip outside the default branch, so such a branch stays open until it is deleted on the
 * remote and pruned from the mirror. A fetch at or before the ready line may predate the push, so it
 * proves nothing. A missing checkout or record, or an unreadable fetch time, answers false and the
 * review stands. The record's names come from the remote and serve only as a set to test the
 * entry's branch in, as written and by its short name, ignoring letter case: on a file system that
 * ignores case, two remote branches differing only in case land in the mirror under one name, so an
 * exact match could read the other one gone. Folding only adds matches, so it can keep an item
 * listed and never retires one.
 */
function branchGone(readings: Readings, workdir: string, branch: string, readyMs: number): boolean {
  const reading = readings.rollout.value;
  if (reading === null) return false;
  const checkout = reading.checkouts.find((candidate) => sameFolder(candidate.root, workdir));
  if (checkout === undefined) return false;
  const record = reading.branches.find((one) => one.repo === checkout.repo);
  if (record === undefined) return false;
  const fetchedMs = Date.parse(record.fetchedAt);
  if (Number.isNaN(fetchedMs) || fetchedMs <= readyMs) return false;
  // The name as written first, so a remote branch whose own name opens `origin/` still reads open.
  const open = new Set(record.open.map((name) => name.toLowerCase()));
  return !open.has(branch.toLowerCase()) && !open.has(shortBranch(branch).toLowerCase());
}

/** The ref prefixes a queue entry's branch may carry where the record's open list holds the short name. */
const BRANCH_PREFIXES: readonly string[] = ["refs/heads/", "refs/remotes/origin/", "origin/"];

/**
 * `branch` without one leading `refs/heads/`, `refs/remotes/origin/` or `origin/`, the short name
 * the record's open list holds. A queue entry's branch comes from a hand-written queue record, and
 * the personas plugin's branch shape check on that record admits these prefixed forms.
 */
function shortBranch(branch: string): string {
  const prefix = BRANCH_PREFIXES.find((one) => branch.startsWith(one));
  return prefix === undefined ? branch : branch.slice(prefix.length);
}

/** The standup page's state order, a paused row taking an idle row's place. */
const WORKER_STATE_ORDER: readonly RepoState[] = ["asking", "blocked", "stalled", "working", "idle", "dormant"];

function workerRank(state: WorkerState): number {
  return WORKER_STATE_ORDER.indexOf(state === "paused" ? "idle" : state);
}

/** The Workers page's view: one row per roster persona, sorted by state and stable within one. */
export function workersView(readings: Readings): WorkersView {
  const repos = fleet(readings);
  let ready = 0;
  const rows = repos.map((repo): WorkerRow => {
    const lines = timelineOf(readings, repo.persona.name);
    if (reviewsOf(readings, repo, lines).length > 0) ready += 1;
    const entry = entryInHand(repo);
    const paused = entry !== null && readsPaused(entry);
    return {
      name: repo.persona.name,
      // The nudge cap's pause is the status rule's stalled, which the repo state already carries.
      state: paused && entry.pausedByNudgeCap !== true ? "paused" : repo.state,
      title: entry?.title ?? null,
      step: stepOf(readings, repo.persona.workdir),
      lastTurnAt: workerOf(readings, repo).lastTurnAt,
      pullRequest: entry?.pullRequest ?? null,
      pullRequestUrl: entry?.pullRequestUrl ?? null,
      branch: entry?.branch ?? null,
      pausedReason: paused ? (entry.blockedReason ?? null) : null,
      storeRefused: repo.storeRefused,
      // The row draws the newest lines alone under the fold's own caps, so a lineage of many sessions
      // draws no more than one does, and its refusals push out no ready line and no check.
      // A line carries its plan's file name alone, so a path's folders, an account name among them, never reach the page.
      timeline: capTimeline(lines).map(({ event, ts, plan, detail }) => ({ event, ts, plan: lastSegment(plan), detail })),
    };
  });
  rows.sort((left, right) => workerRank(left.state) - workerRank(right.state));
  const count = (state: WorkerState): number => rows.filter((row) => row.state === state).length;
  return {
    sandbox: readings.host,
    tiles: { working: count("working"), asking: count("asking"), blocked: count("blocked"), ready },
    rows,
    asOf: asOf(readings),
    held: readings.held,
  };
}

// ---------------------------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------------------------

/**
 * The roster personas the health page names as not reporting, with why.
 *
 * Where a persona's relay state is not null, the state decides, so the page and the board card agree:
 * no relay is a `no-relay` hole, not running is a `stale-heartbeat` hole whether or not the registry
 * holds a record, and attached is no hole. Where it is null, a persona is a hole when its heartbeat
 * file is stale or absent and the registry holds no record that has not ended for its lineage. The page's count of
 * personas reporting is the roster less this list.
 */
function holesOf(readings: Readings, repos: readonly Repo[]): Hole[] {
  const holes: Hole[] = [];
  for (const repo of repos) {
    if (repo.relay === RELAY_NONE) {
      holes.push({ name: repo.persona.name, reason: "no-relay" });
      continue;
    }
    if (repo.relay === RELAY_NOT_RUNNING) {
      holes.push({ name: repo.persona.name, reason: "stale-heartbeat" });
      continue;
    }
    if (repo.relay === RELAY_ATTACHED) continue;
    const fresh = repo.heartbeatAt !== null && readings.now - repo.heartbeatAt < readings.staleAfterMs;
    if (fresh || repo.record !== null) continue;
    holes.push({
      name: repo.persona.name,
      reason: repo.heartbeatAt === null ? "no-heartbeat" : "stale-heartbeat",
    });
  }
  return holes;
}

function windowLine(value: { pct: number; resetsAt: number | null }): WindowLine {
  return { pct: value.pct, resetsAt: iso(value.resetsAt) };
}

function accountLine(account: UsageAccount, now: number): AccountLine {
  const candidates: { name: string; length: number; pct: number; resetsAt: number | null }[] = [];
  if (account.fiveHour !== null) candidates.push({ name: "five_hour", length: FIVE_HOURS_MS, ...account.fiveHour });
  if (account.sevenDay !== null) candidates.push({ name: "seven_day", length: PACE_PERIOD_MS, ...account.sevenDay });
  const fable = account.scoped.find((scoped) => scoped.name === FABLE_WINDOW);
  if (fable !== undefined) candidates.push({ ...fable, length: PACE_PERIOD_MS });
  // Strictly higher wins, so a tie goes to the shorter window listed first.
  let binding: (typeof candidates)[number] | null = null;
  for (const candidate of candidates) {
    if (binding === null || candidate.pct > binding.pct) binding = candidate;
  }
  let elapsedPct: number | null = null;
  if (binding !== null && binding.resetsAt !== null) {
    const elapsed = ((binding.length - (binding.resetsAt - now)) / binding.length) * 100;
    elapsedPct = Math.round(Math.min(Math.max(elapsed, 0), 100) * 10) / 10;
  }
  // The fetch time as the card believes it, so a future-stamped one dates nothing on either surface.
  const fetchedAt = measuredAt(account, now);
  const projection =
    binding === null ? null : projectExhaustion(binding.pct, binding.resetsAt, fetchedAt, binding.length, now);
  return {
    number: account.number,
    email: account.email,
    organizationName: account.organizationName,
    active: account.active,
    fiveHour: account.fiveHour === null ? null : windowLine(account.fiveHour),
    sevenDay: account.sevenDay === null ? null : windowLine(account.sevenDay),
    spend: account.spend,
    scoped: account.scoped.map((scoped) => ({ name: scoped.name, ...windowLine(scoped) })),
    fetchedAt: iso(account.fetchedAt),
    consecutiveFailures: account.consecutiveFailures,
    failing: account.failing,
    backoffUntil: iso(account.backoffUntil),
    binding: binding === null ? null : { name: binding.name, ...windowLine(binding) },
    elapsedPct,
    aheadOfPace:
      account.sevenDay !== null && aheadOfPace(rolledWeekly(account.sevenDay, fetchedAt, now), fetchedAt),
    projectedExhaustionAt: projection === null ? null : iso(projection.exhaustionAt),
    lastsToReset: projection === null ? null : projection.lastsToReset,
    loginNote: loginNote(account.loginExpiresAt, now),
  };
}

function sessionLine(readings: Readings, record: SessionRecord): SessionLine {
  const view = toView(record, readings.signals(record));
  return {
    name: view.name ?? view.title ?? view.lineage ?? view.sessionId,
    lineage: view.lineage,
    surfaceState: deriveSurfaceState(view, readings.now, readings.thresholds),
    idleFor: Math.max(0, readings.now - view.lastHookAt),
  };
}

/**
 * The plugin release with each live session marked behind or current, or null while the source is held,
 * since a last good release kept after a failed read may predate the update the record now holds.
 * It reads the same folded records `sessions` is built from, and each session carries the name its line
 * there carries, so the two lists agree.
 */
function kitOf(readings: Readings, records: readonly SessionRecord[], lines: readonly SessionLine[]): Kit | null {
  const release = readings.plugins.value;
  if (release === null || readings.held.includes("plugins")) return null;
  const sessions = records.flatMap((record, index) =>
    record.state !== "live"
      ? []
      : [
          {
            name: lines[index]?.name ?? record.sessionId,
            lineage: record.lineage,
            startedAt: iso(record.startedAt) ?? "",
            behind: record.launchedAt < release.updatedAt,
          },
        ],
  );
  return {
    sha: release.sha.slice(0, 12),
    updatedAt: iso(release.updatedAt) ?? "",
    sessions,
    behind: sessions.filter((session) => session.behind).length,
    total: sessions.length,
  };
}

/**
 * The kit manager's card, or null while the source is held, before it has read, or where the folder is
 * absent. A held source draws no card, since its last good reading would show a manager that may have
 * stopped since as the present one. The heartbeat is judged against the source's own read time, not
 * the request's, so the card says what the pass saw.
 */
function provenOf(readings: Readings): Proven | null {
  const reading = readings.proven.value;
  const readAt = readings.proven.at;
  if (reading === null || readAt === null || readings.held.includes("proven") || !reading.present) return null;
  const beat = reading.beat;
  const fresh = beat !== null && Math.abs(readAt - beat.at) <= PROVEN_FRESH_MS;
  return {
    manager: fresh ? "running" : reading.stop ? "off" : "stopped",
    seenAt: beat === null ? null : iso(beat.at),
    state: beat === null ? "unknown" : beat.state,
    record: beat === null ? "trouble" : beat.record,
    waiting: beat === null ? null : beat.waiting,
    problems: beat === null ? 0 : beat.problems,
    lines: reading.lines.map((line) => ({
      at: iso(line.at) ?? "",
      type: line.type,
      id: line.id,
      outcome: line.outcome,
      method: line.method,
      commit: line.commit,
    })),
    dropped: reading.dropped,
  };
}

function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/** The Complete plans of both sweeps whose file changed in the window before the request, its edge included. */
function completedInWindow(readings: Readings): number {
  const plans = readings.plans.value;
  if (plans === null) return 0;
  return [...plans.live, ...plans.archived].filter(
    (plan) => plan.terminal && readings.now - plan.mtimeMs <= COMPLETED_WINDOW_MS,
  ).length;
}

/**
 * The sandbox's verdict on this week. Each counted account's weekly percentage is read through the
 * card's roll and fetch-time guard, as the account rows read it, so a week whose reset has passed
 * since the fetch counts as wholly remaining; it is held to 0..100, so an account over its limit
 * adds no budget and one week spent. Plans left is budget over the cost per plan, taken as budget
 * times completed over spent, the same quotient with one rounding fewer, and every comparison runs
 * on the unrounded figures. Where plans finished and nothing was spent there is no cost to divide by,
 * and the untouched budget reads underused with no plans-left figure, so no division reaches the
 * wire, where JSON would write Infinity or NaN as null without a word. It takes the roster's repos
 * as the health view already built them, so it builds them once.
 */
function verdictOver(readings: Readings, repos: readonly Repo[]): Verdict {
  let accounts = 0;
  let budget = 0;
  let spent = 0;
  for (const account of readings.usage.value ?? []) {
    if (account.sevenDay === null) continue;
    const week = rolledWeekly(account.sevenDay, measuredAt(account, readings.now), readings.now);
    const share = Math.min(Math.max(week.pct, 0), 100) / 100;
    accounts += 1;
    budget += 1 - share;
    spent += share;
  }
  const completedPlans = completedInWindow(readings);
  const queued = repos.reduce((sum, repo) => sum + queueDepth(repo), 0);
  const counted = {
    accounts,
    budgetWeeks: accounts === 0 ? null : oneDecimal(budget),
    spentWeeks: accounts === 0 ? null : oneDecimal(spent),
    completedPlans,
  };
  const unknown = (reason: NonNullable<Verdict["reason"]>): Verdict => ({
    word: "unknown",
    reason,
    ...counted,
    costPerPlan: null,
    plansLeft: null,
    queued,
    marginPlans: null,
    lever: null,
    estimate: true,
  });
  if (accounts === 0) return unknown("no-accounts");
  if (completedPlans === 0) return unknown("no-completed-plans");
  // The roster builder reads a never-read roster as no repos and a never-read queues source as no
  // entries, so either would count zero queued; a source keeps its last value once it has read.
  if (readings.roster.value === null || readings.queues.value === null) return unknown("no-queue");
  if (spent === 0) {
    return {
      word: "underused",
      reason: null,
      ...counted,
      costPerPlan: 0,
      plansLeft: null,
      queued,
      marginPlans: null,
      lever: UNDERUSED_LEVER,
      estimate: true,
    };
  }
  const plansLeft = (budget * completedPlans) / spent;
  const margin = plansLeft * UNDERUSED_MARGIN;
  let word: "underused" | "balanced" | "overcommitted" = "balanced";
  if (plansLeft < queued) word = "overcommitted";
  else if (plansLeft - queued > margin) word = "underused";
  const levers = { underused: UNDERUSED_LEVER, balanced: BALANCED_LEVER, overcommitted: OVERCOMMITTED_LEVER };
  return {
    word,
    reason: null,
    ...counted,
    costPerPlan: oneDecimal(spent / completedPlans),
    plansLeft: oneDecimal(plansLeft),
    queued,
    marginPlans: oneDecimal(margin),
    lever: levers[word],
    estimate: true,
  };
}

// ---------------------------------------------------------------------------------------------
// Rollout
// ---------------------------------------------------------------------------------------------

/**
 * The standup card over every row the reader holds, or null while the source has never read. A
 * row is waiting where it has commits, its commits are among the changes, and its oldest commit
 * is among the oldest.
 */
function rolloutSummary(readings: Readings): RolloutSummary | null {
  const reading = readings.rollout.value;
  if (reading === null) return null;
  let oldest: number | null = null;
  let changes = 0;
  let waiting = 0;
  for (const row of reading.rows) {
    changes += row.toRollOut;
    if (row.toRollOut > 0) waiting += 1;
    if (row.oldestAt === null) continue;
    const at = Date.parse(row.oldestAt);
    if (Number.isFinite(at) && (oldest === null || at < oldest)) oldest = at;
  }
  return { rows: [...reading.rows], waiting, changes, oldestAt: iso(oldest), readAt: reading.readAt };
}

/**
 * The standup page's shared card: every repository's shared rows merged newest first by committer
 * date and capped at `SHARED_ROW_CAP` overall, each row naming its repository. The card is null
 * while the source has never read well, or no repository with a client branch has a default branch
 * commit in the window.
 */
function sharedOf(readings: Readings): StandupView["shared"] {
  const reading = readings.rollout.value;
  if (reading === null || reading.shared.length === 0) return null;
  const rows = [...reading.shared].sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
  return { rows: rows.slice(0, SHARED_ROW_CAP), readAt: reading.readAt };
}

/** The rows with something to roll out, the Needs-me page's group, or null while the source has never read. */
function rolloutWaiting(readings: Readings): RolloutRow[] | null {
  const reading = readings.rollout.value;
  if (reading === null) return null;
  return reading.rows.filter((row) => row.toRollOut > 0);
}

/**
 * The row of the client branch a persona's checkout is on, or null: where the source has never
 * read, where the checkout was not read, where its HEAD is detached, or where its branch is not a
 * client branch, so a worker on the default branch draws no card.
 */
function rolloutOf(readings: Readings, workdir: string): RolloutRow | null {
  const reading = readings.rollout.value;
  if (reading === null) return null;
  const checkout = reading.checkouts.find((candidate) => sameFolder(candidate.root, workdir));
  if (checkout === undefined || checkout.branch === null) return null;
  const { branch } = checkout;
  return reading.rows.find((row) => row.repo === checkout.repo && row.branch === branch) ?? null;
}

// ---------------------------------------------------------------------------------------------
// The four views
// ---------------------------------------------------------------------------------------------

function healthLine(readings: Readings, repos: readonly Repo[], hands: number): HealthLine {
  const holes = holesOf(readings, repos).length;
  const known = readings.roster.value !== null;
  return {
    expected: known ? repos.length : null,
    reporting: known ? repos.length - holes : null,
    holes,
    hands,
    held: readings.held.length,
  };
}

function oldestOpen(items: readonly Item[], repo: string): string | null {
  let oldest: number | null = null;
  for (const item of items) {
    if (item.repo !== repo || item.kind === "hands" || item.openedAt === null) continue;
    const at = Date.parse(item.openedAt);
    if (oldest === null || at < oldest) oldest = at;
  }
  return iso(oldest);
}

/**
 * A repository's current step, from the live swept plan under its folder whose whole status reads
 * In Progress, case-insensitive as `terminal` compares, and which changed last. A repository works
 * one plan at a time by the queue's own rule, so the newest is the one in hand. The section is the
 * Chapter count, the number the plan page and the repo page's plan row draw.
 */
function stepOf(readings: Readings, workdir: string): RepoStep | null {
  let current: PlanReading | null = null;
  for (const plan of plansOf(readings, workdir)) {
    if (plan.dir === ARCHIVE_DIR || plan.reading.status.toLowerCase() !== "in progress") continue;
    if (current === null || plan.reading.mtimeMs > current.mtimeMs) current = plan.reading;
  }
  if (current === null) return null;
  return { section: current.chapterList.length, sectionCount: current.sections, next: current.next };
}

function lastDone(readings: Readings, workdir: string): string | null {
  let latest: number | null = null;
  for (const plan of plansOf(readings, workdir)) {
    if (!plan.reading.terminal) continue;
    if (latest === null || plan.reading.mtimeMs > latest) latest = plan.reading.mtimeMs;
  }
  return iso(latest);
}

/**
 * When a repo's unseen window opens: its caught-up time, or a day before the request where the
 * operator has not caught it up. The one instant `unseen`, `changed` and `unseenSince` share.
 */
function sinceOf(readings: Readings, repo: Repo): { since: number; caughtUpAt: number | null } {
  const caughtUpAt = (readings.marks ?? EMPTY_MARKS).repos.get(repo.persona.name) ?? null;
  return { since: caughtUpAt ?? readings.now - CHANGED_WINDOW_MS, caughtUpAt };
}

/**
 * What the operator has not looked at in one repo: plans modified after the window opened whose status
 * or chapter count differs from the snapshot the operator took, or that have none, plus open asks
 * filed after it. A seen plan with the same status and chapter count is not counted again however
 * often its file is touched.
 */
function unseenOf(readings: Readings, repo: Repo): number {
  const { since } = sinceOf(readings, repo);
  const seen = (readings.marks ?? EMPTY_MARKS).plans;
  let count = repo.asks.filter((ask) => ask.openedAt !== null && ask.openedAt > since).length;
  for (const plan of plansOf(readings, repo.persona.workdir)) {
    if (plan.reading.mtimeMs <= since) continue;
    const mark = seen.get(planMarkKey(rootName(plan.reading.root), plan.rel));
    if (
      mark === undefined ||
      mark.status !== plan.reading.status ||
      mark.chapters !== plan.reading.chapterList.length
    ) {
      count += 1;
    }
  }
  return count;
}

function queueDepth(repo: Repo): number {
  return (
    repo.status?.entries.filter((entry) => entry.word === "up next" || entry.word === "queued").length ?? 0
  );
}

export function standupView(readings: Readings): StandupView {
  const repos = fleet(readings);
  const items = needsYou(readings, repos);
  return {
    sandbox: readings.host,
    heading: machineHeading(readings),
    needsYou: items,
    rollout: rolloutSummary(readings),
    repos: repos.map((repo) => ({
      name: repo.persona.name,
      state: repo.state,
      queueDepth: queueDepth(repo),
      worker: workerOf(readings, repo),
      unseen: unseenOf(readings, repo),
      lastDoneAt: lastDone(readings, repo.persona.workdir),
      oldestOpenAt: oldestOpen(items, repo.persona.name),
      step: stepOf(readings, repo.persona.workdir),
      storeRefused: repo.storeRefused,
      asOf: asOf(readings),
      held: readings.held,
    })),
    shared: sharedOf(readings),
    health: healthLine(readings, repos, items.filter((item) => item.kind === "hands").length),
    asOf: asOf(readings),
    held: readings.held,
  };
}

/**
 * The Needs-me page's view: the standup view's items, grouped by kind. Within a group the items keep
 * the order `needsYou` gives them, so the page's sorts start from the same list the standup page shows.
 */
export function needsMeView(readings: Readings): NeedsMeView {
  const repos = fleet(readings);
  const items = needsYou(readings, repos);
  return {
    sandbox: readings.host,
    groups: {
      blocked: items.filter((item) => item.kind === "blocked"),
      ask: items.filter((item) => item.kind === "ask"),
      hands: items.filter((item) => item.kind === "hands"),
      review: repos.flatMap((repo) => reviewsOf(readings, repo, timelineOf(readings, repo.persona.name))),
    },
    rollout: rolloutWaiting(readings),
    asOf: asOf(readings),
    held: readings.held,
  };
}

/** The Today kinds in list order, the order acting on them unblocks the most. */
const TODAY_KIND_ORDER: readonly TodayKind[] = ["unblock", "approve", "decide", "answer"];

/** The states a Workers row reads in that put it on the Today screen's Running list. */
const RUNNING_STATES: readonly WorkerState[] = ["working", "asking", "paused"];

/** How far back a `goal-complete` line puts its plan on the Finished list, and how many the list holds. */
export const FINISHED_WINDOW_MS = 48 * 60 * 60 * 1000;
export const FINISHED_CAP = 5;

/** The effect sentences the Today items carry, page copy held here so the page and the view agree. */
export const APPROVE_EFFECT = "Approving on GitHub lands it on main. Nothing on this page merges.";
export const NOTHING_NEEDS_YOU = "Nothing needs you.";
/** The longest blocked reason an unblock item's effect quotes, in code points, as the Dismiss line cuts one. */
export const MAX_STOPPED_REASON = 200;

/**
 * A worker-written blocked reason as an unblock item's effect quotes it: one line with the invisible
 * class dropped, its quotation marks made single and a run of them made one, its closing stops
 * dropped so the sentence ends once, and cut to `MAX_STOPPED_REASON` code points, so the text
 * reads as the worker's words and never as the page's own.
 */
function stoppedReason(text: string): string {
  return fit(oneLine(text).replace(/[.!?\s]+$/u, ""), MAX_STOPPED_REASON);
}

/** When a Today item came up, in epoch milliseconds: a review's ready time, any other item's opening time; null where it names none. */
function cameUpAt(item: Item | ReviewItem): number | null {
  const at = Date.parse((item.kind === "review" ? item.readyAt : item.openedAt) ?? "");
  return Number.isFinite(at) ? at : null;
}

/**
 * The count sentence above the Today list: how many items wait, or that nothing does. The page
 * adds the oldest item's age from `oldestOf` as clock text, so an age that moves is not a change
 * of this sentence.
 */
function ledeOf(items: readonly { item: Item | ReviewItem }[]): string {
  if (items.length === 0) return NOTHING_NEEDS_YOU;
  return items.length === 1 ? "1 thing needs you." : `${String(items.length)} things need you.`;
}

/** The time the oldest Today item came up, as `cameUpAt` reads each, as an ISO string; null where no item names a time. */
function oldestOf(items: readonly { item: Item | ReviewItem }[]): string | null {
  let oldest: number | null = null;
  for (const { item } of items) {
    const at = cameUpAt(item);
    if (at !== null && (oldest === null || at < oldest)) oldest = at;
  }
  return iso(oldest);
}

/**
 * What waits on the operator, ranked and numbered as the Today list draws it, from the readings the
 * Needs me view draws: each blocked entry and each account needing sign-in as `unblock`, each review
 * as `approve`, each blocking ask as `decide` and each other ask as `answer`. A hands item drawn from
 * a blocked entry is left out, since the entry stands as its own unblock item. The kinds run in that
 * order whatever their ages, and within a kind the item that came up first leads, an undated one
 * after every dated one. The Today view's `first` and the summary's `needsYou` both read it.
 */
export function todayItems(readings: Readings): TodayItem[] {
  const repos = fleet(readings);
  const folders = new Map(repos.map((repo) => [repo.persona.name, rootName(repo.persona.workdir)] as const));
  const who = (persona: string, pullRequest: number | null = null): string =>
    [folders.get(persona) ?? persona, persona, ...(pullRequest === null ? [] : [`PR ${String(pullRequest)}`])].join(" · ");
  const items: Omit<TodayItem, "number">[] = [];

  for (const repo of repos) {
    for (const blocked of blockedEntries(readings, repo)) {
      items.push({
        kind: "unblock",
        who: who(blocked.repo),
        title: blocked.title !== "" ? blocked.title : (blocked.item.entryId ?? blocked.item.text),
        effect: `${blocked.repo} stopped: "${stoppedReason(blocked.item.text)}".`,
        acts: ["discuss", "dismiss"],
        item: blocked.item,
      });
    }
  }
  // An account's item names no persona; a hands item that does stands for a blocked entry listed above.
  for (const hands of handsItems(readings, repos)) {
    if (hands.repo !== null) continue;
    items.push({ kind: "unblock", who: "Hands", title: hands.text, effect: hands.text, acts: [], item: hands });
  }
  for (const repo of repos) {
    for (const review of reviewsOf(readings, repo, timelineOf(readings, repo.persona.name))) {
      items.push({
        kind: "approve",
        who: who(review.repo, review.pullRequest),
        title: review.title,
        effect: APPROVE_EFFECT,
        acts: [
          ...(review.pullRequestUrl !== null ? (["open-pr"] as const) : []),
          "done",
        ],
        item: review,
        // Only a sweep root: the plan route answers 400 for any other, which the page would draw as a failure.
        root: rootMatches(readings, repo.persona.workdir) ? rootName(repo.persona.workdir) : "",
      });
    }
  }
  for (const repo of repos) {
    for (const ask of repo.asks) {
      const item = askItem(repo, ask);
      const persona = repo.persona.name;
      items.push({
        kind: item.blocking ? "decide" : "answer",
        who: who(persona),
        title: item.askTitle ?? item.text,
        effect: item.blocking
          ? `${persona} is stopped until you answer. Agree takes the recommendation.`
          : `${persona} proceeds on the recommendation. Answer only to change it.`,
        acts: [...((item.recommend ?? "").trim() !== "" ? (["agree"] as const) : []), "answer", "discuss", "dismiss"],
        item,
      });
    }
  }

  return items
    .map((one, index) => ({ one, index, at: cameUpAt(one.item) }))
    .sort((left, right) => {
      const kind = TODAY_KIND_ORDER.indexOf(left.one.kind) - TODAY_KIND_ORDER.indexOf(right.one.kind);
      if (kind !== 0) return kind;
      if (left.at !== right.at) {
        if (left.at === null) return 1;
        if (right.at === null) return -1;
        return left.at - right.at;
      }
      return left.index - right.index;
    })
    .map(({ one }, index): TodayItem => ({ kind: one.kind, number: index + 1, who: one.who, title: one.title, effect: one.effect, acts: one.acts, item: one.item, ...(one.root === undefined ? {} : { root: one.root }) }));
}

/**
 * The Today page's view. `first` is `todayItems`, what waits on the operator in list order.
 * `running` is the Workers rows that read working, asking or paused, in the Workers view's order;
 * `finished` the plans whose newest `goal-complete` line is inside `FINISHED_WINDOW_MS` of the
 * request, newest first, at most `FINISHED_CAP`. It writes no mark.
 */
export function todayView(readings: Readings): TodayView {
  const repos = fleet(readings);
  const ranked = todayItems(readings);
  const running = workersView(readings)
    .rows.filter((row) => RUNNING_STATES.includes(row.state))
    .map(({ name, state, title, step, lastTurnAt }): RunningRow => ({ name, state, title, step, lastTurnAt }));

  return {
    lede: ledeOf(ranked),
    oldestAt: oldestOf(ranked),
    first: ranked,
    running,
    finished: finishedOf(readings, repos),
    health: verdictOver(readings, repos).word,
    asOf: asOf(readings),
    held: readings.held,
  };
}

/**
 * The plans finished recently: per persona, each plan named by a `goal-complete` line inside
 * `FINISHED_WINDOW_MS` of the request, once, at its newest such line, with the title of the queue
 * entry whose plan segment names it where one does. Newest first across the fleet, at most
 * `FINISHED_CAP`. A line carries its plan's file name alone, as a Workers row's timeline does.
 */
function finishedOf(readings: Readings, repos: readonly Repo[]): FinishedRow[] {
  const rows: (FinishedRow & { atMs: number })[] = [];
  for (const repo of repos) {
    const newest = new Map<string, TimelineEvent>();
    for (const line of timelineOf(readings, repo.persona.name)) {
      if (line.event !== "goal-complete" || !Number.isFinite(line.tsMs) || readings.now - line.tsMs > FINISHED_WINDOW_MS) continue;
      const name = eventPlanName(line.plan);
      const held = newest.get(name);
      if (held === undefined || line.tsMs >= held.tsMs) newest.set(name, line);
    }
    for (const [name, line] of newest) {
      const entry = repo.queue?.entries.find((one) => one.planSegment !== null && one.planSegment !== undefined && eventPlanName(one.planSegment) === name);
      rows.push({ name: repo.persona.name, title: entry?.title ?? null, plan: lastSegment(line.plan), at: line.ts, atMs: line.tsMs });
    }
  }
  rows.sort((left, right) => right.atMs - left.atMs);
  return rows.slice(0, FINISHED_CAP).map(({ atMs: _atMs, ...row }) => row);
}

/**
 * The view of one open ask, or null when no roster entry is called `name` or its ledger lists no open
 * ask with that id. `threadLink` turns a session id into its thread's link, and is asked only for
 * the lineage's session that has not ended, where one exists.
 */
export function askView(
  readings: Readings,
  name: string,
  askId: string,
  threadLink: (sessionId: string) => string | null,
): AskView | null {
  const repo = fleet(readings).find((candidate) => candidate.persona.name === name);
  if (repo === undefined) return null;
  const ask = repo.open.find((candidate) => candidate.id === askId);
  if (ask === undefined) return null;
  const item = askItem(repo, ask);
  const mark = (readings.marks ?? EMPTY_MARKS).handled.get(handledKey(repo.persona.name, ask.id));
  const handled = mark?.kind === "ask" && handledHides(mark, ask) ? mark : null;
  return {
    repo: repo.persona.name,
    askId: ask.id,
    askTitle: item.askTitle,
    question: item.text,
    recommend: ask.recommend,
    blocking: item.blocking,
    openedAt: item.openedAt,
    reraisedAt: item.reraisedAt,
    title: ask.entryTitle,
    planPath: item.planPath,
    brief: ask.brief === null ? null : pageBrief(ask.brief),
    thread: repo.record === null ? null : threadLink(repo.record.sessionId),
    handled: handled !== null,
    handledAt: handled === null ? null : iso(handled.markedAt),
    how: handled === null ? null : handled.how,
    asOf: asOf(readings),
    held: readings.held,
  };
}

/**
 * Whether the readings show that an ask they do not list open is not open: the roster names no such
 * persona, or the persona's reading lists the ask as recently closed, or could have listed it open. An
 * empty roster shows nothing, since the roster reader answers a file it has never read well with one. Nor
 * does a reading held from an earlier pass, since the ask may have been opened, or opened again, after it.
 */
export function askNotOpen(readings: Readings, name: string, askId: string): boolean {
  const personas = readings.roster.value ?? [];
  if (personas.length === 0) return false;
  if (!personas.some((persona) => persona.name === name)) return true;
  const reading = readings.ledger.value?.find((item) => item.name === name);
  if (reading === undefined || reading.stale === true) return false;
  return reading.recentlyClosed.some((ask) => ask.id === askId) || answers(reading);
}

/** The view of one roster entry, or null when no entry is called `name`. */
export function repoView(readings: Readings, name: string): RepoView | null {
  const repo = fleet(readings).find((candidate) => candidate.persona.name === name);
  if (repo === undefined) return null;
  const { workdir } = repo.persona;
  const { since, caughtUpAt } = sinceOf(readings, repo);

  // A repo whose folder no configured root names carries no plan list, since nothing was swept for it.
  let changed: PlanRow[] | null = null;
  if (rootMatches(readings, workdir) && readings.plans.value !== null) {
    changed = plansOf(readings, workdir)
      .filter((plan) => plan.reading.mtimeMs > since)
      .sort((left, right) => right.reading.mtimeMs - left.reading.mtimeMs)
      .map(planRow);
  }

  const swept = indexOf(readings).byFile;
  const queue = repo.queue;
  const upNext: PlanRow[] = [];
  if (queue !== null && repo.status !== null) {
    const entries = new Map(queue.entries.map((entry) => [entry.id, entry]));
    for (const status of repo.status.entries) {
      if (status.word !== "up next" && status.word !== "queued") continue;
      const entry = entries.get(status.id);
      if (entry !== undefined) upNext.push(entryRow(readings, workdir, entry, queue.readings.get(status.id), swept));
    }
  }

  return {
    name: repo.persona.name,
    heading: repoHeading(readings, workdir),
    rollout: rolloutOf(readings, workdir),
    changed,
    upNext,
    worker: workerOf(readings, repo),
    unseenSince: iso(caughtUpAt),
    asOf: asOf(readings),
    held: readings.held,
  };
}

/** The view of one swept plan, or null when no plan under that root name has that relative path. */
export function planView(readings: Readings, root: string, relativePath: string): PlanView | null {
  const plan = indexOf(readings).byName.get(JSON.stringify([foldRootName(root), relativePath]));
  if (plan === undefined) return null;
  const { reading } = plan;
  const wanted = comparablePath(path.resolve(reading.path));
  const openAsks = fleet(readings)
    .filter((repo) => sameFolder(repo.persona.workdir, reading.root))
    .flatMap((repo) =>
      repo.asks
        .filter((ask) => {
          const file = askPlanFile(repo.persona.workdir, ask);
          return file !== null && comparablePath(file) === wanted;
        })
        .map((ask) => askItem(repo, ask)),
    );
  return {
    root: rootName(reading.root),
    path: plan.rel,
    title: reading.stem,
    status: reading.status,
    goal: reading.goal,
    serves: reading.serves ?? null,
    brief: readings.plans.value?.briefs?.get(reading.path) ?? null,
    sections: [...reading.sectionList],
    chapters: [...reading.chapterList],
    next: reading.next,
    openAsks,
    source: null,
    asOf: asOf(readings),
    held: readings.held,
  };
}

/**
 * The repository a configured root's checkout was grouped under by the rollout reader, with the
 * root's configured path, or null: where no configured root goes by `root`, where the source has
 * never read, or where the reader skipped that root, so it has no checkout entry. The entry is the
 * one `checkoutOf` writes for every grouped root whatever branch it is on, so a worker on its trunk
 * still names its repository.
 */
export function checkoutRepoOf(readings: Readings, root: string): { workdir: string; repo: string } | null {
  const workdir = readings.roots.find((configured) => foldRootName(rootName(configured)) === foldRootName(root));
  if (workdir === undefined) return null;
  const checkout = readings.rollout.value?.checkouts.find((candidate) => sameFolder(candidate.root, workdir));
  return checkout === undefined ? null : { workdir, repo: checkout.repo };
}

/**
 * The view of a plan read from its branch: `text` is the plan file's text at `source`'s commit and
 * `briefText` its brief's, null where the commit holds no brief. Null where the text is no plan
 * doc, one with no `Status:` header. The brief takes the cap a swept brief takes, so a file over it
 * is no brief here either. The open asks are the asks on this root whose plan path names this file,
 * as a swept plan's are. `root` is answered in its configured spelling.
 */
export function branchPlanView(readings: Readings, root: string, relativePath: string, text: string, briefText: string | null, source: PlanSource): PlanView | null {
  const parsed = parsePlan(text);
  if (parsed === null) return null;
  const workdir = readings.roots.find((configured) => foldRootName(rootName(configured)) === foldRootName(root)) ?? root;
  const wanted = comparablePath(path.resolve(workdir, relativePath));
  const openAsks = fleet(readings)
    .filter((repo) => sameFolder(repo.persona.workdir, workdir))
    .flatMap((repo) =>
      repo.asks
        .filter((ask) => {
          const file = askPlanFile(repo.persona.workdir, ask);
          return file !== null && comparablePath(file) === wanted;
        })
        .map((ask) => askItem(repo, ask)),
    );
  const brief = briefText === null || Buffer.byteLength(briefText, "utf8") > MAX_BRIEF_FILE_BYTES ? null : parseBrief(briefText);
  return {
    root: rootName(workdir),
    path: relativePath,
    title: planStem(relativePath.slice(relativePath.lastIndexOf("/") + 1)),
    status: parsed.status,
    goal: parsed.goal,
    serves: parsed.serves ?? null,
    brief,
    sections: [...parsed.sectionList],
    chapters: [...parsed.chapterList],
    next: parsed.next,
    openAsks,
    source,
    asOf: asOf(readings),
    held: readings.held,
  };
}

/**
 * The records the health page lists: a stale or ended record is left out where a live record carries its
 * lineage, so a restarted persona is listed once. One with no live successor, or with no lineage, stays.
 */
function listedRecords(records: readonly SessionRecord[]): SessionRecord[] {
  const live = new Set(records.flatMap((record) => (record.state === "live" && record.lineage ? [record.lineage] : [])));
  return records.filter((record) => !(record.state !== "live" && record.lineage && live.has(record.lineage)));
}

export function healthView(readings: Readings): HealthView {
  const repos = fleet(readings);
  const records = listedRecords(readings.records);
  const sessions = records.map((record) => sessionLine(readings, record));
  return {
    expected: readings.roster.value === null ? null : repos.length,
    reporting: readings.roster.value === null ? null : repos.length - holesOf(readings, repos).length,
    holes: holesOf(readings, repos),
    sessions,
    kit: kitOf(readings, records, sessions),
    proven: provenOf(readings),
    capacity: (readings.usage.value ?? []).map((account) => accountLine(account, readings.now)),
    verdict: verdictOver(readings, repos),
    hands: handsItems(readings, repos),
    asOf: asOf(readings),
    held: readings.held,
  };
}

// ---------------------------------------------------------------------------------------------
// Changelog
// ---------------------------------------------------------------------------------------------

/**
 * The Changelog screen's view: the rows of every repository's changelog record, or of the one
 * `repo` names, merged newest first, the first `count` of them. Each repository's rows stay in their
 * own landing order, the log's, even where their committer times run backwards: the merge takes, at
 * each step, the repository whose next row has the newest landing time, a tie going to the
 * repository name in code-point order, and never sorts the list by time. A `repo` no record names
 * gives an empty list. While the rollout source is unread, `repos` and `entries` are empty.
 */
export function changelogView(readings: Readings, repo: string | null, count: number): ChangelogView {
  const records = readings.rollout.value?.changelog ?? [];
  const filtered = records.filter((record) => repo === null || record.repo === repo);
  const heads = filtered.map((record) => ({ record, next: 0 }));
  const entries: ChangelogLine[] = [];
  while (entries.length < count) {
    let best: (typeof heads)[number] | null = null;
    let bestAt = 0;
    for (const head of heads) {
      const row = head.record.rows[head.next];
      if (row === undefined) continue;
      const at = Date.parse(row.at);
      // Repository names pass `repoNameFault`, ASCII alone, so code-unit order is code-point order.
      if (best === null || at > bestAt || (at === bestAt && head.record.repo < best.record.repo)) {
        best = head;
        bestAt = at;
      }
    }
    if (best === null) break;
    const row = best.record.rows[best.next];
    best.next += 1;
    if (row === undefined) break;
    const entry = row.entry;
    entries.push({
      repo: best.record.repo,
      path: row.path,
      at: row.at,
      title: entry?.title ?? null,
      kind: entry?.kind ?? null,
      product: entry?.product ?? null,
      corrects: entry?.corrects ?? null,
      correctedBy: entry?.correctedBy ?? null,
      parts: entry === null ? [] : [...entry.parts],
      unreadable: entry === null,
    });
  }
  const total = filtered.reduce((sum, record) => sum + record.rows.length, 0);
  return {
    repos: records.map((record) => ({ repo: record.repo, count: record.rows.length, stale: record.stale, readAt: record.readAt })),
    repo,
    entries,
    total,
    more: total > count,
    older: filtered.reduce((sum, record) => sum + record.older, 0),
    asOf: asOf(readings),
    held: readings.held,
  };
}
