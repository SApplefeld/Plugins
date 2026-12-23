// The manager's inputs: the list of repositories, a check's declaration, the
// requests waiting in the folder, the waits and the subscriptions a session's
// plugin wrote, and, for a wait on a goal entry or an ask, the fleet's roster
// and one persona's store.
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
// The most statements an exam's list holds, and the length each is under: the
// values of GOAL_DONE_MAX in hooks/roster.ts and of FREE_TEXT_MAX in
// hooks/text.ts, by which that roster holds a goal's done statements.
const EXAM_STATEMENTS_MAX = 20;
const EXAM_STATEMENT_CHARS = 2000;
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
const NOT_JSON = 'not JSON';
const SUBSCRIPTION_MAX_BYTES = 65536;
const STATE_SUFFIX = '.state.json';
const SUBSCRIPTION_ID_RE = /^([A-Za-z0-9_][A-Za-z0-9_-]{0,59})\.[0-9]{1,16}$/;
// The id of a claim's subscription, `<persona>.claim.<request name>`.
const CLAIM_ID_RE = /^([A-Za-z0-9_][A-Za-z0-9_-]{0,59})\.claim\.[a-z0-9][a-z0-9-]{0,39}-[0-9a-f]{12}$/;
const BRANCH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/;
// The types a subscription names, each with the outcomes it may name.
export const SUBSCRIPTION_OUTCOMES = {
    'check': ['pass', 'fail', 'broken', 'inconclusive'],
    'pull-request': ['ready', 'head-moved']
};
// The outcomes a claim's subscription names: the first two always, and the
// third where the session that wrote it knows the word.
export const CLAIM_OUTCOMES = ['fail', 'broken', 'inconclusive'];

const nameOfLength = (x, max) => typeof x === 'string' && x.length >= 1 && x.length <= max && NAME_RE.test(x);
export const isCheckId = (x) => nameOfLength(x, 40);
export const isRepoName = (x) => nameOfLength(x, 40) && x !== 'request';
const isRequestName = (x) => nameOfLength(x, 60);
export const isCommit = (x) => typeof x === 'string' && COMMIT_RE.test(x);
const isWaitName = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 120 && WAIT_RE.test(x);
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const codeOf = (e) => (e && e.code ? e.code : 'EUNKNOWN');
const isStem = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 100 && STEM_RE.test(x);
export const isPersonaPart = (x) => typeof x === 'string' && x.length >= 1 && x.length <= 60 && PERSONA_PART_RE.test(x);
export const sameText = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

// The persona a standing subscription's id opens with, or null for an id off
// the form `<persona>.<digits>`.
export function personaOfSubscription(id) {
    const match = typeof id === 'string' ? SUBSCRIPTION_ID_RE.exec(id) : null;
    return match === null ? null : match[1];
}

// The persona the id of a claim's subscription opens with, or null for an id
// off that form.
export function personaOfClaim(id) {
    const match = typeof id === 'string' ? CLAIM_ID_RE.exec(id) : null;
    return match === null ? null : match[1];
}

// A request's name: the check id, a hyphen and the first 12 characters of the
// commit.
export const requestNameOf = (check, commit) => check + '-' + commit.slice(0, 12);

// The id of the subscription a persona's claim of a check on a commit has, the
// form claimSubscriptionOf in hooks/proven-done.ts gives it.
export const claimSubscriptionOf = (persona, check, commit) => persona + '.claim.' + requestNameOf(check, commit);

// The real instant a text in toISOString's form names, or null.
export function instantAt(text) {
    if (typeof text !== 'string' || !TS_RE.test(text)) return null;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) || date.toISOString() !== text ? null : date;
}

