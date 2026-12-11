// agy.ts: the adapter `agy`, which runs a persona's turns on Google's agy
// agent over its stream.
//
//   run.mjs --engine agy ...
//
// The parsing is agy-events.ts's: a turn's text goes to agy as turnToAgy's
// line, and each line agy writes goes through agyEventToAdapter. The hook
// pipe that answers agy's hooks is agy-hooks.ts's. This file holds the
// process: which program starts, with which flags, in which folder and with
// which environment, the hook registration agy loads, and the checks that
// keep agy behind the kit's guards.
//
// start. It refuses, each time with one sentence and before any agy process
// starts: a run folder whose real path is the working directory's real path
// or inside it, compared with case ignored on Windows, since the hold and
// count files must sit outside what agy's tools write; while
// <rundir>/agy-gate-failed exists, the file this adapter
// writes when it ends agy on the gate (below), which a person deletes, with
// the count file, after reading it; a model the parser's model rule does not
// take; an entry under <workdir>/.agents
// that lstat reports as a symbolic link, or a folder there whose real path
// (realpathSync.native) is not its own path under the real path of the
// folder that holds it, .agents itself among them, since lstat does not
// report every junction as a link (one whose target is a volume path reads
// as its target folder); a persona's own attach files (below); a hooks.json
// that is not the adapter's own (The registration, below); and an agy
// found on no PATH entry. It makes .agents where it is absent. Once the
// checks on what it found under .agents pass, it renders the kit's rules,
// skills and charters into .agents (agy-kit.ts, prepareKit), and a render
// that fails refuses before the hook pipe starts. It starts
// the hook pipe (agy-hooks.ts). Before it reads .agents for the compare it
// writes the persona tools attach and the registration, so the compare
// holds both. It then reads
// every file under <workdir>/.agents, by relative path and bytes, and keeps
// what it read. A link or such a folder that appears there later, .agents
// itself among them, is a change, which the turn's compare finds.
//
// The attach. agy reaches the persona tools only through a plugin folder in
// its workspace, so the adapter writes four files under <workdir>/.agents:
// plugins.json listing the folder .agents/plugins;
// plugins/agentic-personas/plugin.json naming the plugin agentic-personas;
// plugins/agentic-personas/mcp_config.json holding one server under the key
// tools, which runs the persona plugin's mcp/run.mjs, found from this file's
// own place, with `--connect <pipe name>`, on the node this stand-in runs
// on by absolute path, with an empty env; and the empty mark file
// plugins/agentic-personas/.written-by-stand-in. agy names that server
// agentic-personas_tools. No file holds the pipe token: run.mjs reads it
// from the environment agy hands it, which is agy's own. agy hands that
// environment to every program its shell starts too, so the adapter declares
// oneConnectionPerToken: the server agy starts once for each agy process is
// the one connection its token admits, and a program holding the same token
// is closed and served nothing. Ownership, checked
// at start on the read of .agents the link refusal takes, before anything
// is written: any entry under .agents/plugins but the folder
// agentic-personas, and any entry in that folder but plugin.json,
// mcp_config.json and the mark file, is a persona's own, mark file or not,
// since agy loads every folder the plugin list's entry holds; a plugins.json
// already there is the adapter's own only where the mark file is present
// and the list parses to that one entry; and with no mark file, a
// plugins.json, plugin.json or mcp_config.json is a persona's own. On a
// persona's own, start refuses with a sentence naming the place and writes
// nothing. On Windows, case is ignored in finding plugins.json and the
// plugins folder and in the test for an entry under .agents/plugins, as
// the default volume ignores it; a plugins folder found there under a name
// that is not exactly `plugins` is refused, so the adapter never writes
// into, or removes, a case variant someone else made; agentic-personas and
// its three files match by exact name, so a case variant of them is a
// persona's own. Each
// folder written into must be its own place, by the rule the compare
// applies to every folder, so no link or junction is written through, and
// each file is deleted and made anew, the mark file first. The files are
// written at start and again before agy starts again after an interrupt,
// with the one pipe name the stand-in made, so their bytes do not change.
// stop removes each of the three content files only where it still holds
// the bytes the adapter wrote to it, then the mark file, which stays only
// where a content file is left and every one left still holds the bytes
// the adapter wrote, as one whose delete failed does, and the two folders
// where each is then empty. So a file
// agy's tools rewrote stays with no mark, and the next start refuses it
// under the rule above, naming the place, before agy runs again. A
// stand-in that ends any other way leaves them, naming a pipe that is gone
// and holding no secret, and the next start writes over them under the
// rule above.
//
// The registration. agy runs the kit's guards only through hooks it loads
// from <workdir>/.agents/hooks.json, so the adapter writes there one group,
// agentic-guards, holding a PreInvocation entry and a PreToolUse and a
// PostToolUse entry matching every tool. Each runs agy-hook.mjs on the node
// this stand-in runs on, both by absolute path, with its event, the hook
// pipe's name and HOOK_BOUND_MS. Every path in a command is written with
// forward slashes, since agy drops each backslash before cmd.exe runs the
// command. No timeout field is set, and no file holds the token: the client
// reads it from the environment agy hands it. Beside it the adapter writes
// the mark hooks.json.written-by-stand-in, holding the registration's
// SHA-256: the old registration is deleted, then the mark is written, then
// the registration. A failure can leave a registration with no mark: a
// partial write whose delete fails, and a registration that fails its
// read-back, are each left so once removeRegistration has removed the mark. A mark
// naming other bytes stays beside it only where the mark's own delete fails
// too, or .agents is no longer its own place. Each fails closed, since the
// next start refuses it. A hooks.json with no mark, or whose mark holds
// another hash, is someone else's, and start refuses it and writes nothing;
// either name as anything but a file, or on Windows in another case, is
// refused too. Each file is deleted and made anew in a .agents that is its
// own place, and the registration is read back and compared. It is written
// at start and again before agy starts again after an interrupt, with the
// one hook pipe name, so its bytes do not change. While agy runs, the hook
// pipe compares the file with those bytes every REGISTRATION_CHECK_MS;
// where it differs or cannot be read, agy is ended as Ending agy on a
// changed registration says. When agy has ended, at stop, at an exit and
// at an end on the gate, the hook pipe closes and the registration is
// removed where it still holds the adapter's bytes, then its mark, which
// stays only where the registration is left holding those bytes. A
// registration left holding other bytes stays with no mark, so the next
// start refuses it.
//
// It then writes <child-dir>/agy-home/.kit-claude-root, the pointer the
// kit's resolver reads, holding one line: the absolute path of the .claude
// folder under the stand-in's own home, the one homedir() gives this
// process, so the kit's commands in the persona's shell reach the kit's
// folder while agy's home stays its own. It is written whole at each start.
// Where that folder does not exist, no pointer is written, one a prior start
// left is removed, and one engine.log line says so, naming no path. Two
// cases leave any earlier pointer in place, each with one such line: an
// agy-home that is not its own place, since nothing is deleted through a
// link, and a delete of the old pointer that fails for any reason but its
// absence. A pointer that cannot be written never fails start.
//
// It then makes a new folder under the child folder, writes there a
// plugin.json holding only a name and the registration's bytes, and
// runs `agy plugin validate <that folder>` in that folder with agy's
// environment less PERSONAS_PIPE_TOKEN, the sign-in names and the two
// persona names (below): exit code 0 goes on, any other code
// refuses. Once the validator has exited, the two files are deleted and the
// folder removed, without recursion, so a folder holding anything else
// stays. The validator never runs in, or on, the working directory, and
// `--strict` is never passed. Then it prepares the answerer, which serves
// complete, as agy-complete.ts says; an answerer that cannot be prepared
// refuses every call and never fails start. Beside the validator and the
// answerer's preparing, and awaited once both are done, it reads the
// sign-in names' values once, under the stand-in's own environment:
// GH_CONFIG_DIR is the folder gh takes its configuration from for the
// stand-in's own account, by gh's order (GH_CONFIG_DIR,
// <XDG_CONFIG_HOME>/gh, on Windows <APPDATA>/GitHub CLI, then
// <home>/.config/gh, the home being USERPROFILE on Windows and HOME
// elsewhere), set only where that path is absolute and a folder is there,
// by its presence alone; GIT_AUTHOR_NAME and GIT_COMMITTER_NAME hold
// `git config --global --includes user.name`, and GIT_AUTHOR_EMAIL and
// GIT_COMMITTER_EMAIL the same read of user.email, each set only where git
// printed a value that is not empty; and where the global configuration
// names credential helper lines for https://github.com, no more of them
// than ENVIRONMENT lists key and value pairs for, GIT_CONFIG_COUNT and the
// pairs hand those lines on, in the file's order, and nothing else of that
// file. A plain credential.helper is never read or handed on. git is an
// absolute `.com` or `.exe` on an absolute entry of the stand-in's PATH,
// started with no shell in the child folder, each read ended past
// SIGN_IN_READ_MS, and stop ends any read still running. A read that fails
// leaves its names unset and never fails start. One engine.log line says
// how many sign-in names were set, whether gh's folder was found, how many
// helper lines were handed on or that the file names more than can be, and
// how many reads failed and how many timed out, a key the file does not set
// being neither; no value read reaches any log, and no helper is ever run.
// It renames <child-dir>/agy-adapter.log, the adapter's own log, over the
// same name with `.1` added where it exists.
// Then it starts agy, as LAUNCH_FLAGS shows, in the working directory, with:
//   - <child-dir>/agy-settings.json, written at each start, holding the
//     working directory as the one trusted folder (trustedWorkspaces);
//   - <child-dir>/agy.log as agy's log file, renamed over the same name
//     with `.1` added where it exists, so two exist at most;
//   - an environment built new from ENVIRONMENT and nothing else: the
//     system names agy needs with the stand-in's own value, PATH less any
//     entry that is not an absolute folder, HOME,
//     USERPROFILE and APPDATA set to <child-dir>/agy-home, a folder of
//     agy's own, and names of the adapter's: AGY_CLI_DISABLE_AUTO_UPDATE
//     and NoDefaultCurrentDirectoryInExePath each `1`; GIT_TERMINAL_PROMPT
//     `0`, GCM_INTERACTIVE `never`, GIT_SSH_COMMAND `ssh -o BatchMode=yes`,
//     GH_PROMPT_DISABLED `1` and GIT_ASKPASS set and empty, so a git or gh
//     command with no sign-in fails at once in place of waiting on a
//     prompt; PERSONAS_PIPE_TOKEN with the pipe token; the sign-in
//     names read above, so gh reaches the stand-in's account's sign-in, git
//     reaches GitHub through the same helper, and a commit carries the
//     stand-in's account's name and address; and CLAUDE_CODE_SESSION_ID
//     with the stand-in's session id and CLAUDE_PLUGIN_ROOT with the kit
//     root, the names the kit's commands read for the calling session and
//     the kit's place. The validator, the version run and the answerer are
//     given neither the token nor a sign-in name nor either of those two.
//     So the persona's own session reaches the operator's GitHub sign-in: a
//     command in its shell can do on GitHub whatever his gh sign-in can do,
//     printing his token among it. That reach is trusted, since the persona
//     runs inside the sandbox, the perimeter; his yes of 2026-12-05 gives it
//     to a persona run for a trial. No other token, key or password of the
//     stand-in's environment reaches agy or a program agy starts. The pipe
//     token is never an argument or a file.
// Once agy's process is started, and never again in the stand-in's life, it
// runs `agy --version` in the child folder with the validator's environment
// and writes one engine.log line holding the version text, folded to one
// line and cut at VERSION_TEXT_MAX characters, or saying the version is not
// known where the run fails, prints nothing or runs past VERSION_LIMIT_MS,
// which ends it. start does not wait on it.
// start resolves once agy's process is running with its input open, and
// starts the registration compare. A start that fails once the hook pipe is
// open closes the pipe and removes the registration before it rejects. agy
// writes its init line before any input, and the parser's ready follows it.
//
// Finding agy. agy is looked for in the absolute entries of the stand-in's
// PATH, in order, and in each entry as `agy` with each extension of PATHEXT
// in PATHEXT's order, as Windows looks for a command; elsewhere as `agy`, an
// executable file. A bare name is never handed to the system, since on
// Windows that looks in the current folder first, and the working directory
// is where agy writes. A `.com` or `.exe` starts with no shell. A `.bat` or
// `.cmd` starts through <SystemRoot>\System32\cmd.exe with /d /v:off /s /c,
// the program and every argument in double quotes, and is refused where the
// program or an argument holds a double quote, `%`, `!`, `^` or a control
// character, or ends with a backslash, since cmd.exe or the program's own
// argument reader would read each of those as more than text. A file with
// any other PATHEXT extension is passed over.
//
// turn. Before each turn the files under .agents are read again. Where a
// file was added, removed or changed since start, the turn is not written
// and agy is ended on the gate. Otherwise the hook pipe's count of running
// tools is set to zero and the keepalive stops, since a tool with no
// PostToolUse belongs to a turn that has ended; the hook pipe's two counts,
// of proofs and of authenticated connections, are noted; and turnToAgy's
// line is written. The stand-in hands one turn at a time, so no queue is
// held here.
//
// The proof. A proof is one PreInvocation hook that reached the hook pipe
// with the token, which agy runs before each model call where it loaded the
// registration. At the first line agy writes after a turn is written that is
// not a prompt line (isPromptLine below: an init line, or a step_update
// whose step_type is user_input or system_message), the adapter needs a
// proof past the count it noted. That line is the
// turn's check point. A turn that awaits its check point can also end
// before it: agy exits on its own, the turn is interrupted, or the stand-in
// stops agy. The check point and every such end but a stop go to one
// function, settleUnproved, the one place that raises the count in
// <rundir>/agy-gate-errors or writes the hold file <rundir>/agy-gate-failed
// for an unproved end. It reads the hook pipe's counts against those noted
// at the turn's write, and then:
//   - a proof past the noted count deletes the count file, so the count
//     is of unproved ends in a row; the check point's line goes on to the
//     stand-in, an exit is reported with agy's code, and an interrupt starts
//     agy again;
//   - at a check point whose line is not an error line (an error line is an
//     error_message step_update, or a result line whose status is not
//     SUCCESS), a SUCCESS result and a line of a kind the adapter does not
//     know among them, the turn may have run ungated: the hold file;
//   - at an error line, an exit or an interrupt, an authenticated hook
//     connection of any event past the noted count, which shows agy loaded
//     the registration and ran a hook with no proof: the hold file;
//   - otherwise, with no such connection, the count is raised. Below
//     ERROR_EXIT_LIMIT, 3, no hold file is written: at an error line agy is
//     ended with exit 2 and a stderr sentence that says agy reported an
//     error before any model step and names agy's log in the child folder
//     (agy.log, or agy.log.1 after the next start), never copying agy's
//     error text, which can hold a sign-in URL; an exit is reported with
//     agy's code; and an interrupt starts agy again and emits restarted. A
//     restarted stand-in meets start's checks and this check again. At the
//     third in a row the count file is written with 3 and the hold file is
//     written. A count file that cannot be read, or holds anything but a
//     count, and a count that cannot be written, count as the limit reached,
//     so a damaged or unwritable count file fails closed.
// Where the hold file is written, agy is ended on the gate (below) in place
// of the line, the exit report or the restart. Every sentence the adapter
// writes to the hold file names the count file beside it and says a person
// deletes both to start agy again, since a count left behind holds sooner
// at the next unproved end. So an unknown line fails closed. A turn is
// settled once: an exit that races an interrupt is settled by whichever
// comes first. The count file, like the hold file, is not locked and
// assumes one stand-in per run folder.
//
// What "before any model step" means here. agy-events.ts counts an
// error_message step among the text steps, the steps that come from the
// model, and emits it as a step. This check sets that one step type apart:
// "model step" in the sentence above means a step that needs the proof as
// this adapter reads it, not a step agy-events.ts would call a model's.
//
// The bound. No hook connection past the noted count shows that no hook
// reached the pipe. It cannot show that no tool ran: where agy fails to load
// the registration, no hook runs at all. On that route an end with no hold
// file rests on agy printing a line before a tool runs, which one run of
// real agy measured (run A). Where that order fails, one or more tools that
// no guard checked can start during each counted end, so the bound is at
// most three unproved ends in a row, while the unchecked tools write neither
// the run folder nor the pipe and do not end the stand-in. Two ends of an
// awaiting turn are not counted: a stand-in ended outright, which runs none
// of the adapter's code, and a deliberate stop(), the stand-in ending agy.
// A tool outside the guards is outside them whole: it can write anywhere
// agy's account can. Every command the model runs inherits agy's
// environment, the pipe token among it, so a forged proof or a deleted hold
// file holds against an agy that fails to load the registration, not
// against a model that sets out to forge them. A process a guarded tool
// starts can outlive its call. Three
// unproved ends in a row with no hook connection, of any of the three counted
// kinds (an error line, agy exiting on its own, an interrupt), stop the
// persona for a person, who deletes the hold file and the count file; three
// quota or sign-in errors in a row are one such run. The bound does not
// rest on the launcher's limits (plugins/personas/bin/supervise.sh):
// it counts a crash only for a non-zero exit within SUPERVISOR_MIN_RUN_MS,
// 120,000 ms by default, and resets that count on any other exit, and it
// stops at SUPERVISOR_MAX_RESTARTS_PER_HOUR, 6 restarts in a rolling hour.
// The count rests, as the hold file does, on the run folder outliving a
// child restart.
//
// Ending agy on the gate. The adapter writes <rundir>/agy-gate-failed
// holding the sentence, stops reading agy, closes the pipe's connection so
// nothing agy's tools server sends is read, ends agy's process tree and
// waits on its exit, closes the hook pipe and removes the registration,
// writes one line `engine stand-in: <sentence>.` to
// stderr and emits exited with code 2. It starts nothing again. The run
// folder outlives a child restart, so the file holds agy down across the
// launcher's restarts until a person deletes it. Where the file cannot be
// written, agy is ended all the same and the stderr sentence also says the
// file could not be written, since nothing then holds agy down. Ending agy
// on an error before any model step takes the same steps less the file.
//
// Ending agy on a changed registration. Where the registration compare
// finds the file changed or unreadable, the adapter stops reading agy,
// closes the pipe's connection, ends agy's process tree and waits on its
// exit. Only then does it read .agents again and compare it with what start
// read, the registration and its mark left out, so the compare reads
// .agents as agy's ended process tree left it. Where anything else was added,
// removed or changed, or .agents cannot be read, it writes the hold file and
// ends as on the gate, as a turn's compare ends it. Otherwise it closes the
// hook pipe and removes the registration where it still holds the adapter's
// bytes, writes one line `engine stand-in: <sentence>.` to stderr naming the
// file, and emits exited with ABNORMAL_EXIT, so the launcher counts a crash.
// That route writes no hold file.
//
// The events. Each line agy writes is handed on as the parser's events. A
// line longer than LAUNCHER_LINE_MAX_CHARS (../stream.ts) is not held: it is
// dropped up to its next newline and handed on once as an empty line, which
// the parser counts as not JSON. Where the turn awaits its check point, that
// empty line is the check point, so a dropped line fails closed as an
// unknown line does. A line that holds a turn's end sets the hook pipe's
// count of running tools to zero before the end reaches the stand-in. While
// the hook pipe counts a tool running, a step with no text is emitted every
// TOOL_STEP_MS, until the first running tool has run TOOL_STEP_CAP_MS, so a
// tool wedged for good still meets the stand-in's silence bound. That
// interval, the hook pipe's registration compare, the version run's
// VERSION_LIMIT_MS and each sign-in read's SIGN_IN_READ_MS are this
// adapter's timers: every other wait here waits on
// a process's exit, and the stand-in holds every timing rule. Each name the
// parser counts as unknown is written the first time the state holds it to
// <child-dir>/agy-adapter.log, one line of the time and the name as the
// parser bounded it, never the line agy wrote. A name is written once in
// the stand-in's life, across agy's restarts, and a write that fails is
// lost.
//
// interrupt. agy is never kept across an interrupt. The adapter stops
// reading agy, calls closePipeConnection, ends agy's process tree and waits
// on its exit, compares the files under .agents as a turn does and on a
// change ends agy on the gate, writes the attach and the registration again,
// starts agy again as start does with the token the call returned, and
// emits restarted. The hook pipe stays open across the restart, and the
// token it admits is the new one, so a hook of the old agy is refused.
// Where writing the attach or the registration or starting agy again
// fails, it closes the hook pipe, removes the registration, writes one line
// `engine stand-in: <sentence>.` to stderr, naming the failure by its error
// code and never by its message, and emits exited with ABNORMAL_EXIT. An
// interrupt of a turn that awaits its
// check point is settled first, as The proof says, and a hold ends agy on
// the gate in place of the restart. The checks start made are
// not made again:
// the files under .agents are compared before the next turn as before every
// turn.
//
// stop ends the validator and a version run still running, closes agy's
// input and waits for agy to exit, emits no exited for that exit, removes
// the attach as the attach paragraph above says, closes the hook pipe and
// removes the registration as The registration says. While an agy process
// the adapter started runs, the session, the validator or the version run,
// a synchronous listener on the stand-in's own exit event ends that
// process's tree, waiting on taskkill for at most TASKKILL_WAIT_MS; the
// listener goes when the process closes. A stand-in
// that ends with no exit event, as a forced kill or a crash of node itself
// ends it, runs no listener, and agy can then outlive it. Ending a process
// tree is `taskkill /PID <id> /T /F` from <SystemRoot>\System32 on Windows,
// since agy runs each hook through `cmd /c`, and the process alone
// elsewhere. Where taskkill cannot run or fails, it is run again after a
// pause, as TASKKILL_PAUSES_MS sets. On the `.cmd` route the runs go on while
// cmd.exe runs, and cmd.exe is never ended alone before the stand-in's exit,
// since agy and the hooks below it would go on running out of reach. A
// process started directly is ended alone after TASKKILL_TRIES runs. At the
// stand-in's exit the runs go on for TASKKILL_WAIT_MS, and only then is the
// started process ended alone, where agy below cmd.exe can go on running.
//
// exited. When agy exits and the adapter did not end it, exited carries
// agy's exit code; a code outside 0 to 255, or none, as for a process a
// signal ended, is carried as ABNORMAL_EXIT. Where the turn awaited its
// check point, the exit is settled first, as The proof says, and on a hold
// agy's exit is reported as an end on the gate. Before exited is emitted the
// hook pipe closes and the registration is removed, since the stand-in calls
// no stop after an exit. agy's stdout is read
// by the adapter and its stderr is read and dropped, so neither reaches the
// stand-in's own.
//
// complete is the answerer's (agy-complete.ts): each of the plugin's own
// model calls is answered in one contained agy run, which the call starts
// or which was started ahead of it as the answerer's standby. Each run is
// started through startProcess with no pipe token and with the one name its
// proof value travels in, ended through endTree, and its folder's
// registration checked through the validator, as the session's are. stop
// refuses every call that waits and ends the one that runs and the standby.

