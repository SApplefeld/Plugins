// self-review.ts: pure decision logic for the self-review loop (S13).
// No `import $`, no side effects. Takes data only.
// Covered by check-loader-rule.mjs (scans every hooks/*.ts).

import { headPoints } from "./agent-state";
import type { MemoryEntry, MonitorState } from "./agent-state.ts";
import { bracketSafeText, oneLine } from "./agent-state";
import { heldForDrain, isCitedRecord, isQuietRecord } from "./operator";

export interface SelfReviewOptions {
  selfReviewStreak: number;
  selfReviewEveryTurns: number;
  selfReviewDebounceTurns: number;
  selfReviewMaxPerHour: number;
}

export interface SelfReviewState {
  monitor: MonitorState;
  decisions: Array<{ timestamp: number; loop: string; action: string; detail: string }>;
  memory: MemoryEntry[];
  goals?: Array<{ id: string; title: string; status: string; kind: string }>;
  activeGoalId?: string | null;
}

// --- shouldSelfReview ---
// Returns eligibility + reason. Does NOT mutate state.
export function shouldSelfReview(
  state: SelfReviewState,
  opts: SelfReviewOptions,
  now: number,
  phase: "reactive" | "periodic",
): { eligible: boolean; reason: string } {
  const sr = state.monitor.selfReview;
  if (!sr) return { eligible: false, reason: "no selfReview state" };

  // Cap check (S10): reset count when the hourly window has expired.
  let effectiveCount = sr.count;
  if (now - sr.windowStart >= 3600000) {
    effectiveCount = 0;
  }
  if (effectiveCount >= opts.selfReviewMaxPerHour) {
    return { eligible: false, reason: "cap reached" };
  }

  // Debounce (S12): lastAt === 0 means fresh, pass immediately.
  if (sr.lastAt > 0 && sr.turnsSince < opts.selfReviewDebounceTurns) {
    return { eligible: false, reason: "debounce" };
  }

  // Trigger (S9): reactive needs streak, periodic needs pendingPeriodic or turnsSince >= everyTurns.
  if (phase === "reactive") {
    const streak = state.monitor.env?.errors?.consecutiveErrorTurns ?? 0;
    if (streak >= opts.selfReviewStreak) {
      return { eligible: true, reason: "reactive: streak " + streak };
    }
    return { eligible: false, reason: "reactive: streak " + streak + " < " + opts.selfReviewStreak };
  }

  // Periodic
  if (sr.pendingPeriodic) {
    return { eligible: true, reason: "periodic: pendingPeriodic (goal_done)" };
  }
  if (sr.turnsSince >= opts.selfReviewEveryTurns) {
    return { eligible: true, reason: "periodic: turnsSince " + sr.turnsSince + " >= " + opts.selfReviewEveryTurns };
  }
  return { eligible: false, reason: "periodic: no trigger (pendingPeriodic=false, turnsSince " + sr.turnsSince + " < " + opts.selfReviewEveryTurns + ")" };
}

