// proven-done.ts: the two acts behind check_declare and done_claim. The author
// of a done statement declares the check that proves it, and a worker asks the
// manager to run a declared check on a commit of the worker's.
//
// The folder is `<home>/.claude/proven-done`. A declaration is
// `checks/<check>.json` and a request is `requests/<name>.json`, each one JSON
// object on one line. A claim also writes `subscriptions/<id>.json`, a
// subscription of one use, by which the manager tells the claimant of a fail
// or a broken result. The manager's reader, work.mjs in the manager's folder,
// reads the three files. Session code never imports a manager module, so the
// forms below are this module's own copy of the forms that reader holds, and
// test-personas/proven-done-tools-test.mjs writes files here and reads them
// with the reader, which holds the two copies to one form.
//
// A declaration is written once. The engine's file calls hold no create that
// fails where the file exists, so the write is a look, a write and a read back.
// Two declarations of one id within a few milliseconds can both pass the look,
// and the later one replaces the earlier after the earlier's read back.
//
// Both acts take their file calls in `deps` and make no engine call. Neither
// throws to its caller: a file call that rejects becomes a reason. The module
// writes only `checks/<check>.json`, `requests/<name>.json` and a claim's
// `subscriptions/<id>.json`, and deletes and renames nothing.

import { PERSONA_NAME_RE, bracketSafeText, headPoints, isPlanStem, oneLine } from "./agent-state";
import { safeErrorText, stripBom } from "./text";

const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;
const SCRIPT_PART_PATTERN = /^[A-Za-z0-9._-]+$/;

const NAME_MAX = 40;
const SCRIPT_MAX = 200;
const STATEMENT_MAX = 500;
const LIMIT_SECONDS_MAX = 1800;
const REQUEST_COMMIT_CHARS = 12;
const HEARTBEAT_FRESH_MS = 180_000;
const ERROR_TEXT_MAX = 100;
const AUTHOR_TEXT_MAX = 40;
const PERSONA_MAX = 60;

export const PROVEN_DONE_DIR = ".claude/proven-done";

// A check id: 1 to 40 characters of a to z, 0 to 9 and the hyphen, opening
// with no hyphen.
export function isCheckId(x: unknown): x is string {
  return typeof x === "string" && x.length >= 1 && x.length <= NAME_MAX && NAME_PATTERN.test(x);
}

// A repository name: a check id's form, and never the word `request`.
export function isRepoName(x: unknown): x is string {
  return isCheckId(x) && x !== "request";
}

// A commit: 40 lower-case hexadecimal characters.
export function isCommit(x: unknown): x is string {
  return typeof x === "string" && COMMIT_PATTERN.test(x);
}

// A script path: 1 to 200 characters, forward slashes, each part of safe
// characters and none `.` or `..`, the last ending `.mjs`. An empty part
// matches no part.
export function isScriptPath(x: unknown): x is string {
  if (typeof x !== "string" || x.length < 1 || x.length > SCRIPT_MAX) return false;
  const parts = x.split("/");
  for (const part of parts) {
    if (!SCRIPT_PART_PATTERN.test(part) || part === "." || part === "..") return false;
  }
  return parts[parts.length - 1].endsWith(".mjs");
}

// A request's name: the check id, a hyphen, and the first 12 characters of
// the commit.
export function requestNameOf(check: string, commit: string): string {
  return `${check}-${commit.slice(0, REQUEST_COMMIT_CHARS)}`;
}

// A persona name a subscription's id and a mailbox's file name can open with.
export function isMailboxPersona(x: unknown): x is string {
  return typeof x === "string" && x.length <= PERSONA_MAX && PERSONA_NAME_RE.test(x);
}

// The results a claim's subscription asks for. A pass opens no turn.
export const CLAIM_OUTCOMES = ["fail", "broken"] as const;

// The id of the subscription of one use for a persona's claim of a check on a
// commit, `<persona>.claim.<request name>`, or null for a persona name no
// subscription can carry. The caller holds the check and the commit to their
// forms first.
export function claimSubscriptionOf(persona: string, check: string, commit: string): string | null {
  return isMailboxPersona(persona) ? `${persona}.claim.${requestNameOf(check, commit)}` : null;
}

// The folder under a home folder, joined with forward slashes as
// hooks/decision-journal.ts joins a path under the home folder.
export function provenDoneDirOf(home: string): string {
  return `${home.replace(/[/\\]+$/, "")}/${PROVEN_DONE_DIR}`;
}

