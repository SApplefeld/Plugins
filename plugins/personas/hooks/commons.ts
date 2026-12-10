// Commons: machine-global, cross-session coordination for personas sessions.
// Substrate: $.store (per plugin, global across sessions, async JSON values).
//
// Key layout: one writer per key. Each session owns `commons:<its-session-id>`.
// A reader enumerates keys(), filters to commons:*, reads every such key, and unions them.
//
// Arbitration: first-claim-wins (deterministic, total order by (claimedAt, sessionId)).
// Liveness: lastSeen refreshed on every heartbeat tick, by the claim refresh
// and by hooks/beat.ts's stamp, both from the tick's one instant. The stamp
// also writes the session's own liveness file, and a reader handed a
// LivenessReader takes the later of the entry's stamp and the file's. Every
// write of a session's own entry sets `livenessFile` to the lastSeen it
// writes beside it. Once every commons entry carries the two as equal
// numbers (livenessTurnedOver), a claim refresh writes nothing and the
// stamp writes the file alone where the session's own entry is present.
// The stamp still writes the store where that entry is absent, where the
// session has no file path, or where its file write rejects.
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
  livenessFile?: number; // the lastSeen a build that reads liveness files beside the store (livenessReaderOf) wrote with it; absent in an older build's entry, and unequal to lastSeen once an older build writes over a newer one's entry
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
 * on. The wrapper keeps no state of its own, so `state` carries all of it.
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

// --- Liveness file ---

// The folder under the home each session's liveness file sits in, beside
// the record body folder.
export const LIVENESS_DIR = ".claude/agentic-liveness";

// A session id a liveness path may be built from: 1 to 120 ASCII letters,
// digits, underscores and hyphens, so no id carries a separator, a dot or a
// drive letter. It mirrors isBodyFolderName in hooks/record-bodies.ts with a
// length bound, spelled here because that module imports this one.
const LIVENESS_SESSION_ID = /^[A-Za-z0-9_-]{1,120}$/;
function isLivenessSessionId(sessionId: unknown): sessionId is string {
  return typeof sessionId === "string" && LIVENESS_SESSION_ID.test(sessionId);
}

/**
 * One session's liveness file, written whole by that session alone
 * (hooks/beat.ts's stamp): the fields its commons entry carries beside its
 * claims, from the same instant.
 */
export interface LivenessFile {
  sessionId: string;
  lastSeen: number;
  turnStartedAt: number | null;
  agentRunningSince: number | null;
  workdir: string;
  cacheWarmUntil: number | null;
  inboxDrainedAt: number | null;
  controllerTickMs: number;
  heartbeatMs: number;
}

// The fields besides lastSeen that a reader takes as one set from whichever
// of the entry and the file was stamped later.
const LIVENESS_FIELDS = ["turnStartedAt", "agentRunningSince", "workdir", "cacheWarmUntil", "inboxDrainedAt", "controllerTickMs", "heartbeatMs"] as const;

/**
 * What one liveness read answers. "file": the file parsed and holds a
 * numeric lastSeen, its parsed value in `file`. "absent": no file, no path,
 * or an unreadable file whose modification time is outside the stale window
 * or cannot be read. "unreadable": the file exists, cannot be read as a
 * stamp, and was modified inside the stale window, which only a live writer
 * caught mid-write leaves. "unknown": the read cannot tell whether a file
 * exists, because the home read or the existence check rejected; a session
 * that stamps only its file would otherwise read as dead.
 */
export type LivenessReading =
  | { kind: "file"; file: Partial<LivenessFile> & { lastSeen: number } }
  | { kind: "absent" }
  | { kind: "unreadable" }
  | { kind: "unknown" };

/** One session's liveness read, against the caller's stale window and clock. */
export type LivenessReader = (sessionId: string, staleAfterMs: number, now: number) => Promise<LivenessReading>;

