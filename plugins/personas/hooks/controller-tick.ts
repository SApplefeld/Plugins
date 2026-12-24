// controller-tick.ts: the controller tick's bodies. The armed heartbeat
// tick, which stamps the liveness files, refreshes or yields the claim,
// promotes a passive reader whose holder went stale and runs the pair
// drain; the inbox drain, one record per call; the always part of the
// controller tick, the supervisor mailbox pass; the idle part, the fleet
// wake, the reconciliation pass, the cost bookkeeping, the self-review, the
// git probe, the finding and plan-record routing, the planner, the ask tick,
// the proposal, the controller decision and its actuators; and the tick
// that runs them in order. hooks/index.ts holds the wiring: the two timer
// registrations, the catch that carries a tick's failure to the fleet
// reading, the context builder, and every statement a test reads from that
// file's source: the prompt submits and the delivery frames
// test-personas/injection-ledger.mjs sizes, the fleet notes it reads, the
// model calls whose scrub test-personas/redactor-module-test.mjs pins, and
// the completeRoot call lines test-personas/supervisor-natural-exit-test.sh
// reads.
//
// No `import $` and no side effects at load. The engine's loader follows
// `$` only into functions declared in hooks/index.ts, so each function here
// takes a TickContext, which hooks/index.ts builds once per session.start,
// after every state declaration the bodies read and before either timer
// registers. The engine's verbs and the helpers that take `$` cross as
// closures; the session and the register-scope constants cross as the same
// references; each register-scope and module-level `let` crosses as a
// getter, and a setter where a body writes it, read at the moment the body
// reads it. The module holds no state of its own, since the tick harness
// evaluates it once per process while it loads a fresh hooks/index.ts per
// case.

import { ASKS_OPEN_BLOCKING_MAX, ASK_TITLE_COST_CAP, ASK_TITLE_ERROR_STREAK, ASK_TITLE_NUDGE_CAP, LINE_TERMINATOR, activateNext, bracketSafeText, closeAsk, closedPlanVerdicts, createDefaultState, hasStartableWork, headPoints, headItems, holdOf, isPlanningDue, isRootFinished, oneLine, openAskEntries, parseState, planningCapReached, linkWaitersOf, previousRoundBlocked, recordPreviousSession, releasePullRequestWaiter, releaseRecordWaiter, rootBudgetBlocked, shouldYield, switchToPlan, PULL_REQUEST_READS_PER_TICK, PULL_REQUEST_READ_EVERY_MS, PULL_REQUEST_WAIT_FALLBACK_MS, QUIET_HELD_MAX, TURN_BUDGET_REASON, type AgentState, type AskEntry, type EnvGit, type GoalNode, type PullRequestRelease, type PullRequestReleaseWord, type PullRequestState, type QuietHeld, type RecordWaitLink, type RunLines, type SentFinding, type SentPlanRecord, type SentRecord } from "./agent-state";
import type { liveAsk as liveAskFromModule, openLedgerAsk as openLedgerAskFromModule, shadowAsk as shadowAskFromModule, shadowOutcome as shadowOutcomeFromModule, tickOpenAsk as tickOpenAskFromModule, withdrawLiftedAskBy as withdrawLiftedAskByFromModule } from "./ask-layer";
import { homeDirOf, stampBeat, stampSupervisorFile, type BeatHost, type HeartbeatEntry } from "./beat";
import { cacheTick, type CacheClockState } from "./cache-clock";
import { checkpointRestartUntaken, withdrawCheckpointRequest, type CheckpointMemory } from "./checkpoint-restart";
import type { ExpectedTurn, SubmitOutcome } from "./channel-text";
import { INBOX_DRAIN_IDLE_TICKS, claimResource, commonsEntriesLackingLiveness, commonsWinner, livenessLackChanged, orphanLivenessFiles, readAllClaims, readAllEntries, type CommonsStore, type LivenessLack, type LivenessReader, type StoreRetryState } from "./commons";
import { compactionPassStep, type CompactionPassDeps, type CompactionPassOption } from "./compaction-pass";
import { backoffFactor, bumpWindow, effectiveWindowCount, estimateTokens, fnv1aHash, shouldRunClassify } from "./cost-ledger";
import { splitOf } from "./decision-journal";
import type { drainBoxNotices as drainBoxNoticesFromModule, drainOrphanSweep as drainOrphanSweepFromModule, drainRecordWakes as drainRecordWakesFromModule, drainSupervisorMailbox as drainSupervisorMailboxFromModule, RecordWakeMemory } from "./drains";
import { fleetReadingOf, readFleetRows, type FleetLine, type fleetPromptText } from "./fleet";
import type { PluginHost } from "./host";
import { readyRootToClose, shownDoneStatement, workUnderRootDone } from "./goal-persona";
import { handoverRestartClearOf, type HandoverNote } from "./handover";
import type { HookBudget, LiveAskResult } from "./jev-live";
import { CARRIED_RECORD_LINE, CLOSED_RECORD_TTL_MS, COORDINATOR_GROUND, OPEN_RECORD_TTL_MS, OPERATOR_MESSAGE_ID, SKIP_NOTE_NO_CLAIM, SweepDeleteError, askKey, claimReaderRole, deliveryArchitectLine, deliveryGroundIn, deliveryPrefix, deliveryRecordProblem, enforceChannelWindow, isCitedRecord, isLeftByTaker, isQuietRecord, listInboxRecords, mayReachPersona, parseStoreRecord, readAskRecord, readInboxRecord, sendPluginRecord, sentRecordFate, sweepExpiredRecords, type InboxRecord, type InboxRecordWithText, type OperatorQuote } from "./operator";
import { BODY_REMOVE_MAX_NAMES, bodyFolderPath, commonsKeysLackingRecordBodies, commonsLackChanged, handOverBodyFiles, orphanBodyFiles, putBackText, takeBodyFallbacks, turnoverWaitPassed } from "./record-bodies";
import { PLAN_ARCHIVE_DIRS } from "./plan-record";
import { isCommit, provenDoneDirOf } from "./proven-done";
import { RECORD_VERDICT_WORDS, RECORD_WAIT_FALLBACK_MS, THING_WAIT_FALLBACK_MS, WAIT_LIMIT_SECONDS, claimVerdictFor, endOf, endingFor, failsInARow, heartbeatOf, noteFor, pullRequestIdOf, readRecordLines, releasedMarkOf, thingNoteFor, verdictFor, waitIdOf, waitText, type RecordFileRead, type RecordLine, type RecordReleaseWord, type ThingEndWord, type ThingReleaseWord } from "./proven-record";
import { lookupQuote } from "./quote-lookup";
import { nudgeSha256Hex } from "./recognition";
import { isPlanEntry, reactivateAskedEntry, roundSummaryText } from "./plan-route";
import { CONTROLLER_DECISION, PLAN_SWITCH, PLAN_SWITCH_NO_MATCH, controllerLabelsOf, controllerLastAnswerText, controllerStateText, kaizenLine, resolverOf, type ControllerStateFact } from "./question-catalog";
import { scrubText } from "./redactor";
import { REFUSAL_COORDINATOR_TEXT, REFUSAL_TELL_TRIES_MAX, REFUSAL_THREAD_TEXT, refusalHoldStands, refusalTellingDue, refusalTextOf, refusalWaitStands } from "./refusal-hold";
import { routineDue, scheduleWords } from "./routines";
import { RUN_LINE_ERROR_MAX_CHARS, RUN_LINE_TOOL, activeLeafHolderOf, hourLineHeld, hourLineOwed, hourLineSince, hourLineText, hourLineTurnShowsWork, hourPositionOf, isWorkerSession, releaseHourLineMark, runLineRefusalOf, runLineTitleOf, sendHourLine, sendStallLine, stallLineOwed, stallLineText, stallSince, stallSpanPassed, takeHourLineMark, threadLineAt, type HourLineMark } from "./run-lines";
import { FINDING_COOLOFF_MS, FINDING_UNROUTABLE_AFTER_MS, buildSelfReviewInput, dedupeSelfReview, evictSelfReview, isClosureTimingLesson, isSelfScoringLesson, reviewOwnRecord, shouldSelfReview } from "./self-review";
import type { SessionState } from "./session-state";
import { copyPersonaStoreIfDue, readPersonaStore, storedTreeText, writePersonaStore } from "./store-files";
import { safeErrorText } from "./text";
import { AGENT_HOLD_REPORT_MS } from "./turn-state-text";
import { openAskBy, ownAskStands } from "./worker-ask";
import type { ProcessRunInit, ProcessRunResult } from "claude-code";

// The line that opens the planner's roadmap block when the roadmap was read
// from an archive place.
const ROADMAP_ARCHIVED_SENTENCE = "This roadmap is archived as complete; plan only what the objective still needs.";

// The parameters of a module function after its deps argument, so a
// context field over an ask-layer or drains wrapper carries that wrapper's
// own parameter list.
type AfterDeps<F> = F extends (deps: any, ...rest: infer R) => any ? R : never;

// The pull request release step's memory, which hooks/index.ts holds for the
// module's life and never stores, so a new session reads every waiting entry
// at once. Each key is an entry's id and its pausedAt, so a new pause of the
// same entry reads at once too. lastReadAt holds the clock of each key's last
// read; readFailedLogged holds each key whose failed read has written its one
// pull_request_read_failed decision; budgetHeldLogged holds each root block,
// by the root's id and blockedAt, whose hold has written its one
// pull_request_release decision. recordFiles holds the record files the
// step last read, each with its name, its size by stat and its kept lines,
// so a file whose size has not changed is not read again; a tick that finds
// no waiter and no root with doneClaim empties it.
export interface PullRequestWaitMemory {
  lastReadAt: Map<string, number>;
  readFailedLogged: Set<string>;
  budgetHeldLogged: Set<string>;
  recordFiles: RecordFileRead[];
}

// The hold a running background agent puts on the idle branch, as
// hooks/index.ts keeps it.
export type AgentHold = { entryId: string; since: number; beginLogged: boolean; hourLogged: number };

// The fields the tick bodies share with the tool-call body in
// hooks/tool-call.ts: the session, the register-scope constants and the
// three module helpers both read, and the getters and setter both take.
// Each context hooks/index.ts builds carries its own closures over them.
export interface SharedHandlerState {
  selfReviewLessonCount: () => number;
  dropDecision: (entry: AgentState["decisions"][number]) => void;
  commonsMeta: () => { turnStartedAt: number | null; workdir: string };
  sess: SessionState;
  cfg: Record<string, unknown>;
  expectedTurns: ExpectedTurn[];
  openTurns: Map<string, number>;
  coordinatorPersona: string;
  architectPersona: string;
  fleetRoster: string;
  jevMode: string;
  compactionPassOption: CompactionPassOption;
  planningInFlight: () => boolean;
  arming: () => "off" | "reader" | "owner";
  setCountResetSinceNudgeOpened: (value: boolean) => void;
  // Moves the kit event snapshot (hooks/kit-events.ts) to the session's hold,
  // with no emit. Called after a site replaces sess.state or flips
  // sess.isOwner, so a promotion or a persona switch never replays the tree.
  followKitEventsOwner: () => void;
}

// What hooks/index.ts hands the tick bodies. The engine's verbs; the five
// model calls, each kept in hooks/index.ts with its scrub; the host
// adapters, built at each call as the bodies built them; the helpers that
// take `$`; the prompt submits, the delivery frames and the fleet notes
// kept in hooks/index.ts for the tests that read its source; the helpers
// and values that cross by reference; the register-scope constants; and the
// getters and setters over the `let`s the bodies share with the other
// handlers. The fields SharedHandlerState names are the ones the tool-call
// body shares.
export interface TickContext extends SharedHandlerState {
  log: (line: string) => void;
  toast: (text: string) => void;
  status: (text: string) => void;
  fsExists: (path: string) => Promise<boolean>;
  fsRead: (path: string) => Promise<string>;
  fsWrite: (path: string, text: string) => Promise<void>;
  fsStat: (path: string) => Promise<{ mtimeMs: number }>;
  // The engine's clock wait, for the store reader's second read of an empty
  // store file.
  sleep: (ms: number) => Promise<void>;
  completeSelfReview: (prompt: string) => Promise<unknown>;
  completePlanner: (planPrompt: string) => Promise<unknown>;
  classifyController: (summary: string, labels: readonly string[]) => Promise<string | undefined>;
  completePlanSwitch: (switchPrompt: string) => Promise<unknown>;
  completeReason: (finalDecision: string, summary: string) => Promise<unknown>;
  commonsStore: () => CommonsStore;
  // hooks/index.ts's livenessOf over `$`: one reader per commons read pass.
  liveness: () => LivenessReader;
  host: () => PluginHost;
  beatHost: () => BeatHost;
  compactionPassDeps: () => CompactionPassDeps;
  persist: () => Promise<boolean>;
  persistOrRollBack: (rollBack: () => void) => Promise<boolean>;
  activate: (nextId: string | null, reason: string) => void;
  runChild: (argv: readonly string[], init?: ProcessRunInit) => Promise<ProcessRunResult>;
  // The absolute path a bare command name runs for this session, resolved
  // over the host's PATH, or null where no entry holds it. runChild hands its
  // argv to the host as given, so a spawn names this absolute path in place
  // of a bare name and does not depend on any host's own lookup of the name,
  // as guardHostOf in index.ts does for every guard's spawn.
  executable: (name: string) => Promise<string | null>;
  // The host's state for a pull request link, as readPullRequestState in
  // hooks/index.ts reads it, null for any read that failed; and the release
  // step's memory, the one object hooks/index.ts keeps for the session.
  readPullRequestState: (link: string) => Promise<PullRequestState | null>;
  pullRequestWait: PullRequestWaitMemory;
  // The plugin's own directory, $.plugin.root, which the scripts under its
  // bin folder are run from.
  pluginRoot: string;
  runHealth: (forNodeId: string | null) => Promise<void>;
  tickOpenAsk: (...args: AfterDeps<typeof tickOpenAskFromModule>) => ReturnType<typeof tickOpenAskFromModule>;
  openLedgerAsk: (...args: AfterDeps<typeof openLedgerAskFromModule>) => ReturnType<typeof openLedgerAskFromModule>;
  withdrawLiftedAskBy: (...args: AfterDeps<typeof withdrawLiftedAskByFromModule>) => ReturnType<typeof withdrawLiftedAskByFromModule>;
  submitKaizen: (expectedTurns: ExpectedTurn[], announced: string[]) => Promise<void>;
  queueMemoryCheck: (expectedTurns: ExpectedTurn[], goalId: string, title: string, goalIds: string[]) => void;
  writeClaimDirect: () => Promise<void>;
  yieldNow: (onDisk: { activeSessionId: string; epoch: number }) => Promise<void>;
  liveTopLevelAgentRunning: () => Promise<boolean>;
  // The engine's tool call, which the hour line (hooks/run-lines.ts) is
  // sent through, and the clock of the last reply-tool call the model made
  // in this session, null where it has made none.
  toolCall: (args: { tool: string; message: string }) => Promise<unknown>;
  lastReplyCallAt: () => number | null;
  // The ids of the holders whose hour line or stall line a site is sending
  // now, each with the time its mark was set and the kind of that send,
  // shared with the turn-end site, so no two sends for one holder overlap.
  hourLineInFlight: () => Map<string, HourLineMark>;
  meterDrainStep: (now: number) => void;
  appendToChannelLog: (lines: string[]) => Promise<string>;
  drainSupervisorMailbox: (...args: AfterDeps<typeof drainSupervisorMailboxFromModule>) => ReturnType<typeof drainSupervisorMailboxFromModule>;
  drainOrphanSweep: (...args: AfterDeps<typeof drainOrphanSweepFromModule>) => ReturnType<typeof drainOrphanSweepFromModule>;
  drainBoxNotices: (...args: AfterDeps<typeof drainBoxNoticesFromModule>) => ReturnType<typeof drainBoxNoticesFromModule>;
  drainRecordWakes: (...args: AfterDeps<typeof drainRecordWakesFromModule>) => ReturnType<typeof drainRecordWakesFromModule>;
  drainMemoryOwed: () => Promise<void>;
  drainAskBriefOwed: (cfg: Record<string, unknown>, expectedTurns: ExpectedTurn[]) => Promise<void>;
  drainPairDraftOwed: (turnOpen: (turnId: string) => boolean) => Promise<void>;
  completeLeafReturningClosed: (id: string, note: string) => Promise<string[]>;
  migrateLegacyMemories: () => Promise<void>;
  completeRootUnplanned: (rootId: string) => Promise<void>;
  completeRootZeroPlans: (rootId: string) => Promise<void>;
  completeRootOnVerdict: (rootId: string, word: "pass" | "inconclusive") => Promise<void>;
  answerBlocksOf: (answer: InboxRecordWithText, answerFollowUps: string[]) => Promise<string[] | null>;
  submitAnswerDelivery: (answer: InboxRecordWithText, askEntry: AskEntry, answerLabel: string, answerBlocks: string[], answerQuote: OperatorQuote | null) => Promise<SubmitOutcome>;
  deliveryBlocksOf: (oldest: InboxRecordWithText, deliveryFollowUps: string[]) => Promise<string[] | null>;
  submitDelivery: (oldest: InboxRecordWithText, ground: string, deliveryBlocks: string[], deliveryQuote: OperatorQuote | null) => Promise<SubmitOutcome>;
  fleetStoreRefusedNote: (err: unknown) => FleetLine;
  submitFleet: (changed: Parameters<typeof fleetPromptText>[0], notes: FleetLine[], movedKeys: number, fleetNow: number) => Promise<SubmitOutcome>;
  submitStoreLost: (line: FleetLine) => Promise<SubmitOutcome>;
  submitSentRecords: (entries: SentRecord[]) => Promise<SubmitOutcome>;
  noteReconcileStoreRefused: (err: unknown) => void;
  submitReconcile: () => Promise<SubmitOutcome>;
  submitTrunkGate: () => Promise<SubmitOutcome>;
  submitRoutine: (id: string, text: string) => Promise<SubmitOutcome>;
  expectProposalTurn: () => ExpectedTurn;
  submitProposal: (expectedProposalTurn: ExpectedTurn) => Promise<SubmitOutcome>;
  submitNudge: (g: GoalNode, idleGapConverted: boolean, idleDisplay: string, controllerStampId: string | null) => Promise<{ nudgeOutcome: SubmitOutcome; unlinedAnswers: number }>;
  liveAsk: (...args: AfterDeps<typeof liveAskFromModule>) => ReturnType<typeof liveAskFromModule>;
  shadowAsk: (...args: AfterDeps<typeof shadowAskFromModule>) => ReturnType<typeof shadowAskFromModule>;
  shadowOutcome: (...args: AfterDeps<typeof shadowOutcomeFromModule>) => ReturnType<typeof shadowOutcomeFromModule>;
  withdrawFollowUpsOffered: (ids: readonly string[]) => void;
  nudgeCapAskText: (persona: string, title: string, nudges: number) => string;
  completionText: (value: unknown) => string | null;
  completionShape: (value: unknown) => string;
  noteCompletionShape: (site: string, value: unknown) => void;
  clearAgentHold: () => void;
  heartbeatPathOf: () => string;
  recordFailedDelivery: (rec: InboxRecord, outcome: { how: string; reason: string }, fate?: string) => void;
  cacheClock: CacheClockState;
  cacheWatch: { warmSeen: boolean };
  // The store retry's counts, as hooks/index.ts keeps them for every store
  // call it makes, which cost_summary reads and zeroes.
  storeRetry: StoreRetryState;
  // The liveness file writes that rejected, as hooks/index.ts counts them,
  // which cost_summary reads and zeroes.
  livenessFile: { failed: number };
  PROPOSAL_EVERY_MS: number;
  PLAN_RECORD_MAX_RESENDS: number;
  turnIsOpen: () => boolean;
  // Whether the plugin holds the prompts whose source waits in the store, as
  // promptHoldOf in hooks/refusal-hold.ts reads it at the call's time: a
  // checkpoint restart is under way, or this session's last turns were
  // refused, which has no time bound.
  promptsHeld: () => boolean;
  // The checkpoint restart's hold alone, as checkpointPromptsHeld in
  // hooks/checkpoint-restart.ts reads the session's checkpoint memory at the
  // call's time: under live, while a turn end saves a restart request and for
  // CHECKPOINT_HOLD_MS after the save.
  checkpointHeld: () => boolean;
  // The session's checkpoint memory, which the tick reads for the one
  // restart_untaken decision past the hold's bound.
  checkpoint: CheckpointMemory;
  // The hand-over file beside the store, read and parsed, or null where it
  // is absent or will not read; and its writer. The tick clears the note's
  // restart mark through them at restart_untaken.
  readHandoverNote: () => Promise<HandoverNote | { problem: string } | null>;
  writeHandoverNote: (note: HandoverNote) => Promise<void>;
  // The open-turn reading's mark, tick counts and outlived set, as
  // hooks/index.ts keeps them beside openTurns, and the stamp derivation
  // the drop runs after it removes an entry.
  steppedTurns: Set<string>;
  unsteppedTicks: Map<string, number>;
  outlivedLogged: Set<string>;
  droppedTurns: Map<string, number>;
  deriveTurnStartedAt: () => number | null;
  MAX_CONSECUTIVE_NUDGES: number;
  staleAfterMs: number;
  controllerTickMs: number;
  // This session's heartbeat cadence, the term the fleet reading adds to a
  // watched persona's own ticks before it reads a delivery wedged.
  heartbeatMs: number;
  supervisorMailbox: string;
  supervisorHeartbeatPath: string;
  supervisorMailboxSkipped: Set<string>;
  orphanSweepFindings: string;
  orphanSweepSkipped: Set<string>;
  boxNotices: string;
  boxNoticesSkipped: Set<string>;
  recordWakeMemory: RecordWakeMemory;
  reconcileEveryMs: number;
  trunkGateHour: number | undefined;
  nudgeFloorMs: number;
  nudgeIdleMs: number;
  gitProbeMs: number;
  selfReviewStreak: number;
  selfReviewDebounceTurns: number;
  selfReviewMaxPerHour: number;
  costEnabled: boolean;
  costMaxNudgesPerHour: number;
  costMaxPluginCallsPerHour: number;
  costBackoffAfterTicks: number;
  costBackoffMaxMs: number;
  jevLive: readonly string[];
  setPlanningInFlight: (value: boolean) => void;
  startStoreProblem: () => FleetLine | null;
  setStartStoreProblem: (value: FleetLine | null) => void;
  reconcileStoreProblem: () => FleetLine | null;
  setReconcileStoreProblem: (value: FleetLine | null) => void;
  claimUnpublished: () => boolean;
  setClaimUnpublished: (value: boolean) => void;
  tickFailure: () => FleetLine | null;
  selfReviewEveryTurns: () => number;
  setSelfReviewEveryTurns: (value: number) => void;
  agentHold: () => AgentHold | null;
  setAgentHold: (value: AgentHold | null) => void;
  gitProbeInFlight: () => boolean;
  setGitProbeInFlight: (value: boolean) => void;
  fleetBlockInFlight: () => boolean;
  setFleetBlockInFlight: (value: boolean) => void;
  drainInFlight: () => Promise<boolean> | null;
  // Setting the slot, to a drain or to null, zeroes the three companions
  // below, which describe the drain the slot holds.
  setDrainInFlight: (value: Promise<boolean> | null) => void;
  drainIdleTicks: () => number;
  setDrainIdleTicks: (value: number) => void;
  drainRecord: () => DrainChoice | null;
  setDrainRecord: (value: DrainChoice | null) => void;
  drainSawTurn: () => boolean;
  // The overrun state outlives the slot, since an overrun swaps the slot's
  // promise for its own and must still read what the previous overrun left.
  drainOverrun: () => DrainOverrun;
  setDrainOverrun: (value: DrainOverrun) => void;
  // Sets sess.inboxDrainedAt, the instant a drain last settled while it
  // held the slot, which the heartbeat publishes into the commons entry.
  setInboxDrainedAt: (value: number) => void;
  gitUnavailable: () => boolean;
  setGitUnavailable: (value: boolean) => void;
}

// The heartbeat ticks an open-turn entry may sit through with no main-loop
// step before the tick drops it. At the default 30,000 ms tick a stranded
// entry lives between 90 and 120 seconds, and a roster that sets heartbeatMs
// lower shortens the bound in step. The bound is a heuristic: a hook's
// budget clock stops during a $ call, so a real turn's first step can land
// past it, and the restore in the turn.step handler in index.ts corrects a
// drop that proves wrong.
export const UNSTEPPED_TURN_DROP_TICKS = 4;
// The most dropped ids the reading remembers for a late step to restore.
// A true strand never completes, so without a bound each one would hold
// its id for the session's life; the oldest goes when the bound is passed.
export const DROPPED_TURNS_MAX = 64;

// The open-turn reading's drop, run once per heartbeat tick, before the
// compaction pass's step reads whether a turn is open, and from nowhere
// else. Each entry no main-loop step has marked counts one more tick, and
// at the bound it is removed with its count and its outlived mark, and its
// id and start go to droppedTurns, since a real turn can pass the bound
// inside its hook chain and its first step then puts the entry back. A
// marked entry is never touched, under any bound. Each drop pushes one
// decision naming the id and its age, on the owner alone, since a reader
// owns no store, and the published stamp is derived again from what is
// left, so the fleet reading follows the map. The drop calls no drain: the
// next controller tick reads no turn open and its idle part drains.
export function dropUnsteppedTurns(ctx: Pick<TickContext, "sess" | "openTurns" | "steppedTurns" | "unsteppedTicks" | "outlivedLogged" | "droppedTurns" | "deriveTurnStartedAt">, at: number): void {
  const { sess, openTurns, steppedTurns, unsteppedTicks, outlivedLogged, droppedTurns, deriveTurnStartedAt } = ctx;
  let dropped = false;
  for (const [turnId, startedAt] of openTurns) {
    if (steppedTurns.has(turnId)) continue;
    const ticks = (unsteppedTicks.get(turnId) ?? 0) + 1;
    if (ticks < UNSTEPPED_TURN_DROP_TICKS) {
      unsteppedTicks.set(turnId, ticks);
      continue;
    }
    openTurns.delete(turnId);
    unsteppedTicks.delete(turnId);
    outlivedLogged.delete(turnId);
    // Deleted before the set, so a re-dropped id takes the newest place and
    // the map's first key is always its oldest drop.
    droppedTurns.delete(turnId);
    droppedTurns.set(turnId, startedAt);
    if (droppedTurns.size > DROPPED_TURNS_MAX) droppedTurns.delete(droppedTurns.keys().next().value as string);
    dropped = true;
    if (sess.isOwner) {
      sess.state.decisions.push({
        timestamp: at,
        loop: "monitor",
        action: "open_turn_dropped",
        detail: `turn ${kaizenLine(turnId)} dropped: no model step in ${UNSTEPPED_TURN_DROP_TICKS} heartbeat ticks, ${at - startedAt} ms after its start`,
      });
    }
  }
  if (dropped) sess.turnStartedAt = deriveTurnStartedAt();
}

