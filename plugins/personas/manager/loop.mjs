// The manager: one long-lived process that works in passes, runs a declared
// check on a clean copy of committed work, and writes the verdict.
//
// Usage: node plugins/personas/manager/loop.mjs [--once] [--dir <folder>] [--interval <seconds>]
//
// `--dir` is the record's folder, by default recordDirOf of the home folder.
// `--interval` is a whole number of seconds from 5 to 3600, by default 20.
// A wrong argument prints the usage on standard error and exits 2, before any
// file is read or written. A heartbeat under 180 seconds old naming another
// live process exits 3. With `--once` the program runs one pass and exits 0;
// without it, it runs a pass, sleeps for the interval and repeats until asked
// to stop.
//
// A file named `stop.json` in the folder asks the program to stop. Only its
// existence is tested, before the guard against another manager, then each
// time a sleep step ends, which is also before each later pass and before each
// heartbeat a sleep writes. Where it exists the program writes no file, says
// so on standard error and exits 0. A running check or judge is never cut
// short, and the program never deletes the file and handles no signal.
//
// A check with no script goes to the judge (judge.mjs): one session of the
// program at judgeProgramOf's fixed path under the home folder, which the
// program hands each pass. A pass handed no judge, or one whose program names
// no file, has none, and the heartbeat's `judge` says so.
//
// A pass starts no check while the machine's free memory is under
// MIN_FREE_BYTES. Memory is read only where a request would otherwise start a
// check, and the heartbeat's problems then say so. A stop asked during a sleep
// takes effect at the end of that sleep step, at most 30 seconds later.
//
// Each pass reads its work from files in the folder and keeps nothing for the
// next pass. Among the manager's modules this one alone imports the record's
// writer. It starts five kinds of process: git (through clean-copy.mjs, for a
// check's copy and for a waited plan's read on the trunk), the check's script
// under node and taskkill.exe at a limit (through run-check.mjs), the judge's
// program (through judge.mjs), and gh or az for one read of a pull request or
// of a branch's open pull requests (through pull-request-host.mjs), az through
// cmd.exe on Windows.
// For a waited goal entry or ask it reads the fleet's roster and that
// persona's store file (through work.mjs). It opens no network connection of
// its own and calls no model: the judge is a child process, started only for a
// waiting request of a check with no script.
//
// `pass` never rejects: every file system call is guarded, and a failure is
// a value the heartbeat carries.

import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { freemem, homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashOf, lastWholeLine, readRecord, recordDirOf } from './record.mjs';
import { appendLine, retireOld } from './record-append.mjs';
import { declarationOf, reposOf, requestsOf, rosterOf, storeFileOf, storeStateOf, subscriptionsCountOf } from './work.mjs';
import { NO_EXAM_REASONS, discard, dropUnlisted, planTextOf, prepare, trunkOf } from './clean-copy.mjs';
import { endTree, runCheck } from './run-check.mjs';
import { JUDGE_MAX_STARTS, judgeProgramOf, judgeStateOf, runJudge } from './judge.mjs';
import { planStatusOf, sweep } from './waits.mjs';
import { readPullRequestHead, readPullRequestList, readPullRequestState } from './pull-request-host.mjs';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const DAY_MS = 24 * 60 * MINUTE_MS;
const UNREADABLE_GRACE_MS = 60 * SECOND_MS;
const FETCH_GRACE_MS = 60 * MINUTE_MS;
const OUTPUT_MOVE_MS = 14 * DAY_MS;
const OUTPUT_DELETE_MS = 44 * DAY_MS;
const RUN_FOLDER_MS = DAY_MS;
const REQUEST_EXPIRE_MS = 7 * DAY_MS;
const CHECK_IDLE_MS = 30 * DAY_MS;
const CHECK_DELETE_MS = 395 * DAY_MS;
const MAX_PROBLEMS = 10;
const HEARTBEAT_FRESH_MS = 180 * SECOND_MS;
const SLEEP_BEAT_MS = 30 * SECOND_MS;
const DEFAULT_INTERVAL_SECONDS = 20;
// The bound of one host read, gh or az, on its time, the bound on its output,
// for one pull request and for the list of a branch's open ones, and the grace
// after its exit for a process it started that holds the pipe.
const HOST_READ_TIMEOUT_MS = 30 * SECOND_MS;
const HOST_READ_OUTPUT_BYTES = 64 * 1024;
const HOST_LIST_OUTPUT_BYTES = 2 * 1024 * 1024;
const HOST_READ_CLOSE_GRACE_MS = 2 * SECOND_MS;
const MIB = 1024 * 1024;
// The free memory in bytes under which a pass starts no check, so a check does
// not fail for want of memory beside another heavy process on the machine.
export const MIN_FREE_BYTES = 2048 * MIB;
// What this manager can read, as the heartbeat's `can` names it. The word
// `pull-request-outcomes` says that a pull request's wait may name the
// outcomes that end it, `subscriptions` that it serves the files of
// `subscriptions/`, `inconclusive` that a judged check may end with that
// outcome, and `exam` that a declaration may hold `examPlan` or
// `examStatements`.
const CAPABILITIES = ['pull-request-outcomes', 'subscriptions', 'inconclusive', 'exam'];
const NO_JUDGE = 'no judge program on this machine';
const NO_RULING = 'no ruling in ' + JUDGE_MAX_STARTS + ' starts';
const USAGE = 'usage: node plugins/personas/manager/loop.mjs [--once] [--dir <folder>] [--interval <seconds>]';

// The name forms of work.mjs. A name read from running.json is checked here
// before it is joined to a path; a request's name is checked by requestsOf.
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;
const isCheckId = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 40 && NAME_RE.test(x);
const isRepoName = (x) => isCheckId(x) && x !== 'request';
const isRequestName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 60 && NAME_RE.test(x);
const isCommit = (x) => typeof x === 'string' && COMMIT_RE.test(x);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// The wait id form of work.mjs, by which the heartbeat counts wait files.
const WAIT_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const isWaitName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 120 && WAIT_RE.test(x);
const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');