/**
 * What a liveness read goes through: the home folder and three file calls,
 * the members of hooks/host.ts's PluginHost of the same names.
 */
export interface LivenessHost {
  getHome(): Promise<string | undefined>;
  readFile(path: string): Promise<string>;
  fileExists(path: string): Promise<boolean>;
  statFile(path: string): Promise<{ mtimeMs: number }>;
}

/**
 * The path of `sessionId`'s liveness file under `home`, or null where the
 * id fails LIVENESS_SESSION_ID. Every liveness path is built here.
 */
export function livenessFilePath(home: string, sessionId: string): string | null {
  if (!isLivenessSessionId(sessionId)) return null;
  return `${home}/${LIVENESS_DIR}/${sessionId}.json`;
}

// The home the host names, trimmed and with no trailing separator, or null
// where it names none. A home read that rejects rejects here, so the caller
// can tell a home it could not read from a host that names none, whose
// sessions stay on the store stamp (hooks/beat.ts's stampLivenessFile). It
// follows homeDirOf in hooks/beat.ts, spelled here because that module
// imports this one.
async function livenessHomeOf(host: Pick<LivenessHost, "getHome">): Promise<string | null> {
  const home: unknown = await host.getHome();
  if (typeof home !== "string" || home.trim().length === 0) return null;
  return home.trim().replace(/[/\\]+$/, "");
}

const ABSENT: LivenessReading = { kind: "absent" };
const UNKNOWN: LivenessReading = { kind: "unknown" };

/**
 * Reads `sessionId`'s liveness file under `home`. An id that gives no path,
 * or a null home, answers absent with no file call. A file that does not
 * exist answers absent, and an existence check that rejects answers
 * unknown. A file whose read rejects, whose text does not parse
 * as JSON, or which parses and holds no numeric lastSeen is unreadable: it
 * answers "unreadable" where its modification time is at most `staleAfterMs`
 * before `now` or at most `staleAfterMs` after it, and absent where it is
 * outside that span or its stat rejects. The span runs on both sides because
 * a caller takes `now` before it reads, so a write the read catches mid-way
 * lands after `now`. Never rejects.
 */
export async function readLivenessFile(
  host: Pick<LivenessHost, "readFile" | "fileExists" | "statFile">,
  home: string | null,
  sessionId: string,
  staleAfterMs: number,
  now: number,
): Promise<LivenessReading> {
  const path = home === null ? null : livenessFilePath(home, sessionId);
  if (path === null) return ABSENT;
  try {
    if (!await host.fileExists(path)) return ABSENT;
  } catch {
    return UNKNOWN;
  }
  try {
    const parsed: unknown = JSON.parse(await host.readFile(path));
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed) && typeof (parsed as { lastSeen?: unknown }).lastSeen === "number") {
      return { kind: "file", file: parsed as Partial<LivenessFile> & { lastSeen: number } };
    }
  } catch { /* unreadable: the modification time below decides */ }
  try {
    const stat = await host.statFile(path);
    const mtimeMs: unknown = stat?.mtimeMs;
    const age = typeof mtimeMs === "number" ? now - mtimeMs : NaN;
    if (Math.abs(age) <= staleAfterMs) return { kind: "unreadable" };
  } catch { /* a stat that rejects leaves the file absent */ }
  return ABSENT;
}

/**
 * A LivenessReader over `host`. The home is read once, at the first id that
 * passes LIVENESS_SESSION_ID, and kept for the reader's life, so a caller
 * builds one reader per read pass. Each reading is kept for the reader's life
 * too, keyed by session id, stale window and clock, so a pass that judges a
 * session twice at one window and instant, as readAllClaims does, reads its
 * file once. An id that fails the pattern costs no call at all. A home read
 * that rejects answers unknown for every id that passes the pattern, with no
 * file call. Never rejects.
 */