// --- buildSelfReviewInput ---
// Filters the decision log to worker-facing actions (S5), builds the model prompt.
// Returns { prompt, decisionTimestamps, streak } for provenance.
export function buildSelfReviewInput(
  state: SelfReviewState,
  now: number,
): {
  prompt: string;
  decisionTimestamps: number[];
  streak: number;
} {
  // Noise actions: internal bookkeeping with no worker-facing signal (T5).
  // Kept OUT of the window: deny, block, score, error_streak, done, activated.
  // The nudge actuator's routine records are here: each one is the controller
  // reporting on its own bookkeeping, and a lesson drawn from the worker's
  // behaviour has nothing to take from any of them. Two stay in the window.
  // nudge_cap_reached, because being capped is something that happened to the
  // worker. And nudge_failed, because a refused submit is the moment every
  // automated path into the session goes dead, and that record is the only
  // surface that says so.
  // The inbox lifecycle's records stay in the window too. operator_resolved,
  // because finishing or declining a steer is something that happened to the
  // worker. operator_stamp_withheld (a turn the plugin did not open ran
  // ahead of a queued delivery, whose own turn still stamps it later) and
  // operator_turn_unanswered, because each names a delivery a turn passed
  // over or left unanswered, which a self-review should see.
  // sweep_expired_records_failed, because a refused log write is a dead
  // surface, the same way nudge_failed is. operator_delivery_failed for the
  // same reason: a refused submit is the moment an automated path into the
  // session went dead.
  // routine_fired is here beside the nudge's rows: a scheduled routine's
  // fire is the plugin reporting its own clockwork. routine_failed stays in
  // the window for the reason nudge_failed does: a refused submit is the
  // moment an automated path into the session went dead.
  const NOISE_ACTIONS = new Set([
    "controller_tick", "env_inject", "heartbeat", "self-review",
    "turn_start", "turn_complete", "planning_fired",
    "planning_created", "nudge_sent", "nudge_skipped_turn_in_flight",
    "nudge_skipped_floor", "nudge", "allow", "routine_fired",
  ]);

  const workerDecisions = state.decisions.filter(
    (d) => !NOISE_ACTIONS.has(d.action),
  );

  // Build the decision window (most recent 20 worker-facing actions). Each
  // detail folds to one line at the join, since the rows are newline-separated
  // and a detail holding a newline would otherwise read as a row of its own.
  // Each detail is also text a worker or a model wrote, so its square brackets
  // become parentheses at the join and it forges no plugin label, as the kit's
  // bracket rule (the comment above the helper in agent-state.ts) has every
  // site that puts such text in front of a model do. The lesson line and the
  // goal title below take the same two helpers.
  const recent = workerDecisions.slice(-20);
  const window = recent
    .map((d) => new Date(d.timestamp).toISOString().slice(11, 19) + " " + d.loop + " | " + d.action + " | " + bracketSafeText(oneLine(d.detail)))
    .join("\n");

  // Known lessons (S5: pass as "do not repeat")
  const lessons = state.memory.filter((m) => m.kind === "lesson").slice(-5);
  const lessonBlock = lessons.length > 0
    ? "Known lessons (do not repeat):\n" + lessons.map((m) => " - " + bracketSafeText(oneLine(m.text))).join("\n")
    : "No prior lessons.";

  const activeGoal = state.goals?.find((g) => g.id === state.activeGoalId);
  const goalContext = activeGoal
    ? "Active goal: " + bracketSafeText(oneLine(activeGoal.title)) + " (status: " + activeGoal.status + ")"
    : "No active goal.";

  const streak = state.monitor.env?.errors?.consecutiveErrorTurns ?? 0;

  const prompt = [
    "Review the following worker activity. If there is a clear, actionable lesson (a mistake worth avoiding or a pattern worth reinforcing), respond with the lesson text only (<=200 chars). If the worker is doing fine and there is nothing worth distilling, respond with exactly: NONE.",
    "The persona's own runbook decides when an entry is closed. Draw no lesson about the timing of goal_done or of closing an entry.",
    "",
    goalContext,
    "",
    "Consecutive error turns: " + streak,
    "",
    "Decision window (most recent " + recent.length + " worker-facing actions):",
    window,
    "",
    lessonBlock,
    "",
    "Respond with the lesson text only.",
  ].join("\n");

  return {
    prompt,
    decisionTimestamps: recent.map((d) => d.timestamp),
    streak,
  };
}

// --- dedupeSelfReview ---
// Dedupe on meaning: a paraphrase that leads with the same six normalized
// words as a stored lesson is refused, the same comparison collectEvents
// uses to count the pair under memory_quality after the fact. Case-insensitive exact match is kept as the
// narrower case the lead comparison already subsumes for same-length text.
export function dedupeSelfReview(memory: MemoryEntry[], text: string): boolean {
  const lower = text.toLowerCase().trim();
  const lead = normalizedLead(text);
  return memory.some((m) => {
    if (m.source !== "self-review" || m.kind !== "lesson") return false;
    if (m.text.toLowerCase().trim() === lower) return true;
    return lead.length > 0 && normalizedLead(m.text) === lead;
  });
}

// --- isSelfScoringLesson ---
// Item 8.2 (plan bullet "Asks come from real forks", memory half): a memory
// entry comes from a proof passing or an operator correction, never from
// the classifier scoring its own confusion. The self-review loop's raw
// output is exactly that class by default - a lesson about the worker's own
// decision-making pattern, with nothing to check it against - unless the
// text itself grounds the lesson in something external (a test result, a
// proof, an operator's own correction). Refuse the former, keep the latter.
export function isSelfScoringLesson(text: string): boolean {
  const lower = text.toLowerCase();
  const selfReferential =
    /\b(the worker|the classifier|this session|the controller)\b/.test(lower) &&
    /\b(confus|unclear|unsure|scored?|scoring|struggl|repeated(?:ly)? (?:ask|nudg))/.test(lower);
  const externallyGrounded =
    /\b(test passed|tests? pass|proof|operator (?:said|corrected|confirmed|reported)|fixed|verified|confirmed by)\b/.test(lower);
  return selfReferential && !externallyGrounded;
}

