// bin/supervise-plugin-unload.mjs - Has this child lost its personas plugin,
// and may the supervisor ask for a restart because of it.
//
// A session whose plugin is gone cannot say so: every liveness stamp the
// supervisor reads comes from that plugin. Claude Code itself writes a line
// to the child's claude-debug.log when the plugin is gone, and the supervisor
// reads it here. The line opens with one of a closed list of two openings,
// shown here as Claude Code 2.1.337 writes them:
//
//   2026-12-07T15:08:58.085Z [ERROR] personas: personas was unloaded: it crashed the hooks worker
//   2026-12-10T13:00:31.250Z [DEBUG] [hooks] $.ui.log: mods that run in the hooks worker are off for this session: it crashed 3 times
//
// The first is written when the engine unloads a plugin that ignored its hook
// signal. The second is written when the engine switches off every plugin
// that runs in its hooks worker after the worker's third crash in a session.
// Either one is called an unload line below.
//
// readUnloadLine(logPath, launchedAt, fromByte) reads the log from fromByte
// and returns { byte, unloaded, at, opening }: the byte to read from next
// time, whether the new text holds an unload line for this launch, that
// line's time as an ISO string re-made from the parsed stamp (never the
// line's own text), and the id of the opening it read, 'plugin-unloaded' or
// 'hooks-worker-off' (null where none). Where the new text holds more than
// one, the first is the one returned. A line counts only where its text,
// after the stamp and one space, opens with one of the two openings, so the
// same words further into a line, such as a tool's output echoed into the
// log, do not count, and neither does a plugin's own `[DEBUG] [personas]`
// line carrying the second opening's words. It counts only where its stamp is
// at or after launchedAt, since a child's folder and log outlive the session:
// a later launch under the same child number appends to the same file. A
// launchedAt that is not a number, or a log that is absent, reads as no.
// Only complete lines are read, so a line written across two polls is read
// whole on the next one. A rotation by Claude Code is seen only where the new
// log is still shorter than fromByte when the poll reads it: the rest of
// claude-debug.log.1 is then read from fromByte, and the new file from its
// start. Where the new log has already grown past fromByte, the rotation is
// not seen, and neither the rotated file's unread tail nor the new file's
// first fromByte bytes are read.
//
// checkPluginUnload({ runDir, logPath, launchedAt, childIndex, now }) is the
// step the poll runs (bin/supervise-poll.mjs). It keeps its memory in
// <runDir>/plugin-unload.json, since the poll is a fresh process each time
// and a supervisor can adopt a running child: the times of the restarts asked
// for a lost plugin in the last 24 hours, and for the current child alone its
// number, its launchedAt, the byte read to, whether its unload line was seen,
// whether its request was written, the line's time, the id of the line's
// opening, and the time the answered-ask reading below started its wait. A
// record with no opening id, or one outside the closed list, reads
// as the first opening: the id chooses the words of the supervisor's log
// lines alone, so it never costs the launch its record. A launch the file
// does not name starts from byte 0 with nothing seen. On an unload line of
// either opening it writes restart.request through writeRestartRequest
// (bin/supervise-restart-request.mjs) with the reason "plugin unloaded", at
// most once per launch, and not where three requests for a lost plugin fall
// in the last 60 minutes or six in the last 24 hours. A launch whose log holds
// both openings is seen once, on the first line read, and asks once. A child
// refused by either bound stays recorded as seen with no request, and its
// request is written at the first later poll both bounds allow. It returns
// { requested, notes }: whether a request was written, and the lines for the
// supervisor's log. Those lines name the opening read, "plugin unloaded" for
// the first and "hooks worker off" for the second, and the request's reason
// is the same for both. A refusal by either bound reads "plugin unloaded or
// silent", since the bound counts every restart the count file records: those
// asked for both openings, and those the answered-ask reading below asks.
//
// checkPluginSilent({ runDir, launchedAt, childIndex, now, answered, silent,
// ages }) is the answered-ask reading, which reads no log. A session that
// answers the supervisor's final ask is alive, and where its heartbeat and
// its probe are both still silent its plugin is not running, whatever line
// the engine wrote. The poll (bin/supervise-poll.mjs) runs it on every poll
// of a Claude Code child, with answered true only on the poll that clears an
// open final ask on a reading alive with the reason signal, and silent and
// ages from that poll's liveness reading. On an answered poll where
// silent.heartbeat and silent.probe are both true it records the launch as
// waiting, with the time, in the same count file and the same child record,
// and asks nothing. At the first later poll at least 60 seconds on where both
// are still true it writes restart.request with the reason "plugin silent",
// records the launch as asked, and counts the time in the same list, so both
// readings together ask at most once per launch, three times in 60 minutes
// and six in 24 hours. Where either has moved by then, the wait is cleared
// and nothing is asked. A reading that carries no silent flags, such as the
// poll's stand-in where the liveness reading failed, asks nothing and leaves
// the wait as it was. A launch already asked for, by an unload line or by
// this reading, and a child with no launch time ask nothing and write no
// line. Where a bound refuses, it writes the line with ", restart held by the
// 60-minute bound" or ", restart held by the 24-hour bound" at its end,
// clears the wait, and leaves the launch's seen and requested as they were,
// so the unload line's path does not retry this held request and the next
// cleared ask tries again. It returns { requested, notes } as the unload step
// does.
//
// The count file is replaced whole through a temporary name and a rename, and
// a request is written only after the file recording it is, so a count file
// that cannot be written asks for no restart rather than losing the bound on
// every launch. Where restart.request then cannot be written, the count file
// is put back to the launch seen, or waiting, and not asked, with that time
// uncounted, so the next poll asks again. A file that is missing, unreadable,
// not JSON or the wrong shape reads as empty, and a waiting time that is not
// a number reads as no wait. A waiting time later than the poll's own, as
// after the clock steps back, reads as no wait and is rewritten: to the
// poll's time on an answered poll with both signals silent, and to no wait
// on any other. No export throws.
//
// Exports and runs nothing at load, so bin/supervise-poll.mjs can import it.

