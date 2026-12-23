// plan-route.ts: the plan route: how a path under the session directory is read as a plan
// document, the one-line texts a plan document is quoted by, and the bounds the
// plan walk and plan health request carry.
//
// No import of the engine handle and no state of its own: every function takes what it
// reads as arguments, so the tick harness, which loads a fresh hooks/index.ts per
// case, shares nothing through it.

import { type AgentState, bracketSafeText, type GoalNode, headPoints, oneLine, PLAN_PATH_PATTERN, resolvePlanPath } from "./agent-state";

// The plan health request: block-owner, asked at a plan entry's turn end.
// The journal site its call line carries.
export const PLAN_HEALTH_SITE = "plan-health";

// How many of an entry's closing texts the request's state carries, and the
// most characters any closing text carries in that state: the one cut bounds
// the request's closingText, each entry of its recent list, and so the
// journal's state column, which is exempt from the field clamp.
export const PLAN_HEALTH_RECENT_MAX = 5;

export const PLAN_HEALTH_TEXT_MAX = 1000;

// Section 6 (goal-every-turn): the plan documents this turn wrote or edited, as
// the model wrote them, in call order. It sits beside TurnToolFlags (hooks/turn-state-text.ts) rather
// than inside them because route one of the promotion routes needs the path
// itself and a boolean cannot carry one: the record it promotes stores that
// path, and the entry it adds is judged against the document the path names.
// Held as turnPlanEditedPaths in hooks/index.ts, reset and written where the
// flags are, so it is the same turn's reading.
//
// The turn's edits are kept rather than one value, because the one route one
// wants is the first that its own match accepts and this path cannot run that
// match: the working directory the match needs is a host call, and the
// per-tool-call path makes none. A turn whose first plan edit is another
// checkout's spec and whose second is this directory's own would otherwise
// promote nothing. Route one takes the first of these it accepts, so a turn that
// writes its own plan document and then touches a second one (an archive move,
// another worker's spec) is still promoted on the first.
//
// The list is bounded the way TURN_TOOL_RING_MAX (hooks/turn-state-text.ts) bounds the ring, and the bound drops the
// latest edits rather than the earliest, since the earliest that matches is the
// one route one wants.
// It is exported so the leg that drives a turn past the bound counts to the
// bound the code holds rather than to a literal of its own.
export const TURN_PLAN_EDITS_MAX = 8;

// Whether a tool argument names a plan document: a file directly under a
// docs/plans/ directory, at any depth and with either separator, whose
// docs/plans/ suffix is a name PLAN_PATH_PATTERN accepts once the separators
// read as forward slashes. The path is read as the model wrote it, absolute
// or relative, since this flag is a reading of what the turn touched rather
// than the promotion route's own match, which is section 6's and resolves
// the path against the working directory first.
export function namesPlanDocument(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const suffix = /(^|[\\/])(docs[\\/]plans[\\/][^\\/]+)$/.exec(value);
  return suffix !== null && PLAN_PATH_PATTERN.test(suffix[2].replace(/\\/g, "/"));
}

// Section 6 (goal-every-turn): the project-relative plan path a tool argument
// names under `cwd`, or null where it names none. This is route one's own
// match, stricter than namesPlanDocument above in the one way that matters:
// the document has to be this working directory's, since the path becomes a
// plan entry's planPath and every later reader joins that value back onto the
// working directory to read the file.
//
// Both sides are read as text and nothing is resolved against the filesystem,
// which the plugin loader offers no path API for. Separators are folded to "/"
// on both sides, since this host's own paths carry "\" and the store's pattern
// admits neither separator inside a name. A path already relative is relative
// to cwd by definition and is tested as it stands, past any leading
// current-directory segment. An absolute one keeps only what follows the
// directory's own prefix, the trailing-separator-plus-"/" rule the plan reader's
// join uses, so the strip and that join are inverses.
//
// PLAN_PATH_PATTERN on the remainder is what makes the strip safe, and it is
// the only guard here: it is anchored at both ends and admits no separator and
// no "." segment inside the name, so every path that escapes the directory
// fails it rather than being admitted. "D:/root/../other/docs/plans/a.md"
// leaves "../other/docs/plans/a.md", "D:/root/x/../docs/plans/a.md" leaves
// "x/../docs/plans/a.md", and a path under another checkout keeps its whole
// absolute self; none of the three matches.
//
// The whole prefix comparison folds case where both sides are drive-rooted,
// because a Windows path names one file whichever case any of its segments
// carries and the model writes the directory either way. Where the path starts
// with "/" the comparison stays case-sensitive, since on a case-sensitive host
// "/home/Root" and "/home/root" are two directories. The remainder is sliced
// out of the path as the model wrote it and still read by PLAN_PATH_PATTERN
// case-sensitively, so the fold reaches the directory's own prefix and never
// admits "DOCS/PLANS/a.md" as the name of a plan document.
//
// It is exported for the unit pins over these shapes: the function is two
// strings in and one out, and the hook path that feeds it is pinned by legs of
// its own.
export function planPathUnderCwd(filePath: string, cwd: string): string | null {
  const slashed = filePath.replace(/\\/g, "/");
  const root = cwd.replace(/\\/g, "/").replace(/\/+$/, "") + "/";
  const rooted = /^([A-Za-z]:|\/)/.test(slashed);
  let candidate: string;
  if (!rooted) {
    // A relative path the model wrote as "./docs/plans/x.md", or with this host's
    // separators as ".\docs\plans\x.md", names the file the bare form names, so
    // the leading current-directory segments come off before the pattern reads
    // it. Only "./" comes off: a "../" segment leaves this directory, and the
    // pattern below refuses what is left of it as it refuses every other escape.
    candidate = slashed.replace(/^(?:\.\/)+/, "");
  } else if (slashed.startsWith(root)) {
    candidate = slashed.slice(root.length);
  } else if (driveRooted(slashed) && driveRooted(root)
    && slashed.toLowerCase().startsWith(root.toLowerCase())) {
    candidate = slashed.slice(root.length);
  } else {
    return null;
  }
  return PLAN_PATH_PATTERN.test(candidate) ? candidate : null;
}