// --- isClosureTimingLesson ---
// A lesson about when an entry should have been closed is refused, because the
// self-review receives no runbook and so cannot tell a right close from a wrong
// one. The persona's own skill owns when an entry closes. The pattern is two
// closed lists. First, any text naming a goal tool (goal_done, goal_edit,
// goal_add, goal_resume, goal_create, bare or inside the qualified name
// mcp__personas__goal_done), since every use of those tools is the runbook's
// rule and no timing word is needed. A name such as goal_done_root is no tool.
// Second, one sentence (the text split on ".", ";" and ":") that names closing
// (or closure), completing, finishing or marking an entry, plan, goal, root,
// task or step (or its plural) and also carries a timing word: premature,
// prematurely, early, too soon, before, after, until, draft.
// The closing verb, the noun and the timing word must share a sentence.
export function isClosureTimingLesson(text: string): boolean {
  const lower = text.toLowerCase();
  if (/(?<![a-z0-9])goal_(?:done|edit|add|resume|create)\b/.test(lower)) return true;
  return lower.split(/[.;:]/).some(
    (sentence) =>
      /\b(?:clos(?:e|ed|es|ing|ure)|complet(?:e|ed|es|ing)|finish(?:ed|es|ing)?|mark(?:ed|s|ing)?)\b/.test(sentence) &&
      /\b(?:entry|entries|plans?|goals?|roots?|tasks?|steps?)\b/.test(sentence) &&
      /\b(?:premature|prematurely|early|too soon|before|after|until|draft)\b/.test(sentence),
  );
}

// --- reviewOwnRecord ---
// Plan item 8.4: the loop reads the worker's own record and turns a repeated
// weakness into a finding instead of a memory lesson about itself. The tick
// sends each finding to the coordinator persona as a [FINDING] inbox record,
// so a finding never becomes a node in the finder's own tree. Four signals,
// each counted as discrete events from data the worker already keeps:
//   asks_unresolved  an `ask_timeout` decision, one per ask (the re-raise is
//                    the path an ask takes to the thread, so it adds nothing)
//   memory_quality   a self-review lesson whose first six normalized words
//                    match another's (a paraphrase the exact-match dedupe let
//                    through), plus a lesson the self-scoring gate refused
//   message_wait     an inbox record delivered KAIZEN_MESSAGE_WAIT_MS or more
//                    after it was sent
//   long_turns       a turn that ran KAIZEN_LONG_TURN_MS or longer
//                    (turn_over_hour, recorded at turn.complete)
// A weakness is repeated when one signal has at least KAIZEN_REPEAT_MIN
// events newer than the latest time a finding for that signal was sent (all
// events when none was). A signal sent within FINDING_COOLOFF_MS of `now`
// yields nothing: the finder cannot see when a finding is acted on, since the
// record may be swept first, so a fixed window is the rule that needs no
// answer to come back.
// long_turns carries a configuration change: a cadence counted in turns
// reviews too rarely when turns run for hours, so the finding carries a
// configFix (halve selfReviewEveryTurns, floored at the debounce). Once the
// cadence is at the floor it yields no finding, and the review falls through
// to the model lesson.

export const KAIZEN_REPEAT_MIN = 2;
export const KAIZEN_MESSAGE_WAIT_MS = 10 * 60_000;
export const KAIZEN_LONG_TURN_MS = 60 * 60_000;
// How long a sent signal stays quiet, counted from the send.
export const FINDING_COOLOFF_MS = 7 * 24 * 60 * 60_000;
// How long a sent finding's record may stay pending before the finder reads
// it as having no coordinator persona to take it and announces it itself.
export const FINDING_UNROUTABLE_AFTER_MS = 24 * 60 * 60_000;

export type KaizenSignal = "asks_unresolved" | "memory_quality" | "message_wait" | "long_turns";

