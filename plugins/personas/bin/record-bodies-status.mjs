// bin/record-bodies-status.mjs - Prints, in counts, whether one persona store
// file has turned over to keeping record text in body files.
//
//   node bin/record-bodies-status.mjs <store file>
//
// The store file is the engine's plugin store under
// <home>/.claude/plugins/store/, `personas_<marketplace>-<hash>.json` for an
// installed plugin and `personas_inline-<hash>.json` for a development tree.
// It is one JSON object whose keys are the store's keys and whose values are
// the stored values. A session runs this script by hand; no hook runs it.
//
// It reads the file once and writes nothing. It prints:
//   - the time held under `recordBodiesSince` and the time TURNOVER_MS after
//     it, or that the key is absent, or that its value is not a time;
//   - how many `commons:` keys hold an entry carrying `recordBodies` of 1 or
//     more, and how many lack it. A value is an entry where `sessionId` is a
//     string, `claims` is an array and `lastSeen` is a number, the tests
//     readAllEntries in hooks/commons.ts applies; a value failing any of them
//     lacks the field, as the writers' turnover test in
//     hooks/record-bodies.ts counts it;
//   - for each of the inbox, reply and ask kinds, how many records hold the
//     kind's moved field (`text`, `text`, `question`) in a body file, how
//     many hold it inline, and how many hold it neither way. A record whose
//     field is a string is inline, whatever `bodies` holds, since a reader
//     takes the inline string first. A record is in a body file where the
//     field is not a string and `bodies` names it under a well-formed id.
//     Every other value under the kind's prefix, one that is not an object
//     among them, holds it neither way. A value an older build kept as a
//     JSON string is read as its parse.
//
// It prints numbers, times and fixed labels only: never a record's text, an
// id, a whole key or a persona name. A missing argument, a file that cannot
// be read, a file that does not parse and a file that is not a JSON object
// each print one fixed line on stderr and exit 1. Otherwise it exits 0.
//
// This script states the key prefixes, the id form and the 72 hours itself,
// since a script under bin does not import a hook module. The prefixes are
// those inboxKey, replyKey and askKey in hooks/operator.ts and commonsKey in
// hooks/commons.ts build; the id form is isBodyId's and the 72 hours are
// RECORD_BODIES_TURNOVER_MS, both in hooks/record-bodies.ts.
// test-personas/record-bodies-unit-test.mjs holds the id form and the 72
// hours to the hooks' own.

import fs from 'node:fs';

// The store key the first session on a body-file build sets to its clock.
const SINCE_KEY = 'recordBodiesSince';
// How long after SINCE_KEY's time a writer may move text into body files.
const TURNOVER_MS = 72 * 60 * 60 * 1000;
// The prefix of every session's commons entry key.
const COMMONS_PREFIX = 'commons:';
// A body id: exactly 32 lower-case hexadecimal characters.
const BODY_ID = /^[0-9a-f]{32}$/;
// Each record kind's key prefix and the moved field this script counts.
const KINDS = [
  { kind: 'inbox', prefix: 'inbox:', field: 'text' },
  { kind: 'reply', prefix: 'reply:', field: 'text' },
  { kind: 'ask', prefix: 'ask:', field: 'question' },
];

/** A stored value as a reader takes it: a JSON string read as its parse. */
function storedValue(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/** Whether one `commons:` value is an entry carrying `recordBodies`. */
function carriesRecordBodies(value) {
  return value !== null && typeof value === 'object'
    && typeof value.sessionId === 'string'
    && Array.isArray(value.claims)
    && typeof value.lastSeen === 'number'
    && typeof value.recordBodies === 'number'
    && value.recordBodies >= 1;
}

/** Where one record holds `field`: 'body', 'inline' or 'neither'. */
function formOf(value, field) {
  const record = storedValue(value);
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return 'neither';
  if (typeof record[field] === 'string') return 'inline';
  const bodies = record.bodies;
  if (bodies === null || typeof bodies !== 'object') return 'neither';
  const id = Object.prototype.hasOwnProperty.call(bodies, field) ? bodies[field] : undefined;
  return typeof id === 'string' && BODY_ID.test(id) ? 'body' : 'neither';
}

/** The ISO form of `ms`, or null where it names no time. */
function isoOf(ms) {
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** The lines this script prints for one parsed store object. */
function statusLines(store) {
  const lines = [];
  if (!Object.prototype.hasOwnProperty.call(store, SINCE_KEY)) {
    lines.push('recordBodiesSince: absent');
  } else {
    const since = store[SINCE_KEY];
    const start = typeof since === 'number' && Number.isFinite(since) ? isoOf(since) : null;
    const end = start === null ? null : isoOf(since + TURNOVER_MS);
    if (typeof since !== 'number') {
      lines.push('recordBodiesSince: present, not a number');
    } else if (start === null || end === null) {
      lines.push('recordBodiesSince: present, a number that is not a time');
    } else {
      lines.push('recordBodiesSince: ' + start);
      lines.push('turnover wait ends (72 hours after): ' + end);
    }
  }

  let carrying = 0;
  let lacking = 0;
  const counts = Object.fromEntries(KINDS.map(({ kind }) => [kind, { body: 0, inline: 0, neither: 0 }]));
  for (const key of Object.keys(store)) {
    if (key.startsWith(COMMONS_PREFIX)) {
      if (carriesRecordBodies(store[key])) carrying += 1;
      else lacking += 1;
      continue;
    }
    const kind = KINDS.find(({ prefix }) => key.startsWith(prefix));
    if (kind !== undefined) counts[kind.kind][formOf(store[key], kind.field)] += 1;
  }
  lines.push('commons keys carrying recordBodies: ' + carrying);
  lines.push('commons keys lacking recordBodies: ' + lacking);
  for (const { kind, field } of KINDS) {
    lines.push(`${kind} records with ${field} in a body file: ${counts[kind].body}`);
    lines.push(`${kind} records with ${field} inline: ${counts[kind].inline}`);
    lines.push(`${kind} records with ${field} neither way: ${counts[kind].neither}`);
  }
  return lines;
}

function main() {
  const file = process.argv[2];
  if (typeof file !== 'string' || file === '') {
    process.stderr.write('usage: node bin/record-bodies-status.mjs <store file>\n');
    return 1;
  }
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    process.stderr.write('record-bodies-status: the store file could not be read\n');
    return 1;
  }
  let store;
  try {
    store = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    process.stderr.write('record-bodies-status: the store file does not parse as JSON\n');
    return 1;
  }
  if (store === null || typeof store !== 'object' || Array.isArray(store)) {
    process.stderr.write('record-bodies-status: the store file is not a JSON object\n');
    return 1;
  }
  process.stdout.write(statusLines(store).join('\n') + '\n');
  return 0;
}

process.exitCode = main();
