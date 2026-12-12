// bin/supervise-relay-attach.mjs - Did this child's session attach to the
// Channels relay, and may the supervisor ask for a restart because it did not.
//
// The relay is the only way the operator reaches a persona, and a session
// whose relay never started runs unseen. Only the broker knows whether a
// session's relay is attached. It publishes that on a loopback route that
// needs no key: GET http://127.0.0.1:<port>/sessions answers one object whose
// sessions field is an array of public session records (the /sessions route
// in Channels broker/intake.ts), each with lineage, state and lastRelayAt, the
// broker's clock in epoch milliseconds at the relay's attach and at each of
// its heartbeats. The supervisor and the broker share one machine's clock.
//
// isAttached(body, lineage, launchedAt) answers whether the parsed body's
// sessions array lists a record whose lineage is the supervisor's, whose
// state is live, and whose lastRelayAt is a finite number at or after
// launchedAt, the instant the child was launched. A record an earlier child
// left has an older stamp, so it cannot pass for this one. A body that is not
// an object holding a sessions array, a bare array among them, an entry that
// is not an object, or any other value reads as not attached.
//
// decideRelayAttach(input) is the pure rule for one poll. Its input is the
// newest probe's answer this poll ('attached', 'not-attached', 'no-answer',
// or null where this poll sent none), the time since the launch, the count
// of launches in a row that did not attach, this launch's flags, the time
// since the launch at which the broker began answering (answeredSince), the
// time since the launch of the first not-attached answer that counted in an
// unbroken run of them (notAttachedSince), whether the child is the agy
// engine's stand-in, and the child's debug log path. answeredSince is
// cleared by a probe the broker left unanswered, and set by the first
// answered probe after a clear. notAttachedSince is set by the first
// counting answer while it is clear, and cleared by any other probe: one the
// broker left unanswered, a not-attached answer that does not count, and an
// attached one. A value that is not a finite number, or that is later than
// the time since the launch, reads as cleared. A not-attached answer counts
// only at or after 180 seconds, on a launch that never attached, where the
// broker has answered for RECONNECT_MS, 30 seconds, with no unanswered probe
// between, since the Channels broker lets a healthy relay reconnect for that
// long after it answers again. Before 30 seconds it does nothing. Each of
// these is done once per launch:
//   - attached, whenever a probe first reads so: the attached line, the count
//     goes to 0, and no request is made for this launch;
//   - at or after 180 seconds, the first probe the broker left unanswered,
//     where no ERROR line has been written: one line saying so with the
//     probe's own time since the launch, and no restart, since the relay
//     attaches by itself when the broker returns. A later counting answer
//     still writes the ERROR line;
//   - at or after 180 seconds, the first not-attached answer that counts:
//     one line opening "ERROR: relay-attach:" that names the file where the
//     relay writes its reason. For a Claude Code child that is the child's
//     debug file, and the line says a start Claude Code skipped leaves none
//     there. An agy child starts its own relay, whose stand-in writes no
//     debug file and writes relay.log in the child folder, so its line names
//     that relay.log. That poll adds 1 to the count, which is the only
//     place the count grows, so a launch adds at most 1;
//   - at or after 16 minutes, a not-attached answer that counts, on a launch
//     that never attached, where notAttachedSince is at least
//     REQUEST_GAP_MS, 60 seconds, old: one restart request, only where the
//     count before this launch's 1 was 0, so each row of launches that did
//     not attach asks once. So a request needs two counting answers 60
//     seconds apart with no other probe between, 90 seconds of unbroken
//     answers from the broker, as long as the broker's own grace for a
//     relay to come back after the broker restarts. Since notAttachedSince
//     is kept from 180 seconds on, a relay that never attached gets its
//     request on the first probe at or after 16 minutes, at the default
//     poll interval, where the broker answers steadily. Two broker
//     restarts, each inside the minute before consecutive probes, can still
//     restart a healthy persona once, at its turn's end. An agy child gets
//     one line in its place, and never a request.
// While the broker answers on and off, no ERROR line and no request come
// until it answers steadily, and its first unanswered probe at or after 180
// seconds, where no ERROR line has been written, writes the line saying it
// did not answer. A launch whose every
// probe went unanswered never writes the ERROR line, so it leaves the count
// as it found it. It returns
// { lines, request, count, flags, answeredSince, notAttachedSince },
// the lines built from the given numbers and the debug log path alone, and
// the two times updated.
//
// checkRelayAttach({ runDir, lineage, launchedAt, engine, debugLogPath, now })
// is the async step the poll's entry awaits before it runs the poll
// (bin/supervise-poll.mjs). An empty lineage, which bin/supervise.sh passes
// for an adopted child and under --no-channel, means no check: it returns
// no lines and touches nothing. Otherwise it keeps its memory in
// <runDir>/relay-attach.json, since the poll is a fresh process each time:
// the count, and for the current launch alone its launchedAt, its flags, the
// last probe's time, answeredSince and notAttachedSince. A file that does not
// hold either time reads it as cleared. A launch the
// file does not name starts with nothing written and keeps the count. It
// probes from 30 seconds after the launch on each poll until 180 seconds,
// then on the first poll at or after 180 seconds and at most once a minute
// after that. It stops probing once the launch attached, and once a Claude
// Code child's request was decided. A probe is one GET of
// /sessions on 127.0.0.1, on the port CHANNEL_BROKER_PORT names where that
// is a whole number from 1 to 65535 and on 8787 otherwise, as brokerPortOf
// in engine/relay-client.ts reads it. It sends no body and no key, keeps no
// connection alive, and gives up after 3 seconds. An answer other than a 200
// whose body parses as JSON reads as the broker not answering, the side on
// which nothing is restarted. No field of any record reaches a line. A
// request goes through writeRestartRequest (bin/supervise-restart-request.mjs)
// with at the instant of the write, by "supervisor" and the reason "relay
// not attached". It returns { lines, requested, probe }: the lines for the
// supervisor's log, whether restart.request was written, and this poll's
// probe answer or null.
//
// The state file is replaced whole through a temporary name and a rename,
// and a request is written only after the file recording it is, so a file
// that cannot be written asks for no restart rather than losing the bound.
// Where restart.request then cannot be written, the file is put back to not
// asked, so a later poll asks again. A file that is missing, unreadable, not
// JSON or the wrong shape reads as a count of 0 and no launch. No export
// throws, and the async step never rejects.
//
// Exports and runs nothing at load, so bin/supervise-poll.mjs can import it.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { writeRestartRequest } from './supervise-restart-request.mjs';

