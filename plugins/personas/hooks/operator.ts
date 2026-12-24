// Operator channel: cross-session steering for personas.
// D1: Records (inbox, reply, ask) in the commons store.
// D2: Reader claim and tools (agentic_say, agentic_inbox).
//
// Substrate: $.store (per plugin, global across sessions, async JSON values).
// Key layout: one session creates each key, and other sessions may write it
// after, as the Writer lines below state for inbox and floor keys.
//
// Records:
// - inbox:<persona>:<writerSessionId>:<seq> = { id, from, at, text, kind, answers?, urgent?, quiet?, status }
// - reply:<persona>:<msgId> = { at, text }
// - ask:<persona>:<askId> = { at, nodeId, question, status }
// - seq:<persona>:<writerSessionId> = { seq, at }, the writer's sequence floor
// Once the store has turned over, a writer given a host leaves `text`,
// `question` and `brief` off the record and names each one's body file
// under `bodies` (hooks/record-bodies.ts).
//
// Writer: the reader session writes inbox records and its own floor key. The
// owner advances status. The reader's agentic_inbox re-sets its own resolved
// or skipped inbox record with readAt. The owner's TTL sweep deletes a
// writer's floor key.
// Reader: the reader session calls agentic_inbox to read replies.

// --- Types ---

export type InboxKind = "say" | "answer";
// "answered" means a turn replied; "resolved" means the owner finished or
// declined the work the record asked for, set through agentic_resolve.
export type InboxStatus = "pending" | "delivered" | "answered" | "skipped" | "resolved";
export type InboxOutcome = "done" | "declined";

export interface InboxRecord {
  id: string;
  key: string; // full store key (for sweep)
  from: string; // writer sessionId
  at: number; // ms timestamp
  text?: string; // absent where bodies.text names the body file holding it (hooks/record-bodies.ts)
  bodies?: RecordBodies;
  kind: InboxKind;
  answers?: string; // askId if kind === "answer"
  urgent?: boolean; // plan item 8.3: delivered inside the owner's running turn, not at the next quiet tick
  quiet?: boolean; // set by the sender on a record that asks its receiver for nothing: taken with no turn opened, and read as a line on a tool result of a turn something else opens; read through isQuietRecord alone
  status: InboxStatus;
  deliveredAt?: number; // set by owner on delivery
  ground?: string; // set by owner on delivery: the label the record was delivered under, such as COORDINATOR
  takenBy?: string; // set by owner on delivery: the id of the session that took the record, read by isLeftByTaker
  carried?: true; // set by the owner's drain when it gives back to pending a record whose taker is gone; a record holding it is not given back so again
  turnId?: string; // set by owner on turn.start after delivery
  refusedReturns?: number; // set by the owner's turn end: how many times a turn the model refused gave this record back to pending; capped at REFUSED_RETURNS_MAX (hooks/refusal-hold.ts)
  resolvedAt?: number; // set by the owner's agentic_resolve, with the two below
  outcome?: InboxOutcome;
  note?: string; // the owner's agentic_resolve note, or on a skipped record the drain's one sentence naming why it refused the record
  answersRecord?: string; // set on the answer leg alone: agentic_say stamps the first well-formed record the target owner sent the architect that is still delivered or answered, and agentic_resolve's note push stamps the record it resolved
  noteSentAs?: string; // set by the owner's agentic_resolve on the record it resolved: the id of the record that carried its note to the sender's persona
  resolutionOf?: string; // set by agentic_resolve on the record it pushes: the id of the resolved record whose note it carries
  readAt?: number; // set by the sender's own agentic_inbox on a resolved or skipped record it returned; lets enforceChannelWindow roll the record
  operatorMessage?: string; // set by agentic_say's operatorMessage argument: the id of the operator's message whose words the record passes on, which the receiver's plugin checks with the broker; held to OPERATOR_MESSAGE_ID at the send
  operatorMessageLineage?: string; // set with operatorMessage: the sending session's channel lineage, read from its host and never from an argument, so the broker can check the message was written on that lineage's thread
  bodyFailedAt?: number; // set by the owner's drain at the first host failure to read this pending record's body file, and never moved by a later one; the drain skips the record once this is older than the open keep time
  skippedAt?: number; // set by the owner's drain when it skips this record because its body failed to read for longer than the open keep time, and by no other skip; the sweep ages the record from it
}

// The shape of an operator message id agentic_say takes and the broker
// accepts: 1 to 64 letters, digits and hyphens.
export const OPERATOR_MESSAGE_ID = /^[A-Za-z0-9-]{1,64}$/;

export interface ReplyRecord {
  at: number;
  text?: string; // absent where bodies.text names the body file holding it
  bodies?: RecordBodies;
}

// The record's status is the ledger entry's, mirrored.
export type AskStatus = AskEntryStatus;

export interface AskRecord {
  id: string;
  ownerSessionId: string;
  at: number;
  nodeId: string;
  question?: string; // absent where bodies.question names the body file holding it
  status: AskStatus;
  reraisedAt?: number; // plan item 5 (D5b, bullet 3): set the one time this ask
                        // was re-raised into the thread past the bounded window.
  brief?: string; // the decision brief the ledger entry carries, mirrored onto the
                  // shared record for a reader to draw; see updateAskRecordBrief.
                  // Absent where bodies.brief names the body file holding it.
  bodies?: RecordBodies;
}

// A stored record with its moved fields put back by putBackText in
// hooks/record-bodies.ts: each moved field read from the record or from its
// body file, and no bodies map. The functions that deliver, print or log a
// record's text take these.
export type InboxRecordWithText = Omit<InboxRecord, "text" | "bodies"> & { text: string };
export type ReplyRecordWithText = Omit<ReplyRecord, "text" | "bodies"> & { text: string };
export type AskRecordWithText = Omit<AskRecord, "question" | "bodies"> & { question: string };

// --- Constants ---

const INBOX_PREFIX = "inbox:";
const REPLY_PREFIX = "reply:";
const ASK_PREFIX = "ask:";
const READER_PREFIX = "reader:";
const PERSONA_PREFIX = "persona:";
const SEQ_PREFIX = "seq:";
// The sweep's two keep times. A `resolved` or `skipped` record its sender has
// read or been sent, or a `resolved` record holding no note, is closed and
// leaves at the shorter one. A `delivered` or `answered` record is work its
// receiver has not closed, an unread note or skip still waits on its sender
// (see `awaitsSenderRead`), and a writer's floor restarts the writer's
// numbers when lost, so all three keep the longer one.
export const CLOSED_RECORD_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const OPEN_RECORD_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
// The most records one enforceChannelWindow pass rolls. Each delete rewrites
// the whole shared store file while every other session waits on it.
const WINDOW_ROLL_MAX_PER_PASS = 50;

// --- Store interface ---

import type { CommonsStore, CommonsMeta, LivenessReader, LivenessTurnoverMemo, UnionedClaim } from "./commons";
import { claimResource, releaseResource, readAllClaims, readAllEntries, commonsWinner } from "./commons";
import { BRACKET_CLOSE, BRACKET_OPEN, LINE_TERMINATOR, bracketSafeText, headItems, headPoints, oneLine } from "./agent-state";
import type { AskEntryStatus } from "./agent-state";
import type { QuoteAnswer } from "./quote-lookup";
import { REFUSED_RETURNS_MAX } from "./refusal-hold";
import { handOverBodyFiles, isBodyId, loggedRecordOf, recordForStore, type BodyHost, type BodyWriteHost, type RecordBodies, type RecordKind, type RemoveBodyFiles, type StoredOf } from "./record-bodies";

// --- Key helpers ---

export function inboxKey(persona: string, writerSessionId: string, seq: number): string {
  return `${INBOX_PREFIX}${persona}:${writerSessionId}:${seq}`;
}

function replyKey(persona: string, msgId: string): string {
  return `${REPLY_PREFIX}${persona}:${msgId}`;
}

export function askKey(persona: string, askId: string): string {
  return `${ASK_PREFIX}${persona}:${askId}`;
}

function readerKey(persona: string): string {
  return `${READER_PREFIX}${persona}`;
}

// The commons resource an owner session claims for a persona. index.ts
// builds the same string by hand at its claim and release sites.
function personaKey(persona: string): string {
  return `${PERSONA_PREFIX}${persona}`;
}

// The floor key of one writer's sequence for one persona. It starts with
// `seq:`, so no `inbox:` or `reply:` prefix scan ever reads it.
function seqKey(persona: string, writerSessionId: string): string {
  return `${SEQ_PREFIX}${persona}:${writerSessionId}`;
}

