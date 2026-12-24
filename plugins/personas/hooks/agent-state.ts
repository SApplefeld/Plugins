// AgentState: the on-disk persistence layer shared by all five loops.
// Access via $.fs.* (read, write, exists).
// One JSON file per project, one owner at a time (the Monitor loop).

// This module imports no value, only types the loader erases, so a script or
// a suite reads it with no resolver for a sibling's path.
import type { RefusalStreak } from "./refusal-hold";
import type { Routine, RoutineSchedule } from "./routines";

/**
 * The bracket class, as the members that open and the members that close. The
 * comment on bracketSafeText below states the class and its two closed lists.
 * This is its one statement among the hook modules, and bracketSafeProblem
 * reads it from here. bin/restart-recap.mjs holds a copy, which
 * test-personas/bracket-class-unit-test.mjs holds to this one. Both patterns
 * carry the g flag for the rewrite, so a reader that asks only where a member
 * sits calls String.prototype.search, which ignores
 * the flag and keeps no position between calls.
 */
export const BRACKET_OPEN = /(?![({\u201A\u201E\u2E42\u301D])[\p{Ps}\u23A1-\u23A3]/gu;
export const BRACKET_CLOSE = /(?![)}\u301E\u301F])[\p{Pe}\u23A4-\u23A6]/gu;

/**
 * One piece of untrusted text with the delivery brackets neutralized, under
 * the same rule bracketSafeProblem refuses on and for the same reason: a
 * bracket-shaped character in text the plugin did not compose lets that text
 * forge a delivery label such as [COORDINATOR id=7]. A model reads a label by
 * likeness, so the rule holds a class with a shape and not the two ASCII
 * square brackets alone. The class is closed at two parts.
 * The first is every character Unicode classes as open or close punctuation,
 * the general categories Ps and Pe, less a closed list of ten kept
 * characters. ASCII ( and ) are kept because they are what this helper
 * emits. ASCII { and } are kept because they carry quoted data and no label
 * uses them. The six quotation marks U+201A, U+201E, U+2E42, U+301D, U+301E
 * and U+301F are kept because they are shaped like commas and primes, where
 * every other quotation mark in the two categories is a corner bracket.
 * The second is a closed list of six pieces of a tall square bracket, U+23A1
 * to U+23A6, which are math symbols and so sit in neither category. The left
 * three open and the right three close.
 * Each opening member reads back as ( and each closing member as ), so a
 * second pass changes nothing. An angle-shaped character outside the two
 * categories, such as < or a guillemet, is outside the class.
 * The two are one rule read two ways. A caller
 * who supplies a persona name can be told to pick another, so that path
 * refuses; a file read has nobody to ask, so this path rewrites. Text
 * carrying no member of the class comes through byte for byte.
 * The guard belongs to the channel the text leaves by rather than to the
 * field that first needed it, so every site that puts text out of a
 * persona's own tree in front of a model calls this one helper: the fleet
 * report's fields as each is read, the fleet prompt the controller tick
 * submits, over every field it carries, and the turn record's own text, at
 * the clamp below that every writer of that field and the load both call. The
 * prompt takes the wider sweep because a tool result is framed as JSON and a
 * submitted turn is not, so a path the plugin composed loses its own brackets
 * there.
 * It lives in this module, which imports nothing, because the store layer is
 * one of its callers: a module this one imported would be linked eagerly by
 * every suite that reads the store.
 */
export function bracketSafeText(text: string): string {
  return text.replace(BRACKET_OPEN, "(").replace(BRACKET_CLOSE, ")");
}

/**
 * Where one line of text ends: CRLF, or any one of LF, CR, VT, FF, NEL
 * (U+0085), LINE SEPARATOR (U+2028) or PARAGRAPH SEPARATOR (U+2029). These
 * are the terminators the bracket rule refuses as field splitters, and every
 * site that splits store-sourced or file-sourced text into lines reads the
 * set from here: a splitter that knows only LF and CR leaves a persona four
 * more characters that start a line the reader of that text will see.
 * It sits in this module for the reason bracketSafeText does. The two are one
 * guard on one channel, text the plugin did not compose reaching a model, and
 * the store layer is a caller of both.
 */
export const LINE_TERMINATOR = /\r\n|[\n\r\v\f\u{85}\u{2028}\u{2029}]/u;

/**
 * One line of text, whatever terminators it arrived carrying, each replaced by
 * a single space. This is the fold every context block owes the text it prints,
 * and it belongs to the block rather than to whichever field first needed it:
 * a block the plugin composes whole states the persona's own situation, so a
 * line inside it that the plugin did not write reads as one the plugin did. A
 * forged `WORKING`, `BLOCKED` or `WAITING` lead is the case that costs
 * something, and a status line needs no bracket, so the bracket rule above does
 * not reach it.
 * It sits here with the terminator set and the bracket rule because the three
 * are one guard on one channel. A print that folds with its own copy of this is
 * a second place the set can drift, which is the defect this module exists to
 * make impossible.
 */
export function oneLine(text: string): string {
  return text.split(LINE_TERMINATOR).join(" ");
}

/**
 * The first `max` code points of a text. `slice` counts UTF-16 code units, so
 * a literal `.slice(0, n)` landing between the two units of an emoji or any
 * other character past the basic plane leaves a lone surrogate, which a
 * reader of the journal, a decisions card or a prompt shows as a replacement
 * mark or refuses as text. Every head cut on a string under hooks/ whose
 * bound is a literal or a named constant of 30 or more runs through this one
 * helper, and the suite test-personas/string-head-unit-test.mjs
 * refuses a cut that does not: it reads a literal bound as written and
 * prices a named bound from the constant's declaration in the sources. A cut
 * bounded by a lowercase parameter or local is outside that sweep and still
 * counts units.
 * The pre-cut at twice the bound keeps the array small on a long receiver such
 * as a planner's raw output, and is exact by two facts: a text of at most
 * `max` code points has at most `2 * max` units, so the pre-cut never shortens
 * it, and a longer text's first `2 * max` units hold at least `max` whole
 * points before any unit the pre-cut split, which falls past the head and is
 * dropped.
 * Its callers are every hook module that cuts a string at the threshold.
 */
export function headPoints(text: string, max: number): string {
  if (!(max > 0)) return "";
  if (text.length <= max) return text;
  return Array.from(text.slice(0, max * 2)).slice(0, max).join("");
}

/**
 * The first `max` items of a list, as a copy, and an empty list at a bound of
 * zero or less: the sibling of headPoints for an array. A list cut by a named
 * bound of 30 or more reads as this call rather than a slice the string-head
 * sweep would have to tell from a string cut, so the sweep prices every named
 * bound alike and never has to know a receiver's type.
 */
export function headItems<T>(items: readonly T[], max: number): T[] {
  if (!(max > 0)) return [];
  return items.slice(0, max);
}

/**
 * The last `max` code points of a text, the mirror of headPoints for a tail
 * cut. The pre-cut from the end is exact by the same arithmetic: a text of at
 * most `max` points is never shortened, and a longer text's last `2 * max`
 * units hold at least `max` whole points after any lone low surrogate the
 * pre-cut opens on, which sits first in the array and falls off the front.
 * Its one caller is the health check in index.ts, on the tail of a probe's
 * captured output.
 */
export function tailPoints(text: string, max: number): string {
  if (!(max > 0)) return "";
  if (text.length <= max) return text;
  return Array.from(text.slice(-max * 2)).slice(-max).join("");
}

export interface MemoryEntry {
  id: string;
  kind: "fact" | "preference" | "lesson" | "goal" | "eval";
  text: string;
  confidence: number; // 0..1
  source: "worker" | "user" | "distilled" | "self-review";
  createdAt: number; // ms
  lastAccessed: number;
  accessCount: number;
  pinned: boolean; // pinned entries survive decay
  provenance?: {
    decisionTimestamps: number[];
    windowRange?: [number, number];
    streak: number;
    trigger: string;
  };
}

// v2 goal shape (retained for migration only).
export interface GoalState {
  id: string;
  objective: string;
  maxRounds: number;
  completedRounds: number;
  status: "active" | "paused" | "complete" | "blocked";
  blockedReason?: string;
  createdAt: number;
  updatedAt: number;
  scores: Array<{
    round: number;
    result: string;
  }>;
}

// v3 goal-tree node.
export interface GoalNode {
  id: string;
  parentId: string | null; // null for the root
  kind: "root" | "plan" | "task";
  title: string;
  objective: string;
  status: "pending" | "active" | "paused" | "complete" | "abandoned" | "blocked";
  source: "operator" | "controller" | "worker" | "roster"; // roster: seeded from the roster entry's goal block
  maxRounds: number; // 0 for the root
  completedRounds: number;
  scores: Array<{ round: number; result: string }>;
  notes: string[];
  roadmapPath?: string; // root only: the roadmap file path
  doneWhen?: string[]; // root only: the statements that must hold for the
                       // goal to be done, from the roster entry's goal block
  doneClaim?: DoneClaim; // open root with done statements only: the check
                       // goal_done claimed for them, whose verdict the
                       // controller tick waits on. goal_done writes it; the
                       // tick deletes it at the verdict or after 25 hours,
                       // and an adoption of other statements deletes it.
                       // Load drops a value isDoneClaim refuses, and drops
                       // it from any other entry
  turnBudget?: number; // root only: the completed turns the goal may spend
                       // before the root blocks with "Turn budget reached"
  turnsSpent?: number; // root only: the completed turns counted against
                       // turnBudget since the seed, the last goal_resume or
                       // the start that adopted the root's first budget
                       // from the roster
  turnsTotal?: number; // root only: the completed turns counted on the root
                       // since its seed, which no goal_resume restarts. A
                       // root seeded before the field, or given its first
                       // budget by an adoption, carries none
  freeTurnsOwed?: FreeTurnOwed[]; // root only: the free turns a release from
                       // a wait earned (earnFreeTurn) and no counted turn has
                       // taken yet, oldest first. Each next counted turn takes
                       // one and adds nothing to turnsSpent. Absent where none
                       // is owed. Load drops an item off its shape
  freeTurnsTaken?: FreeTurnTaken[]; // root only: for each waited thing whose
                       // free turn was taken in the last FREE_TURN_GAP_MS, the
                       // end of that turn, so a release of the same thing
                       // inside that time earns none. Absent where none is
                       // kept. Load drops an item off its shape
  askedBy?: string; // root only: the author the channel envelope named on the
                    // turn goal_create ran in. Absent where the root came from
                    // any other turn or the envelope named no author. The
                    // value is sender-written text, cut at write to
                    // ASKED_BY_MAX_CHARS in hooks/channel-text.ts and
                    // unfolded, so any reader that puts it into a model's
                    // context folds it through bracketSafeText first.
  planningRounds: number; // root only: number of planning events
  consecutiveBlockedPlannings: number; // root only: consecutive all-blocked plannings
  consecutivePlanningFailures: number; // root only (M13): consecutive planner call/parse failures
  planningRound: number; // plan only (M15): which planning round created this node
  createdAt: number;
  updatedAt: number;
  blockedReason?: string;
  sortKey?: number; // plan item 3: activation order key; defaults to createdAt when absent,
                     // so goal_edit's reprioritize can move a pending plan without lying
                     // about when it was actually created.
  lastAskQuestion?: string; // plan item 5 (D5b): the question text of the most
                             // recently closed ask on this node, so the classifier
                             // does not reopen the identical question right away.
  lastAskClosedAt?: number; // when that ask closed (answered, by-reply, or timed out).
  kaizenSignal?: string; // plan item 8.4: set on a plan an earlier self-review loop
                         // raised from the worker's own record, naming the weakness
                         // signal. The loop writes no such node; the tick sends
                         // an open one to the coordinator persona as a finding and
                         // abandons it.
  planPath?: string; // Section 1 (plan-health-from-the-record): the plan document's
                      // path, relative to the persona's working directory, in the
                      // form docs/plans/<name>.md. Set on a plan node only, by
                      // goal_add or filled from the node's own text on load. The
                      // v2/v3 migration itself writes no value; the load-time
                      // fill runs on every migration exit and may fill one.
  lead?: { state: "blocked" | "waiting"; reason: string; at: number; turnedBack?: true } | null; // Section 3:
                      // the worker's own BLOCKED/WAITING first line for a plan entry.
                      // Set and cleared at turn end from the first line of a plan
                      // entry's closing text; a blocked lead is also lifted by
                      // goal_resume and by the idle tick once an ask on the entry
                      // closes after it, and completion by the plan document
                      // clears it. Unset by the v2-v4 migration. holdOf reads it
                      // as the controller's hold; the status is never written for it.
                      // turnedBack marks a blocked lead whose stretch of blocked
                      // closes the turn end already turned back for holding no
                      // open ask. The load reads the lead as stored, so a lead
                      // with no such field, or any value but true, is unmarked.
  chapterCount?: number; // Section 2: the number of "### Chapter N" headings the
                      // plan document held at the last read. Written by the
                      // document read at turn end. Unset by the v2-v4 migration.
  sectionCount?: number; // plan-record-sections Section 1: the number of "### N."
                      // headings in the plan document's "## Sections of Work"
                      // block at the last read. Written by the document read
                      // at turn end where it differs, with no updatedAt touch
                      // and no decision. Unset by the v2-v4 migration.
  nextSection?: string; // plan-record-sections Section 1: the first "Next:" line
                      // under the plan document's highest-numbered Chapter at
                      // the last read, folded through oneLine, its whitespace
                      // collapsed and cut to NEXT_LINE_MAX_CHARS in
                      // hooks/plan-record.ts. Written by the document read at
                      // turn end where it differs and removed where the
                      // document has no such line or the line is empty, with
                      // no updatedAt touch and no decision. Unset by the v2-v4
                      // migration. The value keeps its brackets as written, so
                      // any reader that puts it into a model's context folds
                      // it through bracketSafeText first.
  awaitingYes?: boolean; // Set on a plan goal_add queued at the plan-and-ask
                      // autonomy level outside an operator or coordinator turn:
                      // the entry waits paused for the operator's yes, and
                      // goal_resume refuses it outside those turns. Cleared by
                      // an allowed goal_resume, by goal_edit drop, by an
                      // allowed goal_done by name on the entry or a node under
                      // it, and by completion (clearSettledAwaiting).
  foldedChildren?: number; // A complete plan node's count of direct children
                      // whose nodes moved to the goal history when it
                      // folded (foldablePlans, applyFold). Absent on a node
                      // that never folded. Load drops a value that is not a
                      // positive integer.
  rolledComplete?: number; // Root only: how many complete entries directly
                      // under the root moved to the goal history in a root
                      // roll (rollableRootEntries, applyRootRoll). Absent
                      // reads as 0. goal_status prints it; no decision reads
                      // it. Load keeps it only on the root and only where it
                      // is a whole number of 0 or more.
  rolledAbandoned?: number; // Root only: the same count for abandoned
                      // entries, under the same rules.
  pullRequest?: number; // Plan node only: the number of the pull request the
                      // plan's branch is under. Two writers. goal_add in a
                      // [QUEUE] delivery turn writes it from the record's
                      // labelled `Pull request:` field, in its number or
                      // link form, and the kit event stream's plan-queued
                      // event carries that as its detail. The plan's own
                      // ready, the pr-ready after hook, then sets it from
                      // gh's line, replacing a record's value. Absent on an
                      // entry queued with no record until its ready. Load
                      // drops a value that is not a positive integer.
  branch?: string; // Plan node only: the plan's branch, written by the same
                      // goal_add from the record's `Branch:` field and set
                      // by the plan's own ready from the host's head branch
                      // of the pull request. Load drops a value off the
                      // branch shape, QUEUE_BRANCH_FORM with no ".." and no
                      // trailing "/".
  pullRequestUrl?: string; // Plan node only: the pull request's link, written
                      // by the same goal_add where the `Pull request:` field
                      // is the link form, absent for the number form, and
                      // set by the plan's own ready from the host's link.
                      // Load drops a value isPullRequestLink refuses.
  anchorCommit?: string; // Plan node only: the commit that holds the plan's
                      // document as its author wrote it, from the record's
                      // `Anchor commit:` field, written by the same goal_add.
                      // The plan is examined on that text. Load drops a value
                      // that is not 40 lower-case hexadecimal characters.
  queuedBy?: string; // Plan node only: the persona that sent that record, by
                      // the label the plugin gave it at delivery, written
                      // beside anchorCommit. It is the author the plan's exam
                      // names. Absent where the label names no sender. Load
                      // drops a value off PERSONA_NAME_RE.
  pausedByOperatorLine?: true; // Set on each node an operator's [PAUSE] line
                      // paused, the plan holder and its active leaf, and on
                      // each node it held while waiting on a pull request or a check.
                      // A [RESUME] line finds what it resumes by this flag,
                      // never by activeGoalId, and the resume clears it.
                      // While any node carries it the controller releases
                      // no node waiting on a pull request or a check. Load drops a
                      // value that is not true.
  pausedAt?: number; // The clock of the write that put the node in paused.
                      // Read only from a paused node, so no writer clears it
                      // and a value left on a node that has since resumed is
                      // never read. Load drops a value that is not a finite
                      // number.
  blockedAt?: number; // The clock of the write that put the node in blocked,
                      // read only from a blocked node and held to the same
                      // rules as pausedAt.
  releasedBy?: string; // The party whose act lets a paused node move again,
                      // in the form releaserOf stores. Read only from a
                      // paused node, as pausedAt is. Every pause written
                      // now names one, and a paused node loaded from a
                      // store an older build wrote may lack it. Load drops
                      // a value releaserOf refuses.
  waitsOnAsk?: string; // The id of the one ask on this persona's ledger a
                      // paused node waits on, written by the plugin alone
                      // from the pause reason by askLinkOf: goal_edit's
                      // pause sets or deletes it, every other write of
                      // paused deletes it, and the load sets it on a
                      // paused node below the root that holds none and
                      // that the operator's [PAUSE] line did not pause. That
                      // ask's answered close returns the node to pending
                      // (releaseAskWaiters) and the node keeps the id.
                      // goal_resume and goal_edit's repend delete it. Load
                      // drops a value that is not a non-empty string.
  waitsOnPullRequest?: string; // The link of the one pull request a paused
                      // node waits on, in a form isPullRequestLink takes.
                      // goal_edit's pause alone writes it, from its
                      // pullRequest argument, and every other write of
                      // paused deletes it. Read only from a paused node. The
                      // controller's idle tick reads the pull request's
                      // state from the host and returns the node to pending
                      // once it reads merged or closed, or once the node has
                      // been paused PULL_REQUEST_WAIT_FALLBACK_MS
                      // (releasePullRequestWaiter), and that release deletes
                      // it. goal_resume and goal_edit's repend delete it.
                      // Load drops a value off both link forms, and drops it
                      // from a node that is not paused.
  waitsOnOutcomes?: PullRequestWaitOutcomes; // What else ends the wait on
                      // waitsOnPullRequest, beside merged and closed: the
                      // list of the one word ready. goal_edit's pause alone
                      // writes it, from its outcomes argument, and it goes
                      // wherever waitsOnPullRequest goes. Load drops any
                      // other value, and drops it from a node that holds no
                      // waitsOnPullRequest.
  provenHold?: string; // Plan holder only: why the plan may not complete
                      // yet, `needs a pass from check '<check>'`, while the
                      // check tied to the plan by its declaration's `plan`
                      // key has no pass as its newest verdict on the record,
                      // and, for an exam, no inconclusive result either.
                      // Set and deleted by provenHold's callers in
                      // hooks/index.ts, hooks/tool-call.ts and
                      // hooks/turn-complete.ts wherever the plan could
                      // complete and at each turn end that visits it; the
                      // closing sentences in hooks/plan-route.ts read it.
                      // Load drops a value that is not a non-empty string,
                      // and drops it from an entry with no planPath.
  verdict?: "pass" | "unverified"; // Complete plan holder, or complete root
                      // with done statements, only: whether the check tied
                      // to the plan had a pass as its newest verdict on the
                      // record as the plan completed, or the check of the
                      // root's statements a pass on the claimed commit. Set
                      // by completeLeafReturningClosed in hooks/index.ts for
                      // a plan and by readyRootToClose in
                      // hooks/goal-persona.ts for the root, and printed by
                      // planVerdictSuffix. An entry that completed with no
                      // mark carries neither field. Load drops another
                      // value, and drops it from an entry that is not
                      // complete.
  verdictReason?: string; // Why `verdict` is unverified: one of
                      // PLAN_VERDICT_REASONS, or `inconclusive: <detail>`
                      // with the detail of the record's line. An open plan
                      // holder carries `repository not listed` with no
                      // `verdict` while its exam cannot name its repository
                      // (declareExam in hooks/index.ts), and its completion
                      // keeps it. Load drops a value isPlanVerdictReason
                      // refuses, and drops it from an entry that is not
                      // complete, so each turn end stores an open one again.
  waitsOnRecord?: RecordWaitLink; // What a paused node waits on through the
                      // verdict record, a check's verdict or the end of a
                      // plan, a goal entry or an ask, and the wait file that
                      // ends the wait. With no `type`: `id` the check's
                      // record id `<repository>/<check>`, `commit` the work's 40
                      // lower-case hexadecimal characters, `after` the seq of
                      // the record's newest line at the pause, a whole number,
                      // and `wait` the wait id. With a `type`, the link names
                      // a plan, a goal entry or an ask by its record id
                      // instead (isRecordThingId), with `commit` empty and
                      // `after` 0. goal_edit's pause alone writes it, from
                      // its check and commit arguments or its waitFor and
                      // waitId, and every other write of paused deletes
                      // it. Read only from a
                      // paused node. The controller's idle tick reads the
                      // verdict record and returns the node to pending on a
                      // verdict for the commit with a seq above `after`, on
                      // the wait's timed-out line, on a stopped manager, or
                      // once the node has been paused 25 hours; a typed link
                      // on the thing's end, on those two, or after 169 hours
                      // (releaseRecordWaiter), and that release deletes it.
                      // goal_resume and goal_edit's repend delete it. Load
                      // drops a value with a member absent or off its form,
                      // drops it from a node that is not paused, and drops it
                      // beside another link, since a node waits on one thing.
  ownerNote?: string; // The owning session's one note on an open entry, a
                      // fact about the entry that changed after its text
                      // was written. Three writers set it. goal_edit's note
                      // action writes it, folded with oneLine and cut to
                      // OWNER_NOTE_MAX code points, replacing any note before
                      // it, and deletes it for a reason empty after the fold.
                      // A pull request release (releasePullRequestWaiter)
                      // writes what the read found: for merged and closed
                      // in place of any note, cut the same way, and for
                      // ready and 24 hours after the seat's part, in place
                      // of any earlier release text (noteWithRelease). A
                      // record release (releaseRecordWaiter) writes the note
                      // of the word that released it, in place of any note.
                      // It is kept apart from notes, whose last item the planner
                      // reads as a completed plan's completion note. The
                      // field stays on an entry that completes or is
                      // dropped. Every print of it in the session's prompts
                      // and in goal_status goes through ownerNoteLine, which
                      // prints none for such an entry; the owner_note_set
                      // decision's detail carries the text to the
                      // self-review prompt, folded and bracket-safe there.
                      // Load drops a value that is not a non-empty string.
  runLines?: RunLines; // Plan holder only: the run lines of the plan's run,
                      // the messages hooks/run-lines.ts decides and the
                      // turn-end handler sends to the session's own thread.
                      // Absent until the run opens, and the run is open
                      // while closedAt is absent.
}

// One free turn a release from a wait earned: the entry released and the
// thing it waited on, the pull request link or the record id.
export interface FreeTurnOwed {
  entry: string;
  thing: string;
}

// The end of the turn that took a waited thing's last free turn.
export interface FreeTurnTaken {
  thing: string;
  at: number;
}

// The things other than a check a node can wait on through the record.
export const RECORD_THING_TYPES = ["plan", "goal-entry", "ask"] as const;
export type RecordThingType = (typeof RECORD_THING_TYPES)[number];

// The link of a node waiting on the verdict record (GoalNode.waitsOnRecord).
// With no `type` it waits on a check's verdict. With a `type` it waits on
// that thing's end, `commit` is the empty string and `after` is 0.
export interface RecordWaitLink {
  type?: RecordThingType;
  id: string;
  commit: string;
  after: number;
  wait: string;
}

const isRecordRepoName = (x: string): boolean => x.length >= 1 && x.length <= 40 && /^[a-z0-9][a-z0-9-]*$/.test(x) && x !== "request";

// Whether `x` is a plan stem, a plan document's file name less `.md`: 1 to
// 100 characters of a to z, 0 to 9, the underscore, the dot and the hyphen,
// opening with a letter or a digit.
export function isPlanStem(x: unknown): x is string {
  return typeof x === "string" && x.length >= 1 && x.length <= 100 && /^[a-z0-9][a-z0-9_.-]*$/.test(x);
}

