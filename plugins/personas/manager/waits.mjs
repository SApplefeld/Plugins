// Ends the waits that have ended: a wait file a session's plugin wrote in
// `waits/` is deleted once the record holds the outcome of the thing it waits
// on, or the wait's own `timed-out` line.
//
// `dir` is the record's folder, passed by the caller. This module writes no
// record line itself: the caller hands it `append`, which writes one line,
// `readPullRequest`, which reads one pull request's state from the host,
// `readPullRequestHead`, which reads its state, draft mark and source commit,
// `readPlan`, which reads a plan document's Status on the trunk, and
// `readStore`, which reads one persona's goal entries and asks from its own
// store. It deletes wait files, and one file nothing reads, and writes two
// files, which each write replaces whole: `pulls.json` and `reads.json`, the
// time each waited pull request, and each waited plan, goal entry and ask, was
// last read.
//
// Each sweep also serves the subscriptions, by subscriptions.mjs,
// which states the files it reads, writes and deletes. A sweep makes one host
// read, of a waited pull request or of one subscribed branch's list.
//
// sweep's promise never rejects: every file system call is guarded, and a
// failure is a text in the returned `problems`.

import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readRecord } from './record.mjs';
import { checkPass, closeSubscriptions, dueBranchOf, openSubscriptions, readBranch } from './subscriptions.mjs';
import { requestNameOf, waitsOf } from './work.mjs';

const SECOND_MS = 1000;
const UNREADABLE_GRACE_MS = 60 * SECOND_MS;
const HOST_READ_EVERY_MS = 300 * SECOND_MS;
const STATES = { MERGED: 'merged', CLOSED: 'closed' };
const COMMIT_RE = /^[0-9a-f]{40}$/;
// How long after a read a plan, a goal entry or an ask is read again.
const THING_READ_EVERY_MS = { 'plan': 900 * SECOND_MS, 'goal-entry': 60 * SECOND_MS, 'ask': 60 * SECOND_MS };
// The store problems no wait mends, which end each wait at once, and the ones
// a later read may not meet.
const STORE_LASTING = ['no roster', 'roster path unreadable', 'not in the roster'];
const STORE_PASSING = ['roster unreadable', 'store unreadable'];
const ASK_WITHDRAWN = ['withdrawn', 'stood', 'superseded', 'expired'];

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// The instant `now` gives. A clock that gives no valid time reads as this
// process's own clock.
export function instantOf(now) {
    let date;
    try { date = now(); } catch { date = null; }
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) date = new Date();
    return date;
}

// Deletes one file. True where it is gone.
export function removeFile(file) {
    try {
        unlinkSync(file);
        return true;
    } catch (e) {
        return !!e && e.code === 'ENOENT';
    }
}

// Writes the text to a temporary file in `dir` and renames it over `name`, so
// a reader never reads half a file. True where the rename was made. The same
// rule as loop.mjs's writeWhole.
export function writeText(dir, name, text) {
    const temp = join(dir, name + '.' + process.pid + '.' + randomUUID() + '.tmp');
    try {
        writeFileSync(temp, text);
        renameSync(temp, join(dir, name));
        return true;
    } catch {
        try { unlinkSync(temp); } catch { /* the temporary file was never made */ }
        return false;
    }
}

// Writes the value whole, as one line of JSON.
export const writeWhole = (dir, name, value) => writeText(dir, name, JSON.stringify(value) + '\n');

// The lines of the two newest record files, with every line a fault names
// left out. The session's plugin judges a wait by the two newest files alone,
// so a line in an older file ends no wait here either: a pull request's older
// merged line falls through to the host read, which writes a line the session
// reads. Where one of the two newest files will not read, the other's lines
// still count, so a line the host read wrote there ends the wait the session's
// tick writes again, and the host is not read again. readRecord gives the
// lines in file order and names a fault by file and text line, so every live
// file, the older ones included, is read again to tie each whole line to its
// text line, by the rule readRecord parses with. Where the two reads
// disagree, no line counts. The same rule as loop.mjs's passesOf.
function countedLines(dir) {
    const found = readRecord(dir);
    // readRecord names a file it could not read by a fault at line 0, and
    // leaves it out of `files`.
    const unread = found.faults.filter((f) => f.lineNumber === 0 && f.file !== '').map((f) => f.file);
    const newest = [...new Set([...found.files, ...unread])].sort().slice(-2);
    const faulted = new Set(found.faults.map((f) => f.file + ':' + f.lineNumber));
    const counted = [];
    let k = 0;
    for (const file of found.files) {
        let text;
        try {
            text = readFileSync(join(dir, file), 'utf8');
        } catch {
            return [];
        }
        const rows = text.split('\n');
        for (let i = 0; i < rows.length; i++) {
            if (/^\s*$/.test(rows[i])) continue;
            let value;
            try { value = JSON.parse(rows[i]); } catch { continue; }
            if (!isObject(value)) continue;
            const line = found.lines[k++];
            if (!line || line.hash !== value.hash) return [];
            if (newest.includes(file) && !faulted.has(file + ':' + (i + 1))) counted.push(line);
        }
    }
    return k === found.lines.length ? counted : [];
}

