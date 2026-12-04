// Commons: machine-global, cross-session coordination for personas sessions.
// Substrate: $.store (per plugin, global across sessions, async JSON values).
//
// Key layout: one writer per key. Each session owns `commons:<its-session-id>`.
// A reader enumerates keys(), filters to commons:*, reads every such key, and unions them.
//
// Arbitration: first-claim-wins (deterministic, total order by (claimedAt, sessionId)).
// Liveness: self-contained (lastSeen refreshed on every heartbeat tick, by the
// claim refresh and by hooks/beat.ts's stamp, both from the tick's one instant).
// Release: explicit (remove claim from array) + staleness backstop.
//
// Invariant: claimResource(R) is idempotent with respect to ownership -
// re-invoking it on a resource you hold never changes who holds R.
//
// F7 fix: all store calls are async (await). The store param is typed to the
// REAL $.store shape (async methods). No `as any` needed at call sites.

// --- Types ---

export interface CommonsClaim {
  resource: string;
  claimedAt: number; // ms timestamp
}

export interface CommonsEntry {
  sessionId: string;
  lastSeen: number; // ms timestamp, refreshed on every heartbeat tick
  claims: CommonsClaim[];
  turnStartedAt?: number | null; // the session's clock at turn.start, null between turns
  agentRunningSince?: number | null; // the instant the session's heartbeat reading first found a top-level agent running, null where its latest reading found none; absent in an older build's entry
  workdir?: string; // the session's launch directory, where its store sits, "" when unknown
  cacheWarmUntil?: number | null; // the instant the session's prompt cache is read as warm until, null before a main request; absent in an older build's entry
  inboxDrainedAt?: number | null; // the instant the session's inbox drain last settled while it held the slot, or the owner's own turn last ended, null before the first of either and on a reader, which never drains; absent in an older build's entry
  controllerTickMs?: number; // the controller tick cadence the session runs on, published for the fleet's reading; absent in an older build's entry
  heartbeatMs?: number; // the heartbeat cadence the session runs on, published for the same reading; absent in an older build's entry
  recordBodies?: number; // 1 where the session's build reads a record's text from a body file as well as from the record (hooks/record-bodies.ts); absent in an older build's entry
}

// The idle controller ticks an owner counts against one inbox drain still in
// flight before it clears that drain's slot, logs the overrun and drains
// afresh. It has two readers: drainInboxIdle in hooks/controller-tick.ts,
// which counts the ticks, and fleetHealthOf in hooks/fleet.ts, whose wedge
// bound for a fleet row is built on it.
export const INBOX_DRAIN_IDLE_TICKS = 3;

// The per-turn fields a session publishes beside its claims, so a session in
// another working directory can read this one's turn state. Entries written
// by an older plugin lack both fields.
export interface CommonsMeta {
  turnStartedAt: number | null;
  workdir: string;
}

export interface UnionedClaim extends CommonsClaim {
  holder: string; // sessionId
}

/**
 * The REAL $.store shape (async). Matched to CoreEngineInterface, member store, in .claude/types/claude-code.d.ts.
 */
export interface CommonsStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

// --- Constants ---

const COMMONS_PREFIX = "commons:";
// The store key holding the clock, in milliseconds, of the first session on
// a build that reads record body files to write its own commons entry here.
export const RECORD_BODIES_SINCE_KEY = "recordBodiesSince";
const DEFAULT_STALE_AFTER_MS = 90_000; // 90s, aligned with the plugin's heartbeat model

// --- Store retry ---

// The waits before the second, third and fourth try of a refused store
// call, each lengthened by up to STORE_RETRY_JITTER_MS so two sessions that
// collided do not try again in step. One call waits under 750 ms in all,
// since a clock wait spends the calling hook's own 10,000 ms budget.
const STORE_RETRY_WAITS_MS = [50, 150, 400];
const STORE_RETRY_JITTER_MS = 50;
// How long after a call fails every store call is tried once and a refusal
// is passed on at once, so a lasting fault costs a hook one call's waits and
// not one set of waits per store call it makes.
const STORE_RETRY_OFF_MS = 5_000;

