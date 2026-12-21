// The manager's inputs: the list of repositories, a check's declaration, the
// requests waiting in the folder, the waits a session's plugin wrote, and,
// for a wait on a goal entry or an ask, the fleet's roster and one persona's
// store.
//
// `dir` is the record's folder, passed by the caller. This module only reads:
// it writes, moves and deletes no file, so a file it cannot use stays where it
// is for a person or a later pass to see.
//
// No function here throws to its caller on any state of the file system. A
// failure is a returned value, in the form each function states.

import { closeSync, fstatSync, openSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PULL_REQUEST_ID_FORM } from './pull-request-host.mjs';

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const COMMIT_RE = /^[0-9a-f]{40}$/;
const SCRIPT_PART_RE = /^[A-Za-z0-9._-]+$/;
const DEFAULT_LIMIT_SECONDS = 600;
const WAIT_RE = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
// A pull request's record id on either host, `<owner>/<repository>#<number>`
// on GitHub or `<organization>/<project>/<repository>#<number>` on Azure
// DevOps, as pull-request-host.mjs gives the form.
const PULL_RE = PULL_REQUEST_ID_FORM;
const TS_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
// A plan stem, the plan document's file name less `.md`, and a persona, a goal
// entry id or an ask id: the two parts of a plan's, an entry's or an ask's
// record id after the repository name or the persona.
const STEM_RE = /^[a-z0-9][a-z0-9_.-]*$/;
const PERSONA_PART_RE = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;
// The record's id form, which every whole id a wait names also holds.
const RECORD_ID_RE = /^[A-Za-z0-9_][A-Za-z0-9_./#-]*$/;
const ROSTER_PATH_RE = /^([A-Za-z]:|\/)/;
// A path that opens with two separators, each `/` or `\`, names another
// machine's share or a local device or long path. Opening a share signs in to
// that machine, so every path of the form is refused. Only the text is read,
// so the test comes before any open.
const NETWORK_PATH_RE = /^[/\\]{2}/;
// The persona store's file name, in the working folder the roster gives.
const STORE_FILENAME = '.agentic-personas.json';
const ROSTER_MAX_BYTES = 4194304;
const STORE_MAX_BYTES = 67108864;

const nameOfLength = (x, max) => typeof x === 'string' && x.length >= 1 && x.length <= max && NAME_RE.test(x);
const isCheckId = (x) => nameOfLength(x, 40);
const isRepoName = (x) => nameOfLength(x, 40) && x !== 'request';
const isRequestName = (x) => nameOfLength(x, 60);
const isCommit = (x) => typeof x === 'string' && COMMIT_RE.test(x);
const isWaitName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 120 && WAIT_RE.test(x);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');
const isStem = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 100 && STEM_RE.test(x);
const isPersonaPart = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 60 && PERSONA_PART_RE.test(x);
const sameText = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

// The file's text, read only where it holds at most `max` bytes. A file past
// the size throws, as a read that fails does.
function readCapped(file, max) {
    const fd = openSync(file, 'r');
    try {
        if (fstatSync(fd).size > max) throw new Error('past ' + max + ' bytes');
        const bytes = readFileSync(fd);
        if (bytes.length > max) throw new Error('past ' + max + ' bytes');
        return bytes.toString('utf8');
    } finally {
        closeSync(fd);
    }
}

// The file's text parsed as JSON, `{ absent: true }` where it does not exist,
// or `{ error }` for any other fault. With `bom` set, one leading byte order
// mark is dropped first, since a person's editor may write one. With `max`
// set, a file of more bytes than that is a fault.
function readJson(file, bom, max) {
    let text;
    try {
        text = typeof max === 'number' ? readCapped(file, max) : readFileSync(file, 'utf8');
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

// The fleet roster's path, the `roster` key of `repos.json`:
// `{ roster, problem }`. The path is 1 to 260 characters and opens with a drive
// letter and a colon or with one `/` that no second `/` or `\` follows, since a
// path that opens with two separators can name another machine. An absent
// file or key is `no roster`. A file that will not read or parse, such as one
// an editor is saving, may read on the next try, so it is `roster unreadable`,
// a problem a later read can mend. A file that will not read or parses to
// anything but one object of the version is `roster unreadable`, as reposOf
// calls such a file whole, since a later read of the mended file may name the
// roster. A roster value off the form is `roster path unreadable`. reposOf
// ignores the key.
export function rosterOf(dir) {
    const read = readJson(join(dir, 'repos.json'), true);
    if (read.absent) return { roster: null, problem: 'no roster' };
    const doc = read.value;
    if (read.error || !isObject(doc) || doc.v !== 1) return { roster: null, problem: 'roster unreadable' };
    if (!Object.hasOwn(doc, 'roster')) return { roster: null, problem: 'no roster' };
    const roster = doc.roster;
    if (typeof roster !== 'string' || roster.length < 1 || roster.length > 260 || !ROSTER_PATH_RE.test(roster) || NETWORK_PATH_RE.test(roster)) {
        return { roster: null, problem: 'roster path unreadable' };
    }
    return { roster, problem: null };
}

// The path of `persona`'s store: `{ file, problem }`. The roster is one JSON
// array of at most ROSTER_MAX_BYTES, whose entries carry `name` and `workdir`.
// Exactly one entry must hold a text `name` equal to `persona` without regard
// to case and a text `workdir`, so two entries whose names differ in case
// alone name no store. The plugin's own fleet reader trims `workdir` and drops
// its trailing `/` or `\`, and the same is done here, so both find one store
// path. A `workdir` that is empty once trimmed names no folder. A roster file
// path, or a trimmed `workdir`, that opens with two separators can name another
// machine and is `roster path unreadable`, refused before it is opened.
export function storeFileOf(rosterFile, persona) {
    if (typeof rosterFile !== 'string' || rosterFile === '') return { file: null, problem: 'roster unreadable' };
    if (NETWORK_PATH_RE.test(rosterFile)) return { file: null, problem: 'roster path unreadable' };
    const read = readJson(rosterFile, true, ROSTER_MAX_BYTES);
    if (read.absent || read.error || !Array.isArray(read.value)) return { file: null, problem: 'roster unreadable' };
    const workDirOf = (e) => (typeof e.workdir === 'string' ? e.workdir.trim() : '');
    const matches = read.value.filter((e) => isObject(e) && sameText(e.name, persona) && workDirOf(e) !== '');
    if (matches.length !== 1) return { file: null, problem: 'not in the roster' };
    if (NETWORK_PATH_RE.test(workDirOf(matches[0]))) return { file: null, problem: 'roster path unreadable' };
    // The path is `<workdir>/<file>`, as the fleet reader forms it, so a root
    // folder such as `/` or `C:\` stays absolute once its separator is gone.
    const workdir = workDirOf(matches[0]).replace(/[/\\]+$/, '');
    return { file: join(workdir + '/', STORE_FILENAME), problem: null };
}

// The statuses in `persona`'s state in the store `file`, one JSON object of at
// most STORE_MAX_BYTES keyed by persona name: `{ goals, asks }`. `asks` maps
// each ask's id to its status, and `goals` maps each goal's id to
// `{ status, top }`, where `top` is true for a goal directly under the one goal
// whose `parentId` is null. Null where the file is absent, past the size or
// off that shape, or where no key or more than one equals `persona` without
// regard to case. A session rewrites the store while it works, so null is an
// ordinary answer, never an end.
export function storeStateOf(file, persona) {
    if (typeof file !== 'string' || file === '') return null;
    const read = readJson(file, false, STORE_MAX_BYTES);
    if (read.absent || read.error || !isObject(read.value)) return null;
    const keys = Object.keys(read.value).filter((k) => sameText(k, persona));
    if (keys.length !== 1) return null;
    const state = read.value[keys[0]];
    if (!isObject(state) || !Array.isArray(state.goals) || !Array.isArray(state.asks)) return null;
    const goals = state.goals.filter((g) => isObject(g) && typeof g.id === 'string' && typeof g.status === 'string');
    const roots = state.goals.filter((g) => isObject(g) && g.parentId === null);
    const rootId = roots.length === 1 && typeof roots[0].id === 'string' ? roots[0].id : null;
    // fromEntries makes each id an own key, `__proto__` among them.
    return {
        goals: Object.fromEntries(goals.map((g) => [g.id, { status: g.status, top: rootId !== null && g.parentId === rootId }])),
        asks: Object.fromEntries(state.asks
            .filter((a) => isObject(a) && typeof a.id === 'string' && typeof a.status === 'string')
            .map((a) => [a.id, a.status]))
    };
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

// The closed list of things a wait names.
const WAIT_TYPES = ['check', 'pull-request', 'plan', 'goal-entry', 'ask'];

// The record id a wait of `type` names: `<repository>/<check>` for a check,
// `<owner>/<repository>#<number>` or `<organization>/<project>/<repository>#<number>`
// for a pull request, `<repository>/<plan stem>` for a plan, and
// `<persona>/<entry id>` or `<persona>/<ask id>` for a goal entry or an ask,
// each within the record's id form and 160 characters.
export function isWaitedId(type, id) {
    if (typeof id !== 'string' || id.length > 160 || !RECORD_ID_RE.test(id)) return false;
    if (type === 'pull-request') return PULL_RE.test(id);
    const parts = id.split('/');
    if (parts.length !== 2) return false;
    if (type === 'check') return isRepoName(parts[0]) && isCheckId(parts[1]);
    if (type === 'plan') return isRepoName(parts[0]) && isStem(parts[1]);
    return isPersonaPart(parts[0]) && isPersonaPart(parts[1]);
}

// The wait's fields, or null where one is off its form. Nine keys are read
// and every other key is ignored. Only a check's wait carries a commit and a
// sequence number to wait after; every other type's are '' and 0. `at` must
// be a real instant, written in the form toISOString gives.
function waitFieldsOf(doc, name) {
    if (!isObject(doc) || doc.v !== 1 || doc.wait !== name) return null;
    const { type, id, commit, after, limitSeconds, at } = doc;
    if (!WAIT_TYPES.includes(type)) return null;
    if (!isWaitedId(type, id)) return null;
    if (type === 'check' ? !isCommit(commit) : commit !== '') return null;
    if (!Number.isSafeInteger(after) || after < 0 || (type !== 'check' && after !== 0)) return null;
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