// The instant as a record `ts`, and its UTC day. A clock that gives no valid
// time reads as this process's own clock.
function instantOf(now) {
    let date;
    try { date = now(); } catch { date = null; }
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) date = new Date();
    return date;
}
const dayOf = (date) => date.toISOString().slice(0, 10);

// The file's JSON value, `{ absent: true }`, or `{ error }`.
function readJson(file) {
    let text;
    try {
        text = readFileSync(file, 'utf8');
    } catch (e) {
        return e && e.code === 'ENOENT' ? { absent: true } : { error: codeOf(e) };
    }
    try {
        return { value: JSON.parse(text) };
    } catch {
        return { error: 'not JSON' };
    }
}

// Writes the value to a temporary file in `dir` and renames it over `name`, so
// a reader never reads half a file. True where the rename was made.
function writeWhole(dir, name, value) {
    const temp = join(dir, name + '.' + process.pid + '.' + randomUUID() + '.tmp');
    try {
        mkdirSync(dir, { recursive: true });
        writeFileSync(temp, JSON.stringify(value) + '\n');
        renameSync(temp, join(dir, name));
        return true;
    } catch {
        try { unlinkSync(temp); } catch { /* the temporary file was never made */ }
        return false;
    }
}

// Deletes one file. True where it is gone.
function removeFile(file) {
    try {
        unlinkSync(file);
        return true;
    } catch (e) {
        return !!e && e.code === 'ENOENT';
    }
}

// The modified time of a path in milliseconds, or null.
function modifiedOf(file) {
    try {
        return statSync(file).mtimeMs;
    } catch {
        return null;
    }
}

// True where the path does not exist. A path that cannot be read is not gone.
function isGone(file) {
    try {
        statSync(file);
        return false;
    } catch (e) {
        return !!e && e.code === 'ENOENT';
    }
}

// The entries of a folder, `[]` where it is absent, or `null` on another fault.
function entriesOf(folder) {
    try {
        return readdirSync(folder, { withFileTypes: true });
    } catch (e) {
        return e && e.code === 'ENOENT' ? [] : null;
    }
}

const requestFile = (dir, name) => join(dir, 'requests', name + '.json');
const answeredFile = (dir, name) => join(dir, 'answered', name + '.json');

// Adds a text to the problems where the list does not hold it yet, since one
// pass can try the same request's delete in more than one step.
function noteOnce(problems, text) {
    if (!problems.includes(text)) problems.push(text);
}

// Deletes a request file whose modified time is still `modified`, the time of
// the request the pass took. 'gone' where the file is gone, 'other' where its
// time differs, which makes it a request written again under the same name,
// and 'stays' where the delete failed. A stat that fails for a reason other
// than a missing file counts as a failed delete.
function removeSame(dir, name, modified) {
    const file = requestFile(dir, name);
    let now;
    try {
        now = statSync(file).mtimeMs;
    } catch (e) {
        return e && e.code === 'ENOENT' ? 'gone' : 'stays';
    }
    if (now !== modified) return 'other';
    return removeFile(file) ? 'gone' : 'stays';
}

// Deletes a request whose line is written, given the modified time of the
// request the pass took. A file written again under the same name since then
// is left for its own run. Where the file stays, the pass writes
// `answered/<name>.json` with that time, so a later pass writes no second line
// for it, and returns the text for `problems`, which also names a note it could
// not write. Without a modified time the file is deleted by its name and no
// note is written. Null where nothing stays.
function removeAnswered(dir, name, modified) {
    if (typeof modified !== 'number') {
        return removeFile(requestFile(dir, name)) ? null : 'request ' + name + ' could not be deleted, and answered/' + name + '.json not written';
    }
    if (removeSame(dir, name, modified) !== 'stays') return null;
    const noted = writeWhole(join(dir, 'answered'), name + '.json', { v: 1, modified });
    return 'request ' + name + ' could not be deleted' + (noted ? '' : ', and answered/' + name + '.json not written');
}

// The rule for a request an `answered/` note may name. Where the note's
// modified time equals the request's, its line is written: the delete is tried
// again, the note goes once the request is gone or written again, and the
// result is the text for `problems` where the request stays, or ''. A note that
// exists and cannot be read leaves its request for a later pass, and the
// result is its text. Where no note matches, a note is deleted and the result
// is null, and the request goes on as usual.
function answeredRule(dir, request) {
    const note = answeredFile(dir, request.name);
    let text;
    try {
        text = readFileSync(note, 'utf8');
    } catch (e) {
        return e && e.code === 'ENOENT' ? null : 'answered/' + request.name + '.json unreadable';
    }
    let value;
    try { value = JSON.parse(text); } catch { value = null; }
    if (!isObject(value) || value.modified !== request.modified) {
        removeFile(note);
        return null;
    }
    if (removeSame(dir, request.name, request.modified) === 'stays') return 'request ' + request.name + ' could not be deleted';
    removeFile(note);
    return '';
}

// The count of request files in `requests/`, by the name form requestsOf
// accepts, whatever each file holds. No file is opened.
function waitingOf(dir) {
    const entries = entriesOf(join(dir, 'requests')) || [];
    return entries.filter((e) => e.isFile() && e.name.endsWith('.json') && isRequestName(e.name.slice(0, -'.json'.length))).length;
}

// The count of wait files in `waits/`, by the name form waitsOf accepts,
// whatever each file holds. No file is opened.
function waitsCountOf(dir) {
    const entries = entriesOf(join(dir, 'waits')) || [];
    return entries.filter((e) => e.isFile() && e.name.endsWith('.json') && isWaitName(e.name.slice(0, -'.json'.length))).length;
}