// The file's text, read only where it holds at most `max` bytes. A file past
// the size throws, as a read that fails does.
export function readCapped(file, max) {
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
export function readJson(file, bom, max) {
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
        return { error: NOT_JSON };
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
// `whole` true, so a caller can tell the two apart. `names` is every name the
// file lists, a left-out entry's among them, and is empty where the file is
// absent or bad.
export function reposOf(dir) {
    const read = readJson(join(dir, 'repos.json'), true);
    if (read.absent) return { repos: {}, names: [], problems: [], whole: false };
    const doc = read.value;
    if (read.error || !isObject(doc) || doc.v !== 1 || !isObject(doc.repos)) {
        return { repos: {}, names: [], problems: ['repos.json is unreadable: ' + (read.error || 'not the expected shape')], whole: true };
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
    return { repos, names: Object.keys(doc.repos), problems, whole: false };
}

// Every name `repos.json` lists, a name whose address reposOf leaves out among
// them: `{ names, problem }`. `names` is null, with the problem, where the file
// is absent or is not one whole valid file, so a caller that deletes what is
// not listed can tell an unread list from a list without the name.
export function repoNamesOf(dir) {
    const read = readJson(join(dir, 'repos.json'), true);
    if (read.absent) return { names: null, problem: 'repos.json is absent' };
    const doc = read.value;
    if (read.error || !isObject(doc) || doc.v !== 1 || !isObject(doc.repos)) return { names: null, problem: 'repos.json is unreadable' };
    return { names: Object.keys(doc.repos), problem: null };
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

// The objects the roster file holds: `{ entries, problem }`. The roster is one
// JSON array of at most ROSTER_MAX_BYTES, whose entries carry `name` and
// `workdir`. A path that opens with two separators can name another machine and
// is `roster path unreadable`, refused before it is opened. `entries` is empty
// where there is a problem, so a caller reads `problem` first.
export function rosterEntriesOf(rosterFile) {
    if (typeof rosterFile !== 'string' || rosterFile === '') return { entries: [], problem: 'roster unreadable' };
    if (NETWORK_PATH_RE.test(rosterFile)) return { entries: [], problem: 'roster path unreadable' };
    const read = readJson(rosterFile, true, ROSTER_MAX_BYTES);
    if (read.absent || read.error || !Array.isArray(read.value)) return { entries: [], problem: 'roster unreadable' };
    return { entries: read.value.filter(isObject), problem: null };
}

// The path of `persona`'s store by the roster file: `{ file, problem }`.
export function storeFileOf(rosterFile, persona) {
    const { entries, problem } = rosterEntriesOf(rosterFile);
    return problem === null ? storeFileIn(entries, persona) : { file: null, problem };
}

// The path of `persona`'s store by the roster's entries: `{ file, problem }`.
// Exactly one entry must hold a text `name` equal to `persona` without regard
// to case and a text `workdir`, so two entries whose names differ in case
// alone name no store. The plugin's own fleet reader trims `workdir` and drops
// its trailing `/` or `\`, and the same is done here, so both find one store
// path. A `workdir` that is empty once trimmed names no folder. A trimmed
// `workdir` that opens with two separators is `roster path unreadable`, as a
// roster file path of that form is.
export function storeFileIn(entries, persona) {
    const workDirOf = (e) => (typeof e.workdir === 'string' ? e.workdir.trim() : '');
    const matches = entries.filter((e) => sameText(e.name, persona) && workDirOf(e) !== '');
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

// A path of 1 to 200 characters, forward slashes only, each part of safe
// characters and none `.` or `..`, the last ending `ending`.
function isPathEnding(x, ending) {
    if (typeof x !== 'string' || x.length < 1 || x.length > 200) return false;
    const parts = x.split('/');
    for (const part of parts) {
        if (!SCRIPT_PART_RE.test(part) || part === '.' || part === '..') return false;
    }
    return parts[parts.length - 1].endsWith(ending);
}

// The path form of a check's script and of an exam's plan document.
// clean-copy.mjs checks each path it is handed with the same rule.
export const isScriptPath = (x) => isPathEnding(x, '.mjs');
export const isPlanPath = (x) => isPathEnding(x, '.md');

// A statement the judge rules on: one line of 1 to 500 characters, counted
// by code point as the claim tool counts them.
const isStatement = (x) => typeof x === 'string' && [...x].length >= 1 && [...x].length <= 500 && !/[\r\n]/.test(x);

// The list of done statements an exam holds: 1 to EXAM_STATEMENTS_MAX texts,
// each one line, not blank and under EXAM_STATEMENT_CHARS, counted as
// goalTextProblem in hooks/roster.ts counts them.
const isExamList = (x) => Array.isArray(x) && x.length >= 1 && x.length <= EXAM_STATEMENTS_MAX
    && x.every((text) => typeof text === 'string' && text.trim() !== '' && text.length < EXAM_STATEMENT_CHARS && !/[\r\n\u2028\u2029]/.test(text));

// `checks/<check>.json`. Eight keys are read and every other key is ignored. An
// absent or empty `script` is kept as '': the judge rules on that declaration's
// `statement`, which must then be one line of 1 to 500 characters. A
// declaration with a script is read whatever its `statement` holds. The
// returned `statement` is the key's value, or '' where the key is absent.
// `examPlan`, a plan document's path, and `examStatements`, a list of done
// statements, each make the declaration an exam. One declaration holds at most
// one of them, and none beside a script. An exam's `statement` holds the same
// form, and the judge rules on the exam and not on it. The returned declaration
// has either key only where the file holds it.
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
    const declaration = { check, repo: doc.repo, commit: doc.commit, script, limitSeconds, statement };
    const plan = Object.hasOwn(doc, 'examPlan');
    const list = Object.hasOwn(doc, 'examStatements');
    if ((plan || list) && (script !== '' || (plan && list))) return unreadable;
    if (plan) {
        if (!isPlanPath(doc.examPlan)) return unreadable;
        declaration.examPlan = doc.examPlan;
    }
    if (list) {
        if (!isExamList(doc.examStatements)) return unreadable;
        declaration.examStatements = doc.examStatements;
    }
    return { declaration, problem: null };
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
// A pull request's wait may name one outcome to end on, `ready`, beside merged
// and closed, which end every such wait.
const isOutcomeList = (x) => Array.isArray(x) && x.length === 1 && x[0] === 'ready';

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
// and every other key, `by` among them, is ignored. Only a check's wait
// carries a commit and a sequence number to wait after; every other type's are
// '' and 0. `at` must be a real instant, written in the form toISOString
// gives. The file may leave `outcomes` out, which reads as an empty list, and
// only a pull request's wait may hold it, as the list of the one word `ready`.
function waitFieldsOf(doc, name) {
    if (!isObject(doc) || doc.v !== 1 || doc.wait !== name) return null;
    const { type, id, commit, after, limitSeconds, at } = doc;
    if (!WAIT_TYPES.includes(type)) return null;
    if (!isWaitedId(type, id)) return null;
    if (type === 'check' ? !isCommit(commit) : commit !== '') return null;
    if (!Number.isSafeInteger(after) || after < 0 || (type !== 'check' && after !== 0)) return null;
    if (!Number.isInteger(limitSeconds) || limitSeconds < 60 || limitSeconds > 604800) return null;
    const date = instantAt(at);
    if (date === null) return null;
    const named = Object.hasOwn(doc, 'outcomes');
    if (named && (type !== 'pull-request' || !isOutcomeList(doc.outcomes))) return null;
    return { wait: name, type, id, commit, after, limitSeconds, at: date, outcomes: named ? doc.outcomes : [] };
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
            waits.push({ name, modified, wait: '', type: '', id: '', commit: '', after: 0, limitSeconds: 0, at: null, outcomes: [], problem: 'wait unreadable' });
        }
    }
    waits.sort((a, b) => a.modified - b.modified || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return waits;
}

// The persona a subscription file's name opens with, in either form of a
// name, or null for a name off both.
export const personaOfFile = (name) => personaOfSubscription(name) ?? personaOfClaim(name);

// A subscription's fields with its `kind`, or null where one is off its form.
// A name in the claim's form is a subscription of one use, `claim`: a `check`
// subscription to CLAIM_OUTCOMES that also holds the `check` and the `commit`
// its name is formed from. Any other is `standing`. Every key the form does
// not name is ignored.
function subscriptionFieldsOf(doc, name) {
    if (!isObject(doc) || doc.v !== 1 || doc.subscription !== name) return null;
    const { persona, type, repo, branch, outcomes, check, commit } = doc;
    if (personaOfFile(name) === null || persona !== personaOfFile(name)) return null;
    if (typeof type !== 'string' || !Object.hasOwn(SUBSCRIPTION_OUTCOMES, type) || !isRepoName(repo)) return null;
    if (type === 'check' ? branch !== '' : typeof branch !== 'string' || !BRANCH_RE.test(branch)) return null;
    if (!Array.isArray(outcomes) || outcomes.length === 0 || new Set(outcomes).size !== outcomes.length) return null;
    if (!outcomes.every((word) => SUBSCRIPTION_OUTCOMES[type].includes(word))) return null;
    const at = instantAt(doc.at);
    if (at === null) return null;
    if (personaOfClaim(name) === null) return { kind: 'standing', persona, type, repo, branch, outcomes, at };
    if (type !== 'check' || !outcomes.includes('fail') || !outcomes.includes('broken') || !outcomes.every((word) => CLAIM_OUTCOMES.includes(word))) return null;
    if (!isCheckId(check) || !isCommit(commit) || name !== claimSubscriptionOf(persona, check, commit)) return null;
    return { kind: 'claim', persona, type, repo, branch, outcomes, check, commit, at };
}

// True for a removal mark, the form a session writes over a standing file
// to remove it: `v` 1, `subscription`, `persona` and `removed` true, and no
// other key.
function isRemovalMark(doc, name) {
    return isObject(doc) && Object.keys(doc).length === 4 && doc.v === 1 && doc.subscription === name
        && doc.removed === true && doc.persona === personaOfSubscription(name);
}

// The files of `subscriptions/`: `{ listed, files, orphans }`. `listed` is
// false where the folder exists and will not list. `files` holds every
// `<name>.json` that is no state file, oldest first by modified time and then
// by name, each with its `name`, its `modified` time and its `kind`:
// `standing` or `claim`, with the subscription's fields, `mark` for a removal
// mark, `off` for a file off its form, its name included, and `unread` for a
// file whose read failed, which says nothing of its form. `orphans` holds the
// name of each `<name>.state.json` with no `<name>.json` beside it.
export function subscriptionsOf(dir) {
    const folder = join(dir, 'subscriptions');
    let names;
    try {
        names = readdirSync(folder);
    } catch (e) {
        return { listed: codeOf(e) === 'ENOENT', files: [], orphans: [] };
    }
    const orphans = names.filter((n) => n.endsWith(STATE_SUFFIX))
        .map((n) => n.slice(0, -STATE_SUFFIX.length))
        .filter((name) => !names.includes(name + '.json'));
    const files = [];
    for (const file of names) {
        if (!file.endsWith('.json') || file.endsWith(STATE_SUFFIX)) continue;
        const name = file.slice(0, -'.json'.length);
        let stat;
        try {
            stat = statSync(join(folder, file));
        } catch {
            continue;
        }
        if (!stat.isFile()) continue;
        const entry = { name, modified: stat.mtimeMs, kind: 'off' };
        files.push(entry);
        if (stat.size > SUBSCRIPTION_MAX_BYTES) continue;
        const read = readJson(join(folder, file), false, SUBSCRIPTION_MAX_BYTES);
        if (read.absent) {
            files.pop();
        } else if (read.error) {
            if (read.error !== NOT_JSON) entry.kind = 'unread';
        } else if (isRemovalMark(read.value, name)) {
            entry.kind = 'mark';
        } else {
            const fields = subscriptionFieldsOf(read.value, name);
            if (fields) Object.assign(entry, fields);
        }
    }
    files.sort((a, b) => a.modified - b.modified || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return { listed: true, files, orphans };
}

// The count of subscription files in `subscriptions/`, by the name form of a
// standing subscription, whatever each file holds. No file is opened.
export function subscriptionsCountOf(dir) {
    try {
        return readdirSync(join(dir, 'subscriptions'))
            .filter((n) => n.endsWith('.json') && personaOfSubscription(n.slice(0, -'.json'.length)) !== null).length;
    } catch {
        return 0;
    }
}
