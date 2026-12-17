// proven-record.ts: the session's side of a wait on the verdict record. It
// reads record lines, judges which line ends a wait, and builds the text of a
// wait file and of the note a release leaves on the entry.
//
// The folder is `<home>/.claude/proven-done`. The manager writes the record,
// `record-YYYY-MM.jsonl`, one JSON object a line, and deletes a wait file,
// `waits/<wait id>.json`, once the wait has ended. Session code never imports
// a manager module, so the forms below are this module's own statement of the
// forms the manager's record.mjs and work.mjs hold, and
// test-personas/record-wait-unit-test.mjs writes lines with the manager's
// writer and reads them here, which holds the two statements to one form.
// The check id, repository name and commit forms come from hooks/proven-done.ts.
//
// A record line holds twelve keys in this order: v, seq, ts, type, id,
// outcome, method, commit, check, detail, prev and hash. `hash` is the SHA-256
// of JSON.stringify over the first eleven, and `prev` is the hash of the line
// before it. A line kept here holds the twelve keys in order, its own hash,
// and the stored hash of the line before it as its `prev`. That shows a line
// changed by mistake. It does not show a line a forger wrote whole, so a kept
// line's values are text from a folder any process of the account can write.
//
// The module makes no engine call: each read takes its file calls from its
// caller. No exported function throws to its caller.

import { OWNER_NOTE_MAX, PERSONA_NAME_RE, QUEUE_PULL_REQUEST_LINK_FORM, bracketSafeText, headPoints, oneLine } from "./agent-state";
import { isCheckId, isCommit, isRepoName, provenDoneDirOf, requestNameOf } from "./proven-done";

const LINE_KEYS = ["v", "seq", "ts", "type", "id", "outcome", "method", "commit", "check", "detail", "prev", "hash"] as const;
const HASHED_KEYS = LINE_KEYS.slice(0, 11);
const FILE_RE = /^record-\d{4}-\d{2}\.jsonl$/;
const WAIT_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const WAIT_MAX = 120;
// A pull request's record id, `<owner>/<repository>#<number>`, within the
// record's id form: the owner opens with a character that form allows at its
// start, and the number opens with no 0.
const PULL_ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+#[1-9][0-9]{0,8}$/;
const RECORD_ID_MAX = 160;
const COMMIT_SHOWN = 12;
const AUTHOR_MAX = 60;

// A heartbeat is fresh within 180 seconds of now, before or after, and
// stopped once it is 900 seconds old.
export const HEARTBEAT_FRESH_MS = 180_000;
export const HEARTBEAT_STOPPED_MS = 900_000;
// The limit every wait file this plugin writes carries: one day.
export const WAIT_LIMIT_SECONDS = 86_400;
// How long an entry waits on a check with no line that ends the wait before
// the release step returns it to pending by itself.
export const RECORD_WAIT_FALLBACK_MS = 25 * 60 * 60_000;

export const RECORD_VERDICT_WORDS = ["pass", "fail", "broken"] as const;
export type RecordVerdictWord = (typeof RECORD_VERDICT_WORDS)[number];
// The six words a record waiter wakes with.
export type RecordReleaseWord = RecordVerdictWord | "timed out" | "manager down" | "no verdict in 25 hours";

// A kept line. Only its keys, hash and prev were judged, so each value is
// read with a test of its type where it is used.
export type RecordLine = { [K in (typeof LINE_KEYS)[number]]: unknown };

// The nine keys of a wait file, in their order. `v` is always 1.
export type WaitFields = {
  wait: string;
  type: "check" | "pull-request";
  id: string;
  commit: string;
  after: number;
  limitSeconds: number;
  by: string;
  at: string;
};

const isObject = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);

// A wait id: 1 to 120 characters, opening with a letter, a digit or an
// underscore, then those, a dot or a hyphen.
export function isWaitId(x: unknown): x is string {
  return typeof x === "string" && x.length >= 1 && x.length <= WAIT_MAX && WAIT_RE.test(x);
}