// Whether `id` is the record id of a thing of `type`: `<repository>/<plan
// stem>` for a plan, the stem in isPlanStem's form; and
// `<persona>/<entry id>` or `<persona>/<ask id>` for a goal entry or an ask,
// each part 1 to 60 characters of letters, digits, the underscore and the
// hyphen that opens with no hyphen. The whole is at most 160 characters of
// the record's id form. These are the forms the manager's work.mjs holds,
// stated here because this module imports nothing.
export function isRecordThingId(type: unknown, id: unknown): boolean {
  if (typeof id !== "string" || id.length > 160 || !/^[A-Za-z0-9_][A-Za-z0-9_./#-]*$/.test(id)) return false;
  const parts = id.split("/");
  if (parts.length !== 2) return false;
  if (type === "plan") return isRecordRepoName(parts[0]) && isPlanStem(parts[1]);
  const personaPart = (x: string): boolean => x.length >= 1 && x.length <= 60 && /^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(x);
  return (type === "goal-entry" || type === "ask") && personaPart(parts[0]) && personaPart(parts[1]);
}

// Whether a stored value is a RecordWaitLink in its forms: a wait id of 1 to
// 120 characters; and with no `type`, a check's record id of two names of 1
// to 40 characters of a to z, 0 to 9 and the hyphen, the repository never
// `request`, a commit of 40 lower-case hexadecimal characters and a whole
// `after`; or with a `type` of RECORD_THING_TYPES, that thing's record id
// (isRecordThingId), an empty commit and an `after` of 0. A `type` of any
// other value is off the form. These are the forms hooks/proven-done.ts and
// hooks/proven-record.ts hold, stated here because this module imports
// nothing.
export function isRecordWaitLink(value: unknown): value is RecordWaitLink {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const { type, id, commit, after, wait } = value as Record<string, unknown>;
  const waitOk = typeof wait === "string" && wait.length >= 1 && wait.length <= 120 && /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(wait);
  if (type !== undefined) {
    return RECORD_THING_TYPES.some((t) => t === type) && isRecordThingId(type, id) && commit === "" && after === 0 && waitOk;
  }
  const name = (x: string): boolean => x.length >= 1 && x.length <= 40 && /^[a-z0-9][a-z0-9-]*$/.test(x);
  const parts = typeof id === "string" ? id.split("/") : [];
  return parts.length === 2 && isRecordRepoName(parts[0]) && name(parts[1])
    && typeof commit === "string" && /^[0-9a-f]{40}$/.test(commit)
    && Number.isSafeInteger(after) && (after as number) >= 0
    && waitOk;
}

// A claim of the check that examines a root's done statements: the check's
// id, the repository's short name, the claimed commit, and the time of the
// claim in milliseconds since the epoch.
export interface DoneClaim {
  check: string;
  repo: string;
  commit: string;
  at: number;
}

// Whether a stored value is a DoneClaim in its forms: `goal-` and 12
// lower-case hexadecimal characters, a repository name, a whole commit id and
// a whole time. The tick and the context blocks read the fields as stored, so
// the load holds them here.
export function isDoneClaim(value: unknown): value is DoneClaim {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const { check, repo, commit, at } = value as Record<string, unknown>;
  return typeof check === "string" && /^goal-[0-9a-f]{12}$/.test(check)
    && typeof repo === "string" && isRecordRepoName(repo)
    && typeof commit === "string" && /^[0-9a-f]{40}$/.test(commit)
    && Number.isSafeInteger(at) && (at as number) >= 0;
}

// The longest an owner note runs, in code points.
export const OWNER_NOTE_MAX = 300;

/**
 * The line that prints an entry's owner note: empty where the entry holds
 * none or is complete or abandoned, and otherwise one line naming the entry
 * and its note, ending in a line break. A settled entry keeps any note it
 * held, since neither completion nor a drop deletes the field, so the status
 * test here is what stops a note relabelling finished or dropped work. The
 * note is text a session wrote, bound for the session's own prompts, so it
 * takes the fold, the cut to OWNER_NOTE_MAX code points and the bracket rule
 * here, at the print, in the order the ask line applies them: a note cannot
 * then read as a record bracket or a status lead, and a long value the load
 * kept, which any non-empty string is, never reaches a prompt whole. The
 * [GOAL TREE] block, both idle nudges and goal_status each print a note
 * through this one helper, so the guard has one place to live.
 */
export function ownerNoteLine(entry: GoalNode): string {
  if (typeof entry.ownerNote !== "string" || entry.ownerNote === "") return "";
  if (entry.status === "complete" || entry.status === "abandoned") return "";
  return `Owner note on ${entry.id}: ${bracketSafeText(headPoints(oneLine(entry.ownerNote), OWNER_NOTE_MAX))}\n`;
}

// A plan holder's run-line state. The start, section and close moments are
// settled at the persona's own turn end in a worker session, and each
// settled moment adds one to byTurn, byPlugin or unsent.
export interface RunLines {
  title?: string; // the plan document's title, written at each persona's
                  // own turn end whose reading carries one; a line names the
                  // plan by its planPath's file name while this is absent
  startedAt: number; // the clock where the run opened
  chapters: number; // the Chapter count the thread has been told of
  closedAt?: number; // the clock where the run closed; absent while it is open
  threadAt?: number; // the clock of the last line recorded reaching the
                     // thread in this run, the worker's own or the plugin's
  tickAt?: number; // the clock of the controller tick's last hour-line try
  turnTriedAt?: number; // the clock of a turn end's last hour line not taken
  hourPosition?: number; // the place the last taken hour line told, as
                         // hourPositionOf reads one, but for an hour send that
                         // returned after its in-flight mark was replaced;
                         // absent where the run has told no place, or a stall
                         // line was taken since, but for a stall send that
                         // returned after its in-flight mark was replaced
  stallAt?: number; // the clock of the controller tick's last stall-line try
  stalls?: number; // stall lines the thread took, but for a stall send that
                   // returned after its in-flight mark was replaced; reads as
                   // 0 where absent
  byTurn: number; // moments at which the turn made a reply of its own
  byPlugin: number; // start, section and close lines the thread took
  hours: number; // hour lines the thread took
  unsent: number; // run-line sends of any kind the thread did not take, by a
                  // throw or a returned deny or tool error
  replies: number; // the model's own reply-tool calls while the run was open
}

export interface EnvErrors {
  consecutiveErrorTurns: number;
  toolErrorsLastTurn: number;
  lastErrorAt?: number;
  handledAt?: number;
}

export interface EnvGit {
  branch: string;
  dirty: number;
  ahead: number;
  behind: number;
  lastCommitAt: number;
  sampledAt: number;
}

export interface EnvHealth {
  command: string[];
  exitCode: number;
  tail: string;
  ranAt: number;
  forNodeId: string | null;
}

export interface EnvState {
  git: EnvGit | null;
  health: EnvHealth | null;
  errors: EnvErrors;
  refusals: RefusalStreak;
}

// The refused-turn streak with nothing counted, a fresh object at each call.
// Its type and its rules live in hooks/refusal-hold.ts.
export function freshRefusalStreak(): RefusalStreak {
  return { consecutive: 0, sessionId: null, lastAt: null, category: null, toldAt: null, tries: 0, triedAt: null };
}

// G4: envNotable per plan section 4: dirty > 0 AND last commit older than 30 min;
// health exit non-zero; error streak at least 3 (I2: aligned with controller escalation threshold).
export function envNotable(env: EnvState, now: number): string[] {
  const facts: string[] = [];
  if (env.git && env.git.dirty > 0 && now - env.git.lastCommitAt > 30 * 60_000) {
    facts.push(`git: ${env.git.branch} dirty ${env.git.dirty} ahead ${env.git.ahead} behind ${env.git.behind}`);
  }
  if (env.health && env.health.exitCode !== 0) {
    facts.push(`health: exit ${env.health.exitCode} for ${env.health.forNodeId || "no-node"}`);
  }
  if (env.errors.consecutiveErrorTurns >= 3) {
    facts.push(`errors: streak ${env.errors.consecutiveErrorTurns}`);
  }
  return facts;
}

export interface SentFinding {
  signal: string;
  text: string;
  sentAt: number;
  writer: string;
  seq: number;
  delivered: boolean;
}

// The proposal an idle persona sent the coordinator persona inside a proposal
// turn. `writer` and `seq` key the record in the coordinator persona's inbox,
// and the entry settles as a finding's does: a record read back as delivered,
// answered, resolved or absent sets `delivered`, and one read back as skipped
// is sent again with the same text under a new writer and seq.
export interface SentProposal {
  text: string;
  writer: string;
  seq: number;
  delivered: boolean;
}

// A [PROPOSAL] or [STARTED] record the shared add sent the coordinator persona
// for a plan the autonomy level admitted, whether the model's own goal_add made
// that add or the promotion route did at a turn's end for a record whose turn
// wrote a plan document. `awaitingYes` is true for a [PROPOSAL], whose entry
// waits for the operator's yes, and false for a [STARTED].
// `writer` and `seq` key the record in the coordinator persona's inbox. The
// entry leaves the list once its record reads delivered, answered, resolved
// or absent, once its goal entry no longer needs it, or once a resend has no
// road. A record read back as skipped is sent again under the live session,
// and `resends` counts those sends. Once it reaches PLAN_RECORD_MAX_RESENDS
// in hooks/index.ts, a record read back as skipped is not sent again: the
// entry leaves the list and its text is announced on the persona's own thread.
export interface SentPlanRecord {
  nodeId: string;
  awaitingYes: boolean;
  text: string;
  writer: string;
  seq: number;
  resends: number;
}

// A quiet inbox record the drain took: `id` and `key` name the record in the
// commons store, `at` is the instant it was written, and `ground` is the
// label the drain read from the live claims at the take. The carry builds the
// record's line under this `ground`, never under a field read back from the
// store, and reads the record's text from the store by `key`. The entry
// leaves the list when a tool result carries the record, or when the record
// has left the store, fails the record rule or reads neither delivered nor
// pending.
export interface QuietHeld {
  id: string;
  key: string;
  ground: string;
  at: number;
}

// The most entries the held list keeps. A quiet record found while the list
// is full stays pending in the store until an entry leaves.
export const QUIET_HELD_MAX = 64;

// A record this persona's model sent with agentic_say, listed so a later
// session of the persona learns where nobody took it. A quiet message, an
// answer to an ask and the idle proposal, which the plugin sends again itself,
// are not listed. `id` and `key` name the record in the commons store,
// `target` is the persona it was sent to, `writer` the session that sent it,
// `at` the instant of the send, and `head` the start of its text, on one line
// and bracket-safe. `told` turns true once a [SENT RECORDS] prompt carries the
// entry, or once sentRecordFate in hooks/operator.ts reads its record as
// settled.
export interface SentRecord {
  id: string;
  key: string;
  target: string;
  writer: string;
  at: number;
  head: string;
  told: boolean;
}

// The bounds of the sent list, applied at each append and each load: the
// newest entries kept, and the age past which an entry is dropped. An entry
// they drop is gone whether or not it was told.
export const SENT_RECORDS_MAX = 40;
export const SENT_RECORDS_KEEP_MS = 24 * 60 * 60 * 1000;

// The most code points of a record's text a sent entry keeps.
export const SENT_RECORD_HEAD_MAX = 200;

function boundedSentRecords(entries: SentRecord[], now: number): SentRecord[] {
  return entries.filter((entry) => now - entry.at <= SENT_RECORDS_KEEP_MS).slice(-SENT_RECORDS_MAX);
}

// Adds one send to the sent list, untold, with its head cut from `text`.
export function noteSentRecord(state: AgentState, sent: Omit<SentRecord, "head" | "told"> & { text: string }): void {
  const { text, ...entry } = sent;
  const head = bracketSafeText(headPoints(oneLine(text), SENT_RECORD_HEAD_MAX));
  state.monitor.sentRecords = boundedSentRecords([...state.monitor.sentRecords, { ...entry, head, told: false }], entry.at);
}

// A long-term goal: the idea a persona is working towards. It is held in a
// list beside the goal tree, not as a node in it, and no tree walker reads
// that list, so a long-term goal is never activated and never holds a root
// open. goal_longterm adds and drops entries, and goal_create leaves the list
// as it is.
export interface LongTermGoal {
  id: string;
  title: string;
  objective: string;
  createdAt: number;
}

// The most long-term goals a persona holds at once. The list is shown in a
// prompt, so it is kept short, and goal_longterm refuses an add past it.
export const LONG_TERM_GOAL_CAP = 5;

// The persona's autonomy level: what it may do with work it found on its own.
// The list is closed at these three, in order of widening, and the operator
// alone sets the level, through goal_autonomy. A store with no level, or with
// a value outside the list, reads as "propose".
export const AUTONOMY_LEVELS = ["propose", "plan-and-ask", "plan-and-start"] as const;
export type AutonomyLevel = (typeof AUTONOMY_LEVELS)[number];

// Whether a stored or supplied value is one of the three levels.
export function isAutonomyLevel(value: unknown): value is AutonomyLevel {
  return typeof value === "string" && (AUTONOMY_LEVELS as readonly string[]).includes(value);
}

// One working item on a goal's task list. The list sits beside the goal tree,
// never in it: a task names the goal it belongs to by goalId and lives only as
// long as that goal is open, since reapCompletedGoalTasks drops it once the
// goal is complete or abandoned, or no longer in the tree. A goal_create that
// replaces the tree therefore drops every task the old tree's goals held.
export interface TaskItem {
  id: string;
  goalId: string;
  text: string;
  done: boolean;
  addedAt: number;
  doneAt?: number;
}

// The most tasks one goal holds at once.
export const MAX_TASKS_PER_GOAL = 20;

// The routine table's limits: the most routines one persona holds, the
// longest a routine's note runs in code points, and the longest an hours
// routine waits between fires. The shapes are in routines.ts.
export const ROUTINES_MAX = 10;
export const ROUTINE_TEXT_MAX_POINTS = 500;
export const ROUTINE_HOURS_MAX = 168;

// The most task lines the injected task list shows before it names the rest
// by count.
export const TASK_LIST_MAX_LINES = 12;

// A task id, minted in the goal nodes' shape: a prefix, the clock in base 36,
// and a random tail. The "tk-" prefix is one no goal node or long-term goal
// carries, so a task id never reads as a goal id.
export function newTaskId(now: number): string {
  return `tk-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// What a turn record can be. The set is closed at these five. "open" is the
// live intention a message arrived with; the other four are closed states a
// record never leaves. "delivered" is the turn that answered it, "superseded"
// a later message that replaced it, "expired" the timeout below, and
// "promoted" a record that became a goal entry or a task.
export const TURN_RECORD_STATUSES = ["open", "delivered", "superseded", "expired", "promoted"] as const;
export type TurnRecordStatus = (typeof TURN_RECORD_STATUSES)[number];

// Whether a stored or supplied value is one of the five statuses.
function isTurnRecordStatus(value: unknown): value is TurnRecordStatus {
  return typeof value === "string" && (TURN_RECORD_STATUSES as readonly string[]).includes(value);
}

// One message held as an intention. A record sits beside the goal tree and
// never in it: nothing that reads `goals`, the idle branch and the nudge among
// them, sees a record, so a record is never scored, budgeted or nudged. At most
// one record is open at a time, which enforceInvariants repairs on load, and a
// record that is not open is closed for good. goalId names the entry the record
// is a step of, where the message stepped one. planPath names the plan document
// the turn wrote, and taskId the task the record became. turnId is absent at the
// open, since the record opens before the turn it belongs to has an id.
//
// pendingStamps carries the record's own unsettled journal outcomes rather than
// anything about the intention. One entry per turn-open call that opened or
// continued this record, each present exactly while that call's
// record_delivered_within outcome is still unwritten: the writer drops an entry
// as it writes its line, which is what holds one call to one outcome line. The
// list is what a continuation needs, because a record carried across several
// messages was opened by one call and continued by others, and each of those
// calls owes an outcome of its own. `turns` counts the persona's own turn
// completions since that entry's own call, which is what the outcome's "within
// three turns" is measured over, so a call that joined a record already three
// messages old is still measured from where it joined.
export interface TurnRecordStamp {
  stampId: string;
  turns: number;
}

// dispositionStamps is the second list of unsettled journal outcomes, for the
// turn-disposition question, and it is a list of its own rather than more
// entries in pendingStamps. The two outcomes settle on different events and
// carry different values: a turn-open call's record_delivered_within settles at
// a delivery or after a counted number of the persona's own turns, while a
// turn-disposition call's next_prompt_kind settles at the next external
// message, to that message's turn-open verdict where one was read and to
// `fallback` where none was, or as `none` once the record has expired, and so
// needs no turn count. The record_delivered_within writer settles and drops
// every entry of pendingStamps by name, so a disposition stamp parked there
// would be answered with the wrong outcome kind and dropped before its own
// writer ran. One entry per turn-disposition call asked over this record, each
// present exactly while its outcome is unwritten; a record open across several
// turn ends holds several.
export interface TurnRecord {
  id: string;
  text: string;
  openedAt: number;
  status: TurnRecordStatus;
  turnId?: string;
  goalId?: string;
  planPath?: string;
  taskId?: string;
  closedAt?: number;
  pendingStamps?: TurnRecordStamp[];
  dispositionStamps?: string[];
}

// Whether a stored or supplied value is one pending stamp. A stamp id that is
// not a string names no call line, and a count the plugin cannot compare against
// the threshold leaves an outcome that is never written, so both are read as
// strictly as closedAt is.
function isTurnRecordStamp(value: unknown): value is TurnRecordStamp {
  const stamp = value as Partial<TurnRecordStamp> | null;
  return !!stamp && typeof stamp === "object"
    && typeof stamp.stampId === "string" && Number.isFinite(stamp.turns);
}

// The most records the store holds at once, counting only the closed ones: the
// cap never drops an open record.
export const TURN_RECORDS_MAX = 20;

// How long an open record stands before the reap expires it. A day, because an
// idle open record costs nothing while it stands (it is never nudged, and it is
// a durable compaction boundary) and holds a stale intention against every
// later message once its turn is long past.
export const TURN_RECORD_TIMEOUT_MS = 24 * 60 * 60 * 1000;

// The most characters a record's text carries. The text is an excerpt of the
// message or one line naming what it asked, so it is cut rather than refused.
export const TURN_RECORD_TEXT_MAX = 80;

// Cuts a record's text to the maximum above and neutralizes its brackets. Both
// belong to the record field rather than to whichever caller first needed them,
// so every producer of a record's text calls this: the load, which reads a store
// the plugin did not write, and the sites that open a record from a message or
// from a worded line. A producer that cuts the text by hand instead reproduces
// the length it can see and drops whatever this rule gains later.
//
// The text is an external message, and goal_status prints it into a tool result
// the model reads, one line above the tree, beside lines whose own text is
// guarded there. So a '[' in it could forge a delivery or authority label such
// as [SUPERVISOR-ASK id=1] or [COORDINATOR id=7], which bracketSafeText is the
// one rule for. The guard runs here rather than at that print, so every reader
// of the field inherits it and no future one has to remember.
//
// The line terminators are folded for the same reason and at the same place.
// The record's text is also a goal entry's title once the promotion route
// stores it there, and the prompt hook writes a title into the goal-tree block
// unfolded, on a line of its own. So a terminator inside the text starts a line
// in that block, where a forged WORKING, BLOCKED or WAITING lead would read as
// the plugin's own. Brackets cannot be forged past the rule above, and a status
// line needs no bracket. The order is the one every other guarded field takes:
// cut to length, fold to one line, then neutralize the brackets.
export function clampTurnRecordText(text: string): string {
  return bracketSafeText(oneLine(headPoints(text, TURN_RECORD_TEXT_MAX)));
}

// A record id, minted in the goal nodes' shape: a prefix, the clock in base 36,
// and a random tail. The "tr-" prefix is one no goal node, long-term goal or
// task carries, so a record id never reads as a goal id or a task id.
export function newTurnRecordId(now: number): string {
  return `tr-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface MonitorState {
  sessionStart: number;
  turnCount: number;
  lastTurnId?: string;
  lastTurnComplete?: number;
  totalToolCalls: number;
  errors: number;
  env: EnvState;
  selfReview: {
    count: number;          // reviews in the current hourly window
    lastAt: number;         // 0 = never
    turnsSince: number;     // turns since last review (0 = fresh / just reviewed)
    windowStart: number;    // ms; reset count when now - windowStart >= 3600000
    pendingPeriodic: boolean; // set by goal_done, consumed by tick (S9)
    lastInjectAt: number;   // 0 = never; gates lesson_inject (S11)
    // The finder's ledger of the self-review findings it sent. The inbox
    // record is only the carrier: a record can be skipped, and a delivered
    // one is swept, so this list is what the settle step reads back and what
    // the cool-off counts from. `writer` and `seq` key the record in the
    // coordinator persona's inbox; an entry announced on the persona's own
    // thread instead carries an empty writer and a seq of 0.
    sent: SentFinding[];
  };
  // The idle proposal. `askedAt` is the clock at the last [PROPOSE] turn, 0
  // before the first, and the next ask waits PROPOSAL_EVERY_MS from it.
  // `sent` is the proposal the persona sent in answer, null where it sent
  // none; each ask clears it.
  proposal: {
    askedAt: number;
    sent: SentProposal | null;
  };
  // The records goal_add sent for plans the autonomy level admitted, which a
  // quiet tick reads back while their entries still need them.
  planRecords: SentPlanRecord[];
  // The held list: the quiet records the drain took with no prompt
  // submitted, which a main-loop tool call's result carries, oldest first.
  quietHeld: QuietHeld[];
  // The sent list: the records the model sent with agentic_say, oldest first,
  // which an idle tick of a later session reads back.
  sentRecords: SentRecord[];
  cost: {
    classify: { count: number; estTokens: number };
    reason: { count: number; estTokens: number };
    selfReview: { count: number; estTokens: number };
    planner: { count: number; estTokens: number };
    nudge: { count: number };
    forkUsage: null | ForkUsage;
    consecutiveSkips: number;
    nudgeWindow: { start: number; count: number };
    callWindow: { start: number; count: number };
    lastSummaryHash: number; // FNV-1a hash of the stable summary subset for D2
    capNoticeWindowStart: number; // AK2: latches cost_cap_reached to one emission per window
  };
}

export interface NudgeBudget {
  lastNudgeAt: number;
  consecutiveNudgesWithoutOnGoal: number;
}

/**
 * The six health classes the steward reports on. Each is one word for a whole
 * fleet row. The fourth is not a variant of the third: an enabled persona that
 * has never come up has no commons entry at all, so it reports a null
 * heartbeat age and satisfies none of the other five. The fifth is a live
 * idle persona whose published inbox drain stamp is older than the bound
 * fleetHealthOf in hooks/fleet.ts computes from the tick and heartbeat it
 * publishes beside the stamp: its heartbeat is live and its keeper content,
 * and only the stamp says delivery stopped.
 *
 * They live here beside the memo the watcher's reading is made of, which is
 * written in these words.
 */
export const FLEET_HEALTH = {
  held: "held",
  backingOff: "backing off",
  stale: "stale",
  noClaim: "no live claim while the roster enables it",
  deliveryWedged: "delivery wedged",
  healthy: "healthy",
} as const;
export type FleetHealth = (typeof FLEET_HEALTH)[keyof typeof FLEET_HEALTH];

/**
 * What a class value carries when the roster's own entry for that persona is
 * disabled. The roster flag is part of the value the watcher compares rather
 * than a field beside it, so flipping an entry to disabled is itself a change
 * with a line of its own. Without that the flip is invisible: a running
 * persona reads the same class either way, and once it exits its commons entry
 * ages out and the disabled branch reads healthy again, so a persona can write
 * `"enabled": false` into its own roster entry, exit, and leave the fleet with
 * nothing reported before, during or after.
 */
export const FLEET_DISABLED_TAIL = " under a disabled roster entry";

/**
 * What a class value carries when the process keeper has written no state file
 * for that persona. An absent keeper.json is the one unread thing the health
 * reduction passes over, because a persona on its first-ever launch has none
 * for the whole of that run, and that reading is borrowable: the file sits in
 * the persona's own run directory, so a persona whose class the watcher is
 * reporting can delete it and fall back to healthy, which the quiet window
 * then holds back. The file's presence is part of the value compared for that
 * reason, so gaining or losing it is a change with a line of its own whatever
 * the class does.
 */
export const FLEET_KEEPER_UNWRITTEN_TAIL = " with no keeper state written";

/**
 * The value the watcher compares and stores for one persona: its health class,
 * whether the roster enables it, and whether the process keeper has written
 * any state for it. The two qualifiers are independent, so a value can carry
 * both, and they are appended in a fixed order because this text is compared
 * as text.
 */
export function fleetClassValue(health: FleetHealth, enabled: boolean, keeperStateUnwritten: boolean): string {
  const disabled = enabled ? "" : FLEET_DISABLED_TAIL;
  return `${health}${disabled}${keeperStateUnwritten ? FLEET_KEEPER_UNWRITTEN_TAIL : ""}`;
}

/**
 * Two of the three entries the watcher's reading holds that are not personas:
 * how the roster file itself read, and what its entries could not be turned
 * into. The third, how the last controller tick ended, belongs to the tick and
 * is named there. All three keys carry spaces, which the persona-name rule
 * refuses, so no roster persona can take any of them.
 */
export const FLEET_ROSTER_STATE_KEY = "the roster reading itself";
export const FLEET_ENTRY_PROBLEMS_KEY = "the roster entries that carry a problem";

/**
 * What the controller tick's fleet watcher remembers about one key of its
 * reading between ticks.
 *
 * `class` is the class the last reading produced, which is what a further
 * reading is compared against. `reported` is what the key reads as told: the
 * class the last line the watcher submitted actually named, which is what the
 * operator was last told, and the empty string while no line has named a
 * health class for the key, save in two cases. One is a key whose move into
 * `delivery wedged` the wedge lead holds before any line has named it. The
 * other is a key that left the roster before any line had named it and comes
 * back inside its departure line's quiet window, where the return is held. In
 * both it is the class the key read as told until then: the class it was
 * compared against before the wedge, and the class it read as told when it
 * left, which its departure line gives as last known where it names the key.
 * Every write that changes `class` without a line sets it so, since a reading
 * that finds it empty takes `class` as told. `class` and `reported` differ
 * whenever a change was counted rather than reported, and every line the
 * watcher composes reads its `from` out of `reported`, so a line never names
 * a class nobody was told.
 *
 * `reportedAt` is the clock at that line, 0 when there has been none, and it
 * is what the quiet window runs from: one line per key per window, whatever
 * the class does in between. `suppressed` is how many class changes have
 * happened since that line with no line of their own, and it rides the next
 * line about the key.
 *
 * `wedgedSince` is the clock at the first reading of the key's current
 * unbroken run of `delivery wedged` readings, and 0 outside one. The wedge
 * lead runs from it: a line into that class goes only once the run has lasted
 * the lead, and a run that ends inside the lead was never news. The run is
 * counted on the class whatever tail the value carries, and a reading of any
 * other class ends it. A memo without the field reads as a run that starts at
 * the reading that finds it.
 *
 * `departed` is true between the line reporting that a cleanly read roster has
 * stopped naming this persona and the reading that names it again. It is what
 * makes that departure one line rather than one per tick, and the memo stands
 * throughout, so a name that comes back is compared against the class the
 * operator was last told rather than read as a persona nothing is known about.
 *
 * `class` and `reported` are typed as plain strings because the reading holds
 * three keys that are not personas, and those three take their value from text
 * the roster file and the tick supplied rather than from the class list.
 *
 * The reading these memos make up is held in the session's own memory for the
 * life of that session and is written to no file, so every memo the watcher
 * compares against is one the watcher itself produced on an earlier tick of
 * this same session.
 */
export interface FleetHealthMemo {
  class: string;
  reported: string;
  reportedAt: number;
  suppressed: number;
  departed: boolean;
  wedgedSince: number;
}

// One record the per-prompt read showed the worker, from the kit's memory
// store. name is the record's name there, goalId the goal entry active when it
// was shown or null where none was, and shownAt the clock it was last shown
// at. The list holds one entry per name per goal, newest last.
export interface ShownMemory {
  name: string;
  goalId: string | null;
  shownAt: number;
}

// The most shown records the store holds at once. The oldest goes first.
export const SHOWN_MEMORIES_MAX = 50;

// Records that the read showed `name` under `goalId` at `now`. An entry
// already held for the same name under the same goal is removed first, so a
// record shown on several prompts of one goal is one entry, newest last, and
// the goal's close asks about it once. The list is then cut to
// SHOWN_MEMORIES_MAX from the front.
export function recordShownMemory(state: AgentState, name: string, goalId: string | null, now: number): void {
  const kept = state.shownMemories.filter((m) => !(m.name === name && m.goalId === goalId));
  kept.push({ name, goalId, shownAt: now });
  state.shownMemories = kept.slice(-SHOWN_MEMORIES_MAX);
}

// Whether a stored entry is a shown record: a non-empty name, a goalId that is
// a string or null, and a finite shownAt.
function isShownMemory(value: unknown): value is ShownMemory {
  const entry = value as Partial<ShownMemory> | null;
  return !!entry && typeof entry === "object"
    && typeof entry.name === "string" && entry.name !== ""
    && (typeof entry.goalId === "string" || entry.goalId === null)
    && Number.isFinite(entry.shownAt);
}

// The three kinds a memory record is written under, the kind gate's labels
// less discard.
export type MemoryKind = "fact" | "preference" | "lesson";
export const MEMORY_KINDS: readonly MemoryKind[] = Object.freeze(["fact", "preference", "lesson"]);

// One turn end the kind gate read as a fact, a preference or a lesson, whose
// record the controller tick's memory drain still owes. turnId is the turn's
// id, kind the gate's label, promptHead and answerHead the head of the prompt
// and of the answer the gate saw, turnHead the head of the text the turn
// itself opened with, and at the clock the turn ended at. The
// drain writes the record by a fork of the session's transcript while the
// prompt cache is warm, and by a Haiku completion over the two heads
// otherwise; hooks/memory-writer.ts states both.
export interface MemoryOwed {
  turnId: string;
  kind: MemoryKind;
  promptHead: string;
  answerHead: string;
  turnHead?: string;
  at: number;
}

// The most owed items the state holds at once. The oldest goes first.
export const MEMORY_OWED_MAX = 4;

// Whether a stored entry is an owed item: a string turn id, one of the three
// kinds, string heads, a turn head absent or a string, and a finite clock.
export function isMemoryOwed(value: unknown): value is MemoryOwed {
  const entry = value as Partial<MemoryOwed> | null;
  return !!entry && typeof entry === "object"
    && typeof entry.turnId === "string"
    && (MEMORY_KINDS as readonly unknown[]).includes(entry.kind)
    && typeof entry.promptHead === "string" && typeof entry.answerHead === "string"
    && (entry.turnHead === undefined || typeof entry.turnHead === "string")
    && Number.isFinite(entry.at);
}

// One record the stretch fork may give a verdict on: shown to the session
// since the last compaction that ran, by the recall block or by a `memq get`
// the session ran. `tier` is where the record was read from, null where the
// get named no tier, and `typeName` the type a type tier names. `applied` is
// true once the session or the goal-close check stamped it, so the fork's
// applied verdict never stamps twice. `logged` is true once a fork's
// confirmed or misled verdict on it reached the store as an outcome line,
// so a later fork in the same stretch logs no second line and queues no
// second misled follow-up for it. hooks/stretch-distillation.ts feeds the
// list and reads it.
export interface StretchShown {
  name: string;
  tier: "project" | "type" | "operator" | null;
  typeName: string | null;
  at: number;
  applied: boolean;
  logged: boolean;
}

// One record written to the store since the last compaction that ran, by
// name and the opening line of its text, listed in the stretch fork's prompt
// so the fork asks for what is missing rather than re-deriving it.
export interface StretchWritten {
  name: string;
  head: string;
}

// The stretch fork's answer, cached on the session for the compaction that
// follows a precompute over the same transcript: `key` names the transcript
// the fork read and `brief` the sentence its answer composed for the
// summarizer, or null where it composed none.
export interface StretchForkCache {
  key: string;
  brief: string | null;
}

// The most shown and the most written records the two lists hold. The oldest
// goes first.
export const STRETCH_SHOWN_MAX = 100;
export const STRETCH_WRITTEN_MAX = 20;

const STRETCH_TIERS: readonly unknown[] = Object.freeze(["project", "type", "operator", null]);

// Whether a stored entry is a shown record for the stretch fork: a non-empty
// name, one of the three tiers or null, a type name that is a string or
// null, a finite clock, a boolean applied, and a logged that is a boolean or
// absent, since a store written before the field existed carries none and
// the load fills it false.
export function isStretchShown(value: unknown): value is StretchShown {
  const entry = value as Partial<StretchShown> | null;
  return !!entry && typeof entry === "object"
    && typeof entry.name === "string" && entry.name !== ""
    && STRETCH_TIERS.includes(entry.tier)
    && (typeof entry.typeName === "string" || entry.typeName === null)
    && Number.isFinite(entry.at)
    && typeof entry.applied === "boolean"
    && (typeof entry.logged === "boolean" || entry.logged === undefined);
}

// Whether a stored entry is a written record: a non-empty name and a string
// head.
export function isStretchWritten(value: unknown): value is StretchWritten {
  const entry = value as Partial<StretchWritten> | null;
  return !!entry && typeof entry === "object" && typeof entry.name === "string" && entry.name !== "" && typeof entry.head === "string";
}

// Whether a stored value is the fork cache: a string key and a brief that is
// a string or null.
export function isStretchForkCache(value: unknown): value is StretchForkCache {
  const entry = value as Partial<StretchForkCache> | null;
  return !!entry && typeof entry === "object" && typeof entry.key === "string" && (typeof entry.brief === "string" || entry.brief === null);
}

// What the session's forks have cost, summed over every fork result the memory
// drain read that carried a usage object: the API's input, output and
// cache-read counts, in the ledger's spelling, a missing count read as zero.
// Null until the first such result.
export interface ForkUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
}

// Who opened an ask: the worker's own ASK: line, one of the three asks the
// controller opens when the work cannot go on as it stands, or the turn
// budget's ask at the turn end that spent the root's last turn.
export const ASK_OPENERS = ["worker", "error-streak", "nudge-cap", "cost-cap", "turn-budget"] as const;
export type AskOpener = (typeof ASK_OPENERS)[number];

// How a ledger entry stands. "open" is the one live status. "answered",
// "stood" (the assumption held and the question no longer matters),
// "withdrawn" and "superseded" (the tree it rose from was replaced) are the
// closes a close route writes. "expired" is written by the owner start alone,
// for a seeded entry whose commons record is not open.
export const ASK_ENTRY_STATUSES = ["open", "answered", "stood", "withdrawn", "superseded", "expired"] as const;
export type AskEntryStatus = (typeof ASK_ENTRY_STATUSES)[number];
export type AskClosedStatus = Exclude<AskEntryStatus, "open">;

// The route that closed an entry: the ask_close tool, a reader's answer
// record named by id, goal_done, goal_create, the owner start's reconcile, or
// the operator's page or portal answer line that named the ask, closed at the
// end of the turn that read it.
export type AskClosedBy = "ask_close" | `record ${string}` | "goal_done" | "goal_create" | "owner_start" | "operator_line";

// One question to the operator, on the ledger the persona keeps in its state.
// The ledger is the owner's truth about its asks; the commons record of the
// same id is a mirror a reader session answers through. Every field is
// present on every entry, null where it has no value, save `title`,
// `recommend` and `entryTitle`, which hold the empty string, because the
// Discord relay reads this file whole and lists an open entry's fields.
// `title` is the ask's short heading, empty for an ask opened by an ASK: line,
// for an entry stored before the field existed and for the entry seeded from
// a version 8 store. `question` is
// the worker's line whole, "Recommend:" included, folded to one line at its
// line breaks, since the relay renders it. `recommend` is the text after "Recommend:", which is the
// assumption the work proceeds on. `blocking` is whether the work is stopped
// on the answer; it is cleared by a lift and never set again. `answer` is a
// note of at most ASK_ANSWER_MAX characters taken at close. `brief` is the
// decision brief drafted for the operator from the session's transcript after
// the turn that filed the ask, null from the open until one is written and
// null for good on an ask that owes none. `awaitsReport` marks a report ask,
// one filed by ask_open with awaitsReport set: it waits on an event outside
// the fleet that only the operator can report, so its `question` carries no
// "Recommend:" tail, its `recommend` is the empty string, it never blocks and
// it owes no brief. It is false on every other ask, the plugin's own among
// them, and on an entry stored before the field existed.
export interface AskEntry {
  id: string; // ask-<nodeId>-<ms>
  nodeId: string;
  planPath: string | null; // the node's, where it has one
  entryTitle: string;
  title: string;
  question: string;
  recommend: string;
  opener: AskOpener;
  blocking: boolean;
  openedAt: number;
  reraisedAt: number | null;
  status: AskEntryStatus;
  closedAt: number | null;
  closedBy: AskClosedBy | null;
  answer: string | null;
  brief: string | null;
  awaitsReport: boolean;
}

// The most open entries the ledger holds at once for an opening that is
// neither blocking nor a report ask; such an open past it is refused.
export const ASKS_OPEN_MAX = 16;
// The most open entries the ledger holds at once for a blocking opening or a
// report ask, four past ASKS_OPEN_MAX. It is written as a literal so the
// head-cut sweep in test-personas/string-head-unit-test.mjs can price the
// cuts that use it. The four places keep room for a session stopped on more
// than one entry, so a decision the work cannot pass still becomes a record
// while the ledger is full of ordinary asks. The [ASKS] block and the
// fleet_status ask rows cut here, so every admitted ask is listed with its id.
export const ASKS_OPEN_BLOCKING_MAX = 20;
// The most entries the ledger holds in all, open and closed; the persist prune
// drops the oldest closed to meet it, and never an open one.
export const ASKS_MAX = 64;
// How long a closed entry stays on the ledger, so a card can show "answered"
// for a while, before the persist prune drops it.
export const ASK_CLOSED_KEEP_MS = 7 * 24 * 60 * 60_000;
// The longest a close note runs.
export const ASK_ANSWER_MAX = 300;
// The longest an ask's title runs, in code points.
export const ASK_TITLE_MAX = 60;
// The fixed titles of the four asks the plugin opens by itself, one per
// opener: error-streak, nudge-cap, cost-cap and turn-budget.
export const ASK_TITLE_ERROR_STREAK = "Turn Errors Keep Repeating";
export const ASK_TITLE_NUDGE_CAP = "Answers Carry No Status Line";
export const ASK_TITLE_COST_CAP = "Nudge Budget Is Spent";
export const ASK_TITLE_TURN_BUDGET = "Turn Budget Is Spent";

// One ask whose decision brief the controller tick still owes: the ledger
// entry's id, the node it rose from, the clock it was owed at, and the clock
// of the first turn end after that, absent until a turn ends. A worker's
// accepted ask owes one, by either route, save a report ask, which holds no
// decision to brief; the controller's own three asks carry fixed questions
// and owe none.
export interface AskBriefOwed {
  askId: string;
  nodeId: string;
  at: number;
  endedAt?: number;
}

// The most owed briefs the state holds at once. The oldest goes first.
export const ASK_BRIEF_OWED_MAX = 8;

// Whether a stored entry is an owed brief: a non-empty string ask id, a
// string node id, a finite clock, and a turn-end clock that is absent or
// finite.
function isAskBriefOwed(value: unknown): value is AskBriefOwed {
  const entry = value as Partial<AskBriefOwed> | null;
  return !!entry && typeof entry === "object"
    && typeof entry.askId === "string" && entry.askId !== ""
    && typeof entry.nodeId === "string"
    && Number.isFinite(entry.at)
    && (entry.endedAt === undefined || Number.isFinite(entry.endedAt));
}

// Stamps `now` as the turn end on each owed brief that has none, so each
// brief's life counts from the end of the turn that owed it. An item saved
// mid-turn and reloaded by a later session, after a crash or a takeover, takes
// that session's first turn end instead, which lengthens its life by the gap,
// or drops as old at an idle tick ahead of that end where the gap already
// exceeds the life.
export function stampAskBriefTurnEnd(state: AgentState, now: number): void {
  for (const owed of state.askBriefOwed) if (owed.endedAt === undefined) owed.endedAt = now;
}

// The question a seeded entry carries. The version 8 store held one ask id and
// no question, since the question lived in the commons record alone, so the
// migration seeds the entry with this text and the owner start's reconcile
// fills the record's question in or closes the entry. The reconcile knows a
// seeded entry by this text, so no opener may write it as a question.
export const ASK_SEED_QUESTION = "(question held in the commons record)";

// The fields an open takes. The caller builds the id, in the form the ledger
// stores, so the sites that open an ask keep the id form they write today.
// `awaitsReport` is true for a report ask alone and read as false where
// absent, so an opener that never files one leaves it out.
export interface AskOpening {
  id: string;
  nodeId: string;
  planPath: string | null;
  entryTitle: string;
  title: string;
  question: string;
  recommend: string;
  opener: AskOpener;
  blocking: boolean;
  awaitsReport?: boolean;
}

// The open entries, oldest first, as the ledger holds them.
export function openAskEntries(state: AgentState): AskEntry[] {
  return state.asks.filter((entry) => entry.status === "open");
}

// The open entries on a goal entry that still stands in the tree, neither
// complete nor abandoned. An open ask a completion kept, or one whose entry a
// fold took out of the tree, is the operator's still and stays on the ledger,
// but it is no question about the work in hand. A lifted ask on a live entry
// counts.
export function openAsksOnLiveEntries(state: AgentState): AskEntry[] {
  return openAskEntries(state).filter((entry) => {
    const node = state.goals.find((g) => g.id === entry.nodeId);
    return node !== undefined && node.status !== "complete" && node.status !== "abandoned";
  });
}

// The open entries the work is stopped on. This is the predicate the hold and
// every reader that decides a hold take: an open entry that is not blocking is
// a question the operator still owns, and no reason to stop.
export function openBlockingAsks(state: AgentState): AskEntry[] {
  return state.asks.filter((entry) => entry.status === "open" && entry.blocking);
}

function openAskEntry(state: AgentState, id: string): AskEntry | undefined {
  return state.asks.find((entry) => entry.id === id && entry.status === "open");
}

// Why openAsk refused an opening: "cap" where ASKS_OPEN_MAX entries are
// already open for an opening that is neither blocking nor a report ask, or
// ASKS_OPEN_BLOCKING_MAX for a blocking one or a report ask, "duplicate"
// where an entry of the same id already stands on the ledger, open or closed,
// since a close finds its entry by id, and "seed" where the question is
// ASK_SEED_QUESTION, which only the migration writes, so no live ask can pass
// for a seeded one at the owner start.
export type AskOpenRefusal = "cap" | "duplicate" | "seed";

// Opens one entry at `now` and returns it, or returns the refusal and writes
// nothing. The bound reads only the opening's `blocking`, its `awaitsReport`
// and the count of open entries, never the opener, so the plugin's own asks
// follow it too: a report ask is a wait the entry cannot pass, as a blocking
// ask is, and takes the same bound. The caller logs a "cap" refusal as
// ask_cap_refused and writes no commons record for any refusal.
export function openAsk(state: AgentState, opening: AskOpening, now: number): AskEntry | AskOpenRefusal {
  const awaitsReport = opening.awaitsReport === true;
  if (openAskEntries(state).length >= (opening.blocking || awaitsReport ? ASKS_OPEN_BLOCKING_MAX : ASKS_OPEN_MAX)) return "cap";
  if (state.asks.some((entry) => entry.id === opening.id)) return "duplicate";
  if (opening.question === ASK_SEED_QUESTION) return "seed";
  const entry: AskEntry = {
    id: opening.id,
    nodeId: opening.nodeId,
    planPath: opening.planPath,
    entryTitle: opening.entryTitle,
    title: opening.title,
    question: opening.question,
    recommend: opening.recommend,
    opener: opening.opener,
    blocking: opening.blocking,
    openedAt: now,
    reraisedAt: null,
    status: "open",
    closedAt: null,
    closedBy: null,
    answer: null,
    brief: null,
    awaitsReport,
  };
  state.asks.push(entry);
  return entry;
}

// Owes the brief for `entry` at `now`, newest last, stamped with `endedAt` as
// its turn end where the owing turn has already ended, and holds the list to
// ASK_BRIEF_OWED_MAX by dropping from the front, each dropped item logged
// under one ask_brief_dropped decision naming its ask.
export function oweAskBrief(state: AgentState, entry: AskEntry, now: number, endedAt?: number): void {
  state.askBriefOwed.push(endedAt === undefined ? { askId: entry.id, nodeId: entry.nodeId, at: now } : { askId: entry.id, nodeId: entry.nodeId, at: now, endedAt });
  const dropped = state.askBriefOwed.splice(0, Math.max(0, state.askBriefOwed.length - ASK_BRIEF_OWED_MAX));
  for (const old of dropped) {
    state.decisions.push({
      timestamp: now,
      loop: "monitor",
      action: "ask_brief_dropped",
      detail: `ask ${old.askId}: the queue held ${ASK_BRIEF_OWED_MAX}, so the oldest owed brief made way for the newest`,
    });
  }
}

// An ask id inside free text: the form newAskId in hooks/worker-ask.ts
// writes, ask-<nodeId or persona name>-<13-digit ms>, as one run with no id
// character directly before or after it.
const ASK_ID_IN_TEXT = /(?<![A-Za-z0-9_-])ask-[A-Za-z0-9_-]+-[0-9]{13}(?![A-Za-z0-9_-])/g;

// The distinct ask ids `text` holds, in the order first written, so one id
// written twice is one id.
export function askIdsIn(text: string): string[] {
  return [...new Set(text.match(ASK_ID_IN_TEXT) ?? [])];
}

// The link rule: the id of the ask a pause reason ties its node to, or null.
// A reason links where it holds exactly one ask id and that id is an open
// entry on this ledger. No id, two or more, a closed entry's id and an id no
// entry carries each link nothing. The rule looks ids up and judges no prose,
// and no caller refuses a pause on its answer.
export function askLinkOf(state: AgentState, reason: string): string | null {
  const ids = askIdsIn(reason);
  return ids.length === 1 && openAskEntry(state, ids[0]) ? ids[0] : null;
}

// Where the ask a node waits on stands: one of the six ledger statuses, or
// "absent" where no entry of the ledger carries the id, which is how a closed
// ask reads once pruneAsks drops it. An open ask whose hold a timeout lifted
// reads "open", since a lift clears only `blocking`. The state is read from
// the ledger at each print and stored nowhere, so it cannot go stale.
export type AskState = AskEntryStatus | "absent";

// The state of the ask `waitsOnAsk` names on `ledger`. The ledger may be a
// store's `asks` items as the fleet read passes them, the ones the owner's
// load keeps, so an item whose status is none of ASK_ENTRY_STATUSES counts
// as no entry, and the first item carrying the id decides.
export function askStateOf(waitsOnAsk: string, ledger: readonly { id?: unknown; status?: unknown }[]): AskState {
  const entry = ledger.find((item) => item.id === waitsOnAsk);
  const status = entry?.status;
  return ASK_ENTRY_STATUSES.find((known) => known === status) ?? "absent";
}

// Closes the open entry `id` names with `status`, the route that closed it and
// a note cut to ASK_ANSWER_MAX, and returns it. Returns null and changes
// nothing where no open entry carries that id, so a closed or unknown id is
// never closed twice. The caller writes the same status onto the commons
// record in the same step. A close as answered then runs releaseAskWaiters
// over the paused nodes tied to the ask. It releases them only where the
// caller passes `release` as true, which the owner's ask_close, an answer
// record on the coordinator's ground and the turn end's close on an
// operator's page or portal answer line (closePageAnsweredAsks in
// hooks/index.ts) do; a caller passing the ground it
// withholds the release for, and one passing nothing, release no node, and
// each tied node logs why. So this is the one place a close releases, and a
// close route added later releases nothing until it says it may. A caller
// that rolls back on a refused save passes `released` to receive the nodes
// it met with their undos. A close with any other status changes no node.
export function closeAsk(state: AgentState, id: string, status: AskClosedStatus, closedBy: AskClosedBy, answer: string | null, now: number, release?: AskReleaseAuthority, released?: AskRelease[]): AskEntry | null {
  const entry = openAskEntry(state, id);
  if (!entry) return null;
  entry.status = status;
  entry.closedAt = now;
  entry.closedBy = closedBy;
  entry.answer = answer === null ? null : headPoints(answer, ASK_ANSWER_MAX);
  if (status === "answered") {
    const withheldGround = release === true ? null : release === undefined ? `none stated (close route ${closedBy})` : release.withheldGround;
    const met = releaseAskWaiters(state, id, now, withheldGround);
    released?.push(...met);
  }
  return entry;
}

// Snapshots the fields a close or a fill rewrites on each of `entries` (question,
// recommend, status, closedAt, closedBy) and returns a function that puts them
// back on the same objects. For a caller whose save may be refused after it has
// edited the ledger. `answer` is not held, so a caller that writes an answer
// holds and restores it itself.
export function askEntriesRestorer(entries: AskEntry[]): () => void {
  const held = entries.map((entry) => ({ entry, question: entry.question, recommend: entry.recommend, status: entry.status, closedAt: entry.closedAt, closedBy: entry.closedBy }));
  return () => {
    for (const { entry, ...fields } of held) Object.assign(entry, fields);
  };
}

// Clears `blocking` on the open entry `id` names and returns it, or null where
// no open entry carries that id. The entry stays open: the question is still
// the operator's to answer, and only the hold on the work is lifted.
export function liftAsk(state: AgentState, id: string): AskEntry | null {
  const entry = openAskEntry(state, id);
  if (!entry) return null;
  entry.blocking = false;
  return entry;
}

// The ledger's bounds, run at every store write. A closed entry whose close
// is ASK_CLOSED_KEEP_MS or more behind `now` drops. Then, while the list runs
// past ASKS_MAX, the closed entry with the oldest close drops. An open entry
// never drops here, whatever the count: the open cap is openAsk's refusal.
export function pruneAsks(state: AgentState, now: number): void {
  const closeOf = (entry: AskEntry): number => entry.closedAt ?? entry.openedAt;
  let kept = state.asks.filter((entry) => entry.status === "open" || now - closeOf(entry) < ASK_CLOSED_KEEP_MS);
  while (kept.length > ASKS_MAX) {
    let oldest: AskEntry | undefined;
    for (const entry of kept) {
      if (entry.status === "open") continue;
      if (!oldest || closeOf(entry) < closeOf(oldest)) oldest = entry;
    }
    if (!oldest) break;
    kept = kept.filter((entry) => entry !== oldest);
  }
  state.asks = kept;
}

// Whether a value is a close route: one of the five named routes, or a
// reader's answer record named as "record <id>".
function isAskClosedBy(value: unknown): value is AskClosedBy {
  return value === "ask_close" || value === "goal_done" || value === "goal_create" || value === "owner_start" || value === "operator_line"
    || (typeof value === "string" && value.startsWith("record ") && value.length > "record ".length);
}

// Whether a stored value is a ledger entry. Every field must hold a value of
// its type, null where the field is nullable, and the close fields must agree
// with the status: an open entry carries no close clock and no route, and a
// closed one carries both, the route in one of the forms isAskClosedBy names.
// An entry missing a field, carrying another type or disagreeing with itself
// is not an entry and the load drops it.
function isAskEntry(value: unknown): value is AskEntry {
  const entry = value as Partial<Record<keyof AskEntry, unknown>> | null;
  if (!entry || typeof entry !== "object") return false;
  const stringOrNull = (v: unknown): boolean => typeof v === "string" || v === null;
  const finiteOrNull = (v: unknown): boolean => Number.isFinite(v) || v === null;
  const closeFieldsAgree = entry.status === "open"
    ? entry.closedAt === null && entry.closedBy === null
    : Number.isFinite(entry.closedAt) && isAskClosedBy(entry.closedBy);
  return typeof entry.id === "string" && entry.id !== ""
    && typeof entry.nodeId === "string"
    && stringOrNull(entry.planPath)
    && typeof entry.entryTitle === "string"
    && typeof entry.title === "string"
    && typeof entry.question === "string"
    && typeof entry.recommend === "string"
    && (ASK_OPENERS as readonly string[]).includes(entry.opener as string)
    && typeof entry.blocking === "boolean"
    && Number.isFinite(entry.openedAt)
    && finiteOrNull(entry.reraisedAt)
    && (ASK_ENTRY_STATUSES as readonly string[]).includes(entry.status as string)
    && finiteOrNull(entry.closedAt)
    && stringOrNull(entry.closedBy)
    && closeFieldsAgree
    && stringOrNull(entry.answer)
    && stringOrNull(entry.brief)
    && typeof entry.awaitsReport === "boolean";
}

// Whether the load keeps a stored value as a ledger entry: isAskEntry over a
// copy of the value carrying the three keys the load fills where they are
// absent, brief as null, title as the empty text and awaitsReport as false.
// It writes nothing, so the fleet read takes a stall's askState over the
// entries the owner holds without touching another persona's store.
export function isStoredAskEntry(value: unknown): value is Partial<Record<keyof AskEntry, unknown>> {
  if (value === null || typeof value !== "object") return false;
  return isAskEntry({ brief: null, title: "", awaitsReport: false, ...value });
}

// The ledger as a load fills it. A stored list keeps every value that is an
// entry and drops the rest, and a stored value that is not a list reads as an
// empty one, as the shown records do. A store with no asks key at all is a
// version 8 store, which held one ask as an id in pendingAskId and its
// question in the commons record alone: a non-empty id seeds one open blocking
// entry of opener "worker" with ASK_SEED_QUESTION as its question, and an
// empty slot seeds an empty list. The seed reads the slot off the stored
// object, since AgentState carries no such field, and then drops it from the
// object, so no store write carries a slot nothing reads. The owner start's
// reconcile fills the seeded question from the record or closes the entry as
// expired. A second load finds the key and seeds nothing, whatever the slot
// holds. A stored object with no brief key, as every entry a version 9 store
// wrote is, takes a null brief before the entry check reads it, which is the
// version 9 to 10 step; a brief already stored, null or a string, is kept. A
// stored object with no title key, as every entry stored before the field
// existed is, takes the empty title the same way, within version 11; a title
// already stored, empty or not, is kept. A stored object with no awaitsReport
// key, as every entry stored before the mark existed is, takes the false mark
// the same way, within version 11; a stored mark that is not a boolean fails
// the entry check and the entry drops.
function fillAsks(state: AgentState, now: number): void {
  const stored = (state as { asks?: unknown }).asks;
  const slot = (state as { pendingAskId?: unknown }).pendingAskId;
  delete (state as { pendingAskId?: unknown }).pendingAskId;
  if (stored !== undefined) {
    if (!Array.isArray(stored)) {
      state.asks = [];
      return;
    }
    for (const value of stored) {
      if (value !== null && typeof value === "object" && !("brief" in value)) (value as { brief?: unknown }).brief = null;
      if (value !== null && typeof value === "object" && !("title" in value)) (value as { title?: unknown }).title = "";
      if (value !== null && typeof value === "object" && !("awaitsReport" in value)) (value as { awaitsReport?: unknown }).awaitsReport = false;
    }
    state.asks = stored.filter(isAskEntry);
    return;
  }
  if (typeof slot !== "string" || slot === "") {
    state.asks = [];
    return;
  }
  // The id form is ask-<nodeId>-<ms>, and a node id can itself carry hyphens,
  // so the node is what stands between the prefix and the last run of digits.
  const parts = /^ask-(.+)-(\d+)$/.exec(slot);
  const nodeId = parts ? parts[1] : "unknown";
  const openedAt = parts ? Number(parts[2]) : now;
  const node = state.goals.find((g) => g.id === nodeId);
  state.asks = [{
    id: slot,
    nodeId,
    planPath: node?.planPath ?? null,
    entryTitle: node?.title ?? "",
    title: "",
    question: ASK_SEED_QUESTION,
    recommend: "",
    opener: "worker",
    blocking: true,
    openedAt: Number.isFinite(openedAt) ? openedAt : now,
    reraisedAt: null,
    status: "open",
    closedAt: null,
    closedBy: null,
    answer: null,
    brief: null,
    awaitsReport: false,
  }];
}

export interface AgentState {
  version: 11;
  persona: string;
  activeSessionId: string;
  epoch: number;
  previousSessionIds: string[]; // the sessions that held the persona before, newest first; see recordPreviousSession
  memory: MemoryEntry[];
  goals: GoalNode[];
  tasks: TaskItem[]; // beside the tree, each keyed to a goal; see TaskItem
  routines: Routine[]; // the persona's scheduled routines, in the order added; see Routine in routines.ts
  turnRecords: TurnRecord[]; // beside the tree, one message each; see TurnRecord
  shownMemories: ShownMemory[]; // the store's records the read showed; see ShownMemory
  memoryOwed: MemoryOwed[]; // the turn ends whose record the memory drain still owes, oldest first; see MemoryOwed
  stretchShown: StretchShown[]; // the records shown since the last compaction that ran, the stretch fork's stampable set; see StretchShown
  stretchWritten: StretchWritten[]; // the records written since the last compaction that ran, listed in the stretch fork's prompt; see StretchWritten
  stretchFork: StretchForkCache | null; // the stretch fork's answer, for the compaction that reuses a precompute's transcript; see StretchForkCache
  activeGoalId: string | null;
  longTermGoals: LongTermGoal[]; // beside the tree, never in it; see LongTermGoal
  autonomy: AutonomyLevel; // set only by goal_autonomy; see AUTONOMY_LEVELS
  monitor: MonitorState;
  nudge: NudgeBudget;
  asks: AskEntry[]; // the ledger of asks to the operator, open and recently closed; see AskEntry
  askBriefOwed: AskBriefOwed[]; // the worker asks whose decision brief the controller tick still owes, oldest first; see AskBriefOwed
  decisions: Array<{
    timestamp: number;
    loop: "memory" | "goal" | "monitor" | "worker";
    action: string;
    detail: string;
    askId?: string; // on ask_timeout alone: the ledger entry the timeout lifted
  }>;
  // The clock at the last [RECONCILE] prompt, for the coordinator persona
  // alone. It lives in the persisted state rather than in the session's own
  // memory because the reconciliation cadence is four hours and a steward
  // relaunched more often than that would otherwise restart the wait at every
  // launch and never reconcile at all. It is absent until the watcher's first
  // tick, which stamps it rather than firing the pass.
  //
  // The fleet watcher's reading is not here. It is held in session memory, so
  // nothing a file carries can decide what the watcher says about a persona;
  // the cost of that is a steward restating each currently unhealthy persona
  // once when it comes up.
  lastReconcileAt?: number;
  // The local date, YYYY-MM-DD, of the last [TRUNK GATE] turn, or of the
  // first tick's stamp, for a session whose trunkGateHour is set. It is
  // persisted so a relaunch on the same local date does not run the gate a
  // second time. It is absent until the first tick with the option set,
  // which stamps it rather than firing the turn.
  trunkGateDate?: string;
  createdAt: number;
  updatedAt: number;
}

// Decision log cap: keep the most recent N entries.
export const DECISIONS_MAX = 200;

// Item 5 (Bounded store): memory cap, enforced at push time in persist().
// Pinned entries are never evicted regardless of this cap.
export const MEMORY_MAX = 50;

// Section 1 (plan-health-from-the-record): the shape a plan node's planPath
// must hold. Anchored at both ends, so a value like "x/docs/plans/a.md" or
// "docs/plans/a.md/x" is refused rather than admitted by a partial match.
// This guards one producer, goal_add: a value it would refuse (a ".."
// segment, a subdirectory, a drive letter, a non-.md suffix) is never
// written to an entry by that tool. The store is the other producer, and a
// planPath read back out of it is not re-tested here, so a hand-edited or
// foreign-written store can carry any value at all. Section 2 joins a
// planPath onto the persona's working directory and reads the file it
// names. Its reader owes that value a re-test against this pattern before
// the join, since nothing between the store and the join performs one.
export const PLAN_PATH_PATTERN = /^docs\/plans\/[A-Za-z0-9][A-Za-z0-9._-]{0,250}\.md$/;

// The same shape, found inside free text (a node's title or objective), used
// to fill planPath on load for a plan node that lacks one. The lazy body
// stops at the first ".md", and the negative lookahead refuses to end the
// match inside a longer filename; together they leave a path's own trailing
// punctuation (a comma, a full stop) outside the capture, exactly as a
// worker writes it in prose.
//
// The lookbehind guards the LEFT edge the same way the lookahead guards the
// right. Without it the pattern matches inside a longer token: "finish
// ../docs/plans/a_v1.md", a URL such as
// "https://host/repo/docs/plans/a_v1.md", and a Windows path such as
// "D:\other_repo\docs/plans/a_v1.md" each fill planPath with
// "docs/plans/a_v1.md", a different file from the one actually named, with
// no signal that a rewrite happened. The excluded set covers the characters
// a longer path or filename puts immediately before "docs": letters,
// digits, ".", "_" and "-" (filename characters), "/" and "\" (path
// separators, the second being the one this host's own paths carry), and
// ":" (a drive-relative path such as "D:docs/plans/a_v1.md", which names a
// file under that drive's own current directory rather than this repo's).
// It is a set wide enough for the token shapes above rather than a proof
// that no other character can precede a longer token.
//
// A shape guard cannot stand in for this edge. Every rewrite above yields a
// capture that is itself well formed, so re-testing the capture against
// PLAN_PATH_PATTERN passes it. The left edge is the only thing that refuses
// a path belonging to another tree.
//
// The right edge is guarded by a class of its own, narrower than the
// left's, in three parts. A filename character ends the match inside a
// longer name. A "." followed by a letter or digit is a further extension,
// so "docs/plans/a_v1.md.bak" names a different file. A "/" makes the match
// a directory prefix of a longer path, as in "docs/plans/a_v1.md/notes". A
// "." followed by anything else is ordinary sentence punctuation and stays
// outside the capture, which is how a worker's own prose writes the path.
export const PLAN_PATH_TEXT_PATTERN = /(?<![A-Za-z0-9._/:\\-])(docs\/plans\/[A-Za-z0-9][A-Za-z0-9._-]{0,250}?\.md)(?![A-Za-z0-9_-]|\.[A-Za-z0-9]|\/)/;

// The plain-language form of PLAN_PATH_PATTERN, named in every goal_add
// refusal so a worker sees the required shape rather than a regex literal.
export const PLAN_PATH_REQUIRED_FORM =
  'planPath must be a project-relative path of the form "docs/plans/<name>.md": ' +
  "no leading slash, no drive letter, no further path segments, and a name " +
  "starting with a letter or digit and using only letters, digits, \".\", \"_\" or \"-\".";

// The shapes a plan entry's branch and pull request link take, held at the
// goal_add that reads them from a [QUEUE] record and at every store load. A
// branch also holds no ".." and does not end in "/". A pull request link is
// in one of two forms, one for each host. hooks/pull-request-host.ts reads a
// link's host and parts from them and exports them to every other caller.
export const QUEUE_BRANCH_FORM = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
// A pull request link on GitHub. Its one group is the number.
export const GITHUB_PULL_REQUEST_LINK_FORM = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/([0-9]{1,9})$/;
// A pull request link on Azure DevOps, on dev.azure.com alone. Its groups are
// the organization, the project, the repository and the number. Each name
// holds only the characters a record id allows, and the organization opens
// with one that id form allows at its start, so a name never needs encoding
// and the link's record id is on form.
export const AZURE_PULL_REQUEST_LINK_FORM = /^https:\/\/dev\.azure\.com\/([A-Za-z0-9_][A-Za-z0-9_.-]*)\/([A-Za-z0-9_.-]+)\/_git\/([A-Za-z0-9_.-]+)\/pullrequest\/([0-9]{1,9})$/;
// Whether a value is a pull request link in one of the two forms.
export function isPullRequestLink(link: unknown): link is string {
  return typeof link === "string" && (GITHUB_PULL_REQUEST_LINK_FORM.test(link) || AZURE_PULL_REQUEST_LINK_FORM.test(link));
}

// The outcomes a wait on a pull request may name to end on, beside merged and
// closed. The manager's work.mjs reads the same one list in a wait file.
export type PullRequestWaitOutcomes = ["ready"];
export function isPullRequestWaitOutcomes(value: unknown): value is PullRequestWaitOutcomes {
  return Array.isArray(value) && value.length === 1 && value[0] === "ready";
}

// The persona name: bin/Register-PersonaTasks.ps1 Read-PersonaRoster, the
// strictest reader, matches `\A[A-Za-z0-9_][A-Za-z0-9_-]*\z`. A JavaScript
// `$` with no `m` flag matches only at the end of the input, never before a
// final line feed, so this regex refuses a name ending in a newline as the
// PowerShell `\z` does. It is stated here, in the module that imports
// nothing, because the store load reads it for a releaser; hooks/roster.ts
// exports it again for the roster's own readers.
export const PERSONA_NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;

// The releaser a pause names, in the form the store holds, or null where the
// value names none. The set is closed at three kinds: the words operator and
// coordinator, matched in any letter case and stored in lower case, and a
// persona name, a value on PERSONA_NAME_RE holding at least one letter, kept
// as written. A persona named operator or coordinator reads as the word. An
// empty value, a phrase, a bare number and a condition are each refused. The
// name's shape is checked and never the roster, since a worker session may
// hold none. goal_edit's pause and the store load both read this one rule.
export function releaserOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const word = value.toLowerCase();
  if (word === "operator" || word === "coordinator") return word;
  return PERSONA_NAME_RE.test(value) && /[A-Za-z]/.test(value) ? value : null;
}

// The parts a stalled node's line carries after its reason, for the
// [GOAL QUEUE] block and goal_status alike, in this order: the ask part on a
// paused node holding waitsOnAsk whose ask `asks` no longer holds open,
// " | ask closed as <status>" for a closed ask and " | ask gone from the
// ledger" for one no entry carries; " | released by <releasedBy>" on a paused
// node that holds one; and " | <age>" where the node holds the stamp its
// status reads, pausedAt on a paused node and blockedAt on a blocked one. A
// paused node whose ask is open prints no ask part, so the part marks only a
// wait the ask itself will no longer end: a closed ask releases nothing, and
// an answered one leaves its entry paused where a hold of the operator's kept
// it or the answer came on a ground that releases nothing. The age is one
// whole number and one unit: minutes under an hour, hours under two days and
// days after. Any other node, and a stalled one holding none of the fields,
// gives the empty text. releasedBy is spliced as stored, since every writer
// and the load hold it to releaserOf, whose values carry no bracket and no
// line break, and the ask part carries only a status word the plugin names.
export function stallPartsText(node: GoalNode, now: number, asks: readonly AskEntry[]): string {
  if (node.status !== "paused" && node.status !== "blocked") return "";
  const askState = node.status === "paused" && node.waitsOnAsk !== undefined ? askStateOf(node.waitsOnAsk, asks) : "open";
  const askPart = askState === "open" ? "" : askState === "absent" ? " | ask gone from the ledger" : ` | ask closed as ${askState}`;
  const releaser = node.status === "paused" && node.releasedBy !== undefined ? ` | released by ${node.releasedBy}` : "";
  const stamp = node.status === "paused" ? node.pausedAt : node.blockedAt;
  if (stamp === undefined) return `${askPart}${releaser}`;
  const minutes = Math.max(0, Math.floor((now - stamp) / 60_000));
  const age = minutes < 60 ? `${minutes}m` : minutes < 2 * 24 * 60 ? `${Math.floor(minutes / 60)}h` : `${Math.floor(minutes / (24 * 60))}d`;
  return `${askPart}${releaser} | ${age}`;
}

// How long a waiting lead holds the controller's idle branch, measured from
// the clock the lead was read at. Past it the branch runs as usual with the
// lead left on the entry. The hold is shorter than the prompt cache's
// one-hour life, so that the request the next nudge starts reads the
// conversation from the cache. The ten minutes between them cover the turn's
// last request and the time from the hold's end to that request.
export const LEAD_WAITING_HOLD_MS = 50 * 60_000;

// How long the idle tick leaves between two reads of one paused entry's pull
// request. Each read is one `gh` or `az` call against the host's API, so the
// interval keeps a fleet of waiting personas far below the host's rate limit,
// while a merge still wakes its entry well inside the waiting lead's hold
// above.
export const PULL_REQUEST_READ_EVERY_MS = 10 * 60_000;

// The most pull request reads one idle tick makes. A gh read can run for
// PLAN_CHECKOUT_TIMEOUT_MS in hooks/plan-route.ts and an az read for
// AZ_TIMEOUT_MS in hooks/pull-request-host.ts, and the tick awaits each in
// turn, so the bound caps how long one tick can wait on the host. An entry
// past the bound waits for a later tick.
export const PULL_REQUEST_READS_PER_TICK = 4;

// How long a node paused on a pull request stays paused with no read that
// releases it. Past it the idle tick returns the node to pending with no read,
// so a read that keeps failing, or a pull request left open, cannot strand
// the node, and the seat looks once a day.
export const PULL_REQUEST_WAIT_FALLBACK_MS = 24 * 60 * 60_000;

// The one reason the controller's idle branch must not nudge, or null. The
// set is closed at three, read in this order with the first that holds
// returned: an open blocking ask on the ledger, whatever opened it, since the
// nudge cap, the cost cap, the error streak and a worker's ASK: line under a
// BLOCKED: lead each hold by opening one, while an open ask that is not
// blocking holds nothing; a blocked lead on the active entry; and a waiting
// lead on the active entry inside LEAD_WAITING_HOLD_MS of its read. The hold
// is computed here from the ledger and the lead and stored nowhere, so nothing
// can drift from it, and no goal status takes part: an entry the controller
// holds stays active.
//
// The active entry is the one activeGoalId names, the same read the tick
// makes, and its lead is read whatever the entry's kind, since every entry's
// turns write and clear a lead by the same rules. A blocked lead an ask has
// since settled is the caller's to clear before this read (the tick logs
// lead_cleared for it). A running top-level agent, whoever started it, is the
// caller's to read after this one, since the agent list is a host call and
// this read is a pure read of the store.
export type HoldReason = "ask" | "blocked" | "waiting";

export function holdOf(state: AgentState, now: number): HoldReason | null {
  if (openBlockingAsks(state).length > 0) return "ask";
  const active = state.activeGoalId ? state.goals.find((g) => g.id === state.activeGoalId) : undefined;
  if (!active || active.status !== "active" || !active.lead) return null;
  if (active.lead.state === "blocked") return "blocked";
  if (active.lead.state === "waiting" && now - active.lead.at < LEAD_WAITING_HOLD_MS) return "waiting";
  return null;
}

// How many earlier holders the lineage ring keeps. The restart recap reads the
// newest two by default, and the third keeps the working session in reach when
// the relaunch after it died before its first turn and left an empty transcript.
export const PREVIOUS_SESSIONS_MAX = 3;

// The longest a stored id runs in agentic_identity's answer. A session id is
// 36 characters, so the cut touches only text no session wrote.
export const PREVIOUS_SESSION_ID_TEXT_MAX = 64;

// The lineage write every claim site makes on the state before the write that
// publishes its claim, so that one write carries both. outgoingId is the
// session the claim replaces, as that site knows it. It goes to the front of
// the ring where it is a non-empty string other than this session's own id,
// an earlier copy of it is dropped, and the ring is cut to
// PREVIOUS_SESSIONS_MAX. The own id is dropped from the ring too, so the ring
// never names the session that holds the persona now.
export function recordPreviousSession(state: AgentState, outgoingId: unknown, ownId: string): void {
  const ring = state.previousSessionIds.filter((id) => id !== ownId);
  const next = typeof outgoingId === "string" && outgoingId !== "" && outgoingId !== ownId
    ? [outgoingId, ...ring.filter((id) => id !== outgoingId)]
    : ring;
  state.previousSessionIds = next.slice(0, PREVIOUS_SESSIONS_MAX);
}

// The lineage as agentic_identity reports it, one sentence. The ids come out
// of a store file any local process can write, so each takes the guard every
// site putting store text in front of a model applies, in its order: cut to
// length, fold to one line, then neutralize the brackets.
export function previousSessionsText(state: AgentState): string {
  if (state.previousSessionIds.length === 0) return "Previous sessions: none recorded.";
  return `Previous sessions, newest first: ${state.previousSessionIds.map((id) => bracketSafeText(oneLine(headPoints(id, PREVIOUS_SESSION_ID_TEXT_MAX)))).join(", ")}.`;
}

// Default state (per persona)
export function createDefaultState(persona: string, sessionId: string): AgentState {
  const now = Date.now();
  return {
    version: 11,
    persona,
    activeSessionId: sessionId,
    epoch: 1,
    previousSessionIds: [],
    memory: [],
    goals: [],
    tasks: [],
    routines: [],
    turnRecords: [],
    shownMemories: [],
    memoryOwed: [],
    stretchShown: [],
    stretchWritten: [],
    stretchFork: null,
    activeGoalId: null,
    longTermGoals: [],
    autonomy: "propose",
    asks: [],
    askBriefOwed: [],
    monitor: {
      sessionStart: now,
      turnCount: 0,
      totalToolCalls: 0,
      errors: 0,
      env: {
        git: null,
        health: null,
        errors: { consecutiveErrorTurns: 0, toolErrorsLastTurn: 0 },
        refusals: freshRefusalStreak(),
      },
      selfReview: { count: 0, lastAt: 0, turnsSince: 0, windowStart: 0, pendingPeriodic: false, lastInjectAt: 0, sent: [] },
      proposal: { askedAt: 0, sent: null },
      planRecords: [],
      quietHeld: [],
      sentRecords: [],
      cost: {
        classify: { count: 0, estTokens: 0 },
        reason: { count: 0, estTokens: 0 },
        selfReview: { count: 0, estTokens: 0 },
        planner: { count: 0, estTokens: 0 },
        nudge: { count: 0 },
        forkUsage: null,
        consecutiveSkips: 0,
        nudgeWindow: { start: 0, count: 0 },
        callWindow: { start: 0, count: 0 },
        lastSummaryHash: 0,
        capNoticeWindowStart: 0,
      },
    },
    nudge: { lastNudgeAt: 0, consecutiveNudgesWithoutOnGoal: 0 },
    decisions: [],
    createdAt: now,
    updatedAt: now,
  };
}

// Serialize/deserialize
export function serializeState(state: AgentState): string {
  return JSON.stringify(state, null, 2);
}

// Section 1 (plan-health-from-the-record): the store-load side of the plan
// path. Runs once per load, on every version's exit, since a plan node can
// come from a v2 store's migration as easily as a v4 one. Idempotent, one
// test per step: the fill skips a node that already carries planPath, and
// the recovery skips an entry that is not the exact frozen shape below, so
// a second load over the same store changes nothing.
//
// Fill: a plan node loaded without planPath gets one from the first capture
// of PLAN_PATH_TEXT_PATTERN in its title, then (only if the title held none)
// its objective. A node naming no plan document in either field gains none.
// Each field is read only when it is a string, since a stored node can lack
// either one or hold a value of another type, and these call sites sit
// outside the try that produces the "store could not be read" fallback: a
// throw here stops the session coming up at all.
//
// Recover: a node frozen by the round budget - status "blocked",
// blockedReason exactly "Max rounds reached" - and which HAS a plan by the
// ancestor rule (Standing Brief Amendment: a plan entry is one that has a
// plan by that rule, never one whose kind is "plan") returns to "pending"
// with the reason cleared (undefined, the same absent value goal_resume's
// own clear leaves behind) and completedRounds reset to 0, since a node left
// at its maxRounds re-blocks on its first scored round. The ancestor rule
// rather than kind is what it keys on: the scorer blocks the active LEAF and
// a plan node with an open child is never the active leaf, so the frozen entry is
// usually a task under a plan node. goal_resume by id reopens an entry
// blocked with this literal, and goal_done's walk reopens a "Child task
// blocked" ancestor.
// resolvePlanPath is the same ancestor walk Section 2's reader uses, so both
// sides of "has a plan" agree.
//
// A node is freed only where the freed entry can be consumed, on two tests.
// The root must be live, because isActivationEligible exempts the root from
// its status test, so otherwise a recovered entry is activatable under a root
// that is complete, abandoned or blocked. That test reuses the exact three
// statuses isPlanningDue already names, and the root is found the way every
// other helper here finds it: state.goals.find(g => g.parentId === null).
// And a freed node is consumed through a leaf. A node with no open child is
// that leaf. A node WITH an open child is reached through it, since
// activateNext's DFS filters each level on "pending", tries
// isActivationEligible on each candidate and descends where it fails, so a
// pending parent yields its pending leaf. This pass frees a parent only
// where at least one child is pending once the pass has been applied, by
// its own choice: a blocked parent whose children are all complete or
// abandoned is the round budget's question, not this recovery's, so it stays
// blocked here. The walk itself would start such a parent once freed, since
// a node whose children are all settled is a leaf to isActivationEligible.
//
// The fill and the recovery run as two passes over state.goals, and the
// recovery is computed whole to a fixpoint before any of it is applied. The
// recovery reads an ancestor's planPath through resolvePlanPath and that
// ancestor can sit after the node in the array, and accepting one entry can
// be what makes its parent's child test pass. Sweeping until a sweep accepts
// nothing yields the least set satisfying both tests, independent of the
// array's order, which nothing states or enforces. The bound is the node
// count, since each sweep past the first accepts at least one node.
//
// The ancestors between a frozen entry and the root, excluding the root,
// decide the recovery with it. A plan parent whose blockedReason is exactly
// "Child task blocked" holds that status only from completeLeaf's upward walk
// over a blocked child, so it is the same round budget one hop up and returns
// to "pending" with the entry. An ancestor frozen by the round budget itself
// and carrying a plan is freed on the same ground, its own child test
// satisfied by construction since the entry beneath it becomes pending in the
// same pass. Leaving either blocked would leave the entry pending and
// reachable by nothing: isActivationEligible refuses a node whose ancestor is
// not pending, activateNext's DFS filters each level on "pending" and so
// never descends to it, and isPlanningDue reads the pending descendant as
// work in hand and does not run the planner. An ancestor in any other state
// refuses the whole recovery, and the chain is decided before any of it is
// mutated, so a refusal high in the chain cannot leave the lower half
// cleared.
export function blockedAncestorsToFree(state: AgentState, node: GoalNode): GoalNode[] | undefined {
  const toFree: GoalNode[] = [];
  let current = node;
  // The walk is bounded by the node count, the same guard isActivationEligible
  // and resolvePlanPath use against a parentId cycle.
  let steps = state.goals.length;
  while (current.parentId) {
    if (steps-- <= 0) return undefined;
    const parent = state.goals.find((g) => g.id === current.parentId);
    // A missing parent is a chain activateNext's DFS from the root cannot
    // walk down, so the entry would be unreachable freed.
    if (!parent) return undefined;
    if (parent.parentId === null) break; // the root, which the caller's own liveness test owns
    if (parent.status === "blocked" && parent.blockedReason === "Child task blocked") {
      toFree.push(parent);
    } else if (parent.status === "blocked" && parent.blockedReason === "Max rounds reached"
      && resolvePlanPath(state, parent) !== undefined) {
      toFree.push(parent);
    } else if (parent.status !== "pending" && parent.status !== "active") {
      // "active" is accepted because enforceInvariants, which demotes an
      // active node with an open child, runs after this.
      return undefined;
    }
    current = parent;
  }
  return toFree;
}

function applyPlanRecordOnLoad(state: AgentState): void {
  for (const node of state.goals) {
    if (node.kind === "plan" && !node.planPath) {
      const fromTitle = typeof node.title === "string" ? node.title.match(PLAN_PATH_TEXT_PATTERN) : null;
      const found = fromTitle
        ? fromTitle[1]
        : typeof node.objective === "string" ? node.objective.match(PLAN_PATH_TEXT_PATTERN)?.[1] : undefined;
      if (found) node.planPath = found;
    }
  }

  const root = state.goals.find((g) => g.parentId === null);
  const rootIsLive = root !== undefined
    && root.status !== "complete" && root.status !== "abandoned" && root.status !== "blocked";
  if (!rootIsLive) return;

  // Any entry with a plan by the ancestor rule, not just one whose kind is
  // "plan". An entry with no plan keeps the round budget as its only signal.
  const frozen = state.goals.filter(
    (g) => g.status === "blocked" && g.blockedReason === "Max rounds reached"
      && resolvePlanPath(state, g) !== undefined,
  );

  const toFree = new Map<string, GoalNode>();
  // What a child's status will be once this pass has been applied.
  const pendingAfterPass = (child: GoalNode): boolean =>
    child.status === "pending" || toFree.has(child.id);

  let sweeps = state.goals.length + 1;
  let accepted = true;
  while (accepted && sweeps-- > 0) {
    accepted = false;
    for (const node of frozen) {
      if (toFree.has(node.id)) continue;
      const children = state.goals.filter((g) => g.parentId === node.id);
      // No child this pass leaves pending, so freeing this node yields no
      // activatable leaf.
      if (children.length > 0 && !children.some(pendingAfterPass)) continue;
      const ancestors = blockedAncestorsToFree(state, node);
      if (!ancestors) continue; // an ancestor in a state this cannot explain: the entry stays blocked
      toFree.set(node.id, node);
      for (const ancestor of ancestors) toFree.set(ancestor.id, ancestor);
      accepted = true;
    }
  }

  for (const node of toFree.values()) {
    node.status = "pending";
    // An entry the round budget froze is reset, since left at its maxRounds
    // it re-blocks on its very first scored round. An ancestor blocked by its
    // own child never spent a round of its own.
    if (node.blockedReason === "Max rounds reached") node.completedRounds = 0;
    node.blockedReason = undefined;
  }
}

// The nudge cap holds by opening an ask and writes no status, so an entry
// paused with `pausedByNudgeCap` true comes only from a store an older
// controller wrote, and nothing lifts it: the field has no reader, the
// entry is out of activateNext's walk, and the cap's ask was never opened.
// This repairs such entries at load. Where no entry is active, the one with
// the latest updatedAt among those the controller could activate becomes
// active and the rest pending, so the controller resumes where the cap
// stopped it; where one is active, or none of them is activatable, all
// become pending, since assignment of the active slot is the tree's. Which
// entries could be activated is isActivationEligible's own rule, the one
// activateNext's walk and goal_add read, asked of the entry as it will be
// once pending: a leaf under an all-pending ancestor chain. An entry under a
// complete, abandoned, blocked or paused plan is out of that walk, and
// making it active would seat the controller on work its tree has closed.
// The cap's reason is cleared with the status, as an active entry carries
// none, and updatedAt moves on the entry made active alone. One decision
// names each entry repaired. The field is then dropped from every entry on
// every load, whatever its value, so the store written back carries no key
// the node shape lacks; a later load finds no paused entry carrying it and
// repairs nothing. GoalNode does not declare the field, so it is read
// through a cast rather than typed.
function repairCapPausedEntriesOnLoad(state: AgentState): void {
  const carried = (g: GoalNode): boolean => (g as { pausedByNudgeCap?: unknown }).pausedByNudgeCap === true;
  const capped = state.goals.filter((g) => g.status === "paused" && carried(g));
  if (capped.length > 0) {
    const anyActive = state.goals.some((g) => g.status === "active");
    const eligible = anyActive
      ? []
      : capped.filter((g) => isActivationEligible(state, { ...g, status: "pending" }));
    const latest = eligible.length === 0
      ? undefined
      : eligible.reduce((best, g) => (g.updatedAt > best.updatedAt ? g : best));
    const now = Date.now();
    for (const g of capped) {
      const status: GoalNode["status"] = g === latest ? "active" : "pending";
      g.status = status;
      g.blockedReason = undefined;
      if (g === latest) g.updatedAt = now;
      state.decisions.push({
        timestamp: now,
        loop: "goal",
        action: "cap_pause_repaired",
        detail: `${g.id}: left paused by the nudge cap, now ${status}`,
      });
    }
  }
  for (const g of state.goals) {
    delete (g as { pausedByNudgeCap?: unknown }).pausedByNudgeCap;
  }
}

// The idle-proposal record, filled at every load site that fills the
// long-term goal list, for a store written before it existed, with no
// version bump. An askedAt that is not a finite number reads as never asked,
// so a NaN cannot hold the interval check false for good. A stored sent entry
// is kept only where its text and writer are strings, its seq a finite number
// and its delivered a boolean; anything else reads as nothing sent.
function fillProposal(state: AgentState): void {
  const p = state.monitor.proposal as Partial<MonitorState["proposal"]> | null | undefined;
  if (!p || typeof p !== "object") {
    state.monitor.proposal = { askedAt: 0, sent: null };
    return;
  }
  if (!Number.isFinite(p.askedAt)) p.askedAt = 0;
  const s = p.sent as Partial<SentProposal> | null | undefined;
  const wellFormed = !!s && typeof s === "object"
    && typeof s.text === "string" && typeof s.writer === "string"
    && Number.isFinite(s.seq) && typeof s.delivered === "boolean";
  if (!wellFormed) p.sent = null;
}

// The plan record ledger, filled at every load site that fills the proposal
// record, with no version bump. A stored value that is not a list reads as an
// empty one. An entry is kept only where its nodeId, text and writer are
// strings, its awaitingYes a boolean and its seq a finite number; anything
// else is dropped. A kept entry whose resends is absent or not a finite
// number reads as 0 resends.
function fillPlanRecords(state: AgentState): void {
  const stored = (state.monitor as { planRecords?: unknown }).planRecords;
  if (!Array.isArray(stored)) {
    state.monitor.planRecords = [];
    return;
  }
  state.monitor.planRecords = stored.filter((r): r is SentPlanRecord => {
    const rec = r as Partial<SentPlanRecord> | null;
    return !!rec && typeof rec === "object"
      && typeof rec.nodeId === "string" && typeof rec.text === "string" && typeof rec.writer === "string"
      && typeof rec.awaitingYes === "boolean" && Number.isFinite(rec.seq);
  }).map((rec) => (Number.isFinite(rec.resends) ? rec : { ...rec, resends: 0 }));
}

// The sent list, filled at every load site that fills the plan record ledger,
// with no version bump. A stored value that is not a list reads as an empty
// one. An entry is kept only where its id, key, target, writer and head are
// strings, its at a finite number and its told a boolean; anything else is
// dropped. The list's bounds are applied to what is kept.
function fillSentRecords(state: AgentState): void {
  const stored = (state.monitor as { sentRecords?: unknown }).sentRecords;
  const kept = !Array.isArray(stored) ? [] : stored.filter((r): r is SentRecord => {
    const rec = r as Partial<SentRecord> | null;
    return !!rec && typeof rec === "object"
      && typeof rec.id === "string" && typeof rec.key === "string" && typeof rec.target === "string"
      && typeof rec.writer === "string" && typeof rec.head === "string"
      && Number.isFinite(rec.at) && typeof rec.told === "boolean";
  });
  state.monitor.sentRecords = boundedSentRecords(kept, Date.now());
}

// The refused-turn streak, filled at every load site that fills the plan
// record ledger, with no version bump. A stored value that is absent, is not
// an object or holds a member of the wrong type reads as the default, since a
// streak that cannot be trusted must hold nothing back. A version 2 store can
// reach this point with no env at all, and gets a default one, since the
// inbox drain and the break-in scan both read the streak.
function fillRefusals(state: AgentState): void {
  state.monitor.env ??= {
    git: null,
    health: null,
    errors: { consecutiveErrorTurns: 0, toolErrorsLastTurn: 0 },
    refusals: freshRefusalStreak(),
  };
  const r = (state.monitor.env as { refusals?: unknown }).refusals as Partial<RefusalStreak> | null | undefined;
  const nullOr = (value: unknown, type: "string" | "number"): boolean =>
    value === null || (type === "number" ? Number.isFinite(value) : typeof value === type);
  const wellFormed = !!r && typeof r === "object"
    && Number.isFinite(r.consecutive) && nullOr(r.sessionId, "string") && nullOr(r.lastAt, "number")
    && nullOr(r.category, "string") && nullOr(r.toldAt, "number") && Number.isFinite(r.tries) && nullOr(r.triedAt, "number");
  if (!wellFormed) state.monitor.env.refusals = freshRefusalStreak();
}

// The held list, filled at every load site that fills the plan record
// ledger, with no version bump. A stored value that is not a list reads as an
// empty one, which is how a store written before the list existed loads. An
// entry is kept only where its id, key and ground are strings and its at a
// finite number; anything else is dropped. Of the entries kept, ordered by
// at, a later entry naming an id an earlier one names is dropped, and the
// list keeps its first QUIET_HELD_MAX.
function fillQuietHeld(state: AgentState): void {
  const stored = (state.monitor as { quietHeld?: unknown }).quietHeld;
  if (!Array.isArray(stored)) {
    state.monitor.quietHeld = [];
    return;
  }
  const seen = new Set<string>();
  state.monitor.quietHeld = headItems(stored.filter((e): e is QuietHeld => {
    const entry = e as Partial<QuietHeld> | null;
    return !!entry && typeof entry === "object"
      && typeof entry.id === "string" && typeof entry.key === "string" && typeof entry.ground === "string"
      && Number.isFinite(entry.at);
  }).sort((a, b) => a.at - b.at).filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  }), QUIET_HELD_MAX);
}

