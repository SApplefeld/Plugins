// The goal persona's seed: the goal block the process keeper writes to
// goal.json from the roster entry, read at session start and planted as the
// persona's goal-tree root at its first launch, so the persona wakes holding
// its goal with no goal_create call. The module also owns the texts the
// turn budget and the retire record put in front of a model, each one
// template literal in one function, the shape the injection ledger reads.
//
// No `import $` and no side effects at load, the way roster.ts is written:
// readGoalFile takes a GoalHost the caller builds from `$`, so this module
// loads without the engine's loader following `$` across the import.
import { goalProblem } from "./roster";
import { TURN_BUDGET_REASON, bracketSafeText, headPoints, oneLine, type AgentState, type GoalNode, type VerdictMark } from "./agent-state";
import { safeErrorText } from "./text";

export type GoalHost = { readFile(path: string): Promise<string> };

// The goal block as the roster validator admits it: the objective, the done
// statements, at most GOAL_DONE_MAX of them as goalProblem holds, and the
// turn budget where the entry carries one.
export interface GoalBlock {
  objective: string;
  done: string[];
  turns?: number;
}

export type GoalFileRead = { block: GoalBlock; problem: null } | { block: null; problem: string };

// The blocked reason a spent turn budget writes on the root, the literal
// goal_resume lifts beside "Max rounds reached". It is defined beside the
// activation rule in agent-state.ts, which refuses every leaf while the root
// carries it.
export { TURN_BUDGET_REASON };

// The paused reason the budget block writes on each entry it pauses, so
// goal_resume on the root returns exactly those entries to pending.
export const TURN_BUDGET_PAUSED_REASON = "Paused: Turn budget reached";

// The source a seeded root carries, which no tool writes.
export const ROSTER_SOURCE = "roster";

// The blocked reason the controller writes on a root with done statements
// where it would otherwise complete the root itself: step 3a's unplanned
// completion and the planner's zero-plan reply. Nothing in the controller
// judges whether the statements hold, so the root waits, blocked, for
// goal_done naming it. That call completes the root, or claims the check
// that examines the statements and leaves the root blocked with doneClaim,
// and the controller tick then completes it on the manager's verdict.
export const DONE_HOLD_REASON = "Done statements await goal_done";

// Whether the root carries done statements, which hold it for goal_done.
export function holdsForGoalDone(root: GoalNode): boolean {
  return Array.isArray(root.doneWhen) && root.doneWhen.length > 0;
}

// Readies a root for its completion, by goal_done or by the controller tick:
// its block, its lead and its claim go, and the mark, where its done
// statements were judged or could not be, is set.
export function readyRootToClose(root: GoalNode, mark?: VerdictMark): void {
  root.blockedReason = undefined;
  root.lead = null;
  delete root.doneClaim;
  if (mark !== undefined) Object.assign(root, mark);
}

// Whether the work under the root is done: every descendant is complete or
// abandoned, with at least one complete.
export function workUnderRootDone(state: Pick<AgentState, "goals">): boolean {
  const descendants = state.goals.filter((g) => g.parentId !== null);
  return descendants.some((g) => g.status === "complete")
    && descendants.every((g) => g.status === "complete" || g.status === "abandoned");
}

