// bin/supervise-plugin-unload.mjs - Has Claude Code unloaded this child's
// personas plugin, and may the supervisor ask for a restart because of it.
//
// A session whose plugin is gone cannot say so: every liveness stamp the
// supervisor reads comes from that plugin. Claude Code itself writes one line
// to the child's claude-debug.log when it unloads a plugin that ignored its
// hook signal, and the supervisor reads that line here. The line's shape, as
// Claude Code 2.1.337 writes it:
//
//   2026-12-07T15:08:58.085Z [ERROR] personas: personas was unloaded: it crashed the hooks worker
//
// readUnloadLine(logPath, launchedAt, fromByte) reads the log from fromByte
// and returns { byte, unloaded, at }: the byte to read from next time, whether
// the new text holds an unload line for this launch, and that line's time as
// an ISO string re-made from the parsed stamp (never the line's own text). A
// line counts only where its text, after the stamp and one space, opens with
// the unload words, so the same words further into a line, such as a tool's
// output echoed into the log, do not count. It counts only where its stamp is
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
// for this reason in the last 24 hours, and for the current child alone its
// number, its launchedAt, the byte read to, whether its unload line was seen,
// whether its request was written, and the line's time. A launch the file
// does not name starts from byte 0 with nothing seen. On an unload line it
// writes restart.request through writeRestartRequest
// (bin/supervise-restart-request.mjs) with the reason "plugin unloaded", at
// most once per launch, and not where three requests for this reason fall in
// the last 60 minutes or six in the last 24 hours. A child refused by either
// bound stays recorded as seen with no request, and its request is written at
// the first later poll both bounds allow. It returns { requested, notes }:
// whether a request was written, and the lines for the supervisor's log.
//
// The count file is replaced whole through a temporary name and a rename, and
// a request is written only after the file recording it is, so a count file
// that cannot be written asks for no restart rather than losing the bound on
// every launch. Where restart.request then cannot be written, the count file
// is put back to the launch seen and not asked, with that time uncounted, so
// the next poll asks again. A file that is missing, unreadable, not JSON or the wrong
// shape reads as empty. Neither export throws.
//
// Exports and runs nothing at load, so bin/supervise-poll.mjs can import it.

import fs from 'node:fs';
import path from 'node:path';
import { writeRestartRequest } from './supervise-restart-request.mjs';

const UNLOAD_OPENING = '[ERROR] personas: personas was unloaded';
const STAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z) /;
const STATE_FILE = 'plugin-unload.json';
const HOUR_MS = 60 * 60000;
const DAY_MS = 24 * HOUR_MS;
const HOUR_LIMIT = 3;
const DAY_LIMIT = 6;
const REASON = 'plugin unloaded';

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

// The first unload line for this launch in a block of text, as an ISO time,
// or null.
function firstUnload(text, launchedAt) {
  if (text.indexOf(UNLOAD_OPENING) === -1) return null;
  for (const raw of text.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const m = STAMP.exec(line);
    if (!m || !line.startsWith(UNLOAD_OPENING, m[0].length)) continue;
    const ms = Date.parse(m[1]);
    if (Number.isFinite(ms) && ms >= launchedAt) return new Date(ms).toISOString();
  }
  return null;
}

export function readUnloadLine(logPath, launchedAt, fromByte) {
  const start = Number.isInteger(fromByte) && fromByte >= 0 ? fromByte : 0;
  const none = { byte: start, unloaded: false, at: null };
  if (!logPath || typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) return none;
  try {
    let size;
    try { size = fs.statSync(logPath).size; } catch (e) { return none; }
    let at = null;
    let from = start;
    if (start > size) {
      // The rotated file no longer grows, so its last line is read whole.
      at = firstUnload(readFrom(logPath + '.1', start).toString('utf8'), launchedAt);
      from = 0;
    }
    const buf = readFrom(logPath, from);
    const end = buf.lastIndexOf(0x0a);
    const byte = end === -1 ? from : from + end + 1;
    if (at === null && end !== -1) at = firstUnload(buf.subarray(0, end + 1).toString('utf8'), launchedAt);
    return { byte, unloaded: at !== null, at };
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
    ? { index: c.index, launchedAt: c.launchedAt, byte: c.byte, seen: c.seen, requested: c.requested, at: isoOrNull(c.at) }
    : null;
  return { times, child };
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
    writeState(file, { times, child: { index, launchedAt: null, byte: 0, seen: false, requested: false, at: null } });
    return { requested: false, notes: [`PLUGIN_UNLOAD child-${index}: no launch time is recorded for this child, so its debug log is not read for the plugin's unload line`] };
  }

  const child = state.child && state.child.launchedAt === launchedAt
    ? { ...state.child, index }
    : { index, launchedAt, byte: 0, seen: false, requested: false, at: null };
  const read = readUnloadLine(logPath, launchedAt, child.byte);
  child.byte = read.byte;
  const notes = [];
  let seenNow = false;
  if (read.unloaded) {
    if (child.seen) {
      notes.push(`LIVENESS: child-${index} plugin unloaded again at ${read.at}; one restart per launch (${times.length} in 24 hours)`);
    } else {
      child.seen = true;
      child.at = read.at;
      seenNow = true;
    }
  }

  let requested = false;
  if (child.seen && !child.requested) {
    const inHour = times.filter((t) => t > now - HOUR_MS).length;
    const refusal = inHour >= HOUR_LIMIT ? `LIVENESS: plugin unloaded ${HOUR_LIMIT} times in 60 minutes; not restarting again (${times.length} in 24 hours)`
      : times.length >= DAY_LIMIT ? `LIVENESS: plugin unloaded ${DAY_LIMIT} times in 24 hours; not restarting again (${times.length} in 24 hours)`
        : null;
    if (refusal !== null) {
      // Named on the poll that saw the line; the later polls that still
      // refuse it stay quiet until one may ask.
      if (seenNow) notes.push(`LIVENESS: child-${index} plugin unloaded at ${child.at} (${times.length} in 24 hours)`, refusal);
    } else {
      const asked = [...times, now];
      if (!writeState(file, { times: asked, child: { ...child, requested: true } })) {
        notes.push(`LIVENESS: child-${index} plugin unloaded at ${child.at}; ${STATE_FILE} could not be written, so no restart is asked (${times.length} in 24 hours)`);
        return { requested: false, notes };
      }
      requested = writeRestartRequest(runDir, now, 'supervisor', REASON);
      if (!requested) {
        // Nothing was asked, so the file goes back to this launch seen and not
        // asked, with this time uncounted, and the next poll asks again. Where
        // that write fails too, the file still records this launch as asked
        // with this time counted, so no later poll asks for it.
        if (!writeState(file, { times, child })) {
          notes.push(`LIVENESS: child-${index} plugin unloaded at ${child.at}; restart.request could not be written and ${STATE_FILE} could not be put back, so it still records this restart as asked and no later poll asks for this launch (${asked.length} in 24 hours)`);
          return { requested, notes };
        }
        notes.push(`LIVENESS: child-${index} plugin unloaded at ${child.at}; restart.request could not be written (${times.length} in 24 hours)`);
        return { requested, notes };
      }
      notes.push(`LIVENESS: child-${index} plugin unloaded at ${child.at}; restart asked (${asked.length} in 24 hours)`);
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