// The seven fields of a verdict line. With a known repository and check, the
// id is `<repository>/<check>`; otherwise it is `request/<request name>`, and
// `check` and `commit` carry the request's values where each has its form.
// A line written from what runJudge returned or from a lost judge's marker, and
// the `inconclusive` line of a commit whose starts gave no ruling, carry the
// method `judge`. A line the loop writes before it calls runJudge, `broken` or
// the `inconclusive` of an exam that cannot be read, carries `script`.
function knownFields(repo, check, commit, outcome, detail, method = 'script') {
    return { type: 'check', id: repo + '/' + check, outcome, method, commit: isCommit(commit) ? commit : '', check, detail };
}
function requestFields(name, check, commit, outcome, detail) {
    return {
        type: 'check',
        id: 'request/' + name,
        outcome,
        method: 'script',
        commit: isCommit(commit) ? commit : '',
        check: isCheckId(check) ? check : '',
        detail
    };
}

// The record's lines with every line a fault names left out, in file order,
// or null where the two reads below disagree. readRecord gives the lines in
// file order and names a fault by file and text line, so each file is read
// again to tie each whole line to its text line, by the rule readRecord parses
// with.
function soundLinesOf(dir) {
    const found = readRecord(dir);
    const faulted = new Set(found.faults.map((f) => f.file + ':' + f.lineNumber));
    const sound = [];
    let k = 0;
    for (const file of found.files) {
        let text;
        try {
            text = readFileSync(join(dir, file), 'utf8');
        } catch {
            return null;
        }
        const rows = text.split('\n');
        for (let i = 0; i < rows.length; i++) {
            if (/^\s*$/.test(rows[i])) continue;
            let value;
            try { value = JSON.parse(rows[i]); } catch { continue; }
            if (!isObject(value)) continue;
            const line = found.lines[k++];
            if (!line || line.hash !== value.hash) return null;
            if (!faulted.has(file + ':' + (i + 1))) sound.push(line);
        }
    }
    return k === found.lines.length ? sound : null;
}

// The pairs of `<id> <commit>` that hold a `pass` line among the sound lines.
// Where the record's two reads disagree, `sound` is null and no pass counts.
function passesOf(sound) {
    return new Set((sound || []).filter((l) => l.type === 'check' && l.outcome === 'pass').map((l) => l.id + ' ' + l.commit));
}

// True where `program` names a file.
function isFileAt(program) {
    if (typeof program !== 'string' || program === '') return false;
    try {
        return statSync(program).isFile();
    } catch {
        return false;
    }
}

// The heartbeat's writer for one pass. `beat(state)` writes the heartbeat with
// the pass's current values and returns the object written. `swept` holds the
// problems of the last sweep that finished, which follow the pass's own.
// `judge` is the pass's judge value, and `can` is CAPABILITIES.
function heartbeatOf(dir, now) {
    const hb = { state: 'starting', running: '', record: 'ok', judge: false, problems: [], swept: [] };
    hb.beat = (state) => {
        if (state) hb.state = state;
        const value = {
            v: 1,
            ts: instantOf(now).toISOString(),
            pid: process.pid,
            state: hb.state,
            running: hb.running,
            record: hb.record,
            judge: hb.judge,
            can: CAPABILITIES,
            waiting: waitingOf(dir),
            waits: waitsCountOf(dir),
            subscriptions: subscriptionsCountOf(dir),
            problems: hb.problems.concat(hb.swept).slice(0, MAX_PROBLEMS)
        };
        writeWhole(dir, 'heartbeat.json', value);
        return value;
    };
    return hb;
}

// Act 2 of the daily step for one folder: `move` takes each file older than
// `moveMs` into `old/`, or `deleteMs` deletes each file older than it.
function ageFiles(folder, at, act, ms, problems, label) {
    const entries = entriesOf(folder);
    if (entries === null) {
        problems.push(label + ': the folder could not be read');
        return;
    }
    for (const entry of entries) {
        if (!entry.isFile()) continue;
        const file = join(folder, entry.name);
        const modified = modifiedOf(file);
        if (modified === null || at - modified <= ms) continue;
        try {
            if (act === 'move') {
                mkdirSync(join(folder, 'old'), { recursive: true });
                renameSync(file, join(folder, 'old', entry.name));
            } else {
                unlinkSync(file);
            }
        } catch (e) {
            problems.push(label + ': ' + entry.name + ' ' + codeOf(e));
        }
    }
}

