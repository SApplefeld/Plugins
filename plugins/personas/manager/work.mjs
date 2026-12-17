// The manager's four inputs: the list of repositories, a check's declaration,
// the requests waiting in the folder and the waits a session's plugin wrote.
//
// `dir` is the record's folder, passed by the caller. This module only reads:
// it writes, moves and deletes no file, so a file it cannot use stays where it
// is for a person or a later pass to see.
//
// No function here throws to its caller on any state of the file system. A
// failure is a returned value, in the form each function states.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;
const SCRIPT_PART_RE = /^[A-Za-z0-9._-]+$/;
const DEFAULT_LIMIT_SECONDS = 600;
const WAIT_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
// A pull request's record id, `<owner>/<repository>#<number>`. The owner opens
// with a character the record's id form allows at its start.
const PULL_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+#[1-9][0-9]{0,8}$/;
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const nameOfLength = (x, max) => typeof x === 'string' && x.length >= 1 && x.length <= max && NAME_RE.test(x);
const isCheckId = (x) => nameOfLength(x, 40);
const isRepoName = (x) => nameOfLength(x, 40) && x !== 'request';
const isRequestName = (x) => nameOfLength(x, 60);
const isCommit = (x) => typeof x === 'string' && COMMIT_RE.test(x);
const isWaitName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 120 && WAIT_RE.test(x);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');

// The file's text parsed as JSON, `{ absent: true }` where it does not exist,
// or `{ error }` for any other fault. With `bom` set, one leading byte order
// mark is dropped first, since a person's editor may write one.
function readJson(file, bom) {
    let text;
    try {
        text = readFileSync(file, 'utf8');
    } catch (err) {
        return err && err.code === 'ENOENT' ? { absent: true } : { error: 'read failed: ' + codeOf(err) };
    }
    if (bom && text.startsWith('﻿')) text = text.slice(1);
    try {
        return { value: JSON.parse(text) };
    } catch {
        return { error: 'not JSON' };
    }
}

// The reason an address cannot be fetched, or null. Only https to a named host
// is fetched, and an address that carries a credential, a query or a fragment
// is refused, since the manager fetches with the machine's stored credentials.
function addressProblem(address) {
    if (typeof address !== 'string') return 'not a string';
    let url;
    try {
        url = new URL(address);
    } catch {
        return 'not a URL';
    }
    if (url.protocol !== 'https:') return 'not https';
    if (url.hostname === '') return 'no host';
    if (url.username !== '' || url.password !== '') return 'holds a user name or password';
    // The parser reads an empty query or fragment, a bare trailing ? or #, as
    // none, so the address's own text is searched for both.
    if (url.search !== '' || address.includes('?')) return 'holds a query';
    if (url.hash !== '' || address.includes('#')) return 'holds a fragment';
    // The parser drops white space and control characters and reads a
    // backslash as a slash, so the address's own text is searched for them.
    // The address git is handed is the parser's own form, url.href.
    if (/[\s\\\x00-\x1f\x7f]/.test(address)) return 'holds white space, a backslash or a control character';
    return null;
}

// `repos.json`: `{ "v": 1, "repos": { "<name>": "<address>" } }`. A bad entry
// is left out with one problem; a bad file gives no repository, one problem and
// `whole` true, so a caller can tell the two apart.
export function reposOf(dir) {
    const read = readJson(join(dir, 'repos.json'), true);
    if (read.absent) return { repos: {}, problems: [], whole: false };
    const doc = read.value;
    if (read.error || !isObject(doc) || doc.v !== 1 || !isObject(doc.repos)) {
        return { repos: {}, problems: ['repos.json is unreadable: ' + (read.error || 'not the expected shape')], whole: true };
    }
    const repos = {};
    const problems = [];
    for (const [name, address] of Object.entries(doc.repos)) {
        if (!isRepoName(name)) {
            problems.push('repos.json entry ' + JSON.stringify(name) + ': not a repository name');
            continue;
        }
        const problem = addressProblem(address);
        if (problem) {
            problems.push('repos.json entry ' + JSON.stringify(name) + ': ' + problem);
            continue;
        }
        repos[name] = new URL(address).href;
    }
    return { repos, problems, whole: false };
}

// A script path of 1 to 200 characters, forward slashes only, each part of
// safe characters and none `.` or `..`, the last ending `.mjs`. clean-copy.mjs
// checks the path it is handed with the same rule.
export function isScriptPath(x) {
    if (typeof x !== 'string' || x.length < 1 || x.length > 200) return false;
    const parts = x.split('/');
    for (const part of parts) {
        if (!SCRIPT_PART_RE.test(part) || part === '.' || part === '..') return false;
    }
    return parts[parts.length - 1].endsWith('.mjs');
}

// A statement the judge rules on: one line of 1 to 500 characters, counted
// by code point as the claim tool counts them.
const isStatement = (x) => typeof x === 'string' && [...x].length >= 1 && [...x].length <= 500 && !/[\r\n]/.test(x);