// The lines of one record file the reader keeps, in order. A text line is a
// candidate where it parses as a JSON object; a candidate is kept where its
// keys are the twelve in order, its hash is right, and its prev equals the
// stored hash of the candidate before it, kept or not. The first candidate is
// not judged on prev. `sha256` maps a string to its SHA-256 in lower-case
// hexadecimal.
export function parseRecord(text: string, sha256: (text: string) => string): RecordLine[] {
  const kept: RecordLine[] = [];
  let first = true;
  let beforeHash: unknown;
  for (const row of String(text).split("\n")) {
    let value: unknown;
    try {
      value = JSON.parse(row);
    } catch {
      continue;
    }
    if (!isObject(value)) continue;
    const keys = Object.keys(value);
    let whole = keys.length === LINE_KEYS.length && keys.every((key, i) => key === LINE_KEYS[i]);
    if (whole) {
      const body: Record<string, unknown> = {};
      for (const key of HASHED_KEYS) body[key] = value[key];
      try {
        whole = sha256(JSON.stringify(body)) === value.hash;
      } catch {
        whole = false;
      }
    }
    if (whole && !first && value.prev !== beforeHash) whole = false;
    first = false;
    beforeHash = value.hash;
    if (whole) kept.push(value as RecordLine);
  }
  return kept;
}

// The record file names among `names`, oldest month first.
export function recordFileNames(names: readonly string[]): string[] {
  return names.filter((name) => typeof name === "string" && FILE_RE.test(name)).sort();
}

const seqOf = (line: RecordLine): number | null => (typeof line.seq === "number" && Number.isFinite(line.seq) ? line.seq : null);

// The newest kept check line for the check's record id and the commit with a
// seq above `after`, or null. A line whose id is the request's,
// `request/<check>-<first 12 characters of the commit>`, counts whatever its
// commit holds: the manager writes a broken line under it for a request it
// could not run.
export function verdictFor(lines: readonly RecordLine[], id: string, commit: string, after: number): RecordLine | null {
  const check = id.slice(id.indexOf("/") + 1);
  const requestId = `request/${requestNameOf(check, commit)}`;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    const seq = seqOf(line);
    if (line.type !== "check" || seq === null || !(seq > after)) continue;
    if ((line.id === id && line.commit === commit) || line.id === requestId) return line;
  }
  return null;
}

// How many of the newest kept check lines for the id carry fail, counted back
// from the newest to the first that does not.
export function failsInARow(lines: readonly RecordLine[], id: string): number {
  let fails = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.type !== "check" || line.id !== id) continue;
    if (line.outcome !== "fail") break;
    fails += 1;
  }
  return fails;
}

// The newest kept line of the type and id that ends the thing, or null. A
// wait ends on timed-out. A pull request ends on merged, or on closed with a
// ts at or after `since`, in milliseconds, since one closed and opened again
// is open.
export function endingFor(lines: readonly RecordLine[], type: "wait" | "pull-request", id: string, since: number): RecordLine | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.type !== type || line.id !== id) continue;
    if (type === "wait" && line.outcome === "timed-out") return line;
    if (type === "pull-request") {
      if (line.outcome === "merged") return line;
      if (line.outcome === "closed" && typeof line.ts === "string" && Date.parse(line.ts) >= since) return line;
    }
  }
  return null;
}

// The wait id of one pause: the persona, the entry's id and the pause's time
// in whole milliseconds, joined by dots, or null where that is no wait id.
// The time makes each pause of an entry its own wait.
export function waitIdOf(persona: string, entryId: string, pausedAt: number): string | null {
  if (typeof persona !== "string" || typeof entryId !== "string" || typeof pausedAt !== "number" || !Number.isFinite(pausedAt)) return null;
  const id = `${persona}.${entryId}.${Math.floor(pausedAt)}`;
  return isWaitId(id) ? id : null;
}

// The record id of the pull request a link in QUEUE_PULL_REQUEST_LINK_FORM
// names, `<owner>/<repository>#<number>`, or null where the link is off that
// form or the id is off the record's.
export function pullRequestIdOf(link: string): string | null {
  if (typeof link !== "string" || !QUEUE_PULL_REQUEST_LINK_FORM.test(link)) return null;
  const parts = link.split("/");
  const id = `${parts[3]}/${parts[4]}#${parts[6]}`;
  return id.length <= RECORD_ID_MAX && PULL_ID_RE.test(id) ? id : null;
}