export type ProvenDoneDeps = {
  // The home folder host.getHome() returned, or undefined.
  home: string | undefined;
  exists: (path: string) => Promise<boolean>;
  read: (path: string) => Promise<string>;
  write: (path: string, text: string) => Promise<void>;
  // The calling session's persona.
  persona: string;
  now: Date;
};

// What the record holds of the judge for one record id and commit: the
// oldest pass or fail ruling, or null, and the count of the judge's lines.
export type JudgeState = { ruling: "pass" | "fail" | null; starts: number };

export type ClaimDoneDeps = ProvenDoneDeps & {
  // The judge's state for a record id and commit over every record file in
  // the folder, or null where the record cannot be read. The caller builds it
  // with judgeStateIn in hooks/proven-record.ts, which states judgeStateFor.
  // That module imports this one, so the call is handed in and no import
  // cycle forms.
  judgeState: (dir: string, id: string, commit: string) => Promise<JudgeState | null>;
};

export type ProvenDoneOutcome<T> = { ok: true; result: T } | { ok: false; reason: string };

export type DeclareResult = { check: string; file: string; by: string; script: boolean };
// `note` is present only where no turn will tell the claimant of a fail.
export type ClaimResult = { request: string; check: string; commit: string; state: "waiting" | "already waiting"; note?: string };

const CHECK_REASON = "check must be 1 to 40 characters of a to z, 0 to 9 and the hyphen, and must not open with a hyphen";
const REPO_REASON = "repo must be the short name of a repository listed on this machine";
const COMMIT_REASON = "commit must be the 40 characters of a commit id, in lower case";
const SCRIPT_REASON = "script must be a path with forward slashes that ends in .mjs";
const LIMIT_REASON = "limitSeconds must be a whole number from 1 to 1800";
const STATEMENT_REASON = "statement must be the done statement this check proves, in 1 to 500 characters";
const PLAN_REASON = "plan must be the plan document's file name less .md, in lower case";
const HOME_REASON = "the home folder is not known";
const HEARTBEAT_REASON = "the manager's heartbeat is absent or more than 180 seconds old, so nothing would run the check now";
// The reason a read of the verdict record that failed gives, here and in
// hooks/proven-record.ts.
export const RECORD_REASON = "the verdict record could not be read, so the judge's earlier rulings are not known";
const JUDGE_MAX_STARTS = 3;
const UNTOLD_NOTE = "no turn will tell you of a fail or a broken result, so pause on this check and commit with goal_edit to be told";

const refused = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

// A rejected file call's message, folded to one line, made safe for a model's
// context and cut to 100 characters.
function errorTextOf(err: unknown): string {
  return headPoints(oneLine(safeErrorText(err)), ERROR_TEXT_MAX);
}

