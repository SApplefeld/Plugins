// refusal-hold.ts: the count of turns in a row the model refused, the two
// questions read from it, the one reading of which hold stops the plugin's
// prompts, and the two texts that report a refused session. The harness ends
// such a turn with the reason `refusal`, where the model refused and no
// fallback model was left to retry on. One refusal can be about one prompt, so
// it asks only for a short wait before the next record. Two in a row in one
// session mean the session cannot work, which is the hold.
//
// The streak sits in the persona's saved state at monitor.env.refusals and is
// keyed to the session it was counted in, so a session that loads another
// session's streak is under neither the wait nor the hold.
//
// No `import $` and no side effects at load. hooks/agent-state.ts takes the
// type alone from here and holds the default, since it imports no module's
// code; the default is exported again here beside the rest.

import { bracketSafeText, freshRefusalStreak, headPoints, oneLine } from "./agent-state";
import { checkpointPromptsHeld } from "./checkpoint-restart";
import { RUN_LINE_LEAD } from "./run-lines";

export { freshRefusalStreak };

export type RefusalStreak = {
  consecutive: number; // refused turns in a row
  sessionId: string | null; // the session they ended in
  lastAt: number | null; // when the newest one ended
  category: string | null; // the newest one's category, cut and bracket-safe
  toldAt: number | null; // when the thread line was taken, or its last try was refused
  tries: number; // tries at that report's thread line
  triedAt: number | null; // when the last try was made
};

// The refused turns in a row, in one session, that raise the hold.
export const REFUSAL_HOLD_TURNS = 2;

// How long the records wait after a first refusal, and the least time between
// two tries at the thread line.
export const REFUSAL_WAIT_MS = 5 * 60_000;

// How many times one record goes back to pending from a refused turn, so a
// record whose own text draws the refusal does not circle forever.
export const REFUSED_RETURNS_MAX = 3;

// How many times the thread line that reports the hold is tried before the
// report rests.
export const REFUSAL_TELL_TRIES_MAX = 3;

// Where the category goes in the two texts below, their one slot.
const CATEGORY_SLOT = "{category}";

// The thread line and the coordinator persona's record. Both state the same
// three facts in the same order. The record names no persona, since the
// bracket it is delivered under names the one that wrote it.
export const REFUSAL_THREAD_TEXT = `${RUN_LINE_LEAD}The model's safety check refused this session's last turns${CATEGORY_SLOT}, and they did no work. The plugin has stopped prompting it, and its records wait unread. It needs a new session.`;
export const REFUSAL_COORDINATOR_TEXT = `The model's safety check refused my session's last turns${CATEGORY_SLOT}, and they did no work. The plugin has stopped prompting my session, and its records wait unread. My persona needs a new session.`;

// The bound on the stored category, in code points.
const REFUSAL_CATEGORY_MAX = 80;

// The streak after one main-loop turn end of the owner session. A refusal adds
// one, or starts the count at 1 where the stored streak is another session's.
// An answered turn proves the session works, so it returns the default. Any
// other end proves neither and leaves the streak as it was, and so does an end
// in a session whose id is not read yet, which reads `pending`. The category
// is outside text, so it is cut and made bracket-safe here, once, before
// anything stores it.
export function applyTurnToRefusals(
  prev: RefusalStreak,
  turn: { refused: boolean; answered: boolean; category: string | null },
  sessionId: string,
  now: number,
): RefusalStreak {
  if (sessionId === "pending") return prev;
  if (turn.refused) {
    const base = prev.sessionId === sessionId ? prev : freshRefusalStreak();
    return {
      ...base,
      consecutive: base.consecutive + 1,
      sessionId,
      lastAt: now,
      category: typeof turn.category === "string" ? bracketSafeText(headPoints(turn.category, REFUSAL_CATEGORY_MAX)) : null,
    };
  }
  return turn.answered ? freshRefusalStreak() : prev;
}

// Whether this session's turns are refused: REFUSAL_HOLD_TURNS or more in a
// row, counted in this session. It has no time bound.
export function refusalHoldStands(streak: RefusalStreak, sessionId: string): boolean {
  return streak.consecutive >= REFUSAL_HOLD_TURNS && streak.sessionId === sessionId;
}

// Whether the records wait after one refusal in this session, so a different
// prompt tests the session before the same record does.
export function refusalWaitStands(streak: RefusalStreak, sessionId: string, now: number): boolean {
  return streak.consecutive === 1 && streak.sessionId === sessionId
    && streak.lastAt !== null && now - streak.lastAt < REFUSAL_WAIT_MS;
}

// The hold that stops the plugin's prompts now, or null where none does. The
// checkpoint restart is named where both stand, since a restart ends the
// refused session too.
export type PromptHold = "checkpoint-restart" | "refused-turns";
export function promptHoldOf(checkpoint: Parameters<typeof checkpointPromptsHeld>[0], streak: RefusalStreak, sessionId: string, now: number): PromptHold | null {
  if (checkpointPromptsHeld(checkpoint, now)) return "checkpoint-restart";
  return refusalHoldStands(streak, sessionId) ? "refused-turns" : null;
}

// Whether a try at the thread line is due: the hold stands, the report is not
// over (toldAt), fewer than REFUSAL_TELL_TRIES_MAX tries were made, and
// REFUSAL_WAIT_MS has passed since the last try where there was one. The tries
// are read here since a call that never settles never sets toldAt.
export function refusalTellingDue(streak: RefusalStreak, sessionId: string, now: number): boolean {
  return refusalHoldStands(streak, sessionId) && streak.toldAt === null
    && streak.tries < REFUSAL_TELL_TRIES_MAX
    && (streak.triedAt === null || now - streak.triedAt >= REFUSAL_WAIT_MS);
}

// One of the two texts with the stored category in its slot, folded to one
// line, or with nothing there where the harness gave no category.
export function refusalTextOf(text: string, category: string | null): string {
  const named = oneLine(category ?? "").trim();
  return text.split(CATEGORY_SLOT).join(named === "" ? "" : ` (category: ${named})`);
}
