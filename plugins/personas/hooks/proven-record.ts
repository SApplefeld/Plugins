// proven-record.ts: the session's side of a wait on the verdict record and of
// a subscription to it. It reads record lines, judges which line ends
// a wait, and builds the text of a wait file and of the note a release leaves
// on the entry. It holds the three acts of the `subscription` tool, which
// serve standing subscriptions, and the reader of a mailbox line,
// `wakes/<persona>.jsonl`, which takes a claim's line too.
//
// The folder is `<home>/.claude/proven-done`. The manager writes the record,
// `record-YYYY-MM.jsonl`, one JSON object a line, and deletes a wait file,
// `waits/<wait id>.json`, once the wait has ended. Session code never imports
// a manager module, so the forms below are this module's own statement of the
// forms the manager's record.mjs and work.mjs hold, and
// test-personas/record-wait-unit-test.mjs writes lines with the manager's
// writer and reads them here, which holds the two statements to one form.
// test-personas/subscription-unit-test.mjs does the same for a subscription's
// file, written here and read by the manager's reader.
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

import { OWNER_NOTE_MAX, PERSONA_NAME_RE, RECORD_THING_TYPES, bracketSafeText, headPoints, isPlanStem, isRecordThingId, oneLine, type PullRequestWaitOutcomes, type RecordThingType } from "./agent-state";
import { CLAIM_OUTCOMES, RECORD_REASON, claimSubscriptionOf, isCheckId, isCommit, isMailboxPersona, isRepoName, provenDoneDirOf, requestNameOf, type ProvenDoneOutcome } from "./proven-done";
import { pullRequestRecordIdOf, remoteAddressOf } from "./pull-request-host";
import { safeErrorText } from "./text";

const LINE_KEYS = ["v", "seq", "ts", "type", "id", "outcome", "method", "commit", "check", "detail", "prev", "hash"] as const;
const HASHED_KEYS = LINE_KEYS.slice(0, 11);
const FILE_RE = /^record-\d{4}-\d{2}\.jsonl$/;
const WAIT_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const WAIT_MAX = 120;
// A pull request's record id within the record's id form: on GitHub
// `<owner>/<repository>#<number>`, one slash, and on Azure DevOps
// `<organization>/<project>/<repository>#<number>`, two. The first name opens
// with a character that form allows at its start, and the number opens with
// no 0.
const PULL_ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)?#[1-9][0-9]{0,8}$/;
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
// The limit of a wait file on a plan, a goal entry or an ask: seven days, the
// manager's ceiling.
export const THING_WAIT_LIMIT_SECONDS = 604_800;
// How long an entry waits on a plan, a goal entry or an ask with no line that
// ends the wait before the release step returns it to pending by itself: an
// hour past the wait file's limit, so the manager's timed-out line comes first.
export const THING_WAIT_FALLBACK_MS = 169 * 60 * 60_000;

export const RECORD_VERDICT_WORDS = ["pass", "fail", "broken"] as const;
export type RecordVerdictWord = (typeof RECORD_VERDICT_WORDS)[number];
// The six words a waiter on a check wakes with.
export type RecordReleaseWord = RecordVerdictWord | "timed out" | "manager down" | "no verdict in 25 hours";

// The outcomes that end a plan, a goal entry and an ask, as the manager's
// record.mjs table marks them.
const THING_ENDS = {
  "plan": ["landed", "abandoned"],
  "goal-entry": ["complete", "abandoned"],
  "ask": ["answered", "withdrawn"],
} as const satisfies Record<RecordThingType, readonly string[]>;
// An outcome that ends a plan, a goal entry or an ask.
export type ThingEndWord = (typeof THING_ENDS)[RecordThingType][number];
// The words a waiter on a plan, a goal entry or an ask wakes with.
export type ThingReleaseWord = ThingEndWord | "timed out" | "manager down" | "no outcome in 7 days";

// A kept line. Only its keys, hash and prev were judged, so each value is
// read with a test of its type where it is used.
export type RecordLine = { [K in (typeof LINE_KEYS)[number]]: unknown };

// The keys of a wait file, in their order after `v`, which is always 1.
// `outcomes` is present only on a pull request's wait that names `ready`.
export type WaitFields = {
  wait: string;
  type: "check" | "pull-request" | RecordThingType;
  id: string;
  commit: string;
  after: number;
  limitSeconds: number;
  by: string;
  at: string;
  outcomes?: PullRequestWaitOutcomes;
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
// is open. Where `outcomes` names `ready` it also ends on a ready line at or
// after `since` that names a commit. hasEnded in the manager's waits.mjs
// applies the same rule: a wait the manager ends on a line not counted here
// would be written again on the next tick, without end.
export function endingFor(lines: readonly RecordLine[], type: "wait" | "pull-request", id: string, since: number, outcomes: readonly string[] = []): RecordLine | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.type !== type || line.id !== id) continue;
    if (type === "wait" && line.outcome === "timed-out") return line;
    if (type === "pull-request") {
      if (line.outcome === "merged") return line;
      const named = line.outcome === "closed" || (line.outcome === "ready" && outcomes.includes("ready") && isCommit(line.commit));
      if (named && typeof line.ts === "string" && Date.parse(line.ts) >= since) return line;
    }
  }
  return null;
}