// The times `pulls.json`, `reads.json` or `branch-reads.json` holds, by key,
// in milliseconds. An absent or unreadable file, and an entry that is not a
// time, read as no time.
export function readTimesOf(dir, name) {
    let value;
    try {
        value = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch {
        return new Map();
    }
    const times = new Map();
    if (!isObject(value) || value.v !== 1 || !isObject(value.read)) return times;
    for (const [id, ts] of Object.entries(value.read)) {
        const ms = typeof ts === 'string' ? Date.parse(ts) : NaN;
        if (!Number.isNaN(ms)) times.set(id, { ts, ms });
    }
    return times;
}

// True where the record holds the outcome that ends this wait. A pull
// request's wait ends by the rule endingFor in hooks/proven-record.ts applies:
// a wait ended here on a line the session does not count is written again by
// the session's next tick, without end.
function hasEnded(wait, lines) {
    if (wait.type === 'check') {
        const request = 'request/' + requestNameOf(wait.id.split('/')[1], wait.commit);
        return lines.some((l) => l.type === 'check' && l.seq > wait.after
            && ((l.id === wait.id && l.commit === wait.commit) || l.id === request));
    }
    if (wait.type === 'pull-request') {
        return lines.some((l) => l.type === 'pull-request' && l.id === wait.id
            && (l.outcome === 'merged'
                || ((l.outcome === 'closed' || wait.outcomes.includes(l.outcome)) && Date.parse(l.ts) >= wait.at.getTime())));
    }
    // A plan, a goal entry or an ask: any line of its type and id whose
    // outcome ends the thing.
    return lines.some((l) => l.type === wait.type && l.id === wait.id && l.ends === true);
}

// A plan document's state from its text: the first `Status:` line among the
// lines above the first line that opens with `## `. `landed` where its value,
// trimmed, is `complete` without regard to case, `abandoned` where it opens
// with `abandoned` without regard to case, and `open` in every other case, a
// text with no such line among them.
export function planStatusOf(text) {
    if (typeof text !== 'string') return 'open';
    for (const row of text.split(/\r?\n/)) {
        if (row.startsWith('## ')) return 'open';
        const match = /^Status:\s*(.*)$/.exec(row);
        if (!match) continue;
        const value = match[1].trim().toLowerCase();
        if (value === 'complete') return 'landed';
        return value.startsWith('abandoned') ? 'abandoned' : 'open';
    }
    return 'open';
}

// Ends the waits that have ended and resolves `{ ended, timedOut, problems }`.
// `options.append(fields)` writes one record line and returns what the
// record's appendLine returns; `options.readPullRequest(id)` resolves
// `MERGED`, `CLOSED`, `OPEN` or null for a pull request's whole record id, of
// either host's form; `options.readPullRequestHead(id)` resolves
// `{ state: 'OPEN', draft, commit }`, `{ state }` for `MERGED` or `CLOSED`,
// or null;
// `options.readPullRequestList(address, branch)` resolves the open pull requests
// into one branch, a list of `{ number, draft, commit }`, or null;
// `options.readPlan(repo, stem)` resolves `{ outcome, commit }`, with the
// outcome `landed`, `abandoned` or `open`, or `{ outcome: null, reason }`;
// and `options.readStore(persona)` resolves `{ goals, asks }` as work.mjs's
// storeStateOf gives them, or `{ problem }`. With `options.plans` false the
// sweep makes no plan read and stamps no plan in `reads.json`, so a plan stays
// due for the next sweep: the caller's plan reader may block the event loop,
// which a sweep beside a running check must not do.
export async function sweep(dir, now, options) {
    const out = { ended: [], timedOut: [], problems: [] };
    try {
        const served = openSubscriptions(dir, now, options || {}, out);
        // The mailboxes are written again after every append, so a step that
        // stops the sweep does not stop that.
        try {
            await sweepSteps(dir, now, options || {}, out, served);
        } finally {
            closeSubscriptions(served);
        }
    } catch (e) {
        out.problems.push('sweep stopped: ' + (e && e.message ? e.message : String(e)));
    }
    return out;
}

async function sweepSteps(dir, now, options, out, served) {
    const append = (fields) => {
        let res;
        try { res = options.append(fields); } catch { res = null; }
        if (isObject(res) && res.ok === true) return null;
        return isObject(res) && typeof res.reason === 'string' ? res.reason : 'append failed';
    };
    const fileOf = (wait) => join(dir, 'waits', wait.name + '.json');
    // Deletes the wait's file and adds its id to `list`, or names the file in
    // `problems` where it stays. True where the file is gone.
    const end = (wait, list) => {
        if (!removeFile(fileOf(wait))) {
            out.problems.push('wait ' + wait.name + ' could not be deleted');
            return false;
        }
        if (list) list.push(wait.wait);
        return true;
    };

    // Nothing reads a `pull-commits.json`, so one found in the folder goes.
    if (!removeFile(join(dir, 'pull-commits.json'))) out.problems.push('pull-commits.json could not be deleted');

    // 1. The waits, oldest first. With none left, `reads.json` keeps no time,
    // and the sweep goes on only where a subscription is served.
    const waits = waitsOf(dir);
    if (waits.length === 0) {
        writeReads(dir, '', readTimesOf(dir, 'reads.json'), new Set(), new Set(), out);
        if (served.subs.length === 0) return;
    }

    // 2. The two newest record files, with every line a fault names left out.
    const lines = countedLines(dir);
    checkPass(served, lines);

    // 3. Each wait in turn. A wait still in the folder afterward is kept for
    // the reads of steps 4 and 5.
    const left = [];
    for (const wait of waits) {
        const at = instantOf(now).getTime();
        if (wait.problem) {
            // The session's write is not one step, so a file modified within
            // 60 seconds of `now()`, before or after it, is left. A time more
            // than 60 seconds ahead is past the grace, so it cannot keep a file.
            const age = at - wait.modified;
            if (Math.abs(age) < UNREADABLE_GRACE_MS) continue;
            if (!removeFile(fileOf(wait))) out.problems.push('wait ' + wait.name + ' could not be deleted');
            else out.problems.push('wait unreadable: ' + wait.name);
            continue;
        }
        if (lines.some((l) => l.type === 'wait' && l.id === wait.wait && l.outcome === 'timed-out')) {
            end(wait, null);
            continue;
        }
        if (hasEnded(wait, lines)) {
            end(wait, out.ended);
            continue;
        }
        // The limit runs from `at` or from the file's write, whichever is
        // earlier, so an `at` later than the write cannot hold a file past it.
        if (Math.min(wait.at.getTime(), wait.modified) + wait.limitSeconds * SECOND_MS <= at) {
            const refused = append({
                type: 'wait',
                id: wait.wait,
                outcome: 'timed-out',
                method: 'clock',
                commit: '',
                check: '',
                detail: 'waited on ' + wait.type + ' ' + wait.id
            });
            if (refused !== null) {
                // A line refused stops the sweep, and no read is made.
                out.problems.push(refused);
                return;
            }
            end(wait, out.timedOut);
            continue;
        }
        left.push(wait);
    }

    // 4. One host read, of a pull request or of a subscribed branch. A line
    // refused for a waited pull request stops the sweep before the reads of
    // step 5. One refused for a subscription does not: it stops that
    // subscription alone, whose pull request is taken again at a later read, and
    // step 5 meets a refusal of its own.
    const steps = { dir, now, options, out, append, end, served };
    if (await readPullRequests(steps, left, lines)) return;

    // 5. The plans, goal entries and asks.
    if (waits.length > 0) await readThings(steps, left);
}

// Step 4: the due pull request id with no time first, then the one read
// longest ago, is read from the host, with its draft mark and source commit
// where a wait on it names `ready`. True where the record refused its line.
// Where a subscribed branch is due and was read longer ago, its list is read
// instead and the pull request waits for a later sweep.
//
// An open pull request that is not a draft draws a `ready` line where a wait
// names `ready` and `lines` holds none at or after the start of the oldest
// such wait. Step 3 already ends every wait such a line satisfies, so `lines`
// never holds one here for a wait in `left`. A wait the line ends leaves by
// hasEnded at the next sweep.
async function readPullRequests(steps, left, lines) {
    const { dir, now, options, out, append, end, served } = steps;
    const pulls = left.filter((w) => w.type === 'pull-request');
    const ids = [...new Set(pulls.map((w) => w.id))];
    const at = instantOf(now);
    const branch = dueBranchOf(served, at.getTime(), HOST_READ_EVERY_MS);
    if (ids.length === 0 && branch === null) return false;
    const times = readTimesOf(dir, 'pulls.json');
    const lastRead = (id) => (times.has(id) ? times.get(id).ms : -Infinity);
    const due = ids
        .filter((id) => at.getTime() - lastRead(id) >= HOST_READ_EVERY_MS)
        .sort((a, b) => (lastRead(a) === lastRead(b) ? 0 : lastRead(a) < lastRead(b) ? -1 : 1));
    if (branch !== null && (due.length === 0 || branch.read < lastRead(due[0]))) {
        await readBranch(served, branch, lines, append);
        return false;
    }
    if (due.length === 0) return false;
    const id = due[0];

    const waiting = pulls.filter((w) => w.id === id);
    let head = null;
    let state;
    try {
        if (waiting.some((w) => w.outcomes.length > 0)) {
            head = await options.readPullRequestHead(id);
            state = isObject(head) ? head.state : null;
        } else {
            state = await options.readPullRequest(id);
        }
    } catch {
        state = null;
    }
    let named = pulls;
    let stopped = false;
    if (Object.hasOwn(STATES, state)) {
        const refused = append({ type: 'pull-request', id, outcome: STATES[state], method: 'host', commit: '', check: '', detail: '' });
        if (refused !== null) {
            out.problems.push(refused);
            stopped = true;
        } else {
            for (const wait of pulls) {
                if (wait.id === id) end(wait, out.ended);
            }
            named = pulls.filter((w) => w.id !== id);
        }
    } else if (state === 'OPEN') {
        if (head !== null && head.draft === false) {
            const oldest = Math.min(...waiting.filter((w) => w.outcomes.includes('ready')).map((w) => w.at.getTime()));
            if (!lines.some((l) => l.type === 'pull-request' && l.id === id && l.outcome === 'ready' && Date.parse(l.ts) >= oldest)) {
                const refused = append({ type: 'pull-request', id, outcome: 'ready', method: 'host', commit: head.commit, check: '', detail: '' });
                if (refused !== null) {
                    out.problems.push(refused);
                    stopped = true;
                }
            }
        }
    } else {
        out.problems.push('pull request read failed: ' + id);
    }

    // pulls.json names only the ids a wait file still names.
    const read = {};
    for (const wait of named) {
        if (wait.id === id) read[id] = instantOf(now).toISOString();
        else if (times.has(wait.id)) read[wait.id] = times.get(wait.id).ts;
    }
    if (!writeWhole(dir, 'pulls.json', { v: 1, read })) out.problems.push('pulls.json not written');
    return stopped;
}

// Writes `reads.json` whole, holding a time for each key in `named`: `stamp`
// for a key in `read`, and the time `times` held for any other. It is written
// only where a reader was called or where `times` holds a key `named` lacks,
// so a thing no wait file names keeps no time that would delay a new wait on it.
function writeReads(dir, stamp, times, read, named, out) {
    if (read.size === 0 && [...times.keys()].every((key) => named.has(key))) return;
    const value = {};
    for (const key of named) {
        if (read.has(key)) value[key] = stamp;
        else if (times.has(key)) value[key] = times.get(key).ts;
    }
    if (!writeWhole(dir, 'reads.json', { v: 1, read: value })) out.problems.push('reads.json not written');
}

// Step 5: the stores of the due goal entries and asks, one read for each
// persona, then one plan read unless `options.plans` is false. A line the
// record refuses ends the step, and `reads.json` is written last in every
// case where a reader was called or it holds a thing no wait file names.
async function readThings(steps, left) {
    const { dir, now, options, out, append, end } = steps;
    const things = left.filter((w) => Object.hasOwn(THING_READ_EVERY_MS, w.type));
    const keyOf = (w) => w.type + ' ' + w.id;
    const times = readTimesOf(dir, 'reads.json');
    const at = instantOf(now).getTime();
    const lastRead = (key) => (times.has(key) ? times.get(key).ms : -Infinity);
    const isDue = (w) => at - lastRead(keyOf(w)) >= THING_READ_EVERY_MS[w.type];
    const read = new Set();
    const gone = new Set();

    // A line of the thing's type and id ends it, and every wait on it.
    const ended = (type, id, outcome, method, commit, detail) => {
        const refused = append({ type, id, outcome, method, commit, check: '', detail });
        if (refused !== null) {
            out.problems.push(refused);
            return false;
        }
        for (const w of things) {
            if (w.type === type && w.id === id && end(w, out.ended)) gone.add(w.name);
        }
        return true;
    };
    // A wait the manager can never read ends with its own timed-out line, so
    // the same wait written again ends by step 3 with no read.
    const cannotRead = (waits, problem) => {
        for (const w of waits) {
            const detail = ('cannot read ' + w.type + ' ' + w.id + ': ' + problem).slice(0, 200);
            const refused = append({ type: 'wait', id: w.wait, outcome: 'timed-out', method: 'clock', commit: '', check: '', detail });
            if (refused !== null) {
                out.problems.push(refused);
                return false;
            }
            if (end(w, out.timedOut)) gone.add(w.name);
        }
        return true;
    };
    const finish = () => writeReads(dir, instantOf(now).toISOString(), times, read,
        new Set(things.filter((w) => !gone.has(w.name)).map(keyOf)), out);

    // 5.1 The stores, one read for each persona, whose name a store reads
    // without regard to case.
    const personas = new Map();
    for (const w of things) {
        if (w.type === 'plan' || !isDue(w)) continue;
        const persona = w.id.split('/')[0];
        const group = persona.toLowerCase();
        if (!personas.has(group)) personas.set(group, { persona, waits: [] });
        personas.get(group).waits.push(w);
    }
    for (const { persona, waits } of personas.values()) {
        let state;
        try {
            state = await options.readStore(persona);
        } catch {
            state = null;
        }
        for (const w of waits) read.add(keyOf(w));
        const problem = isObject(state) && typeof state.problem === 'string' ? state.problem : null;
        if (STORE_LASTING.includes(problem)) {
            if (!cannotRead(waits, problem)) return finish();
            continue;
        }
        if (!isObject(state) || !isObject(state.goals) || !isObject(state.asks)) {
            out.problems.push((STORE_PASSING.includes(problem) ? problem : 'store unreadable') + ': ' + persona);
            continue;
        }
        for (const key of new Set(waits.map(keyOf))) {
            const same = waits.filter((w) => keyOf(w) === key);
            const { type, id } = same[0];
            const part = id.split('/')[1];
            let ok = true;
            if (type === 'goal-entry') {
                const entry = Object.hasOwn(state.goals, part) ? state.goals[part] : null;
                if (!isObject(entry)) ok = cannotRead(same, 'no such entry');
                else if (entry.top !== true) ok = cannotRead(same, 'not directly under the root');
                else if (entry.status === 'complete' || entry.status === 'abandoned') ok = ended(type, id, entry.status, 'store', '', '');
            } else {
                const status = Object.hasOwn(state.asks, part) ? state.asks[part] : null;
                if (typeof status !== 'string') ok = cannotRead(same, 'no such ask');
                else if (status === 'answered') ok = ended(type, id, 'answered', 'store', '', '');
                else if (ASK_WITHDRAWN.includes(status)) ok = ended(type, id, 'withdrawn', 'store', '', 'store says ' + status);
            }
            if (!ok) return finish();
        }
    }

    // 5.2 One plan read, unless `options.plans` is false: the due plan with no
    // time first, then the one read longest ago.
    const plans = options.plans === false ? [] : [...new Set(things.filter((w) => w.type === 'plan' && isDue(w)).map((w) => w.id))]
        .sort((a, b) => lastRead('plan ' + a) - lastRead('plan ' + b) || 0);
    if (plans.length > 0) {
        const id = plans[0];
        const [repo, stem] = id.split('/');
        let res;
        try {
            res = await options.readPlan(repo, stem);
        } catch {
            res = null;
        }
        read.add('plan ' + id);
        const outcome = isObject(res) ? res.outcome : undefined;
        if ((outcome === 'landed' || outcome === 'abandoned') && typeof res.commit === 'string' && COMMIT_RE.test(res.commit)) {
            if (!ended('plan', id, outcome, 'host', res.commit, '')) return finish();
        } else if (outcome === 'open') {
            // The plan is not on the trunk as finished yet.
        } else if (outcome === null && res.reason === 'not listed') {
            if (!cannotRead(things.filter((w) => w.type === 'plan' && w.id === id), 'repository not listed')) return finish();
        } else {
            out.problems.push('plan read failed: ' + id);
        }
    }
    return finish();
}