import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, delimiter, dirname, isAbsolute, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { registerAdapter, type Adapter, type AdapterContext, type AdapterEvent } from "../adapter.ts";
import { createAnswerer, type AnswererOptions } from "./agy-complete.ts";
import { LAUNCHER_LINE_MAX_CHARS } from "../stream.ts";
import { agyEventToAdapter, agyStateOf, turnToAgy, type AgyState } from "./agy-events.ts";
import { HOOK_BOUND_MS, forwardSlashed, startHookPipe, type HookPipe } from "./agy-hooks.ts";
import { prepareKit } from "./agy-kit.ts";
import { headPoints, oneLine } from "../../hooks/agent-state.ts";

export const AGY_ENGINE = "agy";
// The file in the run folder that holds agy down once the gate failed.
export const GATE_FAILED_FILE = "agy-gate-failed";
// The file in the run folder that counts the unproved ends in a row of a
// turn that awaits its check point, and the count that writes the hold file.
export const GATE_ERRORS_FILE = "agy-gate-errors";
export const ERROR_EXIT_LIMIT = 3;
export const SETTINGS_FILE = "agy-settings.json";
export const LOG_FILE = "agy.log";
export const HOME_FOLDER = "agy-home";
// The file in agy's home naming the kit's .claude folder, which the kit's
// resolver (plugins/grimoire/scripts/kit-claude-root.js) reads.
const POINTER_FILE = ".kit-claude-root";
// The adapter's own log in the child folder: each unknown name, once.
export const ADAPTER_LOG_FILE = "agy-adapter.log";
const VALIDATE_PREFIX = "agy-validate-";

