// fleet.ts: the fleet reading. readFleetRows turns the roster, each roster
// persona's keeper files and its commons entry into one row per persona,
// the reader the fleet_status tool and the coordinator's wake share, and
// fleetReadingOf compares one such report against the reading an earlier
// tick left, producing the new reading and the [FLEET] prompt's lines.
//
// No `import $` and no side effects at load. The engine's loader follows `$`
// only into functions declared in hooks/index.ts and refuses the whole module
// where `$` crosses an import, so this file takes a FleetHost that
// hooks/index.ts builds over `$` with hostOf, as the beat and the seam do.

import {
  askStateOf,
  bracketSafeText,
  isStoredAskEntry,
  fleetClassValue,
  headPoints,
  oneLine,
  releaserOf,
  ASKS_OPEN_BLOCKING_MAX,
  FLEET_ENTRY_PROBLEMS_KEY,
  FLEET_HEALTH,
  FLEET_ROSTER_STATE_KEY,
  LINE_TERMINATOR,
  type AskState,
  type FleetHealth,
  type FleetHealthMemo,
  type GoalNode,
} from "./agent-state";
import { commonsWinner, INBOX_DRAIN_IDLE_TICKS, type CommonsEntry, type UnionedClaim } from "./commons";
import type { PluginHost } from "./host";
import { personaNameProblem, quoteCarriedLines, quoteContinuationLines } from "./operator";
import { cachePartText } from "./cache-clock";
import { PERSONA_STORE_FILENAME, readPersonaStore } from "./store-files";
import { boundedText, safeErrorText, stripBom } from "./text";

// What the fleet reading needs from the host: the two file calls its roster
// and keeper reads make. readFile rejects on a missing file and fileExists
// never does, which is what each read's own guard below is written against.
export type FleetHost = Pick<PluginHost, "readFile" | "fileExists">;

// --- Fleet status: one row per roster persona, for the fleet_status tool ---

// The process keeper's relaunch ladder, in seconds. bin/keeper-functions.ps1
// holds the same three numbers as KeeperBaseDelaySeconds,
// KeeperMaxDelaySeconds and KeeperResetUptimeSeconds. The ladder starts at the
// base, doubles on a crash-class exit up to the cap, and returns to the base
// after a run that lasted the reset uptime, so a keeper.json whose
// currentDelay is above the base is a persona the keeper has escalated, and
// one whose current run has lasted the reset uptime goes back to the base at
// its next exit. The two files carry one value each, pinned by
// test-personas/fleet-status-unit-test.mjs.
const KEEPER_BASE_DELAY_SECONDS = 300;
const KEEPER_MAX_DELAY_SECONDS = 14400;
const KEEPER_RESET_UPTIME_SECONDS = 3600;

// One roster persona's line in the fleet report. The keeper half comes from
// <rundir>/keeper.json and <rundir>/keeper.hold or keeper.park, the commons
// half from the persona's own commons entry, and `note` carries whatever
// could not be read, so an unreadable persona costs its own row's detail and
// not the report.
type FleetRow = {
  name: string;
  enabled: boolean;
  // Where this persona stands, from the process keeper's marker and state file
  // qualified by whether a live session holds its commons claim. "held" is
  // either marker deciding the next start, a keeper.hold stopping it or a
  // keeper.park whose boot marker stops it until the next boot or the
  // operator's -Release, and it outranks the rest because it decides what
  // happens next whatever is running now. "stopped" is a signalled exit
  // (130 or 143), on which bin/keeper-functions.ps1
  // returns Action 'exit' and the wrapper leaves without relaunching and
  // without writing a marker.
  // Under a live claim it holds only while that claim's heartbeat is older
  // than the exit, which is the exiting session still standing in the store.
  // "running" is a live claim under no marker and under no exit newer than the
  // claim: a session is up, whatever ladder the last supervisor exit left
  // behind. The last three describe a persona no live
  // session is holding, read out of the ladder position keeper.json records.
  // "backing off" is a ladder that has climbed above the base after a
  // crash-class exit, and "relaunching" is a ladder still at the base.
  // "unknown" is a persona whose keeper state could not be read, the marker
  // check that threw among them.
  action: "held" | "running" | "stopped" | "backing off" | "relaunching" | "unknown";
  // The delay in seconds the keeper will apply after the next crash-class
  // exit, which is what keeper.json's currentDelay holds: bin/Start-Persona.ps1
  // writes the decision's NextDelaySeconds there. It is not the wait being
  // served now, and keeper.json records no such value. The keeper puts it back
  // at the base before that exit's row once the exiting run lasted the reset
  // uptime, so on a running row it can name a delay that will never be served,
  // which the health class reads past (fleetLadderDueToReset).
  nextDelaySeconds: number | null;
  holdReason: string | null;
  // The file holdReason was read from, so text a persona's own run directory
  // supplied is never relayed as though the plugin authored it. Null when
  // there is no hold reason.
  holdReasonSource: string | null;
  lastExitCode: number | null;
  claimHeld: boolean;
  heartbeatAgeMs: number | null;
  // "in turn" where the live session's entry carries a turn stamp, "agent
  // running" where it carries no turn stamp and an agent stamp, the instant
  // a heartbeat reading, inside a turn or outside one, first found the
  // top-level agent still running, "idle" under a live claim with
  // neither, and "unknown" where no live session holds the claim. The
  // health class reads wedged only on "idle", so a session working through
  // an agent is never read wedged.
  turnState: "in turn" | "agent running" | "idle" | "unknown";
  turnRunningMs?: number;
  // How long the agent stamp has stood, present only on an "agent running"
  // row, as turnRunningMs is present only on an "in turn" one.
  agentRunningMs?: number;
  // The live session's published warm-until instant, null where none. It
  // moves on every main request, so no class or change comparison reads it.
  cacheWarmUntil: number | null;
  // How long ago the live session's inbox drain last settled or its own
  // turn last ended, from the instant its entry publishes; null where the
  // entry carries no finite stamp, as one from a build without it or a
  // session yet to settle a drain or end a turn, and null under no live
  // claim. The health class reads it against the tick and heartbeat the
  // session publishes beside it.
  inboxDrainedAgeMs: number | null;
  // Whether everything this row could not read is a keeper.json the process
  // keeper has not written yet. bin/Start-Persona.ps1 writes that file once
  // the supervisor returns and at no other point, so a persona on its
  // first-ever launch has none for the whole of that first run, and its note
  // says so. The health reduction reads this beside the note: without it every
  // persona of a fresh fleet reports stale from the moment it comes up until
  // the moment it first exits, which is the report inverted. False on a row
  // whose note carries anything else, a keeper.json that could not be read or
  // did not parse among them, and false on a row with no note at all.
  keeperStateUnwritten: boolean;
  note?: string;
};

// The fields of a roster entry this report reads. Everything else the roster
// carries steers the supervisor and is the process keeper's business.
// `controllerTickMs` is the launch setting the launcher hands that persona,
// read here so the fleet ages the persona's inbox drain stamp on its own
// tick where its commons entry publishes none.
export type RosterEntry = { name?: unknown; workdir?: unknown; rundir?: unknown; enabled?: unknown; controllerTickMs?: unknown };

// The controller tick the plugin runs on where its settings name none,
// the figure hooks/index.ts applies to its own controllerTickMs.
const DEFAULT_CONTROLLER_TICK_MS = 30_000;

// The largest tick the launcher admits: bin/supervise.sh refuses a
// controllerTickMs over nine digits, so a figure past this reaches no
// running persona and is passed over here.
const CONTROLLER_TICK_MS_CAP = 999_999_999;

// A cadence published in a commons entry, read as the cache stamp is: the
// entry is another session's to write, so only a positive finite number at
// or under the launcher's tick cap is taken, and anything else reads null.
// The launcher caps no heartbeat, so the tick's cap bounds the heartbeat too
// as a sanity limit.
function publishedCadenceMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= CONTROLLER_TICK_MS_CAP ? value : null;
}

// The controller tick a roster entry's persona runs on: the entry's
// `controllerTickMs` in a shape the launcher accepts, a positive number at or
// under its cap or that number written as digits with no leading zero, else
// the plugin's default. That default is not the launcher's own for an absent
// field, which is shorter, so an absent tick reads a wedge late and never
// falsely. The roster is a file every persona of the fleet can
// write, so a value of any other shape takes the default rather than
// reaching the bound.
export function rosterControllerTickMs(entry: RosterEntry): number {
  const tick = entry.controllerTickMs;
  const asNumber = typeof tick === "string" && /^[1-9][0-9]{0,8}$/.test(tick) ? Number(tick) : tick;
  return publishedCadenceMs(asNumber) ?? DEFAULT_CONTROLLER_TICK_MS;
}

// A roster entry's working directory, trimmed and with no trailing
// separator, or null where the entry names none. The run directory and the
// goal store are each a fixed name joined onto this one reading, so the two
// are found the same way.
function rosterWorkDir(entry: RosterEntry): string | null {
  const workdir = typeof entry.workdir === "string" ? entry.workdir.trim() : "";
  return workdir === "" ? null : workdir.replace(/[/\\]+$/, "");
}

// The directory the process keeper works in for a roster entry: the entry's
// `rundir`, or `<workdir>/run` when it carries none, which is what
// bin/Start-Persona.ps1 derives. Null when the entry carries neither field,
// and then the keeper half of the row has nowhere to read from.
export function rosterRunDir(entry: RosterEntry): string | null {
  const rundir = typeof entry.rundir === "string" ? entry.rundir.trim() : "";
  if (rundir !== "") return rundir.replace(/[/\\]+$/, "");
  const workdir = rosterWorkDir(entry);
  return workdir === null ? null : `${workdir}/run`;
}

// The roster file as JSON, for the fleet reading and for fleet_restart alike,
// so the two cannot differ on what a roster with a byte-order mark parses to.
// Rejects where the read or the parse fails; each caller reports that its own
// way.
export async function readRosterFile(host: FleetHost, fleetRoster: string): Promise<unknown> {
  return JSON.parse(stripBom(String(await host.readFile(fleetRoster))));
}

// fleet_restart refuses a second request for one persona while the first is
// younger than this. A restart takes a poll to begin and a running turn up to
// the supervisor's patient-stop cap to end, so a second request inside that
// window restarts the child the first request just launched.
export const FLEET_RESTART_MIN_INTERVAL_MS = 15 * 60_000;

// The bound on the reason fleet_restart writes into the request file. The
// file sits in the target persona's own run directory, and the reason is a
// note for whoever reads that directory, not a record anything replays.
// fleet_interrupt reuses this same bound: both reasons sit in the same kind
// of file, read by the same supervisor.
export const FLEET_RESTART_REASON_MAX = 200;