// --- Heartbeat: refresh the sidecar every heartbeatMs ---
// Only the owner stamps its own heartbeat. A passive reader must NOT
// overwrite the holder's heartbeat, or it will (a) mask the real holder's
// staleness and (b) make its own promotion check compare the holder id to
// itself and never fire.
export async function heartbeatTick(ctx: TickContext): Promise<void> {
  const { commonsMeta, heartbeatPathOf, cacheClock, cacheWatch, sess, openTurns, turnIsOpen, staleAfterMs, supervisorHeartbeatPath, jevMode, compactionPassOption } = ctx;
  // One instant for this tick: every liveness file the tick writes, and
  // the claim refresh beside them, carry it, so a reader comparing two
  // of the files never finds them a tick apart.
  const at = Date.now();
  // The child's own heartbeat file, stamped first and whether or not
  // this session still owns the persona: a child that yielded is still
  // the child its supervisor launched and is watching, and nothing the
  // tick does after this, a store read that hangs among them, can delay
  // the file the supervisor reads for liveness. It carries the tick's
  // instant, and the beat below is handed no supervisor path, so the
  // file is written once per tick.
  if (supervisorHeartbeatPath !== "") {
    try { await stampSupervisorFile(ctx.beatHost(), sess, at, supervisorHeartbeatPath); } catch { /* heartbeat file write failed; non-fatal */ }
  }
  // The meter's drain, for every session, started before the ownership
  // checks below can return from the tick and never awaited, so a host
  // that stalls never delays this session's yield.
  try { ctx.meterDrainStep(at); } catch { /* the meter never fails a tick */ }
  // The store's kept copy, for every session, owner or reader, started
  // ahead of the ownership checks and never awaited, so a file call that
  // stalls holds nothing below. A session makes none where its start ended on
  // a lost store beside a copy that may hold the tree, or where it is armed as
  // reader and met a lost store, so the copies stay for the next owner.
  if (!sess.storeCopiesHeld) copyPersonaStoreIfDue({ exists: ctx.fsExists, read: ctx.fsRead, stat: ctx.fsStat, write: ctx.fsWrite }, sess.storePath, at).catch(() => { /* a copy never fails a tick */ });
  // The open-turn reading's drop, for every armed session, ahead of the
  // compaction pass's step and the cache clock's tick, which both read
  // whether a turn is open, and ahead of the beat below, which publishes the
  // stamp the drop derives again.
  try { dropUnsteppedTurns(ctx, at); } catch { /* the reading stands as it was for one more tick */ }
  // The compaction pass's step, for every armed session, owner or
  // reader: this timer is the one registered before the reader gate
  // the controller tick sits behind. It awaits engine reads alone and
  // fires its Jev asks without awaiting them, so it holds the stamps
  // below for the engine's own answer time and never for the vendor.
  try { await compactionPassStep(ctx.compactionPassDeps(), compactionPassOption, jevMode, turnIsOpen, at); } catch { /* the step counts its own failures */ }
  // The cache clock's tick, owner or reader: the beat below publishes
  // the warm-until instant, and a turn from warm to cold pushes one
  // cache_cold decision per idle stretch. A throw costs the reading only.
  try {
    const tick = cacheTick(at, cacheClock, cacheWatch, turnIsOpen());
    sess.cacheWarmUntil = tick.warmUntil;
    if (tick.coldDetail !== null) sess.state.decisions.push({ timestamp: at, loop: "monitor", action: "cache_cold", detail: tick.coldDetail });
  } catch { /* the beat still stamps */ }
  // The store turnover answer the claim refresh below reads, the owner's
  // persona claim or a reader's reader claim, handed to the beat so one tick
  // reads the store's commons keys for it once, through the session's
  // turnover memo the beat host carries; undefined where no refresh ran,
  // and the beat then reads it itself.
  let turnedOver: boolean | undefined;
  // The heartbeat tick verifies ownership BEFORE stamping.
  // If the store's (sessionId, epoch) no longer matches this session,
  // another session has claimed the persona and this one must yield
  // here, not on its next guarded write. Without this check a demoted
  // owner keeps stamping its own id over the new owner's heartbeat,
  // and the sidecar ends up naming a session the store does not.
  if (sess.isOwner) {
    let onDisk: { activeSessionId: string; epoch: number } | null = null;
    try {
      const store = await readPersonaStore({ exists: ctx.fsExists, read: ctx.fsRead, sleep: ctx.sleep, write: ctx.fsWrite }, sess.storePath, /* onEmpty */ undefined, /* onRepair */ (droppedBytes) => {
        try { ctx.log(`Agentic: the persona store ${bracketSafeText(oneLine(sess.storePath))} held ${droppedBytes} stray bytes after its leading object; the ownership check's read dropped them and queued the clean store for writing`); } catch { /* non-fatal */ }
        try { sess.state.decisions.push({ timestamp: Date.now(), loop: "monitor", action: "store_tail_repaired", detail: headPoints(`${bracketSafeText(oneLine(sess.storePath))} held ${droppedBytes} stray bytes after its leading object, which the ownership check's read dropped and queued the clean store for writing`, 400) }); } catch { /* non-fatal */ }
      });
      const existing = store[sess.persona] as AgentState | undefined;
      if (existing) onDisk = existing;
    } catch { /* store read failed */ }

    if (onDisk && shouldYield(onDisk, sess.mySessionId, sess.myEpoch)) {
      // A session that came up on a store it could not read holds the
      // persona by its heartbeat and its commons claim, and by nothing
      // in the store. The name the store carries at the first read that
      // parses is then the one it held before this session started
      // rather than a successor's, and yielding to it hands the persona
      // to a session that is very likely gone. What it costs is the
      // whole watcher: this session's own sidecar stamp names the
      // holder for the promotion check below, which reads that holder
      // as itself and so never promotes again for the life of the
      // process, and the controller tick returns at its owner check
      // from here on, so no [FLEET] and no [RECONCILE] prompt is ever
      // submitted and the start-up refusal that session.start in
      // hooks/index.ts records as startStoreProblem reaches nobody. So a
      // session that has its persona's state to publish takes the claim
      // here instead, at the first read that parses, with commons
      // deciding whether a live session got there first.
      // A session that never loaded its state does not publish here.
      // What writeClaimDirect below writes is the whole of sess.state,
      // so a session still carrying the built-in default would put an
      // empty tree into the store it has just managed to read. Where the
      // state never loaded the branch is skipped, claimTaken stays false,
      // and the yield below hands the persona to the name the store
      // carries: giving it up costs this session's watcher, where
      // publishing costs the persona's stored tree. Such a session can
      // still take the claim the ordinary way, through a persist that
      // finds no entry for its persona and writes its own, which is the
      // self-heal and destroys nothing, so what this branch guards is the
      // store that does hold a tree. A session that recovered through
      // agentic_identity has the real state and its field cleared, so it
      // publishes here. With the field cleared this way the branch is
      // reached only when a foreign entry lands in the store after
      // agentic_identity's own claim write, since that write puts this
      // session's name in the store and the next tick reads it as its own.
      let claimTaken = false;
      if (ctx.claimUnpublished() && sess.stateNotLoaded === null) {
        try {
          const claims = await readAllClaims(ctx.commonsStore(), ctx.liveness(), staleAfterMs);
          const winner = commonsWinner(claims, `persona:${sess.persona}`);
          if (winner === null || winner === sess.mySessionId) {
            recordPreviousSession(sess.state, onDisk.activeSessionId, sess.mySessionId);
            sess.state.activeSessionId = sess.mySessionId;
            // Above the epoch the store carries, so that the guarded
            // write this session makes next reads its own claim rather
            // than yielding to the epoch it just wrote past.
            sess.state.epoch = Math.max(sess.state.epoch, onDisk.epoch) + 1;
            sess.myEpoch = sess.state.epoch;
            await ctx.writeClaimDirect();
            ctx.setClaimUnpublished(false);
            claimTaken = true;
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "monitor",
              action: "persona_claim_published",
              detail: `Wrote this session's claim on '${sess.persona}' into a store that would not read when it started (prev ${onDisk.activeSessionId}, epoch ${sess.state.epoch})`,
            });
          }
        } catch { /* commons or the store refused; the yield below stands */ }
      }
      if (!claimTaken) await ctx.yieldNow(onDisk);
      // No claim refresh here: a yielded session is a reader to the
      // beat below, which then leaves the sidecar alone, and a
      // published claim has just written the sidecar through
      // writeClaimDirect.
    } else {
      // The store read and carries this session's own claim, so there
      // is nothing left waiting to be published into it and a later
      // name in it is a successor's rather than a predecessor's.
      if (onDisk !== null) ctx.setClaimUnpublished(false);
      // Commons: refresh the persona claim's lastSeen at the tick's
      // instant, the one the beat below stamps, so the claim and the
      // entry's stamp never disagree. Once the store has turned over to
      // liveness files and the claim is held, the call writes nothing and
      // the beat's file stamp carries the session's liveness.
      try {
        const resource = `persona:${sess.persona}`;
        turnedOver = await claimResource(ctx.commonsStore(), resource, sess.mySessionId, at, commonsMeta(), ctx.beatHost().livenessTurnover);
      } catch { /* non-fatal */ }
    }
  }

  // BE3: non-owner heartbeat tick refreshes the reader claim (idempotent).
  // Without this, the reader claim goes stale at 90s and agentic_inbox
  // denies the reader. At the tick's instant, as the owner's refresh is.
  // After turnover a held reader claim is not rewritten; the beat's file
  // stamp keeps it fresh.
  if (!sess.isOwner) {
    try {
      turnedOver = await claimReaderRole(ctx.commonsStore(), sess.persona, sess.mySessionId, at, commonsMeta(), ctx.beatHost().livenessTurnover);
    } catch { /* non-fatal */ }
  }

  // The agent stamp the beat below publishes: whether a top-level agent
  // the main loop started is running, read here at every tick, inside a
  // turn and outside one, ahead of this tick's own beat. A beat at a
  // turn's start, a turn's end or a step reads no list and publishes the
  // stamp the last tick read, so such a stamp can be about one heartbeat
  // older than the entry's lastSeen. A reading that finds one keeps the
  // instant an earlier reading set and otherwise takes this tick's; one
  // that finds none, or fails, clears the stamp, so the entry never
  // carries an agent the latest reading did not see and a failed read
  // leaves the row idle rather than hiding a wedge. It sits after the
  // ownership check so a slow list never delays this session's yield, and
  // ahead of the beat so the stamp reaches the entry within one heartbeat
  // of the main turn's end, inside the fleet's wedge bound on every
  // cadence.
  try {
    sess.agentRunningSince = (await ctx.liveTopLevelAgentRunning()) ? (sess.agentRunningSince ?? at) : null;
  } catch {
    sess.agentRunningSince = null;
  }

  // The beat: the sidecar, the commons entry, the liveness file and the
  // meter beat from the tick's one instant, the supervisor's file having taken it at
  // the top. It runs after the ownership check so a demoted owner
  // stamps nothing over its successor's sidecar entry, and so a meter
  // spool that stalls, which holds the stamp for the meter's bound at
  // most and only once, never delays this session's yield. Nothing in
  // it throws into the tick, and a file that cannot be written costs
  // that file alone.
  await stampBeat(ctx.beatHost(), sess, at, { sidecarPath: heartbeatPathOf(), supervisorPath: "" }, turnedOver);

  // Passive reader: promote if the sidecar holder is stale and not self.
  // With the shouldYield check above, the sidecar is only ever
  // written by the store's current owner, so a stale sidecar means no
  // live owner, no store-owner comparison needed. A reader-tier
  // session never promotes: it stays a reader even when the holder
  // it reads goes stale.
  // A session whose state never loaded stays a reader too. Taking the
  // persona here loads the stored state and raises the epoch, and the
  // field is cleared only by session.start, where its own store read
  // parsed, and by agentic_identity, so what it would make is
  // an owner every write of which is refused, holding the persona away
  // from a session that could keep it. The same condition guards the
  // claim publish above, so the tick's two persona-taking branches read
  // alike, and a healthy session promotes in this one's place.
  if (!sess.isOwner && ctx.arming() !== "reader" && sess.stateNotLoaded === null) {
    let holderHb: HeartbeatEntry | null = null;
    let sidecarRead = false;
    try {
      if (await ctx.fsExists(heartbeatPathOf())) {
        const hb = JSON.parse(await ctx.fsRead(heartbeatPathOf())) as Record<string, HeartbeatEntry>;
        holderHb = hb[sess.persona] ?? null;
      }
      sidecarRead = true;
    } catch { /* heartbeat read failed */ }

    const now = Date.now();
    // An absent entry is promotable as a stale one is: a session that
    // joined as a reader on a live commons claim with no sidecar entry
    // behind it would otherwise stay a reader forever. The commons check
    // below still guards the promotion, so it waits until that claim
    // goes stale. A sidecar that could not be read promotes nothing.
    const holderIsStale = sidecarRead && (holderHb === null || (now - holderHb.lastSeen) > staleAfterMs);
    const holderIsSelf = holderHb?.sessionId === sess.mySessionId;
    if (holderIsStale && !holderIsSelf) {
      // BE1: check commons before promoting. If a live claim exists
      // on the persona from anyone, stay reader and do not bump epoch.
      try {
        const claims = await readAllClaims(ctx.commonsStore(), ctx.liveness(), staleAfterMs);
        const personaResource = `persona:${sess.persona}`;
        const commonsWinner = claims.find(
          (c) => c.resource === personaResource && c.holder !== sess.mySessionId
        );
        if (commonsWinner) {
          const alreadyLogged = sess.state.decisions.some(
            (d) => d.action === "promotion_deferred_commons" && d.detail?.includes(commonsWinner.holder)
          );
          if (!alreadyLogged) {
            sess.state.decisions.push({
              timestamp: now,
              loop: "monitor",
              action: "promotion_deferred_commons",
              detail: `Deferring promotion: live commons claim by ${commonsWinner.holder}`,
            });
            // Persist the decision to disk (reader path, so persist() won't work).
            // Merge into an existing slot only: read it, push the decision
            // onto it, write back. Where the store holds no slot for the
            // persona, nothing is written. A slot built here from this
            // reader's own state would name the reader as the holder, and
            // a live owner whose own slot is missing would read it at its
            // next persist and yield to a session that owns nothing.
            try {
              const store = await readPersonaStore({ exists: ctx.fsExists, read: ctx.fsRead, sleep: ctx.sleep, write: ctx.fsWrite }, sess.storePath, /* onEmpty */ undefined, /* onRepair */ (droppedBytes) => {
                try { ctx.log(`Agentic: the persona store ${bracketSafeText(oneLine(sess.storePath))} held ${droppedBytes} stray bytes after its leading object; the deferred promotion's read dropped them and queued the clean store for writing`); } catch { /* non-fatal */ }
              });
              const existing = store[sess.persona] as AgentState | undefined;
              if (existing) {
                const existingDecisions = existing.decisions ?? [];
                existingDecisions.push({
                  timestamp: now,
                  loop: "monitor",
                  action: "promotion_deferred_commons",
                  detail: `Deferring promotion: live commons claim by ${commonsWinner.holder}`,
                });
                existing.decisions = existingDecisions;
                existing.updatedAt = now;
                store[sess.persona] = existing;
                await writePersonaStore({ write: ctx.fsWrite }, sess.storePath, store);
              }
            } catch { /* non-fatal */ }
          }
          return;
        }
      } catch {
        // The commons check failed. A stale sidecar entry proceeds with
        // a local-only promotion, as it always has. An absent entry does
        // not: that reader joined on a live commons claim, so the commons
        // read is the only evidence the holder has gone, and without it
        // nothing is promoted.
        if (holderHb === null) return;
      }
      const store = await readPersonaStore({ exists: ctx.fsExists, read: ctx.fsRead, sleep: ctx.sleep, write: ctx.fsWrite }, sess.storePath, /* onEmpty */ undefined, /* onRepair */ (droppedBytes) => {
        try { ctx.log(`Agentic: the persona store ${bracketSafeText(oneLine(sess.storePath))} held ${droppedBytes} stray bytes after its leading object; the promotion's read dropped them and queued the clean store for writing`); } catch { /* non-fatal */ }
      });
      const existing = store[sess.persona] as AgentState | undefined;
      if (existing) {
        sess.state = parseState(JSON.stringify(existing));
        sess.state.persona = sess.persona;
      } else {
        sess.state = createDefaultState(sess.persona, sess.mySessionId);
      }
      // This session's start restored the store and then joined as a reader.
      // The decision records that write, so it goes onto the restored
      // persona's state once. The waiting [STORE RESTORED] line is true only
      // while that persona's stored tree is the one the restore wrote, so a
      // newer tree drops it, as a promotion on another persona does. A [STORE
      // LOST] line stands.
      const restored = sess.restoredWhilePassive;
      if (restored !== null) {
        const samePersona = restored.persona === sess.persona;
        if (samePersona) {
          sess.state.decisions.push(restored.decision);
          sess.restoredWhilePassive = null;
        }
        if (ctx.startStoreProblem()?.restored && !(samePersona && storedTreeText(existing) === restored.tree)) ctx.setStartStoreProblem(null);
      }
      // The count this session held before it yielded counted answers
      // on a tree it no longer holds, so it does not carry into this one.
      // The heartbeat runs with a turn open, so a nudged turn begun
      // before the yield is not added to this tree's count either.
      sess.nudgedAnswersWithoutStatus = 0;
      sess.nudgeCapRefusedFor = null;
      ctx.setCountResetSinceNudgeOpened(true);
      // The store's holder, not the sidecar's, as at the session.start claim.
      recordPreviousSession(sess.state, sess.state.activeSessionId, sess.mySessionId);
      sess.state.activeSessionId = sess.mySessionId;
      sess.state.epoch += 1;
      sess.myEpoch = sess.state.epoch;
      sess.isOwner = true;
      ctx.followKitEventsOwner();
      sess.state.decisions.push({
        timestamp: now,
        loop: "monitor",
        action: "reader_promoted",
        detail: holderHb === null
          ? `Promoted from reader to owner (no sidecar entry, no live commons claim)`
          : `Promoted from reader to owner (prev ${holderHb.sessionId ?? "unknown"}, stale after ${now - holderHb.lastSeen}ms)`,
      });
      // AD1: Write the stale-takeover claim directly to the store so that
      // the subsequent persist() call finds the new holder, not the dead one.
      await ctx.writeClaimDirect();
      ctx.log(`Agentic: promoted to owner of '${sess.persona}' (previous holder stale)`);
      // The promoted owner moves the distillates this persona's JSON
      // still holds, as the start's claim does.
      try {
        await ctx.migrateLegacyMemories();
      } catch { /* non-fatal */ }
    }
  }

  // The pair drain's catch, for the owner alone, where the turn its
  // scan ran in is still open: the owe in tool.call starts the drain,
  // and an item owed while a drain was already running is still owed
  // here. Started and not awaited, as the compaction pass's asks are,
  // so a fork that takes a minute never holds the next tick's stamps;
  // the drain's own watch keeps this tick from draining beside a running
  // drain. The drain never throws.
  if (sess.isOwner && sess.pairDraftOwed !== null && openTurns.has(sess.pairDraftOwed.turnId)) void ctx.drainPairDraftOwed((turnId) => openTurns.has(turnId));
}

// The inbox drain at a turn's end: the turn.complete body in
// hooks/turn-complete.ts calls it through its context's drainInboxNow once a
// turn this session saw start has closed and no other is open, so a burst of
// records drains at turn pace rather than one per tick. It returns true where
// it submitted a record, or where a drain already running when it was called
// submitted one. A running drain holds the slot until its submit settles,
// as the turn the submit opens starts (submitExpectedTurn in index.ts). So
// in health a turn end finds the slot empty and starts the drain that
// delivers the next record, and the hold keeps a second drain from
// submitting beside a prompt not yet entered. The idle tick never waits on
// the slot: drainInboxIdle below counts the idle ticks that find the same
// drain still in flight and clears it at the bound.
export async function drainInbox(ctx: TickContext): Promise<boolean> {
  while (ctx.drainInFlight() !== null) {
    // A running drain that throws is reported by its own caller, so a
    // waiter reads the throw as nothing delivered and drains itself.
    try { if (await ctx.drainInFlight()) return true; } catch { /* reported by the drain's own caller */ }
  }
  return startInboxDrain(ctx, (owns) => drainInboxOnce(ctx, owns));
}

// Whether the completion drain, started now, would submit a prompt: a drain
// already holding the slot, whose submit opens a turn, or a pending record
// drainInboxOnce would deliver, read as it reads one: an answer to an open
// ask, or a record that is not quiet, whose writer's claims reach this
// persona and which passes the record rule. A quiet record is held with no
// prompt, and a record the drain marks skipped opens no turn, so neither
// counts. It marks no record and submits nothing; its one write is the
// claims read's collection of stale commons entries, as the drain's own
// claims read makes. The checkpoint restart rule's turn-pending condition
// reads it at a turn's end (hooks/turn-complete.ts). It leaves out the
// drain's wait (recordsWait), since that rule restarts only at an answered
// turn's end, which clears the refused-turn count, and raises its own hold
// before this read.
export async function inboxDeliverable(ctx: TickContext): Promise<boolean> {
  if (ctx.drainInFlight() !== null) return true;
  const { sess, coordinatorPersona, architectPersona } = ctx;
  const store = ctx.commonsStore();
  const pending = (await listInboxRecords(store, sess.persona)).filter((rec) => rec.status === "pending");
  if (pending.length === 0) return false;
  const openEntries = openAskEntries(sess.state);
  const claims = await readAllClaims(store, ctx.liveness(), sess.staleAfterMs);
  return pending.some((rec) => {
    const answersOpenAsk = typeof rec.answers === "string" && openEntries.some((entry) => entry.id === rec.answers);
    if (!answersOpenAsk && isQuietRecord(rec)) return false;
    const ground = deliveryGroundIn(claims, sess.persona, rec.from, coordinatorPersona, deliveryArchitectLine(architectPersona, rec));
    return !("refused" in ground) && deliveryRecordProblem(rec) === null;
  });
}

// What the last overrun left: "none" where no overrun stands, "cleared" from
// an overrun's clear until the engine is read as answering again, and "held"
// where an overrun found "cleared" still standing. While held, the idle tick
// starts no drain, counts nothing and logs nothing, since a fresh drain would
// wedge the same way and skip a record the engine may still deliver. Both
// lift to "none" only on a settle that says the engine answered: a drain
// that reached its submit settling, a drain an overrun cleared settling
// late, or a turn starting. A drain that settles without submitting, such
// as a fresh drain that found nothing pending, lifts nothing.
export type DrainOverrun = "none" | "cleared" | "held";

// The record the drain in the slot chose, with the follow-up ids its prompt
// offers, and whether the drain has reached its submit: marked the record
// delivered and called the submit. The overrun skips only a submitted
// record, and turn.start counts a turn after the submit only once it is set.
export interface DrainChoice {
  id: string;
  key: string;
  followUps: readonly string[];
  submitted: boolean;
}

// One drain, holding the slot until it settles. `body` is handed `owns`,
// which reads whether the slot still holds this drain, so a drain the idle
// tick cleared as wedged writes nothing once it resumes. A drain that returns
// while the slot still holds it, whether it found nothing pending, delivered
// a record or had its submit answered failed, stamps the instant as the
// session's last settled drain, which the heartbeat publishes and the
// coordinator's fleet reading ages. A drain that throws, a cleared drain
// settling late and a drain that never settles stamp nothing, so the stamp
// freezes where a drain fails or hangs. A drain that returns because the
// records wait (recordsWait) stamps too: the fleet reading would name an idle
// session with an old stamp `delivery wedged` (fleetHealthOf in
// hooks/fleet.ts), and a wait is no wedge. The settle lifts an overrun's state
// only where the drain reached its submit or an overrun had cleared it, as
// DrainOverrun states, and clears the slot only where the slot still holds
// this drain, so a cleared drain settling late cannot clear the slot a
// newer one took.
function startInboxDrain(ctx: TickContext, body: (owns: () => boolean) => Promise<boolean>): Promise<boolean> {
  // owns() is read only after the body's first await, by which point
  // `drain` is assigned.
  const drain: Promise<boolean> = body(() => ctx.drainInFlight() === drain).then((delivered) => {
    if (ctx.drainInFlight() === drain) ctx.setInboxDrainedAt(Date.now());
    return delivered;
  }).finally(() => {
    const ownsSlot = ctx.drainInFlight() === drain;
    if (!ownsSlot || ctx.drainRecord()?.submitted === true) ctx.setDrainOverrun("none");
    if (ownsSlot) ctx.setDrainInFlight(null);
  });
  ctx.setDrainInFlight(drain);
  return drain;
}

// The inbox drain at an idle tick, the tick's D3 block. Where the slot is
// empty it drains as drainInbox does. Where the slot holds a drain it never
// waits: it counts one idle tick against that drain and returns false, so a
// drain that never settles cannot hold every later tick. A tick that finds a
// turn open counts nothing, since a turn running is not a wedge. At
// INBOX_DRAIN_IDLE_TICKS the drain is read as wedged and the slot is taken
// from it: where the previous overrun's clear still stands, nothing having
// lifted it since, the slot is cleared and held, under one decision naming
// the held record; otherwise the overrun's own promise takes the slot at once, so
// no caller finds the slot empty before the fresh drain starts, and that
// promise skips the wedged drain's record, logs the overrun and drains
// afresh, in drainAfterOverrun.
export async function drainInboxIdle(ctx: TickContext): Promise<boolean> {
  if (ctx.drainOverrun() === "held") return false;
  if (ctx.drainInFlight() === null) return startInboxDrain(ctx, (owns) => drainInboxOnce(ctx, owns));
  if (ctx.turnIsOpen()) return false;
  const idleTicks = ctx.drainIdleTicks() + 1;
  ctx.setDrainIdleTicks(idleTicks);
  if (idleTicks < INBOX_DRAIN_IDLE_TICKS) return false;
  const record = ctx.drainRecord();
  const sawTurn = ctx.drainSawTurn();
  if (ctx.drainOverrun() === "cleared") {
    ctx.setDrainInFlight(null);
    ctx.setDrainOverrun("held");
    ctx.sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "inbox_drain_overrun",
      detail: headPoints(`drain still in flight after ${idleTicks} idle ticks, no lift since the last overrun: slot cleared and held; ${record === null ? "no record chosen" : `record ${record.id} held as it stands`}`, 200),
    });
    return !(await ctx.persist());
  }
  ctx.setDrainOverrun("cleared");
  return startInboxDrain(ctx, (owns) => drainAfterOverrun(ctx, idleTicks, record, sawTurn, owns));
}

// The body of the overrun's slot promise. Where the wedged drain reached its
// submit and no turn started after it, its record is treated as a failed
// submit and marked skipped with a note the sender reads, since the engine
// never took the prompt. Where the drain had not reached its submit, the
// record was never marked delivered, so it is left pending for the fresh
// drain. Where a turn did start after the submit, the record is left as it stands, since
// that turn may have read it and a skip note would have the sender send it
// twice. The record is read fresh from the store by its key, since the
// drain's own copy was marked delivered in memory, and one gone from the
// store is named in the decision and not written. A store that throws on the
// read or the write is named the same way, so the decision and the fresh
// drain happen whatever the store did. A persist refused here means the
// session yielded the persona under this tick, so the tick ends as it does
// after a delivery.
async function drainAfterOverrun(ctx: TickContext, idleTicks: number, record: DrainChoice | null, sawTurn: boolean, owns: () => boolean): Promise<boolean> {
  const { sess, withdrawFollowUpsOffered, recordFailedDelivery } = ctx;
  let fate = record === null ? "no record chosen"
    : !record.submitted ? `record ${record.id} left pending, its drain never reached its submit`
    : `record ${record.id} left as it stands, a turn started after its submit`;
  if (record !== null && record.submitted && !sawTurn) {
    withdrawFollowUpsOffered(record.followUps);
    try {
      const store = ctx.commonsStore();
      const existing = await store.get(record.key);
      const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
      if (parsed) {
        recordFailedDelivery({ ...parsed, id: record.id }, { how: "unanswered", reason: `no answer after ${idleTicks} idle ticks` }, "marked skipped");
        await store.set(record.key, { ...parsed, status: "skipped", note: SKIP_NOTE_UNANSWERED });
        fate = `record ${record.id} marked skipped`;
      } else fate = `record ${record.id} is no longer in the store, nothing written`;
    } catch { fate = `record ${record.id} not written, the store refused its read or write`; }
  }
  sess.state.decisions.push({
    timestamp: Date.now(),
    loop: "monitor",
    action: "inbox_drain_overrun",
    detail: headPoints(`drain still in flight after ${idleTicks} idle ticks, slot cleared; ${fate}`, 200),
  });
  if (!(await ctx.persist())) return true;
  return drainInboxOnce(ctx, owns);
}

// The sentence a record the drain refuses carries as its `note`, one per
// reason class, in the plugin's own words: the sender reads it through its
// own agentic_inbox, and the store takes no copy of the record's text, the
// writer's persona name or the decision line's detail. SKIP_NOTE_NO_CLAIM, in
// hooks/operator.ts, is the one of them the plugin itself reads back.
const SKIP_NOTE_BAD_NAME = "Skipped at delivery: the writer's persona name failed the delivery bracket rule.";
const SKIP_NOTE_BAD_RECORD = "Skipped at delivery: the record's id or text failed the record rule.";
const SKIP_NOTE_BODY_UNREADABLE = "Skipped at delivery: the record's body file could not be read for longer than the open keep time.";
const SKIP_NOTE_UNANSWERED = "Skipped at delivery: the session's submit never answered while it sat idle.";

// The broker's reading of the operator message a cited record names, for
// the delivery to write under the record's label. The stored id is store
// data any plugin-loaded session can write, so it is held to the id's shape
// again here, and one that fails is answered `bad-id` with no request made.
// The stored lineage is sent as it stands and the broker answers for it; the
// block writes the lineage of the broker's answer, never this one. The
// result rides to the submit alone and is never written to the store. The
// lookup runs once per delivery: a failed or `unavailable` answer is
// delivered as the failure line, and nothing retries it. Only a record left
// pending, by a check the drain makes again after the lookup, is looked up
// afresh by the next drain. lookupQuote never throws and bounds its own
// wait; a host that cannot be built answers `unavailable`.
//
// The margin against the idle detector: lookupQuote waits at most 7 s, and
// drainInboxIdle clears a wedged slot after INBOX_DRAIN_IDLE_TICKS idle
// ticks, no sooner than two tick intervals after the drain began. With the
// defaults, controllerTickMs 30,000 ms in hooks/index.ts and 10,000 ms in
// the launcher (bin/supervise.sh), a hung lookup never has its slot cleared
// mid-flight. A controllerTickMs at or under about 3.5 s would let it be.
async function operatorQuoteOf(ctx: TickContext, rec: InboxRecordWithText): Promise<OperatorQuote> {
  const messageId = rec.operatorMessage;
  if (typeof messageId !== "string" || !OPERATOR_MESSAGE_ID.test(messageId)) return { messageId: "", answer: { verified: false, reason: "bad-id" } };
  const lineage = typeof rec.operatorMessageLineage === "string" ? rec.operatorMessageLineage : "";
  try {
    return { messageId, answer: await lookupQuote(ctx.host(), lineage, messageId) };
  } catch {
    return { messageId, answer: { verified: false, reason: "unavailable" } };
  }
}

// Whether the drain delivers no record now: the plugin holds its prompts, or
// the records alone wait after one refused turn (hooks/refusal-hold.ts).
function recordsWait(ctx: TickContext): boolean {
  return ctx.promptsHeld() || refusalWaitStands(ctx.sess.state.monitor.env.refusals, ctx.sess.mySessionId, Date.now());
}

// Whether the hold after refused turns stands at the call. The tick reads it
// right before a prompt it submits after awaits, since a turn can end refused
// under them. It reads that hold alone: the comment above checkpointPromptsHeld
// in hooks/checkpoint-restart.ts accepts the same gap for the checkpoint hold.
function refusalHeldNow(ctx: TickContext): boolean {
  return refusalHoldStands(ctx.sess.state.monitor.env.refusals, ctx.sess.mySessionId);
}

// Submits the [KAIZEN] announcement of `lines`. Where the refusal hold stands
// it submits nothing and writes one decision per line, each cut at 400 code
// points, since the decision that queued the line says it was announced.
// Nothing sends them later.
async function announceKaizen(ctx: TickContext, expectedTurns: ExpectedTurn[], lines: string[]): Promise<void> {
  if (!refusalHeldNow(ctx)) {
    await ctx.submitKaizen(expectedTurns, lines);
    return;
  }
  for (const line of lines) {
    ctx.sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "kaizen_not_announced",
      detail: headPoints(`this session's last turns were refused, so this line was not announced on its thread: ${line}`, 400),
    });
  }
  try { await ctx.persist(); } catch { /* the store refused; the decisions wait in memory for the next save */ }
}

// Gives back to pending each of `records` a gone session took and never
// answered, by isLeftByTaker, marked `carried` so it is given back once.
// `keepMs` is the open keep time: a record delivered longer ago than that is
// not given back, and the sweep deletes it. The rule is asked first with no
// claims, so the claims are read only where every other part of it holds for a
// record. It is asked again of the record as a read by its key finds it, since
// the list is older than that read, and the write is merged into that read.
// `records` itself is not changed. False where the session yielded the persona
// across an await.
async function giveBackLeftRecords(ctx: TickContext, owns: () => boolean, store: CommonsStore, records: InboxRecord[], keepMs: number): Promise<boolean> {
  const { sess } = ctx;
  const keptSince = Date.now() - keepMs;
  const left = records.filter((rec) => isLeftByTaker(rec, sess.mySessionId, [], keptSince));
  if (left.length === 0) return true;
  const claims = await readAllClaims(store, ctx.liveness(), sess.staleAfterMs);
  if (!owns()) return false;
  const shown = (value: unknown): string => bracketSafeText(headPoints(oneLine(String(value)), 120));
  for (const rec of left) {
    if (!isLeftByTaker(rec, sess.mySessionId, claims, keptSince)) continue;
    const fresh = parseStoreRecord<InboxRecord>(await store.get(rec.key));
    if (!owns()) return false;
    if (fresh === null || fresh.takenBy !== rec.takenBy || !isLeftByTaker(fresh, sess.mySessionId, claims, keptSince)) continue;
    const { turnId: _turnId, deliveredAt: _deliveredAt, ground: _ground, takenBy, ...kept } = fresh;
    await store.set(rec.key, { ...kept, status: "pending", carried: true });
    if (!owns()) return false;
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "operator_record_carried",
      detail: `record ${shown(rec.id)} given back to pending: session ${shown(takenBy)} took it, never answered it and holds no live claim`,
    });
  }
  return true;
}

// The most sent entries one [SENT RECORDS] prompt lists.
const SENT_RECORDS_PER_PROMPT = 10;

// Tells this session of the records earlier sessions of its persona sent and
// nobody took: the untold entries of the sent list whose record sentRecordFate
// reads as stranded, the oldest SENT_RECORDS_PER_PROMPT in one prompt. The
// rest stay untold for a later tick. The rule is asked first with no claims,
// so the claims are read only where it could say more than `wait`, and asked
// again over them of each record as it reads after. A settled entry is marked
// told with no prompt. A read that throws leaves every entry as it is.
//
// The entries are marked told and saved before the submit, for the trunk
// gate's reason, and set back to untold where the submit is refused. True ends
// the tick: a prompt was submitted, or the session no longer holds the state
// or the quiet moment this began with.
async function sentRecordsStep(ctx: TickContext): Promise<boolean> {
  const { sess, turnIsOpen } = ctx;
  const { state } = sess;
  const untold = state.monitor.sentRecords.filter((entry) => !entry.told && entry.writer !== sess.mySessionId);
  if (untold.length === 0 || turnIsOpen() || ctx.promptsHeld()) return false;
  const lost = (): boolean => !sess.isOwner || sess.state !== state || turnIsOpen();
  const setTold = (entries: SentRecord[], told: boolean): void => { for (const entry of entries) entry.told = told; };
  const settled: SentRecord[] = [];
  const stranded: SentRecord[] = [];
  try {
    const store = ctx.commonsStore();
    const readRecord = async (entry: SentRecord): Promise<InboxRecord | null> => parseStoreRecord<InboxRecord>(await store.get(entry.key));
    const due: SentRecord[] = [];
    for (const entry of untold) {
      const rec = await readRecord(entry);
      if (lost()) return true;
      if (sentRecordFate(entry, rec, sess.mySessionId, []) !== "wait") due.push(entry);
    }
    if (due.length === 0) return false;
    const claims = await readAllClaims(store, ctx.liveness(), sess.staleAfterMs);
    if (lost()) return true;
    for (const entry of due) {
      const rec = await readRecord(entry);
      if (lost()) return true;
      const fate = sentRecordFate(entry, rec, sess.mySessionId, claims);
      if (fate === "settled") settled.push(entry);
      else if (fate === "stranded") stranded.push(entry);
    }
  } catch { return lost(); }
  // The hold can begin under the reads above, and a second tick can tell an
  // entry under them.
  if (ctx.promptsHeld()) return false;
  const telling = headItems(stranded.filter((entry) => !entry.told), SENT_RECORDS_PER_PROMPT);
  if (settled.length === 0 && telling.length === 0) return false;
  setTold(settled, true);
  state.updatedAt = Date.now();
  if (telling.length === 0) {
    try { return !(await ctx.persist()); } catch { return false; /* the store refused; the marks stand in memory */ }
  }
  setTold(telling, true);
  // As at the trunk gate: a false return is a session that gave the persona
  // up or replaced its state, and submits nothing. A throw rolled the marks
  // back too and still submits, so they go forward again in memory.
  try {
    if (!await ctx.persistOrRollBack(() => { setTold(telling, false); })) return true;
  } catch {
    setTold(telling, true);
  }
  const outcome = await ctx.submitSentRecords(telling);
  if (sess.state !== state) return true;
  if (!outcome.ok) setTold(telling, false);
  state.decisions.push(outcome.ok
    ? {
      timestamp: Date.now(),
      loop: "monitor",
      action: "sent_records_stranded",
      detail: `${telling.length} told: ${telling.map((entry) => bracketSafeText(headPoints(oneLine(entry.id), 120))).join(", ")}`,
    }
    : {
      timestamp: Date.now(),
      loop: "monitor",
      action: "sent_records_prompt_failed",
      detail: headPoints(`submit ${outcome.how}, ${telling.length} left untold: ${outcome.reason}`, 200),
    });
  state.updatedAt = Date.now();
  try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
  return outcome.ok;
}