// The persona tools attach under <workdir>/.agents, by relative path: the
// plugin list, the plugin folder, and in it the plugin's name, its one
// server and the adapter's empty mark. agy names the server
// `<folder>_<key>`, agentic-personas_tools.
export const PLUGIN_LIST_FILE = "plugins.json";
export const PLUGINS_FOLDER = "plugins";
export const ATTACH_FOLDER = "plugins/agentic-personas";
export const ATTACH_MARK = "plugins/agentic-personas/.written-by-stand-in";
const ATTACH_NAME = "agentic-personas";
const ATTACH_SERVER_KEY = "tools";
const PLUGIN_LIST = `${JSON.stringify({ entries: [{ path: ".agents/plugins" }] })}\n`;
// The persona tools server's entry, found from this file's own place.
const TOOLS_SERVER = fileURLToPath(new URL("../../mcp/run.mjs", import.meta.url).href);

// The hook registration under <workdir>/.agents, the mark beside it holding
// the SHA-256 of the bytes the adapter wrote there, the one group it holds,
// and the client each of its commands runs, found from this file's own place.
export const REGISTRATION_FILE = "hooks.json";
export const REGISTRATION_MARK = "hooks.json.written-by-stand-in";
const HOOK_GROUP = "agentic-guards";
const HOOK_CLIENT = fileURLToPath(new URL("./agy-hook.mjs", import.meta.url).href);

// The long-tool keepalive's period, under the contract's 300,000 ms, and
// how long one tool keeps it going.
const TOOL_STEP_MS = 240_000;
const TOOL_STEP_CAP_MS = 3_600_000;
// The code exited carries for an agy that ended with no code in 0 to 255.
const ABNORMAL_EXIT = 1;
// The code exited carries when the adapter ends agy on the gate, the code
// the contract gives a refused engine.
const REFUSED_EXIT = 2;
// The longest the stand-in's exit waits on taskkill for one process it
// started.
export const TASKKILL_WAIT_MS = 5_000;
// The most taskkill runs one ending of a process started directly makes, and
// the pauses before each run after one that failed, the last held for every
// later run.
export const TASKKILL_TRIES = 3;
const TASKKILL_PAUSES_MS = [250, 500, 1_000] as const;
// The longest `agy --version` runs before it is ended, the length its read
// output reaches before no further chunk is kept, and the most of its text
// its engine.log line keeps.
const VERSION_LIMIT_MS = 5_000;
const VERSION_READ_MAX = 4_096;
const VERSION_TEXT_MAX = 40;
// The longest each `git config --global` read of the sign-in names runs
// before it is ended, since a read of a local file can still stall on a
// slow or locked home folder, the same bound agy-kit.ts gives its git reads;
// the length its output may reach before the read counts as failed; and
// the global configuration's key for GitHub's credential helper lines.
const SIGN_IN_READ_MS = 10_000;
const SIGN_IN_READ_MAX = 4_096;
const GITHUB_HELPER_KEY = "credential.https://github.com.helper";

// agy's flags for a stream session; the model, settings and log file follow.
export const LAUNCH_FLAGS = ["--input-format", "stream-json", "--output-format", "stream-json"];

// agy's environment, the whole list for the persona's session. `stand-in`
// copies the stand-in's own value where it is set; `home` is
// <child-dir>/agy-home; `one` is "1"; `token` the pipe token; `fixed` the
// text the entry holds. HOMEDRIVE, HOMEPATH, LANG and TZ are not on it, since
// agy signed in and answered without them. The five `fixed` names make git
// and gh fail at once where they find no sign-in, in place of waiting on a
// prompt nobody can answer: git asks no user name or password on the
// terminal, Git Credential Manager opens no sign-in window, ssh asks for no
// password or host key, gh asks nothing, and git runs no askpass program,
// since a set but empty GIT_ASKPASS stands before core.askPass and
// SSH_ASKPASS. The first three values are the ones Start-Fleet.ps1 gives its
// own clone. `sign-in` is the value start read for the name, as the header
// says, and the name is left out where start set none: gh's folder, git's
// author and committer name and address, and GitHub's credential helper
// lines through GIT_CONFIG_COUNT and its key and value pairs, which bound how
// many lines are handed on. `persona` is a value the adapter holds itself:
// CLAUDE_CODE_SESSION_ID is the stand-in's session id, the context's
// sessionId, which its stream names for the session, and CLAUDE_PLUGIN_ROOT
// is the kit root prepareKit resolved, so the kit's commands in the persona's
// shell know the calling session and where the kit is. The token, the
// sign-in names and the `persona` names are left out together, since each is
// set only where the token is: the answerer's agy takes the list less all
// three, with AGY_ANSWERER_PROOF added for each process (agy-complete.ts),
// and the validator and the version run take it less all three. The
// renderer and git (agy-kit.ts) take only the `stand-in` names.
export const ENVIRONMENT: readonly (readonly [string, "stand-in" | "home" | "one" | "token" | "sign-in" | "persona"] | readonly [string, "fixed", string])[] = [
  ["SystemRoot", "stand-in"], ["SystemDrive", "stand-in"], ["windir", "stand-in"], ["ComSpec", "stand-in"],
  ["PATHEXT", "stand-in"], ["PATH", "stand-in"], ["TEMP", "stand-in"], ["TMP", "stand-in"],
  ["USERNAME", "stand-in"], ["USERDOMAIN", "stand-in"], ["COMPUTERNAME", "stand-in"], ["LOCALAPPDATA", "stand-in"],
  ["ProgramData", "stand-in"], ["ProgramFiles", "stand-in"], ["ProgramFiles(x86)", "stand-in"], ["CommonProgramFiles", "stand-in"],
  ["OS", "stand-in"], ["NUMBER_OF_PROCESSORS", "stand-in"], ["PROCESSOR_ARCHITECTURE", "stand-in"],
  ["HOME", "home"], ["USERPROFILE", "home"], ["APPDATA", "home"],
  ["AGY_CLI_DISABLE_AUTO_UPDATE", "one"], ["NoDefaultCurrentDirectoryInExePath", "one"],
  ["GIT_TERMINAL_PROMPT", "fixed", "0"], ["GCM_INTERACTIVE", "fixed", "never"],
  ["GIT_SSH_COMMAND", "fixed", "ssh -o BatchMode=yes"], ["GH_PROMPT_DISABLED", "fixed", "1"], ["GIT_ASKPASS", "fixed", ""],
  ["PERSONAS_PIPE_TOKEN", "token"],
  ["GH_CONFIG_DIR", "sign-in"], ["GIT_AUTHOR_NAME", "sign-in"], ["GIT_AUTHOR_EMAIL", "sign-in"], ["GIT_COMMITTER_NAME", "sign-in"], ["GIT_COMMITTER_EMAIL", "sign-in"],
  ["GIT_CONFIG_COUNT", "sign-in"], ["GIT_CONFIG_KEY_0", "sign-in"], ["GIT_CONFIG_VALUE_0", "sign-in"], ["GIT_CONFIG_KEY_1", "sign-in"], ["GIT_CONFIG_VALUE_1", "sign-in"],
  ["CLAUDE_CODE_SESSION_ID", "persona"], ["CLAUDE_PLUGIN_ROOT", "persona"],
];

// The names libuv adds on Windows to a child's environment from the
// parent's where the given one lacks them, less those ENVIRONMENT sets.
const INHERITED_ON_WINDOWS = ["HOMEDRIVE", "HOMEPATH", "LOGONSERVER"];

const WINDOWS = process.platform === "win32";
const DEFAULT_PATHEXT = ".COM;.EXE;.BAT;.CMD";
const DIRECT_KINDS = [".com", ".exe"];
const CMD_KINDS = [".bat", ".cmd"];
// What cmd.exe or a program's argument reader reads as more than text inside
// double quotes, and a trailing backslash, which escapes the closing quote.
export const CMD_UNSAFE = /["%!^\u0000-\u001f\u007f]|\\$/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Whether `line` is one of the lines agy prints on taking a prompt, before
// any model call: an init line, or a step_update of step type user_input or
// system_message. The list is closed, so any other line is a check point.
// agy-complete.ts reads the same list for the answerer's check point.
export function isPromptLine(line: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return false;
  }
  if (!isRecord(parsed)) return false;
  if (parsed.event === "init") return true;
  const step = parsed.step_update;
  return parsed.event === "step_update" && isRecord(step) && (step.step_type === "user_input" || step.step_type === "system_message");
}

// Whether `line` is agy reporting an error: a step_update of step type
// error_message, or a result whose status is not SUCCESS. agy-complete.ts
// reads it at the answerer's check point too.
export function isErrorLine(line: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return false;
  }
  if (!isRecord(parsed)) return false;
  if (parsed.event === "result") return !(isRecord(parsed.result) && parsed.result.status === "SUCCESS");
  const step = parsed.step_update;
  return parsed.event === "step_update" && isRecord(step) && step.step_type === "error_message";
}

// Whether a PATH entry names a folder absolutely: a drive or UNC path on
// Windows, a path from the root elsewhere.
function absoluteEntry(entry: string): boolean {
  return WINDOWS ? /^[A-Za-z]:[\\/]/.test(entry) || /^[\\/]{2}[^\\/]/.test(entry) : entry.startsWith("/");
}

// `pathValue` less every entry that does not name a folder absolutely.
function absolutePath(pathValue: string): string {
  return pathValue.split(delimiter).filter((raw) => {
    const entry = WINDOWS ? raw.trim().replace(/^"(.*)"$/, "$1") : raw;
    return entry !== "" && absoluteEntry(entry);
  }).join(delimiter);
}

function isFile(path: string): boolean {
  try {
    const found = statSync(path);
    return found.isFile() && (WINDOWS || (found.mode & 0o111) !== 0);
  } catch {
    return false;
  }
}

// The program `name` on `pathValue`, or null where no entry holds one. On
// Windows a `.bat` or `.cmd` is taken only where `batch` is true.
function findProgram(name: string, pathValue: string, pathext: string | undefined, batch: boolean): string | null {
  const kinds = WINDOWS ? (pathext !== undefined && pathext.trim() !== "" ? pathext : DEFAULT_PATHEXT).split(";").map((kind) => kind.trim()).filter((kind) => kind !== "") : [""];
  for (const raw of pathValue.split(delimiter)) {
    const entry = WINDOWS ? raw.trim().replace(/^"(.*)"$/, "$1") : raw;
    if (entry === "" || !absoluteEntry(entry)) continue;
    for (const kind of kinds) {
      if (WINDOWS && !DIRECT_KINDS.includes(kind.toLowerCase()) && !(batch && CMD_KINDS.includes(kind.toLowerCase()))) continue;
      const candidate = join(entry, `${name}${kind}`);
      if (isFile(candidate)) return candidate;
    }
  }
  return null;
}