import fs from 'node:fs';
import path from 'node:path';
import { writeRestartRequest } from './supervise-restart-request.mjs';

// The closed list of openings an unload line can carry, each with the id the
// count file records and the words the supervisor's log names it by. The
// first entry is the default for a record that names none.
const OPENINGS = [
  { id: 'plugin-unloaded', text: '[ERROR] personas: personas was unloaded', words: 'plugin unloaded' },
  { id: 'hooks-worker-off', text: '[DEBUG] [hooks] $.ui.log: mods that run in the hooks worker are off for this session', words: 'hooks worker off' },
];
const STAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z) /;
const STATE_FILE = 'plugin-unload.json';
const HOUR_MS = 60 * 60000;
const DAY_MS = 24 * HOUR_MS;
const HOUR_LIMIT = 3;
const DAY_LIMIT = 6;
const REASON = 'plugin unloaded';
const SILENT_REASON = 'plugin silent';
// The words a refused bound is named by: the bound counts every restart the
// count file records, asked for either opening or by the answered-ask reading.
const BOUND_WORDS = 'plugin unloaded or silent';
// Two of the plugin's 30 second beats: a plugin that was only stalled stamps
// its heartbeat inside it.
const SILENT_WAIT_MS = 60000;

// The bytes of a file from a byte to its end, or an empty buffer where the
// file is absent or holds nothing past that byte.
function readFrom(file, from) {
  let fd;
  try { fd = fs.openSync(file, 'r'); } catch (e) { return Buffer.alloc(0); }
  try {
    const len = fs.fstatSync(fd).size - from;
    if (len <= 0) return Buffer.alloc(0);
    const buf = Buffer.alloc(len);
    const got = fs.readSync(fd, buf, 0, len, from);
    return buf.subarray(0, got);
  } finally { fs.closeSync(fd); }
}