// The task list, filled at every load exit. A stored value that is not a list
// reads as an empty one, which is how a store written before the list existed
// loads. A stored entry is kept only where its id, goalId and text are
// strings, its done a boolean, its addedAt a finite number, and its doneAt
// absent or a finite number; anything else is dropped.
function fillTasks(state: AgentState): void {
  const stored = (state as { tasks?: unknown }).tasks;
  if (!Array.isArray(stored)) {
    state.tasks = [];
    return;
  }
  state.tasks = stored.filter((t): t is TaskItem => {
    const task = t as Partial<TaskItem> | null;
    return !!task && typeof task === "object"
      && typeof task.id === "string" && typeof task.goalId === "string" && typeof task.text === "string"
      && typeof task.done === "boolean" && Number.isFinite(task.addedAt)
      && (task.doneAt === undefined || Number.isFinite(task.doneAt));
  });
}

// A whole number from `min` to `max`.
function isWholeIn(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}

// Whether a stored value is one of the three schedule shapes, each field in
// its range.
function isRoutineSchedule(value: unknown): value is RoutineSchedule {
  const s = value as { kind?: unknown; every?: unknown; hour?: unknown; weekday?: unknown } | null;
  if (!s || typeof s !== "object") return false;
  if (s.kind === "hours") return isWholeIn(s.every, 1, ROUTINE_HOURS_MAX);
  if (s.kind === "daily") return isWholeIn(s.hour, 0, 23);
  return s.kind === "weekly" && isWholeIn(s.weekday, 0, 6) && isWholeIn(s.hour, 0, 23);
}

