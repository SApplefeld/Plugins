// beat.ts: one instant for every liveness file. stampBeat takes the instant
// its caller read and writes the five files a session's liveness is read
// from, each stamped with that one time: the sidecar heartbeat the claim at
// session start and a reader's promotion check read, the supervisor's own
// heartbeat file where the launcher named one, the session's commons entry,
// the session's own liveness file under the home's agentic-liveness folder
// (hooks/commons.ts's livenessFilePath), and the meter beat file
// `memq meter-drain` carries to the memory database.
// The heartbeat tick, turn.start and turn.complete each call it once, so a
// reader comparing two of the files never finds them a tick apart.
//
// No `import $` and no side effects at load. The engine's loader follows `$`
// only into functions declared in hooks/index.ts and refuses the whole module
// where `$` crosses an import, so this file takes a BeatHost that
// hooks/index.ts builds over `$`, as the seam and the catalog do.
//
// Each write is its own act with its own catch. A file that cannot be
// written costs that file alone and never the other four, and nothing here
// throws into a tick or a turn handler. The claim writes are not here: a
// claim is an act of taking a persona, not a beat, and hooks/index.ts keeps
// writeClaimDirect and the claim refreshes as they are.

import type { PluginHost } from "./host";
import { commonsKey, livenessFilePath, livenessTurnedOver, markRecordBodiesSince, type CommonsEntry, type CommonsStore, type LivenessFile, type LivenessTurnoverMemo } from "./commons";
import { METER_DIR, meterBeatText } from "./cost-ledger";
import { segment } from "./decision-journal";

// One persona's entry in the heartbeat sidecar. turnStartedAt is the owner's
// clock at turn.start while a turn runs and null between turns: a reader
// session in the same work directory reads it to tell a sender how long the
// owner's turn has held their pending record.
export type HeartbeatEntry = { sessionId: string; epoch: number; lastSeen: number; turnStartedAt?: number | null };

// What the beat needs from the host: the three file calls and the home for
// the sidecar, the supervisor file, the liveness file and the meter folder;
// the commons store; the liveness file's failure count; and the meter's own
// bounded write and its failure decision, which stay in hooks/index.ts
// because the turn line shares them.
export type BeatHost = Pick<PluginHost, "readFile" | "writeFile" | "fileExists" | "getHome"> & {
  // hooks/index.ts's commonsStoreOf over `$`.
  store: CommonsStore;
  // Counts one liveness file write that rejected, for the cost summary.
  livenessFileFailed(): void;
  // The session's hooks/commons.ts livenessTurnedOver memo, held in process
  // memory by hooks/index.ts; absent, the stamp reads every commons key.
  livenessTurnover?: LivenessTurnoverMemo;
  // One whole-file meter write bounded at the meter's own timeout. Resolves
  // null once the write finished within the bound, or the failure reason the
  // meter's decision carries; it never rejects. `onWriteSettled` runs when
  // the engine's write itself settles, which may be after the bound answered.
  writeMeterFile(file: string, text: string, onWriteSettled: () => void): Promise<string | null>;
  // The meter's once-a-day failure decision, cause write.
  meterFailed(reason: string): void;
};

// The session facts every liveness file carries, and the meter beat's own
// in-flight flag and last turn id, read and written on the session record
// hooks/index.ts holds.
export type BeatSession = {
  persona: string;
  mySessionId: string;
  myEpoch: number;
  isOwner: boolean;
  turnStartedAt: number | null;
  // The instant the heartbeat tick's reading first found a top-level agent
  // running, or null where its latest reading found none; stampCommons
  // writes it into the entry, and the coordinator's fleet reading reads a
  // session carrying it as busy rather than idle.
  agentRunningSince: number | null;
  workdir: string;
  // The launch directory session.start resolved, "" until one is known.
  memqLaunchDir: string;
  // The instant the prompt cache is read as warm until, or null where no
  // main request has been stamped; stampCommons writes it into the entry.
  cacheWarmUntil: number | null;
  // The instant the inbox drain last settled while it held the slot, or the
  // owner's own turn last ended, or null where neither has; stampCommons
  // writes it into the entry, and the coordinator's fleet reading ages it to
  // tell a wedged delivery.
  inboxDrainedAt: number | null;
  // The controller tick and heartbeat cadences this session runs on;
  // stampCommons writes both into the entry, so that reading ages the stamp
  // on the persona's own figures rather than the roster's or its own.
  controllerTickMs: number;
  heartbeatMs: number;
  meterBeatInFlight: boolean;
  meterLastTurnId: string;
};