// The one rule for a string that is spliced inside a delivery bracket (a
// persona name or a record id): no member of the bracket class that
// agent-state.ts states and bracketSafeText rewrites, "[" and "]" among
// them, which could close the bracket early and open a forged one, or read
// to a model as doing so; no ",", which is the bracket's own
// separator before "urgent"; and no whitespace, control or format
// character, which could split or hide a field. Returns the reason, or
// null when the string is safe. A member other than the two ASCII square
// brackets is named by its code point, so the reason carries no bracket.
function bracketSafeProblem(s: string): string | null {
  if (s.includes("[") || s.includes("]")) return "cannot contain '[' or ']'";
  const opens = s.search(BRACKET_OPEN);
  const closes = s.search(BRACKET_CLOSE);
  const at = opens < 0 ? closes : closes < 0 ? opens : Math.min(opens, closes);
  if (at >= 0) return `cannot contain the bracket character U+${s.codePointAt(at)!.toString(16).toUpperCase().padStart(4, "0")}`;
  if (s.includes(",")) return "cannot contain ','";
  if (/[\s\p{Cc}\p{Cf}]/u.test(s)) return "cannot contain whitespace, a control character or a format character";
  return null;
}

/**
 * The one rule for a persona name that reaches a store key or a delivery
 * bracket: non-empty after trim, no ":", and bracket-safe once trimmed.
 * Records are keyed `inbox:<persona>:<session>:<seq>` and listed by the
 * `inbox:<persona>:` prefix, so a colon in a name would let one persona's
 * listing read another persona's keys; a record id is
 * `<persona>-<session>-<seq>` and the name is spliced into the delivery
 * label, so the bracket rule holds for it too. Returns the reason a name is
 * refused, or null when it is usable. The tools' persona argument,
 * agentic_identity, the configured coordinator name and the persona a
 * session starts under apply this rule rather than their own.
 */
export function personaNameProblem(name: unknown): string | null {
  if (typeof name !== "string" || !name.trim()) return "must be a non-empty string";
  if (name.includes(":")) return "cannot contain ':'";
  return bracketSafeProblem(name.trim());
}

// --- D1: Records ---

/**
 * The last, optional argument of the record writers: the host a moved field
 * is written to its body file through (recordForStore in
 * hooks/record-bodies.ts). A call without it keeps every field inline.
 */
export interface RecordBodyWriteOption {
  host: BodyWriteHost;
}

// The record a writer hands the store: through recordForStore where the
// caller passed a host, else as built. A host its caller's deps left
// undefined keeps the record as built, as no option does.
function recordToStore<K extends RecordKind>(
  write: RecordBodyWriteOption | undefined,
  store: CommonsStore,
  persona: string,
  record: StoredOf[K],
  kind: K,
): Promise<StoredOf[K]> {
  return write === undefined || write.host === undefined
    ? Promise.resolve(record)
    : recordForStore(write.host, store, persona, record, kind);
}

/**
 * Write an inbox record. The reader session is the writer.
 * Returns the record id.
 *
 * Before the record is written, the writer's floor key for `persona` is
 * raised to `seq` where `seq` is higher than the floor it holds, so
 * getHighestInboxSeq still reads this number once the record has rolled or
 * been swept. A floor write that throws refuses the send with nothing
 * written, and a record write that throws leaves the floor raised over a
 * number no record holds, which is a gap in the numbering and nothing else.
 * The text goes to its body file after the floor write and before the
 * record write, so a refused send leaves no body file either.
 *
 * `cited` carries the operator message id and the sender's channel lineage
 * for a record agentic_say sends with its operatorMessage argument. A record
 * written without them holds neither field. Both stay on the store record
 * whether or not its text moves to a body file.
 */
export async function writeInboxRecord(
  store: CommonsStore,
  persona: string,
  writerSessionId: string,
  seq: number,
  text: string,
  kind: InboxKind,
  answers?: string,
  urgent?: boolean,
  answersRecord?: string,
  resolutionOf?: string,
  quiet?: boolean,
  bodies?: RecordBodyWriteOption,
  cited: { operatorMessage?: string; operatorMessageLineage?: string } = {},
): Promise<string> {
  const id = `${persona}-${writerSessionId}-${seq}`;
  const key = inboxKey(persona, writerSessionId, seq);
  const record: InboxRecord = {
    id,
    key,
    from: writerSessionId,
    at: Date.now(),
    text,
    kind,
    answers,
    ...(urgent ? { urgent: true } : {}),
    ...(quiet ? { quiet: true } : {}),
    ...(answersRecord ? { answersRecord } : {}),
    ...(resolutionOf ? { resolutionOf } : {}),
    ...(cited.operatorMessage ? { operatorMessage: cited.operatorMessage } : {}),
    ...(cited.operatorMessageLineage ? { operatorMessageLineage: cited.operatorMessageLineage } : {}),
    status: "pending",
  };
  if (seq > await readSeqFloor(store, persona, writerSessionId)) {
    const floor: SeqFloor = { seq, at: record.at };
    await store.set(seqKey(persona, writerSessionId), floor);
  }
  await store.set(key, await recordToStore(bodies, store, persona, record, "inbox"));
  return id;
}

/**
 * Read a record value out of the commons store as its object form.
 *
 * A value an older build persisted as a JSON string reads back as a string,
 * while every reader here wants the object. The parse belongs at this one
 * boundary rather than at each call site, because a reader that omits it does
 * not fail: it yields an object whose every field is undefined, which a status
 * filter drops in silence. A value that does not parse reads as absent, so a
 * corrupt entry is skipped rather than throwing out of the reader that met it.
 */
export function parseStoreRecord<T>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return raw as T;
}

/**
 * Read an inbox record.
 */
export async function readInboxRecord(
  store: CommonsStore,
  persona: string,
  writerSessionId: string,
  seq: number,
): Promise<InboxRecord | null> {
  const key = inboxKey(persona, writerSessionId, seq);
  const raw = await store.get(key);
  return parseStoreRecord<InboxRecord>(raw);
}

/**
 * List all inbox records for a persona.
 */
export async function listInboxRecords(
  store: CommonsStore,
  persona: string,
): Promise<InboxRecord[]> {
  const keys = await store.keys();
  const prefix = `${INBOX_PREFIX}${persona}:`;
  const records: InboxRecord[] = [];
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      const raw = await store.get(key);
      const rec = parseStoreRecord<InboxRecord>(raw);
      if (rec) records.push(rec);
    }
  }
  return records.sort((a, b) => a.at - b.at);
}

/**
 * Write a reply record. The owner session is the writer.
 */
export async function writeReplyRecord(
  store: CommonsStore,
  persona: string,
  msgId: string,
  text: string,
  bodies?: RecordBodyWriteOption,
): Promise<void> {
  const record: ReplyRecord = { at: Date.now(), text };
  const key = replyKey(persona, msgId);
  await store.set(key, await recordToStore(bodies, store, persona, record, "reply"));
}

/**
 * Read a reply record.
 */
export async function readReplyRecord(
  store: CommonsStore,
  persona: string,
  msgId: string,
): Promise<ReplyRecord | null> {
  const key = replyKey(persona, msgId);
  const raw = await store.get(key);
  return parseStoreRecord<ReplyRecord>(raw);
}

/**
 * Write an ask record. The owner session is the writer.
 */
export async function writeAskRecord(
  store: CommonsStore,
  persona: string,
  askId: string,
  nodeId: string,
  question: string,
  ownerSessionId: string,
  bodies?: RecordBodyWriteOption,
): Promise<void> {
  const record: AskRecord = {
    id: askId,
    ownerSessionId,
    at: Date.now(),
    nodeId,
    question,
    status: "open",
  };
  const key = askKey(persona, askId);
  await store.set(key, await recordToStore(bodies, store, persona, record, "ask"));
}

/**
 * Write a decision brief onto an ask record. The owner session is the writer.
 * Only an open record takes it: a record that is missing, does not parse or
 * is closed is left as it stands. Returns whether the brief was written.
 *
 * The new brief goes through recordForStore, so where it moves it takes a
 * new id and a new body file, and the store write then names that id; the
 * file an earlier brief left is not touched. Where it stays inline, `bodies`
 * loses `brief`, so no reader meets an id for an older brief. The question
 * and every other `bodies` key are kept as read.
 *
 * The brief's stored form, its body file included, is settled before the
 * record is read, so the read and the write stand one store round trip
 * apart: a close another path writes inside that window is written back to
 * open, and the body write would widen it. A record found missing or not
 * open leaves the new body file to the removal of files older than 30 days.
 * Because the form is settled first, a refused update still runs the
 * turnover test against the store and can still add to the fallback counts.
 */
