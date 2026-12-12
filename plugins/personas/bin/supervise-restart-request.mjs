// bin/supervise-restart-request.mjs - When was this persona last asked to restart.
//
// The coordinator persona's fleet_restart tool (hooks/index.ts) asks for a
// restart of another persona by writing one file into that persona's
// run directory, restart.request, holding one JSON object { at, by, reason }
// with at in epoch milliseconds. The request is a file rather than a
// restart_requested decision because the persona's store has one writer, the
// session that owns it, and the coordinator is not that session.
//
// readRestartRequest(runDir, now) returns that file's at, or null. The
// supervisor reads it as the same fact as the store's restart_requested:
// bin/supervise-poll.mjs and the natural-exit path in bin/supervise.sh each
// take the later of the two, and the decide unit restarts on a request newer
// than the child's start. A request the restart has served is therefore
// stale by construction, since the new child starts after it, so nothing
// deletes the file.
//
// Null for a file that is missing or unreadable, that is not JSON, that is
// not an object, whose at is not a finite number, or whose at is more than
// one minute ahead of now. A request dated ahead of the clock stays newer
// than every child the supervisor launches, so reading it would restart the
// persona on every poll; the minute is slack for two clocks on one machine.
// A now that is not a number admits no request, the side on which a missed
// restart is the cost rather than a loop.
// The tool writes the file in one write rather than through a rename, so a
// read that lands mid-write sees a truncated object, parses as nothing, and
// reads as no request until the next poll reads the whole file. Never throws.
//
// writeRestartRequest(runDir, at, by, reason) is the supervisor's own writer
// of the same file, beside the reader so the two cannot disagree on the
// shape. The supervisor asks for its own child's restart through it in three
// checks: where Claude Code's debug log says the child's personas plugin is
// gone, with the reason "plugin unloaded", and where the child's session
// answered the final ask while its heartbeat and its probe stayed silent,
// with the reason "plugin silent" (both bin/supervise-plugin-unload.mjs), and
// where the child's session has not attached to the Channels relay 16
// minutes after its launch (bin/supervise-relay-attach.mjs). It writes
// { at, by, reason } through a temporary name and a rename, so this reader
// never meets a half-written request from it, and returns whether the file
// was written. Never throws.
//
// Exports the reader, a pure function, and the writer, and runs nothing at
// load, so bin/supervise-poll.mjs can import it and bin/supervise.sh can call
// it from a node -e snippet.

import fs from 'node:fs';
import path from 'node:path';

const FUTURE_SLACK_MS = 60000;

export function writeRestartRequest(runDir, at, by, reason) {
  if (!runDir || typeof at !== 'number' || !Number.isFinite(at)) return false;
  const file = path.join(runDir, 'restart.request');
  const tmp = file + '.tmp.' + process.pid;
  try {
    fs.writeFileSync(tmp, JSON.stringify({ at, by: String(by), reason: String(reason) }));
    fs.renameSync(tmp, file);
    return true;
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (e2) { /* nothing was left */ }
    return false;
  }
}

export function readRestartRequest(runDir, now) {
  if (!runDir) return null;
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(path.join(runDir, 'restart.request'), 'utf8'));
  } catch (e) {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const at = parsed.at;
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  if (!(at <= now + FUTURE_SLACK_MS)) return null;
  return at;
}