/**
 * What the retrying store counts, shared by every store it wraps in one
 * session: calls served after at least one retry, calls that failed, and
 * when a call last failed, null before the first failure. The caller owns
 * the object and reads and zeroes the counts.
 */
export interface StoreRetryState {
  retried: number;
  failed: number;
  failedAt: number | null;
}

/**
 * Wrap a store so each of its four verbs is tried up to four times. Every
 * rejection is retried, since the engine gives a store rejection no code to
 * tell a passing fault from a lasting one, and each verb is safe to repeat:
 * a set writes the whole value under its key, and a delete of an absent key
 * changes nothing. A call refused on every try, or whose wait rejects,
 * rejects with the store's own last error, unchanged. For STORE_RETRY_OFF_MS
 * after a call fails, a call is tried once and its refusal counts as a
 * failure too. A clock read earlier than the last failure leaves the retry
 * on. This module keeps no state of its own, so `state` carries all of it.
 */
export function retryingStoreOf(
  store: CommonsStore,
  sleep: (ms: number) => Promise<unknown>,
  random: () => number,
  now: () => number,
  state: StoreRetryState,
): CommonsStore {
  async function attempt<T>(call: () => Promise<T>): Promise<T> {
    const sinceFailure = state.failedAt === null ? null : now() - state.failedAt;
    const retryOff = sinceFailure !== null && sinceFailure >= 0 && sinceFailure < STORE_RETRY_OFF_MS;
    let lastError: unknown;
    for (let tried = 0; ; tried++) {
      try {
        const value = await call();
        if (tried > 0) state.retried += 1;
        return value;
      } catch (err) {
        lastError = err;
      }
      if (retryOff || tried >= STORE_RETRY_WAITS_MS.length) break;
      try {
        await sleep(STORE_RETRY_WAITS_MS[tried] + random() * STORE_RETRY_JITTER_MS);
      } catch {
        break;
      }
    }
    state.failed += 1;
    state.failedAt = now();
    throw lastError;
  }
  return {
    get: (key: string) => attempt(() => store.get(key)),
    set: (key: string, value: unknown) => attempt(() => store.set(key, value)),
    delete: (key: string) => attempt(() => store.delete(key)),
    keys: () => attempt(() => store.keys()),
  };
}

// --- Core primitives ---

/**
 * The store key of one session's follow-up queue, which hooks/follow-ups.ts
 * reads and writes. Spelled here, in the module that imports nothing at
 * run time, so the stale-entry collection below deletes a dead session's
 * queue with its commons entry under the key the queue itself uses.
 */
export function followUpsKey(sessionId: string): string {
  return `followups:${sessionId}`;
}

/**
 * Get the key for a session's commons entry.
 */
export function commonsKey(sessionId: string): string {
  return `${COMMONS_PREFIX}${sessionId}`;
}

/**
 * F6: Single-source holder comparison. Both shouldYieldCommons and commonsWinner
 * must use the same comparator to avoid divergence (deadlock or double-hold).
 * Uses UTF-16 code-unit order (JS `<`), which is deterministic and locale-independent.
 * Returns negative if a < b, positive if a > b, 0 if equal.
 */