// Where the sidecar and the supervisor file sit: the sidecar path the
// session resolved, and the supervisor's path, or "" where no launcher named
// one or where the caller has already written it from the same instant.
export type BeatFiles = { sidecarPath: string; supervisorPath: string };

// The directory a session's store and yield log resolve against, the
// heartbeat sidecar too where no launcher names its path, and the workdir
// its commons entry publishes: the launch directory where one is known, else
// the session's working directory. session.start fires again on a reload of
// the plugin's code with whatever cwd the session has moved to, so the
// working directory alone would carry the store away from where the
// supervisor and a coordinator read it. hooks/index.ts's anchorDirOf and
// stampCommons below both read it, so both writers of the commons entry's
// workdir publish one directory.
export function launchDirOf(sess: Pick<BeatSession, "memqLaunchDir" | "workdir">): string {
  return sess.memqLaunchDir !== "" ? sess.memqLaunchDir : sess.workdir;
}

// Whether a session id can key a metered row. "pending" is the placeholder
// before $.session.id answers, and every session sharing it would collide.
export function meterSessionKnown(sessionId: string): boolean {
  return typeof sessionId === "string" && sessionId.length > 0 && sessionId !== "pending";
}

// The home directory the host names, trimmed and with no trailing separator,
// or null where it names none or its read rejects. The meter folder and the
// record body files (hooks/record-bodies.ts) both sit under it.
export async function homeDirOf(host: Pick<PluginHost, "getHome">): Promise<string | null> {
  let home: unknown;
  try {
    home = await host.getHome();
  } catch {
    home = undefined;
  }
  if (typeof home !== "string" || home.trim().length === 0) return null;
  return home.trim().replace(/[/\\]+$/, "");
}

// The spool folder under the home the host names, or null where it names
// none.
export async function meterDirOf(host: Pick<PluginHost, "getHome">): Promise<string | null> {
  const home = await homeDirOf(host);
  return home === null ? null : `${home}/${METER_DIR}`;
}

// The session's beat file name in the spool folder. The session id passes
// through the decision journal's segment guard, the one place an id becomes
// part of a path under the home.
export function meterBeatFileName(sessionId: string): string {
  return `beat-${segment(sessionId)}.json`;
}

// The sidecar's whole-file read-modify-write of this persona's entry. The
// sidecar has no lock, and every persona launched in one working directory
// reads the whole file, sets its own entry and writes the whole file back.
// Two such writes landing together each revert the other's entry. So the
// write is read back, and where this session's entry is missing, or still
// names this session with a lastSeen other than the one just written, it is
// written once more over what the read returned, at the same instant. That
// recovers the lost update, and the second write lands later than the
// colliding one did. An entry naming another session is left alone: that is
// a takeover, and the heartbeat tick's ownership check is what answers it.
async function writeSidecar(host: BeatHost, sess: BeatSession, path: string, at: number): Promise<void> {
  const hb: Record<string, HeartbeatEntry> =
    await host.fileExists(path)
      ? (JSON.parse(await host.readFile(path)) as Record<string, HeartbeatEntry>)
      : {};
  const entry: HeartbeatEntry = { sessionId: sess.mySessionId, epoch: sess.myEpoch, lastSeen: at, turnStartedAt: sess.turnStartedAt };
  hb[sess.persona] = entry;
  await host.writeFile(path, JSON.stringify(hb, null, 2));
  let after: Record<string, HeartbeatEntry> | null = null;
  try {
    const parsed: unknown = await host.fileExists(path) ? JSON.parse(await host.readFile(path)) : {};
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) after = parsed as Record<string, HeartbeatEntry>;
  } catch { /* the read-back failed; the write above stands */ }
  if (after === null) return;
  const mine = after[sess.persona];
  const lost = mine === undefined || mine === null || (mine.sessionId === sess.mySessionId && mine.lastSeen !== at);
  if (!lost) return;
  after[sess.persona] = { ...entry };
  await host.writeFile(path, JSON.stringify(after, null, 2));
}