// `checks/<check>.json`. Six keys are read and every other key is ignored. An
// absent or empty `script` is kept as '': the judge rules on that declaration's
// `statement`, which must then be one line of 1 to 500 characters. A
// declaration with a script is read whatever its `statement` holds. The
// returned `statement` is the key's value, or '' where the key is absent.
export function declarationOf(dir, check) {
    const none = { declaration: null, problem: 'no declaration' };
    const unreadable = { declaration: null, problem: 'declaration unreadable' };
    if (!isCheckId(check)) return none;
    const read = readJson(join(dir, 'checks', check + '.json'));
    if (read.absent) return none;
    const doc = read.value;
    if (read.error || !isObject(doc)) return unreadable;
    if (doc.check !== check || !isRepoName(doc.repo) || !isCommit(doc.commit)) return unreadable;
    const script = Object.hasOwn(doc, 'script') ? doc.script : '';
    if (script !== '' && !isScriptPath(script)) return unreadable;
    const limitSeconds = Object.hasOwn(doc, 'limitSeconds') ? doc.limitSeconds : DEFAULT_LIMIT_SECONDS;
    if (!Number.isInteger(limitSeconds) || limitSeconds < 1 || limitSeconds > 1800) return unreadable;
    const statement = Object.hasOwn(doc, 'statement') ? doc.statement : '';
    if (script === '' && !isStatement(statement)) return unreadable;
    return { declaration: { check, repo: doc.repo, commit: doc.commit, script, limitSeconds, statement }, problem: null };
}

// Every `requests/<name>.json` whose name is a request name, oldest first by
// modified time (milliseconds since the epoch) and then by name. A file of
// another name is not a request and is not returned.
export function requestsOf(dir) {
    const folder = join(dir, 'requests');
    let names;
    try {
        names = readdirSync(folder);
    } catch {
        return [];
    }
    const requests = [];
    for (const file of names) {
        if (!file.endsWith('.json')) continue;
        const name = file.slice(0, -'.json'.length);
        if (!isRequestName(name)) continue;
        let modified;
        try {
            const stat = statSync(join(folder, file));
            if (!stat.isFile()) continue;
            modified = stat.mtimeMs;
        } catch {
            continue;
        }
        const read = readJson(join(folder, file));
        if (read.absent) continue;
        const doc = read.error ? null : read.value;
        const fields = isObject(doc) ? doc : {};
        const check = isCheckId(fields.check) ? fields.check : '';
        const commit = isCommit(fields.commit) ? fields.commit : '';
        const problem = isObject(doc) && check !== '' && commit !== '' ? null : 'request unreadable';
        requests.push({ name, modified, check, commit, problem });
    }
    requests.sort((a, b) => a.modified - b.modified || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return requests;
}

// The record id a wait of `type` names: `<repository>/<check>` for a check,
// `<owner>/<repository>#<number>` for a pull request, each within the record's
// 160 characters.
function isWaitedId(type, id) {
    if (typeof id !== 'string' || id.length > 160) return false;
    if (type === 'pull-request') return PULL_RE.test(id);
    const parts = id.split('/');
    return parts.length === 2 && isRepoName(parts[0]) && isCheckId(parts[1]);
}

// The wait's fields, or null where one is off its form. Nine keys are read
// and every other key is ignored. `at` must be a real instant, written in the
// form toISOString gives.
function waitFieldsOf(doc, name) {
    if (!isObject(doc) || doc.v !== 1 || doc.wait !== name) return null;
    const { type, id, commit, after, limitSeconds, at } = doc;
    if (type !== 'check' && type !== 'pull-request') return null;
    if (!isWaitedId(type, id)) return null;
    if (type === 'check' ? !isCommit(commit) : commit !== '') return null;
    if (!Number.isSafeInteger(after) || after < 0 || (type === 'pull-request' && after !== 0)) return null;
    if (!Number.isInteger(limitSeconds) || limitSeconds < 60 || limitSeconds > 604800) return null;
    if (typeof at !== 'string' || !TS_RE.test(at)) return null;
    const date = new Date(at);
    if (Number.isNaN(date.getTime()) || date.toISOString() !== at) return null;
    return { wait: name, type, id, commit, after, limitSeconds, at: date };
}

// Every `waits/<wait id>.json`, oldest first by modified time (milliseconds
// since the epoch) and then by name. A file of another name is not a wait and
// is not returned. A wait off its form keeps its name and time, with `problem`
// set to 'wait unreadable' and its other fields empty.
export function waitsOf(dir) {
    const folder = join(dir, 'waits');
    let names;
    try {
        names = readdirSync(folder);
    } catch {
        return [];
    }
    const waits = [];
    for (const file of names) {
        if (!file.endsWith('.json')) continue;
        const name = file.slice(0, -'.json'.length);
        if (!isWaitName(name)) continue;
        let modified;
        try {
            const stat = statSync(join(folder, file));
            if (!stat.isFile()) continue;
            modified = stat.mtimeMs;
        } catch {
            continue;
        }
        const read = readJson(join(folder, file));
        if (read.absent) continue;
        const fields = read.error ? null : waitFieldsOf(read.value, name);
        if (fields) {
            waits.push({ name, modified, ...fields, problem: null });
        } else {
            waits.push({ name, modified, wait: '', type: '', id: '', commit: '', after: 0, limitSeconds: 0, at: null, problem: 'wait unreadable' });
        }
    }
    waits.sort((a, b) => a.modified - b.modified || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return waits;
}
