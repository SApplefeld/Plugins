#!/usr/bin/env node
// stranded-prs: finds an open pull request whose base died, and moves one.
// The coordinator's pass runs `read`, and a worker's start walk runs
// `retarget` at a take-in that names a stranded base.
//
//   node stranded-prs.js read [--remote <name>]
//   node stranded-prs.js retarget --pr <number> [--dropped] [--remote <name>]
//
// Each verb runs in a checkout of the repository. `--remote` names the remote
// read, `origin` where it is left off.
//
// A repository opts in by holding `docs/long-lived-branches.txt` on its
// remote's default branch. The file is read before any host call, so a
// repository without it, or with no entry in it, prints nothing, exits 0 and
// starts neither `gh` nor `az`, whatever its remote. A line of the file is
// trimmed, and a blank line or one opening `#` is skipped. Every other line is
// a branch name matching BRANCH_ALLOWLIST, or such a name followed by `/*`,
// which admits every branch under that name and a slash and never the bare
// name. Any other line is a failed read. The long-lived set is the entries and
// the default branch.
//
// `read` lists the open pull requests. One whose base is neither long-lived
// nor the head of an open pull request is a candidate. Its base is classed
// from the pull requests whose head it is, in every state, taking the one
// closed last. A pull request whose head lives in a fork (GitHub's
// isCrossRepository, Azure DevOps's forkSource) can be a candidate, but its
// head counts in neither list, since it only shares a name with a branch here:
//
//   none, branch on the remote    live, and the candidate prints nothing
//   none, branch not on remote    unknown
//   merged (completed)            landed
//   closed (abandoned)            landed where its head commit is an ancestor
//                                 of the branch it targeted, dropped where it
//                                 is not or the clone lacks the commit, and
//                                 unknown on a shallow clone or where the
//                                 remote does not hold that target
//
// The walk goes on from a landed or dropped base to that base's own target,
// until a live base: a long-lived one, the head of an open pull request, or a
// branch on the remote with no pull request of its own. That base is the
// candidate's target. The walk is unknown where it meets a branch twice or a
// tenth base, and where its target is the candidate's own head, unless the
// candidate's head lives in a fork. A candidate is `dropped` where any base
// on its walk was dropped, `landed` where none was, and `unknown` where the
// walk reached no live base.
//
// It prints one line per candidate, sorted by number, six tab-separated
// fields: the class, the number, the head, the base, the target and the first
// dropped base, `-` standing for a field the class has none of. Each
// `unknown` line has one `stranded-prs:` reason line on stderr naming the
// number. Every branch name a host printed is screened against
// BRANCH_ALLOWLIST, and must not be HEAD in any case, before any command
// carries it. A name that fails prints as `-`, enters no command, and makes
// its candidate `unknown`, save a head whose candidate's base proves live,
// which prints nothing as any such candidate does. A default branch name that
// fails ends the whole run with exit 1 instead.
//
// `retarget` runs the whole read again, so it acts on a fresh reading, and
// takes the line for `--pr`. With no line it prints `clear`. On `landed`, or
// on `dropped` with `--dropped`, it moves the pull request onto the line's
// target and prints `retargeted <target>` once the host reads that base back.
// It prints `dropped` on a dropped line without the flag and `unknown` on an
// unknown line, and changes nothing on either. Its one write is
// `gh pr edit --base` on GitHub, and on Azure DevOps an `az rest --method
// patch` on the pull request with a `targetRefName` body, at the repository
// address `az repos pr show` prints, and only where that address sits under
// `https://dev.azure.com/<org>/` or `https://<org>.visualstudio.com/` for the
// remote's organization. The body goes in a file named `body.json` in a
// folder of its own, removed on every exit path, and az runs in that folder
// and reads it as the one word `@body.json`. It marks no pull request ready
// or draft, closes none, merges none and writes no branch.
//
// Exit 0 for a completed run, whatever it printed. Exit 1 for a failed read
// or write: a git or host call that does not start, exits other than the
// cases above name, runs past 20 seconds, or prints what this script cannot
// read, a list of open pull requests that reaches its limit of 1,000, or a
// list on one head that reaches its limit of 20. Exit 1 prints one
// `stranded-prs: <reason>` line on stderr and nothing on stdout. Exit 2 for a
// usage fault. A host read's output is capped at 1 MiB by landing-protection's
// `read`, so an Azure DevOps list past that size is a failed read.
//
// The host is decided from the remote's address by parseAddress in
// landing-protection.js, after the declaration is read. `gh` and `az` are
// resolved from absolute PATH entries and started as that script starts them,
// and every `az` word passes its AZ_WORD screen but `@body.json`. git runs
// through `gitRun` in plugins/grimoire/hooks/kit-git-lib.js.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { gitRun } = require('../hooks/kit-git-lib.js');
const {
    parseAddress, resolveOnPath, azRunner, read, AZ_WORD, CMD_RUNNABLE_PATH, BRANCH_ALLOWLIST, READ_TIMEOUT_MS
} = require('./landing-protection.js');

