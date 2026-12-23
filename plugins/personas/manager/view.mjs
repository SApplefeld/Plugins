// Prints the verdicts of one or more verdict record folders as one list.
//
// Usage: node plugins/personas/manager/view.mjs [<label>=<folder> ...] [--since <YYYY-MM-DD>] [--json]
//
// With no folder it reads this machine's own record, labelled with the host name
// as it is. A label given as an argument is 1 to 40 letters, digits, periods and
// hyphens, and an argument that starts with two hyphens is an option and never a
// label.
//
// It prints the `check` lines of every folder in the order of their time, with
// tabs between the fields, then one line of counts for each label, then one line
// for each check id whose newest line is not `pass`. The newest line is the last
// in the record's own order, which a clock set back can put out of step with the
// list. `--since` narrows the list and the counts of outcomes. It leaves the last
// part whole, so a check that still fails is named however old its line is.
//
// The `torn` figure of a label counts the lines of its whole record that do not
// read as a line, whose verdicts are lost to this view. It does not change the
// exit, since the record's writer keeps a line a crash cut and appends after it.
//
// A folder that does not read, that holds no record file or whose record holds a
// fault gives none of these parts: its lines are unproven and may hold text off
// its form, so it is named at the end with a fixed reason. A record of more than
// one torn line and no whole line, as a file saved in another encoding gives, is
// a fault. `--json` prints one object that holds the same parts.
//
// Exits 0 with every folder sound, 1 with any folder named, and 2 with one usage
// line where an argument is off its form. It only reads, and it keeps no state.

import { existsSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { readRecord, recordDirOf } from './record.mjs';

const LABEL_RE = /^[A-Za-z0-9.-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COUNTED = ['pass', 'fail', 'inconclusive', 'broken', 'torn'];

// A date of the calendar in its fixed form. A day its month does not hold either
// fails to parse or reads back as another day.
function isDate(text) {
    if (!DATE_RE.test(text)) return false;
    const date = new Date(text + 'T00:00:00.000Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// The folders, the first date and the output form, or null where an argument is
// off its form.
function parseArgs(args) {
    const out = { folders: [], since: '', json: false };
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--json') {
            out.json = true;
        } else if (args[i] === '--since') {
            const date = args[++i];
            if (out.since !== '' || date === undefined || !isDate(date)) return null;
            out.since = date;
        } else {
            const at = args[i].indexOf('=');
            if (at < 0 || args[i].startsWith('--')) return null;
            const label = args[i].slice(0, at);
            const dir = args[i].slice(at + 1);
            if (!LABEL_RE.test(label) || dir === '' || out.folders.some((f) => f.label === label)) return null;
            out.folders.push({ label, dir });
        }
    }
    if (out.folders.length === 0) out.folders.push({ label: hostname(), dir: recordDirOf(homedir()) });
    return out;
}

// The fixed reason a folder is named for, or null where its record is sound. The
// reader gives a folder or a file it cannot read a fault at line 0. It gives an
// absent folder and one with no record file no line and no fault, so the two are
// told apart here. It gives torn lines a count and no fault.
function reasonOf(dir, found) {
    if (found.faults.some((f) => f.reason === 'not a folder')) return 'not a folder';
    if (found.faults.some((f) => f.lineNumber === 0)) return 'folder could not be read';
    if (found.faults.length > 0 || (found.torn > 1 && found.lines.length === 0)) return 'record has a fault';
    if (found.files.length === 0) return existsSync(dir) ? 'no record file' : 'folder not found';
    return null;
}

function viewOf(folders, since) {
    const view = { checks: [], counts: [], notPassed: [], unread: [] };
    for (const { label, dir } of folders) {
        const found = readRecord(dir);
        const reason = reasonOf(dir, found);
        if (reason) {
            view.unread.push({ label, reason });
            continue;
        }
        const count = { label, pass: 0, fail: 0, inconclusive: 0, broken: 0, torn: found.torn };
        const newest = new Map();
        for (const line of found.lines) {
            if (line.type !== 'check') continue;
            const { ts, id, commit, outcome, method, detail } = line;
            newest.set(id, { label, id, outcome, time: ts });
            // Both sides are fixed-width UTC text, so text order is time order.
            if (ts < since) continue;
            view.checks.push({ time: ts, label, id, commit: commit.slice(0, 9), outcome, method, detail });
            count[outcome]++;
        }
        view.counts.push(count);
        view.notPassed.push(...[...newest.values()].filter((n) => n.outcome !== 'pass'));
    }
    // The sort is stable, so lines of one time keep the order they were read in.
    view.checks.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    return view;
}

function textOf(view) {
    return [
        ...view.checks.map((c) => [c.time, c.label, c.id, c.commit, c.outcome, c.method, c.detail].join('\t')),
        ...view.counts.map((c) => c.label + ': ' + COUNTED.map((o) => o + ' ' + c[o]).join(', ')),
        ...view.notPassed.map((n) => [n.label, n.id, n.outcome, n.time].join('\t')),
        ...view.unread.map((u) => u.label + ': ' + u.reason)
    ].join('\n');
}

const asked = parseArgs(process.argv.slice(2));
if (asked === null) {
    console.error('usage: node view.mjs [<label>=<folder> ...] [--since <YYYY-MM-DD>] [--json]');
    process.exitCode = 2;
} else {
    const view = viewOf(asked.folders, asked.since);
    console.log(asked.json ? JSON.stringify(view) : textOf(view));
    process.exitCode = view.unread.length > 0 ? 1 : 0;
}