// The keeper half of one row, read from the three files the process keeper
// leaves in a run directory. keeper.hold or keeper.park decides the standing,
// because either marker is what bin/Start-Persona.ps1's next start reads
// before it launches anything: a hold stops that start, and the boot marker a
// park writes stops it until the next boot or the operator's -Release;
// keeper.json carries the ladder value for the next decision, the last
// supervisor exit and the reason recorded for a hold or a park. Every read is
// guarded on its own, so a file that is missing or unreadable lands in the
// row's note and the rest of the row still reports.
// Both text fields are held to the plugin's free-text bound: a run directory
// sits inside its persona's own writable tree, so the text in it is a
// persona's to write.
// What comes back is a standing rather than the row's action: these three
// files record what the keeper decided at the last supervisor exit and cannot
// say whether the persona is up now, so fleetActionOf below settles the
// action against the commons half.
// lastEndMs rides with the standing because a signalled exit under a live
// claim is settled against it: it is the epoch time of keeper.json's lastEnd,
// the moment the last supervisor exit was recorded, and null when the file
// carries no readable stamp.
// `stateUnwritten` is the one reading this half is short of that says nothing
// is wrong: keeper.json is not there at all, which is where a persona sits
// from its first launch until its first supervisor exit, because
// bin/Start-Persona.ps1 writes that file in the relaunch loop once the
// supervisor returns and nowhere else. It is true only where that absence is
// the whole of the note, so a marker check that also threw leaves it false and
// the row reads as a persona nobody can place.
type KeeperStanding = Exclude<FleetRow["action"], "running">;
type KeeperHalf = { standing: KeeperStanding; lastEndMs: number | null; stateUnwritten: boolean }
  & Pick<FleetRow, "nextDelaySeconds" | "holdReason" | "holdReasonSource" | "lastExitCode" | "note">;
const readKeeperHalf = async (host: FleetHost, rundir: string | null): Promise<KeeperHalf> => {
  if (rundir === null) {
    return {
      standing: "unknown",
      lastEndMs: null,
      stateUnwritten: false,
      nextDelaySeconds: null,
      holdReason: null,
      holdReasonSource: null,
      lastExitCode: null,
      note: "the roster entry names neither a run directory nor a working directory, so this persona has no keeper state to read",
    };
  }
  const statePath = `${rundir}/keeper.json`;
  const holdPath = `${rundir}/keeper.hold`;
  const parkPath = `${rundir}/keeper.park`;
  const notes: string[] = [];
  // Kept apart from the notes above it, rather than counted among them,
  // because it is the one note the health reduction reads past. It still rides
  // in the row's note, in the order the two files are read: a persona with no
  // keeper.json is a fact the operator asking for a row wants either way.
  let stateUnwritten = false;

  // Three states rather than two: a check that did not run says nothing about
  // whether the marker is there, and reporting it as "no marker" would stand a
  // persona the operator has held among the personas the keeper will start
  // again.
  let hold: "yes" | "no" | "unreadable" = "no";
  let holdReason: string | null = null;
  let holdReasonSource: string | null = null;
  try {
    hold = await host.fileExists(holdPath) === true ? "yes" : "no";
  } catch (err) {
    hold = "unreadable";
    notes.push(`the hold marker '${holdPath}' could not be checked: ${safeErrorText(err)}`);
  }
  if (hold === "yes") {
    try {
      // trim() is what removes a byte-order mark from a marker written by hand
      // through a cmdlet that emits one: U+FEFF is whitespace to ECMAScript, so
      // it goes with the rest of the leading space and the reason starts at the
      // first real character.
      // The split reads the terminator set from the one rule that owns it, so
      // the marker's "first line" ends where the reader of this text will see
      // a line end. A splitter that knew only CRLF, LF and CR would let a
      // marker whose first line ends in a vertical tab, a form feed, NEL or
      // either Unicode separator carry the lines after it into one field.
      const first = String(await host.readFile(holdPath)).split(LINE_TERMINATOR)[0].trim();
      if (first !== "") {
        holdReason = boundedText(bracketSafeText(first));
        holdReasonSource = holdPath;
      }
    } catch (err) {
      notes.push(`the hold marker '${holdPath}' could not be read: ${safeErrorText(err)}`);
    }
  }

  // keeper.park is checked and read only where hold reads "no": a confirmed
  // hold marker already decides both the standing and the reason, and a hold
  // check that threw already decides the standing as unknown, with its own
  // note naming the marker that went unchecked, so a park marker sitting
  // beside either one names nothing this row reports. Same three-state guard
  // as the hold check. The park's first line fills the same
  // holdReason/holdReasonSource pair the hold marker does, read only where no
  // hold marker exists.
  let park: "yes" | "no" | "unreadable" = "no";
  if (hold === "no") {
    try {
      park = await host.fileExists(parkPath) === true ? "yes" : "no";
    } catch (err) {
      park = "unreadable";
      notes.push(`the park marker '${parkPath}' could not be checked: ${safeErrorText(err)}`);
    }
    if (park === "yes") {
      try {
        const first = String(await host.readFile(parkPath)).split(LINE_TERMINATOR)[0].trim();
        if (first !== "") {
          holdReason = boundedText(bracketSafeText(first));
          holdReasonSource = parkPath;
        }
      } catch (err) {
        notes.push(`the park marker '${parkPath}' could not be read: ${safeErrorText(err)}`);
      }
    }
  }

  let state: Record<string, unknown> | null = null;
  try {
    if (await host.fileExists(statePath)) {
      const parsed = JSON.parse(stripBom(String(await host.readFile(statePath))));
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        state = parsed as Record<string, unknown>;
      } else {
        notes.push(`'${statePath}' does not hold a JSON object`);
      }
    } else {
      // Read before the push: the absence is the whole of this row's note only
      // where nothing above it went unread. A hold or park marker whose check
      // or read failed is a reading that can stand beside it, and a persona
      // whose marker went unchecked or unread is one nobody can place
      // whatever the state file says.
      stateUnwritten = notes.length === 0;
      notes.push(`there is no keeper.json under '${rundir}': the process keeper has written no state for this persona`);
    }
  } catch (err) {
    notes.push(`'${statePath}' could not be read: ${safeErrorText(err)}`);
  }

  const nextDelaySeconds = typeof state?.currentDelay === "number" ? state.currentDelay : null;
  const lastExitCode = typeof state?.lastExitCode === "number" ? state.lastExitCode : null;
  // The stamp bin/Start-Persona.ps1 writes when the supervisor returns, as
  // epoch milliseconds. A value that is not a string, and a string Date.parse
  // will not take, both read as no stamp rather than as a time.
  const parsedEnd = typeof state?.lastEnd === "string" ? Date.parse(state.lastEnd) : Number.NaN;
  const lastEndMs = Number.isNaN(parsedEnd) ? null : parsedEnd;
  // The first line of whichever marker fired is the reason the keeper wrote
  // for the operator; keeper.json's own holdReason stands in when that marker
  // carries no text.
  if ((hold === "yes" || park === "yes") && holdReason === null && typeof state?.holdReason === "string" && state.holdReason.trim() !== "") {
    holdReason = boundedText(bracketSafeText(state.holdReason.trim()));
    holdReasonSource = statePath;
  }
  // Either marker decides the next start, so either one outranks the exit
  // code: keeper.hold stops it and keeper.park's boot marker stops it until
  // the next boot or the operator's -Release, and both read "held" here.
  // holdReasonSource still names which file fed the reason, keeper.hold or
  // keeper.park, and the keeper's own reason text names a park where one is
  // in force; on the keeper.json fallback the source reads keeper.json either
  // way. A marker check that threw decides next, because every standing below
  // it is a statement that no marker is there.
  // That case reaches the reader in the row's note and not in its action: the
  // standing it produces is "unknown", which fleetActionOf does not outrank a
  // live claim with, so a persona that is up reads running and the note names
  // the marker that went unchecked.
  // A signalled exit with no marker is a persona the keeper left down at the
  // moment it was recorded: exit 130 and 143 return Action 'exit' in
  // bin/keeper-functions.ps1, on which the wrapper neither waits nor
  // relaunches. Short of a marker or a signalled exit, the standing is read
  // from the ladder, which climbs above the base only after a crash-class
  // exit.
  const signalled = lastExitCode === 130 || lastExitCode === 143;
  const standing: KeeperStanding = hold === "yes" || park === "yes"
    ? "held"
    : hold === "unreadable" || park === "unreadable"
      ? "unknown"
      : signalled
        ? "stopped"
        : nextDelaySeconds === null
          ? "unknown"
          : nextDelaySeconds > KEEPER_BASE_DELAY_SECONDS ? "backing off" : "relaunching";
  return {
    standing,
    lastEndMs,
    stateUnwritten,
    nextDelaySeconds,
    holdReason,
    holdReasonSource,
    lastExitCode,
    ...(notes.length > 0 ? { note: boundedText(notes.join("; ")) } : {}),
  };
};

// The live claims the reach rule reads, from entries already in hand:
// readAllClaims' staleness filter without its second store read and without
// its garbage collection. One store read then serves both the reach check and
// the rows.
export function liveClaimsOf(entries: CommonsEntry[], staleAfterMs: number, now: number): UnionedClaim[] {
  const claims: UnionedClaim[] = [];
  for (const entry of entries) {
    if (now - entry.lastSeen > staleAfterMs) continue;
    for (const claim of entry.claims) {
      if (!claim || typeof claim.resource !== "string") continue;
      claims.push({ resource: claim.resource, claimedAt: claim.claimedAt, holder: entry.sessionId });
    }
  }
  return claims;
}

