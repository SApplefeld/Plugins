// record-bodies.ts: where a record's long text sits when it is kept outside
// the shared store, and how a reader puts it back.
//
// A moved field of a record (an inbox record's or a reply's `text`, an ask's
// `question` and `brief`) is either a string on the record itself or held in
// one body file, written once and never changed, at
// `<home>/.claude/agentic-records/<persona>/<id>.<field>.txt`. The record
// then holds `bodies`, a map from the field's name to that id. The id is 32
// lower-case hexadecimal characters the writer drew at random, so a record
// can name only a body file of its own persona's folder and never another
// path: a reader builds the path from the home, the fixed folder, the
// persona, the id and the field, and reads nothing where the id or the
// persona name fails its test.
//
// A writer moves a record's text into body files only once the store has
// turned over (storeHasTurnedOver below): 72 hours have passed since the
// first session on this build set the store's turnover key, and every
// `commons:` key holds an entry carrying `recordBodies`, which only a build
// that reads body files sets. A session on a build that reads only inline
// text, still running after those 72 hours and holding no commons entry at
// the write, can meet a record it cannot read, and its drain marks that
// record skipped. Until the turnover, and wherever a body file cannot be
// written, the text stays inline, which every build reads.
//
// A body file leaves with its record. The owner's sweep and window roll hand
// the file names of each record whose store delete succeeded to
// bin/remove-record-bodies.mjs (loggedRecordOf, handOverBodyFiles), and the
// owner's sweep hands it the files no record of the persona has named for
// BODY_ORPHAN_MS (orphanBodyFiles). No hook removes a file itself.
//
// No `import $` and no side effects at load. The engine's loader follows `$`
// only into functions declared in hooks/index.ts, so the put-back and the
// write take a host hooks/index.ts builds over `$`.

import type { PluginHost } from "./host";
import { headItems } from "./agent-state";
import { homeDirOf } from "./beat";
import { RECORD_BODIES_SINCE_KEY, commonsKey, type CommonsStore } from "./commons";
import type { AskRecord, AskRecordWithText, InboxRecord, InboxRecordWithText, ReplyRecord, ReplyRecordWithText } from "./operator";

// The folder under the home every persona's body folder sits in.
export const RECORD_BODIES_DIR = ".claude/agentic-records";

// The record kinds whose text can sit in a body file, and the fields of each
// that can. A key of `bodies` outside its kind's list is never read.
export type RecordKind = "inbox" | "reply" | "ask";
export const MOVED_FIELDS: { readonly [K in RecordKind]: readonly string[] } = {
  inbox: ["text"],
  reply: ["text"],
  ask: ["question", "brief"],
};

// The map a stored record holds from a moved field's name to its body id.
// Store data: a reader tests each value with isBodyId before using it.
export type RecordBodies = { [field: string]: string };

// A body id a reader may build a path from: exactly 32 characters, each a
// digit or a lower-case letter from a to f. Nothing else passes, so no id
// carries a separator, a dot or a drive letter.
export function isBodyId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{32}$/.test(id);
}

// A persona name that may name a body folder: one or more ASCII letters,
// digits, underscores and hyphens. A name outside that set is never made
// part of a path.
export function isBodyFolderName(persona: unknown): persona is string {
  return typeof persona === "string" && /^[A-Za-z0-9_-]+$/.test(persona);
}

// Whether `field` is a moved field of any record kind. A body file's name
// carries no record kind, so a name test takes any of them.
export function isMovedField(field: unknown): field is string {
  return typeof field === "string" && Object.values(MOVED_FIELDS).some((fields) => fields.includes(field));
}

// The folder holding `persona`'s body files under `home`, as homeDirOf in
// hooks/beat.ts resolves it, or null where the persona name fails its test.
// Every path to a body file or its folder is built here.
export function bodyFolderPath(home: string, persona: string): string | null {
  if (!isBodyFolderName(persona)) return null;
  return `${home}/${RECORD_BODIES_DIR}/${persona}`;
}

