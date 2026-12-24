// The turn.complete body: what the handler's try block in hooks/index.ts
// runs at every turn end of an armed session, from the delete of the turn's
// open entry to the completion drain. It takes the TurnCompleteContext that
// hooks/index.ts builds at each completion, over SharedHandlerState, the
// fields it shares with the tick and tool-call bodies. The context keeps the
// engine calls, the two model calls with their scrub, the reply backstop's
// submit and the register-scope values behind closures, so this module
// never receives the engine object and holds no state of its own.
import { ASKS_OPEN_BLOCKING_MAX, ASKS_OPEN_MAX, ASK_TITLE_TURN_BUDGET, activateNext, applyTurnToErrors, closedPlanVerdicts, headPoints, openAsksOnLiveEntries, openBlockingAsks, planHolderOf, planVerdictSuffix, reapTurnRecords, stampAskBriefTurnEnd, takeFreeTurn, type AgentState, type GoalNode, type TurnRecordStamp } from "./agent-state";
import type { liveAsk as liveAskFromModule, openLedgerAsk as openLedgerAskFromModule, openWorkerAsk as openWorkerAskFromModule, shadowAsk as shadowAskFromModule, shadowAskPlanHealth as shadowAskPlanHealthFromModule, shadowOutcome as shadowOutcomeFromModule, withdrawLiftedAskBy as withdrawLiftedAskByFromModule } from "./ask-layer";
import { meterSessionKnown } from "./beat";
import type { ChannelSender, ExpectedTurn, SubmitOutcome } from "./channel-text";
import type { ProvenHoldReading } from "./proven-record";
import { CHECKPOINT_FLOOR_PERCENT, CHECKPOINT_REQUEST_DETAIL_PREFIX, checkpointPromptsHeld, decideCheckpointRestart, type CheckpointMemory } from "./checkpoint-restart";
import type { CommonsStore } from "./commons";
import type { CompactionPassState } from "./compaction-pass";
import { deliveredRecordText } from "./context-assembly";
import { TURN_BUDGET_PAUSED_REASON, TURN_BUDGET_REASON, turnBudgetAskText } from "./goal-persona";
import { checkpointRestartUntakenActs, type SharedHandlerState } from "./controller-tick";
import { meterTurnLine, type MeterTurnInput } from "./cost-ledger";
import { ASK_MARKER_VALUE, splitOf, type EventDetailValue } from "./decision-journal";
import type { HoldTimeout } from "./decision-seam";
import { handoverRestartMarkOf, type HandoverNote } from "./handover";
import type { noteMemoryOwedDropped as noteMemoryOwedDroppedFromModule, notePairDraftsDropped as notePairDraftsDroppedFromModule } from "./drains";
import type { PluginHost } from "./host";
import { answeredOrThrow, type HookBudget, type LiveAskResult } from "./jev-live";
import { sectionClosedDetailOf, type KitEventKind } from "./kit-events";
import { MEMORY_OWED_MAX, pushMemoryOwed } from "./memory-writer";
import { chainReprompt, openRepromptWindow, repromptIsOwed } from "./mid-turn-reprompt";
import { listInboxRecords, parseStoreRecord, writeReplyRecord, type InboxRecord } from "./operator";
import type { PlanRecordReading } from "./plan-record";
import { PLAN_HEALTH_RECENT_MAX, PLAN_HEALTH_TEXT_MAX, isPlanEntry } from "./plan-route";
import { MEMORY_KIND, MEMORY_KIND_LABELS, RECORD_OUTCOME_TURNS, SCORER_LABELS, SCORER_LABELS_AFTER_NUDGE, STEP_EFFORT_OPTIONS, TURN_SCORE, kaizenLine, turnOpeningText, turnScoreStateText } from "./question-catalog";
import { PROMPT_HEAD_MAX, memqKindOf } from "./recall-text";
import type { closeTurnRecordAtTurnEnd as closeTurnRecordAtTurnEndFromModule, promotePlanTouchingRecord as promotePlanTouchingRecordFromModule } from "./records";
import { scrubText } from "./redactor";
import { REFUSED_RETURNS_MAX, applyTurnToRefusals, promptHoldOf, type PromptHold } from "./refusal-hold";
import { RUN_LINE_BY_PLUGIN, RUN_LINE_BY_TURN, RUN_LINE_ERROR_MAX_CHARS, RUN_LINE_TOOL, activeLeafHolderOf, hourLineHeld, hourLineOwed, hourLineSince, hourLineText, hourPositionOf, isWorkerSession, newRunLines, releaseHourLineMark, runLineDetailOf, runLineMomentOf, runLineRefusalOf, runLineText, runLineTitleOf, runLineUnsentOf, runOpens, sendHourLine, takeHourLineMark, threadLineAt, type HourLineMark } from "./run-lines";
import { KAIZEN_LONG_TURN_MS } from "./self-review";
import { skillPickSettle } from "./skill-pick";
import { safeErrorText } from "./text";
import { stepWatchOf, turnScoreToolsOf, turnToolActivityText, type TurnToolFlags } from "./turn-state-text";
import { ASK_TURN_MAX, askMarkerQuestionsOf, askQuestionKey, askRecommendOf, ownAskStands, readStatusLine } from "./worker-ask";
import type { TurnCompleteInput } from "claude-code";

// The parameters of a module function after its deps argument, so a
// context field over an ask-layer, records or drains wrapper carries that
// wrapper's own parameter list.
type AfterDeps<F> = F extends (deps: any, ...rest: infer R) => any ? R : never;

// What hooks/index.ts hands the turn-end body, over the fields it shares
// with the tick and tool-call bodies. The engine's verbs; the two model
// calls, each kept in hooks/index.ts with its scrub; the host adapters,
// built at each call as the body built them; the helpers that take the
// engine object; the reply backstop's submit, kept in hooks/index.ts for the
// tests that read its source; the helpers and values that cross by
// reference; the hook budget this completion runs under; and the getters
// and setters over the `let`s the body shares with the other handlers, each
// read or written at the point the body read or wrote the `let`.
export interface TurnCompleteContext extends SharedHandlerState {
  log: (line: string) => void;
  status: (text: string) => void;
  toast: (text: string) => void;
  toolCall: (args: { tool: string; message: string }) => Promise<unknown>;
  classifyTurnScore: (state: string, labels: readonly string[]) => Promise<string | undefined | HoldTimeout>;
  classifyMemoryKind: (state: string) => Promise<string | undefined | HoldTimeout>;
  host: () => PluginHost;
  commonsStore: () => CommonsStore;
  stampTurnEndBeat: (at: number) => Promise<void>;
  meterTurnComplete: (facts: MeterTurnInput) => Promise<void>;
  submitReplyBackstop: (answer: string) => Promise<SubmitOutcome>;
  // The [MID-TURN MESSAGE] re-prompt over the carried window, which opens
  // at the closing turn's start stamp where no earlier one is still open,
  // handed the closing turn's end stamp too, the bound a link only a queued
  // line booked carries up to; hooks/index.ts wires it over
  // hooks/mid-turn-reprompt.ts.
  queueMidTurnReprompt: (turnStartedAt: number, turnEndedAt: number) => Promise<void>;
  openWorkerAsk: (...args: AfterDeps<typeof openWorkerAskFromModule>) => ReturnType<typeof openWorkerAskFromModule>;
  // The store write, handed an optional rollback for a value the caller
  // advanced for this write; hooks/index.ts's persist states when it runs.
  persist: (rollBackOnYield?: () => void) => Promise<boolean>;
  activate: (nextId: string | null, reason: string) => void;
  runHealth: (forNodeId: string | null) => Promise<void>;
  // `held` is the pass-hold reading that released `id`, where `id` is a plan
  // holder, and its mark is taken from it.
  completeLeafReturningClosed: (id: string, note: string, held?: ProvenHoldReading) => Promise<string[]>;
  // Reads plan holder `plan`'s pass hold and puts the plan to it: provenHold
  // set where the hold stands and deleted otherwise, and a skip logged where
  // `completing` is true. putProvenHold in hooks/index.ts, with the turn-end
  // pass's memory of the files it read.
  provenHold: (plan: GoalNode, completing: boolean) => Promise<ProvenHoldReading>;
  queueMemoryCheck: (expectedTurns: ExpectedTurn[], goalId: string, title: string, goalIds: string[]) => void;
  // Whether queueMemoryCheck, called now for these goals, would submit a
  // check: this session owns the persona and records are shown under them.
  memoryCheckWouldAsk: (goalIds: string[]) => boolean;
  // Submits the [BLOCKED WITH NO QUESTION] turn for the entry the lead step
  // turned back; hooks/index.ts holds its text and its submit.
  queueBlockedTurnBack: (expectedTurns: ExpectedTurn[], entryId: string) => void;
  readPlanDocument: (planPath: string) => Promise<{ reading: PlanRecordReading; liveDir: string | null; planDir: string | null }>;
  // Gives an open plan holder its exam where it is due one, from the reading
  // and the directory readPlanDocument gave. declareExam in hooks/index.ts.
  declareExam: (plan: GoalNode, reading: PlanRecordReading, planDir: string | null) => Promise<void>;
  readPlanCheckout: (dir: string) => Promise<{ upstream: boolean; ahead: number; dirty: number } | null>;
  // Whether the host reads the pull request of the plan whose document sits
  // in `dir` as an open draft; false wherever the read cannot answer.
  readPlanPullRequestDraft: (dir: string, pullRequest: number | undefined) => Promise<boolean>;
  closeAsksOnCompletedNodes: (nodeIds: readonly string[], closedBy: string, now: number) => Promise<void>;
  foldSettledPlans: () => Promise<void>;
  rollSettledRootEntries: () => Promise<void>;
  liveTopLevelAgentRunning: () => Promise<boolean>;
  settleExpiredDispositionStamps: () => void;
  promotePlanTouchingRecord: (...args: AfterDeps<typeof promotePlanTouchingRecordFromModule>) => ReturnType<typeof promotePlanTouchingRecordFromModule>;
  closeTurnRecordAtTurnEnd: (...args: AfterDeps<typeof closeTurnRecordAtTurnEndFromModule>) => ReturnType<typeof closeTurnRecordAtTurnEndFromModule>;
  answerMemoryCheck: (goalId: string, goalIds: string[], answer: string | null) => Promise<void>;
  followUpsAtTurnEnd: (turnId: string, reply: string, hitIds: readonly string[]) => Promise<void>;
  liveAsk: (...args: AfterDeps<typeof liveAskFromModule>) => ReturnType<typeof liveAskFromModule>;
  shadowAsk: (...args: AfterDeps<typeof shadowAskFromModule>) => ReturnType<typeof shadowAskFromModule>;
  shadowOutcome: (...args: AfterDeps<typeof shadowOutcomeFromModule>) => ReturnType<typeof shadowOutcomeFromModule>;
  shadowAskPlanHealth: (...args: AfterDeps<typeof shadowAskPlanHealthFromModule>) => ReturnType<typeof shadowAskPlanHealthFromModule>;
  notePairDraftsDropped: (...args: AfterDeps<typeof notePairDraftsDroppedFromModule>) => void;
  noteMemoryOwedDropped: (...args: AfterDeps<typeof noteMemoryOwedDroppedFromModule>) => void;
  openClosingLeafOf: (plan: GoalNode) => GoalNode | undefined;
  turnIsOpen: () => boolean;
  deriveTurnStartedAt: () => number | null;
  // The open-turn reading's mark, tick counts and outlived set, as
  // hooks/index.ts keeps them beside openTurns.
  steppedTurns: Set<string>;
  unsteppedTicks: Map<string, number>;
  outlivedLogged: Set<string>;
  droppedTurns: Map<string, number>;
  compactionPass: CompactionPassState;
  memoryCheckTurns: Map<string, { goalId: string; goalIds: string[] }>;
  planCompleteHeldLogged: Map<string, string>;
  planRecordDirResolvedLogged: Set<string>;
  planRecordUnreadableLogged: Set<string>;
  jevLive: readonly string[];
  hookBudget: HookBudget;
  jevTurnCalls: () => number;
  setJevTurnCalls: (value: number) => void;
  jevTurnLatencyMs: () => number;
  setJevTurnLatencyMs: (value: number) => void;
  toolErrorsThisTurn: () => number;
  setToolErrorsThisTurn: (value: number) => void;
  toolCallsThisTurn: () => number;
  nudgeCountWorkThisTurn: () => number;
  goalDoneClosedThisTurn: () => Map<string, number>;
  turnToolFlags: () => TurnToolFlags;
  turnToolRing: () => readonly string[];
  turnWorkToolCalls: () => number;
  // The turn's two facts about the model's reply calls: whether it holds an
  // answer, a call not known refused, and whether it holds a line, such a
  // call that is no noted close.
  replyAnsweredThisTurn: () => boolean;
  replyLineThisTurn: () => boolean;
  // The reply-tool calls the model made in this turn, of any kind, and the
  // time of the session's last reply that stands as a line, null where none
  // does.
  replyCallsThisTurn: () => number;
  lastReplyCallAt: () => number | null;
  // The turn's asked questions, taken and cleared: those of the ASK: lines of
  // the reply calls the model posted, in the order sent, and those of the
  // entries the turn's ask_open calls opened that still stand on the ledger.
  takeTurnAskLines: () => { replyQuestions: string[]; askOpenQuestions: string[] };
  // The asks the operator's page and portal answer lines named, each with its
  // line and the outcome the line closes it as: the take that removes every
  // note from the list and hands them to the turn end, and the close that
  // closes those of the given notes still open, answered or withdrawn, by
  // ask_close's steps. Nothing taken is put back, so a turn end that throws,
  // or whose save throws or is refused, leaves the ask open.
  takePageAnswers: () => readonly { id: string; outcome: "answered" | "withdrawn"; line: string }[];
  closePageAnswers: (answers: readonly { id: string; outcome: "answered" | "withdrawn"; line: string }[]) => Promise<void>;
  // The ids of the holders whose hour line or stall line a site is sending
  // now, each with the time its mark was set and the kind of that send,
  // shared with the controller's tick, so no two sends for one holder
  // overlap.
  hourLineInFlight: () => Map<string, HourLineMark>;
  turnPlanEditedPaths: () => readonly string[];
  turnFollowUps: () => { turnId: string | null; hits: readonly string[] };
  countResetSinceNudgeOpened: () => boolean;
  currentGateTurnId: () => string | null;
  setCurrentGateTurnId: (value: string | null) => void;
  currentTurnKind: () => ExpectedTurn["kind"] | "unaccounted";
  setCurrentTurnKind: (value: ExpectedTurn["kind"] | "unaccounted") => void;
  currentPrompt: () => string;
  currentTurnAskedText: () => string;
  currentTurnNudged: () => boolean;
  setCurrentTurnNudged: (value: boolean) => void;
  currentTurnIsChannelOrigin: () => boolean;
  setCurrentTurnIsChannelOrigin: (value: boolean) => void;
  currentTurnIsReprompt: () => boolean;
  setCurrentTurnIsReprompt: (value: boolean) => void;
  currentTurnIsPriming: () => boolean;
  setCurrentTurnIsPriming: (value: boolean) => void;
  setCurrentTurnSenderClass: (value: ChannelSender["senderClass"]) => void;
  setCurrentTurnOriginKind: (value: string) => void;
  setCurrentTurnAuthor: (value: string) => void;
  setCurrentTurnEntry: (value: ExpectedTurn | null) => void;
  isPrimingTurn: () => boolean;
  nudgedTurnId: () => string | null;
  setNudgedTurnId: (value: string | null) => void;
  turnLeafId: () => string | null;
  setTurnLeafId: (value: string | null) => void;
  turnStartSeq: () => number;
  setPendingCompactionBank: (value: { turnKind: string } | null) => void;
  memoryGateDiscardPercent: () => number;
  drainInboxNow: () => (() => Promise<boolean>) | null;
  // Whether that drain, started now, would submit a prompt (inboxDeliverable
  // in hooks/controller-tick.ts), null where drainInboxNow is.
  inboxDeliverableNow: () => (() => Promise<boolean>) | null;
  openLedgerAsk: (...args: AfterDeps<typeof openLedgerAskFromModule>) => ReturnType<typeof openLedgerAskFromModule>;
  withdrawLiftedAskBy: (...args: AfterDeps<typeof withdrawLiftedAskByFromModule>) => ReturnType<typeof withdrawLiftedAskByFromModule>;
  // One kit event on the session's chain (hooks/kit-events.ts), awaited to
  // the stream's bound and never rejecting.
  emitKitEvent: (kind: KitEventKind, plan: string, detail?: string) => Promise<void>;
  // The checkpoint restart rule's session memory (hooks/checkpoint-restart.ts),
  // the context fill as the engine reports it now, null where the call fails
  // or answers none, and one decision-journal event of the rule's three, a
  // failed write noted as every journal write's is.
  checkpoint: CheckpointMemory;
  readContextPercent: () => Promise<number | null>;
  writeCheckpointEvent: (event: CheckpointEventName, detail: Readonly<Record<string, EventDetailValue>>) => Promise<void>;
  // The hand-over file beside the store (hooks/handover.ts): its text parsed,
  // or null where it is absent or could not be read, and a note written whole
  // by the path handover_write writes it by, a failed write thrown.
  readHandoverNote: () => Promise<HandoverNote | { problem: string } | null>;
  writeHandoverNote: (note: HandoverNote) => Promise<void>;
}

// The three decision-journal events the checkpoint restart rule writes.
export type CheckpointEventName = "checkpoint_restart" | "session_first_turn" | "compaction_first_turn";

// The entries of sess.memoryChecksOwed that already carry their
// memory_check_held decision, so no turn end writes a second one for an
// entry. Held by identity in this module's memory, never in the store; an
// entry leaves it when the owed list hands the entry over and drops it.
const memoryChecksHeldNoted = new WeakSet<object>();

// The decision recording that the [MEMORY CHECK] goal `goalId`'s close owes
// is held, with the hold that stands and what loses the check under it.
function memoryCheckHeldDecision(goalId: string, hold: PromptHold): AgentState["decisions"][number] {
  const cause = hold === "checkpoint-restart" ? "for a checkpoint restart" : "because this session's last turns were refused";
  const loss = hold === "checkpoint-restart" ? "a restart that lands loses it" : "a new session loses it";
  return {
    timestamp: Date.now(),
    loop: "memory",
    action: "memory_check_held",
    detail: `${goalId}: the [MEMORY CHECK] this close owes is held ${cause}, on the owed list in session memory; ${loss}`,
  };
}