const USAGE = 'usage: stranded-prs.js read [--remote <name>] | retarget --pr <number> [--dropped] [--remote <name>]';
const DECLARATION = 'docs/long-lived-branches.txt';
const OPEN_LIMIT = 1000;
const HEAD_LIMIT = 20;
const WALK_LIMIT = 10;
// The token resource of Azure DevOps, as finishing-work's step 7 names it.
const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
// The one az word outside AZ_WORD this script sends, and only after `--body`.
const BODY_WORD = '@body.json';
const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const WINDOWS = process.platform === 'win32';

class Failed extends Error {}
const fail = (reason) => new Failed(reason);
// The name HEAD passes BRANCH_ALLOWLIST, but a fetch of refs/heads/HEAD into
// refs/remotes/<remote>/HEAD writes through that symref and moves the default
// branch's ref, so the screen refuses it. It refuses `head` in any case, since
// on a filesystem that ignores case each spelling is the same loose ref file.
const screened = (name) => typeof name === 'string' && !/^head$/i.test(name) && BRANCH_ALLOWLIST.test(name);
// A table's own value for a host-printed key, so a key such as `constructor`
// reads undefined rather than an inherited member.
const own = (table, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined);

// A git call that ran to its end, whatever its exit code.
function git(dir, args) {
    const res = gitRun(dir, args, { timeoutMs: READ_TIMEOUT_MS });
    if (res === null) throw fail('git ' + args[0] + ' did not run to its end');
    return res;
}

// The stdout of a git call that exited 0.
function gitOk(dir, args) {
    const res = git(dir, args);
    if (res.status !== 0) throw fail('git ' + args[0] + ' exited ' + res.status);
    return res.stdout;
}

function parseJson(text, what) {
    try {
        return JSON.parse(text);
    } catch {
        throw fail(what + ' printed no JSON');
    }
}

function jsonList(text, what) {
    const list = parseJson(text, what);
    if (!Array.isArray(list) || !list.every((e) => e !== null && typeof e === 'object')) throw fail(what + ' printed no list');
    return list;
}

function prNumber(value, what) {
    if (!Number.isSafeInteger(value) || value <= 0) throw fail(what + ' printed a pull request with no number');
    return value;
}

// A branch name from an Azure DevOps ref, or null for a ref outside
// `refs/heads/`, which the screen then refuses.
function headsName(ref) {
    return typeof ref === 'string' && ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : null;
}