// The name of the body file holding `field` under `id`: the id, a dot, the
// field and `.txt`.
export function bodyFileName(id: string, field: string): string {
  return `${id}.${field}.txt`;
}

// The id a body file's name carries, or null where the name has any other
// form: three dot-separated parts, a well-formed id, a moved field and
// `txt`. A name holding a path separator fails the id or the field test.
// bin/remove-record-bodies.mjs states the same form as its own pattern.
export function bodyFileIdOf(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const parts = name.split(".");
  if (parts.length !== 3 || parts[2] !== "txt") return null;
  return isBodyId(parts[0]) && isMovedField(parts[1]) ? parts[0] : null;
}

// The path of one body file under `home`, or null where the persona name or
// the id fails its test or the field is no moved field of any kind. The path
// is built only after all three tests pass.
export function bodyFilePath(home: string, persona: string, id: string, field: string): string | null {
  const folder = bodyFolderPath(home, persona);
  if (folder === null || !isBodyId(id) || !isMovedField(field)) return null;
  return `${folder}/${bodyFileName(id, field)}`;
}

// A body read is tried this many times, this far apart, before it is a
// fault, so a file another process holds for a moment does not turn a
// waiting message into a skipped one.
export const BODY_READ_TRIES = 3;
export const BODY_READ_WAIT_MS = 250;

// What the put-back reads through: the home, the file read and the clock
// wait between tries.
export type BodyHost = Pick<PluginHost, "getHome" | "readFile" | "sleep">;

// Where a fault lies. "record": the record itself can never be read, so a
// later read fails the same way (an id that is not well formed, a persona
// name that may not name a folder, a required field neither inline nor
// named under bodies). "host": the record is sound and this host could not
// read its body now (a home that does not resolve, a read that rejected on
// every try, a missing file among them), so a later read may succeed.
export type FaultCause = "record" | "host";

// The put-back's answer: the record with its text, or a fault naming the
// field and the cause, with where the fault lies. A fault carries no text of
// the record.
export type PutBack<T> = { record: T } | { fault: string; cause: FaultCause };

// The stored record type of each kind, as a writer hands it to the store.
export type StoredOf = { inbox: InboxRecord; reply: ReplyRecord; ask: AskRecord };
type WithTextOf = { inbox: InboxRecordWithText; reply: ReplyRecordWithText; ask: AskRecordWithText };

// The fields a kind cannot do without: an inbox record's and a reply's
// `text` and an ask's `question`. An ask's `brief` may be absent.
function requiredField(kind: RecordKind, field: string): boolean {
  return !(kind === "ask" && field === "brief");
}

// The file's text, read up to `tries` times with BODY_READ_WAIT_MS between
// tries, or null where every try rejected or a wait rejected. One try waits
// on nothing.
async function readBody(host: BodyHost, path: string, tries: number): Promise<string | null> {
  for (let tried = 1; ; tried++) {
    try {
      const text: unknown = await host.readFile(path);
      if (typeof text === "string") return text;
    } catch { /* tried again below, or a fault once the tries are spent */ }
    if (tried >= tries) return null;
    try {
      await host.sleep(BODY_READ_WAIT_MS);
    } catch {
      return null;
    }
  }
}

/**
 * The stored `record` of `kind`, kept under `persona`, with each moved field
 * put back as a string and no `bodies`, or a fault. For each moved field of
 * the kind: a string on the record stands, whatever `bodies` holds; else an
 * id under `bodies` for the field is read from its body file; else the field
 * is absent, a fault for a required field and no fault for an ask's brief.
 * A malformed id and a persona name that may not name a folder are each a
 * record fault; a home that does not resolve and a read that rejects on
 * every try are each a host fault. A record with no body id is copied with
 * no file read and no home read, so an inline record reads as it is stored.
 * Each body is read up to `tries` times, BODY_READ_TRIES unless a caller
 * whose fault leaves the record pending for a later reader passes fewer.
 * Never throws.
 */