// The text of a wait file: one JSON object of the nine keys in their order.
export function waitText(fields: WaitFields): string {
  return JSON.stringify({
    v: 1,
    wait: fields.wait,
    type: fields.type,
    id: fields.id,
    commit: fields.commit,
    after: fields.after,
    limitSeconds: fields.limitSeconds,
    by: fields.by,
    at: fields.at,
  });
}

// The ASCII double quote and the look-alike double quotes a reader can take
// for one: U+201C to U+201F, U+2033, U+2036, U+275D, U+275E, U+301D to U+301F
// and U+FF02. The set is closed at these.
const DOUBLE_QUOTES = /["\u201C-\u201F\u2033\u2036\u275D\u275E\u301D-\u301F\uFF02]/g;
// The C0 controls, and the bidirectional embedding, override and isolate
// controls U+202A to U+202E and U+2066 to U+2069, which reorder the text
// shown around them.
const CONTROLS = /[\u0000-\u001F\u202A-\u202E\u2066-\u2069]/g;

// A record line's text as data a session quotes: one line, each line break a
// space; each control above removed; and each double quote of DOUBLE_QUOTES a
// single quote, so the text cannot close a double-quoted span. A value that
// is not a string is the empty string.
function dataText(x: unknown): string {
  return typeof x === "string" ? oneLine(x).replace(CONTROLS, "").replace(DOUBLE_QUOTES, "'") : "";
}

// The note a release of a record waiter leaves on the entry. A verdict names
// the word, the count of fails in a row for a fail, and the line's detail,
// quoted under a label naming it the check's printed data; a
// broken check or a third fail in a row adds a sentence telling the worker to
// tell the check's author, named where `by` has a persona name's form and 60
// characters or fewer. The other three words say no verdict was read. A note
// past OWNER_NOTE_MAX is cut in its detail alone, so the closing sentence
// stays whole.
export function noteFor(word: RecordReleaseWord, id: string, commit: string, detail: unknown, fails: number, by: unknown): string {
  const head = `check ${id} at ${String(commit).slice(0, COMMIT_SHOWN)}: ${word}`;
  if (word !== "pass" && word !== "fail" && word !== "broken") return `${head}, so no verdict was read`;
  const counted = word === "fail" ? `${head}, fail ${fails} in a row` : head;
  const author = typeof by === "string" && by.length <= AUTHOR_MAX && PERSONA_NAME_RE.test(by) ? by : "named in its declaration";
  const tail = word === "broken" || (word === "fail" && fails >= 3) ? ` Tell the check's author, ${author}.` : "";
  // The detail is a check script's own text, read from a folder any process
  // of the account writes, so the note quotes it under a label that names it
  // the check's printed data, never the owner's own words. dataText makes
  // each double quote of its closed set a single one, so the detail cannot
  // close the quote with one of those.
  const said = dataText(detail);
  if (said === "") return headPoints(`${counted}${tail}`, OWNER_NOTE_MAX);
  const opened = `${counted}: the check printed, as data: "`;
  const room = OWNER_NOTE_MAX - [...opened].length - 1 - [...tail].length;
  if (room <= 0) return headPoints(`${counted}${tail}`, OWNER_NOTE_MAX);
  return `${opened}${headPoints(said, room)}"${tail}`;
}

// The reading of `heartbeat.json`'s text, null where the file is absent:
// fresh within HEARTBEAT_FRESH_MS of now either side; stopped where the text
// is no JSON object whose ts Date.parse reads, or its ts is more than
// HEARTBEAT_STOPPED_MS before now; neither in every other case.
export function heartbeatOf(text: string | null, now: number): "fresh" | "stopped" | "neither" {
  if (text === null) return "stopped";
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return "stopped";
  }
  const at = isObject(value) && typeof value.ts === "string" ? Date.parse(value.ts) : NaN;
  if (Number.isNaN(at)) return "stopped";
  if (Math.abs(now - at) <= HEARTBEAT_FRESH_MS) return "fresh";
  return now - at > HEARTBEAT_STOPPED_MS ? "stopped" : "neither";
}