export async function updateAskRecordBrief(
  store: CommonsStore,
  persona: string,
  askId: string,
  brief: string,
  bodies?: RecordBodyWriteOption,
): Promise<boolean> {
  const key = askKey(persona, askId);
  // recordForStore reads only the kind's moved fields and `bodies`, so a
  // record holding the brief alone settles its form.
  const form = await recordToStore(bodies, store, persona, { brief } as AskRecord, "ask");
  const movedId = typeof form.brief === "string" ? undefined : form.bodies?.brief;
  const record = parseStoreRecord<AskRecord>(await store.get(key));
  if (!record || record.status !== "open") return false;
  const next: AskRecord = { ...record };
  const held = next.bodies;
  if (movedId === undefined) {
    next.brief = brief;
    if (held !== null && typeof held === "object" && "brief" in held) {
      const { brief: _older, ...others } = held;
      next.bodies = others;
    }
  } else {
    delete next.brief;
    next.bodies = { ...(held !== null && typeof held === "object" ? held : {}), brief: movedId };
  }
  await store.set(key, next);
  return true;
}

/**
 * What the owner start's reconcile of a persona's open records found and did:
 * the ids it expired for having no ledger entry, the ids whose record took a
 * closed entry's status, and the records left open because their entry is.
 */
export interface AskReconcile {
  expired: string[];
  mirrored: string[];
  open: AskRecord[];
}

/**
 * Reconcile every open ask record of a persona with the ledger (owner start).
 * `ledgerStatusOf` is the ledger's status for an id, or null where the ledger
 * holds no entry for it. A record whose entry is open is left as it stands. A
 * record whose entry is closed takes the entry's status. A record with no
 * entry is expired: the owner that opened it is gone, and no ledger carried
 * it forward.
 */
export async function reconcileOpenAsks(
  store: CommonsStore,
  persona: string,
  ledgerStatusOf: (askId: string) => AskStatus | null,
): Promise<AskReconcile> {
  const keys = await store.keys();
  const prefix = `${ASK_PREFIX}${persona}:`;
  const result: AskReconcile = { expired: [], mirrored: [], open: [] };
  for (const key of keys) {
    if (!key.startsWith(prefix)) continue;
    // A record that does not parse reads as absent and is skipped, so one
    // unreadable record cannot abort the reconcile of the rest.
    const rec = parseStoreRecord<AskRecord>(await store.get(key));
    if (!rec || rec.status !== "open") continue;
    // BE4: fall back to the key suffix after ask:<persona>: when rec.id is undefined
    const id = rec.id ?? key.slice(prefix.length);
    rec.id = id;
    const ledgerStatus = ledgerStatusOf(id);
    if (ledgerStatus === "open") {
      result.open.push(rec);
      continue;
    }
    rec.status = ledgerStatus ?? "expired";
    await store.set(askKey(persona, id), rec);
    (ledgerStatus === null ? result.expired : result.mirrored).push(id);
  }
  return result;
}

/**
 * Read an ask record.
 */
export async function readAskRecord(
  store: CommonsStore,
  persona: string,
  askId: string,
): Promise<AskRecord | null> {
  const key = askKey(persona, askId);
  const raw = await store.get(key);
  return raw ? (raw as AskRecord) : null;
}

/**
 * List all ask records for a persona.
 */
export async function listAskRecords(
  store: CommonsStore,
  persona: string,
): Promise<AskRecord[]> {
  const keys = await store.keys();
  const prefix = `${ASK_PREFIX}${persona}:`;
  const records: AskRecord[] = [];
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      const raw = await store.get(key);
      if (raw) records.push(raw as AskRecord);
    }
  }
  return records.sort((a, b) => a.at - b.at);
}

/**
 * The last, optional argument of `sweepExpiredRecords` and
 * `enforceChannelWindow`: the host a channel log line's record is put back
 * through. A call without it logs every record as stored. Its
 * `removeBodyFiles`, where given, is handed the body file names of each
 * record whose store delete succeeded, in lists of at most
 * BODY_REMOVE_MAX_NAMES, after the deletes; a record logged with
 * `bodyFault` gives none. Without it no body file is removed. Its failure
 * changes neither what the call deletes nor what it returns.
 */
export interface RecordBodiesOption {
  host: BodyHost;
  removeBodyFiles?: RemoveBodyFiles;
}

// The records a channel log copy writes, in order: each record holding
// `bodies` with its text put back and no `bodies`, or as stored with
// `bodyFault` where its body cannot be read, through loggedRecordOf; any other
// record as stored, so the line of a record kept inline does not change.
// Without `bodies`, every record as stored. Beside each, the body file names
// that leave with it once its delete succeeds, as loggedRecordOf in
// hooks/record-bodies.ts gives them, and none without `bodies`.
async function loggedRecordsOf(
  bodies: RecordBodiesOption | undefined,
  persona: string,
  entries: readonly { kind: "inbox" | "reply" | "ask"; record: unknown }[],
): Promise<{ shown: unknown; bodyFiles: string[] }[]> {
  if (bodies === undefined) return entries.map((e) => ({ shown: e.record, bodyFiles: [] }));
  return Promise.all(entries.map((e) => loggedRecordOf(bodies.host, persona, e.record, e.kind)));
}

// Hands the body file names of the first `deleted` logged records, the ones
// whose store delete succeeded, to `bodies.removeBodyFiles`. Never throws.
function removeDeletedBodies(
  bodies: RecordBodiesOption | undefined,
  logged: readonly { bodyFiles: string[] }[],
  deleted: number,
): Promise<void> {
  return handOverBodyFiles(bodies?.removeBodyFiles, logged.slice(0, deleted).flatMap((l) => l.bodyFiles));
}

/**
 * A store delete that failed during `sweepExpiredRecords` after every expired
 * record was appended to the channel log: `removed` of `total` keys left the
 * store before the failure, and the rest are still in it. The keys are the
 * logged records first, then the floor keys the sweep deletes unlogged.
 */
export class SweepDeleteError extends Error {
  readonly removed: number;
  readonly total: number;
  constructor(removed: number, total: number, cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.name = "SweepDeleteError";
    this.removed = removed;
    this.total = total;
  }
}

/**
 * Whether a closed inbox record still waits on its sender to read it: an
 * unread note, a `resolved` record with neither `readAt` nor `noteSentAs`
 * whose `note` is a string holding more than white space, so its note has
 * reached its sender by no route but this record, or a `skipped` record with
 * no `readAt`, whose refusal and note the sender has not read the same way.
 * A resolution notice, one carrying `resolutionOf`, counts the same way,
 * since agentic_resolve never pushes a note written on a notice. A resolved
 * record whose note is empty, only white space or not a string holds nothing
 * for its sender to read. `enforceChannelWindow` keeps such a record out of
 * the window roll, and `sweepExpiredRecords` judges it against the open keep
 * time.
 */
export function awaitsSenderRead(record: InboxRecord): boolean {
  // A record comes from the JSON store, so `note` is type-checked rather
  // than trusted to the declared shape.
  if (record.status === "resolved") {
    return record.readAt === undefined && record.noteSentAs === undefined
      && typeof record.note === "string" && record.note.trim() !== "";
  }
  if (record.status === "skipped") return record.readAt === undefined;
  return false;
}

/**
 * Sweep records older than their keep time.
 * Returns the number of records swept.
 *
 * Two keep times apply. `ttlMs`, the closed keep time, judges a `resolved` or
 * `skipped` inbox record its sender has read or been sent, or a `resolved`
 * record holding no note (see `awaitsSenderRead`), an orphan reply and a
 * closed ask. `openTtlMs`, the
 * open keep time, judges a `delivered` or `answered` inbox record, which is
 * work its receiver has not closed, a `resolved` or `skipped` record still
 * waiting on its sender to read it, and a writer's floor key. `openTtlMs`
 * defaults to `ttlMs`, so a caller passing one time applies it to every
 * record.
 *
 * A `pending` record is never swept, whatever its age: a pending record whose
 * writer has no live claim, or whose body file has failed to read for one
 * open keep time since its first failure, leaves the queue through the
 * drain's own route (`skipped`), so one that is still pending is live work
 * the owner has not consumed yet. An inbox record's age is the latest of its
 * write, delivery, resolution and skip times, so a record that waited pending
 * past its keep time and was then delivered is not swept on the next cadence,
 * and a record the drain skipped for an unreadable body keeps its note for
 * one open keep time after the skip while its sender has not read it.
 * A reply is swept together with its inbox record, expired when that record
 * is, and on its own `at` only when it is an orphan with no inbox record; the
 * sender reads replies by walking inbox records, so a reply outliving its
 * record is unreachable and a record outliving its reply reads as unanswered.
 * Every record the sweep removes (inbox, reply, ask) is appended to the
 * channel log first, one line per record in the shape `enforceChannelWindow`
 * writes with `sweptAt` in place of `rolledAt`, so a reader of the log can
 * tell the two routes apart. With `bodies`, a record holding body ids is
 * logged with its text put back, as loggedRecordsOf states, and its body
 * files go to `bodies.removeBodyFiles` once its delete succeeds, on the
 * `SweepDeleteError` path too, as RecordBodiesOption states. Append before
 * delete, and never delete on a failed append: the error propagates with
 * every record still in the store, so the caller records the refusal rather
 * than a count. A delete that fails after the append landed throws a
 * `SweepDeleteError` instead, carrying how many of the keys were removed
 * before it.
 *
 * A writer's floor key, `seq:<persona>:<writer>`, is deleted only when three
 * conditions all hold: the writer has no commons entry seen within `openTtlMs`
 * of now, no `inbox:<persona>:<writer>:` key this sweep leaves in the store,
 * and the floor's own `at` is older than `openTtlMs`. A floor key holds no
 * text and is not logged; it is deleted after the logged records and counts in the
 * returned number. A writer's commons entry is read through `liveness`, so its
 * liveness file's stamp counts as hooks/commons.ts's readAllEntries states;
 * null reads the store alone and is for unit suites.
 */