// The newest kept line of the type and id whose outcome ends that plan, goal
// entry or ask, or null. A line of another type never counts, whatever its id.
export function endOf(lines: readonly RecordLine[], type: RecordThingType, id: string): RecordLine | null {
  const ends: readonly string[] | undefined = THING_ENDS[type];
  if (ends === undefined) return null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.type === type && line.id === id && typeof line.outcome === "string" && ends.includes(line.outcome)) return line;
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

// The record id of the pull request a link of either host names, as
// pullRequestRecordIdOf in hooks/pull-request-host.ts composes it, or null
// where the link is in neither form or the id is off the record's.
export function pullRequestIdOf(link: string): string | null {
  const id = pullRequestRecordIdOf(link);
  return id !== null && id.length <= RECORD_ID_MAX && PULL_ID_RE.test(id) ? id : null;
}

// The text of a wait file: one JSON object of the nine keys in their order,
// then `outcomes` where the wait holds it.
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
    ...(fields.outcomes === undefined ? {} : { outcomes: fields.outcomes }),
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

// The note a release of a plan, goal entry or ask waiter leaves on the entry:
// `<type> <id>: <word>`, then `: <detail>` where the line's detail is not
// empty, cut to OWNER_NOTE_MAX. The detail is text from a folder any process
// of the account writes, so it is made one line with its controls removed,
// its double quotes single and its record brackets harmless.
export function thingNoteFor(type: RecordThingType, id: string, word: ThingReleaseWord, detail: unknown): string {
  const said = bracketSafeText(dataText(detail));
  return headPoints(`${type} ${id}: ${word}${said === "" ? "" : `: ${said}`}`, OWNER_NOTE_MAX);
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

// The record's kept lines, from the two newest record files in `dir`, or
// from every record file where `every` is true, the older file's lines
// first. The manager's sweep judges a wait on a check or a pull request by
// the same two files, so a line in an older file ends no such wait on either
// side. A wait on a plan, a goal entry or an ask reads every file, since the
// thing's end can be older than the two newest. A file whose name and size by
// stat match one in `last` is not read again. An absent folder reads as no
// lines. `ok` is false where a list, stat or read rejects.
export async function readRecordLines(deps: RecordReadDeps, dir: string, last: readonly RecordFileRead[], every = false): Promise<{ ok: true; files: RecordFileRead[]; lines: RecordLine[] } | { ok: false }> {
  try {
    if ((await deps.exists(dir)) !== true) return { ok: true, files: [], lines: [] };
    const listed = await deps.list(dir);
    const all = recordFileNames(listed.map((entry) => entry.name));
    const names = every ? all : all.slice(-2);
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

const HEARTBEAT_REASON = "the manager's heartbeat is absent or more than 180 seconds old, so nothing would end the wait";
const CANNOT_REASON = "the running manager is an older build that cannot end a wait this way";
const HOME_REASON = "the home folder is not known";
const REPOS_REASON = "repos.json is absent or will not read as a version 1 list, so the repositories it lists are not known";

// The text of `heartbeat.json` in `dir` where it is fresh, and null where it
// is not or will not read.
async function freshBeatIn(deps: Pick<WaitStartDeps, "now" | "read">, dir: string): Promise<string | null> {
  try {
    const beat = String(await deps.read(`${dir}/heartbeat.json`));
    return heartbeatOf(beat, deps.now) === "fresh" ? beat : null;
  } catch {
    return null;
  }
}

// Whether the running manager can do what `word` names, by the list its
// heartbeat holds under `can`: the home folder is known, the heartbeat is
// fresh, and the list holds the word. A heartbeat with no such list comes
// from a build that names nothing it can do. `dir` is the manager's folder.
// The two last reasons speak of a wait, and a caller asking for another thing
// gives its own.
export async function managerCan(deps: Pick<WaitStartDeps, "home" | "now" | "read">, word: string, reasons = { heartbeat: HEARTBEAT_REASON, cannot: CANNOT_REASON }): Promise<{ ok: true; dir: string } | { ok: false; reason: string }> {
  const dir = recordDirOf(deps.home);
  if (dir === null) return { ok: false, reason: HOME_REASON };
  const beat = await freshBeatIn(deps, dir);
  if (beat === null) return { ok: false, reason: reasons.heartbeat };
  const can = isWholeObject(beat)?.can;
  return Array.isArray(can) && can.includes(word) ? { ok: true, dir } : { ok: false, reason: reasons.cannot };
}

// The record's folder under the home folder, or null where that is not known.
export function recordDirOf(home: unknown): string | null {
  return typeof home === "string" && home.trim() !== "" ? provenDoneDirOf(home.trim()) : null;
}

// The addresses `repos.json` in `dir` holds by repository name, or null where
// it will not read as one or its `v` is not 1. The manager's reader refuses
// another version and drops one leading byte order mark, since a person's
// editor may write one, and this read does the same.
async function repoAddressesIn(deps: Pick<RecordReadDeps, "read">, dir: string): Promise<Record<string, unknown> | null> {
  try {
    const list = isWholeObject(String(await deps.read(`${dir}/repos.json`)).replace(/^\uFEFF/, ""));
    return list?.v === 1 && isObject(list.repos) ? list.repos : null;
  } catch {
    return null;
  }
}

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

  if ((await freshBeatIn(deps, dir)) === null) return { ok: false, reason: HEARTBEAT_REASON };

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

const WAIT_FOR_REASON = "waitFor must be plan, goal-entry or ask";
const WAIT_ID_REASON = "waitId must be <repository>/<plan file name less .md> for a plan, and <persona>/<id> for a goal entry or an ask";
const OWN_PERSONA_REASON = "an entry does not wait on its own persona's entry, and waits on its own ask by naming the ask in the pause's reason";

// Steps 3 to 8 of goal_edit's pause on a plan, a goal entry or an ask, in
// order, stopping at the first that fails: the type and the id's form, a
// persona other than the session's own, the home folder, the repository in
// repos.json for a plan, the manager's heartbeat, and the record. The record
// is read from every record file, so an end older than the two newest files
// still refuses the pause. Where every step holds, the wait may begin.
export async function thingWaitStartOf(deps: WaitStartDeps, waitFor: unknown, waitId: unknown, persona: string): Promise<{ ok: true; dir: string; type: RecordThingType; id: string } | { ok: false; reason: string }> {
  const type = RECORD_THING_TYPES.find((t) => t === waitFor);
  if (type === undefined) return { ok: false, reason: WAIT_FOR_REASON };
  if (typeof waitId !== "string" || !isRecordThingId(type, waitId)) return { ok: false, reason: WAIT_ID_REASON };
  const id = waitId;
  const [head] = id.split("/");
  if (type !== "plan" && head.toLowerCase() === String(persona).toLowerCase()) return { ok: false, reason: OWN_PERSONA_REASON };
  const home = typeof deps.home === "string" && deps.home.trim() !== "" ? deps.home.trim() : null;
  if (home === null) return { ok: false, reason: "the home folder is not known" };
  const dir = provenDoneDirOf(home);

  if (type === "plan") {
    // The manager's reposOf drops one leading byte order mark, since a
    // person's editor may write one; this read does the same.
    let repos: unknown;
    try {
      repos = isWholeObject(String(await deps.read(`${dir}/repos.json`)).replace(/^\uFEFF/, ""))?.repos;
    } catch {
      repos = undefined;
    }
    if (!isObject(repos) || !Object.hasOwn(repos, head)) {
      return { ok: false, reason: `repository '${head}' is not in repos.json, so nothing would read the plan` };
    }
  }

  if ((await freshBeatIn(deps, dir)) === null) return { ok: false, reason: HEARTBEAT_REASON };

  const read = await readRecordLines(deps, dir, [], true);
  if (!read.ok) return { ok: false, reason: RECORD_REASON };
  const ended = endOf(read.lines, type, id);
  if (ended !== null) return { ok: false, reason: `${type} ${id} has already ended: ${fileText(ended.outcome)}. Nothing is left to wait for` };
  return { ok: true, dir, type, id };
}

// A plan's pass hold. An author ties a check to a plan by the `plan` key of
// the check's declaration, the plan document's file name less `.md` in lower
// case, and the plan's entry stays open until that check's newest verdict on
// the record is a pass. Each place an entry could complete asks
// readProvenHold first, and the entry carries the hold's text as provenHold
// while it stands.

// The skip words: the manager's heartbeat is stopped, or the declarations or
// the record could not be read. A skipped hold holds nothing.
export const PROVEN_HOLD_MANAGER_DOWN = "manager down";
export const PROVEN_HOLD_UNREAD = "the record could not be read";
// The most names the read takes over the listings of checks/ and checks/old/.
const DECLARATION_NAMES_MAX = 2000;

// What the hold rule returns: at most one of the two is a text.
export type ProvenHold = { hold: string | null; skipped: string | null };
const NO_HOLD: ProvenHold = { hold: null, skipped: null };

// The plan stem of a planPath: its file name less `.md`, in lower case, since
// goal_add admits a path in any case and Windows reads one document under
// each. Null where that is off isPlanStem's form, so such a plan has no tied
// check.
export function planStemOf(planPath: unknown): string | null {
  if (typeof planPath !== "string") return null;
  const name = planPath.slice(Math.max(planPath.lastIndexOf("/"), planPath.lastIndexOf("\\")) + 1);
  if (!/\.md$/i.test(name)) return null;
  const stem = name.slice(0, -3).toLowerCase();
  return isPlanStem(stem) ? stem : null;
}

// The check tied to the plan of `stem`: the newest declaration by its `at`
// among those whose `plan` equals the stem, whose `check` and `repo` have
// their forms, and whose `by` is a name other than `persona`, compared
// without regard to case. A worker's own declaration therefore never stands
// in for its author's. An `at` Date.parse cannot read counts as the oldest.
// Null where none qualifies.
export function tiedCheckOf(declarations: readonly unknown[], stem: string, persona: string): { check: string; repo: string } | null {
  const own = String(persona).toLowerCase();
  let tied: { check: string; repo: string } | null = null;
  let tiedAt = -Infinity;
  for (const d of declarations) {
    if (!isObject(d) || d.plan !== stem || !isCheckId(d.check) || !isRepoName(d.repo)) continue;
    if (typeof d.by !== "string" || d.by === "" || d.by.toLowerCase() === own) continue;
    const parsed = typeof d.at === "string" ? Date.parse(d.at) : NaN;
    const at = Number.isNaN(parsed) ? -Infinity : parsed;
    if (tied === null || at > tiedAt) {
      tied = { check: d.check, repo: d.repo };
      tiedAt = at;
    }
  }
  return tied;
}

// The hold rule, pure. With no tied check, nothing. With a stopped
// heartbeat, the skip `manager down`. Where the newest kept check line of the
// tied check's record id is a pass, nothing. Otherwise the hold
// `needs a pass from check '<check>'`. A pass followed by a later fail holds
// again, so a pass on an early commit covers no later claimed work.
export function provenHoldOf(input: { stem: string; persona: string; declarations: readonly unknown[]; lines: readonly RecordLine[]; heartbeat: "fresh" | "stopped" | "neither" }): ProvenHold {
  const tied = tiedCheckOf(input.declarations, input.stem, input.persona);
  if (tied === null) return NO_HOLD;
  if (input.heartbeat === "stopped") return { hold: null, skipped: PROVEN_HOLD_MANAGER_DOWN };
  const id = `${tied.repo}/${tied.check}`;
  let newest: RecordLine | null = null;
  for (let i = input.lines.length - 1; i >= 0 && newest === null; i--) {
    if (input.lines[i].type === "check" && input.lines[i].id === id) newest = input.lines[i];
  }
  if (newest !== null && newest.outcome === "pass") return NO_HOLD;
  return { hold: `needs a pass from check '${tied.check}'`, skipped: null };
}

// One declaration file as last read: its path, its size by stat and its
// value, null where it is not one JSON object.
export type DeclarationRead = { path: string; size: number; value: Record<string, unknown> | null };
// The session's memory of its last read: a file whose path, or name,
// and size by stat match one here is not read again.
export type ProvenHoldMemory = { declarations: DeclarationRead[]; recordFiles: RecordFileRead[] };

// The hold of the plan of `stem` for the session's `persona`, read through
// the caller's file calls. Where the home folder is not known or checks/ is
// absent it reads nothing more and holds nothing. It lists checks/ and
// checks/old/, the folder the manager's daily step moves an unused
// declaration to, and reads each file whose name is a check id with `.json`;
// a file that reads and is not one JSON object is no declaration.
// With a tied check, a plan whose document `abandoned` reads as abandoned
// holds nothing, since its check can never pass; the heartbeat is read as
// the release step reads it; and the record is read from every record file,
// as the judge claim reads it. A declaration whose stat rejects or gives no
// size counts as one whose read rejects, so it fails that file alone. More
// than 2,000 names over the two listings, a listing that rejects, or a record file that
// does not read while a tied check exists, gives the skip PROVEN_HOLD_UNREAD.
// A failed declaration read gives that skip too where no tied check is found
// among the files that read, or where the tied check found has a pass, since
// the unread file could be a newer declaration for the plan. A failed read
// leaves in place the hold of a tied check with no pass, the nothing of an
// abandoned plan and the skip `manager down`. With `memory`, a file whose
// size matches its last read is not read again, and the memory takes this
// read, less any declaration that did not read, so the next pass reads it
// again. Never throws.
export async function readProvenHold(deps: WaitStartDeps, stem: string | null, persona: string, abandoned: () => Promise<boolean>, memory?: ProvenHoldMemory): Promise<ProvenHold> {
  if (stem === null) return NO_HOLD;
  const home = typeof deps.home === "string" && deps.home.trim() !== "" ? deps.home.trim() : null;
  if (home === null) return NO_HOLD;
  const dir = provenDoneDirOf(home);
  const checks = `${dir}/checks`;
  const unread: ProvenHold = { hold: null, skipped: PROVEN_HOLD_UNREAD };
  // Undefined where the read rejects, which is not a file that holds no
  // declaration: it marks the read failed and keeps the file out of the
  // memory.
  let readFailed = false;
  const readObject = async (path: string): Promise<Record<string, unknown> | null | undefined> => {
    try {
      return isWholeObject(await deps.read(path));
    } catch {
      readFailed = true;
      return undefined;
    }
  };

  let declarations: Record<string, unknown>[];
  try {
    if ((await deps.exists(checks)) !== true) return NO_HOLD;
    // Every name the two listings return counts toward the cap, and only a
    // declaration's name is read.
    const paths: string[] = [];
    let names = 0;
    for (const folder of [checks, `${checks}/old`]) {
      if (folder !== checks && (await deps.exists(folder)) !== true) continue;
      const listed = await deps.list(folder);
      names += listed.length;
      for (const entry of listed) {
        const name = entry?.name;
        if (typeof name === "string" && name.endsWith(".json") && isCheckId(name.slice(0, -".json".length))) paths.push(`${folder}/${name}`);
      }
    }
    if (names > DECLARATION_NAMES_MAX) return unread;
    const kept: DeclarationRead[] = [];
    for (const path of paths) {
      // A stat that rejects, as it does for a file moved between the listing
      // and the stat, or that gives no size, is a failed read of that file.
      let size = -1;
      if (memory !== undefined) {
        let stated: unknown;
        try {
          stated = (await deps.stat(path))?.size;
        } catch {
          stated = undefined;
        }
        if (typeof stated !== "number" || !Number.isFinite(stated)) {
          readFailed = true;
          continue;
        }
        size = stated;
      }
      const known = memory?.declarations.find((d) => d.path === path && d.size === size);
      if (known !== undefined) {
        kept.push(known);
        continue;
      }
      const value = await readObject(path);
      if (value !== undefined) kept.push({ path, size, value });
    }
    if (memory !== undefined) memory.declarations = kept;
    declarations = kept.flatMap((d) => (d.value === null ? [] : [d.value]));
  } catch {
    return unread;
  }
  if (tiedCheckOf(declarations, stem, persona) === null) return readFailed ? unread : NO_HOLD;
  let isAbandoned = false;
  try {
    isAbandoned = (await abandoned()) === true;
  } catch {
    isAbandoned = false;
  }
  if (isAbandoned) return NO_HOLD;

  // The heartbeat as the release step reads it: an absent file is stopped,
  // and a file that exists and will not read is neither fresh nor stopped.
  const beatPath = `${dir}/heartbeat.json`;
  let present = false;
  try { present = (await deps.exists(beatPath)) === true; } catch { present = false; }
  let text: string | null = null;
  let beatUnread = false;
  if (present) {
    try { text = String(await deps.read(beatPath)); } catch { beatUnread = true; }
  }
  const heartbeat = beatUnread ? "neither" : heartbeatOf(text, deps.now);
  if (heartbeat === "stopped") return provenHoldOf({ stem, persona, declarations, lines: [], heartbeat });

  const read = await readRecordLines(deps, dir, memory?.recordFiles ?? [], true);
  if (!read.ok) return unread;
  if (memory !== undefined) memory.recordFiles = read.files;
  const held = provenHoldOf({ stem, persona, declarations, lines: read.lines, heartbeat });
  // A pass on the tied check found closes nothing while a declaration failed
  // to read, since the unread file could be a newer declaration for the plan.
  if (readFailed && held.hold === null && held.skipped === null) return unread;
  return held;
}

// A standing subscription. The session writes `subscriptions/<id>.json`, the
// manager writes `<id>.state.json` beside it and one line of the persona's
// mailbox for each fire, and only the manager deletes. A session removes its
// subscription by writing the file whole as a removal mark, since the engine's
// file calls hold no delete.
//
// A claim's subscription, `<persona>.claim.<request name>`, is of one use.
// claimDone in hooks/proven-done.ts writes it, and the `subscription` tool
// passes over its file.

// The types a subscription names, each with the outcomes it may name.
const SUBSCRIPTION_OUTCOMES = {
  "check": ["pass", "fail", "broken"],
  "pull-request": ["ready", "head-moved"],
} as const satisfies Record<string, readonly string[]>;
type SubscriptionType = keyof typeof SUBSCRIPTION_OUTCOMES;

const SUBSCRIPTION_ID_RE = /^([A-Za-z0-9_][A-Za-z0-9_-]{0,59})\.[0-9]{1,16}$/;
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;
const PULL_NUMBER_RE = /^[1-9][0-9]{0,8}$/;
const PULL_NUMBER_MAX = 999_999_999;
const SEQ_RE = /^[1-9][0-9]{0,15}$/;
// The bound on standing subscriptions over every persona of the machine.
const SUBSCRIPTIONS_MAX = 8;
const WAKE_KEYS = ["v", "id", "subscription", "type", "repo", "thing", "outcome", "commit", "ts"] as const;

const SUBSCRIPTION_REASONS = {
  heartbeat: "the manager's heartbeat is absent or more than 180 seconds old, so nothing would serve the subscription",
  cannot: "the running manager is an older build that serves no subscriptions",
};
const SUBSCRIPTION_FOLDER_REASON = "the subscriptions folder will not list, so the subscriptions it holds are not known";

const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

export { isMailboxPersona };

// The persona a standing subscription's id opens with, or null for a text off
// the form `<persona>.<digits>`.
function personaOfSubscription(id: unknown): string | null {
  return typeof id === "string" ? SUBSCRIPTION_ID_RE.exec(id)?.[1] ?? null : null;
}

const typeOf = (x: unknown): SubscriptionType | null =>
  typeof x === "string" && Object.hasOwn(SUBSCRIPTION_OUTCOMES, x) ? (x as SubscriptionType) : null;

// A list of one or more outcomes the type names, none of them twice.
const areOutcomes = (x: unknown, type: SubscriptionType): x is string[] =>
  Array.isArray(x) && x.length > 0 && new Set(x).size === x.length && x.every((word) => (SUBSCRIPTION_OUTCOMES[type] as readonly unknown[]).includes(word));

// A time in the form toISOString writes.
const isInstant = (x: unknown): x is string => {
  if (typeof x !== "string" || x.length !== 24) return false;
  const at = Date.parse(x);
  return !Number.isNaN(at) && new Date(at).toISOString() === x;
};

export type Subscription = { subscription: string; type: SubscriptionType; repo: string; branch: string; outcomes: string[] };

// The subscription a file of the name `id` holds, or null where it is a
// removal mark or off the form.
function subscriptionOf(value: Record<string, unknown> | null, id: string): Subscription | null {
  if (value === null || value.v !== 1 || value.subscription !== id || value.persona !== personaOfSubscription(id)) return null;
  const { repo, branch, outcomes } = value;
  const type = typeOf(value.type);
  if (type === null || !isRepoName(repo) || typeof branch !== "string" || !areOutcomes(outcomes, type) || !isInstant(value.at)) return null;
  if (type === "check" ? branch !== "" : !BRANCH_RE.test(branch)) return null;
  return { subscription: id, type, repo, branch, outcomes };
}

const removalMarkText = (id: string): string => JSON.stringify({ v: 1, subscription: id, persona: personaOfSubscription(id), removed: true });

const isRemovalMark = (value: Record<string, unknown> | null, id: string): boolean =>
  value !== null && Object.keys(value).length === 4 && value.v === 1 && value.subscription === id
  && value.persona === personaOfSubscription(id) && value.removed === true;

// The time of a subscription's newest fire, from its state file's text, or the
// empty string where the text is off the form the manager writes for the type.
function firedAtOf(text: string, type: SubscriptionType): string {
  const state = isWholeObject(text);
  const isStamp = (x: unknown): x is string => x === "" || isInstant(x);
  const isNumber = (x: unknown): boolean => typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= PULL_NUMBER_MAX;
  if (state === null || state.v !== 1 || !isStamp(state.firedAt) || !isStamp(state.ackedAt)) return "";
  const ownForm = type === "check"
    ? !Object.hasOwn(state, "after") || (Number.isSafeInteger(state.after) && (state.after as number) >= 0)
    : Array.isArray(state.pairs) && state.pairs.every((pair) => isObject(pair) && isNumber(pair.number) && isCommit(pair.commit) && typeof pair.mailed === "boolean")
      && Array.isArray(state.drafts) && state.drafts.every(isNumber);
  return ownForm ? state.firedAt : "";
}

// Whether the manager can read pull requests at a repository's address. It
// fetches only an https address with no user name, so one that holds an `@` is
// never read. The record id is held to the record's form at the longest number
// a pull request can have, as the manager holds it.
function addressGivesPullId(address: unknown): boolean {
  const place = remoteAddressOf(address);
  if (place === null || String(address).includes("@")) return false;
  const names = place.host === "github" ? [place.owner, place.repo] : [place.org, place.project, place.repo];
  const id = `${names.join("/")}#${PULL_NUMBER_MAX}`;
  return id.length <= RECORD_ID_MAX && PULL_ID_RE.test(id);
}

export type SubscriptionDeps = Pick<RecordReadDeps, "exists" | "list" | "read"> & {
  home: string | undefined;
  now: number;
  persona: string;
  write: (path: string, text: string) => Promise<void>;
};

const refusal = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const errorText = (err: unknown): string => headPoints(oneLine(safeErrorText(err)), 100);

// The subscription ids whose files `subscriptions/` holds, by file name alone,
// or null where the folder exists and will not list. An absent folder holds
// none.
async function subscriptionIdsIn(deps: SubscriptionDeps, dir: string): Promise<string[] | null> {
  try {
    if ((await deps.exists(`${dir}/subscriptions`)) !== true) return [];
    return (await deps.list(`${dir}/subscriptions`))
      .map((entry) => entry.name)
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length))
      .filter((id) => personaOfSubscription(id) !== null);
  } catch {
    return null;
  }
}

// A subscription file as read once: its object, null where it holds none, or
// undefined where it exists and will not read.
type SubscriptionFile = { id: string; value: Record<string, unknown> | null | undefined };

// The files of `ids`, each read once. A file gone since the folder was listed
// is left out, since the manager deletes a removed subscription's file.
async function subscriptionFilesIn(deps: SubscriptionDeps, dir: string, ids: readonly string[]): Promise<SubscriptionFile[]> {
  const files: SubscriptionFile[] = [];
  for (const id of ids) {
    const path = `${dir}/subscriptions/${id}.json`;
    try {
      files.push({ id, value: isWholeObject(await deps.read(path)) });
    } catch {
      const gone = await deps.exists(path).then((there) => there === false, () => false);
      if (!gone) files.push({ id, value: undefined });
    }
  }
  return files;
}

const isOwnId = (id: string, persona: string): boolean => sameName(personaOfSubscription(id) ?? "", persona);

// The persona's own subscriptions among `files`, refused where one of its own
// files would not read, since what that file holds is not known.
function ownSubscriptionsOf(files: readonly SubscriptionFile[], persona: string): ProvenDoneOutcome<Subscription[]> {
  const own: Subscription[] = [];
  for (const { id, value } of files) {
    if (!isOwnId(id, persona)) continue;
    if (value === undefined) return refusal(`the file of your subscription ${id} will not read, so what it holds is not known`);
    const held = subscriptionOf(value, id);
    if (held !== null) own.push(held);
  }
  return { ok: true, result: own };
}

// Writes a subscription's file: the steps of `set`, in order, stopping at the
// first that fails. The bound counts a file whatever it holds, since the
// manager may yet serve one that would not read, and passes over a removal
// mark. One read of the folder's files serves the test for a second
// subscription and the bound. A write whose read-back fails is refused by the
// subscription's id, since its file may stand.
async function setSubscription(deps: SubscriptionDeps, input: Record<string, unknown>): Promise<ProvenDoneOutcome<Subscription>> {
  const type = typeOf(input.type);
  if (type === null) return refusal("type must be check or pull-request");
  const { repo, outcomes } = input;
  if (!isRepoName(repo)) return refusal("repo must be the short name of a repository listed on this machine");
  if (!areOutcomes(outcomes, type)) return refusal(`outcomes must be a list of one or more of ${SUBSCRIPTION_OUTCOMES[type].join(", ")}, none of them twice`);
  const branch = input.branch ?? "";
  if (type === "check" && branch !== "") return refusal("branch is for a pull-request subscription alone");
  if (typeof branch !== "string" || (type === "pull-request" && !BRANCH_RE.test(branch))) {
    return refusal("branch must be the branch the pull requests merge into, in 1 to 100 letters, digits, dots, slashes, underscores and hyphens, opening with a letter or a digit");
  }
  const { persona } = deps;
  if (!isMailboxPersona(persona)) return refusal("this session's persona name is not one a subscription can carry, which is 1 to 60 letters, digits, underscores and hyphens, not opening with a hyphen");

  const can = await managerCan(deps, "subscriptions", SUBSCRIPTION_REASONS);
  if (!can.ok) return can;
  const { dir } = can;
  const repos = await repoAddressesIn(deps, dir);
  if (repos === null) return refusal(REPOS_REASON);
  if (!Object.hasOwn(repos, repo) || typeof repos[repo] !== "string") return refusal(`repository '${repo}' is not listed on this machine`);
  if (type === "pull-request" && !addressGivesPullId(repos[repo])) return refusal(`the address of repository '${repo}' in repos.json is not one the manager reads pull requests at`);

  const ids = await subscriptionIdsIn(deps, dir);
  if (ids === null) return refusal(SUBSCRIPTION_FOLDER_REASON);
  const files = await subscriptionFilesIn(deps, dir, ids);
  const own = ownSubscriptionsOf(files, persona);
  if (!own.ok) return own;
  const twin = own.result.find((held) => held.type === type && held.repo === repo && held.branch === branch);
  if (twin !== undefined) return refusal(`subscription ${twin.subscription} already stands for that type, repository and branch, so remove it first`);
  const standing = files.filter(({ id, value }) => !isRemovalMark(value ?? null, id)).length;
  if (standing >= SUBSCRIPTIONS_MAX) return refusal(`this machine already holds ${SUBSCRIPTIONS_MAX} subscriptions, the most the manager serves`);

  let at = deps.now;
  const pathAt = () => `${dir}/subscriptions/${persona}.${at}.json`;
  let text: string;
  try {
    while ((await deps.exists(pathAt())) === true) at += 1;
    text = JSON.stringify({ v: 1, subscription: `${persona}.${at}`, persona, type, repo, branch, outcomes, at: new Date(deps.now).toISOString() });
    await deps.write(pathAt(), text);
  } catch (err) {
    return refusal(`the subscription was not written: ${errorText(err)}`);
  }
  const subscription = `${persona}.${at}`;
  try {
    if (String(await deps.read(pathAt())) !== text) return refusal("another subscription was written at the same moment, and this one did not stay");
  } catch (err) {
    return refusal(`the file of subscription ${subscription} was written and could not be read back: ${errorText(err)}`);
  }
  return { ok: true, result: { subscription, type, repo, branch, outcomes } };
}

// Writes a removal mark over one of the persona's own subscription files. The
// id is the persona's own by its first part, and a file whose `persona` key
// names another is refused beside it, since any process can write the folder.
// A file off its form otherwise may be marked, which is how its owner clears
// it. A file that will not read is refused, since whose it is is not known.
// An id in another letter case names the same subscription, and the path, the
// mark and the answer take the id as the folder lists it, since the manager
// holds a mark's id to its file's name letter for letter.
async function removeSubscription(deps: SubscriptionDeps, asked: unknown): Promise<ProvenDoneOutcome<{ subscription: string; removed: true }>> {
  const owner = personaOfSubscription(asked);
  if (typeof asked !== "string" || owner === null) return refusal("subscription must be the id that set answered, <persona>.<digits>");
  if (!sameName(owner, deps.persona)) return refusal("that subscription is another persona's, and a persona removes only its own");
  const dir = recordDirOf(deps.home);
  if (dir === null) return refusal(HOME_REASON);
  const ids = await subscriptionIdsIn(deps, dir);
  if (ids === null) return refusal(SUBSCRIPTION_FOLDER_REASON);
  const id = ids.find((listed) => sameName(listed, asked));
  if (id === undefined) return refusal(`there is no subscription ${asked}`);
  const path = `${dir}/subscriptions/${id}.json`;
  try {
    const value = isWholeObject(await deps.read(path));
    if (typeof value?.persona === "string" && !sameName(value.persona, deps.persona)) return refusal("that subscription's file names another persona, and a persona removes only its own");
    if (!isRemovalMark(value, id)) await deps.write(path, removalMarkText(id));
    return { ok: true, result: { subscription: id, removed: true } };
  } catch (err) {
    return refusal(`the subscription was not removed: ${errorText(err)}`);
  }
}

// The persona's own subscriptions, each with the time of its newest fire, the
// empty string where it has none. No other persona's file is read.
async function listSubscriptions(deps: SubscriptionDeps): Promise<ProvenDoneOutcome<{ subscriptions: (Subscription & { firedAt: string })[] }>> {
  const dir = recordDirOf(deps.home);
  if (dir === null) return refusal(HOME_REASON);
  const ids = await subscriptionIdsIn(deps, dir);
  if (ids === null) return refusal(SUBSCRIPTION_FOLDER_REASON);
  const own = ownSubscriptionsOf(await subscriptionFilesIn(deps, dir, ids.filter((id) => isOwnId(id, deps.persona))), deps.persona);
  if (!own.ok) return own;
  const subscriptions: (Subscription & { firedAt: string })[] = [];
  for (const held of own.result) {
    let firedAt = "";
    try {
      firedAt = firedAtOf(String(await deps.read(`${dir}/subscriptions/${held.subscription}.state.json`)), held.type);
    } catch { /* a subscription the manager has not served has no state file */ }
    subscriptions.push({ ...held, firedAt });
  }
  return { ok: true, result: { subscriptions } };
}

// The `subscription` tool's one entry, by its `action`.
export async function serveSubscription(deps: SubscriptionDeps, input: Record<string, unknown>): Promise<ProvenDoneOutcome<unknown>> {
  if (input.action === "set") return setSubscription(deps, input);
  if (input.action === "remove") return removeSubscription(deps, input.subscription);
  if (input.action === "list") return listSubscriptions(deps);
  return refusal("action must be set, remove or list");
}

// One line of a persona's mailbox. A line of the type `subscription` says the
// manager removed the subscription.
export type RecordWake = { id: string; subscription: string; type: SubscriptionType | "subscription"; repo: string; thing: string; outcome: string; commit: string };

// One row of `persona`'s mailbox as the wake it holds, or null where it is off
// the form: the nine keys and no other, each in its form, and an id formed
// from the row's own fields. A claim's row is a `check` row whose outcome the
// claim asked for and whose subscription is the one its check and commit give.
// Every value of a wake is therefore a closed form and none is free text.
export function recordWakeOf(row: string, persona: string): RecordWake | null {
  const line = isWholeObject(row);
  if (line === null || Object.keys(line).length !== WAKE_KEYS.length || !WAKE_KEYS.every((key) => Object.hasOwn(line, key))) return null;
  const { id, subscription, repo, thing, outcome, commit } = line;
  if (typeof id !== "string" || typeof subscription !== "string" || typeof thing !== "string" || typeof outcome !== "string" || typeof commit !== "string") return null;
  // A persona's name holds no period, so an id of either form opens with it.
  const owner = subscription.split(".", 1)[0];
  if (line.v !== 1 || !sameName(owner, persona) || !isRepoName(repo) || !isInstant(line.ts)) return null;
  if (personaOfSubscription(subscription) === null) {
    if (line.type !== "check" || !(CLAIM_OUTCOMES as readonly string[]).includes(outcome) || !isCheckId(thing) || !isCommit(commit)) return null;
    if (subscription !== claimSubscriptionOf(owner, thing, commit)) return null;
  }
  if (line.type === "subscription") {
    return thing === "" && commit === "" && outcome === "removed" && id === `${subscription}.removed` ? { id, subscription, type: line.type, repo, thing, outcome, commit } : null;
  }
  const type = typeOf(line.type);
  if (type === null || !areOutcomes([outcome], type)) return null;
  const wake = { id, subscription, type, repo, thing, outcome, commit };
  if (type === "pull-request") return PULL_NUMBER_RE.test(thing) && isCommit(commit) && id === `${subscription}.${thing}.${commit.slice(0, COMMIT_SHOWN)}` ? wake : null;
  if (!isCheckId(thing) || (commit !== "" && !isCommit(commit)) || !id.startsWith(`${subscription}.`)) return null;
  const seq = id.slice(subscription.length + 1);
  return SEQ_RE.test(seq) && Number.isSafeInteger(Number(seq)) ? wake : null;
}