export function livenessReaderOf(host: LivenessHost): LivenessReader {
  let home: Promise<string | null> | undefined;
  const readings = new Map<string, Promise<LivenessReading>>();
  return async (sessionId: string, staleAfterMs: number, now: number): Promise<LivenessReading> => {
    if (!isLivenessSessionId(sessionId)) return ABSENT;
    const key = `${sessionId}|${staleAfterMs}|${now}`;
    let reading = readings.get(key);
    if (reading === undefined) {
      if (home === undefined) home = livenessHomeOf(host);
      reading = home.then((dir) => readLivenessFile(host, dir, sessionId, staleAfterMs, now), () => UNKNOWN);
      readings.set(key, reading);
    }
    return reading;
  };
}

/**
 * `entry` as a liveness reader sees it, a copy where the file changes it and
 * the entry itself where it does not. A file that parsed gives lastSeen the
 * greater of the two stamps, the file's taken as no later than `now`, and the
 * seven LIVENESS_FIELDS come as one set from the later, the file's where the
 * two are equal; a field the later
 * stamp lacks is absent. The store's own lastSeen is taken as it is. An
 * unreadable file modified within `staleAfterMs` of `now` on either side,
 * and a read that cannot tell whether the file
 * exists, give lastSeen the reading instant `now` and keep the entry's other
 * fields. An absent file, a null reader, an entry with no
 * string sessionId, and a reader that rejects keep the entry as it is.
 */
async function withLivenessFile(
  entry: CommonsEntry,
  liveness: LivenessReader | null,
  staleAfterMs: number,
  now: number,
): Promise<CommonsEntry> {
  if (liveness === null || typeof entry.sessionId !== "string") return entry;
  let reading: LivenessReading;
  try {
    reading = await liveness(entry.sessionId, staleAfterMs, now);
  } catch {
    return entry;
  }
  if (reading.kind === "absent") return entry;
  if (reading.kind === "unreadable" || reading.kind === "unknown") return { ...entry, lastSeen: now };
  const storeSeen = typeof entry.lastSeen === "number" ? entry.lastSeen : -Infinity;
  const fileSeen = Math.min(reading.file.lastSeen, now);
  // A tie goes to the file. After turnover a claim or release write stamps
  // the store at the instant of the stamp that follows it, and only the file
  // carries the session's current set of the seven fields.
  if (fileSeen < storeSeen) return entry;
  const out: CommonsEntry = { ...entry, lastSeen: fileSeen };
  const fields = out as unknown as Record<string, unknown>;
  const file = reading.file as Record<string, unknown>;
  for (const field of LIVENESS_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(file, field)) fields[field] = file[field];
    else delete fields[field];
  }
  return out;
}

// Whether one `commons:` value reads as a commons entry, by the three tests
// readAllEntries applies, and carries `livenessFile` equal to its lastSeen.
// An older build writes the whole entry back with lastSeen moved and
// `livenessFile` kept, so a missing, non-numeric or unequal marker reads as
// an older build's write. A value failing any test lacks the field. It
// follows carriesRecordBodies in hooks/record-bodies.ts, spelled here
// because that module imports this one.
function carriesLivenessFile(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const entry = value as { sessionId?: unknown; claims?: unknown; lastSeen?: unknown; livenessFile?: unknown };
  return typeof entry.sessionId === "string"
    && Array.isArray(entry.claims)
    && typeof entry.lastSeen === "number"
    && typeof entry.livenessFile === "number"
    && entry.livenessFile === entry.lastSeen;
}

// How many turnover reads through one memo pass before the memo forgets the
// keys it has seen and reads every key again, so a session that resumed on
// an older build under an id already seen turns the store stamp back on
// within this many reads.
export const LIVENESS_FULL_READ_EVERY = 20;

/**
 * What livenessTurnedOver remembers between its reads in one session: the
 * `commons:` keys it has read carrying `livenessFile`, and the reads since
 * the memo last forgot them. Process memory only; the caller owns the
 * object, since the turnover read keeps no state of its own.
 */