// Reads goal.json to its block, or to the reason it seeds nothing: a file
// the host cannot read, text that is not JSON, or a block goalProblem
// refuses. The check is the roster validator's own, so a hand-edited roster
// whose block the validator would refuse seeds nothing here either.
export async function readGoalFile(host: GoalHost, path: string): Promise<GoalFileRead> {
  let text: string;
  try {
    text = await host.readFile(path);
  } catch (err) {
    return { block: null, problem: `unreadable: ${safeErrorText(err)}` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return { block: null, problem: `malformed: ${safeErrorText(err)}` };
  }
  const problem = goalProblem(parsed);
  if (problem !== null) return { block: null, problem: `refused: goal ${problem}` };
  const block = parsed as { objective: string; done: string[]; turns?: number };
  return {
    block: { objective: block.objective, done: [...block.done], ...(block.turns !== undefined ? { turns: block.turns } : {}) },
    problem: null,
  };
}

// Free text from the roster rendered into a model's context or a record:
// one line, no square brackets, so a statement cannot close a bracketed
// label or open one of its own.
function safeText(text: string): string {
  return bracketSafeText(oneLine(text));
}

// What a session start does with the file against the store's state.
// `seed`: the first-launch branch, where the store names no state for the
// persona, which is the one moment a fresh root is planted.
// `skip-no-root`: a later start whose stored state holds no root, which
// seeds nothing, whatever left the tree empty: a roster edit onto a
// standing persona with no tree, or a start that could not read the store
// and saved its default state once the store healed.
// `skip-same`: the root's objective is the file's and the root takes nothing
// from the file: nothing an adoption would write differs, or the root is
// complete or abandoned, or its source is not roster. A finished root stays
// finished, since a standing persona restarts after every completion and
// must not run the same goal twice. The two objectives are compared under
// the fold seedRootFrom stores, so a root seeded from the file matches the
// file's raw text, and so does a root stored raw.
// `adopt`: the root is open and of source roster, and the file differs from
// it in something an adoption writes, so the root takes that from the file
// and keeps its tree, its status and any block it is under. This is how an
// edit of the roster entry reaches a goal the persona already holds. On any
// persona the root takes the file's done statements and turn budget where
// its objective is the file's and either differs. On a persona whose
// lifetime is goal the root also takes a changed objective, with the
// statements and the budget, whether or not those two differ: such a
// persona holds one goal for its life, so a changed objective in its roster
// entry is an edit of that goal and never a second goal. A complete or
// abandoned root and a root goal_create made adopt nothing. An adoption
// that gives a root its first budget starts turnsSpent at zero, the third
// start of that count beside the seed and goal_resume.
// `reseed-complete`: the root is complete or abandoned and the file names
// another goal, which replaces the finished tree as goal_create does, on
// every lifetime, since an edit never reopens finished work.
// `skip-live`: the root is open and the objective differs, on a standing
// persona or on a root goal_create made. A standing persona takes goals one
// after another, so a changed objective there can be a new goal, which the
// operator starts with goal_create.
export type SeedDecision = "seed" | "reseed-complete" | "skip-live" | "skip-same" | "skip-no-root" | "adopt";

// Which of the three things an adoption writes differ between the root and
// the file. The objectives are compared under the fold a root stores, so a
// root seeded from the file matches the file's raw text. The statements are
// compared as stored, element by element and in order, and a root with no
// doneWhen reads as an empty list. The budget differs where the file's
// turns is not the root's turnBudget, a value missing on either side
// included.
export function rosterDifference(root: GoalNode, block: GoalBlock): { objective: boolean; statements: boolean; budget: boolean } {
  const stored = Array.isArray(root.doneWhen) ? root.doneWhen : [];
  return {
    objective: safeText(root.objective) !== safeText(block.objective),
    statements: stored.length !== block.done.length || stored.some((statement, i) => statement !== block.done[i]),
    budget: root.turnBudget !== block.turns,
  };
}

// `goalLifetime` is whether the persona's lifetime option reads goal, and
// false where the caller passes none, so a caller that does not know the
// lifetime gets a standing persona's reading.
export function seedDecision(state: AgentState, block: GoalBlock, firstLaunch: boolean, goalLifetime: boolean = false): SeedDecision {
  if (firstLaunch) return "seed";
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return "skip-no-root";
  const differs = rosterDifference(root, block);
  if (root.status === "complete" || root.status === "abandoned") return differs.objective ? "reseed-complete" : "skip-same";
  if (root.source !== ROSTER_SOURCE) return differs.objective ? "skip-live" : "skip-same";
  if (differs.objective) return goalLifetime === true ? "adopt" : "skip-live";
  return differs.statements || differs.budget ? "adopt" : "skip-same";
}

// The objective and the title a block stores on a root: the objective
// folded to one line and bracket-safe, and the title as that objective's
// first 80 code points. The seed and the adoption both take the two from
// here, so a root reads the same whichever wrote it.
export function storedObjectiveOf(block: GoalBlock): { objective: string; title: string } {
  const objective = safeText(block.objective);
  return { objective, title: headPoints(objective, 80) };
}

// The root a block seeds: the shape goal_create builds, with the statements
// on doneWhen, the budget on turnBudget and both counts, turnsSpent and
// turnsTotal, at zero where one rides.
// maxRounds is goal_create's default of 10, the round budget each plan under
// the root inherits. The objective and the title cut from it are stored
// folded to one line and bracket-safe, since every goal print, the planner
// prompt and the tool results splice them as stored.
export function seedRootFrom(block: GoalBlock, now: number): GoalNode {
  const { objective, title } = storedObjectiveOf(block);
  const root: GoalNode = {
    id: `root-${now.toString(36)}`,
    parentId: null,
    kind: "root",
    title,
    objective,
    status: "pending",
    source: ROSTER_SOURCE,
    maxRounds: 10,
    completedRounds: 0,
    scores: [],
    notes: [],
    planningRounds: 0,
    consecutivePlanningFailures: 0,
    consecutiveBlockedPlannings: 0,
    planningRound: 0,
    createdAt: now,
    updatedAt: now,
    doneWhen: [...block.done],
  };
  if (block.turns !== undefined) {
    root.turnBudget = block.turns;
    root.turnsSpent = 0;
    root.turnsTotal = 0;
  }
  return root;
}

// The goal lines the context block carries for a root with done statements
// or a budget: each statement on its own line, then the turns spent of the
// budget. Empty for a root with neither, which is every root today. A
// statement longer than DONE_STATEMENT_SHOWN_MAX shows cut to that length,
// its last character an ellipsis, so one long statement cannot crowd the
// block; the stored statement stays whole.
export const DONE_STATEMENT_SHOWN_MAX = 300;

// One done statement as every goal print shows it: safe, and cut to
// DONE_STATEMENT_SHOWN_MAX. The planner prompt reads it too.
// The length and the cut count code points, so a surrogate pair is never
// split.
export function shownDoneStatement(statement: string): string {
  const text = safeText(statement);
  const head = headPoints(text, DONE_STATEMENT_SHOWN_MAX);
  return head === text ? text : `${headPoints(text, DONE_STATEMENT_SHOWN_MAX - 1)}…`;
}

// The line the [GOAL QUEUE] and [GOAL ROOT] blocks carry while the root holds
// doneClaim, whatever block it is under, and the empty string otherwise.
export function goalClaimText(root: GoalNode | undefined): string {
  if (root?.doneClaim === undefined) return "";
  const waits = `This goal awaits the manager's verdict on check '${root.doneClaim.check}'. Once every entry under it is complete or dropped, it closes by itself on a pass or an inconclusive result. A fail, a check that could not run or 25 hours with no result ends the wait, and this block then no longer names the check. Until then, call nothing to complete the goal.`;
  return root.blockedReason === TURN_BUDGET_REASON ? `${waits} While the turn budget is spent no verdict closes it, and goal_resume naming ${root.id} is what lets one.` : waits;
}

export function goalContextText(root: GoalNode | undefined): string {
  if (!root) return "";
  const statements = Array.isArray(root.doneWhen) ? root.doneWhen : [];
  const lines = statements.map((statement) => `- ${shownDoneStatement(statement)}\n`).join("");
  const doneLines = lines === "" ? "" : `Done when:\n${lines}`;
  const budgetLine = typeof root.turnBudget === "number" ? `Turns: ${root.turnsSpent ?? 0} of ${root.turnBudget}\n` : "";
  return doneLines + budgetLine;
}

// The ask the spent budget opens to the operator, naming the goal and the
// count, the call that releases it and the three openers whose turn may make
// that call. The text carries no square bracket, since a goal block renders
// the ask's question through bracketSafeText, so the architect persona's
// QUEUE record is named without the brackets its label wears.
export function turnBudgetAskText(root: GoalNode): string {
  return `Turn budget reached: ${root.turnsSpent ?? 0} of ${root.turnBudget ?? 0} turns spent on goal "${safeText(root.objective)}". Resume it with goal_resume ${root.id} in a turn the operator, the coordinator persona or the architect persona's QUEUE record started, which grants the same budget again, or leave it blocked.`;
}

// The refusal goal_resume gives on any entry but the root while the turn
// budget blocks the root, the call naming no entry among them, so no work
// starts outside the budget. Lifting the root's block is the one release.
export function turnBudgetResumeRefusedText(rootId: string): string {
  return `Refused: the turn budget blocks root ${rootId}, so no entry under it resumes. Release the budget with goal_resume ${rootId} in a turn the operator, the coordinator persona or the architect persona's [QUEUE] record started, which returns the paused entries to pending.`;
}

// The record the completed root of a goal-lifetime persona sends the
// coordinator persona, whose fleet_retire disables the entry in the roster.
// A root carrying a turn budget ends the record on one sentence about its
// turns, the sentence the coordinator passes to the roadmap persona. A root
// that also carries turnsTotal states that total, every turn counted from
// its seed to its close, beside the budget. A root with a budget and no
// total was seeded before the total existed or took its first budget from
// an adoption, and its only count is turnsSpent, which runs from its seed,
// its last goal_resume or the start whose adoption gave it that budget.
// Its record keeps the sentence that says so, since that count is a floor
// on what the goal cost and stating it as a total would be untrue. A root
// with no budget adds nothing.
export function retireRecordText(persona: string, root: GoalNode): string {
  const spent = typeof root.turnBudget !== "number" ? ""
    : typeof root.turnsTotal === "number" ? ` It spent ${root.turnsTotal} turns in all, against a budget of ${root.turnBudget} turns that each resume granted again.`
    : ` It spent ${root.turnsSpent ?? 0} of ${root.turnBudget} turns since its seed, its last resume or the start that gave it its budget.`;
  return `[RETIRE] Persona '${safeText(persona)}' completed its goal "${safeText(root.objective)}" and its roster entry carries lifetime goal, so retire the entry with fleet_retire. Its store, memory and run directory stay.${spent}`;
}
