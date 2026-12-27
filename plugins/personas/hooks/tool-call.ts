// tool-call.ts: the tool.call handler's served body. The off-arming path,
// which runs the guard region and the compaction pass's rerun watch alone;
// the call counting and the recall touches; the compaction bank a held
// boundary owes; the persona tools, agentic_identity through
// agentic_resolve; the Bash constraint; the memory-recognition ask; the
// guard region around the engine's own run of the call; the rerun watch;
// the held-compaction reminder; the pair-draft scan; and the break-in scan
// that puts an urgent or long-waited record on the call's result. Beside
// it, the record of a dispatch's steps, which also reads when the dispatch
// should stop, and the slow, signalled and stopped-early lines built from it.
// hooks/index.ts holds the wiring: the registration, the redactor's refusal,
// the hook budget and its clearing, the served answer, the catch that
// replays the call on a failure, the context builder, and every statement a
// test reads from that file's source: the completeRoot call line
// test-personas/supervisor-natural-exit-test.sh reads and the deliveryText
// site test-personas/injection-ledger.mjs counts.
//
// No `import $` and no side effects at load. The engine's loader follows
// `$` only into functions declared in hooks/index.ts, so serveToolCall
// takes a ToolCallContext, which hooks/index.ts builds at each call, after
// the refusal and the hook budget and before the body runs. The engine's
// verbs and the helpers that take `$` cross as closures; the call's
// continuation crosses inside the guardedNext closure and never as a value;
// the session and the register-scope constants cross as the same
// references; each register-scope and module-level `let` crosses as a
// getter, and a setter where the body writes it, read at the moment the
// body reads it. The module holds no state of its own, since the tick
// harness evaluates it once per process while it loads a fresh
// hooks/index.ts per case.

import { ASKS_OPEN_BLOCKING_MAX, ASKS_OPEN_MAX, ASK_TITLE_MAX, AUTONOMY_LEVELS, AWAITING_YES_REASON, LINE_TERMINATOR, LONG_TERM_GOAL_CAP, MAX_TASKS_PER_GOAL, OWNER_NOTE_MAX, PERSONA_NAME_RE, PLAN_PATH_PATTERN, PLAN_PATH_REQUIRED_FORM, QUEUE_BRANCH_FORM, ROUTINES_MAX, ROUTINE_HOURS_MAX, ROUTINE_TEXT_MAX_POINTS, activateNext, askIdsIn, askLinkOf, askWaitersOf, awaitingEntryAtOrAbove, bracketSafeText, headPoints, closeAsk, closedPlanVerdicts, createDefaultState, isActivationEligible, isAutonomyLevel, isPlanningDue, isPullRequestWaitOutcomes, isRootFinished, liftAsk, newTaskId, noteSentRecord, oneLine, openAskEntries, openBlockingAsks, openGoals, openAsksOnLiveEntries, openTurnRecord, ownerNoteLine, parseState, pauseGoalNode, planHolderOf, planVerdictSuffix, previousSessionsText, recordPreviousSession, releaserOf, resumeGoalNode, returnPausedToPending, rootBudgetBlocked, stallPartsText, type RecordWaitLink, type AgentState, type AskRelease, type GoalNode, type LongTermGoal, type TaskItem, type VerdictMark } from "./agent-state";
import type { openWorkerAsk as openWorkerAskFromModule } from "./ask-layer";
import { ASKED_BY_MAX_CHARS, TASK_ID_MAX_CHARS, TASK_TEXT_MAX_CHARS, targetPersonaOf, type ExpectedTurn } from "./channel-text";
import { claimResource, commonsWinner, readAllClaims, readAllEntries, readHolderMeta, releaseResource, type CommonsStore, type LivenessReader } from "./commons";
import { CHECKPOINT_FLOOR_PERCENT, decideCheckpointRestart, type CheckpointMemory } from "./checkpoint-restart";
import { COMPACT_REMINDER_INTERVAL_MS, COMPACT_VALVE_PERCENT, checkpointCommandClause, toolCallInputOf } from "./compaction";
import { compactionRerunAtCall, type CompactionPassDeps } from "./compaction-pass";
import type { SharedHandlerState } from "./controller-tick";
import type { drainPairDraftOwed as drainPairDraftOwedFromModule, noteMemoryWrite as noteMemoryWriteFromModule, notePairDraftsDropped as notePairDraftsDroppedFromModule, writeMemoryRecord as writeMemoryRecordFromModule } from "./drains";
import { AUTONOMY_REFUSED_TEXT, AWAITING_YES_DONE_REFUSED_TEXT, AWAITING_YES_DROP_REFUSED_TEXT, AWAITING_YES_REPEND_REFUSED_TEXT, AWAITING_YES_RESUME_REFUSED_TEXT, CLOSING_LEAF_DROP_REFUSED_TEXT, EFFORT_REFUSED_TEXT, PAUSE_RELEASER_REFUSED_TEXT, PLAN_DROP_REFUSED_TEXT, REPEND_NOT_PAUSED_REFUSED_TEXT, REPEND_TURN_BUDGET_REFUSED_TEXT } from "./effort-texts";
import { FLEET_RESTART_MIN_INTERVAL_MS, FLEET_RESTART_REASON_MAX, fleetLineText, liveClaimsOf, readFleetRows, readFleetStalls, readRosterFile, rosterRunDir, type FleetStoreReads, type RosterEntry } from "./fleet";
import type { PluginHost } from "./host";
import { handoverFileText, handoverWriteRefusal, runningIsNone } from "./handover";
import type { HookBudget } from "./jev-live";
import type { boundaryBankCompactionBoundary, boundaryKitInstallPathOf } from "./memq-boundary";
import { memqVerbArgsOf } from "./memq-command";
import { CARRIED_RECORD_LINE, COORDINATOR_GROUND, architectLineRecords, askKey, claimReaderRole, deliveryArchitectLine, deliveryGroundAtSend, deliveryGroundIn, deliveryRecordProblem, getHighestInboxSeq, heldForDrain, inboxKey, isCitedRecord, isQuietRecord, listAskRecords, listInboxRecords, mayReachPersona, OPERATOR_MESSAGE_ID, parseStoreRecord, personaNameProblem, readAskRecord, readReplyRecord, resolutionRecordText, senderPersonaOf, writeInboxRecord, type InboxRecord, type InboxRecordWithText, type ReplyRecord } from "./operator";
import { putBackText, shownRecordOf } from "./record-bodies";
import { parseScanPairs } from "./pair-drafter";
import type { PlanRecordReading } from "./plan-record";
import { isPlanEntry, planLeftOpenText, planStatusText, reactivateAskedEntry } from "./plan-route";
import { claimDone, declareCheck, isCommit } from "./proven-done";
import { THING_WAIT_LIMIT_SECONDS, WAIT_LIMIT_SECONDS, claimGoalExam, judgeStateIn, managerCan, pullRequestIdOf, serveSubscription, thingWaitStartOf, waitIdOf, waitStartOf, waitText, type ProvenHoldReading } from "./proven-record";
import { printableAsciiOrNull } from "./relay-adapter";
import type { recognitionAsk as recognitionAskFromModule, settleRecognitionOutcomes as settleRecognitionOutcomesFromModule } from "./recall";
import { memqGetsOf, memqTouchesOf } from "./recall-text";
import { nudgeSha256Hex, shellCommandOf } from "./recognition";
import { BLOCK_WITHHELD, scrubText, vaultReading } from "./redactor";
import { ROUTINE_WEEKDAYS, localTimeText, newRoutineId, routineListText, routineNextDueAt, sameSchedule, scheduleWords, type Routine, type RoutineSchedule } from "./routines";
import { refusalHoldStands, refusalWaitStands } from "./refusal-hold";
import { runLineRefusalOf } from "./run-lines";
import { asciiLower, rosterNameTaken, rosterPathWithin, rosterRepoTaken, validateRosterEntry, writeRoster } from "./roster";
import type { addGoalEntry as addGoalEntryFromModule, clearChildBlockedAncestors as clearChildBlockedAncestorsFromModule, promoteOpenRecord as promoteOpenRecordFromModule } from "./records";
import { PULL_REQUEST_LINK_FORMS_TEXT, isPullRequestLink, pullRequestLinkOf } from "./pull-request-host";
import { GOAL_HISTORY_SERIES_TEXT, HANDOVER_FILENAME, readPersonaStore, stateNotLoadedText } from "./store-files";
import { ROSTER_SOURCE, TURN_BUDGET_PAUSED_REASON, TURN_BUDGET_REASON, holdsForGoalDone, readyRootToClose, turnBudgetResumeRefusedText } from "./goal-persona";
import { markStretchApplied, noteStretchShown, stretchShownOfGet } from "./stretch-distillation";
import { FREE_TEXT_MAX, boundedText, safeErrorText, stripBom } from "./text";
import { isNudgeCountWork, isWorkTool } from "./turn-state-text";
import { ASK_MARKER_LINE_BREAK, ASK_TURN_MAX, carriesRecommendSegment, type WorkerAskRefusal } from "./worker-ask";
import type { ToolCallInput, ToolCallResult } from "claude-code";

// The parameters of a module function after its deps argument, so a
// context field over a records, ask-layer, drains or recall wrapper carries
// that wrapper's own parameter list.
type AfterDeps<F> = F extends (deps: any, ...rest: infer R) => any ? R : never;

// The acts turnMayStartEffort decides. goal_add_plan is the one the
// autonomy level reaches.
export type EffortAct = "goal_create" | "goal_add_plan" | "goal_longterm" | "goal_done_root" | "goal_resume_awaiting";

// The hook's own time, the sum of its steps other than the tool's run through
// next, over which a dispatch writes its slow line to the debug log.
export const TOOL_CALL_SLOW_MS = 5_000;

// The step that is the tool's own run through next, the one step the slow
// line's sum leaves out.
export const TOOL_STEP = "tool";

// The hook's budget left, as next.budget.remainingMs reads it, under which a
// dispatch starts no step that only keeps records and no step after the
// tool's answer.
export const TOOL_CALL_STOP_MS = 2_000;

// What stops a dispatch's steps: its signal aborted, where the engine has
// gone on without the hook, or its budget short with the signal still live.
export type ToolCallStop = "signal" | "deadline";

// What a step record reads to know whether the dispatch should stop: the
// dispatch's signal, null where it could not be read, and its budget left.
export interface ToolCallStopReader {
  signal: AbortSignal | null;
  remainingMs: () => number;
}

/**
 * The steps of one tool.call dispatch, in the order they began, each with the
 * wall-clock reading at its start, so a step's time includes its waits on `$`
 * calls. The last step begun is the one running now; a step ends where the
 * next begins, and the last ends when the hook returns. A step begins at
 * `mark`, `begin` or `decide`, and each reads the clock once. A persona tool
 * the body serves itself is a step named for the tool.
 *
 * `stopped` reads the dispatch's stop now: "signal" once its signal has
 * aborted, "deadline" once less than TOOL_CALL_STOP_MS of its budget is left,
 * and null otherwise, a failed read among them. A step that only keeps
 * records, and every step after the tool's answer, begins through `begin`,
 * which starts no step once either stop holds. A step ahead of the tool that
 * can deny or change the call begins through `decide`, which starts none once
 * the signal has aborted and still starts it on a short budget, so an allowed
 * tool is never refused to save time. Each step either declines is kept in
 * `notRun` with what stopped it, as is a step `skip` names, and the close in
 * hooks/index.ts writes them in the stopped-early line. `orSignal` awaits a
 * step's work until the signal aborts, for a step whose own bound can run
 * past the 5,000 ms the engine allows after the signal; a cut step is kept in
 * `notRun` too, and its work goes on unawaited.
 */
export interface ToolCallSteps {
  readonly marks: { name: string; at: number }[];
  readonly notRun: { by: ToolCallStop | null; names: string[] };
  mark: (name: string) => void;
  stopped: () => ToolCallStop | null;
  begin: (name: string) => boolean;
  decide: (name: string) => boolean;
  skip: (name: string) => void;
  orSignal: <T>(work: Promise<T>) => Promise<{ done: T } | null>;
}

export function toolCallStepsOf(first: string, stop: ToolCallStopReader = { signal: null, remainingMs: () => Infinity }): ToolCallSteps {
  const marks = [{ name: first, at: Date.now() }];
  const notRun: ToolCallSteps["notRun"] = { by: null, names: [] };
  const mark = (name: string): void => { marks.push({ name, at: Date.now() }); };
  const stopped = (): ToolCallStop | null => {
    try { if (stop.signal?.aborted === true) return "signal"; } catch { /* read as live */ }
    try {
      const left = stop.remainingMs();
      if (typeof left === "number" && left < TOOL_CALL_STOP_MS) return "deadline";
    } catch { /* read as time left */ }
    return null;
  };
  // The signal outranks the deadline, so a dispatch the signal stopped reads
  // as signalled whatever stopped its first step.
  const note = (name: string, by: ToolCallStop): void => {
    notRun.by = notRun.by === "signal" ? "signal" : by;
    notRun.names.push(name);
  };
  return {
    marks,
    notRun,
    mark,
    stopped,
    begin: (name) => {
      const by = stopped();
      if (by !== null) { note(name, by); return false; }
      mark(name);
      return true;
    },
    decide: (name) => {
      if (stopped() === "signal") { note(name, "signal"); return false; }
      mark(name);
      return true;
    },
    skip: (name) => { note(name, stopped() ?? "signal"); },
    orSignal: <T>(work: Promise<T>): Promise<{ done: T } | null> => {
      const signal = stop.signal;
      const cut = (): null => { note(marks[marks.length - 1].name, "signal"); return null; };
      if (signal === null) return work.then((done) => ({ done }));
      if (signal.aborted) { work.catch(() => undefined); return Promise.resolve(cut()); }
      return new Promise((resolve, reject) => {
        const onAbort = (): void => { resolve(cut()); };
        signal.addEventListener("abort", onAbort, { once: true });
        work.then(
          (done) => { signal.removeEventListener("abort", onAbort); resolve({ done }); },
          (err) => { signal.removeEventListener("abort", onAbort); reject(err); },
        );
      });
    },
  };
}

// The deny that stands in for the tool's run where the signal aborted ahead
// of it: the dispatch has gone on without the hook and ignores what it
// returns, so the deny keeps the tool from running late or a second time.
// `matched` names the before guards that matched the call, where any did.
export function toolCallSignalledDeny(matched: readonly string[]): ToolCallResult {
  return { deny: `the tool.call hook's budget ran out before the call reached its tool${matched.length > 0 ? `, with ${matched.join(", ")} matched` : ""}, and the dispatch went on without it` };
}

// The root goal's limit on Bash: a Bash call is refused where the root's
// objective, in lower case, holds the words "no bash". It returns null where
// the call is allowed, and otherwise the root's id, the deny the caller
// returns and the detail of the one deny decision the caller records. Each
// caller records that decision its own way, since the .catch handler in
// hooks/index.ts writes nothing to the store.
export function rootBashRefusal(goals: readonly GoalNode[], tool: unknown): { rootId: string; deny: string; detail: string } | null {
  if (tool !== "Bash") return null;
  const root = goals.find((g) => g.parentId === null);
  if (root === undefined || !root.objective.toLowerCase().includes("no bash")) return null;
  return { rootId: root.id, deny: "Bash is not allowed by the current goal", detail: `${root.id}: Bash denied by root constraint` };
}

// A tool's or a step's name as the debug log carries it: one line, bracket-safe
// and bounded, as the catch handler in hooks/index.ts logs a persona tool's.
function stepLogText(name: unknown): string {
  return headPoints(bracketSafeText(oneLine(String(name))), 200);
}

/**
 * The slow line of a dispatch that returned at `end`, or null where the sum
 * of its steps other than the tool's run is at most TOOL_CALL_SLOW_MS. It
 * names the tool, that sum and the whole time, the most tool.call dispatches
 * open at once while it ran, and each step with its milliseconds. It carries
 * no tool input and no tool output.
 */
export function toolCallSlowLine(tool: unknown, steps: ToolCallSteps, end: number, open: number): string | null {
  const spans = stepSpans(steps, end);
  const own = spans.reduce((sum, s) => (s.name === TOOL_STEP ? sum : sum + s.ms), 0);
  if (!(own > TOOL_CALL_SLOW_MS)) return null;
  const total = end - steps.marks[0].at;
  return `Agentic: tool.call slow: ${stepLogText(tool)} spent ${own} ms of its own in ${total} ms, with ${open} tool.call dispatch(es) open at once; steps: ${stepsLogText(spans)}`;
}

// The line a dispatch writes when its signal aborts at `now`: the tool, the
// step then running and the milliseconds since that step began, then each
// step so far with its milliseconds, as the slow line lists them. The abort
// listener runs only once the event loop is free, so where a step held the
// thread past the abort and a later step began, the list still shows its time.
export function toolCallSignalledLine(tool: unknown, steps: ToolCallSteps, now: number): string {
  const running = steps.marks[steps.marks.length - 1];
  return `Agentic: tool.call signalled: ${stepLogText(tool)} during ${stepLogText(running.name)}, ${now - running.at} ms into that step; steps: ${stepsLogText(stepSpans(steps, now))}`;
}

// The line a dispatch that stopped early writes when it returns, or null where
// every step it reached began: the tool, what stopped it, and the names of
// the steps it did not run or whose wait the signal cut, each once, in order.
// It carries no tool input and no tool output.
export function toolCallStoppedLine(tool: unknown, steps: ToolCallSteps): string | null {
  if (steps.notRun.by === null) return null;
  const names = [...new Set(steps.notRun.names.map(stepLogText))];
  return `Agentic: tool.call stopped early: ${stepLogText(tool)} by ${steps.notRun.by}; steps not run: ${names.join(", ")}`;
}

// Each step with its milliseconds, the last one ending at `end`.
function stepSpans(steps: ToolCallSteps, end: number): { name: string; ms: number }[] {
  return steps.marks.map((m, i) => ({ name: m.name, ms: (i + 1 < steps.marks.length ? steps.marks[i + 1].at : end) - m.at }));
}

// The steps as a debug line lists them, each name through stepLogText.
function stepsLogText(spans: { name: string; ms: number }[]): string {
  return spans.map((s) => `${stepLogText(s.name)} ${s.ms} ms`).join(", ");
}

// What hooks/index.ts hands the served body, over the fields it shares with
// the tick bodies. The engine's verbs; the host adapters, built at each call
// as the body built them; the helpers that take `$`; the guard region,
// which holds the call's continuation; the two statements kept in
// hooks/index.ts for the tests that read its source; the helpers and values
// that cross by reference; the hook budget this call runs under; and the
// getters and setters over the `let`s the body shares with the other
// handlers.
export interface ToolCallContext extends SharedHandlerState {
  log: (line: string) => void;
  fsExists: (path: string) => Promise<boolean>;
  fsRead: (path: string) => Promise<string>;
  fsWrite: (path: string, text: string) => Promise<void>;
  // The engine's clock wait, for the store reader's second read of an empty
  // store file.
  sleep: (ms: number) => Promise<void>;
  commonsStore: () => CommonsStore;
  // hooks/index.ts's livenessOf over `$`: one reader per commons read pass.
  liveness: () => LivenessReader;
  // hooks/beat.ts's stampBeat over `$` from the instant given, which
  // agentic_identity runs after each claim it makes, so every liveness file
  // carries the claim's moment as the commons entry does. `turnedOver` is
  // the store turnover answer that claim read, or undefined where the stamp
  // reads it itself.
  stampIdentityBeat: (at: number, turnedOver?: boolean) => Promise<void>;
  host: () => PluginHost;
  compactionPassDeps: () => CompactionPassDeps;
  persist: (rollBackOnYield?: () => void) => Promise<boolean>;
  persistOrRollBack: (rollBack: () => void) => Promise<boolean>;
  activate: (nextId: string | null, reason: string) => void;
  runHealth: (forNodeId: string | null) => Promise<void>;
  queueMemoryCheck: (expectedTurns: ExpectedTurn[], goalId: string, title: string, goalIds: string[]) => void;
  writeClaimDirect: () => Promise<void>;
  migrateLegacyMemories: () => Promise<void>;
  completeLeafReturningClosed: (id: string, note: string, leftOpen?: Map<string, { status: string | null; leaf: GoalNode }>, held?: ProvenHoldReading) => Promise<string[]>;
  // Reads plan holder `plan`'s pass hold and puts the plan to it: provenHold
  // set where the hold stands and deleted otherwise, and a skip logged where
  // `completing` is true. putProvenHold in hooks/index.ts.
  provenHold: (plan: GoalNode, completing: boolean) => Promise<ProvenHoldReading>;
  drainPairDraftOwed: (...args: AfterDeps<typeof drainPairDraftOwedFromModule>) => ReturnType<typeof drainPairDraftOwedFromModule>;
  guardedNext: (askRecognition?: () => Promise<void>) => Promise<{ early: ToolCallResult; refused: boolean } | { r: ToolCallResult }>;
  originIsEngine: () => boolean;
  settleRecognitionOutcomes: (...args: AfterDeps<typeof settleRecognitionOutcomesFromModule>) => void;
  bankCompactionBoundary: (turnKind: string) => ReturnType<typeof boundaryBankCompactionBoundary>;
  appendToGoalHistory: (lines: string[]) => Promise<string>;
  addGoalEntry: (...args: AfterDeps<typeof addGoalEntryFromModule>) => ReturnType<typeof addGoalEntryFromModule>;
  readPlanDocument: (planPath: string) => Promise<{ reading: PlanRecordReading; liveDir: string | null; planDir: string | null }>;
  // Gives an open plan holder its exam where it is due one, from the reading
  // and the directory readPlanDocument gave. declareExam in hooks/index.ts.
  declareExam: (plan: GoalNode, reading: PlanRecordReading, planDir: string | null) => Promise<void>;
  completeRootByGoalDone: (named: GoalNode, note: string) => Promise<void>;
  // Blocks a root with done statements for goal_done where no other block
  // stands on it. holdRootForGoalDone in hooks/index.ts.
  holdRootForGoalDone: (rootId: string) => void;
  closeAsksOnCompletedNodes: (nodeIds: readonly string[], closedBy: string, now: number) => Promise<void>;
  openWorkerAsk: (...args: AfterDeps<typeof openWorkerAskFromModule>) => ReturnType<typeof openWorkerAskFromModule>;
  writeMemoryRecord: (...args: AfterDeps<typeof writeMemoryRecordFromModule>) => ReturnType<typeof writeMemoryRecordFromModule>;
  kitInstallPathOf: () => ReturnType<typeof boundaryKitInstallPathOf>;
  recognitionAsk: (...args: AfterDeps<typeof recognitionAskFromModule>) => ReturnType<typeof recognitionAskFromModule>;
  pushDeliveryLine: (lines: string[], ground: string, rec: InboxRecordWithText, mark: "urgent" | "waited" | "quiet") => void;
  // The two readings of a record text's opening lead, each written once in
  // hooks/index.ts, which agentic_say reads to refuse the quiet mark on a
  // text that asks for an act.
  opensWithSeatLead: (text: string) => boolean;
  opensWithQueueLead: (text: string) => boolean;
  promoteOpenRecord: (...args: AfterDeps<typeof promoteOpenRecordFromModule>) => ReturnType<typeof promoteOpenRecordFromModule>;
  workdirPathOf: (filename: string) => string;
  notePairDraftsDropped: (...args: AfterDeps<typeof notePairDraftsDroppedFromModule>) => void;
  noteMemoryWrite: (...args: AfterDeps<typeof noteMemoryWriteFromModule>) => void;
  clearChildBlockedAncestors: (...args: AfterDeps<typeof clearChildBlockedAncestorsFromModule>) => void;
  openClosingLeafOf: (plan: GoalNode) => GoalNode | undefined;
  noteTurnToolCall: (tool: string, args: { file_path?: unknown; path?: unknown; notebook_path?: unknown; command?: unknown }) => void;
  turnMayStartEffort: (act: EffortAct, autonomy?: string) => boolean;
  turnIsOperatorsOrCoordinators: () => boolean;
  // Whether the turn is a worker's record delivered to the architect persona
  // the session holds at the act, the one other turn in which goal_add of a
  // plan is a directed add rather than an unprompted one.
  turnIsWorkersRecordToArchitect: () => boolean;
  turnIsOperators: () => boolean;
  // The note a tool makes where it refuses an act, or lands it waiting,
  // because the operator had not opened the turn: the re-prompt window owes
  // a turn, so the turn end that scans reads it. Called at each such site,
  // before its return, and nowhere else; the three readings above set
  // nothing.
  noteStandingRefusal: () => void;
  hookBudget: HookBudget;
  // This dispatch's steps, which the body marks as each one begins.
  steps: ToolCallSteps;
  COMPACT_HOLD_REMINDER_TEXT: string;
  SUPERVISOR_STOP_NOTICE_TEXT: string;
  urgentCheckMinMs: number;
  breakInAfterMs: number;
  toolErrorsThisTurn: () => number;
  setToolErrorsThisTurn: (value: number) => void;
  toolCallsThisTurn: () => number;
  setToolCallsThisTurn: (value: number) => void;
  nudgeCountWorkThisTurn: () => number;
  setNudgeCountWorkThisTurn: (value: number) => void;
  goalDoneClosedThisTurn: () => Map<string, number>;
  // One reply-tool call the model made, at `at`, `noted` where it is a noted
  // close: the turn's count of them rises, the turn holds an answer and,
  // where the call is no noted close, a line, and the session's last reply
  // time moves with the line. Returns the call's settle, called with whether
  // the call is known refused: a refused call takes its own share of the
  // answer, the line and the time back, and any other keeps it. The first
  // call of the settle decides, and the handler in hooks/index.ts settles a
  // call this body left unsettled as a line when the body exits. `message`
  // is the call's message where the turn's end reads its ASK: lines, which it
  // does for a line call settled as not refused, and null where it does not.
  noteModelReplyCall: (at: number, noted: boolean, message: string | null) => (refused: boolean, resultRead?: boolean) => void;
  pendingCompactionBank: () => { turnKind: string } | null;
  setPendingCompactionBank: (value: { turnKind: string } | null) => void;
  currentTurnOriginKind: () => string;
  currentTurnAuthor: () => string;
  turnLeafId: () => string | null;
  currentTurnEntry: () => ExpectedTurn | null;
  currentGateTurnId: () => string | null;
  compactionHeld: () => { percent: number } | null;
  proposalLedgeredTurnId: () => string | null;
  setProposalLedgeredTurnId: (value: string | null) => void;
  compactionReminderAt: () => number;
  setCompactionReminderAt: (value: number) => void;
  // The checkpoint restart rule's session facts, which handover_write sets
  // the note fact on; the newest fill the rule has read at a turn end, or
  // null; and the checkpoint note reminder's own timer.
  checkpoint: CheckpointMemory;
  checkpointPercentRead: () => number | null;
  checkpointNoteReminderAt: () => number;
  setCheckpointNoteReminderAt: (value: number) => void;
  CHECKPOINT_NOTE_REMINDER_TEXT: string;
  lastBreakInCheckAt: () => number;
  setLastBreakInCheckAt: (value: number) => void;
  // The binding of the routine's turn now running or continued, or null in
  // every other turn.
  routineHold: () => RoutineHold | null;
  // Whether $.agent.list() or the spawn map names the agent id, false where
  // the list read throws or answers no array. Read by the routine hold on
  // its refusing path alone.
  agentIdNamed: (agentId: string) => Promise<boolean>;
}

// What a goal tool's store write came to: true where it landed, false where
// persist yielded, and the error text where it threw.
export type GoalWriteOutcome = boolean | { failed: string };

// A goal tool's or the ask tool's store write. persist reads and writes the
// store with no try of its own, so a store that does not parse or a disk that
// refuses the write throws here, and a throw left to unwind would leave the
// caller unanswered while the change stands in memory. A settled write
// returns persist's boolean, with `rollBack` handed to persist for the yield
// path. A throw runs `rollBack` where one was given, pushes one
// goal_write_failed decision naming the tool, the ids the change touched and
// the error, and returns the error text, bounded and bracket-safe, for the
// tool's answer. The decision waits in memory with the change, and both land
// on the next write that succeeds.
export async function persistAnswering(
  ctx: Pick<ToolCallContext, "persist" | "sess">,
  tool: string,
  applied: string,
  rollBack?: () => void,
): Promise<GoalWriteOutcome> {
  try {
    return await ctx.persist(rollBack);
  } catch (err) {
    rollBack?.();
    const failed = boundedText(safeErrorText(err));
    ctx.sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "goal_write_failed",
      detail: `${tool} on ${applied}: the store write failed with ${failed}; the change ${rollBack ? "was rolled back" : "stands in memory"}`,
    });
    return { failed };
  }
}

// The fields a [QUEUE] record names by label, for the plan entry goal_add
// makes in the record's turn. Each label is matched without case where it
// opens the text, a line, or a clause after a comma, semicolon, opening
// parenthesis or sentence end (a period and whitespace), with optional
// spaces before it. A label with a word before it, such as `Base branch:` or
// `Parent pull request:`, is another field and is passed over. Its value
// runs to the first comma, semicolon, opening parenthesis, line break, or
// period followed by whitespace or the end. The
// record is another persona's words, so each value is held to its shape:
// the branch to the ref form with no `..` and no trailing `/`, the pull
// request to one to nine digits or a pull request link of either host, the
// anchor commit to the 40 characters of a commit id in lower case, and a
// value off its shape names nothing. `labelled` says whether the record holds
// a Branch or a Pull request label, and the anchor is read either way. The
// record must name the add's planPath under `Plan document:`: one naming
// another plan document is another plan's, and one with no `Plan document:`
// names no plan, so nothing is read from either. The shapes are the store
// load's own.
export type QueueRecordFields = Pick<GoalNode, "branch" | "pullRequest" | "pullRequestUrl" | "anchorCommit">;

// The persona that sent the record a delivery turn opened on, from the ground
// the plugin gave the record at delivery and never from the record's text: the
// coordinator persona's own ground, or `WORKER:<persona>`. Undefined for any
// other ground, or a name off the store's form.
function queueSenderOf(ground: string, coordinatorPersona: string): string | undefined {
  const name = ground === COORDINATOR_GROUND ? coordinatorPersona : ground.startsWith("WORKER:") ? ground.slice("WORKER:".length) : "";
  return PERSONA_NAME_RE.test(name) ? name : undefined;
}

function queueRecordLabelValue(text: string, label: string): string | undefined {
  const match = new RegExp(`(?:^|[,;(]|\\.\\s)[ \\t]*${label}:[ \\t]*([^,;(\\r\\n]*?)[ \\t]*(?:[,;(]|\\r?\\n|\\.(?=\\s|$)|$)`, "im").exec(text);
  return match === null ? undefined : match[1];
}

export function queueRecordFieldsOf(text: string, planPath: string): { fields: QueueRecordFields; labelled: boolean } {
  const fields: QueueRecordFields = {};
  const doc = queueRecordLabelValue(text, "Plan document");
  if (doc !== planPath) return { fields, labelled: false };
  const anchor = queueRecordLabelValue(text, "Anchor commit");
  if (isCommit(anchor)) fields.anchorCommit = anchor;
  const branch = queueRecordLabelValue(text, "Branch");
  const pull = queueRecordLabelValue(text, "Pull request");
  if (branch === undefined && pull === undefined) return { fields, labelled: false };
  if (branch !== undefined && QUEUE_BRANCH_FORM.test(branch) && !branch.includes("..") && !branch.endsWith("/")) fields.branch = branch;
  if (pull !== undefined) {
    const link = pullRequestLinkOf(pull);
    const digits = link !== null ? link.number : /^[0-9]{1,9}$/.test(pull) ? pull : undefined;
    const number = digits === undefined ? 0 : Number(digits);
    if (number > 0) {
      fields.pullRequest = number;
      if (link !== null) fields.pullRequestUrl = pull;
    }
  }
  return { fields, labelled: true };
}

// The sentence a goal tool's answer ends with where its store write threw and
// its change stands in memory. A tool whose repeat adds a second copy says so,
// since the caller cannot tell from the store that the first one applied.
export function goalWriteFailedText(failed: string, repeatDoubles: boolean): string {
  return ` The store write failed with ${failed}; the change stands in memory and lands on the next write that succeeds.${repeatDoubles ? " A repeat of this call would apply it twice." : ""}`;
}

// A whole number from `min` to `max` out of a tool argument, which can arrive
// as a number or as its digits in a string, or undefined for anything else.
function wholeArgIn(raw: unknown, min: number, max: number): number | undefined {
  const value = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,3}$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  return Number.isInteger(value) && value >= min && value <= max ? value : undefined;
}

// The schedule a routine_add call names, or the refusal naming the field at
// fault. Each cadence takes its own fields and no other: a field it requires
// is read first, then a field it does not take, where present means neither
// undefined nor null, so an empty string or a zero is refused too.
export function routineScheduleOf(input: { cadence?: unknown; everyHours?: unknown; hour?: unknown; weekday?: unknown }): { schedule: RoutineSchedule } | { problem: string } {
  const cadence = typeof input.cadence === "string" ? input.cadence.trim() : "";
  if (cadence !== "hours" && cadence !== "daily" && cadence !== "weekly") {
    return { problem: 'cadence must be "hours", "daily" or "weekly".' };
  }
  const present = (raw: unknown): boolean => raw !== undefined && raw !== null;
  const notTaken = (field: string): { problem: string } => ({ problem: `${field} is not a field cadence "${cadence}" takes; send the call without it.` });
  const hourProblem = { problem: `hour must be a whole number from 0 to 23 for cadence "${cadence}".` };
  if (cadence === "hours") {
    const every = wholeArgIn(input.everyHours, 1, ROUTINE_HOURS_MAX);
    if (every === undefined) return { problem: `everyHours must be a whole number from 1 to ${ROUTINE_HOURS_MAX} for cadence "hours".` };
    if (present(input.hour)) return notTaken("hour");
    if (present(input.weekday)) return notTaken("weekday");
    return { schedule: { kind: "hours", every } };
  }
  if (cadence === "daily") {
    const hour = wholeArgIn(input.hour, 0, 23);
    if (hour === undefined) return hourProblem;
    if (present(input.everyHours)) return notTaken("everyHours");
    if (present(input.weekday)) return notTaken("weekday");
    return { schedule: { kind: "daily", hour } };
  }
  const weekday = typeof input.weekday === "string"
    ? (ROUTINE_WEEKDAYS as readonly string[]).indexOf(asciiLower(input.weekday.trim()))
    : -1;
  if (weekday === -1) return { problem: `weekday must be one of ${ROUTINE_WEEKDAYS.join(", ")} for cadence "weekly".` };
  const hour = wholeArgIn(input.hour, 0, 23);
  if (hour === undefined) return hourProblem;
  if (present(input.everyHours)) return notTaken("everyHours");
  return { schedule: { kind: "weekly", weekday, hour } };
}