export const PROBE_START_MS = 30000;
export const VERDICT_MS = 180000;
export const PROBE_INTERVAL_MS = 60000;
export const REPAIR_MS = 960000;
export const REQUESTS_PER_ROW = 1;
// The Channels broker lets a relay reconnect up to 30 seconds after the
// broker answers again (RELAY_MAX_RECONNECT_DELAY_MS in Channels
// broker/config.ts), so a not-attached answer counts only after the broker
// has answered this long with no unanswered probe between.
export const RECONNECT_MS = 30000;
// The Channels broker ends a relay's session only after a grace of three
// reconnect delays (RELAY_RESTART_GRACE_MS = 3 * RELAY_MAX_RECONNECT_DELAY_MS
// in Channels broker/config.ts). A request needs two counting answers this
// far apart with no other probe between, which means 90 seconds of unbroken
// answers from the broker.
export const REQUEST_GAP_MS = 2 * RECONNECT_MS;
export const FETCH_LIMIT_MS = 3000;
export const DEFAULT_PORT = 8787;

const STATE_FILE = 'relay-attach.json';
const REASON = 'relay not attached';
const FLAG_NAMES = ['attached', 'silent', 'error', 'requested', 'answered'];

export function isAttached(body, lineage, launchedAt) {
  try {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return false;
    const sessions = body.sessions;
    if (!Array.isArray(sessions) || typeof lineage !== 'string' || lineage === '') return false;
    if (typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) return false;
    return sessions.some((r) => r !== null && typeof r === 'object' && !Array.isArray(r)
      && r.lineage === lineage && r.state === 'live'
      && typeof r.lastRelayAt === 'number' && Number.isFinite(r.lastRelayAt) && r.lastRelayAt >= launchedAt);
  } catch (e) {
    return false;
  }
}