export async function sweepExpiredRecords(
  store: CommonsStore,
  liveness: LivenessReader | null,
  persona: string,
  appendLines: (lines: string[]) => Promise<void>,
  ttlMs: number = CLOSED_RECORD_TTL_MS,
  openTtlMs: number = ttlMs,
  bodies?: RecordBodiesOption,
): Promise<number> {
  const now = Date.now();
  const cutoff = now - ttlMs;
  const openCutoff = now - openTtlMs;
  let swept = 0;

  // Collect every record past its keep time (inbox, reply, ask), log them all
  // in one append, then delete.
  const expired: { key: string; kind: "inbox" | "reply" | "ask"; record: unknown }[] = [];
  const inboxRecords = await listInboxRecords(store, persona);
  // Inbox record ids present in the store, and those the sweep removes, so a
  // reply follows its record's fate rather than its own age.
  const inboxIds = new Set<string>();
  const expiredInboxIds = new Set<string>();
  for (const record of inboxRecords) {
    inboxIds.add(record.id);
    const age = Math.max(record.at, record.deliveredAt ?? 0, record.resolvedAt ?? 0, record.skippedAt ?? 0);
    const recordCutoff = record.status === "delivered" || record.status === "answered" || awaitsSenderRead(record) ? openCutoff : cutoff;
    if (age < recordCutoff && record.status !== "pending" && record.key) {
      expired.push({ key: record.key, kind: "inbox", record });
      expiredInboxIds.add(record.id);
    }
  }
  const keys = await store.keys();
  const replyPrefix = `${REPLY_PREFIX}${persona}:`;
  const askPrefix = `${ASK_PREFIX}${persona}:`;
  for (const key of keys) {
    const kind = key.startsWith(replyPrefix) ? "reply" : key.startsWith(askPrefix) ? "ask" : null;
    if (!kind) continue;
    const raw = await store.get(key);
    if (!raw) continue;
    if (kind === "reply") {
      const msgId = key.slice(replyPrefix.length);
      const isExpired = inboxIds.has(msgId) ? expiredInboxIds.has(msgId) : (raw as ReplyRecord).at < cutoff;
      if (isExpired) expired.push({ key, kind, record: raw });
      continue;
    }
    // An open ask record is never swept, however old: the ledger keeps an ask
    // open for days, and an open record no ledger entry names is aged out by
    // the owner start's reconcile, which expires it. A closed record ages
    // out here on the closed keep time, by the ask's own write time.
    const ask = raw as AskRecord;
    if (ask.status !== "open" && ask.at < cutoff) expired.push({ key, kind, record: raw });
  }
  // Floor keys, scoped to this persona's own prefix as the inbox and reply
  // scans above are. A floor is kept while any of three things holds: its
  // writer has a commons entry seen within the open keep time, the writer has
  // an inbox record this sweep leaves in the store, or the floor's own `at`
  // is within the open keep time. Every send raises the floor, so its `at` is
  // the writer's last send, and a writer that is idle or paused keeps its
  // floor for the full open keep time after that send even once the commons
  // has dropped its entry, which the commons does after about 90 seconds
  // without a heartbeat. A floor whose value does not parse or carries no
  // finite `at` is decided by the first two conditions alone. A writer silent
  // for the full open keep time with every record gone loses its floor and
  // numbers again from 1.
  const seqPrefix = `${SEQ_PREFIX}${persona}:`;
  const floorKeys = keys.filter((key) => key.startsWith(seqPrefix));
  const deadFloorKeys: string[] = [];
  if (floorKeys.length > 0) {
    const expiredKeys = new Set(expired.map((e) => e.key));
    const liveWriters = new Set((await readAllEntries(store, liveness, openTtlMs, now)).filter((entry) => entry.lastSeen >= openCutoff).map((entry) => entry.sessionId));
    for (const key of floorKeys) {
      const writer = key.slice(seqPrefix.length);
      if (liveWriters.has(writer)) continue;
      const writerInboxPrefix = `${INBOX_PREFIX}${persona}:${writer}:`;
      if (keys.some((k) => k.startsWith(writerInboxPrefix) && !expiredKeys.has(k))) continue;
      const floorAt = parseStoreRecord<SeqFloor>(await store.get(key))?.at;
      if (typeof floorAt === "number" && Number.isFinite(floorAt) && floorAt >= openCutoff) continue;
      deadFloorKeys.push(key);
    }
  }
  let logged: { shown: unknown; bodyFiles: string[] }[] = [];
  if (expired.length > 0) {
    const sweptAt = Date.now();
    logged = await loggedRecordsOf(bodies, persona, expired);
    await appendLines(expired.map((e, i) => JSON.stringify({ persona, kind: e.kind, key: e.key, sweptAt, record: logged[i].shown })));
  }
  // The logged records' keys lead `doomed`, so the first `swept` of them,
  // up to every logged record, are the records whose delete succeeded.
  const doomed = [...expired.map((e) => e.key), ...deadFloorKeys];
  try {
    for (const key of doomed) {
      await store.delete(key);
      swept++;
    }
  } catch (err) {
    await removeDeletedBodies(bodies, logged, swept);
    throw new SweepDeleteError(swept, doomed.length, err);
  }
  await removeDeletedBodies(bodies, logged, swept);

  return swept;
}

/**
 * Item 5 (Bounded store): the shared commons store keeps only open asks and
 * a short window of recent inbox/reply records per persona - closed records
 * beyond the window roll to an append-only log rather than staying in the
 * one JSON file forever. This never touches `ask:` keys (an open ask has
 * its own lifecycle - answered, expired, or re-raised - and is aged out only
 * by the owner start's reconcile, which expires an open record no ledger
 * entry names, while a closed ask record ages out on its TTL through
 * `sweepExpiredRecords` above); it
 * covers `inbox:` records that are `"skipped"` and carrying `readAt`, or
 * `"resolved"` and not kept as an unread note, and every `reply:` record
 * except one whose inbox record is kept, combined and ordered oldest-first,
 * keeping the newest `windowSize` and rolling the rest. One pass rolls at
 * most `WINDOW_ROLL_MAX_PER_PASS` records, the oldest first, and leaves the
 * rest for the next pass, since each delete rewrites the whole store file. A
 * `pending` record is live work the drain has not consumed yet, and a
 * `delivered` or `answered` record is an open steer whose state the sender
 * still reads. An unread note is a `resolved` record with neither `readAt`
 * nor `noteSentAs` whose `note` is a string holding more than white space:
 * its note has reached its sender by no route but this record. A resolution
 * notice, one carrying `resolutionOf`, resolved with such a note is kept the
 * same way, since agentic_resolve never pushes a note written on a notice.
 * A `skipped` record with no `readAt` holds a refusal and its note the
 * sender has not read the same way; both tests are `awaitsSenderRead`. All
 * of these stay in the store whatever the window, and so does their reply;
 * the TTL sweep is the bound on those, at its open keep time. A resolved
 * record whose note is empty, only white space or not a string holds nothing
 * for its sender to read, whatever its `resolutionOf`, so it enters the
 * window on its age, as its reply does. The sweep ages a record by the
 * latest of `at`, `deliveredAt`, `resolvedAt` and `skippedAt`, so a kept note leaves the
 * store at the first sweep after the open keep time from its resolve, as an
 * open steer leaves at the first sweep after the open keep time from its
 * delivery, and a kept skipped record at the first sweep after the open keep
 * time from its write, or from its skip where the drain stamped `skippedAt`. The share of the store's 4 MiB ceiling these kept
 * records take is not measured. Every other reply, whether its record is
 * `skipped` with `readAt`, gone, or `resolved` and not an unread note,
 * enters the window on its own age, so it can roll on a different cadence
 * from its record.
 * A writer's floor key (`SEQ_PREFIX`) is never read or rolled here: it holds
 * the writer's highest sequence number, which must outlive the records it
 * numbered, and only `sweepExpiredRecords` deletes it.
 * With `bodies`, a rolled record holding body ids is logged with its text
 * put back, as loggedRecordsOf states, and its body files go to
 * `bodies.removeBodyFiles` once its delete succeeds, as RecordBodiesOption
 * states.
 * Returns the number of records rolled.
 */
