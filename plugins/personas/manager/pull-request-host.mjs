// The manager's one owner of a pull request's host: the link form of each
// host, the record id of a pull request on either host, the parse of a
// repository's address, the two reads of one pull request, its state alone and
// its state with its draft mark and source commit, and the read of a branch's
// open pull requests, `gh` on GitHub and `az` on Azure DevOps.
//
// The session's plugin holds the same forms and reads in
// hooks/pull-request-host.ts. The manager is a separate program of plain
// modules and loads no .ts file, so this module holds a copy, and
// test-personas/pull-request-host-unit-test.mjs drives both copies with one
// list of samples and fails where they answer differently.
//
// Each read takes its spawn and its host facts in `deps`, so this module starts
// no process and reads no environment of its own. No exported function throws.

// A pull request link on GitHub. Its one group is the number.
export const GITHUB_PULL_REQUEST_LINK_FORM = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/([0-9]{1,9})$/;
// A pull request link on Azure DevOps, on dev.azure.com alone. Its groups are
// the organization, the project, the repository and the number.
export const AZURE_PULL_REQUEST_LINK_FORM = /^https:\/\/dev\.azure\.com\/([A-Za-z0-9_][A-Za-z0-9_.-]*)\/([A-Za-z0-9_.-]+)\/_git\/([A-Za-z0-9_.-]+)\/pullrequest\/([0-9]{1,9})$/;

// A pull request's record id: on GitHub `<owner>/<repository>#<number>`, one
// slash, and on Azure DevOps `<organization>/<project>/<repository>#<number>`,
// two. The first name opens with a character the record's id form allows at
// its start, and the number opens with no 0. The record's own bound on an id
// is 160 characters.
export const PULL_REQUEST_ID_FORM = /^[A-Za-z0-9_][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)?#[1-9][0-9]{0,8}$/;
const PULL_REQUEST_ID_MAX = 160;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isPullRequestLink = (link) => typeof link === 'string'
    && (GITHUB_PULL_REQUEST_LINK_FORM.test(link) || AZURE_PULL_REQUEST_LINK_FORM.test(link));