function freshFlags() {
  return { attached: false, silent: false, error: false, requested: false, answered: false };
}

function flagsOf(value) {
  const flags = freshFlags();
  if (value && typeof value === 'object') for (const k of FLAG_NAMES) flags[k] = value[k] === true;
  return flags;
}

// A path for a log line, on one line with no tab, so the poll's tab-joined
// twelfth line splits back into the same lines.
function printable(text) {
  return String(text).replace(/[\u0000-\u001f\u007f]+/g, ' ');
}

// A time since the launch kept in the state file (answeredSince or
// notAttachedSince), or null where it is cleared. Any value that is not a
// finite number reads as null, and so does a value later than elapsedMs,
// which a clock set backwards leaves.
function sinceOf(value, elapsedMs) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return typeof elapsedMs === 'number' && value > elapsedMs ? null : value;
}

function decide({ probe, elapsedMs, count, flags, answeredSince, notAttachedSince, agy, debugLogPath }) {
  const was = flagsOf(flags);
  const next = { ...was };
  const rowCount = Number.isInteger(count) && count >= 0 ? count : 0;
  let since = sinceOf(answeredSince, elapsedMs);
  let notSince = sinceOf(notAttachedSince, elapsedMs);
  let newCount = rowCount;
  const lines = [];
  let request = false;
  const result = () => ({ lines, request, count: newCount, flags: next, answeredSince: since, notAttachedSince: notSince });
  if (typeof elapsedMs !== 'number' || !Number.isFinite(elapsedMs) || elapsedMs < PROBE_START_MS) {
    return result();
  }
  const answered = probe === 'attached' || probe === 'not-attached';
  if (answered) next.answered = true;
  if (probe === 'no-answer') since = null;
  else if (answered && since === null) since = elapsedMs;
  const seconds = Math.floor(elapsedMs / 1000);
  // A not-attached answer counts only at or after VERDICT_MS, on a launch
  // that never attached, once the broker has answered for RECONNECT_MS with
  // no unanswered probe between, since a healthy relay may still be
  // reconnecting to a broker that has just come back. The first counting
  // answer in an unbroken run of them sets notSince, and any other probe
  // clears it.
  const counts = probe === 'not-attached' && !was.attached && elapsedMs >= VERDICT_MS
    && elapsedMs - since >= RECONNECT_MS;
  if (probe !== null && probe !== undefined) notSince = counts ? (notSince === null ? elapsedMs : notSince) : null;

  if (probe === 'attached') {
    if (!was.attached) lines.push(`relay-attach: attached, ${seconds} s after the launch`);
    next.attached = true;
    newCount = 0;
    return result();
  }
  if (was.attached || elapsedMs < VERDICT_MS) return result();

  // The first unanswered probe at or after VERDICT_MS writes this line on a
  // launch with no ERROR line yet, whatever the broker answered before, so a
  // broker that answered and then went down still leaves its line.
  if (probe === 'no-answer' && !was.error && !was.silent) {
    next.silent = true;
    lines.push(`relay-attach: the broker did not answer ${seconds} s after the launch; nothing is restarted, since the relay attaches by itself when the broker returns`);
  }
  if (!counts) return result();

  // The count before this launch added its 1, read before this poll adds it.
  const before = was.error ? rowCount - 1 : rowCount;
  if (!was.error) {
    next.error = true;
    newCount = rowCount + 1;
    // An agy child's stand-in writes its relay's error stream to relay.log in
    // the child folder and writes no debug log, so its line names that file.
    const named = debugLogPath && agy ? path.join(path.dirname(debugLogPath), 'relay.log') : debugLogPath;
    const log = named ? printable(named) : 'the child\'s debug log, which is not named';
    const row = before >= REQUESTS_PER_ROW
      ? `; launch ${newCount} in a row with no relay, past the one restart a row is given`
      : '';
    // Claude Code skips a relay start that failed, leaving no reason in the
    // debug log; an agy child starts its own relay, so only the log is named.
    const skipped = agy ? '' : ', and a start Claude Code skipped leaves none there';
    lines.push(`ERROR: relay-attach: the broker lists no live relay for this persona ${seconds} s after the launch; the relay's reason is in ${log}${skipped}${row}`);
  }
  // The request waits for counting answers REQUEST_GAP_MS apart with no
  // other probe between, so a relay still reconnecting after a broker
  // restart no probe saw is not restarted.
  if (elapsedMs >= REPAIR_MS && elapsedMs - notSince >= REQUEST_GAP_MS
    && !was.requested && before >= 0 && before < REQUESTS_PER_ROW) {
    next.requested = true;
    if (agy) lines.push('relay-attach: an agy child is not restarted for its relay');
    else request = true;
  }
  return result();
}