// The routine table, filled at every load exit. A stored value that is not a
// list reads as an empty one, which is how a store written before the table
// existed loads. A stored entry is kept only where its id matches
// ROUTINE_ID_SHAPE and repeats no id kept ahead of it, its text is one line
// of at most ROUTINE_TEXT_MAX_POINTS code points holding more than
// whitespace, its schedule is one of the three shapes, its addedAt is a
// moment in the Date range, and its lastFiredAt is absent or a moment in that
// range; anything else is dropped, and the first ROUTINES_MAX of what is kept
// stand in their stored order. The id is printed on a label line, so it holds
// no break, bracket or space. A stamp past the Date range makes the next due
// moment NaN, and such a routine would never fire. Nothing is folded or cut
// to fit: the text is replayed as a prompt, and a note repaired here could
// say something its writer did not.
const ROUTINE_ID_SHAPE = /^rt-[0-9a-z-]{1,40}$/;
function fillRoutines(state: AgentState): void {
  const stored = (state as { routines?: unknown }).routines;
  if (!Array.isArray(stored)) {
    state.routines = [];
    return;
  }
  const isMoment = (n: unknown): boolean => Number.isFinite(n) && Math.abs(n as number) <= 8.64e15;
  const ids = new Set<string>();
  state.routines = headItems(stored.filter((r): r is Routine => {
    const routine = r as Partial<Routine> | null;
    const keep = !!routine && typeof routine === "object"
      && typeof routine.id === "string" && ROUTINE_ID_SHAPE.test(routine.id) && !ids.has(routine.id)
      && typeof routine.text === "string" && routine.text.trim() !== ""
      && !LINE_TERMINATOR.test(routine.text) && headPoints(routine.text, ROUTINE_TEXT_MAX_POINTS) === routine.text
      && isRoutineSchedule(routine.schedule) && isMoment(routine.addedAt)
      && (routine.lastFiredAt === undefined || isMoment(routine.lastFiredAt));
    if (keep) ids.add(routine!.id as string);
    return keep;
  }), ROUTINES_MAX);
}

