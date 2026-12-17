// The one writer of the verdict record.
//
// test/proven-record.test.js searches the source text of the folders a session
// loads for this file's name. Each
// function takes its folder and the current time from its caller, and a caller
// outside a test passes `new Date()`. Neither function throws to its caller on
// any state of the file system: a failure is a returned value. appendLine
// passes each line's detail through the redactor's detector,
// hooks/redactor-detect.ts, before it writes, since a detail can quote a token
// a check's script read. The detector is the one module outside this folder
// that the writer loads.

import { appendFileSync, closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { problemOf, hashOf, fileNameOf, lastWholeLine, recordFilesIn } from './record.mjs';
import { makeConfig, scrubSecrets } from '../hooks/redactor-detect.ts';

const LOCK_NAME = 'record.lock';
const LOCK_FRESH_MS = 30000;
const ZERO_HASH = '0'.repeat(64);
const SCAN_CHARS = 4000;
const DETAIL_CHARS = 200;
const WITHHELD = 'detail withheld: the secret scan failed';

const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');

// The redactor's detector options, as DETECTOR_OPTIONS in hooks/redactor.ts
// holds them, with restore and notices off: the writer restores nothing and
// notifies no one. restoreTools takes makeConfig's default, since nothing here
// restores. The writer keeps its own copy, so a change to the hook's options
// does not reach it. A configuration that cannot be built is null, and every
// detail is then withheld.
let SCAN_CONFIG = null;
try {
    SCAN_CONFIG = makeConfig({
        secrets: true,
        pii: false,
        restoreInToolInputs: false,
        notify: false,
        minEntropy: 3.6,
        contextMinEntropy: 3.0,
        minLength: 24,
        allow: '',
        allowEmails: '',
        allowPrefixes: '',
        denyPrefixes: ''
    });
} catch {
    SCAN_CONFIG = null;
}

// The detail as written: its first 4,000 characters, which bound the scan,
// with every character outside printable ASCII removed, then every value
// shaped like a secret replaced by a placeholder, then those characters
// removed again, then its first 200 characters. The strip runs before the scan
// so that a token split by a tab or another removed character is scanned
// whole. A placeholder the last cut shortens stays shortened. Where the scan
// cannot run or throws, the detail is a fixed text and the unscanned text is
// never written.
function detailOf(text) {
    let scanned;
    try {
        if (SCAN_CONFIG === null) return WITHHELD;
        scanned = scrubSecrets(text.slice(0, SCAN_CHARS).replace(/[^\x20-\x7E]/g, ''), SCAN_CONFIG);
        if (typeof scanned !== 'string') return WITHHELD;
    } catch {
        return WITHHELD;
    }
    return scanned.replace(/[^\x20-\x7E]/g, '').slice(0, DETAIL_CHARS);
}

// The month of a record file name, or of a Date, as one count of months.
const monthOfName = (name) => Number(name.slice(7, 11)) * 12 + Number(name.slice(12, 14)) - 1;
const monthOfDate = (date) => date.getUTCFullYear() * 12 + date.getUTCMonth();

// Creates the lock file with the exclusive flag, holding this process's id.
// Returns true where created and false where a lock already stands.
function createLock(lock) {
    try {
        writeFileSync(lock, String(process.pid), { flag: 'wx' });
        return true;
    } catch (e) {
        if (e && e.code === 'EEXIST') return false;
        throw e;
    }
}

// Creates the folder where absent and takes the lock. A lock modified within
// 30 seconds of `now`, before or after it, belongs to another writer and is
// left as found, since the caller reads the clock before this call and another
// writer can create its lock in between. So is any lock where `now` is not a
// valid time. A lock 30 seconds or more from `now`, either way, is stale: it
// is removed and created again with the exclusive flag. That narrows but does
// not close the window in which two writers both meet a stale lock, and one
// removes the lock the other has just made. The design has one writer.
// Returns 'taken', 'busy', or the code of a file system error.
function takeLock(dir, now) {
    const lock = join(dir, LOCK_NAME);
    try {
        mkdirSync(dir, { recursive: true });
        if (createLock(lock)) return 'taken';
        let modified;
        try {
            modified = statSync(lock).mtimeMs;
        } catch (e) {
            if (!e || e.code !== 'ENOENT') throw e;
            // The holder released the lock between the create and the stat.
            return createLock(lock) ? 'taken' : 'busy';
        }
        const age = now.getTime() - modified;
        if (Number.isNaN(age) || Math.abs(age) < LOCK_FRESH_MS) return 'busy';
        try {
            unlinkSync(lock);
        } catch (e) {
            if (!e || e.code !== 'ENOENT') throw e;
        }
        return createLock(lock) ? 'taken' : 'busy';
    } catch (e) {
        return codeOf(e);
    }
}

// Removes the lock only where it still holds this process's id, so a lock
// another writer took over from this one stays in place.
function dropLock(dir) {
    const lock = join(dir, LOCK_NAME);
    try {
        if (readFileSync(lock, 'utf8') === String(process.pid)) unlinkSync(lock);
    } catch {
        // The lock is already gone; there is nothing left to release.
    }
}

// True where the file exists and its last byte is not a line feed.
function endsMidLine(file) {
    let fd;
    try {
        fd = openSync(file, 'r');
    } catch (e) {
        if (e && e.code === 'ENOENT') return false;
        throw e;
    }
    try {
        const size = fstatSync(fd).size;
        if (size === 0) return false;
        const last = Buffer.alloc(1);
        readSync(fd, last, 0, 1, size - 1);
        return last[0] !== 0x0a;
    } finally {
        closeSync(fd);
    }
}

// Appends one line for `fields` and returns { ok: true, line } or
// { ok: false, reason }, the reason one of `refused: <problem>`, `busy`,
// `damaged` or `failed: <code>`.
export function appendLine(dir, fields, now) {
    const problem = problemOf(fields);
    if (problem) return { ok: false, reason: 'refused: ' + problem };
    const detail = detailOf(fields.detail);

    const lock = takeLock(dir, now);
    if (lock === 'busy') return { ok: false, reason: 'busy' };
    if (lock !== 'taken') return { ok: false, reason: 'failed: ' + lock };
    try {
        const last = lastWholeLine(dir);
        if (last.error) return { ok: false, reason: 'failed: ' + last.error };
        if (last.line && hashOf(last.line) !== last.line.hash) return { ok: false, reason: 'damaged' };

        const line = {
            v: 1,
            seq: last.line ? last.line.seq + 1 : 1,
            ts: now.toISOString(),
            type: fields.type,
            id: fields.id,
            outcome: fields.outcome,
            method: fields.method,
            commit: fields.commit,
            check: fields.check,
            detail,
            prev: last.line ? last.line.hash : ZERO_HASH
        };
        line.hash = hashOf(line);

        // A clock set back still appends to the newest file, so lines stay in order.
        const listed = recordFilesIn(dir);
        if (listed.error) return { ok: false, reason: 'failed: ' + listed.error };
        const newest = listed.files[listed.files.length - 1];
        let name = fileNameOf(now);
        if (newest && newest > name) name = newest;
        const file = join(dir, name);

        // A line cut short by a crash keeps its own text line.
        const lead = endsMidLine(file) ? '\n' : '';
        appendFileSync(file, lead + JSON.stringify(line) + '\n');
        return { ok: true, line };
    } catch (e) {
        return { ok: false, reason: 'failed: ' + codeOf(e) };
    } finally {
        dropLock(dir);
    }
}

// Moves each record file more than three calendar months before the month of
// `now` into `dir/retired/`, and deletes each retired file more than twelve
// months before it. The newest file present never moves. Live files are taken
// oldest first, and the first whose name `retired` already holds stays in
// place with every newer file, so no gap opens in the chain. An absent `dir`
// is left absent. Returns { retired, deleted }, with `error` added where the
// file system failed, and the lists as done by then. A `now` that is not a
// valid time moves and deletes nothing.
export function retireOld(dir, now) {
    const out = { retired: [], deleted: [] };
    if (Number.isNaN(now.getTime()) || !existsSync(dir)) return out;
    const lock = takeLock(dir, now);
    if (lock === 'busy') return out;
    if (lock !== 'taken') return { ...out, error: lock };
    try {
        const nowMonth = monthOfDate(now);
        const retiredDir = join(dir, 'retired');

        const old = recordFilesIn(retiredDir);
        if (old.error) return { ...out, error: old.error };
        const held = new Set(old.files);
        for (const name of old.files) {
            if (nowMonth - monthOfName(name) <= 12) continue;
            unlinkSync(join(retiredDir, name));
            held.delete(name);
            out.deleted.push(name);
        }

        const live = recordFilesIn(dir);
        if (live.error) return { ...out, error: live.error };
        const newest = live.files[live.files.length - 1];
        for (const name of live.files) {
            if (held.has(name)) break;
            if (name === newest || nowMonth - monthOfName(name) <= 3) continue;
            mkdirSync(retiredDir, { recursive: true });
            renameSync(join(dir, name), join(retiredDir, name));
            out.retired.push(name);
        }
        return out;
    } catch (e) {
        return { ...out, error: codeOf(e) };
    } finally {
        dropLock(dir);
    }
}