export async function putBackText<K extends RecordKind>(
  host: BodyHost,
  persona: string,
  record: StoredOf[K],
  kind: K,
  tries: number = BODY_READ_TRIES,
): Promise<PutBack<WithTextOf[K]>> {
  const recordFault = (fault: string): { fault: string; cause: FaultCause } => ({ fault, cause: "record" });
  const hostFault = (fault: string): { fault: string; cause: FaultCause } => ({ fault, cause: "host" });
  try {
    if (record === null || typeof record !== "object") return recordFault("the record is not an object");
    const { bodies, ...rest } = record as StoredOf[K] & { bodies?: unknown };
    const out = rest as Record<string, unknown>;
    const ids = bodies !== null && typeof bodies === "object" ? bodies as Record<string, unknown> : {};
    let home: string | null | undefined;
    for (const field of MOVED_FIELDS[kind]) {
      if (typeof out[field] === "string") continue;
      if (!Object.prototype.hasOwnProperty.call(ids, field) || ids[field] === undefined) {
        if (requiredField(kind, field)) return recordFault(`${field} is neither a string nor named under bodies`);
        continue;
      }
      const id = ids[field];
      if (!isBodyId(id)) return recordFault(`${field} body id is not 32 lower-case hexadecimal characters`);
      if (!isBodyFolderName(persona)) return recordFault(`${field} body cannot be read: the persona name may not name a folder`);
      if (home === undefined) home = await homeDirOf(host);
      if (home === null) return hostFault(`${field} body cannot be read: no home directory`);
      const path = bodyFilePath(home, persona, id, field);
      if (path === null) return recordFault(`${field} body cannot be read: no path`);
      const text = await readBody(host, path, tries);
      if (text === null) return hostFault(`${field} body could not be read after ${tries} ${tries === 1 ? "try" : "tries"}`);
      out[field] = text;
    }
    return { record: out as WithTextOf[K] };
  } catch {
    // Every read above catches its own rejection, so a throw here comes
    // from the stored value itself, which a later read meets again.
    return recordFault("the record's body could not be read");
  }
}

/**
 * A stored value as a reader shows it whole, in agentic_inbox's result or a
 * channel log line. A value that is not an object or holds no `bodies` key
 * is returned as it is, the same object, so a record kept inline shows as it
 * is stored. One holding `bodies` is shown with its text put back and no
 * `bodies`, or, where putBackText faults, as stored with `bodyFault` holding
 * the fault. Never throws.
 */
export async function shownRecordOf(host: BodyHost, persona: string, value: unknown, kind: RecordKind): Promise<unknown> {
  return (await loggedRecordOf(host, persona, value, kind)).shown;
}

/**
 * A stored value as shownRecordOf shows it, with the names of the body
 * files that leave with it once its store delete succeeds: for each moved
 * field of `kind` that `bodies` names with a well-formed id, that id's file
 * name. A value shown with `bodyFault` names no file, so the only copy of a
 * text that could not be read stays on disk for the 30 day removal. Never
 * throws.
 */
export async function loggedRecordOf(host: BodyHost, persona: string, value: unknown, kind: RecordKind): Promise<{ shown: unknown; bodyFiles: string[] }> {
  if (value === null || typeof value !== "object" || !("bodies" in value)) return { shown: value, bodyFiles: [] };
  const back = await putBackText(host, persona, value as StoredOf[typeof kind], kind);
  if (!("record" in back)) return { shown: { ...value, bodyFault: back.fault }, bodyFiles: [] };
  const bodies = (value as { bodies?: unknown }).bodies;
  const ids = bodies !== null && typeof bodies === "object" ? bodies as Record<string, unknown> : {};
  const bodyFiles: string[] = [];
  for (const field of MOVED_FIELDS[kind]) {
    const id = Object.prototype.hasOwnProperty.call(ids, field) ? ids[field] : undefined;
    if (isBodyId(id)) bodyFiles.push(bodyFileName(id, field));
  }
  return { shown: back.record, bodyFiles };
}

