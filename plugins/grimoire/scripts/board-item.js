#!/usr/bin/env node
// board-item: every act a session makes on a plan's item on its machine's
// DevOps board. No skill tells a session to call `az boards` itself.
//
//   node board-item.js resolve
//   node board-item.js create <plan> [--repo <name>] [--link <address>] [--print]
//   node board-item.js link <plan> --text <text>
//   node board-item.js comment <plan>|--item "<board> <id>" --text <text>
//   node board-item.js move <plan>|--item "<board> <id>" --to <word>
//   node board-item.js check <plan>|--item "<board> <id>" --expect <word>
//
// A word is started, ready, landed or abandoned.
//
// It prints one line to stdout and exits with its code:
//
//   0  board: ok <verb>, board: <name> from resolve, or board: none where the
//      machine has no board or the plan's line reads none
//   1  board: behind <id> <state>, or board: behind none for a plan with no
//      line, from check alone
//   2  board: foreign <the plan's board>, where the machine has a board and
//      the plan's item, or its owed line, is on another one; nothing is called
//   3  board: owed <verb>, where the board update could not be made: the
//      board was not reached, a text was refused, check met an owed line
//      naming this machine's board, the lane board answered but holds no
//      single row for the record's lane or no lane field, or the board
//      answered but its item type has no state for the item or the word,
//      which the board's owner can add
//   4  board: usage, for a usage fault, a plan path that is a symbolic link
//      among them
//
// A move's word follows the verb in its ok and owed lines. Under `create
// --print` the one line is the header line where the run would write one or
// leaves an owed line standing on a machine with no board, with the same exit
// code. Where it would write none, the one line is the status line: `board: ok
// create` for a plan already naming an item, `board: none` for a plan whose
// line reads none, `board: foreign <board>` for an owed line naming another
// board, and `board: usage` for a usage fault. One line of reason goes to
// stderr.
//
// The board is the machine's, never the account's. Two operator-tier records
// name it, read with `memq get <name> --operator --no-stamp`, the hostname
// lowercased: the switch `<hostname>-board-updates-granted`, which carries
// nothing, and the value record `machine-devops-board-<hostname>`, whose
// front matter names the machine and whose body holds four lines, `board:`,
// `organization:`, `project:` and `type:`. The body may also hold `assignee:`,
// the identity a new item is assigned to, and `team:`, `lane-board:` and
// `lane:` together, the team, its board and the row of that board a new item
// is placed in. Only a live record counts: a read that writes any stderr
// line, as memq does for an archived record or a snapshot copy, reads as not
// live, and one that prints nothing as absent. Either record absent or not
// live, a value record of another machine, any of the four lines absent,
// empty or malformed, any line repeated, an optional line present and empty
// or malformed, or one or two of the three lane lines alone leaves the
// machine with no board, and the reason names the line.
//
// Where the record names a lane, create reads the lane board for the name of
// the field it keeps a card's row in, and a read that fails or finds not
// exactly one row named the lane is the owed line, with no create call.
//
// The plan's header holds `Board Item: <board> <id>`, `Board Item: none` or
// `Board Item: owed <board>`, above its first `## ` heading, the owed line
// naming the board of the machine whose create failed. `create` writes it
// after the `Created:` line, or after the last header line where there is
// none, in the file's own line endings. `link`, `comment` and `move` on a
// plan with no line or with an owed line do create's steps first; `move --to
// abandoned` on a plan with no line writes `none` and calls nothing. An owed
// line naming another board is foreign, a machine with no board leaves an
// owed line as it stands, and a bare `owed` is not of the header's form.
//
// A create can make an item the plan never records: where the board takes
// the create but the call times out or answers badly, or writing the plan
// file fails, the plan names no item, and a later run creates a second one.
//
// A move takes an item to the first state of the word's category: In
// Progress at started, Resolved at ready, Completed at landed, Removed at
// abandoned. The categories run Proposed, InProgress, Resolved, then
// Completed and Removed together as the end. A type with no Resolved state
// stays In Progress at ready, and a type with no Removed state takes
// Completed at abandoned. An item at the target's category or a later one is
// left alone, so a move never takes an item back. `check` reads the same
// target and says whether the item is at it or past it.
//
// Every az call passes `--organization` from the value record, `--detect
// false` and `--output json`, and `--project` where the command takes one, so
// no CLI default and no account's reach picks the board. A missing az, a
// failed sign-in, a non-zero exit, or output that is not the JSON expected is
// the owed line. The script never deletes an item and never sets an item's
// area, iteration or priority, and it sets an assignee and a lane only on the
// create call, from the machine's record. It prints no token and no
// environment value, and writes the organization's address to no file.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { neutralize } = require('./kit-endpoint-lib.js');