// The agy program on `pathValue`, or null where no entry holds one.
export function findAgy(pathValue: string, pathext: string | undefined): string | null {
  return findProgram("agy", pathValue, pathext, true);
}

// The folder gh takes its configuration from under `env`, in gh's order:
// GH_CONFIG_DIR, then <XDG_CONFIG_HOME>/gh, then on Windows <APPDATA>/GitHub
// CLI, then <home>/.config/gh, where the home is USERPROFILE on Windows and
// HOME elsewhere, as Go's os.UserHomeDir reads it for gh; a name counts only
// where it is set and not empty. null where the path that applies is not
// absolute or no folder is there. Only the folder's presence is read, never
// a file in it.
function ghConfigFolder(env: Readonly<Record<string, string | undefined>>): string | null {
  const given = (name: string): string | null => {
    const value = env[name];
    return value !== undefined && value !== "" ? value : null;
  };
  const named = given("GH_CONFIG_DIR");
  const xdg = given("XDG_CONFIG_HOME");
  const appData = WINDOWS ? given("APPDATA") : null;
  const home = given(WINDOWS ? "USERPROFILE" : "HOME");
  const folder = named ?? (xdg !== null ? join(xdg, "gh") : appData !== null ? join(appData, "GitHub CLI") : home !== null ? join(home, ".config", "gh") : null);
  if (folder === null || !isAbsolute(folder)) return null;
  try {
    return statSync(folder).isDirectory() ? folder : null;
  } catch {
    return null;
  }
}

// The values `git config -z` printed, each ended by a NUL, or null where
// the text does not end with one.
function nulValues(text: string): string[] | null {
  return text.endsWith("\0") ? text.slice(0, -1).split("\0") : null;
}

// What one sign-in read gave: the values git printed, or that the key is not
// set, or that the read failed or ran past its limit.
type SignInRead = string[] | "absent" | "failed" | "timed out";

// How a program and its arguments are handed to spawn: as they are, or for
// a `.bat` or `.cmd` through cmd.exe with each part in double quotes. Throws
// where a part cannot be quoted safely.
function launchOf(program: string, args: readonly string[]): { file: string; args: string[]; verbatim: boolean } {
  const kind = program.slice(program.lastIndexOf(".")).toLowerCase();
  if (!WINDOWS || !CMD_KINDS.includes(kind)) return { file: program, args: [...args], verbatim: false };
  const root = process.env.SystemRoot;
  if (root === undefined || root === "") throw new Error(`${program} is a batch file, and SystemRoot is not set to find cmd.exe`);
  for (const part of [program, ...args]) {
    if (CMD_UNSAFE.test(part)) throw new Error(`${program} is a batch file, and a path or argument handed to it holds a character cmd.exe reads as more than text`);
  }
  const line = [program, ...args].map((part) => `"${part}"`).join(" ");
  return { file: join(root, "System32", "cmd.exe"), args: ["/d", "/v:off", "/s", "/c", `"${line}"`], verbatim: true };
}

// One file or folder under .agents, by its relative path.
type AgentsEntry = { kind: "file"; bytes: Buffer } | { kind: "folder" } | { kind: "link"; target: string } | { kind: "other" };

// Whether two real paths name the same place; Windows paths ignore case.
function samePath(a: string, b: string): boolean {
  return WINDOWS ? a.toLowerCase() === b.toLowerCase() : a === b;
}

// Whether `path` is no symbolic link and its real path is its own path under
// the real path of the folder that holds it, so no junction stands there,
// whatever lstat reports. Throws where a part cannot be resolved.
function ownPlace(path: string): boolean {
  return !lstatSync(path).isSymbolicLink() && samePath(realpathSync.native(path), join(realpathSync.native(dirname(path)), basename(path)));
}

// Every entry under `root`, by relative path with `/` between parts. A link,
// or a folder whose real path is not its own path under its parent's real
// path, is kept as its target and not followed. Throws where `root` is
// itself one of those, or a part cannot be read.
function readAgents(root: string): Map<string, AgentsEntry> {
  const rootReal = realpathSync.native(root);
  if (!ownPlace(root)) {
    throw new Error(`${root} is a symbolic link or junction, which the gate's file compare does not follow`);
  }
  const found = new Map<string, AgentsEntry>();
  const walk = (folder: string, folderReal: string, prefix: string) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      const key = prefix === "" ? name : `${prefix}/${name}`;
      const kind = lstatSync(path);
      if (kind.isSymbolicLink()) found.set(key, { kind: "link", target: readlinkSync(path) });
      else if (kind.isDirectory()) {
        const real = realpathSync.native(path);
        if (!samePath(real, join(folderReal, name))) found.set(key, { kind: "link", target: real });
        else {
          found.set(key, { kind: "folder" });
          walk(path, real, key);
        }
      } else if (kind.isFile()) found.set(key, { kind: "file", bytes: readFileSync(path) });
      else found.set(key, { kind: "other" });
    }
  };
  walk(root, rootReal, "");
  return found;
}

function sameAgents(a: Map<string, AgentsEntry>, b: Map<string, AgentsEntry>): boolean {
  if (a.size !== b.size) return false;
  for (const [key, entry] of a) {
    const other = b.get(key);
    if (other === undefined || other.kind !== entry.kind) return false;
    if (entry.kind === "file" && other.kind === "file" && !entry.bytes.equals(other.bytes)) return false;
    if (entry.kind === "link" && other.kind === "link" && entry.target !== other.target) return false;
  }
  return true;
}

// `file` renamed over `<file>.1`, where it exists.
function rotate(file: string): void {
  try {
    renameSync(file, `${file}.1`);
  } catch (err) {
    if ((err as { code?: unknown } | null)?.code !== "ENOENT") throw err;
  }
}

// One agy process the adapter started: the stream session or the validator.
interface Agy {
  child: ChildProcessWithoutNullStreams;
  // Whether its lines still reach the stand-in.
  reading: boolean;
  // Whether the adapter ended it, so its exit is not reported as agy's own.
  endedByAdapter: boolean;
  // Whether it was started through cmd.exe, as the `.cmd` route starts agy.
  wrapped: boolean;
  // Whether a taskkill loop is ending its tree.
  ending: boolean;
  // Resolves with its exit code once it has exited and its pipes closed.
  closed: Promise<number | null>;
}