// The commons half of one row: whether a live session holds the persona's
// claim, when that session was last seen and how old that heartbeat is, and
// whether it is inside a turn, and its cache warm-until instant. The stamp
// rides beside the age because fleetActionOf compares it against the keeper's
// last recorded exit, and null exactly where the age is, which is where no entry was found to read it from.
// The holder is the commons winner, the arbitration every other reader
// applies, run over the live claimants the recorded exit leaves standing
// rather than over all of them, for the reason stated at that filter below.
// A persona no live session claims reports no
// claim; where a stopped session's entry is still in the store, its age says
// how long ago the heartbeat stopped, and the turn state of a session that is
// not live reads as unknown rather than as a turn still running.
function fleetCommonsOf(
  entries: CommonsEntry[],
  persona: string,
  staleAfterMs: number,
  now: number,
  lastEndMs: number | null,
): Pick<FleetRow, "claimHeld" | "heartbeatAgeMs" | "turnState" | "turnRunningMs" | "agentRunningMs" | "cacheWarmUntil" | "inboxDrainedAgeMs"> & { lastSeen: number | null; cadence: FleetCadence } {
  const resource = `persona:${persona}`;
  const noCadence: FleetCadence = { controllerTickMs: null, heartbeatMs: null };
  const holders = entries.filter((entry) => entry.claims.some((claim) => claim && claim.resource === resource));
  if (holders.length === 0) return { claimHeld: false, lastSeen: null, heartbeatAgeMs: null, turnState: "unknown", cacheWarmUntil: null, inboxDrainedAgeMs: null, cadence: noCadence };
  const live = holders.filter((entry) => now - entry.lastSeen <= staleAfterMs);
  if (live.length === 0) {
    const freshest = holders.reduce((a, b) => (b.lastSeen > a.lastSeen ? b : a));
    return { claimHeld: false, lastSeen: freshest.lastSeen, heartbeatAgeMs: Math.max(0, now - freshest.lastSeen), turnState: "unknown", cacheWarmUntil: null, inboxDrainedAgeMs: null, cadence: noCadence };
  }
  // The recorded exit places every live entry, not just the one arbitration
  // picks. The keeper stamps lastEnd once the supervisor has returned, which
  // it does after killing the child tree or, on a kill it cannot verify, after
  // a bounded wait it gives up on (bin/supervise.sh's cleanup trap logs
  // "exiting anyway" on that branch). So an entry whose heartbeat predates the
  // stamp is all but always the exiting session still standing in the store,
  // and an orphan that outlived its supervisor is the case this reads the
  // other way. For the length of the staleness window that entry sits beside
  // the restarted session's own entry. Commons arbitration is first-claim-wins
  // on claimedAt, so that predecessor would win and the row would report the
  // dead session's heartbeat, turn state and action. Arbitrate among the
  // sessions the stamp leaves standing, and fall back to the whole live set
  // where the stamp leaves none, which is the row reporting the exit.
  const started = lastEndMs !== null ? live.filter((candidate) => candidate.lastSeen >= lastEndMs) : live;
  const arbitrated = started.length > 0 ? started : live;
  const winner = commonsWinner(liveClaimsOf(arbitrated, staleAfterMs, now), resource);
  const entry = arbitrated.find((candidate) => candidate.sessionId === winner);
  if (!entry) return { claimHeld: false, lastSeen: null, heartbeatAgeMs: null, turnState: "unknown", cacheWarmUntil: null, inboxDrainedAgeMs: null, cadence: noCadence };
  const heartbeatAgeMs = Math.max(0, now - entry.lastSeen);
  const cacheWarmUntil = typeof entry.cacheWarmUntil === "number" && Number.isFinite(entry.cacheWarmUntil) ? entry.cacheWarmUntil : null;
  // Read as the cache stamp is: the entry is another session's to write,
  // so only a finite number is aged and anything else reads null.
  const inboxDrainedAgeMs = typeof entry.inboxDrainedAt === "number" && Number.isFinite(entry.inboxDrainedAt) ? Math.max(0, now - entry.inboxDrainedAt) : null;
  // The cadences the persona publishes it runs on, null each where the
  // entry carries none, as one from a build without them, or carries a
  // figure no launched persona runs on.
  const cadence: FleetCadence = { controllerTickMs: publishedCadenceMs(entry.controllerTickMs), heartbeatMs: publishedCadenceMs(entry.heartbeatMs) };
  if (typeof entry.turnStartedAt === "number") {
    return { claimHeld: true, lastSeen: entry.lastSeen, heartbeatAgeMs, turnState: "in turn", turnRunningMs: Math.max(0, now - entry.turnStartedAt), cacheWarmUntil, inboxDrainedAgeMs, cadence };
  }
  // The agent stamp is read as the drain stamp is: the entry is another
  // session's to write, so only a finite number is aged, and anything else,
  // an older build's absent field among them, leaves the row idle.
  if (typeof entry.agentRunningSince === "number" && Number.isFinite(entry.agentRunningSince)) {
    return { claimHeld: true, lastSeen: entry.lastSeen, heartbeatAgeMs, turnState: "agent running", agentRunningMs: Math.max(0, now - entry.agentRunningSince), cacheWarmUntil, inboxDrainedAgeMs, cadence };
  }
  return { claimHeld: true, lastSeen: entry.lastSeen, heartbeatAgeMs, turnState: "idle", cacheWarmUntil, inboxDrainedAgeMs, cadence };
}

// The action one row reports, from the keeper's standing and whether a live
// session holds the persona's commons claim. keeper.json is written only after
// a supervisor exit (bin/Start-Persona.ps1 writes it in the relaunch loop once
// the supervisor returns), so on a persona that is up again it records a
// decision the keeper has already carried out: a crash that doubled the ladder
// and relaunched leaves currentDelay above the base for as long as the new
// session runs, and reading that standing out as the present would report a
// healthy persona as backing off indefinitely. A live claim therefore reads as
// running, whatever ladder that file records. "held" outranks the claim all
// the same, because the marker is a statement about what happens next rather
// than about what is running now: a keeper.hold means the keeper will not
// start this persona again, a keeper.park means the persona is back at the
// next boot or at a start after the operator's -Release, and either way a
// session still holding the claim under it is the session that is going away.
// A signalled exit is settled against the clock, because that same file is
// written at an exit and never at a launch: lastExitCode 143 stands in
// keeper.json for the whole of the next run, so treating it as outranking the
// claim reports a persona the operator restarted as stopped until it next
// exits. A heartbeat older than the recorded exit is the exiting session still
// standing in the store, which is the row the operator has to act on; a
// heartbeat newer than it is a session that started afterwards. The one shape
// that reads the wrong way is an orphan the supervisor could not confirm dead,
// which keeps writing its heartbeat after the stamp and so reads as running;
// fleetCommonsOf above says where that bound comes from. With no readable exit
// stamp there is nothing to settle it against, so the claim decides and the
// row's note says which reading was unavailable.
function fleetActionOf(
  standing: KeeperStanding,
  claimHeld: boolean,
  lastSeen: number | null,
  lastEndMs: number | null,
): FleetRow["action"] {
  if (standing === "held") return "held";
  if (!claimHeld) return standing;
  if (standing === "stopped") {
    return lastEndMs !== null && lastSeen !== null && lastSeen < lastEndMs ? "stopped" : "running";
  }
  return "running";
}

// Whether a row's signalled exit went unsettled: the keeper recorded a signal,
// a live session holds the claim, and the exit carries no readable stamp to
// place that session against. The note this gates is the only thing telling a
// reader the row's "running" rests on the claim alone.
function fleetEndUnreadable(standing: KeeperStanding, claimHeld: boolean, lastEndMs: number | null): boolean {
  return standing === "stopped" && claimHeld && lastEndMs === null;
}

// Whether a live row's ladder is one the keeper will put back at the base on
// the current run's next exit. Get-KeeperDecision in bin/keeper-functions.ps1
// resets the ladder before applying any row once the exiting run lasted the
// reset uptime, and keeper.json is written at an exit and never at a launch,
// so the current run's uptime is bounded from that file alone. The keeper
// stamps lastEnd when the previous supervisor returns and then sleeps the
// delay it served before launching. That served delay is at most the recorded
// currentDelay where the ladder has reached the cap, and at most half of it
// below the cap, since the doubling row writes twice the served delay. So the
// run has lasted the time since the stamp less that bound, short only by the
// seconds the keeper takes to launch after its sleep. The bound holds for a
// keeper at its default delay scale whose launch followed a decision. A
// launch that follows the wait on a supervisor the keeper could not open
// writes no stamp, so the run after it can read as due early by as long as
// that wait lasted.
// With no live claim there is no current run to measure, and with no readable
// stamp nothing bounds it, so both leave the ladder standing as read.
function fleetLadderDueToReset(nextDelaySeconds: number | null, lastEndMs: number | null, claimHeld: boolean, now: number): boolean {
  if (!claimHeld || nextDelaySeconds === null || lastEndMs === null) return false;
  const servedBoundSeconds = nextDelaySeconds >= KEEPER_MAX_DELAY_SECONDS ? nextDelaySeconds : nextDelaySeconds / 2;
  return (now - lastEndMs) / 1000 - servedBoundSeconds >= KEEPER_RESET_UPTIME_SECONDS;
}

// One line of the watcher's line-structured prompt, in the two halves that
// prompt tells apart by a line's own opening: `composed` is the plugin's own
// sentence and `carried` is text a file supplied, which rides on a quoted line
// beneath the sentence rather than inside it, and is null where the line
// carries none. `restored` marks the start-up store line of a session whose
// own entry came back from a kept copy, which picks the form of the turn it
// opens.
// The two are kept apart all the way to the reader because a name spliced into
// the sentence would ride the composed line, and the roster is a file every
// persona of this fleet can write: an entry named
// "x' has no row. - zeta: healthy -> held (action held; enabled yes" would
// otherwise compose a class change for a persona that is in no roster at all.
export type FleetLine = { composed: string; carried: string | null; restored?: true };

// One whole fleet reading: the roster path that was read, one row per named
// roster entry, and whatever could not be read. `problem` stands in place of
// rows, for a setting naming no roster and for a roster file that could not be
// read or does not hold an array; `problems` rides beside rows, one entry per
// roster entry that got no row. The fleet_status tool serves this as JSON and
// the controller tick's watcher reduces its rows to health classes, so the two
// readers cannot drift on what a row means.
// `ladderDueToReset` names the rows whose climbed ladder the keeper will reset
// on the current run's next exit, which only the watcher's class reduction
// reads. It rides beside the rows rather than on them, so the row the tool
// serves keeps its shape, and it is keyed by name because a report gives one
// name one row. `cadence` rides beside the rows for the same reason: the
// class reduction ages each row's inbox drain stamp on the tick and
// heartbeat that row's persona runs on, read from what its commons entry
// publishes, then the roster's tick, then the defaults.
// `workdir` is each row's working directory as its roster entry names it,
// null where the entry names none. It rides beside the rows, keyed by name,
// for readFleetStalls, which the fleet_status tool calls and the watcher
// never does.
type FleetCadence = { controllerTickMs: number | null; heartbeatMs: number | null };
type FleetReport = {
  roster: string | null;
  rows: FleetRow[];
  ladderDueToReset: ReadonlySet<string>;
  cadence: ReadonlyMap<string, FleetCadence>;
  workdir: ReadonlyMap<string, string | null>;
  problem?: FleetLine;
  problems?: FleetLine[];
};

// One line's two halves joined, for the fleet_status tool, whose result is
// JSON and so frames what a file supplied without needing the halves apart.
export function fleetLineText(line: FleetLine): string {
  return line.carried === null ? line.composed : `${line.composed} ${line.carried}`;
}