function isObject(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

// The home folder as a usable string, or null.
function homeOf(home: unknown): string | null {
  return typeof home === "string" && home.trim().length > 0 ? home.trim() : null;
}

// The file's text parsed as one JSON object, or null where the read rejects,
// the text is not JSON or the value is not an object. With `bom` set, one
// leading byte order mark is dropped first, since a person's editor may write
// one into repos.json. The manager's reader drops it from that file alone, so
// the files the tools and the manager write are read with no drop.
async function objectAt(deps: ProvenDoneDeps, path: string, bom = false): Promise<Record<string, unknown> | null> {
  try {
    const text = String(await deps.read(path));
    const value: unknown = JSON.parse(bom ? stripBom(text) : text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

// Whether the path exists, or the reason the look failed.
async function existsAt(deps: ProvenDoneDeps, path: string, name: string): Promise<boolean | { reason: string }> {
  try {
    return (await deps.exists(path)) === true;
  } catch (err) {
    return { reason: `${name} could not be read: ${errorTextOf(err)}` };
  }
}

// The time a file carries, `YYYY-MM-DDTHH:MM:SS.mmmZ`.
function timeOf(now: Date): string {
  return now.toISOString();
}

// Declares a check: the steps of check_declare, in order, stopping at the
// first that fails.
export async function declareCheck(deps: ProvenDoneDeps, input: Record<string, unknown>): Promise<ProvenDoneOutcome<DeclareResult>> {
  const { check, repo, commit, script, limitSeconds, statement, plan } = isObject(input) ? input : ({} as Record<string, unknown>);
  if (!isCheckId(check)) return refused(CHECK_REASON);
  if (!isRepoName(repo)) return refused(REPO_REASON);
  if (!isCommit(commit)) return refused(COMMIT_REASON);
  if (script !== undefined && script !== "" && !isScriptPath(script)) return refused(SCRIPT_REASON);
  const limitGiven = limitSeconds !== undefined;
  if (limitGiven && !(typeof limitSeconds === "number" && Number.isInteger(limitSeconds) && limitSeconds >= 1 && limitSeconds <= LIMIT_SECONDS_MAX)) {
    return refused(LIMIT_REASON);
  }
  const folded = typeof statement === "string" ? oneLine(statement).trim() : "";
  const statementPoints = [...folded].length;
  if (statementPoints < 1 || statementPoints > STATEMENT_MAX) return refused(STATEMENT_REASON);
  // A plan ties the check to the plan document of that stem: its entry stays
  // open until the check's newest verdict is a pass (provenHoldOf in
  // hooks/proven-record.ts). The manager's reader ignores the key.
  if (plan !== undefined && !isPlanStem(plan)) return refused(PLAN_REASON);
  const home = homeOf(deps.home);
  if (home === null) return refused(HOME_REASON);
  const dir = provenDoneDirOf(home);

  // The tool does not judge the repository's address; the manager does.
  const repos = await objectAt(deps, `${dir}/repos.json`, true);
  const listed = repos !== null && isObject(repos.repos) && Object.hasOwn(repos.repos, repo) && typeof repos.repos[repo] === "string";
  if (!listed) return refused(`repository '${repo}' is not listed on this machine`);

  // An id whose declaration the manager set aside in checks/old is still taken.
  // The author's name comes from a file any process can write, so it is
  // printed with record brackets made harmless, on one line, cut to 40
  // characters.
  const file = `checks/${check}.json`;
  for (const taken of [file, `checks/old/${check}.json`]) {
    const found = await existsAt(deps, `${dir}/${taken}`, taken);
    if (typeof found !== "boolean") return refused(found.reason);
    if (!found) continue;
    const prior = await objectAt(deps, `${dir}/${taken}`);
    const by = prior !== null && typeof prior.by === "string" ? headPoints(bracketSafeText(oneLine(prior.by)), AUTHOR_TEXT_MAX) : "unknown";
    return refused(`check '${check}' is already declared by ${by}, and a declaration is written once, so a changed check takes a new id`);
  }

  const text = JSON.stringify({
    v: 1,
    check,
    repo,
    commit,
    script: typeof script === "string" ? script : "",
    ...(limitGiven ? { limitSeconds } : {}),
    statement: folded,
    ...(plan !== undefined ? { plan } : {}),
    by: deps.persona,
    at: timeOf(deps.now),
  });
  try {
    await deps.write(`${dir}/${file}`, text);
  } catch (err) {
    return refused(`the declaration was not written: ${errorTextOf(err)}`);
  }
  let back: string;
  try {
    back = String(await deps.read(`${dir}/${file}`));
  } catch (err) {
    return refused(`${file} could not be read: ${errorTextOf(err)}`);
  }
  if (back !== text) return refused(`another declaration of '${check}' was written at the same moment, and this one did not stay`);
  return { ok: true, result: { check, file, by: deps.persona, script: typeof script === "string" && script !== "" } };
}

// Asks the manager to run a declared check: the steps of done_claim, in
// order, stopping at the first that fails. The request is the claim, so
// nothing after its write refuses the call.
export async function claimDone(deps: ClaimDoneDeps, input: Record<string, unknown>): Promise<ProvenDoneOutcome<ClaimResult>> {
  const { check, commit } = isObject(input) ? input : ({} as Record<string, unknown>);
  if (!isCheckId(check)) return refused(CHECK_REASON);
  if (!isCommit(commit)) return refused(COMMIT_REASON);
  const home = homeOf(deps.home);
  if (home === null) return refused(HOME_REASON);
  const dir = provenDoneDirOf(home);

  const file = `checks/${check}.json`;
  const declared = await existsAt(deps, `${dir}/${file}`, file);
  if (typeof declared !== "boolean") return refused(declared.reason);
  if (!declared) {
    const old = `checks/old/${check}.json`;
    const setAside = await existsAt(deps, `${dir}/${old}`, old);
    if (typeof setAside !== "boolean") return refused(setAside.reason);
    if (setAside) return refused(`check '${check}' was set aside after 30 days with no verdict, and a person moves its file back from checks/old to checks before it can be claimed`);
    return refused(`check '${check}' is not declared`);
  }

  const declaration = await objectAt(deps, `${dir}/${file}`);
  if (declaration === null || declaration.check !== check || typeof declaration.by !== "string" || declaration.by === "") {
    return refused(`the declaration of '${check}' cannot be read, or names no author`);
  }
  if (declaration.by.toLowerCase() === deps.persona.toLowerCase()) {
    return refused(`you declared check '${check}', and the author of a check never claims it`);
  }

  // An old heartbeat says only that the manager stopped writing it, so the
  // reason does not say the manager is gone.
  const heartbeat = await objectAt(deps, `${dir}/heartbeat.json`);
  const beatAt = heartbeat !== null && typeof heartbeat.ts === "string" ? Date.parse(heartbeat.ts) : NaN;
  if (heartbeat === null || Number.isNaN(beatAt) || Math.abs(deps.now.getTime() - beatAt) > HEARTBEAT_FRESH_MS) return refused(HEARTBEAT_REASON);

  // A check with no script is ruled by the manager's judge. A ruling is final
  // for its check and commit, and the judge starts at most three times for
  // one, so a claim the manager would only delete is refused here. A
  // declaration with a script passes unread, so a heartbeat with no judge key
  // refuses only a check with no script.
  if (typeof declaration.script !== "string" || declaration.script === "") {
    if (heartbeat.judge !== true) return refused(`check '${check}' has no script, and the manager on this machine has no judge`);
    let judged: JudgeState | null;
    try {
      judged = await deps.judgeState(dir, `${declaration.repo}/${check}`, commit);
    } catch {
      judged = null;
    }
    if (judged === null) return refused(RECORD_REASON);
    if (judged.ruling === "fail") {
      return refused(`the judge ruled fail on check '${check}' at this commit, and a ruling is final for a commit; change the work and claim the new commit`);
    }
    if (judged.ruling === "pass") return refused(`the judge ruled pass on check '${check}' at this commit`);
    if (judged.starts >= JUDGE_MAX_STARTS) {
      return refused(`the judge was started 3 times on check '${check}' at this commit and gave no ruling; read the last start's output in the record's folder, and claim a new commit`);
    }
  }

  const request = requestNameOf(check, commit);
  const requestFile = `requests/${request}.json`;
  const waiting = await existsAt(deps, `${dir}/${requestFile}`, requestFile);
  if (typeof waiting !== "boolean") return refused(waiting.reason);
  if (waiting) {
    const prior = await objectAt(deps, `${dir}/${requestFile}`);
    if (prior !== null && prior.commit === commit) return { ok: true, result: { request, check, commit, state: "already waiting" } };
    return refused(`a request named '${request}' is already waiting and is not for this commit`);
  }

  const at = timeOf(deps.now);
  const text = JSON.stringify({ v: 1, check, commit, by: deps.persona, at });
  try {
    await deps.write(`${dir}/${requestFile}`, text);
  } catch (err) {
    return refused(`the request was not written: ${errorTextOf(err)}`);
  }

  // The subscription carries the request's own time, so a verdict written
  // before this second write still counts for it.
  const told = Array.isArray(heartbeat.can) && heartbeat.can.includes("subscriptions")
    && await subscribeClaim(deps, dir, declaration.repo, check, commit, at);
  return { ok: true, result: { request, check, commit, state: "waiting", ...(told ? {} : { note: UNTOLD_NOTE }) } };
}

// Writes the claim's subscription of one use. True where it was written, and
// false where the repository or the persona is off its form or the write
// rejects.
async function subscribeClaim(deps: ProvenDoneDeps, dir: string, repo: unknown, check: string, commit: string, at: string): Promise<boolean> {
  const { persona } = deps;
  const subscription = claimSubscriptionOf(persona, check, commit);
  if (subscription === null || !isRepoName(repo)) return false;
  try {
    await deps.write(`${dir}/subscriptions/${subscription}.json`, JSON.stringify({
      v: 1, subscription, persona, type: "check", repo, branch: "", outcomes: CLAIM_OUTCOMES, check, commit, at,
    }));
    return true;
  } catch {
    return false;
  }
}