// The turn records, filled at every load exit. A stored value that is not a
// list reads as an empty one, which is how a store written before the records
// existed loads. A stored entry is kept only where its id and text are strings,
// its status one of the five, its openedAt a number, and each of turnId, goalId,
// planPath and taskId absent or a string with closedAt absent or a finite
// number; anything else is dropped. openedAt is read as a number rather than a
// finite one because the reap owns the non-finite case: a record whose clock
// reads as infinity is expired there rather than lost here, so the store the
// plugin cannot make sense of still shows the operator that a message arrived.
// The text is cut to its maximum on the way in, since a store the plugin did
// not write can carry any length.
//
// The pairing of status and closedAt is deliberately unconstrained. A stored
// open record carrying a closedAt is kept, and so is a closed one carrying
// none. Nothing reads closedAt on an open record, and no caller treats its
// absence as evidence a record is open, status being the one field that
// decides that. Refusing the pair here would drop a record whose message and
// clock are both sound over a field nothing consults.
function fillTurnRecords(state: AgentState): void {
  const stored = (state as { turnRecords?: unknown }).turnRecords;
  if (!Array.isArray(stored)) {
    state.turnRecords = [];
    return;
  }
  state.turnRecords = stored.filter((r): r is TurnRecord => {
    const record = r as Partial<TurnRecord> | null;
    return !!record && typeof record === "object"
      && typeof record.id === "string" && typeof record.text === "string"
      && isTurnRecordStatus(record.status) && typeof record.openedAt === "number"
      && (record.turnId === undefined || typeof record.turnId === "string")
      && (record.goalId === undefined || typeof record.goalId === "string")
      && (record.planPath === undefined || typeof record.planPath === "string")
      && (record.taskId === undefined || typeof record.taskId === "string")
      && (record.closedAt === undefined || Number.isFinite(record.closedAt))
      && (record.pendingStamps === undefined
        || (Array.isArray(record.pendingStamps) && record.pendingStamps.every(isTurnRecordStamp)))
      // Read as strictly as pendingStamps, for the same reason: a stamp id that
      // is not a string names no call line for the outcome to join.
      && (record.dispositionStamps === undefined
        || (Array.isArray(record.dispositionStamps) && record.dispositionStamps.every((s) => typeof s === "string")));
  }).map((record) => {
    const cut = clampTurnRecordText(record.text);
    return cut === record.text ? record : { ...record, text: cut };
  });
}

// The lineage ring, filled at every load exit. A stored value that is not a
// list reads as an empty one, which is how a store written before the ring
// existed loads, with no decision line and no version bump. An entry that is
// not a non-empty string is dropped, since it names no session, and the ring
// is cut to PREVIOUS_SESSIONS_MAX, since a claim write never stores more.
function fillPreviousSessionIds(state: AgentState): void {
  const stored = (state as { previousSessionIds?: unknown }).previousSessionIds;
  state.previousSessionIds = Array.isArray(stored)
    ? stored.filter((id): id is string => typeof id === "string" && id !== "").slice(0, PREVIOUS_SESSIONS_MAX)
    : [];
}

export function parseState(json: string): AgentState {
  const parsed = JSON.parse(json);

  // v2 → v3 migration.
  if (parsed.version === 2) {
    const old = parsed as unknown as {
      persona: string;
      activeSessionId: string;
      epoch: number;
      memory: MemoryEntry[];
      goal: GoalState | null;
      monitor: MonitorState;
      decisions: AgentState["decisions"];
      createdAt: number;
      updatedAt: number;
    };

    const now = Date.now();
    const goals: GoalNode[] = [];
    let activeGoalId: string | null = null;

    if (old.goal) {
      const g = old.goal;
      const rootId = `goal-${g.id.replace(/^goal-?/, "")}`;
      const planId = `plan-${g.id.replace(/^goal-?/, "")}`;

      // L10: v2 active goal maps to a pending root (not an active root).
      // The root is never active in v3; activation is at the leaf level.
      const statusMap: Record<string, GoalNode["status"]> = {
        active: "pending", // L10: root was never active in v3
        paused: "paused",
        complete: "complete",
        blocked: "blocked",
      };
      const rootStatus = statusMap[g.status] ?? "pending";
      const planStatus: GoalNode["status"] =
        g.status === "active" ? "active" : statusMap[g.status] ?? "pending";

      const root: GoalNode = {
        id: rootId,
        parentId: null,
        kind: "root",
        title: headPoints(g.objective, 80),
        objective: g.objective,
        status: rootStatus,
        source: "operator",
        maxRounds: 0,
        completedRounds: 0,
        scores: [],
        notes: [],
        planningRounds: 0,
        consecutiveBlockedPlannings: 0,
        consecutivePlanningFailures: 0,
        planningRound: 0,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
        blockedReason: g.blockedReason,
      };

      const plan: GoalNode = {
        id: planId,
        parentId: rootId,
        kind: "plan",
        title: headPoints(g.objective, 80),
        objective: g.objective,
        status: planStatus,
        source: "operator",
        maxRounds: g.maxRounds,
        completedRounds: g.completedRounds,
        scores: g.scores,
        notes: [],
        planningRounds: 0,
        consecutiveBlockedPlannings: 0,
        consecutivePlanningFailures: 0,
        planningRound: 0,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
        blockedReason: g.blockedReason,
      };

      goals.push(root, plan);
      if (planStatus === "active") {
        activeGoalId = planId;
      }
    }

    const state: AgentState = {
      version: 11,
      persona: old.persona,
      activeSessionId: old.activeSessionId,
      epoch: old.epoch,
      previousSessionIds: [],
      memory: old.memory ?? [],
      goals,
      tasks: [],
      routines: [],
      turnRecords: [],
      shownMemories: [],
      memoryOwed: [],
      stretchShown: [],
      stretchWritten: [],
      stretchFork: null,
      activeGoalId,
      longTermGoals: [],
      autonomy: "propose",
      asks: [],
      askBriefOwed: [],
      monitor: old.monitor ?? {
        sessionStart: now,
        turnCount: 0,
        totalToolCalls: 0,
        errors: 0,
      },
      nudge: { lastNudgeAt: 0, consecutiveNudgesWithoutOnGoal: 0 },
      decisions: old.decisions ?? [],
      createdAt: old.createdAt ?? now,
      updatedAt: now,
    };

    fillProposal(state);
    fillPlanRecords(state);
    fillSentRecords(state);
    fillRefusals(state);
    fillQuietHeld(state);
    // L10: invariant block runs on both v2 and v3 branches.
    // Section 1: fill/recover runs on every branch's exit; see the function.
    applyPlanRecordOnLoad(state);
    enforceInvariants(state);
    return state;
  }

  if (parsed.version === 3) {
    // v3 to v4 migration: add env to monitor. The v4 to v5 step, the task
    // list, is the fillTasks call below, the v5 to v6 step, the turn records,
    // is the fillTurnRecords call beside it, the v6 to v7 step, the shown
    // records, is enforceInvariants, the v7 to v8 step is the fold the
    // first store write runs, as the v7 to v8 step below states, the v8 to
    // v9 step, the ask ledger, is the fillAsks call, and the v9 to v10 step
    // is the brief fill inside fillAsks and the owed list enforceInvariants
    // fills.
    const state = parsed as unknown as AgentState;
    if (!state.monitor.env) {
      state.monitor.env = {
        git: null,
        health: null,
        errors: { consecutiveErrorTurns: 0, toolErrorsLastTurn: 0 },
        refusals: freshRefusalStreak(),
      };
    }
    state.version = 11;
    if (!state.nudge) {
      state.nudge = { lastNudgeAt: 0, consecutiveNudgesWithoutOnGoal: 0 };
    }
    if (!Array.isArray(state.longTermGoals)) {
      state.longTermGoals = [];
    }
    if (!isAutonomyLevel(state.autonomy)) {
      state.autonomy = "propose";
    }
    fillTasks(state);
    fillRoutines(state);
    fillTurnRecords(state);
    fillPreviousSessionIds(state);
    fillProposal(state);
    fillPlanRecords(state);
    fillSentRecords(state);
    fillRefusals(state);
    fillQuietHeld(state);
    fillAsks(state, Date.now());
    applyPlanRecordOnLoad(state);
    enforceInvariants(state);
    return state;
  }

  // v4 to v5 migration: add the task list, which fillTasks below seeds empty
  // on a store that lacks it. Everything else a v4 store holds is already the
  // v5 shape.
  if (parsed.version === 4) {
    parsed.version = 5;
  }

  // v5 to v6 migration: add the turn records, which fillTurnRecords below seeds
  // empty on a store that lacks them. Everything else a v5 store holds is
  // already the v6 shape.
  if (parsed.version === 5) {
    parsed.version = 6;
  }

  // v6 to v7 migration: add the shown records, which enforceInvariants below
  // seeds empty on a store that lacks them. Everything else a v6 store holds
  // is already the v7 shape.
  if (parsed.version === 6) {
    parsed.version = 7;
  }

  // v7 to v8 migration: add foldedChildren on a plan node. Nothing here
  // folds, since a fold writes the moved nodes to the goal history
  // before it removes them and this function writes no file. The store write
  // folds every complete plan foldablePlans names, through persist in
  // hooks/index.ts, so a v7 store's complete plans fold at the first write
  // after the load, and a load that never writes leaves the tree whole.
  if (parsed.version === 7) {
    parsed.version = 8;
  }

  // v8 to v9 migration: add the ask ledger, which fillAsks below seeds from
  // the one ask slot a version 8 store held, or empty where the slot was.
  // It runs after the v7 to v8 step, so a version 7 store takes both.
  if (parsed.version === 8) {
    parsed.version = 9;
  }

  // v9 to v10 migration: add the brief on each ask entry, which fillAsks
  // below sets null on an entry stored without one, and the owed brief list,
  // which enforceInvariants seeds empty on a store that lacks it. Both fills
  // leave a value already stored as it is, so a second load changes nothing.
  // It runs after the v8 to v9 step, so a version 8 store takes both.
  if (parsed.version === 9) {
    parsed.version = 10;
  }

  // v10 to v11: the root gains doneWhen, turnBudget, turnsSpent and
  // turnsTotal, each optional and absent on a stored root, which the load
  // check below reads as a root with no statements, no budget and no total.
  // A root an earlier v11 build seeded also lacks turnsTotal, and keeps the
  // older record sentence. Nothing is defaulted, since
  // a budget of zero would block the root at its first turn end.
  if (parsed.version === 10) {
    parsed.version = 11;
  }

  if (parsed.version !== 11) {
    throw new Error(`Unsupported AgentState version: ${parsed.version}`);
  }

  const state = parsed as AgentState;

  // Migrate: add nudge budget if missing (v3.0 stores predate this field).
  if (!state.nudge) {
    state.nudge = { lastNudgeAt: 0, consecutiveNudgesWithoutOnGoal: 0 };
  }

  // Entries a nudge cap paused, repaired at the E11 site before the
  // invariant pass below reads the active entry; see the function.
  repairCapPausedEntriesOnLoad(state);

  // E11: fill env with defaults whenever it is absent, whatever the version.
  if (!state.monitor.env) {
    state.monitor.env = {
      git: null,
      health: null,
      errors: { consecutiveErrorTurns: 0, toolErrorsLastTurn: 0 },
      refusals: freshRefusalStreak(),
    };
  }

  // The long-term goal list, filled empty at the E11 site for a store written
  // before it existed, with no version bump.
  if (!Array.isArray(state.longTermGoals)) {
    state.longTermGoals = [];
  }
  // The autonomy level, filled at the same site with no version bump. A
  // store with no level, or with a value outside AUTONOMY_LEVELS, reads as
  // "propose". This function stays silent about it; session.start logs a
  // stored value outside the list, since only it holds the raw store.
  if (!isAutonomyLevel(state.autonomy)) {
    state.autonomy = "propose";
  }
  fillTasks(state);
  fillRoutines(state);
  fillTurnRecords(state);
  fillPreviousSessionIds(state);
  fillProposal(state);
  fillPlanRecords(state);
  fillSentRecords(state);
  fillRefusals(state);
  fillQuietHeld(state);
  fillAsks(state, Date.now());

  // S12: fill selfReview with defaults at the E11 site, no version bump.
  if (!state.monitor.selfReview) {
    state.monitor.selfReview = {
      count: 0, lastAt: 0, turnsSince: 0, windowStart: 0,
      pendingPeriodic: false, lastInjectAt: 0, sent: [],
    };
  }
  // The findings ledger, filled at the same site for a store written before
  // it existed.
  if (!Array.isArray(state.monitor.selfReview.sent)) {
    state.monitor.selfReview.sent = [];
  }

  // Cost ledger: fill with defaults at the E11 site, no version bump.
  if (!state.monitor.cost) {
    state.monitor.cost = {
      classify: { count: 0, estTokens: 0 },
      reason: { count: 0, estTokens: 0 },
      selfReview: { count: 0, estTokens: 0 },
      planner: { count: 0, estTokens: 0 },
      nudge: { count: 0 },
      forkUsage: null,
      consecutiveSkips: 0,
      nudgeWindow: { start: 0, count: 0 },
      callWindow: { start: 0, count: 0 },
      lastSummaryHash: 0,
      capNoticeWindowStart: 0,
    };
  }
  // D2: ensure lastSummaryHash exists (for states created before this field).
  if (typeof state.monitor.cost.lastSummaryHash !== "number") {
    state.monitor.cost.lastSummaryHash = 0;
  }
  // AK2: ensure capNoticeWindowStart exists (for states created before this field).
  if (typeof state.monitor.cost.capNoticeWindowStart !== "number") {
    state.monitor.cost.capNoticeWindowStart = 0;
  }
  // The fork ledger: null stays null, as does any value that is not an
  // object, since no fork has been summed into it; an object keeps each count
  // that is a finite number and reads a missing or malformed count as 0, so
  // a ledger a build before the cache-read count wrote loads whole.
  const forkUsage = (state.monitor.cost as { forkUsage?: unknown }).forkUsage;
  if (forkUsage !== null && typeof forkUsage === "object") {
    const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
    const held = forkUsage as Partial<ForkUsage>;
    state.monitor.cost.forkUsage = { inputTokens: count(held.inputTokens), outputTokens: count(held.outputTokens), cacheReadInputTokens: count(held.cacheReadInputTokens) };
  } else {
    state.monitor.cost.forkUsage = null;
  }

  // The fleet watcher's reading is dropped from anything this file carries.
  // The watcher holds its reading in session memory and reads it back from
  // nowhere, so a `fleetHealth` key here is a legacy state a previous version
  // wrote or one a hand-written store seeded, and either way it contributes
  // nothing to what the watcher says. Dropping it keeps it out of the state
  // the session then writes back, so the key does not survive as a value no
  // reader has.
  //
  // Nothing the watcher reads out of a file may decide silence about an
  // unhealthy persona, and that is why the reading is not stored at all. The
  // store sits inside a persona's own working directory, which a roster can
  // give to more than one persona, and every field of a memo that silences a
  // key is a value the watcher itself legitimately produces, so no check on
  // the value can tell a watcher's own memo from a persona's memo about
  // itself.
  const readClock = Date.now();
  delete (state as { fleetHealth?: unknown }).fleetHealth;

  // The reconciliation cadence's stamp, held to a number the clock can have
  // passed. The tick asks for the pass when `reconcileNow - lastReconcileAt`
  // reaches the cadence, and a stamp that is a string, an object or NaN makes
  // that difference NaN, which is never at or past the cadence; the stamp is
  // no longer absent either, so the branch that starts the cadence does not
  // run. The pass would then never be asked for again, with nothing written
  // down saying why. A stamp ahead of the clock silences it the same way for
  // as long as it stands. Dropping it puts the next tick on the branch that
  // starts the cadence, so the pass runs one cadence later at worst.
  if (state.lastReconcileAt !== undefined
    && (typeof state.lastReconcileAt !== "number"
      || !Number.isFinite(state.lastReconcileAt)
      || state.lastReconcileAt > readClock)) {
    delete state.lastReconcileAt;
  }

  // The daily trunk gate's stamp, held to the YYYY-MM-DD shape the tick
  // writes. The tick fires where the stamp is present and not today's local
  // date, so a value of any other type or shape is never today: a relaunch
  // past the hour would start a thirty-minute gate at once, which the first
  // tick's stamp-without-firing exists to refuse. Dropping it puts the next
  // tick on that branch, so the gate runs a day later at worst.
  if (state.trunkGateDate !== undefined
    && (typeof state.trunkGateDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(state.trunkGateDate))) {
    delete state.trunkGateDate;
  }

  // L10: invariant block runs on both v2 and v3 branches.
  // Section 1: fill/recover runs here too, on the v4 and v5 exit.
  applyPlanRecordOnLoad(state);
  enforceInvariants(state);
  return state;
}