// The most body file names one run of bin/remove-record-bodies.mjs takes,
// the bound that script holds as its own.
export const BODY_REMOVE_MAX_NAMES = 200;

// What the owner's sweep and window roll hand body file names to: the run of
// bin/remove-record-bodies.mjs, which logs its own failure.
export type RemoveBodyFiles = (names: string[]) => Promise<void>;

/**
 * Hands `names` to `remove` in lists of at most BODY_REMOVE_MAX_NAMES. No
 * `remove` removes nothing. A list whose call throws or rejects is passed
 * over and the next is handed on: `remove` logs its own failure, and a file
 * it leaves waits for the 30 day removal. Never throws.
 */
export async function handOverBodyFiles(remove: RemoveBodyFiles | undefined, names: readonly string[]): Promise<void> {
  if (remove === undefined) return;
  for (let start = 0; start < names.length; start += BODY_REMOVE_MAX_NAMES) {
    try {
      await remove(names.slice(start, start + BODY_REMOVE_MAX_NAMES));
    } catch { /* logged by remove itself; the files wait for the 30 day removal */ }
  }
}

// How long a body file no record of the store names stays on disk before
// the owner's sweep removes it. One home can hold more than one store, so
// a file another store's record still names is only lost once it is this
// old.
export const BODY_ORPHAN_MS = 30 * 24 * 60 * 60 * 1000;

// The ids named under `bodies` in every value under a persona's inbox,
// reply and ask keys, or the reason no such set could be read.
export type NamedBodyIds = { ids: Set<string> } | { refused: string };

/**
 * Every id named under `bodies`, under any key of `bodies`, a moved field
 * or not, in the values of the keys under `inbox:<persona>:`,
 * `reply:<persona>:` and `ask:<persona>:`, the prefixes inboxKey, replyKey
 * and askKey in hooks/operator.ts build. The keys are read here rather than
 * through listInboxRecords, which passes over a value it cannot read. A
 * value an older build kept as a JSON string is read as its parse. Where any
 * of those values is not an object (a string that does not parse, null, an
 * array, any other primitive), or a store read throws, the answer is a
 * refusal in place of the ids. Never throws.
 */
export async function bodyIdsNamedInStore(store: CommonsStore, persona: string): Promise<NamedBodyIds> {
  const prefixes = [`inbox:${persona}:`, `reply:${persona}:`, `ask:${persona}:`];
  const ids = new Set<string>();
  try {
    for (const key of await store.keys()) {
      if (!prefixes.some((prefix) => key.startsWith(prefix))) continue;
      let value: unknown = await store.get(key);
      if (typeof value === "string") {
        try {
          value = JSON.parse(value);
        } catch {
          return { refused: "a record value does not parse" };
        }
      }
      if (value === null || typeof value !== "object" || Array.isArray(value)) return { refused: "a record value is not an object" };
      const bodies = (value as { bodies?: unknown }).bodies;
      if (bodies === null || typeof bodies !== "object") continue;
      for (const id of Object.values(bodies as Record<string, unknown>)) {
        if (typeof id === "string") ids.add(id);
      }
    }
  } catch {
    return { refused: "a store read failed" };
  }
  return { ids };
}

// What the 30 day removal lists the folder through: the home and the
// folder listing.
export type BodyListHost = Pick<PluginHost, "getHome" | "listDir">;

/**
 * The body files of `persona` the 30 day removal hands to
 * bin/remove-record-bodies.mjs, with the folder they sit in. A file is one
 * where its listing entry is a plain file whose name has the form
 * bodyFileIdOf reads, its `mtimeMs` is more than BODY_ORPHAN_MS before
 * `now`, and no value bodyIdsNamedInStore reads names its id. At most
 * BODY_REMOVE_MAX_NAMES are returned, in the listing's order, and the rest
 * wait for a later sweep. The store is read only where the listing holds a
 * file that old. Null where nothing is to be removed for a reason other
 * than the files themselves: a home that does not resolve, a persona name
 * that may not name a folder, a listing that rejects (a folder that does
 * not exist among them) or a refusal from bodyIdsNamedInStore. Never
 * throws.
 */