export async function enforceChannelWindow(
  store: CommonsStore,
  persona: string,
  windowSize: number,
  appendLines: (lines: string[]) => Promise<void>,
  bodies?: RecordBodiesOption,
): Promise<number> {
  const allInbox = await listInboxRecords(store, persona);
  const inbox = allInbox.filter((r) => (r.status === "skipped" || r.status === "resolved") && !awaitsSenderRead(r));
  const keptIds = new Set(allInbox.filter((r) => r.status === "delivered" || r.status === "answered" || awaitsSenderRead(r)).map((r) => r.id));
  const keys = await store.keys();
  const replyPrefix = `${REPLY_PREFIX}${persona}:`;
  const combined: { key: string; at: number; kind: "inbox" | "reply"; record: unknown }[] = inbox.map((r) => ({
    key: r.key,
    at: r.at,
    kind: "inbox" as const,
    record: r,
  }));
  for (const key of keys) {
    if (key.startsWith(replyPrefix)) {
      if (keptIds.has(key.slice(replyPrefix.length))) continue;
      const raw = await store.get(key);
      if (raw) combined.push({ key, at: (raw as ReplyRecord).at, kind: "reply", record: raw });
    }
  }
  combined.sort((a, b) => a.at - b.at);

  if (combined.length <= windowSize) return 0;
  const overflow = headItems(combined.slice(0, combined.length - windowSize), WINDOW_ROLL_MAX_PER_PASS);
  // Round 47 (BG5): the store key rides at the top level of the log line,
  // not only inside `record` - a reply record carries no key field of its
  // own, so a consumer correlating a missing store key back to this log
  // (BG5's own job) needs it named explicitly for every kind, not just inbox.
  const logged = await loggedRecordsOf(bodies, persona, overflow);
  const lines = overflow.map((o, i) => JSON.stringify({ persona, kind: o.kind, key: o.key, rolledAt: Date.now(), record: logged[i].shown }));
  // Round 47: append before delete, and never delete on a failed append -
  // a record must have proof it landed in the log before it leaves the
  // store, not the other way around. Round 50 point 3: a failed append used
  // to return 0 here, the same value as "nothing to roll" - the caller could
  // not tell "no overflow this tick" from "overflow existed and the roll was
  // refused". Let the error propagate instead, so the caller records which
  // one happened.
  await appendLines(lines);
  // A delete that throws ends the roll with its error, once the records
  // deleted ahead of it have handed over their body files.
  let deleted = 0;
  try {
    for (const o of overflow) {
      await store.delete(o.key);
      deleted++;
    }
  } catch (err) {
    await removeDeletedBodies(bodies, logged, deleted);
    throw err;
  }
  await removeDeletedBodies(bodies, logged, deleted);
  return overflow.length;
}

// --- D2: Reader claim and tools ---

/**
 * Claim the reader role for a persona.
 * The reader session is the writer. Answers the store turnover answer
 * claimResource read, so a caller that stamps next from the same instant
 * hands it to hooks/beat.ts's stampBeat. `memo` is the session's
 * livenessTurnedOver memo, passed to claimResource.
 */
export async function claimReaderRole(
  store: CommonsStore,
  persona: string,
  mySessionId: string,
  now: number = Date.now(),
  meta?: CommonsMeta,
  memo?: LivenessTurnoverMemo,
): Promise<boolean> {
  // Use the commons claim path (same as persona claim)
  return await claimResource(store, readerKey(persona), mySessionId, now, meta, memo);
}

/**
 * Release the reader role for a persona.
 */
export async function releaseReaderRole(
  store: CommonsStore,
  persona: string,
  mySessionId: string,
  now: number = Date.now(),
  meta?: CommonsMeta,
): Promise<void> {
  await releaseResource(store, readerKey(persona), mySessionId, now, meta);
}

// The two claim tests over one claims read, so a caller that needs both
// reads the commons store once.
function holdsReaderClaim(claims: UnionedClaim[], persona: string, sessionId: string): boolean {
  const readerResource = readerKey(persona);
  return claims.some((c) => c.resource === readerResource && c.holder === sessionId);
}

// Ownership is the commons winner, the same arbitration readHolderMeta and
// the yield check apply: a second session claims a persona at start and holds
// that claim until its own yield fires, and in that window it is a holder but
// not the owner.
function holdsOwnerClaim(
  claims: UnionedClaim[],
  sessionId: string,
  persona?: string,
  excludePersona?: string,
): boolean {
  if (persona !== undefined) {
    return commonsWinner(claims, personaKey(persona)) === sessionId;
  }
  const excluded = excludePersona === undefined ? null : personaKey(excludePersona);
  return claims.some((c) =>
    c.holder === sessionId
    && c.resource.startsWith(PERSONA_PREFIX)
    && c.resource !== excluded
    && commonsWinner(claims, c.resource) === sessionId);
}

// The personas `sessionId` holds a reader claim on, sorted, so a label that
// must pick one of several picks the same one every time.
function readerPersonasOf(claims: UnionedClaim[], sessionId: string): string[] {
  return claims
    .filter((c) => c.holder === sessionId && c.resource.startsWith(READER_PREFIX))
    .map((c) => c.resource.slice(READER_PREFIX.length))
    .sort();
}

// The named personas `sessionId` owns (commons winner, `default` excluded),
// sorted. Non-empty exactly when holdsOwnerClaim(claims, sessionId,
// undefined, "default") is true.
function ownedNamedPersonasOf(claims: UnionedClaim[], sessionId: string): string[] {
  const excluded = personaKey("default");
  return claims
    .filter((c) =>
      c.holder === sessionId
      && c.resource.startsWith(PERSONA_PREFIX)
      && c.resource !== excluded
      && commonsWinner(claims, c.resource) === sessionId)
    .map((c) => c.resource.slice(PERSONA_PREFIX.length))
    .sort();
}

/**
 * The persona a record's writer session owns, which is where agentic_resolve
 * sends the record's note: the alphabetically first named persona the
 * session owns, else `default` where the session is the commons winner of
 * the default persona, else null, as for a pure reader that owns none.
 */
export function senderPersonaOf(claims: UnionedClaim[], writerSessionId: string): string | null {
  const named = ownedNamedPersonasOf(claims, writerSessionId);
  if (named.length > 0) return named[0];
  return commonsWinner(claims, personaKey("default")) === writerSessionId ? "default" : null;
}

/**
 * The ground string deliveryGroundIn returns for a writer holding the
 * coordinator persona. Both the value this module produces and every check
 * against it read this constant, so the producer and its readers cannot
 * drift apart.
 */
export const COORDINATOR_GROUND = "COORDINATOR";

/**
 * What the reach rule knows about the architect seat. `persona` is the
 * configured architect name, or "" when the plugin has none, which closes
 * both architect legs. `records` are the inbox records addressed to that
 * persona, as architectLineRecords reads them for the send gate and the
 * inbox read: empty unless the writer owns the architect persona, since only
 * then does the answer leg read them. `stamped` is set only at a delivery
 * site, true when the record being delivered carries `answersRecord`; a
 * delivery site reads no records, so it passes `records` empty.
 */
export interface ArchitectLine {
  persona: string;
  records: readonly InboxRecord[];
  stamped?: boolean;
}