// L10: extract invariant enforcement so both v2 and v3 branches run it.
function enforceInvariants(state: AgentState): void {
  // Enforce invariants: exactly one active node, and it must be a leaf.
  const actives = state.goals.filter((g) => g.status === "active");
  if (actives.length > 1) {
    // Keep the first (array order), demote the rest.
    actives.slice(1).forEach((g) => {
      g.status = "pending";
    });
  }
  // If the active node is not a leaf, demote it. A node is a leaf while it
  // has no open child, so an active plan whose children are all complete or
  // abandoned stays active across a load.
  const active = state.goals.find((g) => g.status === "active");
  if (active) {
    if (hasOpenChild(state, active.id)) {
      active.status = "pending";
      state.activeGoalId = null;
    } else {
      state.activeGoalId = active.id;
    }
  } else {
    state.activeGoalId = null;
  }

  // Cap the decision log on read.
  if (state.decisions.length > DECISIONS_MAX) {
    state.decisions = state.decisions.slice(-DECISIONS_MAX);
  }

  // The shown records, filled on every load. A stored value that is not a list
  // reads as an empty one, which is how a store written before the list
  // existed loads. An entry that is not a shown record is dropped, and the list
  // is cut to SHOWN_MEMORIES_MAX from the front, as recordShownMemory cuts it.
  const shown = (state as { shownMemories?: unknown }).shownMemories;
  state.shownMemories = Array.isArray(shown) ? shown.filter(isShownMemory).slice(-SHOWN_MEMORIES_MAX) : [];

  // The owed items, filled the same way: a stored value that is not a list
  // reads as an empty one, an entry that is not an owed item is dropped, and
  // the list is cut to MEMORY_OWED_MAX from the front, oldest first.
  const owed = (state as { memoryOwed?: unknown }).memoryOwed;
  state.memoryOwed = Array.isArray(owed) ? owed.filter(isMemoryOwed).slice(-MEMORY_OWED_MAX) : [];

  // The stretch fork's two lists and its cache, filled the same way: a stored
  // value that is not a list reads as an empty one, an entry of the wrong
  // shape is dropped, each list is cut to its cap from the front, and a cache
  // that is not a key and a brief reads as none. A shown entry stored with no
  // logged field loads with it false, so no verdict on it reads as logged.
  const stretchShown = (state as { stretchShown?: unknown }).stretchShown;
  state.stretchShown = Array.isArray(stretchShown) ? stretchShown.filter(isStretchShown).slice(-STRETCH_SHOWN_MAX).map((s) => ({ ...s, logged: s.logged === true })) : [];
  const stretchWritten = (state as { stretchWritten?: unknown }).stretchWritten;
  state.stretchWritten = Array.isArray(stretchWritten) ? stretchWritten.filter(isStretchWritten).slice(-STRETCH_WRITTEN_MAX) : [];
  const stretchFork = (state as { stretchFork?: unknown }).stretchFork;
  state.stretchFork = isStretchForkCache(stretchFork) ? { key: stretchFork.key, brief: stretchFork.brief } : null;

  // The owed briefs, filled the same way: a stored value that is not a list
  // reads as an empty one, an entry that is not an owed brief is dropped, and
  // the list is cut to ASK_BRIEF_OWED_MAX from the front, oldest first.
  const owedBriefs = (state as { askBriefOwed?: unknown }).askBriefOwed;
  state.askBriefOwed = Array.isArray(owedBriefs) ? owedBriefs.filter(isAskBriefOwed).slice(-ASK_BRIEF_OWED_MAX) : [];

  // A fold count, kept on every load only where it is a positive integer,
  // since a count of no child or a value of another type names no fold. A
  // node without one loads as it was stored.
  for (const g of state.goals) {
    const folded = (g as { foldedChildren?: unknown }).foldedChildren;
    if (folded !== undefined && !(Number.isInteger(folded) && (folded as number) > 0)) delete g.foldedChildren;
  }

  // The root roll's two counts, kept on every load only on the root and only
  // where each is a whole number of 0 or more. A count on another node, or of
  // another shape, reads as absent, which is 0.
  for (const g of state.goals) {
    const raw = g as { rolledComplete?: unknown; rolledAbandoned?: unknown };
    const keeps = (value: unknown): boolean => g.parentId === null && Number.isInteger(value) && (value as number) >= 0;
    if (raw.rolledComplete !== undefined && !keeps(raw.rolledComplete)) delete g.rolledComplete;
    if (raw.rolledAbandoned !== undefined && !keeps(raw.rolledAbandoned)) delete g.rolledAbandoned;
  }

  // A pull request number, kept on every load only where it is a positive
  // integer, the same rule: 0, a string and a float each name no pull
  // request. A node without one loads as it was stored.
  for (const g of state.goals) {
    const pullRequest = (g as { pullRequest?: unknown }).pullRequest;
    if (pullRequest !== undefined && !(Number.isInteger(pullRequest) && (pullRequest as number) > 0)) delete g.pullRequest;
  }

  // The pass hold is kept only as a non-empty string on an entry that
  // carries its own planPath, since only a plan holder is held.
  for (const g of state.goals) {
    const hold = (g as { provenHold?: unknown }).provenHold;
    if (hold !== undefined && !(typeof hold === "string" && hold !== "" && typeof g.planPath === "string")) delete g.provenHold;
  }

  // The mark of a completed plan or root, each of its two fields kept only in its form and
  // only on a complete entry. The reason an open plan holder carries is
  // dropped too, and the next turn end that visits the holder decides it anew.
  for (const g of state.goals) {
    const raw = g as { verdict?: unknown; verdictReason?: unknown };
    if (g.status !== "complete" || (raw.verdict !== "pass" && raw.verdict !== "unverified")) delete g.verdict;
    if (g.status !== "complete" || !isPlanVerdictReason(raw.verdictReason)) delete g.verdictReason;
  }

  // The queue record's four text fields and the operator line's flag, each
  // kept only in its shape, the same rule: a branch off QUEUE_BRANCH_FORM,
  // holding "..", or ending in "/" names none, a link isPullRequestLink
  // refuses names none, an anchor that is not a whole commit id names none, a
  // sender off PERSONA_NAME_RE names none, and a flag that is not true
  // marks nothing.
  for (const g of state.goals) {
    const raw = g as { branch?: unknown; pullRequestUrl?: unknown; anchorCommit?: unknown; queuedBy?: unknown; pausedByOperatorLine?: unknown };
    if (raw.anchorCommit !== undefined && !(typeof raw.anchorCommit === "string" && /^[0-9a-f]{40}$/.test(raw.anchorCommit))) delete g.anchorCommit;
    if (raw.queuedBy !== undefined && !(typeof raw.queuedBy === "string" && PERSONA_NAME_RE.test(raw.queuedBy))) delete g.queuedBy;
    if (raw.branch !== undefined && !(typeof raw.branch === "string" && QUEUE_BRANCH_FORM.test(raw.branch)
      && !raw.branch.includes("..") && !raw.branch.endsWith("/"))) delete g.branch;
    if (raw.pullRequestUrl !== undefined && !isPullRequestLink(raw.pullRequestUrl)) delete g.pullRequestUrl;
    if (raw.pausedByOperatorLine !== undefined && raw.pausedByOperatorLine !== true) delete g.pausedByOperatorLine;
  }

  // The two stall stamps and the releaser, each kept only in its shape, the
  // same rule: a stamp that is not a finite number gives no age, and a
  // releaser releaserOf refuses names no party. A releaser stored in another
  // letter case loads in the stored form.
  for (const g of state.goals) {
    const raw = g as { pausedAt?: unknown; blockedAt?: unknown; releasedBy?: unknown };
    if (raw.pausedAt !== undefined && !(typeof raw.pausedAt === "number" && Number.isFinite(raw.pausedAt))) delete g.pausedAt;
    if (raw.blockedAt !== undefined && !(typeof raw.blockedAt === "number" && Number.isFinite(raw.blockedAt))) delete g.blockedAt;
    if (raw.releasedBy !== undefined) {
      const releaser = releaserOf(raw.releasedBy);
      if (releaser === null) delete g.releasedBy;
      else g.releasedBy = releaser;
    }
  }

  // The ask link, kept only where it is a non-empty string. Then each paused
  // node below the root that holds none takes the link rule's answer on its
  // reason, so an entry paused before the field existed is tied to its open
  // ask. A node the operator's [PAUSE] line paused is skipped, since that
  // pause waits on no ask and his [RESUME] line ends it. Nothing else
  // changes, and the link reaches the store file at the session's next
  // store write. Every load path fills the ledger before this pass, so the
  // rule reads the asks the store holds.
  for (const g of state.goals) {
    const raw = g as { waitsOnAsk?: unknown; ownerNote?: unknown };
    // The owner note takes the same shape rule as the ask link, on the same
    // pass, and nothing else reads it here.
    if (raw.ownerNote !== undefined && !(typeof raw.ownerNote === "string" && raw.ownerNote !== "")) delete g.ownerNote;
    if (raw.waitsOnAsk !== undefined && !(typeof raw.waitsOnAsk === "string" && raw.waitsOnAsk !== "")) delete g.waitsOnAsk;
    // The pull request link is kept only in a link form and only on a
    // paused node, since the release reads it from a paused node alone and
    // the link reaches a spawned gh or az call as an argument.
    const pullLink = (g as { waitsOnPullRequest?: unknown }).waitsOnPullRequest;
    if (pullLink !== undefined && !(isPullRequestLink(pullLink) && g.status === "paused")) delete g.waitsOnPullRequest;
    // What the wait names to end on is kept only beside a kept link.
    const outcomes = (g as { waitsOnOutcomes?: unknown }).waitsOnOutcomes;
    if (outcomes !== undefined && !(g.waitsOnPullRequest !== undefined && isPullRequestWaitOutcomes(outcomes))) delete g.waitsOnOutcomes;
    // The record link takes the same rule, in its own forms, and is dropped
    // beside another link, so an entry waits on one thing.
    const recordLink = (g as { waitsOnRecord?: unknown }).waitsOnRecord;
    if (recordLink !== undefined && !(isRecordWaitLink(recordLink) && g.status === "paused" && g.waitsOnAsk === undefined && g.waitsOnPullRequest === undefined)) delete g.waitsOnRecord;
    if (g.parentId === null || g.status !== "paused" || g.pausedByOperatorLine === true || g.waitsOnAsk !== undefined || g.waitsOnRecord !== undefined || typeof g.blockedReason !== "string") continue;
    const link = askLinkOf(state, g.blockedReason);
    if (link !== null) g.waitsOnAsk = link;
  }

  // The seeded root's four fields, each kept only in the shape the seed
  // writes: doneWhen an array of strings, turnBudget a positive integer,
  // turnsSpent and turnsTotal each a whole number. The claim beside them is
  // kept in its form on an open root whose statements stand. A value of another shape
  // is dropped rather than defaulted, so a root never gains a budget or a
  // total that counts from a value the seed did not write.
  for (const g of state.goals) {
    const raw = g as { doneWhen?: unknown; turnBudget?: unknown; turnsSpent?: unknown; turnsTotal?: unknown };
    if (raw.doneWhen !== undefined && !(Array.isArray(raw.doneWhen) && raw.doneWhen.every((s) => typeof s === "string"))) delete g.doneWhen;
    if (g.doneClaim !== undefined && !(g.parentId === null && g.status !== "complete" && g.status !== "abandoned" && (g.doneWhen?.length ?? 0) > 0 && isDoneClaim(g.doneClaim))) delete g.doneClaim;
    if (raw.turnBudget !== undefined && !(Number.isInteger(raw.turnBudget) && (raw.turnBudget as number) > 0)) delete g.turnBudget;
    if (raw.turnsSpent !== undefined && !(Number.isInteger(raw.turnsSpent) && (raw.turnsSpent as number) >= 0)) delete g.turnsSpent;
    if (raw.turnsTotal !== undefined && !(Number.isInteger(raw.turnsTotal) && (raw.turnsTotal as number) >= 0)) delete g.turnsTotal;
  }

  // The root's free turn lists, optional inside version 11: a store with
  // neither loads with no free turn owed. Each list keeps only the items in
  // the shape earnFreeTurn and takeFreeTurn write, and a list left empty, or
  // one that is no array, goes.
  for (const g of state.goals) {
    const raw = g as { freeTurnsOwed?: unknown; freeTurnsTaken?: unknown };
    const isThing = (x: unknown): x is string => typeof x === "string" && x !== "";
    if (raw.freeTurnsOwed !== undefined) {
      const kept = Array.isArray(raw.freeTurnsOwed)
        ? raw.freeTurnsOwed.filter((o): o is FreeTurnOwed => typeof o === "object" && o !== null && isThing((o as FreeTurnOwed).entry) && isThing((o as FreeTurnOwed).thing))
        : [];
      if (kept.length > 0) g.freeTurnsOwed = kept;
      else delete g.freeTurnsOwed;
    }
    if (raw.freeTurnsTaken !== undefined) {
      const kept = Array.isArray(raw.freeTurnsTaken)
        ? raw.freeTurnsTaken.filter((t): t is FreeTurnTaken => typeof t === "object" && t !== null && isThing((t as FreeTurnTaken).thing) && Number.isFinite((t as FreeTurnTaken).at))
        : [];
      if (kept.length > 0) g.freeTurnsTaken = kept;
      else delete g.freeTurnsTaken;
    }
  }

  // The load-time backstop for the task reap; persist runs the same reap on
  // every store write.
  reapCompletedGoalTasks(state);

  // The load-time backstop for the record reap; persist runs the same reap on
  // every store write. It runs before the one-open repair below so that a
  // record whose clock the plugin cannot read is already closed, and so never
  // competes for the open slot against a record whose clock it can. Ordering
  // it the other way lets an unreadable clock decide the repair, and the
  // repair's own answer is then the one record the timeout can never reach.
  const now = Date.now();
  reapTurnRecords(state, now);

  // The record layer holds at most one open record, so openTurnRecord has one
  // answer at every read. A store carrying two, which a crash between an open
  // and the write that superseded the previous one leaves behind, keeps the
  // newest by openedAt and supersedes the rest, since the newest is the
  // intention the persona is working on. Every record still open here has a
  // readable clock, the reap above having closed the rest, so the comparison
  // is between two real times.
  const openRecords = state.turnRecords.filter((r) => r.status === "open");
  if (openRecords.length > 1) {
    const newest = openRecords.reduce((a, b) => (turnRecordOrder(b) >= turnRecordOrder(a) ? b : a));
    state.turnRecords = state.turnRecords.map((r) => (
      r.status === "open" && r !== newest ? { ...r, status: "superseded" as const, closedAt: now } : r
    ));
    // The repair closes records, so the cap can be over again where a store
    // carried several open ones. This second pass expires nothing new and
    // drops what the cap now covers.
    reapTurnRecords(state, now);
  }
}

// Drops every task whose goal is closed: complete or abandoned, a closed set of
// two, or absent from the tree. A task under a pending, active, paused or
// blocked goal is kept. Only state.tasks changes. Called by persist before each
// store write, so a goal completed mid-session loses its tasks at that write,
// and by enforceInvariants on every load.
export function reapCompletedGoalTasks(state: AgentState): void {
  const open = new Set(
    state.goals.filter((g) => g.status !== "complete" && g.status !== "abandoned").map((g) => g.id),
  );
  state.tasks = state.tasks.filter((t) => open.has(t.goalId));
}

// The one open record, or null where none is open. The record layer holds at
// most one, which enforceInvariants repairs on every load, so the first open
// record is the only one.
export function openTurnRecord(state: AgentState): TurnRecord | null {
  return state.turnRecords.find((r) => r.status === "open") ?? null;
}

// Where a record sorts by age. A record whose openedAt is not a finite number
// sorts as the oldest there is, since a clock the plugin cannot read is no
// evidence of recency: the reap expires such a record and the cap drops it
// first.
function turnRecordOrder(record: TurnRecord): number {
  return Number.isFinite(record.openedAt) ? record.openedAt : 0;
}

// Expires the stale open record and caps the closed ones. An open record is
// stale on any of three readings of its openedAt, which share one reason: none
// of them yields an age the timeout can act on. It is not a finite number. It
// is ahead of `now`, which yields a negative age, so no timeout ever passes and
// the record would stand open for good. Or its age has reached
// TURN_RECORD_TIMEOUT_MS, the boundary sitting on the expiring side, so a
// record exactly a day old expires. A stale record becomes "expired" with its
// closedAt at `now`, so a long-dead intention stops reading as live. Expiry
// never deletes a record; the cap is what deletes, and
// it drops only records that are not open, oldest-opened first, so an open
// record stands however many closed ones sit beside it. Only state.turnRecords
// changes. Called by persist before each store write, so a record that timed
// out mid-session expires at that write, and by enforceInvariants on every load.
export function reapTurnRecords(state: AgentState, now: number): void {
  const aged = state.turnRecords.map((record) => {
    if (record.status !== "open") return record;
    const stale = !Number.isFinite(record.openedAt)
      || record.openedAt > now
      || now - record.openedAt >= TURN_RECORD_TIMEOUT_MS;
    return stale ? { ...record, status: "expired" as const, closedAt: now } : record;
  });
  const closed = aged.filter((r) => r.status !== "open");
  if (closed.length <= TURN_RECORDS_MAX) {
    state.turnRecords = aged;
    return;
  }
  const dropped = new Set(
    [...closed].sort((a, b) => turnRecordOrder(a) - turnRecordOrder(b))
      .slice(0, closed.length - TURN_RECORDS_MAX),
  );
  state.turnRecords = aged.filter((r) => !dropped.has(r));
}

// --- Pure helpers for goal-tree operations (R3) ---
// These are called from four sites: worker goal_done, scorer complete,
// controller complete, and the round-budget block. No duplicate logic.

// Mark a leaf complete, walk up completing plan-parents whose children are all
// complete. A plan with any blocked child becomes blocked (H3).
// The root is never touched here (H3): the controller tick completes it,
// through isRootFinished or the planner, and goal_done with the root's own id
// completes a finished root on the operator's or the coordinator's word.
//
// openPlans names the plan parents the caller found held before this call,
// each with why, as one phrase: `reads Status: <value>` where the document's
// first Status: line holds a value other than Complete, or the plan's pass
// hold, `needs a pass from check '<check>'`. The walk leaves such a parent
// open, at the status it holds, logs one plan_parent_left_open decision
// naming it and that phrase, and goes no higher. A parent absent from the map
// completes as above, so a plan with no document, or one whose document did
// not read or has no Status: line and no hold, keeps this rule. The map only
// ever holds a parent back: a blocked child blocks its parent whatever the
// map says.
export function completeLeaf(state: AgentState, id: string, note: string, openPlans?: ReadonlyMap<string, string>): void {
  const node = state.goals.find((g) => g.id === id);
  if (!node) return;

  node.status = "complete";
  node.updatedAt = Date.now();
  if (note) node.notes.push(note);

  // Walk up: plan-parents only. A plan completes when all children are
  // complete or abandoned. A plan with any blocked child becomes blocked.
  let current = node;
  while (current.parentId) {
    const parent = state.goals.find((g) => g.id === current.parentId);
    if (!parent) break;
    // H3: Root completion belongs to the controller tick, not the cascade.
    if (parent.kind === "root") break;
    const children = state.goals.filter((g) => g.parentId === parent.id);
    const hasBlocked = children.some((c) => c.status === "blocked");
    const allDone = children.every(
      (c) =>
        c.status === "complete" ||
        c.status === "abandoned" ||
        c.status === "blocked"
    );
    if (hasBlocked && parent.status !== "complete") {
      if (parent.status !== "blocked") parent.blockedAt = Date.now();
      parent.status = "blocked";
      parent.blockedReason = "Child task blocked";
      parent.updatedAt = Date.now();
    } else if (allDone && parent.status !== "complete" && openPlans?.has(parent.id)) {
      state.decisions.push({
        timestamp: Date.now(),
        loop: "goal",
        action: "plan_parent_left_open",
        detail: `${parent.id}: ${headPoints(parent.planPath ?? "", 150)} ${openPlans.get(parent.id)}`,
      });
      break;
    } else if (allDone && parent.status !== "complete") {
      parent.status = "complete";
      parent.updatedAt = Date.now();
    } else {
      break;
    }
    current = parent;
  }

  // H3: Root completion belongs to the controller tick, not the cascade.
  // completeLeaf never touches the root.

  clearSettledAwaiting(state);
}

// The fixed reasons a plan or a root completes unverified: no check is tied to it, the
// check tied to it had not released it, its repository is not one this machine
// lists, the running manager cannot examine a plan, or the pass hold's read
// was skipped.
export const PLAN_VERDICT_REASONS = ["no exam", "check not passed", "repository not listed", "manager cannot examine", "manager down", "the record could not be read"] as const;
export type PlanVerdictReason = (typeof PLAN_VERDICT_REASONS)[number];
// What the reason of an exam ruled inconclusive opens with, before the
// detail of the record's line, and the bound on the whole.
export const INCONCLUSIVE_REASON = "inconclusive: ";
export const PLAN_VERDICT_REASON_MAX = 80;

function isPlanVerdictReason(x: unknown): x is string {
  if (typeof x !== "string") return false;
  return (PLAN_VERDICT_REASONS as readonly string[]).includes(x)
    || (x.startsWith(INCONCLUSIVE_REASON) && headPoints(x, PLAN_VERDICT_REASON_MAX) === x && bracketSafeText(oneLine(x)) === x);
}

// The mark a completed plan or root carries.
export type VerdictMark = { verdict: "pass" } | { verdict: "unverified"; verdictReason: string };

// What the mark of a completed plan or root adds to a line that names the entry:
// ` | verified`, or ` | unverified: ` and the reason. The empty string for an
// entry that carries no mark.
export function planVerdictSuffix(g: Pick<GoalNode, "verdict" | "verdictReason">): string {
  if (g.verdict === undefined) return "";
  return g.verdict === "pass" ? " | verified" : ` | unverified${g.verdictReason === undefined ? "" : `: ${g.verdictReason}`}`;
}

// What a close adds to the end of its decision: the mark of the entry closed,
// the first of `closedIds`, and then the id and the mark of each plan the walk
// up completed with it. The empty string where none carries a mark.
export function closedPlanVerdicts(state: Pick<AgentState, "goals">, closedIds: readonly string[]): string {
  return closedIds.map((id, i) => {
    const goal = state.goals.find((g) => g.id === id);
    const mark = goal === undefined ? "" : planVerdictSuffix(goal);
    return mark === "" || i === 0 ? mark : `; ${id}${mark}`;
  }).join("");
}

// A settled child is one the walk up and the fold both read as finished.
const isSettled = (g: GoalNode): boolean => g.status === "complete" || g.status === "abandoned";

// The plans a fold takes now, each with the nodes that leave the tree with it.
// A plan folds when it is a plan node below the root, its status is complete,
// it has at least one child, and every child is complete or abandoned. A
// blocked child, or any other status, holds the fold, so a plan blocked over
// its child never folds. The nodes are the plan's whole subtree below it,
// children first and then their descendants level by level, so nothing left
// in the tree names a parent that left it; `direct` counts the children
// alone. A foldable plan inside another foldable plan's subtree is not a fold
// of its own: only the outermost foldable plan folds, and its nodes already
// carry the inner plan and the inner plan's subtree, so no node is listed
// twice and no count lands on a plan the outer fold removes. A goals entry
// that is not an object is passed over. Pure: it reads the tree and changes
// nothing, so the caller can copy the nodes out before any of them is
// removed.
export function foldablePlans(state: AgentState): Array<{ plan: GoalNode; nodes: GoalNode[]; direct: number }> {
  const goals = state.goals.filter((g) => !!g && typeof g === "object");
  const folds: Array<{ plan: GoalNode; nodes: GoalNode[]; direct: number }> = [];
  for (const plan of goals) {
    if (plan.kind !== "plan" || plan.parentId === null || plan.status !== "complete") continue;
    const children = goals.filter((g) => g.parentId === plan.id);
    if (children.length === 0 || !children.every(isSettled)) continue;
    const nodes = [...children];
    const joined = new Set<GoalNode>(nodes);
    // A node joins once and the plan never joins, so a parentId cycle, which
    // the tree's shape rules do not permit but nothing here re-checks, ends
    // the walk rather than spinning it.
    for (let i = 0; i < nodes.length; i++) {
      for (const g of goals) {
        if (g.parentId === nodes[i].id && g !== plan && !joined.has(g)) {
          joined.add(g);
          nodes.push(g);
        }
      }
    }
    folds.push({ plan, nodes, direct: children.length });
  }
  const inner = new Set<GoalNode>(folds.flatMap((fold) => fold.nodes));
  return folds.filter((fold) => !inner.has(fold.plan));
}

// Applies one fold foldablePlans named: its nodes leave state.goals and the
// plan's foldedChildren grows by its direct count. The caller runs this only
// once the nodes are copied to the goal history, so a fold whose copy
// failed removes nothing.
export function applyFold(state: AgentState, fold: { plan: GoalNode; nodes: GoalNode[]; direct: number }): void {
  const leaving = new Set(fold.nodes);
  state.goals = state.goals.filter((g) => !leaving.has(g));
  fold.plan.foldedChildren = (fold.plan.foldedChildren ?? 0) + fold.direct;
}

// The most settled entries directly under the root that a roll leaves in the
// tree, newest first, and the most entries one roll pass takes out of it.
export const ROOT_SETTLED_KEEP = 100;
export const ROOT_ROLL_MAX_PER_PASS = 200;