// The fleet reading itself, over commons entries the caller has already read.
// A missing roster, a missing keeper.json and a nameless roster entry are each
// reported in place of what they cost and never thrown, so one unreadable
// persona never hides the others.
export const readFleetRows = async (
  host: FleetHost,
  fleetRoster: string,
  entries: CommonsEntry[],
  staleAfterMs: number,
  now: number,
  // A roster the caller has already read and parsed, so a tool that writes
  // the roster back takes its stop proof from the one text it read. Where it
  // is given, the roster file is not read here, and the caller has already
  // checked the value is an array, since the read-and-catch path below is
  // skipped.
  parsedRoster?: { value: unknown },
): Promise<FleetReport> => {
  if (fleetRoster === "") {
    return { roster: null, rows: [], ladderDueToReset: new Set(), cadence: new Map(), workdir: new Map(), problem: { composed: "the plugin's fleetRoster setting names no roster file, so there is no fleet to read.", carried: null } };
  }
  let roster: unknown;
  try {
    roster = parsedRoster !== undefined ? parsedRoster.value : await readRosterFile(host, fleetRoster);
  } catch (err) {
    // The read's own message rides a carried half of its own. Node builds a
    // JSON parse failure's message out of the bytes it stopped on, so about
    // ten bytes of the roster file sit inside it, and the roster is a file
    // every persona of this fleet can write. The watcher's prompt splices the
    // composed half into a '- ' line, which is the reader's signal that the
    // plugin wrote it, and the carried half onto a '> ' line of its own.
    // The sentence names no line of its own to point at, because the two
    // halves reach a reader in two shapes: the prompt's pair of lines, and
    // the single string fleetLineText joins for the fleet_status tool, whose
    // result is JSON and holds no line under this one.
    return {
      roster: fleetRoster,
      rows: [],
      ladderDueToReset: new Set(),
      cadence: new Map(),
      workdir: new Map(),
      problem: {
        composed: `the roster '${fleetRoster}' could not be read, and the error the read returned is carried beside this sentence.`,
        carried: boundedText(safeErrorText(err)),
      },
    };
  }
  if (!Array.isArray(roster)) {
    return { roster: fleetRoster, rows: [], ladderDueToReset: new Set(), cadence: new Map(), workdir: new Map(), problem: { composed: `the roster '${fleetRoster}' does not hold a JSON array of persona entries.`, carried: null } };
  }
  const rows: FleetRow[] = [];
  const ladderDueToReset = new Set<string>();
  const cadence = new Map<string, FleetCadence>();
  const workdir = new Map<string, string | null>();
  const problems: FleetLine[] = [];
  // The names already given a row. A roster naming one persona twice gets one
  // row and a problem line rather than two rows: the watcher that reduces
  // these rows keys its reading by name, so a second row under a name it
  // already holds would overwrite the first, and one of the two personas'
  // class changes would never be reported.
  const named = new Set<string>();
  for (const candidate of roster) {
    const entry = (candidate ?? {}) as RosterEntry;
    // Every roster name is held to personaNameProblem, the one rule for a name
    // that reaches a store key or a delivery bracket, because both are exactly
    // where a roster name goes: the watcher keys its reading by it,
    // and the prompt that reading submits splices it into a labelled turn. A
    // name that rule refuses is a problem line and no row, which is also what
    // keeps the three keys the watcher holds about the roster file and the
    // tick itself out of a persona's reach, all three carrying spaces.
    const nameProblem = personaNameProblem(entry.name);
    if (nameProblem !== null) {
      // The name the entry wrote is held to the plugin's free-text bound as
      // well as neutralized, the way every other field a file supplies is: a
      // roster name that failed the name rule failed it for any reason at all,
      // a megabyte of text among them, and that text would otherwise reach the
      // submitted prompt and the compared reading whole and be rewritten
      // there on every tick.
      const written = typeof entry.name === "string" ? entry.name.trim() : "";
      // Named by what the entry carries rather than by where it sits in the
      // file, because the watcher compares these entries as text: keyed by
      // position, reordering the roster would re-send every one of them as a
      // change nobody made.
      problems.push(written === ""
        ? { composed: "a roster entry carries no name, so it has no row.", carried: null }
        : { composed: `a roster entry has no row, because a persona name ${nameProblem}. The name it wrote:`, carried: boundedText(bracketSafeText(written)) });
      continue;
    }
    const name = (entry.name as string).trim();
    if (named.has(name)) {
      problems.push({ composed: "a roster entry repeats a name an earlier entry already holds, so it has no row of its own. The name it wrote:", carried: boundedText(bracketSafeText(name)) });
      continue;
    }
    named.add(name);
    const keeper = await readKeeperHalf(host, rosterRunDir(entry));
    const commons = fleetCommonsOf(entries, name, staleAfterMs, now, keeper.lastEndMs);
    // Whatever the keeper half could not read, and then the one thing only
    // the two halves together can be short of: the stamp that places a
    // live claim against a signalled exit. Only the second can appear
    // today, since the keeper half pushes a note on exactly the branches
    // that do not produce the "stopped" standing the second one needs; the
    // join and the second bound are what keep that an accident of the
    // current branches rather than a shape the field cannot carry.
    const notes = [
      ...(keeper.note !== undefined ? [keeper.note] : []),
      ...(fleetEndUnreadable(keeper.standing, commons.claimHeld, keeper.lastEndMs)
        ? ["the keeper's lastEnd could not be read, so the signalled exit could not be matched against the live claim and this row stands on the claim alone"]
        : []),
    ];
    const note = notes.length > 0 ? boundedText(notes.join("; ")) : undefined;
    if (fleetLadderDueToReset(keeper.nextDelaySeconds, keeper.lastEndMs, commons.claimHeld, now)) ladderDueToReset.add(name);
    // The tick the persona publishes comes first, since its settings file
    // can keep a tick the roster never named; the roster's launch setting
    // stands in where the entry carries none. The heartbeat is the entry's
    // or null, and the reading fills null with its own.
    cadence.set(name, { controllerTickMs: commons.cadence.controllerTickMs ?? rosterControllerTickMs(entry), heartbeatMs: commons.cadence.heartbeatMs });
    workdir.set(name, rosterWorkDir(entry));
    rows.push({
      name,
      enabled: entry.enabled === true,
      action: fleetActionOf(keeper.standing, commons.claimHeld, commons.lastSeen, keeper.lastEndMs),
      nextDelaySeconds: keeper.nextDelaySeconds,
      holdReason: keeper.holdReason,
      holdReasonSource: keeper.holdReasonSource,
      lastExitCode: keeper.lastExitCode,
      claimHeld: commons.claimHeld,
      heartbeatAgeMs: commons.heartbeatAgeMs,
      turnState: commons.turnState,
      cacheWarmUntil: commons.cacheWarmUntil,
      inboxDrainedAgeMs: commons.inboxDrainedAgeMs,
      // True only where the keeper half's own absent-state-file reading is the
      // whole note. The join above can add one more, and a row short of the
      // stamp that places a signalled exit is a row nobody can place.
      keeperStateUnwritten: keeper.stateUnwritten && notes.length === 1,
      ...(commons.turnRunningMs !== undefined ? { turnRunningMs: commons.turnRunningMs } : {}),
      ...(commons.agentRunningMs !== undefined ? { agentRunningMs: commons.agentRunningMs } : {}),
      ...(note !== undefined ? { note } : {}),
    });
  }
  return { roster: fleetRoster, rows, ladderDueToReset, cadence, workdir, ...(problems.length > 0 ? { problems } : {}) };
};

// --- Stalls: one roster persona's paused and blocked goal entries ---

// How many stalled entries one row lists before the rest are counted, and
// where an entry's id, title, reason and releaser are cut. A persona's store
// is that persona's to write, so these bounds, with the closed kind set
// below, cap what it can put into another session's tool result. The id
// bound holds every id the plugin writes, which runs to about 20 characters:
// a kind word, the creation time in base 36 and four random characters. A
// persona name has no length bound of its own, so the releaser, which
// releaserOf admits as any name of the roster's shape, takes one here.
const FLEET_STALLS_MAX = 12;
const FLEET_STALL_ID_MAX = 40;
const FLEET_STALL_TITLE_MAX = 40;
const FLEET_STALL_REASON_MAX = 60;
const FLEET_STALL_RELEASER_MAX = 40;

// The node kinds GoalNode declares, as a set the read can test a stored value
// against. The type check holds the keys to GoalNode's kind union, so a kind
// added there and missing here, or one here the union lacks, fails the
// build. A stored kind outside the set reads as FLEET_STALL_KIND_UNKNOWN.
const FLEET_STALL_KINDS = { root: true, plan: true, task: true } satisfies Record<GoalNode["kind"], true>;
const FLEET_STALL_KIND_UNKNOWN = "unknown";

// One stalled entry of a persona's goal tree. `reason` is the node's
// blockedReason where it holds one. `releasedBy` rides a paused entry alone,
// and `ageMs` is read from the stamp the entry's status reads, pausedAt on a
// paused entry and blockedAt on a blocked one, never from updatedAt, which
// moves on later writes. `waitsOnAsk` and `askState` ride a paused entry
// alone, one whose stored node holds waitsOnAsk as non-empty text: the id of
// the ask it waits on, guarded and cut as an open ask's id is, and where that
// ask stands on the same store reading's ledger, the state askStateOf names.
// The id rides whole because the reason's cut can end inside it.
type FleetStall = { id: string; kind: string; status: "paused" | "blocked"; title: string; reason?: string; releasedBy?: string; ageMs?: number; waitsOnAsk?: string; askState?: AskState };

// Where an open ask's id and node id, and its question, are cut. An ask's id
// is its node's id between the word "ask" and a millisecond stamp, so the id
// bound holds every id the plugin writes for a node id or persona name of up
// to 42 characters. The count of asks one row lists is
// ASKS_OPEN_BLOCKING_MAX, the most the owner's ledger holds open, a blocking
// ask admitted past the ordinary bound among them, so that cut bounds
// a store the plugin did not write and no count of the rest is carried.
const FLEET_ASK_ID_MAX = 60;
const FLEET_ASK_QUESTION_MAX = 120;

// One open ask of a persona's ledger. `ageMs` is read from openedAt, and
// `blocking` is true only where the store holds the boolean true.
type FleetAsk = { id: string; nodeId: string; blocking: boolean; ageMs?: number; question: string };

// What readFleetStalls adds to one row: the entries in the order the store's
// goals array holds them, at most FLEET_STALLS_MAX of them, `stallsMore`
// counting the rest where there are any, `stallsNote` saying why a store
// gave no reading, and `asks`, the persona's open asks. A persona whose store
// read whole and holds no stalled entry and no open ask carries two empty
// lists and neither of the other two. A row that carries `stallsNote`
// carries both lists empty, so the note covers both.
type FleetStalls = { stalls: FleetStall[]; stallsMore?: number; stallsNote?: string; asks: FleetAsk[] };

// The two file calls and the wait readPersonaStore makes.
type FleetStallsHost = Pick<PluginHost, "readFile" | "fileExists" | "sleep">;

// One store file's reading: the parsed store, or the note a persona whose
// store it is carries in place of a list. The note is the file's and not
// the persona's, so every persona working in one directory carries the same.
type FleetStoreReading = { store: Record<string, unknown> } | { note: string };

// The store files one fleet_status call has read, keyed by path, so personas
// sharing a working directory, and with it one store, cost one read and one
// parse. The caller makes one per call, and a reading is never carried into
// the next call.
export type FleetStoreReads = Map<string, Promise<FleetStoreReading>>;

// A value from another persona's store as a text field of this session's
// tool result: folded to one line by oneLine and its brackets turned round by
// bracketSafeText, the pair agent-state.ts names as the guard for text the
// plugin did not compose on its way to a model, then held to the free-text
// bound, and the empty text for a value that is no string. The fold matters
// because JSON.stringify writes U+0085, U+2028 and U+2029 unescaped.
function stallText(value: unknown): string {
  return boundedText(bracketSafeText(oneLine(typeof value === "string" ? value : "")));
}

// One store file read and parsed, with every failure a note and nothing
// thrown. Each note is a fixed sentence carrying no path and no error text,
// since a parse error quotes the bytes it stopped on.
async function readFleetStore(host: FleetStallsHost, storePath: string): Promise<FleetStoreReading> {
  // Whether the file's text came back, which tells a store that would not
  // parse from one that would not read.
  let textRead = false;
  try {
    if (!(await host.fileExists(storePath))) return { note: "this persona's goal store is absent" };
    const store = await readPersonaStore({
      exists: (path) => host.fileExists(path),
      read: async (path) => {
        const text = await host.readFile(path);
        textRead = true;
        return text;
      },
      sleep: (ms) => host.sleep(ms),
      // The read writes no file: a session of that persona queues the repair at its own next read.
      write: null,
    }, storePath);
    return { store };
  } catch {
    return { note: textRead ? "this persona's goal store does not parse" : "this persona's goal store could not be read" };
  }
}