// The words the supervisor's log names an opening id by, the first
// opening's for an id outside the closed list.
function wordsFor(id) {
  const opening = OPENINGS.find((o) => o.id === id);
  return (opening || OPENINGS[0]).words;
}

// The first unload line for this launch in a block of text, as { at, opening }
// with an ISO time and the opening's id, or null. The substring search only
// skips a block holding neither opening; a line counts only where an opening
// starts right after its stamp and one space.
function firstUnload(text, launchedAt) {
  if (!OPENINGS.some((o) => text.indexOf(o.text) !== -1)) return null;
  for (const raw of text.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const m = STAMP.exec(line);
    if (!m) continue;
    const opening = OPENINGS.find((o) => line.startsWith(o.text, m[0].length));
    if (!opening) continue;
    const ms = Date.parse(m[1]);
    if (Number.isFinite(ms) && ms >= launchedAt) return { at: new Date(ms).toISOString(), opening: opening.id };
  }
  return null;
}

export function readUnloadLine(logPath, launchedAt, fromByte) {
  const start = Number.isInteger(fromByte) && fromByte >= 0 ? fromByte : 0;
  const none = { byte: start, unloaded: false, at: null, opening: null };
  if (!logPath || typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) return none;
  try {
    let size;
    try { size = fs.statSync(logPath).size; } catch (e) { return none; }
    let found = null;
    let from = start;
    if (start > size) {
      // The rotated file no longer grows, so its last line is read whole.
      found = firstUnload(readFrom(logPath + '.1', start).toString('utf8'), launchedAt);
      from = 0;
    }
    const buf = readFrom(logPath, from);
    const end = buf.lastIndexOf(0x0a);
    const byte = end === -1 ? from : from + end + 1;
    if (found === null && end !== -1) found = firstUnload(buf.subarray(0, end + 1).toString('utf8'), launchedAt);
    return found === null ? { ...none, byte } : { byte, unloaded: true, at: found.at, opening: found.opening };
  } catch (e) {
    return none;
  }
}

// An ISO time read back from the count file, re-made from its parsed value,
// so nothing but a time from that file reaches a log line.
function isoOrNull(value) {
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function readState(file) {
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { times: [], child: null }; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { times: [], child: null };
  const times = Array.isArray(parsed.times) ? parsed.times.filter((t) => typeof t === 'number' && Number.isFinite(t)) : [];
  const c = parsed.child;
  const child = c && typeof c === 'object' && !Array.isArray(c)
    && Number.isInteger(c.index)
    && (c.launchedAt === null || (typeof c.launchedAt === 'number' && Number.isFinite(c.launchedAt)))
    && Number.isInteger(c.byte) && c.byte >= 0
    && typeof c.seen === 'boolean' && typeof c.requested === 'boolean'
    ? { index: c.index, launchedAt: c.launchedAt, byte: c.byte, seen: c.seen, requested: c.requested, at: isoOrNull(c.at),
      opening: OPENINGS.some((o) => o.id === c.opening) ? c.opening : OPENINGS[0].id,
      waitingSince: typeof c.waitingSince === 'number' && Number.isFinite(c.waitingSince) ? c.waitingSince : null }
    : null;
  return { times, child };
}

// The record of a launch the count file does not name yet: nothing read,
// seen, asked or waited on.
function newChild(index, launchedAt) {
  return { index, launchedAt, byte: 0, seen: false, requested: false, at: null, opening: OPENINGS[0].id, waitingSince: null };
}

// Which bound refuses one more restart, 'hour', 'day', or null where both
// allow it. Both readings ask under it, over the same list of times.
function boundHeld(times, now) {
  if (times.filter((t) => t > now - HOUR_MS).length >= HOUR_LIMIT) return 'hour';
  if (times.length >= DAY_LIMIT) return 'day';
  return null;
}

// Replaces the count file whole: the temporary name is unique to this
// process, and the rename replaces the previous file in one step.
function writeState(file, state) {
  const tmp = file + '.tmp.' + process.pid;
  try {
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, file);
    return true;
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (e2) { /* nothing was left */ }
    return false;
  }
}