export interface LivenessTurnoverMemo {
  seen: Set<string>;
  reads: number;
}

export function createLivenessTurnoverMemo(): LivenessTurnoverMemo {
  return { seen: new Set(), reads: 0 };
}

/**
 * Whether every key under the `commons:` prefix holds a value that reads as
 * a commons entry carrying `livenessFile`, so every session the store names
 * reads liveness files and none takes lastSeen from the store alone. A store
 * with no such key answers yes. The keys are read here rather than through
 * readAllEntries, which passes over a value that is not an entry where this
 * test must count it as lacking, and the answer is no at the first key that
 * lacks it. The store's keys are listed at every read. With a memo, a key
 * the memo has seen carrying the field is not read again, a key read
 * carrying it joins the memo, and every LIVENESS_FULL_READ_EVERY-th read
 * forgets the memo first and reads every key; without one, every key is
 * read. A store read that throws answers no. Never throws.
 */
export async function livenessTurnedOver(store: CommonsStore, memo?: LivenessTurnoverMemo): Promise<boolean> {
  try {
    if (memo !== undefined) {
      memo.reads += 1;
      if (memo.reads >= LIVENESS_FULL_READ_EVERY) {
        memo.seen.clear();
        memo.reads = 0;
      }
    }
    for (const key of await store.keys()) {
      if (!key.startsWith(COMMONS_PREFIX) || memo?.seen.has(key)) continue;
      if (!carriesLivenessFile(await store.get(key))) return false;
      memo?.seen.add(key);
    }
    return true;
  } catch {
    return false;
  }
}

// The claim a persona's owner holds is `persona:<name>`, as PERSONA_PREFIX
// in hooks/operator.ts spells it; spelled here because this module imports
// nothing at run time.
const PERSONA_CLAIM_PREFIX = "persona:";

/**
 * One `commons:` key whose value lacks the liveness mark, as
 * commonsEntriesLackingLiveness answers it. A value with a string
 * `sessionId` and an array `claims` reads as an entry and carries its
 * `sessionId` and `personas`, the names its claims hold under `persona:` in
 * claim order, with `workdir` where the value holds it as a string and
 * `lastSeen` where it holds a finite number. Any other value carries its
 * key alone.
 */
export interface LivenessLack {
  key: string;
  sessionId?: string;
  personas?: string[];
  workdir?: string;
  lastSeen?: number;
}

/**
 * The `commons:` keys whose values fail carriesLivenessFile, in sorted key
 * order, each with what names its session (LivenessLack). These are the
 * entries that keep livenessTurnedOver answering no. A value that does
 * not read as an entry, a string `sessionId` and an array `claims` as
 * readAllEntries tests, is answered with its key alone. A `lastSeen` is
 * taken only where it is a finite number. Every key is read, with no memo.
 * Throws where a store read throws.
 */
export async function commonsEntriesLackingLiveness(store: CommonsStore): Promise<LivenessLack[]> {
  const keys = (await store.keys()).filter((key) => key.startsWith(COMMONS_PREFIX)).sort();
  const lacking: LivenessLack[] = [];
  for (const key of keys) {
    const value = await store.get(key);
    if (carriesLivenessFile(value)) continue;
    const entry = value !== null && typeof value === "object"
      ? (value as { sessionId?: unknown; claims?: unknown; workdir?: unknown; lastSeen?: unknown })
      : null;
    if (entry === null || typeof entry.sessionId !== "string" || !Array.isArray(entry.claims)) {
      lacking.push({ key });
      continue;
    }
    const personas: string[] = [];
    for (const claim of entry.claims as unknown[]) {
      const resource = claim !== null && typeof claim === "object" ? (claim as { resource?: unknown }).resource : undefined;
      if (typeof resource === "string" && resource.startsWith(PERSONA_CLAIM_PREFIX)) personas.push(resource.slice(PERSONA_CLAIM_PREFIX.length));
    }
    const lack: LivenessLack = { key, sessionId: entry.sessionId, personas };
    if (typeof entry.workdir === "string") lack.workdir = entry.workdir;
    if (typeof entry.lastSeen === "number" && Number.isFinite(entry.lastSeen)) lack.lastSeen = entry.lastSeen;
    lacking.push(lack);
  }
  return lacking;
}