export async function orphanBodyFiles(
  host: BodyListHost,
  store: CommonsStore,
  persona: string,
  now: number,
): Promise<{ folder: string; names: string[] } | null> {
  try {
    const home = await homeDirOf(host);
    if (home === null) return null;
    const folder = bodyFolderPath(home, persona);
    if (folder === null) return null;
    let entries: unknown;
    try {
      entries = await host.listDir(folder);
    } catch {
      return null;
    }
    if (!Array.isArray(entries)) return null;
    const old = entries.filter((entry: { name?: unknown; kind?: unknown; mtimeMs?: unknown }) =>
      entry !== null && typeof entry === "object" && entry.kind === "file" && bodyFileIdOf(entry.name) !== null
      && typeof entry.mtimeMs === "number" && now - entry.mtimeMs > BODY_ORPHAN_MS) as { name: string }[];
    if (old.length === 0) return { folder, names: [] };
    const named = await bodyIdsNamedInStore(store, persona);
    if ("refused" in named) return null;
    const names = old.map((entry) => entry.name).filter((name) => !named.ids.has(bodyFileIdOf(name) as string));
    return { folder, names: headItems(names, BODY_REMOVE_MAX_NAMES) };
  } catch {
    return null;
  }
}

// How long after the store's RECORD_BODIES_SINCE_KEY a writer may move text
// into body files: the time a session on an older build is taken to outlive
// the publish of the build that sets the key.
export const RECORD_BODIES_TURNOVER_MS = 72 * 60 * 60 * 1000;

// Whether one `commons:` value reads as a commons entry, by the three tests
// readAllEntries in hooks/commons.ts applies, and carries `recordBodies` of
// 1 or more. A value failing any test lacks the field.
function carriesRecordBodies(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  const entry = value as { sessionId?: unknown; claims?: unknown; lastSeen?: unknown; recordBodies?: unknown };
  return typeof entry.sessionId === "string"
    && Array.isArray(entry.claims)
    && typeof entry.lastSeen === "number"
    && typeof entry.recordBodies === "number"
    && entry.recordBodies >= 1;
}

/**
 * Whether the store's RECORD_BODIES_SINCE_KEY is a number at least
 * RECORD_BODIES_TURNOVER_MS before `now`. No key, or a value that is not a
 * finite number, answers no. Throws where the store read throws.
 */
export async function turnoverWaitPassed(store: CommonsStore, now: number): Promise<boolean> {
  const since = await store.get(RECORD_BODIES_SINCE_KEY);
  return typeof since === "number" && Number.isFinite(since) && now - since >= RECORD_BODIES_TURNOVER_MS;
}

/**
 * How many keys under the `commons:` prefix hold a value that does not read
 * as a commons entry carrying `recordBodies`. The keys are read here rather
 * than through readAllEntries, which passes over a value that is not an
 * entry where this count must hold it. Throws where a store read throws.
 */
export async function commonsKeysLackingRecordBodies(store: CommonsStore): Promise<number> {
  // The `commons:` prefix, as hooks/commons.ts spells it for every entry key.
  const prefix = commonsKey("");
  let lacking = 0;
  for (const key of await store.keys()) {
    if (key.startsWith(prefix) && !carriesRecordBodies(await store.get(key))) lacking += 1;
  }
  return lacking;
}

/**
 * The turnover test a writer runs at each write: yes only where the 72 hours
 * since RECORD_BODIES_SINCE_KEY have passed and every `commons:` key carries
 * `recordBodies`. The commons keys are read only once the wait has passed.
 * Throws where a store read throws.
 */