// The nearest entry above `node` that `holds` accepts, or undefined where
// none does. The root is never a candidate: the controller's walk admits a
// node only while every entry between it and the root is pending, and the
// root itself is exempt from that rule. The node count bounds the climb, so
// a parent cycle ends it.
function nearestEntryAbove(state: Pick<AgentState, "goals">, node: GoalNode, holds: (above: GoalNode) => boolean): GoalNode | undefined {
  let above = state.goals.find((g) => g.id === node.parentId);
  for (let steps = state.goals.length; above && above.parentId !== null && steps > 0; steps--) {
    if (holds(above)) return above;
    const parentId = above.parentId;
    above = state.goals.find((g) => g.id === parentId);
  }
  return undefined;
}

// The sentence a "not found" answer to a named id ends with where the root
// holds a rolled count: a settled entry directly under the root leaves the
// tree for the goal history once it is past the roll's keep set
// (rollSettledRootEntries in hooks/index.ts), so a session naming one learns
// why it is gone. With no rolled count it is empty.
function rolledEntryText(state: Pick<AgentState, "goals">): string {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root || ((root.rolledComplete ?? 0) === 0 && (root.rolledAbandoned ?? 0) === 0)) return "";
  return ` An entry settled long ago may have moved to the goal history, ${GOAL_HISTORY_SERIES_TEXT}, which no tool reads back.`;
}

// The clause a goal_resume or goal_edit repend decision ends with where an
// entry awaiting the operator's yes sits at or above the node: a delivery
// turn names the seat whose record admitted the act, read from the entry's
// ground against the grounds the effort gate admits, and any other turn
// names the re-prompt or its origin. With no awaiting entry it is empty.
function awaitingAdmittedByText(awaitingAbove: GoalNode | undefined, entry: ExpectedTurn | null, originKind: string, architectPersona: string): string {
  if (!awaitingAbove) return "";
  const deliverySeat = (ground: string): string => ground === COORDINATOR_GROUND ? "coordinator record"
    : architectPersona !== "" && ground === `WORKER:${architectPersona}` ? "architect record"
    : `${ground} record`;
  return entry !== null && entry.kind === "delivery" ? `; admitted by ${deliverySeat(entry.ground)} ${entry.recordId}`
    : entry?.kind === "reprompt" ? "; admitted by the operator's mid-turn re-prompt"
    : `; admitted by origin ${originKind}`;
}

// The binding of a routine's turn to the persona that stored the routine's
// note: the routine's id, that persona, and whether the turn now running has
// its routine_withheld row. hooks/index.ts sets it at the start of the turn a
// routine's entry opens, keeps it through each continued turn after it, and
// clears it at the next turn that opens with text of its own.
export type RoutineHold = { id: string; persona: string; rowWritten: boolean };

// The refusal a routine's turn answers a tool call with while the session
// holds `heldPersona`, or null where no binding stands or the session holds
// the persona that stored the note. The test is the persona held at the
// call, never one taken at the turn's start, so a switch before the turn
// opens and a switch inside it are both refused. The text names the
// routine's id and the two personas, each the plugin's own value, and
// carries none of the note.
export function routineHoldRefusal(hold: RoutineHold | null, heldPersona: string): string | null {
  if (hold === null || hold.persona === heldPersona) return null;
  return `Refused: this turn is routine ${hold.id}'s, whose note persona '${hold.persona}' stored, and the session holds persona '${heldPersona}'. A routine's note runs tools only under the persona that stored it. No tool runs in this turn.`;
}

// The one routine_withheld row of a held turn, pushed on the state the
// session holds where the binding's persona is not the session's and the
// turn has no row yet. Returns whether it pushed, so the caller saves. The
// detail names the routine's id and the storing persona and none of the note.
// While a switch is mid-way, sess.persona naming the new persona and the
// state still the old one's, it pushes nothing and leaves the turn without a
// row, so the next refused call writes it on the state the session then holds.
export function noteRoutineWithheld(sess: Pick<ToolCallContext["sess"], "persona" | "state">, hold: RoutineHold): boolean {
  if (hold.rowWritten || hold.persona === sess.persona || sess.state.persona !== sess.persona) return false;
  hold.rowWritten = true;
  sess.state.decisions.push({
    timestamp: Date.now(),
    loop: "monitor",
    action: "routine_withheld",
    detail: `[ROUTINE] turn of ${hold.id}, stored by persona '${hold.persona}', held with the session on another persona; its tool calls are refused`,
  });
  return true;
}

// The record among `addressed`, the records addressed to the caller's
// persona, that `given` names, or undefined where none is. The id as given
// is tried first. A caller whose redactor hid the id holds a placeholder for
// it, so where the id as given names no record, the vault's reading of it is
// tried, and then the reading of that reading, since a placeholder read back
// from a tool's output stands for the placeholder's own text. Two reads at
// most. A reading can hold a real secret: it is compared here with the ids
// of the records addressed to the persona and goes nowhere else, into no
// store, log, notice, answer or record, and this function returns the
// record alone. The agentic_resolve handler below and the redactor's call
// guard in hooks/index.ts, which leaves a resolve's `id` out of its scan
// only where this finds a record, are its two callers.
export function addressedRecordOf(given: string, addressed: readonly InboxRecord[]): InboxRecord | undefined {
  let target = addressed.find((rec) => rec.id === given);
  for (let reading = given, reads = 0; !target && reads < 2; reads++) {
    const deeper = vaultReading(reading);
    if (deeper === reading) break;
    reading = deeper;
    target = addressed.find((rec) => rec.id === reading);
  }
  return target;
}

// `text` with each token that is a member of `ids` and stands alone as a word
// replaced by as many spaces as it has characters, so the text keeps its
// length, lines and columns. A token is a longest run of the detector's
// candidate characters, ASCII letters, digits, `+`, `_` and `-`, and a member
// is one whole token equal to an id. A token stands alone where each side of
// it is the text's edge, a whitespace character, or one mark with the edge or
// a whitespace character past it: before it one of ( [ ' " and a backtick,
// after it one of . , ; : ! ? ) ] ' " and a backtick. A member with any other
// character against it stays, since the detector hides a held value together
// with the text that touches it, and that text must not be judged without it.
// The redactor's call guard in hooks/index.ts scans an agentic_say text a
// second time with the ids of the records addressed to the caller's persona
// blanked, which shows the store no value it does not already hold as a key.
export function blankedRecordIds(text: string, ids: ReadonlySet<string>): string {
  const edgeOrSpace = (i: number) => i < 0 || i >= text.length || /\s/.test(text.charAt(i));
  return text.replace(/[A-Za-z0-9+_-]+/g, (token: string, at: number) => {
    if (!ids.has(token)) return token;
    const end = at + token.length;
    const before = edgeOrSpace(at - 1) || ("([\"'`".includes(text.charAt(at - 1)) && edgeOrSpace(at - 2));
    const after = edgeOrSpace(end) || (".,;:!?)]\"'`".includes(text.charAt(end)) && edgeOrSpace(end + 1));
    return before && after ? " ".repeat(token.length) : token;
  });
}