// A copy of landing-protection's azRunner that differs in what the az write
// needs: it admits BODY_WORD as the word after `--body`, and az runs in `cwd`,
// the folder holding the body file, so az reads the file by that bare name
// and no path enters the command line.
function azRunnerIn(cwd) {
    const admitted = (words) => words.every((w, i) => AZ_WORD.test(w) || (w === BODY_WORD && words[i - 1] === '--body'));
    if (!WINDOWS) {
        const az = resolveOnPath('az', ['']);
        return az === null ? null : (words) => (admitted(words) ? read(az, words, { cwd }) : null);
    }
    const root = process.env.SystemRoot;
    const cmd = root ? root.replace(/[\\/]+$/, '') + '\\System32\\cmd.exe' : resolveOnPath('cmd', ['.com', '.exe']);
    const az = resolveOnPath('az', ['.com', '.exe', '.cmd']);
    if (cmd === null || /[\s"]/.test(cmd) || az === null || !CMD_RUNNABLE_PATH.test(az)) return null;
    return (words) => {
        if (!admitted(words)) return null;
        const line = ['"' + az + '"'].concat(words.map((w) => (/[ =]/.test(w) ? '"' + w + '"' : w))).join(' ');
        return read(cmd, ['/d', '/s', '/c', '"' + line + '"'], { windowsVerbatimArguments: true, cwd });
    };
}

// The GitHub reads and the one write. Each names the address's repository,
// so gh acts on the repository the remote names whatever it would resolve.
function githubHost(at) {
    const gh = resolveOnPath('gh', WINDOWS ? ['.com', '.exe'] : ['']);
    if (gh === null) throw fail('gh is not on PATH');
    const repo = ['--repo', 'github.com/' + at.owner + '/' + at.repo];
    const run = (words, what) => {
        const out = read(gh, words.concat(repo));
        if (out === null) throw fail(what + ' failed');
        return out;
    };
    const STATES = { OPEN: 'open', MERGED: 'merged', CLOSED: 'closed' };
    return {
        listOpen() {
            const what = 'the GitHub list of open pull requests';
            return jsonList(run(['pr', 'list', '--state', 'open', '--limit', String(OPEN_LIMIT), '--json', 'number,headRefName,baseRefName,isCrossRepository'], what), what)
                .map((p) => ({ number: prNumber(p.number, what), head: p.headRefName, base: p.baseRefName, fork: p.isCrossRepository === true }));
        },
        listByHead(base) {
            const what = 'the GitHub list of pull requests on ' + base;
            return jsonList(run(['pr', 'list', '--head', base, '--state', 'all', '--limit', String(HEAD_LIMIT), '--json', 'number,state,baseRefName,headRefOid,closedAt,isCrossRepository'], what), what)
                .map((p) => ({ state: own(STATES, p.state), target: p.baseRefName, commit: p.headRefOid, closedAt: p.closedAt, fork: p.isCrossRepository === true }));
        },
        write(number, target) {
            run(['pr', 'edit', String(number), '--base', target], 'the GitHub retarget of ' + number);
        },
        base(number) {
            const what = 'the GitHub read of the base of ' + number;
            const view = parseJson(run(['pr', 'view', String(number), '--json', 'baseRefName'], what), what);
            return view !== null && typeof view === 'object' ? view.baseRefName : null;
        }
    };
}

// Whether an address sits under one of the organization's addresses, as
// board-item.js reads it: the same origin, and a path inside that address. The
// address must already be in the form URL prints it, so no `..` segment can
// lead it out of the organization once the host resolves it. The organization
// name is compared without case, as Azure DevOps names it.
function onOrganization(address, roots) {
    let url;
    try {
        url = new URL(address);
    } catch {
        return false;
    }
    if (url.href !== address || url.username || url.password || url.port || url.search || url.hash) return false;
    return roots.some((root) => {
        try {
            return url.origin === new URL(root).origin && url.href.toLowerCase().startsWith(root.toLowerCase() + '/');
        } catch {
            return false;
        }
    });
}

// The Azure DevOps reads and the one write. Every call asks for JSON and
// carries no `--query`.
function azureHost(at) {
    const az = azRunner();
    if (az === null) throw fail('az is not on PATH, or cannot be started from it');
    const organization = 'https://dev.azure.com/' + at.org;
    // An organization not moved to dev.azure.com prints its addresses under its
    // visualstudio.com name.
    const roots = [organization, 'https://' + at.org + '.visualstudio.com'];
    const scope = ['--organization', organization, '--project', at.project, '--repository', at.repo];
    const run = (words, what) => {
        const out = az(words);
        if (out === null) throw fail(what + ' failed');
        return out;
    };
    const STATES = { active: 'open', completed: 'merged', abandoned: 'closed' };
    const show = (number) => {
        const what = 'the Azure DevOps read of ' + number;
        const pr = parseJson(run(['repos', 'pr', 'show', '--id', String(number), '--organization', organization, '-o', 'json'], what), what);
        if (pr === null || typeof pr !== 'object') throw fail(what + ' printed no pull request');
        return pr;
    };
    return {
        listOpen() {
            const what = 'the Azure DevOps list of active pull requests';
            return jsonList(run(['repos', 'pr', 'list'].concat(scope, ['--status', 'active', '--top', String(OPEN_LIMIT), '-o', 'json']), what), what)
                .map((p) => ({
                    number: prNumber(p.pullRequestId, what),
                    head: headsName(p.sourceRefName),
                    base: headsName(p.targetRefName),
                    fork: p.forkSource !== undefined && p.forkSource !== null
                }));
        },
        listByHead(base) {
            const what = 'the Azure DevOps list of pull requests on ' + base;
            return jsonList(run(['repos', 'pr', 'list'].concat(scope, ['--source-branch', base, '--status', 'all', '--top', String(HEAD_LIMIT), '-o', 'json']), what), what)
                .map((p) => ({
                    state: own(STATES, p.status),
                    target: headsName(p.targetRefName),
                    commit: p.lastMergeSourceCommit && typeof p.lastMergeSourceCommit === 'object' ? p.lastMergeSourceCommit.commitId : undefined,
                    closedAt: p.closedDate,
                    fork: p.forkSource !== undefined && p.forkSource !== null
                }));
        },
        write(number, target) {
            const repository = show(number).repository;
            const address = repository !== null && typeof repository === 'object' ? repository.url : null;
            const url = typeof address === 'string' ? address.replace(/\/+$/, '') + '/pullrequests/' + number : '';
            if (!/^https:\/\//.test(url) || !AZ_WORD.test(url)) throw fail('the repository address of ' + number + ' is not one az can carry');
            if (!onOrganization(url, roots)) throw fail('the repository address of ' + number + ' is not under ' + organization);
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stranded-prs-'));
            try {
                fs.writeFileSync(path.join(dir, 'body.json'), JSON.stringify({ targetRefName: 'refs/heads/' + target }));
                const rest = azRunnerIn(dir);
                if (rest === null) throw fail('az cannot be started for the retarget');
                const out = rest([
                    'rest', '--method', 'patch', '--resource', AZURE_DEVOPS_RESOURCE, '--url', url,
                    '--url-parameters', 'api-version=7.1', '--headers', 'Content-Type=application/json', '--body', BODY_WORD
                ]);
                if (out === null) throw fail('the Azure DevOps retarget of ' + number + ' failed');
            } finally {
                fs.rmSync(dir, { recursive: true, force: true });
            }
        },
        base(number) {
            return headsName(show(number).targetRefName);
        }
    };
}

// The refspec that fetches the branch `name` into its remote-tracking ref. A
// short name would take a tag of that name first and leave the ref unmoved.
const fetchSpec = (remote, name) => '+refs/heads/' + name + ':refs/remotes/' + remote + '/' + name;

// The declaration's long-lived set, or null where the repository declares
// none.
function readDeclaration(dir, remote) {
    const symref = gitOk(dir, ['ls-remote', '--symref', remote, 'HEAD']);
    const m = /^ref: refs\/heads\/(\S+)\tHEAD$/m.exec(symref);
    if (!m || !screened(m[1])) throw fail('the remote names no default branch this script reads');
    const def = m[1];
    gitOk(dir, ['fetch', remote, fetchSpec(remote, def)]);
    if (gitOk(dir, ['ls-tree', '--name-only', 'refs/remotes/' + remote + '/' + def, '--', DECLARATION]).trim() === '') return null;
    const exact = new Set([def]);
    const prefixes = [];
    let entries = 0;
    gitOk(dir, ['show', 'refs/remotes/' + remote + '/' + def + ':' + DECLARATION]).split(/\r?\n/).forEach((raw, i) => {
        const line = raw.trim();
        if (line === '' || line.startsWith('#')) return;
        const name = line.endsWith('/*') ? line.slice(0, -2) : line;
        if (!screened(name)) throw fail('line ' + (i + 1) + ' of ' + DECLARATION + ' is not a branch name or a name ending /*');
        if (name === line) exact.add(name);
        else prefixes.push(name + '/');
        entries++;
    });
    if (entries === 0) return null;
    return (name) => exact.has(name) || prefixes.some((p) => name.startsWith(p));
}

// Every candidate's line, sorted by number, or null where the repository
// declares no long-lived branch.
function readAll(dir, remote) {
    const longLived = readDeclaration(dir, remote);
    if (longLived === null) return null;
    const at = parseAddress(gitOk(dir, ['remote', 'get-url', remote]).trim());
    if (at === null) throw fail('the address of the remote ' + remote + ' is not a GitHub or Azure DevOps address this script reads');
    const host = at.host === 'github' ? githubHost(at) : azureHost(at);

    const open = host.listOpen();
    if (open.length >= OPEN_LIMIT) throw fail('the list of open pull requests reached its limit, so it may be cut');
    // A pull request from a fork shares only a branch name with this
    // repository's branches, so its head makes no base live.
    const openHeads = new Set(open.filter((p) => !p.fork).map((p) => p.head));
    const live = (name) => typeof name === 'string' && (longLived(name) || openHeads.has(name));

    const remoteHolds = (name) => gitOk(dir, ['ls-remote', '--heads', remote, name])
        .split(/\r?\n/).some((row) => row.split('\t')[1] === 'refs/heads/' + name);

    // One base's class, read once per run.
    const classes = new Map();
    const classify = (base) => {
        if (!classes.has(base)) classes.set(base, classifyOnce(base));
        return classes.get(base);
    };
    const classifyOnce = (base) => {
        const all = host.listByHead(base);
        if (all.length >= HEAD_LIMIT) throw fail('the list of pull requests on ' + base + ' reached its limit, so it may be cut');
        // Only a pull request headed in this repository speaks for the base.
        const prs = all.filter((p) => !p.fork);
        if (prs.some((p) => p.state === undefined)) throw fail('a pull request on ' + base + ' reads a state this script does not know');
        if (prs.some((p) => p.state === 'open')) return { kind: 'live' };
        if (prs.length === 0) {
            return remoteHolds(base) ? { kind: 'live' } : { kind: 'unknown', reason: 'no pull request has ' + base + ' as its head, and the remote does not hold it' };
        }
        const when = (p) => {
            const t = Date.parse(p.closedAt);
            if (Number.isNaN(t)) throw fail('a closed pull request on ' + base + ' reads no close date');
            return t;
        };
        const last = prs.reduce((a, b) => (when(b) > when(a) ? b : a));
        if (!screened(last.target)) return { kind: 'unknown', reason: 'the target of the pull request on ' + base + ' is outside the branch pattern' };
        if (last.state === 'merged') return { kind: 'landed', next: last.target };
        if (!remoteHolds(last.target)) return { kind: 'unknown', reason: 'the remote does not hold ' + last.target + ', the target of the closed pull request on ' + base };
        gitOk(dir, ['fetch', remote, fetchSpec(remote, last.target)]);
        const shallow = gitOk(dir, ['rev-parse', '--is-shallow-repository']).trim();
        if (shallow === 'true') return { kind: 'unknown', reason: 'the clone is shallow, so whether ' + base + ' landed cannot be read' };
        if (shallow !== 'false') throw fail('git rev-parse printed neither true nor false');
        if (typeof last.commit !== 'string' || !COMMIT.test(last.commit)) throw fail('the closed pull request on ' + base + ' reads no head commit');
        if (git(dir, ['cat-file', '-e', last.commit + '^{commit}']).status !== 0) return { kind: 'dropped', next: last.target };
        const ancestor = git(dir, ['merge-base', '--is-ancestor', last.commit, 'refs/remotes/' + remote + '/' + last.target]).status;
        if (ancestor === 0) return { kind: 'landed', next: last.target };
        if (ancestor === 1) return { kind: 'dropped', next: last.target };
        return { kind: 'unknown', reason: 'git merge-base exited ' + ancestor + ' on the head of the closed pull request on ' + base };
    };

    // The candidate's class, target and first dropped base, or null where its
    // own base proves live.
    const walk = (start) => {
        const seen = new Set();
        let base = start;
        let dropped = null;
        for (;;) {
            if (base !== start && live(base)) return { cls: dropped === null ? 'landed' : 'dropped', target: base, dropped: dropped || '-' };
            if (seen.has(base)) return { cls: 'unknown', reason: 'the walk met ' + base + ' twice' };
            seen.add(base);
            if (seen.size === WALK_LIMIT) return { cls: 'unknown', reason: 'the walk reached a tenth base' };
            const c = classify(base);
            if (c.kind === 'live') return base === start ? null : { cls: dropped === null ? 'landed' : 'dropped', target: base, dropped: dropped || '-' };
            if (c.kind === 'unknown') return { cls: 'unknown', reason: c.reason };
            if (c.kind === 'dropped' && dropped === null) dropped = base;
            base = c.next;
        }
    };

    const lines = [];
    for (const p of open.slice().sort((a, b) => a.number - b.number)) {
        if (live(p.base)) continue;
        const head = screened(p.head) ? p.head : '-';
        const base = screened(p.base) ? p.base : '-';
        // A screened base is walked even under a head that fails the screen,
        // so a pull request on a live base prints nothing whatever its head.
        let r = base === '-' ? { cls: 'unknown', reason: 'its base is outside the branch pattern' } : walk(base);
        if (r === null) continue;
        if (head === '-') r = { cls: 'unknown', reason: 'its head is outside the branch pattern' };
        // A pull request cannot take its own head as its base. A fork's head
        // only shares its name with the branch here, so the rule skips it.
        if (!p.fork && r.cls !== 'unknown' && r.target === head) r = { cls: 'unknown', reason: 'its walk ends at its own head, ' + head };
        lines.push(r.cls === 'unknown'
            ? { number: p.number, cls: 'unknown', fields: ['unknown', p.number, head, base, '-', '-'], reason: r.reason }
            : { number: p.number, cls: r.cls, target: r.target, fields: [r.cls, p.number, head, base, r.target, r.dropped] });
    }
    return { host, lines };
}

function parseArgs(argv) {
    const [verb, ...rest] = argv;
    if (verb !== 'read' && verb !== 'retarget') return null;
    const args = { verb, remote: 'origin', pr: null, dropped: false };
    for (let i = 0; i < rest.length; i++) {
        const w = rest[i];
        if (w === '--remote' && rest[i + 1] !== undefined) args.remote = rest[++i];
        else if (verb === 'retarget' && w === '--pr' && rest[i + 1] !== undefined) args.pr = rest[++i];
        else if (verb === 'retarget' && w === '--dropped') args.dropped = true;
        else return null;
    }
    if (!screened(args.remote)) return null;
    if (verb === 'retarget' && !/^[0-9]+$/.test(args.pr || '')) return null;
    return args;
}

const reasonLine = (l) => 'stranded-prs: pull request ' + l.number + ': ' + l.reason + '\n';

// The run's stdout and stderr, or a Failed thrown for a failed read or write.
function run(args, dir) {
    const result = readAll(dir, args.remote);
    const lines = result === null ? [] : result.lines;
    if (args.verb === 'read') {
        return {
            out: lines.map((l) => l.fields.join('\t') + '\n').join(''),
            err: lines.filter((l) => l.cls === 'unknown').map(reasonLine).join('')
        };
    }
    const line = lines.find((l) => l.number === Number(args.pr));
    if (line === undefined) return { out: 'clear\n', err: '' };
    if (line.cls === 'unknown') return { out: 'unknown\n', err: reasonLine(line) };
    if (line.cls === 'dropped' && !args.dropped) return { out: 'dropped\n', err: '' };
    result.host.write(line.number, line.target);
    if (result.host.base(line.number) !== line.target) throw fail('the host does not read ' + line.target + ' as the base of ' + line.number + ' after the retarget');
    return { out: 'retargeted ' + line.target + '\n', err: '' };
}

if (require.main === module) {
    const args = parseArgs(process.argv.slice(2));
    if (args === null) {
        process.stderr.write('stranded-prs: ' + USAGE + '\n');
        process.exitCode = 2;
    } else {
        let result;
        try {
            result = run(args, process.cwd());
        } catch (e) {
            process.stderr.write('stranded-prs: ' + (e instanceof Failed ? e.message : 'the run failed on an error of its own') + '\n');
            process.exitCode = 1;
        }
        if (result) {
            process.stderr.write(result.err);
            process.stdout.write(result.out);
        }
    }
}