export async function storeHasTurnedOver(store: CommonsStore, now: number): Promise<boolean> {
  return await turnoverWaitPassed(store, now) && await commonsKeysLackingRecordBodies(store) === 0;
}

// Why a moved field stayed inline in a store that has turned over: the
// persona name may not name a folder, the home does not resolve, or the body
// file write rejected.
export type BodyFallbackCause = "name" | "home" | "write";

// This session's fallbacks by cause since the controller tick last took
// them. Module memory, so a reload of the hook code clears it.
const bodyFallbacks: { [C in BodyFallbackCause]: number } = { name: 0, home: 0, write: 0 };

/** This session's fallback counts by cause, zeroed as they are read. */
export function takeBodyFallbacks(): { [C in BodyFallbackCause]: number } {
  const taken = { ...bodyFallbacks };
  bodyFallbacks.name = 0;
  bodyFallbacks.home = 0;
  bodyFallbacks.write = 0;
  return taken;
}

// The commons-lack count the controller tick last recorded, null before the
// first. Module memory, as the fallback counts are.
let commonsLackRecorded: number | null = null;

/**
 * Whether `lacking` differs from the commons-lack count last recorded, and
 * if so, notes it as recorded. The controller tick records a count only
 * when this answers true.
 */
export function commonsLackChanged(lacking: number): boolean {
  if (lacking === commonsLackRecorded) return false;
  commonsLackRecorded = lacking;
  return true;
}

// What the body write writes through: the home and the file write.
export type BodyWriteHost = Pick<PluginHost, "getHome" | "writeFile">;

/**
 * The `record` of `kind`, kept under `persona`, as it goes to the store.
 * Where the store has not turned over, the record as given. Otherwise each
 * moved field of the kind that is a non-empty string is written whole to a
 * new body file under a fresh id, then left off the record and named under
 * `bodies`, beside every key `bodies` already held. The body file is written
 * before the caller's store write, so a store write that fails leaves a file
 * no record names and never a record naming a file not written. A field
 * stays inline, counted by cause, where the persona name may not name a
 * folder, the home does not resolve or the file write rejects; an empty
 * field stays inline uncounted. The record given is never changed. Never
 * throws and logs nothing.
 */
export async function recordForStore<K extends RecordKind>(
  host: BodyWriteHost,
  store: CommonsStore,
  persona: string,
  record: StoredOf[K],
  kind: K,
): Promise<StoredOf[K]> {
  try {
    if (!await storeHasTurnedOver(store, Date.now())) return record;
    const out = { ...record } as Record<string, unknown>;
    const held = out.bodies;
    const ids: RecordBodies = held !== null && typeof held === "object" && !Array.isArray(held) ? { ...(held as RecordBodies) } : {};
    let home: string | null | undefined;
    let moved = false;
    for (const field of MOVED_FIELDS[kind]) {
      const text = out[field];
      if (typeof text !== "string" || text.length === 0) continue;
      if (!isBodyFolderName(persona)) {
        bodyFallbacks.name += 1;
        continue;
      }
      if (home === undefined) home = await homeDirOf(host);
      if (home === null) {
        bodyFallbacks.home += 1;
        continue;
      }
      try {
        const id = crypto.randomUUID().replace(/-/g, "");
        const path = bodyFilePath(home, persona, id, field);
        // An id the host's crypto drew that fails the id test names no
        // path, and the field stays inline as for a refused write.
        if (path === null) {
          bodyFallbacks.write += 1;
          continue;
        }
        await host.writeFile(path, text);
        delete out[field];
        ids[field] = id;
        moved = true;
      } catch {
        bodyFallbacks.write += 1;
      }
    }
    if (!moved) return record;
    out.bodies = ids;
    return out as unknown as StoredOf[K];
  } catch {
    // A store read in the turnover test threw, which answers no: the
    // record goes to the store as given, uncounted.
    return record;
  }
}