export interface OwnRecordInput {
  decisions: Array<{ timestamp: number; loop: string; action: string; detail: string; askId?: string }>;
  memory: MemoryEntry[];
  inbox: Array<{ at: number; deliveredAt?: number; ground?: string; quiet?: unknown; urgent?: unknown; answers?: unknown; operatorMessage?: unknown; carried?: unknown }>;
  // One entry per finding sent, from the finder's own ledger.
  sent: Array<{ signal: string; sentAt: number }>;
  // The plugin's architect persona name, or "" when it holds none.
  architectPersona: string;
}

export interface OwnRecordFinding {
  signal: KaizenSignal;
  count: number;
  title: string;
  objective: string; // carries the "Proof:" line on the three goal-raising signals
  rationale: string; // one line for the operator's thread
  configFix?: { knob: "selfReviewEveryTurns"; from: number; to: number };
}

interface KaizenEvent { at: number; note: string }

function normalizedLead(text: string, words = 6): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean).slice(0, words).join(" ");
}

function collectEvents(input: OwnRecordInput): Record<KaizenSignal, KaizenEvent[]> {
  const out: Record<KaizenSignal, KaizenEvent[]> = {
    asks_unresolved: [], memory_quality: [], message_wait: [], long_turns: [],
  };
  const decisions = [...input.decisions].sort((a, b) => a.timestamp - b.timestamp);
  // One event per expired ask: a repeat timeout decision for an id already
  // counted adds nothing, and a decision with no askId counts on its own.
  const askIdsCounted = new Set<string>();
  for (const d of decisions) {
    if (d.action === "ask_timeout") {
      if (d.askId) {
        if (askIdsCounted.has(d.askId)) continue;
        askIdsCounted.add(d.askId);
      }
      out.asks_unresolved.push({ at: d.timestamp, note: headPoints(d.detail, 80) });
    } else if (d.action === "turn_over_hour") {
      out.long_turns.push({ at: d.timestamp, note: headPoints(d.detail, 80) });
    } else if (d.action === "memory_lesson_refused" && d.detail.startsWith("self-scoring")) {
      out.memory_quality.push({ at: d.timestamp, note: headPoints(d.detail, 80) });
    }
  }
  const lessons = input.memory.filter((m) => m.source === "self-review" && m.kind === "lesson");
  const byLead = new Map<string, MemoryEntry[]>();
  for (const m of lessons) {
    const lead = normalizedLead(m.text);
    if (!lead) continue;
    byLead.set(lead, [...(byLead.get(lead) ?? []), m]);
  }
  for (const group of byLead.values()) {
    if (group.length < 2) continue;
    for (const m of group) out.memory_quality.push({ at: m.createdAt, note: "duplicate lesson: " + headPoints(m.text, 60) });
  }
  for (const r of input.inbox) {
    // The delivery rule holds a coordinator-ground or architect-ground record
    // until the turn ends, so its wait is by design. A record with no ground
    // predates the field and counts.
    if (r.ground !== undefined && heldForDrain(r.ground, input.architectPersona)) continue;
    // A quiet record is held until a tool call of a turn something else
    // opens, so its wait is by design too.
    if (isQuietRecord(r)) continue;
    // A cited record that is not quiet waits for the drain on any ground:
    // the break-in never carries it and the send refuses it the urgent flag,
    // so its wait is by design too (isCitedRecord in hooks/operator.ts).
    if (isCitedRecord(r)) continue;
    // A carried record keeps its first send time and takes a second
    // deliveredAt, so the span between them holds the time a session that is
    // gone had it, which is no wait. Any value counts, as in isLeftByTaker.
    if (r.carried !== undefined) continue;
    if (typeof r.deliveredAt === "number" && r.deliveredAt - r.at >= KAIZEN_MESSAGE_WAIT_MS) {
      out.message_wait.push({ at: r.deliveredAt, note: "waited " + Math.round((r.deliveredAt - r.at) / 60_000) + " min" });
    }
  }
  return out;
}