export function decideRelayAttach(input) {
  try {
    return decide(input || {});
  } catch (e) {
    const flags = flagsOf(input && input.flags);
    const count = input && Number.isInteger(input.count) && input.count >= 0 ? input.count : 0;
    return {
      lines: [], request: false, count, flags,
      answeredSince: sinceOf(input && input.answeredSince),
      notAttachedSince: sinceOf(input && input.notAttachedSince),
    };
  }
}

// The broker's port where CHANNEL_BROKER_PORT is a whole number from 1 to
// 65535, written from the number, and DEFAULT_PORT otherwise, by the rule
// brokerPortOf in engine/relay-client.ts applies.
function brokerPort(value) {
  if (typeof value !== 'string' || !/^[0-9]{1,5}$/.test(value)) return DEFAULT_PORT;
  const port = Number(value);
  return port >= 1 && port <= 65535 ? port : DEFAULT_PORT;
}

// One GET of /sessions. Resolves to { answered: true, body } on a 200 whose
// body parses as JSON, and to { answered: false } on anything else, including
// the limit running out. Never rejects.
function fetchSessions(port, limitMs) {
  return new Promise((resolve) => {
    let done = false;
    let req = null;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (req) req.destroy();
      resolve(value);
    };
    const timer = setTimeout(() => finish({ answered: false }), limitMs);
    try {
      req = http.get({ host: '127.0.0.1', port, path: '/sessions', agent: false, headers: { connection: 'close' } }, (res) => {
        if (res.statusCode !== 200) { res.resume(); finish({ answered: false }); return; }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try { finish({ answered: true, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }); } catch (e) { finish({ answered: false }); }
        });
        res.on('error', () => finish({ answered: false }));
      });
      req.on('error', () => finish({ answered: false }));
    } catch (e) {
      finish({ answered: false });
    }
  });
}

