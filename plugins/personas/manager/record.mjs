// The verdict record's format and every read of it.
//
// A line of the record is one JSON object on one text line. Each line carries
// the hash of the whole line before it, so an edited line, an inserted line and
// a line removed from between two kept lines each show when the record is read
// back through readRecord. This module only reads: the one writer is
// record-append.mjs, which imports the format from here.
//
// No function here throws to its caller on any state of the file system. A
// failure is a returned value. The helpers that touch no file (problemOf,
// endsOf, hashOf, fileNameOf) promise nothing for argument types other than the
// ones each states.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The closed table of things and their outcomes. `true` marks an outcome that
// ends the thing: nothing further will happen to it.
const TABLE = {
    'check': { 'pass': true, 'fail': false, 'inconclusive': false, 'broken': false },
    'pull-request': { 'merged': true, 'closed': true, 'ready': false, 'head-moved': false },
    'plan': { 'landed': true, 'abandoned': true },
    'goal-entry': { 'complete': true, 'abandoned': true },
    'ask': { 'answered': true, 'withdrawn': true },
    'wait': { 'timed-out': true }
};

// The pull request outcomes whose line names a source commit.
const COMMIT_OUTCOMES = ['ready', 'head-moved'];

const METHODS = ['script', 'judge', 'host', 'store', 'clock'];

// The seven fields a caller supplies, and the twelve keys of a line on disk,
// each in its fixed order.
const FIELD_KEYS = ['type', 'id', 'outcome', 'method', 'commit', 'check', 'detail'];
const LINE_KEYS = ['v', 'seq', 'ts', 'type', 'id', 'outcome', 'method', 'commit', 'check', 'detail', 'prev', 'hash'];
const HASHED_KEYS = LINE_KEYS.slice(0, 11);

const ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_./#-]*$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;
const CHECK_RE = /^[a-z0-9][a-z0-9-]*$/;
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const HASH_RE = /^[0-9a-f]{64}$/;
const PRINTABLE_RE = /^[\x20-\x7E]*$/;
const FILE_RE = /^record-\d{4}-\d{2}\.jsonl$/;

// One predicate for each key of a line. `outcome` is judged against its own
// line's `type` row, and `commit` may be empty save on a pull request line
// whose outcome is one of COMMIT_OUTCOMES.
const FORMS = {
    v: (x) => x === 1,
    seq: (x) => Number.isSafeInteger(x) && x >= 1,
    ts: (x) => typeof x === 'string' && TS_RE.test(x),
    type: (x) => typeof x === 'string' && Object.hasOwn(TABLE, x),
    id: (x) => typeof x === 'string' && x.length <= 160 && ID_RE.test(x),
    outcome: (x, o) => typeof x === 'string' && typeof o.type === 'string'
        && Object.hasOwn(TABLE, o.type) && Object.hasOwn(TABLE[o.type], x),
    method: (x) => typeof x === 'string' && METHODS.includes(x),
    commit: (x, o) => (x === '' ? !(o.type === 'pull-request' && COMMIT_OUTCOMES.includes(o.outcome))
        : typeof x === 'string' && COMMIT_RE.test(x)),
    check: (x) => x === '' || (typeof x === 'string' && x.length <= 40 && CHECK_RE.test(x)),
    detail: (x) => typeof x === 'string' && x.length <= 200 && PRINTABLE_RE.test(x),
    prev: (x) => typeof x === 'string' && HASH_RE.test(x),
    hash: (x) => typeof x === 'string' && HASH_RE.test(x)
};

const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');

// A short reason where the caller's fields are not a valid set, or null.
// `detail` is judged only as a string, since the writer reduces it to form.
export function problemOf(fields) {
    for (const key of FIELD_KEYS) {
        if (!Object.hasOwn(fields, key)) return 'missing key: ' + key;
    }
    for (const key of Object.keys(fields)) {
        if (!FIELD_KEYS.includes(key)) return 'unknown key: ' + key;
    }
    for (const key of FIELD_KEYS) {
        if (typeof fields[key] !== 'string') return 'not a string: ' + key;
    }
    for (const key of FIELD_KEYS.slice(0, 6)) {
        if (!FORMS[key](fields[key], fields)) return 'off form: ' + key;
    }
    return null;
}

export function endsOf(type, outcome) {
    return Object.hasOwn(TABLE, type) && Object.hasOwn(TABLE[type], outcome) && TABLE[type][outcome] === true;
}