// `owns` reads whether the slot still holds this drain. It is read after
// every await and before any write, since the idle tick takes the slot from
// a drain it reads as wedged, and a drain so cleared that later resumes
// returns false and writes nothing more: no companion record, no delivered
// mark, no submit, no failed-outcome line, since a newer drain may have
// taken its record and the overrun may have marked it skipped.
//
// Where the plugin holds its prompts (TickContext.promptsHeld), a drain
// started before the hold began and still running stops before it marks the
// answer or the record delivered, so the record stays pending for the next
// session or the hold's end. It stops the same way during the wait after one
// refused turn (recordsWait).
export async function drainInboxOnce(ctx: TickContext, owns: () => boolean): Promise<boolean> {
  const { withdrawFollowUpsOffered, recordFailedDelivery, sess, turnIsOpen, coordinatorPersona, architectPersona } = ctx;
  // D3: drain operator inbox (one record per call, owner only).
  // List pending inbox records whose writer may reach this persona
  // (deliveryGroundIn over one claims read: a reader claim on it, the
  // coordinator persona owned, a named persona other than default owned,
  // whatever this persona is, or the architect persona owned by the writer
  // of an answer agentic_say admitted on the answer leg and stamped), take
  // the one refused turns gave back the fewest times, the lowest at among
  // equals, mark delivered, submit as a prompt
  // opening with the provenance label that same read produced.
  // D5: if a pending record answers the open ask, close the ask first
  // (ask_answered path) before the general drain.
  // The open-turn reading is taken here rather than trusted from the
  // caller. The tick's blocks before this call submit, and a submit
  // resolves only as the turn it opens starts, so a turn can have
  // opened underneath them by the time this line runs. This drain marks
  // a record delivered and then submits it, and a submit into an open turn
  // is queued rather than answered, so the record would carry a delivered
  // stamp with no turn that ever read it. Skipping leaves it pending and
  // the next quiet tick takes it, which costs one tick and loses nothing.
  // Where the plugin holds its prompts the drain reads nothing and every
  // record stays pending, for the next session or the hold's end. The wait
  // after one refused turn keeps them pending too, until it ends.
  if (recordsWait(ctx)) return false;
  if (sess.isOwner && !turnIsOpen()) {
    const persona = sess.persona;
    const store = ctx.commonsStore();
    const allRecords = await listInboxRecords(store, persona);
    const pending = allRecords.filter((rec) => rec.status === "pending");
    // The open keep time, the one the owner's sweep below gives open records.
    const recordKeepMs = typeof ctx.cfg.operatorRecordTtlMs === "number" ? (ctx.cfg.operatorRecordTtlMs as number) : OPEN_RECORD_TTL_MS;
    // A record given back here is not in `pending`, so a later tick delivers it.
    if (!(await giveBackLeftRecords(ctx, owns, store, allRecords, recordKeepMs))) return false;
    // The records this tick passes over and leaves pending because this host
    // could not read a body file, each logged once by its id and the field
    // with no text of the record. A later tick reads each again. A record the
    // stamp's read by key finds gone or no longer pending is not passed over
    // and is neither added here nor logged.
    const passedOver = new Set<InboxRecord>();
    // The answers the answer step below found gone or no longer pending at
    // that read, kept out of the general drain's list as a passed-over
    // answer is, since the list read is older than the store.
    const settledAnswers = new Set<InboxRecord>();
    const logPassedOver = (rec: InboxRecord, fault: string): void => {
      try { ctx.log(`Agentic: record ${bracketSafeText(oneLine(String(rec.id)))} left pending and passed over this tick: ${fault}`); } catch { /* non-fatal */ }
    };
    // A record whose body this host cannot read waits, passed over each tick,
    // for one open keep time from its first failed read, stamped on it as
    // bodyFailedAt, and is then skipped rather than passed over, since the
    // sweep keeps every pending record and it would otherwise wait while its
    // writer lives. The wait runs from the first failed read and not from the
    // record's own times, so a record already older than the keep time still
    // waits a full keep time. A record with no stamp has not waited, whatever
    // its age.
    const outlivedKeep = (rec: InboxRecord): boolean =>
      typeof rec.bodyFailedAt === "number" && rec.bodyFailedAt < Date.now() - recordKeepMs;
    // Writes bodyFailedAt, at the drain's clock, onto a record whose body this
    // host failed to read and that carries no stamp yet; a stamp already there
    // is never moved. The record is read again by its key first and the stamp
    // merged into that read, since the list read above is older than the body
    // reads and the break-in or the quiet carry may have marked it delivered
    // since. A record that is gone or no longer pending is not written; one
    // that already carries a stamp is not written, and its stamp is adopted.
    // Answers "passed" where the listed copy already carries a stamp, which is
    // not read again, or where the read finds the record still pending, and
    // either way the caller passes it over; "settled" where the read finds it
    // gone or no longer pending; and
    // "yielded" where the session yielded the persona across the read or the
    // write.
    const stampBodyFailed = async (rec: InboxRecord): Promise<"passed" | "settled" | "yielded"> => {
      if (typeof rec.bodyFailedAt === "number") return "passed";
      const fresh = parseStoreRecord<InboxRecord>(await store.get(rec.key));
      if (!owns()) return "yielded";
      if (fresh === null || fresh.status !== "pending") return "settled";
      if (typeof fresh.bodyFailedAt === "number") {
        rec.bodyFailedAt = fresh.bodyFailedAt;
        return "passed";
      }
      rec.bodyFailedAt = Date.now();
      await store.set(rec.key, { ...fresh, bodyFailedAt: rec.bodyFailedAt });
      return owns() ? "passed" : "yielded";
    };

    // D5: an answering record closes the open ledger entry it names,
    // whichever open entry that is, before the general drain. A record
    // naming a closed or unknown id is no answer here and is left to the
    // drain below, as any other record is. The answers to open asks are
    // tried oldest first. One whose body this host cannot read is left
    // pending, passed over for this tick and logged once, and kept out of
    // the general drain below, so it is never delivered as a plain record;
    // the next answer is tried, unless the stamp's read finds it gone or no
    // longer pending, when it is neither passed over nor logged and is still
    // kept out of the general drain. Its first failed read stamps bodyFailedAt,
    // and once that stamp is older than the open keep time the answer is
    // refused as below instead, unless the skip's own read finds it gone or
    // no longer pending, when it is treated as after the stamp's read and the
    // next answer is tried. The first answer that is not passed over or so
    // found ends the step: it is delivered and closes its ask, or
    // it is refused as below and the general drain runs.
    const openEntries = pending.length > 0 ? openAskEntries(sess.state) : [];
    const answers = pending.filter((rec) => typeof rec.answers === "string" && openEntries.some((entry) => entry.id === rec.answers));
    if (answers.length > 0) {
      // One claims read gates each answer and labels it. A dead writer's
      // answer is logged here and skipped by the general drain below; an
      // answer whose writer persona cannot sit inside the bracket, or whose
      // id or text fails the record rule, is marked skipped here, once, so
      // the drain never lists it.
      const answerClaims = await readAllClaims(store, ctx.liveness(), sess.staleAfterMs);
      if (!owns()) return false;
      for (const answer of answers) {
        const answerGround = deliveryGroundIn(answerClaims, persona, answer.from, coordinatorPersona, deliveryArchitectLine(architectPersona, answer));
        // The answer's text is put back from its body file where it sits in
        // one. A fault in the record refuses the answer as the record rule
        // does, with the fault as the reason, and so does a body this host
        // has failed to read for longer than the open keep time, under its
        // own note and with skippedAt, merged into a read of the answer by
        // its key and written only where that read still finds it pending.
        // An answer that read finds gone or no longer pending is neither
        // written nor logged, is kept out of the general drain, and the next
        // answer is tried, as after the stamp's read.
        let answerProblem = deliveryRecordProblem(answer);
        let bodyOutlived = false;
        let delivering: InboxRecordWithText | null = null;
        if (!("refused" in answerGround) && answerProblem === null) {
          const back = await putBackText(ctx.host(), persona, answer, "inbox");
          if (!owns()) return false;
          if ("record" in back) delivering = back.record;
          else if (back.cause === "record") answerProblem = back.fault;
          else if (outlivedKeep(answer)) {
            answerProblem = back.fault;
            bodyOutlived = true;
          } else {
            const stamped = await stampBodyFailed(answer);
            if (stamped === "yielded") return false;
            if (stamped === "settled") settledAnswers.add(answer);
            else {
              passedOver.add(answer);
              logPassedOver(answer, back.fault);
            }
            continue;
          }
        }
        if ("refused" in answerGround && answerGround.refused === "no_claim") {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "operator_skipped_no_claim",
            detail: `answer ${answer.id} from ${answer.from} holds no live claim that reaches '${persona}' (no reader claim, no '${coordinatorPersona}' persona claim, no named persona of its own)`,
          });
        } else if ("refused" in answerGround || delivering === null) {
          if (bodyOutlived) {
            const fresh = parseStoreRecord<InboxRecord>(await store.get(answer.key));
            if (!owns()) return false;
            if (fresh === null || fresh.status !== "pending") {
              settledAnswers.add(answer);
              continue;
            }
            answer.status = "skipped";
            answer.note = SKIP_NOTE_BODY_UNREADABLE;
            answer.skippedAt = Date.now();
            await store.set(answer.key, { ...fresh, status: "skipped", note: SKIP_NOTE_BODY_UNREADABLE, skippedAt: answer.skippedAt });
          } else {
            answer.status = "skipped";
            answer.note = "refused" in answerGround ? SKIP_NOTE_BAD_NAME : SKIP_NOTE_BAD_RECORD;
            await store.set(answer.key, { ...answer });
          }
          if (!owns()) return false;
          sess.state.decisions.push("refused" in answerGround && answerGround.refused === "bad_name"
            ? {
              timestamp: Date.now(),
              loop: "monitor",
              action: "operator_skipped_bad_name",
              detail: `answer at ${answer.key} would be labelled with persona ${JSON.stringify(answerGround.persona)}, which ${answerGround.problem}; marked skipped`,
            }
            : {
              timestamp: Date.now(),
              loop: "monitor",
              action: "operator_skipped_bad_record",
              detail: `answer at ${answer.key}: ${answerProblem}; marked skipped`,
            });
        } else {
          const askId = answer.answers as string;
          const askEntry = openEntries.find((entry) => entry.id === askId) as AskEntry;
          const askRecord = await readAskRecord(store, persona, askId);
          if (!owns()) return false;
          const answerLabel = answerGround.ground;
          const answerFollowUps: string[] = [];
          // The slot's companion learns the answer this drain chose, and the
          // follow-up list its prompt will offer, before the broker's reading
          // and the blocks, as the general drain below tells it, and learns
          // the submit just before it: an idle tick that clears this drain as
          // wedged reads all three from there. A clear before the submit
          // withdraws nothing, since the overrun withdraws only a submitted
          // record's list.
          ctx.setDrainRecord({ id: delivering.id, key: delivering.key, followUps: answerFollowUps, submitted: false });
          // A cited answer takes the broker's reading first, before the
          // blocks below are built. Building them offers this prompt's
          // follow-up entries to the turn it opens, and a turn that opened
          // during a lookup made after them would take those entries as its
          // own though no prompt of its showed them. Made first, the lookup's
          // wait is covered by the blocks' own quiet check, and the checks
          // here return before anything is offered or written.
          const answerQuote = isCitedRecord(delivering) ? await operatorQuoteOf(ctx, delivering) : null;
          if (answerQuote !== null && (turnIsOpen() || !owns() || recordsWait(ctx))) return false;
          // The goal block, the task list, the standing text and any
          // follow-up block ride ahead of the answer; a delivery carries
          // no memory block, contextSourcesOf in hooks/index.ts says why. They are built
          // before anything below is written, since the sources read
          // the store and a turn can open meanwhile. Null means one
          // did: the ask stays open and the answer pending, nothing is
          // written, and the next quiet tick delivers it with the
          // blocks as they stand then.
          const answerBlocks = await ctx.answerBlocksOf(delivering, answerFollowUps);
          if (answerBlocks === null || !owns() || recordsWait(ctx)) return false;
          if (delivering.carried === true) answerBlocks.push(CARRIED_RECORD_LINE);
          // Close the ask on the ledger and, where its record is still
          // open, on the record in the same step. The ledger is the
          // owner's truth, so a record that is missing or already
          // closed does not keep the entry open.
          if (askRecord && askRecord.status === "open") {
            askRecord.status = "answered";
            await store.set(askKey(persona, askId), askRecord);
            if (!owns()) return false;
          }
          // The close releases the paused entries tied to the ask only on the
          // coordinator's ground; an answer a reader or a worker relayed
          // closes the ask and releases nothing, each tied entry logging why.
          closeAsk(sess.state, askId, "answered", `record ${delivering.id}`, delivering.text, Date.now(), answerLabel === COORDINATOR_GROUND ? true : { withheldGround: answerLabel });
          // D5b: remember the closed question so the classifier does
          // not reopen it on this node right away (bullet 2).
          const askedNodeInbox = sess.state.goals.find((n) => n.id === askEntry.nodeId);
          if (askedNodeInbox) {
            askedNodeInbox.lastAskQuestion = askEntry.question;
            askedNodeInbox.lastAskClosedAt = Date.now();
          }
          // Mark the answer as delivered
          delivering.status = "delivered";
          delivering.deliveredAt = Date.now();
          delivering.takenBy = sess.mySessionId;
          // The ground the answer is submitted under, stored so the wait
          // signal can tell a record the delivery rule holds on purpose.
          delivering.ground = answerLabel;
          const existing = await store.get(delivering.key);
          if (!owns()) return false;
          if (existing) {
            const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
            parsed.status = "delivered";
            parsed.deliveredAt = delivering.deliveredAt;
            parsed.takenBy = delivering.takenBy;
            parsed.ground = delivering.ground;
            await store.set(delivering.key, parsed);
            if (!owns()) return false;
          }
          // Deliver the answer as a labelled prompt.
          // The entry is the one the ledger entry names, or the active
          // entry where it is gone from the tree. This prompt moves no
          // status; see reactivateAskedEntry. A paused entry tied to the ask
          // by waitsOnAsk is returned to pending by releaseAskWaiters in
          // agent-state.ts, which the closeAsk above runs, and never here.
          const targetNode = sess.state.goals.find((g) => g.id === askEntry.nodeId) ?? null;
          const activeNode = targetNode || (sess.state.activeGoalId
            ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
            : null);
          if (activeNode) reactivateAskedEntry(activeNode);
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "ask_answered",
            detail: `ask ${askId} closed by record ${delivering.id}`,
          });
          ctx.setDrainRecord({ id: delivering.id, key: delivering.key, followUps: answerFollowUps, submitted: true });
          const answerOutcome = await ctx.submitAnswerDelivery(delivering, askEntry, answerLabel, answerBlocks, answerQuote);
          if (!owns()) return false;
          if (!answerOutcome.ok) {
            // A refused submit opens no turn, so the follow-up entries
            // its blocks listed list again on the next prompt.
            withdrawFollowUpsOffered(answerFollowUps);
            recordFailedDelivery(delivering, answerOutcome);
          }
          await ctx.persist();
          return true;
        }
        break;
      }
    }

    // General drain (D3)
    // Filter to writers whose live claims reach this persona, over one
    // claims read for the whole pending list; the same read yields the
    // label each deliverable record carries. A record whose writer's
    // persona cannot sit inside the label's bracket, or whose id or
    // text fails the record rule, is skipped like a dead writer's,
    // under its own decision. An answer the ask step above already marked
    // skipped, passed over, or found gone or no longer pending, is not listed
    // again. A record with a live
    // claim is a candidate; its text is put back only once the take or the
    // pick below chooses it, by chosenText.
    const withClaim: { rec: InboxRecord; ground: string }[] = [];
    const withoutClaim: typeof pending = [];
    const badName: { rec: InboxRecord; persona: string; problem: string }[] = [];
    const badRecord: { rec: InboxRecord; problem: string }[] = [];
    const claims = pending.length > 0 ? await readAllClaims(store, ctx.liveness(), sess.staleAfterMs) : [];
    if (!owns()) return false;
    for (const rec of pending) {
      if (rec.status !== "pending" || passedOver.has(rec) || settledAnswers.has(rec)) continue;
      const ground = deliveryGroundIn(claims, persona, rec.from, coordinatorPersona, deliveryArchitectLine(architectPersona, rec));
      const recordProblem = deliveryRecordProblem(rec);
      if ("refused" in ground) {
        if (ground.refused === "no_claim") withoutClaim.push(rec);
        else badName.push({ rec, persona: ground.persona, problem: ground.problem });
      } else if (recordProblem !== null) badRecord.push({ rec, problem: recordProblem });
      else withClaim.push({ rec, ground: ground.ground });
    }
    // Marks a record skipped under the record rule's note, with `problem` as
    // the decision's reason, or, with `bodyOutlived`, under the unreadable
    // body's note and with skippedAt at the drain's clock. With `bodyOutlived`
    // the record is read again by its key first and the skip merged into that
    // read, since the break-in or the quiet carry may have marked it delivered
    // after the body reads; a record that is gone or no longer pending is not
    // written and no decision is logged. False where the session yielded the
    // persona across the read or the write.
    const skipBadRecord = async (rec: InboxRecord, problem: string, bodyOutlived = false): Promise<boolean> => {
      if (bodyOutlived) {
        const fresh = parseStoreRecord<InboxRecord>(await store.get(rec.key));
        if (!owns()) return false;
        if (fresh === null || fresh.status !== "pending") return true;
        await store.set(rec.key, { ...fresh, status: "skipped", note: SKIP_NOTE_BODY_UNREADABLE, skippedAt: Date.now() });
      } else {
        await store.set(rec.key, { ...rec, status: "skipped", note: SKIP_NOTE_BAD_RECORD });
      }
      if (!owns()) return false;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "operator_skipped_bad_record",
        detail: `record at ${rec.key}: ${problem}; marked skipped`,
      });
      return true;
    };
    // A chosen record with its text put back from its body file where it
    // sits in one. A fault in the record marks it skipped as a record the
    // record rule refuses is; a body this host cannot read leaves it
    // pending, passed over for this tick and logged once, its first failed
    // read stamping bodyFailedAt, until that stamp is older than the open
    // keep time, when it is marked skipped under the unreadable body's note;
    // where the stamp's read finds it gone or no longer pending, it is neither
    // passed over nor logged. Each answers null, and the caller takes its next candidate, so such a
    // record holds back none behind it. Undefined where the session yielded
    // the persona across an await.
    const chosenText = async (rec: InboxRecord): Promise<InboxRecordWithText | null | undefined> => {
      const back = await putBackText(ctx.host(), persona, rec, "inbox");
      if (!owns()) return undefined;
      if ("record" in back) return back.record;
      if (back.cause === "host" && outlivedKeep(rec)) {
        return (await skipBadRecord(rec, back.fault, true)) ? null : undefined;
      }
      if (back.cause === "host") {
        const stamped = await stampBodyFailed(rec);
        if (stamped === "yielded") return undefined;
        if (stamped === "passed") {
          passedOver.add(rec);
          logPassedOver(rec, back.fault);
        }
        return null;
      }
      return (await skipBadRecord(rec, back.fault)) ? null : undefined;
    };
    // Round 32/36: mark a dead writer's record skipped once, on its own
    // key, rather than re-logging the same decision every tick forever -
    // once `status` is "skipped" it drops out of `pending` above on the
    // next `listInboxRecords` read, so the record costs one line total.
    for (const rec of withoutClaim) {
      await store.set(rec.key, { ...rec, status: "skipped", note: SKIP_NOTE_NO_CLAIM });
      if (!owns()) return false;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "operator_skipped_no_claim",
        detail: `record ${rec.id} writer ${rec.from} holds no live claim that reaches '${persona}' (no reader claim, no '${coordinatorPersona}' persona claim, no named persona of its own; marked skipped)`,
      });
    }
    for (const { rec, persona: writerPersona, problem } of badName) {
      await store.set(rec.key, { ...rec, status: "skipped", note: SKIP_NOTE_BAD_NAME });
      if (!owns()) return false;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "operator_skipped_bad_name",
        detail: `record at ${rec.key} would be labelled with persona ${JSON.stringify(writerPersona)}, which ${problem}; marked skipped`,
      });
    }
    for (const { rec, problem } of badRecord) {
      if (!(await skipBadRecord(rec, problem))) return false;
    }
    // The take: each quiet record with a live claim, oldest first, joins the
    // held list while the list has room, and nothing is submitted for it. A
    // main-loop tool call's result carries it later. The list is persisted
    // before any store record is marked, since a record marked delivered
    // that no list names is carried by nothing while its sender reads it as
    // taken. A record whose id the list already holds is one an earlier
    // take listed and could not mark: it is marked here under the ground the
    // list holds, with no second entry and no second decision. A record
    // found while the list is full stays pending for a later tick, with no
    // body read. Each record the take adds to the list has its text put back
    // first, and one chosenText answers null for is not taken; one the list
    // already holds is marked with no body read, since the carry reads its
    // body when it carries it.
    const quietRecords = withClaim.filter(({ rec }) => isQuietRecord(rec)).sort((a, b) => a.rec.at - b.rec.at);
    if (quietRecords.length > 0) {
      const held = sess.state.monitor.quietHeld;
      const listed: { rec: InboxRecord; ground: string }[] = [];
      const added: { rec: InboxRecord; entry: QuietHeld; decision: AgentState["decisions"][number] }[] = [];
      for (const { rec, ground } of quietRecords) {
        const already = held.find((entry) => entry.id === rec.id && entry.key === rec.key);
        if (already !== undefined) {
          listed.push({ rec, ground: already.ground });
          continue;
        }
        if (held.length >= QUIET_HELD_MAX) continue;
        const withText = await chosenText(rec);
        if (withText === undefined) return false;
        if (withText === null) continue;
        const entry: QuietHeld = { id: rec.id, key: rec.key, ground, at: rec.at };
        const decision: AgentState["decisions"][number] = {
          timestamp: Date.now(),
          loop: "monitor",
          action: "operator_quiet_held",
          detail: `record ${rec.id} taken with no prompt submitted, held to be carried as ${deliveryPrefix(ground, rec.id, "quiet")}`,
        };
        held.push(entry);
        sess.state.decisions.push(decision);
        added.push({ rec, entry, decision });
      }
      if (added.length > 0) {
        // A refused persist takes the new entries and their decisions back
        // out, and their records stay pending with nothing marked. A persist
        // that threw is carried here, so the pick below runs as it does on a
        // tick with no quiet record; one that returned false means the
        // session yielded the persona, and the drain ends.
        let landed = false;
        try {
          landed = await ctx.persistOrRollBack(() => {
            for (const { entry, decision } of added) {
              const at = held.indexOf(entry);
              if (at !== -1) held.splice(at, 1);
              ctx.dropDecision(decision);
            }
          });
          if (!landed) return false;
        } catch { /* the store refused the write; the rollback ran and the records stay pending */ }
        if (!owns()) return false;
        if (landed) for (const { rec, entry } of added) listed.push({ rec, ground: entry.ground });
      }
      for (const { rec, ground } of listed) {
        const existing = await store.get(rec.key);
        if (!owns()) return false;
        if (!existing) continue;
        const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
        parsed.status = "delivered";
        parsed.deliveredAt = Date.now();
        parsed.takenBy = sess.mySessionId;
        // The ground the held list carries the record under. No turn id is
        // written, so no turn's answer is filed as the record's reply.
        parsed.ground = ground;
        await store.set(rec.key, parsed);
        if (!owns()) return false;
      }
    }
    // Take the first record with a live claim that is not quiet and whose text
    // chosenText puts back; one it answers null for is passed and the next
    // taken. The order is the fewest returns from a refused turn first, and the
    // oldest first among equals. A returned record keeps its `at`, so by age
    // alone it would go out again ahead of the records behind it, and a second
    // refusal of its text would raise the hold before another record had
    // tested the session.
    const pickable = withClaim.filter(({ rec }) => !isQuietRecord(rec))
      .sort((a, b) => (a.rec.refusedReturns ?? 0) - (b.rec.refusedReturns ?? 0) || a.rec.at - b.rec.at);
    let picked: { rec: InboxRecordWithText; ground: string } | null = null;
    for (const candidate of pickable) {
      const withText = await chosenText(candidate.rec);
      if (withText === undefined) return false;
      if (withText !== null) {
        picked = { rec: withText, ground: candidate.ground };
        break;
      }
    }
    if (picked !== null) {
      const { rec: oldest, ground } = picked;
      const deliveryFollowUps: string[] = [];
      // The slot's companion learns the record this drain chose, and the
      // follow-up list its prompt will offer, before the broker's reading
      // and the blocks, and learns the submit just before it: an idle tick
      // that clears this drain as wedged reads all three from there. A
      // clear before the submit withdraws nothing, since the overrun
      // withdraws only a submitted record's list.
      ctx.setDrainRecord({ id: oldest.id, key: oldest.key, followUps: deliveryFollowUps, submitted: false });
      // A cited record takes the broker's reading first, before the blocks
      // below are built, as at the answer above: a turn that opened during
      // a lookup made after them would take the follow-up entries they
      // offer as its own. Made first, the lookup's wait is covered by the
      // blocks' own quiet check, and the checks here return before anything
      // is offered or written.
      const deliveryQuote = isCitedRecord(oldest) ? await operatorQuoteOf(ctx, oldest) : null;
      if (deliveryQuote !== null && (turnIsOpen() || !owns() || recordsWait(ctx))) return false;
      // The goal block, the task list, the standing text and any
      // follow-up block ride ahead of the record; a delivery carries no
      // memory block, contextSourcesOf in hooks/index.ts says why. They are built before
      // the delivered stamp, as at the answer above: null means a turn
      // opened while the sources read, so the record stays pending with
      // nothing written and the next quiet tick delivers it.
      const deliveryBlocks = await ctx.deliveryBlocksOf(oldest, deliveryFollowUps);
      if (deliveryBlocks === null || !owns() || recordsWait(ctx)) return false;
      if (oldest.carried === true) deliveryBlocks.push(CARRIED_RECORD_LINE);
      oldest.status = "delivered";
      oldest.deliveredAt = Date.now();
      oldest.takenBy = sess.mySessionId;
      // The ground the decision line and the bracket name, stored so the
      // wait signal can tell a record the delivery rule holds on purpose.
      oldest.ground = ground;
      const existing = await store.get(oldest.key);
      if (!owns()) return false;
      if (existing) {
        const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
        parsed.status = "delivered";
        parsed.deliveredAt = oldest.deliveredAt;
        parsed.takenBy = oldest.takenBy;
        parsed.ground = oldest.ground;
        await store.set(oldest.key, parsed);
        if (!owns()) return false;
      }
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "operator_delivered",
        detail: `record ${oldest.id} submitted as ${deliveryPrefix(ground, oldest.id, "plain")}`,
      });
      ctx.setDrainRecord({ id: oldest.id, key: oldest.key, followUps: deliveryFollowUps, submitted: true });
      // An answer a refused turn gave back closed its ask at its first
      // delivery, so the answer step above, which reads open asks alone, leaves
      // it to this drain. It is submitted as an answer again, with the question
      // read from the ask this same record closed. The ask stays as that close
      // left it.
      const askItClosed = sess.state.asks.find((entry) => entry.id === oldest.answers && entry.closedBy === `record ${oldest.id}`);
      const deliveryOutcome = askItClosed !== undefined
        ? await ctx.submitAnswerDelivery(oldest, askItClosed, ground, deliveryBlocks, deliveryQuote)
        : await ctx.submitDelivery(oldest, ground, deliveryBlocks, deliveryQuote);
      if (!owns()) return false;
      if (!deliveryOutcome.ok) {
        // A refused submit opens no turn, so the follow-up entries its
        // blocks listed list again on the next prompt.
        withdrawFollowUpsOffered(deliveryFollowUps);
        recordFailedDelivery(oldest, deliveryOutcome);
      }
      await ctx.persist();
      return true; // One record per call
    }
  }
  return false;
}

// The always part of the tick: what runs on every tick an owner takes,
// turn open or not. The supervisor's mailbox, where the launcher set one:
// a probe is acknowledged with no turn spent, during a long turn as
// between turns, so a supervisor probing a session inside a long turn
// reads it alive; a shutdown is delivered once as a labelled turn where
// no turn is open and the session has not already answered it, after
// which the tick ends as the inbox drain's does, so nothing else queues
// behind a session that has been asked to leave;
// a shutdown read while a turn is open stays in the mailbox for the first
// idle tick's pass. Then the orphan sweeper's findings file, where the
// orphanSweepFindings option names one and the mailbox pass delivered no
// shutdown: the unacknowledged findings, up to the drain's per-turn bounds,
// with any sweep-fault or sweep-stale record built from its status file or
// that file's absence, are delivered as one labelled turn where no turn is
// open, after which the tick ends the same way; while a turn is open the
// records stay for the first idle tick's pass. Then the box notices file,
// where the boxNotices option names one and neither pass above delivered,
// drained the same way under its own label. Then the persona's own mailbox in
// the verdict record's folder, where no pass above delivered: the fires of its
// subscriptions, delivered as one labelled turn where no turn is
// open, after which the tick ends the same way. Where the plugin holds its
// prompts (TickContext.promptsHeld), the supervisor's mailbox pass reads a
// turn as open and none of the other three files is read, and the pass over
// the persona's own mailbox reads the hold again just before its submit. The
// cost bookkeeping stays in the idle part, below
// the fleet block: its persist is the bare store write whose throw the
// fleet's tick-failure reading reports, and its sweep collects stale
// commons entries the fleet block must read first. Resolves false where
// nothing more runs this tick.
export async function alwaysTick(ctx: TickContext): Promise<boolean> {
  const { sess, expectedTurns, turnIsOpen, supervisorMailbox, supervisorMailboxSkipped, orphanSweepFindings, orphanSweepSkipped, boxNotices, boxNoticesSkipped, recordWakeMemory } = ctx;
  // 1. Owner check.
  if (!sess.isOwner) return false;
  if (supervisorMailbox !== "") {
    // Where the plugin holds its prompts, the mailbox pass reads a turn as
    // open, so probes are still acknowledged and the session still reads
    // alive, while a shutdown stays in the mailbox unsubmitted.
    const mailbox = await ctx.drainSupervisorMailbox(supervisorMailbox, expectedTurns, supervisorMailboxSkipped, () => turnIsOpen() || ctx.promptsHeld());
    if (mailbox.logged) {
      try { await ctx.persist(); } catch { /* the store refused; the lines above wait in memory */ }
    }
    if (mailbox.delivered) return false;
  }
  // Where the plugin holds its prompts, the findings, the notices and the
  // fires stay in their files, unread and unacknowledged, for the next session
  // or the hold's end.
  if (ctx.promptsHeld()) return true;
  if (orphanSweepFindings !== "") {
    const sweep = await ctx.drainOrphanSweep(orphanSweepFindings, expectedTurns, orphanSweepSkipped, turnIsOpen);
    if (sweep.logged) {
      try { await ctx.persist(); } catch { /* the store refused; the lines above wait in memory */ }
    }
    if (sweep.delivered) return false;
  }
  if (boxNotices !== "") {
    const notices = await ctx.drainBoxNotices(boxNotices, expectedTurns, boxNoticesSkipped, turnIsOpen);
    if (notices.logged) {
      try { await ctx.persist(); } catch { /* the store refused; the lines above wait in memory */ }
    }
    if (notices.delivered) return false;
  }
  const wakes = await ctx.drainRecordWakes(expectedTurns, recordWakeMemory, () => turnIsOpen() || ctx.promptsHeld());
  if (wakes.logged) {
    try { await ctx.persist(); } catch { /* the store refused; the lines above wait in memory */ }
  }
  if (wakes.delivered) return false;

  return true;
}

// A Date's local calendar date as YYYY-MM-DD, the shape trunkGateDate holds.
function localDateOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// The daily trunk gate's decision for one tick, on the local date and hour
// of `now`. With no stamp yet it stamps and does not fire: today where the
// hour has come, so a session launched inside or after the hour gates the
// next day, and yesterday where it has not, so the gate still fires at
// today's hour. With a stamp it fires at or past the hour where the stamp is
// earlier than today and no turn is open, and the date it returns is written
// before the submit. A stamp later than today, as a clock moved back or a
// hand edit leaves, reads as a spent day, since YYYY-MM-DD compares as a
// string in date order. Otherwise it does nothing, returning the stamp as it
// stands.
export function trunkGateDecision(now: Date, hour: number, stampedDate: string | undefined, turnOpen: boolean): { act: "none" | "stamp" | "fire"; date: string } {
  const today = localDateOf(now);
  const pastHour = now.getHours() >= hour;
  if (stampedDate === undefined) {
    return { act: "stamp", date: pastHour ? today : localDateOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) };
  }
  if (pastHour && stampedDate < today && !turnOpen) return { act: "fire", date: today };
  return { act: "none", date: stampedDate };
}

// The scripts under the plugin root that remove body files and liveness
// files, and how long one run of either may take.
const REMOVE_RECORD_BODIES_SCRIPT = "bin/remove-record-bodies.mjs";
const REMOVE_LIVENESS_FILES_SCRIPT = "bin/remove-liveness-files.mjs";
const BODY_REMOVE_TIMEOUT_MS = 10_000;

/**
 * One run of the removal script `script` over `names` in `folder`, through
 * the node the host's PATH names as an absolute path, bounded at
 * BODY_REMOVE_TIMEOUT_MS. Answers the run's exit code and the count it
 * printed, each null where the run gave none, or the cause where no run
 * finished: no PATH entry holds node, or the run rejects (the host's start
 * failure and its timeout alike). Never throws.
 */
async function runRemovalScript(
  ctx: Pick<TickContext, "runChild" | "executable" | "pluginRoot">,
  script: string,
  folder: string,
  names: readonly string[],
): Promise<{ exitCode: number | null; removed: number | null } | { cause: string }> {
  try {
    const node = await ctx.executable("node");
    if (node === null) return { cause: "node is on no PATH entry" };
    const res = await ctx.runChild([node, `${ctx.pluginRoot}/${script}`, folder, ...names], { timeoutMs: BODY_REMOVE_TIMEOUT_MS });
    const printed = res && typeof res.stdout === "string" ? res.stdout.trim() : "";
    return { exitCode: res && typeof res.exitCode === "number" ? res.exitCode : null, removed: /^[0-9]+$/.test(printed) ? Number(printed) : null };
  } catch {
    return { cause: "the run was refused or timed out" };
  }
}

/**
 * Runs bin/remove-record-bodies.mjs over `names` in `folder`, through the
 * node the host's PATH names as an absolute path, and answers the count of
 * files it printed as removed. A run that exits 2 with a count printed
 * removed that many files and failed on others: it pushes one
 * `record_bodies_remove_failed` decision with the count removed and the most
 * left, and answers the count, so the caller's count line is written. Where
 * `folder` is null, no PATH entry holds node, the run rejects (the host's
 * start failure and its timeout alike), the script exits 1 or any other code
 * but 0, or it prints no count, it pushes one `record_bodies_remove_failed`
 * decision naming `site` and the cause and answers null. Each decision holds
 * counts and no file name, id or text. Changes no store state: a file the run
 * leaves waits for the 30 day removal. Never throws.
 */
export async function runBodyRemoval(ctx: Pick<TickContext, "sess" | "runChild" | "executable" | "pluginRoot">, site: string, folder: string | null, names: readonly string[]): Promise<number | null> {
  let cause: string;
  if (folder === null) {
    cause = "no body folder for the persona";
  } else {
    const run = await runRemovalScript(ctx, REMOVE_RECORD_BODIES_SCRIPT, folder, names);
    if ("cause" in run) {
      cause = run.cause;
    } else {
      const { exitCode, removed } = run;
      if (exitCode === 0 && removed !== null) return removed;
      if (exitCode === 2 && removed !== null) {
        // A name the script passed over as absent is counted neither
        // removed nor failed, so the files left are at most the rest.
        ctx.sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "worker",
          action: "record_bodies_remove_failed",
          detail: `${site}: body file removal partly failed (exit 2), ${removed} removed, at most ${Math.max(0, names.length - removed)} files left for the 30 day removal (persona: ${ctx.sess.persona})`,
        });
        return removed;
      }
      cause = exitCode !== 0 ? `exit ${exitCode === null ? "unknown" : exitCode}` : "no count printed";
    }
  }
  ctx.sess.state.decisions.push({
    timestamp: Date.now(),
    loop: "worker",
    action: "record_bodies_remove_failed",
    detail: `${site}: body file removal failed (${cause}), ${names.length} files left for the 30 day removal (persona: ${ctx.sess.persona})`,
  });
  return null;
}

/**
 * Runs bin/remove-liveness-files.mjs over `names` in the liveness `folder`
 * through runRemovalScript, and answers the count of files it printed as
 * removed, or 0 where the run printed none. A run that exits 0 with a count
 * pushes nothing; any other run pushes one `liveness_files_remove_failed`
 * decision with the cause and counts, and no file name or session id. A file
 * the run leaves waits for a later sweep. Never throws.
 */