// The daily step's six acts. None stops the others; each failure adds one
// text to `problems`. `marker` is the request name running.json holds, or ''.
// It returns the reason appendLine last refused in act 5, or null.
function daily(dir, now, repos, marker, problems) {
    // 1. Record files past their months move out.
    const retired = retireOld(dir, instantOf(now));
    if (retired.error) problems.push('retire failed: ' + retired.error);

    // 2. Output files: out to output/old after 14 days, deleted after 44.
    const output = join(dir, 'output');
    ageFiles(output, instantOf(now).getTime(), 'move', OUTPUT_MOVE_MS, problems, 'output');
    ageFiles(join(output, 'old'), instantOf(now).getTime(), 'delete', OUTPUT_DELETE_MS, problems, 'output/old');

    // 3. Mirrors of names off repos.json. Skipped where reposOf returned
    // `whole` as true, so a damaged repos.json deletes no mirror. A mirror
    // folder off the list that dropUnlisted did not delete is named once.
    if (!repos.whole) {
        const listed = Object.keys(repos.repos);
        const unlisted = (entriesOf(join(dir, 'mirrors')) || [])
            .filter((e) => e.isDirectory())
            .map((e) => (e.name.endsWith('.git') ? e.name.slice(0, -'.git'.length) : e.name))
            .filter((name) => !listed.includes(name));
        const dropped = dropUnlisted(dir, listed);
        const left = unlisted.filter((name) => !dropped.includes(name));
        if (left.length > 0) problems.push('mirrors: ' + left.join(', ') + ' could not be deleted');
    }

    // 4. Run folders a day old that the marker does not name.
    const runs = join(dir, 'runs');
    const runEntries = entriesOf(runs);
    if (runEntries === null) problems.push('runs: the folder could not be read');
    for (const entry of runEntries || []) {
        if (!entry.isDirectory() || entry.name === marker) continue;
        const folder = join(runs, entry.name);
        const modified = modifiedOf(folder);
        if (modified === null || instantOf(now).getTime() - modified <= RUN_FOLDER_MS) continue;
        try {
            rmSync(folder, { recursive: true, force: true, maxRetries: 3 });
        } catch (e) {
            problems.push('runs: ' + entry.name + ' ' + codeOf(e));
        }
    }

    // 5. Requests 7 days old that the marker does not name expire. A request
    // an `answered/` note names gets no line. A request that cannot be deleted
    // is named once, and the act goes on. Then each `answered/` note whose
    // request file is gone is deleted.
    let refused = null;
    for (const request of requestsOf(dir)) {
        if (request.name === marker || instantOf(now).getTime() - request.modified <= REQUEST_EXPIRE_MS) continue;
        const answered = answeredRule(dir, request);
        if (answered !== null) {
            if (answered) noteOnce(problems, answered);
            continue;
        }
        const res = appendLine(dir, requestFields(request.name, request.check, request.commit, 'broken', 'request expired'), instantOf(now));
        if (!res.ok) {
            problems.push('request expired not written: ' + res.reason);
            refused = res.reason;
            break;
        }
        const left = removeAnswered(dir, request.name, request.modified);
        if (left) noteOnce(problems, left);
    }
    for (const entry of entriesOf(join(dir, 'answered')) || []) {
        const name = entry.name.endsWith('.json') ? entry.name.slice(0, -'.json'.length) : '';
        if (!entry.isFile() || !isRequestName(name) || !isGone(requestFile(dir, name))) continue;
        if (!removeFile(join(dir, 'answered', entry.name))) problems.push('answered: ' + entry.name + ' could not be deleted');
    }

    // 6. Declarations no line of the last 30 days names move to checks/old
    // after 30 days, and are deleted there after 395.
    const checks = join(dir, 'checks');
    const at = instantOf(now).getTime();
    const named = new Set();
    for (const line of readRecord(dir).lines) {
        const ts = Date.parse(line.ts);
        if (!Number.isNaN(ts) && at - ts <= CHECK_IDLE_MS) named.add(line.check);
    }
    const checkEntries = entriesOf(checks);
    if (checkEntries === null) problems.push('checks: the folder could not be read');
    for (const entry of checkEntries || []) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const check = entry.name.slice(0, -'.json'.length);
        if (!isCheckId(check) || named.has(check)) continue;
        const modified = modifiedOf(join(checks, entry.name));
        if (modified === null || at - modified <= CHECK_IDLE_MS) continue;
        try {
            mkdirSync(join(checks, 'old'), { recursive: true });
            renameSync(join(checks, entry.name), join(checks, 'old', entry.name));
        } catch (e) {
            problems.push('checks: ' + entry.name + ' ' + codeOf(e));
        }
    }
    ageFiles(join(checks, 'old'), at, 'delete', CHECK_DELETE_MS, problems, 'checks/old');
    return refused;
}

// One pass. Resolves the heartbeat object it last wrote, and never rejects.
export async function pass(dir, now, options) {
    const hb = heartbeatOf(dir, now);
    try {
        return await passSteps(dir, now, options, hb);
    } catch (e) {
        hb.running = '';
        hb.problems.push('pass stopped: ' + (e && e.message ? e.message : String(e)));
        return hb.beat('idle');
    }
}