// The sorted lacking keys the controller tick last recorded, as JSON, null
// before the first. Module memory, so a reload of the hook code clears it.
let livenessLackRecorded: string | null = null;

/**
 * Whether the sorted `keys` differ from the list of lacking keys last
 * recorded, and if so, notes them as recorded. Every list, the empty one
 * among them, is noted, so a set that empties and returns answers yes
 * again. The controller tick records the liveness-lack decision only when
 * this answers true.
 */
export function livenessLackChanged(keys: readonly string[]): boolean {
  const sorted = JSON.stringify([...keys].sort());
  if (sorted === livenessLackRecorded) return false;
  livenessLackRecorded = sorted;
  return true;
}

// How long a liveness file whose session has no commons key stays on disk
// before the owner's sweep hands it to bin/remove-liveness-files.mjs, which
// holds the same bound as its own.
export const LIVENESS_ORPHAN_MS = 24 * 60 * 60 * 1000;

/**
 * What the sweep lists the liveness folder through: the home and the folder
 * listing, the members of hooks/host.ts's PluginHost of the same names.
 */
export interface LivenessListHost {
  getHome(): Promise<string | undefined>;
  listDir(path: string): Promise<unknown>;
}

/**
 * The liveness files the owner's sweep hands to
 * bin/remove-liveness-files.mjs, with the folder they sit in. A file is one
 * whose listing entry is a plain file named `<id>.json` for an id passing
 * LIVENESS_SESSION_ID, whose `mtimeMs` is more than LIVENESS_ORPHAN_MS
 * before `now`, and whose id has no `commons:` key in the store. The store's
 * keys are read only where the listing holds a file that old. Null where
 * nothing is to be removed for a reason other than the files themselves: a
 * home that does not resolve, a listing that rejects (a folder that does not
 * exist among them) or a store read that throws. Never throws.
 */
