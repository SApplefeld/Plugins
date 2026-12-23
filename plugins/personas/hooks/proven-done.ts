// proven-done.ts: the two acts behind check_declare and done_claim. The author
// of a done statement declares the check that proves it, and a worker asks the
// manager to run a declared check on a commit of the worker's.
//
// The folder is `<home>/.claude/proven-done`. A declaration is
// `checks/<check>.json` and a request is `requests/<name>.json`, each one JSON
// object on one line. A claim also writes `subscriptions/<id>.json`, a
// subscription of one use, by which the manager tells the claimant of a fail,
// a broken or an inconclusive result. The manager's reader, work.mjs in the manager's folder,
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
// The module also holds the text and the write of the declarations the plugin
// makes itself: the exam of a queued plan, whose conditions declarePlanExam in
// hooks/proven-record.ts reads, and the exam of a goal's done statements,
// which claimGoalExam there claims.
//
// Each act takes its file calls in `deps` and makes no engine call. None
// throws to its caller: a file call that rejects becomes a reason. The module
// writes only `checks/<check>.json`, `requests/<name>.json` and a claim's
// `subscriptions/<id>.json`, and deletes and renames nothing.

import { PERSONA_NAME_RE, bracketSafeText, headPoints, isPlanStem, oneLine } from "./agent-state";
import { safeErrorText, stripBom } from "./text";

const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;
const SCRIPT_PART_PATTERN = /^[A-Za-z0-9._-]+$/;

const NAME_MAX = 40;
const PATH_MAX = 200;
const STATEMENT_MAX = 500;
const LIMIT_SECONDS_MAX = 1800;
const EXAM_LIMIT_SECONDS = 1200;
const EXAM_ID_CHARS = 12;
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

// A path of 1 to 200 characters, forward slashes, each part of safe
// characters and none `.` or `..`, the last ending `ending`. An empty part
// matches no part.
function isPathEnding(x: unknown, ending: string): x is string {
  if (typeof x !== "string" || x.length < 1 || x.length > PATH_MAX) return false;
  const parts = x.split("/");
  for (const part of parts) {
    if (!SCRIPT_PART_PATTERN.test(part) || part === "." || part === "..") return false;
  }
  return parts[parts.length - 1].endsWith(ending);
}

// The path of a check's script, and of an exam's plan document from the root
// of its repository.
export const isScriptPath = (x: unknown): x is string => isPathEnding(x, ".mjs");
export const isExamPlanPath = (x: unknown): x is string => isPathEnding(x, ".md");

// A request's name: the check id, a hyphen, and the first 12 characters of
// the commit.
export function requestNameOf(check: string, commit: string): string {
  return `${check}-${commit.slice(0, REQUEST_COMMIT_CHARS)}`;
}

// A persona name a subscription's id and a mailbox's file name can open with.
export function isMailboxPersona(x: unknown): x is string {
  return typeof x === "string" && x.length <= PERSONA_MAX && PERSONA_NAME_RE.test(x);
}

// The results a claim's subscription can ask for. A pass opens no turn. A
// claim asks for `inconclusive` only of a manager that names the word, since
// an older one takes the file with the other two alone.
export const CLAIM_OUTCOMES = ["fail", "broken", "inconclusive"] as const;

// The id of the subscription of one use for a persona's claim of a check on a
// commit, `<persona>.claim.<request name>`, or null for a persona name no
// subscription can carry. The caller holds the check and the commit to their
// forms first.
export function claimSubscriptionOf(persona: string, check: string, commit: string): string | null {
  return isMailboxPersona(persona) ? `${persona}.claim.${requestNameOf(check, commit)}` : null;
}