// The open asks of one persona's stored state: each item of its `asks` value
// whose status is the text "open", oldest first by openedAt with an item
// whose openedAt is no finite number last, at most ASKS_OPEN_BLOCKING_MAX of them.
// The ledger in the store is the owning session's own record of its asks.
// The items are read as stored and each field is taken only in its shape:
// text goes through stallText and is cut at its bound, and an age comes only
// from a numeric stamp. A value that is no array, an item that is no object,
// and an open object whose id is no non-empty text or whose node id or
// question is no text, read as no ask, and nothing is thrown. Those three
// fields are the ones the owner's load holds an entry to before it keeps it,
// so the row lists no ask the owner neither holds nor can close. The row
// still reads the stored list as written, with no load pass: a version 8
// store, which has no `asks` key and one pendingAskId slot the owner's load
// seeds as one open blocking ask, reads as no asks until that load rewrites
// it, and whether an entry's close fields agree with its status is not read.
function fleetAsksOf(slot: object, now: number): FleetAsk[] {
  const stored = (slot as { asks?: unknown }).asks;
  if (!Array.isArray(stored)) return [];
  const open: { entry: Record<string, unknown>; openedAt: number | null }[] = [];
  for (const candidate of stored) {
    if (candidate === null || typeof candidate !== "object") continue;
    const entry = candidate as Record<string, unknown>;
    if (entry.status !== "open") continue;
    if (typeof entry.id !== "string" || entry.id === "" || typeof entry.nodeId !== "string" || typeof entry.question !== "string") continue;
    open.push({ entry, openedAt: typeof entry.openedAt === "number" && Number.isFinite(entry.openedAt) ? entry.openedAt : null });
  }
  // The sort is stable, so asks with one stamp, and those with none, keep
  // the order the store holds them in.
  open.sort((a, b) => (a.openedAt === null ? (b.openedAt === null ? 0 : 1) : b.openedAt === null ? -1 : a.openedAt - b.openedAt));
  // The age is floored at zero, as the stall read floors its age, so a stamp
  // ahead of the call's clock reads 0.
  return open.slice(0, ASKS_OPEN_BLOCKING_MAX).map(({ entry, openedAt }) => ({
    id: headPoints(stallText(entry.id), FLEET_ASK_ID_MAX),
    nodeId: headPoints(stallText(entry.nodeId), FLEET_ASK_ID_MAX),
    blocking: entry.blocking === true,
    ...(openedAt !== null ? { ageMs: Math.max(0, now - openedAt) } : {}),
    question: headPoints(stallText(entry.question), FLEET_ASK_QUESTION_MAX),
  }));
}

// One roster persona's stalled entries, read from the persona store in its
// working directory, under the entry the roster name keys. The store is the
// persona's own file: it is read and never written, every failure lands in
// stallsNote and nothing is thrown, and each field is taken only in its
// shape. Text goes through stallText and is cut at its bound, a kind is kept
// only where FLEET_STALL_KINDS holds it, a releaser goes through releaserOf,
// the rule the store's own load holds it to, and a stamp counts only where
// it is a finite number. `reads` is the call's FleetStoreReads, which a
// second persona in the same directory reads the file from.
// The nodes are read as stored, with no load pass over them: parseState is
// the owning session's loader and repairs the tree it returns, where this
// row reports what the file holds. The persona's open asks come from the same
// entry of the same reading, through fleetAsksOf.
export const readFleetStalls = async (host: FleetStallsHost, workdir: string | null, persona: string, now: number, reads: FleetStoreReads): Promise<FleetStalls> => {
  if (workdir === null) return { stalls: [], asks: [], stallsNote: "the roster entry names no working directory, so this persona has no goal store to read" };
  const storePath = `${workdir}/${PERSONA_STORE_FILENAME}`;
  let pending = reads.get(storePath);
  if (pending === undefined) {
    pending = readFleetStore(host, storePath);
    reads.set(storePath, pending);
  }
  const reading = await pending;
  if ("note" in reading) return { stalls: [], asks: [], stallsNote: reading.note };
  // An own key alone: a roster name such as "constructor" would otherwise
  // read a member every object inherits as the persona's entry.
  if (!Object.prototype.hasOwnProperty.call(reading.store, persona)) return { stalls: [], asks: [], stallsNote: "the goal store holds no entry for this persona" };
  const slot = reading.store[persona];
  const goals = slot !== null && typeof slot === "object" ? (slot as { goals?: unknown }).goals : undefined;
  if (slot === null || typeof slot !== "object" || !Array.isArray(goals)) return { stalls: [], asks: [], stallsNote: "the goal store's entry for this persona does not parse as a goal tree" };
  const stalls: FleetStall[] = [];
  // The ledger items a stall's askState is read from: the items of the same
  // entry's `asks` value the owner's load keeps, through isStoredAskEntry,
  // so a malformed item never reads here as a state the owner does not
  // hold; none where that value is no list.
  const storedAsks = (slot as { asks?: unknown }).asks;
  const ledgerItems = Array.isArray(storedAsks) ? storedAsks.filter(isStoredAskEntry) : [];
  let more = 0;
  for (const candidate of goals) {
    if (candidate === null || typeof candidate !== "object") continue;
    const node = candidate as Record<string, unknown>;
    const status = node.status;
    if (status !== "paused" && status !== "blocked") continue;
    if (stalls.length >= FLEET_STALLS_MAX) {
      more++;
      continue;
    }
    const stamp = status === "paused" ? node.pausedAt : node.blockedAt;
    const releaser = status === "paused" ? releaserOf(node.releasedBy) : null;
    stalls.push({
      id: headPoints(stallText(node.id), FLEET_STALL_ID_MAX),
      kind: typeof node.kind === "string" && Object.prototype.hasOwnProperty.call(FLEET_STALL_KINDS, node.kind) ? node.kind : FLEET_STALL_KIND_UNKNOWN,
      status,
      title: headPoints(stallText(node.title), FLEET_STALL_TITLE_MAX),
      ...(typeof node.blockedReason === "string" && node.blockedReason !== "" ? { reason: headPoints(stallText(node.blockedReason), FLEET_STALL_REASON_MAX) } : {}),
      ...(releaser !== null ? { releasedBy: headPoints(stallText(releaser), FLEET_STALL_RELEASER_MAX) } : {}),
      ...(typeof stamp === "number" && Number.isFinite(stamp) ? { ageMs: Math.max(0, now - stamp) } : {}),
      ...(status === "paused" && typeof node.waitsOnAsk === "string" && node.waitsOnAsk !== ""
        ? { waitsOnAsk: headPoints(stallText(node.waitsOnAsk), FLEET_ASK_ID_MAX), askState: askStateOf(node.waitsOnAsk, ledgerItems) }
        : {}),
    });
  }
  return { stalls, ...(more > 0 ? { stallsMore: more } : {}), asks: fleetAsksOf(slot, now) };
};

// One row's health class. The six classes and the value the watcher stores
// for one are in hooks/agent-state.ts, beside the memo that holds them,
// which is written in those words.
// `action` alone cannot decide the class: a live claim makes
// a row read "running" whatever ladder the keeper's state file records, so a
// persona whose relaunch ladder has climbed and one whose keeper state could
// not be read both read running there and would both reduce to healthy. This
// reads nextDelaySeconds and note beside action for that reason.
// The order settles a row that satisfies more than one class. A marker
// decides first, because it says what happens next whatever is running now.
// The ladder decides next, above the base being a keeper that has escalated,
// except on the one exit the keeper never relaunches from and on a live row
// whose current run has outlasted the keeper's reset uptime, which
// `ladderDueToReset` carries from where the row was built. Then what the
// commons says: an enabled roster line no live session is holding takes one
// class, whether its old entry is still standing or has aged out of the store.
// A disabled line is nobody's problem once its entry has gone and reads
// healthy, and its entry still standing is the session that has just ended.
// A live claim whose keeper files read whole, or are short of nothing but a
// keeper.json the keeper has yet to write, then reads delivery wedged where
// it is idle with an inbox drain stamp older than the bound below.
// Under a claim, a note is otherwise the keeper state that could not be
// read, and a persona whose keeper state cannot be read is one nobody can
// say is well, so it reads stale before the stamp is looked at. Healthy is
// the residue.
// The wedge bound is `(INBOX_DRAIN_IDLE_TICKS + 2) * controllerTickMs +
// heartbeatMs`: the owner's own idle tick gets INBOX_DRAIN_IDLE_TICKS ticks
// to clear a wedged drain, two more let its fresh drain settle, and the
// heartbeat term covers the beat that carries the stamp into the entry,
// since the beat stamps it and not the settle. Both figures are the row's
// own as the caller resolved them: the persona's published tick and
// heartbeat, then the roster's tick and the reader's heartbeat, then the
// default tick. A row with no stamp, from a build without it or a session
// yet to settle a drain or end a turn, is never read wedged.
function fleetHealthOf(row: FleetRow, ladderDueToReset: boolean, controllerTickMs: number, heartbeatMs: number): FleetHealth {
  if (row.action === "held") return FLEET_HEALTH.held;
  // A signalled exit standing over a live claim: the keeper recorded exit 130
  // or 143, on which it relaunches nothing, and the claim's own heartbeat is
  // older than that exit, so the entry in the commons is the session that took
  // the signal and has gone. The entry is stale from the moment it is read
  // that way, which is the class it takes: reading the fresh heartbeat as
  // healthy would report the persona well, then stale once the heartbeat
  // stopped, then as holding no claim once the entry aged out, three lines and
  // a wrong first one for one shutdown. A row with no claim at all is left to
  // the branches below, which tell an enabled persona that never came up from
  // a disabled line that is nobody's problem.
  if (row.action === "stopped" && row.claimHeld) return FLEET_HEALTH.stale;
  // The ladder says what the keeper will do after the next crash-class exit,
  // and a signalled exit is not one: exit 130 and 143 return Action 'exit' in
  // bin/keeper-functions.ps1, on which the wrapper leaves without relaunching
  // and without writing a marker. So a row the keeper recorded a signal for,
  // with no live session holding its claim, is placed by the commons below
  // rather than by the ladder, which would otherwise report it as backing off
  // and name a relaunch that is not coming.
  // A ladder due to reset is read past for the same kind of reason: the keeper
  // puts it back at the base before applying the next exit's row once the
  // exiting run lasted the reset uptime, and this live row's run may already
  // have, so the delay it names is not one the keeper will serve.
  // fleetLadderDueToReset sets it only on a row with a live claim and a
  // readable lastEnd, so a persona nothing live is holding still reads its
  // ladder here, as its action does.
  const signalledAndDown = row.action === "stopped" && !row.claimHeld;
  if (!signalledAndDown && !ladderDueToReset && (row.action === "backing off" || (row.nextDelaySeconds !== null && row.nextDelaySeconds > KEEPER_BASE_DELAY_SECONDS))) {
    return FLEET_HEALTH.backingOff;
  }
  if (!row.claimHeld) {
    // An enabled persona nothing live is holding takes one class whether or
    // not its commons entry is still standing. The entry ages out of the store
    // on its own clock, so splitting the two would report one shutdown twice:
    // stale while the entry stands, and then this class once it is gone. A
    // disabled line is nobody's problem once its entry has aged out, and its
    // entry still standing is the session that has just ended.
    if (row.enabled) return FLEET_HEALTH.noClaim;
    return row.heartbeatAgeMs === null ? FLEET_HEALTH.healthy : FLEET_HEALTH.stale;
  }
  // A keeper.json the keeper has not written yet is the one note that is not a
  // reading short of anything. bin/Start-Persona.ps1 writes that file once the
  // supervisor returns, so a persona on its first-ever launch has none for the
  // whole of that run; reading the note alone would report every persona of a
  // fresh fleet as stale from the moment it came up until the moment it first
  // exited, and report nothing at all about one that never came up.
  if (row.note !== undefined && !row.keeperStateUnwritten) return FLEET_HEALTH.stale;
  // The wedged row's own line in the [FLEET] prompt is composed where the
  // reading compares classes, never written into `note`, so it cannot turn
  // the row stale above.
  const wedgedAfterMs = (INBOX_DRAIN_IDLE_TICKS + 2) * controllerTickMs + heartbeatMs;
  if (row.turnState === "idle" && row.inboxDrainedAgeMs !== null && row.inboxDrainedAgeMs > wedgedAfterMs) return FLEET_HEALTH.deliveryWedged;
  return FLEET_HEALTH.healthy;
}