async function passSteps(dir, now, options, hb) {
    const remoteOf = options && typeof options.remoteOf === 'function' ? options.remoteOf : (name, address) => address;
    const freeMemory = options && typeof options.freeMemory === 'function' ? options.freeMemory : freemem;
    // The judge the caller hands, `{ program, leadArgs }`, tested once a pass.
    // A pass handed none, or one whose program names no file, has no judge.
    const judge = options && isObject(options.judge) ? options.judge : null;
    hb.judge = judge !== null && isFileAt(judge.program);

    // A sweep ends the waits that have ended. A pass handed no reader takes a
    // failed read for each read of that kind, and starts no gh and no git for
    // it. A plan reader is handed a step hook that writes the heartbeat before
    // each of its git calls. The problems of the sweep that finished last are
    // the heartbeat's.
    const readPlan = options && typeof options.readPlan === 'function' ? options.readPlan : null;
    const sweepOptions = {
        append: (fields) => appendLine(dir, fields, instantOf(now)),
        readPullRequest: options && typeof options.readPullRequest === 'function' ? options.readPullRequest : async () => null,
        readPullRequestHead: options && typeof options.readPullRequestHead === 'function' ? options.readPullRequestHead : async () => null,
        readPullRequestList: options && typeof options.readPullRequestList === 'function' ? options.readPullRequestList : async () => null,
        readPlan: readPlan ? (repo, stem) => readPlan(repo, stem, () => hb.beat()) : async () => ({ outcome: null, reason: 'fetch failed' }),
        readStore: options && typeof options.readStore === 'function' ? options.readStore : async () => ({ problem: 'store unreadable' })
    };
    // A sweep beside a running check or judge passes `plans` false: the plan
    // reader's git calls block the event loop that holds the check's time
    // limit, so only the sweep between checks reads a plan.
    const sweepOnce = (plans) => sweep(dir, now, { ...sweepOptions, plans }).then((res) => {
        hb.swept = res.problems;
    });

    // Deletes a request by removeAnswered's rule. A file that stays is named
    // in the heartbeat's problems, and the pass goes on.
    const removeRequest = (name, modified) => {
        const left = removeAnswered(dir, name, modified);
        if (left) noteOnce(hb.problems, left);
    };

    // The record's sound lines as step 5 reads them, kept from one request to
    // the next. The lines step 5 writes before its one check are `broken` or
    // `inconclusive` with the method `script`, which changes no pass and no
    // count of starts, or the `inconclusive` line of judgeStanding, which
    // drops this read.
    let sound;
    const soundOnce = () => {
        if (sound === undefined) sound = soundLinesOf(dir);
        return sound;
    };

    // Where a judged check stands for one commit, by the record's sound
    // `lines`. 'ruled' where a ruling stands, and 'open' where none does and
    // the judge may start again. Where JUDGE_MAX_STARTS starts gave no ruling,
    // it writes the one `inconclusive` line that ends them, and the answer is
    // 'ruled', or 'refused' where the record refused the line. 'unread' where
    // the record's two reads disagree: the starts cannot be counted, so no line
    // is written and the heartbeat's problems say so. On 'refused' and 'unread'
    // the caller leaves the request for a later pass, which counts again.
    const judgeStanding = (lines, repo, check, commit) => {
        if (lines === null) {
            noteOnce(hb.problems, 'record reads disagree');
            return 'unread';
        }
        const state = judgeStateOf(lines, repo + '/' + check, commit);
        if (state.ruling !== null) return 'ruled';
        if (state.starts < JUDGE_MAX_STARTS) return 'open';
        const res = appendLine(dir, knownFields(repo, check, commit, 'inconclusive', NO_RULING, 'judge'), instantOf(now));
        if (!res.ok) {
            hb.record = res.reason;
            return 'refused';
        }
        sound = undefined;
        return 'ruled';
    };

    // 1. Heartbeat.
    hb.beat('starting');

    // 2. The record's health. A check whose verdict could not be written never
    // runs, and no file of a damaged record moves.
    const last = lastWholeLine(dir);
    if (last.error) hb.record = 'unreadable';
    else if (last.line && hashOf(last.line) !== last.line.hash) hb.record = 'damaged';
    if (hb.record !== 'ok') return hb.beat('idle');

    const repos = reposOf(dir);
    hb.problems.push(...repos.problems);

    const markerRead = readJson(join(dir, 'running.json'));
    const marker = isObject(markerRead.value) ? markerRead.value : null;
    const markerName = marker && isRequestName(marker.request) ? marker.request : '';

    // 3. The daily step, once each UTC day.
    const today = dayOf(instantOf(now));
    const day = readJson(join(dir, 'daily.json'));
    if (!isObject(day.value) || day.value.day !== today) {
        const refused = daily(dir, now, repos, markerName, hb.problems);
        if (refused) hb.record = refused;
        if (!writeWhole(dir, 'daily.json', { v: 1, day: today })) hb.problems.push('daily.json not written');
        hb.beat();
    }

    // 4. A check the last process lost. Its process is never ended here, since
    // an id read from a file may by then belong to another program.
    if (!markerRead.absent) {
        if (markerName === '') {
            hb.problems.push('running.json unreadable');
            removeFile(join(dir, 'running.json'));
        } else {
            const child = Number.isInteger(marker.pid) && marker.pid > 0 ? 'child ' + marker.pid : 'child not started';
            const detail = 'manager stopped during the check, ' + child;
            // A lost judge's line carries the method `judge`, so it counts as
            // one of its check and commit's starts. A marker with no `method`
            // is a script's.
            const method = marker.method === 'judge' ? 'judge' : 'script';
            // A judge whose line the record refused left its ruling in the
            // marker, and that ruling is the line written, so the same commit
            // is not judged a second time.
            const ruled = method === 'judge' && ['pass', 'fail', 'inconclusive', 'broken'].includes(marker.outcome) && typeof marker.detail === 'string';
            const fields = isRepoName(marker.repo) && isCheckId(marker.check)
                ? knownFields(marker.repo, marker.check, marker.commit, ruled ? marker.outcome : 'broken', ruled ? marker.detail : detail, method)
                : requestFields(markerName, marker.check, marker.commit, 'broken', detail);
            const res = appendLine(dir, fields, instantOf(now));
            if (!res.ok) {
                hb.record = res.reason;
                return hb.beat('idle');
            }
            // The marker goes first, so a stop during the clean-up leaves none
            // for a check whose line is written. A judge's broken line may be
            // its commit's last start, and the request stays until the line
            // that ends those starts is written. No earlier read tells which
            // start this one is, so a request kept where the record's two reads
            // disagree may start the judge again, inside the limit of
            // JUDGE_MAX_STARTS. The request is deleted only
            // where its time is still the marker's `modified`; a marker without
            // it takes the file's time now. The clean-up writes the heartbeat
            // before each of its steps.
            removeFile(join(dir, 'running.json'));
            const standing = fields.method === 'judge' && fields.outcome === 'broken'
                ? judgeStanding(soundLinesOf(dir), marker.repo, marker.check, marker.commit) : 'ruled';
            if (standing === 'ruled' || standing === 'open') {
                const modified = typeof marker.modified === 'number' ? marker.modified : modifiedOf(requestFile(dir, markerName));
                removeRequest(markerName, modified);
            }
            discard(dir, marker.repo, markerName, () => hb.beat());
            if (standing === 'refused') return hb.beat('idle');
        }
    }

    // The waits that have ended, before any request runs.
    await sweepOnce(true);

    // 5 and 6. The requests, oldest first, until one check has run. A line
    // written deletes its request, and a line refused stops the pass. A
    // request an `answered/` note names takes no path and gets no line.
    const written = (fields, request) => {
        const res = appendLine(dir, fields, instantOf(now));
        if (!res.ok) {
            hb.record = res.reason;
            return false;
        }
        removeRequest(request.name, request.modified);
        return true;
    };
    const fetchFailed = new Set();
    let passes = null;
    for (const request of requestsOf(dir)) {
        const age = instantOf(now).getTime() - request.modified;
        const asked = (outcome, detail) => written(requestFields(request.name, request.check, request.commit, outcome, detail), request);
        const broken = (detail) => asked('broken', detail);

        const answered = answeredRule(dir, request);
        if (answered !== null) {
            if (answered) noteOnce(hb.problems, answered);
            continue;
        }

        if (request.problem) {
            if (age < UNREADABLE_GRACE_MS) continue;
            if (!broken(request.problem)) break;
            continue;
        }
        const { declaration, problem } = declarationOf(dir, request.check);
        if (problem) {
            if (!broken(problem)) break;
            continue;
        }
        if (!Object.hasOwn(repos.repos, declaration.repo)) {
            // An exam on a repository no person has listed says nothing of
            // the work, so its line is `inconclusive`, and the heartbeat names
            // the repository to list. An absent repos.json lists none. A
            // repos.json that will not read, which reposOf marks `whole`, or
            // one that holds the name with an address reposOf refused, is a
            // fault a person mends, so its line is `broken`, as for any other
            // check.
            const exam = !repos.whole && !repos.names.includes(declaration.repo)
                && (Object.hasOwn(declaration, 'examPlan') || Object.hasOwn(declaration, 'examStatements'));
            if (exam) noteOnce(hb.problems, 'repository not listed: ' + declaration.repo);
            if (!asked(exam ? 'inconclusive' : 'broken', 'repository not listed')) break;
            continue;
        }

        const { repo, check } = declaration;
        const known = (outcome, detail) => written(knownFields(repo, check, request.commit, outcome, detail), request);
        // A check with no script goes to the judge. A ruling is final for its
        // check and commit, so the request of a commit that holds one goes with
        // no line. A commit whose judge has started JUDGE_MAX_STARTS times
        // with no ruling is not judged again: judgeStanding writes its
        // `inconclusive` line, and the request goes. Neither needs a judge
        // program. A line this pass writes before it calls runJudge, or for a
        // judge that runJudge reports with no process, carries the method
        // `script`, so it is not counted as a start.
        const judged = declaration.script === '';
        if (judged) {
            const standing = judgeStanding(soundOnce(), repo, check, request.commit);
            if (standing === 'refused') break;
            if (standing === 'unread') continue;
            if (standing === 'ruled') {
                removeRequest(request.name, request.modified);
                continue;
            }
            if (!hb.judge) {
                if (!known('broken', NO_JUDGE)) break;
                continue;
            }
        } else {
            if (passes === null) passes = passesOf(soundOnce());
            if (passes.has(repo + '/' + check + ' ' + request.commit)) {
                removeRequest(request.name, request.modified);
                continue;
            }
        }

        const fetchLost = () => (age < FETCH_GRACE_MS ? 'left' : known('broken', 'fetch failed') ? 'next' : 'stop');
        if (fetchFailed.has(repo)) {
            if (fetchLost() === 'stop') break;
            continue;
        }

        // Under the memory floor no check starts and step 5 ends here, so this
        // request and every later one stay for a later pass.
        const free = freeMemory();
        if (free < MIN_FREE_BYTES) {
            hb.problems.push('low memory: ' + Math.floor(free / MIB) + ' MB free, no check started');
            break;
        }

        // The check runs: the marker and the heartbeat first, so a manager
        // that stops from here on leaves the marker step 4 reads. `modified`
        // is the time of the request taken, which step 4's delete checks.
        // `method` is `judge` for a check with no script, so a judge lost from
        // here on counts as a start, whether or not its session had started.
        const markerValue = {
            v: 1, request: request.name, check, repo, commit: request.commit, method: judged ? 'judge' : 'script',
            modified: request.modified, started: instantOf(now).toISOString()
        };
        // A judge starts only where its marker stands, so its start is counted
        // even where the record later refuses its line. Where the marker is not
        // written, the request stays and step 5 ends for this pass.
        if (!writeWhole(dir, 'running.json', markerValue)) {
            hb.problems.push('running.json not written');
            if (judged) break;
        }
        hb.running = request.name;
        hb.beat('preparing');
        let remote;
        try { remote = remoteOf(repo, repos.repos[repo]); } catch { remote = undefined; }
        const prep = prepare(dir, {
            repo,
            remote,
            workCommit: request.commit,
            authorCommit: declaration.commit,
            script: declaration.script,
            examPlan: declaration.examPlan,
            runName: request.name,
            onStep: () => hb.beat('preparing')
        });
        if (!prep.ok) {
            removeFile(join(dir, 'running.json'));
            hb.running = '';
            if (prep.reason === 'fetch failed') {
                fetchFailed.add(repo);
                if (fetchLost() === 'stop') break;
                continue;
            }
            if (!known(NO_EXAM_REASONS.includes(prep.reason) ? 'inconclusive' : 'broken', prep.reason)) break;
            continue;
        }

        try { mkdirSync(join(dir, 'output'), { recursive: true }); } catch { /* runCheck keeps the outcome without its file */ }
        // While the check or the judge runs, each slice starts a sweep where
        // none is in flight. The sweep in flight is awaited before the verdict
        // line, so two appends never meet at the record's lock.
        let sliced = false;
        let inFlight = null;
        const outputFile = join(dir, 'output', request.name + '.txt');
        const onSlice = (pid) => {
            if (!sliced) {
                sliced = true;
                if (!writeWhole(dir, 'running.json', { ...markerValue, pid })) hb.problems.push('running.json not written');
            }
            hb.beat(judged ? 'judging' : 'checking');
            if (inFlight === null) inFlight = sweepOnce(false).then(() => { inFlight = null; });
        };
        const result = judged
            ? await runJudge({
                program: judge.program,
                leadArgs: judge.leadArgs,
                workDir: prep.workDir,
                repo,
                commit: request.commit,
                statement: declaration.statement,
                planText: prep.planText,
                examStatements: declaration.examStatements,
                limitSeconds: declaration.limitSeconds,
                outputFile,
                onSlice
            })
            : await runCheck({
                scriptFile: prep.scriptFile,
                workDir: prep.workDir,
                commit: request.commit,
                limitSeconds: declaration.limitSeconds,
                outputFile,
                onSlice
            });
        if (inFlight !== null) await inFlight;
        // The marker goes before the clean-up, so a stop during the clean-up
        // never leaves one for a check that answered. A judge that started, or
        // may have started, has a process id, and only its line carries the
        // method `judge`. A judge with no process id started no session, so
        // its line carries the method `script` and is not counted as a
        // start, as a line written before runJudge is not. A started judge
        // whose line the record refused keeps its marker, rewritten to hold
        // the ruling's outcome and detail: step 4 of a later pass writes that
        // ruling with the method `judge`, or ends that pass while the record
        // still refuses, before any judge starts again. Where the rewrite
        // fails, the marker as it stood still counts the start. The clean-up
        // writes the heartbeat before each of its steps.
        const startedJudge = judged && result.pid !== null;
        // A judge with no process drops its marker before the line is written,
        // so a stop between the two never leaves step 4 a marker to count.
        if (judged && !startedJudge) removeFile(join(dir, 'running.json'));
        const fields = knownFields(repo, check, request.commit, result.outcome, result.detail, startedJudge ? 'judge' : 'script');
        const res = appendLine(dir, fields, instantOf(now));
        if (res.ok || !startedJudge) removeFile(join(dir, 'running.json'));
        else if (!writeWhole(dir, 'running.json', { ...markerValue, outcome: result.outcome, detail: result.detail })) hb.problems.push('running.json not written');
        if (res.ok) {
            // Where the starts read before the judge ran make this broken line
            // the commit's last start, they are counted again from a read that
            // holds it. An earlier start's request goes with its line.
            const lastStart = startedJudge && result.outcome === 'broken'
                && judgeStateOf(soundOnce(), repo + '/' + check, request.commit).starts + 1 >= JUDGE_MAX_STARTS;
            const standing = lastStart ? judgeStanding(soundLinesOf(dir), repo, check, request.commit) : 'ruled';
            if (standing === 'ruled' || standing === 'open') removeRequest(request.name, request.modified);
        } else {
            hb.record = res.reason;
        }
        discard(dir, repo, request.name, () => hb.beat());
        hb.running = '';
        break;
    }

    // 7. Heartbeat.
    hb.running = '';
    return hb.beat('idle');
}