// Whether a path leads with a drive letter, which is what makes its comparison
// above a case-folding one. A path leading with "/" does not.
function driveRooted(path: string): boolean {
  return /^[A-Za-z]:/.test(path);
}

// The entry an answered ask named, at the ask's close. An ask leaves its
// entry active, so the close moves no status, demotes no other entry and
// points activeGoalId nowhere: the open blocking ask was the hold, and its
// close or lift ends it. What it does clear is a blockedReason left on an active
// entry, which only a store written by a controller that paused on an ask
// carries, since an active entry has no reason to be blocked. A paused
// entry keeps its reason, which its pause wrote and goal_resume reads
// back. A paused entry tied to the ask by waitsOnAsk is returned to pending
// on an answered close by releaseAskWaiters in hooks/agent-state.ts, which
// closeAsk runs, and never here.
export const reactivateAskedEntry = (askedNode: GoalNode): void => {
  if (askedNode.status === "active" && askedNode.blockedReason !== undefined) {
    askedNode.blockedReason = undefined;
    askedNode.updatedAt = Date.now();
  }
};

// Section 2 (plan-health-from-the-record): a plan entry is an entry that has
// a plan by resolvePlanPath's ancestor rule, whatever its kind, so a task a
// worker adds under its plan node is one too. A plan entry is judged from its
// plan document rather than from a count of turns: its completedRounds is
// never incremented, the round-budget block never applies to it, and its
// maxRounds is neither read nor changed.
export const isPlanEntry = (state: AgentState, g: GoalNode): boolean =>
  resolvePlanPath(state, g) !== undefined;

// The round text the controller's idle summary and its skip-hash subset
// carry for an entry. A task entry reads its budget; a plan entry has none.
export const roundSummaryText = (state: AgentState, g: GoalNode): string =>
  isPlanEntry(state, g) ? "plan entry, no round budget" : `round ${g.completedRounds}/${g.maxRounds}`;

// How long the git read under a plan document's directory may run before
// $.process.run kills it and rejects. git status on one checkout answers well
// inside this, and the bound keeps a hung git from holding the turn end.
export const PLAN_CHECKOUT_TIMEOUT_MS = 5_000;

// The objective a plan's closing leaf carries, exactly, with the plan's own
// planPath. The walk up adds one such leaf under a plan it holds open, so the
// entry the controller activates and nudges is one goal_done refuses to
// complete until the document reads Complete, a refusal the plan entry itself
// never gets, and while the plan's pass hold stands, as it refuses the plan
// entry. This text alone tells the leaf apart from any other child.
export function closingLeafObjective(planPath: string): string {
  return `Set ${planPath} Status to Complete`;
}

// The open closing leaf under `plan`, or undefined where it has none: a child
// the controller added (source "controller"), whose objective is the plan's
// closing-leaf text and whose status is neither complete nor abandoned. A
// worker's task with the same objective is not one. Derived from the tree on
// every read, so no field records it.
export function closingLeafOf(state: Pick<AgentState, "goals">, plan: GoalNode): GoalNode | undefined {
  if (!plan.planPath) return undefined;
  const objective = closingLeafObjective(plan.planPath);
  return state.goals.find((g) => g.parentId === plan.id && g.objective === objective
    && g.source === "controller" && g.status !== "complete" && g.status !== "abandoned");
}

// Whether `node` is its parent's open closing leaf: the parent carries a
// planPath and closingLeafOf reads this node under it. The texts that tell an
// active entry how to close choose the closing leaf's form by this test.
export function isClosingLeaf(state: Pick<AgentState, "goals">, node: GoalNode): boolean {
  const parent = node.parentId ? state.goals.find((g) => g.id === node.parentId) : undefined;
  return parent !== undefined && !!parent.planPath && closingLeafOf(state, parent)?.id === node.id;
}