// The settled entries directly under the root that a roll takes now, oldest
// first by updatedAt and then by id, at most ROOT_ROLL_MAX_PER_PASS. An entry
// rolls where it is complete or abandoned, no entry in goals names it as its
// parent, and none of the five keep clauses holds it. An entry stays where it
// is among the newest ROOT_SETTLED_KEEP settled root entries; where it is
// planner-made (source "controller") of round planningRounds - 1 or - 2,
// which the planner's previous-round check reads; where it is the newest
// complete root entry, which isRootFinished needs; where it is the newest
// settled root entry whose source is not "controller", a missing source
// included, which isPlannersRoot reads the root as its seat's from; or where
// an open ask names it as its node, since the kit event for that ask's close
// finds its plan through the entry. The third and fourth clauses are why a roll
// changes neither reading, on this build or an older one that loads the
// rolled store. Returns none where the tree has no root. Pure, as
// foldablePlans is: the caller copies the entries out before any is removed.
export function rollableRootEntries(state: AgentState): GoalNode[] {
  const goals = state.goals.filter((g) => !!g && typeof g === "object");
  const root = goals.find((g) => g.parentId === null);
  if (!root) return [];
  const settled = goals
    .filter((g) => g.parentId === root.id && isSettled(g))
    .sort((a, b) => a.updatedAt - b.updatedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const kept = new Set<GoalNode>(settled.slice(-ROOT_SETTLED_KEEP));
  const rounds = root.planningRounds || 0;
  for (const g of settled) {
    if (g.source === "controller" && (g.planningRound === rounds - 1 || g.planningRound === rounds - 2)) kept.add(g);
  }
  const newestComplete = settled.findLast((g) => g.status === "complete");
  if (newestComplete) kept.add(newestComplete);
  const newestHandAdded = settled.findLast((g) => g.source !== "controller");
  if (newestHandAdded) kept.add(newestHandAdded);
  const asked = new Set(state.asks.filter((entry) => entry.status === "open").map((entry) => entry.nodeId));
  const parents = new Set(goals.map((g) => g.parentId));
  return headItems(settled.filter((g) => !kept.has(g) && !asked.has(g.id) && !parents.has(g.id)), ROOT_ROLL_MAX_PER_PASS);
}

// Applies one roll rollableRootEntries named: each named entry the keep set
// still lets roll leaves state.goals and adds one to the root's
// rolledComplete or rolledAbandoned by its status. A named entry no longer in
// the tree, reopened, given a child, named by an open ask or otherwise kept
// since it was named is neither removed nor counted, since a caller awaits
// the history copy between naming and applying. Nothing else changes, the
// root's updatedAt, the asks and the decisions included. The caller runs this
// only once the entries are copied to the goal history, so a roll whose copy
// failed removes nothing.
export function applyRootRoll(state: AgentState, entries: GoalNode[]): void {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return;
  const named = new Set(entries);
  const leaving = rollableRootEntries(state).filter((g) => named.has(g));
  const gone = new Set(leaving);
  state.goals = state.goals.filter((g) => !gone.has(g));
  const complete = leaving.filter((g) => g.status === "complete").length;
  const abandoned = leaving.filter((g) => g.status === "abandoned").length;
  if (complete > 0) root.rolledComplete = (root.rolledComplete ?? 0) + complete;
  if (abandoned > 0) root.rolledAbandoned = (root.rolledAbandoned ?? 0) + abandoned;
}

// The blockedReason a plan queued at the plan-and-ask autonomy level carries
// while it waits for the operator's yes.
export const AWAITING_YES_REASON = "Awaiting the operator's yes";

// The entry awaiting the operator's yes at `node` or above it, or undefined
// where neither the node nor any ancestor carries awaitingYes. Every gate on
// such an entry reads this one walk, so a node under the entry is held as the
// entry is. The walk is bounded by the node count, so a parentId cycle ends
// it rather than spinning.
export function awaitingEntryAtOrAbove(state: AgentState, node: GoalNode): GoalNode | undefined {
  let current: GoalNode | undefined = node;
  let steps = state.goals.length;
  while (current) {
    if (current.awaitingYes) return current;
    if (current.parentId === null || steps-- <= 0) return undefined;
    const parentId: string = current.parentId;
    current = state.goals.find((g) => g.id === parentId);
  }
  return undefined;
}

// A complete node no longer waits for the operator's yes, so its flag goes,
// and its reason too where the reason is the awaiting one. completeLeaf runs
// this after every completion, whichever verb or path completed the node.
export function clearSettledAwaiting(state: AgentState): void {
  for (const g of state.goals) {
    if (g.status !== "complete" || !g.awaitingYes) continue;
    g.awaitingYes = undefined;
    if (g.blockedReason === AWAITING_YES_REASON) g.blockedReason = undefined;
  }
}

// The blocked reason a spent turn budget writes on the root. While the root
// carries it no leaf starts, whatever its own status and however its ask
// stands, since the root's own status is otherwise exempt from the
// activation rule below and a lapsed ask hold would let work run unbudgeted.
// goal_resume on the root is the one release: while the root carries it,
// goal_resume refuses every other entry, the call naming none included.
export const TURN_BUDGET_REASON = "Turn budget reached";

export function rootBudgetBlocked(state: AgentState): boolean {
  return state.goals.some((g) => g.parentId === null && g.status === "blocked" && g.blockedReason === TURN_BUDGET_REASON);
}

// Whether any child of the node is still open: pending, active, paused or
// blocked, the four statuses openGoals calls open. A complete or abandoned
// child is settled and counts for nothing here, so a node whose children are
// all settled has no open child. The leaf tests in isActivationEligible,
// activateNext and enforceInvariants read this one predicate, so the walk
// and the load agree on what a leaf is.
export function hasOpenChild(state: Pick<AgentState, "goals">, id: string): boolean {
  return state.goals.some(
    (g) =>
      g.parentId === id &&
      (g.status === "pending" || g.status === "active" || g.status === "paused" || g.status === "blocked")
  );
}

// Section 10 fix round: whether a single node is eligible to become the
// active leaf. A node is eligible when its own status is "pending", it has
// no open child (the leaf invariant: a node is a leaf while it has no open
// child, so a complete or abandoned child leaves its parent startable), and
// every ancestor between it and the root also has status "pending" - the
// root itself is exempt, since activateNext's own DFS starts there without
// testing its status. This is activateNext's own DFS rule, extracted so a
// second caller (goal_add) reads the same rule rather than reimplementing it
// by hand.
export function isActivationEligible(state: AgentState, node: GoalNode): boolean {
  if (node.status !== "pending") return false;
  if (rootBudgetBlocked(state)) return false;
  if (hasOpenChild(state, node.id)) return false;
  // The walk is bounded by the node count. A parentId cycle, which the
  // tree's shape rules do not permit but nothing here re-checks, exhausts the
  // bound and reads as not eligible rather than spinning.
  let current = node;
  let steps = state.goals.length;
  while (current.parentId) {
    if (steps-- <= 0) return false;
    const parent = state.goals.find((g) => g.id === current.parentId);
    if (!parent) break;
    if (parent.parentId === null) break; // parent is the root, exempt from the status test
    if (parent.status !== "pending") return false;
    current = parent;
  }
  return true;
}

// Section 1 (plan-health-from-the-record): the plan document a node is
// judged against. A node's plan is its own planPath, or else the planPath
// of its nearest ancestor that has one - so a task a worker adds under a
// plan node is judged against that plan's document too. Returns undefined
// for a task entry, one with no such ancestor. The walk is bounded by the
// node count, the same guard isActivationEligible uses, since a parentId
// cycle the tree's shape rules do not permit would otherwise spin here too.
export function resolvePlanPath(state: AgentState, node: GoalNode): string | undefined {
  return planHolderOf(state, node)?.planPath;
}

// The entry that holds the planPath a node is judged against: the node
// itself, or else its nearest ancestor with one. This is the entry a plan
// document's completion completes, which for a task under a plan node is
// its parent. Returns undefined for a task entry. resolvePlanPath is this
// walk's path; the two never diverge because one derives from the other.
export function planHolderOf(state: Pick<AgentState, "goals">, node: GoalNode): GoalNode | undefined {
  if (node.planPath) return node;
  let current: GoalNode | undefined = node;
  let steps = state.goals.length;
  while (current && current.parentId) {
    if (steps-- <= 0) return undefined;
    const parent: GoalNode | undefined = state.goals.find((g) => g.id === current!.parentId);
    if (!parent) return undefined;
    if (parent.planPath) return parent;
    current = parent;
  }
  return undefined;
}

// Plan item 3 (reprioritize): sortKey overrides createdAt for activation
// order when set; absent sortKey falls back to createdAt, so an untouched
// node's order is unaffected. The controller's walk and the open-entry list
// both order by this one key.
const orderKey = (g: GoalNode): number => g.sortKey ?? g.createdAt;

// The leaf the controller activates when it walks from the root: depth-first,
// each level filtered on "pending" and ordered by orderKey, returning the
// first leaf isActivationEligible accepts. A pending leaf under a paused,
// blocked or complete parent is never reached. Pure: it reads the tree and
// changes nothing. activateNext calls this for its walk, so the controller
// and hasStartableWork share one walk and cannot disagree.
export function nextStartableLeaf(state: AgentState): GoalNode | null {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return null;
  const dfs = (parentId: string): GoalNode | null => {
    const candidates = state.goals
      .filter((g) => g.parentId === parentId && g.status === "pending")
      .sort((a, b) => orderKey(a) - orderKey(b));
    for (const c of candidates) {
      // Every candidate here already descends through an all-pending
      // ancestor chain (the level-by-level status filter above), so the
      // eligibility predicate's ancestor test is trivially satisfied and
      // this reduces to the leaf check - reusing it rather than repeating
      // "no open child" inline.
      if (isActivationEligible(state, c)) return c;
      // Has an open child: descend.
      const child = dfs(c.id);
      if (child) return child;
    }
    return null;
  };
  return dfs(root.id);
}

// Every non-root entry still open (pending, active, paused or blocked), in
// one flat orderKey sort across the whole tree rather than the controller's
// level-by-level walk. This is the list the [GOAL QUEUE] block prints.
export function openGoals(state: AgentState): GoalNode[] {
  return state.goals
    .filter(
      (g) =>
        g.parentId !== null &&
        (g.status === "pending" || g.status === "active" || g.status === "paused" || g.status === "blocked")
    )
    .sort((a, b) => orderKey(a) - orderKey(b));
}

// Whether the tree holds work the controller will run on its own: an active
// node, or a leaf its walk from the root would activate. False means every
// open entry is paused, blocked or out of the walk's reach, which is the idle tree.
export function hasStartableWork(state: AgentState): boolean {
  if (state.goals.some((g) => g.status === "active")) return true;
  return nextStartableLeaf(state) !== null;
}

// M6: Activate the next pending leaf (a node with no open child).
// Prefers the completed node's siblings, then nextStartableLeaf's walk from
// the root. Only activates nodes that have no open child (leaf invariant).
export function activateNext(state: AgentState, completedId?: string): string | null {
  if (rootBudgetBlocked(state)) return null;

  const activate = (g: GoalNode): string => {
    g.status = "active";
    g.updatedAt = Date.now();
    state.activeGoalId = g.id;
    return g.id;
  };

  // 1. Pending leaf siblings of the just-completed node (same parent).
  if (completedId) {
    const completed = state.goals.find((g) => g.id === completedId);
    if (completed && completed.parentId) {
      const siblings = state.goals
        .filter(
          (g) =>
            g.parentId === completed.parentId &&
            g.status === "pending" &&
            !hasOpenChild(state, g.id) &&
            // A node under an entry awaiting the operator's yes starts only
            // once that entry is resumed.
            awaitingEntryAtOrAbove(state, g) === undefined
        )
        .sort((a, b) => orderKey(a) - orderKey(b));
      if (siblings.length > 0) {
        return activate(siblings[0]);
      }
    }
  }

  // 2. The walk from the root: first pending leaf in orderKey order.
  const leaf = nextStartableLeaf(state);
  if (leaf) return activate(leaf);

  // Nothing to activate.
  state.activeGoalId = null;
  return null;
}

// The one pause body: the node goes paused under the reason, and the active
// slot empties where it named the node. goal_edit's pause and the operator's
// [PAUSE] line run through here; the awaiting-yes add and the turn budget's
// block write their paused entries themselves. Each caller records its own
// decision, since the detail names the caller. Every pause clears the
// operator line's flag, so a node a tool paused is never one a [RESUME]
// line lifts; the line sets the flag again after its own pause. Every pause
// stamps pausedAt and records its releaser, the party whose act lets the
// node move again, so no caller pauses without naming one. Every pause sets
// waitsOnAsk to the ask id given, or deletes it where none is given, so a
// node paused again for another reason never carries an old link; the
// operator's line gives none. waitsOnPullRequest and waitsOnRecord take the
// same rule from the pull request link and the record link given, which the
// caller has held to their forms, and so does waitsOnOutcomes, which the
// caller gives only beside a pull request link.
export function pauseGoalNode(state: AgentState, node: GoalNode, reason: string, now: number, releasedBy: string, waitsOnAsk: string | null, waitsOnPullRequest: string | null, waitsOnRecord: RecordWaitLink | null, waitsOnOutcomes: PullRequestWaitOutcomes | null): void {
  node.status = "paused";
  node.blockedReason = reason;
  node.pausedAt = now;
  node.releasedBy = releasedBy;
  node.updatedAt = now;
  delete node.pausedByOperatorLine;
  if (waitsOnAsk === null) delete node.waitsOnAsk;
  else node.waitsOnAsk = waitsOnAsk;
  if (waitsOnPullRequest === null) delete node.waitsOnPullRequest;
  else node.waitsOnPullRequest = waitsOnPullRequest;
  if (waitsOnRecord === null) delete node.waitsOnRecord;
  else node.waitsOnRecord = waitsOnRecord;
  if (waitsOnOutcomes === null) delete node.waitsOnOutcomes;
  else node.waitsOnOutcomes = waitsOnOutcomes;
  if (state.activeGoalId === node.id) state.activeGoalId = null;
}

// The one return of a paused node to pending where it stands, shared by
// goal_edit's repend and the ask release so the two cannot drift. The node
// keeps its sortKey, plan document, branch, pull request, pausedAt,
// releasedBy and waitsOnAsk, starts nothing, and no other node and no
// activeGoalId changes, so the controller's walk starts it in queue order.
// The reason, the operator line's flag and the node's own awaiting flag go.
// A blocked lead goes too, as goal_resume lifts it, since once the walk
// starts the entry the lead would hold the idle branch with no nudge; a
// waiting lead keeps its own hold window and stays. `decide` builds the
// caller's decision from the paused reason and whether a lead was lifted,
// and a lifted lead adds one lead_cleared decision after it naming
// `leadClearedBy`. Returns the decisions pushed, in order.
export function returnPausedToPending(
  state: AgentState,
  node: GoalNode,
  now: number,
  decide: (pausedReason: string, leadLifted: boolean) => { action: string; detail: string },
  leadClearedBy: string,
): AgentState["decisions"][number][] {
  const pausedReason = node.blockedReason || "unknown";
  const liftedLead = node.lead && node.lead.state === "blocked" ? node.lead : null;
  node.status = "pending";
  node.blockedReason = undefined;
  node.awaitingYes = undefined;
  delete node.pausedByOperatorLine;
  if (liftedLead) node.lead = null;
  node.updatedAt = now;
  const pushed: AgentState["decisions"][number][] = [{ timestamp: now, loop: "goal", ...decide(pausedReason, liftedLead !== null) }];
  if (liftedLead) {
    pushed.push({ timestamp: now, loop: "goal", action: "lead_cleared", detail: `${node.id}: blocked lead cleared by ${leadClearedBy}` });
  }
  state.decisions.push(...pushed);
  return pushed;
}

// The hold that keeps a node tied to an answered ask paused: the operator's
// [PAUSE] line, or the operator's yes the node itself awaits. Each is his own
// hold, and his own act ends it.
export type AskReleaseHold = "pausedByOperatorLine" | "awaitingYes";

// Whether an answered close may release the nodes tied to its ask: true from
// the owner's ask_close and from an answer record on the coordinator's
// ground, or the ground the release is withheld for, which the decision each
// tied node logs names.
export type AskReleaseAuthority = true | { withheldGround: string };

// One paused node an answered close met: "pending" where it returned to
// pending, "held" with the hold that kept it paused, and "withheld" where the
// close came on a ground that releases nothing, which its decision names.
// `undo` puts the node and the decision log back as they stood before the
// release, for a caller whose save is refused.
export interface AskRelease {
  node: GoalNode;
  outcome: "pending" | "held" | "withheld";
  hold: AskReleaseHold | null;
  undo: () => void;
}

// The nodes tied to `askId`: each node below the root whose status is paused
// and whose waitsOnAsk is that id, in the tree's order. The release and
// ask_close's released list both read this one rule.
export function askWaitersOf(state: AgentState, askId: string): GoalNode[] {
  return state.goals.filter((node) => node.parentId !== null && node.status === "paused" && node.waitsOnAsk === askId);
}

// The release closeAsk runs after it closes `askId` as answered. Each node
// below the root whose status is paused and whose waitsOnAsk is `askId` is
// met once. A node under neither hold returns to pending through
// returnPausedToPending, the same change repend makes, and keeps its link,
// which the release line reads. A node carrying pausedByOperatorLine, or its
// own awaitingYes, stays paused with its reason and link. Where
// `withheldGround` names a ground, the close releases nothing: every tied
// node stays paused with its reason and link, whatever its holds. Each node
// met logs one ask_release decision naming the node, the ask and its
// outcome, the ground where the release was withheld. The
// release reads no turn's standing, and a pending node under a root the turn
// budget blocks, or under an ancestor that is not pending, is out of the
// walk's reach as any pending node is.
export function releaseAskWaiters(state: AgentState, askId: string, now: number, withheldGround: string | null): AskRelease[] {
  const met: AskRelease[] = [];
  const dropAll = (pushed: AgentState["decisions"][number][]): void => {
    for (const decision of pushed) {
      const at = state.decisions.indexOf(decision);
      if (at !== -1) state.decisions.splice(at, 1);
    }
  };
  for (const node of askWaitersOf(state, askId)) {
    if (withheldGround !== null) {
      const decision: AgentState["decisions"][number] = {
        timestamp: now,
        loop: "goal",
        action: "ask_release",
        detail: `${node.id}: kept paused at ask ${askId}'s answered close on ground ${withheldGround}; only the owner's ask_close and an answer on the coordinator's ground release`,
      };
      state.decisions.push(decision);
      met.push({ node, outcome: "withheld", hold: null, undo: () => dropAll([decision]) });
      continue;
    }
    const hold: AskReleaseHold | null = node.pausedByOperatorLine === true ? "pausedByOperatorLine" : node.awaitingYes ? "awaitingYes" : null;
    if (hold !== null) {
      const decision: AgentState["decisions"][number] = {
        timestamp: now,
        loop: "goal",
        action: "ask_release",
        detail: `${node.id}: kept paused at ask ${askId}'s answered close, held by ${hold === "pausedByOperatorLine" ? "the operator's [PAUSE] line" : "the operator's yes it awaits"}`,
      };
      state.decisions.push(decision);
      met.push({ node, outcome: "held", hold, undo: () => dropAll([decision]) });
      continue;
    }
    const prior = { status: node.status, blockedReason: node.blockedReason, awaitingYes: node.awaitingYes, lead: node.lead, updatedAt: node.updatedAt };
    const pushed = returnPausedToPending(state, node, now, (pausedReason, leadLifted) => ({
      action: "ask_release",
      detail: `${node.id}: returned to pending by ask ${askId}'s answered close (paused: ${pausedReason}${leadLifted ? "; blocked lead cleared" : ""})`,
    }), `ask ${askId}'s answered close`);
    met.push({
      node,
      outcome: "pending",
      hold: null,
      undo: () => {
        Object.assign(node, prior);
        dropAll(pushed);
      },
    });
  }
  return met;
}

// The three states the host's read of a pull request gives the release step.
export type PullRequestState = "MERGED" | "CLOSED" | "OPEN";

// The word a pull request release names for what it found: MERGED or CLOSED
// as the host read the pull request, READY where the record holds a ready
// line, or "24 hours" where the fallback released the node with no read.
export type PullRequestReleaseWord = "MERGED" | "CLOSED" | "READY" | "24 hours";

// One node a pull request release returned to pending. `undo` puts back
// every field of the node the release wrote, deleting each the node did not
// hold, and takes the release's decisions out of the log, for a caller whose
// save does not land, as an AskRelease's undo does.
export interface PullRequestRelease {
  node: GoalNode;
  undo: () => void;
}

// Whether a node is paused on a pull request or on the verdict record.
export function waitsOnLink(node: GoalNode): boolean {
  return node.status === "paused" && (node.waitsOnPullRequest !== undefined || node.waitsOnRecord !== undefined);
}

// The nodes waiting on a pull request or on the verdict record: each node
// below the root whose status is paused and that holds waitsOnPullRequest or
// waitsOnRecord, oldest pausedAt first, and a node with no stamp last. The
// idle tick's release step and the operator's lines read this one rule.
export function linkWaitersOf(state: AgentState): GoalNode[] {
  const stamp = (node: GoalNode): number => node.pausedAt ?? Number.POSITIVE_INFINITY;
  return state.goals
    .filter((node) => node.parentId !== null && waitsOnLink(node))
    .sort((a, b) => stamp(a) - stamp(b) || 0);
}

// The time from the end of the turn that took a waited thing's free turn
// during which a release of the same thing earns none, so an entry paused
// again and again on a pull request already merged cannot run free.
export const FREE_TURN_GAP_MS = 12 * 60 * 60 * 1000;

// A release from a wait earns the root one free turn, owed to the next
// counted turn, which takeFreeTurn spends. It earns none where the root has
// no turn budget, is complete or abandoned, or the budget blocks it, where
// the same thing already has a free turn owed, or where that thing's last
// free turn was taken less than FREE_TURN_GAP_MS ago. Returns the undo for a
// caller whose save does not land, or null where nothing was earned.
function earnFreeTurn(state: AgentState, node: GoalNode, thing: string, now: number): (() => void) | null {
  const root = state.goals.find((g) => g.parentId === null);
  if (root === undefined || typeof root.turnBudget !== "number" || root.status === "complete" || root.status === "abandoned" || rootBudgetBlocked(state)) return null;
  if ((root.freeTurnsOwed ?? []).some((o) => o.thing === thing)) return null;
  const last = (root.freeTurnsTaken ?? []).find((t) => t.thing === thing);
  if (last !== undefined && now - last.at < FREE_TURN_GAP_MS) return null;
  const owed: FreeTurnOwed = { entry: node.id, thing };
  root.freeTurnsOwed = [...(root.freeTurnsOwed ?? []), owed];
  return () => {
    const kept = (root.freeTurnsOwed ?? []).filter((o) => o !== owed);
    if (kept.length > 0) root.freeTurnsOwed = kept;
    else delete root.freeTurnsOwed;
  };
}

// Spends the oldest free turn owed on the root that is one of `eligible`,
// the free turns owed when the completing turn ended, so a release landing
// while that turn's end is still being handled is left for the next turn.
// It stamps the thing's taken time at `endedAt`, the end of the turn, and
// drops every taken time older than FREE_TURN_GAP_MS, which binds nothing.
// Returns the free turn spent, or null where none was eligible. The caller
// counts the turn in turnsTotal and nothing in turnsSpent.
export function takeFreeTurn(root: GoalNode, eligible: readonly FreeTurnOwed[], endedAt: number): FreeTurnOwed | null {
  const owed = root.freeTurnsOwed ?? [];
  const taken = owed.find((o) => eligible.includes(o));
  if (taken === undefined) return null;
  const rest = owed.filter((o) => o !== taken);
  if (rest.length > 0) root.freeTurnsOwed = rest;
  else delete root.freeTurnsOwed;
  root.freeTurnsTaken = [
    ...(root.freeTurnsTaken ?? []).filter((t) => t.thing !== taken.thing && endedAt - t.at < FREE_TURN_GAP_MS),
    { thing: taken.thing, at: endedAt },
  ];
  return taken;
}

// Each release text in an owner note: a part of the note set off by its
// start or "; " and followed by "; " or its end, reading
// `pull request <link> read <word>` for any link, a cut one included, and any
// release word, READY with the commit after it.
const RELEASE_TEXTS = /(?:^|; )pull request \S+ read (?:MERGED|CLOSED|READY at [0-9a-f]{40}|24 hours)(?=; |$)/g;

// A release text's three parts: the words before the link, the link, and
// the words after it.
const RELEASE_TEXT_PARTS = /^(pull request )(\S+)( read .+)$/;

// The owner note a READY or 24 hour release leaves: the seat's part of
// `note`, which is the note with every release text taken off, then "; " and
// `found`, so release texts never stack. The "; " a release text at the
// note's start leaves behind is taken off with it, and a "; " the seat itself
// wrote first stays. A note with no seat's part yields `found` alone.
//
// Where the whole passes OWNER_NOTE_MAX code points under READY, the seat's
// part is cut from its end and `found` stands whole, since it names the commit
// the seat reads next. `found` always fits: a pause naming ready takes only a
// link whose record id is at most 160 characters, so the link is at most 199
// and `found` at most 267, which leaves the seat's part 31 code points or more.
//
// Where the whole passes it under "24 hours", the cut falls on the link inside
// `found`, so the note still ends with the release word and the next release
// still finds and replaces its text. Where not even one character of the link
// fits, which is a seat's part of 271 code points or more, the release text is
// dropped and the seat's part is kept alone, cut to OWNER_NOTE_MAX where it
// alone passes it. The `seat === "" ? found` arm and the `parts === null`
// test are guards that a release text built by releasePullRequestWaiter never
// reaches: it always matches RELEASE_TEXT_PARTS, and with no seat's part its
// link always has room.
function noteWithRelease(note: string | undefined, found: string, word: "READY" | "24 hours"): string {
  let ledByRelease = false;
  const taken = (note ?? "").replace(RELEASE_TEXTS, (text: string, at: number) => {
    if (at === 0 && !text.startsWith("; ")) ledByRelease = true;
    return "";
  });
  const seat = (ledByRelease ? taken.replace(/^; /, "") : taken).trimEnd();
  const lead = seat === "" ? "" : `${seat}; `;
  const room = OWNER_NOTE_MAX - Array.from(lead).length;
  if (Array.from(found).length <= room) return `${lead}${found}`;
  if (word === "READY") return `${headPoints(seat, OWNER_NOTE_MAX - Array.from(found).length - 2)}; ${found}`;
  const parts = RELEASE_TEXT_PARTS.exec(found);
  const linkRoom = parts === null ? 0 : room - parts[1].length - Array.from(parts[3]).length;
  if (parts === null || linkRoom < 1) return headPoints(seat === "" ? found : seat, OWNER_NOTE_MAX);
  return `${lead}${parts[1]}${headPoints(parts[2], linkRoom)}${parts[3]}`;
}

// The release of one node waiting on a pull request, under the word that
// released it. The node returns to pending through returnPausedToPending, the
// change repend makes, and logs one pull_request_release decision naming the
// node, the link and the word. A lifted blocked lead's lead_cleared names
// `pull request <link> read <word>`. Under READY the text goes on with
// ` at <commit>`, the pull request's source commit, which the caller has held
// to a commit's form. The link and its outcomes go, so a later pause is never
// released by this read. Under MERGED and CLOSED the node's owner note is set
// to that same text, cut to OWNER_NOTE_MAX, replacing any note there. Under
// READY and "24 hours", which leave the pull request open, the text joins the
// seat's own note (noteWithRelease), since the seat keeps a count there across
// waits on one plan. Either way the turn that starts on the node sees why it
// woke, save under "24 hours" where the seat's part is too long for even one
// character of the link beside it: that part is kept alone, with every release
// text removed and none added. The release earns the root one free turn on the
// link (earnFreeTurn), which the undo takes back. The caller has checked that
// the node is paused and holds a link, and owns the turn budget's hold and the
// save.
export function releasePullRequestWaiter(state: AgentState, node: GoalNode, word: PullRequestReleaseWord, now: number, commit = ""): PullRequestRelease {
  const found = `pull request ${node.waitsOnPullRequest ?? "none"} read ${word}${word === "READY" ? ` at ${commit}` : ""}`;
  const unearn = node.waitsOnPullRequest === undefined ? null : earnFreeTurn(state, node, node.waitsOnPullRequest, now);
  // Every field the release writes, each with its value before the release,
  // or absent where the node did not hold it, so the undo deletes it again.
  const written = ["status", "blockedReason", "awaitingYes", "pausedByOperatorLine", "lead", "updatedAt", "ownerNote", "waitsOnPullRequest", "waitsOnOutcomes"] as const;
  const prior: Partial<GoalNode> = {};
  const absent: (typeof written)[number][] = [];
  for (const field of written) {
    if (field in node) Object.assign(prior, { [field]: node[field] });
    else absent.push(field);
  }
  const pushed = returnPausedToPending(state, node, now, (pausedReason, leadLifted) => ({
    action: "pull_request_release",
    detail: `${node.id}: returned to pending, ${found} (paused: ${pausedReason}${leadLifted ? "; blocked lead cleared" : ""})`,
  }), found);
  delete node.waitsOnPullRequest;
  delete node.waitsOnOutcomes;
  node.ownerNote = word === "READY" || word === "24 hours" ? noteWithRelease(node.ownerNote, found, word) : headPoints(found, OWNER_NOTE_MAX);
  return undoableRelease(state, node, prior, absent, pushed, unearn);
}

// The undo of a release: puts back every field the release wrote, deleting
// each the node did not hold, takes the release's decisions out of the log,
// and takes back the free turn it earned, where it earned one.
function undoableRelease(state: AgentState, node: GoalNode, prior: Partial<GoalNode>, absent: readonly (keyof GoalNode)[], pushed: AgentState["decisions"][number][], unearn: (() => void) | null): PullRequestRelease {
  return {
    node,
    undo: () => {
      unearn?.();
      Object.assign(node, prior);
      for (const field of absent) delete (node as Partial<GoalNode>)[field];
      for (const decision of pushed) {
        const at = state.decisions.indexOf(decision);
        if (at !== -1) state.decisions.splice(at, 1);
      }
    },
  };
}

// The release of one node waiting on the verdict record, under the word that
// released it and with the note the caller built. The node returns to
// pending through returnPausedToPending and logs one record_release decision
// naming the node, the check's record id, the first 12 characters of the
// commit and the word, or for a typed link the type, the thing's record id
// and the word. A lifted blocked lead's lead_cleared names the same.
// The link goes, so a later pause is never released by this line, and the
// node's owner note is set to `note`, cut to OWNER_NOTE_MAX. The release
// earns the root one free turn on the link's record id (earnFreeTurn), which
// the undo takes back. The caller has checked that the node is paused and
// holds a link, and owns the turn budget's hold and the save.
export function releaseRecordWaiter(state: AgentState, node: GoalNode, word: string, note: string, now: number): PullRequestRelease {
  const link = node.waitsOnRecord;
  const unearn = link === undefined ? null : earnFreeTurn(state, node, link.id, now);
  const found = link?.type !== undefined
    ? `${link.type} ${link.id} read ${word}`
    : `check ${link?.id ?? "none"} at ${link?.commit.slice(0, 12) ?? "none"} read ${word}`;
  const written = ["status", "blockedReason", "awaitingYes", "pausedByOperatorLine", "lead", "updatedAt", "ownerNote", "waitsOnRecord"] as const;
  const prior: Partial<GoalNode> = {};
  const absent: (typeof written)[number][] = [];
  for (const field of written) {
    if (field in node) Object.assign(prior, { [field]: node[field] });
    else absent.push(field);
  }
  const pushed = returnPausedToPending(state, node, now, (pausedReason, leadLifted) => ({
    action: "record_release",
    detail: `${node.id}: returned to pending, ${found} (paused: ${pausedReason}${leadLifted ? "; blocked lead cleared" : ""})`,
  }), found);
  delete node.waitsOnRecord;
  node.ownerNote = headPoints(note, OWNER_NOTE_MAX);
  return undoableRelease(state, node, prior, absent, pushed, unearn);
}

export interface ResumeGoalNodeOptions {
  now: number;
  // Appended to the resume decision's detail: the record or origin that
  // admitted a resume at or under an entry awaiting the operator's yes, or
  // "" where none was awaiting.
  admittedBy: string;
  // The operator's [RESUME] line resumes the holder and then its leaf in one
  // write. On either path an active node other than the target is never
  // paused. One below the target stays active, and the target takes the
  // holder's shape above it. One above the target goes pending, the shape a
  // holder with an active leaf takes, and logs nothing. One elsewhere in the
  // tree is displaced to pending, with one decision naming it and the
  // target: operator_resume_displaced for the line and resume_displaced for
  // a tool call.
  fromLine: boolean;
}

export interface ResumeGoalNodeResult {
  budgetRelease: boolean;
}

// The one resume body: the target leaves paused, or the round budget's
// block, and becomes the active entry, or goes pending where the active
// entry sits below it, with every consequence goal_resume carried: another
// active node elsewhere returned to pending, where the controller starts it
// again in queue order once the target completes or is paused and nothing
// above it is held, an awaiting entry above it released, a round budget restarted, ancestors
// blocked only by "Child task blocked" freed, a blocked lead cleared and the
// node's blocking asks lifted, and the operator line's flag on the node
// cleared. Decisions for each land here. The caller owns the session's
// nudge counters and the store write.
export function resumeGoalNode(state: AgentState, target: GoalNode, opts: ResumeGoalNodeOptions): ResumeGoalNodeResult {
  const { now, admittedBy, fromLine } = opts;
  // M9: a different active node returns to pending first, since it waits on
  // nobody. It keeps its sortKey and whatever reason, stamp or releaser it
  // held, which a reader takes only from a paused or blocked node.
  // A target above the active node is its holder instead: the active node
  // stays, and the target goes pending above it with the active slot left
  // where it is, the shape a holder with an active leaf takes.
  let holdsActive = false;
  if (state.activeGoalId && state.activeGoalId !== target.id) {
    const activeNode = state.goals.find((g) => g.id === state.activeGoalId);
    if (activeNode && activeNode.status === "active") {
      if (ancestorIdsOf(state, activeNode).includes(target.id)) {
        holdsActive = true;
      } else {
        activeNode.status = "pending";
        activeNode.updatedAt = now;
        if (!ancestorIdsOf(state, target).includes(activeNode.id)) {
          state.decisions.push(fromLine
            ? {
              timestamp: now,
              loop: "goal",
              action: "operator_resume_displaced",
              detail: `${activeNode.id} returned to pending by the operator's [RESUME] line resuming ${target.id}`,
            }
            : {
              timestamp: now,
              loop: "goal",
              action: "resume_displaced",
              detail: `${activeNode.id} returned to pending (goal_resume of ${target.id})`,
            });
        }
      }
    }
  }
  // M10: clear blockedReason on resume.
  const pausedReason = target.blockedReason || "unknown";
  const budgetRelease = target.status === "blocked";
  // An allowed resume at or under an entry awaiting the operator's yes is
  // that word on the entry, so the entry's flag goes, and its awaiting
  // reason with it. An entry above the resumed node stays paused.
  const awaitingAbove = awaitingEntryAtOrAbove(state, target);
  if (awaitingAbove && awaitingAbove !== target) {
    awaitingAbove.awaitingYes = undefined;
    if (awaitingAbove.blockedReason === AWAITING_YES_REASON) awaitingAbove.blockedReason = undefined;
    awaitingAbove.updatedAt = now;
  }
  target.blockedReason = undefined;
  target.awaitingYes = undefined;
  // Any resume lifts the operator line's pause on the node, so a later
  // [RESUME] line finds nothing of this node's left to resume.
  delete target.pausedByOperatorLine;
  // A resume by hand ends any wait on an ask, a pull request or a check, so
  // the node's links go.
  delete target.waitsOnAsk;
  delete target.waitsOnPullRequest;
  delete target.waitsOnOutcomes;
  delete target.waitsOnRecord;
  target.status = holdsActive ? "pending" : "active";
  // A released entry left at its maxRounds would re-block on its next
  // scored round, so its count restarts. Its scores stay.
  if (budgetRelease) target.completedRounds = 0;
  // completeLeaf's walk blocked each plan above the released entry with
  // "Child task blocked", and activateNext never descends into a blocked
  // plan, so a release that left them would strand their pending work.
  // blockedAncestorsToFree decides the chain as the load-time recovery
  // does, and undefined is an ancestor in a state it cannot explain,
  // which leaves every ancestor as it is and is named in the decision.
  const releaseChain = budgetRelease ? blockedAncestorsToFree(state, target) : [];
  const chainNote = releaseChain === undefined ? "; ancestors left as they are, one above in a state the release does not free" : "";
  // A resume lifts a blocked lead whatever paused the entry, since the
  // lead would otherwise hold the idle branch until a working turn that
  // may never come. A worker still blocked restates BLOCKED: at its next
  // turn end and is held again. A waiting lead keeps its own hold window
  // and stays.
  const liftedLead = target.lead && target.lead.state === "blocked" ? target.lead : null;
  if (liftedLead) target.lead = null;
  target.updatedAt = now;
  if (!holdsActive) state.activeGoalId = target.id;
  state.decisions.push({
    timestamp: now,
    loop: "goal",
    action: "resume",
    detail: budgetRelease
      ? `Node ${target.id} resumed (blocked: ${pausedReason}; round budget restarted${chainNote}${admittedBy})`
      : `Node ${target.id} resumed (paused: ${pausedReason}${admittedBy})`,
  });
  // From the nearest ancestor up, one is freed only while its reason is
  // exactly "Child task blocked" and no child of it is still blocked:
  // the released entry is active and a lower ancestor freed here is
  // pending. A pending or active ancestor is passed over, as the helper
  // passes it. The first blocked ancestor that fails ends the walk,
  // leaving it and everything above it as they are.
  for (const ancestor of releaseChain ?? []) {
    if (ancestor.blockedReason !== "Child task blocked"
      || state.goals.some((g) => g.parentId === ancestor.id && g.status === "blocked")) break;
    ancestor.status = "pending";
    ancestor.blockedReason = undefined;
    ancestor.updatedAt = now;
    state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "unblocked",
      detail: `${ancestor.id}: returned to pending, goal_resume's release of ${target.id} cleared "Child task blocked"`,
    });
  }
  if (liftedLead) {
    state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "lead_cleared",
      detail: `${target.id}: blocked lead cleared by goal_resume`,
    });
  }
  // The resume lifts the hold on the resumed node's asks and closes
  // none: every open blocking entry on the node is lifted on the
  // ledger alone, its record left open for a reader to answer. A
  // blocking entry on another node keeps holding.
  for (const entry of openBlockingAsks(state)) {
    if (entry.nodeId === target.id) liftAsk(state, entry.id);
  }
  state.updatedAt = now;
  return { budgetRelease };
}