async function runLivenessRemoval(ctx: Pick<TickContext, "sess" | "runChild" | "executable" | "pluginRoot">, folder: string, names: readonly string[]): Promise<number> {
  const run = await runRemovalScript(ctx, REMOVE_LIVENESS_FILES_SCRIPT, folder, names);
  if (!("cause" in run) && run.exitCode === 0 && run.removed !== null) return run.removed;
  const cause = "cause" in run ? run.cause : `exit ${run.exitCode === null ? "unknown" : run.exitCode}${run.removed === null ? ", no count printed" : ""}`;
  const removed = "cause" in run || run.removed === null ? 0 : run.removed;
  ctx.sess.state.decisions.push({
    timestamp: Date.now(),
    loop: "worker",
    action: "liveness_files_remove_failed",
    detail: `liveness file removal failed (${cause}), ${removed} removed, at most ${Math.max(0, names.length - removed)} files left for a later sweep (persona: ${ctx.sess.persona})`,
  });
  return removed;
}

// The owner persona's body folder, or null where the home does not resolve
// or the persona name may not name a folder.
async function ownBodyFolder(ctx: TickContext): Promise<string | null> {
  const home = await homeDirOf(ctx.host());
  return home === null ? null : bodyFolderPath(home, ctx.sess.persona);
}

// What the owner's sweep or window roll, named by `site`, hands the body file
// names of the records it deleted to.
function bodyRemoverFor(ctx: TickContext, site: string): (names: string[]) => Promise<void> {
  return async (names) => {
    await runBodyRemoval(ctx, site, await ownBodyFolder(ctx), names);
  };
}

// The most entries one liveness_commons_lack decision names; the rest are
// counted.
const LIVENESS_LACK_NAMED = 5;

// One entry of the liveness_commons_lack decision: its session id, the
// persona names its claims hold joined by `+` (or else the last part of its
// working folder, or `unknown`) and the whole minutes since its last stamp,
// or its key and `unreadable` where its value is not an entry. Every value
// comes from another session's store entry, so each passes oneLine and
// bracketSafeText, and no full folder path, other claim or other field is
// named.
function livenessLackName(lack: LivenessLack, now: number): string {
  const safe = (text: string): string => bracketSafeText(oneLine(text));
  if (lack.sessionId === undefined || lack.personas === undefined) return `${safe(lack.key)} unreadable`;
  const folder = lack.workdir?.split(/[\\/]/).filter((part) => part !== "").pop();
  const who = lack.personas.length > 0 ? lack.personas.map(safe).join("+") : folder === undefined ? "unknown" : safe(folder);
  const age = lack.lastSeen === undefined ? "unknown" : `${Math.max(0, Math.floor((now - lack.lastSeen) / 60_000))} min ago`;
  return `${safe(lack.sessionId)} ${who} last stamped ${age}`;
}

// The link release step: each paused entry below the root holding
// waitsOnPullRequest or waitsOnRecord (linkWaitersOf), oldest pausedAt first,
// returns to pending once what it waits on has ended. It runs only in a
// session that owns its persona with no turn open, and it makes no model
// call. The two kinds of waiter share every rule below.
//
// The step reads the manager's heartbeat, `<home>/.claude/proven-done/
// heartbeat.json`, once (heartbeatOf), and reads the verdict record
// (readRecordLines) where an entry waits on a check, or where an entry waits
// on a pull request and the heartbeat is fresh. A record file whose name and
// size by stat match the last read in this memory is not read again, and a
// record that cannot be read reads as no lines. An entry waiting on a check
// returns to pending, in this order: on the newest check line for its id and
// commit with a seq above its link's `after` (verdictFor), with that line's
// outcome, pass, fail, broken or inconclusive; on a timed-out line for its wait id
// (endingFor), as `timed out`; on a stopped heartbeat, as `manager down`; and
// once paused RECORD_WAIT_FALLBACK_MS, as `no verdict in 25 hours`, through
// releaseRecordWaiter with the note noteFor builds. A fail's count in a row
// and the declaration's `by` are read for that note; `by` only where the note
// names the check's author.
//
// An entry whose link carries a `type` waits on a plan, a goal entry or an
// ask, and the record is then read from every file, not the two newest, with
// the same memory of names and sizes. It returns to pending, in this order:
// on the newest line of its type and id whose outcome ends the thing (endOf),
// with that outcome as the word; on a timed-out line for its wait id, as
// `timed out` with that line's detail; on a stopped heartbeat, as `manager
// down`; and once paused THING_WAIT_FALLBACK_MS, as `no outcome in 7 days`,
// through releaseRecordWaiter with the note thingNoteFor builds.
//
// An entry waiting on a pull request returns to pending once it has been
// paused PULL_REQUEST_WAIT_FALLBACK_MS, with no read. Otherwise, where the
// heartbeat is fresh and the link gives a record id (pullRequestIdOf) and the
// pause a wait id (waitIdOf), the step writes the wait file under 24 hours
// where none exists, with the outcomes the entry names, a write that rejects
// changing nothing; the entry then returns to pending on a merged line, or a
// closed line written at or after its pause (endingFor), as MERGED or CLOSED,
// and is not read from the host. An entry that names `ready` also returns on a
// ready line written at or after its pause, as READY with that line's commit.
// In every other case the host reads it, for merged and closed alone, whatever
// the entry names: an entry is read where
// PULL_REQUEST_READ_EVERY_MS has passed since its last read in this memory,
// at most PULL_REQUEST_READS_PER_TICK reads a tick, and an entry not yet due
// does not count toward the bound. OPEN changes nothing and writes no
// decision. A failed read, null, changes nothing and writes one
// pull_request_read_failed decision, once in this memory for one pause. Each
// pull request release goes through releasePullRequestWaiter.
//
// While any entry in the tree carries pausedByOperatorLine, the operator's
// [PAUSE] line holds every release: nothing is read and nothing is released,
// the fallbacks included, and no decision is written, since the line's own
// decision names the entries it holds. A host read made at or before the
// latest paused_by_operator_line decision does not count as an entry's last
// read, so the first tick after his [RESUME] line clears the flags reads at
// once, whether or not a tick ran while they stood; a tick that does run
// then also forgets each waiting entry's last read. While the turn budget
// blocks the root nothing is released and nothing is read, and one
// pull_request_release decision says the budget holds the releases, once in
// this memory for one block.
//
// The step also ends the wait of an open root that holds doneClaim, the claim
// goal_done made of the check of its done statements, by the same read of the
// record (claimVerdictFor). A pass or an inconclusive line completes the root
// with its mark, once every entry under it is settled with one complete and no
// planner call is in flight; until then the claim stands. A fail or a broken
// line, or RECORD_WAIT_FALLBACK_MS with no line on a tick that read the record,
// takes the claim away under one done_claim_ended decision and leaves the root
// open. The step opens no turn for any of them: the claim's own file of one use
// opens one on a fail or a broken line, and nothing opens one on the time. The
// operator's [PAUSE] line and the turn budget's block hold all of this as they
// hold a release.
//
// The clock does not await the tick, so two ticks can overlap. Every await in
// the step, a file read, a wait file's write and a host read among them, is a
// read. Each host read is marked in this memory before its await, so an
// overlapping tick finds the entry read and leaves it. After each read the
// step checks again that the session owns the persona, holds the same state
// and has no turn open; where any fails it forgets this tick's host reads,
// writes nothing more and ends the tick, so the next idle tick reads again. A
// read whose entry is no longer the paused entry it read, by status, link or
// pausedAt, is set aside the same way and decides nothing.
//
// No release is applied while a read is out. Every release is applied after
// the last read, each to an entry still paused on the same link and pause,
// and only where no [PAUSE] flag and no turn budget block rose meanwhile. The
// releases of one tick are then saved by one write with no await before it,
// and a write that does not land undoes each release in memory, so no undo
// runs over a change made while a read was out. The save's own await is
// still a window, as for every caller of persistOrRollBack: a [PAUSE] line
// applied during it is not seen by the undo, which puts back every field the
// release wrote, pausedByOperatorLine among them, whatever that line did to
// the entry meanwhile. Returns true where the tick ends here: after a
// release, so the walk starts the entry on the next tick, after the root
// completes, and after a check that failed.
async function pullRequestReleaseStep(ctx: TickContext): Promise<boolean> {
  const { sess, turnIsOpen, pullRequestWait: memory } = ctx;
  if (!sess.isOwner || turnIsOpen()) return false;
  const state = sess.state;
  const waiters = linkWaitersOf(state);
  const claimant = state.goals.find((g) => g.parentId === null && g.doneClaim !== undefined && g.status !== "complete" && g.status !== "abandoned");
  const claim = claimant?.doneClaim;
  // With no waiter and no claim left, the last record read is dropped, so its
  // lines are not held for a wait that may never come.
  if (waiters.length === 0 && claim === undefined) {
    memory.recordFiles = [];
    return false;
  }
  const now = Date.now();
  const keyOf = (node: GoalNode): string => `${node.id}@${node.pausedAt ?? "none"}`;
  const operatorHolds = (): boolean => state.goals.some((g) => g.pausedByOperatorLine === true);

  if (operatorHolds()) {
    for (const node of waiters) memory.lastReadAt.delete(keyOf(node));
    return false;
  }

  if (rootBudgetBlocked(state)) {
    if (waiters.length === 0) return false;
    const root = state.goals.find((g) => g.parentId === null);
    const blockKey = `${root?.id ?? "root"}@${root?.blockedAt ?? "none"}`;
    if (memory.budgetHeldLogged.has(blockKey)) return false;
    memory.budgetHeldLogged.add(blockKey);
    state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "pull_request_release",
      detail: `none released: ${TURN_BUDGET_REASON} on root ${root?.id ?? "root"} holds the ${waiters.length} paused ${waiters.length === 1 ? "entry" : "entries"} waiting on a pull request or on the record, and nothing is read for them while it stands`,
    });
    try { await ctx.persist(); } catch { /* the store refused; the decision waits in memory for the next save */ }
    return false;
  }

  // An entry as this step found it: the node, its key and its link. A
  // decision on it holds only while the node is still in the tree, paused,
  // with the same link and the same pausedAt.
  type Found = { node: GoalNode; key: string; link: string | RecordWaitLink };
  const stillWaits = ({ node, key, link }: Found): boolean =>
    state.goals.includes(node) && node.status === "paused" && keyOf(node) === key &&
    (typeof link === "string" ? node.waitsOnPullRequest === link : node.waitsOnRecord === link);
  type Due = Found & ({ kind: "pull request"; word: PullRequestReleaseWord; commit?: string } | { kind: "record"; word: RecordReleaseWord | ThingReleaseWord; note: string });
  const due: Due[] = [];
  for (const node of waiters) {
    if (node.waitsOnPullRequest !== undefined && node.pausedAt !== undefined && now - node.pausedAt >= PULL_REQUEST_WAIT_FALLBACK_MS) {
      due.push({ node, key: keyOf(node), link: node.waitsOnPullRequest, kind: "pull request", word: "24 hours" });
    }
  }

  // Each host read this tick made, with the last read it replaced, so a read
  // set aside is forgotten and the entry is read again on the next tick.
  const marked: { key: string; earlier: number | undefined }[] = [];
  const forget = (marks: readonly { key: string; earlier: number | undefined }[]): void => {
    for (const { key, earlier } of marks) {
      if (earlier === undefined) memory.lastReadAt.delete(key);
      else memory.lastReadAt.set(key, earlier);
    }
  };
  // Whether a read's await lost the session: it yielded the persona,
  // replaced its state or opened a turn meanwhile.
  const lost = (): boolean => !sess.isOwner || sess.state !== state || turnIsOpen();

  // The manager's folder, its heartbeat and its record. An unknown home
  // reads as a heartbeat that is neither fresh nor stopped and no lines.
  const files = ctx.host();
  const home = await homeDirOf(files);
  if (lost()) return true;
  const dir = home === null ? null : provenDoneDirOf(home);
  let beat: "fresh" | "stopped" | "neither" = "neither";
  if (dir !== null) {
    const beatPath = `${dir}/heartbeat.json`;
    let present = false;
    try { present = (await ctx.fsExists(beatPath)) === true; } catch { present = false; }
    if (lost()) return true;
    let text: string | null = null;
    let unread = false;
    if (present) {
      try { text = String(await ctx.fsRead(beatPath)); } catch { unread = true; }
      if (lost()) return true;
    }
    // A heartbeat file that exists and will not read is neither fresh nor
    // stopped.
    beat = unread ? "neither" : heartbeatOf(text, now);
  }
  // Each pull request waiter the record may end: the link's record id and
  // the pause's wait id, where the heartbeat is fresh and both have a form.
  const recordIds = new Map<GoalNode, { prId: string; wait: string }>();
  if (beat === "fresh") {
    for (const node of waiters) {
      if (node.waitsOnPullRequest === undefined || node.pausedAt === undefined || due.some((d) => d.node === node)) continue;
      const prId = pullRequestIdOf(node.waitsOnPullRequest);
      const wait = waitIdOf(sess.persona, node.id, node.pausedAt);
      if (prId !== null && wait !== null) recordIds.set(node, { prId, wait });
    }
  }
  // `lines` are the two newest files' lines, which the root's claim and a
  // check or pull request waiter are judged by; `wholeLines` are every file's,
  // read only where an entry waits on a plan, a goal entry or an ask. Where that
  // read of every file fails, the two newest are read on their own, and
  // `wholeLines` is those lines too: a waiter on a plan, a goal entry or an ask
  // is then judged by the two newest files' lines only, which can miss an older
  // end but never make one up, and the heartbeat and seven-day ends still apply
  // to it. A fault in an older file costs the check and pull request waiters
  // nothing.
  let lines: RecordLine[] = [];
  let wholeLines: RecordLine[] = [];
  // Whether the record was read, so a read that failed never ends the root's
  // claim as one with no verdict.
  let recordRead = false;
  if (dir !== null && (claim !== undefined || waiters.some((node) => node.waitsOnRecord !== undefined) || recordIds.size > 0)) {
    const deps = { exists: ctx.fsExists, read: ctx.fsRead, list: (path: string) => files.listDir(path), stat: (path: string) => files.statFile(path), sha256: nudgeSha256Hex };
    const every = waiters.some((node) => node.waitsOnRecord?.type !== undefined);
    const read = await readRecordLines(deps, dir, memory.recordFiles, every);
    if (lost()) return true;
    if (read.ok) {
      recordRead = true;
      memory.recordFiles = read.files;
      lines = read.files.slice(-2).flatMap((file) => file.lines);
      wholeLines = read.lines;
    } else if (every) {
      const newest = await readRecordLines(deps, dir, memory.recordFiles);
      if (lost()) return true;
      if (newest.ok) {
        recordRead = true;
        memory.recordFiles = newest.files;
        lines = newest.lines;
        wholeLines = newest.lines;
      }
    }
  }

  // The entries waiting on the record, each judged on the words in order.
  for (const node of waiters) {
    const link = node.waitsOnRecord;
    if (link === undefined) continue;
    const found: Found = { node, key: keyOf(node), link };
    if (link.type !== undefined) {
      const end = endOf(wholeLines, link.type, link.id);
      const timedOut = end === null ? endingFor(wholeLines, "wait", link.wait, 0) : null;
      // endOf returns only a line whose outcome is one of THING_ENDS, so the
      // outcome is a ThingEndWord.
      const [word, detail]: [ThingReleaseWord | null, unknown] = end !== null
        ? [end.outcome as ThingEndWord, end.detail]
        : timedOut !== null
          ? ["timed out", timedOut.detail]
          : beat === "stopped"
            ? ["manager down", ""]
            : node.pausedAt !== undefined && now - node.pausedAt >= THING_WAIT_FALLBACK_MS
              ? ["no outcome in 7 days", ""]
              : [null, ""];
      if (word !== null) due.push({ ...found, kind: "record", word, note: thingNoteFor(link.type, link.id, word, detail) });
      continue;
    }
    const verdict = verdictFor(lines, link.id, link.commit, link.after);
    const outcome = verdict === null ? null : RECORD_VERDICT_WORDS.find((word) => word === verdict.outcome) ?? null;
    if (verdict !== null && outcome !== null) {
      const fails = outcome === "fail" ? failsInARow(lines, link.id) : 0;
      let by: unknown;
      if ((outcome === "broken" || fails >= 3) && dir !== null) {
        try {
          by = (JSON.parse(String(await ctx.fsRead(`${dir}/checks/${link.id.slice(link.id.indexOf("/") + 1)}.json`))) as { by?: unknown } | null)?.by;
        } catch { by = undefined; }
        if (lost()) return true;
        if (!stillWaits(found)) continue;
      }
      due.push({ ...found, kind: "record", word: outcome, note: noteFor(outcome, link.id, link.commit, verdict.detail, fails, by, verdict.method) });
      continue;
    }
    const word: RecordReleaseWord | null = endingFor(lines, "wait", link.wait, 0) !== null
      ? "timed out"
      : beat === "stopped"
        ? "manager down"
        : node.pausedAt !== undefined && now - node.pausedAt >= RECORD_WAIT_FALLBACK_MS
          ? "no verdict in 25 hours"
          : null;
    if (word !== null) due.push({ ...found, kind: "record", word, note: noteFor(word, link.id, link.commit, "", 0, undefined, undefined) });
  }

  // The entries waiting on a pull request the record may end: the wait file
  // first, then the record's line. None of them is read from the host.
  for (const [node, { prId, wait }] of recordIds) {
    const found: Found = { node, key: keyOf(node), link: node.waitsOnPullRequest! };
    const pausedAt = node.pausedAt!;
    if (now - pausedAt < PULL_REQUEST_WAIT_FALLBACK_MS && dir !== null) {
      const waitPath = `${dir}/waits/${wait}.json`;
      let written = true;
      try { written = (await ctx.fsExists(waitPath)) === true; } catch { written = true; }
      if (lost()) return true;
      if (!stillWaits(found)) continue;
      if (!written) {
        try {
          await ctx.fsWrite(waitPath, waitText({ wait, type: "pull-request", id: prId, commit: "", after: 0, limitSeconds: WAIT_LIMIT_SECONDS, by: sess.persona, at: new Date(pausedAt).toISOString(), outcomes: node.waitsOnOutcomes }));
        } catch { /* nothing changed; the next tick writes it again */ }
        if (lost()) return true;
        if (!stillWaits(found)) continue;
      }
    }
    const ending = endingFor(lines, "pull-request", prId, pausedAt, node.waitsOnOutcomes);
    if (ending === null) continue;
    // endingFor returns a ready line only where its commit has a commit's
    // form, so the note never carries another text from the record.
    if (ending.outcome === "ready") {
      if (isCommit(ending.commit)) due.push({ ...found, kind: "pull request", word: "READY", commit: ending.commit });
    } else due.push({ ...found, kind: "pull request", word: ending.outcome === "merged" ? "MERGED" : "CLOSED" });
  }

  // The time of the latest [PAUSE] line that paused or held anything, read
  // from its own paused_by_operator_line decision. A read at or before it is
  // spent, so the first tick after the flags clear reads again even where
  // no idle tick ran while they stood to forget it. The rule rests on the
  // decision log, which keeps only the last DECISIONS_MAX entries: where more
  // than that land between the [PAUSE] and the first tick after the flags
  // clear with no turn open, its decision is gone and the rule falls back to
  // an older pause, so a change to the cap or its trim keeps this in view.
  const lastPauseLineAt = state.decisions.reduce(
    (at, d) => (d.action === "paused_by_operator_line" && d.timestamp > at ? d.timestamp : at),
    Number.NEGATIVE_INFINITY,
  );
  let decided = false;
  let reads = 0;
  for (const node of waiters) {
    if (reads >= PULL_REQUEST_READS_PER_TICK) break;
    const link = node.waitsOnPullRequest;
    if (node.status !== "paused" || link === undefined || recordIds.has(node) || due.some((d) => d.node === node)) continue;
    const found: Found = { node, key: keyOf(node), link };
    const lastRead = memory.lastReadAt.get(found.key);
    if (lastRead !== undefined && lastRead > lastPauseLineAt && now - lastRead < PULL_REQUEST_READ_EVERY_MS) continue;
    reads += 1;
    const mark = { key: found.key, earlier: lastRead };
    memory.lastReadAt.set(found.key, now);
    marked.push(mark);
    const read = await ctx.readPullRequestState(link);
    if (lost()) {
      forget(marked);
      return true;
    }
    // A turn that opened and closed, or an overlapping tick, can have moved
    // or released the entry while the read was out.
    if (!stillWaits(found)) {
      forget([mark]);
      continue;
    }
    if (read === "MERGED" || read === "CLOSED") {
      due.push({ ...found, kind: "pull request", word: read });
    } else if (read === null && !memory.readFailedLogged.has(found.key)) {
      memory.readFailedLogged.add(found.key);
      decided = true;
      state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "pull_request_read_failed",
        detail: `${node.id}: the host's read of pull request ${link} gave no state; the entry stays paused and is read again after ${PULL_REQUEST_READ_EVERY_MS / 60_000} minutes`,
      });
    }
  }

  // The releases land here, after the last read, with no await before the
  // save. A [PAUSE] flag or a turn budget block that rose while a read was
  // out holds them all, and this tick's reads are forgotten so the first
  // tick after the hold lifts reads again.
  // The root's claim is decided here too, where the root still holds the claim
  // this step read the record for.
  const released: PullRequestRelease[] = [];
  let closing: { root: GoalNode; word: "pass" | "inconclusive"; detail: unknown } | null = null;
  if (operatorHolds() || rootBudgetBlocked(state)) forget(marked);
  else {
    if (claimant !== undefined && claim !== undefined && claimant.doneClaim === claim) {
      const verdict = claimVerdictFor(lines, claim);
      if (verdict?.word === "pass" || verdict?.word === "inconclusive") {
        if (workUnderRootDone(state) && !ctx.planningInFlight()) closing = { root: claimant, word: verdict.word, detail: verdict.detail };
      } else if (verdict !== null || (recordRead && now - claim.at >= RECORD_WAIT_FALLBACK_MS)) {
        delete claimant.doneClaim;
        decided = true;
        state.decisions.push({
          timestamp: now,
          loop: "goal",
          action: "done_claim_ended",
          detail: `${claimant.id}: check ${claim.check} at ${claim.commit.slice(0, 12)}: ${verdict?.word ?? "no verdict in 25 hours"}; the root stays open, and goal_done claims its statements again`,
        });
      }
    }
    for (const found of due) {
      if (!stillWaits(found) || released.some((done) => done.node === found.node)) continue;
      memory.lastReadAt.delete(found.key);
      released.push(found.kind === "record"
        ? releaseRecordWaiter(state, found.node, found.word, found.note, now)
        : releasePullRequestWaiter(state, found.node, found.word, now, found.commit));
    }
  }
  const undoReleases = (): void => {
    for (const done of [...released].reverse()) done.undo();
  };
  if (released.length > 0) {
    try {
      await ctx.persistOrRollBack(undoReleases);
    } catch { /* the store refused the write; the rollback ran and each entry is paused again */ }
    return true;
  }
  if (closing !== null) {
    readyRootToClose(closing.root, releasedMarkOf(closing.word, closing.detail));
    await ctx.completeRootOnVerdict(closing.root.id, closing.word);
    await ctx.persist();
    return true;
  }
  if (decided) {
    try { await ctx.persist(); } catch { /* the store refused; the decision waits in memory for the next save */ }
  }
  return false;
}