const USAGE = 'usage: board-item.js resolve | create <plan> [--repo <name>] [--link <address>] [--print]'
    + ' | link <plan> --text <text> | comment <plan>|--item "<board> <id>" --text <text>'
    + ' | move <plan>|--item "<board> <id>" --to <word> | check <plan>|--item "<board> <id>" --expect <word>';

const VERBS = ['resolve', 'create', 'link', 'move', 'comment', 'check'];
const WORDS = ['started', 'ready', 'landed', 'abandoned'];
const CATEGORIES = ['Proposed', 'InProgress', 'Resolved', 'Completed', 'Removed'];
// Completed and Removed share the end.
const ORDER = { Proposed: 0, InProgress: 1, Resolved: 2, Completed: 3, Removed: 3 };
const WORD_CATEGORY = { started: 'InProgress', ready: 'Resolved', landed: 'Completed', abandoned: 'Removed' };
// The category a word takes where its type holds no state of its own one.
const FALLBACK = { ready: 'InProgress', abandoned: 'Completed' };

// The `az devops invoke` names of the work item type states endpoint,
// GET {organization}/{project}/_apis/wit/workitemtypes/{type}/states.
const STATES_AREA = 'wit';
const STATES_RESOURCE = 'workItemTypeStates';
// The `az devops invoke` names of the board read, GET
// {organization}/{project}/{team}/_apis/work/boards/{id}, whose answer holds
// the board's rows and the name of the field that holds a card's row.
const BOARD_AREA = 'work';
const BOARD_RESOURCE = 'boards';
const API_VERSION = '7.1';

const TITLE_CAP = 120;
const COMMENT_CAP = 1000;
const STATE_SHOWN_CAP = 64;
const CALL_TIMEOUT_MS = 60000;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

