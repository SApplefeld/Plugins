// The manager's own copy of each listed repository, and the folder a check
// runs in.
//
// `dir` is the record's folder, passed by the caller. Each repository has a
// bare mirror at `mirrors/<repo>.git`, filled from the host alone. A check runs
// in `runs/<runName>`: `work/` is a repository of its own, a shared clone of the
// mirror with the host's branches and no remote, checked out detached at the
// work commit, and `check/` holds the script, read from the author's commit, so
// a file of the work at the same path never stands in for it. A check the
// judge rules on has no script, and its `check/` stays empty. A git command a
// check runs in `work/` that names no other repository writes the clone's own
// config, attributes and refs, never the mirror's. This module returns values
// and never touches the record.
//
// Every git call runs with this module's own folder as its working folder, so
// no git.exe planted in a fetched tree runs in place of git, and every call but
// the `init` that creates the mirror and the `clone` that creates a work folder
// names the repository with --git-dir. Its environment is the manager's less
// every GIT_* variable, with no prompt and a few config pins, under a time
// limit of 120 seconds and with no window. gitEnv below states each pin's
// reason.
//
// No function here throws to its caller on any state of the file system or of
// git. A failure is a returned value, in the form each function states.

import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isScriptPath } from './work.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const GIT_TIMEOUT_MS = 120000;
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;

// The names form the folder paths below, so a name outside its form is never
// joined to a path that is then deleted.
const isRepoName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 40 && NAME_RE.test(x) && x !== 'request';
const isRunName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 60 && NAME_RE.test(x);
const isCommit = (x) => typeof x === 'string' && COMMIT_RE.test(x);

// A path nothing creates, so git finds no hooks to run.
const NO_HOOKS = join(tmpdir(), 'proven-done-no-hooks-' + randomUUID());

// Config pins, passed through GIT_CONFIG_COUNT as the kit's own git library
// in the grimoire plugin passes its own. A fetched commit's
// .gitattributes can route files through the machine's git-lfs filter, so the
// filter is not required and its smudge is skipped, and no lfs download
// reaches a host through the credential manager. No hook and no submodule
// runs. A transfer slower than 1000 bytes a second for 60 seconds aborts
// itself, so it ends with its helper processes before the 120-second kill.
// No automatic gc or maintenance runs inside a call, where a repack of a large
// mirror could pass the limit on every fetch.
const CONFIG_PINS = [
    ['filter.lfs.required', 'false'],
    ['core.hooksPath', NO_HOOKS],
    ['submodule.recurse', 'false'],
    ['http.lowSpeedLimit', '1000'],
    ['http.lowSpeedTime', '60'],
    ['gc.auto', '0'],
    ['maintenance.auto', 'false']
];

// The strip of tools/trunk-gate/run.mjs's childEnv: no GIT_* variable, in any
// letter case, no terminal prompt, and no executable lookup in the working
// folder of anything git starts through a shell. The lfs skip, the credential
// manager's no-prompt switch and the config pins are set after the strip, so
// no variable of the manager's displaces them.
function gitEnv() {
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
        if (/^GIT_/i.test(key) || /^GCM_INTERACTIVE$/i.test(key)) delete env[key];
    }
    env.GIT_TERMINAL_PROMPT = '0';
    env.GIT_LFS_SKIP_SMUDGE = '1';
    env.GCM_INTERACTIVE = 'never';
    env.NoDefaultCurrentDirectoryInExePath = '1';
    env.GIT_CONFIG_COUNT = String(CONFIG_PINS.length);
    CONFIG_PINS.forEach(([key, value], i) => {
        env['GIT_CONFIG_KEY_' + i] = key;
        env['GIT_CONFIG_VALUE_' + i] = value;
    });
    return env;
}

// One git call. `ran` is false where git did not run to an exit of its own: a
// spawn error, or a kill at the time limit. `onStep` runs first, and its error
// is ignored.
function git(onStep, args) {
    if (typeof onStep === 'function') {
        try { onStep(); } catch { /* the caller's step hook decides nothing here */ }
    }
    let res;
    try {
        res = spawnSync('git', args, {
            cwd: HERE,
            env: gitEnv(),
            timeout: GIT_TIMEOUT_MS,
            maxBuffer: MAX_OUTPUT_BYTES,
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true
        });
    } catch {
        return { ran: false, ok: false, stdout: Buffer.alloc(0) };
    }
    const ran = !res.error && !res.signal && typeof res.status === 'number';
    return { ran, ok: ran && res.status === 0, stdout: res.stdout || Buffer.alloc(0) };
}