// The controller's plan switch, as one write: the active task it sets aside
// returns to pending and the pending plan it takes up becomes the active
// entry. The task keeps its sortKey and whatever reason, stamp or releaser
// it held, which a reader takes only from a paused or blocked node. The
// controller starts it again in queue order once the plan completes or is
// paused and nothing above it is held. One switch_from decision names the task and the plan, and one
// switch_to names the plan. The caller owns the model's pick, the session's
// nudge counters and the store write.
export function switchToPlan(state: AgentState, from: GoalNode, target: GoalNode, now: number): void {
  from.status = "pending";
  from.updatedAt = now;
  state.decisions.push({
    timestamp: now,
    loop: "goal",
    action: "switch_from",
    detail: `${from.id} returned to pending (switch to ${target.id})`,
  });
  target.status = "active";
  target.updatedAt = now;
  state.activeGoalId = target.id;
  state.decisions.push({
    timestamp: now,
    loop: "goal",
    action: "switch_to",
    detail: `${target.id} "${target.title}" activated (switch)`,
  });
}

// The operator's two lines, read from a message's own words with the
// channel envelope already stripped and the text trimmed. A line opens
// with the literal [PAUSE] or [RESUME]; the rest of a [PAUSE] message's
// first line, trimmed and cut to reasonMax code points, is the reason. Any
// other text is no line.
export type OperatorLine = { kind: "pause"; reason: string } | { kind: "resume" };

export const OPERATOR_LINE_PAUSE_REASON = "paused from the operator's line";

export function readOperatorLine(body: string, reasonMax: number): OperatorLine | null {
  if (body.startsWith("[PAUSE]")) {
    const firstLine = body.slice("[PAUSE]".length).split(/\r?\n/, 1)[0];
    const rest = Array.from(firstLine.trim()).slice(0, reasonMax).join("");
    return { kind: "pause", reason: rest === "" ? OPERATOR_LINE_PAUSE_REASON : rest };
  }
  if (body.startsWith("[RESUME]")) return { kind: "resume" };
  return null;
}

// The ids above a node, nearest first. The walk is bounded by the node
// count, so a parentId cycle ends it, and a missing parent ends it there.
function ancestorIdsOf(state: Pick<AgentState, "goals">, node: GoalNode): string[] {
  const ids: string[] = [];
  let current: GoalNode | undefined = node;
  let steps = state.goals.length;
  while (current && current.parentId && steps-- > 0) {
    ids.push(current.parentId);
    const parentId: string = current.parentId;
    current = state.goals.find((g) => g.id === parentId);
  }
  return ids;
}

// One step an operator line takes on one node. "pause" pauses and flags it.
// "resume" runs the shared resume body. "release" returns a paused holder
// to pending without making it the active entry: one whose descendant is
// the active entry takes the shape a holder with an active leaf takes,
// leaving the leaf as it is, and one with no flagged descendant left to
// resume waits for the controller's walk to pick its next leaf. "unflag"
// clears the flag on a node already out of paused and changes nothing else.
// "hold" flags a node waiting on a pull request or a check and changes
// nothing else, so its reason, link and releaser stay; "unhold" clears that
// flag on a node still paused on its link, which goes on waiting.
type OperatorLineStep = { node: GoalNode; act: "pause" | "hold" | "resume" | "release" | "unflag" | "unhold" };

// The one targeting rule: what an operator line does to the tree, read
// before it writes, or null where the line finds nothing to act on. A
// [PAUSE] pauses the plan holder of the active entry and the active leaf,
// so the next tick activates nothing under the holder; a task with no
// holder, or one whose holder is neither active, pending nor paused, is
// paused alone. A [PAUSE] also holds every node waiting on a pull request or
// a check (linkWaitersOf), whether or not an active entry exists, since the
// controller's release step releases nothing while any flag stands; a
// holder that is itself such a node is held, not paused again. A [RESUME]
// acts on every flagged entry, found by the flag and never by
// activeGoalId, ancestors before descendants, so a holder resumed first
// goes back to pending when its leaf resumes after it. A flagged node still
// paused on a pull request or a check is only unheld: it resumes nothing and the
// release step decides it from the next tick. Each step is decided on the
// tree as it stands before the line: a flagged node no longer paused is
// only unflagged, since a goal_resume or another writer already moved it.
// applyOperatorLine is the one caller.
function operatorLineSteps(state: AgentState, line: OperatorLine): OperatorLineStep[] | null {
  const active = state.goals.find((g) => g.id === state.activeGoalId && g.status === "active");
  if (line.kind === "pause") {
    const waiters = linkWaitersOf(state);
    const holds: OperatorLineStep[] = waiters.map((node) => ({ node, act: "hold" }));
    if (!active) return holds.length > 0 ? holds : null;
    const holder = planHolderOf(state, active);
    const holderPausable = holder !== undefined && holder !== active
      && (holder.status === "active" || holder.status === "pending" || holder.status === "paused");
    const pauses: OperatorLineStep[] = (holderPausable ? [holder, active] : [active])
      .filter((node) => !waiters.includes(node))
      .map((node) => ({ node, act: "pause" }));
    return [...pauses, ...holds];
  }
  const flagged = state.goals.filter((g) => g.pausedByOperatorLine === true);
  if (flagged.length === 0) return null;
  const activeAncestors = active ? ancestorIdsOf(state, active) : [];
  const ancestry = new Map(flagged.map((g) => [g.id, ancestorIdsOf(state, g)]));
  const resumesBelow = (node: GoalNode) =>
    flagged.some((g) => g !== node && g.status === "paused" && !waitsOnLink(g) && ancestry.get(g.id)!.includes(node.id));
  return flagged
    .slice()
    .sort((a, b) => ancestry.get(a.id)!.length - ancestry.get(b.id)!.length)
    .map((node) => ({
      node,
      act: node.status !== "paused" ? "unflag"
        : waitsOnLink(node) ? "unhold"
        : activeAncestors.includes(node.id) || (node.planPath && !resumesBelow(node)) ? "release"
        : "resume",
    }));
}

// Applies an operator line to the tree through operatorLineSteps, flagging
// each node a [PAUSE] pauses or holds and clearing the flag on each node a
// [RESUME] reaches, so the holder ends pending and its leaf active. Returns
// the ids changed, in order, the context sentence's subject: for a [PAUSE]
// each node paused or held, and for a [RESUME] each node resumed or
// released, never one only unflagged or unheld. Returns null where the line
// changed none; that absence is logged as a decision, and a [RESUME] whose
// flags all sat on nodes already out of paused, or still paused on a pull
// request or a check, clears them. While the turn
// budget blocks the root a [RESUME] resumes nothing and keeps every flag,
// since goal_resume refuses every entry then and the root's release is the
// one way back; one operator_resume_budget_blocked decision says so, and
// the flags wait for a [RESUME] after the release. The caller persists; the
// landed write's status diff emits paused and resumed, so nothing emits
// here.
export function applyOperatorLine(state: AgentState, line: OperatorLine, now: number): string[] | null {
  if (line.kind === "resume" && rootBudgetBlocked(state)) {
    state.decisions.push({ timestamp: now, loop: "goal", action: "operator_resume_budget_blocked", detail: `[RESUME] line while the root is blocked by "${TURN_BUDGET_REASON}": nothing resumes and the flags stay` });
    return null;
  }
  const steps = operatorLineSteps(state, line) ?? [];
  const changed = steps.filter((s) => s.act !== "unflag" && s.act !== "unhold").map((s) => s.node.id);
  if (line.kind === "pause") {
    if (changed.length === 0) {
      state.decisions.push({ timestamp: now, loop: "goal", action: "operator_pause_none", detail: "[PAUSE] line with no active entry" });
      return null;
    }
    for (const { node, act } of steps) {
      if (act === "pause") pauseGoalNode(state, node, line.reason, now, "operator", null, null, null, null);
      node.pausedByOperatorLine = true;
    }
    state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "paused_by_operator_line",
      detail: `${changed.join(", ")}: ${line.reason}`,
    });
    state.updatedAt = now;
    return changed;
  }
  for (const { node, act } of steps) {
    delete node.pausedByOperatorLine;
    if (act === "resume") {
      resumeGoalNode(state, node, { now, admittedBy: "; admitted by the operator's [RESUME] line", fromLine: true });
    } else if (act === "release") {
      node.status = "pending";
      node.blockedReason = undefined;
      node.updatedAt = now;
    }
  }
  if (changed.length === 0) {
    const unheld = steps.filter((s) => s.act === "unhold").map((s) => s.node.id);
    state.decisions.push({
      timestamp: now,
      loop: "goal",
      action: "operator_resume_none",
      detail: unheld.length === 0 ? "[RESUME] line with no entry the operator's line paused"
        : `[RESUME] line resumed no entry; ${unheld.join(", ")} still ${unheld.length === 1 ? "waits" : "wait"} on a pull request or on the record, read again from the next tick`,
    });
    return null;
  }
  state.updatedAt = now;
  return changed;
}

// Whether the root is the planner's: it exists and either has no direct
// child or every direct child carries source "controller", the stamp the
// planner's own entries take. An entry a session added by hand through
// goal_add carries "worker", as does the plan entry the [QUEUE] record's
// promotion adds, the legacy migration stamps "operator", and an
// entry with no source reads as hand-added. The rule reads direct children
// only, never deeper descendants, since the closing leaf the controller adds
// under a plan also carries "controller" and a worker may add under a plan.
// The claim is read from the entries, never from planningRounds: a root the
// planner filled once falls back to its seat the moment a hand-added entry
// sits under it, and a root the planner has never touched is still the
// planner's while nothing sits under it.
export function isPlannersRoot(state: AgentState): boolean {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return false;
  return state.goals.every((g) => g.parentId !== root.id || g.source === "controller");
}

// Whether the root's work is all done and the root completes with no planner
// call. True when the root is open (not complete, abandoned or blocked), it is
// its seat's rather than the planner's (isPlannersRoot is false), at least one
// descendant is complete, and every descendant is complete or abandoned. A
// seat's root whose descendants are all abandoned, or with a blocked
// descendant, is neither finished nor planner-due: it stays pending and idle
// until goal_add adds work under it or goal_create replace: true replaces
// it. A planner's root is never finished here and stays with isPlanningDue.
export function isRootFinished(state: AgentState): boolean {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return false;
  if (root.status === "complete" || root.status === "abandoned" || root.status === "blocked") return false;
  if (isPlannersRoot(state)) return false;
  const descendants = state.goals.filter((g) => g.parentId !== null);
  if (!descendants.some((g) => g.status === "complete")) return false;
  return descendants.every((g) => g.status === "complete" || g.status === "abandoned");
}

// Check whether planning is due (R5).
// Due when: root exists, not complete/abandoned/blocked, has no
// pending/active/paused descendants, and is the planner's (isPlannersRoot).
// Blocked counts as no work. The two claims are exclusive by construction,
// so this never reads isRootFinished.
export function isPlanningDue(state: AgentState): boolean {
  const root = state.goals.find((g) => g.parentId === null);
  if (!root) return false;
  if (root.status === "complete" || root.status === "abandoned" || root.status === "blocked") return false;
  if (!isPlannersRoot(state)) return false;
  const descendants = state.goals.filter((g) => g.parentId !== null);
  const hasWork = descendants.some(
    (g) => g.status === "pending" || g.status === "active" || g.status === "paused"
  );
  return !hasWork;
}

// M15: the blocked-planning cap must be evaluated over the PREVIOUS planning
// round only, not over every node the root has ever produced. A completed plan
// in an earlier round must not clear a two-consecutive-all-blocked streak, nor
// let an old blocked node linger against a fresh round's plans. The round a
// plan was created in is captured on the plan node (planningRound) at creation
// time. The previous round, at the moment a NEW round is about to start, is
// the one just completed: planningRounds - 1.
//
// planningCapReached returns a block reason, or null when the cap is not
// reached. The cap is: the root has already done 5+ planning rounds, OR two
// consecutive previous rounds were fully blocked. The streak (consecutive
// all-blocked rounds) is tracked by the caller on the root; this helper
// decides whether the most recent completed round counts as all-blocked.
export function previousRoundBlocked(
  root: GoalNode,
  plans: GoalNode[],
): boolean {
  const prevRound = (root.planningRounds || 0) - 1;
  if (prevRound < 0) return false; // no previous round yet
  const prevPlans = plans.filter((g) => g.planningRound === prevRound);
  if (prevPlans.length === 0) return false;
  return prevPlans.every((g) => g.status === "blocked");
}

export function planningCapReached(
  root: GoalNode,
  consecutiveBlockedPlannings: number,
): string | null {
  if ((root.planningRounds || 0) >= 5) {
    return `Planning cap reached (planningRounds=${root.planningRounds})`;
  }
  if (consecutiveBlockedPlannings >= 2) {
    return `Planning cap reached (consecutiveBlockedPlannings=${consecutiveBlockedPlannings})`;
  }
  return null;
}

// --- Pure helpers for the error streak (C3). ---

// A turn is an error turn when the harness ends it with reason "error".
// A tool error or a denied call inside a turn that ends normally is work,
// not failure, so it does not advance the streak; the tool-error count the
// caller passes still lands on toolErrorsLastTurn as a record.
export function applyTurnToErrors(
  prev: EnvErrors,
  turn: { reason: string; toolErrors: number },
): EnvErrors {
  const isErrorTurn = turn.reason === "error";
  if (isErrorTurn) {
    return {
      consecutiveErrorTurns: prev.consecutiveErrorTurns + 1,
      toolErrorsLastTurn: turn.toolErrors,
      lastErrorAt: Date.now(),
      handledAt: prev.handledAt,
    };
  }
  return {
    consecutiveErrorTurns: 0,
    toolErrorsLastTurn: turn.toolErrors,
    lastErrorAt: prev.lastErrorAt,
    handledAt: prev.handledAt,
  };
}

// --- Pure helpers for the guarded-write (yield) path. ---

export function shouldYield(
  onDisk: { activeSessionId: string; epoch: number },
  mySessionId: string,
  myEpoch: number,
): boolean {
  return (
    onDisk.activeSessionId !== mySessionId ||
    onDisk.epoch !== myEpoch
  );
}

export function yieldRecord(
  persona: string,
  mySessionId: string,
  onDiskSessionId: string,
  myEpoch: number,
  onDiskEpoch: number,
): { decision: { timestamp: number; loop: "memory" | "goal" | "monitor" | "worker"; action: string; detail: string }; logLine: string } {
  const ts = Date.now();
  const decision: { timestamp: number; loop: "memory" | "goal" | "monitor" | "worker"; action: string; detail: string } = {
    timestamp: ts,
    loop: "monitor",
    action: "persona_yield",
    detail: `Session ${mySessionId} (epoch ${myEpoch}) yielded to ${onDiskSessionId} (epoch ${onDiskEpoch}) on persona '${persona}'`,
  };
  // JSONL: one JSON object per line, terminated with a newline.
  const logLine = JSON.stringify({
    ts: new Date(ts).toISOString(),
    persona,
    yielded: mySessionId,
    yieldedEpoch: myEpoch,
    winner: onDiskSessionId,
    winnerEpoch: onDiskEpoch,
  }) + "\n";
  return { decision, logLine };
}