// The program's arguments, or null where one is wrong.
function argsOf(argv) {
    const out = { once: false, dir: null, interval: DEFAULT_INTERVAL_SECONDS };
    const seen = new Set();
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (seen.has(arg)) return null;
        seen.add(arg);
        if (arg === '--once') {
            out.once = true;
        } else if (arg === '--dir') {
            const value = argv[++i];
            if (typeof value !== 'string' || value === '' || value.startsWith('--')) return null;
            out.dir = value;
        } else if (arg === '--interval') {
            const value = argv[++i];
            if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
            const seconds = Number(value);
            if (seconds < 5 || seconds > 3600) return null;
            out.interval = seconds;
        } else {
            return null;
        }
    }
    return out;
}

// True where a process with the id runs. A process this one may not signal
// still runs.
function isAlive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    } catch (e) {
        return !!e && e.code === 'EPERM';
    }
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// The manager's environment less every GIT_* variable and the model key, in
// any letter case, with no terminal prompt for git, and with no executable
// lookup in the working folder for the programs a host read itself starts.
// The manager's own lookup of a bare `gh`, `az` or `cmd` still searches the
// working folder, since that variable does not reach it. The same strip as
// run-check.mjs's childEnv.
function hostReadEnv() {
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
        if (/^GIT_/i.test(key) || /^ANTHROPIC_API_KEY$/i.test(key)) delete env[key];
    }
    env.GIT_TERMINAL_PROMPT = '0';
    env.NoDefaultCurrentDirectoryInExePath = '1';
    return env;
}