// The turn-end body: what the handler's try block in hooks/index.ts runs
// before its `next(e)`, from the delete of the turn's open entry to the
// completion drain it fires after itself.
export async function serveTurnComplete(ctx: TurnCompleteContext, e: TurnCompleteInput): Promise<void> {
  const { log, status, toast, toolCall, classifyTurnScore, classifyMemoryKind, host, commonsStore, stampTurnEndBeat, meterTurnComplete, submitReplyBackstop, queueMidTurnReprompt, openWorkerAsk, persist, activate, runHealth, completeLeafReturningClosed, provenHold, queueMemoryCheck, memoryCheckWouldAsk, queueBlockedTurnBack, readPlanDocument, declareExam, readPlanCheckout, readPlanPullRequestDraft, closeAsksOnCompletedNodes, foldSettledPlans, rollSettledRootEntries, liveTopLevelAgentRunning, settleExpiredDispositionStamps, promotePlanTouchingRecord, closeTurnRecordAtTurnEnd, answerMemoryCheck, followUpsAtTurnEnd, liveAsk, shadowAsk, shadowOutcome, shadowAskPlanHealth, notePairDraftsDropped, noteMemoryOwedDropped, openClosingLeafOf, turnIsOpen, deriveTurnStartedAt, compactionPass, memoryCheckTurns, planCompleteHeldLogged, planRecordDirResolvedLogged, planRecordUnreadableLogged, jevLive, hookBudget, jevTurnCalls, setJevTurnCalls, jevTurnLatencyMs, setJevTurnLatencyMs, toolErrorsThisTurn, setToolErrorsThisTurn, toolCallsThisTurn, nudgeCountWorkThisTurn, goalDoneClosedThisTurn, turnToolFlags, turnToolRing, turnWorkToolCalls, replyAnsweredThisTurn, replyLineThisTurn, replyCallsThisTurn, lastReplyCallAt, takeTurnAskLines, takePageAnswers, closePageAnswers, hourLineInFlight, turnPlanEditedPaths, turnFollowUps, countResetSinceNudgeOpened, currentGateTurnId, setCurrentGateTurnId, currentTurnKind, setCurrentTurnKind, currentPrompt, currentTurnAskedText, currentTurnNudged, setCurrentTurnNudged, currentTurnIsChannelOrigin, setCurrentTurnIsChannelOrigin, currentTurnIsReprompt, setCurrentTurnIsReprompt, currentTurnIsPriming, setCurrentTurnIsPriming, setCurrentTurnSenderClass, setCurrentTurnOriginKind, setCurrentTurnAuthor, setCurrentTurnEntry, isPrimingTurn, nudgedTurnId, setNudgedTurnId, turnLeafId, setTurnLeafId, turnStartSeq, setPendingCompactionBank, memoryGateDiscardPercent, drainInboxNow, inboxDeliverableNow, openLedgerAsk, withdrawLiftedAskBy, emitKitEvent, checkpoint, readContextPercent, writeCheckpointEvent, readHandoverNote, writeHandoverNote, dropDecision, sess, cfg, expectedTurns, openTurns, coordinatorPersona, architectPersona, jevMode, steppedTurns, unsteppedTicks, outlivedLogged, droppedTurns } = ctx;
  // The answer with its secrets hidden, scanned once here and read by
  // these copies this handler sends or stores: the reply backstop's
  // direct reply and its fallback re-prompt, the memory queue's answer head
  // and the reply record. Empty where the completion carries no answer text.
  const answerScrubbed = typeof e.answer === "string" ? scrubText(e.answer).text : "";
  // Session-scoped and unconditional by design, whether or not this
  // completion matches a turn this session saw start. The plan doc's
  // Decisions entry on the idle anchor owns the reasoning.
  sess.state.monitor.lastTurnComplete = Date.now();
  // This turn's own entry, read before the delete below removes it.
  const mapStartedAt = openTurns.get(e.turnId);
  // Closing by id: a completion for a turn this session never saw start
  // removes nothing, so it cannot clear a different turn that is still open.
  // Whether it removed one is what lets the completion drain run below.
  const removedOwnEntry = openTurns.delete(e.turnId);
  // The entry's mark, its tick count and its outlived line go with it. An id
  // the map did not hold has none of the three, so this removes nothing for
  // a completion that removed nothing. A completion for an id the drop
  // removed closes its wait for a late step, and still removes nothing from
  // openTurns and fires no completion drain.
  steppedTurns.delete(e.turnId);
  unsteppedTicks.delete(e.turnId);
  outlivedLogged.delete(e.turnId);
  droppedTurns.delete(e.turnId);
  // The compaction boundary step's facts, read together here at the delete
  // and before any await, because the awaits below can let the next
  // turn.start in and that start rewrites every one of them: whether this
  // completion is the persona's own turn ending (by the id its turn.start
  // carried), what opened that turn (for the step's decision), whether a
  // turn is still open once this completion's own entry is gone, and how
  // many turns have started so far. The step compares that last count with
  // the live one: a newer turn started in between means this completion
  // settled too late to owe a bank. The entry active now, as the turn left
  // it, is read here too, for a turn that opened with none active.
  // A completion naming a subagent loop (e.agentId set) is never the
  // persona's own turn end, whatever turn id it carries. The scorer reads
  // the same fact: a subagent's report is not the worker's answer.
  const completesSubagentLoop = typeof e.agentId === "string" && e.agentId.length > 0;
  // The observation the drop rests on: an entry a main-loop step marked is a
  // real turn, and a real turn that started before this completing turn and
  // is still open after it has been left behind by a later turn's end. That
  // is either two real turns at once or a strand the drop does not reach,
  // and a line of this name on any persona says which the fleet is seeing.
  // Logged once per entry, across every later completion, and it drops
  // nothing: a stepped entry is never dropped, under any bound. The owner
  // alone pushes it, as at the drop, since a reader owns no store.
  if (sess.isOwner && removedOwnEntry && !completesSubagentLoop && mapStartedAt !== undefined) {
    for (const [olderId, olderStartedAt] of openTurns) {
      if (olderStartedAt >= mapStartedAt || !steppedTurns.has(olderId) || outlivedLogged.has(olderId)) continue;
      outlivedLogged.add(olderId);
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "open_turn_outlived",
        detail: `turn ${kaizenLine(olderId)} outlived turn ${kaizenLine(String(e.turnId))}: stepped, still open ${Date.now() - olderStartedAt} ms after its start`,
      });
    }
  }
  const completesGateTurn = currentGateTurnId() !== null && e.turnId === currentGateTurnId()
    && !completesSubagentLoop;
  const turnKindAtStart: string = currentTurnKind();
  // Whether the turn ending is the supervisor's priming turn, or a
  // [SUPERVISOR-ASK] turn, which the same reading marks, read here for the
  // same reason, since the reset below and the next turn.start both rewrite
  // it. It is the turn's own reading from its turn.start, where
  // isPrimingTurn carries the last typed prompt's over every turn the
  // plugin submits after it. The turn budget spends nothing on that turn.
  const completesPrimingTurn = completesGateTurn && currentTurnIsPriming();
  // The step watch's reading of this turn, read here for the same reason,
  // since the next turn.start replaces it, and spent here: the persona's
  // own completion of the turn the watch opened under takes it, so a
  // second completion carrying that id finds none, and a subagent's
  // completion takes none.
  const stepWatchAtDelete = !completesSubagentLoop && sess.stepWatch.turnId !== null && e.turnId === sess.stepWatch.turnId
    ? sess.stepWatch
    : null;
  const askSeenAtStepAtDelete = sess.askSeenAtStep;
  if (stepWatchAtDelete !== null) sess.stepWatch = stepWatchOf(null);
  if (!completesSubagentLoop) skillPickSettle((...o) => shadowOutcome(host(), ...o));
  const turnOpenAfterDelete = turnIsOpen();
  const turnStartSeqAtDelete = turnStartSeq();
  // A main turn's end is the clock each owed decision brief's life counts
  // from, stamped here before any await, since a controller tick can drain
  // the queue during the awaits below. The ASK: lines read below owe
  // theirs already stamped with the same end.
  const turnEndedAtDelete = Date.now();
  if (sess.isOwner && !completesSubagentLoop) stampAskBriefTurnEnd(sess.state, turnEndedAtDelete);
  // The free turns owed on the root as this turn ended, read here for the
  // same reason: a tick that runs during the awaits below can release an
  // entry, and the free turn that release earns belongs to the next turn,
  // not to this one, which started before it. The turn budget step below
  // spends only one of these. A subagent's completion reads none.
  const freeTurnsOwedAtDelete = completesGateTurn && sess.isOwner
    ? [...(sess.state.goals.find((g) => g.parentId === null)?.freeTurnsOwed ?? [])]
    : [];
  const activeIdAtDelete = sess.state.activeGoalId;
  // The entry this turn started on, read here for the same reason, since
  // the next turn.start rewrites it: the last answer is keyed to it below.
  const turnLeafIdAtDelete = turnLeafId();
  // The asks this turn's ask_open calls opened, read here for the same
  // reason, since the next turn.start resets the count: the closing
  // text's ASK: lines count their opens from it against ASK_TURN_MAX.
  const asksOpenedAtDelete = sess.asksOpenedThisTurn;
  // The questions the turn asked by its posted replies' ASK: lines and its
  // ask_open calls, taken here for the same reason. Every end of the main
  // loop takes them, so none outlives its turn, and a subagent's completion
  // takes none and leaves the turn's own.
  const turnAskLinesAtDelete: ReturnType<typeof takeTurnAskLines> = completesSubagentLoop ? { replyQuestions: [], askOpenQuestions: [] } : takeTurnAskLines();
  // The asks the operator's page and portal answer lines named, taken here
  // for the same reason, before the first await: the whole list leaves the
  // shared list and this turn end owns it, so a line a turn started during
  // the awaits below notes makes a new note for that turn's end and cannot
  // change what this one closes. A subagent's completion takes none and
  // leaves the list. Nothing taken is put back: a throw before the close
  // below, or a save the close makes that throws or is refused, leaves the
  // ask open.
  const pageAnswersAtDelete = sess.isOwner && !completesSubagentLoop ? takePageAnswers() : [];
  // The compaction boundary step's goal_done facts, read here for the same
  // reason, since the next turn.start resets the record and the count: the
  // turn-start entry's plan holder where it reads complete now and a
  // goal_done call this turn completed it, and whether the main loop made a
  // work call after that call. The status is the holder's as the turn left
  // it, before this handler's own steps, so an abandoned holder and one no
  // goal_done completed read as neither.
  const turnStartLeafAtDelete = turnLeafIdAtDelete ? sess.state.goals.find((g) => g.id === turnLeafIdAtDelete) : undefined;
  const turnStartHolderAtDelete = turnStartLeafAtDelete ? planHolderOf(sess.state, turnStartLeafAtDelete) : undefined;
  const workAtHolderDone = turnStartHolderAtDelete !== undefined && turnStartHolderAtDelete.status === "complete"
    ? goalDoneClosedThisTurn().get(turnStartHolderAtDelete.id)
    : undefined;
  const holderDoneByGoalDoneIdAtDelete = workAtHolderDone !== undefined ? turnStartHolderAtDelete!.id : null;
  const workAfterHolderDoneAtDelete = workAtHolderDone !== undefined && nudgeCountWorkThisTurn() > workAtHolderDone;
  // Section 5 (goal-every-turn): the record close's own facts, read here for
  // the same reason. The text this turn opened with, and the tool activity
  // the turn's own calls wrote, are both rewritten by the next turn.start.
  const askedTextAtDelete = currentTurnAskedText();
  const turnNudgedAtDelete = currentTurnNudged();
  // Cleared here, before the handler's first await, so a completion that
  // lands during those awaits is not read as the nudged turn's.
  if (completesGateTurn) setCurrentTurnNudged(false);
  // Whether the turn holds an answer, a reply call of the model's not known
  // refused, read once here, before the handler's first await, for the same
  // reason: the next turn.start resets the fact. The activity text, the
  // scorer's summary and the reply backstop's gate below read this one value.
  const replyAnsweredAtDelete = replyAnsweredThisTurn();
  // The activity text's reply field reads the turn's answer, read here,
  // before the first await below.
  const activityTextAtDelete = turnToolActivityText(turnToolFlags(), turnToolRing(), turnWorkToolCalls(), replyAnsweredAtDelete);
  // The turn-score state's tool activity, read here for the same reason:
  // the next turn.start rewrites it, and the scorer reads it after the
  // awaits below. Its opening text is askedTextAtDelete above. Its reply
  // field reads the turn's answer, read here, before the first await below.
  const scoreToolsAtDelete = turnScoreToolsOf(turnToolFlags(), turnToolRing(), replyAnsweredAtDelete);
  // Whether the turn holds a line, a reply call of the model's that is
  // neither known refused nor a noted close, read here for the same reason:
  // the next turn.start resets the fact, and the run lines below read it
  // after the awaits to tell a turn that sent its own line from one that
  // sent none.
  const replyLineAtDelete = replyLineThisTurn();
  // The model's reply calls and the work-tool calls of this turn, read here
  // for the same reason: the run lines below add the first to the run's
  // replies and read the second as the hour line's sign of work.
  const replyCallsAtDelete = replyCallsThisTurn();
  const toolCallsAtDelete = toolCallsThisTurn();
  // Section 6 (goal-every-turn): route one's own fact, read here for the same
  // reason. The plan documents this turn edited are rewritten by the next
  // turn.start too, and route one reads them after an await of its own. The
  // list is copied rather than aliased: the reset at the next turn.start
  // replaces the array, but a tool call landing before route one reads it
  // pushes onto this one.
  const planEditedPathsAtDelete = [...turnPlanEditedPaths()];
  // The follow-up outcome's fact, read here for the same reason: the
  // entries this turn showed that a main-loop tool call's path argument
  // named, where the running turn's reading is this turn's.
  const followUpHitsAtDelete = turnFollowUps().turnId === e.turnId ? [...turnFollowUps().hits] : [];
  // The metered row's facts, read here for the same reason: the next
  // turn.start rewrites the turn's kind and its entry. The Jev tally is the
  // persona's own turn's, read and reset by its own completion, so a
  // subagent's row counts none. The turn's start is its end less the
  // duration the engine measured, or the open-turn entry's time without one.
  const meterEndedAt = Date.now();
  const meterFacts: MeterTurnInput = {
    sessionId: sess.mySessionId,
    turnId: typeof e.turnId === "string" ? e.turnId : "",
    agentId: completesSubagentLoop ? e.agentId : null,
    persona: sess.persona,
    goalId: turnLeafIdAtDelete,
    planPath: turnStartHolderAtDelete?.planPath ?? null,
    trigger: turnKindAtStart,
    usage: e.usage,
    jevCalls: completesSubagentLoop ? 0 : jevTurnCalls(),
    jevLatencyMs: completesSubagentLoop ? 0 : jevTurnLatencyMs(),
    startedAt: typeof e.durationMs === "number" ? meterEndedAt - e.durationMs : (mapStartedAt ?? null),
    endedAt: meterEndedAt,
  };
  if (!completesSubagentLoop) {
    setJevTurnCalls(0);
    setJevTurnLatencyMs(0);
    // The compaction pass's cache clock runs from this end, the last
    // main-thread response, and a turn ending opens a new idle stretch
    // for the cold_cache line.
    compactionPass.lastMainTurnEndedAt = meterEndedAt;
    compactionPass.coldCacheJournaled = false;
  }
  // The checkpoint restart rule's per-turn facts, read here for the same
  // reason: the engine's two counts from the Stop event that came before
  // this end, and whether the operator opened the turn. Every main-loop
  // turn end clears all three here, whether or not it calls the rule below,
  // so a count never outlives the turn it was read for and a turn end that
  // no Stop event came before reads null for both. A subagent's completion
  // ends no turn of the main loop's and clears nothing. The note fact is
  // read here too and left for the next turn.start to clear: the next turn
  // can start and write its own note during this handler's awaits, and the
  // rule below must read this turn's.
  const checkpointCountsAtDelete = { backgroundTasks: checkpoint.backgroundTasks, sessionCrons: checkpoint.sessionCrons };
  const operatorOpenedTurnAtDelete = checkpoint.operatorOpenedTurn;
  const noteWrittenAtDelete = checkpoint.noteWritten;
  // Two parts of the rule's turn-pending fact are read here for the same
  // reason: the [MEMORY CHECK] turns goal_done's closes owe this end, and
  // whether this end owes a re-prompt. The next turn can start during this
  // handler's awaits, and its goal_done, a tool refusal, a queued line or an
  // ask_open would set either for that turn's end.
  const memoryCheckOwedAtDelete = sess.memoryChecksOwed.length > 0;
  const repromptOwedAtDelete = repromptIsOwed(sess);
  // The [MEMORY CHECK] turn a close inside this handler queues, through the
  // scorer's complete label or a plan document reading complete. Where the
  // plugin holds its prompts (promptHoldOf) the check goes onto the
  // owed list instead, which the tail below leaves in place while the hold
  // stands, so it goes out at the first turn end past the hold if no new
  // session came. The list is session memory, so a new session loses it, and
  // one memory_check_held decision per held check that would ask anything
  // names the closed goal so the loss leaves a record. An entry that got its
  // decision goes into memoryChecksHeldNoted, so the tail writes no second
  // one for it. Otherwise a
  // check queueMemoryCheck entered in the expected-turn list, which it does
  // before its submit and without an await, is one this end has sent, a
  // part of the rule's turn-pending fact.
  let memoryCheckSentHere = false;
  // The hold on the plugin's prompts at the call's time, or null.
  const promptHoldNow = (): PromptHold | null => promptHoldOf(checkpoint, sess.state.monitor.env.refusals, sess.mySessionId, Date.now());
  const queueMemoryCheckAtClose = (goalId: string, title: string, goalIds: string[]): void => {
    const hold = promptHoldNow();
    if (hold !== null) {
      const owed = { goalId, title, goalIds };
      sess.memoryChecksOwed.push(owed);
      if (memoryCheckWouldAsk(goalIds)) {
        sess.state.decisions.push(memoryCheckHeldDecision(goalId, hold));
        memoryChecksHeldNoted.add(owed);
      }
      return;
    }
    const queuedBefore = expectedTurns.length;
    queueMemoryCheck(expectedTurns, goalId, title, goalIds);
    if (expectedTurns.length > queuedBefore) memoryCheckSentHere = true;
  };
  if (!completesSubagentLoop) {
    checkpoint.backgroundTasks = null;
    checkpoint.sessionCrons = null;
    checkpoint.operatorOpenedTurn = false;
  }
  // A [MEMORY CHECK] turn names records shown under a closed goal and does
  // no work, so it leaves the owed bank as it found it. That turn runs at
  // the next idle after the close, ahead of the turn that starts the next
  // entry, so clearing there would drop the bank the closing turn owed
  // before that next turn's first tool call takes it. Read from the id
  // its turn.start recorded, before the read below spends that id.
  const completesMemoryCheckTurn = completesGateTurn && typeof e.turnId === "string" && memoryCheckTurns.has(e.turnId);
  // Every other persona turn end clears any owed bank here, before any
  // await, and the step below sets it again only where this turn ended
  // durable. A throw on the way there leaves nothing owed: a missed bank
  // costs one compaction point, while a bank an earlier turn owed and this
  // mid-work turn failed to clear would license compaction mid-work.
  if (completesGateTurn && !completesMemoryCheckTurn) setPendingCompactionBank(null);
  // The pair drafts owed or held for the ending turn go with it, before
  // any await, since a draft delivered on a later turn would restate
  // bodies that may have changed. A subagent's completion ends no turn
  // of the main loop's and drops nothing.
  if (!completesSubagentLoop) {
    if (sess.pairDraftOwed !== null && sess.pairDraftOwed.turnId === e.turnId) {
      notePairDraftsDropped(sess.pairDraftOwed.turnId, "turn ended");
      sess.pairDraftOwed = null;
    }
    if (sess.pairDrafts !== null && sess.pairDrafts.turnId === e.turnId) {
      notePairDraftsDropped(sess.pairDrafts.turnId, "turn ended");
      sess.pairDrafts = null;
    }
  }
  try { log(`Agentic: turn complete ${kaizenLine(String(e.turnId ?? "none"))}`); } catch { /* non-fatal */ }
  // Plan item 8.4: a turn that ran past an hour is one of the weaknesses
  // the own-record pass counts, so record it as a decision here, the only
  // point that knows both ends of the turn.
  // The harness measures the turn itself and carries the figure whatever the
  // turn's reason, so where it arrives the record needs no hook-side clock
  // and no open-turn entry, and still counts a turn whose start this session
  // never saw.
  // The map entry is kept as a defensive fallback against a contract this
  // plugin has never exercised: the field is declared required, and no other
  // line here reads it, so an absent one would switch this record off with
  // nothing saying so.
  {
    const turnMs = typeof e.durationMs === "number"
      ? e.durationMs
      : mapStartedAt === undefined ? null : Date.now() - mapStartedAt;
    if (turnMs !== null && turnMs >= KAIZEN_LONG_TURN_MS) {
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "turn_over_hour",
        detail: `Turn ${e.turnId || "unknown"} ran ${Math.round(turnMs / 1000)}s`,
      });
    }
  }
  // The deferred-status stamp is derived from what is still open rather than
  // cleared, so it names the earliest turn still running, or null when none
  // is. This value leaves the process: it is published to the heartbeat and
  // read by another session to report how long a pending record has waited.
  // A stamp cleared by whichever completion arrived first would tell that
  // reader no turn is running while one still is, and a stamp left set by an
  // unmatched completion would strand and report a turn that ended hours
  // ago. Deriving it cannot strand the in-memory value, because an empty map
  // yields null. The published file is a weaker claim: the sidecar stamp is
  // a read-modify-write made from both turn handlers and from the heartbeat
  // tick, so two in-flight calls can land out of build order and publish a
  // non-null stamp just after the map emptied. The next tick repairs it, so
  // that exposure is one heartbeat interval rather than unbounded. The
  // commons entry carries the same exposure for the same reason, repaired by
  // the owner's next tick claim write (a reader's tick passes no meta, so its
  // copy holds until its next turn boundary).
  sess.turnStartedAt = deriveTurnStartedAt();
  // The persona's own last turn, which the beat file names; a subagent's
  // completion names none.
  if (!completesSubagentLoop && meterSessionKnown(sess.mySessionId)) sess.meterLastTurnId = meterFacts.turnId;
  // The owner's own turn end is the fleet reading's last settled delivery
  // too, at the same instant the beat below publishes. No drain settles
  // while a turn is open, so the drain's stamp alone ages through a long
  // turn and the beat would publish the turn closed beside a stamp older
  // than the wedge bound. A subagent's completion ends no turn of the
  // owner's, and a reader never drains, so neither stamps.
  if (!completesSubagentLoop && sess.isOwner) sess.inboxDrainedAt = meterEndedAt;
  // Skip scoring on aborted or errored turns (no answer to judge). The
  // engine names the interruption flag `isAborted` from 2.1.280; earlier
  // engines named it `aborted`, and the reason covers both.
  const skipped = (e as { isAborted?: boolean; aborted?: boolean }).isAborted === true
    || (e as { aborted?: boolean }).aborted === true
    || e.reason === "aborted" || e.reason === "error" || e.reason === "refusal" || !e.answer;
  // The refused-turn streak, stepped at each main-loop turn end of the owner
  // session. The turns `skipped` leaves are the answered ones: not aborted in
  // any of its three forms, neither errored nor refused, and holding an answer.
  // It is stepped before the first await below, since the turn has already left
  // openTurns: a tick that runs during that await reads no open turn, and the
  // streak is what holds the records back from it.
  const refused = e.reason === "refusal";
  if (sess.isOwner && !completesSubagentLoop) {
    sess.state.monitor.env.refusals = applyTurnToRefusals(
      sess.state.monitor.env.refusals,
      { refused, answered: !skipped, category: e.reason === "refusal" ? e.refusal?.category ?? null : null },
      sess.mySessionId,
      Date.now(),
    );
  }
  // Every liveness file from this end's one instant, the one the metered
  // row ends at: the sidecar for the owner, the supervisor's file, the
  // commons entry and the meter beat; and beside them the meter's spool
  // file. The beat's write and the spool write are each bounded at
  // METER_WRITE_TIMEOUT_MS and run together, so the meter holds this turn
  // end for at most that bound once: the engine meters a pending clock
  // wait whether or not anything awaits it, so two bounded writes in
  // series would spend two. Neither can fail the turn: each failure is
  // one decision per cause per UTC day, and this handler's result is
  // next(e)'s whatever the meter did.
  await Promise.all([
    stampTurnEndBeat(meterEndedAt),
    meterTurnComplete(meterFacts).catch(() => { /* the meter never fails a turn */ }),
  ]);

  // Read what this turn opened as once, up front, and reset it so a stale
  // reading never leaks into a later turn (a completion for a turn whose
  // start this session never saw reads as unaccounted). The expected-turn
  // list itself is not touched here: its entries leave it at turn.start,
  // one per turn the plugin opened.
  const wasNudged = currentTurnKind() === "nudge";
  // Section 4 (plan-health-from-the-record): captured before the resets
  // below clear both facts, so the scorer can read what this turn opened
  // as. A channel message or a delivered record carries no worker
  // judgment to score.
  const wasDelivery = currentTurnKind() === "delivery";
  // The idle proposal's turn asks for a proposal rather than work on a
  // node, so it is scored against none and spends no round.
  const wasProposal = currentTurnKind() === "proposal";
  // A closed goal's [MEMORY CHECK] turn asks about records shown under that
  // goal, not about the entry active now, so it too is scored against none
  // and spends no round.
  const wasMemoryCheck = currentTurnKind() === "memoryCheck";
  // Whether this completion is the nudged turn's own, read by id rather
  // than from currentTurnKind, which the first of the persona's own
  // completions to arrive resets whatever turn it belongs to. The id is
  // spent here, so the nudged turn is read once. A subagent's completion
  // is never the nudged turn's own, whatever turn id it carries, and
  // resets neither the id nor the kind, so the persona's own completion
  // after it still reads what its turn opened as.
  const completesNudgedTurn = !completesSubagentLoop && nudgedTurnId() !== null && e.turnId === nudgedTurnId();
  if (completesNudgedTurn) setNudgedTurnId(null);
  // The goals a [MEMORY CHECK] turn asked about, where this completion is
  // that turn's own: read by the id its turn.start carried and spent here.
  // A subagent's completion inside the turn is not the worker's answer,
  // whatever id it carries.
  const memoryCheck = typeof e.turnId === "string" && !(typeof e.agentId === "string" && e.agentId.length > 0)
    ? memoryCheckTurns.get(e.turnId)
    : undefined;
  if (memoryCheck !== undefined) memoryCheckTurns.delete(e.turnId);
  // A [MEMORY CHECK] turn's answer names records rather than work on the
  // active entry, so the last-answer writer, plan health and memory
  // curation below leave it unread.
  const isMemoryCheckTurn = wasMemoryCheck || memoryCheck !== undefined;
  if (!completesSubagentLoop) setCurrentTurnKind("unaccounted");
  if (e.turnId === currentGateTurnId() && !(typeof e.agentId === "string" && e.agentId.length > 0)) {
    setCurrentTurnOriginKind("unclassified");
    setCurrentTurnIsPriming(false);
    setCurrentTurnSenderClass("operator");
    setCurrentTurnAuthor("");
    setCurrentTurnEntry(null);
    setCurrentGateTurnId(null);
  }

  // C3: error streak fold.
  const toolErrors = toolErrorsThisTurn();
  setToolErrorsThisTurn(0);
  sess.state.monitor.env.errors = applyTurnToErrors(
    sess.state.monitor.env.errors,
    { reason: e.reason || "unknown", toolErrors },
  );

  // The worker's most recent answer, for the controller's state: the
  // persona's own turn end with an answer to judge, keyed to the entry the
  // turn started on. The reading is `skipped` above, an aborted, errored,
  // refused or answerless completion, and nothing more: a turn a channel
  // message or a delivered record opened, which the scorer leaves
  // unscored, still ends on the worker's own answer and moves this.
  // completesGateTurn excludes a subagent's completion, and a [MEMORY CHECK]
  // turn's answer names records rather than work on the next goal.
  if (completesGateTurn && !skipped && !isMemoryCheckTurn && typeof e.answer === "string") {
    sess.lastAnswer = { goalId: turnLeafIdAtDelete, text: e.answer };
  }

  // The acted outcome of the controller call whose nudge opened this
  // turn, written once against that call's stamp, which is then cleared:
  // tools where the turn's main loop called a tool other than the reply
  // tool, reply where it only answered, none where no answer arrived. The
  // calls are read off the ring taken at the delete, before the awaits
  // above could let the next turn.start reset it. A subagent's completion
  // is never the nudged turn's own, by completesNudgedTurn.
  if (completesNudgedTurn) {
    const actedStampId = sess.jevActedStampId;
    if (actedStampId !== null) {
      sess.jevActedStampId = null;
      const calledATool = scoreToolsAtDelete.calls.some((tool) => !(tool.includes("__reply") || tool.endsWith("_reply")));
      shadowOutcome(host(), actedStampId, "acted", skipped ? "none" : calledATool ? "tools" : "reply");
    }
  }

  // Steer 68/69: a Discord message opened this turn and the turn ended
  // with an answer but no reply-tool call - exactly the shape that left
  // an operator's question answered in the transcript and invisible on
  // the thread, twice, because the priming instruction alone did not
  // reliably make the model call the reply tool. Gated off priming and
  // nudged turns for the same reason the item 2 `untracked_work` backstop below is: an
  // internal turn was never a Discord message and must not be treated
  // as one. Sends the model's own leftover text directly through the
  // reply tool rather than trusting a second instruction to work where
  // the first already didn't; falls back to one re-prompt, carrying the
  // exact text, only if the direct call itself fails.
  // Only the persona's own turn end is backfilled (completesGateTurn). A
  // background subagent's completion arrives while the persona's channel
  // turn is still open and carries the subagent's report as e.answer (the
  // harness type: a subagent's answer is its own turn.complete, carrying
  // its agentId), so backfilling it would post that report to the
  // operator's thread. A nudged turn is excluded by its id as well as its
  // kind: the kind is reset by every completion, a subagent's included,
  // while the channel flag survives one, so a turn that is both a nudge and
  // channel-origin would otherwise post the nudge's answer.
  // A mid-turn re-prompt turn carries the operator's thread words, so its
  // answer is backfilled too, on its own flag, which survives a subagent's
  // completion as the channel flag does. A re-prompt answer empty after
  // trimming is the turn ending with nothing left, so nothing is sent.
  // The gate reads the turn's answer, read before the handler's first
  // await: a turn whose every reply call is known refused holds none and is
  // backfilled as a turn that made no call, and a noted close is an answer,
  // so a turn closed with one is not.
  let submittedReplyBackstop = false;
  // Whether the backstop's direct reply call returned a result carrying
  // neither a deny nor a tool error, so this turn's answer reached the
  // thread. The run lines below count that as a reply of the turn's own. A
  // call that threw, or returned a deny or a tool error, leaves this false.
  let replyBackstopSent = false;
  // Whether the backstop's fallback re-prompt was accepted, a turn this end
  // has sent, a part of the checkpoint restart rule's turn-pending fact.
  let replyBackstopReprompted = false;
  if (!skipped && sess.isOwner && completesGateTurn && (currentTurnIsChannelOrigin() || currentTurnIsReprompt()) && !(currentTurnIsReprompt() && answerScrubbed.trim() === "") && !replyAnsweredAtDelete && !isPrimingTurn() && !wasNudged && !completesNudgedTurn) {
    try {
      const backstopResult = await toolCall({ tool: "mcp__plugin_relay_channel-relay__reply", message: answerScrubbed });
      replyBackstopSent = runLineRefusalOf(backstopResult) === null;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "channel_reply_backfilled",
        detail: `turn ${e.turnId} answered with no reply-tool call; sent through reply directly`,
      });
    } catch (directErr) {
      // A refused re-prompt means both paths failed; nothing more to do
      // without a live channel, and its entry has left the list. The
      // completion drain is skipped on the attempt, whatever its outcome:
      // a refused one costs the waiting record one tick, while a delivery
      // queued beside an accepted one would pile into a prompt the turn
      // matcher cannot read as a delivery.
      // The fallback is not held for a checkpoint restart
      // (checkpointPromptsHeld), whose hold covers only a prompt whose
      // source waits in the store for the next session and sends every
      // prompt that carries an operator's words held nowhere else. The
      // fallback is the second kind: it answers a channel message that came
      // in, which the plugin cannot hold, and no store record waits for the
      // next session. At the turn end that would save a restart request, an
      // accepted fallback is a turn this end has sent, so the rule's
      // turn-pending condition fails and no request is saved.
      submittedReplyBackstop = true;
      const backstopOutcome = await submitReplyBackstop(answerScrubbed);
      if (backstopOutcome.ok) {
        replyBackstopReprompted = true;
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "channel_reply_backfill_reprompted",
          detail: `turn ${e.turnId} direct reply call failed (${(directErr as Error).message}); re-prompted instead`,
        });
      }
    }
  }
  // Section 4 (plan-health-from-the-record): captured beside wasNudged,
  // before this same reset clears it for the next turn.
  const wasChannelOrigin = currentTurnIsChannelOrigin();
  // The flag clears only on the persona's own turn end, so a subagent's
  // completion inside the channel turn leaves it set and the persona's own
  // completion afterwards is still backfilled.
  if (completesGateTurn) {
    setCurrentTurnIsChannelOrigin(false);
    setCurrentTurnIsReprompt(false);
  }

  // Item 2 sub-bullet (f016b69): a turn that did real work with no open
  // root logs one `untracked_work` decision and leaves the goal tree
  // alone. The tree changes only through a goal tool call that names the
  // change, so this block builds no root, assigns nothing to goals and
  // leaves activeGoalId as it is. A complete root can still hold a live
  // plan that goal_add put under it, and that plan stays.
  // The session keeps at most one such line. The first firing pushes it
  // with count 1. Each later firing removes the one entry this session
  // pushed, matched on action and on the held timestamp so a line an
  // earlier session wrote stays, and pushes a fresh line at the tail with
  // the new clock, the raised count and the new prompt excerpt. The log
  // stays in time order, and the supervisor's clean-exit path reads the
  // line's clock as newer than the child's start. Where the decision cap
  // has already dropped the held line, the firing pushes and carries the
  // count on. The match cannot be "the log's last entry", because turn
  // starts, cost summaries and the like land between firings.
  // The condition is "no open root", not "goals.length === 0": a request
  // after a finished one arrives with that root still in state. Gated off
  // real work only (isWorkTool, Round 28) and off priming/nudge turns
  // (isPrimingTurn, wasNudged), since a channel-attached passive child's
  // own acknowledgment turn is not task work. The turn's persist below
  // carries the write.
  const currentRoot = sess.state.goals.find((g) => g.parentId === null);
  const noActiveRoot = !currentRoot || currentRoot.status === "complete" || currentRoot.status === "abandoned";
  if (!skipped && sess.isOwner && !isPrimingTurn() && !wasNudged && noActiveRoot && toolCallsThisTurn() > 0) {
    const untrackedNow = Date.now();
    const excerpt = headPoints(currentPrompt() || "Untitled request", 80);
    const heldAt = sess.untrackedWorkAt;
    if (heldAt !== null) {
      const decisions = sess.state.decisions;
      for (let i = decisions.length - 1; i >= 0; i--) {
        if (decisions[i].action === "untracked_work" && decisions[i].timestamp === heldAt) {
          decisions.splice(i, 1);
          break;
        }
      }
    }
    const count = sess.untrackedWorkCount + 1;
    sess.state.decisions.push({
      timestamp: untrackedNow,
      loop: "goal",
      action: "untracked_work",
      detail: `x${count}: ${excerpt}`,
    });
    sess.untrackedWorkAt = untrackedNow;
    sess.untrackedWorkCount = count;
  }

  // An ask the operator answered or dismissed by a page or portal line that
  // this turn read is closed here, where the session left it open, so the
  // session's own close with a note in its own words stands where it made
  // one. Runs whatever the turn's answer, since the operator's answer
  // stands whether or not the turn ended cleanly.
  if (pageAnswersAtDelete.length > 0) await closePageAnswers(pageAnswersAtDelete);

  // Item 8.2: an ask record opens only when the worker's own completed
  // turn states a real fork as a literal marker line, never from the
  // classifier's idle-gap reading, which the controller answers with the
  // idle-gap nudge. The
  // stored question is the worker's own line, not a reason the classifier
  // produced. Two guards on the marker itself: refuse a match that still
  // carries the literal template's angle-bracket placeholders (a worker
  // that copies the nudge instruction verbatim without filling it in is
  // not stating a fork), and suppress a re-open of the identical question
  // this same node just closed (the D5b reask guard, driven through this
  // path now that it is the only path that opens an ask from the idle
  // tick's own read of the goal). A subagent's completion opens none: its
  // answer is the subagent's report, not a line the worker wrote.
  // The closing text's status line, read once here: the ask lines below,
  // the lead, the WORKING: clear and the nudge count all take it from
  // this one reading.
  const statusLine = readStatusLine(e.answer);
  // Whether the turn ended on a BLOCKED: or WAITING: lead, the reading the
  // record close and the compaction boundary below both take: on a lead the
  // open record is in flight and the turn end is not durable.
  const endedOnLead = statusLine !== null && statusLine.state !== "working";
  // Every ASK: line of the turn opens its own ledger entry through
  // openWorkerAsk, the path the ask_open tool takes too, so each line meets
  // the same guards and counts from asksOpenedAtDelete, the opens of the
  // turn's ask_open calls, against the same ASK_TURN_MAX. The lines are the
  // posted replies', in the order sent, then the closing text's. A line whose
  // question, read by askQuestionKey, is an earlier line's or that of an
  // entry the turn's ask_open calls opened is left out, so one question asked
  // by two routes opens one entry. The entries block where the closing
  // text's first line reads BLOCKED:, and are open questions the work
  // proceeds past under any other lead or none. A line past the turn cap,
  // or one the ledger's open cap refuses, is counted into one
  // ask_cap_refused decision for the turn. A posted reply's lines are read
  // on every end of the owner's main loop, since the operator saw the reply
  // whether the turn then closed with text, with none, or aborted, errored
  // or was refused. The closing text's lines, and the BLOCKED: lead that
  // makes the entries block, are read only where `skipped` is false.
  if (sess.isOwner && !completesSubagentLoop) {
    const askMarkerQuestions = skipped ? turnAskLinesAtDelete.replyQuestions : [...turnAskLinesAtDelete.replyQuestions, ...askMarkerQuestionsOf(e.answer)];
    if (askMarkerQuestions.length > 0) {
      // The outcome joiner for the ask marker. The first marker matched
      // after a controller call, by whichever route it came, writes one
      // outcome against that call and
      // clears this half of the hold, so a second marker writes none. The
      // value is not the matched text and need not be: what matched is a
      // line the worker wrote, and the journal writes a fixed token for
      // this kind whatever the caller passes.
      const askMarkerCallStampId = sess.jevAskMarkerOutcomeStampId;
      if (askMarkerCallStampId !== null) {
        sess.jevAskMarkerOutcomeStampId = null;
        shadowOutcome(host(), askMarkerCallStampId, "ask_marker", ASK_MARKER_VALUE);
      }
      // Where no entry holds the turn, the id names the persona that asked.
      const nodeId = turnLeafIdAtDelete || sess.state.activeGoalId || sess.persona;
      const askReaskSuppressMs = typeof cfg.askReaskSuppressMs === "number" ? (cfg.askReaskSuppressMs as number) : 10 * 60_000;
      const askBlocking = !skipped && statusLine !== null && statusLine.state === "blocked";
      let refusedByTurnCap = 0;
      let refusedByOpenCap = 0;
      const lineTurn = { asksOpenedThisTurn: asksOpenedAtDelete, endedAt: turnEndedAtDelete };
      const askedKeys = new Set(turnAskLinesAtDelete.askOpenQuestions.map(askQuestionKey));
      for (const question of askMarkerQuestions) {
        const askedKey = askQuestionKey(question);
        if (askedKeys.has(askedKey)) continue;
        askedKeys.add(askedKey);
        const opened = await openWorkerAsk("line", lineTurn, nodeId, "", question, question, askRecommendOf(question), askBlocking, askReaskSuppressMs);
        if (opened === "turn-cap") refusedByTurnCap += 1;
        else if (opened === "cap") refusedByOpenCap += 1;
      }
      if (refusedByTurnCap > 0 || refusedByOpenCap > 0) {
        const reasons: string[] = [];
        if (refusedByTurnCap > 0) reasons.push(`${refusedByTurnCap} past the per-turn cap of ${ASK_TURN_MAX}`);
        // Every line of one turn shares askBlocking, so one bound refused them all.
        if (refusedByOpenCap > 0) reasons.push(`${refusedByOpenCap} past the ${askBlocking ? `blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : `open cap of ${ASKS_OPEN_MAX}`}`);
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "ask_cap_refused",
          detail: `${nodeId}: ${refusedByTurnCap + refusedByOpenCap} ASK line(s) refused: ${reasons.join("; ")}`,
        });
      }
    }
  }

  // H2: Score against the leaf that was active at this turn's start, read
  // from turnLeafIdAtDelete, the snapshot taken before this handler's
  // first await. Neither the node active now, which goal_done or the
  // scorer may have activated mid-turn, nor the live turnLeafId, which a
  // turn starting during this handler's awaits rewrites to its own leaf.
  const turnLeaf = turnLeafIdAtDelete
    ? sess.state.goals.find((g) => g.id === turnLeafIdAtDelete)
    : null;
  // Spends the turn-start leaf once the scorer below is done with it. The
  // scorer runs after this handler's awaits, and a turn that started
  // during them wrote its own leaf at its start, which its own end
  // scores, so the leaf is cleared only where no turn has started since.
  const spendTurnLeaf = (): void => {
    if (turnStartSeq() === turnStartSeqAtDelete) setTurnLeafId(null);
  };

  // Section 3 (plan-health-from-the-record): the worker's lead, read from
  // the first non-blank line of the closing text for the entry that was
  // active at turn start, whatever its kind, at the end of every turn
  // whatever opened it. A BLOCKED: or WAITING: line writes the lead
  // fresh (state, reason, and the clock now, which is what the waiting
  // hold measures from). A WORKING: line sets no lead and clears a waiting
  // one. Any other first line clears a lead when the turn made at least one
  // work tool call, the count isWorkTool keeps, so a reply to the operator
  // clears nothing. lead_set and lead_cleared are logged once
  // per change: a turn re-reading the same state and reason logs nothing.
  // The entry's status, the nudge count and the active entry are not
  // touched here. An entry
  // already complete or abandoned at turn end (goal_done in the same turn)
  // takes no lead, and a subagent's completion neither sets nor clears one,
  // since its answer is the subagent's report. The ASK: marker above is
  // handled as it is whether or not this line is present, and the status
  // line is the one reading taken above the marker step. A lead change also
  // holds goal-blocked or waiting for the kit event stream, once per change
  // as lead_set is, for the plan holder of the leaf; a leaf under no plan
  // holds none.
  //
  // The kit events this turn end holds, in the order their moments had:
  // the lead kinds here and section-closed at the Chapter advance below.
  // Each goes out only once the turn's store write at the end of this body
  // returns true, so a refused write, whose change stays in memory, emits
  // nothing, and the next owner's turn, reading the store that write never
  // changed, emits each once. A commons yield at that write lands the state
  // and returns false, so it emits none of them, a loss the stream accepts
  // as it accepts a failed append.
  //
  // The turn-back: a blocked lead set while the persona's ledger holds no
  // open ask on a live entry, one that stands in the tree neither complete
  // nor abandoned, is a stop the operator has no question to answer. An ask
  // a completion kept open, or one on an entry a fold removed, does not
  // count, since it asks nothing about the work in hand. The step marks that
  // lead turnedBack, logs blocked_turn_back and holds the entry's id, and
  // the store write at the end of this body sends one [BLOCKED WITH NO
  // QUESTION] turn where it returns true, as it sends the events. The ledger
  // is read here, below the ASK: lines' opens, so a question filed by this
  // turn's ask_open or by a line of this closing text counts, and so does a
  // lifted ask on a live entry, which stays open. A blocked lead
  // written over a marked one keeps the mark and is not turned back, so one
  // stretch of blocked closes draws one turn. A waiting lead and a cleared
  // one carry no mark, so the blocked close after either is turned back
  // again. The mark and the decision ride the same write as the lead. Where
  // that write is refused they stand in memory with it, no turn is sent, and
  // the stretch stays marked. Where the plugin holds its prompts
  // (promptHoldOf) the tail sends no turn-back, so the lead is set
  // with no mark and no decision, and the first blocked close past the hold
  // is turned back. The checkpoint restart rule's turn-pending fact reads
  // the turned-back entry's id, and that rule runs only where no request is
  // saved; a close this step reads as blocked also ended on a lead, so the
  // rule's not-durable condition fails at it whatever that id reads.
  const heldKitEvents: Array<[KitEventKind, string, string]> = [];
  let turnedBackEntryId: string | null = null;
  let turnedBackStatus: string | null = null;
  if (!skipped && sess.isOwner && !completesSubagentLoop && turnLeaf) {
    const leadLine = statusLine !== null && statusLine.state !== "working" ? { state: statusLine.state, reason: statusLine.reason } : null;
    const workingLine = statusLine !== null && statusLine.state === "working";
    const previous = turnLeaf.lead ?? null;
    const entryOver = turnLeaf.status === "complete" || turnLeaf.status === "abandoned";
    if (leadLine && !entryOver) {
      const changed = !previous || previous.state !== leadLine.state || previous.reason !== leadLine.reason;
      turnLeaf.lead = { state: leadLine.state, reason: leadLine.reason, at: Date.now() };
      turnLeaf.updatedAt = Date.now();
      if (leadLine.state === "blocked") {
        if (previous?.state === "blocked" && previous.turnedBack === true) {
          turnLeaf.lead.turnedBack = true;
        } else if (openAsksOnLiveEntries(sess.state).length === 0 && promptHoldNow() === null) {
          turnLeaf.lead.turnedBack = true;
          turnedBackEntryId = turnLeaf.id;
          turnedBackStatus = turnLeaf.status;
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "blocked_turn_back",
            detail: `${turnLeaf.id}: a BLOCKED: close with no open ask`,
          });
        }
      }
      if (changed) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "lead_set",
          detail: `${turnLeaf.id}: ${leadLine.state}: ${leadLine.reason}`,
        });
        const leadHolder = planHolderOf(sess.state, turnLeaf);
        if (leadHolder?.planPath) {
          heldKitEvents.push([leadLine.state === "blocked" ? "goal-blocked" : "waiting", leadHolder.planPath, leadLine.reason]);
        }
      }
    } else if (workingLine && previous && previous.state === "waiting") {
      turnLeaf.lead = null;
      turnLeaf.updatedAt = Date.now();
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "lead_cleared",
        detail: `${turnLeaf.id}: waiting lead cleared by a WORKING: line`,
      });
    } else if (!leadLine && previous && toolCallsThisTurn() > 0) {
      turnLeaf.lead = null;
      turnLeaf.updatedAt = Date.now();
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "lead_cleared",
        detail: `${turnLeaf.id}: ${previous.state} lead cleared by a turn that called a work tool`,
      });
    }
  }

  // The nudge count, one per session whatever entry the turn ran under. A
  // turn that called a work tool or dispatched an agent, the calls
  // isNudgeCountWork keeps, resets it, and so does a turn opened from a
  // channel message, each whatever else the turn carried. Otherwise a
  // nudged turn's own completion, the one carrying the id nudgedTurnId
  // recorded at turn.start, resets it when its closing text opens with a
  // status line and adds one when it opens with none. Every other
  // completion moves nothing: an unaccounted turn, so a nudge whose turn
  // cannot be placed never counts toward the cap; a subagent's completion,
  // under whatever turn id it carries; and an aborted, errored or
  // refused turn. A nudged completion with no answer
  // opens with none of the three lines, so it adds one. Where an entry was
  // activated, the tree replaced or the state loaded while the nudged turn
  // was open, its answer resets the count rather than adding one, so the
  // reset that act performs is
  // not undone by the answer that follows it. Only the owner session keeps
  // the count. The other resets are activation, which activate() and the
  // switch and goal_resume sites perform, a new tree from goal_create, the
  // root's completion, a persona's state loading at agentic_identity or at
  // a reader's promotion, and the cap's own ask, which resets the count as
  // it opens.
  if (!sess.isOwner) {
    // A reader session never nudges, so it keeps no count.
  } else if (nudgeCountWorkThisTurn() > 0 || wasChannelOrigin) {
    sess.nudgedAnswersWithoutStatus = 0;
    sess.nudgeCapRefusedFor = null;
  } else if (completesNudgedTurn && !(e.isAborted === true || (e as { aborted?: boolean }).aborted === true || e.reason === "aborted" || e.reason === "error" || e.reason === "refusal")) {
    if (statusLine !== null || countResetSinceNudgeOpened()) {
      sess.nudgedAnswersWithoutStatus = 0;
      sess.nudgeCapRefusedFor = null;
    } else {
      sess.nudgedAnswersWithoutStatus += 1;
    }
  }

  // A subagent's completion is not scored: its answer is the subagent's
  // report rather than the worker's, so it makes no classify, no shadow call
  // and no score, and leaves the turn-start leaf for the persona's own
  // completion to score.
  if (!skipped && turnLeaf && !completesSubagentLoop) {
    if (turnLeaf.status === "complete") {
      // M11: goal_done ran during this turn, the credit is already in the
      // goal_done handler. Log score_skipped here.
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "score_skipped",
        detail: `${turnLeaf.id} already complete (goal_done)`,
      });
      spendTurnLeaf();
    } else if (turnLeaf.status === "active") {
      const g = turnLeaf;
      const planEntry = isPlanEntry(sess.state, g);
      // Section 4 (plan-health-from-the-record): a channel-origin or
      // delivered-record turn carries no worker judgment to score, for
      // any entry, and a plan entry's own unaccounted turn is skipped
      // too, since only a nudged turn is scored for one. wasNudged is
      // checked first: a turn matched as a nudge is scored as a nudge
      // whatever else it also carries, so the channel/delivery skip
      // below reaches only a turn that was not a matched nudge.
      const skippedForOrigin = !wasNudged && (wasChannelOrigin || wasDelivery || wasProposal || wasMemoryCheck);
      if (skippedForOrigin) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "score_skipped",
          detail: `${g.id}: turn opened from ${wasChannelOrigin ? "a channel message" : wasDelivery ? "a delivered record" : wasProposal ? "the idle proposal" : "a memory check"}`,
        });
        spendTurnLeaf();
      } else if (planEntry && !wasNudged) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "score_skipped",
          detail: `${g.id}: plan entry, turn not opened by a nudge`,
        });
        spendTurnLeaf();
      } else {
        // Still active at turn end: classify as before.
        const labels = wasNudged
          ? SCORER_LABELS_AFTER_NUDGE
          : SCORER_LABELS;
        try {
          // Bound to a name so the same bytes reach Haiku and Jev, whether
          // Jev is asked live or in shadow. The catalog builds it, so .kit/jev-gold/replay.mjs
          // builds the same state from a sampled turn.
          const scoreState = turnScoreStateText(askedTextAtDelete, e.answer, g.objective, scoreToolsAtDelete);
          // Where turn-score is named live, Jev is asked live over the same
          // label array and state as Haiku, and the two calls are started
          // together and awaited together, so a live turn waits only for
          // whatever Jev takes beyond Haiku, bounded at the wait rule's Jev
          // budget for turn.complete. Haiku's classify holds at the rule's
          // model budget, and a hold that gives up throws as a failed
          // classify does, so it takes the same paths below.
          // Everywhere else this is null and the step is Haiku, then Jev in
          // shadow with Haiku's value. The branch is tested here rather than
          // left to liveAsk, whose not-live path would journal a shadow call
          // carrying no Haiku value. On the not-live path a classify that
          // throws reaches the catch below as it always has. On the live
          // path Haiku's classify is settled rather than awaited bare, since
          // liveAsk never rejects and Jev's answer decides the turn: a Haiku
          // throw beside an answered call scores Jev's label and logs
          // turn_score_haiku_failed, and one beside a failed call is
          // rethrown, so the catch's score_failed is that turn's one record.
          const liveScoreCall = jevMode === "shadow" && jevLive.includes(TURN_SCORE)
            ? liveAsk(host(), "turn.complete", hookBudget, "turn-score", TURN_SCORE, labels, scoreState, jevMode, jevLive)
            : null;
          const haikuScoreCall = classifyTurnScore(scoreState, labels).then(answeredOrThrow);
          let liveScore: LiveAskResult | null = null;
          let result: Awaited<typeof haikuScoreCall> | null;
          if (liveScoreCall === null) {
            result = await haikuScoreCall;
          } else {
            const [live, haiku] = await Promise.all([
              liveScoreCall,
              haikuScoreCall.then(
                (value) => ({ ok: true as const, value }),
                (err: unknown) => ({ ok: false as const, err }),
              ),
            ]);
            liveScore = live;
            if (haiku.ok) {
              result = haiku.value;
            } else if (live === null || "reason" in live) {
              throw haiku.err;
            } else {
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "goal",
                action: "turn_score_haiku_failed",
                detail: `${g.id}: stamp ${live.stampId}, ${headPoints(safeErrorText(haiku.err), 150)}`,
              });
              result = null;
            }
          }
          let label: string;
          // The stamp the turn-score call's journal lines carry, which its
          // next_trigger outcome is written against: the shadow call's, or
          // the live call's where liveAsk wrote a line for it.
          let scoreStampId: string | null = null;
          if (liveScore === null) {
            // The decision seam, in shadow, over the same variant of the label
            // array the caller offered Haiku.
            scoreStampId = shadowAsk(
              host(),
              "turn-score",
              TURN_SCORE,
              labels,
              scoreState,
              jevMode,
              typeof result === "string" ? result : null,
              undefined,
              undefined,
              hookBudget,
            );
            label = result ?? "unknown";
          } else if ("reason" in liveScore) {
            // Haiku's label is the turn's, with no shadow call beside it. A
            // seam reason has its own call line naming it, written by
            // liveAsk, and Haiku's label is joined to it. A `rejected` call
            // has none, since liveAsk's catch returns before any line is
            // written, so this decision is its only record and no outcome
            // is written against a call line that does not exist.
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "turn_score_fallback",
              detail: `${g.id}: reason ${liveScore.reason}, stamp ${liveScore.stampId}, split ${splitOf(liveScore.stampId)}`,
            });
            if (liveScore.reason !== "rejected" && typeof result === "string") {
              shadowOutcome(host(), liveScore.stampId, "haiku_score", result);
            }
            if (liveScore.reason !== "rejected") scoreStampId = liveScore.stampId;
            label = result ?? "unknown";
          } else {
            // Jev's choice is the turn's label, and Haiku's label is joined
            // to the live call, so the journal holds both answers for one
            // input as a shadow answer line does.
            if (typeof result === "string") {
              shadowOutcome(host(), liveScore.stampId, "haiku_score", result);
            }
            label = liveScore.answer.choice;
            scoreStampId = liveScore.stampId;
          }
          // Held for the next turn.start, which writes what opened that
          // turn against this call. Where another turn was still open at
          // this turn's delete, or a turn has started during this
          // handler's awaits, the next turn to start is not this one's
          // successor, so nothing is held and one measurement is lost
          // rather than a wrong one written.
          if (scoreStampId !== null && !turnOpenAfterDelete && turnStartSeq() === turnStartSeqAtDelete) sess.jevNextTriggerStampId = scoreStampId;
          // The outcome joiner for the next score. The first turn scored after a
          // controller call writes one outcome against that call and clears this
          // half of the hold, so a second scored turn writes none.
          const scoreCallStampId = sess.jevScoreOutcomeStampId;
          if (scoreCallStampId !== null) {
            sess.jevScoreOutcomeStampId = null;
            shadowOutcome(host(), scoreCallStampId, "next_score", label);
          }
          g.scores.push({
            round: g.scores.length + 1,
            result: label,
          });

          // Only on-goal, drift, and complete burn rounds, and only on a
          // task entry: a plan entry has no round budget, so no label
          // spends one.
          if (!planEntry && (label === "on-goal" || label === "drift" || label === "complete")) {
            g.completedRounds += 1;
          }

          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "score",
            detail: `${g.id} Round ${g.scores.length}: ${label}`,
          });

          // No label moves the nudge count, which reads the closing
          // text's status line and the turn's work instead. A plan
          // entry's complete verdict at the scorer moves nothing.
          if (label === "complete" && !planEntry) {
            // R3: use completeLeaf + activateNext. Never for a plan
            // entry: done is read from the plan document (Section 2),
            // not from this classifier's label.
            const completedId = g.id;
            const closedIds = await completeLeafReturningClosed(completedId, "scorer complete");
            const verdicts = closedPlanVerdicts(sess.state, closedIds);
            // E2: health run at completeLeaf site (scorer complete).
            await runHealth(completedId);
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "complete",
              detail: `${completedId}: Goal completed in ${g.completedRounds} rounds${verdicts}`,
            });
            queueMemoryCheckAtClose(completedId, g.title, closedIds);
            const nextId = activateNext(sess.state, completedId);
            activate(nextId, `${completedId} complete`);
            // L11: plan completion is a log line, not a speech.
            try { log(`Agentic: ${completedId} plan complete`); } catch { /* non-fatal */ }
            try { status(""); } catch { /* non-fatal */ }
          } else if (!planEntry && g.completedRounds >= g.maxRounds) {
            // R7: round budget → leaf blocked, toast once, then activateNext.
            // Never for a plan entry, whose maxRounds is not read.
            // blockedReason stays the literal the load-time recovery in
            // agent-state.ts matches. The detail and the toast name the
            // entry's kind, and an entry of kind "plan" here has no plan
            // document, so they also name how a plan entry is added.
            const kindNote = g.kind === "plan"
              ? "(kind plan with no plan document; a plan entry is added with planPath)"
              : "(kind task)";
            g.status = "blocked";
            g.blockedReason = "Max rounds reached";
            g.blockedAt = Date.now();
            g.updatedAt = Date.now();
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "block",
              detail: `${g.id}: Max rounds reached ${kindNote}`,
            });
            try { toast(`Agentic: ${g.id} blocked: max rounds reached ${kindNote}`); } catch { /* non-fatal */ }
            const nextId = activateNext(sess.state, g.id);
            activate(nextId, `${g.id} blocked`);
            try { status(""); } catch { /* non-fatal */ }
          }
          g.updatedAt = Date.now();
        } catch (err) {
          // The score joiner above sits after the awaited classify, so a
          // classify that throws leaves the hold set and the next turn that
          // does score writes its outcome against this controller call with
          // an unscored turn in between. The journal defines next_score as
          // the first turn scored after the call, which that row would still
          // satisfy, and a load reading it as the very next turn's verdict
          // would still be misled. Clearing here writes nothing and loses
          // one measurement rather than recording a misleading one.
          sess.jevScoreOutcomeStampId = null;
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "score_failed",
            detail: `${g.id}: ${headPoints(String(err), 150)}`,
          });
        }
        spendTurnLeaf();
      }
    } else {
      // H2: node is paused, blocked, or switched: skip scoring.
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "score_skipped",
        detail: `${turnLeaf.id}: status ${turnLeaf.status} at turn end`,
      });
      spendTurnLeaf();
    }
  }

  // The step watch's readings of this turn, as one decision wherever the
  // turn's main loop made a step, aborted turns included: the steps, the
  // tool calls they made and the first step whose answer carried an ASK:
  // line. The turn id is event text, so it is folded to one line and made
  // bracket-safe.
  if (stepWatchAtDelete !== null && stepWatchAtDelete.steps > 0) {
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "step_readings",
      detail: `turn ${kaizenLine(String(e.turnId))}: steps ${stepWatchAtDelete.steps}, tool uses ${stepWatchAtDelete.toolUses}, ask at step ${askSeenAtStepAtDelete ?? "none"}`,
    });
    // The step-effort readings of the same turn, as one decision beside
    // it: the steps, the readings fired, the settled readings by choice,
    // the readings that settled with no choice, the readings still
    // unsettled now, the rewrites applied by level and refused, and the
    // readings still unsettled when the step they were for fired. The
    // turn's last reading had no step after it, so its next_step_tools
    // outcome is none.
    const effort = stepWatchAtDelete.effort;
    const byChoice = STEP_EFFORT_OPTIONS.map((id) => `${id} ${effort.choices[id] ?? 0}`).join(", ");
    const chosen = STEP_EFFORT_OPTIONS.reduce((sum, id) => sum + (effort.choices[id] ?? 0), 0);
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "step_effort_readings",
      detail: `turn ${kaizenLine(String(e.turnId))}: steps ${stepWatchAtDelete.steps}, readings ${effort.readings} (${byChoice}, failed ${effort.settled - chosen}, pending ${effort.readings - effort.settled}), lowered ${effort.lowered}, raised ${effort.raised}, unrewritable ${effort.unrewritable}, late ${effort.late}`,
    });
    const lastReading = stepWatchAtDelete.effortReading;
    if (lastReading !== null) {
      stepWatchAtDelete.effortReading = null;
      shadowOutcome(host(), lastReading.stampId, "next_step_tools", "none");
    }
  }

  // Section 2 (plan-health-from-the-record): done and progress from the
  // plan document. For the entry that was active at turn start, when it is
  // a plan entry, read the document its plan holder names. Complete
  // (a header Status: Complete, or the document moved to an archive place)
  // completes the holder with the same steps the scorer's complete label
  // runs: completeLeaf, runHealth, a complete decision naming the document,
  // activateNext, activate. That completion waits for the checkout holding
  // the document: git status runs in planDir, and a branch with an
  // upstream, no commit ahead and no other line lets it run. Any other
  // answer leaves the entry active and logs one plan_complete_held
  // decision per holder per checkout state. A git read that cannot be used
  // completes as before and logs nothing. A Chapter count above the
  // stored one stores the new count and logs plan_progress; an
  // unchanged count logs nothing. A read document also sets the holder's
  // sectionCount and nextSection, silently. An unreadable or archived
  // document writes neither of those two. An unreadable document changes
  // nothing and logs one plan_record_unreadable decision per holder per
  // session.
  // Only the owner reads: a reader's state is never saved, and completion
  // would spawn a health run for nothing.
  // The reader never throws on a document it cannot read; the try/catch
  // here covers the completion steps, as the scorer's does.
  // The document is read under the directory the session runs in now, which
  // readPlanDocument in hooks/index.ts reads, because a persona works its plan in a linked worktree
  // while sess.workdir stays the launch checkout, whose copy gains no
  // Chapter and no Complete status until the plan's branch merges.
  // The held launch directory is the anchor the persona store and the workdir
  // files resolve against, and no document is ever read under it. Where the call
  // throws or answers with no directory, the reading is unreadable with the
  // live directory named as unavailable, and it takes the same once-per-
  // holder plan_record_unreadable log as a document the reader cannot read.
  // A shell that moved into a subdirectory of its checkout leaves the live
  // directory below the document, so resolvePlanDir walks up from it to the
  // nearest directory holding the document at planPath or an archive place.
  // The walk stops at the checkout's root, the first folder holding a .git
  // entry, so it never reaches the launch checkout a worktree sits inside.
  // A read under such an ancestor logs one plan_record_dir_resolved decision
  // per holder naming both directories. Where the walk ends with no hit, the
  // live directory is read and the reader names its own reason. A holder
  // whose status is complete or abandoned when this block runs, a goal_done
  // call during the turn among the ways, is still read, so its closing
  // Chapter is counted, but it logs neither plan_record_dir_resolved nor
  // plan_record_unreadable, and neither log is marked as written, so the
  // once-per-holder budget is not spent on a closed holder.
  const planHolder = turnLeaf ? planHolderOf(sess.state, turnLeaf) : undefined;
  const planPath = planHolder?.planPath;
  // Whether this turn's read found a Chapter above the stored count, or
  // found the document Complete or archived and completed the holder. The
  // compaction boundary step below reads a plan holder as mid-work unless
  // one of the two is true; an unreadable document sets neither.
  let planChapterAdvanced = false;
  let planCompletedByDocument = false;
  // This turn end's reading of the turn's plan holder's document, for the
  // run lines below, or null where no read ran or the read threw.
  let planReading: PlanRecordReading | null = null;
  // Whether the checkout holding `holder`'s document, read in `planDir`,
  // or the plan's pull request holds its completion. The checkout holds
  // where git answers a branch line with no upstream, a commit ahead, or any
  // line after it. A held entry logs one plan_complete_held decision naming
  // the holder, the document, the directory, the dirty count, the ahead
  // count and whether an upstream is set. A checkout read that cannot be
  // used, or no planDir, holds nothing and starts no further read, so the
  // completion runs as it does for a tree git cannot see. Behind a checkout
  // that read clean and pushed, the pull request holds where the host reads
  // it as an open draft, under one plan_complete_held decision naming the
  // holder, the document, the directory and the draft, and any other answer
  // of that read, or none, holds nothing. Either decision is logged again
  // only when its reason text changes, and the log is re-armed only where
  // neither read holds.
  const heldByCheckout = async (holder: GoalNode, docPath: string, planDir: string | null): Promise<boolean> => {
    const checkout = planDir === null ? null : await readPlanCheckout(planDir);
    if (planDir === null || checkout === null) {
      planCompleteHeldLogged.delete(holder.id);
      return false;
    }
    if (checkout.upstream && checkout.ahead === 0 && checkout.dirty === 0) {
      if (!(await readPlanPullRequestDraft(planDir, holder.pullRequest))) {
        planCompleteHeldLogged.delete(holder.id);
        return false;
      }
      const draft = holder.pullRequest === undefined ? "the branch's pull request is a draft" : `pull request ${holder.pullRequest} is a draft`;
      if (planCompleteHeldLogged.get(holder.id) !== draft) {
        planCompleteHeldLogged.set(holder.id, draft);
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "plan_complete_held",
          detail: `${holder.id}: ${headPoints(docPath, 150)}: checkout at ${headPoints(planDir, 200)}: held while ${draft}`,
        });
      }
      return true;
    }
    const reason = `dirty ${checkout.dirty}, ahead ${checkout.ahead}, upstream ${checkout.upstream ? "set" : "none"}`;
    if (planCompleteHeldLogged.get(holder.id) !== reason) {
      planCompleteHeldLogged.set(holder.id, reason);
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "plan_complete_held",
        detail: `${holder.id}: ${headPoints(docPath, 150)}: held until the checkout at ${headPoints(planDir, 200)} is clean and pushed: ${reason}`,
      });
    }
    return true;
  };
  // Completes `holder` on a document reading Complete or archived.
  // The document is the record for the holder's whole subtree, so its live
  // descendants (pending, active or paused, a task the worker added under
  // the plan node among them) are marked complete before the holder is,
  // each with one note naming the document and one complete decision, the
  // shape the scorer's complete branch writes for the one node it
  // completes. A descendant already complete or abandoned is left as it
  // is, nothing outside the holder's subtree is touched, and no walk goes
  // upward past the holder. An open ask on an entry this close completed
  // is settled as goal_done settles one: a worker's stays open with its
  // hold lifted, and one the controller opened closes as stood. The next
  // entry is then activated only where no open ask still blocks, the hold
  // goal_done's none-active branch honours, and with `onlyWhenIdle` only
  // where no entry is active as well, since a plan read beside the turn's
  // own holder can complete while another entry is being worked. Where
  // activation is held, an activeGoalId naming an entry this close
  // completed is cleared, so no pointer is left on a node the closing
  // write can fold away.
  const completeByDocument = async (holder: GoalNode, docPath: string, reading: Exclude<PlanRecordReading, { kind: "unreadable" }>, onlyWhenIdle: boolean, held: ProvenHoldReading): Promise<void> => {
    const completedId = holder.id;
    const cause = reading.kind === "archived"
      ? `plan document ${docPath} is archived at ${reading.at}`
      : `plan document ${docPath} reads Status: Complete`;
    const subtree: string[] = [holder.id];
    for (let i = 0; i < subtree.length; i++) {
      for (const child of sess.state.goals) {
        if (child.parentId === subtree[i] && !subtree.includes(child.id)) subtree.push(child.id);
      }
    }
    // The goals this close completes, the holder and each live
    // descendant, which its [MEMORY CHECK] asks about with any plan
    // parent completeLeaf's walk up completes.
    const closedHere: string[] = [holder.id];
    for (const id of subtree.slice(1)) {
      const descendant = sess.state.goals.find((g) => g.id === id);
      if (!descendant) continue;
      if (descendant.status !== "pending" && descendant.status !== "active" && descendant.status !== "paused") continue;
      closedHere.push(descendant.id);
      descendant.status = "complete";
      descendant.lead = null;
      descendant.notes.push(`completed with ${cause}`);
      descendant.updatedAt = Date.now();
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "complete",
        detail: `${descendant.id}: completed under ${completedId}, ${cause}`,
      });
    }
    for (const id of await completeLeafReturningClosed(completedId, "plan document complete", held)) {
      if (!closedHere.includes(id)) closedHere.push(id);
    }
    // A holder blocked over a child ("Child task blocked") ends
    // complete with no live reason and no lead left on it.
    holder.blockedReason = undefined;
    holder.lead = null;
    await runHealth(completedId);
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "complete",
      detail: `${completedId}: ${cause}${planVerdictSuffix(holder)}`,
    });
    queueMemoryCheckAtClose(completedId, holder.title, closedHere);
    // Each open ask on an entry this completion closed is settled as
    // goal_done settles one: a worker's stays open with its hold lifted,
    // and one the controller opened closes as stood.
    await closeAsksOnCompletedNodes(closedHere, "goal_done (plan document)", Date.now());
    if (openBlockingAsks(sess.state).length === 0 && (!onlyWhenIdle || !sess.state.goals.some((g) => g.status === "active"))) {
      const nextId = activateNext(sess.state, completedId);
      activate(nextId, `${completedId} complete`);
    } else if (sess.state.activeGoalId !== null && closedHere.includes(sess.state.activeGoalId)) {
      sess.state.activeGoalId = null;
    }
    try { log(`Agentic: ${completedId} plan complete (${cause})`); } catch { /* non-fatal */ }
    try { status(""); } catch { /* non-fatal */ }
  };
  // Whether `g` is complete or abandoned as it stands at the call. A plan
  // entry's status is read through it after the checkout and draft reads,
  // since the controller's tick or a goal tool can settle the entry while
  // those reads are awaited, and a settled entry is not completed again.
  const settledNow = (g: GoalNode): boolean => g.status === "complete" || g.status === "abandoned";
  if (sess.isOwner && planHolder && planPath) {
    const holder = planHolder;
    const holderClosed = holder.status === "complete" || holder.status === "abandoned";
    try {
      const { reading, liveDir, planDir } = await readPlanDocument(planPath);
      planReading = reading;
      if (liveDir !== null && planDir !== null && planDir !== liveDir) {
        if (!holderClosed && !planRecordDirResolvedLogged.has(holder.id)) {
          planRecordDirResolvedLogged.add(holder.id);
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "plan_record_dir_resolved",
            detail: `${holder.id}: ${headPoints(planPath, 150)}: resolved to ${headPoints(planDir, 200)} for live directory ${headPoints(liveDir, 200)}`,
          });
        }
      } else if (planDir !== null) {
        planRecordDirResolvedLogged.delete(holder.id);
      }
      // Ahead of either read of the pass hold, so a holder whose document
      // already reads Complete is held for its exam at this turn end.
      if (!holderClosed && !settledNow(holder)) await declareExam(holder, reading, planDir);
      if (reading.kind === "unreadable") {
        // The pass hold is read for an open holder whatever its document
        // reads, so its [GOAL TREE] line names a hold that stands.
        if (!holderClosed && !settledNow(holder)) await provenHold(holder, false);
        if (!holderClosed && !planRecordUnreadableLogged.has(holder.id)) {
          planRecordUnreadableLogged.add(holder.id);
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "goal",
            action: "plan_record_unreadable",
            detail: `${holder.id}: ${headPoints(planPath, 150)}: ${reading.reason}${liveDir !== null ? `; live directory ${headPoints(liveDir, 200)}` : ""}`,
          });
        }
      } else {
        // A readable document re-arms the once-per-session log, so a
        // document that becomes unreadable again later logs once more.
        planRecordUnreadableLogged.delete(holder.id);
        // A Chapter count above the stored one is a section closed: the
        // count is stored, plan_progress logged, and section-closed held
        // for the kit event stream with the helper's `<n> of <m>` detail,
        // to go out once the write below lands.
        if (reading.kind === "read") {
          const sectionClosed = sectionClosedDetailOf(holder.chapterCount ?? 0, reading.chapters, reading.sections);
          if (sectionClosed !== null) {
            const previous = holder.chapterCount ?? 0;
            holder.chapterCount = reading.chapters;
            holder.updatedAt = Date.now();
            planChapterAdvanced = true;
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "plan_progress",
              detail: `${holder.id}: ${planPath} Chapters ${previous} -> ${reading.chapters}`,
            });
            heldKitEvents.push(["section-closed", planPath, sectionClosed]);
          }
        }
        // The section total and the latest Chapter's Next: line, for the
        // board card that reads the store. Each is written only where it
        // differs, a null line removes the field, and neither write touches
        // updatedAt or logs a decision, since neither is progress.
        if (reading.kind === "read") {
          if (holder.sectionCount !== reading.sections) holder.sectionCount = reading.sections;
          if (reading.next === null) {
            if (holder.nextSection !== undefined) delete holder.nextSection;
          } else if (holder.nextSection !== reading.next) {
            holder.nextSection = reading.next;
          }
        }
        // The holder's status is read again after the awaited reads. An
        // open holder's pass hold is read whatever its document reads, so
        // its provenHold is set or deleted at every turn end, and nothing
        // completes while the hold stands. A skipped read is logged only
        // where the document would complete the holder.
        const documentComplete = reading.kind === "archived" || reading.complete;
        const open = holder.status !== "complete" && holder.status !== "abandoned";
        const released = documentComplete && open && !(await heldByCheckout(holder, planPath, planDir)) && !settledNow(holder);
        const held = open && !settledNow(holder) ? await provenHold(holder, released) : null;
        if (released && held !== null && held.hold === null && !settledNow(holder)) {
          await completeByDocument(holder, planPath, reading, false, held);
          planCompletedByDocument = true;
        }
      }
    } catch (err) {
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "plan_record_failed",
        detail: `${holder.id}: ${headPoints(String(err), 150)}`,
      });
    }
  }

  // The plan entries the walk up left open, read at every turn end on top
  // of the turn's own holder, so a document that turns Complete in a later
  // turn completes its plan whatever entry that turn started on. They are
  // derived from the tree rather than recorded: a plan node with a
  // planPath, not complete, abandoned or blocked, with at least one child
  // and every child complete or abandoned save its open closing leaf, so a
  // turn started on some other entry still completes it. A completion
  // marks the closing leaf complete with the plan, as a live descendant of
  // the holder, and the fold takes it at its next write. The turn's own
  // holder was read above and is not read twice. Each such plan's pass
  // hold is read whatever its document reads, so its provenHold is set or
  // deleted, and it completes only where no hold stands. Past that, a
  // reading short of Complete, or unreadable, changes nothing and logs
  // nothing, since such a plan is read at every turn end until it closes.
  // A Complete reading waits for the checkout holding the document, and
  // then for the plan's pull request to leave draft, as the holder's does,
  // with the same once-per-state plan_complete_held log. One read per such
  // plan; the owner alone reads, as for the holder, and a subagent's
  // completion, which is not the persona's own turn end, reads none.
  if (sess.isOwner && !completesSubagentLoop) {
    const leftOpen = sess.state.goals.filter((g) => {
      if (g.kind !== "plan" || !g.planPath || g === planHolder) return false;
      if (g.status === "complete" || g.status === "abandoned" || g.status === "blocked") return false;
      const closingLeaf = openClosingLeafOf(g);
      return sess.state.goals.some((c) => c.parentId === g.id)
        && sess.state.goals.every((c) => c.parentId !== g.id || c === closingLeaf || c.status === "complete" || c.status === "abandoned");
    });
    for (const plan of leftOpen) {
      try {
        const { reading, planDir } = await readPlanDocument(plan.planPath!);
        if (!settledNow(plan)) await declareExam(plan, reading, planDir);
        if (plan.status === "complete" || plan.status === "abandoned") continue;
        const documentComplete = reading.kind === "archived" || (reading.kind === "read" && reading.complete);
        const released = documentComplete && !(await heldByCheckout(plan, plan.planPath!, planDir)) && !settledNow(plan);
        const held = await provenHold(plan, released);
        // The plan's status is read again after the awaited reads.
        if (!released || held.hold !== null || settledNow(plan)) continue;
        await completeByDocument(plan, plan.planPath!, reading, true, held);
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "goal",
          action: "plan_record_failed",
          detail: `${plan.id}: ${headPoints(String(err), 150)}`,
        });
      }
    }
  }

  // The run lines (hooks/run-lines.ts) for the start, section and close
  // moments, settled only at the persona's own turn end in a worker session,
  // after the document read above has stored the Chapter count. A subagent's
  // completion settles none, since the worker's turn can still send its own.
  // The told count and the close are written before the send is awaited, so
  // a completion landing during the send finds the moment settled. A send
  // not taken still settles its moment and never becomes a prompt.
  //
  // The hour line's turn-end site follows, for each open run that owed
  // none of those moments at this turn end. It is sent where the holder is
  // in a place its last taken hour line did not tell, the thread has gone
  // RUN_LINE_HOUR_MS with no line recorded in any run of the tree, and the
  // turn shows work: it
  // called a work tool and its closing text does not open BLOCKED:. No stall
  // line is sent here, since a turn that ends is not stalled. A send
  // not taken sets turnTriedAt, which holds this site for the same span.
  // A holder whose hour line the controller's tick is sending now gets
  // nothing here, and the mark this site sets around its own send keeps the
  // tick off the same line. Both the open and the hour line key on the plan
  // holder of the tree's active leaf, never on the holder's own status.
  // Last, the turn's own reply calls join the run's replies.
  if (sess.isOwner && completesGateTurn && !skipped
    && isWorkerSession(sess.persona, coordinatorPersona, architectPersona, sess.state.goals.find((g) => g.parentId === null)?.source)) {
    // A reply of the turn's own: the turn holds a line, or the reply
    // backstop's direct call was taken for the turn's answer. A reply known
    // refused and a noted close are neither, so a moment owed at such a
    // turn end is settled by the plugin's line.
    const repliedThisTurn = replyLineAtDelete || replyBackstopSent;
    const documentReadAndOpen = planReading !== null && planReading.kind === "read" && !planReading.complete;
    let openedHolder: GoalNode | undefined;
    let closedHolder: GoalNode | undefined;
    const owedNoMoment: GoalNode[] = [];
    if (planHolder && runOpens(planHolder === activeLeafHolderOf(sess.state), documentReadAndOpen, planHolder.runLines !== undefined)) {
      planHolder.runLines = newRunLines(Date.now());
      openedHolder = planHolder;
    }
    if (planHolder?.runLines && planReading !== null && planReading.kind === "read" && planReading.title !== null) {
      planHolder.runLines.title = planReading.title;
    }
    for (const holder of [...sess.state.goals]) {
      const run = holder.runLines;
      if (run === undefined || run.closedAt !== undefined || !holder.planPath) continue;
      const chapters = holder.chapterCount ?? 0;
      const sections = holder.sectionCount ?? 0;
      const moment = runLineMomentOf(holder.status, holder === openedHolder, chapters, run.chapters);
      if (moment === null) {
        owedNoMoment.push(holder);
        continue;
      }
      if (moment === "abandoned") {
        run.closedAt = Date.now();
        continue;
      }
      run.chapters = chapters;
      if (moment === "close") {
        run.closedAt = Date.now();
        closedHolder ??= holder;
      }
      let outcome: string;
      if (repliedThisTurn) {
        run.byTurn += 1;
        run.threadAt = Date.now();
        outcome = RUN_LINE_BY_TURN;
      } else {
        const text = runLineText(moment, runLineTitleOf(run.title, holder.planPath), chapters, sections, holder.nextSection);
        try {
          const refusal = runLineRefusalOf(await toolCall({ tool: RUN_LINE_TOOL, message: scrubText(text).text }));
          if (refusal === null) {
            run.byPlugin += 1;
            run.threadAt = Date.now();
            outcome = RUN_LINE_BY_PLUGIN;
          } else {
            run.unsent += 1;
            outcome = runLineUnsentOf(headPoints(safeErrorText(refusal), RUN_LINE_ERROR_MAX_CHARS));
          }
        } catch (err) {
          run.unsent += 1;
          outcome = runLineUnsentOf(headPoints(safeErrorText(err), RUN_LINE_ERROR_MAX_CHARS));
        }
      }
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "run_line",
        detail: runLineDetailOf(holder.id, moment, chapters, sections, outcome),
      });
    }
    // A reply of the turn's own is a line on the thread whether or not a
    // moment was owed, so the stored time survives a restart.
    if (repliedThisTurn && planHolder?.runLines && planHolder.runLines.closedAt === undefined) {
      planHolder.runLines.threadAt = Date.now();
    }
    const showsWork = toolCallsAtDelete > 0 && !(statusLine !== null && statusLine.state === "blocked");
    for (const holder of owedNoMoment) {
      const run = holder.runLines;
      const now = Date.now();
      const chapters = holder.chapterCount ?? 0;
      const sections = holder.sectionCount ?? 0;
      const threadAt = threadLineAt(sess.state.goals);
      if (run === undefined || !holder.planPath
        || !hourLineOwed(holder === activeLeafHolderOf(sess.state), run, hourPositionOf(chapters, sections), threadAt, lastReplyCallAt(), now)) continue;
      if (!showsWork || hourLineHeld(run.turnTriedAt, now)) continue;
      // The tick's send for this holder, of this line or of a stall line,
      // is in flight: nothing is sent, pushed or moved, and this turn end
      // does not retry if that send fails. A mark older than
      // RUN_LINE_MARK_STALE_MS is settled as unsent under its own kind and
      // replaced by this site's own.
      const markAt = takeHourLineMark(hourLineInFlight(), run, holder.id, "hour", chapters, sections, now, sess.state.decisions);
      if (markAt === null) continue;
      const text = hourLineText(runLineTitleOf(run.title, holder.planPath), chapters, sections, hourLineSince(run, threadAt, lastReplyCallAt()), now);
      // A send that returns after another taker settled its stale mark and
      // replaced it raises hours and moves threadAt but writes no place, as
      // sendHourLine states, so it never undoes the newer send's place.
      try {
        sess.state.decisions.push(await sendHourLine(toolCall, run, holder.id, text, chapters, sections, () => Date.now(), () => hourLineInFlight().get(holder.id)?.at === markAt, () => { run.turnTriedAt = now; }));
      } finally {
        releaseHourLineMark(hourLineInFlight(), holder.id, markAt);
      }
    }
    // The holder whose close this turn end settled, else the turn's plan
    // holder where its run is open, so the turn that opens a run counts
    // its own reply calls.
    const repliesRun = closedHolder?.runLines ?? (planHolder?.runLines?.closedAt === undefined ? planHolder?.runLines : undefined);
    if (repliesRun !== undefined) repliesRun.replies += replyCallsAtDelete;
  }

  // The plan health request and its one outcome joiner. Everything here
  // writes journal lines and session memory and nothing else: no branch
  // above or below reads a value from it, and the one decision it can push
  // is the journal's own write-failure line.
  //
  // The origin of this turn settles the next_speaker outcome of the
  // previous plan health call, whatever entry that call was on. Every
  // record held for an entry that has completed, been abandoned or left
  // the tree is dropped, whichever entry this turn was on. Last, on a
  // completed turn on a plan entry, block-owner is asked over this turn's
  // closing text and the entry's last few.
  if (jevMode === "shadow") {
    const nextSpeakerStampId = sess.jevNextSpeakerStampId;
    if (nextSpeakerStampId !== null) {
      sess.jevNextSpeakerStampId = null;
      shadowOutcome(host(), nextSpeakerStampId, "next_speaker", wasChannelOrigin ? "channel" : wasDelivery ? "delivery" : "neither");
    }
    for (const heldId of [...sess.jevPlanHealth.keys()]) {
      const heldEntry = sess.state.goals.find((g) => g.id === heldId);
      if (!heldEntry || heldEntry.status === "complete" || heldEntry.status === "abandoned") sess.jevPlanHealth.delete(heldId);
    }
    if (turnLeaf && isPlanEntry(sess.state, turnLeaf)) {
      const entryId = turnLeaf.id;
      const entryOver = turnLeaf.status === "complete" || turnLeaf.status === "abandoned";
      // A subagent's completion is its report, not the worker's closing
      // text, so it asks nothing and enters no recent text.
      if (!skipped && !isMemoryCheckTurn && !completesSubagentLoop && sess.isOwner && !entryOver) {
        let record = sess.jevPlanHealth.get(entryId);
        if (record === undefined) {
          record = { closingTexts: [] };
          sess.jevPlanHealth.set(entryId, record);
        }
        // The one cut of the closing text, which both the request's
        // closingText and the recent list carry: the journal's state
        // column is exempt from the field clamp, so what bounds a call
        // line and the request body is this cut alone.
        const closingText = headPoints(e.answer, PLAN_HEALTH_TEXT_MAX);
        record.closingTexts.push(closingText);
        while (record.closingTexts.length > PLAN_HEALTH_RECENT_MAX) record.closingTexts.shift();
        const stampId = shadowAskPlanHealth(host(), closingText, [...record.closingTexts], jevMode, hookBudget);
        if (stampId !== null) sess.jevNextSpeakerStampId = stampId;
      }
    }
  }

  // Memory curation: distill, don't snapshot.
  // Skip curation on nudged turns: the controller's own instruction
  // is not a user preference and must not be distilled into a memory.
  // The turn's start recorded whether a nudge opened it, so a subagent
  // completing inside the turn does not make its end read as un-nudged.
  // A [MEMORY CHECK] turn is skipped too: its prompt and answer are the
  // plugin's question and a list of record names. A subagent's completion
  // is skipped as well: its answer is the subagent's report, not an
  // exchange with the operator, so it owes no record.
  if (!skipped && !turnNudgedAtDelete && !isMemoryCheckTurn && !completesSubagentLoop) {
    try {
      if (askedTextAtDelete.trimStart().startsWith("<task-notification>")) {
        // A turn opened by the harness's notification block for a finished
        // background task or subagent makes no memory call at all: no seam
        // call, no classify and no distill. What such an exchange holds is
        // the persona's own report rather than anything the operator stated.
        // A prompt carrying the block anywhere but its opening is an
        // operator's message and is classified as any other. The test reads
        // the text this turn opened with, recorded at turn.start, rather
        // than currentPrompt, which only the prompt hook sets: a plugin
        // turn or a continuation after a notification turn would otherwise
        // read the notification and be skipped.
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "memory",
          action: "memory_skipped_task_notification",
          detail: "the turn opened with a task notification, so no memory call was made",
        });
      } else {
        // The exchange, cut once: the kind state's last part.
        const exchangeText = `User asked: ${headPoints(currentPrompt(), PROMPT_HEAD_MAX)}\nWorker answered: ${headPoints(e.answer, 500)}`;
        // Bound to a name so the same bytes reach Haiku and Jev, whether
        // Jev is asked live ahead of Haiku or in shadow beside it.
        const memoryKindState =
          `What kind of memorable content is in this exchange? Answer with exactly one label.\n` +
          `A description of what happened this turn is "discard".\n` +
          `Only a fact or preference the user stated explicitly. An instruction to call a tool is discard.\n` +
          exchangeText;
        // The memory gate. Where memory-kind is named live, Jev is asked
        // first and awaited, bounded at the wait rule's Jev budget for
        // turn.complete. The classify below races the rule's model figure
        // and the distill bounds itself with its own timeoutMs. A classify
        // hold that gives up throws into the catch at the step's end as a
        // failed call does. Everywhere else
        // the gate is null and the step is Haiku, then Jev in shadow with
        // Haiku's value. The branch is tested here rather than left to
        // liveAsk, whose not-live path would journal a shadow call carrying
        // no Haiku value.
        const gate = jevMode === "shadow" && jevLive.includes(MEMORY_KIND)
          ? await liveAsk(host(), "turn.complete", hookBudget, "memory-kind", MEMORY_KIND, MEMORY_KIND_LABELS, memoryKindState, jevMode, jevLive)
          : null;
        // Whether a confident discard skips both Haiku calls, and the live
        // stamp a call the gate passed joins Haiku's label to.
        let gateSkips = false;
        let passedStampId: string | null = null;
        if (gate !== null) {
          const split = splitOf(gate.stampId);
          if ("reason" in gate) {
            // Haiku runs as today with no shadow call beside it. A seam
            // reason has its own call line naming it, written by liveAsk. A
            // `rejected` call has none, since liveAsk's catch returns before
            // any line is written, so this decision is its only record.
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "memory",
              action: "memory_gate_fallback",
              detail: `reason ${gate.reason}, stamp ${gate.stampId}, split ${split}`,
            });
          } else {
            const discard = gate.answer.probabilities["discard"];
            const p = typeof discard === "number" ? discard : null;
            // A holdout stamp, one in five by a hash of its id, runs Haiku
            // whatever Jev said, so the rate at which the gate would have
            // skipped a memory Haiku kept stays readable from the journal.
            if (split === "dev" && p !== null && Math.round(p * 100) >= memoryGateDiscardPercent()) {
              gateSkips = true;
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "memory",
                action: "memory_gate_skipped",
                detail: `p ${p}, stamp ${gate.stampId}, split ${split}`,
              });
            } else {
              passedStampId = gate.stampId;
              sess.state.decisions.push({
                timestamp: Date.now(),
                loop: "memory",
                action: "memory_gate_passed",
                detail: `${p === null ? "" : `p ${p}, `}stamp ${gate.stampId}, split ${split}, ${split === "holdout" ? "holdout" : "below-floor"}`,
              });
            }
          }
        }
        const kind = gateSkips ? null : answeredOrThrow(await classifyMemoryKind(memoryKindState));
        if (gate === null) {
          // The decision seam, in shadow.
          shadowAsk(
            host(),
            "memory-kind",
            MEMORY_KIND,
            MEMORY_KIND_LABELS,
            memoryKindState,
            jevMode,
            typeof kind === "string" ? kind : null,
            undefined,
            undefined,
            hookBudget,
          );
        } else if (passedStampId !== null && typeof kind === "string") {
          // Haiku's label against the live call, so the journal holds both
          // answers for one input as a shadow answer line does.
          shadowOutcome(host(), passedStampId, "haiku_kind", kind);
        }
        if (kind && kind !== "discard" && sess.isOwner) {
          // The record is owed, not written here: the controller tick's
          // drainMemoryOwed writes it, by a fork of the transcript while
          // the prompt cache is warm and by the Haiku distill otherwise,
          // so the handler makes no model call past the gate and a slow
          // writer never holds the next turn. The item carries the bytes
          // the gate saw, and the turn head names the turn to the fork by
          // the text it opened with, a delivery's context block removed:
          // currentPrompt, which the prompt head reads, is an earlier
          // turn's on a delivery, proposal or continuation turn. Only the
          // session that owns the persona writes
          // its records, so a passive reader's gate result is dropped and
          // its queue stays empty. A fifth item drops the oldest.
          const dropped = pushMemoryOwed(sess.state.memoryOwed, {
            turnId: typeof e.turnId === "string" ? e.turnId : "",
            kind: memqKindOf(kind),
            promptHead: headPoints(currentPrompt(), PROMPT_HEAD_MAX),
            answerHead: headPoints(answerScrubbed, 500),
            turnHead: headPoints(deliveredRecordText(turnOpeningText(askedTextAtDelete)).trim(), PROMPT_HEAD_MAX),
            at: Date.now(),
          });
          for (const old of dropped) noteMemoryOwedDropped(old, `the queue held ${MEMORY_OWED_MAX}, so the oldest item made way for the newest`);
        }
      }
    } catch {
      // Curation failed; non-fatal.
    }
  }

  // S12: increment turnsSince for self-review debounce.
  if (sess.state.monitor.selfReview) {
    sess.state.monitor.selfReview.turnsSince += 1;
  }

  // D4: every record stamped with this turn gets the turn's answer as its
  // reply and is marked answered. One break-in scan can stamp several
  // flagged records with the running turn, so a turn can close over more
  // than one; the model read all of them before it answered, so the one
  // answer is the reply to each. A record may already be resolved: the owner
  // does the work and calls agentic_resolve inside the stamped turn, so the
  // reply is filed for a resolved record too and its resolution stays as it
  // is. A record delivered on its wait alone is never stamped, so it never
  // matches here. A subagent's completion files nothing, whatever turn id it
  // carries: its answer is the subagent's report, not the reply.
  // A refused turn answers nothing, whatever text it carries. Where it made
  // no tool call, nothing read its records, so each goes back to pending for a
  // turn that can read it, REFUSED_RETURNS_MAX times at most. Where it made
  // one, a record may have been read and acted on, so each stays as it is. A
  // call seen by the step watch or by the turn's tool ring is a call made. Both
  // hold the main loop's calls alone: a background subagent never sees this
  // turn's records, so its call says nothing about whether they were read.
  // Where no step watch stands under the turn's id, as after a plugin reload
  // inside the turn, the calls were not counted. An unknown count is not a
  // count of 0, so each record stays as it is.
  if (sess.isOwner && !completesSubagentLoop) {
    const persona = sess.persona;
    const store = commonsStore();
    const allRecords = await listInboxRecords(store, persona);
    // An absent turn id matches nothing. A record delivered on its wait
    // alone is delivered and unstamped by design, so an undefined id
    // compared against an unstamped record would match every one of them
    // at once and file this turn's answer as a reply to each.
    const turnId = typeof e.turnId === "string" && e.turnId.length > 0 ? e.turnId : null;
    const matching = turnId === null ? [] : allRecords.filter(
      (rec) => (rec.status === "delivered" || rec.status === "resolved") && rec.turnId === turnId
    );
    const answering = Boolean(e.answer) && e.reason !== "aborted" && !refused;
    const refusedUnread = refused && stepWatchAtDelete?.toolUses === 0 && scoreToolsAtDelete.calls.length === 0;
    for (const record of matching) {
      // One record whose stored value fails to read or parse must not cost
      // the rest of them their replies, nor the persist below. The guard is
      // the per-record body and nothing wider: the listInboxRecords read
      // that feeds this loop sits outside it, and a failure there throws
      // past the persist.
      try {
        if (answering) {
          // AX4: write reply, mark answered
          // The read and the parse, the only steps here that can throw, run
          // before either write, so a stored value that cannot be read back
          // leaves nothing written at all: no reply record on a record that
          // never reaches answered, which is the state the failure decision
          // below reports.
          const existing = await store.get(record.key);
          const parsed = existing
            ? (typeof existing === "string" ? JSON.parse(existing) : existing)
            : null;
          // BE2: use writeReplyRecord so the value is an object, not a string
          await writeReplyRecord(store, persona, record.id, answerScrubbed, { host: host() });
          if (parsed !== null) {
            if (parsed.status === "delivered") parsed.status = "answered";
            await store.set(record.key, parsed);
          }
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "operator_answered",
            detail: `record ${record.id} replied`,
          });
        } else {
          // AX4: empty answer, aborted or refused. The record keeps its status
          // (delivered, or resolved with its resolution), its stamp and no
          // reply until the TTL: a later turn is not the one the plugin
          // opened for it, so none re-stamps it. Two exceptions go back to
          // pending: a record a refused turn left unread, here, and a record
          // whose taking session is gone, which a later session of the
          // persona gives back once (isLeftByTaker in operator.ts). The list
          // read above is older than this write, so the record is read again
          // by its key and changed only where it still reads delivered under
          // this turn's id.
          let left = `left ${record.status}`;
          if (refusedUnread && record.status === "delivered") {
            const fresh = parseStoreRecord<InboxRecord>(await store.get(record.key));
            const returns = fresh?.refusedReturns ?? 0;
            if (fresh !== null && fresh.status === "delivered" && fresh.turnId === turnId && returns < REFUSED_RETURNS_MAX) {
              const { turnId: _turnId, deliveredAt: _deliveredAt, ground: _ground, ...kept } = fresh;
              await store.set(record.key, { ...kept, status: "pending", refusedReturns: returns + 1 });
              left = "returned to pending";
            } else if (fresh !== null) {
              left = `left ${fresh.status}`;
            }
          }
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "operator_turn_unanswered",
            detail: `record ${record.id} turn ${e.turnId} ended with no answer (${refused ? "refused" : "empty or aborted"}); ${left}`,
          });
        }
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "operator_reply_failed",
          detail: headPoints(`record ${record.id} reply refused, left ${record.status}: ${err instanceof Error ? err.message : String(err)}`, 200),
        });
      }
    }
  }

  // Section 5 (goal-every-turn): the live-agent reading, shared by the
  // record close just below and the compaction boundary further down, and
  // taken at most once per completion, at the first of the two that
  // consults it. The close consults it only once its lead rule and open-ask
  // rule have both declined, and the boundary only where a turn end could
  // be durable, so a completion neither needs it on never reads the list.
  // A read that fails is no live agent, which liveTopLevelAgentRunning
  // explains and logs once.
  let liveAgentRead: Promise<boolean> | null = null;
  const readLiveAgent = (): Promise<boolean> => {
    if (liveAgentRead === null) liveAgentRead = liveTopLevelAgentRunning();
    return liveAgentRead;
  };

  // Section 6 (goal-every-turn): route one, promoting a plan-touching bare
  // record into the goal tree, runs inside the record block below, above the
  // close and under the same guard. The order is load-bearing: the close can
  // set the open record `delivered` on a live verdict, and route one reads the
  // open record, so a plan-touching bare record is promoted before the close
  // judges it, or it reads `delivered` where the plan says `promoted`. It sits
  // after the reap for the same reason the close does, so a record the timeout
  // has already judged is never promoted, and it shares the close's own
  // skipped-turn rule: a turn the operator aborted leaves the record as it
  // was, and an entry queued off an aborted turn would announce itself to the
  // coordinator persona all the same.

  // The turn budget: a root seeded with one counts each of the persona's own
  // completed turns, and at the budget blocks with "Turn budget reached",
  // pauses every active entry and opens one blocking ask to the operator
  // naming the goal and the count. A root with no budget counts nothing,
  // which is every root goal_create makes. Every completed turn counts, a
  // nudge, a delivered record and a memory check among them, since each
  // follows or drives the goal's work, save the supervisor's priming turn,
  // so a restart costs the goal nothing, and a [SUPERVISOR-ASK] turn, which
  // the same reading marks. An aborted, errored or refused turn
  // spends none, and a root the budget already blocked counts none against
  // it until goal_resume lifts it. The ask is one per block, as the cost cap's
  // is: a standing own ask is left, and a lifted one is withdrawn before the
  // next opens. The step sits above the record close, so the blocking ask
  // it opens is one the close's open-ask rule reads.
  // The root's total, turnsTotal, takes one for every turn this step would
  // count and also for a turn completed while the budget blocks the root,
  // since a turn the session takes while it waits for its release is part
  // of what the goal cost. Only a root that already carries the total gains
  // on it, so a root seeded before the field never starts one partway. The
  // blocked root's updatedAt is left alone, so its stamp still dates its
  // block.
  // A turn this step would count takes a free turn where one is owed on the
  // root (takeFreeTurn), one a release from a wait earned before this turn
  // ended: it adds to turnsTotal as above and nothing to turnsSpent, so it
  // cannot block the root, and logs one budget_free_turn decision naming the
  // entry and the thing it waited on. A root the budget blocks takes none,
  // and nor does one already at its budget unblocked, which a lowered
  // budget leaves, so that turn is counted and blocks it.
  if (completesGateTurn && sess.isOwner && !skipped && !completesPrimingTurn) {
    const root = sess.state.goals.find((g) => g.parentId === null);
    if (root && typeof root.turnBudget === "number" && root.status !== "complete" && root.status !== "abandoned"
      && typeof root.turnsTotal === "number") root.turnsTotal += 1;
    const freeTurn = root && typeof root.turnBudget === "number" && root.status !== "complete" && root.status !== "abandoned"
      && !(root.status === "blocked" && root.blockedReason === TURN_BUDGET_REASON)
      && (root.turnsSpent ?? 0) < root.turnBudget
      ? takeFreeTurn(root, freeTurnsOwedAtDelete, turnEndedAtDelete)
      : null;
    if (root && freeTurn !== null) {
      root.updatedAt = Date.now();
      sess.state.decisions.push({
        timestamp: root.updatedAt,
        loop: "goal",
        action: "budget_free_turn",
        detail: `${root.id}: free turn after ${freeTurn.entry}'s wait on ${freeTurn.thing}; ${root.turnsSpent ?? 0} of ${root.turnBudget} turns spent`,
      });
    } else if (root && typeof root.turnBudget === "number" && root.status !== "complete" && root.status !== "abandoned"
      && !(root.status === "blocked" && root.blockedReason === TURN_BUDGET_REASON)) {
      const budgetNow = Date.now();
      root.turnsSpent = (root.turnsSpent ?? 0) + 1;
      root.updatedAt = budgetNow;
      if (root.turnsSpent >= root.turnBudget) {
        root.status = "blocked";
        root.blockedReason = TURN_BUDGET_REASON;
        root.blockedAt = budgetNow;
        for (const g of sess.state.goals) {
          if (g.status !== "active") continue;
          g.status = "paused";
          g.blockedReason = TURN_BUDGET_PAUSED_REASON;
          g.pausedAt = budgetNow;
          g.releasedBy = "operator";
          g.updatedAt = budgetNow;
          // This pause waits on no ask, no pull request and no check, so a
          // link an earlier pause left goes.
          delete g.waitsOnAsk;
          delete g.waitsOnPullRequest;
          delete g.waitsOnOutcomes;
          delete g.waitsOnRecord;
        }
        sess.state.activeGoalId = null;
        sess.state.decisions.push({
          timestamp: budgetNow,
          loop: "goal",
          action: "block",
          detail: `${root.id}: ${TURN_BUDGET_REASON} (${root.turnsSpent} of ${root.turnBudget} turns)`,
        });
        if (!ownAskStands(sess.state, "turn-budget", root.id)) {
          const askText = turnBudgetAskText(root);
          await withdrawLiftedAskBy(sess.state, sess.persona, "turn-budget", root.id, budgetNow);
          const opened = await openLedgerAsk(sess.state, sess.persona, sess.mySessionId, root.id, ASK_TITLE_TURN_BUDGET, askText, "", "turn-budget", true, budgetNow);
          if (typeof opened === "string") {
            sess.state.decisions.push({
              timestamp: budgetNow,
              loop: "monitor",
              action: "ask_cap_refused",
              detail: `${root.id}: turn-budget ask refused: ${opened === "cap" ? `the blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : opened}`,
            });
          } else {
            sess.state.decisions.push({
              timestamp: budgetNow,
              loop: "monitor",
              action: "ask_opened",
              detail: `${root.id}: turn-budget: ${root.turnsSpent} of ${root.turnBudget} turns (ask ${opened.id})`,
            });
            try { toast(`Agentic: ${root.id} blocked: turn budget reached (${root.turnsSpent} of ${root.turnBudget} turns)`); } catch { /* non-fatal */ }
          }
        }
        try { status(""); } catch { /* non-fatal */ }
      }
    }
  }

  // Section 5 (goal-every-turn): the record close, at the persona's own turn
  // end under the true-boundary guard, and the `none` arm of the
  // next_prompt_kind outcome beside it. The reap runs first, so a record
  // past its timeout is expired here as well as at the load and the store
  // write, and the close then reads a record the timeout has already judged.
  // The expiry writer runs on every own turn end whether or not the turn
  // was skipped, since an expired record's stamps are bookkeeping the turn
  // did not touch; the close itself runs only where the turn was not
  // skipped, so a skipped turn leaves the record exactly as it was. Position
  // is load-bearing on both sides: the ask step above is what opens a
  // blocking ledger entry, which the close's open-ask rule reads, and the
  // outcome loop below reads the status the close sets.
  if (completesGateTurn && sess.isOwner) {
    reapTurnRecords(sess.state, Date.now());
    settleExpiredDispositionStamps();
    if (!turnOpenAfterDelete && !skipped) {
      // A promotion whose add was refused leaves its record open, and the
      // close is skipped this turn end so a live verdict cannot deliver it
      // before the next boundary tries again. A noted reading made no add, so
      // its record goes to the close like any other.
      const keptOpen = await promotePlanTouchingRecord(
        planEditedPathsAtDelete, coordinatorPersona, architectPersona,
        () => turnStartSeq() !== turnStartSeqAtDelete,
      );
      if (!keptOpen) await closeTurnRecordAtTurnEnd(
        turnLeaf ? turnLeaf.objective : "", e.answer, askedTextAtDelete, activityTextAtDelete, endedOnLead,
        readLiveAgent, () => turnStartSeq() !== turnStartSeqAtDelete, jevMode, jevLive, hookBudget,
      );
    }
  }

  // Section 4 (goal-every-turn): the record_delivered_within outcome, which
  // answers every turn-open call that opened or continued a record. Each such
  // call is held on its record as a pending stamp and settles exactly once:
  // true at the first of the persona's own completions that finds the record
  // delivered, false at the third of them without one. The entry is dropped as
  // its line is written, which is what holds one call to one outcome line.
  //
  // A record carried across several messages holds several pending stamps, one
  // per call, and each counts its own turns from where it joined, so the call
  // that opened the record settles earlier than the call that continued it.
  //
  // Only the persona's own turn end counts a turn, which completesGateTurn is
  // the test for: a background subagent's completion arrives while the
  // persona's turn is still open and carries the subagent's agentId, so it
  // advances nothing here. A reader session counts nothing either, since the
  // records are the holder's. A record with no pending stamp is a record no
  // call is waiting on, which is every record under the kill switch, so the
  // absence of a stamp is the mode gate and no mode is read here.
  //
  // Position is load-bearing: this reads `record.status` and must run after
  // everything on this handler that can set it. The step that closes a record
  // `delivered` belongs between the lead read above and the compaction
  // boundary below, so this block sits at the far end of that window, right
  // before the boundary. Anything inserted into the window therefore lands
  // ahead of it. Put a status-setting step below this block instead and a
  // record delivered on its own third turn has `false` written for that call:
  // the outcome reads the status one step before it is set, which is exactly
  // the boundary case the journal's labelling pass is for, and no assertion
  // on a record delivered earlier than its third turn can see it.
  if (completesGateTurn && sess.isOwner) {
    for (const record of sess.state.turnRecords) {
      const pending = record.pendingStamps;
      if (pending === undefined || pending.length === 0) continue;
      const delivered = record.status === "delivered";
      const held: TurnRecordStamp[] = [];
      for (const stamp of pending) {
        if (delivered) {
          shadowOutcome(host(), stamp.stampId, "record_delivered_within", "true");
          continue;
        }
        const turns = stamp.turns + 1;
        if (turns >= RECORD_OUTCOME_TURNS) {
          shadowOutcome(host(), stamp.stampId, "record_delivered_within", "false");
          continue;
        }
        held.push({ stampId: stamp.stampId, turns });
      }
      if (held.length === 0) delete record.pendingStamps;
      else record.pendingStamps = held;
    }
  }

  // The compaction boundary: every completion of the persona's own turn,
  // the one carrying the id turn.start carried, recomputes the owed bank,
  // save a [MEMORY CHECK] turn's, which leaves it as it found it.
  // The owed bank was cleared at the delete, so here it is only set, where
  // that turn stopped at a durable point, and the first main-loop tool call
  // of a later turn runs the kit's boundary command, which records the
  // marker the session.compact handler in hooks/index.ts honors. A turn that made no tool call
  // therefore never carries a stale bank into a later turn that ended
  // mid-work or on a lead, even where this handler throws before reaching
  // this step. A background subagent's completion inside the open turn, or
  // one for a turn this session never saw start, is not the persona's own
  // and leaves the owed bank as it is. A turn still open after this
  // completion's delete, a reader session and a skipped turn each owe none.
  // A durable point is read from fixed signals: the closing text opens with
  // no BLOCKED: or WAITING: line, whatever the entry's kind, and the entry
  // active at turn start either has no plan holder (a task entry) or its
  // holder's document gained a Chapter or completed the holder this turn,
  // or a goal_done call this turn completed the holder, named on the holder
  // itself or on any descendant whose completion closed it. goal_done is the worker's own
  // statement that the entry is finished. That holder is read at the
  // delete and must still read complete there, so a holder left with every
  // child closed by a drop, and an abandoned holder, are not finished this
  // way. A plan holder that did none of these is mid-section and owes
  // nothing, since a marker there would license compaction mid-work.
  // Where the entry the turn left active differs from the one active at
  // turn start (goal_add activating a plan in a turn that opened with none,
  // or goal_done moving on to a pending plan), that end entry is read too:
  // a plan holder of its own, not complete or abandoned and not the
  // turn-start holder, is mid-section, since no plan-record read ran for it
  // this turn and a plan the turn only reached has banked no Chapter. The
  // one exception is the turn between two plans: where goal_done completed
  // the turn-start holder and the main loop made no isNudgeCountWork call
  // after that goal_done, the plan it activated got no work in the turn,
  // so it does not make the turn mid-section. goal_done's answer tells the
  // worker to end the turn there. A channel reply and a record to another
  // persona are not work calls, and one work call or agent dispatch after
  // the goal_done keeps the end holder mid-section. An end entry under the
  // turn-start holder changes nothing. The end entry is the one the turn
  // itself left active, read at the delete, before this handler's own
  // scorer or document-complete step activates the next entry. An entry
  // this handler activates got no work in the turn, so the point between
  // plans stays durable. A background agent the main loop started and
  // still running, read from the engine's agent list through the shared thunk
  // above, makes the turn not durable either: its work lands after this
  // turn's end, so a marker here would license compaction while that work
  // is in flight. The list is read here only where every other durable
  // signal already holds, and the record close above will already have
  // read it on a turn its agent rule reached, so the two consult one
  // reading. A blocking ask open at the turn's end, read off the ledger
  // after the marker step above that opens it, makes the turn not durable
  // as a WAITING: lead does: the plan's Goal lists an open ask beside the
  // lead and the live agent as what puts an open record in flight, and an
  // outstanding blocking ask is the waiting state reached by an ASK: line
  // under a BLOCKED: lead. A non-blocking ask is a question the work
  // proceeds past, so it holds nothing here either. The open ask is a
  // synchronous fact like the lead, so it gates the list read too. An
  // open turn record with no lead, no open ask and no live agent is idle, and idle is
  // durable, so a record alone never withholds the bank. It runs after the
  // plan-record read, which settles the Chapter signal. Its boundary facts
  // were read at the delete. Where a newer turn has started since, this
  // completion settled too late: that turn's first tool call may have run
  // already, so a bank set now could only land mid-turn, and nothing is set
  // or logged. The count is compared after the read below, so a turn that
  // starts during that read is seen. A [MEMORY CHECK] turn's end neither
  // clears nor sets the owed bank, as at the delete above.
  const askHolds = openBlockingAsks(sess.state).length > 0;
  const liveAgent = completesGateTurn && !turnOpenAfterDelete && sess.isOwner && !skipped && !endedOnLead && !askHolds
    ? await readLiveAgent()
    : false;
  // The durable value, where this end computed one, for the checkpoint
  // restart rule below.
  let durableAtEnd: boolean | null = null;
  if (completesGateTurn && !completesMemoryCheckTurn) {
    if (turnStartSeq() !== turnStartSeqAtDelete) {
      setPendingCompactionBank(null);
    } else {
      const endLeaf = activeIdAtDelete === null || activeIdAtDelete === turnLeaf?.id
        ? undefined
        : sess.state.goals.find((g) => g.id === activeIdAtDelete);
      const endHolder = endLeaf ? planHolderOf(sess.state, endLeaf) : undefined;
      const holderDoneByGoalDone = planHolder !== undefined && planHolder.id === holderDoneByGoalDoneIdAtDelete;
      const endHolderOpen = endHolder !== undefined && endHolder !== planHolder
        && endHolder.status !== "complete" && endHolder.status !== "abandoned"
        && !(holderDoneByGoalDone && !workAfterHolderDoneAtDelete);
      const midSection = (planHolder !== undefined && !planChapterAdvanced && !planCompletedByDocument && !holderDoneByGoalDone) || endHolderOpen;
      const durable = !turnOpenAfterDelete && sess.isOwner && !skipped && !endedOnLead && !askHolds && !midSection && !liveAgent;
      // While a checkpoint restart is under way (checkpointPromptsHeld) the
      // session is about to be stopped, and must
      // not pay for a summary of a conversation it is leaving, so a durable
      // end sets no bank. Past the hold's bound the bank returns.
      setPendingCompactionBank(durable && !checkpointPromptsHeld(checkpoint, Date.now()) ? { turnKind: turnKindAtStart } : null);
      durableAtEnd = durable;
    }
  }

  // The checkpoint restart rule (hooks/checkpoint-restart.ts), on the owning
  // session's own main-loop turn end where the switch does not read off. It
  // reads the fill and writes up to three decision-journal events, and each
  // write's failure is noted as every journal write's is. Under live, a
  // restart verdict also requests the restart, as the last paragraph below
  // states.
  //
  // The session's first such end reads the fill the rule's no-gain condition
  // compares, durable or not, and writes session_first_turn, the fresh
  // start's cost the checkpoint reading prices. The first such end after a
  // compaction of the main conversation ran writes compaction_first_turn,
  // the turn whose cache writes rebuild what the compaction cut, and clears
  // the flag the compaction set. A first turn whose end follows a
  // compaction writes compaction_first_turn alone, since its cache writes
  // rebuild the compacted conversation and the reading prices each turn
  // once. Both carry the model and the four token counts as the turn's
  // meter line carries them, and the fill read here.
  //
  // An end that computed its durable value calls the rule and writes one
  // checkpoint_restart event with its verdict, every failing condition
  // joined by commas, since an event's detail holds no lists, the fill, the
  // floor, the engine's two counts as the rule read them, and the operator's
  // quiet time. Under live it also carries requested, true only where this
  // end saved a restart request, so a restart verdict that requested nothing
  // reads apart from one that did. A message waiting to be brought back as a
  // turn of its own is read off the bring-back's queued-line flag before its
  // link takes it, which happens off this chain after this handler, and any
  // such message counts as the operator's, since the flag carries no
  // sender's class.
  // The bring-back's other flag is set by a tool refusal whether or not a
  // message waits, so it is not read here.
  // Under shadow a session stops calling the rule after its first restart
  // verdict, since a live session would have ended there. A throw anywhere
  // in this block is logged and stops here, so the save, the follow-ups and
  // the bring-back below still run.
  //
  // Under live, a restart verdict pushes one restart_requested decision, the
  // one supervisor_restart pushes, which the supervisor reads as a restart
  // to take once this turn has ended, and saves it. The detail names the
  // fill, rounded as the checkpoint note reminder rounds it. The turn's
  // facts were read at the delete and the rule ran after awaits, so where a
  // newer turn has started since, no restart is taken and the bank is left
  // as the durable step above left it. That check runs once, before the
  // save, so a turn that starts while the save is in flight is not seen
  // here, and a request that saves then stands. Otherwise the bank that step
  // set is cleared before the save, so no tool call during the save can
  // take it, and a session that restarts does not also compact. The save is
  // handed a rollback that drops the request, which the store write runs on
  // a refused path before it writes anything, so the store a yield to a
  // rival session writes does not carry the request. A save that fails or
  // throws takes the request back out of memory, so no later save carries
  // it, is logged, and sets the bank again where no newer turn has started
  // during it and no other end's saved request holds the prompts, as the
  // durable step does. A request that is saved is the session's one
  // request: the rule is not called again, the note reminder in
  // hooks/tool-call.ts attaches no line, and handover_write there refuses,
  // so the note marked below is not replaced. The saved decision is kept in
  // the checkpoint memory, so the bound's acts can withdraw it. One that is
  // not saved requested nothing, so the rule runs again at a later turn
  // end. Once the
  // request is saved, the hand-over note this session wrote this turn is
  // written again with restartRequested true, which is what lets the next
  // session take delivery of it. A note that is absent, unreadable, another
  // persona's or another session's is left as it is and logged, and so is a
  // write that fails. The restart stands either way, and the next session
  // takes the recap's path.
  if (completesGateTurn && sess.isOwner && checkpoint.mode !== "off") {
    try {
      const firstTurn = !checkpoint.firstTurnEnded;
      const afterCompaction = checkpoint.compactionRan;
      const callsRule = durableAtEnd !== null && !checkpoint.restartWritten;
      if (firstTurn || afterCompaction || callsRule) {
        const percent = await readContextPercent();
        if (firstTurn || afterCompaction) {
          const meterLine = JSON.parse(meterTurnLine(meterFacts)) as Record<string, EventDetailValue>;
          const turnDetail = {
            model: meterLine.model,
            inputTokens: meterLine.inputTokens,
            outputTokens: meterLine.outputTokens,
            cacheReadTokens: meterLine.cacheReadTokens,
            cacheCreationTokens: meterLine.cacheCreationTokens,
            percent,
          };
          if (firstTurn) {
            checkpoint.firstTurnEnded = true;
            checkpoint.firstTurnPercent = percent;
            if (!afterCompaction) await writeCheckpointEvent("session_first_turn", turnDetail);
          }
          if (afterCompaction) {
            checkpoint.compactionRan = false;
            await writeCheckpointEvent("compaction_first_turn", turnDetail);
          }
        }
        if (callsRule) {
          const operatorQuietMs = Date.now() - (checkpoint.operatorAt ?? checkpoint.startedAt);
          // The turn-pending fact: a turn this end has sent (the backstop's
          // re-prompt, a [MEMORY CHECK] from a close above) or will send (the
          // held turn-back, an owed [MEMORY CHECK], an owed re-prompt, or a
          // record the completion drain would deliver). The owed check and
          // re-prompt were read at the delete; the two sent parts and the
          // turn-back are this handler's own. The inbox is read here, last
          // and only where nothing else is pending, since the store read
          // awaits and the delete point reads before the first await; the
          // completion drain below reads it later still, so a record that
          // arrived since the delete is one this end would deliver. A store
          // that will not read delivers nothing.
          //
          // Under live, where the verdict with the inbox part read as false
          // is restart, restartPending is raised in the same synchronous step
          // as that verdict, before the inbox read's first await, so a tick
          // that runs during the read or the save holds its prompts
          // (checkpointPromptsHeld). It is cleared once the save settles,
          // whatever its outcome: after restartWritten and the save's time
          // on a save that lands, and by the finally on a hold verdict, a
          // newer turn, or a save that fails, throws or yields.
          const turnPendingSent = replyBackstopReprompted || memoryCheckSentHere || turnedBackEntryId !== null || memoryCheckOwedAtDelete || repromptOwedAtDelete;
          const decide = (turnPending: boolean) => decideCheckpointRestart({
            mode: checkpoint.mode,
            durable: durableAtEnd === true,
            percent,
            operatorOpenedTurn: operatorOpenedTurnAtDelete,
            operatorQuietMs,
            operatorWaiting: sess.repromptLineOwed,
            openAsks: openAsksOnLiveEntries(sess.state).length,
            firstTurnPercent: checkpoint.firstTurnPercent,
            backgroundTasks: checkpointCountsAtDelete.backgroundTasks,
            sessionCrons: checkpointCountsAtDelete.sessionCrons,
            noteWritten: noteWrittenAtDelete,
            turnPending,
            shadow: checkpoint.mode === "shadow",
          });
          let decision = decide(turnPendingSent);
          let requested = false;
          try {
            if (checkpoint.mode === "live" && decision.verdict === "restart" && percent !== null && turnStartSeq() === turnStartSeqAtDelete) {
              checkpoint.restartPending = true;
            }
            if (!turnPendingSent) {
              let deliverable = false;
              const readInbox = inboxDeliverableNow();
              try { deliverable = readInbox !== null && await readInbox(); } catch { /* an unreadable store delivers nothing */ }
              decision = decide(deliverable);
            }
            if (decision.verdict === "restart" && checkpoint.mode === "shadow") {
              checkpoint.restartWritten = true;
            } else if (decision.verdict === "restart" && percent !== null && turnStartSeq() === turnStartSeqAtDelete) {
              setPendingCompactionBank(null);
              const request: AgentState["decisions"][number] = {
                timestamp: Date.now(),
                loop: "monitor",
                action: "restart_requested",
                detail: `${CHECKPOINT_REQUEST_DETAIL_PREFIX} ${Math.round(percent)} percent`,
              };
              sess.state.decisions.push(request);
              let saved = false;
              let fault = "the store write was not saved";
              try {
                saved = await persist(() => dropDecision(request));
              } catch (err) {
                fault = headPoints(safeErrorText(err), 150);
              }
              if (saved) {
                requested = true;
                checkpoint.restartWritten = true;
                checkpoint.restartSavedAt = Date.now();
                checkpoint.request = request;
                checkpoint.requestPersona = sess.persona;
                checkpoint.restartPending = false;
                try {
                  const mark = handoverRestartMarkOf(await readHandoverNote(), sess.persona, sess.mySessionId);
                  if ("reason" in mark) {
                    try { log(`Agentic: checkpoint restart requested; the hand-over note was left as it is: ${mark.reason}`); } catch { /* non-fatal */ }
                  } else {
                    await writeHandoverNote(mark.note);
                  }
                } catch (err) {
                  try { log(`Agentic: checkpoint restart requested; marking the hand-over note failed: ${headPoints(safeErrorText(err), 150)}`); } catch { /* non-fatal */ }
                }
              } else {
                dropDecision(request);
                try { log(`Agentic: checkpoint restart not requested: ${fault}`); } catch { /* non-fatal */ }
                // This end's own pending flag is down first, so the hold read
                // below is one another end's saved request raised.
                checkpoint.restartPending = false;
                if (turnStartSeq() === turnStartSeqAtDelete && !checkpointPromptsHeld(checkpoint, Date.now())) setPendingCompactionBank({ turnKind: turnKindAtStart });
              }
            }
          } finally {
            checkpoint.restartPending = false;
          }
          await writeCheckpointEvent("checkpoint_restart", {
            mode: checkpoint.mode,
            verdict: decision.verdict,
            failed: decision.failed.join(","),
            percent,
            floor: CHECKPOINT_FLOOR_PERCENT,
            backgroundTasks: checkpointCountsAtDelete.backgroundTasks,
            sessionCrons: checkpointCountsAtDelete.sessionCrons,
            operatorQuietMs,
            ...(checkpoint.mode === "live" ? { requested } : {}),
          });
        }
      }
    } catch (err) {
      try { log(`Agentic: checkpoint restart reading failed: ${headPoints(safeErrorText(err), 150)}`); } catch { /* non-fatal */ }
    }
  }

  // A [MEMORY CHECK] turn's answer stamps the records it names, before the
  // save below carries the cleared list. An aborted, errored, refused or
  // empty turn has no answer to read, which is not the same as NONE.
  if (memoryCheck !== undefined) {
    await answerMemoryCheck(memoryCheck.goalId, memoryCheck.goalIds, skipped || typeof e.answer !== "string" ? null : e.answer);
  }

  // The follow-up queue, after every step above: the entries this turn
  // showed take their outcome, and the documentation check enqueues what
  // it finds in the working tree. The persona's own turn end alone, in a
  // claimed or an unclaimed session, since a subagent's loop is not the
  // turn a prompt opened. It sits before the save so its decisions ride
  // that save, and nothing in it throws into this handler.
  if (!completesSubagentLoop && typeof e.turnId === "string") {
    await followUpsAtTurnEnd(e.turnId, typeof e.answer === "string" ? e.answer : "", followUpHitsAtDelete);
  }

  // M7: single guarded-write path (shared helper).
  // Attempted rather than depended on. A throw from here would skip the
  // next(e) call in the handler in hooks/index.ts and leave the turn hook chain unfinished for every hook
  // behind this one, which is a cost out of all proportion to a save this
  // handler has no caller to report. The state stands in memory and the
  // first write that is not refused carries it.
  // The main turn's closing write folds what this turn completed, and rolls
  // the settled root entries past the keep set, where no other turn is open
  // or has started since this one's delete, a condition read again after
  // the fold's awaits and before the roll starts. The roll's own awaits are
  // not followed by another read, as the fold's own are not; see
  // foldSettledPlans for the two writes that fold and roll.
  // The kit events held above go out only on a true return, after the
  // write landed what they report, each awaited to the stream's bound. A
  // false return or a throw leaves the list unsent: the write is unchanged
  // by them, and a failed emit is caught inside the emit itself. The
  // turn-back the lead step held goes out on the same true return, after
  // the events, and is not awaited. Steps between the lead step and this
  // send can end the entry or open an ask: the scorer's complete label,
  // the round budget, a plan document reading complete, and the turn
  // budget's blocking ask. So the entry is found again here, and the turn
  // goes out only where it still stands with the status it had at the lead
  // step, its lead is still the marked blocked lead, and the ledger still
  // holds no open ask on a live entry, as the lead step reads it. The
  // decision and the mark stay as written.
  //
  // Where the plugin holds its prompts (promptHoldOf: under live, for
  // CHECKPOINT_HOLD_MS after this session's restart request is saved, at
  // this end or an earlier one, or while this session's last turns were
  // refused), the tail holds every prompt whose source
  // waits in the store for the next session: no turn-back, no [MEMORY
  // CHECK] and no completion drain. It still sends the mid-turn re-prompt,
  // which carries an operator's words held nowhere else, as the block at its
  // end states. Each inbox record stays pending in the store for the next
  // session. The owed checks stay
  // on their list, which is session memory, so a new session loses
  // them and the first turn end past the hold sends them. Each owed check
  // that would ask anything gets one memory_check_held decision naming its
  // goal before the save below, so the loss a new session brings leaves a
  // record. An entry that got its decision goes into memoryChecksHeldNoted
  // and gets none at a later held end; one that would ask nothing stays out
  // of it, so a later held end asks again.
  //
  // The first turn end past the checkpoint hold's bound with no restart taken makes the
  // bound's acts (checkpointRestartUntakenActs in hooks/controller-tick.ts)
  // before the save below, which carries the restart_untaken decision and
  // the request's withdrawal as it carries this end's other decisions; the
  // tick makes them instead where a tick comes first. They run once: a save
  // that returns false or throws, or after which the session holds another
  // state object than the one they edited, is logged as not confirmed, so
  // the request may stay in the store, and nothing makes them again. Where the session has
  // switched persona since the request was saved they write nothing and log
  // that the first persona's request stays in its store. Past the bound this
  // end and every later one send as they would with no request, and
  // restartWritten keeps the rule from running again. Where the acts were
  // made here, the durable step read this end as durable and no new turn has
  // started, the bank is set here: it repeats the bank the durable step set
  // where the hold had lifted before that step, and supplies the one it
  // withheld where the bound passed between that step and this point.
  const untakenState = sess.isOwner && !completesSubagentLoop ? await checkpointRestartUntakenActs(ctx, Date.now()) : null;
  const untakenHere = untakenState !== null;
  if (untakenHere && durableAtEnd === true && turnStartSeq() === turnStartSeqAtDelete) setPendingCompactionBank({ turnKind: turnKindAtStart });
  const heldBy = promptHoldNow();
  const promptsHeld = heldBy !== null;
  if (removedOwnEntry && !completesSubagentLoop && heldBy !== null) {
    for (const owed of sess.memoryChecksOwed) {
      if (memoryChecksHeldNoted.has(owed)) continue;
      if (memoryCheckWouldAsk(owed.goalIds)) {
        sess.state.decisions.push(memoryCheckHeldDecision(owed.goalId, heldBy));
        memoryChecksHeldNoted.add(owed);
      }
    }
  }
  let closingSaved: boolean | null = null;
  // Set only where persist itself threw, so a throw from the fold before it
  // or from a step after it never reads as a store failure.
  let persistFault: string | null = null;
  // Whether the session held the state the bound's acts edited when the
  // save settled; read there, so a replacement after a landed save is not
  // taken for a lost one.
  let untakenStateSaved = false;
  try {
    if (sess.isOwner && !completesSubagentLoop && !turnIsOpen() && turnStartSeq() === turnStartSeqAtDelete) {
      await foldSettledPlans();
      if (!turnIsOpen() && turnStartSeq() === turnStartSeqAtDelete) await rollSettledRootEntries();
    }
    try {
      closingSaved = await persist();
      untakenStateSaved = sess.state === untakenState;
    } catch (err) {
      persistFault = `the store write failed: ${headPoints(safeErrorText(err), 150)}`;
      throw err;
    }
    if (closingSaved) {
      for (const [kind, plan, detail] of heldKitEvents) await emitKitEvent(kind, plan, detail);
      const turnedBack = turnedBackEntryId === null ? undefined : sess.state.goals.find((g) => g.id === turnedBackEntryId);
      const turnedBackStands = turnedBack !== undefined && turnedBack.status === turnedBackStatus;
      if (!promptsHeld && turnedBackStands && turnedBack.lead?.state === "blocked" && turnedBack.lead.turnedBack === true && openAsksOnLiveEntries(sess.state).length === 0) {
        queueBlockedTurnBack(expectedTurns, turnedBack.id);
      }
    }
  } catch {
    // The fold or persist threw, or a step after the save did; this turn's
    // record waits in memory.
  }
  if (untakenHere && (closingSaved !== true || !untakenStateSaved)) {
    const fault = persistFault ?? (closingSaved === false ? "the store write returned false"
      : closingSaved === null ? "the closing save did not run"
      : "the session's state was replaced before the save settled");
    try { log(`Agentic: checkpoint restart untaken; ${fault}, so the save of restart_untaken and the request's withdrawal is not confirmed and the request may stay in the store`); } catch { /* non-fatal */ }
  }

  // The completion drain: a turn this session saw start has closed and no
  // other is open, so the next waiting record is delivered now rather than
  // at the next tick, and a burst drains one record per turn. It runs after
  // this handler rather than inside it, so its store reads and its submit
  // never hold the hook chain the engine awaits before the next turn
  // starts. A refused submit is recorded inside the drain as at the tick. A
  // throw out of it is caught here into one decision, and skips it wrote
  // are saved, since no tick save follows this path.
  const drain = drainInboxNow();
  // A completion naming a subagent loop is never the persona's own turn
  // end, whatever turn id it carries, as at completesGateTurn above.
  const completesSubagent = typeof e.agentId === "string" && e.agentId.length > 0;
  // The re-prompt window opens at every owner turn end, the ones the gate
  // below skips included, at the start stamp read off openTurns above
  // before the delete. A turn end that scans nothing, because a reply
  // backstop went out or another turn is open, leaves its window for the
  // next owner turn end that scans, which reads from this start.
  if (removedOwnEntry && !completesSubagent && sess.isOwner && mapStartedAt !== undefined) openRepromptWindow(sess, mapStartedAt);
  // The [MEMORY CHECK] turns goal_done's closes owe go out from inside this
  // turn-end handler, the event the engine's refusal of a submit made inside
  // a tool call names, at every main-loop turn end this session saw start,
  // the ones the gate below skips included. They go out before the block
  // below schedules its re-prompt and its drain, so each check is submitted
  // ahead of both, in the order goal_done closed their goals. The checks this
  // handler's own close sites queued above go out before them. The loop
  // awaits nothing, so it holds no chain. An entry leaves the list before it
  // is handed over, so no check is sent twice. A session that lost ownership
  // of the persona after the close hands each entry over all the same:
  // queueMemoryCheck on a session that does not own the persona clears its
  // own copy of the names and submits nothing, so no entry waits for a later
  // promotion, and the names stay shown in the store until newer ones push
  // them out. A session that switched to another persona after the close
  // hands each entry to a state holding none of the closed goals, so
  // queueMemoryCheck finds no names and the check is dropped with no
  // decision, its names left shown in the old persona's store.
  // queueMemoryCheck records a refused submit itself; a throw out of it is
  // one decision here and stops neither the entries behind it nor the block
  // below. A subagent's completion sends nothing and leaves the list as it
  // is.
  if (removedOwnEntry && !completesSubagent && !promptsHeld && sess.memoryChecksOwed.length > 0) {
    for (let owed = sess.memoryChecksOwed.shift(); owed !== undefined; owed = sess.memoryChecksOwed.shift()) {
      try {
        queueMemoryCheck(expectedTurns, owed.goalId, owed.title, owed.goalIds);
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "memory",
          action: "memory_check_refused",
          detail: headPoints(`${owed.goalId}: the check owed at a turn's end threw: ${safeErrorText(err)}`, 200),
        });
      }
    }
  }
  // Where the plugin holds its prompts, it holds every prompt whose source
  // waits in the store for the next session and sends every prompt that
  // carries an operator's words held nowhere else. So the drain below is
  // skipped, its record staying pending in the store, while the re-prompt
  // still goes out: it reads the operator's mid-turn lines from this
  // session's transcript, which the next session does not read. The drain is
  // skipped at a refused turn's end too. Once the refusal is counted, the
  // drain delivers nothing by its own check (recordsWait in
  // hooks/controller-tick.ts). The skip also covers a refusal the streak does
  // not count, one in a session whose id is not read yet.
  if (removedOwnEntry && !completesSubagent && sess.isOwner && !turnOpenAfterDelete && !submittedReplyBackstop && drain !== null) {
    void Promise.resolve().then(async () => {
      // The ring is read by identity as well as length, since a save
      // that trims it swaps the array for a shorter one.
      const ring = sess.state.decisions;
      const logged = ring.length;
      // The operator's mid-turn messages come before new work: the
      // re-prompt over the carried window, which opens at this turn's
      // start where no earlier one is still open, is queued ahead of the
      // drain's submit. Its spawn runs here, off the hook chain, after the
      // previous owner turn end's re-prompt has settled, so two that
      // overlap never take one record twice. The next turn can start while
      // the scan runs, so the link is handed this turn's end, read above
      // before the first await: a link only a queued line booked carries
      // no record past it. A failure inside it is its own skip decision
      // and never stops the drain, and a throw past that is one decision
      // here.
      try {
        if (mapStartedAt !== undefined) await chainReprompt(sess, () => queueMidTurnReprompt(mapStartedAt, turnEndedAtDelete));
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "mid_turn_reprompt_skipped",
          detail: headPoints(`read-failed: the re-prompt at a turn's end threw: ${safeErrorText(err)}`, 200),
        });
      }
      try {
        const ringMoved = (): boolean => sess.state.decisions !== ring || sess.state.decisions.length !== logged;
        if (promptsHeld || refused) {
          if (ringMoved()) await persist();
        } else if (!(await drain()) && ringMoved()) await persist();
      } catch (err) {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "operator_delivery_error",
          detail: headPoints(`the inbox drain at a turn's end stopped: ${safeErrorText(err)}`, 200),
        });
        try { await persist(); } catch { /* the store refused; the line above waits in memory */ }
      }
    });
  }
}
