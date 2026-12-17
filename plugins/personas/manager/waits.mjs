// Ends the waits that have ended: a wait file a session's plugin wrote in
// `waits/` is deleted once the record holds the outcome of the thing it waits
// on, or the wait's own `timed-out` line.
//
// `dir` is the record's folder, passed by the caller. This module writes no
// record line itself: the caller hands it `append`, which writes one line, and
// `readPullRequest`, which reads one pull request's state from the host. It
// deletes wait files and writes `pulls.json`, the time each waited pull request
// was last read from the host, which each write replaces whole.
//
// sweep's promise never rejects: every file system call is guarded, and a
// failure is a text in the returned `problems`.

import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readRecord } from './record.mjs';
import { waitsOf } from './work.mjs';

const SECOND_MS = 1000;
const UNREADABLE_GRACE_MS = 60 * SECOND_MS;
const HOST_READ_EVERY_MS = 300 * SECOND_MS;
const PULL_RE = /^([^/]+)\/([^#]+)#(\d+)$/;
const STATES = { MERGED: 'merged', CLOSED: 'closed' };

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// The instant `now` gives. A clock that gives no valid time reads as this
// process's own clock.
function instantOf(now) {
    let date;
    try { date = now(); } catch { date = null; }
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) date = new Date();
    return date;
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

// Writes the value to a temporary file in `dir` and renames it over `name`, so
// a reader never reads half a file. True where the rename was made. The same
// rule as loop.mjs's writeWhole.
function writeWhole(dir, name, value) {
    const temp = join(dir, name + '.' + process.pid + '.' + randomUUID() + '.tmp');
    try {
        writeFileSync(temp, JSON.stringify(value) + '\n');
        renameSync(temp, join(dir, name));
        return true;
    } catch {
        try { unlinkSync(temp); } catch { /* the temporary file was never made */ }
        return false;
    }
}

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

// The times `pulls.json` holds, by id, in milliseconds. An absent or
// unreadable file, and an entry that is not a time, read as no time.
function readTimesOf(dir) {
    let value;
    try {
        value = JSON.parse(readFileSync(join(dir, 'pulls.json'), 'utf8'));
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

// True where the record holds the outcome that ends this wait.
function hasEnded(wait, lines) {
    if (wait.type === 'check') {
        const request = 'request/' + wait.id.split('/')[1] + '-' + wait.commit.slice(0, 12);
        return lines.some((l) => l.type === 'check' && l.seq > wait.after
            && ((l.id === wait.id && l.commit === wait.commit) || l.id === request));
    }
    return lines.some((l) => l.type === 'pull-request' && l.id === wait.id
        && (l.outcome === 'merged' || (l.outcome === 'closed' && Date.parse(l.ts) >= wait.at.getTime())));
}

// Ends the waits that have ended and resolves `{ ended, timedOut, problems }`.
// `options.append(fields)` writes one record line and returns what the
// record's appendLine returns; `options.readPullRequest(owner, repository,
// number)` resolves `MERGED`, `CLOSED`, `OPEN` or null.
export async function sweep(dir, now, options) {
    const out = { ended: [], timedOut: [], problems: [] };
    try {
        await sweepSteps(dir, now, options || {}, out);
    } catch (e) {
        out.problems.push('sweep stopped: ' + (e && e.message ? e.message : String(e)));
    }
    return out;
}

async function sweepSteps(dir, now, options, out) {
    const append = (fields) => {
        let res;
        try { res = options.append(fields); } catch { res = null; }
        if (isObject(res) && res.ok === true) return null;
        return isObject(res) && typeof res.reason === 'string' ? res.reason : 'append failed';
    };
    const fileOf = (wait) => join(dir, 'waits', wait.name + '.json');
    // Deletes the wait's file and adds its id to `list`, or names the file in
    // `problems` where it stays.
    const end = (wait, list) => {
        if (!removeFile(fileOf(wait))) out.problems.push('wait ' + wait.name + ' could not be deleted');
        else if (list) list.push(wait.wait);
    };

    // 1. The waits, oldest first.
    const waits = waitsOf(dir);
    if (waits.length === 0) return;

    // 2. The two newest record files, with every line a fault names left out.
    const lines = countedLines(dir);

    // 3. Each wait in turn. A wait still in the folder afterward is kept for
    // the host read.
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
                // A line refused stops the sweep, and no host read is made.
                out.problems.push(refused);
                return;
            }
            end(wait, out.timedOut);
            continue;
        }
        left.push(wait);
    }

    // 4. One host read: the due pull request id with no time first, then the
    // one read longest ago.
    const pulls = left.filter((w) => w.type === 'pull-request');
    const ids = [...new Set(pulls.map((w) => w.id))];
    if (ids.length === 0) return;
    const times = readTimesOf(dir);
    const at = instantOf(now);
    const lastRead = (id) => (times.has(id) ? times.get(id).ms : -Infinity);
    const due = ids
        .filter((id) => at.getTime() - lastRead(id) >= HOST_READ_EVERY_MS)
        .sort((a, b) => (lastRead(a) === lastRead(b) ? 0 : lastRead(a) < lastRead(b) ? -1 : 1));
    if (due.length === 0) return;
    const id = due[0];
    const [, owner, repository, number] = PULL_RE.exec(id);

    let state;
    try {
        state = await options.readPullRequest(owner, repository, Number(number));
    } catch {
        state = null;
    }
    let named = pulls;
    if (Object.hasOwn(STATES, state)) {
        const refused = append({ type: 'pull-request', id, outcome: STATES[state], method: 'host', commit: '', check: '', detail: '' });
        if (refused !== null) {
            out.problems.push(refused);
        } else {
            for (const wait of pulls) {
                if (wait.id === id) end(wait, out.ended);
            }
            named = pulls.filter((w) => w.id !== id);
        }
    } else if (state !== 'OPEN') {
        out.problems.push('pull request read failed: ' + id);
    }

    // pulls.json names only the ids a wait file still names.
    const read = {};
    for (const wait of named) {
        if (wait.id === id) read[id] = instantOf(now).toISOString();
        else if (times.has(wait.id)) read[wait.id] = times.get(wait.id).ts;
    }
    if (!writeWhole(dir, 'pulls.json', { v: 1, read })) out.problems.push('pulls.json not written');
}