// SHA-256 over JSON.stringify of the line's first eleven keys in their order.
export function hashOf(line) {
    const body = {};
    for (const key of HASHED_KEYS) body[key] = line[key];
    return createHash('sha256').update(JSON.stringify(body), 'utf8').digest('hex');
}

export function fileNameOf(date) {
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    return 'record-' + date.getUTCFullYear() + '-' + month + '.jsonl';
}

// The one place the record's folder is named. No function in these modules
// calls it: each takes its folder from its caller.
export function recordDirOf(home) {
    return join(home, '.claude', 'proven-done');
}

// The record file names in `dir`, oldest month first. An absent folder holds
// none. Any other failure to list returns the error's code.
export function recordFilesIn(dir) {
    try {
        return { files: readdirSync(dir).filter((n) => FILE_RE.test(n)).sort(), error: null };
    } catch (e) {
        if (e && e.code === 'ENOENT') return { files: [], error: null };
        return { files: [], error: codeOf(e) };
    }
}

// A parsed text line: an object for a whole line, 'torn' for a line that is
// not a JSON object, and null for a blank line.
function parseLine(text) {
    if (/^\s*$/.test(text)) return null;
    let value;
    try {
        value = JSON.parse(text);
    } catch {
        return 'torn';
    }
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'torn';
    return value;
}

// The first rule a whole line breaks, in the order the format states them,
// or null. `before` is the whole line before it, or null for the anchor.
function faultOf(line, before) {
    const keys = Object.keys(line);
    if (keys.length !== LINE_KEYS.length || keys.some((k, i) => k !== LINE_KEYS[i])) {
        return 'keys are not the twelve in order';
    }
    for (const key of LINE_KEYS) {
        if (!FORMS[key](line[key], line)) return 'off form: ' + key;
    }
    if (hashOf(line) !== line.hash) return 'hash does not match the line';
    if (before === null) return null;
    if (line.prev !== before.hash) return 'prev is not the hash of the line before';
    if (line.seq !== before.seq + 1) return 'seq is not one more than the line before';
    return null;
}

// Every record file in `dir`, oldest month first, with the chain judged across
// files. The first whole line read is the anchor: its prev and seq are not
// judged, since the files before it may have been retired.
export function readRecord(dir) {
    const out = { lines: [], torn: 0, faults: [], files: [] };
    let stat;
    try {
        stat = statSync(dir);
    } catch (e) {
        if (e && e.code === 'ENOENT') return out;
        out.faults.push({ file: '', lineNumber: 0, reason: 'unreadable: ' + codeOf(e) });
        return out;
    }
    if (!stat.isDirectory()) {
        out.faults.push({ file: '', lineNumber: 0, reason: 'not a folder' });
        return out;
    }
    const listed = recordFilesIn(dir);
    if (listed.error) {
        out.faults.push({ file: '', lineNumber: 0, reason: 'unreadable: ' + listed.error });
        return out;
    }
    let before = null;
    for (const file of listed.files) {
        let text;
        try {
            text = readFileSync(join(dir, file), 'utf8');
        } catch (e) {
            out.faults.push({ file, lineNumber: 0, reason: 'unreadable: ' + codeOf(e) });
            continue;
        }
        out.files.push(file);
        const rows = text.split('\n');
        for (let i = 0; i < rows.length; i++) {
            const line = parseLine(rows[i]);
            if (line === null) continue;
            if (line === 'torn') {
                out.torn++;
                continue;
            }
            const reason = faultOf(line, before);
            if (reason) out.faults.push({ file, lineNumber: i + 1, reason });
            out.lines.push({ ...line, ends: endsOf(line.type, line.outcome) });
            before = line;
        }
    }
    return out;
}

// The last whole line of the newest record file that holds one, reading an
// older file only where the newer holds no whole line.
export function lastWholeLine(dir) {
    const listed = recordFilesIn(dir);
    if (listed.error) return { line: null, error: listed.error };
    for (let i = listed.files.length - 1; i >= 0; i--) {
        let text;
        try {
            text = readFileSync(join(dir, listed.files[i]), 'utf8');
        } catch (e) {
            return { line: null, error: codeOf(e) };
        }
        const rows = text.split('\n');
        for (let j = rows.length - 1; j >= 0; j--) {
            const line = parseLine(rows[j]);
            if (line !== null && line !== 'torn') return { line, error: null };
        }
    }
    return { line: null, error: null };
}