export async function orphanLivenessFiles(
  host: LivenessListHost,
  store: CommonsStore,
  now: number,
): Promise<{ folder: string; names: string[] } | null> {
  try {
    const home = await livenessHomeOf(host);
    if (home === null) return null;
    const folder = `${home}/${LIVENESS_DIR}`;
    let entries: unknown;
    try {
      entries = await host.listDir(folder);
    } catch {
      return null;
    }
    if (!Array.isArray(entries)) return null;
    const idOf = (name: unknown): string | null =>
      typeof name === "string" && name.endsWith(".json") && isLivenessSessionId(name.slice(0, -5)) ? name.slice(0, -5) : null;
    const old = entries.filter((entry: { name?: unknown; kind?: unknown; mtimeMs?: unknown }) =>
      entry !== null && typeof entry === "object" && entry.kind === "file" && idOf(entry.name) !== null
      && typeof entry.mtimeMs === "number" && now - entry.mtimeMs > LIVENESS_ORPHAN_MS) as { name: string }[];
    if (old.length === 0) return { folder, names: [] };
    const held = new Set((await store.keys()).filter((key) => key.startsWith(COMMONS_PREFIX)).map((key) => key.slice(COMMONS_PREFIX.length)));
    return { folder, names: old.map((entry) => entry.name).filter((name) => !held.has(idOf(name) as string)) };
  } catch {
    return null;
  }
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
 * workdir; without it, whatever the entry already carries is kept. Where the
 * store has turned over (livenessTurnedOver), the store is written only where
 * the claim is new or the entry is absent: a refresh of a claim the entry
 * holds writes nothing, since the session's liveness file carries its stamp.
 * Answers the turnover answer it read, so a caller that stamps next from the
 * same instant hands it to hooks/beat.ts's stampBeat rather than reading the
 * store's commons keys a second time. `memo` is the session's
 * livenessTurnedOver memo; without one every commons key is read.
 */
export async function claimResource(
  store: CommonsStore,
  resource: string,
  mySessionId: string,
  now: number = Date.now(),
  meta?: CommonsMeta,
  memo?: LivenessTurnoverMemo,
): Promise<boolean> {
  const turnedOver = await livenessTurnedOver(store, memo);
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
  existing.livenessFile = existing.lastSeen;
  if (turnedOver && raw && existingClaim) return turnedOver;

  // Write back (we own this key, no race)
  await store.set(key, existing);
  await markRecordBodiesSince(store, now);
  return turnedOver;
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
 * Writes the store whether or not it has turned over, since the claims change.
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
  existing.livenessFile = existing.lastSeen;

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
 * unclaimed session as well. An entry's lastSeen is the later of its own and
 * its liveness file's where `liveness` is a reader; null reads the store
 * alone and is for unit suites, since a store-only reader collects a live
 * session that stamps only its file.
 */
export async function gcStaleClaims(
  store: CommonsStore,
  liveness: LivenessReader | null,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<void> {
  const allKeys = await store.keys();
  const keys = allKeys.filter((k) => k.startsWith(COMMONS_PREFIX));
  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) continue;
    const entry = await withLivenessFile(raw as CommonsEntry, liveness, stalenessThresholdMs, now);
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
 * With a `liveness` reader each entry carries the later of its own stamp and
 * its liveness file's, as withLivenessFile states; the stale window and
 * clock bound an unreadable file's modification time. Null reads the store
 * alone, for unit suites.
 */
export async function readAllEntries(
  store: CommonsStore,
  liveness: LivenessReader | null,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<CommonsEntry[]> {
  const allKeys = await store.keys();
  const keys = allKeys.filter((k) => k.startsWith(COMMONS_PREFIX));
  const entries: CommonsEntry[] = [];
  for (const key of keys) {
    const raw = await store.get(key);
    if (!raw) continue;
    const stored = raw as CommonsEntry;
    if (typeof stored.sessionId !== "string") continue;
    if (!Array.isArray(stored.claims)) continue;
    const entry = await withLivenessFile(stored, liveness, stalenessThresholdMs, now);
    if (typeof entry.lastSeen !== "number") continue;
    entries.push(entry);
  }
  return entries;
}

/**
 * Read all claims from all sessions (union).
 * Filters out stale sessions (lastSeen older than stalenessThreshold), each
 * entry's lastSeen read through `liveness` as readAllEntries reads it.
 * F14: also garbage-collects stale entries on read, through the same reader.
 */
export async function readAllClaims(
  store: CommonsStore,
  liveness: LivenessReader | null,
  stalenessThresholdMs: number = DEFAULT_STALE_AFTER_MS,
  now: number = Date.now(),
): Promise<UnionedClaim[]> {
  // F14: opportunistic GC of stale entries
  try {
    await gcStaleClaims(store, liveness, stalenessThresholdMs, now);
  } catch { /* non-fatal */ }

  const claims: UnionedClaim[] = [];

  for (const entry of await readAllEntries(store, liveness, stalenessThresholdMs, now)) {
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
 * null too. Each entry is read through `liveness` as readAllEntries reads
 * it, so the stamp and workdir come from the later of the entry and its
 * liveness file. Null reads the store alone, for unit suites.
 */
export async function readHolderMeta(
  store: CommonsStore,
  liveness: LivenessReader | null,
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
    const stored: CommonsEntry = raw as CommonsEntry;
    if (typeof stored.sessionId !== "string") continue;
    if (!Array.isArray(stored.claims)) continue;
    if (!stored.claims.some((claim) => claim.resource === resource)) continue;
    const entry = await withLivenessFile(stored, liveness, stalenessThresholdMs, now);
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