function check({ runDir, logPath, launchedAt, childIndex, now }) {
  if (!runDir || !logPath || typeof now !== 'number' || !Number.isFinite(now)) return { requested: false, notes: [] };
  const index = Number.isInteger(childIndex) ? childIndex : 0;
  const file = path.join(runDir, STATE_FILE);
  const state = readState(file);
  const before = JSON.stringify(state);
  const times = state.times.filter((t) => t > now - DAY_MS && t <= now);

  if (typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) {
    if (state.child && state.child.launchedAt === null && state.child.index === index) return { requested: false, notes: [] };
    writeState(file, { times, child: newChild(index, null) });
    return { requested: false, notes: [`PLUGIN_UNLOAD child-${index}: no launch time is recorded for this child, so its debug log is not read for the plugin's unload line`] };
  }

  const child = state.child && state.child.launchedAt === launchedAt
    ? { ...state.child, index }
    : newChild(index, launchedAt);
  const read = readUnloadLine(logPath, launchedAt, child.byte);
  child.byte = read.byte;
  const notes = [];
  let seenNow = false;
  if (read.unloaded) {
    if (child.seen) {
      notes.push(`LIVENESS: child-${index} ${wordsFor(read.opening)} again at ${read.at}; one restart per launch (${times.length} in 24 hours)`);
    } else {
      child.seen = true;
      child.at = read.at;
      child.opening = read.opening;
      seenNow = true;
    }
  }

  let requested = false;
  if (child.seen && !child.requested) {
    // The words of the opening this launch was seen by, kept in the count
    // file, so a later poll the bound allows names it the same way.
    const words = wordsFor(child.opening);
    const bound = boundHeld(times, now);
    // The bound counts every restart the count file records, asked for either
    // opening or by the answered-ask reading, so the refusal names both
    // reasons rather than this launch's opening.
    const refusal = bound === 'hour' ? `LIVENESS: ${BOUND_WORDS} ${HOUR_LIMIT} times in 60 minutes; not restarting again (${times.length} in 24 hours)`
      : bound === 'day' ? `LIVENESS: ${BOUND_WORDS} ${DAY_LIMIT} times in 24 hours; not restarting again (${times.length} in 24 hours)`
        : null;
    if (refusal !== null) {
      // Named on the poll that saw the line; the later polls that still
      // refuse it stay quiet until one may ask.
      if (seenNow) notes.push(`LIVENESS: child-${index} ${words} at ${child.at} (${times.length} in 24 hours)`, refusal);
    } else {
      const asked = [...times, now];
      if (!writeState(file, { times: asked, child: { ...child, requested: true } })) {
        notes.push(`LIVENESS: child-${index} ${words} at ${child.at}; ${STATE_FILE} could not be written, so no restart is asked (${times.length} in 24 hours)`);
        return { requested: false, notes };
      }
      requested = writeRestartRequest(runDir, now, 'supervisor', REASON);
      if (!requested) {
        // Nothing was asked, so the file goes back to this launch seen and not
        // asked, with this time uncounted, and the next poll asks again. Where
        // that write fails too, the file still records this launch as asked
        // with this time counted, so no later poll asks for it.
        if (!writeState(file, { times, child })) {
          notes.push(`LIVENESS: child-${index} ${words} at ${child.at}; restart.request could not be written and ${STATE_FILE} could not be put back, so it still records this restart as asked and no later poll asks for this launch (${asked.length} in 24 hours)`);
          return { requested, notes };
        }
        notes.push(`LIVENESS: child-${index} ${words} at ${child.at}; restart.request could not be written (${times.length} in 24 hours)`);
        return { requested, notes };
      }
      notes.push(`LIVENESS: child-${index} ${words} at ${child.at}; restart asked (${asked.length} in 24 hours)`);
      return { requested, notes };
    }
  }

  const after = { times, child };
  if (JSON.stringify(after) !== before) writeState(file, after);
  return { requested, notes };
}