// One record file as last read: its name, its size by stat, and the lines
// kept from it.
export type RecordFileRead = { name: string; size: number; lines: RecordLine[] };

export type RecordReadDeps = {
  exists: (path: string) => Promise<boolean>;
  list: (path: string) => Promise<{ name: string }[]>;
  stat: (path: string) => Promise<{ size: number; mtimeMs?: number }>;
  read: (path: string) => Promise<string>;
  sha256: (text: string) => string;
};

// The record's kept lines, from the two newest record files in `dir`, the
// older file's lines first. The manager's sweep judges a wait by the same two
// files, so a line in an older file ends no wait on either side. A file whose
// name and size by stat match one in `last` is not read again. An absent
// folder reads as no lines. `ok` is false where a list, stat or read rejects.
export async function readRecordLines(deps: RecordReadDeps, dir: string, last: readonly RecordFileRead[]): Promise<{ ok: true; files: RecordFileRead[]; lines: RecordLine[] } | { ok: false }> {
  try {
    if ((await deps.exists(dir)) !== true) return { ok: true, files: [], lines: [] };
    const listed = await deps.list(dir);
    const names = recordFileNames(listed.map((entry) => entry.name)).slice(-2);
    const files: RecordFileRead[] = [];
    for (const name of names) {
      const path = `${dir}/${name}`;
      const { size } = await deps.stat(path);
      const known = last.find((file) => file.name === name && file.size === size);
      files.push(known ?? { name, size, lines: parseRecord(String(await deps.read(path)), deps.sha256) });
    }
    return { ok: true, files, lines: files.flatMap((file) => file.lines) };
  } catch {
    return { ok: false };
  }
}

// What the record holds of the judge for one record id and commit, the rule
// the manager's judgeStateOf in judge.mjs states: `starts` counts the check
// lines of the method `judge` for that id and commit, and `ruling` is the
// outcome of the oldest of them that is `pass` or `fail`, or null. `lines`
// are oldest first.
export function judgeStateFor(lines: readonly RecordLine[], id: string, commit: string): { ruling: "pass" | "fail" | null; starts: number } {
  let ruling: "pass" | "fail" | null = null;
  let starts = 0;
  for (const line of lines) {
    if (!isObject(line)) continue;
    if (line.type !== "check" || line.method !== "judge" || line.id !== id || line.commit !== commit) continue;
    starts += 1;
    if (ruling === null && (line.outcome === "pass" || line.outcome === "fail")) ruling = line.outcome;
  }
  return { ruling, starts };
}

// judgeStateFor over every record file in `dir`, oldest file first, and not
// only the two newest readRecordLines reads, so a claim sees each ruling the
// manager's readRecord sees. A folder with no record file, or no folder, is an
// empty record. Null where a list or read rejects.
export async function judgeStateIn(deps: Pick<RecordReadDeps, "exists" | "list" | "read" | "sha256">, dir: string, id: string, commit: string): Promise<{ ruling: "pass" | "fail" | null; starts: number } | null> {
  try {
    if ((await deps.exists(dir)) !== true) return judgeStateFor([], id, commit);
    const listed = await deps.list(dir);
    const lines: RecordLine[] = [];
    for (const name of recordFileNames(listed.map((entry) => entry.name))) {
      for (const line of parseRecord(String(await deps.read(`${dir}/${name}`)), deps.sha256)) lines.push(line);
    }
    return judgeStateFor(lines, id, commit);
  } catch {
    return null;
  }
}

export type WaitStartDeps = RecordReadDeps & {
  // The home folder host.getHome() returned, or undefined.
  home: string | undefined;
  now: number;
};

const CHECK_REASON = "check must be 1 to 40 characters of a to z, 0 to 9 and the hyphen, and must not open with a hyphen";
const COMMIT_REASON = "commit must be the 40 characters of a commit id, in lower case";
const FILE_TEXT_MAX = 200;

const isWholeObject = (text: unknown): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(String(text));
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
};