// A plan's provenHold as a closing sentence quotes it: stored text, so one
// line, its brackets neutralized, cut to 120 characters.
function holdText(provenHold: string): string {
  return headPoints(bracketSafeText(oneLine(provenHold)), 120);
}

// The closing sentence a plan's closing leaf reads in place of the one that
// asks for goal_done, in the [GOAL TREE] block and in both idle nudges, since
// goal_done on the leaf is refused while the document reads a Status short of
// Complete, or while the plan's provenHold stands. Under the hold the sentence
// names the hold, then the document step as a condition, since the callers
// hold only the store and a closing leaf stands open both while its document
// reads short and while it reads Complete and waits for the pass, then the
// claim and the pause. The path is store text reaching the
// model inside a line the plugin composes, so it is folded onto one line and
// its brackets are neutralized.
export function closingLeafLine(planPath: string, provenHold?: string): string {
  if (provenHold !== undefined) return `This entry is a plan's closing leaf, and its plan ${bracketSafeText(oneLine(planPath))} ${holdText(provenHold)}, so goal_done on the leaf is refused until that check's newest verdict on the record is a pass, or for an exam an inconclusive result. First, if that plan document does not yet read Status: Complete, carry it to Complete; if it already does, go straight to the claim. Then claim the check with done_claim on your last pushed commit, pause this leaf with goal_edit giving the check and that commit, and call goal_done once the note that wakes it reads pass, or for an exam inconclusive.`;
  return `This entry is a plan's closing leaf, which closes itself once the plan document ${bracketSafeText(oneLine(planPath))} reads Complete and its checkout is clean and pushed and its pull request is no longer a draft: goal_done on it is refused while that document reads a Status short of Complete and closes the leaf once the document reads Complete, so the step is to carry that document to Complete.`;
}

// The closing sentence a plan holder reads in place of the one that asks for
// goal_done, in the [GOAL TREE] block and in both idle nudges. A plan holder
// is an entry that itself carries planPath: a task under a plan, a plan's
// closing leaf and a plan entry with no planPath are not one. goal_done on a
// plan holder completes the whole plan, and no goal tool reopens a complete
// entry, so the sentence tells the worker the entry is the plan and not a
// step. The path reaches the model as closingLeafLine's does: on one line,
// its brackets neutralized. While the plan's provenHold stands, goal_done on
// the entry is refused, and the sentence names the hold and the plan's next
// step, then the claim and the pause the worker makes once the plan is
// finished, in place of the finish-the-document words.
export function planHolderLine(planPath: string, provenHold?: string): string {
  if (provenHold !== undefined) return `This entry is the whole plan ${bracketSafeText(oneLine(planPath))}, not one step of it, and the plan ${holdText(provenHold)}: goal_done on this entry is refused while that check's newest verdict is anything but a pass, or for an exam an inconclusive result. Take the plan's next step until the plan is finished. Then, with its finishing gate green and its last commit pushed, call done_claim with the check and that commit, pause this entry with goal_edit naming that check and commit, and close the plan after the wake note reads pass, or for an exam inconclusive.`;
  return `This entry is the whole plan ${bracketSafeText(oneLine(planPath))}, not one step of it, and it completes by itself once that document reads Complete with its checkout clean and pushed and its pull request no longer a draft. Take the plan's next step and close no step with goal_done here: goal_done on this entry marks the whole plan finished, which nothing undoes, so call it only once the plan is finished, handed off or abandoned.`;
}

// A plan document's Status value as the walk up and goal_done quote it: one
// line, its brackets neutralized, cut to 80 characters, since the value is
// text a repository supplies and reaches the model.
export function planStatusText(status: string): string {
  return headPoints(bracketSafeText(oneLine(status)), 80);
}

// The finish-the-document sentence goal_done's answer carries for a plan held
// open, both where the walk up holds it and where goal_done refuses the plan's
// closing leaf. `status` is the document's Status value where the document
// holds the plan open, or null where only the pass hold does. Where the
// plan's provenHold stands and the document holds too, the sentence names
// both steps in order: carry the document to Complete, then the claim and
// the pause. Where only the hold stands, it names the hold, the claim and
// the pause in place of the document's Status.
export function planLeftOpenText(plan: GoalNode, status: string | null): string {
  if (plan.provenHold !== undefined && status !== null) return ` ${plan.id} "${plan.title}" stays open: its plan document reads Status: ${status}, and the plan ${holdText(plan.provenHold)}. Carry the document to Complete first. Then call done_claim with that check and your pushed commit, pause its closing entry with goal_edit giving check and commit, and the plan completes after the pass, or for an exam after an inconclusive result.`;
  if (plan.provenHold !== undefined) return ` ${plan.id} "${plan.title}" stays open: the plan ${holdText(plan.provenHold)}. Call done_claim with that check and your pushed commit, pause its closing entry with goal_edit giving check and commit, and the plan completes after the pass, or for an exam after an inconclusive result.`;
  return ` ${plan.id} "${plan.title}" stays open: its plan document reads Status: ${status}, and it completes once the document reads Complete.`;
}