export function compareHolders(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Claim a resource. Idempotent: re-claiming a resource you already hold does not
 * update claimedAt (first-claim-wins arbitration depends on the original claim time).
 * Only refreshes lastSeen. With meta, also writes the entry's turn state and
 * workdir; without it, whatever the entry already carries is kept.
 */
export async function claimResource(
  store: CommonsStore,
  resource: string,
  mySessionId: string,
  now: number = Date.now(),
  meta?: CommonsMeta,
): Promise<void> {
  const key = commonsKey(mySessionId);
  const raw = await store.get(key);
  const existing: CommonsEntry = raw
    ? (raw as CommonsEntry)
    : { sessionId: mySessionId, lastSeen: now, claims: [], turnStartedAt: null, workdir: "" };

  // Check if we already hold this resource
  const existingClaim = existing.claims.find((c) => c.resource === resource);
  if (!existingClaim) {
    // New claim
    existing.claims.push({ resource, claimedAt: now });
  }
  // Re-claim: no-op for arbitration. claimedAt stays the original claim time.
  // Liveness is already refreshed by the lastSeen update below.

  // Refresh liveness
  existing.lastSeen = now;
  if (meta) {
    existing.turnStartedAt = meta.turnStartedAt;
    existing.workdir = meta.workdir;
  }
  existing.recordBodies = 1;

  // Write back (we own this key, no race)
  await store.set(key, existing);
  await markRecordBodiesSince(store, now);
}

/**
 * Where the store holds no RECORD_BODIES_SINCE_KEY, sets it to `now`. A read
 * of undefined or null is no key; a session that reads any other value
 * writes none. The store has no set-if-absent, so two sessions that both
 * read no key each write their own clock and the later write stands. The
 * two places a session writes its own commons entry, claimResource above
 * and hooks/beat.ts's stamp, call it after that write. Never throws: a read
 * or write the store refuses leaves the key for the next entry write.
 */
export async function markRecordBodiesSince(store: CommonsStore, now: number): Promise<void> {
  try {
    const since = await store.get(RECORD_BODIES_SINCE_KEY);
    if (since === undefined || since === null) await store.set(RECORD_BODIES_SINCE_KEY, now);
  } catch { /* the key waits for the next entry write */ }
}

/**
 * Release a resource. Removes the claim from the array. With meta, also writes
 * the entry's turn state and workdir; without it, the entry's own are kept.
 */
export async function releaseResource(
  store: CommonsStore,
  resource: string,
  mySessionId: string,
  now: number = Date.now(),
  meta?: CommonsMeta,
): Promise<void> {
  const key = commonsKey(mySessionId);
  const raw = await store.get(key);
  if (!raw) return;

  const existing: CommonsEntry = raw as CommonsEntry;

  // Remove the claim
  existing.claims = existing.claims.filter((c) => c.resource !== resource);

  // Refresh liveness
  existing.lastSeen = now;
  if (meta) {
    existing.turnStartedAt = meta.turnStartedAt;
    existing.workdir = meta.workdir;
  }

  // Write back (we own this key, no race)
  await store.set(key, existing);
}

// The stamp of the session's turn state and workdir onto its own entry, with
// no claim change, is hooks/beat.ts's, written from the one instant every
// liveness file takes.

/**
 * F14: garbage-collect stale commons entries (lastSeen older than
 * stalenessThreshold). Called opportunistically on read. A stale entry's
 * session is gone, so its follow-up queue goes with it. Every session that
 * reaches turn.start or turn.complete stamps a commons entry, owner or
 * reader (hooks/beat.ts's stampBeat), so this sweep collects the queue of an
 * unclaimed session as well.
 */
export async function gcStaleClaims(
  store: CommonsStore,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<void> {
  const allKeys = await store.keys();
  const keys = allKeys.filter((k) => k.startsWith(COMMONS_PREFIX));
  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) continue;
    const entry: CommonsEntry = raw as CommonsEntry;
    if (now - entry.lastSeen > stalenessThresholdMs) {
      await store.delete(key);
      await store.delete(followUpsKey(key.slice(COMMONS_PREFIX.length)));
    }
  }
}

/**
 * Every commons entry in the store, with no staleness filter and no
 * collection. Readers that want only live claims filter what comes back;
 * readers that exist to show a session whose heartbeat has stopped, the fleet
 * report among them, want the whole set. An entry whose shape does not hold is
 * skipped rather than returned, so no caller has to guard the fields again.
 */
export async function readAllEntries(store: CommonsStore): Promise<CommonsEntry[]> {
  const allKeys = await store.keys();
  const keys = allKeys.filter((k) => k.startsWith(COMMONS_PREFIX));
  const entries: CommonsEntry[] = [];
  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) continue;
    const entry = raw as CommonsEntry;
    if (typeof entry.sessionId !== "string") continue;
    if (!Array.isArray(entry.claims)) continue;
    if (typeof entry.lastSeen !== "number") continue;
    entries.push(entry);
  }
  return entries;
}

/**
 * Read all claims from all sessions (union).
 * Filters out stale sessions (lastSeen older than stalenessThreshold).
 * F14: also garbage-collects stale entries on read.
 */