// `answerer` sets the answerer's clock and whether it serves a classify
// asked inside a hook; left out, it takes the system clock and
// AGY_ANSWERER_SERVES_CLASSIFY.
export function createAgyAdapter(ctx: AdapterContext, answerer: AnswererOptions = {}): Adapter {
  const agentsFolder = join(ctx.workdir, ".agents");
  const hooksFile = join(agentsFolder, REGISTRATION_FILE);
  const hooksMark = join(agentsFolder, REGISTRATION_MARK);
  const gateFailed = join(ctx.rundir, GATE_FAILED_FILE);
  const gateErrors = join(ctx.rundir, GATE_ERRORS_FILE);
  const settingsFile = join(ctx.childDir, SETTINGS_FILE);
  const logFile = join(ctx.childDir, LOG_FILE);
  const home = join(ctx.childDir, HOME_FOLDER);
  const adapterLog = join(ctx.childDir, ADAPTER_LOG_FILE);

  let program: string | null = null;
  let agents: Map<string, AgentsEntry> = new Map();
  let state: AgyState = agyStateOf(ctx.model);
  let current: Agy | null = null;
  let validator: Agy | null = null;
  // The `agy --version` run while it runs, and whether start has asked for
  // it, which it does once in the stand-in's life.
  let versionRun: Agy | null = null;
  let versionAsked = false;
  // The sign-in reads' git processes while each runs.
  const signInReads = new Set<Agy>();
  // The hook pipe, from start until it is closed.
  let hooks: HookPipe | null = null;
  // The hook pipe's counts when the open turn was written, until that turn's
  // check point.
  let awaitingProof: { proofs: number; connections: number } | null = null;
  // The unknown names already in the adapter's log, for the stand-in's life.
  const loggedNames = new Set<string>();
  let toolTimer: NodeJS.Timeout | null = null;
  let stopped = false;
  let stopping: Promise<void> | null = null;
  let failing = false;
  // The sign-in names' values, which start reads once.
  let signIn: Readonly<Record<string, string>> = {};
  // The `persona` names' values: the session id from the context, and the
  // kit root once start has it from prepareKit.
  const persona: Record<string, string> = { CLAUDE_CODE_SESSION_ID: ctx.sessionId };

  // agy's environment; a null token leaves PERSONAS_PIPE_TOKEN, every
  // sign-in name and every `persona` name out, and `extra` adds its names
  // last.
  const envOf = (token: string | null, extra: Readonly<Record<string, string>>): Record<string, string> => {
    const env: Record<string, string> = {};
    for (const entry of ENVIRONMENT) {
      const [name, from] = entry;
      if (entry[1] === "fixed") env[name] = entry[2];
      else if (from === "stand-in") {
        const value = process.env[name];
        if (value !== undefined) env[name] = name === "PATH" ? absolutePath(value) : value;
      } else if (from === "home") env[name] = home;
      else if (from === "one") env[name] = "1";
      else if (from === "sign-in") {
        const value = signIn[name];
        if (token !== null && value !== undefined) env[name] = value;
      } else if (from === "persona") {
        const value = persona[name];
        if (token !== null && value !== undefined) env[name] = value;
      } else if (token !== null) env[name] = token;
    }
    return { ...env, ...extra };
  };

  const emitFrom = (proc: Agy, event: AdapterEvent) => {
    if (proc === current && proc.reading && !stopped && !failing) ctx.emit(event);
  };

  // Ends `proc` and every process below it, resolving once it has exited.
  const endTree = (proc: Agy): Promise<number | null> => {
    proc.reading = false;
    proc.endedByAdapter = true;
    const { child } = proc;
    if (child.exitCode === null && child.signalCode === null && !proc.ending) {
      const root = process.env.SystemRoot;
      const pid = child.pid;
      if (WINDOWS && pid !== undefined && root !== undefined && root !== "") {
        proc.ending = true;
        const taskkill = join(root, "System32", "taskkill.exe");
        // A taskkill that cannot run or fails is run again while the started
        // process runs, after the pauses TASKKILL_PAUSES_MS lists. taskkill
        // reads the process table through WMI, which refuses calls for a
        // spell on a loaded machine. A process started through cmd.exe is
        // never ended alone: agy below it would go on running out of any
        // later taskkill's reach, holding cmd.exe's pipes so that its close
        // never comes. So its runs go on until cmd.exe ends, which is all a
        // later taskkill can reach, or the stand-in exits. A process started
        // directly is ended alone after TASKKILL_TRIES runs, which ends it.
        const killTree = (run: number) => {
          if (child.exitCode !== null || child.signalCode !== null) return;
          const killer = spawn(taskkill, ["/PID", String(pid), "/T", "/F"], { stdio: "ignore", shell: false, windowsHide: true });
          let failed = false;
          const fail = () => {
            if (failed) return;
            failed = true;
            if (proc.wrapped || run < TASKKILL_TRIES) setTimeout(() => killTree(run + 1), TASKKILL_PAUSES_MS[Math.min(run, TASKKILL_PAUSES_MS.length) - 1]);
            else child.kill();
          };
          killer.on("error", fail);
          killer.on("close", (code) => {
            if (code !== 0) fail();
          });
        };
        killTree(1);
      } else child.kill("SIGKILL");
    }
    return proc.closed;
  };

  // Ends `child`'s process tree before this call returns, for the stand-in's
  // own exit, when no later turn of the event loop comes. taskkill is waited
  // on for at most TASKKILL_WAIT_MS over all its runs.
  const endTreeNow = (child: ChildProcessWithoutNullStreams) => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const root = process.env.SystemRoot;
    try {
      if (WINDOWS && child.pid !== undefined && root !== undefined && root !== "") {
        // As in endTree, a taskkill that fails is run again after the pauses
        // TASKKILL_PAUSES_MS lists, until TASKKILL_WAIT_MS has passed. Only
        // then is the started process ended alone, since nothing later comes.
        const until = Date.now() + TASKKILL_WAIT_MS;
        const pause = new Int32Array(new SharedArrayBuffer(4));
        let ended = false;
        for (let run = 1; !ended && Date.now() < until; run += 1) {
          if (run > 1) Atomics.wait(pause, 0, 0, Math.min(TASKKILL_PAUSES_MS[Math.min(run - 1, TASKKILL_PAUSES_MS.length) - 1], Math.max(0, until - Date.now())));
          // exitCode cannot change inside the exit event, so whether the
          // process still runs is asked of the system before each run, by
          // signal 0, which reads no WMI and throws ESRCH for a process that
          // has exited. ESRCH ends the loop: a later taskkill would only
          // report the process not found until the wait ran out. Any other
          // error, such as EPERM for a process that runs and cannot be
          // opened, leaves the taskkill run to try.
          try {
            process.kill(child.pid, 0);
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code === "ESRCH") {
              ended = true;
              break;
            }
          }
          const left = until - Date.now();
          if (left <= 0) break;
          const killer = spawnSync(join(root, "System32", "taskkill.exe"), ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", shell: false, windowsHide: true, timeout: left });
          ended = killer.status === 0;
        }
        if (!ended) child.kill();
      } else child.kill("SIGKILL");
    } catch {
      // The stand-in is exiting; nothing is left to report to.
    }
  };

  // Appends one line to the adapter's log for each unknown name the state
  // holds that the log does not, as the parser wrote the name. A write that
  // fails is lost.
  const logUnknown = () => {
    for (const name of Object.keys(state.unknown)) {
      if (loggedNames.has(name)) continue;
      loggedNames.add(name);
      try {
        appendFileSync(adapterLog, `${new Date().toISOString()} unknown ${name}\n`);
      } catch {
        // The log is for a reader; agy's turn goes on without it.
      }
    }
  };

  // Starts `program` with `args` in `cwd`, its three pipes to the adapter,
  // with `extra` added to its environment. Until it closes, the stand-in's
  // exit event ends its process tree.
  const startProcess = (args: readonly string[], cwd: string, token: string | null, extra: Readonly<Record<string, string>> = {}): Agy => {
    if (program === null) throw new Error("agy is on no PATH entry");
    const how = launchOf(program, args);
    // libuv on Windows copies each of a fixed set of names a child's
    // environment lacks from this process's own. Those not on ENVIRONMENT are
    // unset here for the one synchronous spawn call and set back after it, so
    // agy's environment is ENVIRONMENT's alone, with the answerer's
    // AGY_ANSWERER_PROOF where `extra` holds it.
    const held = INHERITED_ON_WINDOWS.filter((name) => process.env[name] !== undefined).map((name) => [name, process.env[name] as string] as const);
    for (const [name] of held) delete process.env[name];
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(how.file, how.args, { cwd, env: envOf(token, extra), stdio: ["pipe", "pipe", "pipe"], shell: false, windowsHide: true, windowsVerbatimArguments: how.verbatim });
    } finally {
      for (const [name, value] of held) process.env[name] = value;
    }
    let done: (code: number | null) => void = () => {};
    const proc: Agy = { child, reading: true, endedByAdapter: false, wrapped: how.verbatim, ending: false, closed: new Promise((resolve) => { done = resolve; }) };
    child.on("error", () => {
      // A process that could not start, or a signal it could not take, ends
      // in its close, which reports its code.
    });
    child.on("close", (code) => done(code));
    const onStandInExit = () => endTreeNow(child);
    process.on("exit", onStandInExit);
    child.once("close", () => process.off("exit", onStandInExit));
    child.stdin.on("error", () => {
      // A write to a process that ended is lost; its close reports the end.
    });
    child.stderr.on("data", () => {
      // agy's own sentences are its log file's; its exit code is kept.
    });
    return proc;
  };

  // Starts the keepalive while the hook pipe counts a tool running and agy's
  // lines reach the stand-in, and stops it otherwise.
  const syncToolStep = () => {
    const running = hooks !== null && hooks.toolsRunning() > 0 && current !== null && current.reading && !stopped && !failing;
    if (running && toolTimer === null) {
      const proc = current as Agy;
      toolTimer = setInterval(() => {
        const since = hooks?.toolSince() ?? null;
        if (since === null || Date.now() - since >= TOOL_STEP_CAP_MS) {
          clearToolStep();
          return;
        }
        emitFrom(proc, { kind: "step" });
      }, TOOL_STEP_MS);
    } else if (!running) clearToolStep();
  };
  const clearToolStep = () => {
    if (toolTimer !== null) clearInterval(toolTimer);
    toolTimer = null;
  };

  // The hook pipe's counts, or zeros before it starts.
  const hookCounts = () => hooks?.counts() ?? { proofs: 0, connections: 0 };

  // Writes `sentence` to the hold file and returns the sentence for the
  // stderr line, which also names the hold file where it could not be
  // written, since nothing then holds agy down across the launcher's
  // restarts.
  const writeHold = (sentence: string): string => {
    try {
      writeFileSync(gateFailed, `${sentence}.\n`);
      return sentence;
    } catch {
      return `${sentence}, and ${gateFailed} could not be written, so nothing holds agy down when the stand-in starts again`;
    }
  };

  // Stops reading agy, closes the persona pipe's connection and ends agy's
  // process tree, waiting on its exit. The caller has checked that agy is
  // not already being ended or stopped.
  const endAgy = async () => {
    failing = true;
    awaitingProof = null;
    const proc = current;
    current = null;
    clearToolStep();
    ctx.closePipeConnection();
    if (proc !== null) await endTree(proc);
  };

  // Ends agy, as the header says, once. `hold` writes the hold file first,
  // for a changed .agents file; settleUnproved writes it for an unproved end.
  const endOnGate = async (sentence: string, hold: boolean) => {
    if (failing || stopped) return;
    failing = true;
    const said = hold ? writeHold(sentence) : sentence;
    await endAgy();
    retire();
    process.stderr.write(`engine stand-in: ${said}.\n`);
    ctx.emit({ kind: "exited", code: REFUSED_EXIT });
  };

  // Ends agy where the registration file no longer holds the bytes the
  // adapter wrote, as the header says. agy's tree is ended first, and .agents
  // is then compared with its start, the registration and its mark left out,
  // so the compare reads .agents as agy's ended process tree left it. Where
  // nothing else changed: no hold file, exited with ABNORMAL_EXIT, so the launcher
  // counts a crash. Where anything else changed, or .agents cannot be read:
  // the hold file and exited with REFUSED_EXIT, as a turn's compare ends it.
  // A stop that lands while agy's tree is ended owns the end: it removes the
  // attach files, which the compare would read as removed, so here nothing
  // is compared, written or emitted.
  const endOnRegistration = async () => {
    if (failing || stopped) return;
    await endAgy();
    if (stopped) return;
    const others = (found: Map<string, AgentsEntry>) => new Map([...found].filter(([key]) => key !== REGISTRATION_FILE && key !== REGISTRATION_MARK));
    let now: Map<string, AgentsEntry> | null;
    try {
      now = readAgents(agentsFolder);
    } catch {
      now = null;
    }
    const changed = now === null || !sameAgents(others(agents), others(now));
    const said = changed
      ? writeHold(agentsChanged("when its hook registration was found changed"))
      : `${hooksFile} no longer holds the hook registration the stand-in wrote, so agy was ended`;
    retire();
    process.stderr.write(`engine stand-in: ${said}.\n`);
    ctx.emit({ kind: "exited", code: changed ? REFUSED_EXIT : ABNORMAL_EXIT });
  };

  // The attach's three content files under .agents, by relative path; and
  // the bytes this adapter last wrote to each of its four files, so stop
  // removes only a file that still holds them.
  const agentsPath = (relative: string) => join(agentsFolder, ...relative.split("/"));
  const contentFiles = [PLUGIN_LIST_FILE, `${ATTACH_FOLDER}/plugin.json`, `${ATTACH_FOLDER}/mcp_config.json`];
  const written = new Map<string, Buffer>();

  // Throws where `found`, as readAgents read .agents, holds a link, so no
  // write follows one.
  const refuseLinks = (found: Map<string, AgentsEntry>) => {
    if ([...found.values()].some((entry) => entry.kind === "link")) throw new Error(`${agentsFolder} holds a symbolic link or junction, which the gate's file compare does not follow`);
  };

  // Throws where the attach's places, as `found` read them, are not this
  // adapter's to write. Any entry under the plugins folder but the plugin
  // folder and its three files, the mark among them, is a persona's own,
  // marked or not, since agy loads every folder under the plugins folder,
  // and a further file in the plugin folder, a hooks.json among them, may
  // be one agy reads. A plugin list is the
  // adapter's own only where the mark file is present and the list parses
  // to the one entry; with no mark, a plugin list or a file of the plugin
  // folder is a persona's own, and the refusal names each such file; and a
  // place of the wrong kind, a file where a folder goes or the reverse, is no
  // one's to overwrite. On Windows, where the default volume ignores case,
  // case is ignored in finding the plugin list and the plugins folder, and in
  // the test for an entry under the plugins folder. The plugins folder under
  // any name but exactly `plugins` is refused, so the adapter never writes
  // into, or removes, a folder of that name someone else made. The plugin
  // folder and its three files match by exact name, so a case variant of
  // them, which a folder with case sensitivity on holds as a second place,
  // is a persona's own.
  const checkAttach = (agentsRead: Map<string, AgentsEntry>) => {
    const fold = (key: string) => (WINDOWS ? key.toLowerCase() : key);
    const own = new Set([ATTACH_FOLDER, `${ATTACH_FOLDER}/plugin.json`, `${ATTACH_FOLDER}/mcp_config.json`, ATTACH_MARK]);
    const foreign = [...agentsRead.keys()].find((key) => fold(key).startsWith(`${fold(PLUGINS_FOLDER)}/`) && !own.has(key));
    if (foreign !== undefined) throw new Error(`${agentsPath(foreign)} is not a file the stand-in writes, and agy would load it beside the persona tools, so the stand-in overwrites nothing and starts no agy`);
    const variant = [...agentsRead.keys()].find((key) => fold(key) === fold(PLUGINS_FOLDER) && key !== PLUGINS_FOLDER);
    if (variant !== undefined) throw new Error(`${agentsPath(variant)}, the plugins folder, has a name that differs in case from ${PLUGINS_FOLDER}, so the stand-in overwrites nothing and starts no agy`);
    // Past the two checks above, the plugins folder and every entry under it
    // match by exact name, so the lookups below take no fold but the list's.
    const refusal = new Error(`${agentsPath(PLUGIN_LIST_FILE)} or ${agentsPath(ATTACH_FOLDER)} holds files the stand-in did not write, and it overwrites none of them`);
    if (agentsRead.has(PLUGINS_FOLDER) && agentsRead.get(PLUGINS_FOLDER)?.kind !== "folder") throw refusal;
    if (agentsRead.has(ATTACH_FOLDER) && agentsRead.get(ATTACH_FOLDER)?.kind !== "folder") throw refusal;
    const listKey = [...agentsRead.keys()].find((key) => fold(key) === fold(PLUGIN_LIST_FILE));
    const list = listKey === undefined ? undefined : agentsRead.get(listKey);
    if (list !== undefined && list.kind !== "file") throw refusal;
    if ([...own].some((key) => key !== ATTACH_FOLDER && agentsRead.has(key) && agentsRead.get(key)?.kind !== "file")) throw refusal;
    if (!agentsRead.has(ATTACH_MARK)) {
      const unmarked = [listKey, `${ATTACH_FOLDER}/plugin.json`, `${ATTACH_FOLDER}/mcp_config.json`]
        .filter((key): key is string => key !== undefined && agentsRead.get(key)?.kind === "file");
      if (unmarked.length > 0) throw new Error(`${unmarked.map(agentsPath).join(" and ")} ${unmarked.length === 1 ? "sits" : "sit"} with no mark file ${agentsPath(ATTACH_MARK)}, so the stand-in did not write them, and it overwrites none of them`);
    }
    if (list?.kind === "file") {
      let entries: unknown = null;
      try {
        entries = JSON.parse(list.bytes.toString("utf8"));
      } catch {
        entries = null;
      }
      if (JSON.stringify(entries) !== JSON.stringify(JSON.parse(PLUGIN_LIST))) throw refusal;
    }
  };

  // Writes the attach's four files, making the two folders where absent, and
  // keeps the bytes of each file written. The mark file is written first, so
  // a write that fails partway leaves the mark beside whatever was written,
  // which the next start then writes over, and never files with no mark. The
  // server's command is the node this stand-in runs on, by absolute path,
  // since agy starts the server in the plugin folder and on Windows a bare
  // name is looked up in the current folder first. No file holds the token,
  // which agy's environment carries to the server. Each folder written into,
  // .agents among them, must be its own place (ownPlace), so a link or
  // junction planted there is never followed; each file is deleted and made
  // anew, so a link at a file's place is never written through.
  const writeAttach = () => {
    for (const folder of [null, PLUGINS_FOLDER, ATTACH_FOLDER]) {
      const path = folder === null ? agentsFolder : agentsPath(folder);
      if (folder !== null) {
        try {
          mkdirSync(path);
        } catch (err) {
          if ((err as { code?: unknown } | null)?.code !== "EEXIST") throw err;
        }
      }
      if (!ownPlace(path) || !statSync(path).isDirectory()) throw new Error(`${path} is a symbolic link, a junction or not a folder, which the stand-in does not write through`);
    }
    const server = { command: process.execPath, args: [TOOLS_SERVER, "--connect", ctx.pipe.name], env: {} };
    const files: [string, string][] = [
      [ATTACH_MARK, ""],
      [PLUGIN_LIST_FILE, PLUGIN_LIST],
      [`${ATTACH_FOLDER}/plugin.json`, `${JSON.stringify({ name: ATTACH_NAME })}\n`],
      [`${ATTACH_FOLDER}/mcp_config.json`, `${JSON.stringify({ mcpServers: { [ATTACH_SERVER_KEY]: server } })}\n`],
    ];
    for (const [relative, text] of files) {
      const path = agentsPath(relative);
      try {
        unlinkSync(path);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "ENOENT") throw err;
      }
      const bytes = Buffer.from(text, "utf8");
      writeFileSync(path, bytes, { flag: "wx" });
      written.set(relative, bytes);
    }
  };

  // Removes what this adapter wrote, each place checked on its own: each
  // content file only where it is a file that still holds the bytes this
  // adapter wrote to it, so a file agy's tools rewrote stays for a person to
  // read; the mark file last, kept only where every content file left
  // behind still holds the bytes this adapter wrote, as one whose delete
  // failed does, so the next start writes over it; where any content file
  // left behind holds other bytes or cannot be read, or all three are gone,
  // the mark goes, and the next start meets a plugin folder file or plugin
  // list with no mark and refuses, naming the place, so a person reads the
  // rewritten file before agy runs again. A content file this run never
  // wrote, one a failed write left from an earlier run, counts as not
  // holding the bytes, so the mark goes and the next start refuses, which
  // fails closed. Then the plugin folder and the
  // plugins folder where each is then empty. A place is touched only
  // where .agents and each folder below it on the way there is its own
  // place (ownPlace), so no link or junction is followed. What cannot be
  // checked or removed stays, and the next start meets it under the
  // ownership rule.
  const removeAttach = () => {
    if (written.size === 0) return;
    // Whether .agents and each folder of `folder`, a relative path or "" for
    // .agents alone, is its own place.
    const ownFolders = (folder: string): boolean => {
      let path = agentsFolder;
      try {
        if (!ownPlace(path)) return false;
        for (const part of folder === "" ? [] : folder.split("/")) {
          path = join(path, part);
          if (!ownPlace(path)) return false;
        }
        return true;
      } catch {
        return false;
      }
    };
    const folderOf = (relative: string) => (relative.includes("/") ? relative.slice(0, relative.lastIndexOf("/")) : "");
    const gone = (relative: string): boolean => {
      try {
        lstatSync(agentsPath(relative));
        return false;
      } catch (err) {
        return (err as { code?: unknown } | null)?.code === "ENOENT";
      }
    };
    // Whether the content file `relative` is a file that holds the bytes
    // this adapter wrote to it, read through its own folders alone.
    const holdsWritten = (relative: string): boolean => {
      const bytes = written.get(relative);
      if (bytes === undefined || !ownFolders(folderOf(relative))) return false;
      const path = agentsPath(relative);
      try {
        return lstatSync(path).isFile() && readFileSync(path).equals(bytes);
      } catch {
        return false;
      }
    };
    for (const relative of contentFiles) {
      if (!holdsWritten(relative)) continue;
      try {
        unlinkSync(agentsPath(relative));
      } catch {
        // Held; it stays.
      }
    }
    const left = contentFiles.filter((relative) => !gone(relative));
    const keepMark = left.length > 0 && left.every(holdsWritten);
    if (written.has(ATTACH_MARK) && ownFolders(ATTACH_FOLDER) && !keepMark) {
      try {
        unlinkSync(agentsPath(ATTACH_MARK));
      } catch {
        // Gone already, or held; it stays.
      }
    }
    written.clear();
    for (const folder of [ATTACH_FOLDER, PLUGINS_FOLDER]) {
      if (!ownFolders(folder)) continue;
      try {
        rmdirSync(agentsPath(folder));
      } catch {
        // Not empty, or gone already.
      }
    }
  };

  // The bytes this adapter last wrote to the registration, until it removes
  // the registration; null before it writes one.
  let registration: Buffer | null = null;
  const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

  // The registration's bytes: one group holding a PreInvocation entry and a
  // PreToolUse and a PostToolUse entry matching every tool, each running the
  // hook client on the node this stand-in runs on, by absolute path, with
  // the event, the hook pipe's name and the bound. Every path is written with
  // forward slashes, since agy drops each backslash in a command before
  // cmd.exe runs it. No timeout is set, so agy waits its own default, which
  // is longer than the client's. No token is in it. Throws where a path
  // holds a character cmd.exe reads as more than text inside double quotes.
  const registrationOf = (pipeName: string): Buffer => {
    const node = forwardSlashed(process.execPath);
    const client = forwardSlashed(HOOK_CLIENT);
    for (const part of [node, client]) {
      if (CMD_UNSAFE.test(part)) throw new Error(`${part} holds a character cmd.exe reads as more than text, so the stand-in cannot register its hooks and starts no agy`);
    }
    const entry = (event: string) => ({ type: "command", command: `"${node}" "${client}" ${event} --connect ${forwardSlashed(pipeName)} --bound-ms ${HOOK_BOUND_MS}` });
    const body = {
      [HOOK_GROUP]: {
        PreInvocation: [entry("PreInvocation")],
        PreToolUse: [{ matcher: "*", hooks: [entry("PreToolUse")] }],
        PostToolUse: [{ matcher: "*", hooks: [entry("PostToolUse")] }],
      },
    };
    return Buffer.from(`${JSON.stringify(body, null, 2)}\n`, "utf8");
  };

  // Throws where the registration's places, as `found` read .agents, are not
  // this adapter's to write: the registration or its mark as anything but a
  // file; on Windows, where the default volume ignores case, either name in
  // another case, which the adapter neither writes nor removes; and a
  // registration with no mark, or whose mark does not hold its SHA-256, which
  // is someone else's.
  const checkRegistration = (found: Map<string, AgentsEntry>) => {
    const fold = (key: string) => (WINDOWS ? key.toLowerCase() : key);
    const variant = [...found.keys()].find((key) => [REGISTRATION_FILE, REGISTRATION_MARK].some((name) => fold(key) === fold(name) && key !== name));
    if (variant !== undefined) throw new Error(`${agentsPath(variant)} has a name that differs in case from ${REGISTRATION_FILE} or its mark, so the stand-in overwrites nothing and starts no agy`);
    const file = found.get(REGISTRATION_FILE);
    const mark = found.get(REGISTRATION_MARK);
    if ((file !== undefined && file.kind !== "file") || (mark !== undefined && mark.kind !== "file")) {
      throw new Error(`${hooksFile} or ${hooksMark} is not a file, so the stand-in cannot write its hook registration there, overwrites nothing and starts no agy`);
    }
    if (file === undefined || file.kind !== "file") return;
    const named = mark !== undefined && mark.kind === "file" ? mark.bytes.toString("utf8").trim() : null;
    if (named !== sha256(file.bytes)) throw new Error(`${hooksFile} is not a hook registration the stand-in wrote, so it overwrites nothing and starts no agy`);
  };

  // Writes the registration for the hook pipe. The registration on disk is
  // deleted first, so a delete that fails leaves it beside the mark that
  // names it; then the mark is written, and then the registration. A
  // registration that was made and then failed to write whole is deleted,
  // and where that fails too, removeRegistration leaves it with no mark. A
  // registration that reads back as other bytes fails start, and
  // removeRegistration leaves it with no mark too. Where the mark's own
  // delete fails as well, or .agents is no longer its own place, the mark
  // stays naming other bytes. The next start refuses each. .agents must be its own place (ownPlace), and each file
  // is deleted and made anew, so no link is written through. The
  // registration is read back and compared with what was written. Once the
  // old registration is gone, removeRegistration owns the new one, so a
  // start that fails past that point removes the mark.
  const writeRegistration = () => {
    if (hooks === null) throw new Error("the hook pipe is not open, so the stand-in registers no hook and starts no agy");
    if (!ownPlace(agentsFolder) || !statSync(agentsFolder).isDirectory()) throw new Error(`${agentsFolder} is a symbolic link, a junction or not a folder, which the stand-in does not write through`);
    const bytes = registrationOf(hooks.name);
    const remove = (path: string) => {
      try {
        unlinkSync(path);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "ENOENT") throw err;
      }
    };
    remove(hooksFile);
    registration = bytes;
    remove(hooksMark);
    writeFileSync(hooksMark, `${sha256(bytes)}\n`, { flag: "wx" });
    try {
      writeFileSync(hooksFile, bytes, { flag: "wx" });
    } catch (err) {
      // A file that already stood there is not this adapter's to delete.
      if ((err as { code?: unknown } | null)?.code !== "EEXIST") {
        try {
          remove(hooksFile);
        } catch {
          // Held; the next start refuses it, as above.
        }
      }
      throw err;
    }
    if (!readFileSync(hooksFile).equals(bytes)) throw new Error(`${hooksFile} did not read back as the bytes the stand-in wrote, so it starts no agy`);
  };

  // Removes the registration where it is a file that still holds the bytes
  // this adapter wrote, then its mark, which stays only where the
  // registration is left holding those bytes, as one whose delete failed
  // does, so the next start writes over it. A registration left holding
  // other bytes, or one that cannot be read, stays with no mark, and the
  // next start refuses it. Nothing is touched where .agents is not its own
  // place.
  const removeRegistration = () => {
    const bytes = registration;
    if (bytes === null) return;
    registration = null;
    try {
      if (!ownPlace(agentsFolder)) return;
    } catch {
      return;
    }
    const holds = () => {
      try {
        return lstatSync(hooksFile).isFile() && readFileSync(hooksFile).equals(bytes);
      } catch {
        return false;
      }
    };
    if (holds()) {
      try {
        unlinkSync(hooksFile);
      } catch {
        // Held; it stays, with its mark.
      }
    }
    if (holds()) return;
    try {
      unlinkSync(hooksMark);
    } catch {
      // Gone already, or held; it stays.
    }
  };

  // Closes the hook pipe and removes the registration, once agy has ended.
  const retire = () => {
    hooks?.close();
    removeRegistration();
  };

  // The sentence for an .agents file added, removed or changed since start.
  const agentsChanged = (when: string) => `a file under ${agentsFolder} was added, removed or changed since agy started, so agy was ended ${when}; a person deletes both ${gateFailed} and ${gateErrors} to start agy again`;

  // Whether the run folder's real path is the working directory's real path
  // or inside it, case ignored on Windows. Throws where either cannot be
  // resolved, so start refuses.
  const insideWorkdir = (): boolean => {
    let run: string;
    let work: string;
    try {
      run = realpathSync.native(ctx.rundir);
      work = realpathSync.native(ctx.workdir);
    } catch (err) {
      throw new Error(`the run folder ${ctx.rundir} or the working directory ${ctx.workdir} could not be resolved (${(err as { code?: unknown } | null)?.code ?? "error"})`);
    }
    if (WINDOWS) {
      run = run.toLowerCase();
      work = work.toLowerCase();
    }
    return run === work || run.startsWith(work.endsWith(sep) ? work : `${work}${sep}`);
  };

  // Settles the end of a turn that awaits its check point, as the header's
  // proof and count sections say; the one place that raises the count of
  // unproved ends in a row or writes the hold file for one. `what` names the
  // end; `countable` is false for a check point line that is not an error
  // line, which holds wherever no proof arrived. Reads the hook pipe's counts
  // against those noted at the turn's write, then:
  //   - a proof past the noted count deletes the count file: proved;
  //   - for a countable end, an authenticated hook connection of any event
  //     past the noted count writes the hold file: hold;
  //   - for a countable end with no such connection, the count is raised, and
  //     where it reaches ERROR_EXIT_LIMIT, or the count file cannot be read,
  //     parsed or written, ERROR_EXIT_LIMIT is written to it and the hold
  //     file is written: hold; below the limit: counted.
  // A hold's sentence is the one for the stderr line, naming the hold file
  // where it could not be written.
  const settleUnproved = (what: string, countable: boolean): { kind: "proved" | "counted" } | { kind: "hold"; sentence: string } => {
    const now = hookCounts();
    const noted = awaitingProof ?? now;
    awaitingProof = null;
    if (now.proofs > noted.proofs) {
      try {
        unlinkSync(gateErrors);
      } catch {
        // Absent is the reset state; a count that cannot be deleted stays,
        // and reaches the limit sooner.
      }
      return { kind: "proved" };
    }
    const deleteBoth = `so agy was ended; a person deletes both ${gateFailed} and ${gateErrors} to start agy again; agy's log is in ${ctx.childDir}`;
    const hold = (sentence: string): { kind: "hold"; sentence: string } => ({ kind: "hold", sentence: writeHold(sentence) });
    if (!countable) return hold(`no PreInvocation hook reached the stand-in's hook pipe by agy's first line that was not a prompt line, ${deleteBoth}`);
    if (now.connections > noted.connections) return hold(`${what} while the turn awaited its PreInvocation proof, and a hook of another event reached the stand-in's hook pipe after the turn was written, ${deleteBoth}`);
    let count = 0;
    let damaged = false;
    try {
      const text = readFileSync(gateErrors, "utf8").trim();
      if (/^\d{1,6}$/.test(text)) count = Number(text);
      else damaged = true;
    } catch (err) {
      if ((err as { code?: unknown } | null)?.code !== "ENOENT") damaged = true;
    }
    count += 1;
    let written = false;
    try {
      writeFileSync(gateErrors, `${damaged || count >= ERROR_EXIT_LIMIT ? ERROR_EXIT_LIMIT : count}\n`);
      written = true;
    } catch {
      // A count that cannot be written is the limit reached.
    }
    if (!damaged && written && count < ERROR_EXIT_LIMIT) return { kind: "counted" };
    return hold(`${what} while the turn awaited its PreInvocation proof, and ${gateErrors}, the count of such ends in a row, reached ${ERROR_EXIT_LIMIT} or could not be read or written, ${deleteBoth}`);
  };

  const onLine = (proc: Agy, line: string) => {
    if (proc !== current || !proc.reading || stopped || failing) return;
    if (awaitingProof !== null && !isPromptLine(line)) {
      const end = settleUnproved("agy reported an error before any model step", isErrorLine(line));
      if (end.kind === "hold") {
        void endOnGate(end.sentence, false);
        return;
      }
      if (end.kind === "counted") {
        void endOnGate(`agy reported an error before any model step; agy's log is in ${ctx.childDir} (${LOG_FILE}, or ${LOG_FILE}.1 after the next start)`, false);
        return;
      }
    }
    const step = agyEventToAdapter(line, state);
    state = step.state;
    logUnknown();
    // A tool still counted running at the turn's end belongs to a turn that
    // has ended, so the count and the keepalive end before the turn's end
    // reaches the stand-in.
    if (step.events.some((event) => event.kind === "turnEnded")) hooks?.endTurn();
    for (const event of step.events) emitFrom(proc, event);
  };

  // Starts the stream session on `token`, resolving once agy is running.
  const launch = (token: string): Promise<void> => {
    rotate(logFile);
    writeFileSync(settingsFile, `${JSON.stringify({ trustedWorkspaces: [ctx.workdir] })}\n`);
    state = agyStateOf(ctx.model);
    awaitingProof = null;
    const proc = startProcess([...LAUNCH_FLAGS, "--model", ctx.model, "--dangerously-skip-permissions", "--settings", settingsFile, "--log-file", logFile], ctx.workdir, token);
    current = proc;
    let buffered = "";
    // Whether the line being read passed LAUNCHER_LINE_MAX_CHARS, so it is
    // dropped up to its next newline. Such a line is handed on as an empty
    // line, which the parser counts as not JSON and which, where the turn
    // awaits its check point, is that check point.
    let dropping = false;
    proc.child.stdout.setEncoding("utf8");
    proc.child.stdout.on("data", (chunk: string) => {
      buffered += chunk;
      if (dropping) {
        const end = buffered.indexOf("\n");
        buffered = end < 0 ? "" : buffered.slice(end + 1);
        dropping = end < 0;
      }
      for (let at = buffered.indexOf("\n"); at >= 0; at = buffered.indexOf("\n")) {
        const line = buffered.slice(0, at).replace(/\r$/, "");
        buffered = buffered.slice(at + 1);
        onLine(proc, line.length > LAUNCHER_LINE_MAX_CHARS ? "" : line);
      }
      if (buffered.length > LAUNCHER_LINE_MAX_CHARS) {
        buffered = "";
        dropping = true;
        onLine(proc, "");
      }
    });
    void proc.closed.then((code) => {
      if (buffered !== "") onLine(proc, buffered);
      buffered = "";
      if (proc.endedByAdapter) return;
      // agy ended on its own while the turn awaited its check point, an
      // unproved end settleUnproved settles, as the header says.
      if (proc === current && awaitingProof !== null && !stopped && !failing) {
        const end = settleUnproved("agy exited on its own", true);
        if (end.kind === "hold") {
          void endOnGate(end.sentence, false);
          return;
        }
      }
      if (proc === current) {
        current = null;
        clearToolStep();
        retire();
      }
      ctx.emit({ kind: "exited", code: typeof code === "number" && Number.isInteger(code) && code >= 0 && code <= 255 ? code : ABNORMAL_EXIT });
    });
    return new Promise<void>((resolve, reject) => {
      proc.child.once("spawn", () => resolve());
      proc.child.once("error", (err) => {
        proc.endedByAdapter = true;
        if (proc === current) current = null;
        clearToolStep();
        reject(new Error(`agy at ${program} could not be started (${(err as { code?: unknown }).code ?? "error"})`));
      });
    });
  };

  // Runs `agy plugin validate` on a copy of the registration's bytes, with no
  // pipe token, resolving with its exit code, or null where it could not
  // start. The copy's folder is removed once the validator has exited.
  const validate = async (hooks: Buffer): Promise<number | null> => {
    const folder = mkdtempSync(join(ctx.childDir, VALIDATE_PREFIX));
    try {
      writeFileSync(join(folder, "plugin.json"), `${JSON.stringify({ name: "agy-gate-check" })}\n`);
      writeFileSync(join(folder, "hooks.json"), hooks);
      const proc = startProcess(["plugin", "validate", folder], folder, null);
      proc.child.stdin.end();
      proc.child.stdout.on("data", () => {
        // The validator's report is read by no one; its exit code decides.
      });
      let failed = false;
      proc.child.once("error", () => { failed = true; });
      validator = proc;
      const code = await proc.closed;
      validator = null;
      return failed ? null : code;
    } finally {
      try {
        for (const name of ["plugin.json", "hooks.json"]) {
          try {
            unlinkSync(join(folder, name));
          } catch (err) {
            if ((err as { code?: unknown } | null)?.code !== "ENOENT") throw err;
          }
        }
        rmdirSync(folder);
      } catch {
        // A folder that cannot be removed stays; the next start makes its own.
      }
    }
  };

  // Runs `agy --version` once in the stand-in's life, in the child folder,
  // with the validator's environment, which holds no pipe token, and writes
  // one engine.log line: its output folded to one line and cut at
  // VERSION_TEXT_MAX characters, or that the version is not known, with the
  // reason, where it could not start, exited with any code but 0, printed
  // nothing, or ran past VERSION_LIMIT_MS, which ends it. Nothing waits on it,
  // and a run that stop ended writes no line.
  const logVersion = async () => {
    if (versionAsked) return;
    versionAsked = true;
    let proc: Agy;
    try {
      proc = startProcess(["--version"], ctx.childDir, null);
    } catch {
      ctx.log("agy version known=no reason=not started");
      return;
    }
    versionRun = proc;
    proc.child.stdin.end();
    let text = "";
    proc.child.stdout.setEncoding("utf8");
    proc.child.stdout.on("data", (chunk: string) => {
      if (text.length < VERSION_READ_MAX) text += chunk;
    });
    let failed = false;
    proc.child.once("error", () => { failed = true; });
    let slow = false;
    const timer = setTimeout(() => {
      slow = true;
      void endTree(proc);
    }, VERSION_LIMIT_MS);
    const code = await proc.closed;
    clearTimeout(timer);
    versionRun = null;
    if (stopped) return;
    const version = headPoints(oneLine(text).trim(), VERSION_TEXT_MAX).trim();
    const reason = failed ? "not started" : slow ? "timed out" : code !== 0 ? `exit ${code ?? "none"}` : version === "" ? "no output" : null;
    ctx.log(reason === null ? `agy version known=yes text=${version}` : `agy version known=no reason=${reason}`);
  };

  // Runs `git` with `args` in the child folder, under the stand-in's own
  // environment and with no shell, and resolves with the values its -z
  // output holds; with "absent" where it exited 1 having printed nothing,
  // which is how `git config` says the key is not set; with "timed out"
  // where it ran past SIGN_IN_READ_MS, which ends its tree; and with
  // "failed" where it could not start, exited with any other code but 0,
  // printed more than SIGN_IN_READ_MAX characters or text not ended by a
  // NUL. Until it closes it is in signInReads, which stop ends, and the
  // stand-in's exit event ends its tree. A read stop ends resolves with
  // whatever its exit gives, which no line counts, since readSignIn returns
  // before it logs once stopped. Its output reaches no log.
  const readGit = async (git: string, args: readonly string[]): Promise<SignInRead> => {
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn(git, [...args], { cwd: ctx.childDir, env: process.env, stdio: ["pipe", "pipe", "pipe"], shell: false, windowsHide: true });
    } catch {
      return "failed";
    }
    let done: (code: number | null) => void = () => {};
    const proc: Agy = { child, reading: false, endedByAdapter: false, wrapped: false, ending: false, closed: new Promise((resolve) => { done = resolve; }) };
    signInReads.add(proc);
    let failed = false;
    child.on("error", () => { failed = true; });
    child.on("close", (code) => done(code));
    const onStandInExit = () => endTreeNow(child);
    process.on("exit", onStandInExit);
    child.once("close", () => process.off("exit", onStandInExit));
    child.stdin.on("error", () => {
      // A write to a process that ended is lost; its close reports the end.
    });
    child.stdin.end();
    child.stderr.on("data", () => {
      // git's own sentences are read by no one; its exit code decides.
    });
    let text = "";
    let over = false;
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (text.length + chunk.length > SIGN_IN_READ_MAX) over = true;
      else text += chunk;
    });
    let slow = false;
    const timer = setTimeout(() => {
      slow = true;
      void endTree(proc);
    }, SIGN_IN_READ_MS);
    const code = await proc.closed;
    clearTimeout(timer);
    signInReads.delete(proc);
    if (slow) return "timed out";
    if (failed || over) return "failed";
    if (code === 1 && text === "") return "absent";
    return code === 0 ? nulValues(text) ?? "failed" : "failed";
  };

  // The sign-in names' values, read once under the stand-in's own
  // environment as the header says, and one engine.log line holding how many
  // names were set, whether gh's folder was found, how many helper lines
  // were handed on or `over` where the file names more than ENVIRONMENT
  // has pairs for, and how many reads failed and timed out, never a value.
  // With no git on the PATH each read counts as failed. A read that fails
  // leaves its names unset, and reads that stop ended write no line.
  const readSignIn = async (): Promise<Record<string, string>> => {
    const found: Record<string, string> = {};
    const folder = ghConfigFolder(process.env);
    if (folder !== null) found.GH_CONFIG_DIR = folder;
    const git = findProgram("git", process.env.PATH ?? "", process.env.PATHEXT, false);
    // --includes, so a value a file named by include.path holds is read as
    // git itself would read it.
    const read = (args: readonly string[]): Promise<SignInRead> => git === null ? Promise.resolve("failed") : readGit(git, ["config", "--global", "--includes", "-z", ...args]);
    const reads = await Promise.all([read(["user.name"]), read(["user.email"]), read(["--get-all", GITHUB_HELPER_KEY])]);
    if (stopped) return found;
    const [name, email, helpers] = reads;
    // `git config` without --get-all gives one value, the last.
    const userName = Array.isArray(name) ? name.at(-1) ?? "" : "";
    const userEmail = Array.isArray(email) ? email.at(-1) ?? "" : "";
    if (userName !== "") {
      found.GIT_AUTHOR_NAME = userName;
      found.GIT_COMMITTER_NAME = userName;
    }
    if (userEmail !== "") {
      found.GIT_AUTHOR_EMAIL = userEmail;
      found.GIT_COMMITTER_EMAIL = userEmail;
    }
    // Every line or none, so git never takes a part of the list.
    const pairs = ENVIRONMENT.filter(([listed]) => listed.startsWith("GIT_CONFIG_KEY_")).length;
    const lines = Array.isArray(helpers) ? helpers : [];
    if (lines.length > 0 && lines.length <= pairs) {
      found.GIT_CONFIG_COUNT = String(lines.length);
      lines.forEach((value, at) => {
        found[`GIT_CONFIG_KEY_${at}`] = GITHUB_HELPER_KEY;
        found[`GIT_CONFIG_VALUE_${at}`] = value;
      });
    }
    const counted = (kind: SignInRead) => reads.filter((one) => one === kind).length;
    ctx.log(`agy sign-in names=${Object.keys(found).length} gh_folder=${folder === null ? "absent" : "found"} helpers=${lines.length > pairs ? "over" : lines.length} failed=${counted("failed")} timed_out=${counted("timed out")}`);
    return found;
  };

  // Writes <child-dir>/agy-home/.kit-claude-root, as the header says. agy's
  // tools can write its home, so the home must be its own place (ownPlace)
  // and the file is deleted and made anew, as the attach's files are, so a
  // link planted there is never written through. Never throws: a pointer
  // not written leaves one engine.log line naming no path, since a model can
  // read the log and the path holds the account's name.
  const writePointer = () => {
    const pointer = join(home, POINTER_FILE);
    try {
      const claude = join(homedir(), ".claude");
      let present = false;
      try {
        present = statSync(claude).isDirectory();
      } catch {
        present = false;
      }
      if (!ownPlace(home) || !statSync(home).isDirectory()) {
        ctx.log("agy kit pointer written=no reason=home not its own folder");
        return;
      }
      try {
        unlinkSync(pointer);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "ENOENT") throw err;
      }
      if (!present) {
        ctx.log("agy kit pointer written=no reason=no .claude folder under the stand-in's home");
        return;
      }
      writeFileSync(pointer, `${claude}\n`, { flag: "wx" });
    } catch (err) {
      ctx.log(`agy kit pointer written=no reason=${(err as { code?: unknown } | null)?.code ?? "error"}`);
    }
  };

  const answers = createAnswerer({ childDir: ctx.childDir, start: (args, cwd, extra) => startProcess(args, cwd, null, extra), end: (proc) => endTree(proc), validate, log: ctx.log }, answerer);

  return {
    toolRunner: "engine",
    oneConnectionPerToken: true,
    async start() {
      if (insideWorkdir()) throw new Error(`the run folder ${ctx.rundir} is the working directory ${ctx.workdir} or inside it, and the hold and count files must sit outside what agy's tools write`);
      if (existsSync(gateFailed)) throw new Error(`agy is not started while ${gateFailed} exists, which says why the gate failed; a person deletes both it and ${gateErrors} after reading it, to start agy again`);
      if (agyStateOf(ctx.model).model !== ctx.model) throw new Error(`the model ${JSON.stringify(ctx.model)} is not a model name agy is started with`);
      try {
        mkdirSync(agentsFolder);
      } catch (err) {
        if ((err as { code?: unknown } | null)?.code !== "EEXIST") throw err;
      }
      // The attach and the registration are checked and written before
      // .agents is read for the compare, so the compare holds them and their
      // writes never trip it.
      const found = readAgents(agentsFolder);
      refuseLinks(found);
      checkAttach(found);
      checkRegistration(found);
      persona.CLAUDE_PLUGIN_ROOT = await prepareKit(ctx.workdir, process.env);
      const pipe = await startHookPipe(ctx, { protect: agentsFolder, onToolsChanged: syncToolStep });
      hooks = pipe;
      // From here a start that fails closes the hook pipe and removes the
      // registration itself, since a stop that ran while the pipe started
      // found no pipe to close and runs once.
      try {
        if (stopped) throw new Error("the stand-in stopped while the hook pipe started");
        writeAttach();
        writeRegistration();
        agents = readAgents(agentsFolder);
        refuseLinks(agents);
        program = findAgy(process.env.PATH ?? "", process.env.PATHEXT);
        if (program === null) throw new Error("agy is on no PATH entry");
        mkdirSync(home, { recursive: true });
        writePointer();
        const bytes = registration;
        if (bytes === null) throw new Error(`${hooksFile} was not written, so the stand-in starts no agy`);
        // The sign-in reads need neither the validator nor the answerer, so
        // they run beside both; a read that fails leaves its names unset.
        const signInRead = readSignIn().catch(() => ({}));
        const code = await validate(bytes);
        if (stopped) throw new Error("the stand-in stopped while agy plugin validate ran");
        if (code !== 0) throw new Error(`agy plugin validate refused the hook registration written to ${hooksFile}, with exit code ${code ?? "none"}`);
        await answers.prepare();
        if (stopped) throw new Error("the stand-in stopped while the answerer was prepared");
        signIn = await signInRead;
        if (stopped) throw new Error("the stand-in stopped while the sign-in names were read");
        rotate(adapterLog);
        await launch(ctx.pipe.token);
        void logVersion();
        pipe.watchRegistration(hooksFile, bytes, () => void endOnRegistration());
      } catch (err) {
        retire();
        throw err;
      }
    },
    async turn(text: string) {
      const proc = current;
      if (proc === null || stopped || failing) return;
      let now: Map<string, AgentsEntry> | null;
      try {
        now = readAgents(agentsFolder);
      } catch {
        now = null;
      }
      if (now === null || !sameAgents(agents, now)) {
        await endOnGate(agentsChanged("before the turn was written"), true);
        return;
      }
      // A tool the hook pipe counts running belongs to a turn that has ended,
      // so the count and the keepalive end here.
      hooks?.endTurn();
      clearToolStep();
      awaitingProof = hookCounts();
      proc.child.stdin.write(`${turnToAgy(text)}\n`);
    },
    async interrupt() {
      const old = current;
      if (old === null || stopped || failing) return;
      // An interrupt of a turn that awaits its check point is an unproved end
      // settleUnproved settles; on a hold agy is not started again.
      if (awaitingProof !== null) {
        const end = settleUnproved("the turn was interrupted", true);
        if (end.kind === "hold") {
          await endOnGate(end.sentence, false);
          return;
        }
      }
      old.reading = false;
      current = null;
      awaitingProof = null;
      hooks?.endTurn();
      clearToolStep();
      const token = ctx.closePipeConnection();
      await endTree(old);
      if (stopped || failing) return;
      // The attach and the registration are written again before agy starts
      // again, and the compare runs first, so a file agy's tools changed is
      // never written over.
      let now: Map<string, AgentsEntry> | null;
      try {
        now = readAgents(agentsFolder);
      } catch {
        now = null;
      }
      if (now === null || !sameAgents(agents, now)) {
        await endOnGate(agentsChanged("before it was started again"), true);
        return;
      }
      try {
        writeAttach();
        writeRegistration();
        await launch(token);
      } catch (err) {
        if (stopped || failing) return;
        retire();
        // The error's code alone, never its message, which can quote a value
        // handed to the process.
        process.stderr.write(`engine stand-in: agy could not be started again after the interrupt (${(err as { code?: unknown } | null)?.code ?? "error"}).\n`);
        ctx.emit({ kind: "exited", code: ABNORMAL_EXIT });
        return;
      }
      if (stopped || failing) return;
      ctx.emit({ kind: "restarted" });
    },
    stop() {
      stopping ??= (async () => {
        stopped = true;
        awaitingProof = null;
        clearToolStep();
        answers.close();
        if (validator !== null) await endTree(validator);
        if (versionRun !== null) await endTree(versionRun);
        await Promise.all([...signInReads].map((read) => endTree(read)));
        const proc = current;
        if (proc !== null) {
          proc.reading = false;
          proc.endedByAdapter = true;
          proc.child.stdin.end();
          await proc.closed;
        }
        removeAttach();
        retire();
      })();
      return stopping;
    },
    complete(request, signal, call) {
      return answers.complete(request, signal, call);
    },
  };
}

registerAdapter(AGY_ENGINE, createAgyAdapter);