// The served body: what the handler's try block in hooks/index.ts answered
// with before the served answer's scrub, from the off-arming path to the
// break-in scan.
export async function serveToolCall(ctx: ToolCallContext, e: ToolCallInput): Promise<ToolCallResult> {
  const { log, fsExists, fsRead, fsWrite, sleep, commonsStore, liveness, host, compactionPassDeps, persist, persistOrRollBack, activate, runHealth, queueMemoryCheck, writeClaimDirect, migrateLegacyMemories, completeLeafReturningClosed, provenHold, drainPairDraftOwed, guardedNext, originIsEngine, settleRecognitionOutcomes, bankCompactionBoundary, appendToGoalHistory, addGoalEntry, readPlanDocument, declareExam, completeRootByGoalDone, holdRootForGoalDone, closeAsksOnCompletedNodes, openWorkerAsk, writeMemoryRecord, kitInstallPathOf, recognitionAsk, pushDeliveryLine, opensWithSeatLead, opensWithQueueLead, promoteOpenRecord, workdirPathOf, notePairDraftsDropped, noteMemoryWrite, clearChildBlockedAncestors, openClosingLeafOf, noteTurnToolCall, turnMayStartEffort, turnIsOperatorsOrCoordinators, turnIsWorkersRecordToArchitect, turnIsOperators, noteStandingRefusal, hookBudget, steps, COMPACT_HOLD_REMINDER_TEXT, SUPERVISOR_STOP_NOTICE_TEXT, urgentCheckMinMs, breakInAfterMs, toolErrorsThisTurn, setToolErrorsThisTurn, toolCallsThisTurn, setToolCallsThisTurn, nudgeCountWorkThisTurn, setNudgeCountWorkThisTurn, goalDoneClosedThisTurn, noteModelReplyCall, pendingCompactionBank, setPendingCompactionBank, currentTurnOriginKind, currentTurnAuthor, turnLeafId, currentTurnEntry, currentGateTurnId, compactionHeld, proposalLedgeredTurnId, setProposalLedgeredTurnId, compactionReminderAt, setCompactionReminderAt, checkpoint, checkpointPercentRead, checkpointNoteReminderAt, setCheckpointNoteReminderAt, CHECKPOINT_NOTE_REMINDER_TEXT, lastBreakInCheckAt, setLastBreakInCheckAt, sess, cfg, expectedTurns, openTurns, coordinatorPersona, architectPersona, fleetRoster, jevMode, compactionPassOption, selfReviewLessonCount, dropDecision, commonsMeta, planningInFlight, arming, setCountResetSinceNudgeOpened } = ctx;
  // An "off" session runs the guard and after-hook region around next(e)
  // and the compaction pass's rerun watch, and nothing else: no call
  // counting, no persona tool, no constraint. The watch counts a call
  // under the armed path's condition below: a main-loop call the model
  // made that the engine ran, under live with the seam sending.
  if (arming() === "off") {
    const offGuarded = await guardedNext();
    if ("early" in offGuarded) return offGuarded.early;
    const modelMadeCall = originIsEngine();
    const inSubagent = typeof e.agentId === "string" && e.agentId.length > 0;
    if (modelMadeCall && !inSubagent && typeof (offGuarded.r as { deny?: unknown }).deny !== "string" && compactionPassOption === "live" && jevMode === "shadow" && steps.begin("compaction.rerun")) {
      try {
        await compactionRerunAtCall(compactionPassDeps(), e.tool, toolCallInputOf(e));
      } catch { /* the window stands as it was; the result stands */ }
    }
    return offGuarded.r;
  }
  // The hold on a routine's turn, ahead of every count, tool and guard
  // below: a call the model made in the main loop is refused while the
  // session holds a persona other than the one that stored the routine's
  // note. A call carrying an agent id that $.agent.list() or the spawn map
  // names belongs to a subagent or teammate loop and goes on, since the
  // plugin cannot tell a loop the held turn started from one an earlier
  // turn left running. A call whose agent id neither names, or whose list
  // read fails, is refused as a main-loop call is. The lookup runs only
  // where the persona test refuses, so no ordinary call reads the list. A
  // call whose origin is not the engine's is not the model's, so it is not
  // the note's act and goes on. The turn's row is written at its first
  // refused call where the turn's start did not write it, and saved as
  // bookkeeping: a save that fails, or that the signal cuts, leaves the row
  // in memory for the next write.
  // On every call the hold does not stop, the steps up to the reply note
  // below run whatever the signal or the budget reads, since no awaited step
  // stands ahead of the note there; the counts and recall stamps are
  // synchronous, so skipping them would save no time. The hold's agent-list
  // read does not start once the signal has aborted, and its wait ends at
  // the signal. Where the read is not started or is cut, the hold returns the
  // signalled deny and nothing more, and the .catch handler in
  // hooks/index.ts, which answers once the signal has aborted, decides the
  // call with its own read of the hold. A named loop's reply that handler
  // replays is left unnoted, so the turn's end posts one backstop line
  // beside it. The hold's save only keeps records, so it does not start once
  // either stop holds, and its wait ends at the signal.
  steps.mark("routine.hold");
  const routineHold = ctx.routineHold();
  const heldRoutineRefusal = originIsEngine() ? routineHoldRefusal(routineHold, sess.persona) : null;
  let namedLoop = false;
  if (heldRoutineRefusal !== null && typeof e.agentId === "string" && e.agentId.length > 0) {
    if (steps.stopped() === "signal") {
      steps.skip("routine.hold");
      steps.skip(TOOL_STEP);
      return toolCallSignalledDeny([]);
    }
    const named = await steps.orSignal(ctx.agentIdNamed(e.agentId));
    if (named === null) { steps.skip(TOOL_STEP); return toolCallSignalledDeny([]); }
    namedLoop = named.done;
  }
  if (routineHold !== null && heldRoutineRefusal !== null && !namedLoop) {
    if (noteRoutineWithheld(sess, routineHold)) {
      if (steps.stopped() !== null) steps.skip("routine.hold.save");
      else try { await steps.orSignal(persist()); } catch { /* persist could not read or write the store; the row waits in memory */ }
    }
    return { deny: heldRoutineRefusal };
  }
  // A reply the plugin sends through $.tool.call, an hour line the tick
  // sends while a turn is open among them, re-enters this hook under the
  // plugin's own origin. It is no call of the turn's, so it joins none of
  // the turn's counts, its tool activity or its recognition windows below.
  // Every other call, the main loop's or a dispatched agent's, stamps the
  // clock the stall line (hooks/run-lines.ts) counts its span from.
  const isReplyTool = typeof e.tool === "string" && (e.tool.includes("__reply") || e.tool.endsWith("_reply"));
  const pluginReply = isReplyTool && !originIsEngine();
  // Whether this call comes from a loop other than the main one: e.agentId,
  // the loop's id, is non-empty on a dispatched subagent's, a teammate's, a
  // workflow agent's or an engine fork's calls and absent on the main
  // loop's. The break-in check below reads it too.
  const inSubagent = typeof e.agentId === "string" && e.agentId.length > 0;
  // The counts are synchronous and in memory: skipping them saves no time
  // and would lose the stall line's clock and the turn's counts and tool
  // flags, so they run whatever the signal or the budget reads.
  steps.mark("call.count");
  {
    if (!pluginReply) {
      sess.state.monitor.totalToolCalls += 1;
      sess.lastToolCallAt = Date.now();
    }
    if (!pluginReply && isWorkTool(e.tool)) setToolCallsThisTurn(toolCallsThisTurn() + 1);
    // A subagent's own calls do not count as the main loop's work for the
    // nudge count: an agent dispatched in an earlier turn can still be
    // running, and its calls say nothing about whether the worker answered.
    if (!inSubagent && !pluginReply && isNudgeCountWork(e.tool)) setNudgeCountWorkThisTurn(nudgeCountWorkThisTurn() + 1);
    // Section 5 (goal-every-turn): the main loop's call joins the turn's tool
    // activity, on the same ground the nudge count excludes a subagent's.
    if (!inSubagent && !pluginReply && typeof e.tool === "string") noteTurnToolCall(e.tool, e as { file_path?: unknown; path?: unknown; notebook_path?: unknown; command?: unknown });
  }
  // The recall chain's outcome input: a shell command of any loop that
  // fetches a record through memq get without --no-stamp names it as acted
  // on, a subagent's fetch being the session's own as much as the main
  // loop's. Every name is kept, since the prompt's candidates are known
  // only once its chain has collected them, and the outcome step reads the
  // set against the candidates alone. A text read of the command and never
  // a run, of a Bash or PowerShell call's command, the tool named in any
  // case as the recognition match reads it, and read once for both outcomes.
  // The recall outcome reads the names whatever tier each get reads, and
  // skips a get memq refuses. A memq touch --applied in the same command
  // is the outcome's other input, kept with the tier it stamps, since it
  // counts only for a candidate shown from that tier; a touch memq refuses
  // stamps nothing and is skipped the same way. This reader hands over the
  // bare command, so a script write's text, which names a get without running
  // one, never counts here.
  // Like the counts above, these reads and stamps are synchronous and in
  // memory, so they run whatever the signal or the budget reads.
  const shellCommand = shellCommandOf(e.tool, (e as { command?: unknown }).command);
  steps.mark("recall.touches");
  {
    const fetches = memqGetsOf(shellCommand);
    for (const g of fetches) if (g.tier !== "refused") sess.recallGetNames.add(g.name.toLowerCase());
    // A get shows the record to the stretch fork, and a touch stamps it.
    for (const g of fetches) if (g.tier !== "refused") sess.state.stretchShown = noteStretchShown(sess.state.stretchShown, stretchShownOfGet(g), Date.now());
    for (const t of memqTouchesOf(shellCommand)) {
      if (t.tier === "refused") continue;
      sess.recallTouches.push(t);
      markStretchApplied(sess.state.stretchShown, t.name);
    }
    // The recognition ask's outcome input: each main-loop call counts
    // against the open nudge_acted windows, since a nudge reaches the main
    // loop alone, the nudge standing down on a subagent's calls.
    if (!inSubagent && !pluginReply) settleRecognitionOutcomes(fetches);
  }
  // Steer 68/69: a reply call the model made is one of three kinds. Known
  // refused, where a guard denied it or failed on it, or the result read
  // below carries a deny or a tool error: no answer and no line. A noted
  // close, whose input carries `noted` as the boolean true and which is not
  // known refused: an answer and no line, since it posts nothing. A line,
  // every other call, one whose result this handler never reads among them:
  // an answer and a line. The channel-reply backstop at turn.complete
  // backfills a turn that holds no answer, and the run lines read a turn
  // that holds a line as one that sent its own. The call is counted here,
  // before it is served, so it stands where this handler never learns its
  // result, and its settle below takes this call's share back where it is
  // known refused. Only a call the model made counts, so a reply the plugin
  // sends sets neither fact, the run lines' count of the model's reply
  // calls, nor their time. The note runs whatever the signal or the budget
  // reads: a reply call is sent by the tool's run here or by the dispatch
  // going on without the hook, and a reply left unnoted would have the
  // backstop post a second one. The message's ASK: lines are read only for
  // the owner's main-loop call: a dispatched agent's message is not the
  // persona's ask, and a reader opens no entry.
  steps.mark("reply.note");
  const replyMessage = (e as { message?: unknown }).message;
  const settleReplyCall = isReplyTool && !pluginReply
    ? noteModelReplyCall(Date.now(), (e as { noted?: unknown }).noted === true, !inSubagent && sess.isOwner && typeof replyMessage === "string" ? replyMessage : null)
    : null;

  // The compaction boundary the persona's last own turn owed, taken at the
  // first main-loop tool call after it, before this call's tool is served
  // or passed on, so the marker records a position before that tool's
  // work. A sibling call from the same assistant message is not held back
  // while the bank runs, so its work may land after the marker. By
  // this point the turn's opening prompt line is on disk, which turn.start
  // cannot guarantee. Only a call the model made takes it: next.origin
  // names "engine" there. A call a plugin raised through the engine's tool verb
  // reaches this hook too, this plugin's own reply backfill among them,
  // which runs inside turn.complete, the one moment a marker is never
  // honored. So a call whose origin names a plugin, or carries no origin,
  // neither runs nor clears the owed bank, and neither does a subagent's
  // call. The owed bank is cleared before the command runs, so it clears
  // whatever the exit, and runs only while this session is still the
  // owner, since ownership lost between the two events leaves nothing this
  // session should bank. bankCompactionBoundary never throws, and its one
  // decision is saved the way this handler's other bookkeeping lines are.
  // The bank only keeps records, so a dispatch the signal or a short budget
  // stops leaves it owed to the next call. Its command may run for 15
  // seconds, so the wait on it, and on its save, ends at the signal, and the
  // decision lands in memory when the command ends. The save does not start
  // once either stop holds, and the decision then waits in memory for the
  // next write.
  const modelMadeCall = originIsEngine();
  // Whether this call ran the boundary verb, so the hold reminder below
  // does not tell the session to run what this call just ran.
  let bankedOnThisCall = false;
  if (modelMadeCall && !inSubagent && pendingCompactionBank() !== null && steps.begin("compaction.bank")) {
    const owedBank = pendingCompactionBank()!;
    setPendingCompactionBank(null);
    if (sess.isOwner) {
      bankedOnThisCall = true;
      if (await steps.orSignal(bankCompactionBoundary(owedBank.turnKind)) !== null) {
        if (steps.stopped() !== null) steps.skip("compaction.bank.save");
        else try { await steps.orSignal(persist()); } catch { /* persist could not read or write the store; the decision waits in memory */ }
      }
    }
  }

  // A persona tool this body serves never passes through next, so its run is
  // a step of its own, named for the tool. It is the tool's own work: it does
  // not start once the signal has aborted, and once started it runs to its end.
  if (typeof e.tool === "string" && e.tool.startsWith("mcp__personas__") && !steps.decide(e.tool.slice("mcp__personas__".length))) { steps.skip(TOOL_STEP); return toolCallSignalledDeny([]); }

  // Serve agentic_identity (F9: single arbiter = commons; epoch is only the
  // same-directory write fence). Claim in commons FIRST; if a live earlier
  // holder exists, join as reader (no epoch bump, no ownership).
  if (e.tool === "mcp__personas__agentic_identity") {
    // A call naming no persona (absent, null, empty, blank, or not a string at
    // all) is a read of the identity the session holds: it answers from the
    // session's own state and returns before the name rule, the store read and
    // the claim, so it switches nothing and writes nothing. Only a non-blank
    // string name switches.
    const rawPersona = (e as any).persona;
    if (typeof rawPersona !== "string" || rawPersona.trim() === "") {
      if (sess.stateNotLoaded !== null) return { result: stateNotLoadedText(sess.stateNotLoaded) };
      return {
        result: sess.isOwner
          ? `persona '${sess.persona}' active (epoch ${sess.myEpoch}, owner). ${selfReviewLessonCount()} self-review lessons. ${previousSessionsText(sess.state)}`
          : `persona '${sess.persona}': joined as reader (${arming() === "reader" ? "arming reader" : `epoch ${sess.myEpoch}`}). ${selfReviewLessonCount()} self-review lessons. ${previousSessionsText(sess.state)}`,
      };
    }
    const name = rawPersona.trim();
    // The shared name rule, before any claim or store write: a persona
    // that fails it could be owned but never addressed, and its inbox
    // listing would read another persona's keys.
    const nameProblem = personaNameProblem(name);
    if (nameProblem) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_identity: 'persona' ${nameProblem} (got '${name}').` };
    }
    // A store that is not an object of persona entries throws here, as a
    // store that does not parse does, and a target slot that does not parse
    // as a persona state is refused below, both before the session takes the
    // new name, resets its untracked-work line or releases its old claim. A
    // refused switch leaves the session on the persona it held.
    const store = await readPersonaStore({ exists: fsExists, read: fsRead, sleep, write: fsWrite }, sess.storePath, /* onEmpty */ undefined, /* onRepair */ (droppedBytes) => {
      try { log(`Agentic: the persona store ${bracketSafeText(oneLine(sess.storePath))} held ${droppedBytes} stray bytes after its leading object; the identity read dropped them and queued the clean store for writing`); } catch { /* non-fatal */ }
    });
    const previousPersona = sess.persona;
    // An absent or falsy slot stays absent and takes the default state
    // below. A slot that does not parse refuses the switch with a deny that
    // names the persona and the one the session stays on, and never the
    // parse error, which can carry slot content. The state parse passes a
    // decisions log that is not a list, which the pushes below would throw
    // on after the rename, so that slot is refused the same way.
    let slotState: AgentState | null = null;
    if (store[name]) {
      try {
        slotState = parseState(JSON.stringify(store[name]));
        if (!Array.isArray(slotState.decisions)) throw new Error("decisions is not a list");
      } catch {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        const stays = previousPersona ? `persona '${previousPersona}'` : "no persona";
        return { deny: `agentic_identity: the store slot of persona '${name}' does not parse as a persona state; the session ${previousPersona ? "stays on" : "holds"} ${stays}.` };
      }
    }
    sess.persona = name;
    // The held untracked_work line lives in the previous persona's log, so
    // a switch starts the new persona's line afresh rather than carrying
    // the old count into it.
    if (name !== previousPersona) {
      sess.untrackedWorkAt = null;
      sess.untrackedWorkCount = 0;
    }
    if (arming() === "reader") {
      // A reader session never claims persona:<name> here, never
      // arbitrates for it, and never becomes its owner: it only ever
      // joins as a reader. It keeps every reader:<target> claim it has
      // made, because delivery grounds each pending record on a live
      // reader:<target> claim at delivery time.
      const existing = store[name] as AgentState | undefined;
      // The store parsed as an object, so the state below is the persona's own.
      sess.stateNotLoaded = null;
      if (slotState) {
        sess.state = slotState;
        sess.state.persona = name;
      } else {
        sess.state = createDefaultState(name, sess.mySessionId);
      }
      sess.isOwner = false;
      ctx.followKitEventsOwner();
      sess.myEpoch = existing?.epoch ?? 0;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "passive_reader",
        detail: `Joining '${sess.persona}' as reader (arming reader)`,
      });
      const readerAt = Date.now();
      const readerTurnedOver = await claimReaderRole(commonsStore(), sess.persona, sess.mySessionId, readerAt, commonsMeta());
      await ctx.stampIdentityBeat(readerAt, readerTurnedOver);
      return {
        result: `persona '${sess.persona}': joined as reader (arming reader). ${selfReviewLessonCount()} self-review lessons. ${previousSessionsText(sess.state)}`,
      };
    }
    // Backlog fix (commons claim staleness): a commons session record shares
    // one lastSeen across every claim it has ever made, so a persona claim
    // left behind on switch reads as live for as long as this session keeps
    // heartbeating under its NEW persona - blocking any other session from
    // ever winning that old persona's arbitration. Release it here, the one
    // place a session's persona actually changes.
    if (previousPersona && previousPersona !== name) {
      try {
        await releaseResource(commonsStore(), `persona:${previousPersona}`, sess.mySessionId, Date.now(), commonsMeta());
      } catch { /* non-fatal: commons is a coordination layer */ }
    }
    const existing = store[name] as AgentState | undefined;
    // The store parsed as an object, so the state below is the persona's
    // own. This is how a session whose session.start did not finish
    // recovers its state: the goal tools answer from it once this has run.
    sess.stateNotLoaded = null;
    if (slotState) {
      sess.state = slotState;
      sess.state.persona = name;
    } else {
      sess.state = createDefaultState(name, sess.mySessionId);
    }
    // The nudge count is the loaded persona's from here, so answers given
    // under the previous persona neither carry into it nor are added by
    // the answer closing this turn.
    sess.nudgedAnswersWithoutStatus = 0;
    sess.nudgeCapRefusedFor = null;
    setCountResetSinceNudgeOpened(true);
    // F9: commons is the single arbiter. Claim first, then check if a live
    // earlier holder exists. Only the commons winner takes ownership.
    const resource = `persona:${sess.persona}`;
    let winnerId = sess.mySessionId; // default: we are the winner
    let shouldYieldTo: string | null = null;
    try {
      await claimResource(commonsStore(), resource, sess.mySessionId, Date.now(), commonsMeta());
      const claims = await readAllClaims(commonsStore(), liveness(), sess.staleAfterMs);
      const winner = commonsWinner(claims, resource);
      if (winner && winner !== sess.mySessionId) {
        shouldYieldTo = winner;
      } else {
        winnerId = winner ?? sess.mySessionId;
      }
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "persona_claim_commons",
        detail: `Claimed ${resource} in commons (session ${sess.mySessionId}, winner ${winnerId})`,
      });
    } catch { /* non-fatal: commons is a coordination layer, not a hard dependency */ }

    if (shouldYieldTo) {
      // F9: a live earlier holder exists. Join as reader, do NOT bump epoch,
      // do NOT set isOwner, do NOT write the heartbeat.
      sess.isOwner = false;
      ctx.followKitEventsOwner();
      sess.myEpoch = existing?.epoch ?? 0;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "monitor",
        action: "passive_reader",
        detail: `Joining '${sess.persona}' as reader (holder: ${shouldYieldTo}, commons arbitration)`,
      });
      try { log(`Agentic: joined '${sess.persona}' as reader (held by ${shouldYieldTo})`); } catch { /* non-fatal */ }
      // Round 32: the claimResource call above speculatively claimed
      // `persona:<p>` before the winner was known. A reader join must not
      // keep that claim - left in place, it reads as a live persona holder
      // under this session's own heartbeat and blocks the next relaunch's
      // pre-gate for the full stale-after window, exactly as the stale
      // `persona:default` claim did. Release it before claiming the reader
      // role, so the joiner ends with reader:<p> only.
      try {
        await releaseResource(commonsStore(), resource, sess.mySessionId, Date.now(), commonsMeta());
      } catch { /* non-fatal: commons is a coordination layer */ }
      // D2: Claim the reader role
      const readerAt = Date.now();
      const readerTurnedOver = await claimReaderRole(commonsStore(), sess.persona, sess.mySessionId, readerAt, commonsMeta());
      await ctx.stampIdentityBeat(readerAt, readerTurnedOver);
      return {
        result: `persona '${sess.persona}' is held by session ${shouldYieldTo}; joined as reader. ${selfReviewLessonCount()} self-review lessons. ${previousSessionsText(sess.state)}`,
      };
    }

    // Commons winner: take ownership, bump epoch, write heartbeat.
    recordPreviousSession(sess.state, sess.state.activeSessionId, sess.mySessionId);
    sess.state.activeSessionId = sess.mySessionId;
    sess.state.epoch += 1;
    sess.myEpoch = sess.state.epoch;
    sess.isOwner = true;
    ctx.followKitEventsOwner();
    sess.state.monitor.sessionStart = Date.now();
    sess.state.monitor.turnCount = 0;
    sess.state.monitor.totalToolCalls = 0;
    sess.state.monitor.errors = 0;
    sess.state.monitor.lastTurnComplete = Date.now();
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "identity_set",
      detail: `persona '${sess.persona}' (session ${sess.mySessionId}, epoch ${sess.myEpoch}, commons winner)`,
    });
    // Commons winner: one of the three claim sites that share writeClaimDirect
    // (the other two are session.start and the heartbeat tick promotion).
    // The claimant is the commons winner (activeSessionId = self), so the write
    // must not go through persist's yield check.
    await writeClaimDirect();
    // Every liveness file takes the owner's claim, sidecar included.
    await ctx.stampIdentityBeat(Date.now());
    // The new owner moves the distillates this persona's JSON still holds,
    // as the start's claim does.
    try {
      await migrateLegacyMemories();
    } catch { /* non-fatal */ }
    return {
      result: `persona '${sess.persona}' active (epoch ${sess.myEpoch}, owner). ${selfReviewLessonCount()} self-review lessons. ${previousSessionsText(sess.state)}`,
    };
  }

  // Serve goal_create (v3: creates the root node, NO planning in handler: R1).
  if (e.tool === "mcp__personas__goal_create") {
    // Before the owner check: a session that never loaded its state is not
    // an owner either, and "held by a live session" would be untrue of it.
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    // A new tree is a new effort, so the turn-origin gate runs before any
    // argument is read.
    if (!turnMayStartEffort("goal_create")) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      noteStandingRefusal();
      return { deny: EFFORT_REFUSED_TEXT };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const objective = String((e as any).objective || "").trim();
    if (!objective) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "goal_create requires a non-empty 'objective'." };
    }
    const maxRounds = Math.min(Math.max(parseInt(String((e as any).maxRounds || "10"), 10) || 10, 1), 50);
    const roadmapPath = String((e as any).roadmapPath || "").trim() || undefined;
    // Arguments can arrive stringified, as maxRounds above can, so the
    // string "true" counts. Any other value leaves replace unset.
    const rawReplace = (e as any).replace;
    const replace = rawReplace === true || rawReplace === "true";

    // An unfinished tree, one whose root is neither complete nor abandoned,
    // is replaced only when the call says so. A finished tree needs no
    // replace, so starting the next goal after one completes stays one call.
    const oldRoot = sess.state.goals.find((g) => g.parentId === null);
    const isOpen = (g: GoalNode) => g.status !== "complete" && g.status !== "abandoned";
    if (oldRoot && isOpen(oldRoot) && !replace) {
      const openCount = sess.state.goals.filter((g) => g.parentId !== null && isOpen(g)).length;
      const openText = openCount === 0
        ? `its root is ${oldRoot.status}`
        : `${openCount === 1 ? "1 entry under its root is" : `${openCount} entries under its root are`} not complete or abandoned`;
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny:
          `The goal tree "${oldRoot.title}" is unfinished: ${openText}. ` +
          `Pass replace: true to replace the tree, or use goal_add to extend it.`,
      };
    }

    const now = Date.now();

    // A tree holding any entry besides its root is copied to the goal
    // history's segments before it is replaced. The copy comes first, so a
    // replacement whose copy could not be written is refused and the tree
    // stands.
    if (sess.state.goals.some((g) => g.parentId !== null)) {
      const line = JSON.stringify({ timestamp: now, persona: sess.persona, reason: "goal_create", goals: sess.state.goals });
      try {
        await appendToGoalHistory([line]);
      } catch (err) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return {
          deny:
            `The history copy in ${GOAL_HISTORY_SERIES_TEXT} could not be written, so the goal tree was not replaced: ` +
            boundedText(safeErrorText(err)),
        };
      }
    }

    const rootId = `root-${now.toString(36)}`;
    const root: GoalNode = {
      id: rootId,
      parentId: null,
      kind: "root",
      title: headPoints(objective, 80),
      objective,
      status: "pending",
      source: "operator",
      maxRounds, // L9: operator's value as the default for plans
      completedRounds: 0,
      scores: [],
      notes: [],
      roadmapPath,
      planningRounds: 0,
      consecutiveBlockedPlannings: 0,
      consecutivePlanningFailures: 0,
      planningRound: 0,
      createdAt: now,
      updatedAt: now,
    };
    // A root created on a channel turn records who asked, where the
    // envelope named them, cut to ASKED_BY_MAX_CHARS.
    if (currentTurnOriginKind() === "channel" && currentTurnAuthor() !== "") root.askedBy = headPoints(currentTurnAuthor(), ASKED_BY_MAX_CHARS);

    // Every open ask belongs to the tree being replaced, and an open
    // blocking one would hold goal_add's activation on the new tree. Each
    // closes as superseded on the ledger and, where its record is still
    // open, on the record.
    {
      const store = commonsStore();
      for (const entry of openAskEntries(sess.state)) {
        const askRecord = await readAskRecord(store, sess.persona, entry.id);
        if (askRecord && askRecord.status === "open") {
          askRecord.status = "superseded";
          await store.set(askKey(sess.persona, entry.id), askRecord);
        }
        closeAsk(sess.state, entry.id, "superseded", "goal_create", "tree replaced", now);
        sess.state.decisions.push({
          timestamp: now,
          loop: "monitor",
          action: "ask_answered",
          detail: `ask ${entry.id} closed by goal_create (status: superseded)`,
        });
      }
    }

    // Replace any existing tree.
    sess.state.goals = [root];
    sess.state.activeGoalId = null;

    sess.state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "create",
      detail: `Root ${rootId} "${headPoints(objective, 80)}" created (max ${maxRounds} rounds)`,
    });
    // Route two of the promotion routes: the message this turn is answering
    // is what the operator turned into this tree, so its record is marked
    // promoted with the root's id and rides the same write. The undo is
    // dropped rather than kept, since this handler rolls nothing back on a
    // refused write: the replaced tree stands in memory either way, and a
    // record marked against the root it names is no worse off than the tree.
    promoteOpenRecord(rootId, "goalId", now);
    // H2b: a new goal inherits a clean nudge budget.
    sess.nudgedAnswersWithoutStatus = 0;
    sess.nudgeCapRefusedFor = null;
    setCountResetSinceNudgeOpened(true);
    sess.lastNudgeAt = 0;

    const written = await persistAnswering(ctx, "goal_create", rootId);
    if (written !== false) {
      return {
        result: `Root created; planning runs at the next controller tick.${written === true ? "" : goalWriteFailedText(written.failed, false)}`,
      };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve goal_add (R4: parent resolution).
  if (e.tool === "mcp__personas__goal_add") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const givenTitle = String((e as any).title || "").trim();
    const objective = String((e as any).objective || "").trim();
    // Route three of the promotion routes: an add made from a task of the
    // working list. The task's own text is the title where the call gives
    // none, so turning a working item into a tree entry is one call rather
    // than a copy, and the task leaves the list inside this add's own write.
    // An id no task carries is refused before anything is read off it, the
    // way an unknown parentId is. The lookup is over the whole list rather
    // than under the active goal alone, since the entry this add builds is
    // placed by parentId and need not sit under the goal the task did.
    const rawTaskId = (e as any).taskId;
    let sourceTask: TaskItem | undefined;
    if (rawTaskId !== undefined && rawTaskId !== null) {
      const taskId = String(rawTaskId).trim();
      sourceTask = sess.state.tasks.find((t) => t.id === taskId);
      if (sourceTask === undefined) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `taskId "${headPoints(taskId, TASK_ID_MAX_CHARS)}" not found in the task list.` };
      }
    }
    const title = givenTitle || (sourceTask === undefined ? "" : sourceTask.text);
    if (!title || !objective) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "goal_add requires non-empty 'title' and 'objective'." };
    }
    const kind = String((e as any).kind || "task").trim() === "plan" ? "plan" : "task";
    // A plan is a new effort, so it passes the turn-origin gate once its
    // kind is known and before anything is written. A task works inside
    // what the persona already holds and is never gated. At plan-and-ask
    // and plan-and-start the gate admits a plan in every turn, and a plan
    // added outside the operator's and the coordinator persona's turns is
    // reported to the coordinator persona below.
    // The level is read once, so the gate and the entry's status below
    // decide on the same value.
    const autonomy = sess.state.autonomy;
    if (kind === "plan" && !turnMayStartEffort("goal_add_plan", autonomy)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      noteStandingRefusal();
      return { deny: EFFORT_REFUSED_TEXT };
    }
    const maxRounds = Math.min(Math.max(parseInt(String((e as any).maxRounds || "10"), 10) || 10, 1), 50);
    const explicitParent = String((e as any).parentId || "").trim();

    // Section 1 (plan-health-from-the-record): planPath is validated before
    // anything is mutated, same as every other goal_add refusal below. The
    // kind check comes first so a task carrying a syntactically valid path
    // is refused for the kind reason, not the pattern reason - each rule
    // owns exactly the cases it names, since a later reader (Section 2)
    // joins this value onto the working directory and reads the file it
    // names, and needs to know a task never held one. Both refusals state
    // the required form, so the rule that fired is named by how the
    // message opens rather than by which of them mentions the form.
    //
    // Absent means undefined or null, and nothing else. A present but
    // empty or whitespace-only value is a caller that meant to pass a path
    // and passed nothing, so on a task it is the kind refusal like any
    // other value.
    //
    // A plan entry is one with a plan document, judged from that document
    // rather than from a count of turns, so an add of kind "plan" must
    // name one. An absent, empty or whitespace-only value names none and
    // is refused by the no-path rule, whose message opens with the rule
    // and closes with the required form; a value that names something is
    // held to the pattern by the form rule. A plan entry has no round
    // budget either, so maxRounds on kind "plan" is refused once the path
    // is settled, and an add both rules would refuse reads the no-path
    // refusal alone. Present for maxRounds means neither undefined nor
    // null, as for planPath, so a string or a zero is refused too.
    const rawPlanPath = (e as any).planPath;
    let planPath: string | undefined;
    if (rawPlanPath !== undefined && rawPlanPath !== null && kind !== "plan") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: 'planPath is only allowed on kind "plan". ' + PLAN_PATH_REQUIRED_FORM };
    }
    if (kind === "plan") {
      const trimmed = rawPlanPath === undefined || rawPlanPath === null ? "" : String(rawPlanPath).trim();
      if (trimmed === "") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return {
          deny:
            "A plan entry names its plan document, and an entry without one runs on a round budget, " +
            "so goal_add of a plan requires planPath. " + PLAN_PATH_REQUIRED_FORM,
        };
      }
      if (!PLAN_PATH_PATTERN.test(trimmed)) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: PLAN_PATH_REQUIRED_FORM };
      }
      const rawMaxRounds = (e as any).maxRounds;
      if (rawMaxRounds !== undefined && rawMaxRounds !== null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return {
          deny:
            "A plan entry has no round budget: it is judged from its plan document. " +
            'maxRounds is for kind "task"; add this plan without it.',
        };
      }
      planPath = trimmed;
    }

    const root = sess.state.goals.find((g) => g.parentId === null);
    if (!root) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "No goal tree exists. Call goal_create first." };
    }

    // R4: parent resolution.
    let parentId: string;
    if (explicitParent) {
      const parent = sess.state.goals.find((g) => g.id === explicitParent);
      if (!parent) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `parentId "${explicitParent}" not found in goal tree.${rolledEntryText(sess.state)}` };
      }
      if (kind === "plan" && parent.parentId !== null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: 'kind "plan" is only allowed under the root.' };
      }
      parentId = explicitParent;
    } else if (kind === "plan") {
      // Section 10 fix round: a plan always resolves to the root when no
      // parentId is given, whatever is active. Without this, Section 10's
      // own no-active-leaf branch below activates the first plan a worker
      // adds in a turn, and a second plan add in the same turn - with no
      // parentId, exactly what this tool's own description tells a worker
      // to omit - would resolve under that now-active first plan and be
      // denied ("plan" only allowed under the root), which never happened
      // before this section since no plan stayed active mid-turn.
      parentId = root.id;
    } else {
      const active = sess.state.activeGoalId
        ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
        : null;
      if (active) {
        if (active.kind === "plan") {
          parentId = active.id;
        } else {
          // Active task's parent.
          parentId = active.parentId ?? root.id;
        }
      } else {
        parentId = root.id;
      }
    }

    // Validate kind under parent.
    const parentNode = sess.state.goals.find((g) => g.id === parentId)!;
    if (kind === "plan" && parentNode.parentId !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: 'kind "plan" is only allowed under the root.' };
    }
    // M6: deny goal_add whose resolved parent is a task (three levels max: root > plan > task).
    if (parentNode.kind === "task") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "Cannot add a node under a task. The tree is root > plan > task; nothing deeper." };
    }

    // The add itself, the coordinator record it sends, the task it drops and
    // the open turn record it promotes all run in addGoalEntry, which route
    // one of the promotion routes calls too, so neither route holds a second
    // copy of the dial's shape. What stays here is what only a tool call can
    // read: whether this turn's origin makes the add unprompted, and the text
    // the model is answered with. At propose, the architect persona's add in
    // a turn a worker's record started is directed too: the gate admits it
    // there on that reading alone, the level admitting no add, so no
    // [STARTED] record claiming a level goes out for it. At plan-and-ask and
    // plan-and-start the level admits the add whatever the turn, and the add
    // takes the level's hold and record as it does for any persona.
    const unprompted = kind === "plan" && !turnIsOperatorsOrCoordinators() && !(autonomy === "propose" && turnIsWorkersRecordToArchitect());
    const awaitingYes = unprompted && autonomy === "plan-and-ask";
    // A plan added in a [QUEUE] delivery turn takes the record's branch, pull
    // request and anchor commit from its labels, read from the record in the
    // store, and beside an anchor the persona that sent the record, whom the
    // plan's exam names as its author. The read sets fields or nothing: a
    // record not found or one with no `Plan document:` naming this plan leaves
    // the entry bare, and a store read that throws is the same as none found. A
    // record with no Branch or Pull request label is logged as
    // one with fields missing, and its anchor is still taken. The decision is
    // pushed before the add so it rides the add's own store write, and dropped
    // where the add is refused, so a refused add logs neither.
    let queueFields: (QueueRecordFields & Pick<GoalNode, "queuedBy">) | undefined;
    let queueDecision: AgentState["decisions"][number] | undefined;
    const queueEntry = currentTurnEntry();
    if (kind === "plan" && planPath !== undefined && queueEntry?.kind === "delivery" && queueEntry.queueLead
      && queueEntry.deliveredTo === sess.persona && turnIsOperatorsOrCoordinators()) {
      let record: InboxRecordWithText | undefined;
      try {
        const stored = (await listInboxRecords(commonsStore(), sess.persona)).find((r) => r.id === queueEntry.recordId);
        // A record whose text sits in a body file that cannot be read is
        // the same as one not found.
        const back = stored === undefined ? undefined : await putBackText(host(), sess.persona, stored, "inbox");
        record = back !== undefined && "record" in back ? back.record : undefined;
      } catch {
        record = undefined;
      }
      const read = record === undefined ? { fields: {}, labelled: false } : queueRecordFieldsOf(record.text, planPath);
      const sender = queueSenderOf(queueEntry.ground, coordinatorPersona);
      queueFields = { ...read.fields, ...(read.fields.anchorCommit !== undefined && sender !== undefined ? { queuedBy: sender } : {}) };
      const anchorText = `anchor commit ${read.fields.anchorCommit ?? "none"}`;
      queueDecision = {
        timestamp: Date.now(),
        loop: "goal",
        action: read.labelled ? "queue_record_fields" : "queue_record_fields_missing",
        detail: read.labelled
          ? `${queueEntry.recordId}: branch ${read.fields.branch ?? "none"}, pull request ${read.fields.pullRequest ?? "none"}${read.fields.pullRequestUrl === undefined ? "" : ` (${read.fields.pullRequestUrl})`}, ${anchorText}`
          : `${queueEntry.recordId}: ${record === undefined ? "record not in the store" : "no Plan document label naming this plan with a Branch or Pull request label"}, ${anchorText}`,
      };
      sess.state.decisions.push(queueDecision);
    }
    const added = await addGoalEntry({
      kind,
      title,
      objective,
      parentId,
      root,
      maxRounds,
      planPath,
      unprompted,
      awaitingYes,
      dropTaskId: sourceTask?.id,
      coordinatorPersona,
      architectPersona,
      queueFields,
    });
    if (!added.ok && queueDecision !== undefined) dropDecision(queueDecision);
    if (!added.ok && added.failed !== undefined) {
      return { result: `Not added: the store write failed with ${added.failed}; the plan entry was taken back out of the tree and no record went to the coordinator persona. A repeat of this call is safe.` };
    }
    if (!added.ok) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      // An unprompted plan add is refused where the coordinator persona cannot
      // be told of it, which a prompted add never needs, so that refusal
      // turned on the turn's standing and a re-prompt is owed.
      if (unprompted) noteStandingRefusal();
      return { deny: added.deny };
    }
    const newNode = added.node;
    // An add that landed paused for the operator's yes was held for
    // standing, so a re-prompt is owed as at a deny.
    if (awaitingYes) noteStandingRefusal();
    {
      const nextActive = sess.state.activeGoalId
        ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
        : null;
      const told = !unprompted ? ""
        : awaitingYes ? ` It waits paused for the operator's yes, and a [PROPOSAL] record naming ${newNode.id} went to the coordinator persona.`
        : ` A [STARTED] record naming ${newNode.id} went to the coordinator persona.`;
      const fromTask = sourceTask === undefined ? "" : ` The task ${sourceTask.id} it was made from left the list.`;
      const writeFailed = added.writeFailed === undefined ? "" : goalWriteFailedText(added.writeFailed, true);
      return {
        result: (nextActive
          ? `Added ${kind} "${headPoints(title, 50)}". Now active: ${nextActive.id} "${nextActive.title}".`
          : `Added ${kind} "${headPoints(title, 50)}". No active goal; planning or activation will occur at the next tick.`) + told + fromTask + writeFailed,
      };
    }
  }

  // Serve goal_edit (plan item 3: drop / pause / reprioritize a node in
  // response to an operator steer). Each branch logs a decision naming the
  // change, so the decision log plus the resulting tree diff is the proof
  // the operator's request actually changed something.
  if (e.tool === "mcp__personas__goal_edit") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const nodeId = String((e as any).nodeId || "").trim();
    const action = String((e as any).action || "").trim();
    const reason = String((e as any).reason || "").trim();
    if (!nodeId || !["drop", "pause", "repend", "reprioritize", "note"].includes(action)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: 'goal_edit requires a valid nodeId and action ("drop" | "pause" | "repend" | "reprioritize" | "note").' };
    }
    // pullRequest names what a pause waits on, so any other action carrying
    // it is refused with the tree as it stood. On those actions an empty or
    // blank string counts as no argument; a pause still refuses it as off
    // both link forms.
    const givenPullRequest = (e as any).pullRequest;
    const blankPullRequest = typeof givenPullRequest === "string" && givenPullRequest.trim() === "";
    if (givenPullRequest !== undefined && givenPullRequest !== null && !blankPullRequest && action !== "pause") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `pullRequest is taken by pause alone, and ${action} was not applied.` };
    }
    // check and commit name the check a pause waits on, under the same rule:
    // on any other action either one is refused, and an empty or blank
    // string there counts as no argument.
    const givenCheck = (e as any).check;
    const givenCommit = (e as any).commit;
    const argumentGiven = (x: unknown): boolean => x !== undefined && x !== null && !(action !== "pause" && typeof x === "string" && x.trim() === "");
    if (action !== "pause" && (argumentGiven(givenCheck) || argumentGiven(givenCommit))) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `The ${action} was refused: check and commit are given together, and only on a pause.` };
    }
    // waitFor and waitId name the plan, goal entry or ask a pause waits on,
    // under the same rule.
    const givenWaitFor = (e as any).waitFor;
    const givenWaitId = (e as any).waitId;
    if (action !== "pause" && (argumentGiven(givenWaitFor) || argumentGiven(givenWaitId))) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `The ${action} was refused: waitFor and waitId are given together, and only on a pause.` };
    }
    // outcomes names what else ends a pause on a pull request, under the same
    // rule.
    const givenOutcomes = (e as any).outcomes;
    if (action !== "pause" && argumentGiven(givenOutcomes)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `The ${action} was refused: outcomes is given with pullRequest, and only on a pause.` };
    }
    const node = sess.state.goals.find((g) => g.id === nodeId);
    if (!node) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `nodeId "${nodeId}" not found in goal tree.${rolledEntryText(sess.state)}` };
    }
    if (node.parentId === null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "Cannot edit the root; goal_create with replace: true replaces the whole tree instead." };
    }
    const now = Date.now();
    // The pause's sentence about the ask its reason names, empty for every
    // other action and for a reason that names none.
    let askNote = "";
    // The note action's sentence saying whether a note was set or removed,
    // empty for every other action.
    let ownerNoteResult = "";

    if (action === "drop") {
      // Item 8.1's own bullet in one line: a blocked node (e.g. a stale duplicate the planner
      // left behind) could not be retired at all before this - drop refused it alongside every
      // other status, and nothing else marks a blocked node done or dropped. Allowed here, same
      // as pending/paused, with the reason always recorded (never optional for this status, so
      // the tree can say why a blocked node was let go rather than just that it was).
      //
      // A plan's open closing leaf is the plan's one reachable entry while
      // its document reads short of Complete, so it is never dropped on
      // its own, whatever its status or whose turn this is; dropping the
      // plan takes it. This refusal comes first, ahead of the status and
      // awaiting-yes refusals, so the leaf's usual state, active, gets this
      // answer rather than the generic one, and it names the plan to drop.
      const dropParent = sess.state.goals.find((g) => g.id === node.parentId);
      if (dropParent && dropParent.kind === "plan" && openClosingLeafOf(dropParent) === node) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `${CLOSING_LEAF_DROP_REFUSED_TEXT} Its id is ${dropParent.id}.` };
      }
      if (node.status !== "pending" && node.status !== "paused" && node.status !== "blocked") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot drop ${nodeId}: status is "${node.status}" (only pending, paused, or blocked nodes can be dropped).` };
      }
      if (node.awaitingYes && !turnIsOperatorsOrCoordinators()) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: AWAITING_YES_DROP_REFUSED_TEXT };
      }
      // A plan entry is dropped only in a turn that could add a plan, the
      // turns goal_add's own gate admits at the level the store holds, so no
      // turn drops an entry it could not put back. The refusal turns on the
      // turn's standing, so it is counted as the awaiting-yes one above is.
      if (node.kind === "plan" && !turnMayStartEffort("goal_add_plan", sess.state.autonomy)) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: PLAN_DROP_REFUSED_TEXT };
      }
      // A dropped plan's open closing leaf is abandoned with it, and the
      // active slot leaves it where it named it, so no open leaf stays
      // under a dropped plan. No other child is touched.
      const droppedLeaf = node.kind === "plan" ? openClosingLeafOf(node) : undefined;
      node.status = "abandoned";
      node.blockedReason = reason || "dropped by operator";
      // A dropped entry no longer waits for the operator's yes.
      node.awaitingYes = undefined;
      node.updatedAt = now;
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "drop",
        detail: `${nodeId}: ${node.blockedReason}`,
      });
      if (droppedLeaf) {
        droppedLeaf.status = "abandoned";
        droppedLeaf.blockedReason = `dropped with ${nodeId}`;
        droppedLeaf.updatedAt = now;
        if (sess.state.activeGoalId === droppedLeaf.id) sess.state.activeGoalId = null;
      }
    } else if (action === "pause") {
      if (node.status !== "active" && node.status !== "pending") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot pause ${nodeId}: status is "${node.status}" (only an active or pending node can be paused).` };
      }
      // A pause waits on a party outside the session, so it names that
      // party or is refused with the tree as it stood.
      const given = (e as any).releasedBy;
      const releaser = typeof given === "string" ? releaserOf(given.trim()) : null;
      if (releaser === null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: PAUSE_RELEASER_REFUSED_TEXT };
      }
      // The link rule ties the pause to the one open ask its reason names,
      // and refuses nothing. A reason whose single id is a closed ask on
      // this ledger is named in the result as tied to no ask. Each id
      // echoed holds only the characters of the id form, and a status is
      // one of the ledger's fixed words.
      const link = askLinkOf(sess.state, reason);
      // The pull request link the pause waits on, held to the queue record's
      // link forms before it is stored, since the idle tick hands the stored
      // value to a spawned gh or az call. A refusal never echoes the value. A pause
      // waits on one thing, so a reason the link rule ties to an ask refuses
      // the argument.
      let pullLink: string | null = null;
      if (givenPullRequest !== undefined && givenPullRequest !== null) {
        const candidate = typeof givenPullRequest === "string" ? givenPullRequest.trim() : "";
        if (!isPullRequestLink(candidate)) {
          setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
          return { deny: `pullRequest must be a pull request link of the form ${PULL_REQUEST_LINK_FORMS_TEXT}; the pause was not made.` };
        }
        if (link !== null) {
          setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
          return { deny: `The reason names open ask ${link}, and a pause waits on one thing, so pullRequest is refused and the pause was not made. Pause on the ask or on the pull request.` };
        }
        pullLink = candidate;
      }
      // The check and commit the pause waits on for a verdict, or the plan,
      // goal entry or ask, through the steps waitStartOf or thingWaitStartOf
      // in hooks/proven-record.ts states, and then the wait file the manager
      // ends the wait by. Each refusal pauses nothing. The
      // steps await file reads, so the session must still hold the persona,
      // the same state and the entry as a pausable one after them, before
      // the wait file is written and again before the pause. A wait file
      // left by a pause that is then refused, or whose save does not land,
      // is ended by the manager at its limit.
      let recordLink: RecordWaitLink | null = null;
      const refused = (why: string): { deny: string } => {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `The pause was refused: ${why}; the entry was not paused.` };
      };
      const stateAtStart = sess.state;
      const stillPausable = (): { deny: string } | null => {
        if (!sess.isOwner) return refused(`persona '${sess.persona}' is held by a live session`);
        if (sess.state !== stateAtStart || !stateAtStart.goals.includes(node) || (node.status !== "active" && node.status !== "pending")) {
          return refused(`${nodeId} changed while the pause read the record`);
        }
        return null;
      };
      const homeOf = async (): Promise<string | undefined> => {
        try {
          return await host().getHome();
        } catch {
          return undefined;
        }
      };
      // outcomes is taken only as the list of the one word ready and only
      // beside pullRequest. The blocks below refuse pullRequest, and outcomes
      // with it, beside a check, a plan, a goal entry or an ask.
      const namesReady = argumentGiven(givenOutcomes);
      if (namesReady && !isPullRequestWaitOutcomes(givenOutcomes)) return refused('outcomes takes only the list ["ready"]');
      if (namesReady && pullLink === null) return refused("outcomes is taken only beside pullRequest");
      // The plan, goal entry or ask the pause waits on: its two pair steps
      // run before the check's block, so a pause carrying both pairs writes
      // nothing; then the steps thingWaitStartOf in hooks/proven-record.ts
      // states, and the wait file, under the same holds as the check's.
      if (argumentGiven(givenWaitFor) || argumentGiven(givenWaitId)) {
        if (!argumentGiven(givenWaitFor) || !argumentGiven(givenWaitId)) return refused("waitFor and waitId are given together, and only on a pause");
        if (argumentGiven(givenCheck) || argumentGiven(givenCommit) || pullLink !== null || link !== null) return refused("an entry waits on one thing");
        const home = await homeOf();
        const files = host();
        const start = await thingWaitStartOf({
          home, now, sha256: nudgeSha256Hex, exists: fsExists, read: fsRead,
          list: (path) => files.listDir(path), stat: (path) => files.statFile(path),
        }, givenWaitFor, givenWaitId, sess.persona);
        if (!start.ok) return refused(start.reason);
        const wait = waitIdOf(sess.persona, node.id, now);
        if (wait === null) return refused("this entry cannot wait on the record: its wait id is off the form");
        const beforeWrite = stillPausable();
        if (beforeWrite !== null) return beforeWrite;
        try {
          await fsWrite(`${start.dir}/waits/${wait}.json`, waitText({
            wait, type: start.type, id: start.id, commit: "", after: 0, limitSeconds: THING_WAIT_LIMIT_SECONDS, by: sess.persona, at: new Date(now).toISOString(),
          }));
        } catch (err) {
          return refused(`the wait was not written: ${headPoints(oneLine(safeErrorText(err)), 100)}`);
        }
        const afterWrite = stillPausable();
        if (afterWrite !== null) return afterWrite;
        recordLink = { type: start.type, id: start.id, commit: "", after: 0, wait };
      } else if (argumentGiven(givenCheck) || argumentGiven(givenCommit)) {
        if (!argumentGiven(givenCheck) || !argumentGiven(givenCommit)) return refused("check and commit are given together, and only on a pause");
        if (pullLink !== null || link !== null) return refused("an entry waits on one thing: a check, a pull request or an ask");
        const home = await homeOf();
        const files = host();
        const start = await waitStartOf({
          home, now, sha256: nudgeSha256Hex, exists: fsExists, read: fsRead,
          list: (path) => files.listDir(path), stat: (path) => files.statFile(path),
        }, givenCheck, givenCommit);
        if (!start.ok) return refused(start.reason);
        const wait = waitIdOf(sess.persona, node.id, now);
        if (wait === null) return refused("this entry cannot wait on the record: its wait id is off the form");
        const beforeWrite = stillPausable();
        if (beforeWrite !== null) return beforeWrite;
        const commit = givenCommit as string;
        try {
          await fsWrite(`${start.dir}/waits/${wait}.json`, waitText({
            wait, type: "check", id: start.id, commit, after: start.after, limitSeconds: WAIT_LIMIT_SECONDS, by: sess.persona, at: new Date(now).toISOString(),
          }));
        } catch (err) {
          return refused(`the wait was not written: ${headPoints(oneLine(safeErrorText(err)), 100)}`);
        }
        const afterWrite = stillPausable();
        if (afterWrite !== null) return afterWrite;
        recordLink = { id: start.id, commit, after: start.after, wait };
      } else if (namesReady && pullLink !== null) {
        // Only the manager reads ready, through the wait file the idle tick
        // writes, so the pause needs a running manager that can, and a link
        // and a wait id that file can carry.
        const able = await managerCan({ home: await homeOf(), now, read: fsRead }, "pull-request-outcomes");
        if (!able.ok) return refused(able.reason);
        if (pullRequestIdOf(pullLink) === null || waitIdOf(sess.persona, node.id, now) === null) {
          return refused("this entry cannot wait on ready: the pull request's record id or the wait id is off the form");
        }
        const beforePause = stillPausable();
        if (beforePause !== null) return beforePause;
      }
      pauseGoalNode(sess.state, node, reason || "paused by operator", now, releaser, link, pullLink, recordLink, namesReady ? ["ready"] : null);
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "paused_by_operator",
        detail: `${nodeId}: ${node.blockedReason}`,
      });
      const named = askIdsIn(reason);
      const closedNamed = link === null && named.length === 1 ? sess.state.asks.find((a) => a.id === named[0] && a.status !== "open") : undefined;
      askNote = link !== null
        ? ` The pause is tied to ask ${link}, whose answered close returns ${nodeId} to pending.`
        : closedNamed
          ? ` Ask ${closedNamed.id} closed as ${closedNamed.status}, so the pause is tied to no ask.`
          : "";
      if (pullLink !== null) {
        askNote += ` The pause waits on pull request ${pullLink}: the plugin returns ${nodeId} to pending when it reads ${namesReady ? "ready, merged or closed" : "merged or closed"}, or 24 hours after this pause, ${namesReady ? "ready being read only while the manager runs, " : ""}the return waiting while the operator's [PAUSE] line or the turn budget holds it.`;
      }
      if (recordLink?.type !== undefined) {
        askNote += ` The pause waits on ${recordLink.type} ${recordLink.id}: the plugin returns ${nodeId} to pending when the verdict record holds its end or the wait's end, when the manager has stopped, or 169 hours after this pause, the return waiting while the operator's [PAUSE] line or the turn budget holds it.`;
      } else if (recordLink !== null) {
        askNote += ` The pause waits on check ${recordLink.id} at commit ${recordLink.commit.slice(0, 12)}: the plugin returns ${nodeId} to pending when the verdict record holds its verdict or the wait's end, when the manager has stopped, or 25 hours after this pause, the return waiting while the operator's [PAUSE] line or the turn budget holds it.`;
      }
    } else if (action === "repend") {
      // repend returns a paused entry to pending where it stands: it keeps
      // its sortKey, plan document, branch and pull request, starts nothing
      // and changes no other node, so the controller's walk starts it in
      // queue order. A blocked entry is not paused, so a round budget's
      // block is never released here.
      if (node.status !== "paused") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: REPEND_NOT_PAUSED_REFUSED_TEXT };
      }
      // Past that, two refusals lift no hold a resume of the same entry in
      // this turn could not lift, on the predicates goal_resume reads: the
      // turn budget's block on the root, and an entry awaiting the
      // operator's yes at or above the node in a turn that may not resume
      // it. A blocked entry goal_resume releases, one at its round budget,
      // is refused above as not paused.
      const budgetBlockedRoot = rootBudgetBlocked(sess.state) ? sess.state.goals.find((g) => g.parentId === null) : undefined;
      if (budgetBlockedRoot) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `${REPEND_TURN_BUDGET_REFUSED_TEXT} Its id is ${budgetBlockedRoot.id}.` };
      }
      const awaitingAbove = awaitingEntryAtOrAbove(sess.state, node);
      if (awaitingAbove && !turnMayStartEffort("goal_resume_awaiting")) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: AWAITING_YES_REPEND_REFUSED_TEXT };
      }
      // returnPausedToPending makes the change the ask release also makes.
      // pausedAt and releasedBy stay, read only from a paused node. An
      // awaiting entry above the node keeps its flag and stays paused, so
      // the node below it is pending and still out of the walk's reach. A
      // repend by hand ends any wait on an ask, a pull request or a check, so
      // the node's links go.
      const admittedBy = awaitingAdmittedByText(awaitingAbove, currentTurnEntry(), currentTurnOriginKind(), architectPersona);
      returnPausedToPending(sess.state, node, now, (pausedReason, leadLifted) => ({
        action: "repend",
        detail: `${nodeId}: returned to pending (paused: ${pausedReason}${leadLifted ? "; blocked lead cleared" : ""}${admittedBy})`,
      }), "goal_edit repend");
      delete node.waitsOnAsk;
      delete node.waitsOnPullRequest;
      delete node.waitsOnOutcomes;
      delete node.waitsOnRecord;
    } else if (action === "note") {
      // note sets the entry's one owner note, a fact about the entry that
      // changed after its text was written, or removes it where the reason
      // is empty after the fold. A settled entry takes no note, and the
      // refusal leaves the store as it stood. A note set while the entry was
      // open stays on it once the entry completes or is dropped, and
      // ownerNoteLine prints none for a settled entry, so no note relabels
      // finished or dropped work. Nothing but the note and updatedAt
      // changes: no status, order, title, objective or notes.
      if (node.status === "complete" || node.status === "abandoned") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot note ${nodeId}: status is "${node.status}" (a complete or abandoned node takes no note).` };
      }
      const noteText = headPoints(oneLine(reason).trim(), OWNER_NOTE_MAX);
      if (noteText === "") delete node.ownerNote;
      else node.ownerNote = noteText;
      node.updatedAt = now;
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: noteText === "" ? "owner_note_removed" : "owner_note_set",
        detail: noteText === "" ? `${nodeId}: note removed` : `${nodeId}: ${noteText}`,
      });
      ownerNoteResult = noteText === "" ? ` The note on ${nodeId} is removed.` : ` The note on ${nodeId} is set.`;
    } else {
      // reprioritize: move nodeId to activate before its pending siblings.
      if (node.status !== "pending") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot reprioritize ${nodeId}: status is "${node.status}" (only a pending node can be reprioritized).` };
      }
      const siblings = sess.state.goals.filter((g) => g.parentId === node.parentId && g.id !== nodeId);
      const earliestKey = siblings.length > 0
        ? Math.min(...siblings.map((g) => g.sortKey ?? g.createdAt))
        : node.sortKey ?? node.createdAt;
      node.sortKey = earliestKey - 1;
      node.updatedAt = now;
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "reprioritized",
        detail: `${nodeId}: moved to front of ${node.parentId ?? "root"}'s pending siblings${reason ? ` (${reason})` : ""}`,
      });
    }

    // A repended node under a paused entry is out of the walk's reach, which
    // admits a node only while every entry between it and the root is
    // pending, so the result names the nearest paused one. The root is
    // exempt from that rule, so it is never named.
    const pausedAbove = action === "repend" ? nearestEntryAbove(sess.state, node, (above) => above.status === "paused") : undefined;
    const heldNote = pausedAbove
      ? ` ${nodeId} is pending, under paused ${pausedAbove.id}, which holds it out of the walk until that entry is resumed or repended.`
      : "";
    const written = await persistAnswering(ctx, "goal_edit", nodeId);
    if (written !== false) {
      return { result: `${action} applied to ${nodeId}. Now: [${node.status}] "${node.title}".${heldNote}${askNote}${ownerNoteResult}${written === true ? "" : goalWriteFailedText(written.failed, false)}` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve goal_longterm: add or drop one entry of the long-term goal list.
  // The list sits beside the tree, so nothing here reads or writes goals or
  // activeGoalId. Each change logs a decision, and a drop's decision
  // carries its reason.
  if (e.tool === "mcp__personas__goal_longterm") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    // Both actions change what the persona works towards, so the
    // turn-origin gate runs before any argument is read.
    if (!turnMayStartEffort("goal_longterm")) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      noteStandingRefusal();
      return { deny: EFFORT_REFUSED_TEXT };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const action = String((e as any).action || "").trim();
    if (action !== "add" && action !== "drop") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: 'goal_longterm requires action "add" or "drop".' };
    }
    const list = sess.state.longTermGoals;
    const now = Date.now();
    let resultText: string;
    let changedId: string;

    if (action === "add") {
      const title = String((e as any).title || "").trim();
      const objective = String((e as any).objective || "").trim();
      if (!title || !objective) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "goal_longterm add requires non-empty 'title' and 'objective'." };
      }
      if (list.length >= LONG_TERM_GOAL_CAP) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return {
          deny:
            `goal_longterm add refused: ${list.length} long-term goals are held and the cap is ${LONG_TERM_GOAL_CAP}. ` +
            `Drop one with goal_longterm drop first.`,
        };
      }
      // The node id form with its own prefix, so a long-term id never reads
      // as a root, plan or task id. The title and objective are cut to the
      // lengths the planner cuts a plan's to, since the list is shown in a
      // prompt as plans are.
      const entry: LongTermGoal = {
        id: `lt-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title: headPoints(title, 80),
        objective: headPoints(objective, 500),
        createdAt: now,
      };
      list.push(entry);
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "longterm_added",
        detail: `${entry.id} "${headPoints(entry.title, 50)}"`,
      });
      resultText = `Long-term goal added: ${entry.id} "${entry.title}".`;
      changedId = entry.id;
    } else {
      const id = String((e as any).id || "").trim();
      const reason = String((e as any).reason || "").trim();
      const index = id ? list.findIndex((g) => g.id === id) : -1;
      if (index === -1) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        const held = list.length > 0 ? list.map((g) => g.id).join(", ") : "none";
        return {
          deny:
            `goal_longterm drop needs the id of a held long-term goal, and ` +
            `${id ? `"${headPoints(id, 50)}" is not one` : "no id was given"}. Held: ${held}.`,
        };
      }
      if (!reason) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "goal_longterm drop requires a non-empty 'reason', which is recorded." };
      }
      const [dropped] = list.splice(index, 1);
      sess.state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "longterm_dropped",
        detail: `${dropped.id} "${headPoints(String(dropped.title ?? ""), 50)}": ${headPoints(reason, 80)}`,
      });
      resultText = `Long-term goal dropped: ${dropped.id} "${String(dropped.title ?? "")}".`;
      changedId = dropped.id;
    }

    const written = await persistAnswering(ctx, "goal_longterm", changedId);
    if (written !== false) {
      return { result: written === true ? resultText : resultText + goalWriteFailedText(written.failed, action === "add") };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve goal_autonomy: set the persona's autonomy level. The level is the
  // operator's alone, so the turn gate runs before the owner check and
  // before the argument is read. A write that is not saved puts the old
  // level and the decision log back, so what the session holds matches the
  // store.
  if (e.tool === "mcp__personas__goal_autonomy") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!turnIsOperators()) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      noteStandingRefusal();
      return { deny: AUTONOMY_REFUSED_TEXT };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const rawLevel = (e as any).level;
    const level = typeof rawLevel === "string" ? rawLevel.trim() : "";
    if (!isAutonomyLevel(level)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `goal_autonomy requires level to be one of ${AUTONOMY_LEVELS.map((l) => `"${l}"`).join(", ")}.` };
    }
    const previous = sess.state.autonomy;
    sess.state.autonomy = level;
    const decision: AgentState["decisions"][number] = {
      timestamp: Date.now(),
      loop: "goal",
      action: "autonomy_set",
      detail: `${previous} -> ${level}`,
    };
    sess.state.decisions.push(decision);
    // A thrown write rolls the level back too, so the answer says it did not
    // change and a repeat is safe.
    const written = await persistAnswering(ctx, "goal_autonomy", `autonomy ${previous} -> ${level}`, () => {
      sess.state.autonomy = previous;
      dropDecision(decision);
    });
    if (written === true) {
      return { result: `Autonomy level set: ${level} (was ${previous}).` };
    }
    if (written !== false) {
      return { result: `Autonomy level not changed: the store write failed with ${written.failed}; it stays ${previous}. A repeat of this call is safe.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve goal_done (R3: use completeLeaf + activateNext). With no nodeId it
  // completes the active leaf. With a nodeId it completes that entry by
  // name, where the entry is not the root, is not already complete or
  // abandoned, and has no child still open. An entry that was not the
  // active one when the call arrived earns no round or score credit and
  // leaves any other active entry active.
  if (e.tool === "mcp__personas__goal_done") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const note = String((e as any).note || "").trim();
    const byNameId = String((e as any).nodeId || "").trim();
    const active = sess.state.activeGoalId
      ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
      : null;
    // A plan's closing leaf completes with its plan once the document reads
    // Complete. While the document reads a Status: value short of that,
    // goal_done on the leaf completes nothing and answers with the same
    // finish-the-document sentence the walk up gives, so the leaf stays
    // the entry the controller nudges on. A document that does not read or
    // has no Status: line holds nothing here, as it holds nothing in the
    // walk up. Past the document, the plan's pass hold refuses the leaf the
    // same way: provenHold reads it, and while it stands the leaf answers
    // with holdRefusalText. The walk up reads the hold again and logs a
    // skipped read, so this read logs none. Both branches below ask this
    // before they change anything. Each read of the hold comes after
    // declareExam, since a queued plan can close before any turn end has
    // given it its exam.
    const holdRefusalText = (hold: string): string =>
      `Not complete: this plan ${hold}. Call done_claim with that check and your pushed commit, pause this entry with goal_edit giving check and commit, and close it after the pass, or for an exam after an inconclusive result.`;
    const closingLeafRefusal = async (node: GoalNode): Promise<string | null> => {
      const plan = node.parentId ? sess.state.goals.find((g) => g.id === node.parentId) : undefined;
      if (!plan || !plan.planPath || openClosingLeafOf(plan) !== node) return null;
      const { reading, planDir } = await readPlanDocument(plan.planPath);
      if (reading.kind === "read" && reading.status !== null && !reading.complete) {
        return `Not complete: "${node.title}" closes itself once the plan document reads Complete.${planLeftOpenText(plan, planStatusText(reading.status))}`;
      }
      await declareExam(plan, reading, planDir);
      const held = await provenHold(plan, false);
      return held.hold !== null ? holdRefusalText(held.hold) : null;
    };
    // goal_done on a plan holder completes the whole plan, so it is refused
    // while the plan's pass hold stands. The walk up starts above the
    // holder, so this read is the one that logs a skipped read, and the one
    // the completed holder is marked from. The document is read here for the
    // exam alone, so only for an entry that holds an anchor commit.
    let holderReading: ProvenHoldReading | undefined;
    const planHolderRefusal = async (node: GoalNode): Promise<string | null> => {
      if (!node.planPath) return null;
      if (node.anchorCommit !== undefined) {
        const { reading, planDir } = await readPlanDocument(node.planPath);
        await declareExam(node, reading, planDir);
      }
      const held = await provenHold(node, true);
      holderReading = held;
      return held.hold !== null ? holdRefusalText(held.hold) : null;
    };
    let target: GoalNode;
    if (byNameId) {
      const named = sess.state.goals.find((g) => g.id === byNameId);
      if (!named) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `nodeId "${headPoints(byNameId, 50)}" not found in goal tree.${rolledEntryText(sess.state)}` };
      }
      if (named.parentId === null) {
        // The root completes by name on one admission: every descendant
        // is complete or abandoned with at least one complete, in a turn
        // the operator, the coordinator persona or the architect persona's
        // [QUEUE] record opened. That is the operator's word that a breakdown the planner
        // made is done, which isRootFinished cannot read on its own (a root
        // whose entries are all the planner's stays the planner's there).
        // The tool's note is the root_complete detail,
        // the same decision the controller's own completion writes, and
        // none of the leaf follow-on below runs.
        const refuseRoot = (deny: string): ToolCallResult => {
          setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
          return { deny };
        };
        const rootRefusal = (): string | null => {
          if (named.status === "complete" || named.status === "abandoned") {
            return `Cannot complete ${byNameId}: status is already "${named.status}".`;
          }
          const descendants = sess.state.goals.filter((g) => g.parentId !== null);
          const openDescendant = descendants.find((g) => g.status !== "complete" && g.status !== "abandoned");
          if (openDescendant) {
            return `Cannot complete ${byNameId}: it is the root, status "${named.status}", and its descendant ${openDescendant.id} is "${openDescendant.status}". The root completes by name only once every entry under it is complete or abandoned; complete or drop ${openDescendant.id} first.`;
          }
          if (!descendants.some((g) => g.status === "complete")) {
            return `Cannot complete ${byNameId}: it is the root, status "${named.status}", and no entry under it is complete. A root with nothing done under it is not finished; drop it with goal_create replace: true or add the work.`;
          }
          if (!turnMayStartEffort("goal_done_root")) {
            noteStandingRefusal();
            return `Cannot complete ${byNameId}: it is the root, and the root closes only in a turn the operator, the coordinator persona or the architect persona's [QUEUE] record opened. Retry in such a turn; this turn was not one.`;
          }
          // A root whose entries are all the planner's own and all done is the
          // state the planner is due in, so a planner call the last tick
          // started can still be out. The tick's
          // own finished-root path refuses under an in-flight call for the
          // same reason: a call that resolves after the root closed would add
          // plan nodes under a complete root. The planner also re-reads the
          // root after its call, so the two guards cover both orders.
          return planningInFlight()
            ? `Cannot complete ${byNameId} right now: a planner call is in flight for it. Retry in a few seconds.`
            : null;
        };
        const refusal = rootRefusal();
        if (refusal !== null) return refuseRoot(refusal);
        // A root's done statements are examined by the manager before the root
        // closes, by claimGoalExam in hooks/proven-record.ts. Where the record
        // holds no ruling yet, the root waits, blocked, on the claim, and the
        // controller tick completes it.
        let mark: VerdictMark | undefined;
        if (holdsForGoalDone(named)) {
          const { state } = sess;
          const statements = named.doneWhen ?? [];
          const waiting = named.doneClaim;
          let home: string | undefined;
          try {
            home = await host().getHome();
          } catch {
            home = undefined;
          }
          const files = host();
          const claimed = await claimGoalExam(
            { home, now: Date.now(), exists: fsExists, read: fsRead, write: fsWrite, list: (path) => files.listDir(path), sha256: nudgeSha256Hex },
            sess.persona, statements, (e as any).repo, (e as any).commit, waiting,
          );
          // The reads and writes above are awaits, so the admissions are asked
          // again of the root as it now stands.
          if (!sess.isOwner || sess.state !== state || !state.goals.includes(named) || named.doneWhen !== statements || named.doneClaim !== waiting) {
            return refuseRoot(`Cannot complete ${byNameId}: the goal or its owner changed during the call. Read goal_status and call again.`);
          }
          const moved = rootRefusal();
          if (moved !== null) return refuseRoot(moved);
          if (claimed.state === "refused") return refuseRoot(`Not complete: ${claimed.reason}.`);
          if (claimed.state === "waiting") {
            // A repeat on a commit whose request still waits keeps the claim
            // and its time, so the tick's 25 hours run from the first.
            const stands = named.doneClaim;
            if (claimed.asked || stands?.check !== claimed.claim.check || stands.commit !== claimed.claim.commit) named.doneClaim = claimed.claim;
            holdRootForGoalDone(named.id);
            const claimWritten = await persistAnswering(ctx, "goal_done", named.id);
            if (claimWritten === false) return refuseRoot(`persona '${sess.persona}' is held by a live session; this write was not saved.`);
            return { result: `Not complete yet: the manager examines the done statements of "${named.title}" at ${claimed.claim.commit} under check '${claimed.claim.check}'. The root closes by itself on a pass or an inconclusive result${named.blockedReason === TURN_BUDGET_REASON ? ", once goal_resume restarts its turn budget" : ""}. ${claimed.told ? "A turn tells you of a fail, so call nothing for it until then." : "No turn will tell you of a fail. Once the goal block no longer names the check, the wait has ended, and the verdict record holds any result."}${claimWritten === true ? "" : goalWriteFailedText(claimWritten.failed, false)}` };
          }
          if (claimed.state === "released") mark = claimed.mark;
          else {
            mark = { verdict: "unverified", verdictReason: claimed.reason };
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "goal",
              action: "root_unverified",
              detail: `Root ${named.id} completes with its done statements unexamined: ${claimed.reason}`,
            });
          }
        }
        readyRootToClose(named, mark);
        // The turn this call runs in is the goal's closing turn, which the
        // turn's own end cannot count on a complete root, so the total takes
        // it here, before the completion builds the record that states it.
        if (typeof named.turnsTotal === "number" && typeof named.turnBudget === "number") named.turnsTotal += 1;
        await completeRootByGoalDone(named, note);
        const rootWritten = await persistAnswering(ctx, "goal_done", named.id);
        if (rootWritten === false) {
          setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
          return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
        }
        return { result: `Complete: "${named.title}" (the root). Every entry under it was complete or abandoned; the goal tree is finished.${planVerdictSuffix(named)}${rootWritten === true ? "" : goalWriteFailedText(rootWritten.failed, false)}` };
      }
      if (named.status === "complete" || named.status === "abandoned") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot complete ${byNameId}: status is already "${named.status}".` };
      }
      const openChild = sess.state.goals.find(
        (g) => g.parentId === named.id && g.status !== "complete" && g.status !== "abandoned",
      );
      if (openChild) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `Cannot complete ${byNameId}: status is "${named.status}" and its child ${openChild.id} is "${openChild.status}". Complete or drop every child first.` };
      }
      // An entry awaiting the operator's yes, or a node under one, completes
      // by name only in a turn the operator, the coordinator persona or the
      // architect persona's [QUEUE] record started, since completing it would settle the
      // wait without that word.
      const awaitingAbove = awaitingEntryAtOrAbove(sess.state, named);
      if (awaitingAbove && !turnIsOperatorsOrCoordinators()) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: AWAITING_YES_DONE_REFUSED_TEXT };
      }
      // An allowed completion under an entry awaiting the operator's yes is
      // that word on the entry, as an allowed resume is: its flag goes, and
      // its awaiting reason with it, and it stays paused. A named entry
      // that is itself awaiting is settled by completeLeaf.
      const namedRefusal = (await closingLeafRefusal(named)) ?? (await planHolderRefusal(named));
      if (namedRefusal !== null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: namedRefusal };
      }
      if (awaitingAbove && awaitingAbove !== named) {
        awaitingAbove.awaitingYes = undefined;
        if (awaitingAbove.blockedReason === AWAITING_YES_REASON) awaitingAbove.blockedReason = undefined;
        awaitingAbove.updatedAt = Date.now();
      }
      target = named;
    } else {
      if (!active || active.status !== "active") {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "No active goal leaf to complete." };
      }
      const activeRefusal = (await closingLeafRefusal(active)) ?? (await planHolderRefusal(active));
      if (activeRefusal !== null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: activeRefusal };
      }
      target = active;
    }
    // Which entries were active is read before anything changes, so the
    // follow-on below keys on the tree as the call found it. The credit
    // goes to the target only where activeGoalId names it and its status
    // is active. Another entry is active where any node besides the target
    // has status active, whatever activeGoalId names, the same test
    // goal_add's no-active-leaf branch reads.
    const wasActive = active != null && active.status === "active" && active.id === target.id;
    const otherActive = sess.state.goals.find((g) => g.status === "active" && g.id !== target.id) ?? null;
    const completedId = target.id;
    const completedTitle = target.title;
    const statusBefore = new Map(sess.state.goals.map((g) => [g.id, g.status]));
    const leftOpen = new Map<string, { status: string | null; leaf: GoalNode }>();
    const closedIds = await completeLeafReturningClosed(completedId, note || "goal_done", leftOpen, holderReading);
    const verdicts = closedPlanVerdicts(sess.state, closedIds);
    for (const id of closedIds) goalDoneClosedThisTurn().set(id, nudgeCountWorkThisTurn());
    if (byNameId) {
      target.blockedReason = undefined;
      target.lead = null;
    }
    // E2: health run at completeLeaf site (goal_done).
    await runHealth(completedId);
    if (wasActive) {
      // M11: credit the round and score in goal_done, not turn.complete.
      // The score is recorded for every entry; the round is spent on a task
      // entry only, since a plan entry has no round budget.
      active.scores.push({ round: active.scores.length + 1, result: "on-goal" });
      if (!isPlanEntry(sess.state, active)) active.completedRounds += 1;
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "score",
        detail: `${completedId} Round ${active.scores.length}: on-goal (goal_done)`,
      });
    }
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "done",
      detail: `${completedId} "${headPoints(completedTitle, 50)}" marked complete${byNameId ? " by name" : ""}${note ? `: ${headPoints(note, 80)}` : ""}${verdicts}`,
    });
    queueMemoryCheck(expectedTurns, completedId, completedTitle, closedIds);
    // A completion by name can finish a blocked child, so the ancestors it
    // freed from "Child task blocked" are logged after its done line and
    // restored before any activation below, so activateNext reads them as
    // pending. The call with no nodeId completes the active leaf, which
    // is not a blocked child, and runs no such walk.
    if (byNameId) {
      clearChildBlockedAncestors(completedId);
    }
    // Each open ask on an entry this call completed is settled by its
    // opener, whichever branch completed it: a worker's stays open with its
    // hold lifted, and one the controller opened closes as stood. Those
    // entries are the target and any plan completeLeaf's walk took to
    // complete. An ask on any other entry stays open and keeps its hold.
    {
      const completedNow = sess.state.goals
        .filter((g) => g.status === "complete" && statusBefore.get(g.id) !== "complete")
        .map((g) => g.id);
      await closeAsksOnCompletedNodes(completedNow, "goal_done", Date.now());
    }

    // The completed entry was active: activate the next one, as the call
    // with no nodeId always does. Another entry is active: it stays so.
    // None is active: activate the next one unless an open blocking ask
    // holds the tree, the one hold goal_add's no-active-leaf branch honors.
    let nextId: string | null = null;
    let heldBy = "";
    if (wasActive) {
      nextId = activateNext(sess.state, completedId);
      activate(nextId, `${completedId} done`);
    } else if (!otherActive) {
      if (openBlockingAsks(sess.state).length > 0) {
        heldBy = "an operator ask is open";
      } else {
        nextId = activateNext(sess.state, completedId);
        activate(nextId, `${completedId} done by name`);
      }
    }
    // activeGoalId never names the entry this call completed. Where it still
    // does, it moves to the entry that is still active, or to null where
    // none is, the same pointer a store load's invariant repair would set.
    if (!wasActive && sess.state.activeGoalId === completedId) {
      sess.state.activeGoalId = otherActive ? otherActive.id : null;
    }

    // S9: goal_done sets pendingPeriodic; the tick runs the review.
    if (wasActive && sess.state.monitor.selfReview) {
      sess.state.monitor.selfReview.pendingPeriodic = true;
    }

    const doneIds = [...new Set([completedId, ...closedIds, ...(nextId ? [nextId] : [])])].join(", ");
    const written = await persistAnswering(ctx, "goal_done", doneIds);
    if (written !== false) {
      const writeFailed = written === true ? "" : goalWriteFailedText(written.failed, false);
      // F4: goal_done result names the health command, exit code, and first tail line.
      const health = sess.state.monitor.env.health;
      let healthText = "";
      if (health) {
        const firstLine = health.tail.split("\n")[0] || "no output";
        healthText = ` Health: ${health.command.join(" ")} exit ${health.exitCode} (${firstLine}).`;
      }
      // A plan the walk up left open is named with the status its document
      // read, or its pass hold, and the closing leaf added under it, in every result below,
      // and the no-pending sentence gives way to it, since an open plan is
      // pending work and holds the planner.
      const leftOpenText = [...leftOpen].map(([planId, { status, leaf }]) => {
        const plan = sess.state.goals.find((g) => g.id === planId);
        const opened = plan ? planLeftOpenText(plan, status) : "";
        return `${opened} Its closing entry ${leaf.id} "${leaf.title}" was added and is ${leaf.status}.`;
      }).join("");
      // R8: goal_done result names newly active leaf OR planning message.
      // Where this call completed the plan holder the turn started on and
      // the entry it activated sits under another plan holder, the result
      // also tells the worker to end the turn here, so the compaction
      // boundary the turn owes lands before the next plan's work. The
      // boundary step reads only the turn-start holder, so a plan this call
      // completed by name in a turn that started elsewhere gets no such
      // sentence. A task under the same plan becoming active keeps the
      // plain result.
      if (nextId) {
        const nextNode = sess.state.goals.find((g) => g.id === nextId)!;
        const completedHolder = planHolderOf(sess.state, target);
        const nextHolder = planHolderOf(sess.state, nextNode);
        const turnStartLeaf = turnLeafId() ? sess.state.goals.find((g) => g.id === turnLeafId()) : undefined;
        const turnStartHolder = turnStartLeaf ? planHolderOf(sess.state, turnStartLeaf) : undefined;
        const handsOver = completedHolder !== undefined && closedIds.includes(completedHolder.id)
          && turnStartHolder !== undefined && turnStartHolder.id === completedHolder.id
          && nextHolder !== undefined && nextHolder.id !== completedHolder.id;
        const handOverText = handsOver
          ? ` A plan is finished and another is next: report and end this turn now, with no WAITING: or BLOCKED: line. The next turn starts ${nextId}.`
          : "";
        return {
          result: `Complete: "${completedTitle}".${leftOpenText} Next active: ${nextId} "${nextNode.title}".${handOverText}${healthText}${writeFailed}`,
        };
      }
      if (otherActive && !wasActive) {
        return { result: `Complete: "${completedTitle}".${leftOpenText} ${otherActive.id} "${otherActive.title}" is still active.${healthText}${writeFailed}` };
      }
      if (heldBy) {
        return { result: `Complete: "${completedTitle}".${leftOpenText} Nothing was activated: ${heldBy}.${healthText}${writeFailed}` };
      }
      if (leftOpenText !== "") return { result: `Complete: "${completedTitle}".${leftOpenText}${healthText}${writeFailed}` };
      // Nothing started, so the result says why by the tree's shape. With
      // no pending entry, the result follows isPlanningDue, the controller's
      // own planning gate. Where the gate reads true the root is the
      // planner's, and the no-pending sentence says planning runs at the
      // next tick, with a count of the blocked entries after it where any
      // remain: the gate takes a blocked entry under an open planner's root
      // as no work, so the planner runs. Where it reads false and no entry
      // is paused or blocked, the no-pending sentence says the goal completes
      // at the next tick or waits for goal_done on its done statements only
      // where isRootFinished reads true; elsewhere, a task added under a
      // complete plan of a complete root among them, the result says only
      // that nothing is pending. Where it reads false and
      // one or more entries are paused or blocked, the root among them, a
      // paused entry, a blocked root or a seat's root holds the planner, and
      // the result counts each status in the sentence's place and points at
      // goal_status, which prints each with its reason.
      // With one or more pending, the walk could
      // not reach them: under a budget-blocked root activateNext returns null
      // whatever the tree holds, so the budget is named as the cause; else a
      // pending entry sits under a paused, blocked, abandoned or complete
      // ancestor, or over a child the round budget blocked, and the sentence
      // names no one cause but points at the [GOAL QUEUE] block, which lists
      // them. A count carries no node title, so it needs no bracket guard.
      const pendingCount = openGoals(sess.state).filter((g) => g.status === "pending").length;
      if (pendingCount === 0) {
        const heldCounts = (["paused", "blocked"] as const)
          .map((status) => ({ status, count: sess.state.goals.filter((g) => g.status === status).length }))
          .filter((held) => held.count > 0);
        const heldTotal = heldCounts.reduce((sum, held) => sum + held.count, 0);
        const heldText = heldCounts.length === 0
          ? ""
          : `${heldCounts.map((held) => `${held.count} ${held.status}`).join(" and ")} ${heldTotal === 1 ? "entry remains" : "entries remain"}; goal_status lists each with its reason.`;
        if (isPlanningDue(sess.state)) {
          return { result: `Complete: "${completedTitle}". No pending goals; planning runs at the next tick.${heldText === "" ? "" : ` ${heldText}`}${healthText}${writeFailed}` };
        }
        if (heldText === "") {
          if (!isRootFinished(sess.state)) return { result: `Complete: "${completedTitle}". No pending goals.${healthText}${writeFailed}` };
          return { result: `Complete: "${completedTitle}". No pending goals; this goal completes at the next tick, or waits for goal_done where it carries done statements.${healthText}${writeFailed}` };
        }
        return { result: `Complete: "${completedTitle}". Nothing started by itself: ${heldText}${healthText}${writeFailed}` };
      }
      const one = pendingCount === 1;
      if (rootBudgetBlocked(sess.state)) {
        return { result: `Complete: "${completedTitle}". Nothing started by itself: the root's turn budget holds ${pendingCount} pending ${one ? "entry" : "entries"} until goal_resume naming the root restarts it.${healthText}${writeFailed}` };
      }
      const them = one ? "it" : "them";
      return { result: `Complete: "${completedTitle}". Nothing started by itself: ${pendingCount} pending ${one ? "entry sits" : "entries sit"} where the controller's walk cannot reach ${them}; the [GOAL QUEUE] block names ${them}.${healthText}${writeFailed}` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve ask_open: the owner files one question to the operator through
  // openWorkerAsk, the path a closing text's ASK: line takes, so the call
  // meets the line's guards and shares its per-turn cap. The ask rises
  // from the entry the turn started on, read as turn.complete reads it
  // for a line. The stored question joins the recommendation as a line
  // does, `<question> Recommend: <recommend>`, with a question mark
  // closing the question where the worker wrote none, since
  // askRecommendOf reads the recommendation from after "?" and
  // "Recommend:". A report ask, filed with awaitsReport, waits on an event
  // only the operator can report: its stored question is the question with
  // its closing question mark and no "Recommend:" tail, its recommend is
  // empty, and it owes no brief. One carrying a recommend or set blocking
  // is refused before the open, and an ask without the mark still needs a
  // recommend. The entry stores the title the call gives, and a call
  // with no title or one past ASK_TITLE_MAX is refused before the open,
  // logging no decision. A guard's refusal writes no entry and no commons
  // record, logs the decision the line route logs for its guard, and names
  // the guard.
  // A subagent's call is refused, as turn.complete refuses a subagent's
  // closing text, since only the main loop files an ask. The save goes
  // through persistAnswering, so a save that yields or throws takes the
  // entry back off the ledger, marks its commons record withdrawn where
  // the commons store takes that write, and denies: the yield's deny says
  // the persona is held, and the throw's names the error from the one
  // goal_write_failed decision the helper logs. A record the commons store
  // refuses to withdraw stays open until the owner's next start expires
  // it, and the throw's deny says so.
  if ((e as any).tool === "mcp__personas__ask_open") {
    if (inSubagent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_open: refused, only the main loop files an ask; a subagent's call files nothing.` };
    }
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // The title is one line: each line break folds to one space, as
    // openWorkerAsk folds the question, and the ends are trimmed. Spaces
    // inside are kept as written, and the limit is counted in code points
    // after the fold.
    const askTitle = String((e as any).title || "").split(ASK_MARKER_LINE_BREAK).join(" ").trim();
    const askQuestion = String((e as any).question || "").trim();
    const askRecommend = String((e as any).recommend || "").trim();
    const askBlocking = (e as any).blocking === true;
    const askAwaitsReport = (e as any).awaitsReport === true;
    if (askTitle === "" || askQuestion === "" || (askRecommend === "" && !askAwaitsReport)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      if (askAwaitsReport) return { deny: `ask_open: title and question must each be given and non-empty.` };
      return { deny: `ask_open: title, question and recommend must each be given and non-empty; a wait on the operator's report of an event outside the fleet, with no choice of his to make, takes awaitsReport: true and no recommend.` };
    }
    // A report ask carries no recommendation and never blocks: a blocking
    // ask's timeout proceeds on its recommendation, and a report ask has
    // none to proceed on, so its hold is a pause tied to it.
    if (askAwaitsReport && askRecommend !== "") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_open: refused, an ask with awaitsReport carries no recommend, since it waits on the operator's report and offers no choice; leave recommend out, or file a decision without awaitsReport.` };
    }
    // A typed "? Recommend:" segment in a report ask's question would read
    // as a recommendation to every reader of the stored question, so the
    // question carries none.
    if (askAwaitsReport && carriesRecommendSegment(askQuestion)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_open: refused, the question of an ask with awaitsReport carries a "? Recommend:" segment, which reads as a recommendation; write the question alone, as what to report.` };
    }
    if (askAwaitsReport && askBlocking) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_open: refused, an ask with awaitsReport is never blocking; file it without blocking, then pause the entry with goal_edit, naming the returned ask id in the reason and the operator as releasedBy, which ties the pause to the ask.` };
    }
    const askTitlePoints = [...askTitle].length;
    if (askTitlePoints > ASK_TITLE_MAX) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_open: refused, the title runs ${askTitlePoints} characters, past the limit of ${ASK_TITLE_MAX}; write the title in a few words.` };
    }
    // Where no entry holds the turn, the id names the persona that asked.
    const nodeId = turnLeafId() || sess.state.activeGoalId || sess.persona;
    const askReaskSuppressMs = typeof cfg.askReaskSuppressMs === "number" ? (cfg.askReaskSuppressMs as number) : 10 * 60_000;
    const askClosedQuestion = askQuestion.endsWith("?") ? askQuestion : `${askQuestion}?`;
    const storedQuestion = askAwaitsReport ? askClosedQuestion : `${askClosedQuestion} Recommend: ${askRecommend}`;
    // The rollback below restores the owed list whole, so an owed brief the
    // push evicted from a full queue comes back with the open undone.
    const owedBeforeOpen = sess.state.askBriefOwed.slice();
    const opened = await openWorkerAsk("tool", sess, nodeId, askTitle, storedQuestion, askQuestion, askRecommend, askBlocking, askReaskSuppressMs, askAwaitsReport);
    if (typeof opened === "string") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      // A "cap" refusal names the bound this opening met: the higher bound
      // for a blocking ask or a report ask, and the open cap otherwise. A
      // report ask is never blocking, so its refusal names the bound without
      // calling it the blocking cap.
      const askHigherBound = askBlocking || askAwaitsReport;
      const openCapText = askBlocking ? `blocking open cap of ${ASKS_OPEN_BLOCKING_MAX}` : askAwaitsReport ? `open cap of ${ASKS_OPEN_BLOCKING_MAX} for report asks` : `open cap of ${ASKS_OPEN_MAX}`;
      if (opened === "turn-cap" || opened === "cap") {
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: "ask_cap_refused",
          detail: `${nodeId}: ask_open refused: past the ${opened === "turn-cap" ? `per-turn cap of ${ASK_TURN_MAX}` : openCapText}`,
        });
      }
      const refusedBy: Record<WorkerAskRefusal, string> = {
        "placeholder": "the question still carries an angle-bracket template placeholder; write the question itself, and put a command or type that needs angle brackets inside code marks, a single backtick on each side on one line, where brackets pass",
        "reask": `the same question closed on ${nodeId} recently; proceed on its answer`,
        "already-open": `the same question is already open on ${nodeId}`,
        "turn-cap": `this turn has already opened ${ASK_TURN_MAX} asks, the per-turn cap`,
        // Blocking asks can hold the ledger past the ordinary open cap, so the
        // refusal states the live count and closes down to below the bound
        // this opening met, rather than one ask.
        "cap": `${openAskEntries(sess.state).length} asks stand open, at or past the ${openCapText}; close asks with ask_close until fewer than ${askHigherBound ? ASKS_OPEN_BLOCKING_MAX : ASKS_OPEN_MAX} stand open`,
        "duplicate": "an entry with this id already stands on the ledger",
        "seed": "the question is the ledger's seed text",
      };
      return { deny: `ask_open: refused, ${refusedBy[opened]}.` };
    }
    const written = await persistAnswering(ctx, "ask_open", opened.id, () => {
      sess.state.asks = sess.state.asks.filter((a) => a !== opened);
      sess.state.askBriefOwed = owedBeforeOpen;
      sess.asksOpenedThisTurn -= 1;
    });
    if (written !== true) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      // True once no open record is left for a reader to answer into.
      let recordClosed = false;
      try {
        const store = commonsStore();
        const askRecord = await readAskRecord(store, sess.persona, opened.id);
        if (askRecord && askRecord.status === "open") {
          askRecord.status = "withdrawn";
          await store.set(askKey(sess.persona, opened.id), askRecord);
        }
        recordClosed = true;
      } catch { /* non-fatal: the owner start expires an open record no ledger entry names */ }
      if (written !== false) {
        if (!recordClosed) {
          return { deny: `ask_open: the store write failed with ${written.failed}; nothing was saved, and the ask's record could not be withdrawn and expires at the owner's next start. Ask again once the store takes a write.` };
        }
        return { deny: `ask_open: the store write failed with ${written.failed}; the ask was withdrawn and nothing was saved. Ask again once the store takes a write.` };
      }
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    return { result: JSON.stringify({ id: opened.id, blocking: opened.blocking, open: openAskEntries(sess.state).map((a) => a.id) }, null, 2) };
  }

  // Serve ask_close: the owner closes one open ledger entry by id, with the
  // outcome it names and the note as given, cut by closeAsk, and the
  // entry's commons record takes the same status where it is still open,
  // once the ledger is saved. Any open entry closes, whichever opener
  // opened it. A refusal writes nothing to the ledger and no commons
  // record. The record step is non-fatal: the ledger is the owner's
  // truth, and the owner start's reconcile gives an open record a closed
  // entry's status.
  if ((e as any).tool === "mcp__personas__ask_close") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const askId = String((e as any).id || "").trim();
    const outcome = String((e as any).outcome || "").trim();
    if (outcome !== "answered" && outcome !== "stood" && outcome !== "withdrawn") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_close: outcome must be "answered", "stood" or "withdrawn".` };
    }
    let entry = sess.state.asks.find((a) => a.id === askId);
    // A caller whose redactor hid the ask's id holds a placeholder for it, so
    // where the id as given names no ask, the vault's reading of it is tried,
    // and then the reading of that reading, since a placeholder read back
    // from a tool's output stands for the placeholder's own text. Two reads
    // at most. A reading can hold a real secret: it is compared here with the
    // ids on this persona's own ledger and goes nowhere else, into no store,
    // log, notice, answer or record. Everything below names the ask by its
    // own id, and the refusal names the id as given. The note and outcome are
    // never read through the vault.
    for (let reading = askId, reads = 0; !entry && reads < 2; reads++) {
      const deeper = vaultReading(reading);
      if (deeper === reading) break;
      reading = deeper;
      entry = sess.state.asks.find((a) => a.id === reading);
    }
    if (!entry) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_close: no ask on this persona's ledger has id "${headPoints(askId, 50)}".` };
    }
    if (entry.status !== "open") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `ask_close: ask ${entry.id} is not open; it closed as ${entry.status}.` };
    }
    const rawNote = (e as any).note;
    const noteText = typeof rawNote === "string" && rawNote.trim() !== "" ? rawNote.trim() : null;
    const closedAt = Date.now();
    // The values the close overwrites are read first, so a refused save
    // puts each one back.
    const priorEntry = { status: entry.status, closedAt: entry.closedAt, closedBy: entry.closedBy, answer: entry.answer };
    const askedNode = sess.state.goals.find((n) => n.id === entry.nodeId);
    const priorNode = askedNode
      ? { lastAskQuestion: askedNode.lastAskQuestion, lastAskClosedAt: askedNode.lastAskClosedAt, blockedReason: askedNode.blockedReason, updatedAt: askedNode.updatedAt }
      : null;
    // An answered close returns the paused nodes tied to the ask to pending
    // inside closeAsk, the owner's own close being one that may release;
    // their undos run on a refused save.
    const released: AskRelease[] = [];
    closeAsk(sess.state, entry.id, outcome, "ask_close", noteText, closedAt, true, released);
    // One item per paused node tied to the ask, taken at the close, before
    // anything awaits: an answered close reports each node the release met,
    // returned to pending or held with the hold's name, and any other close
    // reports each tied node still paused. The key is left out where no node
    // is tied, so its presence is a fact to act on.
    const releasedItems = outcome === "answered"
      ? released.map((met) => {
        switch (met.outcome) {
          case "pending": return { node: met.node.id, outcome: "pending" };
          case "held": return { node: met.node.id, outcome: "held", hold: met.hold };
          case "withheld": return { node: met.node.id, outcome: "paused" };
          default: {
            const unknown: never = met.outcome;
            throw new Error(`ask_close: unknown release outcome ${String(unknown)}`);
          }
        }
      })
      : askWaitersOf(sess.state, entry.id).map((node) => ({ node: node.id, outcome: "paused" }));
    // The closed question is remembered on its node, as the drain's close
    // remembers it, so the re-ask guard does not reopen it right away, and
    // the node is reactivated as the drain's and the reply's are.
    if (askedNode) {
      askedNode.lastAskQuestion = entry.question;
      askedNode.lastAskClosedAt = closedAt;
      reactivateAskedEntry(askedNode);
    }
    const closeDecision: AgentState["decisions"][number] = {
      timestamp: closedAt,
      loop: "monitor",
      action: "ask_closed",
      detail: `ask ${entry.id} closed by ask_close (outcome: ${outcome})`,
    };
    sess.state.decisions.push(closeDecision);
    const closeWriteOk = await persistOrRollBack(() => {
      for (const met of released) met.undo();
      entry.status = priorEntry.status;
      entry.closedAt = priorEntry.closedAt;
      entry.closedBy = priorEntry.closedBy;
      entry.answer = priorEntry.answer;
      if (askedNode && priorNode) {
        askedNode.lastAskQuestion = priorNode.lastAskQuestion;
        askedNode.lastAskClosedAt = priorNode.lastAskClosedAt;
        askedNode.blockedReason = priorNode.blockedReason;
        askedNode.updatedAt = priorNode.updatedAt;
      }
      dropDecision(closeDecision);
    });
    if (!closeWriteOk) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // The record follows the saved ledger, so a save that fails leaves
    // both open and a reader can still answer the ask.
    try {
      const store = commonsStore();
      const askRecord = await readAskRecord(store, sess.persona, entry.id);
      if (askRecord && askRecord.status === "open") {
        askRecord.status = outcome;
        await store.set(askKey(sess.persona, entry.id), askRecord);
      }
    } catch { /* non-fatal: the owner start mirrors the closed entry onto the record */ }
    return { result: JSON.stringify({ closed: entry.id, outcome, open: openAskEntries(sess.state).map((a) => a.id), ...(releasedItems.length > 0 ? { released: releasedItems } : {}) }, null, 2) };
  }

  // Serve check_declare: the owner writes the declaration of the check that
  // proves a done statement, once, under <home>/.claude/proven-done/checks,
  // by declareCheck in hooks/proven-done.ts. A subagent's call, a store that
  // did not load and a reader session are refused first, as ask_open refuses
  // them. The block writes nothing to the persona's store and sends no
  // record, and every refusal counts as a tool error.
  if ((e as any).tool === "mcp__personas__check_declare") {
    if (inSubagent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `check_declare: refused, only the main loop calls this tool; a subagent's call writes nothing.` };
    }
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    let home: string | undefined;
    try {
      home = await host().getHome();
    } catch {
      home = undefined;
    }
    const declared = await declareCheck({ home, exists: fsExists, read: fsRead, write: fsWrite, persona: sess.persona, now: new Date(Date.now()) }, e as unknown as Record<string, unknown>);
    if (!declared.ok) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `check_declare: refused, ${declared.reason}.` };
    }
    return { result: JSON.stringify(declared.result, null, 2) };
  }

  // Serve done_claim: the owner asks the manager to run a declared check on a
  // commit of its work, by claimDone in hooks/proven-done.ts, which writes
  // the request under <home>/.claude/proven-done/requests, and the claimant's
  // subscription of one use under subscriptions beside it. The persona that
  // declared the check is refused there. The same three refusals as
  // check_declare's come first, and the block writes nothing to the persona's
  // store and sends no record. For a check with no script, claimDone reads
  // the judge's earlier lines from every record file through judgeStateIn,
  // over the same list call and hash the pause's record read takes.
  if ((e as any).tool === "mcp__personas__done_claim") {
    if (inSubagent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `done_claim: refused, only the main loop calls this tool; a subagent's call writes nothing.` };
    }
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    let home: string | undefined;
    try {
      home = await host().getHome();
    } catch {
      home = undefined;
    }
    const files = host();
    const claimed = await claimDone({
      home, exists: fsExists, read: fsRead, write: fsWrite, persona: sess.persona, now: new Date(Date.now()),
      judgeState: (dir, id, commit) => judgeStateIn({ exists: fsExists, read: fsRead, list: (path) => files.listDir(path), sha256: nudgeSha256Hex }, dir, id, commit),
    }, e as unknown as Record<string, unknown>);
    if (!claimed.ok) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `done_claim: refused, ${claimed.reason}.` };
    }
    return { result: JSON.stringify(claimed.result, null, 2) };
  }

  // Serve subscription: the owner sets, removes or lists its persona's
  // standing subscriptions, by serveSubscription in hooks/proven-record.ts,
  // which writes under <home>/.claude/proven-done/subscriptions. The same
  // three refusals as check_declare's come first, and the block writes
  // nothing to the persona's store and asks for no goal entry. The persona is
  // sess.persona, which the mailbox pass in hooks/drains.ts reads too.
  if ((e as any).tool === "mcp__personas__subscription") {
    if (inSubagent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `subscription: refused, only the main loop calls this tool; a subagent's call writes nothing.` };
    }
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    let home: string | undefined;
    try {
      home = await host().getHome();
    } catch {
      home = undefined;
    }
    const files = host();
    const served = await serveSubscription({
      home, exists: fsExists, read: fsRead, write: fsWrite, list: (path) => files.listDir(path), persona: sess.persona, now: Date.now(),
    }, e as unknown as Record<string, unknown>);
    if (!served.ok) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `subscription: refused, ${served.reason}.` };
    }
    return { result: JSON.stringify(served.result, null, 2) };
  }

  // Serve task_add, task_done and task_clear: the per-goal working list.
  // The active goal is activeGoalId's node, read the same way goal_done
  // reads it, and only where its own status is "active" - the same test
  // the [GOAL TREE] injection uses to decide it has an active leaf at all.
  // None of the three checks turnMayStartEffort: the list is the persona's
  // own scratch pad on the goal it already holds, not a new effort.
  if (e.tool === "mcp__personas__task_add") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const active = sess.state.activeGoalId
      ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
      : null;
    if (!active || active.status !== "active") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "task_add refused: no active goal to add a task under." };
    }
    // planHolderOf returns the active leaf itself, or its nearest ancestor,
    // only when that node carries a planPath - so a defined result always
    // means a plan tracks this goal already, whichever node holds it.
    const holder = planHolderOf(sess.state, active);
    if (holder) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny:
          `task_add refused: ${active.id} is tracked by the plan document ${holder.planPath}, whose own chapters ` +
          `are already its task list. Track this work there instead of in a second list.`,
      };
    }
    const existing = sess.state.tasks.filter((t) => t.goalId === active.id);
    if (existing.length >= MAX_TASKS_PER_GOAL) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny: `task_add refused: ${active.id} already holds ${existing.length} tasks, the cap (${MAX_TASKS_PER_GOAL}). Clear the list with task_clear first.`,
      };
    }
    // Folded the same way kaizenLine folds stored text: a newline in the
    // caller's text would otherwise ride into the store and, later, into
    // the injected [TASK LIST] block as a line break that is not this
    // task's own.
    const rawText = String((e as any).text || "").split(LINE_TERMINATOR).join(" ").trim();
    if (!rawText) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "task_add requires non-empty 'text'." };
    }
    const now = Date.now();
    const task: TaskItem = {
      id: newTaskId(now),
      goalId: active.id,
      text: headPoints(rawText, TASK_TEXT_MAX_CHARS),
      done: false,
      addedAt: now,
    };
    sess.state.tasks.push(task);
    // Route two of the promotion routes: a turn holding an open record that
    // is a step of this very entry marks that record promoted with the task's
    // id, since the step the message asked for is now this working item. A
    // bare record is left alone, and so is one attached to another entry:
    // neither named the goal this task sits under, so neither is what the
    // task was made from. The mark rides the add's own write and the rollback
    // takes it back with the task.
    const stepRecord = openTurnRecord(sess.state);
    const undoPromotion = stepRecord !== null && stepRecord.goalId === active.id
      ? promoteOpenRecord(task.id, "taskId", now)
      : null;
    const writeOk = await persistOrRollBack(() => {
      sess.state.tasks.pop();
      if (undoPromotion !== null) undoPromotion();
    });
    if (writeOk) {
      return { result: `Task added: ${task.id} "${task.text}" under ${active.id}.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  if (e.tool === "mcp__personas__task_done") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const active = sess.state.activeGoalId
      ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
      : null;
    if (!active || active.status !== "active") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "task_done refused: no active goal to complete a task under." };
    }
    const id = String((e as any).id || "").trim();
    const task = sess.state.tasks.find((t) => t.id === id && t.goalId === active.id);
    if (!task) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny: `task_done refused: "${headPoints(id, 50)}" is unknown under the active goal ${active.id}.`,
      };
    }
    if (task.done) {
      return { result: `Task already done: ${task.id} "${task.text}".` };
    }
    const priorDoneAt = task.doneAt;
    const now = Date.now();
    task.done = true;
    task.doneAt = now;
    const allDone = sess.state.tasks.filter((t) => t.goalId === active.id).every((t) => t.done);
    const writeOk = await persistOrRollBack(() => {
      task.done = false;
      if (priorDoneAt === undefined) delete task.doneAt;
      else task.doneAt = priorDoneAt;
    });
    if (writeOk) {
      return {
        result: allDone
          ? `Task done: ${task.id} "${task.text}". Every task under ${active.id} is done; consider goal_done.`
          : `Task done: ${task.id} "${task.text}".`,
      };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  if (e.tool === "mcp__personas__task_clear") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const active = sess.state.activeGoalId
      ? sess.state.goals.find((g) => g.id === sess.state.activeGoalId)
      : null;
    if (!active || active.status !== "active") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "task_clear refused: no active goal to clear tasks under." };
    }
    const priorTasks = sess.state.tasks;
    sess.state.tasks = sess.state.tasks.filter((t) => t.goalId !== active.id);
    const removed = priorTasks.length - sess.state.tasks.length;
    const writeOk = await persistOrRollBack(() => { sess.state.tasks = priorTasks; });
    if (writeOk) {
      return { result: `Cleared ${removed} task(s) from ${active.id}.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve routine_add, routine_remove and routine_list: the persona's own
  // table of scheduled routines. None of the three checks the turn's origin
  // or the autonomy level, since the persona schedules its own chores in a
  // turn of any origin. What bounds a stored note is its shape: one line, at
  // most ROUTINE_TEXT_MAX_POINTS code points, refused past that and never
  // cut, since the note comes back as a prompt and a cut instruction can
  // mean something else.
  if (e.tool === "mcp__personas__routine_add") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // Folded and trimmed as task_add folds its own text, through the store
    // layer's one fold, so the stored note is one line.
    const text = oneLine(String((e as any).text || "")).trim();
    if (!text) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "routine_add requires non-empty 'text'." };
    }
    // headPoints returns a text of at most the bound unchanged, so a
    // difference means the text runs past it in code points.
    if (headPoints(text, ROUTINE_TEXT_MAX_POINTS) !== text) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny: `routine_add refused: 'text' is longer than ${ROUTINE_TEXT_MAX_POINTS} code points once folded to one line. Shorten the note; it is never cut to fit.`,
      };
    }
    const named = routineScheduleOf(e as any);
    if ("problem" in named) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `routine_add refused: ${named.problem}` };
    }
    const twin = sess.state.routines.find((r) => r.text === text && sameSchedule(r.schedule, named.schedule));
    if (twin) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `routine_add refused: ${twin.id} already holds this note on this schedule.` };
    }
    if (sess.state.routines.length >= ROUTINES_MAX) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return {
        deny: `routine_add refused: the table already holds ${sess.state.routines.length} routines, the cap (${ROUTINES_MAX}). Remove one with routine_remove first.`,
      };
    }
    const now = Date.now();
    const routine: Routine = { id: newRoutineId(now), text, schedule: named.schedule, addedAt: now };
    // The rollback acts on this table, as routine_remove's does.
    const routines = sess.state.routines;
    routines.push(routine);
    // The row names the id and the schedule and never the note.
    const addDecision: AgentState["decisions"][number] = {
      timestamp: now,
      loop: "monitor",
      action: "routine_added",
      detail: `${routine.id} added, ${scheduleWords(routine.schedule)}`,
    };
    sess.state.decisions.push(addDecision);
    const writeOk = await persistOrRollBack(() => {
      const at = routines.indexOf(routine);
      if (at !== -1) routines.splice(at, 1);
      dropDecision(addDecision);
    });
    if (writeOk) {
      return {
        result:
          `Routine scheduled: ${routine.id}, ${scheduleWords(routine.schedule)}, first due ${localTimeText(routineNextDueAt(routine))} local time. ` +
          "Tell the operator on your thread, in this turn, that you scheduled this routine.",
      };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  if (e.tool === "mcp__personas__routine_remove") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const id = String((e as any).id || "").trim();
    const at = sess.state.routines.findIndex((r) => r.id === id);
    if (at === -1) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      const held = sess.state.routines.map((r) => r.id).join(", ");
      return {
        deny: `routine_remove refused: "${headPoints(id, 50)}" is not in the table, which holds ${held || "no routine"}.`,
      };
    }
    // The rollback acts on this table, not on sess.state at rollback time:
    // the write awaits a store read, during which an identity switch can
    // put another persona's state on the session.
    const routines = sess.state.routines;
    const routine = routines[at];
    routines.splice(at, 1);
    const removeDecision: AgentState["decisions"][number] = {
      timestamp: Date.now(),
      loop: "monitor",
      action: "routine_removed",
      detail: `${routine.id} removed, ${scheduleWords(routine.schedule)}`,
    };
    sess.state.decisions.push(removeDecision);
    // A refused write puts the routine back at the place it held.
    const writeOk = await persistOrRollBack(() => {
      routines.splice(at, 0, routine);
      dropDecision(removeDecision);
    });
    if (writeOk) {
      return { result: `Routine removed: ${routine.id}, ${scheduleWords(routine.schedule)}.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // routine_list writes nothing, so a session that is not the owner reads
  // the table too.
  if (e.tool === "mcp__personas__routine_list") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    return { result: routineListText(sess.state.routines) };
  }

  // Serve supervisor_shutdown (plan item 4: distinct from a finished goal,
  // which the supervisor's poll does not act on; supervise.sh's decide unit exits
  // the whole loop on this signal).
  // park: true writes park_requested in place of shutdown_requested, so the
  // supervisor exits on the park code and the keeper brings the persona back
  // at the next boot or a start after the operator's -Release.
  if (e.tool === "mcp__personas__supervisor_shutdown") {
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // Arguments can arrive stringified, so the string "true" counts. Any
    // other value is a stop.
    const rawPark = (e as any).park;
    const park = rawPark === true || rawPark === "true";
    const reason = String((e as any).reason || "").trim() || (park ? "operator requested park" : "operator requested shutdown");
    const now = Date.now();
    sess.state.decisions.push({
      timestamp: now,
      loop: "monitor",
      action: park ? "park_requested" : "shutdown_requested",
      detail: reason,
    });
    const writeOk = await persist();
    if (writeOk) {
      if (park) {
        return { result: `Park requested: ${reason}. The supervisor will stop after this turn ends, and the keeper brings this persona back at the next boot or a start after the operator's -Release.` };
      }
      return { result: `Shutdown requested: ${reason}. The supervisor will stop after this turn ends.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve supervisor_restart (plan item 8.3: mirrors supervisor_shutdown). The
  // supervisor stops the child after this turn ends; under a keeper that can
  // hand the persona off, the keeper and the supervisor end and the persona
  // starts again on the installed build, and otherwise the child is relaunched
  // in place, the goal tree kept either way.
  if (e.tool === "mcp__personas__supervisor_restart") {
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const reason = String((e as any).reason || "").trim() || "operator requested restart";
    const now = Date.now();
    sess.state.decisions.push({
      timestamp: now,
      loop: "monitor",
      action: "restart_requested",
      detail: reason,
    });
    const writeOk = await persist();
    if (writeOk) {
      return { result: `Restart requested: ${reason}. The supervisor stops the child after this turn ends. Under a keeper that can hand the persona off, the keeper and the supervisor end and the persona starts again on the installed build; otherwise the child is relaunched in place. The goal tree is kept and the new child resumes the active plan.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
  }

  // Serve handover_write: the note this session leaves for the next session
  // of its persona (hooks/handover.ts). The file beside the store is replaced
  // whole, and the persona's stored state is not touched. The note and the
  // running statement pass the transcript redactor's scrub before the write,
  // as a memory record does before memq put. handoverWriteRefusal's state
  // checks run first, so a call the session's state refuses scans nothing.
  // Its content checks then read the scrubbed text, so the length refused is
  // the length written and the delivery's length test reads the same text,
  // and a scrub whose scan failed, giving the redactor's withheld line in
  // place of the text, is refused rather than written as the note. A write
  // that lands sets the note
  // fact the checkpoint restart rule's no-note condition reads, true only
  // where running is the one word none, so a session whose own process still
  // runs is never stopped on its note; a refused or failed call leaves the
  // fact as it was. A subagent's call is refused first, as ask_open refuses
  // one, since the note fact is the main loop's and a subagent's call would
  // set it for a turn the main loop never settled. The rest are
  // handoverWriteRefusal's, a checkpoint restart request first under live
  // (hooks/turn-complete.ts marks the note for it), read off restartWritten
  // or restartPending. restartWritten keeps the refusal past the prompt
  // hold's bound. restartPending covers the call a newer turn makes while the
  // turn end is still deciding and saving its request, which would otherwise
  // write a note the mark then sets on. A request whose save fails refuses a
  // note only while it is being saved.
  if (e.tool === "mcp__personas__handover_write") {
    if (inSubagent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `handover_write: refused, only the main loop leaves a note; a subagent's call writes nothing.` };
    }
    const rawNote = (e as any).note;
    const rawRunning = (e as any).running;
    const state = { mode: checkpoint.mode, restartRequested: checkpoint.restartWritten || checkpoint.restartPending, isOwner: sess.isOwner };
    const stateRefusal = handoverWriteRefusal(state);
    if (stateRefusal !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateRefusal };
    }
    const scrubbed = scrubText(typeof rawNote === "string" ? rawNote : "").text;
    const running = scrubText(typeof rawRunning === "string" ? rawRunning : "").text;
    const withheld = scrubbed === BLOCK_WITHHELD || running === BLOCK_WITHHELD;
    const refusal = handoverWriteRefusal({ ...state, content: { note: scrubbed, running, withheld } });
    if (refusal !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: refusal };
    }
    try {
      await fsWrite(workdirPathOf(HANDOVER_FILENAME), handoverFileText({
        persona: sess.persona,
        session: sess.mySessionId,
        at: Date.now(),
        percent: checkpointPercentRead(),
        note: scrubbed,
        running,
        restartRequested: false,
        deliveredTo: null,
      }));
    } catch (err) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `handover_write: the note could not be written: ${headPoints(safeErrorText(err), 150)}` };
    }
    checkpoint.noteWritten = runningIsNone(running);
    return {
      result: checkpoint.noteWritten
        ? "Hand-over note written. Nothing is named as running, so at this turn's end the persona module decides whether this session restarts."
        : "Hand-over note written. A process is named as running, so this session does not restart while it runs; call handover_write again once nothing is running.",
    };
  }

  // Serve goal_status (read-only, passive-reader OK).
  if (e.tool === "mcp__personas__goal_status") {
    // A session that never loaded its state holds no tree to show, and
    // "No goal tree exists." would read as a fact about the store.
    if (sess.stateNotLoaded !== null) {
      return { result: stateNotLoadedText(sess.stateNotLoaded) };
    }
    const root = sess.state.goals.find((g) => g.parentId === null);
    // The long-term goals print one line each, so any line break a title or
    // objective carries is joined into a space, through the shared fold every
    // context block reads from the store module. Each field is read through
    // String, so a malformed stored entry prints as blanks rather than
    // throwing goal_status for the whole persona.
    const longTerm = sess.state.longTermGoals;
    const longTermLines = longTerm.length === 0
      ? ["Long-term goals: (none)"]
      : ["Long-term goals:", ...longTerm.map((g) =>
        `  ${String(g?.id ?? "")} "${oneLine(String(g?.title ?? ""))}": ${oneLine(String(g?.objective ?? ""))}`)];
    // The autonomy level, on its own line above the long-term goals, and
    // ahead of the no-tree sentence where there is no tree.
    const autonomyLine = `Autonomy: ${sess.state.autonomy}`;
    // The open turn record, on one line above everything else, so the
    // operator sees the intention the plugin is holding without reading the
    // store. A record is not a goal entry, so it sits outside the tree. There
    // is no line at all where no record is open, which is the usual case
    // between turns. Both fields are strings by the time they reach here,
    // fillTurnRecords having dropped any stored entry whose status or text is
    // anything else, so the only shaping this line does is the one the
    // long-term lines do: fold the text onto one line. The bracket guard the
    // sibling lines apply here is applied to the field instead, by
    // clampTurnRecordText, which every producer of the text and the load both
    // call, so the text arrives bracket-safe.
    const openRecord = openTurnRecord(sess.state);
    const recordLines = openRecord === null
      ? []
      : [`Turn record: ${openRecord.status} ${oneLine(openRecord.text)}`];
    if (!root) {
      // With no tree, the list is shown only where it holds an entry.
      return { result: [...recordLines, autonomyLine, "No goal tree exists.", ...(longTerm.length === 0 ? [] : longTermLines)].join("\n") };
    }
    const lines: string[] = [...recordLines];
    // A folded plan's children left the tree for the goal history, so its
    // one line names how many. A paused or blocked node's line ends with
    // its reason, folded to one line and cut, and with the state of an ask
    // it waits on that is no longer open, its releaser and its age where the
    // node holds them, the parts the [GOAL QUEUE] line carries; every other
    // node's line carries none of them.
    const statusNow = Date.now();
    const statusOf = (id: string) => {
      const n = sess.state.goals.find((g) => g.id === id)!;
      const folded = n.foldedChildren ?? 0;
      const foldedText = folded > 0 ? ` (${folded} child${folded === 1 ? "" : "ren"} folded)` : "";
      const stalled = n.status === "paused" || n.status === "blocked";
      const stallText = stalled ? `${n.blockedReason ? ` | ${headPoints(oneLine(n.blockedReason), 60)}` : ""}${stallPartsText(n, statusNow, sess.state.asks)}` : "";
      return `[${n.status}] ${n.id} (${n.kind}) "${n.title}"${foldedText}${stallText}${planVerdictSuffix(n)}`;
    };
    // An entry below the root holding an owner note prints it on the line
    // under its own, at its children's indent, through the helper every
    // print of a note uses. An entry with no note, or a settled one, prints
    // no such line. The root takes no note through any tool, so its line
    // takes none.
    const pushOwnerNote = (node: GoalNode, indent: string) => {
      const noteLine = ownerNoteLine(node);
      if (noteLine !== "") lines.push(indent + noteLine.slice(0, -1));
    };
    lines.push(statusOf(root.id));
    // A root the roster seeded prints its stored objective whole on the next
    // line, at the entries' indent, since the title is only the objective's
    // first 80 code points and this is the one print that shows a persona
    // holding entries what it works toward. The text is read through String
    // as the long-term lines read theirs, folded to one line and made
    // bracket-safe here, so a root stored raw prints as a seeded one does. A
    // root of any other source prints no such line.
    if (root.source === ROSTER_SOURCE) lines.push(`  Objective: ${bracketSafeText(oneLine(String(root.objective ?? "")))}`);
    // The entries a root roll moved out of the tree are counted on one line
    // of their own under the root, complete and abandoned apart, with or
    // without settled: true, since no print shows them. The line holds the
    // two counts and no stored text; the load keeps each count a whole
    // number, so it needs no bracket fold.
    const rolledComplete = root.rolledComplete ?? 0;
    const rolledAbandoned = root.rolledAbandoned ?? 0;
    if (rolledComplete > 0 || rolledAbandoned > 0) {
      const rolled = [rolledComplete > 0 ? `${rolledComplete} complete` : "", rolledAbandoned > 0 ? `${rolledAbandoned} abandoned` : ""].filter((part) => part !== "");
      lines.push(`  (${rolled.join(", ")} moved to the goal history)`);
    }
    const children = (pid: string) =>
      sess.state.goals.filter((g) => g.parentId === pid)
        .sort((a, b) => (a.sortKey ?? a.createdAt) - (b.sortKey ?? b.createdAt));
    // The print holds the root, every open entry and every ancestor of one.
    // An entry is settled where its status is complete or abandoned, and open
    // at any other status, one this reader does not know included, so no
    // stored value hides an entry. Only settled: true prints every entry
    // instead. Arguments can arrive stringified, so the string "true" counts.
    // Any other value keeps the default print.
    const rawSettled = (e as any).settled;
    const whole = rawSettled === true || rawSettled === "true";
    const shown = new Set<string>();
    if (!whole) {
      // Each open entry's walk to the root stops at the first id already
      // taken, so the pass reads each entry once and ends on a parent loop.
      const byId = new Map(sess.state.goals.map((g) => [g.id, g] as const));
      for (const g of sess.state.goals) {
        if (g.status === "complete" || g.status === "abandoned") continue;
        for (let n: typeof g | undefined = g; n !== undefined && !shown.has(n.id); n = n.parentId === null ? undefined : byId.get(n.parentId)) {
          shown.add(n.id);
        }
      }
    }
    // The direct children an entry's print leaves out are counted on one line
    // under the entry, at its children's indent, complete and abandoned
    // apart. One left out counts once whatever sits under it, and the line
    // holds the two counts and the argument's name and no stored text.
    const leftOutText = (left: { status: string }[]) => {
      const complete = left.filter((c) => c.status === "complete").length;
      const abandoned = left.length - complete;
      const counts = [complete > 0 ? `${complete} complete` : "", abandoned > 0 ? `${abandoned} abandoned` : ""].filter((part) => part !== "");
      return `(${counts.join(", ")} not shown; settled: true prints them)`;
    };
    const render = (pid: string, indent: string) => {
      const all = children(pid);
      const printed = whole ? all : all.filter((c) => shown.has(c.id));
      if (printed.length < all.length) lines.push(indent + leftOutText(all.filter((c) => !shown.has(c.id))));
      for (const c of printed) {
        lines.push(indent + statusOf(c.id));
        pushOwnerNote(c, indent + "  ");
        render(c.id, indent + "  ");
      }
    };
    render(root.id, "  ");
    lines.push(autonomyLine, ...longTermLines);
    return { result: lines.join("\n") };
  }

  // M5: Serve goal_resume (owner only: resumes paused leaf, resets nudge budget).
  if (e.tool === "mcp__personas__goal_resume") {
    if (sess.stateNotLoaded !== null) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: stateNotLoadedText(sess.stateNotLoaded) };
    }
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "goal_resume requires ownership of this persona." };
    }
    const nodeId = String((e as any).nodeId || "").trim();
    // An entry awaiting the operator's yes, or a node under one, is resumed
    // only in a turn the operator, the coordinator persona or the architect
    // persona started.
    // Outside those turns a call naming one is refused, and a call naming
    // none passes over them to the other paused entries.
    const mayResumeAwaiting = turnMayStartEffort("goal_resume_awaiting");
    // A call naming the root the turn budget blocked lifts it, in a turn
    // the operator, the coordinator persona or the architect persona's
    // [QUEUE] record started, the same turns that resume an awaiting entry
    // and the gate that decides them. The root returns to pending, never
    // active, since only a leaf is active; its count restarts against the
    // budget the root carries at the release, which a start that adopted a
    // roster edit may have changed since the block, the entries the block
    // paused return to pending, and its blocking asks are lifted as a
    // resumed entry's are. A root whose budget such a start removed carries
    // none, so the release writes no count and says so.
    const budgetRoot = nodeId
      ? sess.state.goals.find((g) => g.id === nodeId && g.parentId === null && g.status === "blocked" && g.blockedReason === TURN_BUDGET_REASON)
      : undefined;
    if (budgetRoot) {
      if (!mayResumeAwaiting) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: AWAITING_YES_RESUME_REFUSED_TEXT };
      }
      const liftedAt = Date.now();
      const budget = budgetRoot.turnBudget;
      const spent = budgetRoot.turnsSpent ?? 0;
      budgetRoot.status = "pending";
      budgetRoot.blockedReason = undefined;
      if (budget === undefined) delete budgetRoot.turnsSpent;
      else budgetRoot.turnsSpent = 0;
      budgetRoot.updatedAt = liftedAt;
      let returned = 0;
      for (const g of sess.state.goals) {
        if (g.status !== "paused" || g.blockedReason !== TURN_BUDGET_PAUSED_REASON) continue;
        g.status = "pending";
        g.blockedReason = undefined;
        g.updatedAt = liftedAt;
        returned += 1;
      }
      for (const entry of openBlockingAsks(sess.state)) {
        if (entry.nodeId === budgetRoot.id) liftAsk(sess.state, entry.id);
      }
      sess.state.decisions.push({
        timestamp: liftedAt,
        loop: "goal",
        action: "resume",
        detail: `Root ${budgetRoot.id} resumed (blocked: ${TURN_BUDGET_REASON}, ${budget === undefined ? "the root carries no turn budget now" : `${spent} of ${budget} turns; turn budget restarted`}, ${returned} paused ${returned === 1 ? "entry" : "entries"} returned to pending)`,
      });
      sess.state.updatedAt = liftedAt;
      const rootWritten = await persistAnswering(ctx, "goal_resume", budgetRoot.id);
      if (rootWritten === false) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
      }
      const rootResumed = `Resumed root ${budgetRoot.id} "${budgetRoot.title}". ${budget === undefined ? "The root carries no turn budget now, so no count restarts." : `Turn budget restarted: ${budget} turns again.`} ${returned} paused ${returned === 1 ? "entry" : "entries"} returned to pending; the controller's next tick starts one.`;
      return { result: typeof rootWritten === "boolean" ? rootResumed : rootResumed + goalWriteFailedText(rootWritten.failed, false) };
    }
    // While the turn budget blocks the root, no other entry resumes, the
    // entries the block paused among them, and the call naming none picks
    // none: a resumed entry would run while the counter skips the blocked
    // root, so its turns would spend nothing. The root's release above is
    // the one way back.
    const budgetBlockedRoot = rootBudgetBlocked(sess.state) ? sess.state.goals.find((g) => g.parentId === null) : undefined;
    if (budgetBlockedRoot) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: turnBudgetResumeRefusedText(budgetBlockedRoot.id) };
    }
    // A call naming an entry the round budget blocked releases it: the
    // literal "Max rounds reached" is the one blocked reason it lifts, and
    // the entry's round count restarts below. Any other blocked entry, and
    // every entry for the call naming none, stays out of reach.
    let target: GoalNode | undefined;
    if (nodeId) {
      target = sess.state.goals.find((g) => g.id === nodeId
        && (g.status === "paused" || (g.status === "blocked" && g.blockedReason === "Max rounds reached")));
      if (target && awaitingEntryAtOrAbove(sess.state, target) && !mayResumeAwaiting) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        noteStandingRefusal();
        return { deny: AWAITING_YES_RESUME_REFUSED_TEXT };
      }
    } else {
      target = sess.state.goals
        .filter((g) => g.status === "paused" && (mayResumeAwaiting || awaitingEntryAtOrAbove(sess.state, g) === undefined))
        .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    }
    if (!target) {
      const passedOver = nodeId ? undefined : sess.state.goals
        .filter((g) => g.status === "paused")
        .map((g) => awaitingEntryAtOrAbove(sess.state, g))
        .find((g) => g !== undefined);
      if (passedOver) {
        // Passing over the awaiting entry is a refusal for standing, so the
        // message that asked for the resume comes back as a turn of its own.
        noteStandingRefusal();
        return { result: `No paused node to resume here: ${passedOver.id} "${passedOver.title}" waits for the operator's word, and so does anything under it.` };
      }
      // A call naming an entry that exists and is out of the resume's reach
      // says where that entry stands, so a pending entry is never paused to
      // be resumed. A pending entry below the root takes one more sentence,
      // from the first of four arms that fits. Over an active entry it is in
      // progress, so that entry is named. Under an entry that is not pending,
      // whatever that entry's status, the walk cannot reach it, so the
      // nearest such entry is named. Where the walk's own eligibility rule
      // accepts it or an entry under it, it is queued, the one shape
      // reprioritize can start sooner: asking isActivationEligible keeps
      // "queued" from being said of an entry the walk would start nothing
      // under. Otherwise every leaf under it is held, so one paused or
      // blocked entry reached from it through pending entries is named.
      // Like the answer below, the call writes nothing and counts as no tool
      // error. The text carries ids and statuses alone, so it needs no
      // bracket guard.
      const named = nodeId ? sess.state.goals.find((g) => g.id === nodeId) : undefined;
      if (named) {
        let standing = "";
        if (named.status === "pending" && named.parentId !== null) {
          const isUnderNamed = (g: GoalNode): boolean => nearestEntryAbove(sess.state, g, (above) => above.id === named.id) !== undefined;
          const activeBelow = sess.state.goals.find((g) => g.status === "active" && isUnderNamed(g));
          const holder = nearestEntryAbove(sess.state, named, (above) => above.status !== "pending");
          if (activeBelow) {
            standing = ` The active entry under it is ${activeBelow.id}.`;
          } else if (holder) {
            standing = ` It is under ${holder.status} ${holder.id}, which holds it out of the walk.`;
          } else if (sess.state.goals.some((g) => (g.id === named.id || isUnderNamed(g)) && isActivationEligible(sess.state, g))) {
            standing = " It is queued, and goal_edit with the action reprioritize moves it ahead of its siblings.";
          } else {
            const heldBelow = sess.state.goals.find((g) => (g.status === "paused" || g.status === "blocked")
              && nearestEntryAbove(sess.state, g, (above) => above.id === named.id || above.status !== "pending")?.id === named.id);
            if (heldBelow) {
              standing = ` The walk starts nothing under it: ${heldBelow.id} under it is ${heldBelow.status}, and goal_status lists any other held entry.`;
            }
          }
        }
        return { result: `${named.id} is ${named.status}, so goal_resume changed nothing.${standing}` };
      }
      return { result: `No paused nodes to resume.${nodeId ? rolledEntryText(sess.state) : ""}` };
    }
    // A delivery turn names the seat whose record admitted the resume.
    const admittedBy = awaitingAdmittedByText(awaitingEntryAtOrAbove(sess.state, target), currentTurnEntry(), currentTurnOriginKind(), architectPersona);
    // The resume body lives in agent-state.ts, shared with the operator's
    // [RESUME] line; the nudge counters are the session's, so they reset here.
    const { budgetRelease } = resumeGoalNode(sess.state, target, { now: Date.now(), admittedBy, fromLine: false });
    sess.nudgedAnswersWithoutStatus = 0;
    sess.nudgeCapRefusedFor = null;
    setCountResetSinceNudgeOpened(true);
    sess.lastNudgeAt = 0;
    const written = await persistAnswering(ctx, "goal_resume", target.id);
    if (written === false) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // The result names the active entry whenever it is not the target. After
    // resumeGoalNode that happens on one path alone: the target sits above
    // the active entry, which stays active while the target goes pending
    // over it.
    const activeId = sess.state.activeGoalId;
    const activeElsewhere = activeId && activeId !== target.id ? ` The active entry is ${activeId}.` : "";
    const resumed = `Resumed ${target.id} (${target.kind}) "${target.title}". Nudge budget reset.${budgetRelease ? " Round budget restarted." : ""}${activeElsewhere}`;
    return { result: typeof written === "boolean" ? resumed : resumed + goalWriteFailedText(written.failed, false) };
  }

  // Serve memory_add.
  if (e.tool === "mcp__personas__memory_add") {
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    const text = String((e as any).text || "").trim();
    if (!text) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "memory_add requires a non-empty 'text'." };
    }
    // The seat is confirmed through a guarded write before the put, so an
    // owner another session has displaced since its last write is refused
    // as a non-owner is, and writes no record.
    if (!(await persist())) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `persona '${sess.persona}' is held by a live session; this write was not saved.` };
    }
    // One record in the kit's memory store. A confidence argument is
    // ignored, since the record carries none. The reply names the record,
    // so the worker can touch or forget it with memq later. The decision is
    // saved with the state, and the record stands in the store whatever
    // that save returns.
    const kind = String((e as any).kind ?? "").trim();
    const written = await writeMemoryRecord(text, { kind, source: "worker", createdAt: Date.now() });
    noteMemoryWrite(written, text);
    await persist();
    if (written.outcome === "written" && written.deferred) {
      return { result: `Wrote memory record ${written.name} to the shared memory store; memq ran past its bound and a read-back found the record, so its embedding waits for the next db-refresh.` };
    }
    if (written.outcome === "written") {
      return { result: `Wrote memory record ${written.name} to the shared memory store.` };
    }
    if (written.outcome === "duplicate" && written.retired) {
      return { result: `The shared memory store holds this text as record ${written.name}, retired under archive/; nothing new was written.` };
    }
    if (written.outcome === "duplicate") {
      return { result: `The shared memory store already holds this text as record ${written.name}; nothing new was written.` };
    }
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    return { deny: `memory_add could not write record ${written.name}: ${bracketSafeText(written.reason)}` };
  }

  // The closing clause of agentic_say's and agentic_inbox's reach refusal,
  // naming the two refusals the reach rule still gives a session that holds
  // no reader claim on the target and not the coordinator persona: it owns no
  // named persona of its own, or it owns the target itself. The worker leg
  // reaches any other persona, so no seat is named.
  const reachDenyTail = (persona: string, verb: "push" | "read"): string =>
    `owns no named persona of its own to ${verb} from, or owns '${persona}' itself`;

  // D2: Serve agentic_say (a message to the owner of a persona)
  // Plan D2: agentic_say(text, answers?, urgent?, persona?). The target is
  // the persona argument when given, else sess.persona; sess.persona itself
  // never changes here, and no claim is written.
  if ((e as any).tool === "mcp__personas__agentic_say") {
    const targetOrDeny = targetPersonaOf((e as any).persona, sess.persona);
    if ("deny" in targetOrDeny) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_say: ${targetOrDeny.deny}` };
    }
    const persona = targetOrDeny.persona;
    const text = String((e as any).text || "").trim();
    const answers = (e as any).answers as string | undefined;
    const urgent = (e as any).urgent === true;
    const quiet = (e as any).quiet === true;
    if (!text) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_say requires a non-empty 'text'." };
    }
    // A quiet record opens no turn and is never replied to, so the mark is
    // refused on a send that asks its receiver for an act: an answer to an
    // ask, an urgent record, and a text opening with a lead the receiver's
    // plugin acts on. A queue record admits its plan only as a prompt, so a
    // quiet one would start nothing and say nothing.
    if (quiet && answers) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_say: 'quiet' cannot be set with 'answers'. An answer to an ask is delivered as a prompt, and a quiet record opens no turn. Send it without 'quiet'." };
    }
    if (quiet && urgent) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_say: 'quiet' cannot be set with 'urgent'. An urgent record breaks into the owner's running turn and takes its answer as a reply, and a quiet record is never replied to. Send it with one of the two." };
    }
    if (quiet && (opensWithQueueLead(text) || opensWithSeatLead(text))) {
      const lead = text.slice(0, text.indexOf("]") + 1);
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_say: 'quiet' cannot be set on a text opening ${lead}. A record with that lead asks its receiver for an act, and a quiet record opens no turn. Send it without 'quiet'.` };
    }
    // A record citing the operator's message is checked by the receiver's
    // plugin with the broker as its drain delivers it, against the id and the
    // sender's channel lineage stored here. A quiet record carries no
    // authority and an urgent one breaks in past the drain, so neither mark is
    // taken with the id. The id is held to the broker's shape because the
    // receiver's plugin writes it into a bracket line. The lineage is read
    // from this session's host, never from an argument, and a session whose
    // host gives no printable one names no thread the broker could check.
    let cited: { operatorMessage: string; operatorMessageLineage: string } | undefined;
    if ((e as any).operatorMessage !== undefined) {
      const operatorMessage = (e as any).operatorMessage;
      if (quiet) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "agentic_say: 'operatorMessage' cannot be set with 'quiet'. A quiet record carries no authority, so it cannot carry the operator's words. Send it without 'quiet'." };
      }
      if (urgent) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "agentic_say: 'operatorMessage' cannot be set with 'urgent'. A record citing the operator's message waits for the receiver's drain, where its plugin checks the id with the broker, and an urgent record breaks in before that check. Send it without 'urgent'." };
      }
      if (typeof operatorMessage !== "string" || !OPERATOR_MESSAGE_ID.test(operatorMessage)) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "agentic_say: 'operatorMessage' must be 1 to 64 letters, digits and hyphens: the message_id or message_id_<n> attribute of the channel event that brought the operator's message." };
      }
      let lineage: string | null = null;
      try {
        lineage = printableAsciiOrNull(await host().getChannelLineage());
      } catch { /* the host's environment could not be read; no lineage */ }
      if (lineage === null) {
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: "agentic_say: 'operatorMessage' needs this session's channel lineage, and its host gives none that is printable ASCII, so no thread could be named for the broker to check the message on. Send it without 'operatorMessage'." };
      }
      cited = { operatorMessage, operatorMessageLineage: lineage };
    }
    // Self-message guard: an owner addressing the persona it owns is
    // talking to itself. The guard keys on ownership rather than on the
    // name alone, because a reader's sess.persona is the persona it reads.
    if (sess.isOwner && persona === sess.persona) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_say cannot address '${persona}': this session owns that persona, and the owner does not need to send itself a message.` };
    }
    // The reach rule: a live reader claim on the target, the coordinator
    // persona held by this session, the target being any persona this
    // session does not own while it owns a named persona of its own, or
    // this session owning the architect persona while the target's owner
    // has an open record to it.
    // An answer admitted on the answer leg is stamped with the id of the
    // record that opened it, and the delivery sites admit it on that stamp
    // without reading the architect's inbox again.
    const sendGround = await deliveryGroundAtSend(commonsStore(), liveness(), persona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs);
    if (!("ground" in sendGround)) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_say cannot reach '${persona}': this session holds no live reader claim on it and does not hold the '${coordinatorPersona}' persona, and ${reachDenyTail(persona, "push")}.` };
    }
    // BD3 part 2: when answers is set, verify it names a live open ask.
    if (answers) {
      const askRec = await readAskRecord(commonsStore(), persona, answers);
      if (!askRec || askRec.status !== "open") {
        const allAsks = await listAskRecords(commonsStore(), persona);
        const openIds = allAsks.filter((a) => a.status === "open").map((a) => a.id);
        setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
        return { deny: `no open ask '${answers}'; open asks: ${openIds.length ? openIds.join(", ") : "(none)"}` };
      }
    }
    // A target whose name differs from a live persona's only in ASCII case
    // is a misaddressed send: the record would key under a persona nothing
    // drains while the sender reads the result as delivery. The claims are
    // read once here, after the reach gate, whose own reading stands. The
    // matched name is a claim's resource, store data, but it equals the
    // target under the fold of A-Z alone, so it carries no character the
    // target did not pass the name rule with, and it is spliced as the
    // target is.
    const targetResource = `persona:${persona}`;
    const liveClaims = await readAllClaims(commonsStore(), liveness(), sess.staleAfterMs);
    // A live claim under the exact name is the target itself, so a case
    // variant also live beside it refuses nothing.
    const exactLive = liveClaims.some((c) => c.resource === targetResource);
    const caseMatch = exactLive ? undefined : liveClaims.find((c) => c.resource.startsWith("persona:") && c.resource !== targetResource && asciiLower(c.resource) === asciiLower(targetResource));
    if (caseMatch !== undefined) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_say cannot address '${persona}': the name differs only in case from '${caseMatch.resource.slice("persona:".length)}', which a live session owns; send to that persona under its exact name.` };
    }
    // The reach gate tests the writer's standing and nothing about the
    // target, so a record to a persona no live session owns is written and
    // waits for that persona's next drain. The holder read agentic_inbox
    // makes for its deferred view says whether one holds the target now, so
    // the result below can say the record waits rather than read as
    // delivery. A failed read leaves the result as it is for an owned
    // target, as agentic_inbox leaves its deferred view off.
    let targetOwned = true;
    try {
      targetOwned = await readHolderMeta(commonsStore(), liveness(), targetResource, sess.staleAfterMs) !== null;
    } catch { /* commons read failed; the result reads as for an owned target */ }
    // Write the inbox record. A quiet send carries no answer stamp: a record
    // its sender marks as asking nothing is not the answer its receiver waits
    // on, so the next unmarked send is the one stamped.
    const seq = await getHighestInboxSeq(commonsStore(), persona, sess.mySessionId) + 1;
    const id = await writeInboxRecord(commonsStore(), persona, sess.mySessionId, seq, text, "say", answers, urgent, quiet ? undefined : sendGround.answersRecord, undefined, quiet, { host: host() }, cited);
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "worker",
      action: "say_sent",
      detail: `${persona}: "${headPoints(text, 80)}" (id: ${id}${urgent ? ", urgent" : quiet ? ", quiet" : ""})`,
    });
    // Inside the idle proposal's own turn, the first message to the
    // coordinator persona is the proposal. It is entered in
    // monitor.proposal.sent, which the tick's idle-proposal step settles
    // and sends again where the record reads skipped. A message in any
    // other turn, [PROPOSAL] or not, is not entered. Neither is a quiet
    // message, which asks the coordinator for nothing.
    const enteredAsProposal = !quiet && currentTurnEntry()?.kind === "proposal" && persona === coordinatorPersona && proposalLedgeredTurnId() !== currentGateTurnId();
    if (enteredAsProposal) {
      setProposalLedgeredTurnId(currentGateTurnId());
      sess.state.monitor.proposal.sent = { text, writer: sess.mySessionId, seq, delivered: false };
      // Attempted rather than depended on: the record is written above and
      // the entry stands in memory, so the first write that is not refused
      // carries it.
      try { await persist(); } catch { /* persist could not read or write the store; the entry waits in memory */ }
    }
    // The sent list, which a later session of this persona reads back to
    // learn which records nobody took. A quiet message asks for nothing and
    // an answer is bound to an ask, so neither is entered. The proposal
    // entered above is not entered here, since the tick sends it again by
    // itself and the model would send it a second time. The save is
    // attempted as the one above is, so the send stands where it fails.
    if (!quiet && !answers && !enteredAsProposal) {
      noteSentRecord(sess.state, { id, key: inboxKey(persona, sess.mySessionId, seq), target: persona, writer: sess.mySessionId, at: Date.now(), text });
      try { await persist(); } catch { /* persist could not read or write the store; the entry waits in memory */ }
    }
    if (!targetOwned) {
      return { result: `Message written to ${persona} (id: ${id}, ${quiet ? "quiet, " : ""}pending: no live session owns '${persona}', so the record waits until a session owning that persona drains it; agentic_inbox on '${persona}' reads its state)` };
    }
    if (quiet) {
      return { result: `Message sent to owner of ${persona} (id: ${id}, quiet: the record opens no turn; the owner's plugin takes it at its next quiet tick or inside a running turn, and the owner's model reads it at a tool call of the owner's running turn where one is open, and otherwise of the next turn something else opens; it is not replied to and owes no agentic_resolve, and one not read within 24 hours of being taken is dropped)` };
    }
    return { result: `Message sent to owner of ${persona} (id: ${id}${urgent ? ", urgent: delivered inside the owner's running turn if one is in flight" : ", delivered on the owner's next quiet tick or as its running turn ends, each further waiting message following as the previous delivery turn ends, or, unless it is labelled COORDINATOR or WORKER under the architect persona at delivery, into a turn already running once it has waited past the break-in bound; a delivery on the wait alone is not replied to, and the owner closes the record with agentic_resolve"})` };
  }

  // D2: Serve agentic_inbox (replies from the owner of a persona)
  // Plan D2: agentic_inbox(persona?). The target is the persona argument
  // when given, else sess.persona, under the same guard and reach rule as
  // agentic_say; no identity switch, no claim written.
  if ((e as any).tool === "mcp__personas__agentic_inbox") {
    const targetOrDeny = targetPersonaOf((e as any).persona, sess.persona);
    if ("deny" in targetOrDeny) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_inbox: ${targetOrDeny.deny}` };
    }
    const persona = targetOrDeny.persona;
    // An owner aiming at its own persona, bare or by name, gets the list of
    // records that wait for it. Each entry is built from picked fields and
    // never holds the record's text: the list leaves that text to delivery,
    // whose label gives it its standing. The call writes
    // nothing and counts no tool error.
    if (sess.isOwner && persona === sess.persona) {
      // A record is listed only where delivery would accept its id and its
      // time is a finite number, so store data of another shape never
      // reaches the result. The empty text passed here satisfies
      // deliveryRecordProblem's text half, so the check applies its id half
      // alone. The sort runs again after the filter, since the store's sort
      // by time leaves the good records out of order around a record whose
      // time is not a number.
      const pending = (await listInboxRecords(commonsStore(), persona))
        .filter((rec) => rec.status === "pending" && deliveryRecordProblem({ id: rec.id, text: "" }) === null && Number.isFinite(rec.at))
        .sort((a, b) => a.at - b.at);
      const now = Date.now();
      let personaOfSender: (sid: string) => string = () => "unknown";
      // The live claims come from readAllEntries and liveClaimsOf, not
      // readAllClaims, since readAllClaims deletes stale commons entries and
      // this call writes nothing. A sender with no live claim reads unknown.
      if (pending.length > 0) {
        try {
          const claims = liveClaimsOf(await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now), sess.staleAfterMs, now);
          personaOfSender = (sid) => senderPersonaOf(claims, sid) ?? "unknown";
        } catch { /* claims read failed; every sender reads unknown */ }
      }
      const waiting = pending.map((rec) => ({
        id: rec.id,
        from: personaOfSender(rec.from),
        at: rec.at,
        ageMs: Math.max(0, now - rec.at),
        ...(rec.urgent === true ? { urgent: true } : {}),
        ...(isQuietRecord(rec) ? { quiet: true } : {}),
      }));
      const note = "Each record's text arrives by delivery, and naming another persona reads the state of the records this session sent it. Each from names the sender's persona for reading only and is not the label the record is delivered under.";
      return { result: JSON.stringify({ waiting, count: waiting.length, note }, null, 2) };
    }
    const mayReach = await mayReachPersona(commonsStore(), liveness(), persona, sess.mySessionId, coordinatorPersona, architectPersona, sess.staleAfterMs);
    if (!mayReach) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_inbox cannot reach '${persona}': this session holds no live reader claim on it and does not hold the '${coordinatorPersona}' persona, and ${reachDenyTail(persona, "read")}.` };
    }
    // D2: List inbox records for the target persona, filtered to the caller's messages
    const allRecords = await listInboxRecords(commonsStore(), persona);
    const myRecords = allRecords.filter((rec) => rec.from === sess.mySessionId);
    // D2: Append open asks for this persona
    const allAsks = await listAskRecords(commonsStore(), persona);
    // Every record, answer record, reply and open ask this result prints is
    // shown through shownRecordOf: one whose text sits in a body file is
    // printed with its text put back and no bodies, or as stored with
    // bodyFault where the body cannot be read, and one kept inline as stored.
    const openAsks = await Promise.all(allAsks.filter((ask) => ask.status === "open").map((ask) => shownRecordOf(host(), persona, ask, "ask")));
    // Plan item 8.3: the owner's commons entry carries turnStartedAt while
    // a turn runs. A record still pending behind that turn is reported as
    // deferred, with how long the turn has run, so the sender knows the
    // message is held rather than lost. The stamp alone is not enough: an
    // owner killed mid-turn never clears it, so the report also requires
    // the entry's lastSeen within staleAfterMs of now, since a stale owner
    // is dead rather than busy. The commons store is machine-global, so a
    // reader in another working directory sees the same entry. The heartbeat
    // file cannot give it that: it sits in one session's own launch directory.
    let ownerTurnStartedAt: number | null = null;
    // The owner's launch directory rides on the result too, so a
    // coordinator in another repository knows where the worker's own
    // store file sits without asking for it in a record.
    let ownerWorkdir: string | null = null;
    try {
      const holder = await readHolderMeta(commonsStore(), liveness(), `persona:${persona}`, sess.staleAfterMs);
      if (holder) { ownerTurnStartedAt = holder.turnStartedAt; ownerWorkdir = holder.workdir; }
    } catch { /* commons read failed; report records without the deferred view */ }
    // The answers to the caller's records, read from the inbox of the named
    // persona this session owns and no other: the architect's answer leg
    // stamps answersRecord on the record it writes there, and the sender
    // reads that record here at once rather than at the turn boundary that
    // delivers it. The persona is the session's own ownership under the
    // claims, as agentic_resolve's push reads it, never the tool's persona
    // argument, so a session that merely reads or reaches a persona lists
    // no inbox but its own. A session owning only the default persona, or
    // none, gets no field, and so does one whose own name fails the name
    // rule, since that name is store data on its way into a key. A failed
    // read leaves the field off every record.
    const answersById = new Map<string, { id: string; at: number; status: InboxRecord["status"]; text?: string; bodies?: InboxRecord["bodies"]; bodyFault?: string }[]>();
    try {
      const ownPersona = senderPersonaOf(await readAllClaims(commonsStore(), liveness(), sess.staleAfterMs), sess.mySessionId);
      if (ownPersona !== null && ownPersona !== "default" && personaNameProblem(ownPersona) === null) {
        const answers = (await listInboxRecords(commonsStore(), ownPersona))
          .filter((answer) => typeof answer.answersRecord === "string" && answer.answersRecord !== "");
        const shownAnswers = await Promise.all(answers.map((answer) => shownRecordOf(host(), ownPersona, answer, "inbox") as Promise<InboxRecord & { bodyFault?: string }>));
        answers.forEach((answer, at) => {
          const shown = shownAnswers[at];
          const list = answersById.get(answer.answersRecord as string) ?? [];
          list.push(shown.bodyFault === undefined
            ? { id: answer.id, at: answer.at, status: answer.status, text: shown.text }
            : { id: answer.id, at: answer.at, status: answer.status, text: shown.text, bodies: shown.bodies, bodyFault: shown.bodyFault });
          answersById.set(answer.answersRecord as string, list);
        });
        for (const list of answersById.values()) list.sort((a, b) => a.at - b.at);
      }
    } catch { /* commons read failed; report records without their answers */ }
    // Attach replies to records, the answers to answered ones, and the
    // deferred view to pending ones. The readAt stamp below is for the
    // window roll and not the reader, so the result leaves it out and a
    // stamped record reads as it did unstamped.
    const withReplies = await Promise.all(myRecords.map(async (rec) => {
      const reply = await readReplyRecord(commonsStore(), persona, rec.id);
      const shown = { ...(await shownRecordOf(host(), persona, rec, "inbox") as InboxRecord & { bodyFault?: string }) };
      delete shown.readAt;
      // A reply is printed as its text, or, where its body cannot be read,
      // as the stored reply with bodyFault.
      const replyShown = reply ? await shownRecordOf(host(), persona, reply, "reply") as ReplyRecord & { bodyFault?: string } : null;
      const replyField = replyShown === null ? null : replyShown.bodyFault === undefined ? replyShown.text : replyShown;
      const answerRecords = answersById.get(rec.id);
      const base = { ...(replyShown !== null ? { ...shown, reply: replyField } : shown), ...(answerRecords === undefined ? {} : { answerRecords }) };
      if (rec.status === "pending" && ownerTurnStartedAt !== null) {
        return { ...base, deferred: true, turnRunningMs: Math.max(0, Date.now() - ownerTurnStartedAt) };
      }
      return base;
    }));
    const result = JSON.stringify({ inbox: withReplies, asks: openAsks, ...(ownerWorkdir !== null ? { workdir: ownerWorkdir } : {}) }, null, 2);
    // A resolved or skipped record this call returned is stamped readAt,
    // which lets the owner's window roll take it: until then the roll keeps
    // it, so the resolution or the skip's note waits for its sender rather
    // than rolling unread. The file's one-writer rule holds: this session
    // wrote the record, so the sender stamps its own record here, and the
    // owner alone advances its status. Each stamp re-reads the record and
    // writes only where it is still closed the same way and unstamped.
    // Three owner writes can land between a read and
    // a set. The owner's reply filing reads and re-sets a resolved record and
    // can drop a stamp written between its read and its set; the record then
    // waits for the next call or the TTL sweep. The owner's agentic_resolve
    // writes noteSentAs after its push, and a stamp whose re-read precedes
    // that write and whose set follows it drops noteSentAs. The record still
    // rolls, since readAt is set, and the roll is noteSentAs's only reader.
    // A sweep or roll that deletes the record between the re-read and the
    // set has the set write it back, so a later roll or sweep logs it to the
    // channel log a second time. A failed read or set leaves that record as
    // it was, and the call logs one inbox_read_stamp_failed however many
    // failed, then returns its result.
    const store = commonsStore();
    let stampsTried = 0;
    let stampFailures = 0;
    let firstStampError: unknown = undefined;
    const stampable = (status: InboxRecord["status"]): boolean => status === "resolved" || status === "skipped";
    for (const rec of myRecords) {
      if (!stampable(rec.status) || rec.readAt !== undefined || !rec.key) continue;
      stampsTried++;
      try {
        const again = parseStoreRecord<InboxRecord>(await store.get(rec.key));
        if (again !== null && again.status === rec.status && again.readAt === undefined) {
          again.readAt = Date.now();
          await store.set(rec.key, again);
        }
      } catch (err) {
        stampFailures++;
        if (firstStampError === undefined) firstStampError = err;
      }
    }
    if (stampFailures > 0) {
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "worker",
        action: "inbox_read_stamp_failed",
        detail: `readAt not written on ${stampFailures} of ${stampsTried} resolved or skipped records to '${persona}': ${boundedText(safeErrorText(firstStampError))}`,
      });
      // Attempted rather than depended on: the stamp is for the roll, so a
      // refused persist leaves the line in memory for the next write.
      try { await persist(); } catch { /* persist could not read or write the store; the decision waits in memory */ }
    }
    return { result };
  }

  // Section 3: serve fleet_status (one row per roster persona: what the
  // process keeper last decided for it and what its commons entry says).
  // Read-only: the roster, each persona's keeper state and goal store and
  // the commons entries are read, and nothing is written, created or deleted. The
  // commons entries are read once, before the reach check, and serve both:
  // the claims readAllClaims would return are derived from them, which
  // keeps the read-only promise, since readAllClaims collects stale entries
  // on its own read and those entries are what a stopped persona's
  // heartbeat age is read from.
  if ((e as any).tool === "mcp__personas__fleet_status") {
    const now = Date.now();
    // Every commons entry on the machine, read without readAllClaims'
    // staleness filter and without the garbage collection it performs on its
    // own read: the fleet report writes and deletes nothing, and a persona
    // whose heartbeat has stopped is exactly what it exists to show.
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    // The reach rule with the coordinator persona as the target, narrowed
    // to the two standings that read fleet state: holding that persona, or
    // holding a live reader claim on it. deliveryGroundIn decides its legs
    // here; the worker leg, a session owning a named persona of its own,
    // reaches the coordinator persona to send it a record and is not a
    // standing to read the fleet from, so its WORKER ground is refused. The
    // answer leg reads no records here, since no ground it alone admits is
    // one this check accepts.
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    const mayRead = "ground" in ground && (ground.ground === "COORDINATOR" || ground.ground === `READER:${coordinatorPersona}`);
    if (!mayRead) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return { deny: `fleet_status cannot read the fleet: the plugin's reach rule admits two standings to fleet state, holding the '${coordinatorPersona}' persona and holding a live reader claim on it, and this session holds ${standing}. A WORKER ground, which a session owning a named persona of its own holds, is refused here: it reaches '${coordinatorPersona}' to send it a record, and a record is a write to one inbox where fleet state is every persona's health.` };
    }
    // The reading itself is readFleetRows, shared with the controller
    // tick's fleet watcher, so the tool and the watcher cannot drift on
    // what a row says. This handler adds the staleness bound the ages in
    // it were read against.
    const report = await readFleetRows(host(), fleetRoster, entries, sess.staleAfterMs, now);
    // Each row's stalled goal entries, read here and never in readFleetRows:
    // this is one read of each store file the roster's personas work in,
    // shared by the personas of one directory through `storeReads`, which
    // lives for this call alone. The tick's watcher never opens those files,
    // and text out of them reaches a tool result alone, never a prompt the
    // plugin submits.
    const storeReads: FleetStoreReads = new Map();
    const rows = [];
    for (const row of report.rows) {
      rows.push({ ...row, ...(await readFleetStalls(host(), report.workdir.get(row.name) ?? null, row.name, now, storeReads)) });
    }
    return { result: JSON.stringify({
      roster: report.roster,
      staleAfterMs: sess.staleAfterMs,
      rows,
      ...(report.problem !== undefined ? { problem: fleetLineText(report.problem) } : {}),
      ...(report.problems !== undefined ? { problems: report.problems.map(fleetLineText) } : {}),
    }, null, 2) };
  }

  // Serve fleet_restart (the coordinator restarts another persona).
  // The request is a file in the target's run directory, which that
  // persona's supervisor reads as the same fact as its store's
  // restart_requested (bin/supervise-restart-request.mjs), so no session
  // writes into a store another session owns. That supervisor writes the
  // same file itself in three cases: with the reason "plugin unloaded"
  // where Claude Code's debug log says its child's personas plugin is gone,
  // with the reason "plugin silent" where the child answered the
  // supervisor's final ask while its heartbeat and its probe stayed silent
  // (both bin/supervise-plugin-unload.mjs), and with the reason "relay not
  // attached" where the child's session did not attach to the Channels relay
  // (bin/supervise-relay-attach.mjs). So the fifteen-minute refusal below
  // also holds over a request the supervisor wrote. The refusals are a closed set,
  // checked in this order, and each one writes nothing. The ground is the
  // one the reach rule computes for fleet_status, narrowed to COORDINATOR
  // alone, since a reader claim reads the fleet without steering it. That
  // ground fences this tool and not the file: every persona runs as the
  // operator's own account, so any local process can write restart.request
  // directly, the same boundary the persona store already sits inside.
  if ((e as any).tool === "mcp__personas__fleet_restart") {
    const now = Date.now();
    const target = String((e as any).persona || "").trim();
    const reason = headPoints(String((e as any).reason || "").trim(), FLEET_RESTART_REASON_MAX);
    // The caller's own argument, as every refusal and the result echo it.
    const shown = boundedText(bracketSafeText(target));
    const refuse = (why: string) => {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `fleet_restart refused: ${why}` };
    };
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    if (!("ground" in ground) || ground.ground !== COORDINATOR_GROUND) {
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return refuse(`only the session holding the '${coordinatorPersona}' persona may restart another persona, and this session holds ${standing}.`);
    }
    if (fleetRoster === "") {
      return refuse("the plugin's fleetRoster setting names no roster file, so there is no persona to restart.");
    }
    let roster: unknown;
    try {
      roster = await readRosterFile(host(), fleetRoster);
    } catch (err) {
      return refuse(`the roster '${fleetRoster}' could not be read or parsed: ${boundedText(safeErrorText(err))}`);
    }
    if (!Array.isArray(roster)) {
      return refuse(`the roster '${fleetRoster}' does not hold a JSON array of persona entries.`);
    }
    // The first entry under the name, as the fleet reading gives the first
    // one a row and reports a repeat as a problem.
    const entry = (roster as unknown[]).find((candidate) => {
      const name = ((candidate ?? {}) as RosterEntry).name;
      return typeof name === "string" && name.trim() === target;
    }) as RosterEntry | undefined;
    if (entry === undefined) {
      return refuse(`the roster '${fleetRoster}' carries no entry named '${shown}'.`);
    }
    if (entry.enabled !== true) {
      return refuse(`the roster entry for '${shown}' is not enabled, and only a persona the roster enables is restarted.`);
    }
    if (target === sess.persona) {
      return refuse(`'${shown}' is this session's own persona, whose restart lever is supervisor_restart.`);
    }
    const runDir = rosterRunDir(entry);
    const runDirExists = runDir !== null && await fsExists(runDir).catch(() => false);
    if (runDir === null || !runDirExists) {
      return refuse(runDir === null
        ? `the roster entry for '${shown}' names neither a run directory nor a working directory, so there is nowhere to write the request.`
        : `the run directory '${runDir}' for '${shown}' does not exist.`);
    }
    // A request the supervisor would read as no request is no request here
    // either: one that does not parse, carries no numeric at, or is dated
    // ahead of this clock is overwritten rather than holding the lever off.
    const requestPath = `${runDir}/restart.request`;
    let standingAt: number | null = null;
    try {
      if (await fsExists(requestPath)) {
        const parsed = JSON.parse(stripBom(String(await fsRead(requestPath))));
        const at = parsed !== null && typeof parsed === "object" ? (parsed as { at?: unknown }).at : undefined;
        if (typeof at === "number" && Number.isFinite(at) && at <= now) standingAt = at;
      }
    } catch { /* an unreadable request is treated as absent and overwritten */ }
    if (standingAt !== null && now - standingAt < FLEET_RESTART_MIN_INTERVAL_MS) {
      return refuse(`a restart.request for '${shown}' was written ${Math.floor((now - standingAt) / 1000)} seconds ago, and a second request inside fifteen minutes of the first is refused.`);
    }
    // One write rather than a temporary file renamed over the target, since
    // the host's filesystem has no rename. A supervisor that reads the file
    // mid-write parses a truncated object as no request and reads the whole
    // file at its next poll.
    try {
      await fsWrite(requestPath, JSON.stringify({ at: now, by: sess.persona, reason }));
    } catch (err) {
      return refuse(`the request file '${requestPath}' could not be written: ${boundedText(safeErrorText(err))}`);
    }
    return { result: `Restart requested for '${shown}': where its supervisor is running, it stops the child at its next poll and lets a running turn end first, and the persona starts again, on the installed build where its keeper can hand the persona off. Where none is running, the next child launched for that persona starts after the request and reads it as served.` };
  }

  // Serve fleet_interrupt (the coordinator ends another persona's running
  // turn in place, keeping its conversation). Clones fleet_restart's gates
  // above in the same order, minus the fifteen-minute interval refusal:
  // interrupt.request carries no lever a second write could jam, since the
  // supervisor's own served-time record is what makes one request send one
  // interrupt, not this tool. The ground, the roster read and the run
  // directory check are the same rule for the same reason fleet_restart's
  // comment gives: every persona runs as the operator's own account, so
  // this tool's ground fences the tool, not the file.
  if ((e as any).tool === "mcp__personas__fleet_interrupt") {
    const now = Date.now();
    const target = String((e as any).persona || "").trim();
    const reason = headPoints(String((e as any).reason || "").trim(), FLEET_RESTART_REASON_MAX);
    const shown = boundedText(bracketSafeText(target));
    const refuse = (why: string) => {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `fleet_interrupt refused: ${why}` };
    };
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    if (!("ground" in ground) || ground.ground !== COORDINATOR_GROUND) {
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return refuse(`only the session holding the '${coordinatorPersona}' persona may interrupt another persona's child, and this session holds ${standing}.`);
    }
    if (fleetRoster === "") {
      return refuse("the plugin's fleetRoster setting names no roster file, so there is no persona to interrupt.");
    }
    let roster: unknown;
    try {
      roster = await readRosterFile(host(), fleetRoster);
    } catch (err) {
      return refuse(`the roster '${fleetRoster}' could not be read or parsed: ${boundedText(safeErrorText(err))}`);
    }
    if (!Array.isArray(roster)) {
      return refuse(`the roster '${fleetRoster}' does not hold a JSON array of persona entries.`);
    }
    const entry = (roster as unknown[]).find((candidate) => {
      const name = ((candidate ?? {}) as RosterEntry).name;
      return typeof name === "string" && name.trim() === target;
    }) as RosterEntry | undefined;
    if (entry === undefined) {
      return refuse(`the roster '${fleetRoster}' carries no entry named '${shown}'.`);
    }
    if (entry.enabled !== true) {
      return refuse(`the roster entry for '${shown}' is not enabled, and only a persona the roster enables is interrupted.`);
    }
    if (target === sess.persona) {
      return refuse(`'${shown}' is this session's own persona.`);
    }
    const runDir = rosterRunDir(entry);
    const runDirExists = runDir !== null && await fsExists(runDir).catch(() => false);
    if (runDir === null || !runDirExists) {
      return refuse(runDir === null
        ? `the roster entry for '${shown}' names neither a run directory nor a working directory, so there is nowhere to write the request.`
        : `the run directory '${runDir}' for '${shown}' does not exist.`);
    }
    const requestPath = `${runDir}/interrupt.request`;
    try {
      await fsWrite(requestPath, JSON.stringify({ at: now, by: sess.persona, reason }));
    } catch (err) {
      return refuse(`the request file '${requestPath}' could not be written: ${boundedText(safeErrorText(err))}`);
    }
    return { result: `Interrupt requested for '${shown}': where its supervisor is running, it relays the request to the child's holder at its next poll, and the holder relays the interrupt to the child at its own next poll, up to about 12 seconds after this call at the plugin's default poll intervals. The turn ends keeping the conversation. Where no turn begun at or before this call is running, the supervisor records the request served without relaying it instead. A message sent with agentic_say afterwards arrives as that persona's next prompt.` };
  }

  // Serve fleet_add (the coordinator adds a persona to the roster). The
  // ground is fleet_restart's, the coordinator ground alone, and it fences
  // the tool and not the file for the reason that handler's comment gives.
  // The refusals are a closed set, checked in this order, and each one
  // writes nothing: the ground, the setting, the roster read, a name an
  // entry already carries, the caller's own persona, the entry's own fields
  // through validateRosterEntry, an engine of claude-code where the caller's
  // own entry names claude-sdk, and for an entry carrying repo, the
  // repository an enabled entry already carries, a working directory that
  // exists and cannot be listed as a directory or is a directory with
  // anything in it, and a run directory that is missing or inside the
  // working directory. The entries already in the roster are read for the
  // cross-entry rules and never re-validated, so a legacy entry a hand edit
  // left loose blocks no add. The write is
  // writeRoster's backup and then the roster, and a failure there is a
  // refusal after the fact that says whether the backup was written.
  if ((e as any).tool === "mcp__personas__fleet_add") {
    const now = Date.now();
    // The entry's fields are the call's arguments: the tool takes no key of
    // its own beyond the roster field list.
    const input = toolCallInputOf(e);
    const refuse = (why: string) => {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `fleet_add refused: ${why}` };
    };
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    if (!("ground" in ground) || ground.ground !== COORDINATOR_GROUND) {
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return refuse(`only the session holding the '${coordinatorPersona}' persona may add a persona to the roster, and this session holds ${standing}.`);
    }
    if (fleetRoster === "") {
      return refuse("the plugin's fleetRoster setting names no roster file, so there is no roster to add to.");
    }
    // The text is read once, and writeRoster writes this same text as the
    // backup, so the backup holds the roster these checks ran over.
    let currentText: string;
    let roster: unknown;
    try {
      currentText = String(await host().readFile(fleetRoster));
      roster = JSON.parse(stripBom(currentText));
    } catch (err) {
      return refuse(`the roster '${fleetRoster}' could not be read or parsed: ${boundedText(safeErrorText(err))}`);
    }
    if (!Array.isArray(roster)) {
      return refuse(`the roster '${fleetRoster}' does not hold a JSON array of persona entries.`);
    }
    const existing = roster as unknown[];
    // The two name checks read the name as given, ahead of the field rules,
    // so a name that is not a string reaches validateRosterEntry's refusal.
    // Those two refusals echo the name bracket-safed and bounded. The
    // validator's refusal is echoed bounded and not bracket-safed, so an
    // unknown key's name reaches the caller as given. The own-persona compare
    // takes rosterNameTaken's ASCII case fold.
    const givenName = typeof input.name === "string" ? input.name : null;
    const shown = givenName === null ? "" : boundedText(bracketSafeText(givenName));
    if (givenName !== null && rosterNameTaken(existing, givenName)) {
      return refuse(`the roster '${fleetRoster}' already carries an entry named '${shown}', enabled or not, compared ignoring letter case as the task registration reads names.`);
    }
    if (givenName !== null && asciiLower(givenName) === asciiLower(sess.persona)) {
      return refuse(`'${shown}' is this session's own persona.`);
    }
    // Where this session's own entry, the first whose name matches its persona
    // under rosterNameTaken's fold, names engine claude-sdk, the new entry
    // starts through the Agent SDK too: one naming no engine is written with
    // claude-sdk, and one naming claude-code is refused, so a persona added on
    // a sandbox never starts on headless Claude Code. Any other caller's
    // entry leaves the engine as the call gives it.
    const own = existing.find((x) => typeof x === "object" && x !== null && typeof (x as { name?: unknown }).name === "string" && asciiLower((x as { name: string }).name) === asciiLower(sess.persona));
    const onSdk = own !== undefined && (own as { engine?: unknown }).engine === "claude-sdk";
    const validated = validateRosterEntry(onSdk && !("engine" in input) ? { ...input, engine: "claude-sdk" } : input, fleetRoster, existing);
    if (!validated.ok) {
      return refuse(`the entry breaks a roster rule: ${boundedText(validated.refusal)}.`);
    }
    const entry = validated.entry;
    if (onSdk && entry.engine === "claude-code") {
      return refuse("this session's own roster entry names engine 'claude-sdk', so a persona on this roster starts through the Agent SDK, and an entry naming engine 'claude-code' would start headless; name no engine, or 'claude-sdk'.");
    }
    // Every value echoed from here on, save the goal block's texts, has passed
    // the validator's text rule, so it carries no control character and no
    // double quote. The goal texts may carry either. The glob rule
    // refuses only `*`, `?` and `[`, so a `]` passes, and model, which that
    // rule skips, keeps its `[..]` suffix. The success result echoes
    // JSON.stringify(entry) with no bracket-safing.
    if (entry.repo !== undefined) {
      if (rosterRepoTaken(existing, entry.repo)) {
        return refuse(`an enabled entry in the roster already carries the repository '${entry.repo}', and the fleet runs one worker per repository.`);
      }
      // A path that exists is refused where its listing rejects or answers
      // anything but an array, since it then cannot be listed as a
      // directory, and where its listing names anything at all.
      let present: boolean;
      try {
        present = await host().fileExists(entry.workdir);
      } catch {
        return refuse(`the workdir '${entry.workdir}' could not be checked, and the workdir of an entry carrying repo must be absent or an empty directory.`);
      }
      if (present) {
        let listed: unknown;
        try {
          listed = await host().listDir(entry.workdir);
        } catch {
          listed = null;
        }
        if (!Array.isArray(listed)) {
          return refuse(`the workdir '${entry.workdir}' exists and cannot be listed as a directory, and the workdir of an entry carrying repo must be absent or an empty directory.`);
        }
        if (listed.length > 0) {
          return refuse(`the workdir '${entry.workdir}' is a directory that is not empty, and the workdir of an entry carrying repo must be absent or an empty directory.`);
        }
      }
      // The run directory would otherwise default to <workdir>/run, inside
      // the repository's working tree.
      if (entry.rundir === undefined) {
        return refuse("an entry carrying repo must name a rundir outside its workdir, and this one names none.");
      }
      if (rosterPathWithin(entry.rundir, entry.workdir)) {
        return refuse(`the rundir '${entry.rundir}' is inside the workdir '${entry.workdir}', and an entry carrying repo keeps its run directory outside the repository's working tree.`);
      }
    }
    const written = await writeRoster(host(), fleetRoster, [...existing, entry], currentText);
    if (!written.ok) {
      return refuse(`${boundedText(written.problem)}.`);
    }
    return { result: `Added '${entry.name}' to the roster '${fleetRoster}', with the roster's previous text in '${written.backupPath}'. The entry as written: ${JSON.stringify(entry)}. Where a fleet supervisor runs, it starts the persona within one tick, though for an entry carrying repo that tick first clones the repository, which can take up to the supervisor's clone limit, 30 minutes by default; where none runs, nothing starts until one does.` };
  }

  // Serve fleet_retire (the coordinator takes a persona out of service). The
  // ground is fleet_restart's, the roster is parsed as readRosterFile parses
  // it from a text read once and handed to writeRoster as the backup, and
  // the entry is found the way fleet_restart finds it, the first whose
  // trimmed name is the argument exactly. The refusals are a closed set,
  // checked in this order, and each one writes nothing: the ground, the
  // setting, the roster read, no such entry, an entry not enabled, the
  // caller's own persona, and a persona another enabled entry names in a
  // role field. The write is the whole array through writeRoster with that
  // one entry's enabled set to false in place, every other key and entry
  // carried through as parsed. The reason goes into the result alone, since
  // the roster carries no reason field.
  if ((e as any).tool === "mcp__personas__fleet_retire") {
    const now = Date.now();
    const target = String((e as any).persona || "").trim();
    const reason = headPoints(String((e as any).reason || "").trim(), FLEET_RESTART_REASON_MAX);
    const shown = boundedText(bracketSafeText(target));
    const refuse = (why: string) => {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `fleet_retire refused: ${why}` };
    };
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    if (!("ground" in ground) || ground.ground !== COORDINATOR_GROUND) {
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return refuse(`only the session holding the '${coordinatorPersona}' persona may retire a persona, and this session holds ${standing}.`);
    }
    if (fleetRoster === "") {
      return refuse("the plugin's fleetRoster setting names no roster file, so there is no persona to retire.");
    }
    let currentText: string;
    let roster: unknown;
    try {
      currentText = String(await host().readFile(fleetRoster));
      roster = JSON.parse(stripBom(currentText));
    } catch (err) {
      return refuse(`the roster '${fleetRoster}' could not be read or parsed: ${boundedText(safeErrorText(err))}`);
    }
    if (!Array.isArray(roster)) {
      return refuse(`the roster '${fleetRoster}' does not hold a JSON array of persona entries.`);
    }
    const existing = roster as unknown[];
    const entry = existing.find((candidate) => {
      const name = ((candidate ?? {}) as RosterEntry).name;
      return typeof name === "string" && name.trim() === target;
    }) as RosterEntry | undefined;
    if (entry === undefined) {
      return refuse(`the roster '${fleetRoster}' carries no entry named '${shown}'.`);
    }
    if (entry.enabled !== true) {
      return refuse(`the roster entry for '${shown}' is not enabled, so there is nothing to retire.`);
    }
    // The own-persona compare takes rosterNameTaken's ASCII case fold.
    if (asciiLower(target) === asciiLower(sess.persona)) {
      return refuse(`'${shown}' is this session's own persona, whose lever is supervisor_shutdown.`);
    }
    // Each role field is read the way the keeper hands it to the launch.
    // Build-SupervisorInvocation (bin/keeper-functions.ps1) skips a
    // value that is null or whitespace-only and passes any other value as
    // its string, untrimmed. bin/agentic-common.sh emit_settings_json then
    // reads an unset COORDINATOR_PERSONA as coordinator (:342), so a blank
    // coordinatorPersona names coordinator here. architectPersona,
    // liaisonPersona and roadmapPersona take no default there, so a blank one
    // names no persona.
    // The shell compares the role names with `=`, exact and case-sensitive,
    // so the compare here is too.
    for (const other of existing) {
      if (other === entry || typeof other !== "object" || other === null) continue;
      const fields = other as Record<string, unknown>;
      if (fields.enabled !== true) continue;
      for (const field of ["coordinatorPersona", "architectPersona", "liaisonPersona", "roadmapPersona"]) {
        const value = fields[field];
        const blank = value === null || value === undefined || String(value).trim() === "";
        const omitted = blank && field === "coordinatorPersona";
        if (blank && !omitted) continue;
        const named = omitted ? "coordinator" : String(value);
        if (named !== target) continue;
        const otherName = typeof fields.name === "string" ? boundedText(bracketSafeText(fields.name)) : "(no name)";
        const how = omitted ? " by leaving the field out or blank, which the launch reads as 'coordinator'" : "";
        return refuse(`the enabled entry '${otherName}' names '${shown}' as its ${field}${how}, so retiring it would leave that entry naming a seat no enabled persona holds.`);
      }
    }
    const updated = existing.map((candidate) => (candidate === entry ? { ...(candidate as Record<string, unknown>), enabled: false } : candidate));
    const written = await writeRoster(host(), fleetRoster, updated, currentText);
    if (!written.ok) {
      return refuse(`${boundedText(written.problem)}.`);
    }
    const because = reason === "" ? "" : ` The reason given: ${bracketSafeText(reason)}.`;
    return { result: `Retired '${shown}': its entry in the roster '${fleetRoster}' now reads enabled false, with the roster's previous text in '${written.backupPath}'. Where a fleet supervisor runs, it writes a stop request at its next tick, and the persona's supervisor asks the persona to stop at its next poll. The ask is delivered at the first controller tick that finds the persona idle. A persona that has not stopped 20 minutes after the ask, the default wait, is stopped through the stop phases. Once it has stopped, fleet_remove takes the disabled entry out of the roster. This tool touches no run directory, store or goal tree.${because}` };
  }

  // Serve fleet_remove (the coordinator takes a stopped, retired persona's
  // entry out of the roster). The ground, the roster read once and handed to
  // writeRoster as the backup, the lookup and the role-field reading are
  // fleet_retire's. The refusals are a closed set, checked in this order, and
  // each one writes nothing: the ground, the setting, the roster read, no
  // such entry, an entry whose enabled is true, a persona another entry
  // names in a role field, no row for the persona in the fleet reading, a live
  // claim on the persona, a persona not shown stopped, and a failed write,
  // reported as fleet_retire reports one.
  // An enabled value other than true is not enabled, as fleet_retire reads it.
  // The role check reads every other entry, enabled or not, since a disabled
  // entry naming a removed persona would name a seat the roster no longer
  // carries once it is enabled again.
  // The claim and the stop are read from the persona's row in readFleetRows,
  // the reading fleet_status serves, so the two cannot differ on whether a
  // persona is up. A persona is shown stopped in three cases alone: its run
  // directory does not exist, since no keeper runs without one; its keeper
  // standing is held, which a keeper.hold or keeper.park marker gives; or its
  // commons entry has aged out of the store, the reading under which
  // fleet_status calls a disabled row healthy, over the keeper standing
  // stopped, a signalled exit after which the keeper left without
  // relaunching. Where the run
  // directory exists and holds no hold or park marker, every other standing
  // refuses. A ladder standing (backing off or relaunching) refuses, since
  // its keeper may be asleep before a relaunch and reads neither the roster
  // nor a marker when it wakes. An unknown standing refuses, an unreadable
  // marker and an unwritten keeper.json among them: bin/Start-Persona.ps1
  // writes that file only once the supervisor returns, so a keeper on its
  // first launch reads the same as one that stopped before its loop, and
  // nothing read here tells the two apart. The ladder refusal and the
  // unwritten keeper.json refusal name a keeper.hold marker as what shows the
  // persona held. Under no live claim a row's action is its keeper standing
  // (fleetActionOf), so the action is read as the standing.
  // The stop proof reads the roster array this handler parsed, so the roster
  // file is read once. A run directory whose existence check throws is not
  // shown absent.
  // The roster is a file every persona of the fleet can write, so every
  // roster-supplied string in a refusal or the result is bracket-safed and
  // bounded, the printed entry each string value of it; the printed entry's
  // keys are bracket-safed and never cut.
  // The tool deletes nothing, takes no lock, and writes to no store, goal
  // tree, working directory or run directory; the roster and its backup are
  // its only writes.
  if ((e as any).tool === "mcp__personas__fleet_remove") {
    const now = Date.now();
    const target = String((e as any).persona || "").trim();
    const reason = headPoints(String((e as any).reason || "").trim(), FLEET_RESTART_REASON_MAX);
    const shown = boundedText(bracketSafeText(target));
    const refuse = (why: string) => {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `fleet_remove refused: ${why}` };
    };
    const entries = await readAllEntries(commonsStore(), liveness(), sess.staleAfterMs, now);
    const ground = deliveryGroundIn(liveClaimsOf(entries, sess.staleAfterMs, now), coordinatorPersona, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records: [] });
    if (!("ground" in ground) || ground.ground !== COORDINATOR_GROUND) {
      const standing = "ground" in ground ? `the ground '${ground.ground}'` : "no ground on that persona at all";
      return refuse(`only the session holding the '${coordinatorPersona}' persona may remove a persona's roster entry, and this session holds ${standing}.`);
    }
    if (fleetRoster === "") {
      return refuse("the plugin's fleetRoster setting names no roster file, so there is no entry to remove.");
    }
    let currentText: string;
    let roster: unknown;
    try {
      currentText = String(await host().readFile(fleetRoster));
      roster = JSON.parse(stripBom(currentText));
    } catch (err) {
      return refuse(`the roster '${fleetRoster}' could not be read or parsed: ${boundedText(safeErrorText(err))}`);
    }
    if (!Array.isArray(roster)) {
      return refuse(`the roster '${fleetRoster}' does not hold a JSON array of persona entries.`);
    }
    const existing = roster as unknown[];
    const entry = existing.find((candidate) => {
      const name = ((candidate ?? {}) as RosterEntry).name;
      return typeof name === "string" && name.trim() === target;
    }) as RosterEntry | undefined;
    if (entry === undefined) {
      return refuse(`the roster '${fleetRoster}' carries no entry named '${shown}'.`);
    }
    if (entry.enabled === true) {
      return refuse(`the roster entry for '${shown}' reads enabled true, so the persona is still in service: retire it first with fleet_retire, and remove the entry once the persona has stopped.`);
    }
    for (const other of existing) {
      if (other === entry || typeof other !== "object" || other === null) continue;
      const fields = other as Record<string, unknown>;
      for (const field of ["coordinatorPersona", "architectPersona", "liaisonPersona", "roadmapPersona"]) {
        const value = fields[field];
        const blank = value === null || value === undefined || String(value).trim() === "";
        const omitted = blank && field === "coordinatorPersona";
        if (blank && !omitted) continue;
        const named = omitted ? "coordinator" : String(value);
        if (named !== target) continue;
        const otherName = typeof fields.name === "string" ? boundedText(bracketSafeText(fields.name)) : "(no name)";
        const how = omitted ? " by leaving the field out or blank, which the launch reads as 'coordinator'" : "";
        const state = fields.enabled === true ? "enabled" : "disabled";
        return refuse(`the ${state} entry '${otherName}' names '${shown}' as its ${field}${how}, so removing it would leave that entry naming a persona the roster no longer carries.`);
      }
    }
    const report = await readFleetRows(host(), fleetRoster, entries, sess.staleAfterMs, now, { value: existing });
    const row = report.rows.find((candidate) => candidate.name === target);
    if (row === undefined) {
      return refuse(`the fleet reading gives '${shown}' no row, so neither its claim nor its stop can be read and the persona is not shown stopped.`);
    }
    if (row.claimHeld) {
      return refuse(`a live session holds the claim 'persona:${shown}', so the persona is still running.`);
    }
    const runDir = rosterRunDir(entry);
    if (runDir === null) {
      return refuse(`the roster entry for '${shown}' names neither a run directory nor a working directory, so the persona is not shown stopped.`);
    }
    const shownRunDir = boundedText(bracketSafeText(runDir));
    let runDirPresent: boolean;
    try {
      runDirPresent = await fsExists(runDir);
    } catch (err) {
      return refuse(`the run directory '${shownRunDir}' for '${shown}' could not be checked, so the persona is not shown stopped: ${boundedText(safeErrorText(err))}`);
    }
    // Under a run directory that exists and holds no hold or park marker, an
    // unknown standing refuses, an unreadable marker and an unwritten
    // keeper.json among them, and so does a ladder standing. A keeper.json
    // never written is a keeper on its first launch or one that stopped before
    // its loop, and a ladder keeper may be asleep before a relaunch; no reading
    // here tells either from a stopped keeper, so both refusals name the hold
    // marker that places it. Only the stopped standing reaches the commons
    // check below.
    if (runDirPresent && row.action !== "held") {
      const holdRoute = `a keeper.hold marker in '${shownRunDir}', placed once no keeper process runs for it, shows it held.`;
      if (row.action === "unknown") {
        const note = row.note === undefined ? "" : `: ${boundedText(bracketSafeText(row.note))}`;
        const route = row.keeperStateUnwritten ? ` A keeper that has written no keeper.json may still be on its first launch, which this tool cannot tell from one that stopped; ${holdRoute}` : "";
        return refuse(`the keeper standing for '${shown}' cannot be placed from its run directory, so the persona is not shown stopped${note.replace(/\.$/, "")}.${route}`);
      }
      if (row.action === "backing off" || row.action === "relaunching") {
        return refuse(`the keeper standing for '${shown}' reads '${row.action}', so its keeper may be asleep before a relaunch and reads neither the roster nor a marker when it wakes, and the persona is not shown stopped; ${holdRoute}`);
      }
      if (row.heartbeatAgeMs !== null) {
        return refuse(`'${shown}' is not shown stopped: its run directory '${shownRunDir}' holds no hold or park marker, and its commons entry, last seen ${Math.round(row.heartbeatAgeMs / 1000)} seconds ago, has not aged out of the store.`);
      }
    }
    const remaining = existing.filter((candidate) => candidate !== entry);
    const written = await writeRoster(host(), fleetRoster, remaining, currentText);
    if (!written.ok) {
      return refuse(`${boundedText(written.problem)}.`);
    }
    // The printed entry is a reading copy of what was removed, not an exact
    // one: <roster>.prev holds the exact earlier text until the next roster
    // write. The copy is never cut as a whole, since a cut leaves JSON that
    // does not parse. Each string value is bracket-safed, so a [ or ] reads
    // back as a parenthesis, and held to the free-text bound where it sits
    // instead, so the framing stays parseable and no roster text carries a
    // delivery bracket. Each key is bracket-safed and never cut, so no cut
    // folds two long keys sharing a head into one; keys that differ only in a
    // bracket the safing swaps can still fold, which only a hand edit writes.
    // The validator holds
    // every goal text under that bound, so a goal entry prints whole; the
    // bound cuts only a string field outside the goal block or one a hand
    // edit wrote. No later step cuts the result, since the engine stand-in's
    // tool server, which bounds every result it serves, refuses this tool.
    const printed = JSON.stringify(entry, (_key: string, value: unknown) => {
      if (typeof value === "string") return boundedText(bracketSafeText(value));
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [bracketSafeText(k), v]));
      }
      return value;
    });
    const workDir = report.workdir.get(row.name) ?? null;
    const workDirText = workDir === null ? "It names no working directory" : `This tool did not touch its working directory '${boundedText(bracketSafeText(workDir))}'`;
    const runDirText = runDirPresent ? `its run directory '${shownRunDir}' is on disk and untouched by this tool` : `its run directory '${shownRunDir}' does not exist`;
    const because = reason === "" ? "" : ` The reason given: ${bracketSafeText(reason)}.`;
    // The name is free only where no entry left in the roster takes it under
    // fleet_add's own case-folded compare, which a hand-edited twin can.
    const freeText = rosterNameTaken(remaining, target)
      ? `Another entry in the roster still takes the name '${shown}' under fleet_add's compare, which ignores letter case, so fleet_add refuses it.`
      : `The name '${shown}' is free for fleet_add.`;
    return { result: `Removed '${shown}' from the roster '${fleetRoster}', with the roster's previous text in '${written.backupPath}'. The entry as it stood: ${printed}. ${workDirText}, and ${runDirText}: this tool deleted nothing. ${freeText} fleet_status no longer lists this entry.${because}` };
  }

  // Section 12: serve agentic_resolve (the owner marks a record's work
  // finished or declined). Owner only, and only for a record listed under
  // the session's own persona, so a reader holding the persona cannot
  // resolve, and a record keyed to another persona does not resolve here.
  // A pending record has not been read, and a skipped record's writer is
  // gone, so neither has anything to resolve.
  if ((e as any).tool === "mcp__personas__agentic_resolve") {
    const persona = sess.persona;
    const given = String((e as any).id || "").trim();
    const outcome = (e as any).outcome as string | undefined;
    const note = typeof (e as any).note === "string" ? (e as any).note : "";
    if (!sess.isOwner) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_resolve is for the owner session only; a reader does not resolve the owner's records." };
    }
    // The note goes whole into the machine-global store, which every live
    // session rewrites and polls, so it is bounded here at the handler.
    if (note.length > FREE_TEXT_MAX) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `agentic_resolve note is ${note.length} characters; the bound is ${FREE_TEXT_MAX}. Shorten it.` };
    }
    if (!given) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_resolve requires a non-empty 'id'." };
    }
    if (outcome !== "done" && outcome !== "declined") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: "agentic_resolve requires 'outcome' of done or declined." };
    }
    const store = commonsStore();
    // addressedRecordOf reads the id as given and through the vault.
    // Everything below names the record by its own id, and the refusal names
    // the id as given.
    const target = addressedRecordOf(given, await listInboxRecords(store, persona));
    if (!target) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `no record '${given}' addressed to persona ${persona}. The store drops a record some hours after it is delivered. If the id is right and was sent to this persona, the record is gone: send the note with agentic_say.` };
    }
    const id = target.id;
    if (target.status === "pending") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `record '${id}' is still pending (not delivered yet); nothing to resolve.` };
    }
    if (target.status === "skipped") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `record '${id}' was skipped at delivery (the decision log names why); nothing to resolve.` };
    }
    if (target.status !== "delivered" && target.status !== "answered") {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `record '${id}' is already ${target.status} (${target.outcome ?? "no outcome"}).` };
    }
    const existing = await store.get(target.key);
    if (!existing) {
      setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
      return { deny: `record '${id}' left the store before it could be resolved.` };
    }
    const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
    // A non-empty note is pushed to the persona the sender's session owns, as
    // an ordinary record from this session. The claims and the ground are
    // read before the flip below: the answer leg opens only on a record of
    // the target's owner that is still delivered or answered, so an
    // architect reading after the flip would lose its answer stamp. A record
    // that is itself a pushed note pushes nothing, so a note exchange ends at
    // one hop. The push is attempted, not depended on: a read that throws
    // here leaves the resolve to land and is logged after it. The gate and
    // the pushed text read the trimmed note, as agentic_say reads its text,
    // so a whitespace-only note pushes nothing; the record keeps the note
    // as given.
    const pushNote = note.trim();
    let senderPersona: string | null = null;
    let pushAnswersRecord = false;
    let unpushed: string | null = null;
    let pushReadError: unknown = undefined;
    if (pushNote !== "") {
      if (typeof target.resolutionOf === "string" && target.resolutionOf !== "") {
        unpushed = "resolution_record";
      } else {
        try {
          const claims = await readAllClaims(store, liveness(), sess.staleAfterMs);
          const found = senderPersonaOf(claims, target.from);
          if (found === null) {
            unpushed = "no_persona";
          } else if (personaNameProblem(found) !== null) {
            // The name is store data; one that fails the name rule would key
            // the push under another persona's prefix.
            unpushed = "bad_name";
          } else if (target.from === sess.mySessionId) {
            // A record this session wrote itself, such as a plugin-composed
            // send, pushes nothing: deliveryGroundIn grants the coordinator
            // ground before it refuses a writer-owned target, so a push here
            // would land in this session's own turn.
            unpushed = "no_claim";
          } else {
            // The ground reads the claims already read above.
            const records = await architectLineRecords(store, claims, sess.mySessionId, architectPersona);
            const ground = deliveryGroundIn(claims, found, sess.mySessionId, coordinatorPersona, { persona: architectPersona, records });
            if ("ground" in ground) {
              senderPersona = found;
              pushAnswersRecord = ground.answersRecord !== undefined;
            } else {
              unpushed = ground.refused;
            }
          }
        } catch (err) {
          pushReadError = err;
        }
      }
    }
    parsed.status = "resolved";
    parsed.resolvedAt = Date.now();
    parsed.outcome = outcome;
    parsed.note = note;
    await store.set(target.key, parsed);
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "worker",
      action: "operator_resolved",
      detail: `record ${id} resolved ${outcome}${note ? `: "${headPoints(note, 80)}"` : ""}`,
    });
    // The resolve has landed; nothing below may turn it into a throw or a
    // refusal. An answer-leg push is stamped with the resolved record's id
    // rather than the leg's own pick, which is the owner's first open record
    // to the architect and may be another one. The note is written quiet
    // where the record it resolves is quiet by the one reading, so a note is
    // never louder than its record; any other note is written plain and wakes
    // its reader. The reading is of the record already held, and of no other.
    const pushQuiet = isQuietRecord(target);
    let pushedId: string | null = null;
    let pushError: unknown = pushReadError;
    if (senderPersona !== null) {
      try {
        const seq = await getHighestInboxSeq(store, senderPersona, sess.mySessionId) + 1;
        pushedId = await writeInboxRecord(store, senderPersona, sess.mySessionId, seq, resolutionRecordText(id, outcome, pushNote), "say", undefined, false, pushAnswersRecord ? id : undefined, id, pushQuiet, { host: host() });
      } catch (err) {
        pushError = err;
      }
    }
    if (pushedId !== null) {
      // The stamp says the note reached the sender's persona. A stamp that
      // fails leaves the push standing and is named on the decision.
      let stampFailed = "";
      try {
        const again = parseStoreRecord<InboxRecord>(await store.get(target.key));
        if (again !== null) {
          again.noteSentAs = pushedId;
          await store.set(target.key, again);
        } else {
          stampFailed = "; noteSentAs was not written: the record was not found for the stamp";
        }
      } catch (err) {
        stampFailed = `; noteSentAs was not written: ${boundedText(safeErrorText(err))}`;
      }
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "worker",
        action: "operator_resolution_pushed",
        detail: `record ${id}: the note was sent${pushQuiet ? " quiet" : ""} to '${senderPersona}' as record ${pushedId}${stampFailed}`,
      });
    } else if (pushError !== undefined) {
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "worker",
        action: "operator_resolution_push_failed",
        detail: `record ${id}: ${boundedText(safeErrorText(pushError))}`,
      });
      unpushed = "push_failed";
    } else if (unpushed !== null) {
      sess.state.decisions.push({
        timestamp: Date.now(),
        loop: "worker",
        action: "operator_resolution_unpushed",
        detail: `record ${id}: ${unpushed}`,
      });
    }
    // Attempted rather than depended on. The resolve itself is the commons
    // record written above, which stands whatever the persona store does, so
    // a throw here would tell the caller the resolve failed after it landed
    // and invite a second call on a record that is already resolved. The
    // decision line stands in memory and the first write that is not refused
    // carries it.
    try { await persist(); } catch { /* persist could not read or write the store; the line above waits in memory */ }
    if (pushedId !== null) {
      if (pushQuiet) {
        return { result: `Record ${id} resolved (${outcome}); the note was sent quiet to ${senderPersona} as record ${pushedId}: the resolved record was quiet, so the note opens no turn and carries no authority, its reader meets it inside its running turn or a later one, and one not read within 24 hours of being taken is dropped. A grant or an ask goes by agentic_say without the quiet mark.` };
      }
      return { result: `Record ${id} resolved (${outcome}); the note was sent to ${senderPersona} as record ${pushedId}.` };
    }
    if (unpushed !== null) {
      return { result: `Record ${id} resolved (${outcome}); the note was not sent: ${unpushed}.` };
    }
    return { result: `Record ${id} resolved (${outcome}).` };
  }

  // Goal constraint: deny Bash if the ROOT objective says so (R10).
  if (!steps.decide("constraint")) { steps.skip(TOOL_STEP); return toolCallSignalledDeny([]); }
  const rootRefusal = rootBashRefusal(sess.state.goals, e.tool);
  if (rootRefusal !== null) {
    setToolErrorsThisTurn(toolErrorsThisTurn() + 1);
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "goal",
      action: "deny",
      detail: rootRefusal.detail,
    });
    // The deny stands whatever the stop reads. Its save only keeps the
    // record, so it does not start once either stop holds, the row then
    // waiting in memory for the next write, and its wait ends at the signal.
    // A save that throws leaves the row in memory too and the deny standing
    // here, so the .catch handler does not refuse the call again. A save cut
    // at the signal is a timed-out call, which the .catch handler refuses and
    // records a second time.
    if (steps.stopped() !== null) steps.skip("constraint.save");
    else try { await steps.orSignal(persist()); } catch { /* persist could not read or write the store; the row waits in memory */ }
    return { deny: rootRefusal.deny };
  }

  // The recognition ask of a main-loop call, started once whichever site
  // reaches it first: the nudge's after hook awaits it before it claims,
  // so the answer gates this call's pointers, and the lines below start
  // it unawaited where no nudge ran, as on a call a plugin raised, since
  // no pointer of this call waits on it. A failed ask settles as no
  // answer, so it never silences a pointer. It reads the call and never
  // the result, handed the call's whole input, so a script write is matched
  // as a shell command is.
  let recognitionAsked: Promise<void> | null = null;
  const askRecognition = inSubagent ? undefined : (): Promise<void> => {
    recognitionAsked ??= recognitionAsk(e.tool, e, jevMode, hookBudget).catch(() => undefined);
    return recognitionAsked;
  };

  // The guard and after-hook region around next(e), guardedNext's.
  // A model's reply call is settled here, the two places this handler
  // learns its kind: an early answer a guard's refusal gave, or a result
  // read as refused, is known refused, and the budget's early answer and
  // any other result stand. Only a result read here keeps the call's ASK:
  // lines: the budget's early answer reads none, the engine sending the
  // call without the hook.
  const guarded = await guardedNext(askRecognition);
  if ("early" in guarded) {
    settleReplyCall?.(guarded.refused);
    return guarded.early;
  }
  let r = guarded.r;
  settleReplyCall?.(runLineRefusalOf(r) !== null, true);
  if (!pluginReply && (r as { isError?: boolean }).isError === true) setToolErrorsThisTurn(toolErrorsThisTurn() + 1);

  // The recognition ask on the after side of a main-loop call that ran:
  // awaited where the nudge's after hook started it, by then settled,
  // and started and left to settle on its own where no nudge ran. That
  // start holds on an unmetered budget rather than this hook's, which
  // ends before the ask can answer. The ask's bound can pass the 5,000 ms
  // the engine allows after the signal, so the wait on it ends there, and
  // that wait begins through steps.begin. The unawaited start costs the hook
  // no time, so it runs whatever the signal or the budget reads.
  // From here on every other step begins through steps.begin: once the
  // signal has aborted or the budget runs short, no further step starts and
  // the answer goes back as it stands.
  if (askRecognition !== undefined) {
    if (recognitionAsked !== null) {
      if (steps.begin("recognition")) await steps.orSignal(recognitionAsked);
    } else {
      steps.mark("recognition");
      void recognitionAsk(e.tool, e, jevMode, { live: false, remainingMs: () => Infinity }).catch(() => undefined);
    }
  }

  // The rerun window a live pass opened: a main-loop call the model made
  // and the engine ran counts once against the watch list, and one of a
  // watched tool and input writes rerun_within true. A subagent's call and
  // a plugin-raised one count nothing. Under shadow and off nothing is
  // watched and nothing is read. A failure costs the outcome and never
  // the call's result.
  if (modelMadeCall && !inSubagent && typeof (r as { deny?: unknown }).deny !== "string" && compactionPassOption === "live" && jevMode === "shadow" && steps.begin("compaction.rerun")) {
    try {
      await compactionRerunAtCall(compactionPassDeps(), e.tool, toolCallInputOf(e));
    } catch { /* the window stands as it was; the result stands */ }
  }

  // The boundary reminder a held compaction armed, on the next tool
  // result the model reads: a main-loop call the model made, at most
  // once in COMPACT_REMINDER_INTERVAL_MS, since a vetoed offer recurs
  // every turn and the session needs telling once rather than at every
  // call. A subagent's result and a plugin-raised call's carry none and
  // spend nothing: the engine drops a plugin call's context, and the
  // reminder is for the main loop whose context is held. The call that
  // ran the boundary verb above carries none and spends nothing either,
  // since the reminder would ask for what it just did. A deny from beneath
  // carries none and spends nothing, since the engine's deny arm takes no
  // context and skips a result of any other shape. The command names
  // the kit's install path where installed_plugins.json resolves one,
  // with the home directory spelled $HOME, and the bare verb where it
  // does not; compaction.ts composes the clause under its own grammar,
  // and it is folded to one bracket-safe line here as every other context
  // line the plugin writes is. The fills are function replacements, so
  // no dollar sequence in a value is read as a replacement pattern.
  if (modelMadeCall && !inSubagent && !bankedOnThisCall && typeof r.deny !== "string" && compactionHeld() !== null && Date.now() - compactionReminderAt() >= COMPACT_REMINDER_INTERVAL_MS && steps.begin("compaction.reminder")) {
    setCompactionReminderAt(Date.now());
    // The install path's read ends at the signal, after which the answer is
    // ignored and the line is left off it.
    const found = await steps.orSignal(kitInstallPathOf());
    if (found !== null) {
      const located = found.done;
      let home: unknown;
      try {
        home = await host().getHome();
      } catch {
        home = undefined;
      }
      const command = checkpointCommandClause("installPath" in located ? located.installPath : null, home).clause;
      const held = compactionHeld()!.percent;
      const line = COMPACT_HOLD_REMINDER_TEXT
        .replace("{percent}", () => String(held))
        .replace("{valve}", () => String(COMPACT_VALVE_PERCENT))
        .replace("{command}", () => bracketSafeText(oneLine(command)));
      const prior = Array.isArray(r.context) ? r.context : [];
      r = { ...r, context: [...prior, line] } as typeof r;
    }
  }

  // The checkpoint note reminder, on a main-loop call the model made that a
  // hook beneath did not deny, for the reasons the hold reminder above gives,
  // and only under live in an owner session on a turn no operator-class
  // message opened. The rule is asked as it would be at a turn end, with the
  // newest fill the session has read and every other fact as it stands now,
  // and the line goes only where the rule fails on the note and on nothing
  // but the turn's durability beside it, the two things the line asks the
  // session to settle. So an open ask, a recent operator message or a fill
  // that has gained too little since the first turn asks for no note, and
  // neither does a turn whose note is already written. A session whose
  // checkpoint restart request is saved, or is still being decided and saved
  // at a turn end, has made its one request, so it gets no line again
  // (hooks/turn-complete.ts), as handover_write refuses its note. The two background
  // counts come from the Stop event at a turn's close and are cleared at
  // each turn start, so on a call inside a turn they read null and a running
  // process withholds no line; the line has the session name what runs
  // instead. A session that has read no fill gets no line. It keeps its
  // own timer, once in COMPACT_REMINDER_INTERVAL_MS, apart from the hold
  // reminder's. The fill is a function replacement, as above.
  // The test of operatorOpenedTurn in the condition is an early-out that
  // changes no output, since the rule's operator-turn condition reads the
  // same fact. So are the tests of the fill against the floor and of a
  // waiting operator message, ahead of the rule's input and the ask scan:
  // the rule's below-floor and operator-recent conditions fail on exactly
  // those, and the fill read is a finite number or null.
  if (modelMadeCall && !inSubagent && typeof r.deny !== "string" && checkpoint.mode === "live" && sess.isOwner && !checkpoint.restartWritten && !checkpoint.restartPending && !checkpoint.operatorOpenedTurn && Date.now() - checkpointNoteReminderAt() >= COMPACT_REMINDER_INTERVAL_MS && steps.begin("checkpoint.reminder")) {
    const percent = checkpointPercentRead();
    if (percent !== null && percent >= CHECKPOINT_FLOOR_PERCENT && !sess.repromptLineOwed) {
      const now = Date.now();
      const decision = decideCheckpointRestart({
        mode: checkpoint.mode,
        durable: false,
        percent,
        operatorOpenedTurn: checkpoint.operatorOpenedTurn,
        operatorQuietMs: now - (checkpoint.operatorAt ?? checkpoint.startedAt),
        operatorWaiting: sess.repromptLineOwed,
        openAsks: openAsksOnLiveEntries(sess.state).length,
        firstTurnPercent: checkpoint.firstTurnPercent,
        backgroundTasks: checkpoint.backgroundTasks,
        sessionCrons: checkpoint.sessionCrons,
        noteWritten: checkpoint.noteWritten,
        // No turn end is in hand on a tool call, so nothing it sends is
        // known; the turn end's own rule reads turn-pending.
        turnPending: false,
        shadow: false,
      });
      if (decision.failed.includes("no-note") && decision.failed.every((name) => name === "not-durable" || name === "no-note")) {
        setCheckpointNoteReminderAt(now);
        const line = CHECKPOINT_NOTE_REMINDER_TEXT.replace("{percent}", () => String(Math.round(percent)));
        const prior = Array.isArray(r.context) ? r.context : [];
        r = { ...r, context: [...prior, line] } as typeof r;
      }
    }
  }

  // The close-out pair drafts, on a main-loop call the model made that a
  // hook beneath did not deny: a subagent's result and a plugin-raised
  // call's carry none and owe nothing, since the hygiene step is the main
  // loop's own, and a deny takes no context. First the delivery: the
  // block the drain holds for the running turn rides this result's
  // context, once, and is cleared here, so the call after it carries
  // none. Then the owe: a shell command running memq decay-scan without
  // --pairs all, in either spelling memq takes and with or without one
  // pair of quotes around the word, whose result text lists a pair, owes
  // the listed pairs to the drain under the running turn's id and starts
  // the drain where none is running. The start is not awaited, so this
  // result goes back at once and the block rides a later call; an item
  // owed while a drain runs waits for the heartbeat tick to drain it.
  // A --pairs all backlog drain is one the session redirects to a file
  // and judges by hand, so nothing is drafted for it. The text is the
  // result as the model reads it, stderr included, where memq prints the
  // pair block. A later scan in the same turn replaces an item still owed,
  // under one decision. A reader session owes nothing, as it drains
  // nothing. The owed item and the block live on the session beside
  // its state, never in it.
  if (modelMadeCall && !inSubagent && typeof r.deny !== "string" && steps.begin("pair.drafts")) {
    if (sess.pairDrafts !== null && currentGateTurnId() !== null && sess.pairDrafts.turnId === currentGateTurnId()) {
      const prior = Array.isArray(r.context) ? r.context : [];
      r = { ...r, context: [...prior, sess.pairDrafts.block] } as typeof r;
      sess.pairDrafts = null;
    }
    if (sess.isOwner && currentGateTurnId() !== null && typeof r.text === "string") {
      const scans = memqVerbArgsOf(shellCommand, "decay-scan");
      const unquoted = (a: string): string => a.replace(/^(["'])(.*)\1$/, "$2").replace(/^(--pairs=)(["'])(.*)\2$/, "$1$3");
      const backlog = (args: string[]) => args.some((a, i) => unquoted(a) === "--pairs=all" || (unquoted(a) === "--pairs" && i + 1 < args.length && unquoted(args[i + 1]) === "all"));
      if (scans.length > 0 && !scans.some(backlog)) {
        const listed = parseScanPairs(r.text);
        if (listed.pairs.length > 0) {
          if (sess.pairDraftOwed !== null && sess.pairDraftOwed.turnId === currentGateTurnId()) notePairDraftsDropped(currentGateTurnId()!, "replaced by a later scan");
          sess.pairDraftOwed = { turnId: currentGateTurnId()!, pairs: listed.pairs, notDrafted: listed.notDrafted, at: Date.now() };
          if (openTurns.has(currentGateTurnId()!)) void drainPairDraftOwed((turnId) => openTurns.has(turnId));
        }
      }
    }
  }

  // The stop notice, on a main-loop call the model made in an owner
  // session that a hook beneath did not deny: the supervisor's stop request
  // the mailbox pass holds while a turn is open opens no turn until this
  // one ends, so the plugin's own line for it rides this result's context,
  // after any line already there, once per request. A subagent's result, a
  // plugin-raised call's and a denied one carry none and leave the notice
  // unshown, so the main loop's next call carries it: a subagent cannot
  // stop the session, the engine drops a plugin call's context, and a deny
  // takes none. The line is the plugin's own words with two fills, the
  // record's id, which parseSupervisorMailboxLine holds to the bracket
  // rule, and the whole minutes since the record's time, held to 0 through
  // 999 because a mailbox writer controls that time. No part of the
  // record's text enters it. Both fills go in one pass, so an id holding
  // the text {minutes} stays as written, and through a function, so no
  // dollar sequence in a value is read as a replacement pattern. The line
  // is attached before the save, and a save that throws, or whose wait the
  // signal cuts, withholds nothing.
  // The notice acknowledges nothing: the request stays in the mailbox, and
  // the first idle tick still delivers it as a prompt, unless the session
  // has answered it with supervisor_shutdown by then.
  if (modelMadeCall && !inSubagent && sess.isOwner && typeof r.deny !== "string" && sess.stopNotice !== null && !sess.stopNotice.shown && steps.begin("stop.notice")) {
    const notice = sess.stopNotice;
    const minutes = Math.min(999, Math.max(0, Math.floor((Date.now() - notice.at) / 60_000)));
    const line = SUPERVISOR_STOP_NOTICE_TEXT.replace(/\{id\}|\{minutes\}/g, (fill) => (fill === "{id}" ? notice.id : String(minutes)));
    const prior = Array.isArray(r.context) ? r.context : [];
    r = { ...r, context: [...prior, line] } as typeof r;
    notice.shown = true;
    sess.state.decisions.push({
      timestamp: Date.now(),
      loop: "monitor",
      action: "supervisor_shutdown_noticed",
      detail: `mailbox record ${headPoints(notice.id, 200)} shown inside the running turn as context on ${e.tool}`,
    });
    try { await steps.orSignal(persist()); } catch { /* persist could not read or write the store; the decision waits in memory */ }
  }

  // Plan item 8.3: a record from a writer that may reach this persona
  // (deliveryGroundIn over one claims read, the tick's own rule) reaches
  // the owner inside the running turn, either because the sender flagged
  // it urgent or because it has waited breakInAfterMs without being
  // delivered, a leg no coordinator-ground or architect-ground record
  // takes. The age leg is
  // what a long turn needs: a turn that runs for
  // hours holds every record sent during it, and no sender can be asked to
  // predict that, so waiting past the bound is itself the qualification.
  // The controller tick cannot deliver while a turn is in flight, so the
  // record rides here instead: marked delivered, its text appended as
  // context on this tool's result, which the model reads after the result
  // itself. The two legs differ in what they claim about the turn. A
  // flagged record is stamped with it, and turn.complete files that turn's
  // answer as the record's reply, which is what flagging asked for. An aged
  // record is not stamped: the turn opened for something else and its answer
  // is not a reply to the message, so the sender's feedback path is the
  // owner's own agentic_resolve call. One scan carries at most one aged
  // record, the oldest deliverable one, matching the tick drain's own rule
  // that one record rides each pass, so a backlog
  // built up over a quiet stretch drains one record per scan rather than
  // emptying into a single tool result. Flagged records are unrestricted.
  // A record that answers an open ask is left to the tick, which owns the
  // ask lifecycle.
  // Only the main loop's own tool calls carry a break-in: this hook also
  // runs for every other loop's tool calls (a dispatched subagent, the
  // case that matters, and also a teammate, a workflow's agents and the
  // engine's own forks), and e.agentId, the loop's id, is non-empty on
  // those and absent on the main loop. A steer delivered into a
  // subagent's tool result reaches a loop that cannot verify it and never
  // reaches the owner, so such a call neither reads nor advances the
  // throttle, and the record stays pending for the tick or for the
  // owner's own next call. A reply the plugin sent is skipped the same way,
  // since its result goes back to the plugin and never to a model.
  // inSubagent and pluginReply are read at the top of this handler.
  // The scan, its quiet carry included, is skipped whole while this session's
  // refused turns hold its records back: the wait after one refusal and the
  // hold after two (hooks/refusal-hold.ts). A skipped scan leaves the throttle
  // as it was, so the first call past the wait scans.
  const refusals = sess.state.monitor.env.refusals;
  const refusedHere = refusalWaitStands(refusals, sess.mySessionId, Date.now()) || refusalHoldStands(refusals, sess.mySessionId);
  if (!inSubagent && !pluginReply && sess.isOwner && r.deny === undefined && !refusedHere && Date.now() - lastBreakInCheckAt() >= urgentCheckMinMs && steps.begin("break.in")) {
    // One clock reading for the whole scan, so every record in it is
    // judged against the same instant.
    const scanAt = Date.now();
    setLastBreakInCheckAt(scanAt);
    try {
      const store = commonsStore();
      const persona = sess.persona;
      // Every store read of the scan ends at the signal. A cut read, like a
      // stop read true, ends the scan with break.in named as not run, the
      // records not yet marked staying pending.
      const listed = await steps.orSignal(listInboxRecords(store, persona));
      if (listed === null) return r;
      const pending = listed.done
        .filter((rec) => rec.status === "pending" && !rec.answers);
      // A quiet record takes neither leg: it is carried by the quiet carry
      // below, one per scan, and never on its wait. A cited record that is
      // not quiet takes neither leg either, urgent or waited: it stays
      // pending for the drain, which checks its operator message with the
      // broker before it is shown, a wait this hook's budget cannot hold. A
      // quiet record that cites one is carried as quiet, with no lookup.
      const candidates = pending.filter((rec) => !isQuietRecord(rec) && !isCitedRecord(rec) && (rec.urgent === true || scanAt - rec.at >= breakInAfterMs));
      const quietPending = pending.filter((rec) => isQuietRecord(rec));
      const lines: string[] = [];
      // A quiet record is carried from pending only where no held record is
      // carried, so the claims are read up front for it only where the held
      // list is empty. Otherwise they are read at the pending carry below.
      let claimsRead = candidates.length > 0 || (quietPending.length > 0 && sess.state.monitor.quietHeld.length === 0);
      // The claims read deletes the stale entries it finds, so it starts only
      // while neither stop holds.
      let claims: Awaited<ReturnType<typeof readAllClaims>> = [];
      if (claimsRead) {
        if (steps.stopped() !== null) { steps.skip("break.in"); return r; }
        const read = await steps.orSignal(readAllClaims(store, liveness(), sess.staleAfterMs));
        if (read === null) return r;
        claims = read.done;
      }
      // A record whose writer persona cannot sit inside the bracket, or
      // whose id or text fails the record rule, is left pending here; the
      // tick's drain marks it skipped. The ground a record passes on is the
      // label its text opens with, so it is kept here rather than recomputed
      // at delivery, and no record is judged twice in one scan. A record
      // passing both is carried with its text put back; one whose body file
      // cannot be read is left pending as a record the rule refuses is.
      const grounds = new Map<InboxRecord, { ground: string; rec: InboxRecordWithText }>();
      const groundFor = (rec: InboxRecord): string | null => {
        const ground = deliveryGroundIn(claims, persona, rec.from, coordinatorPersona, deliveryArchitectLine(architectPersona, rec));
        if ("refused" in ground || deliveryRecordProblem(rec) !== null) return null;
        return ground.ground;
      };
      // One read and no wait: a record this scan cannot read stays pending,
      // and the drain gives it the full tries once the turn ends. The drain
      // cannot run while a turn is open, so a retried read here would charge
      // each scan of the turn the waits again out of the hook's budget. A read
      // the signal cut gives null too, and the scan's next stop read ends it.
      const textOf = async (rec: InboxRecord): Promise<InboxRecordWithText | null> => {
        const read = await steps.orSignal(putBackText(host(), persona, rec, "inbox", 1));
        return read !== null && "record" in read.done ? read.done.record : null;
      };
      // Each loop of the scan reads the stop before each record and ends once
      // the signal has aborted or the budget runs short, as every step after
      // the tool's answer does, so a record not yet read or marked stays
      // pending for the next scan or the drain at the turn's end, and the
      // stopped-early line names the scan. A record marked delivered before
      // the stop stays marked. Each mark is a store write the stop is read
      // just before, and its wait ends at the signal, after which the
      // dispatch has gone on without the hook and the scan ends at its next
      // stop read.
      const scanStopped = (): boolean => {
        if (steps.stopped() === null) return false;
        steps.skip("break.in");
        return true;
      };
      for (const rec of candidates) {
        if (scanStopped()) break;
        if (rec.urgent !== true) continue;
        const ground = groundFor(rec);
        const withText = ground === null ? null : await textOf(rec);
        if (ground !== null && withText !== null) grounds.set(rec, { ground, rec: withText });
      }
      // The oldest deliverable record qualifying on its wait alone, and only
      // that one; listInboxRecords returns its records oldest first. The
      // deliverability check comes before the slot rather than after it,
      // because the drain that would mark an undeliverable record skipped
      // cannot run while the turn is in flight: a record picked on age alone
      // and then refused would hold the scan's one aged slot for the whole
      // turn and block every sender behind it. A record that is both flagged
      // and aged rides the flagged leg, so it never consumes the slot.
      //
      // A coordinator-ground record is not eligible on its wait at all, and
      // is passed over here without spending the slot. The worker's standing
      // steer instruction names `[COORDINATOR id=<record id>, urgent]` as
      // the one coordinator form carrying no delegated authority, and covers
      // no other marker, so a coordinator bracket reading `, waited` is one
      // a worker has no instruction for and would read as a steer to act on
      // without an operator round trip. A coordinator record still breaks in
      // on the sender's own urgent flag, and otherwise waits for the tick.
      // A record under the architect persona's WORKER ground is passed over
      // the same way, where the plugin holds an architect. In a session where
      // an architect record admits an effort, it admits one only as a prompt,
      // in the delivery turn the effort gate reads, and the instruction names
      // the architect bracket inside a tool result as carrying no delegated
      // authority, so a record taken on its wait would be delivered into a
      // turn the gate refuses and spent where it cannot be acted on. The wait
      // leg skips every architect record anyway, in the coordinator's and the
      // default persona's sessions too, where none admits an effort. It still
      // breaks in on the sender's own urgent flag. Every other reader and
      // worker bracket carries no delegated authority under that instruction
      // whatever marker it arrives with.
      for (const rec of candidates) {
        if (scanStopped()) break;
        if (rec.urgent === true) continue;
        const ground = groundFor(rec);
        // A coordinator-ground or architect-ground record never takes the
        // wait leg, so it reaches a tool result on the flagged leg alone. The
        // grounds it is compared against are the ones deliveryGroundIn
        // produces, the coordinator's read from the same constant, so
        // producer and check cannot drift.
        if (ground === null || heldForDrain(ground, architectPersona)) continue;
        const withText = await textOf(rec);
        if (withText === null) continue;
        grounds.set(rec, { ground, rec: withText });
        break;
      }
      for (const rec of candidates) {
        if (scanStopped()) break;
        const chosen = grounds.get(rec);
        if (chosen === undefined) continue;
        const ground = chosen.ground;
        const got = await steps.orSignal(store.get(rec.key));
        if (got === null) break;
        const existing = got.done;
        if (!existing) continue;
        if (scanStopped()) break;
        const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
        parsed.status = "delivered";
        // The scan's own reading, the same instant the age test used, so the
        // minutes the decision logs and the wait self-review measures as
        // deliveredAt - at cannot disagree.
        parsed.deliveredAt = scanAt;
        parsed.takenBy = sess.mySessionId;
        // The ground the context line opens with, stored for the wait signal.
        parsed.ground = ground;
        // A record that is both flagged and aged reads as urgent: the
        // sender's own flag is the stronger statement of why it is here.
        const waited = rec.urgent !== true;
        // Only a flagged record is stamped, so only a flagged record takes
        // the turn's answer as its reply in turn.complete.
        if (!waited) parsed.turnId = sess.state.monitor.lastTurnId;
        await steps.orSignal(store.set(rec.key, parsed));
        sess.state.decisions.push({
          timestamp: Date.now(),
          loop: "monitor",
          action: waited ? "operator_delivered_waited" : "operator_delivered_urgent",
          detail: waited
            ? `record ${rec.id} delivered inside the running turn as context on ${e.tool} after waiting ${Math.floor((scanAt - rec.at) / 60_000)} min`
            : `record ${rec.id} delivered inside the running turn as context on ${e.tool}`,
        });
        if (chosen.rec.carried === true) lines.push(CARRIED_RECORD_LINE);
        pushDeliveryLine(lines, ground, chosen.rec, waited ? "waited" : "urgent");
      }
      // The quiet carry: at most one quiet record per scan, the oldest. The
      // held list is read first, since the drain takes quiet records oldest
      // first and a record still pending arrived later or found the list
      // full. A held record is read from the store by its key and passes the
      // record rule; its line opens under the ground the list holds, which
      // this plugin read from the claims at the take, and under the id the
      // list holds, never under a field read back from the store. One that
      // has left the store, fails the rule or reads neither delivered nor
      // pending is dropped from the list, and the scan goes on to the next
      // oldest; so does one whose body this host cannot read, which keeps
      // its entry. Only where no held record is carried is a quiet record
      // carried from pending: one that arrived while the turn ran or found
      // the list full. An entry kept on an unreadable body does not hold
      // back the pending records behind it.
      // Its ground is read from the claims as a flagged record's is, and one
      // whose writer holds no live ground stays pending for the drain to
      // skip. The wait leg's pass over the coordinator's and the architect's
      // grounds does not apply, since a quiet bracket is never a steer. A
      // quiet record is never stamped with a turn id, so no turn's answer is
      // filed as its reply. A store read or write that throws here leaves
      // the entry held for a later scan and keeps the lines above.
      // The list can change under each await here: the take's rollback
      // takes back out an entry its refused persist added, and a drain in
      // flight can list a record this scan read as pending. So an entry no
      // longer in the list after the store read is passed over, the list is
      // spliced only where the entry still stands, and a pending record is
      // carried only where its re-read still reads pending and the list has
      // not gained its id.
      // A held record's body is read once with no wait, as the legs above
      // read theirs. The take has already marked it delivered and nothing
      // else carries it, so a body this host cannot read keeps its entry on
      // the list: it is logged once by id and field, with no text of the
      // record, and passed over for the rest of this scan, and the next
      // oldest entry is tried. A later scan reads it again. A fault in the
      // record itself drops the entry as the record rule does.
      let heldListChanged = false;
      let quietCarried = false;
      try {
        const held = sess.state.monitor.quietHeld;
        const heldUnread = new Set<(typeof held)[number]>();
        let carried = false;
        while (!carried) {
          if (scanStopped()) break;
          const waiting = held.filter((each) => !heldUnread.has(each));
          if (waiting.length === 0) break;
          const entry = waiting.reduce((oldest, each) => (each.at < oldest.at ? each : oldest));
          // A cut read is not a missing record, so it ends the scan with the
          // entry still held.
          const got = await steps.orSignal(store.get(entry.key));
          if (got === null) break;
          const rec = parseStoreRecord<InboxRecord>(got.done);
          const ruleProblem = rec === null ? null : deliveryRecordProblem(rec);
          const put = rec === null || ruleProblem !== null ? null : await steps.orSignal(putBackText(host(), persona, rec, "inbox", 1));
          if (put === null && rec !== null && ruleProblem === null) break;
          const back = put === null ? null : put.done;
          if (held.indexOf(entry) === -1) continue;
          if (back !== null && "fault" in back && back.cause === "host") {
            heldUnread.add(entry);
            try { log(`Agentic: record ${bracketSafeText(oneLine(String(entry.id)))} kept on the held list and passed over this scan: ${back.fault}`); } catch { /* non-fatal */ }
            continue;
          }
          const recordProblem = ruleProblem ?? (back !== null && "fault" in back ? back.fault : null);
          const dropReason = rec === null ? "it is no longer in the store"
            : recordProblem !== null ? `it fails the record rule: ${recordProblem}`
            : rec.status !== "delivered" && rec.status !== "pending" ? "its status reads neither delivered nor pending"
            : null;
          if (rec === null || back === null || "fault" in back || dropReason !== null) {
            held.splice(held.indexOf(entry), 1);
            heldListChanged = true;
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "monitor",
              action: "operator_quiet_dropped",
              detail: `record ${entry.id} dropped from the held list and not carried: ${dropReason}`,
            });
            continue;
          }
          // A held record still pending is one the take listed and could
          // not mark, so it is marked here, before the entry leaves the list.
          // The record is marked by then, so it is carried whether or not
          // its entry still stands after the write's await. Once the signal
          // has aborted or the budget runs short the entry is neither marked
          // nor taken off the list.
          if (scanStopped()) break;
          if (rec.status === "pending") await steps.orSignal(store.set(entry.key, { ...rec, status: "delivered", deliveredAt: scanAt, takenBy: sess.mySessionId, ground: entry.ground }));
          const at = held.indexOf(entry);
          if (at !== -1) held.splice(at, 1);
          heldListChanged = true;
          sess.state.decisions.push({
            timestamp: Date.now(),
            loop: "monitor",
            action: "operator_delivered_quiet",
            detail: `record ${entry.id} carried from the held list as context on ${e.tool}`,
          });
          pushDeliveryLine(lines, entry.ground, { ...back.record, id: entry.id }, "quiet");
          carried = true;
          quietCarried = true;
        }
        // The loop ends without a carry only once every entry still listed
        // has been passed over this scan, so no held record waits ahead, or
        // once the signal has aborted or the budget runs short, which
        // carries nothing from pending.
        if (!carried && !scanStopped()) {
          // A cut claims read leaves the claims unread, and the loop's first
          // stop read ends the scan.
          if (!claimsRead && quietPending.length > 0) {
            const read = await steps.orSignal(readAllClaims(store, liveness(), sess.staleAfterMs));
            if (read !== null) claims = read.done;
            claimsRead = true;
          }
          // listInboxRecords returns its records oldest first.
          for (const rec of quietPending) {
            if (scanStopped()) break;
            const ground = groundFor(rec);
            if (ground === null) continue;
            const withText = await textOf(rec);
            if (withText === null) continue;
            const got = await steps.orSignal(store.get(rec.key));
            if (got === null) break;
            const existing = got.done;
            if (!existing) continue;
            const parsed = typeof existing === "string" ? JSON.parse(existing) : existing;
            if (parsed.status !== "pending" || held.some((entry) => entry.id === rec.id)) continue;
            if (scanStopped()) break;
            parsed.status = "delivered";
            parsed.deliveredAt = scanAt;
            parsed.takenBy = sess.mySessionId;
            parsed.ground = ground;
            await steps.orSignal(store.set(rec.key, parsed));
            sess.state.decisions.push({
              timestamp: Date.now(),
              loop: "monitor",
              action: "operator_delivered_quiet",
              detail: `record ${rec.id} carried from pending as context on ${e.tool}`,
            });
            pushDeliveryLine(lines, ground, withText, "quiet");
            quietCarried = true;
            break;
          }
        }
      } catch { /* the store refused a read or a write; a held entry stays for a later scan */ }
      // The save only keeps records: the marks above are already in the
      // store, so once either stop holds it does not start, the change and
      // the scan's decisions then waiting in memory for the next write, and
      // the lines still ride the answer.
      if ((quietCarried || heldListChanged || lines.length > 0) && steps.stopped() !== null) {
        steps.skip("break.in.save");
      } else if (quietCarried || heldListChanged) {
        // Attempted rather than depended on: a quiet record carried above is
        // already marked delivered, or its entry already out of the list, so
        // a throw here would show it never while its sender reads it
        // delivered. The change stands in memory and the first write that is
        // not refused carries it, so the wait on it ends at the signal. A
        // scan that carried only urgent or waited lines takes the plain
        // save, whose wait ends at the signal too, and a throw there falls
        // to the catch below.
        try { await steps.orSignal(persist()); } catch { /* persist could not read or write the store; the change waits in memory */ }
      } else if (lines.length > 0) {
        await steps.orSignal(persist());
      }
      if (lines.length > 0) {
        const prior = Array.isArray(r.context) ? r.context : [];
        return { ...r, context: [...prior, ...lines] } as typeof r;
      }
    } catch { /* commons read failed; the tick delivers the record after the turn */ }
  }
  return r;
}
