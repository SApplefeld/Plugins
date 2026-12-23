// pull-request-host.ts: the one place the plugin knows a pull request's host.
// A pull request link, or a repository's remote address, names its host:
// GitHub, read with gh, or Azure DevOps, read with az. This module holds the
// link form of each host, the parse of a link and of a remote address into
// host and parts, a pull request's record id, the reads of a link's state, of
// its state with its draft mark and source commit, of a branch's open pull
// requests, and of a checkout's draft mark, and the reads the guards
// make on each host: a branch's pull requests, and a pull request's body, its
// changed files, its link and its head branch. Any other host is unknown
// here, so a link of one is refused where a link is entered and reads as no
// answer elsewhere.
//
// The remote parse follows parseAddress in the grimoire plugin's
// landing-protection.js, over the same six forms and name rules, since the
// two plugins ship apart and share no file. pull-request-host-unit-test.mjs
// holds the two to one answer.
//
// The two link forms and the test of a link against them sit in
// agent-state.ts, since the store load holds a stored link to them and that
// module imports no value. This module exports them again, so every other
// caller takes them from here. Each read takes its spawns and its host facts
// in `deps` and makes no engine call, and no exported function throws.

import type { ProcessRunInit, ProcessRunResult } from "claude-code";
import { AZURE_PULL_REQUEST_LINK_FORM, GITHUB_PULL_REQUEST_LINK_FORM, isPullRequestLink, type PullRequestState } from "./agent-state";

export { AZURE_PULL_REQUEST_LINK_FORM, GITHUB_PULL_REQUEST_LINK_FORM, isPullRequestLink };

// The two link forms in words, for a refusal that names the accepted forms.
export const PULL_REQUEST_LINK_FORMS_TEXT = "https://github.com/<owner>/<repository>/pull/<number> or https://dev.azure.com/<organization>/<project>/_git/<repository>/pullrequest/<number>";

// A link's host and parts. `number` is the digits as the link writes them.
export type PullRequestLink =
  | { host: "github"; owner: string; repo: string; number: string }
  | { host: "azure"; org: string; project: string; repo: string; number: string };

// The host and parts of a pull request link in one of the two forms, or null.
export function pullRequestLinkOf(link: unknown): PullRequestLink | null {
  if (typeof link !== "string") return null;
  const github = GITHUB_PULL_REQUEST_LINK_FORM.exec(link);
  if (github !== null) {
    const parts = link.split("/");
    return { host: "github", owner: parts[3], repo: parts[4], number: github[1] };
  }
  const azure = AZURE_PULL_REQUEST_LINK_FORM.exec(link);
  return azure === null ? null : { host: "azure", org: azure[1], project: azure[2], repo: azure[3], number: azure[4] };
}

// The record id a link's parts compose, `<owner>/<repository>#<number>` on
// GitHub and `<organization>/<project>/<repository>#<number>` on Azure
// DevOps, or null for a link in neither form. The record's own bounds are
// pullRequestIdOf's in proven-record.ts.
export function pullRequestRecordIdOf(link: unknown): string | null {
  const parts = pullRequestLinkOf(link);
  if (parts === null) return null;
  return parts.host === "github" ? `${parts.owner}/${parts.repo}#${parts.number}` : `${parts.org}/${parts.project}/${parts.repo}#${parts.number}`;
}