// The two values the roster keys take when there is nothing wrong, against which
// a problem is a change and the return to which is a change back.
const FLEET_ROSTER_READS = "reads back as an array of persona entries";
const FLEET_ENTRIES_CLEAN = "every entry has a row";
// The third entry the watcher's reading holds that is not a persona: how the
// last controller tick ended. It carries spaces, which the persona-name rule
// refuses, so no roster persona can take this key from it. The tick's own
// registration catches a throw and holds it, and this key is what decides
// whether it is said: a tick failing the same way at every tick is a reading
// that has not moved, and a report gated on the key alone would otherwise
// submit one prompt per tick, which submitted prompts accumulate into a pile
// at the next idle moment. It is declared here, not beside its two siblings in
// hooks/agent-state.ts.
const FLEET_TICK_STATE_KEY = "the controller tick itself";
const FLEET_TICK_RUNS = "ran to the end of its body";

// The three keys of the reading that are about the roster file and the tick
// rather than about a persona. Which keys are in the reading is what tells a
// tick that has read no persona from one that has, and every one of these
// three carries spaces, which the persona-name rule refuses, so a roster
// persona can never be counted among them.
const FLEET_FILE_KEYS = new Set([FLEET_ROSTER_STATE_KEY, FLEET_ENTRY_PROBLEMS_KEY, FLEET_TICK_STATE_KEY]);
// What a key that the last reading did not hold is reported as having moved
// from. It is not "healthy": a persona the roster gained since the last
// reading has no previous class, and calling one healthy that is in fact held
// would report the wrong transition when it next moves.
const FLEET_UNSEEN = "not in the previous reading";

// How long one key's quiet window runs from the last line the watcher reported
// about it, each further line restarting it. It is one line per key per
// window: every change inside the window is held rather than dropped, and the
// latest class is what the window's end compares. A persona that flips class
// on the tick cadence, which creating and deleting its own keeper.hold does,
// would otherwise submit one prompt per tick, and submitted prompts accumulate
// rather than replacing one another, so a long steward turn would come back to
// a pile of them. What the window's end reports is the latest class where it
// still differs from the class the operator was last told, and nothing at all
// where it has settled back to that class, a key back where the last line left
// it being no news. A change held back is counted, and the count rides the
// next line about that key.
const FLEET_QUIET_MS = 10 * 60_000;

// How long a key has to read delivery wedged at every reading of this session
// before the watcher reports the move into that class, the wedge lead. The
// class itself is read at the bound, so fleet_status shows a wedge the moment
// the drain stamp ages past it; only the [FLEET] line waits. At the reading
// that first finds a row wedged, nothing but time tells a passing stall, a
// heartbeat paused for an update or an engine that opened its turn late, from
// a drain that has really frozen, and each line costs the steward a turn and
// the operator a message, two of them where the stall clears on its own. So
// the move is held, counted like one held inside the quiet window, and goes
// out at the first reading at or past the lead where the quiet window has run
// out too. A wedge that clears inside the lead is never reported, neither when
// it appears nor when it goes. The lead is counted from the watcher's own
// readings, never from the drain stamp's age: a row turns idle with an old
// stamp in the instant a background agent finishes, so an age bound would
// pass at that row's first wedged reading. The run is held in this session's
// memory with the rest of the reading, so it restarts with the session.
const FLEET_WEDGE_LEAD_MS = 5 * 60_000;

// How many per-entry lines the watcher names in one prompt before it reports
// the rest by their count alone. Two producers take it, and both write one
// line per roster entry: the entries a reading could not turn into rows, and
// the personas a clean roster reading holds no row for. One entry with no name
// costs a line of the first kind and one roster edit that drops every name
// costs a line of the second per persona, so without this bound either of them
// composes as many lines into one submitted turn as the roster has entries. It
// is a bound on one prompt's length rather than a bound on what the reading
// remembers, which the Standing Brief Amendment's no-eviction decision fixes.
const FLEET_PROBLEM_LINES_MAX = 20;

// One key of the watcher's reading that has a line to report: a persona whose
// health class moved, or one of the roster entries above. `from` is the class
// the operator was last told this key was in rather than the last class
// observed, so a line never names a class no line ever carried, and a key
// found back in the class that line named has no line at all.
// `suppressed` is how many further class changes this line stands for and does
// not name.
type FleetChange = { row: FleetRow; from: string; to: string; suppressed: number };

// The clause a line carries when changes went unreported behind it.
function fleetSuppressedTail(suppressed: number): string {
  if (suppressed === 0) return "";
  return `, after ${suppressed} further class change${suppressed === 1 ? "" : "s"} this line does not name`;
}

// The text of the [FLEET] turn the controller submits. Three guards run over
// it, and each covers what the others cannot.
// Every field goes through bracketSafeText, not only the ones a persona writes
// directly: the label at the front of a submitted turn is what tells the model
// where the text came from, and the JSON framing that contains a tool result's
// brackets is not there. A run directory named D:/text/noted[7]/run reads back
// as D:/text/noted(7)/run here, which is the price of the label holding.
// Then every persona-written field is moved off the row it belongs to and onto
// a line of its own, so a row the plugin composed carries only text the plugin
// composed. Without that, a hold reason reading
// "disk full). alpha: healthy -> held (action held" names a second persona
// inside the row's own parenthesised tail, with no bracket and no line break
// anywhere in it.
// Then every line is quoted, the composed ones through quoteContinuationLines
// and the carried ones through quoteCarriedLines, so that a line break inside
// any field opens a quoted line rather than a line of its own. Without that, a
// persona writing a newline and then a bullet into its own keeper.hold would
// compose a row about another persona, carrying no bracket for the first guard
// to catch, in a list the steward's standing instruction tells it to report
// line by line to the operator.
// What the three leave the reader is one rule: a line of this prompt that
// opens with "- " is the plugin's own, and a line that opens with "> " is text
// carried out of a file. The header below states that rule, and the coordinator
// persona's standing instruction in bin/supervise.sh states it again, because a
// reader who does not know it reports a forged line as a fleet event.
// `movedKeys` is how many keys of the watcher's reading moved, counted by the
// caller as it compares them. It is not derivable from the two lists here:
// one key can put several notes into the prompt, the entry-problems key
// putting one per named entry plus a line naming the rest by count, and two of
// the notes are a store refusal rather than a reading of the fleet at all.
export function fleetPromptText(changed: FleetChange[], notes: FleetLine[], movedKeys: number, now: number): string {
  const lines: string[] = [];
  for (const { row, from, to, suppressed } of changed) {
    const parts = [
      `action ${bracketSafeText(row.action)}`,
      `enabled ${row.enabled ? "yes" : "no"}`,
      `claim ${row.claimHeld ? "held" : "not held"}`,
      `heartbeat ${row.heartbeatAgeMs === null ? "no commons entry" : `${Math.round(row.heartbeatAgeMs / 1000)}s old`}`,
      `turn ${bracketSafeText(row.turnState)}`,
      `next delay ${row.nextDelaySeconds === null ? "unreadable" : `${row.nextDelaySeconds}s`}`,
      `last exit ${row.lastExitCode === null ? "unreadable" : String(row.lastExitCode)}`,
      cachePartText(row.cacheWarmUntil, now),
    ];
    // The name is roster-supplied text like every other field here, and the
    // persona-name rule refuses characters rather than length, so it takes the
    // free-text bound as the rest of them do: without it one roster entry is
    // worth as much of a submitted turn as whoever wrote that entry cares to
    // spend. The cut runs first and the neutralizer over the finished field,
    // which is the order this prompt reads every field in, so the cut mark's
    // own brackets are turned round here along with the text's.
    const name = bracketSafeText(boundedText(row.name));
    // The two classes always differ: a reading that found the key back in the
    // class the last line named reports nothing at all.
    const head = `${name}: ${bracketSafeText(from)} -> ${bracketSafeText(to)}`;
    lines.push(quoteContinuationLines(`- ${head}${fleetSuppressedTail(suppressed)} (${parts.join("; ")})`));
    // The hold reason and the note are the two fields a persona's own run
    // directory supplies, and the source names the file it came out of, so all
    // three ride on carried lines under the row rather than inside it.
    if (row.holdReason !== null) {
      // The file the reason came from is the roster entry's own run directory
      // with the marker's filename after it, so it is roster-supplied text and
      // takes the free-text bound the name above takes and for the same
      // reason. The reason itself was bounded where it was read.
      lines.push(quoteCarriedLines(`hold reason for ${name}, from ${bracketSafeText(boundedText(row.holdReasonSource ?? "a file the row does not name"))} and unverified: ${bracketSafeText(row.holdReason)}`));
    }
    if (row.note !== undefined) lines.push(quoteCarriedLines(`note for ${name}: ${bracketSafeText(row.note)}`));
  }
  for (const note of notes) {
    // The composed half passes through the neutraliser too, as every other
    // piece of this prompt does. It is the plugin's own sentence, but one of
    // those sentences quotes the name rule's own refusal, which names the two
    // characters it refuses; in a turn whose label is the trust signal a
    // square bracket is a square bracket whoever wrote it.
    lines.push(quoteContinuationLines(`- ${bracketSafeText(note.composed)}`));
    if (note.carried !== null) lines.push(quoteCarriedLines(bracketSafeText(note.carried)));
  }
  // The readings that moved, counted key by key as they were compared, and
  // neither the number of lines below nor the number of notes. A carried line
  // is text quoted out of a file under the reading above it and is never a
  // reading of its own, so counting lines makes one persona moving with a hold
  // reason and a note read as three readings moving. And one key can put
  // several notes here: the entry-problems key writes a line per named entry
  // and another naming the rest by count, all of it one reading, while the two
  // store-refusal notes are about this session's own store and are no reading
  // of the fleet at all.
  const count = movedKeys;
  return `[FLEET] ${count} reading${count === 1 ? "" : "s"} of the fleet moved since the last prompt. A line below that opens with '> ' is text carried out of a file rather than composed here, is never a fleet line of its own, and is reported as unverified words from that file or not at all. fleet_status's own description states what each field on a line below reports and what a health class means. Report each line below to the operator through the reply tool, then continue your work:` + "\n" + lines.join("\n");
}

// The three lines the controller tick holds about itself that the comparison
// carries: how the last tick ended, the store this session came up on where
// it could not be read, and the reconciliation stamp's refused write.
// hooks/index.ts declares, sets and clears all three.
type FleetTickLines = { tickFailure: FleetLine | null; startStoreProblem: FleetLine | null; reconcileStoreProblem: FleetLine | null };

// What one comparison produces: the new reading, the class changes and the
// notes the [FLEET] prompt reports, and how many keys moved, which is what
// the prompt's header names.
type FleetReading = { current: Record<string, FleetHealthMemo>; changed: FleetChange[]; notes: FleetLine[]; movedKeys: number };

