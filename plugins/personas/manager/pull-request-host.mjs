// The manager's one owner of a pull request's host: the link form of each
// host, the record id of a pull request on either host, and the read of its
// state, `gh` on GitHub and `az` on Azure DevOps.
//
// The session's plugin holds the same forms and read in
// hooks/pull-request-host.ts. The manager is a separate program of plain
// modules and loads no .ts file, so this module holds a copy, and
// test-personas/pull-request-host-unit-test.mjs drives both copies with one
// list of samples and fails where they answer differently.
//
// The read takes its spawn and its host facts in `deps`, so this module starts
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

// The state the host reads for the pull request a record id names, run with
// `cwd` as the working directory under `timeoutMs`: MERGED, CLOSED or OPEN,
// or null for every other outcome.
//
// A GitHub id runs `gh pr view <link> --json state`, and gh reads the
// repository from the link. An Azure DevOps id runs `az repos pr show --id
// <number> --organization https://dev.azure.com/<organization> --detect false
// -o json`, so az reads nothing from the directory, and the answer counts only
// where its repository and project are the id's.
//
// null for an id in neither form or past 160 characters, an az that cannot be
// run, a run that rejects (a timeout or a failed start, a tool not installed
// among them), an exit code other than 0 (a tool not signed in among them),
// output that is no JSON object, or a state outside the three. The link or
// its number is one argument, and no shell runs but the cmd.exe that starts
// az's Windows shim, over words held to AZ_WORD. Never throws.
export async function readPullRequestState(deps, id, cwd, timeoutMs) {
    if (typeof id !== 'string' || id.length > PULL_REQUEST_ID_MAX || !PULL_REQUEST_ID_FORM.test(id)) return null;
    const link = pullRequestLinkOfRecordId(id);
    if (link === null) return null;
    const github = GITHUB_PULL_REQUEST_LINK_FORM.exec(link);
    if (github !== null) {
        const answer = await jsonOf(deps, ['gh', 'pr', 'view', link, '--json', 'state'], cwd, timeoutMs);
        if (!isObject(answer)) return null;
        const { state } = answer;
        return state === 'MERGED' || state === 'CLOSED' || state === 'OPEN' ? state : null;
    }
    const [, org, project, repo, number] = AZURE_PULL_REQUEST_LINK_FORM.exec(link);
    const argv = await azArgvOf(deps, ['repos', 'pr', 'show', '--id', number, '--organization', 'https://dev.azure.com/' + org, '--detect', 'false', '-o', 'json']);
    const answer = await jsonOf(deps, argv, cwd, timeoutMs);
    return isObject(answer) && namesRepository(answer, project, repo) ? azureStateOf(answer.status) : null;
}