/**
 * The provenance ground a record from `writer` carries when delivered to
 * `target`, read from claims and records already read, or a refusal when the
 * writer may not reach the target at all. A target the writer itself owns
 * is refused before any leg is read, since an owner does not message
 * itself. Reach then holds on any of four legs: the writer holds a reader
 * claim on the target (a reader steering the owner it reads); the writer
 * owns the coordinator persona (the coordinator addressing any persona);
 * the writer owns a named persona other than `default` (a named persona's
 * owner addressing any persona, the worker leg); or the answer leg below.
 * The worker leg tests nothing about the target, so a record to a persona
 * no live session owns waits for that persona's next drain. Every claim
 * leg is a claim a session issues itself: any plugin-loaded session on
 * this machine can take a reader claim, own a named persona through
 * agentic_identity, or own the coordinator persona while no live session
 * holds it. Excluding `persona:default` keeps out a session that has done
 * none of that, which is every plugin-loaded session at start, and nothing
 * more.
 *
 * The answer leg marks the architect's answer to a persona that asked it,
 * and it is judged at send. The writer owns the architect persona, the
 * target persona has a live owner, and that owner's session wrote a record
 * to the architect persona whose status is `delivered` or `answered` and
 * which passes deliveryRecordProblem: a record the architect has taken
 * delivery of and not resolved. The ground then carries that record's id
 * as `answersRecord`, which agentic_say stamps on the answer it writes.
 * agentic_resolve's note push stamps the resolved record's id instead. At
 * delivery the leg holds on that stamp and on the writer still owning the
 * architect persona, with no read of the architect's inbox, so an answer
 * admitted at send is delivered under the architect's label even where the
 * architect resolves the record it answers, or the target changes owner,
 * before it arrives. The stamp's value is never spliced into a label or
 * any other text.
 *
 * The ground names the strongest standing the writer holds, in this order:
 * `COORDINATOR` when the writer owns the coordinator persona;
 * `READER:<target>` when the writer holds a reader claim on the target;
 * `WORKER:<architect persona>` when the writer owns the architect persona,
 * on the answer leg or the worker leg, whatever other persona it owns or
 * reads; on the worker leg to any persona but the architect,
 * `READER:<persona>` naming the alphabetically first persona the writer
 * reads where it reads any, and otherwise `WORKER:<persona>` naming the
 * alphabetically first named persona it owns; and on the worker leg to the
 * architect, that `WORKER:<persona>` whatever else the writer reads, since
 * the architect works a WORKER record as its own and reads a READER record
 * as information. A reader claim on another persona is not a reach leg by
 * itself. The gate and the label are one rule over one claims array, so a
 * record that is delivered is a record that is labelled. The label names
 * only a persona the writer owns or reads under the claims read here, so a
 * `WORKER:<architect persona>` label proves its writer owned the architect
 * persona at the moment the label was given, which the effort gate in
 * hooks/index.ts reads.
 *
 * The persona a READER or WORKER ground would name is store data any
 * process can write straight into the claims, so it is held to the bracket
 * rule here as well as at the name rule's entry points: a name that fails
 * it is refused as `bad_name`, with the reason, and the writer does not
 * reach the target at all. `no_claim` is the refusal when no leg holds.
 */
export type DeliveryGround =
  | { ground: string; answersRecord?: string }
  | { refused: "no_claim" }
  | { refused: "bad_name"; persona: string; problem: string };

// The answer leg of deliveryGroundIn: null when it does not hold, and
// otherwise the id of the record that opened it at send, or "" where a
// delivery site admitted the record on its stamp.
function answerLegOpener(claims: UnionedClaim[], target: string, writer: string, architect: ArchitectLine): string | null {
  if (architect.persona === "" || !holdsOwnerClaim(claims, writer, architect.persona)) return null;
  if (architect.stamped === true) return "";
  const targetOwner = commonsWinner(claims, personaKey(target));
  if (targetOwner === null) return null;
  // A quiet record asks its receiver for nothing, so no answer is stamped to
  // it and it holds no answer leg open.
  const opener = architect.records.find((r) => r.from === targetOwner
    && (r.status === "delivered" || r.status === "answered")
    && !isQuietRecord(r)
    && deliveryRecordProblem(r) === null);
  return opener === undefined ? null : opener.id;
}

export function deliveryGroundIn(
  claims: UnionedClaim[],
  target: string,
  writer: string,
  coordinatorPersona: string,
  architect: ArchitectLine,
): DeliveryGround {
  if (holdsOwnerClaim(claims, writer, coordinatorPersona)) return { ground: COORDINATOR_GROUND };
  if (holdsOwnerClaim(claims, writer, target)) return { refused: "no_claim" };
  const workerLeg = holdsOwnerClaim(claims, writer, undefined, "default");
  const readerPersonas = readerPersonasOf(claims, writer);
  const readsTarget = readerPersonas.includes(target);
  // The answer leg is read beside the worker leg, so an architect's answer
  // is stamped even where the worker leg or a reader claim on the target
  // would admit it unstamped.
  const opener = answerLegOpener(claims, target, writer, architect);
  // The answer leg holds only for a writer owning the architect persona, so
  // this one test covers it and the worker leg alike.
  const ownsArchitect = architect.persona !== "" && holdsOwnerClaim(claims, writer, architect.persona);
  let kind: string;
  let persona: string;
  if (readsTarget) {
    kind = "READER";
    persona = target;
  } else if (ownsArchitect) {
    kind = "WORKER";
    persona = architect.persona;
  } else if (workerLeg && readerPersonas.length > 0 && target !== architect.persona) {
    kind = "READER";
    persona = readerPersonas[0];
  } else if (workerLeg) {
    kind = "WORKER";
    persona = ownedNamedPersonasOf(claims, writer)[0];
  } else {
    return { refused: "no_claim" };
  }
  const problem = bracketSafeProblem(persona);
  if (problem !== null) return { refused: "bad_name", persona, problem };
  return opener ? { ground: `${kind}:${persona}`, answersRecord: opener } : { ground: `${kind}:${persona}` };
}

/**
 * The records the answer leg reads at the send gate and the inbox read for
 * `writer`: every inbox record addressed to the architect persona when
 * `writer` owns that persona under `claims`, and otherwise none, with no
 * store read.
 */
export async function architectLineRecords(
  store: CommonsStore,
  claims: UnionedClaim[],
  writer: string,
  architectPersona: string,
): Promise<InboxRecord[]> {
  if (architectPersona === "" || !holdsOwnerClaim(claims, writer, architectPersona)) return [];
  return listInboxRecords(store, architectPersona);
}

/**
 * The ArchitectLine the three delivery sites pass for `rec`: no records,
 * and `stamped` where the record carries a non-empty `answersRecord`
 * string. The stamp's value is store data and is read here for presence
 * alone, never spliced into text.
 */
export function deliveryArchitectLine(architectPersona: string, rec: { answersRecord?: unknown }): ArchitectLine {
  return { persona: architectPersona, records: [], stamped: typeof rec.answersRecord === "string" && rec.answersRecord !== "" };
}

/**
 * Whether a record stored under `ground` is held for the drain by design: a
 * record under the coordinator's ground, or under the architect persona's
 * WORKER ground where the plugin holds an architect (`architectPersona` is
 * not ""), breaks in on the sender's urgent flag alone and otherwise waits
 * for the drain. The delivery break-in and the self-review message_wait
 * signal both read this, so the grounds the break-in passes over and the
 * grounds the signal does not count cannot drift apart. A cited record that
 * is not quiet waits for the drain on any ground, and both read
 * isCitedRecord below for it, so that hold cannot drift apart either.
 */
export function heldForDrain(ground: string, architectPersona: string): boolean {
  return ground === COORDINATOR_GROUND || (architectPersona !== "" && ground === `WORKER:${architectPersona}`);
}

/**
 * Whether a stored record is quiet: its `quiet` field is the boolean true,
 * its `urgent` field is not true, and it carries no `answers`. A quiet
 * record asks its receiver for nothing, so the drain takes it with no prompt
 * submitted and the break-in scan carries it on a tool result. The fields are
 * store data any plugin-loaded session can write, so a string or a number in
 * `quiet` is not the mark, and a record carrying the mark beside `urgent` or
 * `answers`, which no send writes, reads as not quiet and is delivered as an
 * unmarked record is. Every site that treats a record as quiet reads it here.
 */
export function isQuietRecord(rec: { quiet?: unknown; urgent?: unknown; answers?: unknown }): boolean {
  return rec.quiet === true && rec.urgent !== true && !rec.answers;
}

/**
 * Whether a stored record cites an operator message: its `operatorMessage`
 * field holds any value but undefined or null. The field is store data, so
 * a value of the wrong shape still makes the record cited, and the drain's
 * delivery says the id did not verify. A cited record that is not quiet
 * never breaks into a running turn: the drain alone delivers it, after the
 * broker's lookup. A quiet record holding an id is the exception: the quiet
 * carry delivers it as a quiet record, with no lookup and no block, so it
 * reaches its reader as a record citing nothing. Every site that treats a
 * record as cited reads it here.
 */
export function isCitedRecord(rec: { operatorMessage?: unknown }): boolean {
  return rec.operatorMessage !== undefined && rec.operatorMessage !== null;
}