// One host read's process: `argv` started in `init.cwd` with no shell, no
// standard input and no window. A read still running at `init.timeoutMs` is
// ended by endTree in run-check.mjs. On Windows where SystemRoot is set, that
// is taskkill /T over the started process and every process under it, so az's
// Python under cmd.exe ends with cmd.exe. Off Windows the started process
// leads its own process group, and endTree kills that group. A process that
// outlives a read which ended on its own is not ended. It resolves
// `{ exitCode, stdout }`, with `stdout` null where the output passed
// `init.outputBytes`, HOST_READ_OUTPUT_BYTES where the caller gives none, and
// `{ exitCode: null, stdout: null }` where the start failed, a program that is
// not installed among them. Never rejects.
export function runHostRead(argv, init) {
    const outputBytes = init.outputBytes ?? HOST_READ_OUTPUT_BYTES;
    return new Promise((resolvePromise) => {
        let child;
        try {
            child = spawn(argv[0], argv.slice(1), {
                cwd: init.cwd,
                env: hostReadEnv(),
                stdio: ['ignore', 'pipe', 'ignore'],
                windowsHide: true,
                shell: false,
                detached: process.platform !== 'win32'
            });
        } catch {
            resolvePromise({ exitCode: null, stdout: null });
            return;
        }
        const chunks = [];
        let size = 0;
        let graceTimer = null;
        let done = false;
        const limitTimer = setTimeout(() => endTree(child), init.timeoutMs);
        const finish = (result) => {
            if (done) return;
            done = true;
            clearTimeout(limitTimer);
            clearTimeout(graceTimer);
            // The pipe is closed here, so a process the read left holding it
            // keeps no handle of this one open.
            try { child.stdout.destroy(); } catch { /* already closed */ }
            resolvePromise(result);
        };
        const resultOf = (code) => ({
            exitCode: code,
            stdout: size > outputBytes ? null : Buffer.concat(chunks).toString('utf8')
        });
        child.stdout.on('data', (chunk) => {
            size += chunk.length;
            if (size <= outputBytes) chunks.push(chunk);
        });
        child.on('error', () => finish({ exitCode: null, stdout: null }));
        // A process the read started, such as az's Python under cmd.exe, can
        // hold the output open after the started one exits, so the read ends a
        // short grace after the exit on what was printed by then.
        child.on('exit', (code) => {
            if (!done) graceTimer = setTimeout(() => finish(resultOf(code)), HOST_READ_CLOSE_GRACE_MS);
        });
        child.on('close', (code) => finish(resultOf(code)));
    });
}