// The supervisor's heartbeat file, which only this session writes:
// { sessionId, lastSeen, turnStartedAt }. bin/supervise-poll.mjs reads
// exactly those field names and checks sessionId against the child it
// launched. The file has one writer, so it is written whole with no read,
// merge or lock. Exported for the heartbeat tick, which writes it as its
// first act from the tick's instant, ahead of any store read, and then hands
// stampBeat no supervisor path; the write's catch is the caller's, as it is
// inside stampBeat.
export async function stampSupervisorFile(host: Pick<BeatHost, "writeFile">, sess: Pick<BeatSession, "mySessionId" | "turnStartedAt">, at: number, path: string): Promise<void> {
  await host.writeFile(path, JSON.stringify({ sessionId: sess.mySessionId, lastSeen: at, turnStartedAt: sess.turnStartedAt }));
}

// The session's own commons entry: its turn state, its launch directory as
// the workdir, its cache warm-until instant, its inbox drain's last settle
// and the tick and heartbeat cadences it runs on stamped onto it and its
// lastSeen refreshed, its claims left as they are. A session that never held
// ownership never drains and ends no owner turn, so its entry carries null.
// One that yielded ownership keeps the stamp of its last owned drain.
// Creates the entry with no claims when absent. One process writes this key,
// but the claim writes in hooks/commons.ts and this stamp each
// read-modify-write it across an await, ordered by the event loop rather
// than by a lock.
async function stampCommonsEntry(store: CommonsStore, sess: BeatSession, at: number): Promise<void> {
  const key = commonsKey(sess.mySessionId);
  const raw = await store.get(key);
  const existing: CommonsEntry = raw
    ? (raw as CommonsEntry)
    : { sessionId: sess.mySessionId, lastSeen: at, claims: [], turnStartedAt: null, workdir: "" };
  existing.turnStartedAt = sess.turnStartedAt;
  existing.agentRunningSince = sess.agentRunningSince;
  existing.workdir = launchDirOf(sess);
  existing.cacheWarmUntil = sess.cacheWarmUntil;
  existing.inboxDrainedAt = sess.inboxDrainedAt;
  existing.controllerTickMs = sess.controllerTickMs;
  existing.heartbeatMs = sess.heartbeatMs;
  existing.recordBodies = 1;
  existing.lastSeen = at;
  existing.livenessFile = existing.lastSeen;
  await store.set(key, existing);
  await markRecordBodiesSince(store, at);
}

// The fields the commons entry and the liveness file both carry, from the
// instant `at`.
function livenessFileOf(sess: BeatSession, at: number): LivenessFile {
  return {
    sessionId: sess.mySessionId,
    lastSeen: at,
    turnStartedAt: sess.turnStartedAt,
    agentRunningSince: sess.agentRunningSince,
    workdir: launchDirOf(sess),
    cacheWarmUntil: sess.cacheWarmUntil,
    inboxDrainedAt: sess.inboxDrainedAt,
    controllerTickMs: sess.controllerTickMs,
    heartbeatMs: sess.heartbeatMs,
  };
}

// The session's own liveness file, which only this session writes: the
// commons entry's stamped fields from the same instant. It has one writer,
// so it is written whole with no read, merge or lock, as the supervisor's
// file is. A session whose id is not yet known, whose id gives no path or
// whose home does not resolve writes none and stays on the store stamp
// alone. A write that rejects is counted through the host and never thrown.
// Answers whether the file was written.
async function stampLivenessFile(host: BeatHost, sess: BeatSession, at: number): Promise<boolean> {
  if (!meterSessionKnown(sess.mySessionId)) return false;
  const home = await homeDirOf(host);
  const path = home === null ? null : livenessFilePath(home, sess.mySessionId);
  if (path === null) return false;
  try {
    await host.writeFile(path, JSON.stringify(livenessFileOf(sess, at)));
    return true;
  } catch {
    host.livenessFileFailed();
    return false;
  }
}

// Whether the session's own store entry is present. A read that rejects
// answers no, so the stamp writes the store and that write's own fault
// reaches the caller.
async function ownEntryPresent(store: CommonsStore, sessionId: string): Promise<boolean> {
  try {
    return Boolean(await store.get(commonsKey(sessionId)));
  } catch {
    return false;
  }
}