const mirrorOf = (root, repo) => join(root, 'mirrors', repo + '.git');
const gitDir = (mirror) => '--git-dir=' + mirror;

function removeFolder(folder) {
    try {
        rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
    } catch { /* a folder held open is left, and the caller reads that */ }
    return !existsSync(folder);
}

// Deletes the run folder. Its work folder is a repository of its own, so the
// mirror holds no entry for it. True where the run folder is gone. A given
// `onStep` runs before the delete, and its error is ignored.
function removeRun(runDir, onStep) {
    if (typeof onStep === 'function') {
        try { onStep(); } catch { /* the caller's step hook decides nothing here */ }
    }
    return removeFolder(runDir);
}

// Whether the mirror holds the commit: the probe's own result, whose `ran` is
// false where git gave no answer and `ok` true where the commit is there.
const hasCommit = (onStep, mirror, commit) => git(onStep, [gitDir(mirror), 'cat-file', '-e', commit + '^{commit}']);

// A mirror folder is usable where it holds HEAD and git reads it as a bare
// repository. `ran` is false where git gave no answer.
function mirrorState(onStep, mirror) {
    if (!existsSync(join(mirror, 'HEAD'))) return { ran: true, usable: false };
    const bare = git(onStep, [gitDir(mirror), 'config', '--get', 'core.bare']);
    return { ran: bare.ran, usable: bare.ok && bare.stdout.toString('utf8').trim() === 'true' };
}

// Creates the bare mirror, with line-ending conversion off so a copy holds the
// committed bytes whatever the machine's own config says.
function initMirror(onStep, mirror) {
    try { mkdirSync(dirname(mirror), { recursive: true }); } catch { return false; }
    return git(onStep, ['init', '--bare', '-q', mirror]).ok
        && git(onStep, [gitDir(mirror), 'config', 'core.autocrlf', 'false']).ok;
}

// The one entry of the author's commit at `script`, read with ls-tree:
// `{ answered, oid }`, where `answered` is false unless git ran and exited 0,
// and `oid` is null unless the entry is a plain file. A link or a folder at
// that path is not a script.
function scriptEntry(onStep, mirror, authorCommit, script) {
    const res = git(onStep, [gitDir(mirror), 'ls-tree', '-z', authorCommit, '--', script]);
    if (!res.ok) return { answered: false, oid: null };
    const entries = res.stdout.toString('utf8').split('\0').filter((e) => e !== '');
    const match = entries.length === 1 && /^(100644|100755) blob ([0-9a-f]{40,64})\t(.*)$/.exec(entries[0]);
    return { answered: true, oid: match && match[3] === script ? match[2] : null };
}