// The link a record id names, read back by the slash count: one names a
// GitHub pull request and two an Azure DevOps one. null where the id has
// another shape or the link it gives is in neither form.
export function pullRequestLinkOfRecordId(id: unknown): string | null {
  if (typeof id !== "string") return null;
  const m = /^([^/#]+)\/([^/#]+)(?:\/([^/#]+))?#([0-9]+)$/.exec(id);
  if (m === null) return null;
  const link = m[3] === undefined
    ? `https://github.com/${m[1]}/${m[2]}/pull/${m[4]}`
    : `https://dev.azure.com/${m[1]}/${m[2]}/_git/${m[3]}/pullrequest/${m[4]}`;
  return isPullRequestLink(link) ? link : null;
}

// A repository's host and names as its remote address gives them.
export type RemoteAddress =
  | { host: "github"; owner: string; repo: string }
  | { host: "azure"; org: string; project: string; repo: string };

// A GitHub owner or repository name.
const GITHUB_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
// An Azure DevOps organization, project or repository name, after decoding.
const AZURE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
const GITHUB_ADDRESSES = [
  /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i,
  /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?$/i,
];
// Each captures the organization, the project and the repository, in order.
const AZURE_ADDRESSES = [
  /^https:\/\/(?:[^@/]+@)?dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\/([^/]+)$/i,
  /^https:\/\/([^./@]+)\.visualstudio\.com\/(?:DefaultCollection\/)?([^/]+)\/_git\/([^/]+)$/i,
  /^git@ssh\.dev\.azure\.com:v3\/([^/]+)\/([^/]+)\/([^/]+)$/i,
  /^[^@/]+@vs-ssh\.visualstudio\.com:v3\/([^/]+)\/([^/]+)\/([^/]+)$/i,
];

// The host and names a remote address carries, or null for an address in no
// shape this module reads or with a name outside its rule. An Azure DevOps
// name is read decoded, so a project written `My%20Project` reads with its
// space.
export function remoteAddressOf(address: unknown): RemoteAddress | null {
  if (typeof address !== "string") return null;
  for (const shape of GITHUB_ADDRESSES) {
    const m = shape.exec(address);
    if (m) return GITHUB_NAME.test(m[1]) && GITHUB_NAME.test(m[2]) ? { host: "github", owner: m[1], repo: m[2] } : null;
  }
  for (const shape of AZURE_ADDRESSES) {
    const m = shape.exec(address);
    if (!m) continue;
    let names: string[];
    try {
      names = m.slice(1, 4).map(decodeURIComponent);
    } catch {
      return null;
    }
    return names.every((n) => AZURE_NAME.test(n)) ? { host: "azure", org: names[0], project: names[1], repo: names[2] } : null;
  }
  return null;
}

// Whether two addresses, or a pull request's link and an address, name one
// repository: the host and each name compared without regard to case.
export function sameRepository(a: RemoteAddress, b: RemoteAddress): boolean {
  const namesOf = (x: RemoteAddress): string => (x.host === "github" ? [x.host, x.owner, x.repo] : [x.host, x.org, x.project, x.repo]).join("/").toLowerCase();
  return namesOf(a) === namesOf(b);
}

/**
 * The host a remote address names to the merged-pr-push guard: GitHub where
 * it holds `github.com`, else Azure DevOps where it holds `dev.azure.com` or
 * `visualstudio.com`, each without regard to case, else null. The two tests
 * are loose on purpose. A guard that misses a remote stops checking pushes
 * to it, so the guard keeps the reach these two tests have always given it,
 * off-form addresses such as `ssh://git@github.com/<owner>/<repository>`
 * among them. A link a person enters takes the strict parse,
 * remoteAddressOf and pullRequestLinkOf. examRepoOf in hooks/proven-record.ts
 * reads the host of a listed address the strict parse refuses.
 */
export function remoteHostOf(address: string): "github" | "azure" | null {
  if (/github\.com/i.test(address)) return "github";
  if (/dev\.azure\.com|visualstudio\.com/i.test(address)) return "azure";
  return null;
}

// The part of a run's result the reads take.
export type HostRunResult = Pick<ProcessRunResult, "exitCode" | "stdout" | "stderr">;

// What a read reaches through hooks/index.ts: the plugin's spawn, whether the
// host is Windows, its SystemRoot and PATH, whether a path is a file, and the
// plugin's resolver of a bare name to an absolute path from PATH. A guard
// passes its own host's spawn as `run` and the rest from hooks/index.ts.
export type PullRequestHostDeps = {
  run: (argv: readonly string[], init: ProcessRunInit) => Promise<HostRunResult>;
  windows: () => Promise<boolean>;
  systemRoot: () => Promise<string | undefined>;
  pathValue: () => Promise<string>;
  isFile: (path: string) => Promise<boolean>;
  resolve: (name: string) => Promise<string | null>;
};

// The characters one word of an az command may hold. None is an operator, an
// expansion or a quote to cmd.exe, and none splits a batch file's arguments.
const AZ_WORD = /^[A-Za-z0-9._/:=-]+$/;

// Whether cmd.exe runs an az path as written as the first word after /c. The
// engine quotes the path only where it holds a space, and cmd.exe keeps those
// quotes only where nothing between them is one of its special characters,
// so a path holding `&`, `^` or `@` splits. cmd.exe expands `%` even inside
// quotes and a `"` would end them. An unquoted path also splits at a
// parenthesis. Any of those, or a control character, runs no az.
function cmdRunnablePath(p: string): boolean {
  if (!/^[^%"&^@<>|\x00-\x1f]+$/.test(p)) return false;
  return /\s/.test(p) || !/[()]/.test(p);
}

/**
 * The argument list that runs az with `words`, or null where az cannot be
 * run. Every word must pass AZ_WORD, or nothing runs.
 *
 * az on Windows is a `.cmd` shim, which an argument-vector spawn cannot
 * start, so there the list runs cmd.exe, from SystemRoot's System32 and from
 * PATH only where SystemRoot is unset, as `/d /c <az> <words>`. `<az>` is the
 * first az.com, az.exe or az.cmd under an absolute PATH entry, and it must
 * pass cmdRunnablePath. Off Windows az is resolved by the plugin's resolver
 * and run with no shell. Never throws.
 */
export async function azArgvOf(deps: PullRequestHostDeps, words: readonly string[]): Promise<string[] | null> {
  if (!words.every((word) => AZ_WORD.test(word))) return null;
  try {
    if (!(await deps.windows())) {
      const az = await deps.resolve("az");
      return az === null ? null : [az, ...words];
    }
    const systemRoot = await deps.systemRoot();
    const cmd = systemRoot ? `${systemRoot.replace(/[\\/]+$/, "")}\\System32\\cmd.exe` : await deps.resolve("cmd");
    if (cmd === null) return null;
    for (const raw of (await deps.pathValue()).split(";")) {
      const entry = raw.trim().replace(/^"(.*)"$/, "$1");
      if (!/^[A-Za-z]:[\\/]/.test(entry) && !/^[\\/]{2}[^\\/]/.test(entry)) continue;
      const dir = entry.replace(/[\\/]+$/, "");
      for (const candidate of ["az.com", "az.exe", "az.cmd"]) {
        let found = false;
        try {
          found = await deps.isFile(`${dir}\\${candidate}`);
        } catch {
          found = false;
        }
        if (found) {
          const az = `${dir}\\${candidate}`;
          return cmdRunnablePath(az) ? [cmd, "/d", "/c", az, ...words] : null;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

// The bound of every az run, whatever bound the caller gives the gh and git
// runs. az starts Python, through cmd.exe on Windows, before it reaches the
// network, so it takes the bound the merged-pr-push guard gives its own az
// reads (PUSH_HOST_TIMEOUT_MS in guards/merged-pr-push.ts).
const AZ_TIMEOUT_MS = 8_000;

// One run's result, or null where it rejects. With no `cwd` the run takes the
// spawn's own working directory.
async function runOf(deps: PullRequestHostDeps, argv: readonly string[], cwd: string | undefined, timeoutMs: number): Promise<HostRunResult | null> {
  try {
    const res = await deps.run(argv, cwd === undefined ? { timeoutMs } : { cwd, timeoutMs });
    return res ?? null;
  } catch {
    return null;
  }
}

// One run's standard output, or null where it rejects, exits other than 0 or
// prints no string.
async function outputOf(deps: PullRequestHostDeps, argv: readonly string[] | null, cwd: string | undefined, timeoutMs: number): Promise<string | null> {
  if (argv === null) return null;
  const res = await runOf(deps, argv, cwd, timeoutMs);
  return res !== null && res.exitCode === 0 && typeof res.stdout === "string" ? res.stdout : null;
}

// The address git gives for the origin of the checkout at `dir`, trimmed, or
// null where the run fails.
export async function readOriginAddress(deps: PullRequestHostDeps, dir: string, timeoutMs: number): Promise<string | null> {
  const origin = await outputOf(deps, ["git", "remote", "get-url", "origin"], dir, timeoutMs);
  return origin === null ? null : origin.trim();
}

// One run's output read as JSON, or undefined where the run gave none or it
// is not JSON.
async function jsonOf(deps: PullRequestHostDeps, argv: readonly string[] | null, cwd: string | undefined, timeoutMs: number): Promise<unknown> {
  const out = await outputOf(deps, argv, cwd, timeoutMs);
  if (out === null) return undefined;
  try {
    return JSON.parse(out);
  } catch {
    return undefined;
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);

// The plugin's state for an Azure DevOps status: active is OPEN, completed
// MERGED and abandoned CLOSED. Any other value is null.
function azureStateOf(status: unknown): PullRequestState | null {
  if (status === "active") return "OPEN";
  if (status === "completed") return "MERGED";
  if (status === "abandoned") return "CLOSED";
  return null;
}

// Whether an Azure DevOps answer's repository is the one a link or a
// checkout's origin names, by its name and its project's name without regard
// to case, as Azure DevOps compares them. A pull request number is unique
// across an organization, so a read by number finds one under any link or
// checkout of that organization, and this test keeps either from reading a
// pull request of another repository.
function namesRepository(answer: Record<string, unknown>, link: { project: string; repo: string }): boolean {
  const repository = answer.repository;
  if (!isObject(repository) || typeof repository.name !== "string") return false;
  const project = repository.project;
  if (!isObject(project) || typeof project.name !== "string") return false;
  return repository.name.toLowerCase() === link.repo.toLowerCase() && project.name.toLowerCase() === link.project.toLowerCase();
}

// A host's answer for one pull request, `github` true where GitHub gave it.
type HostAnswer = { github: boolean; answer: Record<string, unknown> };

/**
 * The host's answer for the pull request `link` names, run once with `cwd`
 * as the working directory, gh under `timeoutMs` and az under AZ_TIMEOUT_MS,
 * or null. A GitHub link runs `gh pr view <link> --json <fields>`, and gh
 * reads the repository from the link. An Azure DevOps link runs `az repos pr
 * show --id <number> --organization https://dev.azure.com/<organization>
 * --detect false -o json`, so az reads nothing from the directory, and the
 * answer counts only where its repository is the link's. null for a link in
 * neither form, an az that cannot be run, a run that rejects (a timeout or a
 * failed start, a tool not installed among them), an exit code other than 0
 * (a tool not signed in among them) or output that is no JSON object. The
 * link or its number is one argument and no shell runs but the cmd.exe that
 * starts az's Windows shim, over words held to AZ_WORD.
 */
async function hostAnswerOf(deps: PullRequestHostDeps, link: string, fields: string, cwd: string, timeoutMs: number): Promise<HostAnswer | null> {
  const parts = pullRequestLinkOf(link);
  if (parts === null) return null;
  if (parts.host === "github") {
    const answer = await jsonOf(deps, ["gh", "pr", "view", link, "--json", fields], cwd, timeoutMs);
    return isObject(answer) ? { github: true, answer } : null;
  }
  const argv = await azArgvOf(deps, ["repos", "pr", "show", "--id", parts.number, "--organization", `https://dev.azure.com/${parts.org}`, "--detect", "false", "-o", "json"]);
  const answer = await jsonOf(deps, argv, cwd, AZ_TIMEOUT_MS);
  return isObject(answer) && namesRepository(answer, parts) ? { github: false, answer } : null;
}

// The state in an answer of hostAnswerOf: MERGED, CLOSED or OPEN, or null for
// any other value.
function stateOf({ github, answer }: HostAnswer): PullRequestState | null {
  if (!github) return azureStateOf(answer.status);
  const { state } = answer;
  return state === "MERGED" || state === "CLOSED" || state === "OPEN" ? state : null;
}

/**
 * The state the host reads for the pull request `link` names, by
 * hostAnswerOf's one run: MERGED, CLOSED or OPEN, or null for every other
 * outcome. Never throws.
 */
export async function readPullRequestState(deps: PullRequestHostDeps, link: string, cwd: string, timeoutMs: number): Promise<PullRequestState | null> {
  const read = await hostAnswerOf(deps, link, "state", cwd, timeoutMs);
  return read === null ? null : stateOf(read);
}

// A pull request's state, with its draft mark and its source commit, 40
// lower-case hexadecimal characters, where it is open.
export type PullRequestHead =
  | { state: "OPEN"; draft: boolean; commit: string }
  | { state: Exclude<PullRequestState, "OPEN"> };

/**
 * The state, draft mark and source commit the host reads for the pull
 * request `link` names, by hostAnswerOf's one run. A merged or closed pull
 * request gives its state alone, whatever else the answer holds. null for
 * every other outcome, an open pull request whose draft mark or source
 * commit is off its form among them. Never throws.
 */
export async function readPullRequestHead(deps: PullRequestHostDeps, link: string, cwd: string, timeoutMs: number): Promise<PullRequestHead | null> {
  const read = await hostAnswerOf(deps, link, "state,isDraft,headRefOid", cwd, timeoutMs);
  if (read === null) return null;
  const state = stateOf(read);
  if (state !== "OPEN") return state === null ? null : { state };
  const { github, answer } = read;
  const source = answer.lastMergeSourceCommit;
  const commit = github ? answer.headRefOid : isObject(source) ? source.commitId : undefined;
  if (typeof answer.isDraft !== "boolean" || typeof commit !== "string" || !/^[0-9a-fA-F]{40}$/.test(commit)) return null;
  return { state, draft: answer.isDraft, commit: commit.toLowerCase() };
}

// A branch name az takes in refs/heads/<branch>.
const BRANCH_NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
// The longest target branch the list read takes, and the most open pull
// requests one list may hold.
const BRANCH_NAME_MAX = 100;
const PULL_REQUEST_LIST_MAX = 100;

// One open pull request of a list: its number, draft mark and source commit,
// 40 lower-case hexadecimal characters.
export type ListedPullRequest = { number: number; draft: boolean; commit: string };

/**
 * The open pull requests into `branch` of the repository at `address`, in the
 * host's order, by one run with `cwd` as the working directory: `gh pr list`
 * under `timeoutMs` or `az repos pr list` under AZ_TIMEOUT_MS, with the
 * repository, the branch and a limit of one more than PULL_REQUEST_LIST_MAX
 * named. Null for an address or a branch off its form, for which nothing
 * runs, for every failed run, and for an answer off its form: more rows than
 * the maximum, a row whose number, draft mark or source commit is absent or
 * off its form, a number in two rows, or an Azure DevOps row of another
 * repository. Never throws.
 */
export async function readPullRequestList(deps: PullRequestHostDeps, address: string, branch: string, cwd: string, timeoutMs: number): Promise<ListedPullRequest[] | null> {
  const place = remoteAddressOf(address);
  if (place === null || typeof branch !== "string" || branch.length > BRANCH_NAME_MAX || !BRANCH_NAME.test(branch)) return null;
  const limit = String(PULL_REQUEST_LIST_MAX + 1);
  const rows = place.host === "github"
    ? await jsonOf(deps, ["gh", "pr", "list", "--repo", `github.com/${place.owner}/${place.repo}`, "--base", branch, "--state", "open", "--limit", limit, "--json", "number,isDraft,headRefOid"], cwd, timeoutMs)
    : await jsonOf(deps, await azArgvOf(deps, ["repos", "pr", "list", "--organization", `https://dev.azure.com/${place.org}`, "--project", place.project, "--repository", place.repo,
      "--target-branch", `refs/heads/${branch}`, "--status", "active", "--detect", "false", "--top", limit, "-o", "json"]), cwd, AZ_TIMEOUT_MS);
  if (!Array.isArray(rows) || rows.length > PULL_REQUEST_LIST_MAX) return null;
  const list: ListedPullRequest[] = [];
  for (const row of rows as unknown[]) {
    if (!isObject(row) || (place.host === "azure" && !namesRepository(row, place))) return null;
    const source = row.lastMergeSourceCommit;
    const number = place.host === "github" ? row.number : row.pullRequestId;
    const commit = place.host === "github" ? row.headRefOid : isObject(source) ? source.commitId : undefined;
    if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > 999999999 || list.some((p) => p.number === number)) return null;
    if (typeof row.isDraft !== "boolean" || typeof commit !== "string" || !/^[0-9a-fA-F]{40}$/.test(commit)) return null;
    list.push({ number, draft: row.isDraft, commit: commit.toLowerCase() });
  }
  return list;
}

/**
 * Whether the host reads a plan's pull request as an open draft, with `dir`,
 * the plan's checkout, as the working directory of every run, each git and
 * gh run under `timeoutMs` and each az run under AZ_TIMEOUT_MS. The host is
 * the one `git remote get-url origin` names there.
 *
 * Where origin is on Azure DevOps, az finds the organization, project and
 * repository from the checkout itself. With `pullRequest` it runs `az repos
 * pr show --id <pullRequest> -o json`, and true only where the answer's
 * repository is origin's, its status is active and its isDraft is true.
 * With none it reads the branch checked out, by `git symbolic-ref --short
 * HEAD`, and runs `az repos pr list --source-branch refs/heads/<branch>
 * --status active -o json`, true where a row's repository is origin's, its
 * status is active and its isDraft is true.
 *
 * Any other origin, or one git cannot read, takes GitHub's read: `gh pr view
 * [<pullRequest>] --json state,isDraft`, true only where the answer's state
 * is OPEN and its isDraft is true.
 *
 * False for every other outcome: a run that rejects, an exit code other than
 * 0, output that is not the JSON the read takes, an az that cannot be run, a
 * number that is not a positive whole number, or a branch off BRANCH_NAME.
 * No shell runs but the cmd.exe that starts az's Windows shim, and `dir`
 * reaches each tool only as a working directory. Never throws.
 */
export async function readPullRequestDraft(deps: PullRequestHostDeps, dir: string, pullRequest: number | undefined, timeoutMs: number): Promise<boolean> {
  const origin = await outputOf(deps, ["git", "remote", "get-url", "origin"], dir, timeoutMs);
  const remote = origin === null ? null : remoteAddressOf(origin.trim());
  if (remote === null || remote.host !== "azure") {
    const answer = await jsonOf(deps, ["gh", "pr", "view", ...(pullRequest === undefined ? [] : [String(pullRequest)]), "--json", "state,isDraft"], dir, timeoutMs);
    return isObject(answer) && answer.state === "OPEN" && answer.isDraft === true;
  }
  const openDraft = (row: unknown): boolean => isObject(row) && row.status === "active" && row.isDraft === true;
  if (pullRequest !== undefined) {
    if (!Number.isSafeInteger(pullRequest) || pullRequest <= 0) return false;
    const answer = await jsonOf(deps, await azArgvOf(deps, ["repos", "pr", "show", "--id", String(pullRequest), "-o", "json"]), dir, AZ_TIMEOUT_MS);
    return isObject(answer) && namesRepository(answer, remote) && openDraft(answer);
  }
  const head = await outputOf(deps, ["git", "symbolic-ref", "--short", "HEAD"], dir, timeoutMs);
  const branch = head === null ? "" : head.trim();
  if (!BRANCH_NAME.test(branch) || branch.includes("..")) return false;
  const rows = await jsonOf(deps, await azArgvOf(deps, ["repos", "pr", "list", "--source-branch", `refs/heads/${branch}`, "--status", "active", "-o", "json"]), dir, AZ_TIMEOUT_MS);
  return Array.isArray(rows) && rows.some((row) => isObject(row) && namesRepository(row, remote) && openDraft(row));
}

// The guards' reads. Each runs through `deps.run`, which for a guard is its
// own host's spawn, with a fixed argument list and no shell but the cmd.exe
// that starts az's Windows shim. Each gh and git run takes the `timeoutMs`
// its caller gives and each az run AZ_TIMEOUT_MS. Each answers null, or
// undefined for a JSON read, on any failure, and none throws.

/**
 * What GitHub answers `gh pr view <branch> --json
 * state,headRefOid,baseRefName` with, read as JSON, in `cwd`, or undefined
 * where the run gave no JSON. The merged-pr-push guard reads the state, the
 * head commit and the base of a branch's pull request from it. The caller
 * holds `branch` to its own allowlist first.
 */
export async function readBranchPullRequest(deps: PullRequestHostDeps, branch: string, cwd: string, timeoutMs: number): Promise<unknown> {
  return jsonOf(deps, ["gh", "pr", "view", branch, "--json", "state,headRefOid,baseRefName"], cwd, timeoutMs);
}

/**
 * What Azure DevOps lists of `branch`'s pull requests in one status, in one
 * output form, as `az repos pr list --source-branch refs/heads/<branch>
 * --status <status> -o <output>` prints it in `cwd`, so az finds the
 * repository from the checkout. Null where az cannot be run, a word fails
 * AZ_WORD or the run fails. The merged-pr-push guard reads this. The caller
 * holds `branch` to its own allowlist first.
 */
export async function readBranchPullRequestList(deps: PullRequestHostDeps, branch: string, status: "completed" | "abandoned", output: "tsv" | "json", cwd: string): Promise<string | null> {
  const argv = await azArgvOf(deps, ["repos", "pr", "list", "--source-branch", `refs/heads/${branch}`, "--status", status, "-o", output]);
  return outputOf(deps, argv, cwd, AZ_TIMEOUT_MS);
}

/**
 * A GitHub pull request's body as `gh pr view [<selector>] [-R
 * <repository>] --json body -q .body` prints it in `cwd`, or null where the
 * run fails. `target` is the selector and repository words, which the
 * draft-body guard has already screened.
 */
export async function readPullRequestBody(deps: PullRequestHostDeps, target: readonly string[], cwd: string, timeoutMs: number): Promise<string | null> {
  return outputOf(deps, ["gh", "pr", "view", ...target, "--json", "body", "-q", ".body"], cwd, timeoutMs);
}

/**
 * The files a GitHub pull request changes, one path each, as `gh api
 * --paginate repos/<repository>/pulls/<number>/files?per_page=100 --jq
 * .[].filename` lists them, up to the 3000 GitHub returns, each with a
 * trailing carriage return dropped. False where gh answers HTTP 404, which
 * GitHub gives for a repository or pull request that does not exist or that
 * the login cannot read. Null where the run did not start, ran past its
 * bound or exited non-zero under any other status. The run takes the
 * spawn's own working directory and gh's default host, github.com.
 */
export async function readPullRequestFiles(deps: PullRequestHostDeps, repository: string, pullRequest: number, timeoutMs: number): Promise<string[] | false | null> {
  const ran = await runOf(deps, ["gh", "api", "--paginate", `repos/${repository}/pulls/${pullRequest}/files?per_page=100`, "--jq", ".[].filename"], undefined, timeoutMs);
  if (ran === null) return null;
  if (ran.exitCode !== 0) return /\bHTTP 404\b/.test(String(ran.stderr)) ? false : null;
  return String(ran.stdout).split("\n").map((path) => path.replace(/\r$/, ""));
}

/**
 * A GitHub pull request's link and head branch, from `gh api
 * repos/<repository>/pulls/<number> --jq [.html_url, .head.ref]`, or null
 * where the run failed or printed anything but a JSON array of two strings.
 * The run takes the spawn's own working directory.
 */
export async function readPullRequestNames(deps: PullRequestHostDeps, repository: string, pullRequest: number, timeoutMs: number): Promise<{ link: string; branch: string } | null> {
  const named = await jsonOf(deps, ["gh", "api", `repos/${repository}/pulls/${pullRequest}`, "--jq", "[.html_url, .head.ref]"], undefined, timeoutMs);
  if (!Array.isArray(named) || named.length !== 2 || typeof named[0] !== "string" || typeof named[1] !== "string") return null;
  return { link: named[0], branch: named[1] };
}

// An Azure DevOps pull request as the guards read it: its description;
// whether the host holds it as a draft, null where the answer gave no
// isDraft; whether it is the pull request of the repository the checkout's
// origin names, in origin's organization; the link and head branch, null
// where the answer gave none in the plugin's forms or the pull request is
// not origin's; and the source commit and target branch the file list is
// read between, null where either is off the screen readAzureChangedFiles
// names.
export type AzurePullRequest = {
  description: string | null;
  draft: boolean | null;
  origin: boolean;
  link: string | null;
  branch: string | null;
  sourceCommit: string | null;
  target: string | null;
};

// A ref under refs/heads/ less that prefix, where the rest passes
// BRANCH_NAME and holds no `..`, else null.
function headsBranchOf(ref: unknown): string | null {
  if (typeof ref !== "string" || !ref.startsWith("refs/heads/")) return null;
  const branch = ref.slice("refs/heads/".length);
  return BRANCH_NAME.test(branch) && !branch.includes("..") ? branch : null;
}

/**
 * The organization name an `--org` or `--organization` value names to az,
 * or null where the value is in neither address form this module reads:
 * `https://dev.azure.com/<organization>` or the older
 * `https://<organization>.visualstudio.com`, each with or without a closing
 * slash. az refuses a bare name as no address. The name must pass
 * azureOrganizationName, so it holds no space, slash or quote.
 */
export function azureOrganizationOf(value: string): string | null {
  const address = /^https:\/\/dev\.azure\.com\/([^/]+)\/?$/i.exec(value) ?? /^https:\/\/([^./]+)\.visualstudio\.com\/?$/i.exec(value);
  return address !== null && azureOrganizationName(address[1]) ? address[1] : null;
}

// Whether a name is one the module passes to az as an organization: it
// passes AZURE_NAME and AZ_WORD.
function azureOrganizationName(name: string): boolean {
  return AZURE_NAME.test(name) && AZ_WORD.test(name);
}

/**
 * The Azure DevOps pull request numbered `pullRequest`, false or null.
 * Origin is read with `git remote get-url origin` under `timeoutMs`. az then
 * runs `az repos pr show --id <number> -o json` there under AZ_TIMEOUT_MS.
 *
 * With `organization` null, az finds the organization from the checkout,
 * so origin must parse, by remoteAddressOf, as an Azure DevOps address, and
 * the answer counts only where namesRepository finds origin's repository in
 * it. With an organization name, one azureOrganizationOf reads, az asks that
 * organization alone, by `--organization https://dev.azure.com/<name>
 * --detect false`, and the answer counts whatever repository it names.
 *
 * `origin` is true where the answer is origin's own pull request: origin
 * parses as an Azure DevOps address, a named organization is origin's
 * without regard to case, and namesRepository finds origin's repository.
 * The link is the module's Azure DevOps form over origin's organization and
 * the answer's project, repository and pullRequestId, which must be the
 * number asked; it is null where that link is off the form or the pull
 * request is not origin's. The branch is sourceRefName less `refs/heads/`.
 * With `cwd` undefined every run takes the spawn's own working directory.
 *
 * False, with no organization named, where the pull request is another
 * repository's: origin is on neither host remoteHostOf reads as Azure
 * DevOps, or az answered and the answer names a repository other than
 * origin's. Null for a number that is not a positive whole number, a name
 * off azureOrganizationName's form, an origin that cannot be read or that
 * remoteHostOf reads as Azure DevOps and the strict parse does not, with no
 * organization named, an az that cannot be run and every other failed run.
 */
export async function readAzurePullRequest(deps: PullRequestHostDeps, pullRequest: number, cwd: string | undefined, timeoutMs: number, organization: string | null = null): Promise<AzurePullRequest | false | null> {
  if (!Number.isSafeInteger(pullRequest) || pullRequest <= 0) return null;
  if (organization !== null && !azureOrganizationName(organization)) return null;
  const origin = await outputOf(deps, ["git", "remote", "get-url", "origin"], cwd, timeoutMs);
  const parsed = origin === null ? null : remoteAddressOf(origin.trim());
  const remote = parsed !== null && parsed.host === "azure" ? parsed : null;
  if (organization === null && remote === null) return origin === null || remoteHostOf(origin.trim()) === "azure" ? null : false;
  const place = organization === null ? [] : ["--organization", `https://dev.azure.com/${organization}`, "--detect", "false"];
  const answer = await jsonOf(deps, await azArgvOf(deps, ["repos", "pr", "show", "--id", String(pullRequest), ...place, "-o", "json"]), cwd, AZ_TIMEOUT_MS);
  if (!isObject(answer)) return null;
  const own = remote !== null && (organization === null || organization.toLowerCase() === remote.org.toLowerCase()) && namesRepository(answer, remote);
  if (organization === null && !own) return false;
  const repository: Record<string, unknown> = isObject(answer.repository) ? answer.repository : {};
  const project: Record<string, unknown> = isObject(repository.project) ? repository.project : {};
  const candidate = remote === null ? "" : `https://dev.azure.com/${remote.org}/${String(project.name)}/_git/${String(repository.name)}/pullrequest/${pullRequest}`;
  const source = answer.lastMergeSourceCommit;
  const commit = isObject(source) ? source.commitId : undefined;
  return {
    description: typeof answer.description === "string" ? answer.description : null,
    draft: typeof answer.isDraft === "boolean" ? answer.isDraft : null,
    origin: own,
    link: own && answer.pullRequestId === pullRequest && isPullRequestLink(candidate) ? candidate : null,
    branch: headsBranchOf(answer.sourceRefName),
    sourceCommit: typeof commit === "string" && /^[0-9a-fA-F]{40}$/.test(commit) ? commit : null,
    target: headsBranchOf(answer.targetRefName),
  };
}

/**
 * The files an Azure DevOps pull request changes, one path each, or null.
 * On Azure DevOps the file list is read from the local clone at the commit
 * the host names, so a source commit the clone has not fetched, or a target
 * branch it holds no remote-tracking ref for, gives no answer. Two git runs,
 * each under `timeoutMs` in `cwd`: `git merge-base
 * refs/remotes/origin/<target> <source commit>`, whose answer must be 40
 * hexadecimal characters, then `git diff --name-only <base> <source
 * commit>`. The source commit is 40 hexadecimal characters and the target
 * passes BRANCH_NAME with no `..`, as readAzurePullRequest screens them. Each
 * path has a trailing carriage return dropped. Null where either is missing
 * and on any failed run.
 */
export async function readAzureChangedFiles(deps: PullRequestHostDeps, pr: AzurePullRequest, cwd: string | undefined, timeoutMs: number): Promise<string[] | null> {
  const { sourceCommit, target } = pr;
  if (sourceCommit === null || target === null) return null;
  const merged = await outputOf(deps, ["git", "merge-base", `refs/remotes/origin/${target}`, sourceCommit], cwd, timeoutMs);
  const base = merged === null ? "" : merged.trim();
  if (!/^[0-9a-fA-F]{40}$/.test(base)) return null;
  const diff = await outputOf(deps, ["git", "diff", "--name-only", base, sourceCommit], cwd, timeoutMs);
  return diff === null ? null : diff.split("\n").map((path) => path.replace(/\r$/, ""));
}