// The link a record id names, read back by the slash count: one names a
// GitHub pull request and two an Azure DevOps one. null where the id has
// another shape or the link it gives is in neither form.
export function pullRequestLinkOfRecordId(id) {
    if (typeof id !== 'string') return null;
    const m = /^([^/#]+)\/([^/#]+)(?:\/([^/#]+))?#([0-9]+)$/.exec(id);
    if (m === null) return null;
    const link = m[3] === undefined
        ? 'https://github.com/' + m[1] + '/' + m[2] + '/pull/' + m[4]
        : 'https://dev.azure.com/' + m[1] + '/' + m[2] + '/_git/' + m[3] + '/pullrequest/' + m[4];
    return isPullRequestLink(link) ? link : null;
}

// A GitHub owner or repository name, and an Azure DevOps organization, project
// or repository name after decoding.
const GITHUB_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const AZURE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
const GITHUB_ADDRESSES = [
    /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i,
    /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?$/i
];
// Each captures the organization, the project and the repository, in order.
const AZURE_ADDRESSES = [
    /^https:\/\/(?:[^@/]+@)?dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\/([^/]+)$/i,
    /^https:\/\/([^./@]+)\.visualstudio\.com\/(?:DefaultCollection\/)?([^/]+)\/_git\/([^/]+)$/i,
    /^git@ssh\.dev\.azure\.com:v3\/([^/]+)\/([^/]+)\/([^/]+)$/i,
    /^[^@/]+@vs-ssh\.visualstudio\.com:v3\/([^/]+)\/([^/]+)\/([^/]+)$/i
];

// The host and names a repository's address carries, `{ host: 'github', owner,
// repo }` or `{ host: 'azure', org, project, repo }`, or null for an address in
// no shape listed here or with a name outside its rule. An Azure DevOps name is
// read decoded, so a project written `My%20Project` reads with its space.
export function remoteAddressOf(address) {
    if (typeof address !== 'string') return null;
    for (const shape of GITHUB_ADDRESSES) {
        const m = shape.exec(address);
        if (m) return GITHUB_NAME.test(m[1]) && GITHUB_NAME.test(m[2]) ? { host: 'github', owner: m[1], repo: m[2] } : null;
    }
    for (const shape of AZURE_ADDRESSES) {
        const m = shape.exec(address);
        if (!m) continue;
        let names;
        try {
            names = m.slice(1, 4).map(decodeURIComponent);
        } catch {
            return null;
        }
        return names.every((n) => AZURE_NAME.test(n)) ? { host: 'azure', org: names[0], project: names[1], repo: names[2] } : null;
    }
    return null;
}

// The characters one word of an az command may hold. None is an operator, an
// expansion or a quote to cmd.exe, and none splits a batch file's arguments.
const AZ_WORD = /^[A-Za-z0-9._/:=-]+$/;

// Whether cmd.exe runs an az path as written as the first word after /c. The
// spawn quotes the path only where it holds a space, and cmd.exe keeps those
// quotes only where nothing between them is one of its special characters,
// so a path holding `&`, `^` or `@` splits. cmd.exe expands `%` even inside
// quotes and a `"` would end them. An unquoted path also splits at a
// parenthesis. Any of those, or a control character, runs no az.
function cmdRunnablePath(p) {
    if (!/^[^%"&^@<>|\x00-\x1f]+$/.test(p)) return false;
    return /\s/.test(p) || !/[()]/.test(p);
}

// The argument list that runs az with `words`, or null where az cannot be run.
// Every word must pass AZ_WORD, or nothing runs.
//
// az on Windows is a `.cmd` shim, which an argument-vector spawn cannot start,
// so there the list runs cmd.exe, from SystemRoot's System32 and from
// `deps.resolve('cmd')` only where SystemRoot is unset, as `/d /c <az>
// <words>`. `<az>` is the first az.com, az.exe or az.cmd under an absolute
// PATH entry, and it must pass cmdRunnablePath. Off Windows the list runs
// `deps.resolve('az')` with no shell. Never throws.
export async function azArgvOf(deps, words) {
    if (!words.every((word) => AZ_WORD.test(word))) return null;
    try {
        if (!(await deps.windows())) {
            const az = await deps.resolve('az');
            return az === null ? null : [az, ...words];
        }
        const systemRoot = await deps.systemRoot();
        const cmd = systemRoot ? systemRoot.replace(/[\\/]+$/, '') + '\\System32\\cmd.exe' : await deps.resolve('cmd');
        if (cmd === null) return null;
        for (const raw of (await deps.pathValue()).split(';')) {
            const entry = raw.trim().replace(/^"(.*)"$/, '$1');
            if (!/^[A-Za-z]:[\\/]/.test(entry) && !/^[\\/]{2}[^\\/]/.test(entry)) continue;
            const dir = entry.replace(/[\\/]+$/, '');
            for (const candidate of ['az.com', 'az.exe', 'az.cmd']) {
                let found = false;
                try {
                    found = await deps.isFile(dir + '\\' + candidate);
                } catch {
                    found = false;
                }
                if (found) {
                    const az = dir + '\\' + candidate;
                    return cmdRunnablePath(az) ? [cmd, '/d', '/c', az, ...words] : null;
                }
            }
        }
        return null;
    } catch {
        return null;
    }
}

// One run's output read as JSON, or undefined where the run rejects, exits
// other than 0, prints no string or prints no JSON.
async function jsonOf(deps, argv, cwd, timeoutMs) {
    if (argv === null) return undefined;
    let res;
    try {
        res = await deps.run(argv, { cwd, timeoutMs });
    } catch {
        return undefined;
    }
    if (!res || res.exitCode !== 0 || typeof res.stdout !== 'string') return undefined;
    try {
        return JSON.parse(res.stdout);
    } catch {
        return undefined;
    }
}

// The state for an Azure DevOps status: active is OPEN, completed MERGED and
// abandoned CLOSED. Any other value is null.
function azureStateOf(status) {
    if (status === 'active') return 'OPEN';
    if (status === 'completed') return 'MERGED';
    if (status === 'abandoned') return 'CLOSED';
    return null;
}

// Whether an Azure DevOps answer's repository is the one the id names, by its
// name and its project's name without regard to case, as Azure DevOps
// compares them. A pull request number is unique across an organization, so a
// read by number finds one in any of its repositories, and this test keeps the
// read from ending a wait on another repository's pull request.
function namesRepository(answer, project, repo) {
    const repository = answer.repository;
    if (!isObject(repository) || typeof repository.name !== 'string') return false;
    const owner = repository.project;
    if (!isObject(owner) || typeof owner.name !== 'string') return false;
    return repository.name.toLowerCase() === repo.toLowerCase() && owner.name.toLowerCase() === project.toLowerCase();
}

// The host's answer for the pull request a record id names, run once with
// `cwd` as the working directory under `timeoutMs`: `{ github, answer }`, with
// `github` true where GitHub gave it, or null.
//
// A GitHub id runs `gh pr view <link> --json <fields>`, and gh reads the
// repository from the link. An Azure DevOps id runs `az repos pr show --id
// <number> --organization https://dev.azure.com/<organization> --detect false
// -o json`, so az reads nothing from the directory, and the answer counts only
// where its repository and project are the id's.
//
// null for an id in neither form or past 160 characters, an az that cannot be
// run, a run that rejects (a timeout or a failed start, a tool not installed
// among them), an exit code other than 0 (a tool not signed in among them) or
// output that is no JSON object. The link or its number is one argument, and
// no shell runs but the cmd.exe that starts az's Windows shim, over words held
// to AZ_WORD.
async function hostAnswerOf(deps, id, fields, cwd, timeoutMs) {
    if (typeof id !== 'string' || id.length > PULL_REQUEST_ID_MAX || !PULL_REQUEST_ID_FORM.test(id)) return null;
    const link = pullRequestLinkOfRecordId(id);
    if (link === null) return null;
    const github = GITHUB_PULL_REQUEST_LINK_FORM.exec(link);
    if (github !== null) {
        const answer = await jsonOf(deps, ['gh', 'pr', 'view', link, '--json', fields], cwd, timeoutMs);
        return isObject(answer) ? { github: true, answer } : null;
    }
    const [, org, project, repo, number] = AZURE_PULL_REQUEST_LINK_FORM.exec(link);
    const argv = await azArgvOf(deps, ['repos', 'pr', 'show', '--id', number, '--organization', 'https://dev.azure.com/' + org, '--detect', 'false', '-o', 'json']);
    const answer = await jsonOf(deps, argv, cwd, timeoutMs);
    return isObject(answer) && namesRepository(answer, project, repo) ? { github: false, answer } : null;
}

// The state in an answer of hostAnswerOf: MERGED, CLOSED or OPEN, or null for
// any other value.
function stateOf({ github, answer }) {
    if (!github) return azureStateOf(answer.status);
    const { state } = answer;
    return state === 'MERGED' || state === 'CLOSED' || state === 'OPEN' ? state : null;
}

// The state the host reads for the pull request a record id names, by
// hostAnswerOf's one run: MERGED, CLOSED or OPEN, or null for every other
// outcome. Never throws.
export async function readPullRequestState(deps, id, cwd, timeoutMs) {
    const read = await hostAnswerOf(deps, id, 'state', cwd, timeoutMs);
    return read === null ? null : stateOf(read);
}

// The state, draft mark and source commit the host reads for the pull request
// a record id names, by hostAnswerOf's one run: `{ state: 'OPEN', draft,
// commit }`, the commit 40 lower-case hexadecimal characters, or `{ state }`
// alone where it is MERGED or CLOSED, whatever else the answer holds. null for
// every other outcome, an open pull request whose draft mark or source commit
// is off its form among them. Never throws.
export async function readPullRequestHead(deps, id, cwd, timeoutMs) {
    const read = await hostAnswerOf(deps, id, 'state,isDraft,headRefOid', cwd, timeoutMs);
    if (read === null) return null;
    const state = stateOf(read);
    if (state !== 'OPEN') return state === null ? null : { state };
    const { github, answer } = read;
    const source = answer.lastMergeSourceCommit;
    const commit = github ? answer.headRefOid : isObject(source) ? source.commitId : undefined;
    if (typeof answer.isDraft !== 'boolean' || typeof commit !== 'string' || !/^[0-9a-fA-F]{40}$/.test(commit)) return null;
    return { state, draft: answer.isDraft, commit: commit.toLowerCase() };
}

// A target branch's name, and the most open pull requests one list may hold.
const BRANCH_NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const BRANCH_NAME_MAX = 100;
const PULL_REQUEST_LIST_MAX = 100;

// The open pull requests into `branch` of the repository at `address`, each
// `{ number, draft, commit }` with the commit 40 lower-case hexadecimal
// characters, in the host's order, by one run with `cwd` as the working
// directory under `timeoutMs`: `gh pr list` or `az repos pr list`, with the
// repository, the branch and a limit of one more than PULL_REQUEST_LIST_MAX
// named.
//
// null for an address or a branch off its form, for which nothing runs, for
// every failed run, and for an answer off its form: more rows than the
// maximum, a row whose number, draft mark or source commit is absent or off
// its form, a number in two rows, or an Azure DevOps row of another repository.
// Never throws.
export async function readPullRequestList(deps, address, branch, cwd, timeoutMs) {
    const place = remoteAddressOf(address);
    if (place === null || typeof branch !== 'string' || branch.length > BRANCH_NAME_MAX || !BRANCH_NAME.test(branch)) return null;
    const github = place.host === 'github';
    const limit = String(PULL_REQUEST_LIST_MAX + 1);
    const argv = github
        ? ['gh', 'pr', 'list', '--repo', 'github.com/' + place.owner + '/' + place.repo, '--base', branch, '--state', 'open', '--limit', limit, '--json', 'number,isDraft,headRefOid']
        : await azArgvOf(deps, ['repos', 'pr', 'list', '--organization', 'https://dev.azure.com/' + place.org, '--project', place.project, '--repository', place.repo,
            '--target-branch', 'refs/heads/' + branch, '--status', 'active', '--detect', 'false', '--top', limit, '-o', 'json']);
    const rows = await jsonOf(deps, argv, cwd, timeoutMs);
    if (!Array.isArray(rows) || rows.length > PULL_REQUEST_LIST_MAX) return null;
    const list = [];
    for (const row of rows) {
        if (!isObject(row) || (!github && !namesRepository(row, place.project, place.repo))) return null;
        const source = row.lastMergeSourceCommit;
        const number = github ? row.number : row.pullRequestId;
        const commit = github ? row.headRefOid : isObject(source) ? source.commitId : undefined;
        if (!Number.isInteger(number) || number < 1 || number > 999999999 || list.some((p) => p.number === number)) return null;
        if (typeof row.isDraft !== 'boolean' || typeof commit !== 'string' || !/^[0-9a-fA-F]{40}$/.test(commit)) return null;
        list.push({ number, draft: row.isDraft, commit: commit.toLowerCase() });
    }
    return list;
}