function readState(file) {
  let parsed;
  try { parsed = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { count: 0, launch: null }; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { count: 0, launch: null };
  const count = Number.isInteger(parsed.count) && parsed.count >= 0 ? parsed.count : 0;
  const l = parsed.launch;
  const launch = l && typeof l === 'object' && !Array.isArray(l)
    && typeof l.launchedAt === 'number' && Number.isFinite(l.launchedAt)
    && (l.lastProbeAt === null || (typeof l.lastProbeAt === 'number' && Number.isFinite(l.lastProbeAt)))
    && l.flags && typeof l.flags === 'object' && FLAG_NAMES.every((k) => typeof l.flags[k] === 'boolean')
    ? {
      launchedAt: l.launchedAt, lastProbeAt: l.lastProbeAt,
      answeredSince: sinceOf(l.answeredSince), notAttachedSince: sinceOf(l.notAttachedSince), flags: flagsOf(l.flags),
    }
    : null;
  return { count, launch };
}

// Replaces the state file whole: the temporary name is unique to this
// process, and the rename replaces the previous file in one step. Any entry
// already at the temporary name is removed first (a link itself, never its
// target) and the write creates the file only where none exists, so a link
// planted at that name is never written through.
function writeState(file, state) {
  const tmp = file + '.tmp.' + process.pid;
  try {
    fs.rmSync(tmp, { force: true });
    fs.writeFileSync(tmp, JSON.stringify(state), { flag: 'wx' });
    fs.renameSync(tmp, file);
    return true;
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (e2) { /* nothing was left */ }
    return false;
  }
}

// Whether this poll probes: from PROBE_START_MS on each poll until VERDICT_MS,
// then on the first poll at or after VERDICT_MS and at most once each
// PROBE_INTERVAL_MS after it. It stops once the launch attached, and once a
// Claude Code child's request was decided, since that child is restarting;
// an agy child is still probed, so a late attach is still logged and counted.
function probeDue(launch, elapsedMs, now, agy) {
  if (elapsedMs < PROBE_START_MS || launch.flags.attached || (launch.flags.requested && !agy)) return false;
  if (elapsedMs < VERDICT_MS || launch.lastProbeAt === null) return true;
  if (launch.lastProbeAt < launch.launchedAt + VERDICT_MS) return true;
  return now - launch.lastProbeAt >= PROBE_INTERVAL_MS;
}

async function check({ runDir, lineage, launchedAt, engine, debugLogPath, now }) {
  const none = { lines: [], requested: false, probe: null };
  if (!runDir || typeof lineage !== 'string' || lineage === '') return none;
  if (typeof launchedAt !== 'number' || !Number.isFinite(launchedAt)) return none;
  const at = typeof now === 'number' && Number.isFinite(now) ? now : Date.now();
  const elapsedMs = at - launchedAt;
  if (elapsedMs < PROBE_START_MS) return none;

  const file = path.join(runDir, STATE_FILE);
  const state = readState(file);
  const launch = state.launch && state.launch.launchedAt === launchedAt
    ? state.launch
    : { launchedAt, lastProbeAt: null, answeredSince: null, notAttachedSince: null, flags: freshFlags() };
  // claude-code and claude-sdk both run Claude Code, which starts the relay
  // and writes the debug file, so only agy is read apart.
  const agy = engine === 'agy';
  if (!probeDue(launch, elapsedMs, at, agy)) return none;

  const port = brokerPort(process.env.CHANNEL_BROKER_PORT);
  const got = await fetchSessions(port, FETCH_LIMIT_MS);
  const probe = !got.answered ? 'no-answer' : isAttached(got.body, lineage, launchedAt) ? 'attached' : 'not-attached';
  const verdict = decideRelayAttach({
    probe, elapsedMs, count: state.count, flags: launch.flags,
    answeredSince: launch.answeredSince, notAttachedSince: launch.notAttachedSince, agy, debugLogPath,
  });
  const after = {
    count: verdict.count,
    launch: {
      launchedAt, lastProbeAt: at,
      answeredSince: verdict.answeredSince, notAttachedSince: verdict.notAttachedSince, flags: verdict.flags,
    },
  };
  const lines = [...verdict.lines];
  if (!verdict.request) {
    writeState(file, after);
    return { lines, requested: false, probe };
  }
  if (!writeState(file, after)) {
    lines.push(`relay-attach: ${STATE_FILE} could not be written, so no restart is asked`);
    return { lines, requested: false, probe };
  }
  const requested = writeRestartRequest(runDir, Date.now(), 'supervisor', REASON);
  if (!requested) {
    // Nothing was asked, so the file goes back to this launch not asked, and
    // a later poll asks again. Where that write fails too, the file still
    // records the request as made, and no later poll asks for this launch.
    const put = writeState(file, { ...after, launch: { ...after.launch, flags: { ...after.launch.flags, requested: false } } });
    lines.push(put
      ? 'relay-attach: restart.request could not be written'
      : `relay-attach: restart.request could not be written and ${STATE_FILE} could not be put back, so no later poll asks for this launch`);
    return { lines, requested: false, probe };
  }
  lines.push(`relay-attach: restart asked, ${Math.floor(elapsedMs / 1000)} s after the launch, the first launch in a row with no relay`);
  return { lines, requested: true, probe };
}

export async function checkRelayAttach(opts) {
  try {
    return await check(opts || {});
  } catch (e) {
    return { lines: [], requested: false, probe: null };
  }
}