// The idle part of the tick: everything that needs no turn open, run
// after the always part where this session owns the persona and no turn
// is open.
export async function idleTick(ctx: TickContext): Promise<void> {
  const { liveAsk, shadowAsk, shadowOutcome, selfReviewLessonCount, nudgeCapAskText, completionText, completionShape, noteCompletionShape, dropDecision, clearAgentHold, PROPOSAL_EVERY_MS, PLAN_RECORD_MAX_RESENDS, sess, cfg, expectedTurns, turnIsOpen, MAX_CONSECUTIVE_NUDGES, controllerTickMs, coordinatorPersona, architectPersona, fleetRoster, reconcileEveryMs, trunkGateHour, nudgeFloorMs, nudgeIdleMs, gitProbeMs, selfReviewStreak, selfReviewDebounceTurns, selfReviewMaxPerHour, costEnabled, costMaxNudgesPerHour, costMaxPluginCallsPerHour, costBackoffAfterTicks, costBackoffMaxMs, jevMode, jevLive } = ctx;
  // The lost store. A session that came up on a store that was empty or
  // would not read says so in the first prompt this part submits. The fleet
  // block below carries the line on the coordinator persona's [FLEET] prompt
  // where it watches a roster; every other session has no such prompt, and
  // a persona whose tree is gone holds no active goal, so nothing else here
  // opens a turn and the loss would sit in a decision line no one reads. So
  // those sessions get a [STORE LOST] turn of their own, ahead of the fleet
  // block and the inbox drain, and the model tells the coordinator, which
  // re-queues the work. The line is cleared here, before the submit, and
  // not when the submit reports. The prompt submit resolves only as the
  // turn it opens starts, and until that turn opens the tick sees no
  // open turn and runs in full, so a tick landing in that window would read
  // the same line and queue a second [STORE LOST] turn beside the first. A
  // refused submit puts the line back and records why, so the next idle
  // tick says it again rather than the session going quiet. Where the
  // plugin holds its prompts the line stands uncleared. A start that
  // restored this persona's entry from a kept copy takes the same path with
  // a [STORE RESTORED] turn. The tick's own check reads the checkpoint hold
  // alone, so this is the one read of the refusal hold before the line is
  // cleared.
  if (!(sess.persona === coordinatorPersona && fleetRoster !== "")) {
    const storeLostLine = ctx.startStoreProblem();
    if (storeLostLine !== null && !ctx.promptsHeld()) {
      ctx.setStartStoreProblem(null);
      const storeLostOutcome = await ctx.submitStoreLost(storeLostLine);
      if (!storeLostOutcome.ok) {
        ctx.setStartStoreProblem(storeLostLine);
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "store_lost_prompt_failed",
          detail: headPoints(`the [${storeLostLine.restored ? "STORE RESTORED" : "STORE LOST"}] turn was ${storeLostOutcome.how}, so the line stands for the next idle tick: ${storeLostOutcome.reason}`, 200),
        });
        // Attempted rather than depended on, as at the [FLEET] submit below:
        // the store may be the thing refusing, and the line waits in memory.
        try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
      }
    }
  }
  // Section 6: the fleet wake. The steward is woken by this block rather
  // than by a cadence written into its own standing instruction. A duty
  // written "on each tick" states a trigger the runtime does not have:
  // everything else in this tick submits nothing at all on a persona holding
  // no active goal leaf and an empty inbox, which is exactly the
  // quiet fleet on which a crashed persona most needs reporting. The three
  // exceptions wake nobody for the fleet: the daily [TRUNK GATE] turn, which
  // the coordinator never takes, a [ROUTINE] turn, which comes only on a
  // schedule the persona stored in its own routine table, and a
  // [SENT RECORDS] turn, which tells of a gone session's own sends. It runs
  // for the coordinator persona only, that being the seat whose standing
  // instruction carries the fleet duty, and only with a roster
  // configured, there being no fleet to read without one.
  // It runs ahead of the inbox drain below, which delivers one record and
  // returns for the rest of the tick. Behind that return, a coordinator
  // with a backlog in its inbox would read no fleet and advance no
  // reconciliation stamp for as many ticks as the backlog is long, which
  // is a fleet going unwatched for exactly as long as the operator is
  // busy. A fleet change is rare and cannot wait; a queued record is
  // durable and is delivered a tick later at worst.
  if (sess.persona === coordinatorPersona && fleetRoster !== "" && !ctx.fleetBlockInFlight()) {
    ctx.setFleetBlockInFlight(true);
    try {
      const fleetNow = Date.now();
      const fleetEntries = await readAllEntries(ctx.commonsStore(), ctx.liveness(), sess.staleAfterMs, fleetNow);
      const report = await readFleetRows(ctx.host(), fleetRoster, fleetEntries, sess.staleAfterMs, fleetNow);
      // The reading this one is compared against, which this session made on
      // an earlier tick. It is held in session memory and read back from no
      // file, so nothing a persona can write decides what is said about it.
      const previousMap = sess.fleetHealth;
      // Whether a clean roster reading has been made, as it stood before
      // this tick. It rolls back with the reading below, so the two advance
      // and retreat together: a flag that advanced while the reading went
      // back would compare the next tick's personas against FLEET_UNSEEN
      // with no memo to hold, which reports every one of them as new.
      const previousFirstReadingDone = sess.fleetFirstReadingDone;
      const { current, changed, notes, movedKeys } = fleetReadingOf(report, previousMap, previousFirstReadingDone, fleetNow, ctx.heartbeatMs, { tickFailure: ctx.tickFailure(), startStoreProblem: ctx.startStoreProblem(), reconcileStoreProblem: ctx.reconcileStoreProblem() });
      // The reading is advanced here, before the submit below, and not when
      // the model reports. What the order guards is the window between a
      // submit and the turn it opens: the prompt submit resolves only as
      // that turn starts, and until that turn opens the tick sees no
      // open turn and runs in full. A tick landing in that window reads the
      // same fleet, and against a reading still holding the previous one it
      // queues a second copy of this prompt. Submitted prompts accumulate
      // rather than replacing one another, so that is a pile of identical
      // prompts at the next idle moment.
      // The first-reading flag advances with it, on a tick whose roster read
      // cleanly and on no other, and every rollback below puts the two back
      // together. A flag advancing over a reading that rolled back would
      // leave the next tick comparing personas it holds no memo for against
      // FLEET_UNSEEN, which reports a whole fleet as new.
      sess.fleetHealth = current;
      if (report.problem === undefined) sess.fleetFirstReadingDone = true;
      if (changed.length === 0 && notes.length === 0) {
        // Nothing to say, and nothing to write either: the reading is this
        // session's own memory and the line above has already advanced it.
      } else if (turnIsOpen()) {
        // The open-turn reading is taken again here rather than trusted from
        // the top of the tick. Several awaits stand between the two, the
        // roster and every keeper state file among them, and a delivered
        // record or the operator's own message can open a turn across any of
        // them. A prompt submitted into an open turn wakes nothing: it is
        // queued and arrives as part of the next turn's prompt, behind
        // whatever opened the turn it was queued against.
        // The reading goes back to the one it replaced, so the next quiet
        // tick composes these same lines again rather than waiting for every
        // one of those keys to move a second time. The first-reading flag
        // goes back with it: the two are one reading.
        sess.fleetHealth = previousMap;
        sess.fleetFirstReadingDone = previousFirstReadingDone;
        sess.state.decisions.push({
          timestamp: fleetNow,
          loop: "monitor",
          action: "fleet_skipped_turn_in_flight",
          detail: headPoints(`a turn opened while the fleet was being read, so the reading is back at the one before it and the next quiet tick reports it: ${[...changed.map(({ row, from, to }) => `${row.name}: ${from} -> ${to}`), ...notes.map((note) => note.composed)].join("; ")}`, 400),
        });
        // Attempted rather than depended on, as at the submit below. The
        // store is a file a watched persona can leave unparseable, and a
        // throw from here ends the tick where it stands: the reconciliation
        // block, the inbox drain and the actuator would all be skipped for
        // as long as that persona chooses to hold the store. The reading is
        // session memory and stands whatever the file does, so what a
        // refused write costs is the audit line alone.
        try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
      } else if (ctx.promptsHeld()) {
        // Where the plugin holds its prompts, the reading goes back as it
        // does for an open turn, with no line written, so the first tick
        // past the hold composes these same lines again.
        sess.fleetHealth = previousMap;
        sess.fleetFirstReadingDone = previousFirstReadingDone;
      } else {
        // The line saying the change was reported, pushed before the write
        // that carries it and taken back out with the reading wherever the
        // prompt does not go out. The store is this session's own record,
        // and the yield path below writes it as it hands the persona over,
        // so a line left standing there says the operator was told something
        // no prompt ever carried.
        const changeDecision = {
          timestamp: fleetNow,
          loop: "monitor" as const,
          action: "fleet_health_changed",
          detail: headPoints([...changed.map(({ row, from, to }) => `${row.name}: ${from} -> ${to}`), ...notes.map((note) => note.composed)].join("; "), 400),
        };
        sess.state.decisions.push(changeDecision);
        // The submit runs on a persist that landed, and a persist that did
        // not land fails in two ways this branch reads apart.
        // A false return is the seat. This session has just given the
        // persona up, on a raised epoch or a lost commons claim, and
        // submitting then would put a fleet reading in front of a session
        // that no longer holds the seat, the reading it was composed
        // against being nowhere. A false return is also a session that
        // replaced its state under the write: the rollback did not run,
        // and nothing is submitted for a state the reading's line was not
        // pushed on. The fleet reading, held in session memory, then stays
        // advanced, so no report goes out for that change until the keys
        // move again. The rollback goes with the call rather
        // than after it, because the lost-claim path writes the state as it
        // gives the persona up and the owner check refuses every write
        // after that, so a rollback assigned below the call would rest in
        // memory while the advanced value rested on disk.
        // A throw is the store. It is a file inside a persona's own working
        // directory, and the live roster gives one directory to more than
        // one persona, so a watched persona that leaves it unparseable
        // makes every persist of every tick throw. A report gated on that
        // write is a report held back about every persona of the fleet for
        // as long as one persona chooses to hold it, which is the silence
        // this whole block exists to refuse. The reading itself needs no
        // file, being this session's own memory, so what the throw costs is
        // the audit line and nothing else: the report goes out carrying a
        // line that names the refusal, the reading stays advanced so the
        // next tick does not compose these same lines again, and the
        // decision line waits in memory for a store that parses.
        // Submitting there does not race the seat. A parse that refuses
        // fires before persist's own yield check, and the same parse
        // refuses any successor's claim write, so no other session took the
        // seat through a store that does not parse; a write that fails
        // comes after a yield check that passed.
        // The line naming the refused write, held here because its own text
        // says the report went out. Where the submit below then fails, that
        // sentence is untrue and the line goes back out of the store beside
        // the one saying the change was reported, rather than standing there
        // asserting a submission this tick did not make.
        let storeRefusedDecision: AgentState["decisions"][number] | null = null;
        try {
          if (!await ctx.persistOrRollBack(() => {
            sess.fleetHealth = previousMap;
            sess.fleetFirstReadingDone = previousFirstReadingDone;
            dropDecision(changeDecision);
          })) return;
        } catch (err) {
          // persistOrRollBack ran the rollback on its way out, which is
          // what a caller that does not submit needs. This branch does
          // submit, so the reading goes forward again and the line saying
          // the change was reported goes back with it, to be written by the
          // first persist that finds a store it can parse.
          sess.fleetHealth = current;
          if (report.problem === undefined) sess.fleetFirstReadingDone = true;
          if (!sess.state.decisions.includes(changeDecision)) sess.state.decisions.push(changeDecision);
          // What the line waits on, said without promising it lands. The
          // repair is a store that parses again, and it is the only thing
          // named here: a session carrying the built-in default rather
          // than the persona's own state comes to hold that state only
          // through a worker calling agentic_identity, which no background
          // path does, so naming it beside the repair would name a wait
          // that may never end. What the line does after the repair depends
          // on what the file then says, and no sentence here tells an
          // operator it will arrive.
          storeRefusedDecision = {
            timestamp: Date.now(),
            loop: "monitor",
            action: "fleet_store_write_failed",
            detail: headPoints(`the store refused the write that carries this tick's fleet line, so the report went out and both lines wait for a store that parses: ${safeErrorText(err)}`, 400),
          };
          sess.state.decisions.push(storeRefusedDecision);
          // The line the prompt carries, composed the way the roster read's
          // own failure is. A failed write's message is built out of the
          // store path and, for a parse, out of the bytes the parser
          // stopped on, so it carries store text whoever wrote the store:
          // it rides a carried line of its own, and the composed line above
          // it holds the plugin's own sentence alone.
          notes.push(ctx.fleetStoreRefusedNote(err));
          // Swallowed rather than rethrown. The clock timer takes a callback
          // it does not await, so an exception out of this tick reaches no
          // caller at all and becomes an unhandled rejection whose
          // consequence is the host process's to decide. The store read in
          // the heartbeat tick swallows this same failure for the same
          // reason. The tick carries on from here and the next one runs.
          try { ctx.log(`Agentic: the persona store refused a write during the fleet read; the [FLEET] report goes out and its decision line waits for a store that parses`); } catch { /* non-fatal */ }
        }
        const fleetOutcome = await ctx.submitFleet(changed, notes, movedKeys, fleetNow);
        if (!fleetOutcome.ok) {
          // No turn is coming, so nothing in that prompt was reported. The
          // reading goes back to the one it replaced, which is what makes
          // the next tick report the same lines again instead of waiting for
          // every one of those keys to move a second time. The line saying
          // the change was reported goes with it, the decision below being
          // what this tick actually did. The first-reading flag goes back
          // with it, the two being one reading.
          sess.fleetHealth = previousMap;
          sess.fleetFirstReadingDone = previousFirstReadingDone;
          dropDecision(changeDecision);
          // And the line naming the refused write, whose own text says the
          // report went out. Left standing it would put "the report went
          // out" and "the prompt failed" in one store.
          if (storeRefusedDecision !== null) dropDecision(storeRefusedDecision);
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "fleet_prompt_failed",
            detail: headPoints(`the [FLEET] prompt was ${fleetOutcome.how}, so the reading is back at the one before it: ${fleetOutcome.reason}`, 200),
          });
          // Attempted rather than depended on: a store that refuses the
          // write is one of the things this tick reaches this line for, and
          // the rolled-back reading is session memory and stands whatever
          // the file does. The line waits in memory for a store that parses.
          try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
        } else {
          // A prompt carrying the start-up store line went out, so the line
          // is done. It is cleared here rather than where it was composed
          // into the notes, because every path that does not submit leaves
          // it for the next tick to carry. The reconciliation block's line
          // rides the same prompt and is done on the same terms.
          ctx.setStartStoreProblem(null);
          ctx.setReconcileStoreProblem(null);
        }
      }
    } finally {
      // Released here rather than at the foot of the block, so a throw
      // out of any of the reads above leaves the flag clear and the next
      // tick reads the fleet. Wedged shut, it would stop the fleet being
      // watched for the life of the session behind a process the keeper
      // reads as healthy, which is the silence this block exists to refuse.
      ctx.setFleetBlockInFlight(false);
    }
  }

  // Section 6: the kit Coordinator seat's reconciliation pass, on that
  // seat's own four-hour cadence and never more often. The first tick of
  // the first session starts the cadence rather than firing it, because
  // the seat is taken and its tree read at priming; the prompt is for the
  // pass that follows. The stamp is persisted at that first tick, so a
  // steward relaunched more often than the cadence still reconciles rather
  // than restarting the wait every launch. It is written before the submit,
  // for the reason the reading above is.
  if (sess.persona === coordinatorPersona) {
    const reconcileNow = Date.now();
    const lastReconcileAt = sess.state.lastReconcileAt;
    if (lastReconcileAt === undefined) {
      sess.state.lastReconcileAt = reconcileNow;
      // Attempted rather than depended on, as at the submit below. A
      // throw from here ends the tick where it stands, so the inbox drain
      // and the actuator would be skipped for as long as a watched
      // persona chooses to hold the store unparseable. The stamp stands in
      // memory and holds the cadence for as long as this session runs,
      // which is what a refused write costs: one extra pass after a
      // relaunch inside the cadence.
      try { await ctx.persist(); } catch { /* the store refused; the stamp stands in memory */ }
    } else if (reconcileNow - lastReconcileAt >= reconcileEveryMs) {
      // The open-turn reading is taken again here rather than trusted from
      // the top of the tick. The fleet block above submits, and a submit
      // resolves only as the turn it opens starts, so a turn can
      // have opened underneath it by the time this line runs. A prompt
      // submitted into that turn wakes nothing: it is queued and arrives
      // as part of the next turn's prompt, beside the [FLEET] line that
      // opened the turn it was queued behind. The stamp is left where it
      // is, so the next tick with no turn open asks again.
      if (turnIsOpen()) {
        // The stamp is not written, so this costs the pass nothing: the
        // next tick with no turn open finds the cadence still satisfied
        // and asks then. The tick carries on from here rather than
        // returning, because everything below this block is a worker's own
        // bookkeeping and has nothing to do with the seat.
        sess.state.decisions.push({
          timestamp: reconcileNow,
          loop: "monitor",
          action: "reconcile_skipped_turn_in_flight",
          detail: "the reconciliation pass is due and a turn is in flight, so the cadence stamp stands and the next quiet tick asks for it",
        });
        // Attempted rather than depended on, for the reason the write
        // above is: the tick has the inbox drain and the actuator still
        // to run, and the stamp this branch leaves alone is unaffected by
        // what the file does.
        try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
      } else if (ctx.promptsHeld()) {
        // Where the plugin holds its prompts the stamp stands, with no
        // line written, so the first tick past the hold asks for the pass.
      } else {
        sess.state.lastReconcileAt = reconcileNow;
        // The line naming the submission, taken back out with the stamp
        // wherever the prompt does not go out, as at the fleet submit
        // above. A stamp back at its previous value beside a decision
        // saying the pass was asked for is a store that contradicts
        // itself about the one thing this branch does.
        const reconcileDecision = {
          timestamp: reconcileNow,
          loop: "monitor" as const,
          action: "reconcile_due",
          detail: `submitted the [RECONCILE] prompt on the ${reconcileEveryMs}ms cadence`,
        };
        sess.state.decisions.push(reconcileDecision);
        // As at the fleet submit above, and read apart the same way.
        // A persist that returned false is a session that has just given
        // the persona up, and the seat is no longer this session's to
        // reconcile, or one that replaced its state under the write, where
        // the rollback did not run and no pass is asked for on a state
        // this stamp was not set on. The stamp rolls back with the call
        // on a yield for the reason
        // the reading above does: the lost-claim path writes this state,
        // so a stamp left advanced would rest on disk with no [RECONCILE]
        // submitted, and the successor would find the cadence freshly
        // satisfied and skip the pass for a whole four hours behind a
        // decision line saying it was asked for.
        // A persist that threw is the store, which a watched persona can
        // hold unparseable for as long as it likes. An unreconciled seat
        // for that whole time is the worse of the two outcomes, so the
        // pass is asked for and the stamp stays advanced in memory. What
        // that costs is one extra pass after a relaunch inside the
        // cadence, the stamp being off disk, against a prompt pile this
        // session cannot make: the in-memory stamp holds the cadence for
        // as long as the session runs.
        // Held for the reason the fleet block's own is: its text says the
        // pass was asked for, so it goes back out of the store wherever
        // the submit below does not make that true.
        let reconcileStoreRefusedDecision: AgentState["decisions"][number] | null = null;
        try {
          if (!await ctx.persistOrRollBack(() => {
            sess.state.lastReconcileAt = lastReconcileAt;
            dropDecision(reconcileDecision);
          })) return;
        } catch (err) {
          // The rollback ran on the way out, and this branch submits, so
          // the stamp goes forward again and the line naming the
          // submission goes back with it for the first persist that finds
          // a store it can parse.
          sess.state.lastReconcileAt = reconcileNow;
          if (!sess.state.decisions.includes(reconcileDecision)) sess.state.decisions.push(reconcileDecision);
          reconcileStoreRefusedDecision = {
            timestamp: Date.now(),
            loop: "monitor",
            action: "reconcile_store_write_failed",
            detail: headPoints(`the store refused the write that carries the cadence stamp, so the pass was asked for and the stamp stands in memory alone: ${safeErrorText(err)}`, 400),
          };
          sess.state.decisions.push(reconcileStoreRefusedDecision);
          // The line the operator reads, composed the way the fleet
          // block's own refused write is and carried on the next [FLEET]
          // prompt. Without it this failure reaches them nowhere: the
          // [RECONCILE] text is fixed and says nothing about the store,
          // and the decision line above is held by the file that refused
          // it. A failed write's message is built out of the store path
          // and, for a parse, out of the bytes the parser stopped on, so
          // it carries store text whoever wrote the store and rides a
          // carried line of its own.
          // It is composed only where a roster is configured, which is the
          // one condition the fleet block takes past this block's own. The
          // [FLEET] prompt is the only thing that carries this line, and
          // that prompt is composed nowhere without a roster, so a line
          // composed here on a rosterless steward would stand uncarried
          // and uncleared for the life of the session and reach the
          // operator at no point. Where there is no roster the log line
          // below is the whole of what this failure leaves.
          if (fleetRoster !== "") {
            ctx.noteReconcileStoreRefused(err);
          }
          // Swallowed for the reason the fleet submit above swallows: the
          // timer does not await this callback, so an exception reaches no
          // caller and the tick would end in an unhandled rejection.
          try { ctx.log(`Agentic: the persona store refused the write carrying the reconciliation cadence stamp; the [RECONCILE] prompt goes out and the stamp stands in memory`); } catch { /* non-fatal */ }
        }
        const reconcileOutcome = await ctx.submitReconcile();
        if (!reconcileOutcome.ok) {
          // No turn is coming, so the pass was never asked for. The stamp
          // goes back, and the next tick asks again rather than leaving
          // the seat unreconciled for a whole further cadence. The line
          // naming the submission goes with it.
          sess.state.lastReconcileAt = lastReconcileAt;
          dropDecision(reconcileDecision);
          // And the line naming the refused write, whose own text says the
          // pass was asked for. The operator's copy of it goes with the
          // decision line, for the same reason: it would otherwise reach
          // the next prompt saying a pass was asked for that this tick
          // never asked for.
          // Both go back on one condition, which is that this tick is the
          // tick that composed them. The operator's copy waits for the
          // next [FLEET] rather than for a store that parses, so a copy
          // standing here can be one an earlier tick composed and no
          // prompt has carried yet. Cleared unconditionally, that one is a
          // refused write this tick had nothing to do with, thrown away
          // where the decision line naming it is held by the store that
          // refused it and the [RECONCILE] text says nothing about a
          // store: it would reach the operator at no point at all.
          if (reconcileStoreRefusedDecision !== null) {
            dropDecision(reconcileStoreRefusedDecision);
            ctx.setReconcileStoreProblem(null);
          }
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "reconcile_prompt_failed",
            detail: headPoints(`the [RECONCILE] prompt was ${reconcileOutcome.how}, so the cadence stamp is back at its previous value: ${reconcileOutcome.reason}`, 200),
          });
          // Attempted rather than depended on, as at the fleet submit
          // above: the store may be the thing that failed, and the
          // rolled-back stamp stands in memory whatever the file does.
          try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
        }
      }
    }
  }

  // The daily trunk gate: one [TRUNK GATE] turn a local date, at or past
  // trunkGateHour, for a session with that option set. It sits here, above
  // the scheduled routines' block and the inbox drain and ahead of the
  // planning gate and the idle branch,
  // so it runs on every tick with no turn open, a day the persona has work
  // included. The coordinator persona and the default persona are skipped,
  // as the idle proposal skips them. trunkGateDecision reads the local date
  // and hour, since the hour is the operator's quiet hour on this box. The
  // date is stamped and persisted before the submit, for the idle proposal's
  // reason: the submit resolves only as the turn it opens starts, so a
  // stamp written after it would leave every tick in between queueing
  // another copy, and a relaunch while it waits would ask again. A submit
  // that fails has still spent the day, which the trunk_gate_failed record
  // makes visible. A day whose session moved to another state before the
  // submit resolved leaves its stamp, where its write landed, and no row: the
  // block holds the state
  // object it stamped and writes nothing after the submit on any other. A
  // persist that throws is attempted rather than depended
  // on, as the reconciliation block's is, so a store held unparseable does
  // not skip the routine block, the inbox drain and the actuator below; the
  // stamp stands in memory.
  if (trunkGateHour !== undefined && sess.persona !== coordinatorPersona && sess.persona !== "default") {
    const trunkGateNow = Date.now();
    const gate = trunkGateDecision(new Date(trunkGateNow), trunkGateHour, sess.state.trunkGateDate, turnIsOpen());
    if (gate.act === "stamp") {
      sess.state.trunkGateDate = gate.date;
      sess.state.updatedAt = trunkGateNow;
      try { await ctx.persist(); } catch { /* the store refused; the stamp stands in memory */ }
    }
    // Where the plugin holds its prompts the day stays unspent, so the
    // first tick past the hold gates it.
    if (gate.act === "fire" && !ctx.promptsHeld()) {
      const gateState = sess.state;
      const trunkGateDate = sess.state.trunkGateDate;
      sess.state.trunkGateDate = gate.date;
      sess.state.updatedAt = trunkGateNow;
      // A persist that returned false is a session that has just given the
      // persona up, and the commons yield writes this state on its way out.
      // The stamp rolls back with the call, so the successor finds the day
      // unspent and gates it, and no turn goes to a session that no longer
      // holds the persona. A false return is also a session that replaced
      // its state under the write: the rollback did not run, and nothing is
      // submitted. A switch while a submitted turn waits in the engine's
      // queue still delivers it under the new persona. A persist that threw ran
      // the rollback too, and this branch submits, so the stamp goes forward
      // again in memory.
      try {
        if (!await ctx.persistOrRollBack(() => {
          sess.state.trunkGateDate = trunkGateDate;
        })) return;
      } catch {
        sess.state.trunkGateDate = gate.date;
      }
      const trunkGateOutcome = await ctx.submitTrunkGate();
      // The engine's contract lets the submit resolve once its turn starts or
      // is queued, and a turn before that can replace the session's state. The day is spent, and
      // its stamp is on disk where the write above landed. Its row is not
      // written on a state this block did not stamp.
      if (sess.state !== gateState) return;
      sess.state.decisions.push(trunkGateOutcome.ok
        ? {
          timestamp: trunkGateNow,
          loop: "monitor",
          action: "trunk_gate_asked",
          detail: `[TRUNK GATE] turn submitted for ${gate.date} at or past hour ${trunkGateHour}`,
        }
        : {
          timestamp: trunkGateNow,
          loop: "monitor",
          action: "trunk_gate_failed",
          detail: headPoints(`submit ${trunkGateOutcome.how}, ${gate.date} already spent: ${trunkGateOutcome.reason}`, 200),
        });
      sess.state.updatedAt = Date.now();
      try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
    }
  }

  // The scheduled routines: at most one [ROUTINE] turn a tick, for the first
  // routine in the persona's table the due rule reads as due. The block runs
  // for any persona whose table holds a routine, the coordinator persona and
  // the default persona included, an empty table being the off switch. It
  // sits here, below the trunk gate and above the inbox drain, which returns
  // once it delivers a record and so would starve a block below it under a
  // steady inbox. The clock is read once. A routine whose anchor is later
  // than the clock has that anchor set to now and fires nothing, and one
  // persist attempt carries every such stamp, tolerated where it fails as the
  // trunk gate's stamp is. The candidate is read from the table after that
  // write, since the session can replace its state under an await. The
  // stamp's write and the submit are two more such awaits, and the block
  // answers for both: the write returns false on a replaced state, and the
  // block holds the state object it stamped across the submit. A turn
  // open when the candidate is read leaves the routine due for a later tick.
  // The fire follows the trunk gate's order for the trunk
  // gate's reason: the last fire is stamped and persisted before the submit,
  // which resolves only as the turn it opens starts, so a stamp
  // written after it would leave every tick in between queueing another
  // copy. A submit that fails has still spent the fire, which the
  // routine_failed record makes visible. A fire whose session moved to
  // another state before the submit resolved leaves its stamp, where its
  // write landed, and no row. A
  // tick with nothing to stamp and nothing to fire writes nothing.
  if (sess.state.routines.length > 0) {
    const routineNow = Date.now();
    let restamped = false;
    for (const routine of sess.state.routines) {
      if (routineDue(routineNow, routine) !== "restamp") continue;
      if (routine.lastFiredAt === undefined) routine.addedAt = routineNow;
      else routine.lastFiredAt = routineNow;
      restamped = true;
    }
    if (restamped) {
      sess.state.updatedAt = routineNow;
      try { await ctx.persist(); } catch { /* the store refused; the stamps stand in memory */ }
    }
    const dueRoutine = sess.state.routines.find((routine) => routineDue(routineNow, routine) === "fire");
    // Where the plugin holds its prompts the routine stays due.
    if (dueRoutine !== undefined && !turnIsOpen() && !ctx.promptsHeld()) {
      const routineState = sess.state;
      const lastFiredAt = dueRoutine.lastFiredAt;
      dueRoutine.lastFiredAt = routineNow;
      sess.state.updatedAt = routineNow;
      // A persist that returned false is a session that has just given the
      // persona up, and the commons yield writes this state on its way out.
      // The stamp rolls back with the call, so the successor finds the
      // routine still due and fires it, and no turn goes to a session that no
      // longer holds the persona. A false return is also a session that
      // replaced its state under the write: the rollback did not run, and
      // nothing is submitted. A switch while a submitted note waits in the
      // engine's queue still delivers it under the new persona. A
      // persist that threw ran the rollback too, and this branch submits, so
      // the stamp goes forward again in memory.
      try {
        if (!await ctx.persistOrRollBack(() => {
          if (lastFiredAt === undefined) delete dueRoutine.lastFiredAt;
          else dueRoutine.lastFiredAt = lastFiredAt;
        })) return;
      } catch {
        dueRoutine.lastFiredAt = routineNow;
      }
      const routineOutcome = await ctx.submitRoutine(dueRoutine.id, dueRoutine.text);
      // As at the trunk gate's submit above: the fire is spent, and its stamp
      // is on disk where the write above landed. Its row is not written on a
      // state this block did not stamp.
      if (sess.state !== routineState) return;
      sess.state.decisions.push(routineOutcome.ok
        ? {
          timestamp: routineNow,
          loop: "monitor",
          action: "routine_fired",
          detail: `[ROUTINE] turn submitted for ${dueRoutine.id}, ${scheduleWords(dueRoutine.schedule)}`,
        }
        : {
          timestamp: routineNow,
          loop: "monitor",
          action: "routine_failed",
          detail: headPoints(`submit ${routineOutcome.how} for ${dueRoutine.id}, the fire is spent: ${routineOutcome.reason}`, 200),
        });
      sess.state.updatedAt = Date.now();
      try { await ctx.persist(); } catch { /* the store refused; the line above waits for one that parses */ }
    }
  }

  // D3: drain operator inbox, one record per call. drainInboxIdle above
  // owns the block and never waits on a drain in flight; a turn's
  // completion runs drainInbox, which does.
  if (await drainInboxIdle(ctx)) return;

  // The records a gone session of this persona sent and nobody took. The step
  // sits below the drain, so a waiting record is delivered first.
  if (await sentRecordsStep(ctx)) return;

  // D4: increment tick index for backoff and cost_summary cadence.
  sess.controllerTickCount = (sess.controllerTickCount ?? 0) + 1;
  const tickIndex = sess.controllerTickCount;

  // D1: emit cost_summary on cadence (AJ2: at top of tick, independent of idle gate).
  const costSummaryEveryNTicks = typeof cfg.costSummaryEveryNTicks === "number" ? (cfg.costSummaryEveryNTicks as number) : 20;
  if (tickIndex % costSummaryEveryNTicks === 0) {
    const cost = sess.state.monitor.cost;
    const totalEstTokens = cost.classify.estTokens + cost.reason.estTokens + cost.selfReview.estTokens + cost.planner.estTokens;
    const totalCalls = cost.classify.count + cost.reason.count + cost.selfReview.count + cost.planner.count + cost.nudge.count;
    // The store calls served on a retry and the store calls that failed
    // since the last summary, zeroed as they are read.
    const { retried: storeRetried, failed: storeFailed } = ctx.storeRetry;
    ctx.storeRetry.retried = 0;
    ctx.storeRetry.failed = 0;
    // The liveness file writes that rejected since the last summary, zeroed
    // as read.
    const livenessFileFailed = ctx.livenessFile.failed;
    ctx.livenessFile.failed = 0;
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "cost_summary",
      detail: `classify:${cost.classify.count} reason:${cost.reason.count} selfReview:${cost.selfReview.count} planner:${cost.planner.count} nudge:${cost.nudge.count} estTokens:${totalEstTokens} totalCalls:${totalCalls} storeRetried:${storeRetried} storeFailed:${storeFailed} livenessFileFailed:${livenessFileFailed}`,
    });
    await ctx.persist();

    // AT5: Sweep expired operator records on the summary cadence (owner only).
    // The sweep appends each inbox and reply record to the channel log
    // before deleting it and throws on a refused append with every record
    // still in the store, so a refusal reads as its own decision rather
    // than as a quiet count of zero, the same split the window roll below
    // makes. The sweep and the roll each hand the body files of the records
    // they deleted to bin/remove-record-bodies.mjs, whose failed run is its
    // own decision.
    if (sess.isOwner) {
      // A set operatorRecordTtlMs is the keep time for every record; with
      // none set, closed records their sender has read or been sent take the
      // shorter keep time, and open records, unread closed ones
      // (awaitsSenderRead) and floors the longer one.
      const setTtlMs = typeof cfg.operatorRecordTtlMs === "number" ? (cfg.operatorRecordTtlMs as number) : undefined;
      try {
        const swept = await sweepExpiredRecords(
          ctx.commonsStore(),
          ctx.liveness(),
          sess.persona,
          async (lines) => { await ctx.appendToChannelLog(lines); },
          setTtlMs ?? CLOSED_RECORD_TTL_MS,
          setTtlMs ?? OPEN_RECORD_TTL_MS,
          { host: ctx.host(), removeBodyFiles: bodyRemoverFor(ctx, "sweep") },
        );
        if (swept > 0) {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "worker",
            action: "sweep_expired_records",
            detail: `swept ${swept} expired operator records (persona: ${sess.persona})`,
          });
        }
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "worker",
          action: "sweep_expired_records_failed",
          detail: err instanceof SweepDeleteError
            ? `sweep partly applied, every record logged, ${err.removed} of ${err.total} removed (persona: ${sess.persona}): ${err.message}`
            : `sweep refused, records left in store (persona: ${sess.persona}): ${err instanceof Error ? err.message : String(err)}`,
        });
      }

      // The body files of this persona that no record in the store has
      // named for BODY_ORPHAN_MS by the tick's clock, Date.now() as the
      // sweep above reads it, at most BODY_REMOVE_MAX_NAMES per sweep, go to
      // the same script (hooks/record-bodies.ts orphanBodyFiles). A folder
      // that does not exist, or a record value that does not read as an
      // object, removes nothing this sweep. No undo: the decision line
      // gives the count removed.
      const orphans = await orphanBodyFiles(ctx.host(), ctx.commonsStore(), sess.persona, Date.now());
      if (orphans !== null && orphans.names.length > 0) {
        const removed = await runBodyRemoval(ctx, "orphan removal", orphans.folder, orphans.names);
        if (removed !== null && removed > 0) {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "worker",
            action: "record_bodies_orphans_removed",
            detail: `removed ${removed} body files no record named for 30 days (persona: ${sess.persona})`,
          });
        }
      }

      // The liveness files of sessions the store holds no commons key for,
      // last written more than LIVENESS_ORPHAN_MS before the tick's clock,
      // at most BODY_REMOVE_MAX_NAMES per sweep in the listing's order, go
      // to bin/remove-liveness-files.mjs (hooks/commons.ts
      // orphanLivenessFiles, the route hooks/record-bodies.ts
      // handOverBodyFiles gives body files). The rest wait for a later sweep.
      // The folder is one per account, so any owner's sweep covers it whole.
      // A folder that does not exist removes nothing. No undo, and none
      // needed: a live session writes its file again at its next stamp. The
      // decision line gives the count removed.
      const livenessOrphans = await orphanLivenessFiles(ctx.host(), ctx.commonsStore(), Date.now());
      if (livenessOrphans !== null && livenessOrphans.names.length > 0) {
        let removed = 0;
        await handOverBodyFiles(async (names) => { removed += await runLivenessRemoval(ctx, livenessOrphans.folder, names); }, headItems(livenessOrphans.names, BODY_REMOVE_MAX_NAMES));
        if (removed > 0) {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "worker",
            action: "liveness_files_removed",
            detail: `removed ${removed} liveness files of sessions gone for a day (persona: ${sess.persona})`,
          });
        }
      }

      // The moved fields this session's writes kept inline in a store that
      // had turned over, by cause, since the last summary, zeroed as they
      // are read (hooks/record-bodies.ts). Counts and causes only.
      const fallbacks = takeBodyFallbacks();
      if (fallbacks.name > 0 || fallbacks.home > 0 || fallbacks.write > 0) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "worker",
          action: "record_bodies_fallback",
          detail: `kept record text inline: name ${fallbacks.name}, home ${fallbacks.home}, write ${fallbacks.write} (persona: ${sess.persona})`,
        });
      }
      // Once the turnover wait has passed and the store still has not turned
      // over, how many commons keys lack recordBodies, the reason every
      // writer keeps its text inline. Recorded again only when the count
      // changes. Every count, 0 among them, is noted as the last seen, so a
      // count that falls to 0 and rises again is recorded again; a count of
      // 0 is never recorded. A store read that throws leaves the line to a
      // later summary.
      try {
        const turnoverStore = ctx.commonsStore();
        if (await turnoverWaitPassed(turnoverStore, Date.now())) {
          const lacking = await commonsKeysLackingRecordBodies(turnoverStore);
          if (commonsLackChanged(lacking) && lacking > 0) {
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "worker",
              action: "record_bodies_commons_lack",
              detail: `commons keys lacking recordBodies: ${lacking}, so record text stays inline (persona: ${sess.persona})`,
            });
          }
        }
      } catch { /* read again at the next summary */ }
      // The commons entries lacking the liveness mark, each an older build's
      // write that keeps every stamp writing the store (hooks/commons.ts
      // livenessTurnedOver), with no wait before the first reading. Recorded
      // again only when the set of lacking keys changes, or after a reload
      // of the plugin, which clears the module's memory of the last set and
      // so records an unchanged set again. Every set, the empty
      // one among them, is noted as the last seen, so a set that empties and
      // returns is recorded again; an empty set is never recorded. The first
      // LIVENESS_LACK_NAMED entries in key order are named (livenessLackName)
      // and the rest counted. A store read that throws leaves the line to a
      // later summary.
      try {
        const livenessLacking = await commonsEntriesLackingLiveness(ctx.commonsStore());
        if (livenessLackChanged(livenessLacking.map((lack) => lack.key)) && livenessLacking.length > 0) {
          const now = Date.now();
          const named = headItems(livenessLacking, LIVENESS_LACK_NAMED).map((lack) => livenessLackName(lack, now)).join("; ");
          const more = livenessLacking.length > LIVENESS_LACK_NAMED ? ` and ${livenessLacking.length - LIVENESS_LACK_NAMED} more` : "";
          sess.state.decisions.push({
            timestamp: now,
            loop: "worker",
            action: "liveness_commons_lack",
            detail: `commons entries lacking the liveness mark: ${livenessLacking.length}, so every stamp writes the store: ${named}${more} (persona: ${sess.persona})`,
          });
        }
      } catch { /* read again at the next summary */ }

      // Item 5 (Bounded store): the shared store keeps only a short
      // window of recent inbox/reply records - overflow rolls to the
      // append-only channel log instead of staying in the one JSON
      // file forever. Open asks are untouched (a different function,
      // a different lifecycle).
      const channelWindowSize = typeof cfg.channelRecordWindow === "number" ? (cfg.channelRecordWindow as number) : 50;
      // Round 50 point 3: enforceChannelWindow now throws instead of
      // swallowing a failed append, so "nothing to roll" (0, no error)
      // and "a roll was refused" (thrown, records still in the store)
      // read as two different decisions - the next gate can tell them
      // apart instead of seeing the store quietly stop shrinking.
      try {
        let rolledTo = "";
        const rolled = await enforceChannelWindow(
          ctx.commonsStore(),
          sess.persona,
          channelWindowSize,
          async (lines) => { rolledTo = await ctx.appendToChannelLog(lines); },
          { host: ctx.host(), removeBodyFiles: bodyRemoverFor(ctx, "window roll") },
        );
        if (rolled > 0) {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "worker",
            action: "channel_window_rolled",
            detail: `rolled ${rolled} closed inbox/reply records to ${rolledTo} (persona: ${sess.persona})`,
          });
        }
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "worker",
          action: "channel_window_roll_failed",
          detail: `roll refused, records left in store (persona: ${sess.persona}): ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }
  }
  // The refused session is reported here, ahead of every branch that can end
  // the tick for want of an entry to work on.
  await tellRefusedSession(ctx);
  // 2a. C3: error streak branch (before the idle gate; H1: move out of the classify path).
  // F6: with an active node, route through the ask-operator path (paused, not blocked).
  // Re-fire rule: only when a new error occurred after handledAt.
  const envErrors = sess.state.monitor.env.errors;
  if (envErrors.consecutiveErrorTurns >= 3 && (!envErrors.handledAt || (envErrors.lastErrorAt && envErrors.lastErrorAt > envErrors.handledAt))) {
    const streakTs = Date.now();
    const streakHead = `Error streak ${envErrors.consecutiveErrorTurns} turns`;
    envErrors.handledAt = streakTs;
    // Look up the active node; with none to pause, there is nothing for
    // an ask to resume, so the streak is logged and nothing more. With no
    // ask open, step 4 below still activates pending work on this tick.
    const activeForStreak = sess.state.goals.find((n) => n.status === "active");
    if (!activeForStreak) {
      sess.state.decisions.push({
        timestamp: streakTs,
        loop: "monitor",
        action: "error_streak",
        detail: `no-active-node: ${streakHead}; no leaf to pause, no ask opened`,
      });
      sess.state.updatedAt = streakTs;
      await ctx.persist();
    } else if (ownAskStands(sess.state, "error-streak", activeForStreak.id)) {
      // The streak's own question still holds this leaf, so the
      // operator already has it. A second one would add nothing, and
      // pausing the leaf with no ask of its own would leave nothing to
      // resume it, so the streak is logged and the leaf keeps running.
      const openStreakAsk = openAskBy(sess.state, "error-streak", activeForStreak.id);
      sess.state.decisions.push({
        timestamp: streakTs,
        loop: "monitor",
        action: "error_streak",
        detail: `${activeForStreak.id}: ${streakHead}; ask ${openStreakAsk?.id} already open, no second ask`,
      });
      sess.state.updatedAt = streakTs;
      await ctx.persist();
    } else {
      const nodeId = activeForStreak.id;
      const streakReason = `${streakHead}; escalating`;
      sess.state.decisions.push({
        timestamp: streakTs,
        loop: "monitor",
        action: "error_streak",
        detail: `${nodeId}: ${streakReason}`,
      });
      // D5: open the blocking entry and its ask record. A streak ask of
      // this leaf whose hold was lifted is withdrawn first, so the fresh
      // one replaces it rather than standing beside it.
      await ctx.withdrawLiftedAskBy(sess.state, sess.persona, "error-streak", nodeId, streakTs);
      const opened = await ctx.openLedgerAsk(sess.state, sess.persona, sess.mySessionId, nodeId, ASK_TITLE_ERROR_STREAK, streakReason, "", "error-streak", true, streakTs);
      if (typeof opened === "string") {
        sess.state.decisions.push({
          timestamp: streakTs,
          loop: "monitor",
          action: "ask_cap_refused",
          detail: `${nodeId}: error-streak ask refused: ${opened === "cap" ? `the blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : opened}`,
        });
      } else {
        sess.state.decisions.push({
          timestamp: streakTs,
          loop: "monitor",
          action: "ask_opened",
          detail: `${nodeId}: error-streak: ${streakReason} (ask ${opened.id})`,
        });
        try { ctx.toast(`Agentic: ${streakReason}`); } catch { /* non-fatal */ }
      }
      // The open ask is the hold: the leaf stays active with no reason
      // written on it, and the idle branch reads the ask through holdOf.
      sess.state.updatedAt = streakTs;
      await ctx.persist();
    }
  }

  // 2a2. Self-review (S9: single execution site in the tick handler).
  // The open-turn reading is taken again here rather than trusted from the
  // top of the tick. The blocks above await store reads and submits, so a
  // turn can have opened underneath them by the time this line runs, and
  // an agentic_say in that turn writes to the coordinator persona's inbox
  // under this session's id. sendPluginRecord and the agentic_say handler
  // each read the highest sequence and then write under the same writer
  // id, so the two could take one sequence number and one would overwrite
  // the other's record. Skipping leaves the settle step, the routing and
  // the review to the next quiet tick, which costs one tick and loses
  // nothing. Where the plugin holds its prompts the review waits the same
  // way, since its findings end in a [KAIZEN] submit.
  if (sess.state.monitor.selfReview && !turnIsOpen() && !ctx.promptsHeld()) {
    const sr = sess.state.monitor.selfReview;
    const now = Date.now();

    // Lines for the [KAIZEN] thread message, which carries only the
    // findings that have no coordinator persona to reach. Each line is
    // made safe by kaizenLine. No line names a node id.
    const announced: string[] = [];
    const announce = (line: string, signal: string): void => {
      announced.push(kaizenLine(`${line} (${signal})`));
    };
    // A finding's text below its [FINDING] line, for an announcement made
    // from a ledger entry.
    const findingBody = (text: string): string => text.split(LINE_TERMINATOR).slice(1).join(" ") || text;

    // Sends one finding to the coordinator persona as a [FINDING] record
    // and enters it in the ledger, or, given `resend`, sends that entry's
    // text again and replaces its writer and seq while keeping its sentAt.
    // A session on the default persona, a write the reach rule refuses,
    // and a store that throws have no road: the finding is logged as
    // finding_unroutable, announced on this persona's own thread, and
    // entered as delivered with an empty writer and a seq of 0, so it is
    // never read back or retried and still starts the cool-off. A resend
    // takes the open-turn reading once more right before its write, as
    // the proposal resend does, and a turn open by then leaves the entry
    // untouched for the next quiet tick. Returns the record id, or null
    // on the unroutable path and on a resend left for a later tick.
    const sendFinding = async (signal: string, text: string, announceLine: string, resend?: SentFinding): Promise<string | null> => {
      let problem: string;
      try {
        if (sess.persona === "default") {
          problem = "the session is on the default persona, which has no road to a coordinator persona";
        } else if (!await mayReachPersona(ctx.commonsStore(), ctx.liveness(), coordinatorPersona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs)) {
          problem = `the reach rule refuses this session's write to '${coordinatorPersona}'`;
        } else {
          // A turn can have opened under the settle step's record read and
          // the reach check, and an agentic_say in it takes the highest
          // sequence under this session's id exactly as the write below does.
          if (resend && turnIsOpen()) return null;
          const sent = await sendPluginRecord(ctx.commonsStore(), coordinatorPersona, sess.mySessionId, text, { host: ctx.host() });
          if (resend) {
            resend.writer = sent.writer;
            resend.seq = sent.seq;
          } else {
            sr.sent.push({ signal, text, sentAt: now, writer: sent.writer, seq: sent.seq, delivered: false });
          }
          sess.state.decisions.push({
            timestamp: now,
            loop: "monitor",
            action: "finding_sent",
            detail: `${signal}: record ${sent.id} to '${coordinatorPersona}'${resend ? " (sent again, the earlier record was skipped)" : ""}`,
          });
          return sent.id;
        }
      } catch (err) {
        problem = `the write to '${coordinatorPersona}' failed: ${err instanceof Error ? err.message : String(err)}`;
      }
      if (resend) {
        resend.writer = "";
        resend.seq = 0;
        resend.delivered = true;
      } else {
        sr.sent.push({ signal, text, sentAt: now, writer: "", seq: 0, delivered: true });
      }
      sess.state.decisions.push({
        timestamp: now,
        loop: "monitor",
        action: "finding_unroutable",
        detail: `${signal}: ${problem}; announced on this persona's own thread`,
      });
      announce(announceLine, signal);
      return null;
    };

    // The settle step, on every tick that reaches this block and not only
    // on one where a review is due: a persona with little to do takes few
    // turns, and a lost record would otherwise go unnoticed for days. Each
    // entry not yet delivered is read back. A record that reads delivered,
    // answered or resolved settles the entry, and so does an absent one,
    // since a pending record is never swept and an absent record has
    // therefore already left pending. A record that was skipped and then
    // swept before this tick also reads absent and is not sent again,
    // which the plan accepts: it needs the finder down for longer than the
    // record survives. A skipped record is sent again. A
    // record still pending FINDING_UNROUTABLE_AFTER_MS after the send has
    // no coordinator persona to take it: the finding is announced here and
    // the record is left in the store.
    const ledgerBefore = JSON.stringify(sr.sent);
    for (const entry of sr.sent) {
      if (entry.delivered) continue;
      const rec = await readInboxRecord(ctx.commonsStore(), coordinatorPersona, entry.writer, entry.seq);
      if (rec === null || rec.status === "delivered" || rec.status === "answered" || rec.status === "resolved") {
        entry.delivered = true;
      } else if (rec.status === "skipped") {
        await sendFinding(entry.signal, entry.text, findingBody(entry.text), entry);
      } else if (now - entry.sentAt >= FINDING_UNROUTABLE_AFTER_MS) {
        entry.delivered = true;
        sess.state.decisions.push({
          timestamp: now,
          loop: "monitor",
          action: "finding_unroutable",
          detail: `${entry.signal}: record ${rec.id} to '${coordinatorPersona}' still pending after ${Math.round(FINDING_UNROUTABLE_AFTER_MS / 3_600_000)}h; announced on this persona's own thread, record left in the store`,
        });
        announce(findingBody(entry.text), entry.signal);
      }
    }
    // A delivered entry past the cool-off is dropped to keep the list
    // short, except where it is its signal's latest: the review counts only
    // the events after a signal's latest sentAt, so that entry is kept.
    // The list holds at most one such entry per signal, plus the entries
    // still inside the cool-off. Two entries with one sentAt are ordered
    // by their place in the list, the later one counting as later.
    sr.sent = sr.sent.filter((e, i) => !(e.delivered && now - e.sentAt > FINDING_COOLOFF_MS
      && sr.sent.some((later, j) => later.signal === e.signal
        && (later.sentAt > e.sentAt || (later.sentAt === e.sentAt && j > i)))));

    // A goal node an earlier self-review wrote, still open, is sent as a
    // finding and abandoned, so the signal is in the ledger before the
    // review below reads it and the node never holds the active slot.
    let routedAny = false;
    for (const node of sess.state.goals) {
      if (typeof node.kaizenSignal !== "string") continue;
      if (node.status !== "pending" && node.status !== "active" && node.status !== "paused" && node.status !== "blocked") continue;
      const signal = node.kaizenSignal;
      const wasActive = node.status === "active" || sess.state.activeGoalId === node.id;
      // The node is closed before the send is awaited, so a tick that
      // overlaps this one finds it abandoned and does not route it again.
      node.status = "abandoned";
      node.updatedAt = now;
      if (sess.state.activeGoalId === node.id) sess.state.activeGoalId = null;
      const recordId = await sendFinding(signal, `[FINDING] ${sess.persona} ${signal}\n${node.objective}`, node.objective);
      node.notes = [...(node.notes ?? []), recordId !== null
        ? `Sent to the '${coordinatorPersona}' persona as finding record ${recordId}.`
        : "The finding was announced on this persona's own thread."];
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "kaizen_node_routed",
        detail: `${node.id} -> ${recordId ?? "announced on this persona's own thread"}`,
      });
      if (wasActive) {
        const nextId = activateNext(sess.state);
        ctx.activate(nextId, `${node.id} routed as a finding`);
      }
      routedAny = true;
    }
    if (routedAny || JSON.stringify(sr.sent) !== ledgerBefore) {
      sess.state.updatedAt = now;
      await ctx.persist();
    }

    // S10: reset the hourly cap when the window has expired.
    if (sr.windowStart > 0 && now - sr.windowStart >= 3600000) {
      sr.count = 0;
      sr.windowStart = now;
    }

    const srOpts = { selfReviewStreak, selfReviewEveryTurns: ctx.selfReviewEveryTurns(), selfReviewDebounceTurns, selfReviewMaxPerHour };
    // Reactive check (error streak trigger).
    const reactive = shouldSelfReview(
      { monitor: sess.state.monitor, decisions: sess.state.decisions, memory: sess.state.memory, goals: sess.state.goals, activeGoalId: sess.state.activeGoalId },
      srOpts, now, "reactive",
    );
    // Periodic check (pendingPeriodic or turnsSince >= everyTurns).
    const periodic = shouldSelfReview(
      { monitor: sess.state.monitor, decisions: sess.state.decisions, memory: sess.state.memory, goals: sess.state.goals, activeGoalId: sess.state.activeGoalId },
      srOpts, now, "periodic",
    );

    if (reactive.eligible || periodic.eligible) {
      const trigger = reactive.eligible ? reactive.reason : periodic.reason;
      // Stamp the attempt before the first await. The clock timer does not
      // await the tick, so a tick that overlaps a slow review must read it
      // as spent, and a review that throws is spent exactly as one that
      // succeeds: the debounce and the hourly cap bound both.
      const owedPeriodic = sr.pendingPeriodic;
      sr.count += 1;
      if (sr.windowStart === 0) sr.windowStart = now;
      sr.lastAt = now;
      sr.turnsSince = 0;
      sr.pendingPeriodic = false;
      try {
        // Plan item 8.4: before asking the model for a lesson, read the
        // worker's own record mechanically. A repeated weakness becomes a
        // finding sent to the coordinator persona, and where the loop can
        // answer it by changing its own configuration, that change is
        // applied here as well. When a finding is made the review is spent
        // on it and no model lesson is written: a finding about the
        // worker's own record is exactly the class item 8.2 keeps out of
        // memory. A finding writes no goal node and leaves activeGoalId
        // alone.
        const inboxForReview = sess.isOwner ? await listInboxRecords(ctx.commonsStore(), sess.persona) : [];
        const findings = reviewOwnRecord(
          { decisions: sess.state.decisions, memory: sess.state.memory, inbox: inboxForReview, sent: sr.sent.map((e) => ({ signal: e.signal, sentAt: e.sentAt })), architectPersona: ctx.architectPersona },
          { selfReviewEveryTurns: ctx.selfReviewEveryTurns(), selfReviewDebounceTurns, now },
        );
        for (const f of findings) {
          if (f.configFix) {
            ctx.setSelfReviewEveryTurns(f.configFix.to);
            sess.state.decisions.push({
              timestamp: now,
              loop: "monitor",
              action: "kaizen_config_adjusted",
              detail: `${f.signal} x${f.count}: ${f.configFix.knob} ${f.configFix.from} -> ${f.configFix.to}`,
            });
          }
          const text = `[FINDING] ${sess.persona} ${f.signal} x${f.count}\n${f.configFix ? f.rationale : f.objective}`;
          await sendFinding(f.signal, text, f.rationale);
        }
        if (findings.length > 0) {
          sess.state.decisions.push({
            timestamp: now,
            loop: "monitor",
            action: "self-review",
            detail: `${trigger}: own record -> ${findings.length} finding(s), no lesson`,
          });
          sess.state.updatedAt = now;
          await ctx.persist();
        }
        if (findings.length === 0) {
          const input = buildSelfReviewInput(
            { monitor: sess.state.monitor, decisions: sess.state.decisions, memory: sess.state.memory, goals: sess.state.goals, activeGoalId: sess.state.activeGoalId },
            now,
          );
          const raw = await ctx.completeSelfReview(input.prompt);
          // D1: increment self-review ledger
          sess.state.monitor.cost.selfReview.count += 1;
          sess.state.monitor.cost.selfReview.estTokens += estimateTokens(input.prompt.length, 80);
          const lessonText = completionText(raw);
          if (lessonText === null) {
            // The result carried no text: the catch below writes the
            // site's own error decision naming the shape, and no lesson
            // is written. The attempt is already stamped, so the debounce
            // bounds the retry as it does for any other throw here.
            throw new Error(`review returned no text ${completionShape(raw)}`);
          }
          const lesson = lessonText.trim();
          if (lesson.length > 0 && lesson.toUpperCase() !== "NONE") {
            // Item 8.2: a memory entry comes from a proof passing or an
            // operator correction, never from the classifier scoring its
            // own confusion. Refuse the latter before the dedupe check.
            // A lesson about when an entry was closed is refused first: the
            // runbook owns that rule and the review never reads it.
            if (isClosureTimingLesson(lesson)) {
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "memory",
                action: "memory_lesson_refused",
                detail: `closure-timing lesson refused: ${headPoints(lesson, 80)}`,
              });
            } else if (isSelfScoringLesson(lesson)) {
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "memory",
                action: "memory_lesson_refused",
                detail: `self-scoring lesson refused: ${headPoints(lesson, 80)}`,
              });
            } else if (!dedupeSelfReview(sess.state.memory, lesson)) {
              const entryId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
              sess.state.memory.push({
                id: entryId,
                kind: "lesson",
                text: lesson,
                confidence: 0.5,
                source: "self-review",
                createdAt: Date.now(),
                lastAccessed: Date.now(),
                accessCount: 0,
                pinned: false,
                provenance: {
                  decisionTimestamps: input.decisionTimestamps,
                  windowRange: input.decisionTimestamps.length > 0
                    ? [input.decisionTimestamps[0], input.decisionTimestamps[input.decisionTimestamps.length - 1]]
                    : undefined,
                  streak: input.streak,
                  trigger: trigger,
                },
              });
              // Evict old self-review lessons (S8: keep max 5, never touch pinned).
              evictSelfReview(sess.state.memory, 5);
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "monitor",
                action: "self-review",
                detail: `${trigger}: ${headPoints(lesson, 80)}`,
              });
            } else {
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "monitor",
                action: "self-review",
                detail: `${trigger}: dupe, skipped`,
              });
            }
          } else {
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "monitor",
              action: "self-review",
              detail: `${trigger}: NONE`,
            });
          }
        }
      } catch (err) {
        // Self-review failed; non-fatal. The attempt is already stamped, so
        // the debounce and the hourly cap bound the retry. The decision
        // names the error on one line, so the next failure says what threw.
        let message = "";
        try {
          message = safeErrorText(err);
        } catch {
          // A thrown value whose conversion itself throws.
        }
        if (message === "" && err instanceof Error) {
          try {
            message = bracketSafeText(String(err.name));
          } catch {
            // An Error whose name itself throws.
          }
        }
        const foldedMessage = headPoints(message.split(LINE_TERMINATOR).join(" "), 200) || "unprintable error";
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "self-review",
          detail: `${trigger}: error: ${foldedMessage}`,
        });
        // A failed attempt did not serve the goal_done review it was owed,
        // so that request stays set and is retried once the debounce
        // admits it. A failed reactive-only review sets nothing.
        if (owedPeriodic) sr.pendingPeriodic = true;
      }
      sess.state.updatedAt = now;
      await ctx.persist();
    }

    if (announced.length > 0) await announceKaizen(ctx, expectedTurns, announced);
  }

  // 2b. Git probe (E4, C6): time-based cadence, fire-and-forget.
  if (!ctx.gitProbeInFlight() && !ctx.gitUnavailable()) {
    const env = sess.state.monitor.env;
    const now = Date.now();
    const gitProbeMs = sess.options.gitProbeMs ?? 120000;
    if (env.git === null || now - env.git.sampledAt >= gitProbeMs) {
      ctx.setGitProbeInFlight(true);
      ctx.runChild(["git", "status", "--porcelain=v1", "-b"])
        .then((res) => {
          if (res.exitCode === 0) {
            const lines = (res.stdout || "").split("\n").filter((l) => l.trim());
            const branchLine = lines.find((l) => l.startsWith("## "));
            const branch = branchLine ? branchLine.slice(3).split(" ")[0] : "unknown";
            const dirty = lines.filter((l) => !l.startsWith("## ") && l.trim()).length;
            let ahead = 0;
            let behind = 0;
            // Parse ahead/behind from the branch line if present.
            if (branchLine) {
              const aheadMatch = branchLine.match(/ahead (\d+)/);
              const behindMatch = branchLine.match(/behind (\d+)/);
              if (aheadMatch) ahead = parseInt(aheadMatch[1], 10);
              if (behindMatch) behind = parseInt(behindMatch[1], 10);
            }
            return ctx.runChild(["git", "log", "-1", "--format=%ct"]).then((logRes) => {
              const lastCommitAt = logRes.exitCode === 0 ? parseInt((logRes.stdout || "0").trim(), 10) * 1000 : 0;
              const newGit: EnvGit = { branch, dirty, ahead, behind, lastCommitAt, sampledAt: Date.now() };
              const prevGit = env.git;
              if (prevGit === null || prevGit.dirty !== dirty || prevGit.branch !== branch) {
                const detail = prevGit === null
                  ? `env_git first sample dirty=${dirty} branch ${branch}`
                  : `env_git dirty=${dirty} (was ${prevGit.dirty}) branch ${branch}`;
                sess.state.decisions.push({
                  timestamp: Date.now(),
                  loop: "monitor",
                  action: "env_git",
                  detail,
                });
              }
              sess.state.monitor.env.git = newGit;
            });
          } else if (res.exitCode === 128) {
            // F7: non-git cwd confirmed; stop probing for the session.
            if (!ctx.gitUnavailable()) {
              ctx.setGitUnavailable(true);
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "monitor",
                action: "env_git_null",
                detail: `env_git_null exit 128`,
              });
            }
          } else {
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "monitor",
              action: "env_git_error",
              detail: `env_git_error exit ${res.exitCode}`,
            });
          }
        })
        .catch(() => { /* non-fatal */ })
        .finally(() => { ctx.setGitProbeInFlight(false); });
    }
  }

  // 2c. The plan record settle step, for the [PROPOSAL] and [STARTED]
  // records goal_add sent. It sits ahead of every step that can end the
  // tick on the tree, so it runs on each quiet owner tick whether or not an
  // entry is active: a [STARTED] plan is usually the active entry, and the
  // idle proposal's settle step in 4a never runs while one is. The
  // coordinator persona and the default persona are skipped, as 4a skips
  // them. The open-turn reading is taken again here, since the awaits
  // above leave room for a turn to open, and an agentic_say in it and a
  // resend below each take the highest inbox sequence under this
  // session's id.
  //
  // An entry whose goal entry no longer needs it leaves the ledger unread:
  // a [PROPOSAL] once its node is gone or no longer carries awaitingYes,
  // and a [STARTED] once its node is gone, complete or abandoned. Any
  // other entry's record is read back. One that reads delivered, answered,
  // resolved or absent settles the entry, which leaves the ledger. One
  // that reads skipped is sent again with the same text under this
  // session, taking the new writer and seq and counting one more resend.
  // One that reads skipped after PLAN_RECORD_MAX_RESENDS resends, and a
  // resend the reach rule refuses, have no road: the entry leaves the
  // ledger, plan_record_unroutable is logged, and the record's text is
  // announced on this persona's own thread through the [KAIZEN] frame. A
  // resend whose reach check or store write throws leaves the entry for
  // the next quiet tick. A turn open by the time a resend would write
  // stops the step: what it settled so far is still saved and announced,
  // and the tick then ends, as step 4a ends on a turn it finds open.
  // Where the plugin holds its prompts the step waits as it does for an open
  // turn, since what it settles ends in a [KAIZEN] submit.
  if (sess.persona !== coordinatorPersona && sess.persona !== "default"
    && sess.state.monitor.planRecords.length > 0 && !turnIsOpen() && !ctx.promptsHeld()) {
    const ledger = sess.state.monitor.planRecords;
    const planRecordNow = Date.now();
    const unroutableLines: string[] = [];
    let planRecordsChanged = false;
    let turnOpenedUnderStep = false;
    const settle = (entry: SentPlanRecord): void => {
      const at = ledger.indexOf(entry);
      if (at !== -1) ledger.splice(at, 1);
      planRecordsChanged = true;
    };
    // Settles an entry that has no road left, logs why, and queues its
    // text for the [KAIZEN] announcement.
    const settleUnroutable = (entry: SentPlanRecord, recordId: string, why: string): void => {
      settle(entry);
      unroutableLines.push(kaizenLine(entry.text));
      sess.state.decisions.push({
        timestamp: planRecordNow,
        loop: "monitor",
        action: "plan_record_unroutable",
        detail: `${entry.nodeId}: record ${recordId} to '${coordinatorPersona}' ${why}; announced on this persona's own thread`,
      });
    };
    for (const entry of [...ledger]) {
      const node = sess.state.goals.find((g) => g.id === entry.nodeId);
      const needed = !!node && (entry.awaitingYes
        ? node.awaitingYes === true
        : node.status !== "complete" && node.status !== "abandoned");
      if (!needed) {
        settle(entry);
        continue;
      }
      const rec = await readInboxRecord(ctx.commonsStore(), coordinatorPersona, entry.writer, entry.seq);
      if (rec === null || rec.status === "delivered" || rec.status === "answered" || rec.status === "resolved") {
        settle(entry);
        continue;
      }
      if (rec.status !== "skipped") continue;
      if (entry.resends >= PLAN_RECORD_MAX_RESENDS) {
        settleUnroutable(entry, rec.id, `was skipped after ${entry.resends} resends and is not sent again`);
        continue;
      }
      try {
        if (!await mayReachPersona(ctx.commonsStore(), ctx.liveness(), coordinatorPersona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs)) {
          settleUnroutable(entry, rec.id, `was skipped and is not sent again: the reach rule refuses this session's write to '${coordinatorPersona}'`);
          continue;
        }
        // Taken once more, since a turn can have opened under the record
        // read and the reach check. A hold that rose there stops the step
        // the same way.
        if (turnIsOpen() || ctx.promptsHeld()) {
          turnOpenedUnderStep = true;
          break;
        }
        const again = await sendPluginRecord(ctx.commonsStore(), coordinatorPersona, sess.mySessionId, entry.text, { host: ctx.host() });
        entry.writer = again.writer;
        entry.seq = again.seq;
        entry.resends += 1;
        planRecordsChanged = true;
        sess.state.decisions.push({
          timestamp: planRecordNow,
          loop: "monitor",
          action: "plan_record_resent",
          detail: `${entry.nodeId}: record ${again.id} to '${coordinatorPersona}' (sent again, the earlier record ${rec.id} was skipped)`,
        });
      } catch (err) {
        planRecordsChanged = true;
        sess.state.decisions.push({
          timestamp: planRecordNow,
          loop: "monitor",
          action: "plan_record_resend_failed",
          detail: headPoints(`${entry.nodeId}: record ${rec.id} to '${coordinatorPersona}' was skipped and not sent again: ${safeErrorText(err)}`, 200),
        });
      }
    }
    // The ledger is written before the announcement is submitted, since
    // the submit resolves only as the turn it opens starts. A save
    // that throws still lets the announcement go out, and the settled
    // ledger waits in memory for the next save.
    if (planRecordsChanged) {
      try { await ctx.persist(); } catch { /* the store refused; the ledger above waits in memory */ }
    }
    if (unroutableLines.length > 0) await announceKaizen(ctx, expectedTurns, unroutableLines);
    if (turnOpenedUnderStep) return;
  }

  // 2d. The link release (pullRequestReleaseStep), for an entry waiting on
  // a pull request or a check, and for a root waiting on its own check. It
  // runs before the active node is read below, since its reads await the host
  // and the files, and a reading taken before them could be stale by the walk
  // in step 4. A tick that released an entry or completed the root ends here,
  // and the walk starts a released entry on the next.
  // A waiting entry is a paused descendant of the root, so neither the
  // finished-root step nor the planning gate below holds while one stands.
  if (await pullRequestReleaseStep(ctx)) return;

  // Get the active node.
  const activeNode = sess.state.activeGoalId
    ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
    : null;
  const root = sess.state.goals.find((g) => g.parentId === null);

  // 3a. A finished root completes with no planner call: every descendant
  // is complete or abandoned, at least one is complete, and the root is its
  // seat's, holding a direct child the planner did not add (isRootFinished).
  // isPlanningDue reads false for such a root, since the planner's claim and
  // the seat's are exclusive, so this is read first and consumes the tick.
  // It waits while a planner call is in flight: a tree edited into the
  // finished shape during that call takes the call's own outcome, and a
  // root completed under it would receive the call's plans.
  // A planner's root whose done statements goal_done has claimed is held the
  // same way in place of planning: goal_resume of a spent turn budget returns
  // it to pending, and the planner would add work under a goal that awaits its
  // verdict.
  const claimedRootDone = root?.doneClaim !== undefined && isPlanningDue(sess.state) && workUnderRootDone(sess.state);
  if ((isRootFinished(sess.state) || claimedRootDone) && !ctx.planningInFlight()) {
    await ctx.completeRootUnplanned(root!.id);
    await ctx.persist();
    return;
  }

  // 3. Planning gate (R1, R5): planning runs here, NOT in a tool handler.
  // Due when root exists, not complete/abandoned/blocked, no
  // pending/active/paused descendants, and the root is the planner's: no
  // direct child, or every direct child its own (isPlannersRoot).
  // M8: reentrancy guard: a planner call slower than one tick must not fire twice.
  if (isPlanningDue(sess.state) && !ctx.planningInFlight()) {
    ctx.setPlanningInFlight(true);
    // M13: a failing planner is capped. Each call, shape or parse failure,
    // and any throw inside the gate, increments the root counter and
    // persists; at 3 the root is blocked so the planner is not retried
    // every tick. A successful planning round (created or complete) resets
    // it. Declared above the gate's try so its catch can reach it: a
    // register the catch could not call was how a throw after the model
    // call looped one Haiku call per tick without ever counting.
    // planningSettled is set once this attempt has counted, one way or
    // the other: a failure registered, a round created or completed, or
    // a reply discarded. The gate's catch registers a throw only where it
    // is still false, so a persist that throws after the count neither
    // counts the attempt twice nor turns a created round into a failure.
    let planningSettled = false;
    const registerPlanningFailure = async (rootId: string, detail: string): Promise<void> => {
      planningSettled = true;
      const rootNow = sess.state.goals.find((g) => g.id === rootId);
      if (rootNow) {
        rootNow.consecutivePlanningFailures = (rootNow.consecutivePlanningFailures || 0) + 1;
      }
      const failCount = rootNow?.consecutivePlanningFailures || 0;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "planning_failed",
        detail,
      });
      if (rootNow && failCount >= 3 && rootNow.status !== "blocked") {
        rootNow.status = "blocked";
        rootNow.blockedReason = `Planner failing: ${detail}`;
        rootNow.blockedAt = Date.now();
        rootNow.updatedAt = Date.now();
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "block",
          detail: `Root ${rootNow.id}: Planner failing after ${failCount} consecutive failures`,
        });
        try { ctx.toast(`Agentic: root blocked: planner failing`); } catch { /* non-fatal */ }
        try { ctx.status(""); } catch { /* non-fatal */ }
      }
      await ctx.persist();
    };
    try {
      const planTs = Date.now();
      sess.state.decisions.push({
        timestamp: planTs,
        loop: "goal",
        action: "planning_fired",
        detail: `Root ${root!.id} has no pending/active/paused descendants; planning`,
      });

      // H5 / M15: cap check BEFORE the model call.
      // The blocked-planning streak is evaluated over the PREVIOUS planning
      // round's plans only (planningRound === planningRounds - 1), never
      // over every node the root has ever produced. A completed plan from an
      // earlier round therefore cannot mask two consecutive all-blocked
      // rounds, and a stale blocked node cannot mask a fresh round.
      const prevBlocked = previousRoundBlocked(root!, sess.state.goals);
      if (prevBlocked) {
        root!.consecutiveBlockedPlannings = (root!.consecutiveBlockedPlannings || 0) + 1;
      } else {
        root!.consecutiveBlockedPlannings = 0;
      }
      const capReason = planningCapReached(root!, root!.consecutiveBlockedPlannings);
      if (capReason) {
        root!.status = "blocked";
        root!.blockedReason = capReason;
        root!.blockedAt = Date.now();
        root!.updatedAt = Date.now();
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "block",
          detail: `Root ${root!.id}: ${capReason}`,
        });
        try { ctx.toast(`Agentic: root blocked: planning cap reached`); } catch { /* non-fatal */ }
        try { ctx.status(""); } catch { /* non-fatal */ }
        await ctx.persist();
        return;
      }

      // R2: re-read the roadmap file at every planning event.
      // Where the file is gone, the same name under the plan-record reader's
      // archive places answers, and the prompt says so. A roadmap found nowhere
      // is recorded once for this event.
      let roadmapText = "";
      let roadmapArchived = false;
      let roadmapFound = false;
      const rp = root!.roadmapPath;
      if (rp) {
        try {
          if (await ctx.fsExists(rp)) {
            roadmapText = await ctx.fsRead(rp);
            roadmapFound = true;
          } else {
            const name = rp.split(/[\\/]/).pop() ?? "";
            if (name !== "" && name !== "." && name !== "..") {
              for (const dir of PLAN_ARCHIVE_DIRS) {
                const archived = `${dir}/${name}`;
                if (await ctx.fsExists(archived)) {
                  roadmapText = await ctx.fsRead(archived);
                  roadmapFound = true;
                  roadmapArchived = true;
                  break;
                }
              }
            }
          }
        } catch { /* roadmap unreadable; planner gets empty text */ }
        if (!roadmapFound) {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "roadmap_missing",
            detail: `Root ${root!.id}: no readable roadmap at ${bracketSafeText(oneLine(rp))} or its archive places`,
          });
        }
      }

      // Planning call: Haiku complete, JSON array of plans.
      // H3-part2: carry history and a cap in the prompt.
      const completedPlans = sess.state.goals.filter((g) => g.parentId === root!.id && g.status === "complete");
      const blockedPlans = sess.state.goals.filter((g) => g.parentId === root!.id && g.status === "blocked");
      const abandonedPlans = sess.state.goals.filter((g) => g.parentId === root!.id && g.status === "abandoned");
      const historyLines: string[] = [];
      for (const cp of completedPlans) {
        const lastNote = cp.notes.length > 0 ? cp.notes[cp.notes.length - 1] : "no note";
        historyLines.push(`Completed: ${cp.title}: ${lastNote}`);
      }
      for (const bp of blockedPlans) {
        historyLines.push(`Blocked: ${bp.title}: ${bp.blockedReason || "unknown"}`);
      }
      for (const ap of abandonedPlans) {
        historyLines.push(`Abandoned: ${ap.title}`);
      }
      const historyBlock = historyLines.length > 0 ? `\n${historyLines.join("\n")}\n\n` : "";
      // A seeded root's done statements, one "Done when:" line each, so the
      // plan aims at what done means and not at the objective alone. Each is
      // roster text, shown as every goal print shows it: one line,
      // bracket-safe and cut to its shown length. Empty for a root with none, which is every root goal_create
      // makes.
      const doneWhenLines = (Array.isArray(root!.doneWhen) ? root!.doneWhen : [])
        .map((statement) => `Done when: ${shownDoneStatement(statement)}\n`)
        .join("");
      const doneWhenBlock = doneWhenLines === "" ? "" : `${doneWhenLines}\n`;
      const planPrompt =
        `You are the planner for an agentic plugin. ` +
        `The operator's objective is: "${root!.objective}".\n\n` +
        doneWhenBlock +
        (roadmapText
          ? (roadmapArchived ? `${ROADMAP_ARCHIVED_SENTENCE}\n` : "") + `Roadmap file content:\n${roadmapText}\n\n`
          : "") +
        historyBlock +
        `Create a plan of 0 to 7 steps to accomplish the objective.\n` +
        (roadmapText && !roadmapArchived
          ? `When a roadmap is provided, produce exactly one plan per numbered roadmap item.\n`
          : "") +
        `Return a JSON array. Each element: {"title": string, "objective": string, "maxRounds": number (5-20)}.\n` +
        `Return [] (empty array) if the objective and roadmap are fully met by the completed items.\n` +
        `Never repeat a completed item. A blocked item may be retried at most once with a different approach.\n` +
        `Return a JSON array only: no prose, no markdown fences.`;

      // H4 / M14: planner fault injection via a single cwd-relative file
      // flag, beside the store path (which also resolves cwd-relative).
      // A file named .agentic-planner-fault makes the planner return "not
      // json" so parsing fails. The test runs with cwd = harness root, the
      // same cwd the store resolves against, so the flag belongs there.
      let fault = false;
      try { if (await ctx.fsExists(".agentic-planner-fault")) { fault = true; } } catch { /* non-fatal */ }

      // H4: AGENTIC_PLANNER_FAULT file flag replaces the raw response with "not json".
      let rawResult: unknown;
      try {
        rawResult = await ctx.completePlanner(planPrompt);
        // D1: increment planner ledger
        sess.state.monitor.cost.planner.count += 1;
        sess.state.monitor.cost.planner.estTokens += estimateTokens(planPrompt.length, 1500);
      } catch (e) {
        await registerPlanningFailure(root!.id, `Planner call failed: ${headPoints(String(e), 150)}`);
        return;
      }
      // The root may have closed while the call was out: goal_done on the
      // root, in an operator turn, completes exactly the tree the planner
      // is due for. A round for a root no longer open is dropped whole,
      // so no plan node lands under a complete root.
      const rootAfterCall = sess.state.goals.find((g) => g.id === root!.id);
      if (!rootAfterCall || rootAfterCall.status === "complete" || rootAfterCall.status === "abandoned") {
        planningSettled = true;
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "planning_discarded",
          detail: `Root ${root!.id} is ${rootAfterCall ? rootAfterCall.status : "gone"} since the planner call went out; its reply is dropped`,
        });
        await ctx.persist();
        return;
      }
      // The result is read through the one reader before any parse. A
      // result with no text is a failure the counter sees, named by its
      // shape, so an engine that changes the result's shape again blocks
      // the root after three ticks rather than looping on every one.
      const rawText = completionText(rawResult);
      if (rawText === null) {
        await registerPlanningFailure(root!.id, `Planner returned no text ${completionShape(rawResult)}`);
        return;
      }
      let raw: string = rawText;
      if (fault) {
        raw = "not json";
      }

      // H4: parsed flag set only when JSON.parse returns an array.
      let plans: Array<{ title: string; objective: string }> = [];
      let parsedOk = false;
      try {
        const trimmed = raw.trim().replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          plans = parsed
            .filter((p) => p && typeof p.title === "string" && typeof p.objective === "string")
            .slice(0, 7);
          parsedOk = true;
        }
      } catch { /* parse failed */ }

      if (!parsedOk) {
        // H4: parse failure is not "objective met".
        await registerPlanningFailure(root!.id, `Planner parse failure: ${headPoints(raw, 100)}`);
        return;
      }

      // The turn budget can block the root while the call is out, and the
      // re-read above lets a blocked root through. Under that block the
      // reply changes no status: zero plans complete and hold nothing, and
      // new plans land pending with none started. Once goal_resume on the
      // root lifts the block, the next tick's activateNext starts a pending
      // plan, the one road that starts work under the root.
      const budgetBlockedAfterCall = rootBudgetBlocked(sess.state);
      if (plans.length === 0) {
        // Objective met or nothing to plan: complete the root, unless the
        // turn budget blocks it.
        const rootNow = sess.state.goals.find((g) => g.id === root!.id);
        // M13: a successful planning round clears the failure streak.
        if (rootNow) rootNow.consecutivePlanningFailures = 0;
        planningSettled = true;
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "planning_complete",
          detail: budgetBlockedAfterCall
            ? `Planner returned 0 plans; root ${root!.id} stays blocked (${TURN_BUDGET_REASON}), so nothing completes`
            : `Planner returned 0 plans`,
        });
        if (!budgetBlockedAfterCall) await ctx.completeRootZeroPlans(root!.id);
      } else {
        // Create plan nodes under the root.
        // L9: per-plan maxRounds from the planner, defaulting to root.maxRounds.
        // H3-part2: increment planningRounds on the root.
        for (const p of plans) {
          const perPlanMaxRounds = typeof (p as any).maxRounds === "number"
            ? Math.min(Math.max((p as any).maxRounds, 5), 20)
            : (root!.maxRounds > 0 ? root!.maxRounds : 10);
          const node: GoalNode = {
            id: `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            parentId: root!.id,
            kind: "plan",
            title: headPoints(p.title, 80),
            objective: headPoints(p.objective, 500),
            status: "pending",
            source: "controller",
            maxRounds: perPlanMaxRounds,
            completedRounds: 0,
            scores: [],
            notes: [],
            planningRounds: 0,
            consecutiveBlockedPlannings: 0,
            consecutivePlanningFailures: 0,
            planningRound: root!.planningRounds || 0, // M15: which round created this plan
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          sess.state.goals.push(node);
        }
        // H3-part2: count this planning round on the root.
        root!.planningRounds = (root!.planningRounds || 0) + 1;
        // M13: a successful planning round clears the failure streak.
        root!.consecutivePlanningFailures = 0;
        planningSettled = true;

        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "planning_created",
          detail: `${plans.length} plans under root ${root!.id}: ${plans.map((p) => headPoints(p.title, 30)).join("; ")}${budgetBlockedAfterCall ? `; none started, the root is blocked (${TURN_BUDGET_REASON})` : ""}`,
        });

        // BM2: Check planner variance (flag, not trim)
        if (roadmapText && !roadmapArchived) {
          // Count numbered items in the roadmap (an archived roadmap is not counted)
          const numberedItems = roadmapText.match(/^\d+\./gm) || [];
          const roadmapCount = numberedItems.length;
          if (plans.length !== roadmapCount) {
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "planner_variance",
              detail: `planner ${plans.length}, roadmap ${roadmapCount}`,
            });
          }
        }

        // Activate the first plan, unless the turn budget blocks the root.
        const firstPlan = budgetBlockedAfterCall ? undefined : sess.state.goals.find((g) => g.parentId === root!.id && g.status === "pending");
        if (firstPlan) {
          firstPlan.status = "active";
          firstPlan.updatedAt = Date.now();
          sess.state.activeGoalId = firstPlan.id;
          ctx.activate(firstPlan.id, `Plan ${firstPlan.id} "${firstPlan.title}" activated`);
        }
      }

      await ctx.persist();
    } catch (err) {
      // A throw anywhere in the gate before the attempt has counted is a
      // planning failure the counter sees, so three block the root. No
      // second wrap: a register whose own persist throws has nothing left
      // to write, and the throw reaches the tick's own catch as any other
      // does. A throw after the count (a persist failing) is not counted
      // again.
      if (!planningSettled) {
        await registerPlanningFailure(root!.id, `Planner threw: ${safeErrorText(err)}`);
      }
    } finally {
      ctx.setPlanningInFlight(false);
    }
    return; // Planning gate consumed this tick.
  }

  // 4. No active leaf: activate pending work if any exists (H1), else return.
  if (!activeNode || activeNode.status !== "active") {
    // tickOpenAsk stamps a due re-raise and then submits it, so where the
    // plugin holds its prompts the tick ends here and the re-raise stays due.
    if (ctx.promptsHeld()) return;
    const askResult = await ctx.tickOpenAsk(sess.state, sess.persona, cfg, null, expectedTurns);
    if (askResult !== "none") return;
    const nextId = activateNext(sess.state);
    if (nextId) {
      ctx.activate(nextId, "no active leaf, pending work found");
      await ctx.persist();
      return;
    }

    // 4a. The idle proposal. A persona that holds a long-term goal and
    // has nothing the controller will start is asked, at most once per
    // PROPOSAL_EVERY_MS, for the single next piece of work toward one of
    // its goals, which it sends to the coordinator persona as a
    // [PROPOSAL] record and does not start. The coordinator persona is
    // never asked, since a session cannot message the persona it owns. A
    // session on the default persona is never asked either: it has no
    // road to a coordinator persona, and it is refused here as the
    // finding path refuses it, so it is not asked every day for a message
    // it cannot send. A reader session never reaches this line: the
    // tick's owner check returns first.
    if (sess.persona === coordinatorPersona || sess.persona === "default") return;
    // The open-turn reading is taken again here rather than trusted from
    // the top of the tick, as the self-review block does before its settle
    // step. The awaits above leave room for a turn to open, and an
    // agentic_say in it and a resend below each read the highest sequence
    // and then write under this session's id, so the two could take one
    // sequence number. The settle and the ask wait for the next quiet tick.
    // Where the plugin holds its prompts they wait for the hold's end.
    if (turnIsOpen()) return;
    if (ctx.promptsHeld()) return;
    const proposal = sess.state.monitor.proposal;
    const proposalNow = Date.now();
    let proposalChanged = false;

    // The settle step for the proposal the persona sent, on every tick
    // that reaches this line and ahead of the interval check. It reads the
    // record back as the findings ledger's settle step does, without the
    // 24-hour rule: a record that reads delivered, answered, resolved or
    // absent settles the entry, and one that reads skipped is sent again
    // with the same text under this session, taking the new writer and
    // seq. A resend the reach rule refuses has no road, so the entry is
    // settled once in the finding's unroutable form, an empty writer and
    // a seq of 0, proposal_unroutable is logged, and the proposal is
    // announced on this persona's own thread through the [KAIZEN] frame,
    // as an unroutable finding is. A resend whose reach check or store
    // write throws leaves the entry as it was, and the next tick that
    // reaches this line tries again.
    const sentProposal = proposal.sent;
    let unroutableLine: string | null = null;
    if (sentProposal && !sentProposal.delivered) {
      const rec = await readInboxRecord(ctx.commonsStore(), coordinatorPersona, sentProposal.writer, sentProposal.seq);
      if (rec === null || rec.status === "delivered" || rec.status === "answered" || rec.status === "resolved") {
        sentProposal.delivered = true;
        proposalChanged = true;
      } else if (rec.status === "skipped") {
        proposalChanged = true;
        try {
          if (!await mayReachPersona(ctx.commonsStore(), ctx.liveness(), coordinatorPersona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs)) {
            sentProposal.writer = "";
            sentProposal.seq = 0;
            sentProposal.delivered = true;
            unroutableLine = kaizenLine(sentProposal.text);
            sess.state.decisions.push({
              timestamp: proposalNow,
              loop: "monitor",
              action: "proposal_unroutable",
              detail: `record ${rec.id} to '${coordinatorPersona}' was skipped and is not sent again: the reach rule refuses this session's write to '${coordinatorPersona}'; announced on this persona's own thread`,
            });
          } else {
            // The open-turn reading is taken once more, since a turn can
            // have opened under the record read and the reach check. A
            // turn that opens after this line and writes before the resend
            // does is the race docs/backlog.md files under two writers
            // taking one inbox sequence number. A hold that rose under the
            // same awaits leaves the entry for the hold's end.
            if (turnIsOpen()) return;
            if (ctx.promptsHeld()) return;
            const again = await sendPluginRecord(ctx.commonsStore(), coordinatorPersona, sess.mySessionId, sentProposal.text, { host: ctx.host() });
            sentProposal.writer = again.writer;
            sentProposal.seq = again.seq;
            sess.state.decisions.push({
              timestamp: proposalNow,
              loop: "monitor",
              action: "proposal_sent",
              detail: `record ${again.id} to '${coordinatorPersona}' (sent again, the earlier record was skipped)`,
            });
          }
        } catch (err) {
          // A thrown reach check or store write: the entry is left as it
          // was, so the next tick that reaches this line reads the skipped
          // record and tries again.
          sess.state.decisions.push({
            timestamp: proposalNow,
            loop: "monitor",
            action: "proposal_resend_failed",
            detail: headPoints(`record ${rec.id} to '${coordinatorPersona}' was skipped and not sent again: ${safeErrorText(err)}`, 200),
          });
        }
      }
    }
    // The settled entry is written before the announcement is submitted,
    // since the submit resolves only as the turn it opens starts.
    if (unroutableLine !== null) {
      sess.state.updatedAt = Date.now();
      await ctx.persist();
      await announceKaizen(ctx, expectedTurns, [unroutableLine]);
    }

    // The ask. askedAt is stamped before the submit, for the reason the
    // nudge floor is spent first: the prompt submit resolves only as the
    // turn it opens starts, so a stamp written after it would leave
    // every tick in between passing the interval and queueing another
    // copy. A submit that fails has still spent the interval, which the
    // proposal_failed record makes visible. The stamp is persisted before
    // the submit as well, so a relaunch while the submit waits does not
    // ask again. The open-turn reading is taken again here rather than
    // trusted from the top of the tick, since a turn can have opened
    // under the awaits above. Where the plugin holds its prompts the
    // interval stays unspent.
    if (sess.state.longTermGoals.length > 0 && !hasStartableWork(sess.state) && !turnIsOpen() && !ctx.promptsHeld()
      && proposalNow - proposal.askedAt >= PROPOSAL_EVERY_MS) {
      proposal.askedAt = Date.now();
      const unsettled = proposal.sent;
      if (unsettled && !unsettled.delivered) {
        sess.state.decisions.push({
          timestamp: proposal.askedAt,
          loop: "monitor",
          action: "proposal_dropped",
          detail: `the proposal at writer ${unsettled.writer} seq ${unsettled.seq} to '${coordinatorPersona}' never read delivered and is cleared by the next ask`,
        });
      }
      proposal.sent = null;
      const expectedProposalTurn = ctx.expectProposalTurn();
      sess.state.updatedAt = proposal.askedAt;
      await ctx.persist();
      const proposalOutcome = await ctx.submitProposal(expectedProposalTurn);
      sess.state.decisions.push(proposalOutcome.ok
        ? {
          timestamp: proposalNow,
          loop: "monitor",
          action: "proposal_asked",
          detail: `proposal turn submitted over ${sess.state.longTermGoals.length} long-term goal(s)`,
        }
        : {
          timestamp: proposalNow,
          loop: "monitor",
          action: "proposal_failed",
          detail: headPoints(`submit ${proposalOutcome.how}, interval already spent: ${proposalOutcome.reason}`, 200),
        });
      proposalChanged = true;
    }
    if (proposalChanged) {
      sess.state.updatedAt = Date.now();
      await ctx.persist();
    }
    return;
  }
  const g = activeNode;

  // 5. Idle gate.
  const now = Date.now();
  const idleMs = sess.state.monitor.lastTurnComplete
    ? now - sess.state.monitor.lastTurnComplete
    : now - sess.state.monitor.sessionStart;
  const eligible = idleMs >= nudgeIdleMs;
  if (!eligible) {
    clearAgentHold();
    return;
  }

  // A blocked lead on the active entry whose ask closed after the lead
  // was set, answered by the operator or the coordinator or expired, is
  // cleared before the hold is read: the ask settled what the block
  // waited on, so an answered ask on a BLOCKED: worker lifts the hold.
  if (g.lead && g.lead.state === "blocked"
    && typeof g.lastAskClosedAt === "number" && g.lastAskClosedAt > g.lead.at) {
    g.lead = null;
    g.updatedAt = now;
    sess.state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "lead_cleared",
      detail: `${g.id}: blocked lead cleared by an ask closed after it was set`,
    });
    if (!(await ctx.persist())) return;
  }

  // The hold: one read of holdOf decides whether this branch nudges. An
  // open blocking ask, a blocked lead or a waiting lead inside its window
  // holds the whole branch, no classifier call and no nudge, and nothing
  // is logged per held tick. An ask hold still runs tickOpenAsk, which
  // records ask_waiting once a minute, re-raises each question once, and
  // lifts an entry's hold at its timeout. Both read the same ledger
  // predicate, so "none" here is a tick on which the hold lifted between
  // the two reads, and the hold is read again since a lead can still
  // hold once the ask is gone.
  let hold = holdOf(sess.state, now);
  if (hold === "ask") {
    // As at the no-active-leaf call: the re-raise stays due under a hold.
    if (ctx.promptsHeld()) return;
    const askResult = await ctx.tickOpenAsk(sess.state, sess.persona, cfg, g.id, expectedTurns);
    if (askResult !== "none") {
      clearAgentHold();
      return;
    }
    hold = holdOf(sess.state, now);
  }
  if (hold !== null) {
    clearAgentHold();
    return;
  }

  // The agent hold: any running agent with no parentId on the engine's agent list,
  // whether the worker or a plugin started it, holds the branch as a
  // waiting lead does, on any entry, for as long as the agent runs: no
  // classifier call, no nudge, no completion, nothing spent. It has no
  // time bound, since a nudge into a turn awaiting its own agent is the
  // fault this hold exists to prevent. It is read after holdOf so the host
  // call is made only on a tick that would otherwise go on to nudge. The
  // hold is keyed to the active entry it began on, and its clock is the
  // first held tick's, set before any write. One idle_hold_agent line is
  // logged as it begins, and one idle_hold_agent_held line carrying its
  // age in whole minutes on the first tick at or past each further hour,
  // a tick that crosses several hours writing one line for the latest.
  // Each line's mark is set before its write so an overlapping tick
  // writes nothing, and a write that fails or yields takes back the line
  // and its mark, never the clock, so a later tick retries it. A list
  // that cannot be read is no agent, and the branch goes on as
  // liveTopLevelAgentRunning states.
  if (await ctx.liveTopLevelAgentRunning()) {
    if (ctx.agentHold() === null || ctx.agentHold()!.entryId !== g.id) {
      ctx.setAgentHold({ entryId: g.id, since: now, beginLogged: false, hourLogged: 0 });
    }
    // Non-null: the write above fills the hold where the reads found none.
    const held = ctx.agentHold()!;
    if (!held.beginLogged) {
      held.beginLogged = true;
      const begun: AgentState["decisions"][number] = {
        timestamp: now,
        loop: "goal",
        action: "idle_hold_agent",
        detail: `${g.id}: a running background agent holds the idle branch until it ends`,
      };
      sess.state.decisions.push(begun);
      await ctx.persistOrRollBack(() => {
        dropDecision(begun);
        held.beginLogged = false;
      });
      return;
    }
    const hour = Math.floor((now - held.since) / AGENT_HOLD_REPORT_MS);
    if (hour >= 1 && hour > held.hourLogged) {
      const previousHour = held.hourLogged;
      held.hourLogged = hour;
      const ageMinutes = Math.floor((now - held.since) / 60_000);
      const report: AgentState["decisions"][number] = {
        timestamp: now,
        loop: "goal",
        action: "idle_hold_agent_held",
        detail: `${g.id}: the agent hold has stood ${ageMinutes} minutes with an agent still running`,
      };
      sess.state.decisions.push(report);
      await ctx.persistOrRollBack(() => {
        dropDecision(report);
        if (held.hourLogged === hour) held.hourLogged = previousHour;
      });
    }
    return;
  }
  clearAgentHold();

  // L6: print seconds below one minute, minutes otherwise
  const idleDisplay = idleMs < 60_000 ? `${Math.floor(idleMs / 1000)}s` : `${Math.floor(idleMs / 60_000)}min`;
  const last5 = g.scores.slice(-5).map((s) => s.result).join(", ") || "none";
  const onGoalCount = g.scores.filter((s) => s.result === "on-goal").length;

  // R6: switch is offered on a task entry alone, and only when at least
  // one pending plan exists, since the idle controller never moves a plan
  // entry off the active slot. The state names each pending plan by id
  // and title on its own line.
  const pendingPlans = sess.state.goals.filter((x) => x.kind === "plan" && x.status === "pending");
  const planEntry = isPlanEntry(sess.state, g);
  const hasSwitch = pendingPlans.length > 0 && !planEntry;

  // C7: Environment line only when env.git or env.health is non-null.
  const env = sess.state.monitor.env;
  let envText: string | null = null;
  if (env.git !== null || env.health !== null) {
    const parts: string[] = [];
    if (env.git !== null) {
      parts.push(`git: ${env.git.branch} dirty ${env.git.dirty} ahead ${env.git.ahead} behind ${env.git.behind}`);
    }
    if (env.health !== null) {
      parts.push(`health: exit ${env.health.exitCode} for ${env.health.forNodeId || "no-node"}`);
    }
    envText = parts.join(", ");
  }
  const envLine = envText === null ? "" : `Environment: ${envText}\n`;

  // The ids in force this tick: complete on a task entry alone, since a
  // plan entry's done is read from its plan document, and switch on a task
  // entry alone where a pending plan exists.
  const classifyLabels: readonly string[] = controllerLabelsOf(!planEntry, hasSwitch);

  // The controller's state's inputs, read here in the synchronous region
  // so they are this tick's readings: the facts, the last answer where
  // it was given on this node and none otherwise, and the pending plans.
  // The state itself is built below, once the question is resolved, since
  // its option list carries the resolved descriptions.
  const lastAnswer = sess.lastAnswer !== null && sess.lastAnswer.goalId === g.id ? sess.lastAnswer.text : null;
  const facts: ControllerStateFact[] = [
    ["Objective", g.objective],
    ["Node", `${g.id} (${g.kind}), status ${g.status}, ${roundSummaryText(sess.state, g)}`],
    ["Last 5 scores", last5],
    ["On-goal count", `${onGoalCount} of ${g.scores.length}`],
    ["Idle time", idleDisplay],
    ["Nudged answers with no status line", String(sess.nudgedAnswersWithoutStatus)],
    ["Decisions tail", sess.state.decisions.slice(-5).map((d) => `${d.loop}:${d.action}`).join(", ")],
    ["Memory", `${selfReviewLessonCount()} self-review lessons, ${sess.memqWrittenThisSession} written this session`],
  ];
  {
    const sr = sess.state.memory.filter((m) => m.source === "self-review" && m.kind === "lesson");
    if (sr.length > 0) {
      const newest = sr.sort((a, b) => b.createdAt - a.createdAt)[0];
      facts.push(["LESSON", headPoints(newest.text, 120)]);
    }
  }
  if (envText !== null) facts.push(["Environment", envText]);
  const statePendingPlans = pendingPlans.map((p) => ({ id: p.id, title: p.title }));

  // Fire-and-forget: the timer callback is sync, so we schedule async work.
  Promise.resolve().then(async () => {
    try {
      // Cap check before spending a classify call. A cap whose ask was
      // refused on an earlier tick, with the count still at the cap, the
      // refusal logged for this entry and the blocking open cap still full, logs
      // nothing more and sends no nudge. Once an entry closes and the
      // ledger has room, the cap tries its ask again.
      if (sess.nudgedAnswersWithoutStatus >= MAX_CONSECUTIVE_NUDGES) {
        if (sess.nudgeCapRefusedFor === g.id && openAskEntries(sess.state).length >= ASKS_OPEN_BLOCKING_MAX) return;
        const capTs = Date.now();
        const capReason = `${sess.nudgedAnswersWithoutStatus} nudged answers carried no status line`;
        // A retry after a refusal is the same cap episode, which has
        // already logged its cap and toasted.
        if (sess.nudgeCapRefusedFor !== g.id) {
          sess.state.decisions.push({
            timestamp: capTs,
            loop: "monitor",
            action: "nudge_cap_reached",
            detail: `${g.id}: ${capReason}`,
          });
          try { ctx.toast(`Agentic: ${capReason}`); } catch { /* non-fatal */ }
        }
        // The cap holds by opening an ask, the same way the cost cap
        // below does: the entry stays active with no reason written on
        // it, holdOf reads the open ask as the hold, and the ask's
        // close, by an answer or by expiry, is the lift. The ask's
        // question is nudgeCapAskText, which names the persona and the
        // entry for the operator. The count is reset as the ask opens,
        // which serves as the reset at the ask's close: the count rises
        // only at a nudged turn's end, and while the ask is open holdOf
        // holds every nudge, so no nudge is sent in between. Nor is a
        // nudged turn under way as the ask opens: this branch runs only
        // with no turn open, and the count moves only at the completion
        // of a turn whose start recorded a nudged id. So the close finds
        // the count at zero. A count left at the cap would reopen the ask
        // on the tick after the close in place of the nudge the lift
        // promises. The floor is left alone, since the last nudge's
        // spacing still applies.
        //
        // The record is written as the entry opens, and the count is
        // reset only once the write returns: a write that throws undoes
        // the open and leaves the count at the cap, so the cap fires
        // again on a later tick. The cap asks once per entry: while its
        // own question still holds this entry the idle branch returns on
        // that hold above and never reaches this check, so the cap opens
        // no second one. An own question whose hold was lifted is
        // withdrawn and a fresh one opened in its place. A
        // refused open leaves the count at the cap: no question of the
        // cap's own stands, so a reset would send the next tick's nudge
        // as if the cap had asked. The refusal is latched on the entry
        // instead, so the next ticks neither nudge nor log it again.
        let capAskStands = ownAskStands(sess.state, "nudge-cap", g.id);
        if (!capAskStands) {
          const askQuestion = nudgeCapAskText(sess.persona, g.title, sess.nudgedAnswersWithoutStatus);
          await ctx.withdrawLiftedAskBy(sess.state, sess.persona, "nudge-cap", g.id, capTs);
          const opened = await ctx.openLedgerAsk(sess.state, sess.persona, sess.mySessionId, g.id, ASK_TITLE_NUDGE_CAP, askQuestion, "", "nudge-cap", true, capTs);
          if (typeof opened === "string") {
            sess.nudgeCapRefusedFor = g.id;
            sess.state.decisions.push({
              timestamp: capTs,
              loop: "monitor",
              action: "ask_cap_refused",
              detail: `${g.id}: nudge-cap ask refused: ${opened === "cap" ? `the blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : opened}`,
            });
          } else {
            capAskStands = true;
            sess.state.decisions.push({
              timestamp: capTs,
              loop: "monitor",
              action: "ask_opened",
              detail: `${g.id}: nudge-cap: ${capReason} (ask ${opened.id})`,
            });
          }
        }
        if (capAskStands) {
          sess.nudgedAnswersWithoutStatus = 0;
          sess.nudgeCapRefusedFor = null;
        }
        sess.state.updatedAt = capTs;
        await ctx.persist();
        return;
      }

      const tickTs = Date.now();

      // D3: Call cap check. If the call window is latched, skip classify.
      // AK2: emit cost_cap_reached once per window (latched by capNoticeWindowStart).
      if (costEnabled && costMaxPluginCallsPerHour > 0) {
        const callWin = sess.state.monitor.cost.callWindow;
        const callWinCount = effectiveWindowCount(callWin, now);
        if (callWinCount >= costMaxPluginCallsPerHour) {
          if (sess.state.monitor.cost.capNoticeWindowStart !== callWin.start) {
            sess.state.decisions.push({
              timestamp: tickTs,
              loop: "monitor",
              action: "cost_cap_reached",
              detail: `${g.id}: call cap reached (${callWinCount}/${costMaxPluginCallsPerHour} per hour), skipping classify`,
            });
            sess.state.monitor.cost.capNoticeWindowStart = callWin.start;
          }
          sess.state.updatedAt = tickTs;
          await ctx.persist();
          return;
        }
      }

      // AH5: Nudge cap check before classify. If the nudge cap is latched, skip classify entirely.
      // AK2: emit cost_cap_reached once per window (latched by capNoticeWindowStart).
      // The cost-cap ask opens once per nudge window, under the same
      // latch as the notice: the entry stays active with no reason
      // written on it and the open ask is the hold. Once that ask
      // closes inside the window the refusal alone holds, no nudge and
      // no second ask, and a new window that reaches the cap latches
      // afresh and opens one again. The cap asks once per entry: while
      // its own question still holds this entry it opens no second, and
      // an own question whose hold was lifted is withdrawn and replaced.
      const nudgeCapped = costEnabled && costMaxNudgesPerHour > 0 &&
        effectiveWindowCount(sess.state.monitor.cost.nudgeWindow, now) >= costMaxNudgesPerHour;
      if (nudgeCapped) {
        if (sess.state.monitor.cost.capNoticeWindowStart !== sess.state.monitor.cost.nudgeWindow.start) {
          sess.state.decisions.push({
            timestamp: tickTs,
            loop: "monitor",
            action: "cost_cap_reached",
            detail: `${g.id}: nudge cap reached (${effectiveWindowCount(sess.state.monitor.cost.nudgeWindow, now)}/${costMaxNudgesPerHour} per hour), refusing nudge`,
          });
          sess.state.monitor.cost.capNoticeWindowStart = sess.state.monitor.cost.nudgeWindow.start;
          if (!ownAskStands(sess.state, "cost-cap", g.id)) {
            const capReason = `cost-cap: nudge budget spent (${effectiveWindowCount(sess.state.monitor.cost.nudgeWindow, now)}/${costMaxNudgesPerHour} per hour)`;
            await ctx.withdrawLiftedAskBy(sess.state, sess.persona, "cost-cap", g.id, tickTs);
            const opened = await ctx.openLedgerAsk(sess.state, sess.persona, sess.mySessionId, g.id, ASK_TITLE_COST_CAP, capReason, "", "cost-cap", true, tickTs);
            if (typeof opened === "string") {
              sess.state.decisions.push({
                timestamp: tickTs,
                loop: "monitor",
                action: "ask_cap_refused",
                detail: `${g.id}: cost-cap ask refused: ${opened === "cap" ? `the blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : opened}`,
              });
            } else {
              sess.state.decisions.push({
                timestamp: tickTs,
                loop: "monitor",
                action: "ask_opened",
                detail: `${g.id}: ${capReason} (ask ${opened.id})`,
              });
              try { ctx.toast(`Agentic: ${capReason}`); } catch { /* non-fatal */ }
            }
          }
        }
        sess.state.updatedAt = tickTs;
        await ctx.persist();
        return;
      }

      // Where the plugin holds its prompts no nudge can follow, so the tick
      // asks the model nothing and writes no controller_tick. The caps above
      // still ask the operator.
      if (ctx.promptsHeld()) return;

      // D4: Backoff gate. After K consecutive skipped ticks, run classify less often.
      if (costEnabled) {
        const consecutiveSkips = sess.state.monitor.cost.consecutiveSkips;
        if (!shouldRunClassify(tickIndex, consecutiveSkips, costBackoffAfterTicks, costBackoffMaxMs, controllerTickMs)) {
          // Skip classify and nudge; carry forward the previous decision.
          const factor = backoffFactor(consecutiveSkips, costBackoffAfterTicks, costBackoffMaxMs, controllerTickMs);
          sess.state.decisions.push({
            timestamp: tickTs,
            loop: "monitor",
            action: "controller_tick",
            detail: `${g.id}: backed off (factor ${factor}, tick ${tickIndex})`,
          });
          sess.state.updatedAt = tickTs;
          await ctx.persist();
          return;
        }
      }

      // D2: Idle tick skip. Hash the stable subset of the summary.
      // Skip classify+reason only when the hash is unchanged AND the nudge is not due.
      if (costEnabled) {
        // Build the stable subset string (exclude idle time, nudge count,
        // decisions tail). The last answer is in it: a tick whose only
        // change is a new answer on this node is a new situation to
        // classify, not a repeat of the last one.
        const stableSubset =
          `Objective: ${g.objective}\n` +
          `Node: ${g.id} (${g.kind}), status ${g.status}, ${roundSummaryText(sess.state, g)}\n` +
          `Last 5 scores: ${last5}\n` +
          `On-goal count: ${onGoalCount} of ${g.scores.length}\n` +
          `Memory: ${selfReviewLessonCount()} self-review lessons, ${sess.memqWrittenThisSession} written this session\n` +
          (() => {
            const sr = sess.state.memory.filter((m) => m.source === "self-review" && m.kind === "lesson");
            if (sr.length === 0) return "";
            const newest = sr.sort((a, b) => b.createdAt - a.createdAt)[0];
            return `LESSON: ${headPoints(newest.text, 120)}\n`;
          })() +
          envLine +
          `Last answer: ${controllerLastAnswerText(lastAnswer)}\n`;
        const currentHash = fnv1aHash(stableSubset);
        const prevHash = sess.state.monitor.cost.lastSummaryHash;
        const nudgeDue = idleMs >= nudgeIdleMs && (now - sess.lastNudgeAt >= nudgeFloorMs);
        if (currentHash === prevHash && !nudgeDue) {
          // Skip classify and reason; carry forward the previous decision.
          sess.state.monitor.cost.consecutiveSkips += 1;
          sess.state.decisions.push({
            timestamp: tickTs,
            loop: "monitor",
            action: "controller_tick",
            detail: `${g.id}: unchanged, skipped`,
          });
          sess.state.updatedAt = tickTs;
          await ctx.persist();
          return;
        }
        // Hash changed or nudge due: reset skip counter, update hash, run classify.
        sess.state.monitor.cost.consecutiveSkips = 0;
        sess.state.monitor.cost.lastSummaryHash = currentHash;
      }

      // The controller's state, one text for Haiku and for the shadow
      // call. The catalog builds it, so .kit/jev-gold/replay.mjs builds
      // the same state from a sampled record. Its option list is the
      // labels in force, so the text names switch only where it is
      // offered, each with the description of the question as resolved
      // now, an admitted override's or the shipped entry's; the same
      // resolution is handed to the shadow call, so Haiku's text and
      // Jev's criteria carry one wording.
      const controllerHost = ctx.host();
      const controllerQuestion = await resolverOf(controllerHost)(CONTROLLER_DECISION);
      const summary = controllerStateText(
        facts,
        lastAnswer,
        statePendingPlans,
        classifyLabels,
        controllerQuestion.primitive === "choice" ? controllerQuestion.options : {},
      );
      // Where the controller question is named live, Jev is asked live
      // over the same label array and state as Haiku, and the two calls
      // are started together and awaited together, so the tick waits only
      // for whatever Jev takes beyond Haiku, bounded at the wait rule's
      // Jev figure for controller.tick. That row is the timer's own: no
      // hook meters this call, so the budget it holds under reads
      // unmetered and is not live, and a shadow fired from it keeps the
      // flat shadow bound. Haiku's classify is timer-side and off the
      // chain, so it is not held. Everywhere else this is null and the
      // step is Haiku, then Jev in shadow with Haiku's value. The branch
      // is tested here rather than left to liveAsk, whose not-live path
      // would journal a shadow call carrying no Haiku value. On the
      // not-live path a classify that throws reaches the tick's catch as
      // it always has. On the live path Haiku's classify is settled
      // rather than awaited bare, since liveAsk never rejects and Jev's
      // answer decides the tick: a Haiku throw beside an answered call
      // acts on Jev's label and logs controller_haiku_failed, and one
      // beside a failed call is rethrown, so the catch is that tick's one
      // record.
      const controllerBudget: HookBudget = { live: false, remainingMs: () => Infinity };
      const liveControllerCall = jevMode === "shadow" && jevLive.includes(CONTROLLER_DECISION)
        ? liveAsk(controllerHost, "controller.tick", controllerBudget, "controller", CONTROLLER_DECISION, classifyLabels, summary, jevMode, jevLive)
        : null;
      const haikuControllerCall = ctx.classifyController(summary, classifyLabels);
      let liveController: LiveAskResult | null = null;
      let decision: Awaited<typeof haikuControllerCall> | null;
      if (liveControllerCall === null) {
        decision = await haikuControllerCall;
      } else {
        const [live, haiku] = await Promise.all([
          liveControllerCall,
          haikuControllerCall.then(
            (value) => ({ ok: true as const, value }),
            (err: unknown) => ({ ok: false as const, err }),
          ),
        ]);
        liveController = live;
        if (haiku.ok) {
          decision = haiku.value;
        } else if (live === null || "reason" in live) {
          throw haiku.err;
        } else {
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "controller_haiku_failed",
            detail: `${g.id}: stamp ${live.stampId}, ${headPoints(safeErrorText(haiku.err), 150)}`,
          });
          decision = null;
        }
      }
      // D1: increment classify ledger
      sess.state.monitor.cost.classify.count += 1;
      sess.state.monitor.cost.classify.estTokens += estimateTokens(summary.length, 30);
      // D3: update call window (count the classify call)
      sess.state.monitor.cost.callWindow = bumpWindow(sess.state.monitor.cost.callWindow, Date.now());
      // Haiku's value, the one an agreement figure is read against: the
      // tick acts on each answer as given, with no rewrite between them.
      const haikuDecision = typeof decision === "string" ? decision : null;
      // The answer the tick acts on, and the stamp id of the controller
      // call the three joiners cite: the next score, the worker's ASK
      // marker and the nudged turn's acted outcome. The stamp is held
      // whatever it is: a null clears the previous tick's call, which is
      // what leaves each joiner citing the latest one.
      let chosen: string | null;
      let controllerStampId: string | null;
      if (liveController === null) {
        // The decision seam, in shadow. Jev is asked the same question
        // over the same option ids Haiku was just offered, and its answer
        // is journaled beside Haiku's. It sits after the ledger rather
        // than inside it because the ledger counts the Haiku call and
        // does not count this one.
        controllerStampId = shadowAsk(
          controllerHost,
          "controller",
          CONTROLLER_DECISION,
          classifyLabels,
          summary,
          jevMode,
          haikuDecision,
          async () => controllerQuestion,
        );
        chosen = haikuDecision;
      } else if ("reason" in liveController) {
        // Haiku's label is the tick's, with no shadow call beside it. A
        // seam reason has its own call line naming it, written by
        // liveAsk, and Haiku's label is joined to it. A `rejected` call
        // has none, since liveAsk's catch returns before any line is
        // written, so this decision is its only record, no outcome is
        // written against a call line that does not exist, and the
        // joiners cite no call either.
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "controller_fallback",
          detail: `${g.id}: reason ${liveController.reason}, stamp ${liveController.stampId}, split ${splitOf(liveController.stampId)}`,
        });
        if (liveController.reason !== "rejected" && haikuDecision !== null) {
          shadowOutcome(controllerHost, liveController.stampId, "haiku_decision", haikuDecision);
        }
        controllerStampId = liveController.reason === "rejected" ? null : liveController.stampId;
        chosen = haikuDecision;
      } else {
        // Jev's choice is the tick's decision, and Haiku's label is joined
        // to the live call, so the journal holds both answers for one
        // input as a shadow answer line does.
        if (haikuDecision !== null) {
          shadowOutcome(controllerHost, liveController.stampId, "haiku_decision", haikuDecision);
        }
        controllerStampId = liveController.stampId;
        chosen = liveController.answer.choice;
      }
      sess.jevScoreOutcomeStampId = controllerStampId;
      sess.jevAskMarkerOutcomeStampId = controllerStampId;
      // A verdict outside the labels offered is read as nudge, as a null
      // one is: the decider was handed a closed set, so any other string
      // is no decision, and leaving the tick without an actuator on it
      // would let the worker sit idle for the tick. Each answer in the
      // set acts as given: idle-gap-nudge sends the idle-gap text,
      // complete, offered on a task entry alone, completes the entry, and
      // switch takes the pending plan.
      let finalDecision: string = typeof chosen === "string" && classifyLabels.includes(chosen) ? chosen : "nudge";

      // A turn can open under the classify call above, and a worker inside
      // an open turn is not idle. A complete or a switch that finds one
      // open changes nothing and says so, as the nudge arm does. The
      // reading is taken again at each await that precedes a change: the
      // plan pick and the reason call before it, and the health run
      // before the complete arm's activation. The one await left
      // unfenced is the plan-document read inside
      // completeLeafReturningClosed, ahead of the completion itself.
      const skipForOpenTurn = (what = "not acted on"): boolean => {
        if (!turnIsOpen()) return false;
        sess.state.decisions.push({
          timestamp: tickTs,
          loop: "monitor",
          action: "controller_skipped_turn_in_flight",
          detail: `${g.id}: ${finalDecision} ${what}, turn in flight`,
        });
        return true;
      };
      // R6: switch, second Haiku call to pick a plan id.
      if (finalDecision === "switch" && pendingPlans.length > 0 && skipForOpenTurn()) {
        finalDecision = "skipped";
      } else if (finalDecision === "switch" && pendingPlans.length > 0) {
        const switchPrompt =
          `Choose which plan to switch to. Plans:\n` +
          pendingPlans.map((p) => `- ${p.id}: ${p.title}`).join("\n") +
          `\nReturn the plan id only.`;
        let switchRaw: unknown;
        let pickFailed = false;
        try {
          switchRaw = await ctx.completePlanSwitch(switchPrompt);
        } catch {
          // The plan-pick failed: the tick falls through to the plain
          // nudge, so no arm is left holding a decision it cannot act on.
          pickFailed = true;
          finalDecision = "nudge";
        }
        if (!pickFailed) {
          // A result with no text reads as an empty reply, which matches
          // no plan id and logs switch_failed below, after one line
          // naming the shape the engine handed back.
          const switchText = completionText(switchRaw);
          if (switchText === null) noteCompletionShape("plan-switch", switchRaw);
          const switchId = (switchText ?? "").trim().split(/\s/)[0];
          const target = pendingPlans.find((p) => p.id === switchId);
          // The decision seam, in shadow. This one site answers in free
          // text rather than from a label array, so the options in force
          // are the pending plan ids the prompt listed plus the catalog's
          // own "no_match", and Haiku's value is its reply where that is
          // exactly one of those ids and "no_match" where it is not.
          shadowAsk(
            ctx.host(),
            "plan-switch",
            PLAN_SWITCH,
            [...pendingPlans.map((p) => p.id), PLAN_SWITCH_NO_MATCH],
            switchPrompt,
            jevMode,
            target ? switchId : PLAN_SWITCH_NO_MATCH,
          );
          if (target && skipForOpenTurn()) {
            finalDecision = "skipped";
          } else if (target) {
            // The task returns to pending and the plan becomes the active
            // entry, in agent-state.ts's one switch write. The nudge
            // counters are the session's, so they reset here.
            switchToPlan(sess.state, g, target, Date.now());
            sess.nudgedAnswersWithoutStatus = 0;
            sess.nudgeCapRefusedFor = null;
            sess.lastNudgeAt = 0;
            // The decision stays switch, which is what the tick's record
            // names. No nudge goes out on this tick: the nudge arm reads
            // the entry the tick started on, now pending. The floor is
            // zero, so the next idle tick nudges the new plan.
          } else {
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "switch_failed",
              detail: `No pending plan matched id "${switchId}"`,
            });
            finalDecision = "nudge";
          }
        }
      }

      // Get a reason with a second complete call (for non-nudge decisions).
      // Item 3: an ask record must carry the worker's FULL question, so the
      // model's reason is kept whole (fullReason) for that purpose. The
      // 100-char slice (finalReason) exists only to keep the decision-log
      // detail line terse; it must never be the text a reader sees as "the
      // question asked" - that was the earlier defect (a reader seeing a
      // fragment cut off mid-word).
      let finalReason = "";
      let fullReason = "";
      // Only a complete carries a reason: both nudges say why in their own
      // text, and a switch is explained by the plan it takes up, so a
      // reason call would spend a completion on each.
      if (finalDecision === "complete" && skipForOpenTurn()) {
        finalDecision = "skipped";
      }
      if (finalDecision === "complete") {
        try {
          const reason = await ctx.completeReason(finalDecision, summary);
          // D1: increment reason ledger
          sess.state.monitor.cost.reason.count += 1;
          sess.state.monitor.cost.reason.estTokens += estimateTokens(summary.length, 30);
          // D3: update call window (count the reason call)
          sess.state.monitor.cost.callWindow = bumpWindow(sess.state.monitor.cost.callWindow, Date.now());
          // A result with no text leaves the reason empty, and the tick's
          // decision reads "no reason" as it does when the call throws,
          // after one line naming the shape the engine handed back.
          const reasonText = completionText(reason);
          if (reasonText === null) noteCompletionShape("controller-reason", reason);
          fullReason = (reasonText ?? "").trim().replace(/\*{1,2}/g, "");
          finalReason = headPoints(fullReason, 100);
        } catch { /* reason call failed; non-fatal */ }
      }

      sess.state.decisions.push({
        timestamp: tickTs,
        loop: "monitor",
        action: "controller_tick",
        detail: `${g.id}: ${finalDecision}: ${finalReason || "no reason"} (idle ${idleDisplay})`,
      });

      // Actuate (controller only: actuators 2 to 4 of the four in the file
      // header, since context injection, the first, is always on). Whether
      // this is the idle-gap nudge, whose text hooks/index.ts's submitNudge carries. The
      // identifier is the anchor test-personas/injection-ledger.mjs's
      // extractNudgeFrames reads the two nudge frames by.
      const idleGapConverted = finalDecision === "idle-gap-nudge";
      if ((finalDecision === "nudge" || idleGapConverted) && g.status === "active") {
        // A nudge wakes an idle worker, and a worker inside an open turn is
        // not idle, so no nudge is sent while a turn is open. The tick's
        // in-flight check passes synchronously while the classify call that
        // follows is async, so a turn can open underneath a tick already on
        // its way to this line. That is why the open-turn reading is taken
        // again here rather than trusted from the top of the tick. A
        // submission made here would not reach the running turn at all. It
        // is queued and runs once the session is idle, so it arrives as
        // part of the next turn's prompt, one identical copy per tick,
        // rather than waking anything.
        if (turnIsOpen()) {
          sess.state.decisions.push({
            timestamp: tickTs,
            loop: "monitor",
            action: "nudge_skipped_turn_in_flight",
            detail: `${g.id}: idle ${idleDisplay}, turn in flight`,
          });
        } else if (ctx.promptsHeld()) {
          // Where the plugin holds its prompts no nudge goes out and the
          // floor stays unspent.
        } else if (now - sess.lastNudgeAt >= nudgeFloorMs) {
          // Nudge floor.
          // AK2: Guard only (silent). The nudge-cap check before classify already handles the cap.
          // If we reached here, the cap was not latched at the pre-classify check.
          if (nudgeCapped) {
            return;
          }
          // The nudge's text, floor stamp, expected-turn entry and submit are
          // one synchronous region in hooks/index.ts's submitNudge, since
          // test-personas/injection-ledger.mjs reads that text from that file.
          const { nudgeOutcome, unlinedAnswers } = await ctx.submitNudge(g, idleGapConverted, idleDisplay, controllerStampId);
          if (!nudgeOutcome.ok) {
            // Non-fatal, as every actuator failure here is. It is recorded
            // because the floor was already spent in hooks/index.ts's submitNudge, so a refused submit
            // costs a whole nudge window and would otherwise leave nothing
            // anywhere saying the worker went un-nudged. No nudged turn is
            // coming, so its entry has left the list: left in, the tick's
            // next delivery turn would open as the nudge and lose its stamp.
            sess.state.decisions.push({
              timestamp: tickTs,
              loop: "monitor",
              action: "nudge_failed",
              detail: headPoints(`${g.id}: submit ${nudgeOutcome.how}, floor already spent: ${nudgeOutcome.reason}`, 200),
            });
            // No nudged turn is coming, so the controller call's acted
            // outcome is none, written at once, and the stamp submitNudge held
            // is released where it still names this call.
            if (sess.jevActedStampId === controllerStampId) sess.jevActedStampId = null;
            if (controllerStampId !== null) shadowOutcome(controllerHost, controllerStampId, "acted", "none");
          }
          if (nudgeOutcome.ok) {
            // D1: increment nudge ledger (count only, no token estimate)
            sess.state.monitor.cost.nudge.count += 1;
            // D3: update nudge window
            sess.state.monitor.cost.nudgeWindow = bumpWindow(sess.state.monitor.cost.nudgeWindow, now);
            sess.state.decisions.push({
              timestamp: tickTs,
              loop: "monitor",
              action: "nudge_sent",
              detail: `${g.id}: idle ${idleDisplay}, nudged answers without a status line: ${unlinedAnswers}`,
            });
          }
        } else {
          // The decider said nudge and the floor held. This is the ordinary
          // outcome for the second of two ticks alive at once, and it is
          // recorded so that a quiet stretch reads as the floor doing its
          // job rather than as the decider never having run.
          sess.state.decisions.push({
            timestamp: tickTs,
            loop: "monitor",
            action: "nudge_skipped_floor",
            detail: `${g.id}: idle ${idleDisplay}, floor not elapsed`,
          });
        }
      } else if (finalDecision === "complete" && g.status === "active" && skipForOpenTurn()) {
        // Nothing is completed or activated under an open turn.
      } else if (finalDecision === "complete" && g.status === "active" && ctx.promptsHeld()) {
        // Nor where the plugin holds its prompts, since a completion here
        // queues its [MEMORY CHECK] turn; the entry stays active for the
        // next session or the hold's end.
      } else if (finalDecision === "complete" && g.status === "active") {
        // R3: use completeLeaf + activateNext.
        const completedId = g.id;
        const closedIds = await ctx.completeLeafReturningClosed(completedId, finalReason || "controller complete");
        const verdicts = closedPlanVerdicts(sess.state, closedIds);
        // E2: health run at completeLeaf site (controller complete).
        await ctx.runHealth(completedId);
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "completed_by_controller",
          detail: `${completedId}: ${finalReason || "controller complete"}${verdicts}`,
        });
        // Where a turn was refused under the awaits above, the check goes on
        // the owed list, which a turn end sends once no hold stands.
        if (refusalHeldNow(ctx)) sess.memoryChecksOwed.push({ goalId: completedId, title: g.title, goalIds: closedIds });
        else ctx.queueMemoryCheck(expectedTurns, completedId, g.title, closedIds);
        // R3: activate next, unless a turn opened under the health run
        // above. The entry stays complete, and the next idle tick, which
        // finds no active entry, activates pending work.
        if (!skipForOpenTurn("activation skipped")) {
          const nextId = activateNext(sess.state, completedId);
          ctx.activate(nextId, `${completedId} complete`);
        }
        // L11: plan completion is a log line, not a speech.
        try { ctx.log(`Agentic: ${completedId} plan complete (controller)`); } catch { /* non-fatal */ }
        try { ctx.status(""); } catch { /* non-fatal */ }
      }

      // Visible status line while a goal is actively driving.
      const currentActive = sess.state.activeGoalId
        ? sess.state.goals.find((x) => x.id === sess.state.activeGoalId)
        : null;
      if (currentActive && currentActive.status === "active") {
        // A plan entry has no round budget, so its status line carries
        // no round text.
        const roundText = isPlanEntry(sess.state, currentActive)
          ? ""
          : ` | round ${currentActive.completedRounds}/${currentActive.maxRounds}`;
        try {
          ctx.status(`Goal: ${headPoints(currentActive.title, 50)} | ${currentActive.kind} | ${currentActive.id}${roundText}`);
        } catch { /* non-fatal */ }
      }

      // Persist (owner only, guarded write).
      sess.state.updatedAt = Date.now();
      await ctx.persist();
    } catch {
      // Controller tick failed; non-fatal.
    }
  });
}

// The start of the turn open now, as the stall line's rule reads it, or null
// where none is open.
function openTurnStartOf(ctx: TickContext): number | null {
  return ctx.turnIsOpen() ? ctx.sess.turnStartedAt : null;
}

// The stall line's one site (hooks/run-lines.ts), run from hourLineTick for
// the active leaf's plan holder where stallLineOwed read true at `now`: a
// turn is open and RUN_LINE_HOUR_MS has passed since the later of its start
// and the session's last tool call. It follows the hour line's discipline at
// the tick. The in-flight mark the hour sites share is taken with the kind
// stall before any await, so no hour send overlaps this one, a mark standing
// from another send ends the try with stallAt unmoved, and a stale mark this
// send leaves is settled as a stall line. The try's mark, stallAt, is set
// and stored before the send, so one stall is tried once, and a mark the
// store did not take is taken back with nothing sent, so a later tick tries.
// That write is an await a tool call or a turn's end or start can land
// under, so the owed rule is read again on a fresh clock against the stallAt
// that stood before this try, and a line no longer owed is not sent, the
// stored mark standing. The text counts its minutes on that fresh clock.
// A send that returns after another taker settled its stale mark and
// replaced it moves threadAt alone, as sendStallLine states. What the send
// left rides a second store write, and one the store refuses leaves that
// state in memory for the next write. Runs under hourLineTick's catch.
async function stallLineTick(ctx: TickContext, holder: GoalNode, run: RunLines, planPath: string, now: number): Promise<void> {
  const { sess } = ctx;
  const inFlight = ctx.hourLineInFlight();
  const markAt = takeHourLineMark(inFlight, run, holder.id, "stall", holder.chapterCount ?? 0, holder.sectionCount ?? 0, Date.now(), sess.state.decisions);
  if (markAt === null) return;
  try {
    const previousStallAt = run.stallAt;
    run.stallAt = now;
    let marked = false;
    try {
      marked = await ctx.persistOrRollBack(() => {
        if (run.stallAt === now) run.stallAt = previousStallAt;
      });
    } catch { /* the store refused; the mark is taken back and a later tick tries */ }
    if (!marked) return;
    const sendAt = Date.now();
    const turnStartedAt = openTurnStartOf(ctx);
    if (turnStartedAt === null
      || !stallLineOwed(holder === activeLeafHolderOf(sess.state), run.closedAt === undefined, previousStallAt, turnStartedAt, sess.lastToolCallAt, sendAt)) return;
    const chapters = holder.chapterCount ?? 0;
    const sections = holder.sectionCount ?? 0;
    const text = stallLineText(runLineTitleOf(run.title, planPath), chapters, sections, stallSince(turnStartedAt, sess.lastToolCallAt), sendAt);
    sess.state.decisions.push(await sendStallLine(ctx.toolCall, run, holder.id, text, chapters, sections, () => Date.now(), () => inFlight.get(holder.id)?.at === markAt));
  } finally {
    releaseHourLineMark(inFlight, holder.id, markAt);
  }
  // Reached only once the send settled, since every exit above it returns
  // before this write or throws to the caller's catch.
  try { await ctx.persist(); } catch { /* the store refused; the state above waits in memory */ }
}

// The hour line's tick site (hooks/run-lines.ts), run on every tick of the
// owner session in a worker session, turn open or not. A holder owes the
// line where it is the plan holder of the tree's active leaf, its run is
// open, its place differs from the place its last taken hour line told, and
// RUN_LINE_HOUR_MS has passed with no line recorded. It is sent
// only where the session shows work, a turn open for RUN_LINE_TURN_GRACE_MS
// or a top-level agent running, so a waiting session, or one whose turn the
// operator's message has just opened, is never said to be running, and
// only where the tick has not tried inside the same span. The try's mark,
// tickAt, is set and stored before the send, so
// an overlapping tick sends nothing, and a mark the store did not take is
// taken back with nothing sent, so a later tick tries. The mark's write is
// an await another tick, a turn end or a reply call can land under, so the
// owed rule is read again on a fresh clock once the mark is stored, and a
// line no longer owed is not sent, the stored mark standing. The text
// counts its minutes on that fresh clock. A send not taken, by a throw or
// a returned deny or tool error, raises unsent and leaves threadAt, and the
// stored mark holds this site while the turn-end site can still send the
// line. The in-flight mark the two sites share (hourLineInFlight) is read
// before tickAt is set, set before the mark's write, and cleared once the
// send settles or the try stops short of it, so a turn end landing while
// this send is in flight sends nothing, and a tick finding the turn end's
// send in flight stands down with tickAt unmoved. A mark older than
// RUN_LINE_MARK_STALE_MS counts as absent, settled as one unsent, and each
// site clears only the mark it set. What the send left rides
// a second store write, and one the store refuses leaves that state in
// memory for the next write.
//
// The place decides whether the line is owed at all: a holder whose last
// taken hour line told the place it is in owes none, and the minutes count
// from the last line recorded on the thread in any run of the tree. With a
// turn open the line is also not sent once the stall span has passed, so a
// turn with no tool call for RUN_LINE_HOUR_MS is never said to be running.
// That test is read again with the owed rule after the mark's write, so a
// write that crosses the span sends nothing.
//
// The stall line is checked first, for the active leaf's plan holder with a
// turn open, and a holder whose stall line is owed gets no hour line at that
// tick, whether the stall line was sent or not. Only that holder can owe an
// hour line, so the tick ends there. The whole body
// sits under one catch that logs, so nothing here throws into the tick.
async function hourLineTick(ctx: TickContext): Promise<void> {
  const { sess } = ctx;
  try {
    if (!sess.isOwner) return;
    if (!isWorkerSession(sess.persona, ctx.coordinatorPersona, ctx.architectPersona, sess.state.goals.find((g) => g.parentId === null)?.source)) return;
    const now = Date.now();
    const leafHolder = activeLeafHolderOf(sess.state);
    if (leafHolder?.runLines !== undefined && leafHolder.planPath
      && stallLineOwed(true, leafHolder.runLines.closedAt === undefined, leafHolder.runLines.stallAt, openTurnStartOf(ctx), sess.lastToolCallAt, now)) {
      await stallLineTick(ctx, leafHolder, leafHolder.runLines, leafHolder.planPath, now);
      return;
    }
    // The hour line's owed rule for `holder` at `at`, on the tree as it
    // stands at the call.
    const hourOwed = (holder: GoalNode, run: RunLines, at: number): boolean =>
      hourLineOwed(holder === activeLeafHolderOf(sess.state), run, hourPositionOf(holder.chapterCount ?? 0, holder.sectionCount ?? 0), threadLineAt(sess.state.goals), ctx.lastReplyCallAt(), at);
    const owed = sess.state.goals.filter((g) => g.runLines !== undefined && g.planPath
      && hourOwed(g, g.runLines, now) && !hourLineHeld(g.runLines.tickAt, now));
    if (owed.length === 0) return;
    if (ctx.turnIsOpen()
      ? !hourLineTurnShowsWork(sess.turnStartedAt, now) || stallSpanPassed(sess.turnStartedAt, sess.lastToolCallAt, now)
      : !(await ctx.liveTopLevelAgentRunning())) return;
    for (const holder of owed) {
      const run = holder.runLines;
      // Read again, since the agent read and an earlier holder's send are
      // awaits another tick or a turn end can settle the line under.
      if (run === undefined || !holder.planPath || !hourOwed(holder, run, now) || hourLineHeld(run.tickAt, now)) continue;
      // Another send for this holder is in flight, the turn end's of this
      // line among them: the tick stands down before it sets tickAt, so it
      // spends none of its hour. A mark older than RUN_LINE_MARK_STALE_MS is
      // settled as unsent and replaced by this site's own.
      const inFlight = ctx.hourLineInFlight();
      const markAt = takeHourLineMark(inFlight, run, holder.id, "hour", holder.chapterCount ?? 0, holder.sectionCount ?? 0, Date.now(), sess.state.decisions);
      if (markAt === null) continue;
      try {
        const previousTickAt = run.tickAt;
        run.tickAt = now;
        let marked = false;
        try {
          marked = await ctx.persistOrRollBack(() => {
            if (run.tickAt === now) run.tickAt = previousTickAt;
          });
        } catch { /* the store refused; the mark is taken back and a later tick tries */ }
        if (!marked) continue;
        const sendAt = Date.now();
        if (!hourOwed(holder, run, sendAt)
          || (ctx.turnIsOpen() && stallSpanPassed(sess.turnStartedAt, sess.lastToolCallAt, sendAt))) continue;
        const chapters = holder.chapterCount ?? 0;
        const sections = holder.sectionCount ?? 0;
        const text = hourLineText(runLineTitleOf(run.title, holder.planPath), chapters, sections, hourLineSince(run, threadLineAt(sess.state.goals), ctx.lastReplyCallAt()), sendAt);
        // A send that returns after another taker settled its stale mark and
        // replaced it raises hours and moves threadAt but writes no place, as
        // sendHourLine states, so it never undoes the newer send's place.
        sess.state.decisions.push(await sendHourLine(ctx.toolCall, run, holder.id, text, chapters, sections, () => Date.now(), () => inFlight.get(holder.id)?.at === markAt, () => { /* the stored tickAt is this site's hold */ }));
      } finally {
        releaseHourLineMark(inFlight, holder.id, markAt);
      }
      // Reached only once the send settled, since every exit above it
      // continues past this write or throws to the outer catch.
      try { await ctx.persist(); } catch { /* the store refused; the state above waits in memory */ }
    }
  } catch (err) {
    try { ctx.log(`Agentic: the hour line's tick check stopped: ${safeErrorText(err)}`); } catch { /* non-fatal */ }
  }
}

// The acts of the first tick or turn end at or past CHECKPOINT_HOLD_MS after
// a saved restart request that no supervisor acted on, after which the
// session runs as it did before the request. They run once: the latch
// checkpointRestartUntaken sets is spent at this call whatever follows. Where
// the session still holds the persona that wrote the request, they push the
// one restart_untaken decision and take this session's restart_requested
// decision back out of the ring (withdrawCheckpointRequest), both for the
// caller's next save, so a supervisor that reads the store later finds no
// request to act on. A withdrawal that finds no decision while a request was
// held is logged. They then write the hand-over file again with
// restartRequested false, through the writer the saving turn end marks it
// with, since the session works on past this point and the note would be a
// false account of it. A note that is absent, unreadable, another persona's
// or another session's is left as it is and logged, and so is a write that
// fails. Where the session has switched to another persona since the save,
// they write nothing, since the state in hand is that persona's record, and
// log that the first persona's request stays in its store. Returns the
// state object they edited, so the caller saves it, or null where they
// edited none. The caller logs a save that returns false or throws, and one
// after which the session holds another state object, since the save then
// wrote that state and not the edited one; none is tried again.
export async function checkpointRestartUntakenActs(deps: Pick<TickContext, "checkpoint" | "sess" | "readHandoverNote" | "writeHandoverNote" | "log">, now: number): Promise<SessionState["state"] | null> {
  const untaken = checkpointRestartUntaken(deps.checkpoint, now);
  if (untaken === null) return null;
  const requestPersona = deps.checkpoint.requestPersona;
  if (requestPersona !== null && requestPersona !== deps.sess.persona) {
    deps.checkpoint.request = null;
    try { deps.log(`Agentic: checkpoint restart untaken; this session now holds ${deps.sess.persona}, so nothing was written and ${requestPersona}'s restart request stays in its store`); } catch { /* non-fatal */ }
    return null;
  }
  const state = deps.sess.state;
  const request = deps.checkpoint.request;
  state.decisions.push(untaken);
  if (!withdrawCheckpointRequest(deps.checkpoint, state.decisions) && request !== null) {
    try { deps.log("Agentic: checkpoint restart untaken; no restart_requested decision in the session's state matched the saved request, so none was withdrawn"); } catch { /* non-fatal */ }
  }
  try {
    const clear = handoverRestartClearOf(await deps.readHandoverNote(), deps.sess.persona, deps.sess.mySessionId);
    if ("reason" in clear) {
      try { deps.log(`Agentic: checkpoint restart untaken; the hand-over note was left as it is: ${clear.reason}`); } catch { /* non-fatal */ }
    } else {
      await deps.writeHandoverNote(clear.note);
    }
  } catch (err) {
    try { deps.log(`Agentic: checkpoint restart untaken; clearing the hand-over note's mark failed: ${headPoints(safeErrorText(err), 150)}`); } catch { /* non-fatal */ }
  }
  return state;
}

// The tick: the bound's acts where the hold's bound has passed, the hour
// line's check, the always part, then, where this session owns the persona,
// no turn is open and no checkpoint restart is under way, the idle part.
export async function controllerTick(ctx: TickContext): Promise<void> {
  const { cfg, expectedTurns, turnIsOpen } = ctx;
  // The first tick past CHECKPOINT_HOLD_MS after a saved restart request
  // that no supervisor acted on makes the bound's acts
  // (checkpointRestartUntakenActs) and saves them. The hold has lifted by
  // then, so this tick and every later one submit as they would with no
  // request. The save is attempted once rather than depended on, as the
  // always part's are: where it returns false or throws, or the session
  // holds another state object once it settles, the log says the save was
  // not confirmed and the request may stay in the store.
  const untakenState = ctx.sess.isOwner ? await checkpointRestartUntakenActs(ctx, Date.now()) : null;
  if (untakenState !== null) {
    let fault = "the store write returned false";
    let saved = false;
    try { saved = await ctx.persist(); } catch (err) { fault = `the store write failed: ${headPoints(safeErrorText(err), 150)}`; }
    if (saved && ctx.sess.state !== untakenState) { saved = false; fault = "the session's state was replaced before the save settled"; }
    if (!saved) {
      try { ctx.log(`Agentic: checkpoint restart untaken; ${fault}, so the save of restart_untaken and the request's withdrawal is not confirmed and the request may stay in the store`); } catch { /* non-fatal */ }
    }
  }
  await hourLineTick(ctx);
  if (!(await alwaysTick(ctx))) return;
  // 2. In-flight check: the idle part runs with no turn open.
  if (turnIsOpen()) return;
  // The memory drain runs ahead of the idle part, so a persona with no
  // active goal leaf, or one held at the planning gate, still writes the
  // record it owes: every early return inside idleTick sits behind this
  // call. The always part's owner check has run, so the drain is the
  // owner's alone. A turn can open while the drain awaits its model, so
  // the open-turn check runs again before the idle part.
  await ctx.drainMemoryOwed();
  if (turnIsOpen()) return;
  // The ask brief drain follows on the same terms: owner only, no turn
  // open, ahead of every early return inside idleTick, and the open-turn
  // check runs again after its fork.
  await ctx.drainAskBriefOwed(cfg, expectedTurns);
  if (turnIsOpen()) return;
  // Where a checkpoint restart is under way the idle part does not run, since
  // the supervisor is about to stop the session: each record, routine, nudge
  // and notice waits in the store for the next session, or for the first tick
  // past the hold's bound. The idle part's bookkeeping pauses with it: the
  // inbox drain's idle-tick count and overrun clear, the tick count and its
  // cost_summary line, the expired-record sweep and the channel window roll,
  // and the claims reads' collection of stale commons entries.
  //
  // The hold after refused turns does not skip it. That hold has no time
  // bound and ends at an answered turn, so the bookkeeping must go on under
  // it, and the idle part is where the refused session is reported. Every
  // path in the idle part that submits a prompt therefore reads
  // ctx.promptsHeld() itself, before it claims or marks what it submits. The
  // three [KAIZEN] announcements and the memory check of an entry the tick
  // completed await more after that read, so each reads the refusal hold again
  // right before its submit (refusalHeldNow). Some gaps stay. A path that marks
  // its item and then awaits a store write still submits where a hold rises
  // during that write. A prompt submitted while a turn is open waits for that
  // turn's end, so it still opens a turn where that end is the refusal that
  // raises the hold. A checkpoint restart that begins during the four paths'
  // awaits does not stop them, as the comment above checkpointPromptsHeld in
  // hooks/checkpoint-restart.ts states.
  if (ctx.checkpointHeld()) return;
  await idleTick(ctx);
}

// Reports a session the model keeps refusing: one line to the operator's
// thread and one record to the coordinator persona. The record is tried at the
// first try alone, and a write that was refused or failed is not made again.
// The line is tried until the relay takes it, REFUSAL_WAIT_MS apart and
// REFUSAL_TELL_TRIES_MAX times at most. Each run that reports writes one
// refusal_hold decision. A run stopped after its first save writes none.
// Nothing here throws, so a failed report costs the tick none of its later
// branches.
//
// Where a turn opened before the record's write, the run ends there and takes
// its try back, so a later idle tick makes the whole report as its first. Where
// a turn was answered before that write, the hold is over, so the run ends there
// too, with nothing to report and no try to take back.
//
// The try is counted before the first await, so a tick beside this one makes
// no second one, and saved before the first send, so a plugin reload during a
// slow send reads it as made. A turn end puts a new streak object in the
// state, so the outcome goes to the streak the state holds after the post, and
// only where the hold still stands for this session. A try is taken back on the
// streak held then too, and only where that streak still carries this run's own
// count and time, so a try another tick made since stays counted. No await
// stands between that reading and the change, and nothing is changed after the
// save, so a try that starts during the save stays counted as well.
async function tellRefusedSession(ctx: TickContext): Promise<void> {
  const { sess } = ctx;
  const streak = sess.state.monitor.env.refusals;
  const now = Date.now();
  if (ctx.turnIsOpen() || !refusalTellingDue(streak, sess.mySessionId, now)) return;
  const triedBefore = streak.triedAt;
  streak.tries += 1;
  streak.triedAt = now;
  const tryNumber = streak.tries;
  const category = streak.category;
  // A false return is a persona this session gave up, or a switch of its own
  // that did not settle, so the report is no longer this session's to make. A
  // turn answered during the save ended the hold, and there is nothing to
  // report.
  try {
    if (!(await ctx.persist())) return;
  } catch { /* the store refused; the count above holds in memory */ }
  if (!refusalHeldNow(ctx)) return;
  const recordOutcome = tryNumber === 1 ? await tellCoordinator(ctx, category) : "the coordinator record was tried at the first try alone";
  if (recordOutcome === null) {
    const held = sess.state.monitor.env.refusals;
    if (!refusalHoldStands(held, sess.mySessionId) || held.tries !== tryNumber || held.triedAt !== now) return;
    held.tries = tryNumber - 1;
    held.triedAt = triedBefore;
    try { await ctx.persist(); } catch { /* the store refused; the count taken back holds in memory */ }
    return;
  }
  let refusal: string | null;
  try {
    const refused = runLineRefusalOf(await ctx.toolCall({ tool: RUN_LINE_TOOL, message: scrubText(refusalTextOf(REFUSAL_THREAD_TEXT, category)).text }));
    refusal = refused === null ? null : headPoints(safeErrorText(refused), RUN_LINE_ERROR_MAX_CHARS);
  } catch (err) {
    refusal = headPoints(safeErrorText(err), RUN_LINE_ERROR_MAX_CHARS);
  }
  const current = sess.state.monitor.env.refusals;
  if (refusalHoldStands(current, sess.mySessionId) && (refusal === null || tryNumber >= REFUSAL_TELL_TRIES_MAX)) current.toldAt = Date.now();
  sess.state.decisions.push({
    timestamp: Date.now(),
    loop: "monitor",
    action: "refusal_hold",
    detail: `this session's last turns were refused, so its prompts are held; thread line try ${tryNumber} of ${REFUSAL_TELL_TRIES_MAX}: ${refusal === null ? "taken" : `refused: ${refusal}`}; ${recordOutcome}`,
  });
  try { await ctx.persist(); } catch { /* the store refused; the decision waits in memory */ }
}

// Writes the refused session's one record to the coordinator persona and
// returns what became of it, for the decision. The default persona has no road
// to the coordinator persona, a session holding that persona does not write to
// itself, and the reach rule decides for the rest. The open-turn reading is
// taken again right before the write, since an agentic_say in a turn that
// opened under the reach check takes the highest sequence under this session's
// id as this write does. The hold is read again there too, since a turn answered
// under the reach check ended it, and the record would name a session that works
// as refused. Where a turn is open or the hold is over, no record is written and
// the return is null, which says the write was never tried.
async function tellCoordinator(ctx: TickContext, category: string | null): Promise<string | null> {
  const { sess, coordinatorPersona, architectPersona } = ctx;
  if (sess.persona === "default") return "no coordinator record: the default persona has no road to a coordinator persona";
  if (sess.persona === coordinatorPersona) return "no coordinator record: this session holds the coordinator persona";
  try {
    if (!await mayReachPersona(ctx.commonsStore(), ctx.liveness(), coordinatorPersona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs)) {
      return `no coordinator record: the reach rule refuses this session's write to '${coordinatorPersona}'`;
    }
    if (ctx.turnIsOpen() || !refusalHeldNow(ctx)) return null;
    const sent = await sendPluginRecord(ctx.commonsStore(), coordinatorPersona, sess.mySessionId, scrubText(refusalTextOf(REFUSAL_COORDINATOR_TEXT, category)).text, { host: ctx.host() });
    return `coordinator record ${sent.id} written`;
  } catch (err) {
    return `no coordinator record: the write failed: ${headPoints(safeErrorText(err), RUN_LINE_ERROR_MAX_CHARS)}`;
  }
}