// The commons stamp from one instant. Where the store has not turned over
// (hooks/commons.ts's livenessTurnedOver), the session's store entry and
// then its liveness file, the file written whether or not the store write
// landed. Where it has and the session's own entry is present, the file
// alone; a session with no file path, or whose file write rejects, writes its
// store entry in the same stamp, so it stays visible. `turnedOver` is the
// answer a claim refresh read at the same instant, read here where it is
// undefined. A store write that rejects still rejects to the caller.
async function stampCommons(host: BeatHost, sess: BeatSession, at: number, turnedOver: boolean | undefined): Promise<void> {
  const fileOnly = (turnedOver ?? await livenessTurnedOver(host.store, host.livenessTurnover)) && await ownEntryPresent(host.store, sess.mySessionId);
  if (!fileOnly) {
    try {
      await stampCommonsEntry(host.store, sess, at);
    } finally {
      await stampLivenessFile(host, sess, at);
    }
    return;
  }
  if (!await stampLivenessFile(host, sess, at)) await stampCommonsEntry(host.store, sess, at);
}

// Rewrites this session's meter beat file. At most one beat write is in
// flight: a beat asked for while the engine's write of an earlier one has
// not settled is dropped, and the next call writes once that write settles.
// The flag is read and set before the first await on the write, and cleared
// only when the engine's write itself settles, never when the bound answers
// the caller first, so a write that stalls holds back every later beat
// rather than gaining a new write each call. The write is one whole-file
// write, since $.fs has no rename. Never throws.
async function writeMeterBeat(host: BeatHost, sess: BeatSession, at: number): Promise<void> {
  if (!meterSessionKnown(sess.mySessionId) || sess.meterBeatInFlight) return;
  const dir = await meterDirOf(host);
  if (dir === null) {
    host.meterFailed("no home directory, so the beat was not written");
    return;
  }
  // Read again past the home read, where an earlier call can have started
  // its write.
  if (sess.meterBeatInFlight) return;
  sess.meterBeatInFlight = true;
  let started = false;
  try {
    const file = `${dir}/${meterBeatFileName(sess.mySessionId)}`;
    const text = meterBeatText({
      sessionId: sess.mySessionId,
      persona: sess.persona,
      cwd: sess.workdir,
      beatAt: at,
      lastTurnId: sess.meterLastTurnId.length > 0 ? sess.meterLastTurnId : null,
      turnOpen: sess.turnStartedAt !== null,
    });
    started = true;
    const failure = await host.writeMeterFile(file, text, () => {
      sess.meterBeatInFlight = false;
    });
    if (failure !== null) host.meterFailed(failure);
  } catch {
    // A throw before the write started leaves no write to clear the flag.
    if (!started) sess.meterBeatInFlight = false;
    host.meterFailed("the beat file was not written: its text could not be built");
  }
}

// Stamps every liveness file from the one instant `at`. The supervisor file
// first, where a path is set, since it is what the supervisor reads for
// liveness; then the sidecar, for the owner alone, since a reader stamping
// it would mask the holder's staleness and make its own promotion check
// compare the holder to itself; then the commons entry and the liveness file,
// owner or reader; then the meter beat, whose write is bounded by the host's own meter timeout and
// never rejects, so a spool that stalls holds a caller for that bound at
// most, once: a beat asked for while that write is still pending is dropped
// and waits for nothing. Every write has landed, or given up, when this
// resolves, so a caller's later writes never race a stamp of its own. The
// beat file's `turnOpen` reads the open turn off `turnStartedAt`, which the
// caller derives before stamping. `turnedOver` is the store turnover answer
// a claim refresh at the same instant read (hooks/commons.ts's
// claimResource), or undefined where the commons stamp reads it itself.
export async function stampBeat(host: BeatHost, sess: BeatSession, at: number, files: BeatFiles, turnedOver?: boolean): Promise<void> {
  if (files.supervisorPath !== "") {
    try { await stampSupervisorFile(host, sess, at, files.supervisorPath); } catch { /* the supervisor file was not written; the other files still are */ }
  }
  if (sess.isOwner) {
    try { await writeSidecar(host, sess, files.sidecarPath, at); } catch { /* the sidecar was not written; the other files still are */ }
  }
  try { await stampCommons(host, sess, at, turnedOver); } catch { /* the commons entry was not written; the other files still are */ }
  await writeMeterBeat(host, sess, at);
}