/**
 * Whether a record was taken by a session that is gone and never answered it,
 * so the drain of `mySessionId` gives it back to pending. It holds where the
 * record reads `delivered`, is not quiet, names a taker other than
 * `mySessionId` that holds no claim of any kind in `claims`, was not given back
 * so before, was given back by refused turns fewer than REFUSED_RETURNS_MAX
 * times, and was delivered no earlier than `keptSince`. `claims` is a
 * readAllClaims read, which holds live claims alone. `keptSince` is the time
 * now less the keep time the sweep gives an open record, so a record the sweep
 * is due to delete is left to it. The fields are store data any plugin-loaded
 * session can write, so a `takenBy` that is not a non-empty string names no
 * taker, a `carried` holding any value counts as given back before, and a
 * `refusedReturns` that is not a number or a `deliveredAt` that is not a finite
 * one refuses the record.
 */
export function isLeftByTaker(
  rec: { status?: unknown; takenBy?: unknown; carried?: unknown; refusedReturns?: unknown; deliveredAt?: unknown; quiet?: unknown; urgent?: unknown; answers?: unknown },
  mySessionId: string,
  claims: UnionedClaim[],
  keptSince: number,
): boolean {
  const { takenBy, refusedReturns = 0, deliveredAt } = rec;
  return rec.status === "delivered"
    && !isQuietRecord(rec)
    && typeof takenBy === "string" && takenBy !== "" && takenBy !== mySessionId
    && rec.carried === undefined
    && typeof refusedReturns === "number" && refusedReturns < REFUSED_RETURNS_MAX
    && typeof deliveredAt === "number" && Number.isFinite(deliveredAt) && deliveredAt >= keptSince
    && !claims.some((c) => c.holder === takenBy);
}

// The note a drain writes on a record it skips because the record's writer
// holds no live claim reaching the persona. sentRecordFate compares it.
export const SKIP_NOTE_NO_CLAIM = "Skipped at delivery: the writer held no live claim reaching this persona.";

/**
 * What an entry of the sent list (SentRecord in hooks/agent-state.ts) owes the
 * session `mySessionId`. `rec` is the entry's record as its key reads now, or
 * null where the store holds none, and `claims` is a readAllClaims read, which
 * holds live claims alone.
 * - `wait`: the writer is this session or still holds a claim of any kind, or
 *   the record reads `delivered` or a status this rule does not know. The
 *   entry is read again at a later tick.
 * - `stranded`: the record is pending, or was skipped because its writer held
 *   no live claim. No session will deliver it, so the sender is told.
 * - `settled`: the record is answered, resolved, skipped for another reason
 *   or absent, and there is nothing to tell.
 * The status and the note are store data any plugin-loaded session can write,
 * so they are compared here and never shown.
 */
export function sentRecordFate(
  entry: { writer: string },
  rec: { status?: unknown; note?: unknown } | null,
  mySessionId: string,
  claims: UnionedClaim[],
): "stranded" | "settled" | "wait" {
  if (entry.writer === mySessionId || claims.some((c) => c.holder === entry.writer)) return "wait";
  if (rec === null) return "settled";
  switch (rec.status) {
    case "pending":
      return "stranded";
    case "skipped":
      return rec.note === SKIP_NOTE_NO_CLAIM ? "stranded" : "settled";
    case "answered":
    case "resolved":
      return "settled";
    default:
      return "wait";
  }
}

/**
 * The plugin's own line before a record that holds `carried`, in the context
 * of the record's prompt or beside its line on a tool result.
 */
export const CARRIED_RECORD_LINE = "[CARRIED RECORD] An earlier session of this persona took the record that follows and ended with no answer to it on record. That session may have acted on it already, so check the goal tree and the repository before you act on it.";

/**
 * The one rule for the record fields a delivery reads: `id` is a non-empty
 * string that passes the bracket rule above, and `text` is a string, or is
 * absent while `bodies.text` holds a well-formed body id. Both are store
 * data any plugin-loaded session wrote: an id carrying "]" could close the
 * bracket early and forge the text after it, and a text that is not a
 * string cannot be quoted line by line. Returns the reason, naming the
 * field, or null when the record is deliverable; the three delivery sites
 * apply this rule and deliver nothing under a refused record. It reads no
 * file: a delivery site puts the text back with putBackText afterwards and
 * refuses a record whose body cannot be read the same way.
 */
export function deliveryRecordProblem(rec: { id: unknown; text?: unknown; bodies?: unknown }): string | null {
  if (typeof rec.id !== "string" || rec.id.length === 0) return "id must be a non-empty string";
  const idProblem = bracketSafeProblem(rec.id);
  if (idProblem !== null) return `id ${idProblem}`;
  if (typeof rec.text === "string") return null;
  const bodies = rec.bodies;
  const bodyId = rec.text === undefined && bodies !== null && typeof bodies === "object" ? (bodies as Record<string, unknown>).text : undefined;
  if (!isBodyId(bodyId)) return "text must be a string";
  return null;
}

/**
 * The mark a delivery bracket carries after the record id, or "plain" for
 * none.
 */
export type DeliveryMark = "plain" | "urgent" | "waited" | "quiet";

/**
 * The bracket every delivered record opens with: `[<ground> id=<id>]` on a
 * plain delivery, `[<ground> id=<id>, urgent]` where the sender flagged the
 * record, `[<ground> id=<id>, waited]` where an unflagged record broke
 * into a running turn because it had waited past the bound, and
 * `[<ground> id=<id>, quiet]` where the sender marked the record as asking
 * for nothing. The marker says why the record arrived and grants nothing:
 * delegated authority comes only from a coordinator prompt, never from a
 * bracket on a tool result. The quiet mark tells its reader the record is
 * information, whatever persona the ground names: it opened no turn, it is
 * not replied to and owes no agentic_resolve, and it takes the standing of
 * the turn it lands in.
 * `ground` is what deliveryGroundIn returned and `id` has passed
 * deliveryRecordProblem. The id rides in-band because agentic_inbox returns
 * nothing to the owner, so nothing else tells the owner the id agentic_resolve
 * takes.
 * `verified` adds `operator-verified` after any mark, on a cited record whose
 * operator message the broker confirmed at this delivery; the lines the
 * plugin writes under the bracket carry what the broker read.
 */
export function deliveryPrefix(ground: string, id: string, mark: DeliveryMark, verified = false): string {
  return `[${ground} id=${id}${mark === "plain" ? "" : `, ${mark}`}${verified ? ", operator-verified" : ""}]`;
}

/**
 * Every line of `body` after the first, quoted with `> `, split on
 * LINE_TERMINATOR and joined with LF. Applied to any store-sourced body that
 * follows a bracket on its first line, so a body carrying a line break and
 * then a bracket cannot read as a second plugin-submitted line.
 */
export function quoteContinuationLines(body: string): string {
  const [first, ...rest] = body.split(LINE_TERMINATOR);
  return [first, ...rest.map((line) => `> ${line}`)].join("\n");
}

/**
 * Every line of `body` quoted with `> `, its first included. Applied where a
 * whole line of a line-structured prompt is text carried out of a file rather
 * than composed by the plugin, so the reader can tell the two apart by the
 * line's own opening: a composed line of such a prompt opens with "- " and a
 * carried one opens with "> ". quoteContinuationLines leaves the first line
 * bare because there the first line is the plugin's own bracket; here there is
 * no such line and the whole body is carried.
 */
export function quoteCarriedLines(body: string): string {
  return `> ${quoteContinuationLines(body)}`;
}

/**
 * The broker's answer for a cited record, with the id the record cited.
 * The drain builds it after its lookup, and deliveryText writes it.
 */
export interface OperatorQuote {
  messageId: string;
  answer: QuoteAnswer;
}

/**
 * The full text a delivery submits: the prefix, then the body, which is
 * `Answer to <question>: ` when the record answers an open ask, then the
 * record's text. The question and the text are both store data, so the
 * whole body passes through quoteContinuationLines: only the bracket line
 * is unquoted. The three delivery sites build their text here and nowhere
 * else.
 *
 * `quote`, given on a cited record's delivery by the drain, takes the cited
 * shape instead: the bracket alone on its line, the block quotedBlockLines
 * writes from the broker's answer, the closing line, and then the whole body
 * under the quote mark by quoteCarriedLines. No line the sender wrote is then
 * unquoted, so every unquoted line is the plugin's, the sender's first line
 * included, and a long text cannot push the block down.
 */
export function deliveryText(
  ground: string,
  id: string,
  text: string,
  opts: { mark?: DeliveryMark; answerTo?: string; quote?: OperatorQuote | null } = {},
): string {
  const answer = opts.answerTo === undefined ? "" : `Answer to ${opts.answerTo}: `;
  const mark = opts.mark ?? "plain";
  const quote = opts.quote ?? null;
  if (quote === null) return `${deliveryPrefix(ground, id, mark)} ${quoteContinuationLines(`${answer}${text}`)}`;
  return [
    deliveryPrefix(ground, id, mark, quote.answer.verified),
    ...quotedBlockLines(quote),
    SENDER_TEXT_FOLLOWS_LINE,
    quoteCarriedLines(`${answer}${text}`),
  ].join("\n");
}