// The wake's comparison: one fleet report against the reading an earlier
// tick left, producing the new reading and the lines to report. It reads
// nothing but its arguments and writes nothing outside the reading it
// returns. idleTick in hooks/controller-tick.ts calls it between reading
// the report and advancing sess.fleetHealth, and keeps the store writes, the
// submit and every rollback. `heartbeatMs` is this reader's own heartbeat
// cadence, the term the wedge bound adds to each row's own tick.
export function fleetReadingOf(
  report: FleetReport,
  previousMap: Record<string, FleetHealthMemo> | undefined,
  previousFirstReadingDone: boolean,
  fleetNow: number,
  heartbeatMs: number,
  { tickFailure, startStoreProblem, reconcileStoreProblem }: FleetTickLines,
): FleetReading {
  // Built with no prototype, and read through Object.hasOwn, because a
  // roster persona may be named `constructor`, `toString` or
  // `__proto__`: valid_persona_name admits all three. On a plain object
  // the first two read back an inherited function rather than a class,
  // and assigning the third would move the object's prototype instead of
  // storing the persona's reading.
  const current: Record<string, FleetHealthMemo> = Object.create(null);
  const changed: FleetChange[] = [];
  const notes: FleetLine[] = [];
  // How many keys of this reading moved, which is what the prompt's
  // header names. It is counted here, one per key whose comparison
  // returned a change, rather than derived from the two lists above: one
  // key can put several notes into `notes`, the entry-problems key
  // writing a line per named entry and another naming the rest by count,
  // and the two store-refusal notes are about this session's own store
  // and are no reading of the fleet at all.
  let movedKeys = 0;
  // One key's reading against the last one, `well` being what that key
  // reads as when there is nothing to say about it. Writes this key's
  // entry in `current` whatever it decides, and returns the line to
  // report or null.
  // Two things it is careful about. The line's `from` is the class the
  // last line about this key actually named, never the last class
  // observed: the two part whenever a change was held inside the window,
  // and reporting the observed one would name the operator a class
  // nobody ever told them about. And the window is one line per key per
  // ten minutes: a change inside it is held rather than dropped, and the
  // latest class is what the window's end compares against that same
  // last line.
  // `wedged` says the value's class is delivery wedged, whatever tail the
  // value carries, and it is what the wedge lead counts: a line into that
  // class waits until the key has read it at every reading for
  // FLEET_WEDGE_LEAD_MS, and the run ends at a reading of any other class.
  // The three keys about the roster file and the tick never read wedged.
  const compare = (key: string, value: string, well: string, wedged = false): { from: string; suppressed: number } | null => {
    const memo = previousMap !== undefined && Object.hasOwn(previousMap, key) ? previousMap[key] : undefined;
    if (memo === undefined) {
      // Before this session's first clean roster reading every key
      // compares to what it reads as when nothing is wrong, so a fleet
      // that is well when the steward comes up says nothing and one
      // already held is reported once. Past that reading a key the
      // reading lacks is a persona the roster gained, reported against
      // what it was not rather than against health nobody observed.
      const from = previousFirstReadingDone ? FLEET_UNSEEN : well;
      if (from === value) {
        // reportedAt 0 rather than now: nothing has been reported about
        // this key, so its first real change is held back by nothing.
        current[key] = { class: value, reported: "", reportedAt: 0, suppressed: 0, departed: false, wedgedSince: 0 };
        return null;
      }
      if (wedged) {
        // A key with no memo found wedged starts its lead here and is held
        // like any other move into the class, whether this is the session's
        // first clean reading or the key is a persona the roster gained
        // later, whose arrival line waits with the wedge. `reported`
        // takes what the key was compared against, which is what it reads
        // as told until a line names it: the fallback below reads `class`
        // only while `reported` is empty, and a held wedge left to that
        // fallback would read at the next tick as what the operator
        // already believes, so the line would never go. reportedAt stays
        // 0, since no line has gone, and the held move is counted so the
        // line that ends the lead stands for it.
        current[key] = { class: value, reported: from, reportedAt: 0, suppressed: 1, departed: false, wedgedSince: fleetNow };
        return null;
      }
      // No wedged key reaches this write, so no run starts here.
      current[key] = { class: value, reported: value, reportedAt: fleetNow, suppressed: 0, departed: false, wedgedSince: 0 };
      return { from, suppressed: 0 };
    }
    // What the operator was last told, which is the last observed class
    // only while no line has ever gone out about this key, no wedge has
    // been held on it and no return of it has been held inside a
    // departure's window. The fallback is sound only while `class` has
    // not moved without a line, so every write below that changes `class`
    // and sends no line sets `reported` to this value. A write that left
    // it empty would have the next reading take the new class as told,
    // and the change would never be reported.
    const told = memo.reported === "" ? memo.class : memo.reported;
    // The clock at the first reading of this key's current run of wedged
    // readings, 0 outside one. A memo without the field reads as a run
    // that starts at this reading. The
    // run continues through a wedged reading whatever the value's tail,
    // and any other class ends it.
    const runStart = memo.wedgedSince ?? 0;
    const wedgedSince = wedged ? (runStart > 0 ? runStart : fleetNow) : 0;
    // What a reading held without a line adds to the count, the one rule
    // both holds below read. The window's hold says which readings add
    // nothing.
    const heldMove = memo.class === value || (memo.departed && told === value) ? 0 : 1;
    // The departed mark goes wherever this key is read again, the memo
    // being the one thing a return is compared against; the line that
    // set it has already gone out.
    if (fleetNow - memo.reportedAt < FLEET_QUIET_MS) {
      // Inside the window nothing is submitted at all. The latest class
      // is remembered, so the window's end compares where the key
      // actually stands, and a real move is counted so that the next
      // line about the key names how many it stands for.
      // Copied rather than carried across: the rollback paths in the tick put
      // the previous reading back whole, and a memo shared between the
      // two readings would carry this tick's class into the one a
      // rollback restores.
      // Two readings count nothing. One is a reading in the class last
      // seen, since the key has not moved since the reading before, or,
      // for a key back from a departure, since the move into that class
      // was counted before it left. The other is a memo marked departed
      // read in the class last told. The
      // line that set the mark reported a departure rather than a health
      // class, so `class` still holds the last class observed while
      // `reported` holds the last one told, and the two part whenever a
      // change was held back before the departure. A name returning in
      // the class it was last told in has moved nowhere the operator was
      // not told about, and counting `class` against it there would make
      // the key's next line claim one more unnamed change than happened.
      // A return in any other class is a move like any other and counts.
      // `reported` takes what the key reads as told, as every write that
      // changes `class` without a line does. That leaves a named key's
      // where it stood. A key no line has named is inside a window only
      // after its departure line, and it takes the class it read as told
      // when it left, which its departure line gives as last known where
      // that line names it, so the window's end compares its return
      // against that class.
      current[key] = {
        ...memo,
        class: value,
        reported: told,
        departed: false,
        suppressed: memo.suppressed + heldMove,
        wedgedSince,
      };
      return null;
    }
    if (told === value) {
      // Past the window and back in the class the last line named. That
      // is not news, so nothing goes out and the count goes with it: a
      // key that settled where the operator already believes it to be
      // has nothing left to stand for.
      current[key] = { ...memo, class: value, departed: false, suppressed: 0, wedgedSince };
      return null;
    }
    if (wedged && fleetNow - wedgedSince < FLEET_WEDGE_LEAD_MS) {
      // Past the window, moved into delivery wedged, and inside the
      // wedge lead: held exactly as a move inside the window is, the
      // latest value remembered and a real move counted. `reported` takes
      // what the key reads as told, which leaves a named key's where it
      // stood and gives a key no line has named the class it stood in
      // before the run, since the fallback above reads `class` while
      // `reported` is empty and the wedge now sits there. The reading
      // that first finds the row wedged cannot tell a passing stall from
      // a frozen drain, and the lead's end can.
      // The move is counted by the same rule as one inside the window, so
      // a key returning wedged from a departure is counted too. A reading
      // in the class last told never reaches this hold, so the one reading
      // that counts nothing here is a reading in the class last seen.
      current[key] = {
        ...memo,
        class: value,
        reported: told,
        departed: false,
        suppressed: memo.suppressed + heldMove,
        wedgedSince,
      };
      return null;
    }
    current[key] = { class: value, reported: value, reportedAt: fleetNow, suppressed: 0, departed: false, wedgedSince };
    // The count stands for the readings this line does not name, which is
    // one fewer than the moves counted whenever the last counted move is
    // the one the line is about. That is the case exactly when the key
    // has not moved since, which `memo.class` is what says: a key that
    // moved on this tick, past the window, moved to a class no count ever
    // reached, so every counted move is genuinely unnamed.
    const unnamed = memo.class === value && memo.suppressed > 0 ? memo.suppressed - 1 : memo.suppressed;
    return { from: told, suppressed: unnamed };
  };
  for (const row of report.rows) {
    // The roster's own enabled flag is part of the value compared, not a
    // field beside it. A running persona reads the same class whether
    // the roster enables it or not, and once it exits its commons entry
    // ages out and the disabled branch reads healthy again, so without
    // this a persona writes "enabled": false into its own roster entry,
    // exits, and leaves the fleet with nothing reported at any point:
    // the keeper will not start a disabled entry again.
    // Whether the keeper has written any state for this persona is part
    // of the value too, for the same reason. An absent keeper.json is
    // the one unread thing the reduction passes over, so a persona whose
    // class is being reported can delete its own keeper.json, fall back
    // to healthy, and have that fall held back as a flap into a class it
    // has already been reported in. The note saying its keeper state is
    // gone then reaches nobody who did not call fleet_status by hand.
    // The cadence is read beside the row for the same name the row was
    // built under, so every row has one; the default tick and this
    // reader's heartbeat stand in for a reading short of either.
    const rowCadence = report.cadence.get(row.name);
    const rowHealth = fleetHealthOf(row, report.ladderDueToReset.has(row.name), rowCadence?.controllerTickMs ?? DEFAULT_CONTROLLER_TICK_MS, rowCadence?.heartbeatMs ?? heartbeatMs);
    const health = fleetClassValue(rowHealth, row.enabled, row.keeperStateUnwritten);
    // What this persona reads as when there is nothing to say about it,
    // which for a roster entry the operator has disabled is that entry
    // healthy and disabled: an entry disabled before the steward's first
    // reading is the operator's own doing and is not news. A persona the
    // keeper has written no state for yet is the same case, because a
    // fleet on its first launch has one of those per persona.
    // The wedge lead is counted on the class the row reduced to, so the
    // tails the value carries change nothing about whether a run holds.
    const moved = compare(row.name, health, fleetClassValue(FLEET_HEALTH.healthy, row.enabled, row.keeperStateUnwritten), rowHealth === FLEET_HEALTH.deliveryWedged);
    if (moved !== null) {
      changed.push({ row, from: moved.from, to: health, suppressed: moved.suppressed });
      movedKeys += 1;
      // A row moving to wedged carries how long ago its drain settled, in
      // whole seconds rounded down, as the plugin's own line under the
      // reading: the number is the plugin's, so it is composed rather than
      // carried, and it rides with the change line so a row that stays
      // wedged inside the quiet window submits nothing on its own. The
      // name takes the free-text bound as the departure line's does, the
      // roster being a file every persona of the fleet can write.
      if (rowHealth === FLEET_HEALTH.deliveryWedged && row.inboxDrainedAgeMs !== null) {
        notes.push({
          composed: `${boundedText(row.name)}: inbox drain last settled ${Math.floor(row.inboxDrainedAgeMs / 1000)} s ago while idle`,
          carried: null,
        });
      }
    }
  }
  // Every key the previous reading held and this one has not written
  // carries forward with its memo, for the life of the session. The
  // reading takes no bound and evicts nothing, which is the operator's
  // decision of 2026-09-19 recorded in the Standing Brief Amendments of
  // docs/plans/agent_persona_steward-architect_v1.md: a name the memory
  // holds is kept for the session's life, with no new-name budget and no
  // eviction rule. The prompt's own length is bounded separately, by
  // FLEET_PROBLEM_LINES_MAX over the lines below.
  // Two readings reach this line short of a key, and the two are read
  // apart here.
  // A roster that could not be read produces no rows at all, which is a
  // reading about the roster and not about the personas. It says nothing
  // about any of them, so a name missing from it is no departure however
  // long the run of such ticks goes on: the tick that reads the roster
  // again reports what actually moved rather than every persona as new.
  // A roster that read cleanly and no longer names a persona is the
  // other, and that departure is a change with a line of its own,
  // reported once. The memo stands, holding the class the operator was
  // last told, so the name coming back is compared against that class
  // like any other reading of that key: a return in the same class says
  // nothing and a return in another is reported.
  // The line rides `notes` rather than `changed` because a persona the
  // roster no longer names has no row for a change line to carry, and it
  // goes through the same quiet window every other line about that
  // persona goes through: the mark is set on the tick that reports the
  // departure, so a departure inside a window is held until the window
  // ends rather than dropped.
  // The three keys the reading holds about the roster file and the tick
  // are inside this loop's reach, and FLEET_FILE_KEYS is what keeps a
  // departure line off them: none of the three is a persona, so none of
  // them can depart. They carry forward here like any other key the
  // reading has not written yet, and the comparisons below this loop
  // then overwrite what it wrote for them, the roster and tick keys on
  // every tick and the entry-problems key on exactly the ticks a clean
  // read makes.
  if (previousMap !== undefined) {
    const rosterRead = report.problem === undefined;
    // Collected rather than reported as they are found, so that the cap
    // below falls on a list whose order is the reading's rather than the
    // order the previous reading's keys happen to sit in.
    const departed: string[] = [];
    for (const key of Object.keys(previousMap)) {
      if (Object.hasOwn(current, key)) continue;
      const memo = previousMap[key];
      const departing = rosterRead && !FLEET_FILE_KEYS.has(key) && !memo.departed
        && fleetNow - memo.reportedAt >= FLEET_QUIET_MS;
      // A clean reading with no row for the key is not a wedged reading, so
      // the key's run ends here as at a reading of any other class, and a
      // key read wedged again starts its lead at that reading. A roster that
      // could not be read says nothing about the key, so its run stands.
      if (!departing) {
        current[key] = rosterRead && memo.wedgedSince ? { ...memo, wedgedSince: 0 } : memo;
        continue;
      }
      // `reported` is left where it stands, holding the last health
      // class the operator was told: a departure is not a health class
      // and the return is compared against that one. `reportedAt` is
      // this line's own, because a line about this persona has just gone
      // out and the window runs from it.
      // The mark is set for every departing key, including the ones past
      // the cap below, so each departure is accounted once. A key left
      // unmarked would be found departing again at the next tick and
      // fill the next prompt with the same list.
      current[key] = { ...memo, reportedAt: fleetNow, departed: true, wedgedSince: 0 };
      departed.push(key);
    }
    // Sorted and capped in the shape the entry-problems branch below
    // uses, and for the same reason: the roster is a file, and a single
    // edit to it can take every name out at once, which is one line per
    // persona of the fleet spliced into one submitted turn. The rest are
    // named by their count on a line of their own, so the reader is told
    // the list was cut rather than left to read it as the whole of it.
    departed.sort();
    const departedNamed = departed.slice(0, FLEET_PROBLEM_LINES_MAX);
    const departedBeyondCap = departed.length - departedNamed.length;
    for (const key of departedNamed) {
      const memo = previousMap[key];
      // What the line asserts is what this tick observed, which is that
      // the reading holds no row for the name. It does not assert that
      // the roster stopped naming the persona: a roster entry whose name
      // the persona-name rule refuses, and one repeating an earlier
      // entry, both produce no row while the roster names them still, so
      // a line saying the roster dropped the name would be false for
      // either of them. The entry-problems key is where the reason a
      // named entry got no row is reported.
      notes.push({
        composed: `${boundedText(key)}: the roster reading holds no row for this persona, last known ${memo.reported === "" ? memo.class : memo.reported}`,
        carried: null,
      });
    }
    if (departedBeyondCap > 0) {
      notes.push({
        composed: `${departedBeyondCap} further persona${departedBeyondCap === 1 ? " has" : "s have"} no row in this roster reading either, and ${departedBeyondCap === 1 ? "it is" : "they are"} not named in this prompt`,
        carried: null,
      });
    }
    movedKeys += departed.length;
  }
  // The roster reading is its own entry in the comparison. Without it the
  // watcher goes silent exactly when the fleet stops being watched: an
  // unreadable roster yields no rows, no rows yields no change, and the
  // steward is told nothing at all.
  // The value compared is both halves of the problem joined, because a
  // second reading that differs only in the text the file supplied is a
  // reading that moved and owes a line. The line itself splits them
  // again: the sentence the plugin composed rides the '- ' line, and a
  // failed read's own message, which carries bytes out of the roster
  // file, rides a '> ' line under it. The bound holds the compared value
  // to a length, a roster path and a read's message both being text this
  // reading is rebuilt from at every tick.
  const rosterProblem = report.problem;
  const rosterState = boundedText(rosterProblem === undefined ? FLEET_ROSTER_READS : fleetLineText(rosterProblem));
  const rosterMoved = compare(FLEET_ROSTER_STATE_KEY, rosterState, FLEET_ROSTER_READS);
  if (rosterMoved !== null) {
    movedKeys += 1;
    notes.push({
      composed: `${FLEET_ROSTER_STATE_KEY}: ${rosterProblem === undefined ? FLEET_ROSTER_READS : rosterProblem.composed}${fleetSuppressedTail(rosterMoved.suppressed)}`,
      carried: rosterProblem?.carried ?? null,
    });
  }
  // How the last tick ended is its own entry in the comparison, for the
  // reason the roster reading is one. The tick body runs inside a catch
  // that logs, and a log line reaches a persona's own stdout and nobody
  // else: a tick failing at every tick leaves the fleet unwatched behind
  // a process the keeper reads as healthy and the operator as running.
  // It is compared rather than carried once, so a failure that keeps
  // happening is one line and a tick that recovers says so.
  // It runs unconditionally, as the roster reading's own comparison
  // does, so the key is in every reading and a tick that recovers is a
  // move the comparison can see. Written only on the ticks that failed,
  // the recovery would be compared at no point: the tick that recovered
  // would run no comparison for this key, and the key would carry
  // forward holding the failure as its class until one failed again.
  const tickState = boundedText(tickFailure === null ? FLEET_TICK_RUNS : fleetLineText(tickFailure));
  const tickMoved = compare(FLEET_TICK_STATE_KEY, tickState, FLEET_TICK_RUNS);
  if (tickMoved !== null) {
    movedKeys += 1;
    notes.push({
      composed: `${FLEET_TICK_STATE_KEY}: ${tickFailure === null ? FLEET_TICK_RUNS : tickFailure.composed}${fleetSuppressedTail(tickMoved.suppressed)}`,
      carried: tickFailure?.carried ?? null,
    });
  }
  // The entries that could not be turned into rows are compared too,
  // rather than re-sent with every prompt: they change when the roster
  // does and not when a persona does.
  // A roster the reader could not open says nothing about its entries,
  // and `problems` is then absent for want of a file rather than for
  // want of a problem. Comparing that absence against the last reading
  // would put "every entry has a row again" in the same prompt as the
  // line saying the roster could not be read. The entry reading carries
  // forward with the loop above, which copies every key of the previous
  // reading this one did not write, and the comparison resumes on the
  // tick that reads the roster again.
  if (report.problem === undefined) {
    const allProblems = report.problems ?? [];
    // Sorted, so that reordering the roster by hand does not re-send
    // every one of these as a change nobody made, and then capped: a
    // roster is a file every persona of this fleet can write, and one
    // holding ten thousand nameless entries would otherwise compose ten
    // thousand lines into one prompt and store their joined text as this
    // key's class, rewritten at every tick. The entries past the cap are
    // named by their count on a line of their own, so the reader is told
    // the list was cut rather than left to read it as the whole of it.
    const sorted = [...allProblems].sort((a, b) => {
      const left = fleetLineText(a);
      const right = fleetLineText(b);
      return left < right ? -1 : left > right ? 1 : 0;
    });
    const entryProblems = sorted.slice(0, FLEET_PROBLEM_LINES_MAX);
    const beyondCap = sorted.length - entryProblems.length;
    const problemsKey = allProblems.length === 0
      ? FLEET_ENTRIES_CLEAN
      : boundedText(`${entryProblems.map(fleetLineText).join(" | ")}${beyondCap > 0 ? ` | and ${beyondCap} more` : ""}`);
    const problemsMoved = compare(FLEET_ENTRY_PROBLEMS_KEY, problemsKey, FLEET_ENTRIES_CLEAN);
    if (problemsMoved !== null) {
      // One reading moved however many lines it writes below: the key is
      // the state of the roster's entries as a whole, and a line per
      // named entry is that one key's account of itself.
      movedKeys += 1;
      if (allProblems.length === 0) notes.push({ composed: `${FLEET_ENTRY_PROBLEMS_KEY}: ${FLEET_ENTRIES_CLEAN} again${fleetSuppressedTail(problemsMoved.suppressed)}`, carried: null });
      else {
        for (const problem of entryProblems) notes.push({ composed: `a roster entry: ${problem.composed}`, carried: problem.carried });
        if (beyondCap > 0) {
          notes.push({ composed: `${FLEET_ENTRY_PROBLEMS_KEY}: ${beyondCap} further entr${beyondCap === 1 ? "y carries a problem this prompt does not name" : "ies carry a problem this prompt does not name"}`, carried: null });
        }
        // The count rides its own line here rather than the row's tail,
        // because this key reports one line per entry and the count
        // belongs to the key. Without it a change the window held back on
        // this key would be counted and then never named at all.
        if (problemsMoved.suppressed > 0) {
          notes.push({ composed: `${FLEET_ENTRY_PROBLEMS_KEY}: the entries above are how they stand now${fleetSuppressedTail(problemsMoved.suppressed)}`, carried: null });
        }
      }
    }
  }
  // The store this session came up on, where it was empty or could not be
  // read. For the coordinator persona watching a roster, the one session
  // this reading runs for, it rides the first [FLEET] prompt that goes out;
  // every other session says it in a [STORE LOST] or [STORE RESTORED] turn
  // of its own, which the controller tick submits. Here it is a note rather
  // than a compared reading: there is one of them per session and no later
  // reading to compare it against. In the tick, the [FLEET] carrier clears
  // it once its prompt is submitted, and that turn's carrier clears it ahead
  // of its submit and restores it on a refusal, so a prompt that never went
  // out leaves the line for the next tick.
  if (startStoreProblem !== null) notes.push(startStoreProblem);
  // The reconciliation block's own refused write, carried here for the
  // reason the line above is: it is composed on a tick that has already
  // passed this point, so the prompt that takes it is the next one.
  if (reconcileStoreProblem !== null) notes.push(reconcileStoreProblem);
  return { current, changed, notes, movedKeys };
}