export async function readAllClaims(
  store: CommonsStore,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<UnionedClaim[]> {
  // F14: opportunistic GC of stale entries
  try {
    await gcStaleClaims(store, stalenessThresholdMs, now);
  } catch { /* non-fatal */ }

  const claims: UnionedClaim[] = [];

  for (const entry of await readAllEntries(store)) {
    // Check liveness
    const lastSeen = entry.lastSeen;
    if (now - lastSeen > stalenessThresholdMs) {
      // Abandoned: skip
      continue;
    }

    // Union this session's claims
    for (const claim of entry.claims) {
      claims.push({
        resource: claim.resource,
        claimedAt: claim.claimedAt,
        holder: entry.sessionId,
      });
    }
  }

  return claims;
}

/**
 * Read the turn state of the live session holding a resource. The holder is
 * the same session commonsWinner resolves for every other reader, so a
 * contended resource reads consistently. A read only: stale entries are
 * skipped, never gc'd, and a missing or malformed entry is skipped too.
 * Returns null when no live entry claims the resource. An entry written by
 * an older plugin lacks the turn stamp, which normalizes to null. The
 * holder's workdir rides beside the stamp; a missing or empty one reads as
 * null too.
 */
export async function readHolderMeta(
  store: CommonsStore,
  resource: string,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<{ holder: string; turnStartedAt: number | null; workdir: string | null } | null> {
  const allKeys = await store.keys();
  const keys = allKeys.filter((k) => k.startsWith(COMMONS_PREFIX));
  const live: UnionedClaim[] = [];
  const entries = new Map<string, CommonsEntry>();

  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) continue;
    const entry: CommonsEntry = raw as CommonsEntry;
    if (typeof entry.sessionId !== "string") continue;
    if (!Array.isArray(entry.claims)) continue;
    if (typeof entry.lastSeen !== "number" || now - entry.lastSeen > stalenessThresholdMs) continue;

    for (const claim of entry.claims) {
      if (claim.resource !== resource) continue;
      live.push({ resource: claim.resource, claimedAt: claim.claimedAt, holder: entry.sessionId });
      entries.set(entry.sessionId, entry);
    }
  }

  const holder = commonsWinner(live, resource);
  if (holder === null) return null;
  const entry = entries.get(holder);
  if (!entry) return null;
  return {
    holder,
    turnStartedAt: typeof entry.turnStartedAt === "number" ? entry.turnStartedAt : null,
    workdir: typeof entry.workdir === "string" && entry.workdir !== "" ? entry.workdir : null,
  };
}

/**
 * Yield check: does any live competitor have an earlier claim on the same resource?
 * First-claim-wins: a session holds resource R if and only if no LIVE competitor
 * has an earlier claim on R, ordered by (claimedAt, then sessionId as tiebreaker).
 * Pure function over already-read claims - stays sync.
 */
export function shouldYieldCommons(
  claims: UnionedClaim[],
  resource: string,
  mySessionId: string,
): boolean {
  const myClaim = claims.find((c) => c.resource === resource && c.holder === mySessionId);
  if (!myClaim) return false; // Not a holder

  // Check if any live competitor has an earlier claim
  const competitors = claims.filter(
    (c) => c.resource === resource && c.holder !== mySessionId,
  );
  for (const competitor of competitors) {
    if (competitor.claimedAt < myClaim.claimedAt) {
      return true; // Yield to the earlier claim
    }
    if (
      competitor.claimedAt === myClaim.claimedAt &&
      compareHolders(competitor.holder, mySessionId) < 0
    ) {
      return true; // Tiebreaker: lexicographically smaller sessionId wins
    }
  }

  return false;
}

/**
 * Determine the winner (holder) of a resource among live claims.
 * Returns null if no live claim exists.
 * Pure function over already-read claims - stays sync.
 */
export function commonsWinner(
  claims: UnionedClaim[],
  resource: string,
): string | null {
  const resourceClaims = claims.filter((c) => c.resource === resource);
  if (resourceClaims.length === 0) return null;

  // Sort by (claimedAt, holder) - the winner is the first in this order
  resourceClaims.sort((a, b) => {
    if (a.claimedAt !== b.claimedAt) {
      return a.claimedAt - b.claimedAt;
    }
    return compareHolders(a.holder, b.holder);
  });

  return resourceClaims[0].holder;
}
