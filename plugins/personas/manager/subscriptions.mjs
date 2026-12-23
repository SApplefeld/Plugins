// Serves the subscriptions: each file a session's plugin wrote in
// `subscriptions/` names a kind of thing, a listed repository and outcomes, and
// each new match becomes one line of the subscriber's mailbox,
// `wakes/<persona>.jsonl`. A standing subscription stays after a match. A
// claim's is of one use: it waits on the verdict of one check on one commit,
// and goes with it.
//
// `dir` is the record's folder, passed by the caller. The sweep in waits.mjs
// calls openSubscriptions first, then checkPass over the record's lines, then
// readBranch where a subscribed branch takes the sweep's one host read, and
// closeSubscriptions last. This module imports no record writer: readBranch is
// handed `append`, as the sweep wraps it.
//
// The files it writes are the mailboxes, each standing subscription's
// `<subscription id>.state.json` and `branch-reads.json`, the time each
// subscribed branch was last read. It deletes a subscription file only by a
// rule stated here, and it reads `wakes/<persona>.jsonl.ack.jsonl`, the ids the
// session delivered, and never writes it. Any process of the account can write
// in the folder, so every field read is held to its form before it is used, and
// a name is joined to a path only after its form test or as the folder listed
// it. A read that fails is never taken as an empty file: a mailbox read as
// empty would be delivered twice, and a list read as empty would delete.
//
// Every file system call is guarded, and a failure is a text in the sweep's
// `problems`.

import { appendFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { remoteAddressOf } from './pull-request-host.mjs';
import { instantOf, readTimesOf, removeFile, writeText, writeWhole } from './waits.mjs';
import {
    CLAIM_OUTCOMES, SUBSCRIPTION_OUTCOMES, claimSubscriptionOf, instantAt, isCheckId, isCommit, isPersonaPart, isRepoName, isWaitedId,
    personaOfClaim, personaOfFile, readCapped, readJson, repoNamesOf, reposOf, requestNameOf, rosterEntriesOf, rosterOf, sameText,
    storeFileIn, subscriptionsOf
} from './work.mjs';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const OFF_FORM_GRACE_MS = MINUTE_MS;
const REWRITE_EVERY_MS = HOUR_MS;
const LINE_KEPT_MS = 7 * DAY_MS;
const IDLE_MS = 30 * DAY_MS;
// A claim's request expires at the first daily step past 7 days, so by this
// age a verdict is owed only where the request still stands.
const CLAIM_KEPT_MS = 8 * DAY_MS;
// The most subscriptions served, counted apart for each kind.
const MAX_SERVED = { standing: 8, claim: 64 };
const FILE_MAX_BYTES = 16 * 1024 * 1024;
const NUMBER_MAX = 999999999;
const LINE_KEYS = ['v', 'id', 'subscription', 'type', 'repo', 'thing', 'outcome', 'commit', 'ts'];
const BOX_SUFFIX = '.jsonl';
const ACK_SUFFIX = '.jsonl.ack.jsonl';
const NUMBER_RE = /^[1-9][0-9]{0,8}$/;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isNumber = (x) => Number.isInteger(x) && x >= 1 && x <= NUMBER_MAX;
const isStamp = (x) => x === '' || instantAt(x) !== null;
const boxFile = (ctx, persona) => join(ctx.dir, 'wakes', persona + BOX_SUFFIX);
const stamp = (ctx) => instantOf(ctx.now).toISOString();

// Adds a text to the sweep's problems where they do not hold it yet, since one
// sweep can meet the same fault in more than one step.
function note(ctx, text) {
    if (!ctx.out.problems.includes(text)) ctx.out.problems.push(text);
}

// --- The state file ---

// One standing subscription's state: `{ absent, value }`, `value` a state that
// holds nothing where the file is absent. Null, with a problem, where the file
// will not read or is off its form: the subscription then takes no step this
// sweep, since a state read as empty would fire again for what it has
// delivered. A caller that does not know the subscription's type gives none,
// and the file is held to the `pull-request` form where it has `pairs` and to
// the `check` form where it has none.
function stateOf(ctx, id, type) {
    const read = readJson(join(ctx.dir, 'subscriptions', id + '.state.json'), false, FILE_MAX_BYTES);
    if (read.absent) return { absent: true, value: { v: 1, firedAt: '', ackedAt: '', ...(type === 'check' ? {} : { pairs: [], drafts: [] }) } };
    const doc = read.value;
    const isCheck = type === undefined ? !isObject(doc) || !Object.hasOwn(doc, 'pairs') : type === 'check';
    const ownForm = (isCheck
        ? (x) => !Object.hasOwn(x, 'after') || (Number.isSafeInteger(x.after) && x.after >= 0)
        : (x) => Array.isArray(x.pairs) && x.pairs.every((p) => isObject(p) && isNumber(p.number) && isCommit(p.commit) && typeof p.mailed === 'boolean')
            && Array.isArray(x.drafts) && x.drafts.every(isNumber));
    if (!read.error && isObject(doc) && doc.v === 1 && isStamp(doc.firedAt) && isStamp(doc.ackedAt) && ownForm(doc)) return { absent: false, value: doc };
    note(ctx, 'state of subscription ' + id + ' will not read');
    return null;
}

function writeState(ctx, id, value) {
    if (writeWhole(join(ctx.dir, 'subscriptions'), id + '.state.json', value)) return true;
    note(ctx, 'state of subscription ' + id + ' not written');
    return false;
}

// --- The mailbox ---

// The text of a file under `wakes/`, '' where it is absent, or null, with a
// problem, where it will not read.
function wakesText(ctx, persona, suffix) {
    try {
        return readCapped(join(ctx.dir, 'wakes', persona + suffix), FILE_MAX_BYTES);
    } catch (e) {
        if (e && e.code === 'ENOENT') return '';
        note(ctx, 'wakes/' + persona + suffix + ' will not read');
        return null;
    }
}

function parsed(row) {
    try {
        const value = JSON.parse(row);
        return isObject(value) ? value : null;
    } catch {
        return null;
    }
}

// One row of `persona`'s mailbox as the line it holds, or null where it is off
// the form. The id is formed from the line's own fields, so a line whose id
// names another thing is off the form. A check line's commit is '' where the
// record's line holds none. A claim's line is a `check` line of an outcome the
// claim asked for, with the check and the commit its subscription's id gives.
function mailboxLineOf(row, persona) {
    const line = parsed(row);
    if (line === null || Object.keys(line).length !== LINE_KEYS.length || !LINE_KEYS.every((key) => Object.hasOwn(line, key))) return null;
    const { id, subscription, type, thing, outcome, commit } = line;
    if (line.v !== 1 || !sameText(personaOfFile(subscription), persona) || !isRepoName(line.repo) || instantAt(line.ts) === null) return null;
    if (personaOfClaim(subscription) !== null) {
        if (type !== 'check' || !CLAIM_OUTCOMES.includes(outcome) || !isCheckId(thing) || !isCommit(commit)) return null;
        if (subscription !== claimSubscriptionOf(personaOfClaim(subscription), thing, commit)) return null;
    }
    if (type === 'subscription') return thing === '' && commit === '' && outcome === 'removed' && id === subscription + '.removed' ? line : null;
    if (typeof type !== 'string' || !Object.hasOwn(SUBSCRIPTION_OUTCOMES, type) || !SUBSCRIPTION_OUTCOMES[type].includes(outcome)) return null;
    if (type === 'pull-request') {
        return typeof thing === 'string' && NUMBER_RE.test(thing) && isCommit(commit) && id === pullSuffix(subscription, thing, commit) ? line : null;
    }
    if (!isCheckId(thing) || (commit !== '' && !isCommit(commit)) || typeof id !== 'string' || !id.startsWith(subscription + '.')) return null;
    const seq = id.slice(subscription.length + 1);
    return /^[1-9][0-9]{0,15}$/.test(seq) && Number.isSafeInteger(Number(seq)) ? line : null;
}

const pullSuffix = (subscription, number, commit) => subscription + '.' + number + '.' + commit.slice(0, 12);

// The ids the session's ack file holds, or null where it will not read.
function ackedOf(ctx, persona) {
    const text = wakesText(ctx, persona, ACK_SUFFIX);
    if (text === null) return null;
    return new Set(text.split('\n').map(parsed).filter((x) => x !== null && typeof x.id === 'string').map((x) => x.id));
}

// What stands in a persona's mailbox: `{ ids, midLine }`, the ids its lines and
// its ack file hold, and whether its last line was cut short. Null where either
// file will not read. Read once a sweep and dropped when the file is rewritten.
function boxOf(ctx, persona) {
    if (!ctx.boxes.has(persona)) {
        const text = wakesText(ctx, persona, BOX_SUFFIX);
        const ids = text === null ? null : ackedOf(ctx, persona);
        if (ids !== null) {
            for (const row of text.split('\n')) {
                const line = mailboxLineOf(row, persona);
                if (line !== null) ids.add(line.id);
            }
        }
        ctx.boxes.set(persona, ids === null ? null : { ids, midLine: text !== '' && !text.endsWith('\n') });
    }
    return ctx.boxes.get(persona);
}

// Appends one mailbox line unless its id already stands in the mailbox or the
// ack file. True where the line stands.
function deliver(ctx, sub, id, fields) {
    const box = boxOf(ctx, sub.persona);
    if (box === null) return false;
    if (box.ids.has(id)) return true;
    const line = { v: 1, id, subscription: sub.name, type: fields.type, repo: sub.repo, thing: fields.thing, outcome: fields.outcome, commit: fields.commit, ts: stamp(ctx) };
    try {
        mkdirSync(join(ctx.dir, 'wakes'), { recursive: true });
        // A line a crash cut short keeps its own text line.
        appendFileSync(boxFile(ctx, sub.persona), (box.midLine ? '\n' : '') + JSON.stringify(line) + '\n');
    } catch {
        ctx.boxes.delete(sub.persona);
        note(ctx, 'wakes/' + sub.persona + BOX_SUFFIX + ' not written');
        return false;
    }
    box.ids.add(id);
    box.midLine = false;
    ctx.appended.add(sub.persona);
    return true;
}

// Writes a persona's mailbox whole without its acked lines, its lines older
// than LINE_KEPT_MS, its lines off their form and every line of the
// subscription `gone`. True where the file is written, deleted for want of any
// line, or absent.
//
// The states are written first: `ackedAt` where an acked line goes, and the
// pair of an unread `pull-request` line taken out, so the next list read fires
// again. Where that line names `ready`, each pair of its number that was never
// mailed goes too. A state that will not take its change keeps its lines, since
// a line gone with its pair still held is a wake nobody gets.
function rewriteBox(ctx, persona, gone) {
    const text = wakesText(ctx, persona, BOX_SUFFIX);
    const acked = text === null ? null : ackedOf(ctx, persona);
    if (acked === null) return false;
    if (text === '') return true;
    const at = instantOf(ctx.now).getTime();
    const kept = [];
    const leaving = new Map();
    for (const row of text.split('\n')) {
        if (/^\s*$/.test(row)) continue;
        const line = mailboxLineOf(row, persona);
        if (line === null) {
            note(ctx, 'wakes/' + persona + BOX_SUFFIX + ': a line off its form dropped');
            continue;
        }
        if (line.subscription === gone) continue;
        const entry = { row, line, acked: acked.has(line.id) };
        if (!entry.acked && at - Date.parse(line.ts) <= LINE_KEPT_MS) {
            kept.push(entry);
            continue;
        }
        if (!leaving.has(line.subscription)) leaving.set(line.subscription, []);
        leaving.get(line.subscription).push(entry);
    }
    for (const [id, entries] of leaving) {
        if (!settleState(ctx, id, entries)) {
            kept.push(...entries);
            continue;
        }
        for (const { line } of entries.filter((e) => !e.acked)) note(ctx, 'unread line dropped after 7 days: ' + line.id);
    }
    const written = kept.length === 0
        ? removeFile(boxFile(ctx, persona))
        : writeText(join(ctx.dir, 'wakes'), persona + BOX_SUFFIX, kept.map((e) => e.row + '\n').join(''));
    ctx.boxes.delete(persona);
    if (!written) note(ctx, 'wakes/' + persona + BOX_SUFFIX + ' not written');
    return written;
}

// Writes what a subscription's leaving mailbox lines change in its state. True
// where it is written or there is nothing to change, a state file that is
// absent, as a removed subscription's is, among them. The state file says which
// type the subscription is, and a line of another type changes nothing.
function settleState(ctx, id, entries) {
    if (entries.every((e) => e.line.type === 'subscription')) return true;
    const state = stateOf(ctx, id);
    if (state === null) return false;
    const type = Object.hasOwn(state.value, 'pairs') ? 'pull-request' : 'check';
    const own = entries.filter((e) => e.line.type === type);
    const unread = type === 'check' ? [] : own.filter((e) => !e.acked).map((e) => e.line);
    const anyAcked = own.some((e) => e.acked);
    if (state.absent || (!anyAcked && unread.length === 0)) return true;
    const value = { ...state.value };
    if (anyAcked) value.ackedAt = stamp(ctx);
    if (unread.length > 0) {
        // A pair never mailed goes with a `ready` line of its number, since it
        // would hold back the `ready` the subscriber never read.
        value.pairs = value.pairs.filter((p) => !unread.some((l) => Number(l.thing) === p.number
            && (l.commit === p.commit || (l.outcome === 'ready' && !p.mailed))));
        // An older pair of the number would make the next read rule
        // `head-moved`, so a number whose newest dropped line is `ready` joins
        // `drafts`, which rules `ready`.
        const newest = new Map(unread.map((l) => [Number(l.thing), l.outcome]));
        value.drafts = [...new Set([...value.drafts, ...[...newest.keys()].filter((n) => newest.get(n) === 'ready')])];
    }
    return writeState(ctx, id, value);
}

// The personas a file of `wakes/` names, by its mailbox or its ack file.
function boxPersonasOf(ctx) {
    let names;
    try {
        names = readdirSync(join(ctx.dir, 'wakes'));
    } catch (e) {
        if (!e || e.code !== 'ENOENT') note(ctx, 'wakes/ could not be listed');
        return [];
    }
    const personas = names.map((n) => (n.endsWith(ACK_SUFFIX) ? n.slice(0, -ACK_SUFFIX.length) : n.endsWith(BOX_SUFFIX) ? n.slice(0, -BOX_SUFFIX.length) : ''));
    return [...new Set(personas.filter(isPersonaPart))];
}

// --- The subscription's exits ---

// Deletes a subscription's file and then its state file, so a delete that
// stops between the two leaves a state file the next sweep deletes. The
// subscription is served no further this sweep.
function removeSubscription(ctx, id) {
    ctx.subs = ctx.subs.filter((s) => s.name !== id);
    const folder = join(ctx.dir, 'subscriptions');
    if (!removeFile(join(folder, id + '.json')) || !removeFile(join(folder, id + '.state.json'))) note(ctx, 'subscription ' + id + ' could not be deleted');
}

// Every persona whose name no entry of the roster read whole holds loses its
// subscriptions, its mailbox and its ack file. The fleet reader trims an
// entry's name, so a name is trimmed here too. A persona any entry names keeps
// them, with a problem where two entries or more name it, whatever folder each
// gives, or where its one entry gives no folder or one storeFileIn refuses.
function endGonePersonas(ctx) {
    const personas = [...new Set([...ctx.subs.map((s) => s.persona), ...boxPersonasOf(ctx)])];
    if (personas.length === 0) return;
    const named = rosterOf(ctx.dir);
    const { entries, problem } = named.problem ? { entries: [], problem: named.problem } : rosterEntriesOf(named.roster);
    if (problem) {
        note(ctx, 'subscriptions: ' + problem + ', so none is removed for its persona');
        return;
    }
    for (const persona of personas) {
        const holders = entries.filter((e) => typeof e.name === 'string' && sameText(e.name.trim(), persona));
        if (holders.length > 0) {
            const store = storeFileIn([{ name: persona, workdir: holders[0].workdir }], persona);
            const fault = holders.length > 1 ? 'the roster names ' + persona + ' in more than one entry'
                : store.problem === 'not in the roster' ? 'the roster entry of ' + persona + ' gives no folder'
                    : store.problem && 'the roster entry of ' + persona + ' gives a folder path that is refused';
            if (fault !== null) note(ctx, 'subscriptions: ' + fault + ', so none is removed for its persona');
            continue;
        }
        for (const sub of ctx.subs.filter((s) => s.persona === persona)) removeSubscription(ctx, sub.name);
        if (!removeFile(boxFile(ctx, persona)) || !removeFile(join(ctx.dir, 'wakes', persona + ACK_SUFFIX))) note(ctx, 'wakes of ' + persona + ' could not be deleted');
    }
}

// A subscription on a repository `repos.json` does not name goes, with its
// mailbox lines, which go first since the file is what brings a later sweep
// back to them. A name whose address reposOf leaves out is still named, so its
// subscription stays, with a problem. A claim's subscription stays too: its
// request reads broken on such a repository, and that result is still owed.
function endUnlistedRepos(ctx) {
    const standing = ctx.subs.filter((s) => s.kind === 'standing');
    if (standing.length === 0) return;
    const { names, problem } = repoNamesOf(ctx.dir);
    if (problem) {
        note(ctx, 'subscriptions: ' + problem + ', so none is removed for its repository');
        return;
    }
    const { repos } = reposOf(ctx.dir);
    for (const sub of standing) {
        if (Object.hasOwn(repos, sub.repo)) sub.address = repos[sub.repo];
        else if (names.includes(sub.repo)) note(ctx, 'subscription ' + sub.name + ': no address for its repository');
        else if (rewriteBox(ctx, sub.persona, sub.name)) removeSubscription(ctx, sub.name);
    }
}

// A standing subscription with no acked line in IDLE_MS goes, and its owner
// gets one line that says so. A subscription never acked counts from its start
// or its file's write, whichever is earlier, so an `at` ahead of the write
// cannot hold a file. The mailbox is rewritten before the ruling, since an ack
// reaches the state only there and an ack of the last hour may not have.
function endIdle(ctx) {
    const isIdle = (sub) => {
        const state = stateOf(ctx, sub.name, sub.type);
        if (state === null) return false;
        const last = state.value.ackedAt === '' ? Math.min(sub.at.getTime(), sub.modified) : Date.parse(state.value.ackedAt);
        return instantOf(ctx.now).getTime() - last > IDLE_MS;
    };
    for (const sub of ctx.subs) {
        if (sub.kind !== 'standing' || !isIdle(sub) || !rewriteBox(ctx, sub.persona) || !isIdle(sub)) continue;
        if (deliver(ctx, sub, sub.name + '.removed', { type: 'subscription', thing: '', outcome: 'removed', commit: '' })) removeSubscription(ctx, sub.name);
    }
}

// --- The branches ---

// A pull request's record id on the repository a parsed address names.
const recordIdOf = (place, number) => (place.host === 'github'
    ? place.owner + '/' + place.repo
    : place.org + '/' + place.project + '/' + place.repo) + '#' + number;

// The subscribed branches a list read can be made for, by `<repository>
// <branch>`: `{ key, place, address, branch, subs }`. A repository whose
// address is on neither host, or whose names give no record id at the longest
// number, is left out with a problem for each subscription, so it takes no
// host read.
function branchesOf(ctx) {
    const branches = new Map();
    for (const sub of ctx.subs) {
        if (sub.type !== 'pull-request' || sub.address === undefined) continue;
        const place = remoteAddressOf(sub.address);
        if (place === null || !isWaitedId('pull-request', recordIdOf(place, NUMBER_MAX))) {
            note(ctx, 'subscription ' + sub.name + ': its repository\'s address gives no pull request id');
            continue;
        }
        const key = sub.repo + ' ' + sub.branch;
        if (!branches.has(key)) branches.set(key, { key, place, address: sub.address, branch: sub.branch, subs: [] });
        branches.get(key).subs.push(sub);
    }
    return branches;
}

// Writes `branch-reads.json` whole with a time for each branch a subscription
// names, `now` for the branch `read`. It is written only where a branch was
// read or where it holds one to drop. A subscription file that will not read may
// name any branch, so no time is dropped on a sweep that met one.
function writeBranchReads(ctx, read) {
    const times = readTimesOf(ctx.dir, 'branch-reads.json');
    const kept = new Set(ctx.subs.filter((s) => s.type === 'pull-request').map((s) => s.repo + ' ' + s.branch));
    if (ctx.anyUnread) for (const key of times.keys()) kept.add(key);
    if (read === null && [...times.keys()].every((key) => kept.has(key))) return;
    const value = {};
    for (const key of kept) {
        if (key === read) value[key] = stamp(ctx);
        else if (times.has(key)) value[key] = times.get(key).ts;
    }
    if (!writeWhole(ctx.dir, 'branch-reads.json', { v: 1, read: value })) note(ctx, 'branch-reads.json not written');
}

// --- The sweep's calls ---

// Reads the subscription files and rules on each: a removal mark, a file off
// its form past its grace, a state file with no subscription, and a
// subscription whose persona, repository or use is gone are deleted. The
// result holds the subscriptions left to serve in `subs`, oldest first and at
// most MAX_SERVED of each kind. A file past the bound stays in the folder.
export function openSubscriptions(dir, now, options, out) {
    const ctx = { dir, now, options, out, subs: [], boxes: new Map(), appended: new Set() };
    const { listed, files, orphans } = subscriptionsOf(dir);
    ctx.anyUnread = files.some((f) => f.kind === 'unread');
    if (!listed) note(ctx, 'subscriptions/ could not be listed');
    for (const id of orphans) {
        if (!removeFile(join(dir, 'subscriptions', id + '.state.json'))) note(ctx, 'a state file with no subscription could not be deleted');
    }
    const at = instantOf(now).getTime();
    for (const file of files) {
        const named = personaOfFile(file.name) === null ? 'a file whose name is off its form' : file.name;
        if (file.kind === 'mark') {
            removeSubscription(ctx, file.name);
        } else if (file.kind === 'unread') {
            note(ctx, 'subscription will not read: ' + named);
        } else if (file.kind === 'off') {
            // The session's write is not one step, so a young file is left. A
            // time as far ahead of the clock is past the grace too.
            if (Math.abs(at - file.modified) < OFF_FORM_GRACE_MS) continue;
            note(ctx, 'subscription off its form' + (removeFile(join(dir, 'subscriptions', file.name + '.json')) ? '' : ' could not be deleted') + ': ' + named);
        } else if (ctx.subs.filter((s) => s.kind === file.kind).length < MAX_SERVED[file.kind]) {
            ctx.subs.push(file);
        } else {
            note(ctx, 'subscription past the bound of ' + MAX_SERVED[file.kind] + ' not served: ' + file.name);
        }
    }
    endGonePersonas(ctx);
    endUnlistedRepos(ctx);
    endIdle(ctx);
    if (listed) writeBranchReads(ctx, null);
    ctx.branches = branchesOf(ctx);
    return ctx;
}

// One mailbox line for each verdict line a `check` subscription names, out of
// `lines`, the record's counted lines in their order. The state's `after` is
// the last line judged. A line written before the subscription's start never
// counts. The state is written after each mailbox line, so a stop between the
// two finds the line's id standing and writes no second one. A claim's
// subscription is ruled by claimPass and has no state.
export function checkPass(ctx, lines) {
    for (const sub of ctx.subs) {
        if (sub.type !== 'check') continue;
        if (sub.kind === 'claim') {
            claimPass(ctx, sub, lines);
            continue;
        }
        const state = boxOf(ctx, sub.persona) === null ? null : stateOf(ctx, sub.name, sub.type);
        if (state === null) continue;
        const { value } = state;
        const after = Object.hasOwn(value, 'after') ? value.after : -1;
        const checkOf = (l) => (l.id.startsWith(sub.repo + '/') ? l.id.slice(sub.repo.length + 1) : '');
        const due = lines.filter((l) => l.type === 'check' && l.seq > after && Date.parse(l.ts) >= sub.at.getTime()
            && isCheckId(checkOf(l)) && sub.outcomes.includes(l.outcome));
        for (const l of due) {
            if (!deliver(ctx, sub, sub.name + '.' + l.seq, { type: 'check', thing: checkOf(l), outcome: l.outcome, commit: l.commit })) break;
            value.after = l.seq;
            value.firedAt = stamp(ctx);
            if (!writeState(ctx, sub.name, value)) break;
        }
        const newest = lines.length === 0 ? -1 : lines[lines.length - 1].seq;
        if (due.length === 0 && newest > after) writeState(ctx, sub.name, { ...value, after: newest });
    }
}

// Rules one claim's subscription by the first verdict on its check and commit
// at or after its start. The line may stand under the repository and the check
// at the claim's commit, or under the request's name, whatever commit that line
// holds, since a request that would not read gives none. An outcome the file
// names, a fail, a broken or an inconclusive result, is told and then the file
// goes, so a stop between the two finds the line's id standing. Any other, a
// pass among them, goes untold. Where the first is a broken line and the file
// names `inconclusive`, a line of that outcome is told in its place, since the
// manager writes both on a last start and that one closes the claim's plan.
//
// With no verdict, the file goes once CLAIM_KEPT_MS have passed since its start
// or its write, whichever is earlier, so an `at` ahead of the write cannot hold
// it. That is ruled only where the record gave a line, since a record that will
// not read at all may hold the verdict, and only where the request's file is
// gone, since a request that waits still owes one. Where one of the two record
// files will not read, the other's lines are ruled alone.
function claimPass(ctx, sub, lines) {
    const request = requestNameOf(sub.check, sub.commit);
    const verdicts = lines.filter((l) => l.type === 'check' && Date.parse(l.ts) >= sub.at.getTime()
        && ((l.id === sub.repo + '/' + sub.check && l.commit === sub.commit) || l.id === 'request/' + request));
    const isEnded = verdicts[0]?.outcome === 'broken' && sub.outcomes.includes('inconclusive');
    const verdict = (isEnded ? verdicts.find((l) => l.outcome === 'inconclusive') : undefined) ?? verdicts[0];
    if (verdict !== undefined) {
        const isTold = !sub.outcomes.includes(verdict.outcome)
            || deliver(ctx, sub, sub.name + '.' + verdict.seq, { type: 'check', thing: sub.check, outcome: verdict.outcome, commit: sub.commit });
        if (isTold) removeSubscription(ctx, sub.name);
        return;
    }
    if (lines.length === 0 || instantOf(ctx.now).getTime() - Math.min(sub.at.getTime(), sub.modified) <= CLAIM_KEPT_MS) return;
    if (isGone(join(ctx.dir, 'requests', request + '.json'))) removeSubscription(ctx, sub.name);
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

// The subscribed branch due for its list read: the one with no time first, then
// the one read longest ago, with its time in milliseconds as `read`. A time
// ahead of the clock counts as none, since it would hold the branch back until
// the clock passed it. Null where none is due.
export function dueBranchOf(ctx, at, everyMs) {
    if (ctx.branches.size === 0) return null;
    const times = readTimesOf(ctx.dir, 'branch-reads.json');
    let due = null;
    for (const branch of ctx.branches.values()) {
        const read = times.has(branch.key) && times.get(branch.key).ms <= at ? times.get(branch.key).ms : -Infinity;
        if (at - read >= everyMs && (due === null || read < due.read)) due = { ...branch, read };
    }
    return due;
}

// Reads one branch's open pull requests and fires each subscription on it. The
// branch takes its time before any fire and whether or not the read answered,
// so a host that fails is asked no more often than one that answers.
export async function readBranch(ctx, branch, lines, append) {
    let list;
    try {
        list = await ctx.options.readPullRequestList(branch.address, branch.branch);
    } catch {
        list = null;
    }
    writeBranchReads(ctx, branch.key);
    if (!Array.isArray(list)) {
        note(ctx, 'open pull requests not read for subscription ' + branch.subs.map((s) => s.name).join(', '));
        return;
    }
    // The lines that stand, with those this read appends, so two subscriptions
    // on one branch write one line for one event.
    const standing = new Set(lines.filter((l) => l.type === 'pull-request').map((l) => l.id + ' ' + l.outcome + ' ' + l.commit));
    for (const sub of branch.subs) firePulls(ctx, sub, branch.place, list, standing, append);
}

// Fires one subscription over a branch's list: for each pull request that is
// not a draft and whose number and commit the state does not hold as a pair,
// the record's line, then the mailbox line where the subscription names the
// outcome, then the state. A step that fails stops the subscription, and the
// next read starts again at the first step, where each line that stands is
// passed over.
//
// `drafts` holds the numbers last seen as drafts, and those whose unread
// `ready` line the rewrite dropped. Each is kept until the pull request is seen
// as no draft and that is written, so a step that failed does not turn a later
// `ready` into a `head-moved`.
//
// A pair's `mailed` says whether the subscriber has a mailbox line for it. It
// is false where the subscription does not name the outcome. Such a pair is
// released while its number is a draft's, whatever its commit, so the subscriber
// is told when the pull request is marked ready. A mailed pair stays, and fires
// nothing again.
function firePulls(ctx, sub, place, list, standing, append) {
    const state = boxOf(ctx, sub.persona) === null ? null : stateOf(ctx, sub.name, sub.type);
    if (state === null) return;
    const held = state.value;
    const isHeld = (p) => held.pairs.some((x) => x.number === p.number && x.commit === p.commit);
    const wasDraft = (p) => held.drafts.includes(p.number) && !isHeld(p);
    const value = {
        ...held,
        pairs: held.pairs.filter((x) => list.some((p) => p.number === x.number && (x.mailed || !p.draft))),
        drafts: list.filter((p) => p.draft || wasDraft(p)).map((p) => p.number)
    };
    if ((state.absent || JSON.stringify(value) !== JSON.stringify(held)) && !writeState(ctx, sub.name, value)) return;
    for (const p of list) {
        if (p.draft || isHeld(p)) continue;
        const outcome = value.drafts.includes(p.number) || !value.pairs.some((x) => x.number === p.number) ? 'ready' : 'head-moved';
        const id = recordIdOf(place, p.number);
        const event = id + ' ' + outcome + ' ' + p.commit;
        if (!standing.has(event)) {
            const refused = append({ type: 'pull-request', id, outcome, method: 'host', commit: p.commit, check: '', detail: '' });
            if (refused !== null) {
                note(ctx, refused);
                return;
            }
            standing.add(event);
        }
        const mailed = sub.outcomes.includes(outcome);
        if (mailed) {
            const number = String(p.number);
            if (!deliver(ctx, sub, pullSuffix(sub.name, number, p.commit), { type: 'pull-request', thing: number, outcome, commit: p.commit })) return;
            value.firedAt = stamp(ctx);
        }
        value.pairs = [...value.pairs, { number: p.number, commit: p.commit, mailed }];
        value.drafts = value.drafts.filter((n) => n !== p.number);
        if (!writeState(ctx, sub.name, value)) return;
    }
}

// Rewrites each mailbox this sweep appended to, and each one whose file is
// REWRITE_EVERY_MS from the clock or more, a mailbox whose persona holds no
// subscription now among them, since a line there may still be unread.
export function closeSubscriptions(ctx) {
    for (const persona of boxPersonasOf(ctx)) {
        let modified;
        try {
            modified = statSync(boxFile(ctx, persona)).mtimeMs;
        } catch {
            continue;
        }
        if (ctx.appended.has(persona) || Math.abs(instantOf(ctx.now).getTime() - modified) >= REWRITE_EVERY_MS) rewriteBox(ctx, persona);
    }
}