// Fetches the remote's branches into the mirror, then makes the run folder:
// the work commit's own repository and the author's script. Returns
// `{ ok: true, workDir, scriptFile }` or `{ ok: false, reason }`. A `script`
// that is the empty string is a check the judge rules on: no author commit is
// looked for, no script is copied, and `scriptFile` is null.
export function prepare(dir, input) {
    const { repo, remote, workCommit, authorCommit, script, runName, onStep } = input || {};
    const judged = script === '';
    if (typeof dir !== 'string' || !isRepoName(repo) || !isRunName(runName) || (!judged && !isScriptPath(script))) {
        return { ok: false, reason: 'copy failed' };
    }
    const root = resolve(dir);
    const mirror = mirrorOf(root, repo);
    const runDir = join(root, 'runs', runName);
    const fail = (reason) => {
        removeRun(runDir, onStep);
        return { ok: false, reason };
    };

    // 1. The mirror, created where absent, and removed and created again once
    // where its folder is not a usable bare repository. It takes the remote's
    // branches, and a branch the remote no longer has is pruned, so a new
    // branch whose name a deleted one's folder held can still be stored.
    if (existsSync(mirror)) {
        const state = mirrorState(onStep, mirror);
        if (!state.ran) return fail('copy failed');
        if (!state.usable && !removeFolder(mirror)) return fail('copy failed');
    }
    if (!existsSync(mirror) && !initMirror(onStep, mirror)) return fail('copy failed');
    if (typeof remote !== 'string' || remote === '') return { ok: false, reason: 'fetch failed' };
    const fetchArgs = [gitDir(mirror), 'fetch', '-q', '--no-tags'];
    const branches = fetchArgs.concat('--prune', '--end-of-options', remote, '+refs/heads/*:refs/heads/*');
    if (!git(onStep, branches).ok) return { ok: false, reason: 'fetch failed' };

    // 2. Each commit, asked for by id once where the branches did not bring it.
    // A commit is absent only where git ran and said so; a call that gave no
    // answer is a failed copy. A judged check has no author commit to find.
    const wanted = [[workCommit, 'commit not on the host']];
    if (!judged) wanted.push([authorCommit, 'author commit not on the host']);
    for (const [commit, reason] of wanted) {
        if (!isCommit(commit)) return { ok: false, reason };
        const first = hasCommit(onStep, mirror, commit);
        if (!first.ran) return fail('copy failed');
        if (first.ok) continue;
        if (!git(onStep, fetchArgs.concat('--end-of-options', remote, commit)).ran) return fail('copy failed');
        const second = hasCommit(onStep, mirror, commit);
        if (!second.ran) return fail('copy failed');
        if (!second.ok) return { ok: false, reason };
    }

    // 3. A fresh run folder, whose work folder is a repository of its own. A
    // shared clone reads the mirror's objects in place and copies none, so it
    // reads any commit the mirror holds, and it has its own config, attributes
    // and refs. The `-c` writes line-ending conversion off into the clone's own
    // config, so the copy holds the committed bytes, and `--origin` fixes the
    // remote's name whatever the machine's config says. The branch fetch comes
    // after the detached checkout, since git refuses to fetch into a branch
    // that is checked out, and gives the folder the host's branches under
    // their own names. The remote is then removed, so a push or fetch a check
    // runs there reaches the mirror by no name.
    if (!removeRun(runDir, onStep)) return fail('copy failed');
    const workDir = join(runDir, 'work');
    const checkDir = join(runDir, 'check');
    try { mkdirSync(checkDir, { recursive: true }); } catch { return fail('copy failed'); }
    const workGit = gitDir(join(workDir, '.git'));
    const copySteps = [
        ['clone', '-q', '--shared', '--origin', 'origin', '--no-checkout', '--no-tags', '-c', 'core.autocrlf=false', mirror, workDir],
        [workGit, '--work-tree=' + workDir, 'checkout', '-q', '--detach', workCommit],
        [workGit, 'fetch', '-q', '--no-tags', mirror, '+refs/heads/*:refs/heads/*'],
        [workGit, 'remote', 'remove', 'origin']
    ];
    for (const args of copySteps) {
        if (!git(onStep, args).ok) return fail('copy failed');
    }

    // 4. The script's bytes from the author's commit, for a check with a script.
    if (judged) return { ok: true, workDir, scriptFile: null };
    const entry = scriptEntry(onStep, mirror, authorCommit, script);
    if (!entry.answered) return fail('copy failed');
    if (!entry.oid) return fail('script not in the author commit');
    const blob = git(onStep, [gitDir(mirror), 'cat-file', 'blob', entry.oid]);
    if (!blob.ok) return fail('copy failed');
    const scriptFile = join(checkDir, script.split('/').pop());
    try { writeFileSync(scriptFile, blob.stdout); } catch { return fail('copy failed'); }
    return { ok: true, workDir, scriptFile };
}

// Deletes `runs/<runName>` and makes no git call. True where the folder is
// gone; a folder a process still holds open is left. An optional `onStep` runs
// before the delete. A `repo` off its form deletes nothing.
export function discard(dir, repo, runName, onStep) {
    if (typeof dir !== 'string' || !isRepoName(repo) || !isRunName(runName)) return false;
    return removeRun(join(resolve(dir), 'runs', runName), onStep);
}

// Deletes each folder in `mirrors/` whose name, less `.git`, is not in
// `names`, and returns the names deleted. A `names` that is not a list deletes
// nothing.
export function dropUnlisted(dir, names) {
    if (typeof dir !== 'string' || !Array.isArray(names)) return [];
    const folder = join(resolve(dir), 'mirrors');
    let entries;
    try {
        entries = readdirSync(folder, { withFileTypes: true });
    } catch {
        return [];
    }
    const dropped = [];
    for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const name = entry.name.endsWith('.git') ? entry.name.slice(0, -'.git'.length) : entry.name;
        if (names.includes(name)) continue;
        if (removeFolder(join(folder, entry.name))) dropped.push(name);
    }
    return dropped;
}