const BOARD_NAME = /^[A-Za-z0-9]{1,16}$/;
const ITEM_VALUE = /^([A-Za-z0-9]{1,16}) ([1-9][0-9]{0,9})$/;
const OWED_VALUE = /^owed ([A-Za-z0-9]{1,16})$/;
// A project or work item type name.
const AZURE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
// An organization's name on dev.azure.com, or its label on visualstudio.com.
const ORG_NAME = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
// The characters memq takes in a record name.
const RECORD_NAME = /^[A-Za-z0-9_.-]+$/;
const HEADER_LINE = /^[A-Z][A-Za-z ]*: /;
const RECORD_LINES = ['board', 'organization', 'project', 'type'];
// The value record's optional lines. The three lane lines name a team, its
// board and the row of that board a new item is placed in, and stand
// together: all present or all absent.
const LANE_LINES = ['team', 'lane-board', 'lane'];
const OPTIONAL_LINES = ['assignee'].concat(LANE_LINES);
const RECORD_LINE = /^(board|organization|project|type|assignee|team|lane-board|lane):(.*)$/;
// A board row's name: 1 to 64 characters, opening with a letter or digit.
// It admits an apostrophe, so it goes to az only as the value of a TEXT_FLAGS
// flag, never as a plain word.
const LANE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._'-]{0,63}$/;
// The identity a new item is assigned to: 1 to 128 characters, opening with a
// letter or digit, and admitting `@` so an email address can be named.
const ASSIGNEE = /^[A-Za-z0-9][A-Za-z0-9 ._'@-]{0,127}$/;
// The reference name of the field a board keeps a card's row in, in the shape
// Azure DevOps gives a board's lane field. The create sets the field a
// board's answer names, so this pin is what keeps it from setting any other
// field, such as an area, an iteration, a priority or an assignee.
const ROW_FIELD = /^WEF_[0-9A-Fa-f]+_Kanban\.Lane$/;
// A field name from a board's answer that a reason may print.
const SHOWN_FIELD = /^[A-Za-z0-9_.]{1,128}$/;

// The characters one word of an az command line may hold, the AZ_WORD rule of
// plugins/grimoire/scripts/landing-protection.js. None is an operator, an
// expansion or a quote to cmd.exe, inside double quotes or outside them.
const AZ_WORD = /^[A-Za-z0-9 ._\/:=-]+$/;
// The flags whose value is text, an assignee and a `<field>=<row>` pair among
// them, since each may hold an apostrophe that AZ_WORD refuses: the value
// always goes inside double quotes, where cmd.exe acts on no character this
// rule lets through. It refuses `"`,
// which would end the quotes, `%` and `!`, which cmd.exe expands inside them,
// and control characters. It refuses a leading `@`, which az reads as a file
// to load, and a leading `-`, which az reads as a flag, and a trailing `\`,
// which would escape the closing quote.
const TEXT_FLAGS = ['--title', '--description', '--discussion', '--state', '--assigned-to', '--fields'];
const AZ_TEXT = /^(?![@-])[^"%!\x00-\x1f\x7f]*[^"%!\\\x00-\x1f\x7f]$/;
const CMD_RUNNABLE_PATH = /^[^%"&^@<>|\x00-\x1f]+$/;

const WINDOWS = process.platform === 'win32';
const MEMQ_SCRIPT = path.join(__dirname, 'memq.js');

const result = (code, line, reason, extra) => ({ code, line, reason, ...extra });
const usage = (reason) => result(4, 'board: usage', reason + '; ' + USAGE);
// `fault`, where given, names the record line that left the machine with no
// board.
const noneLine = (reason, fault) => result(0, 'board: none', reason, fault ? { fault } : {});
const verbWords = (a) => (a.verb === 'move' ? 'move ' + a.to : a.verb);
const owed = (a, reason) => result(3, 'board: owed ' + verbWords(a), reason);

// Text bound for the board, made to pass AZ_TEXT: control and invisible
// characters stripped, `"` made `'`, `%` made ` percent` and `!` made `.`,
// whitespace collapsed, cut to `cap` characters, then a leading `@` or `-`
// and a trailing `\` trimmed with the spaces around them.
function boardText(text, cap) {
    if (typeof text !== 'string') return '';
    const plain = neutralize(text.replace(/"/g, '\'').replace(/%/g, ' percent').replace(/!/g, '.'));
    return Array.from(plain).slice(0, cap).join('').replace(/^[@\s-]+/, '').replace(/[\\\s]+$/, '');
}

// ---------------------------------------------------------------- arguments --

function parseArgs(argv) {
    const verb = argv[0];
    if (!VERBS.includes(verb)) return { fault: 'the first word is not one of ' + VERBS.join(', ') };
    const valued = ['--item', '--repo', '--link', '--text', '--to', '--expect'];
    const a = { verb };
    for (let i = 1; i < argv.length; i++) {
        const w = argv[i];
        if (w === '--print') {
            if (a.print) return { fault: '--print is given twice' };
            a.print = true;
        } else if (valued.includes(w)) {
            const key = w.slice(2);
            if (argv[i + 1] === undefined) return { fault: w + ' has no value' };
            if (a[key] !== undefined) return { fault: w + ' is given twice' };
            a[key] = argv[++i];
        } else if (w.startsWith('--')) {
            return { fault: 'unknown flag ' + boardText(w, 40) };
        } else {
            if (a.path !== undefined) return { fault: 'a second plan path' };
            a.path = w;
        }
    }
    const allowed = {
        resolve: [],
        create: ['path', 'repo', 'link', 'print'],
        link: ['path', 'text'],
        comment: ['path', 'item', 'text'],
        move: ['path', 'item', 'to'],
        check: ['path', 'item', 'expect']
    }[verb];
    for (const key of ['path', 'item', 'repo', 'link', 'print', 'text', 'to', 'expect']) {
        if (a[key] !== undefined && !allowed.includes(key)) return { fault: verb + ' takes no ' + (key === 'path' ? 'plan path' : '--' + key) };
    }
    if (verb === 'resolve') return a;
    if (verb === 'create' || verb === 'link') {
        if (a.path === undefined) return { fault: verb + ' takes a plan path' };
    } else if ((a.path === undefined) === (a.item === undefined)) {
        return { fault: verb + ' takes a plan path or --item, one of them' };
    }
    if ((verb === 'link' || verb === 'comment') && a.text === undefined) return { fault: verb + ' takes --text' };
    if (verb === 'move' && !WORDS.includes(a.to)) return { fault: 'move takes --to with one of ' + WORDS.join(', ') };
    if (verb === 'check' && !WORDS.includes(a.expect)) return { fault: 'check takes --expect with one of ' + WORDS.join(', ') };
    return a;
}

// ------------------------------------------------------------------ records --

// The machine's board, { board: { name, organization, project, type,
// assignee, lane: { team, board, name } } }, the last two only where the
// record names them, or { board: null, fault: { record, line, why } } naming
// what left it with none.
// `read(name)` answers like spawnSync: { status, stdout, stderr }.
function machineBoard(deps) {
    const host = String(deps.host || '').toLowerCase();
    const fault = (record, line, why) => ({ board: null, fault: { record, line, why } });
    const switchName = host + '-board-updates-granted';
    const valueName = 'machine-devops-board-' + host;
    if (!RECORD_NAME.test(host)) return fault('switch', null, 'the hostname is not a record name');
    // { text } for a live record, else { why }. Only a live record counts, as
    // the rail's resolution read in skills/role/references/grants.md states:
    // memq serves an archived record and a snapshot copy at exit 0 with a
    // note on stderr, and a redirected stand-down at exit 0 with no stdout,
    // so any stderr line reads as not live and an empty stdout as absent.
    const got = (name) => {
        let res;
        try {
            res = deps.read(name);
        } catch {
            return { why: 'absent' };
        }
        if (!res || res.error || res.status !== 0 || typeof res.stdout !== 'string' || res.stdout.trim() === '') return { why: 'absent' };
        if (typeof res.stderr !== 'string' || res.stderr !== '') return { why: 'not live' };
        return { text: res.stdout };
    };
    const live = got(switchName);
    if (live.why) return fault('switch', null, live.why);
    const value = got(valueName);
    if (value.why) return fault('value', null, value.why);
    const text = value.text;
    // memq prints one line of its own, then every line of the record indented
    // by two spaces: the front matter between `---` lines, the `# ` heading,
    // the body, and its own trailing lines.
    const lines = [];
    for (const raw of text.split(/\r?\n/).slice(1)) {
        if (raw === '' || raw === ' ' || raw === '  ') lines.push('');
        else if (raw.startsWith('  ')) lines.push(raw.slice(2));
    }
    const open = lines.findIndex((l) => l.trim() !== '');
    const close = open >= 0 && lines[open].trim() === '---' ? lines.indexOf('---', open + 1) : -1;
    if (close < 0) return fault('value', 'machine', 'absent');
    const machine = lines.slice(open + 1, close).filter((l) => /^machine:/.test(l));
    if (machine.length !== 1) return fault('value', 'machine', machine.length === 0 ? 'absent' : 'malformed');
    if (machine[0].slice('machine:'.length).trim().toLowerCase() !== host) return fault('value', 'machine', 'another machine');
    const body = {};
    for (const l of lines.slice(close + 1)) {
        const m = RECORD_LINE.exec(l);
        if (!m) continue;
        if (Object.prototype.hasOwnProperty.call(body, m[1])) return fault('value', m[1], 'malformed');
        body[m[1]] = m[2].trim();
    }
    for (const key of RECORD_LINES) {
        if (!Object.prototype.hasOwnProperty.call(body, key)) return fault('value', key, 'absent');
        if (body[key] === '') return fault('value', key, 'empty');
    }
    if (!BOARD_NAME.test(body.board)) return fault('value', 'board', 'malformed');
    const organization = organizationAddress(body.organization);
    if (organization === null) return fault('value', 'organization', 'malformed');
    if (!AZURE_NAME.test(body.project)) return fault('value', 'project', 'malformed');
    if (!AZURE_NAME.test(body.type)) return fault('value', 'type', 'malformed');
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
    for (const key of OPTIONAL_LINES) {
        if (has(key) && body[key] === '') return fault('value', key, 'empty');
    }
    const laneAbsent = LANE_LINES.find((key) => !has(key));
    if (laneAbsent !== undefined && LANE_LINES.some(has)) return fault('value', laneAbsent, 'absent');
    if (has('assignee') && !ASSIGNEE.test(body.assignee)) return fault('value', 'assignee', 'malformed');
    if (has('team') && !AZURE_NAME.test(body.team)) return fault('value', 'team', 'malformed');
    if (has('lane-board') && !AZURE_NAME.test(body['lane-board'])) return fault('value', 'lane-board', 'malformed');
    if (has('lane') && !LANE_NAME.test(body.lane)) return fault('value', 'lane', 'malformed');
    const board = { name: body.board, organization, project: body.project, type: body.type };
    if (has('assignee')) board.assignee = body.assignee;
    if (has('lane')) board.lane = { team: body.team, board: body['lane-board'], name: body.lane };
    return { board };
}

// The organization's address as az takes it, or null. It is https, with no
// user, port, query or fragment, on dev.azure.com with exactly one path
// segment, or on <label>.visualstudio.com with no path.
function organizationAddress(text) {
    let url;
    try {
        url = new URL(text);
    } catch {
        return null;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
    const host = url.hostname.toLowerCase();
    const segments = url.pathname.split('/').filter((s) => s !== '');
    if (host === 'dev.azure.com') {
        if (segments.length !== 1 || url.pathname.replace(/\/$/, '') !== '/' + segments[0] || !ORG_NAME.test(segments[0])) return null;
        return 'https://dev.azure.com/' + segments[0];
    }
    const label = /^([^.]+)\.visualstudio\.com$/.exec(host);
    if (label && ORG_NAME.test(label[1]) && url.pathname === '/') return 'https://' + host;
    return null;
}

// --------------------------------------------------------------------- plan --

// Whether the named path itself is a symbolic link. Only the path's last
// part is checked: a linked folder above it or a hard link is not seen.
function isLink(file) {
    try {
        return fs.lstatSync(file).isSymbolicLink();
    } catch {
        return false;
    }
}

// The plan's lines, its line ending, its title, and its Board Item line:
// { kind: 'absent' | 'none' | 'owed' | 'board' | 'malformed', at, board, id }.
function readPlan(file) {
    let text;
    try {
        text = fs.readFileSync(file, 'utf8');
    } catch {
        return null;
    }
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const lines = text.split(/\r?\n/);
    let end = lines.findIndex((l) => l.startsWith('## '));
    if (end < 0) end = lines.length;
    const titleAt = lines.slice(0, end).findIndex((l) => l.startsWith('# '));
    const at = lines.slice(0, end).findIndex((l) => l.startsWith('Board Item:'));
    const item = at < 0 ? { kind: 'absent' } : { ...itemValue(lines[at].slice('Board Item:'.length).replace(/^ /, '')), at };
    if (at >= 0 && !lines[at].startsWith('Board Item: ')) item.kind = 'malformed';
    return { file, eol, lines, end, titleAt, title: titleAt < 0 ? null : lines[titleAt].slice(2).trim(), item };
}

// An owed line names the board of the machine whose create failed.
function itemValue(value) {
    if (value === 'none') return { kind: 'none' };
    const owedOn = OWED_VALUE.exec(value);
    if (owedOn) return { kind: 'owed', board: owedOn[1] };
    const m = ITEM_VALUE.exec(value);
    return m ? { kind: 'board', board: m[1], id: m[2] } : { kind: 'malformed' };
}

// Write `Board Item: <value>` into the plan: over its own line where it has
// one, else after `Created:`, else after the last header line, else after the
// title.
function writeItem(plan, value) {
    const lines = plan.lines.slice();
    const line = 'Board Item: ' + value;
    if (plan.item.at !== undefined) {
        lines[plan.item.at] = line;
    } else {
        const from = plan.titleAt + 1;
        const header = lines.slice(from, plan.end);
        const created = header.findIndex((l) => l.startsWith('Created:'));
        let last = -1;
        for (let i = 0; i < header.length && (HEADER_LINE.test(header[i]) || (last < 0 && header[i].trim() === '')); i++) {
            if (HEADER_LINE.test(header[i])) last = i;
        }
        const after = created >= 0 ? created : last;
        lines.splice(after >= 0 ? from + after + 1 : from, 0, line);
    }
    fs.writeFileSync(plan.file, lines.join(plan.eol));
}

// ----------------------------------------------------------------------- az --

// One az call's parsed JSON, or null where az cannot be started, the call did
// not run to a zero exit, or its stdout is not JSON. `deps.az` is null where
// az cannot be started, else a function of the words answering like
// spawnSync: { status, stdout, error, signal }.
function azJson(deps, words) {
    if (typeof deps.az !== 'function') return null;
    let res;
    try {
        res = deps.az(words);
    } catch {
        return null;
    }
    if (!res || res.error || res.signal || res.status !== 0 || typeof res.stdout !== 'string') return null;
    try {
        return JSON.parse(res.stdout);
    } catch {
        return null;
    }
}

const scope = (board) => ['--organization', board.organization, '--detect', 'false', '--output', 'json'];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// The new item's id, or null. The record's assignee and, where `field` names
// the board's row field, its lane are set here and on no other call.
function createItem(deps, board, title, description, field) {
    const words = ['boards', 'work-item', 'create', '--title', title, '--type', board.type,
        '--description', description, '--project', board.project];
    if (board.assignee !== undefined) words.push('--assigned-to', board.assignee);
    if (field !== undefined) words.push('--fields', field + '=' + board.lane.name);
    const out = azJson(deps, words.concat(scope(board)));
    return isObject(out) && Number.isSafeInteger(out.id) && out.id > 0 ? String(out.id) : null;
}

// { field }, the name of the field the record's lane board keeps a card's row
// in, or { why } where the read fails, the answer names no such field, the
// field it names is not a lane field, or not exactly one of its rows is named
// the record's lane.
function laneField(deps, board) {
    const failed = { why: 'the board read failed or names no single row for the lane' };
    const out = azJson(deps, ['devops', 'invoke', '--area', BOARD_AREA, '--resource', BOARD_RESOURCE,
        '--route-parameters', 'project=' + board.project, 'team=' + board.lane.team, 'id=' + board.lane.board,
        '--api-version', API_VERSION].concat(scope(board)));
    if (!isObject(out) || !isObject(out.fields) || !isObject(out.fields.rowField) || !Array.isArray(out.rows)) return failed;
    const field = out.fields.rowField.referenceName;
    if (typeof field !== 'string' || field === '') return failed;
    if (!ROW_FIELD.test(field)) {
        const shown = SHOWN_FIELD.test(field) ? field : '(a name with other characters)';
        return { why: 'the board\'s row field ' + shown + ' is not a lane field' };
    }
    return out.rows.filter((row) => isObject(row) && row.name === board.lane.name).length === 1 ? { field } : failed;
}

// The item's state name, or null.
function itemState(deps, board, id) {
    const out = azJson(deps, ['boards', 'work-item', 'show', '--id', id].concat(scope(board)));
    const state = isObject(out) && isObject(out.fields) ? out.fields['System.State'] : null;
    return typeof state === 'string' && state !== '' ? state : null;
}

// The type's states in the order the endpoint lists them, each { name,
// category }, or null. The first state of a category is the first one of it
// in that order, since the endpoint's answer carries no order field.
function typeStates(deps, board) {
    const out = azJson(deps, ['devops', 'invoke', '--area', STATES_AREA, '--resource', STATES_RESOURCE,
        '--route-parameters', 'project=' + board.project, 'type=' + board.type,
        '--api-version', API_VERSION].concat(scope(board)));
    if (!isObject(out) || !Array.isArray(out.value) || out.value.length === 0) return null;
    const ok = out.value.every((s) => isObject(s) && typeof s.name === 'string' && s.name !== '' && CATEGORIES.includes(s.category));
    return ok ? out.value.map((s) => ({ name: s.name, category: s.category })) : null;
}

// Whether an update of the item answered with the item.
function updateItem(deps, board, id, extra) {
    const out = azJson(deps, ['boards', 'work-item', 'update', '--id', id].concat(extra, scope(board)));
    return isObject(out) && out.id === Number(id);
}

// The state a word moves an item to on these states, the fallbacks
// included, or null.
function targetState(states, word) {
    const first = (category) => states.find((s) => s.category === category) || null;
    return first(WORD_CATEGORY[word]) || (FALLBACK[word] ? first(FALLBACK[word]) : null);
}

// A function that runs az with the given words and answers like spawnSync,
// or null where az cannot be started here. It is the runner of
// plugins/grimoire/scripts/landing-protection.js, whose header and azRunner
// comment state what its cmd.exe line closes. On Windows az is a `.cmd` shim
// that only cmd.exe starts, so the line is written here whole:
//
//   cmd.exe /d /s /c ""<az path>" <word> "<text>" ..."
//
// Every word passes AZ_WORD, and is quoted where it holds a space or `=`. The
// value of a TEXT_FLAGS flag, an assignee or a `<field>=<row>` pair among
// them, passes AZ_TEXT instead and is always quoted. A word that passes
// neither starts nothing.
function azRunner() {
    const quoted = (words) => {
        const out = [];
        for (let i = 0; i < words.length; i++) {
            const text = i > 0 && TEXT_FLAGS.includes(words[i - 1]);
            if (text ? !AZ_TEXT.test(words[i]) : !AZ_WORD.test(words[i])) return null;
            out.push(text || /[ =]/.test(words[i]) ? '"' + words[i] + '"' : words[i]);
        }
        return out;
    };
    if (!WINDOWS) {
        const az = resolveOnPath('az', ['']);
        return az === null ? null : (words) => (quoted(words) === null ? null : spawnRead(az, words));
    }
    const root = process.env.SystemRoot;
    const cmd = root ? root.replace(/[\\/]+$/, '') + '\\System32\\cmd.exe' : resolveOnPath('cmd', ['.com', '.exe']);
    const az = resolveOnPath('az', ['.com', '.exe', '.cmd']);
    if (cmd === null || /[\s"]/.test(cmd) || az === null || !CMD_RUNNABLE_PATH.test(az)) return null;
    return (words) => {
        const q = quoted(words);
        if (q === null) return null;
        const line = ['"' + az + '"'].concat(q).join(' ');
        return spawnRead(cmd, ['/d', '/s', '/c', '"' + line + '"'], { windowsVerbatimArguments: true });
    };
}

// The absolute path of the first file on PATH named `name` plus one of
// `extensions`, or null. Only an absolute PATH entry is searched.
function resolveOnPath(name, extensions) {
    for (const raw of String(process.env.PATH || '').split(path.delimiter)) {
        const entry = raw.trim().replace(/^"(.*)"$/, '$1');
        const absolute = WINDOWS ? /^[A-Za-z]:[\\/]/.test(entry) || /^[\\/]{2}[^\\/]/.test(entry) : entry.startsWith('/');
        if (!absolute) continue;
        for (const extension of extensions) {
            const candidate = path.join(entry, name + extension);
            try {
                if (!fs.statSync(candidate).isFile()) continue;
                if (!WINDOWS) fs.accessSync(candidate, fs.constants.X_OK);
                return candidate;
            } catch { /* not this one */ }
        }
    }
    return null;
}

function spawnRead(file, args, options) {
    try {
        return spawnSync(file, args, {
            cwd: __dirname,
            encoding: 'utf8',
            timeout: CALL_TIMEOUT_MS,
            maxBuffer: MAX_OUTPUT_BYTES,
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
            env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' },
            ...options
        });
    } catch (error) {
        return { status: null, stdout: null, error };
    }
}

// The record reader: this plugin's own memq.js, run by this node with no
// shell, so nothing on PATH picks the code that reads the records. Its
// stderr is kept, since a note there marks a record that is not live.
function memqReader() {
    return (name) => (RECORD_NAME.test(name)
        ? spawnRead(process.execPath, [MEMQ_SCRIPT, 'get', name, '--operator', '--no-stamp'], { stdio: ['ignore', 'pipe', 'pipe'] })
        : null);
}

// -------------------------------------------------------------------- verbs --

// Create's steps on a plan: the item where the machine has a board, else
// `none`, else `owed <board>` where the board read or the create call failed.
// Where the record names a lane, the board is read for its row field before
// the create, and a failed read makes no create call. The header line is
// written unless `print`. Answers { value, why }: the value written, and the
// reason the create failed where it did.
function makeItem(plan, machine, deps, a) {
    let value;
    let why = 'the create call failed';
    if (machine.board === null) {
        value = 'none';
    } else {
        const title = boardText(plan.title, TITLE_CAP);
        // Every percent-escape in the address is decoded first, a reserved one
        // such as `%2F` or `%26` among them, so a `%20` reaches the board as a
        // space rather than as ` percent20`. An address holding a malformed
        // escape goes as given. Either way boardText makes the text pass
        // AZ_TEXT.
        let link = a.link;
        if (link !== undefined) {
            try {
                link = decodeURIComponent(link);
            } catch { /* not a well-formed escape: the address as given */ }
        }
        const description = boardText([path.basename(plan.file), a.repo, link].filter((p) => p !== undefined).join(' '), COMMENT_CAP);
        const read = title === '' || machine.board.lane === undefined ? {} : laneField(deps, machine.board);
        if (read.why !== undefined) why = read.why;
        const id = title === '' || read.why !== undefined ? null : createItem(deps, machine.board, title, description, read.field);
        value = id === null ? 'owed ' + machine.board.name : machine.board.name + ' ' + id;
    }
    if (!a.print) writeItem(plan, value);
    return { value, why };
}

// The answer for a plan reading `owed` before create's steps, or null where
// they go ahead: on a machine with no board the line is left as it stands,
// and an owed line naming another board is foreign.
function owedElsewhere(item, machine) {
    if (item.kind !== 'owed') return null;
    if (machine.board === null) return noneLine('the machine has no board, so the owed line is left as it stands', machine.fault);
    if (item.board !== machine.board.name) {
        return result(2, 'board: foreign ' + item.board, 'the item is owed on another machine\'s board, so nothing was called');
    }
    return null;
}

function create(a, deps) {
    const plan = readPlan(a.path);
    if (plan === null) return usage('the plan cannot be read');
    if (plan.item.kind === 'malformed') return usage('the plan\'s Board Item line is not of the header\'s form');
    if (plan.item.kind === 'none') return noneLine('the plan\'s line reads none');
    if (plan.item.kind === 'board') return result(0, 'board: ok create', 'the plan already names an item, so nothing changed');
    const machine = machineBoard(deps);
    const held = owedElsewhere(plan.item, machine);
    // On a machine with no board the owed line stands, so it is the header
    // line `--print` prints.
    if (held !== null && a.print && machine.board === null) return result(0, plan.lines[plan.item.at], held.reason, { fault: machine.fault });
    if (held !== null) return held;
    if (plan.title === null) return usage('the plan has no # title above its first ## heading');
    const { value, why } = makeItem(plan, machine, deps, a);
    const failed = value.startsWith('owed');
    const code = failed ? 3 : 0;
    const reason = value === 'none' ? 'the machine has no board' : failed ? why : 'the item was created';
    if (a.print) return result(code, 'Board Item: ' + value, reason, value === 'none' ? { fault: machine.fault } : {});
    if (value === 'none') return noneLine(reason, machine.fault);
    return failed ? owed(a, reason) : result(0, 'board: ok create', reason);
}

function act(a, deps) {
    let plan = null;
    let item;
    if (a.item !== undefined) {
        item = itemValue(a.item);
        if (item.kind === 'malformed' || item.kind === 'owed') return usage('--item is not "<board> <id>"');
    } else {
        plan = readPlan(a.path);
        if (plan === null) return usage('the plan cannot be read');
        item = plan.item;
        if (item.kind === 'malformed') return usage('the plan\'s Board Item line is not of the header\'s form');
    }
    if (item.kind === 'none') return noneLine('the line reads none');
    if (a.verb === 'check' && item.kind === 'absent') return result(1, 'board: behind none', 'the plan has no Board Item line');
    if (a.verb === 'move' && a.to === 'abandoned' && item.kind === 'absent') {
        writeItem(plan, 'none');
        return noneLine('an abandoned plan with no line takes none');
    }
    const machine = machineBoard(deps);
    // An owed line on another board is foreign and one on a machine with no
    // board is none; only one naming this machine's board is still owed.
    if (a.verb === 'check' && item.kind === 'owed') return owedElsewhere(item, machine) || owed(a, 'the plan\'s item is still owed');
    if (item.kind === 'board') {
        if (machine.board === null) return noneLine('the machine has no board, so nothing was called', machine.fault);
        if (item.board !== machine.board.name) {
            return result(2, 'board: foreign ' + item.board, 'the item is not on this machine\'s board, so nothing was called');
        }
    } else {
        const held = owedElsewhere(item, machine);
        if (held !== null) return held;
        if (plan.title === null) return usage('the plan has no # title above its first ## heading');
        const made = makeItem(plan, machine, deps, {});
        if (made.value === 'none') return noneLine('the machine has no board', machine.fault);
        if (made.value.startsWith('owed')) return owed(a, made.why);
        item = itemValue(made.value);
    }
    const board = machine.board;
    if (a.verb === 'link' || a.verb === 'comment') {
        const text = boardText(a.text, COMMENT_CAP);
        if (text === '') return usage('--text holds no text');
        return updateItem(deps, board, item.id, ['--discussion', text])
            ? result(0, 'board: ok ' + a.verb, 'the comment was added')
            : owed(a, 'the comment call failed');
    }
    const state = itemState(deps, board, item.id);
    if (state === null) return owed(a, 'the item read failed');
    const states = typeStates(deps, board);
    if (states === null) return owed(a, 'the states read failed');
    const now = states.find((s) => s.name === state);
    if (!now) return owed(a, 'the item\'s state is not one of its type\'s states');
    const word = a.verb === 'move' ? a.to : a.expect;
    const target = targetState(states, word);
    if (target === null) return owed(a, 'the type has no state for ' + word);
    if (a.verb === 'check') {
        if (ORDER[now.category] >= ORDER[target.category]) return result(0, 'board: ok check', 'the item is at or past ' + word);
        return result(1, 'board: behind ' + item.id + ' ' + boardText(state, STATE_SHOWN_CAP), 'the item is behind ' + word);
    }
    if (ORDER[now.category] >= ORDER[target.category]) return result(0, 'board: ok move ' + word, 'the item is at or past ' + word + ', so nothing was called');
    return updateItem(deps, board, item.id, ['--state', target.name, '--discussion', 'Plan ' + word])
        ? result(0, 'board: ok move ' + word, 'the item moved')
        : owed(a, 'the move call failed');
}

// One run: { code, line, reason, fault }. `deps` holds `az` (a runner or
// null), `read` (the record reader) and `host` (the lowercased hostname).
function run(argv, deps) {
    const a = parseArgs(argv);
    if (a.fault) return usage(a.fault);
    if (a.verb === 'resolve') {
        const machine = machineBoard(deps);
        return machine.board === null
            ? noneLine('the machine has no board', machine.fault)
            : result(0, 'board: ' + machine.board.name, 'the machine\'s board');
    }
    if (a.path !== undefined && isLink(a.path)) return usage('the plan path is a symbolic link');
    if (a.verb === 'create') return create(a, deps);
    return act(a, deps);
}

module.exports = { run, machineBoard, azRunner, memqReader, AZ_TEXT, STATES_AREA, STATES_RESOURCE, TITLE_CAP, COMMENT_CAP };

if (require.main === module) {
    const argv = process.argv.slice(2);
    let out;
    try {
        out = run(argv, { az: azRunner(), read: memqReader(), host: os.hostname().toLowerCase() });
    } catch {
        const a = parseArgs(argv);
        out = a.fault ? usage(a.fault) : owed(a, 'the run failed on an error of its own');
    }
    const f = out.fault;
    const why = f ? ' (' + f.record + ' record' + (f.line ? ', ' + f.line + ' line' : '') + ': ' + f.why + ')' : '';
    process.stderr.write('board-item: ' + out.reason + why + '\n');
    process.stdout.write(out.line + '\n');
    process.exitCode = out.code;
}