export function checkPluginUnload(opts) {
  try {
    return check(opts || {});
  } catch (e) {
    return { requested: false, notes: [] };
  }
}

// A signal's age in whole seconds for the supervisor's log line.
function secs(ms) {
  return typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms / 1000) + 's' : 'unknown';
}

function checkSilent({ runDir, launchedAt, childIndex, now, answered, silent, ages }) {
  const none = { requested: false, notes: [] };
  if (!runDir || typeof now !== 'number' || !Number.isFinite(now)) return none;
  // The bound is kept per launch, so a child with no launch time is not
  // asked for here.
  if (typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) return none;
  const index = Number.isInteger(childIndex) ? childIndex : 0;
  const file = path.join(runDir, STATE_FILE);
  const state = readState(file);
  const times = state.times.filter((t) => t > now - DAY_MS && t <= now);
  const own = state.child && state.child.launchedAt === launchedAt ? { ...state.child, index } : null;
  // A launch already asked for, by an unload line or by this reading.
  if (own && own.requested) return none;
  // A reading with no silent flags, such as the poll's stand-in where the
  // liveness reading failed, says nothing about the plugin, so the wait is
  // left as it was.
  if (!silent || typeof silent !== 'object') return none;
  const quiet = silent.heartbeat === true && silent.probe === true;
  // A wait stamped ahead of the clock, as after the clock steps back, reads
  // as none and is rewritten below, so it never asks once the clock passes
  // it.
  const ahead = !!own && own.waitingSince !== null && own.waitingSince > now;
  const since = own && own.waitingSince !== null && !ahead ? own.waitingSince : null;

  if (since === null) {
    if (answered === true && quiet) writeState(file, { times, child: { ...(own || newChild(index, launchedAt)), waitingSince: now } });
    else if (ahead) writeState(file, { times, child: { ...own, waitingSince: null } });
    return none;
  }
  if (!quiet) {
    writeState(file, { times, child: { ...own, waitingSince: null } });
    return none;
  }
  if (now - since < SILENT_WAIT_MS) return none;

  const line = `LIVENESS: child-${index} plugin silent after an answered ask (heartbeat ${secs(ages && ages.heartbeat)}, probe ${secs(ages && ages.probe)})`;
  const ended = { ...own, waitingSince: null };
  const bound = boundHeld(times, now);
  if (bound !== null) {
    // The record keeps seen and requested as they were, so the unload line's
    // path does not retry this held request, and the next cleared ask tries
    // again. With the wait ended this line is written once per answered ask
    // rather than on every poll.
    writeState(file, { times, child: ended });
    return { requested: false, notes: [`${line}, restart held by the ${bound === 'hour' ? '60-minute' : '24-hour'} bound`] };
  }
  const asked = [...times, now];
  if (!writeState(file, { times: asked, child: { ...ended, requested: true } })) {
    return { requested: false, notes: [`${line}; ${STATE_FILE} could not be written, so no restart is asked (${times.length} in 24 hours)`] };
  }
  const requested = writeRestartRequest(runDir, now, 'supervisor', SILENT_REASON);
  if (!requested) {
    // Nothing was asked, so the file goes back to this launch waiting and
    // not asked, with this time uncounted, and the next poll asks again.
    // Where that write fails too, the file still records this launch as
    // asked with this time counted, so no later poll asks for it.
    if (!writeState(file, { times, child: own })) {
      return { requested, notes: [`${line}; restart.request could not be written and ${STATE_FILE} could not be put back, so it still records this restart as asked and no later poll asks for this launch (${asked.length} in 24 hours)`] };
    }
    return { requested, notes: [`${line}; restart.request could not be written (${times.length} in 24 hours)`] };
  }
  return { requested, notes: [line] };
}

export function checkPluginSilent(opts) {
  try {
    return checkSilent(opts || {});
  } catch (e) {
    return { requested: false, notes: [] };
  }
}