// A value read from a file any process can write, as dataText gives it, with
// record brackets made harmless, cut to FILE_TEXT_MAX code points.
const fileText = (x: unknown): string => headPoints(bracketSafeText(dataText(x)), FILE_TEXT_MAX);

// The refusal a pause gets where the record already holds the verdict.
function alreadyWritten(line: RecordLine): { ok: false; reason: string } {
  const detail = fileText(line.detail);
  return { ok: false, reason: `the verdict is already written: ${fileText(line.outcome)}${detail === "" ? "" : `: ${detail}`}. Nothing is left to wait for` };
}

// Steps 3 to 8 of goal_edit's pause on a check, in order, stopping at the
// first that fails: the two forms, the home folder, the declaration, the
// manager's heartbeat, the record, and the request. Where every step holds,
// the wait may begin, on the check's record id and with `after` the seq of
// the record's newest kept line, or 0. The request is looked for only after
// the record is read: the manager deletes a request only after it writes its
// verdict, so a verdict of a request seen after the read is in that read with
// a ts at or after the request's modified time, or has a seq above `after`.
export async function waitStartOf(deps: WaitStartDeps, check: unknown, commit: unknown): Promise<{ ok: true; dir: string; id: string; after: number } | { ok: false; reason: string }> {
  if (!isCheckId(check)) return { ok: false, reason: CHECK_REASON };
  if (!isCommit(commit)) return { ok: false, reason: COMMIT_REASON };
  const home = typeof deps.home === "string" && deps.home.trim() !== "" ? deps.home.trim() : null;
  if (home === null) return { ok: false, reason: "the home folder is not known" };
  const dir = provenDoneDirOf(home);
  const readObject = async (path: string): Promise<Record<string, unknown> | null> => {
    try {
      return isWholeObject(await deps.read(path));
    } catch {
      return null;
    }
  };

  const declaration = await readObject(`${dir}/checks/${check}.json`);
  if (declaration === null || !isRepoName(declaration.repo)) return { ok: false, reason: `check '${check}' is not declared` };
  const id = `${declaration.repo}/${check}`;

  let beat: string | null = null;
  try {
    beat = String(await deps.read(`${dir}/heartbeat.json`));
  } catch {
    beat = null;
  }
  if (heartbeatOf(beat, deps.now) !== "fresh") {
    return { ok: false, reason: "the manager's heartbeat is absent or more than 180 seconds old, so nothing would end the wait" };
  }

  const unreadable = { ok: false as const, reason: "the verdict record cannot be read" };
  const first = await readRecordLines(deps, dir, []);
  if (!first.ok) return unreadable;
  const newest = first.lines.length > 0 ? first.lines[first.lines.length - 1].seq : 0;
  const after = Number.isSafeInteger(newest) && (newest as number) >= 0 ? (newest as number) : 0;
  const written = verdictFor(first.lines, id, commit, 0);
  if (written !== null && written.outcome === "pass") return alreadyWritten(written);

  const requestPath = `${dir}/requests/${requestNameOf(check, commit)}.json`;
  let requested = false;
  try {
    requested = (await deps.exists(requestPath)) === true;
  } catch {
    requested = false;
  }
  if (requested) {
    let modified: number | null = null;
    try {
      const { mtimeMs } = await deps.stat(requestPath);
      modified = typeof mtimeMs === "number" && Number.isFinite(mtimeMs) ? mtimeMs : null;
    } catch {
      modified = null;
    }
    if (modified !== null) {
      const at = written !== null && typeof written.ts === "string" ? Date.parse(written.ts) : NaN;
      if (written !== null && at >= modified) return alreadyWritten(written);
      return { ok: true, dir, id, after };
    }
  }
  // The record is append-only, so a file at the size the first read found
  // holds the lines that read kept, and only a grown or new file is read.
  const again = await readRecordLines(deps, dir, first.files);
  if (!again.ok) return unreadable;
  const verdict = verdictFor(again.lines, id, commit, 0);
  if (verdict !== null) return alreadyWritten(verdict);
  return { ok: false, reason: `no claim is waiting for check '${check}' on that commit, so call done_claim first` };
}