// The path of the file of one use a claim's subscription id names, in the
// manager's folder `dir`.
export function claimSubscriptionFileOf(dir: string, subscription: string): string {
  return `${dir}/subscriptions/${subscription}.json`;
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
// oldest pass, fail or inconclusive ruling, or null, and the count of the
// judge's lines.
export type JudgeState = { ruling: "pass" | "fail" | "inconclusive" | null; starts: number };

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
// `note` is present only where no turn will tell the claimant of a result
// other than a pass.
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
const UNTOLD_NOTE = "no turn will tell you of a result other than a pass, so pause on this check and commit with goal_edit to be told";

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
async function objectAt(deps: Pick<ProvenDoneDeps, "read">, path: string, bom = false): Promise<Record<string, unknown> | null> {
  try {
    const text = String(await deps.read(path));
    const value: unknown = JSON.parse(bom ? stripBom(text) : text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

// Whether the path exists, or the reason the look failed.
async function existsAt(deps: Pick<ProvenDoneDeps, "exists">, path: string, name: string): Promise<boolean | { reason: string }> {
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

// What a declaration's write came to: written, the file of its id already
// standing with the author it names, or failed with a reason.
export type DeclarationWrite = { state: "written" } | { state: "stands"; by: string } | { state: "failed"; reason: string };

// The author a declaration names, as writeDeclaration gives it. The name comes
// from a file any process can write, so record brackets are made harmless and
// it is one line, cut to 40 characters.
export const authorTextOf = (by: string): string => headPoints(bracketSafeText(oneLine(by)), AUTHOR_TEXT_MAX);

// Writes the declaration of `check` once, as `text`: a look, a write and a
// read back. An id whose declaration the manager set aside in checks/old is
// still taken, and a file that stands is left as it is. Never throws.
export async function writeDeclaration(deps: Pick<ProvenDoneDeps, "exists" | "read" | "write">, dir: string, check: string, text: string): Promise<DeclarationWrite> {
  const failed = (reason: string): DeclarationWrite => ({ state: "failed", reason });
  const file = `checks/${check}.json`;
  for (const taken of [file, `checks/old/${check}.json`]) {
    const found = await existsAt(deps, `${dir}/${taken}`, taken);
    if (typeof found !== "boolean") return failed(found.reason);
    if (!found) continue;
    const prior = await objectAt(deps, `${dir}/${taken}`);
    return { state: "stands", by: prior !== null && typeof prior.by === "string" ? authorTextOf(prior.by) : "unknown" };
  }
  try {
    await deps.write(`${dir}/${file}`, text);
  } catch (err) {
    return failed(`the declaration was not written: ${errorTextOf(err)}`);
  }
  let back: string;
  try {
    back = String(await deps.read(`${dir}/${file}`));
  } catch (err) {
    return failed(`${file} could not be read: ${errorTextOf(err)}`);
  }
  return back === text ? { state: "written" } : failed(`another declaration of '${check}' was written at the same moment, and this one did not stay`);
}

// The exam of the plan of `stem`, whose document sits at `path`, as its
// author wrote it at commit `anchor`: the check's id, which that stem and that
// commit fix, and the declaration's text. `by` is the persona that queued the
// plan. The caller holds each value to its form first.
export function planExamOf(sha256: (text: string) => string, exam: { stem: string; anchor: string; path: string; repo: string; by: string; now: Date }): { check: string; text: string } {
  const check = `plan-${sha256(`${exam.stem}\n${exam.anchor}`).slice(0, EXAM_ID_CHARS)}`;
  return {
    check,
    text: JSON.stringify({
      v: 1,
      check,
      repo: exam.repo,
      commit: exam.anchor,
      script: "",
      limitSeconds: EXAM_LIMIT_SECONDS,
      statement: `Plan exam: ${exam.path}`,
      plan: exam.stem,
      examPlan: exam.path,
      by: exam.by,
      at: timeOf(exam.now),
    }),
  };
}

// The author the exam of a goal's done statements names: the roster wrote the
// statements.
export const GOAL_EXAM_AUTHOR = "roster";

// The done statements as an exam holds them, each folded to one line.
const examStatementsOf = (statements: readonly string[]): string[] => statements.map((statement) => oneLine(statement));

// The id of the check that examines a goal's done statements, which the
// persona, the repository and the statements fix.
export function goalExamIdOf(sha256: (text: string) => string, persona: string, repo: string, statements: readonly string[]): string {
  return `goal-${sha256([persona.toLowerCase(), repo, ...examStatementsOf(statements)].join("\n")).slice(0, EXAM_ID_CHARS)}`;
}

// The exam of a goal's done statements, at least one: the check's id, by
// goalExamIdOf, and the declaration's text. Each statement is one line in both,
// since the manager's reader takes no line break in one. The caller holds the
// repository and the commit to their forms first.
export function goalExamOf(sha256: (text: string) => string, exam: { persona: string; repo: string; commit: string; statements: readonly string[]; now: Date }): { check: string; examStatements: string[]; text: string } {
  const examStatements = examStatementsOf(exam.statements);
  const check = goalExamIdOf(sha256, exam.persona, exam.repo, exam.statements);
  return {
    check,
    examStatements,
    text: JSON.stringify({
      v: 1,
      check,
      repo: exam.repo,
      commit: exam.commit,
      script: "",
      limitSeconds: EXAM_LIMIT_SECONDS,
      statement: `Goal exam: ${examStatements.length}`,
      examStatements,
      by: GOAL_EXAM_AUTHOR,
      at: timeOf(exam.now),
    }),
  };
}

// Writes a goal's exam once, and gives null where the claim may follow, or the
// reason it may not. A file that stands under the exam's id is used as it is
// where it is that exam: any process of the account can write one there, and a
// verdict on another text says nothing of the statements. A file that does not
// read, or that the manager set aside, gives null, since claimDone refuses
// both.
export async function declareGoalExam(deps: Pick<ProvenDoneDeps, "exists" | "read" | "write">, dir: string, repo: string, exam: ReturnType<typeof goalExamOf>): Promise<string | null> {
  const { check, examStatements } = exam;
  const written = await writeDeclaration(deps, dir, check, exam.text);
  if (written.state === "failed") return written.reason;
  if (written.state === "written") return null;
  const standing = await objectAt(deps, `${dir}/checks/${check}.json`);
  if (standing === null) return null;
  const same = standing.by === GOAL_EXAM_AUTHOR && standing.repo === repo && standing.script === ""
    && !Object.hasOwn(standing, "examPlan") && JSON.stringify(standing.examStatements) === JSON.stringify(examStatements);
  return same ? null : `check '${check}' is already declared by ${written.by}, and that declaration is not the exam of these statements`;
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
  // open until the check's newest verdict is a pass, and an inconclusive result
  // releases it only from an exam, which no check declared here is
  // (provenHoldOf in hooks/proven-record.ts). The manager's reader ignores the
  // key.
  if (plan !== undefined && !isPlanStem(plan)) return refused(PLAN_REASON);
  const home = homeOf(deps.home);
  if (home === null) return refused(HOME_REASON);
  const dir = provenDoneDirOf(home);

  // The tool does not judge the repository's address; the manager does.
  const repos = await objectAt(deps, `${dir}/repos.json`, true);
  const listed = repos !== null && isObject(repos.repos) && Object.hasOwn(repos.repos, repo) && typeof repos.repos[repo] === "string";
  if (!listed) return refused(`repository '${repo}' is not listed on this machine`);

  const written = await writeDeclaration(deps, dir, check, JSON.stringify({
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
  }));
  if (written.state === "stands") return refused(`check '${check}' is already declared by ${written.by}, and a declaration is written once, so a changed check takes a new id`);
  if (written.state === "failed") return refused(written.reason);
  return { ok: true, result: { check, file: `checks/${check}.json`, by: deps.persona, script: typeof script === "string" && script !== "" } };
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
  const can: unknown[] = Array.isArray(heartbeat.can) ? heartbeat.can : [];

  // A check with no script is ruled by the manager's judge. A ruling is final
  // for its check and commit, and the judge starts at most three times for
  // one, so a claim the manager would only delete is refused here. A manager
  // whose `can` names `inconclusive` ends three starts with no ruling by that
  // line once it holds a request, so there the claim is taken. A declaration
  // with a script passes unread, so a heartbeat with no judge key refuses only
  // a check with no script.
  if (typeof declaration.script !== "string" || declaration.script === "") {
    // Closing three starts by the `inconclusive` line needs no judge, so a
    // manager that names the word is refused for want of one only below them.
    const noJudge = `check '${check}' has no script, and the manager on this machine has no judge`;
    if (heartbeat.judge !== true && !can.includes("inconclusive")) return refused(noJudge);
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
    if (judged.ruling === "inconclusive") {
      return refused(`the judge ruled inconclusive on check '${check}' at this commit, and a ruling is final for a commit; a plan whose exam this is closes unverified`);
    }
    if (heartbeat.judge !== true && judged.starts < JUDGE_MAX_STARTS) return refused(noJudge);
    if (judged.starts >= JUDGE_MAX_STARTS && !can.includes("inconclusive")) {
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
  const outcomes = CLAIM_OUTCOMES.filter((word) => word !== "inconclusive" || can.includes(word));
  const told = can.includes("subscriptions")
    && await subscribeClaim(deps, dir, declaration.repo, check, commit, at, outcomes);
  return { ok: true, result: { request, check, commit, state: "waiting", ...(told ? {} : { note: UNTOLD_NOTE }) } };
}

// Writes the claim's subscription of one use to `outcomes`. True where it was
// written, and false where the repository or the persona is off its form or
// the write rejects.
async function subscribeClaim(deps: ProvenDoneDeps, dir: string, repo: unknown, check: string, commit: string, at: string, outcomes: readonly string[]): Promise<boolean> {
  const { persona } = deps;
  const subscription = claimSubscriptionOf(persona, check, commit);
  if (subscription === null || !isRepoName(repo)) return false;
  try {
    await deps.write(claimSubscriptionFileOf(dir, subscription), JSON.stringify({
      v: 1, subscription, persona, type: "check", repo, branch: "", outcomes, check, commit, at,
    }));
    return true;
  } catch {
    return false;
  }
}