function describe(signal: KaizenSignal, count: number, events: KaizenEvent[]): { title: string; objective: string; rationale: string } {
  const sample = events.slice(-2).map((e) => e.note).join("; ");
  switch (signal) {
    case "asks_unresolved":
      return {
        title: "Kaizen: asks run out the clock",
        objective: `${count} asks ran out their wait with no answer, each re-raised into the thread first unless askReraiseWindowMs is 0 or longer than the wait (${sample}). Where the operator was away, raise the askOperatorWaitMs plugin option or put the entry on paused with goal_edit pause, its releasedBy naming the operator. Only where a re-raise never reached the thread is the ask's path the subject. Proof: one day's decision log with no ask_timeout on that persona.`,
        rationale: `${count} asks ran out their wait with no answer; the finding names askOperatorWaitMs and a paused entry as the remedies.`,
      };
    case "memory_quality":
      return {
        title: "Kaizen: self-review lessons repeat or self-score",
        objective: `${count} self-review lessons were paraphrases of one another or were refused as self-scoring (${sample}). Dedupe lessons on meaning rather than exact text and ground each in a proof or an operator correction. Proof: a harness case where a paraphrased lesson is refused as a duplicate and a distinct proof-backed one is kept, and a memory store with no two lessons sharing a lead.`,
        rationale: `${count} stored self-review lessons duplicate or self-score; the finding asks for lessons to be deduped on meaning.`,
      };
    case "message_wait":
      return {
        title: "Kaizen: messages wait too long",
        objective: `${count} inbox records waited ${Math.round(KAIZEN_MESSAGE_WAIT_MS / 60_000)} minutes or more before delivery (${sample}). Find what held them (a long turn, a quiet tick, a claim gap) and shorten the path. A coordinator or architect record waits out a running turn by design; a coordinator or architect sender whose record must land inside one sends it with the urgent flag. A record citing an operator message waits out a running turn by design on any ground and cannot be sent urgent. Proof: one day's inbox with no reader or worker record over the bound, the coordinator's and the architect's records and records citing an operator message excepted, which the drain holds by design.`,
        rationale: `${count} messages waited ${Math.round(KAIZEN_MESSAGE_WAIT_MS / 60_000)}+ minutes for delivery; the finding asks for the delivery path to be shortened.`,
      };
    case "long_turns":
      return {
        title: "Kaizen: turns run past an hour",
        objective: `${count} turns ran ${Math.round(KAIZEN_LONG_TURN_MS / 60_000)} minutes or longer (${sample}). A review cadence counted in turns runs too rarely when turns run this long.`,
        // reviewOwnRecord replaces this with the configFix rationale on every
        // long_turns finding it emits.
        rationale: `${count} turns ran past an hour.`,
      };
  }
}

export function reviewOwnRecord(
  input: OwnRecordInput,
  opts: { selfReviewEveryTurns: number; selfReviewDebounceTurns: number; now: number },
): OwnRecordFinding[] {
  const events = collectEvents(input);
  const findings: OwnRecordFinding[] = [];
  for (const signal of Object.keys(events) as KaizenSignal[]) {
    const since = input.sent
      .filter((e) => e.signal === signal)
      .reduce((max, e) => Math.max(max, e.sentAt), -Infinity);
    if (opts.now - since < FINDING_COOLOFF_MS) continue;
    const fresh = events[signal].filter((e) => e.at > since).sort((a, b) => a.at - b.at);
    if (fresh.length < KAIZEN_REPEAT_MIN) continue;
    const text = describe(signal, fresh.length, fresh);
    const finding: OwnRecordFinding = { signal, count: fresh.length, ...text };
    if (signal === "long_turns") {
      const to = Math.max(opts.selfReviewDebounceTurns, Math.floor(opts.selfReviewEveryTurns / 2));
      if (to >= opts.selfReviewEveryTurns) continue;
      finding.configFix = { knob: "selfReviewEveryTurns", from: opts.selfReviewEveryTurns, to };
      finding.rationale = `${fresh.length} turns ran past an hour, so a review cadence counted in turns ran too rarely; selfReviewEveryTurns ${opts.selfReviewEveryTurns} -> ${to}, changed and in effect.`;
    }
    findings.push(finding);
  }
  return findings;
}

// --- evictSelfReview ---
// Keep at most 5 self-review lessons (newest by createdAt).
// Never touches pinned entries (S8). Mutates `memory` in place.
export function evictSelfReview(memory: MemoryEntry[], max = 5): void {
  const selfReview = memory
    .filter((m) => m.source === "self-review" && m.kind === "lesson")
    .sort((a, b) => b.createdAt - a.createdAt); // newest first

  if (selfReview.length <= max) return;

  const toEvict = new Set(selfReview.slice(max).map((m) => m.id));
  for (let i = memory.length - 1; i >= 0; i--) {
    if (toEvict.has(memory[i].id)) {
      memory.splice(i, 1);
    }
  }
}