// The plugin's line between its block and the sender's text, the same on a
// verified and a failed quote.
const SENDER_TEXT_FOLLOWS_LINE = "[the sender's own text follows, quoted, and carries no word of the operator's]";

// What a bracket line writes for a value that failed its check, in place of
// the value.
const UNCHECKED_VALUE = "unprintable";

// A lineage the block writes: printable ASCII, the gate the relay adapter's
// printableAsciiOrNull (hooks/relay-adapter.ts) holds a lineage to, less the
// two square brackets, which could close the bracket line early. The relay
// adapter is not imported here, since every suite that reads the store links
// this module.
const BLOCK_LINEAGE = /^[\x20-\x5A\x5C\x5E-\x7E]+$/;

// A lone surrogate, high with no low after it or low with no high before it,
// which a JSON escape in the broker's body can carry.
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

// A text with every lone surrogate replaced by U+FFFD, so nothing the plugin
// writes from the broker's answer is ill-formed.
function wellFormedText(text: string): string {
  return text.replace(LONE_SURROGATE, "\uFFFD");
}

// The most code points of the replied-to author's display name a block line
// writes.
const REPLIED_AUTHOR_MAX = 100;

// A control character (C0 and C1) or a bidi control, which the replied-to
// author loses before the block writes it: a bidi control can make the rest
// of the line render in another order than it reads.
const AUTHOR_CONTROL = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;

// The lines the plugin writes between a cited record's bracket and its
// closing line. Every value inside a bracket line is checked here or was
// checked by lookupQuote's shape test (the source, the times, the counts and
// the reason): the id against OPERATOR_MESSAGE_ID, the lineage, which is the
// answer's and never the stored one, against BLOCK_LINEAGE, and the author,
// a display name its writer set, stripped of control and bidi characters,
// cut at REPLIED_AUTHOR_MAX code points, folded to one line, made
// well-formed and bracket-safe. The line labels it a display name, since it
// names no account. The author is the last field, so nothing it holds can
// read as a later field. A failure
// writes no id, since a malformed one is among its causes. The quoted texts
// are the broker's, made well-formed and carried under the quote mark.
function quotedBlockLines(quote: OperatorQuote): string[] {
  const { answer } = quote;
  if (!answer.verified) return [`[an operator message id was attached and did not verify: ${answer.reason}]`];
  const messageId = OPERATOR_MESSAGE_ID.test(quote.messageId) ? quote.messageId : UNCHECKED_VALUE;
  const lineage = BLOCK_LINEAGE.test(answer.lineage) ? answer.lineage : UNCHECKED_VALUE;
  const lines = [
    `[operator message id=${messageId}, lineage ${lineage}, source ${answer.source}, written ${answer.at}, edited ${answer.editedAt ?? "never"}, files ${answer.files}${answer.textCut ? ", text cut" : ""}]`,
    quoteCarriedLines(wellFormedText(answer.text)),
  ];
  const replied = answer.repliedTo;
  if (replied === null) lines.push("[replied to: nothing, so this message answers no question]");
  else if ("gone" in replied) lines.push("[replied to: a message deleted or unreadable]");
  else {
    const author = bracketSafeText(oneLine(wellFormedText(headPoints(replied.author.replace(AUTHOR_CONTROL, ""), REPLIED_AUTHOR_MAX))));
    lines.push(
      `[replied to: ${replied.fromSelf ? "written by this fleet's bot" : "not written by this fleet's bot"}, written ${replied.at}, edited ${replied.editedAt ?? "never"}, files ${replied.files}${replied.textCut ? ", text cut" : ""}, author display name ${author}]`,
      quoteCarriedLines(wellFormedText(replied.text)),
    );
  }
  return lines;
}

/**
 * deliveryGroundIn at the send gate, over one fresh read of the commons
 * claims and of the architect's records where the writer owns the architect
 * persona. On the answer leg the ground carries `answersRecord`, which
 * agentic_say stamps on the record it writes. agentic_resolve's note push
 * reads its ground through deliveryGroundIn over claims it already holds,
 * and on the answer leg stamps the resolved record's id instead. The claims
 * are read through `liveness`, as hooks/commons.ts's readAllClaims states;
 * null reads the store alone and is for unit suites.
 */
export async function deliveryGroundAtSend(
  store: CommonsStore,
  liveness: LivenessReader | null,
  target: string,
  writer: string,
  coordinatorPersona: string,
  architectPersona: string,
  staleAfterMs: number = 90_000,
): Promise<DeliveryGround> {
  const claims = await readAllClaims(store, liveness, staleAfterMs);
  const records = await architectLineRecords(store, claims, writer, architectPersona);
  return deliveryGroundIn(claims, target, writer, coordinatorPersona, { persona: architectPersona, records });
}

/**
 * Whether deliveryGroundAtSend admits `writer` to `target`: the inbox read's
 * gate, the same rule the send gate applies.
 */
export async function mayReachPersona(
  store: CommonsStore,
  liveness: LivenessReader | null,
  target: string,
  writer: string,
  coordinatorPersona: string,
  architectPersona: string,
  staleAfterMs: number = 90_000,
): Promise<boolean> {
  return "ground" in await deliveryGroundAtSend(store, liveness, target, writer, coordinatorPersona, architectPersona, staleAfterMs);
}

// The value of a `seq:<persona>:<writerSessionId>` key: the highest sequence
// number the writer has used for that persona, and when it was written.
interface SeqFloor {
  seq: number;
  at: number;
}

// A sequence number the next send can add one to: a safe non-negative
// integer below `Number.MAX_SAFE_INTEGER`. At 2^53 and above `seq + 1`
// equals `seq`, so a writer taking that number would overwrite its own
// record.
function isUsableSeq(seq: unknown): seq is number {
  return typeof seq === "number" && Number.isSafeInteger(seq) && seq >= 0 && seq < Number.MAX_SAFE_INTEGER;
}

// The writer's floor for `persona`, or 0 where it holds none. A value that
// does not parse or carries no usable `seq` reads as no floor rather than
// throwing, so a corrupt key never stops a send.
async function readSeqFloor(
  store: CommonsStore,
  persona: string,
  writerSessionId: string,
): Promise<number> {
  const floor = parseStoreRecord<SeqFloor>(await store.get(seqKey(persona, writerSessionId)));
  const seq = floor?.seq;
  return isUsableSeq(seq) ? seq : 0;
}

/**
 * Get the highest inbox seq a writer session has used for a persona: the
 * larger of its live `inbox:` keys' highest and its floor key, so a writer
 * whose every record has rolled or been swept still takes the next number
 * rather than starting again at 1. Returns 0 for a writer with no keys and
 * no floor.
 */
export async function getHighestInboxSeq(
  store: CommonsStore,
  persona: string,
  writerSessionId: string,
): Promise<number> {
  const keys = await store.keys();
  const prefix = `${INBOX_PREFIX}${persona}:${writerSessionId}:`;
  let maxSeq = 0;
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      const seqStr = key.slice(prefix.length);
      const seq = parseInt(seqStr, 10);
      if (isUsableSeq(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return Math.max(maxSeq, await readSeqFloor(store, persona, writerSessionId));
}

/**
 * Write a `say` record the plugin composed, rather than one a tool call
 * carried, to `target`'s inbox from `writerSessionId`, under the next
 * sequence number that writer holds for that persona. Returns the record id,
 * the writer and the sequence number, which is what a caller needs to read
 * the record back with readInboxRecord. The reach rule is the caller's to
 * apply before the call, the way agentic_say applies it before its own write.
 */
export async function sendPluginRecord(
  store: CommonsStore,
  target: string,
  writerSessionId: string,
  text: string,
  bodies?: RecordBodyWriteOption,
): Promise<{ id: string; writer: string; seq: number }> {
  const seq = await getHighestInboxSeq(store, target, writerSessionId) + 1;
  const id = await writeInboxRecord(store, target, writerSessionId, seq, text, "say", undefined, undefined, undefined, undefined, undefined, bodies);
  return { id, writer: writerSessionId, seq };
}

/**
 * The text of the record agentic_resolve sends to the sender's persona when
 * it resolves record `id` with a non-empty note: `Record <id> is resolved
 * <outcome>.` and the note after one space on the same line. The id stands
 * in clear in the record-id shape the transcript redactor reads as an
 * identifier.
 * The note is the resolver's own text, as an agentic_say text is, and the
 * delivery site quotes every line after the first through deliveryText.
 */
export function resolutionRecordText(id: string, outcome: InboxOutcome, note: string): string {
  return `Record ${id} is resolved ${outcome}. ${note}`;
}