// The host's readers for the sweep, by the functions of pull-request-host.mjs,
// in `dir` under HOST_READ_TIMEOUT_MS. Two take one pull request's record id
// of either form: `readPullRequest` reads its state and `readPullRequestHead`
// its state, draft mark and source commit. `readPullRequestList` takes a
// repository's address and a branch and reads the open pull requests into it,
// under HOST_LIST_OUTPUT_BYTES. That module builds the link or the words of
// the call from those alone. Its spawn is runHostRead, and its host facts are
// this process's own: the platform, SystemRoot and PATH, a file test, and a
// bare name for a program to resolve, which the spawn looks up as it looks up
// gh. Each resolves what that module's function gives, null for an id of
// neither form and for a tool that is not installed among them.
function hostReadersOf(dir) {
    const deps = {
        run: runHostRead,
        windows: async () => process.platform === 'win32',
        systemRoot: async () => (typeof process.env.SystemRoot === 'string' && process.env.SystemRoot !== '' ? process.env.SystemRoot : undefined),
        pathValue: async () => process.env.PATH || process.env.Path || '',
        isFile: async (file) => isFileAt(file),
        resolve: async (name) => name
    };
    const listDeps = { ...deps, run: (argv, init) => runHostRead(argv, { ...init, outputBytes: HOST_LIST_OUTPUT_BYTES }) };
    return {
        readPullRequest: (id) => readPullRequestState(deps, id, dir, HOST_READ_TIMEOUT_MS),
        readPullRequestHead: (id) => readPullRequestHead(deps, id, dir, HOST_READ_TIMEOUT_MS),
        readPullRequestList: (address, branch) => readPullRequestList(listDeps, address, branch, dir, HOST_READ_TIMEOUT_MS)
    };
}

// The trunk's reader of one plan's state, for the sweep. A repos.json that
// will not read as a whole names no repository yet, and a later read may name
// it, so it is `fetch failed`. A repository a whole repos.json does not list
// is `not listed`. Otherwise the default branch's tip is fetched into the
// mirror and the plan document read there: a document on neither of its two
// paths is `open`, since a plan in a draft pull request is not on the trunk
// yet, and a read git gave no answer to is `fetch failed`. Each git call is
// preceded by `onStep`.
function planReaderOf(dir) {
    return async (repo, stem, onStep) => {
        const repos = reposOf(dir);
        if (repos.whole) return { outcome: null, reason: 'fetch failed' };
        if (!Object.hasOwn(repos.repos, repo)) return { outcome: null, reason: 'not listed' };
        const trunk = trunkOf(dir, repo, repos.repos[repo], onStep);
        if (!trunk.ok) return { outcome: null, reason: 'fetch failed' };
        const text = planTextOf(dir, repo, trunk.commit, stem, onStep);
        if (text === false) return { outcome: null, reason: 'fetch failed' };
        return { outcome: text === null ? 'open' : planStatusOf(text), commit: trunk.commit };
    };
}

// The store's reader of one persona's goal entries and asks, for the sweep:
// the roster's path from repos.json, the persona's store from the roster, and
// the statuses from the store, or the first problem met. A store that will not
// read is `store unreadable`.
function storeReaderOf(dir) {
    return async (persona) => {
        const roster = rosterOf(dir);
        if (roster.problem) return { problem: roster.problem };
        const store = storeFileOf(roster.roster, persona);
        if (store.problem) return { problem: store.problem };
        const state = storeStateOf(store.file, persona);
        return state === null ? { problem: 'store unreadable' } : state;
    };
}

async function main(argv) {
    const args = argsOf(argv);
    if (args === null) {
        process.stderr.write(USAGE + '\n');
        process.exitCode = 2;
        return;
    }
    const dir = resolve(args.dir !== null ? args.dir : recordDirOf(homedir()));
    const stopAsked = () => {
        if (!existsSync(join(dir, 'stop.json'))) return false;
        process.stderr.write('manager: stop file found, ending\n');
        process.exitCode = 0;
        return true;
    };
    if (stopAsked()) return;

    const beat = readJson(join(dir, 'heartbeat.json'));
    if (isObject(beat.value) && typeof beat.value.ts === 'string' && Number.isInteger(beat.value.pid)) {
        const age = Date.now() - Date.parse(beat.value.ts);
        const pid = beat.value.pid;
        if (age < HEARTBEAT_FRESH_MS && pid > 0 && pid !== process.pid && isAlive(pid)) {
            process.stderr.write('manager: another manager is running, pid ' + pid + '\n');
            process.exitCode = 3;
            return;
        }
    }

    const now = () => new Date();
    const options = {
        remoteOf: (name, address) => address,
        ...hostReadersOf(dir),
        readPlan: planReaderOf(dir),
        readStore: storeReaderOf(dir),
        judge: { program: judgeProgramOf(homedir(), process.platform), leadArgs: [] }
    };
    for (;;) {
        const last = await pass(dir, now, options);
        if (args.once) {
            process.exitCode = 0;
            return;
        }
        // A sleep longer than 30 seconds writes the heartbeat every 30 seconds.
        // The stop file is tested as each step ends, before the heartbeat it
        // writes or the next pass.
        let left = args.interval * SECOND_MS;
        while (left > 0) {
            const step = Math.min(SLEEP_BEAT_MS, left);
            await delay(step);
            if (stopAsked()) return;
            left -= step;
            if (left > 0) writeWhole(dir, 'heartbeat.json', { ...last, ts: new Date().toISOString(), state: 'idle' });
        }
    }
}

const self = fileURLToPath(import.meta.url);
const started = process.argv[1] ? resolve(process.argv[1]) : '';
const isMain = process.platform === 'win32' ? self.toLowerCase() === started.toLowerCase() : self === started;
if (isMain) await main(process.argv.slice(2));
