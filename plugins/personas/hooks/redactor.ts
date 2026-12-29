// redactor.ts: the persona plugin's transcript redactor, a helper that
// hooks/index.ts imports. It keeps secrets out of the session transcript: a
// value a tool prints, a prompt carries, a context block holds or a subagent
// task quotes is swapped for a stable placeholder before the model reads it,
// and the real value comes back only inside one of nine local tools or an
// MCP tool that is neither refused nor kept, in a call the store list does
// not name. A kept tool is one of the jev or personas servers, or one the
// redactorKeepTools setting names. A use line can still write somewhere off
// that list.
// Everything that decides what a secret is lives in ./redactor-detect.ts, the
// detector ported from the transcript-redactor mod; this file turns it into
// the plain steps index.ts runs inside its own handlers, at the events where
// text enters the conversation and at the tools where a placeholder must
// become real again.
//
// The plugin is one hooks module, so this file registers nothing and never
// sees `$`. Each export takes an event's fields, or the answer a handler's
// `next` returned, and gives back what the handler passes down or returns,
// with the count of values hidden where index.ts owes a notice. index.ts
// places the steps so that its guards and its bookkeeping see a tool call as
// the model wrote it, placeholders included, the tool receives the real value,
// and the handler reads the result once it is scrubbed. The refusal of a
// file writer holding a placeholder the vault cannot restore, or of a store
// surface, runs first, before any guard answers.
//
// The shell rule on this engine, for Bash and PowerShell alike. A shell
// command is a restore tool, so a placeholder in its command becomes the
// real value before the shell runs, unless the command writes a store. A
// use line, one that sends the value to a host, such as a curl call with a
// key in its header or a gh secret set, is the use the redactor exists to
// allow: it receives the real value before it runs, and where it prints that
// value as written, as a JSON string writes it or percent-encoded, the copy
// comes back to the model hidden. A store line, one that writes
// text into a store that outlives the session, a memq record, a git commit,
// tag or note, a GitHub issue, draft issue, pull request, release, gist or
// discussion body, a GitHub Actions variable, or an Azure DevOps pull
// request or record az rest or az devops invoke can write, gets no
// restore, so a placeholder in it reaches the shell as the placeholder
// text, and where it
// carries a raw secret, one the vault knows or one the detector would hide,
// it is refused before it runs with the match sentence matchRefusal builds,
// which counts the hidden spans and names the first five by holder, line,
// column and class, or with unplacedMatchRefusal's sentence where the
// redactor cannot work out where the text sits. A store line too large to
// scan in the hook's time is refused with notScannedRefusal's sentence, and
// one holding a part the walk cannot read with unreadPartRefusal's, and
// neither claims a secret. A use line is
// never refused: the model's call is in the transcript whether or not the
// tool runs, so refusing it keeps nothing out of the transcript and only
// blocks the use.
// A line is a store line when any word in it, read by its file name, is
// memq or memq.ps1, or a memq.js or memq-shim.js path, or when both words of
// a pair in STORE_WRITERS, the closed list exported below, stand somewhere
// in it: git with a verb that takes a message or a patch into history, and
// gh with a verb that takes a body into a host-side record, makes a raw API
// call that can write one, or sets a variable stored as plaintext, and az
// with pr, Azure DevOps's pull request group, or with rest or invoke, its
// raw API calls that can write a host-side record. Every other line is a use
// line. The line is cut into words at whitespace,
// quotes, the shell operators, `=`, `,`, `:`, `\` and the characters of an
// expansion, a glob or a comment, as LOOSE_WORD_CUT states, and each word is
// read by its basename with a trailing .exe or .cmd removed, without regard
// to case, so git.exe, /usr/bin/git and "C:\Program Files\Git\bin\git.exe"
// are git wherever they stand: as the command, behind a wrapper (sudo
// git), inside quotes, a
// substitution or a comment. No command is parsed, and the pair read costs
// both ways. `git log --grep commit`, `gh pr list` and `gh api -H
// "Authorization: token ..."` are store lines by the word pair, even where
// they only read, and keep their placeholders, which is loud wherever the
// call needs the value to authenticate. A use that only hands the value on
// to be kept, such as `gh secret set X --env release`, holds a pair word and
// stores the placeholder text, which no error shows. `git push
// https://token@host/repo` is a use line and restores, which is the point.
// A line that spells git or commit in pieces the cut never joins, such as
// `gi""t`, is a use line and restores: a command crafted to carry a value
// past the sort is outside the threat model, which is a safety net against
// accidental disclosure into a transcript, a record or a commit, not a
// control against a hijacked session. A store writer the list does not
// name, such as a database client, gh repo or gh label with a description,
// gh workflow run or gh agent-task with an input or task text, or git
// filter-branch or git mktag, is a use line too. The list is closed, and
// nothing joins a split name.
//
// The unknown-placeholder rule. A placeholder restores only where the vault
// knows its tag, and a tag it does not know, one it never minted or one a
// gone plugin instance minted, would go down as written. The four file
// writers, Write, Edit, MultiEdit and NotebookEdit, are refused before they
// run where their input holds such a tag of any kind, SECRET, EMAIL or
// LITERAL, so the marker never becomes file content. Any other tool runs,
// and its row names the cause where its input holds one and no live
// placeholder.
//
// A memq line is a store line named by its own surface, a memq write, since
// the shared memory database is the store it reaches. The Write tool
// restores a placeholder to the real value on disk, so bodyFileRefusal reads
// each file a `--body-file` word names, before a Bash or PowerShell call
// runs, and refuses the call where the file holds a raw secret. On a Bash
// call, its CRLF pairs read as LF as the commit gate reads them, the quoted
// heredoc bodies the lexer reads as data are blanked before
// the split, and a `--body-file -` in a lone `cat`, `tee` or `gh` heredoc
// call is standard input and is not read. A relative path is read at the
// call's working directory and at the target of every `cd` the lexer finds
// ahead of memq on the same line, the Git Bash `/d/x` form included, since a
// `cd` in a subshell or before a `popd` does not hold when memq runs and
// leaves the shell at an earlier `cd` or the working directory. Every one of
// those files the read returns is scanned, and one the read refuses while the
// engine reports the file present refuses the call. A candidate the engine
// will neither read nor test, a network location, is passed over, since memq
// refuses a `\\`-rooted path itself. A path the guard cannot resolve
// before the shell runs, one built from a variable, `%NAME%` or a backtick,
// is refused by name. The list of memq routes it does not screen is open: a
// body built by a shell expansion, `$(cat f)` or "$NAME"; a drive letter
// mapped to a network share, where the engine refuses it as a network
// location and memq reads it; a `--body-file` inside a wrapper's
// quoted string, such as `bash -c "memq put n d --body-file f"`, which is
// one word of the outer command; a relative path after a `cd` in an earlier
// call, or after a same-line `cd` whose target the lexer cannot read, read
// from the session's working directory while memq reads another file; a
// `cd` standing between the nearest memq word and the `--body-file` word
// where that memq word is not the program that runs, as with a memq behind a
// wrapper script, since the search stops at that memq word; a
// `cd` the search never places, a quoted verb such as `"cd" D:/a`, a bare
// `cd`, which bash takes home, and `cd -`, which bash takes to the previous
// directory; a quoted `~` target, `cd "~/x"`, which bash leaves literal and
// the search places under the home directory; a chained relative `cd`, as in
// `cd sub && cd inner`, where each target is read against the working
// directory and not under `sub`; a PowerShell line, where the `cd` search
// reads quoting by bash's rules and can miss a `cd` PowerShell runs; a Git
// Bash mount path such as `/tmp`, which resolves under the drive root while
// Git Bash maps it to a directory of its own; and a file the same command
// writes before memq runs, as in
// `cp x body.md && memq put n d --body-file body.md`, which is scanned as it
// stood before. No wrapper is unwrapped and no expansion is performed. A
// PowerShell line is split by PowerShell's quoting and a Bash line by bash's,
// and a line ending inside an open quote is refused with a sentence naming
// the cause.
//
// The detector's DEFAULT_RESTORE_TOOLS decides nothing here: DETECTOR_OPTIONS
// below hands makeConfig this file's own nine. restoresInto alone says which
// call restores.
//
// The vault is seeded at session start. index.ts reads the six environment
// names, the three files under the home's .claude directory and each path in
// the credentialFiles setting, and hands the values and texts to seedVault,
// which keeps every value it finds but the session's own id through
// keepSecret. Where that id is a UUID, keepSecret keeps no part of it of
// eight characters or more either. A kept value of eight characters
// or more is hidden everywhere for the rest of the session, a stored record
// name among them, and a shorter one only in a
// tool call handed it or an escaped copy of it. A file that is missing or could not be
// read, a JSON file that does not parse, a home directory that could not be
// read, and a credentialFiles entry that is not an absolute path each seed
// nothing and earn one log line. The logins file is the exception: it is
// read only where it exists, and missing it logs nothing. Every other seed
// stays in force.
//
// The persona module's own egress scrubs here too. Every text index.ts sends
// off the session to a model, a Jev body through decision-seam.ts and every
// prompt it hands to `$.model`, passes scrubText first. So does every copy of
// a prompt that prompt.submit persists, and the answer the memory queue and
// the reply record store; the raw prompt is still read where it stays in
// memory. The answer of a tool index.ts serves itself, and every context it
// adds to a tool's own scrubbed answer, passes scrubServed, and the failure
// text the tool.call `.catch` handler denies with and journals passes
// scrubText. All of them read the one vault, run the detector as well, and
// honour the `redactor` switch index.ts hands to setRedactorOn.
//
// Every step fails closed in index.ts: a step that throws is answered there
// with a refusal where the tool has not run and a withheld result where it
// has, never with the raw text. The withheld answers are built here so each
// caller returns the same one.

import type {
  AgentSpawnInput,
  PromptAttachmentInput,
  PromptAttachmentResult,
  PromptContextResult,
  PromptSubmitInput,
  PromptSubmitResult,
  ToolCallInput,
  ToolCallResult,
} from "claude-code";
import { headPoints } from "./agent-state";
import { dataBodies, effectiveDirs, maskQuoted, resolveTarget, type LexHost } from "./guards/readonly-agent";
import {
  carriedTags,
  collect,
  escapeLiteralTags,
  hideAlso,
  hideClasses,
  keepSecret,
  makeConfig,
  MAX_DEPTH,
  restore,
  scrubSecrets,
  standsAllowed,
  walk,
  type Config,
  type Stretch,
  type WalkState,
} from "./redactor-detect";

// The detector's knobs: the nine engine tools that restore, the two shells
// and the three read tools among them; an allow list that holds the stored
// record names setRecordNames was handed and nothing else, empty until then;
// email hiding off, restore on, notices on, the entropy floors 3.6 and 3.0,
// the length floor 24, no extra prefixes.
// An engine tool outside the nine restores nothing. An MCP tool is never in
// the set: restoresInto admits every one but a refused or a kept one.
// FILE_WRITERS is the file-writing part of the nine: the four whose input
// becomes a file's content, where toolCallRefusal refuses a placeholder the
// vault cannot restore.
const FILE_WRITERS: ReadonlySet<string> = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const RESTORE_TOOLS = ["Bash", "PowerShell", ...FILE_WRITERS, "Read", "Grep", "Glob"].join(",");
const DETECTOR_OPTIONS: Record<string, unknown> = {
  secrets: true,
  pii: false,
  restoreInToolInputs: true,
  restoreTools: RESTORE_TOOLS,
  notify: true,
  minEntropy: 3.6,
  contextMinEntropy: 3.0,
  minLength: 24,
  allow: "",
  allowEmails: "",
  allowPrefixes: "",
  denyPrefixes: "",
};
// Reassigned by setRecordNames; every closure below reads it at the call.
let cfg: Config = makeConfig(DETECTOR_OPTIONS);

// The program and verb pairs that write a store that outlives the session.
// A Bash or PowerShell line is a store line when both words of a pair stand
// in it, each read by its file name: it gets no restore and is refused where
// it carries a raw secret. Every other line is a use line, restored and
// never refused, since a use is what the restore exists for. A closed list,
// matched without regard to case, since PowerShell resolves its commands and
// Windows its executables that way. The git verbs are the ones that take a
// message or a patch into history: commit, tag and notes each take a
// message into a commit, a tag or a note; merge and revert each write a
// commit with a message; am takes a patch series into commits; commit-tree
// writes a commit object with its message; and send-email mails a patch
// series to a list's archive. The gh verbs are the named stores: issue,
// pr, release, gist, discussion and project each take a body into a
// host-side record a browser renders, project's being a draft issue on a
// board; api can write any of them, a comment among them; and variable sets
// an Actions variable stored as plaintext.
// git push and gh secret set are not on it: git push sends the value to a
// host, and gh secret set sends it to a store built to hold a secret, so
// each is a use. The pair read costs both ways: `git log --grep commit`,
// `gh pr list` and a gh api call that only reads are store lines by the
// words alone and keep their placeholders, which is loud where the call
// authenticates with the value, and `git push https://token@host/repo`
// restores, which is the point. A line that spells git or commit in pieces
// the cut never joins is a use line: the crafted shape is outside the
// threat model, and nothing joins a split name. A store writer outside the
// list, such as a database client, gh repo, gh label, gh workflow run, gh
// agent-task, git filter-branch or git mktag, restores.
export const STORE_WRITERS: readonly (readonly [string, string])[] = [
  ["git", "commit"],
  ["git", "tag"],
  ["git", "notes"],
  ["git", "merge"],
  ["git", "revert"],
  ["git", "am"],
  ["git", "commit-tree"],
  ["git", "send-email"],
  ["gh", "issue"],
  ["gh", "pr"],
  ["gh", "release"],
  ["gh", "gist"],
  ["gh", "discussion"],
  ["gh", "project"],
  // gh api can write an issue or pull request comment or any other host
  // record, so a gh api line keeps its placeholder even where it only reads,
  // which is the loud cost.
  ["gh", "api"],
  // gh variable set stores an Actions variable as plaintext. gh secret set
  // is a use, since its store is built to hold one.
  ["gh", "variable"],
  // az repos pr is the Azure DevOps pull request group, gh pr's store on
  // that host: its create and update take a title and a description into
  // the pull request.
  ["az", "pr"],
  // az rest and az devops invoke are gh api's counterparts: each can write
  // any Azure DevOps record, so a line naming either keeps its placeholder
  // even where it only reads.
  ["az", "rest"],
  ["az", "invoke"],
];

// The tools that never receive a real value, whatever any setting names, and
// whose input is refused where it carries a raw secret: the persona MCP tools
// whose free-text fields reach the goal store the coordinator and the fleet
// cards read, the roster every persona launches from or a check's declaration
// a later reader reads, the relay's reply tool, and the four engine tools
// that hand their input to another model or the network. A raw secret in any
// other call but a shell store line passes as written.
export const REFUSED_TOOLS: ReadonlySet<string> = new Set([
  "mcp__personas__agentic_say",
  "mcp__personas__memory_add",
  "mcp__personas__goal_add",
  "mcp__personas__goal_create",
  "mcp__personas__goal_edit",
  "mcp__personas__goal_done",
  "mcp__personas__goal_longterm",
  "mcp__personas__task_add",
  "mcp__personas__routine_add",
  "mcp__personas__ask_open",
  "mcp__personas__ask_close",
  "mcp__personas__check_declare",
  "mcp__personas__agentic_resolve",
  "mcp__personas__fleet_add",
  "mcp__personas__fleet_retire",
  "mcp__personas__fleet_remove",
  "mcp__plugin_relay_channel-relay__reply",
  "Agent",
  "SendMessage",
  "WebFetch",
  "WebSearch",
]);

// The MCP servers kept whatever the setting names, each as the
// `mcp__<server>` prefix. A Jev server sends its input to a model provider
// that keeps its own transcript, and is matched only where the host registers
// it as `jev`. The persona plugin answers its own tools and needs no real
// value in them.
const KEPT_SERVERS: readonly string[] = ["mcp__jev", "mcp__personas"];

// The kept set: the entries of the redactorKeepTools setting that read as an
// MCP tool name, and those that read as a server name beside KEPT_SERVERS.
// isKept matches a tool against both. A kept tool receives the placeholder as
// written; every other MCP tool off REFUSED_TOOLS restores. setKeepTools
// replaces both.
let keptTools: ReadonlySet<string> = new Set();
let keptServers: ReadonlySet<string> = new Set(KEPT_SERVERS);

// The server prefix of an MCP tool name, `mcp__<server>` for
// `mcp__<server>__<tool>`: the text before the second `__`. Null where the
// name is not a string, does not open with `mcp__`, holds no second `__`, or
// has an empty server or tool part, so `mcp__eleos`, `mcp____x` and
// `mcp__a__` each give null and `mcp__a__b__c` gives `mcp__a`. A name it
// reads a server for is an MCP tool's, which restores unless it is refused or
// kept.
function serverOf(tool: unknown): string | null {
  if (typeof tool !== "string" || !tool.startsWith("mcp__")) return null;
  const cut = tool.indexOf("__", 5);
  return cut > 5 && cut + 2 < tool.length ? tool.slice(0, cut) : null;
}

// Whether an entry is an MCP server name: it opens with `mcp__`, holds no
// second `__`, and its server part is not empty.
function isServerName(entry: string): boolean {
  return entry.startsWith("mcp__") && entry.length > 5 && !entry.includes("__", 5);
}

// Reads plugin.json's `redactorKeepTools` setting, which index.ts hands
// over at register, and rebuilds the kept set from it: each entry that is an
// MCP tool name, and KEPT_SERVERS plus each entry that is an MCP server name.
// An entry is trimmed and read case-sensitively, since tool names are. A
// trailing `__*` is cut before the entry is read. An entry that then holds any
// character but an ASCII letter, a digit, `_` or `-` is dropped, since a tool
// name holds no other character and the entry would keep nothing. A tool entry
// REFUSED_TOOLS names is kept as any other is, and changes nothing. Any other
// entry is dropped, and the dropped entries come back trimmed and otherwise as
// written, in order, for index.ts to log. A setting that is not a string reads
// as empty. Each call replaces the last call's set.
export function setKeepTools(setting: unknown): string[] {
  const tools = new Set<string>();
  const servers = new Set<string>(KEPT_SERVERS);
  const dropped: string[] = [];
  const entries = typeof setting === "string" ? setting.split(",").map((s) => s.trim()).filter((s) => s !== "") : [];
  for (const entry of entries) {
    const name = entry.endsWith("__*") ? entry.slice(0, -3) : entry;
    if (/[^A-Za-z0-9_-]/.test(name)) dropped.push(entry);
    else if (serverOf(name) !== null) tools.add(name);
    else if (isServerName(name)) servers.add(name);
    else dropped.push(entry);
  }
  keptTools = tools;
  keptServers = servers;
  return dropped;
}

// Whether a tool is kept: the setting names it, its server is a kept one, or
// its name opens with a kept entry of either form followed by `__`. The last
// is there because a tool name does not say where its server's name ends: that
// name can itself hold `__` or end in `_`. An entry that already ends in `__`
// keeps every tool whose name opens with the entry as it stands.
function isKept(tool: string): boolean {
  const server = serverOf(tool);
  if (keptTools.has(tool) || (server !== null && keptServers.has(server))) return true;
  return [...keptTools, ...keptServers].some((entry) => tool.startsWith(entry.endsWith("__") ? entry : `${entry}__`));
}

// The names the set admits: a kind word, a hyphen, then one or more letters a
// to z of either case, digits and hyphens. A name the plugin mints holds a
// persona's id, and an id may hold an underscore or a dot. Such a name is
// outside this form, so it never enters the set and stays hidden as any value
// is. The cap is the memory store's own on a name.
export const RECORD_NAME = /^(?:fact|preference|lesson)-[A-Za-z0-9-]+$/;
const RECORD_NAME_CAP = 80;

// Hands the redactor the names of the records the memory store holds. A value
// that is one of them whole, letter case included, is no secret, since the
// store shows it already: it is shown as written, and a store line may carry
// it. That holds where punctuation alone stands around it in a value a rule
// reads, and where the vault remembers a hide of it, or of a piece of it, or a
// call was handed either, and neither was seeded. A seeded value that is itself
// a name is hidden as with no names set. One of eight characters or more that
// is part of a name stays hidden in it. One of four to seven is hidden there
// only in the result of a call that was handed it, and shows with the name
// elsewhere. A name over the cap or outside
// RECORD_NAME is left out and stays hidden as any value is. Each call replaces
// the last call's set.
export function setRecordNames(names: Iterable<string>): void {
  const kept = [...names].filter((name) => name.length <= RECORD_NAME_CAP && RECORD_NAME.test(name));
  cfg = makeConfig({ ...DETECTOR_OPTIONS, allow: kept });
}

// The surfaces a refused shell line is named by: a memq line by the memq
// write, since the shared memory database is the store it reaches, and any
// other store line by its shell, Bash or PowerShell.
export const MEMQ_SURFACE = "a memq write";
export function storeSurfaceOf(tool: string): string {
  return `a ${tool} command that writes a store`;
}

// The four refusals a store surface answers before a call runs, one for each
// cause, with the surface filled in. Each names its cause in its first
// sentence. None holds a character of a hidden span, the text beside one or
// a placeholder: index.ts returns a refusal as built, so the one text a
// builder copies from the call is an argument's name, and only under
// holderOf's shape rule.

// What a place says of its span, by the class hideClasses reads from the
// session's record of the span's text.
const CLASS_PHRASES = {
  seeded: "a credential this session loaded at its start",
  named: "hidden on evidence beyond its shape",
  shape: "hidden for its shape alone",
  joined: "joined to a value the redactor already holds",
} as const;

// Where one hidden span starts: the tool argument or the body file that
// holds it, the line and column of its first character, each counted from 1
// in the string that holds it, and its class. An argument is named by the
// input's top-level key the string sits under, at any depth, and a body file
// by its order among the line's `--body-file` words, counted from 1. A place
// carries no length and no text of the span.
export type Place = { holder: { argument: string } | { bodyFile: number }; line: number; column: number; class: keyof typeof CLASS_PHRASES };

// A place's holder as a refusal writes it. An argument's name is written
// only where it is shorter than the detector's length floor, under which the
// detector hides no token for its shape, and holds nothing but letters,
// digits, underscores and hyphens; any other name reads `an argument`. The
// name is never handed to a scan, since a scan records what it hides for the
// rest of the session. A body file is written by its order, never its path.
function holderOf(holder: Place["holder"]): string {
  if ("bodyFile" in holder) return `body file ${holder.bodyFile}`;
  return holder.argument.length < cfg.minLength && /^[A-Za-z0-9_-]+$/.test(holder.argument) ? `argument ${holder.argument}` : "an argument";
}

// How many places a match sentence writes out; the rest are counted.
const PLACES_SHOWN = 5;

const MATCH_CAUSE = "redactor: this call holds text the redactor hides and was refused before it ran.";
const MATCH_ADVICE = "write the placeholder a tool result showed for it. Where it is not, send the call without that text.";

// The refusal of a call holding hidden text, where each span's place is
// known: the count of every span, then the first PLACES_SHOWN places in the
// order the scan met them, each `<holder>, line <l>, column <c>, <class>`,
// and the count of the rest.
export function matchRefusal(surface: string, places: readonly Place[]): string {
  const shown = places.slice(0, PLACES_SHOWN).map((p) => `${holderOf(p.holder)}, line ${p.line}, column ${p.column}, ${CLASS_PHRASES[p.class]}`);
  const more = places.length > PLACES_SHOWN ? `, and ${places.length - PLACES_SHOWN} more` : "";
  return `${MATCH_CAUSE} It would go through ${surface} with ${places.length} hidden span(s): ${shown.join("; ")}${more}. Each class is the redactor's record of that text, made in this call or earlier in this session. Where a span is a secret, ${MATCH_ADVICE}`;
}

// The refusal of a call holding hidden text whose places the redactor could
// not read. It names no argument and no file.
export function unplacedMatchRefusal(surface: string): string {
  return `${MATCH_CAUSE} It would go through ${surface}, and the redactor could not work out where the text sits. Where the text is a secret, ${MATCH_ADVICE}`;
}

// The refusal of a call the scan budget cannot cover: its strings pass
// SCAN_CAP, or the hook's time ran out before or during the scan. It claims
// no secret.
export function notScannedRefusal(surface: string): string {
  return `redactor: this call is too large to scan in the time the redactor has and was refused before it ran. Unscanned, it may carry a secret through ${surface}. Send less in one call.`;
}

// The refusal of a call in which the scan hid nothing and the walk met a
// part it cannot read, one nested past MAX_DEPTH or not plain data. It
// claims no secret.
export function unreadPartRefusal(surface: string): string {
  return `redactor: this call holds a part the redactor cannot read and was refused before it ran. The part is nested past ${MAX_DEPTH} levels or is not plain data, and unread it may carry a secret through ${surface}. Send it as plain text.`;
}

// The scan's pace, taken at 1,000 characters a millisecond, is the charge's
// estimate: the slowest measured whole scrub, 8 MB in 4,834 ms, ran at about
// 1,655 characters a millisecond, so the estimate sits near 60 percent of it
// and a slower machine has room. The clock is the control behind it: the
// budget's tick reads it before each of the detector's whole-text passes and
// withholds once the deadline has passed. The hint probes between two reads,
// the `includes` and gate tests that decide whether a pass runs, are linear
// reads the clock does not time, so a machine slower than the estimate runs
// past the deadline by the pass in flight plus the probes after it. The base
// covers the walk and the vault work around a scan. SCAN_CAP is what the
// full 10 s hook budget scans at that pace: a call whose strings add up to
// more is withheld rather than passed on unscanned, whatever the budget
// reads. Exported so a test derives an oversized text from them.
export const SCAN_CHARS_PER_MS = 1_000;
export const SCAN_BASE_MS = 300;
export const SCAN_CAP = (10_000 - SCAN_BASE_MS) * SCAN_CHARS_PER_MS;

const WITHHELD =
  "redactor could not scan this result in time, so it was withheld. Narrow the output (head, grep, offset) and retry.";
export const REFUSED_BEFORE_RUN =
  "redactor failed before this call ran, so the call was refused. Narrow the command and retry.";
export const BLOCK_WITHHELD = "[redactor withheld this text: the scan failed]";

// The answers index.ts returns where a step threw before the event went down:
// the prompt is dropped, the subagent is not started, the attachment's text is
// held back.
export const PROMPT_WITHHELD: PromptSubmitResult = { drop: "redactor failed to scan this prompt, so it was not sent." };
export const SPAWN_WITHHELD = { deny: "redactor failed to scan this task, so the subagent was not started." };
export const ATTACHMENT_WITHHELD: PromptAttachmentResult = { text: BLOCK_WITHHELD };

// Tools whose answer carries live placeholders, so they are not turned into
// quoted (LITERAL) ones: the subagent tool, whose answer holds placeholders
// the subagent used. The same tool REFUSED_TOOLS names for its input.
export const LIVE_TAG_TOOLS: ReadonlySet<string> = new Set(["Agent"]);

// The throw a scan budget makes, so a refusal can tell it from any other.
class ScanBudgetError extends Error {}

// The clock the scan budget and its tick read: the monotonic clock,
// performance.now, unless a test moves it through setScanClock. Monotonic,
// so a wall-clock jump during a scan never moves a deadline. Wrapped, since
// the unbound method throws in Node on its Performance brand check. One
// value for the whole module, since the hook runs on one clock, and a seam
// only so a test can cross a deadline without waiting for one.
let scanClock: () => number = () => performance.now();
export function setScanClock(now: () => number): void {
  scanClock = now;
}

// One call's scan budget over `remainingMs`, the hook's remaining time read
// once at the call, with the clock read once beside it. `charge` is the
// pre-check: every string the call scans is charged before its scan,
// cumulatively, and it throws where the scans so far plus this one would not
// finish inside the budget at the assumed pace. `scrub` is the control: it
// runs the detector with a tick that reads the clock before every whole-text
// pass and before each blob decode, and throws once the clock has passed the
// deadline, the clock at the call plus `remainingMs` less SCAN_BASE_MS. The
// hint probes between passes are linear reads the tick does not time, so a
// scan slower than the pace assumes ends past the deadline by the pass or
// blob decode in flight plus the probes after it, rather than running its
// remaining passes. A scan that takes a second reading, as scrubSecrets
// takes one of a text in which a remembered value was hidden, charges its
// text twice: `scrub` hands the detector a function it asks once before the
// second reading. The charge is taken only where the hook's time, read from
// the clock at that moment, covers the second reading and every string the
// call has still to scan. `bound` is the caller's count of the characters
// the call will hand to `charge`, never under their sum, and the function
// answers true where three tests hold: the bound, the second charges taken
// so far and this text add up to SCAN_CAP at most; `remainingMs` covers that
// sum at the pace; and the deadline less the clock covers, at the pace, this
// text and the bound less the characters `charge` has taken. The text's
// length then joins the charged characters, and since `charge` never takes
// more than the bound, no later string fails `charge` for it. Otherwise the
// function answers false and adds nothing, and the scan keeps its first
// reading, so a second reading never costs another string of the same call
// its scan. That holds at the pace. A second reading the deadline cuts
// short, on a scan slower than the pace, is dropped: the detector catches
// the tick's throw once the first reading has finished, and the text keeps
// its first reading. Its second charge stays charged. Where the call holds
// a string not yet scanned at that moment, that string's first tick throws,
// and where the text holds a value the call was handed as written, or the
// search for an escaped copy runs over the text, toolCallBack's own tick
// throws. Either withholds the whole call, as when a first reading passes the
// deadline. A budget told no bound takes no second reading: its
// caller reads whether a scan changed its text and where that scan hid each
// span, and the first reading settles both.
// `tick` is the same check for a caller that decodes a media value itself
// through `walk`, handed in the walk's state. An `Infinity` budget has an
// infinite deadline and a tick that never throws, so of the three tests only
// the cap's can fail there. Either throw is the same ScanBudgetError, and
// the caller's branch on it withholds or refuses.
type Budget = { charge: (text: string) => void; scrub: (text: string) => string; tick: () => void };
function scanBudget(remainingMs: number, bound?: number): Budget {
  let first = 0;
  let second = 0;
  const deadline = scanClock() + remainingMs - SCAN_BASE_MS;
  const tick = (): void => {
    if (scanClock() > deadline) throw new ScanBudgetError("redactor: out of time");
  };
  return {
    charge: (text) => {
      first += text.length;
      const chars = first + second;
      if (chars > SCAN_CAP) throw new ScanBudgetError("redactor: text too large to scan");
      if (remainingMs < SCAN_BASE_MS + chars / SCAN_CHARS_PER_MS) throw new ScanBudgetError("redactor: out of time");
    },
    scrub: (text) =>
      scrubSecrets(text, cfg, tick, () => {
        if (bound === undefined) return false;
        const whole = bound + second + text.length;
        if (whole > SCAN_CAP || remainingMs < SCAN_BASE_MS + whole / SCAN_CHARS_PER_MS) return false;
        if (deadline - scanClock() < (text.length + bound - first) / SCAN_CHARS_PER_MS) return false;
        second += text.length;
        return true;
      }),
    tick,
  };
}

// The characters of every string under `value` that `walk` can hand its
// callback, the bound a walked value's budget is told. It descends as `walk`
// does, to the same depth, walk's own MAX_DEPTH, and through plain objects
// and arrays alone, and counts a media string too, which `walk` scans only
// where it decodes to a secret, so the count is never under what the walk
// charges.
function charsUnder(value: unknown, depth = 0): number {
  if (typeof value === "string") return value.length;
  if (value === null || typeof value !== "object" || ArrayBuffer.isView(value) || value instanceof ArrayBuffer || depth >= MAX_DEPTH) return 0;
  const proto = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return 0;
  let chars = 0;
  for (const v of Object.values(value)) chars += charsUnder(v, depth + 1);
  return chars;
}

// A word as the store list names it: its basename, a trailing .exe or .cmd
// removed, in lower case.
function commandNameOf(word: string): string {
  return word.replace(/^.*[\\/]/, "").replace(/\.(?:exe|cmd)$/i, "").toLowerCase();
}

// The characters a Bash line is cut into words at: whitespace, quotes, the
// operators, `=`, and the characters of an expansion, a glob, a drive or a
// backslash path, so an assignment's value, an option's value and a name
// inside `${C:-curl}`, `{curl,}`, `/usr/bin/curl*` or `C:\bin\curl.exe`
// are words of their own.
const LOOSE_WORD_CUT = /[\s"'`;&|(){}<>=,:*?[\]\\!#@$]+/;

// A word that is a memq.js or memq-shim.js path, bare or under any
// directory: the CLI itself, and the shim the doctor installs that runs it.
const MEMQ_JS = /(^|[\\/])memq(?:-shim)?\.js$/i;

// Whether a word is memq: a memq.js or memq-shim.js path, or a file name
// that is memq or memq.ps1, the PowerShell wrapper the doctor installs, once
// the name's .exe or .cmd is removed.
export function isMemqWord(word: string): boolean {
  if (MEMQ_JS.test(word)) return true;
  const name = commandNameOf(word);
  return name === "memq" || name === "memq.ps1";
}

// Whether a shell command names memq: any word in it, cut as storesBash cuts
// it, is memq or memq.ps1, or a memq.js or memq-shim.js path. A memq command
// is always a store line.
export function storesMemq(command: string): boolean {
  return command.split(LOOSE_WORD_CUT).some((token) => token !== "" && isMemqWord(token));
}

// Whether a shell command is a store line, a Bash and a PowerShell line read
// alike: any word in it, read by its file name, is memq or memq.ps1, or a
// memq.js or memq-shim.js path, or both words of a STORE_WRITERS pair stand
// somewhere in it. The words anywhere decide, whatever position, quotes or
// operators surround them, since a reading of the shell's grammar errs
// silently, restoring a real value into a line it misread, while this errs
// toward a placeholder in a line that merely names a pair. One pass over
// the line's words, so the time is linear in its length.
export function storesBash(command: string): boolean {
  const names = new Set<string>();
  for (const token of command.split(LOOSE_WORD_CUT)) {
    if (token === "") continue;
    if (isMemqWord(token)) return true;
    names.add(commandNameOf(token));
  }
  return STORE_WRITERS.some(([program, verb]) => names.has(program) && names.has(verb));
}

// The command of a Bash or PowerShell call, or null for any other call.
function shellCommandOf(e: ToolCallInput): string | null {
  const command = (e as { command?: unknown }).command;
  return (e.tool === "Bash" || e.tool === "PowerShell") && typeof command === "string" ? command : null;
}

// Whether this call is a shell store line, read once per call: the refusal
// and the restore both ask, for the same event object.
const storingMemo = new WeakMap<object, boolean>();
function storingShell(e: ToolCallInput): boolean {
  const known = storingMemo.get(e);
  if (known !== undefined) return known;
  const command = shellCommandOf(e);
  const stores = command !== null && storesBash(command);
  storingMemo.set(e, stores);
  return stores;
}

// A string a refusal's scan changed: the argument or body file that holds
// it, the text as scanned and the scan's output.
type Changed = { holder: Place["holder"]; text: string; out: string };

// The strings of a tool's arguments that carry a raw secret, a value the
// vault knows or one the detector would hide, in the order the scan met
// them, and whether the walk met a part it cannot read. The arguments are
// scanned as the result would be and the rewrite goes nowhere but the
// answer; the envelope's own fields are left out of the scan. A placeholder
// is not a raw secret: the scan leaves it as it stands, so the test is
// whether the scan changed a string. The tags the scan collects are not the
// test, since the detector records a placeholder it meets in a credential
// context even where it rewrites nothing. Each top-level entry is walked on
// its own, at the depth and under the key a walk of the whole input gives
// it, so each changed string is known by its top-level key and the input
// reads as incomplete exactly where the whole walk would read it so. The
// key itself is never scanned. Each string is charged to `budget` before
// its scan and scrubbed through it, so the clock bounds the refusal's scan
// as it bounds every other. The top-level argument `unscanned` names, where
// it names one, is left out of the walk whole, and every other argument is
// scanned as above; toolCallRefusal says which argument a caller may name.
function scanArguments(e: object, budget: Budget, unscanned: string | null): { changed: Changed[]; incomplete: boolean } {
  const args: Record<string, unknown> = { ...(e as Record<string, unknown>) };
  delete args.tool;
  delete args.tool_use_id;
  delete args.agentId;
  if (unscanned !== null) delete args[unscanned];
  const changed: Changed[] = [];
  const st: WalkState = { incomplete: false, tick: budget.tick };
  for (const [key, value] of Object.entries(args)) {
    walk(value, (s) => {
      budget.charge(s);
      const out = budget.scrub(s);
      if (out !== s) changed.push({ holder: { argument: key }, text: s, out });
      return out;
    }, st, 1, key);
  }
  return { changed, incomplete: st.incomplete };
}

// The match refusal for the strings a scan changed, naming each hidden
// span's place. The places are read once the scan has ended, under the same
// budget: its clock is read before each string, and each string takes one
// lay-over and one pass from its start to its last span, both linear in its
// length. A line ends at a line feed and a column counts code points, so the
// second half of a surrogate pair adds nothing. Reading a place scans
// nothing and records nothing in the vault. Where a scan's output cannot be
// laid over its text, or the deadline passes while the places are read, the
// answer is the places-unknown sentence, so the call is refused either way.
function matchRefusalOf(surface: string, changed: readonly Changed[], budget: Budget): string {
  const places: Place[] = [];
  try {
    for (const { holder, text, out } of changed) {
      budget.tick();
      const hides = hideClasses(text, out);
      if (hides === null) return unplacedMatchRefusal(surface);
      let i = 0;
      let line = 1;
      let column = 1;
      for (const hide of hides) {
        for (; i < hide.at; i++) {
          const c = text.charCodeAt(i);
          if (c === 10) {
            line++;
            column = 1;
          } else if (c < 0xdc00 || c > 0xdfff || i === 0 || (text.charCodeAt(i - 1) & 0xfc00) !== 0xd800) {
            column++;
          }
        }
        places.push({ holder, line, column, class: hide.class });
      }
    }
  } catch (err) {
    if (err instanceof ScanBudgetError) return unplacedMatchRefusal(surface);
    throw err;
  }
  return matchRefusal(surface, places);
}

// Counts the values hidden, not the placeholders that stand for quoted text.
function countHidden(tags: Set<string>): number {
  return [...tags].filter((t) => !t.startsWith("[REDACTED-LITERAL-")).length;
}

// ------------------------------------------------------------ tool.call

// The refusal where this call is a store surface, a shell store line or a
// tool in REFUSED_TOOLS, that may not go on; null where it may, a use line
// whatever it carries included. index.ts runs it first, before any guard
// answers, and a non-null answer is the call's deny, save on an owner's
// agentic_say, which index.ts scans a second time with the ids of the records
// addressed to the session's persona blanked where they stand alone in its
// text: a null second answer lets the call go on as written, a match sentence
// is the deny, and any other answer keeps the first. The sentence is the
// one for the call's cause. An input too large to scan inside `remainingMs`
// takes the not-scanned sentence, even where an earlier string of it had
// changed: unscanned, it may carry a secret. An input the scan changed a
// string of takes the match sentence, whether or not the walk also met a
// part it cannot read. An input in which nothing changed and the walk met
// such a part takes the unread-part sentence. Before any of the three, a
// file writer whose input holds a placeholder the vault cannot restore is
// refused with the sentence cannotRestoreRefusal builds, so the tag never
// lands in a file. `unscanned` names one top-level argument the scan leaves
// out, and null, the default, leaves none out. index.ts names one at its
// first call alone: the `id` of an owner's agentic_resolve, where
// addressedRecordOf in tool-call.ts finds a record addressed to the
// session's persona under that id as given or as the vault reads it. Such
// an id is a key the store already holds, and the handler only compares it
// with the ids of those records. Every other argument, the note among them,
// is scanned as in any other call.
export function toolCallRefusal(e: ToolCallInput, remainingMs: number, unscanned: string | null = null): string | null {
  if (FILE_WRITERS.has(e.tool)) {
    const unknown = unknownPlaceholders(e);
    if (unknown.size > 0) return cannotRestoreRefusal(e.tool, unknown.size);
  }
  const stores = storingShell(e);
  if (!stores && !REFUSED_TOOLS.has(e.tool)) return null;
  const surface = stores ? (storesMemq((e as { command: string }).command) ? MEMQ_SURFACE : storeSurfaceOf(e.tool)) : e.tool;
  const budget = scanBudget(remainingMs);
  let scan: { changed: Changed[]; incomplete: boolean };
  try {
    scan = scanArguments(e, budget, unscanned);
  } catch (err) {
    if (err instanceof ScanBudgetError) return notScannedRefusal(surface);
    throw err;
  }
  if (scan.changed.length > 0) return matchRefusalOf(surface, scan.changed, budget);
  return scan.incomplete ? unreadPartRefusal(surface) : null;
}

// The command of a Bash or PowerShell call that names memq, or null for any
// other call.
function memqShellCommandOf(e: ToolCallInput): string | null {
  const command = shellCommandOf(e);
  return command !== null && storesMemq(command) ? command : null;
}

// A command's words as its shell hands them to the program, by bash's quoting
// or, for `powerShell`, by PowerShell's. In both, a word is cut at whitespace
// and at `;`, `|`, `&`, `(` and `)` outside quotes, single and double quotes
// group a word and are removed, and a `#` opening a word outside quotes starts
// a comment to the end of its line. Under bash `<` and `>` cut a word too, a
// backslash takes the next character literally outside single quotes (inside
// double quotes only before `$`, a backtick, `"` or `\`), and a backslash
// before a newline is a line continuation and is removed. Under PowerShell a
// backslash is literal, a backtick takes the next character literally outside
// single quotes, a quote doubled inside its own quotes stands for one, a word
// that opens with a quote ends at its closing quote, and a `<#` opening a word
// outside quotes starts a block comment that runs to `#>`. Two PowerShell
// readings differ from the shell's, each in the direction of a read too many
// or a refused call: a backtick before a newline cuts the word, which is
// PowerShell's reading only where a space precedes it, and a backtick escape
// letter such as `n is read as the letter. No expansion is performed, so a
// quoted `"$(cat f)"` is one word as written and an unquoted one splits at its
// parentheses. Each word carries the index of the command character it starts
// at, a quote or escape that opens it included. A command ending inside an
// open quote or block comment throws.
function commandWords(command: string, powerShell: boolean): { text: string; at: number }[] {
  const words: { text: string; at: number }[] = [];
  let word = "";
  let started = false;
  let at = 0;
  let opensQuoted = false;
  let quote = "";
  const cut = () => {
    if (started) words.push({ text: word, at });
    word = "";
    started = opensQuoted = false;
  };
  const start = (i: number) => {
    if (!started) at = i;
    started = true;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    const next = command[i + 1];
    if (quote !== "") {
      if (c === quote) {
        if (powerShell && next === quote) word += command[++i];
        else {
          quote = "";
          if (powerShell && opensQuoted) cut();
        }
      } else if (quote === '"' && powerShell && c === "`" && next !== undefined) word += command[++i];
      else if (quote === '"' && !powerShell && c === "\\" && next === "\n") i++;
      else if (quote === '"' && !powerShell && c === "\\" && next !== undefined && '$`"\\'.includes(next)) word += command[++i];
      else word += c;
    } else if (!powerShell && c === "\\" && next === "\n") {
      i++;
    } else if (!powerShell && c === "\\" && next !== undefined) {
      start(i);
      word += command[++i];
    } else if (powerShell && c === "`" && (next === "\n" || command.startsWith("\r\n", i + 1))) {
      i += next === "\n" ? 1 : 2;
      cut();
    } else if (powerShell && c === "`" && next !== undefined) {
      start(i);
      word += command[++i];
    } else if (c === "'" || c === '"') {
      if (!started) opensQuoted = true;
      quote = c;
      start(i);
    } else if (powerShell && c === "<" && next === "#" && !started) {
      const end = command.indexOf("#>", i + 2);
      if (end < 0) throw new Error("redactor: the command ends inside a block comment");
      cut();
      i = end + 1;
    } else if (c === "#" && !started) {
      while (i + 1 < command.length && command[i + 1] !== "\n") i++;
    } else if (/\s/.test(c) || ";|&()".includes(c) || (!powerShell && "<>".includes(c))) {
      cut();
    } else {
      start(i);
      word += c;
    }
  }
  if (quote !== "") throw new Error("redactor: the command ends inside an open quote");
  cut();
  return words;
}

// The command with each span's characters replaced by spaces, every index
// kept, so a word found in the copy stands at the same index in the command.
function blankedSpans(command: string, spans: readonly { from: number; to: number }[]): string {
  if (spans.length === 0) return command;
  const chars = command.split("");
  for (const span of spans) for (let i = span.from; i < span.to; i++) chars[i] = " ";
  return chars.join("");
}

// The refusal for a `--body-file` word the guard cannot turn into a path
// before the shell runs, `word` already scrubbed and cut.
function unresolvedRefusal(word: string): string {
  return `redactor: this command's --body-file names (${word}), a path the guard cannot resolve before the shell runs, such as one built from a variable, %NAME% or a backtick, a ~user path or the null device, so the call was refused before it ran. Name the file by a plain literal path.`;
}

// The refusal for a `--body-file` word whose file could not be read at
// `paths`, the word and each path already scrubbed and cut.
function unreadRefusal(word: string, paths: readonly string[]): string {
  return `redactor: could not read the file this command's --body-file names (${word}) at ${paths.join(" or ")}, so the call was refused before it ran. Check the path, and name a file that exists before the command runs.`;
}

// The refusal for a `--body-file` word whose file the engine reports present
// at `path` and the read refused, the word and the path already scrubbed and
// cut.
function presentUnreadRefusal(word: string, path: string): string {
  return `redactor: could not read the file this command's --body-file names (${word}) at ${path}, where the file exists, so the call was refused before it ran. Name a file this session can read.`;
}

// The refusal for a `--body-file` word where the call's working directory is
// unknown, so no path can be placed where the shell will read it.
function unknownCwdRefusal(): string {
  return `redactor: this call's working directory is unknown, so the file its --body-file names cannot be placed and the call was refused before it ran. Retry the call once the session reports a working directory.`;
}

// The directories of every cd, pushd, chdir, Set-Location or sl switch ahead
// of `at`, each as `effectiveDirs` places it when that switch is the last one
// it sees, so a switch bash keeps stays a candidate beside a later one that
// does not hold when memq runs, as in `cd D:/a && (cd D:/b) && memq ...`.
// The verbs are found in the masked copy by the pattern `effectiveDirs` reads
// them with, and each call is cut at the next switch, or at `at` for the
// last. With no switch ahead of `at` the answer is `effectiveDirs`'s own.
async function switchDirs(line: string, masked: string, at: number, cwd: string, host: LexHost): Promise<string[]> {
  const re = /(?:^|[\s;&|(])(?:cd|pushd|chdir|Set-Location|sl)(?=\s)/gi;
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked)) !== null && m.index < at) starts.push(m.index);
  if (starts.length === 0) return effectiveDirs(line, masked, at, cwd, host);
  const dirs: string[] = [];
  for (let k = 0; k < starts.length; k++) {
    dirs.push(...(await effectiveDirs(line, masked, k + 1 < starts.length ? starts[k + 1] : at, cwd, host)));
  }
  return [...new Set(dirs)];
}

// The lex host with `path.resolve(base, p)` reading `p` as `resolveTarget`
// reads a path, so `effectiveDirs` places a `cd /d/x` target, and a `cd ~/x`
// whose `~` is unquoted, where the shell does. A target `resolveTarget`
// cannot read resolves as the host resolves it. `resolveTarget` is handed
// the host itself, so the call does not come back here, and every other
// member is the host's own.
function cdTargetHost(host: LexHost): LexHost {
  const path = host.path;
  return {
    path: {
      sep: path.sep,
      resolve: (...parts: string[]) => (parts.length === 2 ? resolveTarget(parts[1], parts[0], host) : null) ?? path.resolve(...parts),
      relative: (from: string, to: string) => path.relative(from, to),
      dirname: (p: string) => path.dirname(p),
      join: (...parts: string[]) => path.join(...parts),
      isAbsolute: (p: string) => path.isAbsolute(p),
    },
    home: host.home,
    isDirectory: (p: string) => host.isDirectory(p),
    exists: (p: string) => host.exists(p),
  };
}

// The refusal where a file a Bash or PowerShell memq command's `--body-file`
// names holds a raw secret or cannot be scanned, null where the files hold
// none or the call is not a memq command naming one. The file is the one
// place a memq body the model composed from a placeholder holds the real
// value, since Write restores it. A line whose text holds `--body-file` is split by its shell's quoting.
// On a Bash call the command's CRLF pairs are read as LF once, as the commit
// gate reads them, and the heredoc bodies the lexer's `dataBodies` reads as
// data are then blanked, so an apostrophe or a lone quote in such a body opens
// nothing; a PowerShell call has no heredoc and is split as written, its CRLF
// pairs included. The word after a
// `--body-file` word takes one of three readings. A word that is exactly `-`
// is standard input, read by no file read and refused by no sentence, only
// in a call where `dataBodies` returns a body and the first word is not a
// memq word, the lone `cat`, `tee` or `gh` heredoc call; memq reads no
// standard input and opens `-` as a file of that name, so in every other
// call `-` is resolved and read like any other word. A word carrying `$`,
// `%` or a backtick, and a word `resolveTarget` cannot resolve, such as a
// `~user` path or the null device, is refused with a sentence naming it as a
// path the guard cannot resolve before the shell runs, before any of its
// candidates is read. Every other word is resolved by `resolveTarget`
// against each candidate directory: each one the lexer's `effectiveDirs`
// yields with each `cd` in turn read as the last one ahead of the nearest
// memq word ahead of the `--body-file` word, or ahead of the `--body-file`
// word itself where none stands ahead, and the call's working directory
// `fs.cwd` beside them. A `cd` the lexer reads ahead of memq may not hold
// when memq runs, in a subshell, after a `popd` or in a pipeline, and leaves
// the shell at an earlier `cd` or the working directory, so each of those is
// a candidate.
// `effectiveDirs` is handed a lex host whose `path.resolve` reads a `cd`
// target as `resolveTarget` does, so a Git Bash `cd /d/x`, or a `cd ~/x`
// whose `~` is unquoted, is placed where the shell places it.
// bash expands an unquoted `~` and leaves a quoted one literal, and the split
// has dropped the quotes, so a word opening with `~` is read at both
// spellings. An absolute word resolves to one path at every candidate. On a
// Windows host the path is read with forward slashes and an upper-case drive
// letter, the same file in the spelling the sentences quote. Every
// candidate path is read, and every one the read returns is scanned. Where
// a read rejects or throws, the lex host's `exists` is asked, and a path it
// answers true for is refused with the present-file sentence naming that
// path, since a file that exists and cannot be read may be the one memq
// reads. A path it answers false for is passed over: it holds no file, or it
// is a network location, which the engine neither reads nor tests and memq
// refuses to open where its root is `\\`. The
// lex host is `fs.lexHost` and the working directory `fs.cwd`, each called
// once per call and only where a path is resolved; an empty working
// directory refuses the call with a sentence naming it as unknown, so a path
// is never resolved against this process's own directory. The candidate directories are found once per distinct memq
// word. Every file is read first, then each file's text is charged to one
// scan budget for the call and scanned as a command's own text is. Files
// whose text passes SCAN_CAP in total take the not-scanned sentence before
// the next read. A text one `--body-file` word reads at a second candidate,
// identical to a text that word already read, counts as a read and is neither
// charged nor scanned again. The first file
// whose scan changed its text takes the match sentence, with that file's
// spans and their count, the file named by its order among the line's
// `--body-file` words and never by its path, and no later file is scanned.
// A split that ends inside an open quote or block comment, and a word whose
// read holds no file at every candidate, are each refused with a sentence
// naming the cause, since the call has not run and a file the read cannot
// return may still be one memq reads. The unread-file sentence quotes the
// word as the split yielded it and each resolved path tried, the
// present-file sentence the word and the one path, and the unresolved
// sentence the word, each scrubbed (the split can join a secret the command
// scan saw in pieces) and cut to 200 code points. A `--body-file` inside a
// wrapper's quoted string, `bash -c "memq put n d --body-file f"`, is part
// of one word and is never
// reached. A budget error on a file's scan is the not-scanned sentence; any
// other error from the split, the lex host, the working directory or a
// scan, a budget error on a path's scrub among them, escapes, and the
// caller refuses the call before it runs.
export async function bodyFileRefusal(
  e: ToolCallInput,
  fs: { read: (path: string) => Promise<unknown>; cwd: () => Promise<string>; lexHost: () => Promise<LexHost> },
  remainingMs: number,
): Promise<string | null> {
  const named = memqShellCommandOf(e);
  if (named === null || !named.includes("--body-file")) return null;
  const powerShell = e.tool === "PowerShell";
  const command = powerShell ? named : named.replace(/\r\n/g, () => "\n");
  const bodies = powerShell ? [] : dataBodies(command);
  const line = blankedSpans(command, bodies);
  let words: { text: string; at: number }[];
  try {
    words = commandWords(line, powerShell);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    const open = message.includes("block comment") ? "an open block comment" : message.includes("open quote") ? "an open quote" : null;
    if (open === null) throw err;
    return `redactor: this command ends inside ${open}, so the call was refused before it ran. Close it, or write the body to a file with the Write tool and name it with --body-file.`;
  }
  const quoted = (s: string) => headPoints(scanBudget(remainingMs, s.length).scrub(s), 200);
  let lex: { host: LexHost; cdHost: LexHost; cwd: string } | null = null;
  let masked: string | null = null;
  const dirsAt = new Map<number, string[]>();
  const texts: { text: string; file: number }[] = [];
  let files = 0;
  let total = 0;
  let memqAt = -1;
  for (let i = 0; i + 1 < words.length; i++) {
    if (isMemqWord(words[i].text)) memqAt = words[i].at;
    if (words[i].text !== "--body-file") continue;
    const word = words[i + 1].text;
    if (word === "-" && bodies.length > 0 && !isMemqWord(words[0].text)) continue;
    if (/[$%`]/.test(word)) return unresolvedRefusal(quoted(word));
    if (lex === null) {
      const lexHost = await fs.lexHost();
      const lexCwd = await fs.cwd();
      if (lexCwd === "") return unknownCwdRefusal();
      lex = { host: lexHost, cdHost: cdTargetHost(lexHost), cwd: lexCwd };
    }
    const { host, cdHost, cwd } = lex;
    masked ??= maskQuoted(line);
    const at = memqAt >= 0 ? memqAt : words[i].at;
    let dirs = dirsAt.get(at);
    if (dirs === undefined) {
      dirs = [...new Set([...(await switchDirs(line, masked, at, cwd, cdHost)), cwd])];
      dirsAt.set(at, dirs);
    }
    const targets: string[] = [];
    for (const dir of dirs) {
      const target = resolveTarget(word, dir, host);
      if (target === null) return unresolvedRefusal(quoted(word));
      targets.push(target);
      // bash expands an unquoted `~` and leaves a quoted one literal, and the
      // split has dropped the quotes, so both spellings are candidates.
      if (word.startsWith("~")) targets.push(host.path.resolve(dir, word));
    }
    const tried: string[] = [];
    const seen = new Set<string>();
    let reads = 0;
    files++;
    for (const target of targets) {
      const path = host.path.sep === "\\" ? target.replace(/\\/g, "/").replace(/^[a-z]:/, (drive) => drive.toUpperCase()) : target;
      if (tried.includes(path)) continue;
      tried.push(path);
      let text: string;
      try {
        text = String(await fs.read(path));
      } catch {
        // A file that exists and cannot be read may be the one memq reads,
        // so it refuses the call; a candidate that holds no file is passed
        // over and the others are still read.
        if (await host.exists(path)) return presentUnreadRefusal(quoted(word), quoted(path));
        continue;
      }
      reads++;
      // A text this word already read at another candidate is the same body
      // and is charged and scanned once.
      if (seen.has(text)) continue;
      seen.add(text);
      // The charge would refuse these files anyway, so stop reading once they
      // pass SCAN_CAP: a command naming one large file hundreds of times then
      // holds no more than the cap and one read, and the refusal reads no clock.
      total += text.length;
      if (total > SCAN_CAP) return notScannedRefusal(MEMQ_SURFACE);
      texts.push({ text, file: files });
    }
    if (reads === 0) return unreadRefusal(quoted(word), tried.map(quoted));
  }
  // Every file is read before the one budget is made, so its deadline is
  // read from the clock on this side of every wait the engine does not
  // charge, and the files share one bound on characters and time rather
  // than each taking the hook's whole remaining time.
  const budget = scanBudget(remainingMs);
  try {
    for (const { text } of texts) budget.charge(text);
    for (const { text, file } of texts) {
      const out = budget.scrub(text);
      if (out !== text) return matchRefusalOf(MEMQ_SURFACE, [{ holder: { bodyFile: file }, text, out }], budget);
    }
  } catch (err) {
    if (err instanceof ScanBudgetError) return notScannedRefusal(MEMQ_SURFACE);
    throw err;
  }
  return null;
}

// Whether a call restores. The order is the rule. A tool on REFUSED_TOOLS and
// a shell store line restore nothing, since a restore after the refusal would
// carry the real value into the store the refusal protects. Then a kept tool
// restores nothing. Then every other MCP tool restores, one on another
// machine included. An engine tool restores only where the fixed nine name
// it.
function restoresInto(e: ToolCallInput): boolean {
  if (!cfg.restore || REFUSED_TOOLS.has(e.tool) || storingShell(e)) return false;
  if (isKept(e.tool)) return false;
  return serverOf(e.tool) !== null || cfg.restoreTools.has(e.tool);
}

// The five reasons a live placeholder went down as written, each the tail
// of the notice unrestoredNotice builds.
export const NOT_RESTORE_TOOL_REASON = "it is not a restore tool; use Bash, PowerShell, Write or Edit";
export const STORE_LINE_REASON = "a shell line that writes a store keeps its placeholders";
export const REFUSED_TOOL_REASON = "a refused tool never receives a real value";
export const SERVED_TOOL_REASON = "the plugin serves this tool itself and restores nothing into it";
export const KEPT_TOOL_REASON = "a built-in kept server serves it, or the host's redactorKeepTools setting names it";
// The sixth reason, for a placeholder the vault cannot restore on any tool
// but the file writers.
export const UNKNOWN_PLACEHOLDER_REASON = "the redactor cannot restore this placeholder; read the value's source again in this session";

// The depth the live-placeholder search reads to, the detector walk's own
// bound, so a cyclic or very deep input ends the search rather than the stack.
const LIVE_SEARCH_DEPTH = 64;

// Whether any string under `v`, to LIVE_SEARCH_DEPTH, holds a SECRET token
// the vault restores. It reads in place and copies nothing. A placeholder
// cannot sit in base64, whose alphabet holds no `[` or `]`, so no string is
// decoded. The envelope's own fields, the tool name, the call id and the
// loop id, are left out at the top level.
function holdsLivePlaceholder(v: unknown, depth = 0): boolean {
  if (typeof v === "string") {
    if (!v.includes("[REDACTED-SECRET-")) return false;
    for (const t of v.match(/\[REDACTED-SECRET-[0-9a-f]{8}\]/g) ?? []) if (restore(t) !== t) return true;
    return false;
  }
  if (v === null || typeof v !== "object" || depth >= LIVE_SEARCH_DEPTH) return false;
  for (const [k, x] of Object.entries(v)) {
    if (depth === 0 && (k === "tool" || k === "tool_use_id" || k === "agentId")) continue;
    if (holdsLivePlaceholder(x, depth + 1)) return true;
  }
  return false;
}

// A placeholder tag of any kind, the shape the detector's own TAG reads.
const ANY_TAG = /\[REDACTED-(?:SECRET|EMAIL|LITERAL)-[0-9a-f]{8}\]/g;

// The distinct unknown placeholders under `v`, to LIVE_SEARCH_DEPTH: each
// SECRET, EMAIL or LITERAL tag restore() leaves as written, because the vault
// never minted it or the instance that minted it is gone. The mirror of
// holdsLivePlaceholder: it reads in place, decodes nothing, and leaves the
// envelope's own fields out at the top level. A LITERAL tag counts, since
// one the vault cannot restore lands as its own marker just the same.
function unknownPlaceholders(v: unknown, found = new Set<string>(), depth = 0): Set<string> {
  if (typeof v === "string") {
    if (!v.includes("[REDACTED-")) return found;
    for (const t of v.match(ANY_TAG) ?? []) if (restore(t) === t) found.add(t);
    return found;
  }
  if (v === null || typeof v !== "object" || depth >= LIVE_SEARCH_DEPTH) return found;
  for (const [k, x] of Object.entries(v)) {
    if (depth === 0 && (k === "tool" || k === "tool_use_id" || k === "agentId")) continue;
    unknownPlaceholders(x, found, depth + 1);
  }
  return found;
}

// The refusal a file writer gets where its input holds `count` distinct
// unknown placeholders. It quotes no tag, since a refusal is scrubbed on its
// way back and a tag in it would be rewritten, and it names no cause, since
// a tag from a gone instance and one typed by hand read alike.
function cannotRestoreRefusal(tool: string, count: number): string {
  return `redactor: ${tool} would write ${count} placeholder(s) the redactor cannot restore into a file. Read each value's source again in this session and write from the fresh placeholder.`;
}

// The notice index.ts posts under the tool row where a call went down with a
// placeholder as written, or null where it carried none that did. `nextRan`
// says whether the handler's next(e) ran with this call: a call the module
// served itself never reached toolCallDown, so nothing was restored into it
// whatever restoresInto reads. A live placeholder is a SECRET token the
// vault restores, one restore() turns into another string; a LITERAL token
// is not one. A call that restores earns no notice for its live ones. For
// any other call holding one, the reason is the first rule that kept the
// value out: a shell store line, then the refused list, then a call the
// module served, then a kept tool, then an engine tool outside the fixed
// nine. A call holding no live placeholder and an unknown one, on any tool
// but the file writers, which are refused before they run, names
// UNKNOWN_PLACEHOLDER_REASON, whether or not it
// restores; a call holding both kinds keeps the live one's answer. The text
// names the tool and the reason, never a value. It never throws: an input
// the search cannot read earns no notice.
export function unrestoredNotice(e: ToolCallInput, nextRan: boolean): string | null {
  try {
    let reason: string;
    if (holdsLivePlaceholder(e)) {
      if (nextRan && restoresInto(e)) return null;
      reason = storingShell(e) ? STORE_LINE_REASON : REFUSED_TOOLS.has(e.tool) ? REFUSED_TOOL_REASON : !nextRan ? SERVED_TOOL_REASON : isKept(e.tool) ? KEPT_TOOL_REASON : NOT_RESTORE_TOOL_REASON;
    } else if (!FILE_WRITERS.has(e.tool) && unknownPlaceholders(e).size > 0) {
      reason = UNKNOWN_PLACEHOLDER_REASON;
    } else {
      return null;
    }
    return `redactor: ${e.tool} received the placeholder as written: ${reason}`;
  } catch {
    return null;
  }
}

// What the handler's `next` receives: for a tool restoresInto admits, the
// input with its placeholders restored; for a store line and any other call,
// the input as written, placeholders included. Every placeholder kind the
// mod's restore covers is restored, a LITERAL one giving back the placeholder
// text it stands for. `handed` holds the values toolCallBack hides in this
// call's answer, each as written and in its two escaped forms, even bare and
// short, where no detector would fire, save under four characters, where one
// as written stands wholly inside a placeholder the answer carries, where one
// begins or ends inside a live placeholder's text, and where standsAllowed
// spares one as written, which it never does for a seeded value. They are the
// real values this call was given, the SECRET restores alone, and, where one
// of those holds an escaped copy toolCallBack hid earlier, the plain value
// that copy reads back as, since a tool that decodes its input answers with
// the plain value. A plain value that is itself such a copy brings its own
// plain value in the same way, so the set ends at values that hold no known
// copy.
export type ToolCallDown = { input: ToolCallInput; handed: Set<string> };
export function toolCallDown(e: ToolCallInput): ToolCallDown {
  const handed = new Set<string>();
  if (!restoresInto(e)) return { input: e, handed };
  const restoreTracked = (s: string): string => {
    const out = restore(s);
    if (out === s) return s;
    for (const t of s.match(/\[REDACTED-SECRET-[0-9a-f]{8}\]/g) ?? []) {
      const v = restore(t);
      if (v !== t) handed.add(v);
    }
    return out;
  };
  const input = walk({ ...e }, restoreTracked) as ToolCallInput;
  // The loop reads the values it adds, since a Set is walked in the order its
  // values join it.
  for (const v of handed) {
    for (const [copy, values] of copiesHidden) if (v.includes(copy)) for (const value of values) handed.add(value);
  }
  return { input, handed };
}

// Each escaped copy toolCallBack hid this session, with every handed value it
// reads back as. A `+` in a percent-encoded copy is a plus or a space, so the
// copy alone does not say which value it came from.
const copiesHidden = new Map<string, Set<string>>();

// The characters both escaped forms leave as they are: the ASCII letters, the
// digits, `-`, `.` and `_`. `~` is not one, since a web-form encoder, such as
// URLSearchParams, writes it as `%7E`.
const UNESCAPED = /^[A-Za-z0-9._-]$/;
const literalSource = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
// A number as `width` hex digits, each letter in either case.
const hexSource = (n: number, width: number): string => n.toString(16).padStart(width, "0").replace(/[a-f]/g, (d) => `[${d}${d.toUpperCase()}]`);

// The spellings of one character outside UNESCAPED in the text of a JSON
// string: its `\u` escape, one for each of its UTF-16 units, `\/` for a slash,
// and the character itself, or for a quote, a backslash and a control
// character, which a JSON string never holds bare, its short escape.
function jsonSpellings(c: string): string[] {
  const units = c.split("").map((unit) => `\\\\u${hexSource(unit.charCodeAt(0), 4)}`).join("");
  const written = c < " " || c === '"' || c === "\\" ? JSON.stringify(c).slice(1, -1) : c;
  return [units, ...(c === "/" ? ["\\\\\\/"] : []), literalSource(written)];
}

// The spellings of one character outside UNESCAPED in percent-encoded text:
// the percent form of its UTF-8 bytes, `+` for a space, and the character
// itself. Half of a surrogate pair has no UTF-8 bytes and stands as itself.
const utf8 = new TextEncoder();
function percentSpellings(c: string): string[] {
  const bytes = /^[\uD800-\uDFFF]$/.test(c) ? [] : [[...utf8.encode(c)].map((b) => `%${hexSource(b, 2)}`).join("")];
  return [...bytes, ...(c === " " ? ["\\+"] : []), literalSource(c)];
}

// The patterns that read one form of a value, `spellings` giving the form's
// spellings of a character: the first finds where a copy starts, and each
// later one goes on where the one before it ended. There is more than one
// only for a long value, since the engine refuses a pattern of a very long
// one. No spelling of a character opens another spelling of it but `%`, which
// opens `%25`, and which of the two stands is settled by the first character
// after it that is no `%`, `2` or `5`. So a pattern ends only after such a
// character, and tries `%25` first.
const PATTERN_CHARS = 1_000;
function formPatterns(value: string, spellings: (c: string) => string[]): RegExp[] {
  const sources: string[] = [];
  let source = "";
  let chars = 0;
  for (const c of value) {
    source += UNESCAPED.test(c) ? literalSource(c) : `(?:${spellings(c).join("|")})`;
    if (++chars < PATTERN_CHARS || c === "%" || c === "2" || c === "5") continue;
    sources.push(source);
    source = "";
    chars = 0;
  }
  if (source !== "") sources.push(source);
  return sources.map((s, i) => new RegExp(s, i === 0 ? "g" : "y"));
}

// The search for the escaped copies of the handed values: a function that
// gives, for a text, where each copy of a value in its JSON string form or its
// percent-encoded form stands, and records in copiesHidden what the copy reads
// back as. A value under four characters is not searched for, as rehideHanded
// searches for none, and neither is one of UNESCAPED characters alone, which
// neither form changes. A form is searched for only in a text that holds the
// character its escapes open with and is no shorter than the value, since no
// spelling is shorter than its character, and its patterns are built at the
// first such text. A match that is the value as written is no escaped copy:
// rehideHanded finds, leaves or spares it. The clock is read before a form's
// pass over a text, once its patterns are built, at each match, before each
// later pattern of a long value and at the end of the pass, so a deadline
// passed in the search withholds the whole answer, a copy found or not. One
// pattern's run over the text is not broken into: a deadline passed in it is
// read when it returns. A form not searched for in a text reads no clock
// there.
function escapedCopySearch(handed: Set<string>, tick: () => void): (text: string) => Stretch[] {
  const forms: { value: string; opens: RegExp; spellings: (c: string) => string[]; patterns?: RegExp[] }[] = [];
  for (const value of handed) {
    if (value.length < 4 || [...value].every((c) => UNESCAPED.test(c))) continue;
    forms.push({ value, opens: /\\/, spellings: jsonSpellings });
    forms.push({ value, opens: value.includes(" ") ? /[%+]/ : /%/, spellings: percentSpellings });
  }
  return (text) => {
    const found: Stretch[] = [];
    for (const form of forms) {
      const { value } = form;
      if (text.length < value.length || !form.opens.test(text)) continue;
      const [first, ...rest] = (form.patterns ??= formPatterns(value, form.spellings));
      tick();
      first.lastIndex = 0;
      for (let m = first.exec(text); m !== null; m = first.exec(text)) {
        tick();
        let end = first.lastIndex;
        const whole = rest.every((next) => {
          tick();
          next.lastIndex = end;
          const goesOn = next.test(text);
          end = next.lastIndex;
          return goesOn;
        });
        const copy = text.slice(m.index, end);
        if (!whole || copy === value) {
          first.lastIndex = m.index + 1;
          continue;
        }
        first.lastIndex = end;
        found.push({ at: m.index, end });
        copiesHidden.set(copy, (copiesHidden.get(copy) ?? new Set<string>()).add(value));
      }
      tick();
    }
    return found;
  };
}

// The search for the handed values as written: a function that gives, for a
// text, where each stands. The text is the one the scan is handed, so a value
// the detector hides a piece of is still found, and a placeholder the scan
// writes is never read. A value that holds a live placeholder's text is
// searched for as written, as an answer the walk leaves unquoted holds it,
// and with that placeholder quoted, as escapeLiteralTags leaves it in every
// other text. Agent's is the one answer left unquoted, and a call of it is
// handed no value. A value that holds only a part of such a text is searched
// for with that part as written, so it is not found where the placeholder is
// quoted. A value under four characters is not searched for, and one
// standsAllowed spares is left. So is a value found wholly inside a
// placeholder the text carries, whose characters show nothing of the secret.
// Where a value starts or ends inside such a placeholder, the placeholder is
// given too, so hideAlso hides both under one and cuts neither.
// The finds of one value can overlap, as those of `abab` do in `ababab`.
// Where the value stands again right after a find, the search goes on there.
// Otherwise it goes on at the last find that shares characters with this one
// and is not left, since the two cover every find between them. So the finds
// given for a value grow with the text and not with the value's length. The
// clock is read at each find the search comes to, given or left, so a deadline
// passed in the search withholds the whole answer.
function rehideHanded(handed: Set<string>, tick: () => void): (text: string) => Stretch[] {
  const values = [...new Set([...handed].flatMap((v) => [v, escapeLiteralTags(v)]))].filter((v) => v.length >= 4);
  return (text) => {
    const found: Stretch[] = [];
    let carried: Stretch[] | undefined;
    // True where the find is left: it stands inside `near`, the first carried
    // placeholder that ends after the find starts, or it is spared.
    const left = (at: number, value: string, near: Stretch | undefined): boolean =>
      (near !== undefined && near.at <= at && at + value.length <= near.end) || standsAllowed(text, at, value, cfg);
    for (const value of values) {
      // The first carried placeholder that ends after the find in hand starts.
      let next = 0;
      for (let at = text.indexOf(value); at !== -1; ) {
        tick();
        const end = at + value.length;
        carried ??= carriedTags(text);
        while (next < carried.length && carried[next].end <= at) next++;
        if (left(at, value, carried[next])) {
          at = text.indexOf(value, at + 1);
          continue;
        }
        found.push({ at, end });
        for (let i = next; i < carried.length && carried[i].at < end; i++) {
          if (carried[i].at < at || carried[i].end > end) found.push(carried[i]);
        }
        if (text.startsWith(value, end)) {
          at = end;
          continue;
        }
        let last = text.lastIndexOf(value, end - 1);
        for (; last > at; last = text.lastIndexOf(value, last - 1)) {
          tick();
          let i = next;
          while (i < carried.length && carried[i].end <= last) i++;
          if (!left(last, value, carried[i])) break;
        }
        at = last > at ? last : text.indexOf(value, end);
      }
    }
    return found;
  };
}

// The answer the handler reads: the result, the text the model reads, any
// attached context and any deny text from beneath, with secrets replaced by
// placeholders and the values in `handed` hidden again; the same object where
// nothing was hidden. A handed value of four characters or more, a shorter
// one not being searched for, is hidden as written, whether or not its own
// text holds a live placeholder, save a stored record name that stands whole
// and was not seeded, a value wholly inside a placeholder the answer carries,
// and a value that begins or ends inside a live placeholder's text, which is
// quoted before the search. It is hidden in its JSON string form and its
// percent-encoded form too, where the placeholder restores to the copy as the
// tool wrote it. A copy that holds a live placeholder's text as written is
// not found in either form, since that placeholder is quoted before the
// search. A value or a copy that shares characters with a hide of the
// detector's, or with another handed value, stands with it under one
// placeholder, as hideAlso states. A copy escaped twice, or in any other
// form, is hidden only where the detector finds it.
// `hidden` is the count index.ts puts under the tool row. A hidden value
// beside a part of the result the walk cannot rewrite withholds the whole
// result, since that part may hold the same secret.
export function toolCallBack(tool: string, r: ToolCallResult, handed: Set<string>, remainingMs: number): { r: ToolCallResult; hidden: number } {
  const budget = scanBudget(remainingMs, r.deny !== undefined ? r.deny.length : charsUnder(r.result) + charsUnder(r.text) + charsUnder(r.context));
  // A handed value as written and its two escaped forms are searched for in
  // the text the scan is handed and not in the scan's output, so one the
  // detector hid a part of is still found and hidden whole.
  const handedValues = rehideHanded(handed, budget.tick);
  const escapedCopies = escapedCopySearch(handed, budget.tick);
  const scrubbed = (text: string): string => hideAlso(text, () => budget.scrub(text), () => [...handedValues(text), ...escapedCopies(text)], budget.tick);
  if (r.deny !== undefined) {
    // A refusal from beneath may quote the input it refused, real values
    // and all, and the model reads it as the tool's answer.
    const d = collect(() => (budget.charge(r.deny), scrubbed(escapeLiteralTags(r.deny))));
    return { r: d.tags.size === 0 ? r : { deny: d.value }, hidden: 0 };
  }
  const escape = !LIVE_TAG_TOOLS.has(tool);
  const st: WalkState = { incomplete: false, tick: budget.tick };
  // The result and the text often hold the same string: scan it once.
  const memo = new Map<string, string>();
  const clean = (s: string): string => {
    const done = memo.get(s);
    if (done !== undefined) return done;
    budget.charge(s);
    const out = scrubbed(escape ? escapeLiteralTags(s) : s);
    memo.set(s, out);
    return out;
  };
  const { value, tags } = collect(() => ({
    result: walk(r.result, clean, st),
    text: r.text === undefined ? undefined : clean(r.text),
    context: r.context?.map(clean),
  }));
  if (tags.size === 0) return { r, hidden: 0 };
  if (st.incomplete) return { r: { deny: "redactor: a secret sits in a part of this result it cannot rewrite (too deep, or not plain data). Narrow the call and retry." }, hidden: 0 };
  const hidden = countHidden(tags);
  const context = value.context ? { context: value.context } : {};
  if (r.isError) return { r: { isError: true as const, result: value.result, text: value.text, ...context }, hidden };
  return { r: { result: value.result, ...context } as ToolCallResult, hidden };
}

// The fail-closed answer for a tool call whose redactor step threw: with no
// answer from beneath the call is refused and the sentence says it was refused
// before it ran; with one, the whole answer is withheld in the result-side
// sentence, an error result staying an error.
export function withheldToolResult(r?: ToolCallResult): ToolCallResult {
  if (r === undefined) return { deny: REFUSED_BEFORE_RUN };
  if (r.deny === undefined && r.isError) return { isError: true as const, result: WITHHELD, text: WITHHELD };
  return { deny: WITHHELD };
}

// ------------------------------------------------------------ the prompt hooks

// What the prompt.submit handler passes down: the prompt and the context a
// hook above attached, with secrets replaced by placeholders, or the same
// event where nothing was hidden. `hidden` is the count index.ts toasts.
export function scrubPrompt(e: PromptSubmitInput, remainingMs: number): { e: PromptSubmitInput; hidden: number } {
  const budget = scanBudget(remainingMs, e.text.length + charsUnder(e.context));
  const { value, tags } = collect(() => {
    budget.charge(e.text);
    return { text: budget.scrub(e.text), context: e.context?.map((c) => (budget.charge(c), budget.scrub(c))) };
  });
  if (tags.size === 0) return { e, hidden: 0 };
  return { e: { ...e, text: value.text, ...(value.context ? { context: value.context } : {}) }, hidden: countHidden(tags) };
}

// The blocks attached to the first message (CLAUDE.md and friends), each
// scrubbed; the same answer where none changed. The raw files behind a
// rewritten block would carry the key on to the hooks above, so they are left
// out once any block changed.
export function scrubContextBlocks(r: PromptContextResult, remainingMs: number): PromptContextResult {
  const budget = scanBudget(remainingMs, r.blocks.reduce((chars, b) => chars + b.text.length, 0));
  const blocks = r.blocks.map((b) => {
    budget.charge(b.text);
    return { ...b, text: budget.scrub(b.text) };
  });
  if (blocks.every((b, i) => b.text === r.blocks[i].text)) return r;
  return { blocks };
}

// The fail-closed answer for prompt.context: the blocks are kept, each with
// its text held back, so the model sees that something was withheld.
export function withheldContextBlocks(r: PromptContextResult): PromptContextResult {
  return { blocks: (r?.blocks ?? []).map((b) => ({ ...b, text: BLOCK_WITHHELD })) };
}

// What the engine injects on its own after the first message: a file named
// with @, a diff of a file that changed on disk, a nested CLAUDE.md, a
// settings hook's context. None of it passes tool.call. A file's text from
// outside the engine's prose has its live placeholders quoted as LITERAL
// ones first. The same answer where nothing changed.
export function scrubAttachment(e: PromptAttachmentInput, r: PromptAttachmentResult, remainingMs: number): PromptAttachmentResult {
  if (r.text == null) return r;
  const text = r.text;
  const budget = scanBudget(remainingMs, text.length);
  budget.charge(text);
  const isFile = e.type === "file" || e.type === "edited_text_file";
  const out = isFile ? budget.scrub(escapeLiteralTags(text)) : budget.scrub(text);
  return out === text ? r : { text: out };
}

// A subagent's task with its prompt and description scrubbed, or the same
// event where nothing changed. The model only ever holds placeholders, and the
// Agent tool gets no restore, so this is a second layer: a value that slipped
// into the prompt some other way still reaches the subagent as a placeholder.
export function scrubSpawn(e: AgentSpawnInput, remainingMs: number): AgentSpawnInput {
  const budget = scanBudget(remainingMs, e.prompt.length + e.description.length);
  budget.charge(e.prompt);
  const prompt = budget.scrub(e.prompt);
  budget.charge(e.description);
  const description = budget.scrub(e.description);
  return prompt === e.prompt && description === e.description ? e : { ...e, prompt, description };
}

// ------------------------------------------------------------ egress

// plugin.json's `redactor` switch, which index.ts sets at register. Off,
// scrubText and scrubServed hand their input back as is.
let redactorOn = true;
export function setRedactorOn(on: boolean): void {
  redactorOn = on;
}

// The vault's reading of a text: each placeholder the vault holds replaced
// by what it stands for, in the detector's one pass, so a LITERAL one gives
// the placeholder text it stands for. The same text where the vault holds
// none of its placeholders or the switch is off. A reading can hold a real
// secret. Its two callers are lookups in tool-call.ts: addressedRecordOf,
// which compares a reading with the ids of the records addressed to the
// persona and which the agentic_resolve handler and the call guard in
// index.ts both call, and that of ask_close, which compares one with the
// ids on the persona's own ask ledger. Each hands a reading to nothing
// else, so a refused tool still receives no real value. Each reads twice at
// most, so a LITERAL placeholder's second reading is the secret itself; two
// reads are safe only where the reading reaches an equality test alone.
export function vaultReading(text: string): string {
  return redactorOn ? restore(text) : text;
}

// One text with its secrets replaced by placeholders, the vault's and the
// detector's, and the count of values hidden; the same text, zero hidden,
// where nothing changed or the switch is off. It never throws: a scan that
// fails gives the withheld line in place of the text, so a caller sends or
// keeps that line and never the raw text.
export function scrubText(text: string): { text: string; hidden: number } {
  if (!redactorOn || typeof text !== "string") return { text, hidden: 0 };
  try {
    const budget = scanBudget(Infinity, text.length);
    const { value, tags } = collect(() => (budget.charge(text), budget.scrub(text)));
    return value === text ? { text, hidden: 0 } : { text: value, hidden: countHidden(tags) };
  } catch {
    return { text: BLOCK_WITHHELD, hidden: 0 };
  }
}

// The answer of a tool call once index.ts has added to it, scrubbed: where
// the module served the tool itself (`served`, next never called) the whole
// answer, and otherwise each context line, since the rest is the tool's own
// answer and was scrubbed on its way back. The same answer, zero hidden,
// where no text changed. A hidden value beside a part the walk cannot rewrite
// withholds the whole answer, as toolCallBack does. Throws where the scan
// does; index.ts withholds then.
export function scrubServed(r: ToolCallResult, served: boolean, remainingMs: number): { r: ToolCallResult; hidden: number } {
  if (!redactorOn) return { r, hidden: 0 };
  const budget = scanBudget(remainingMs, charsUnder(served ? r : r.context));
  let changed = false;
  const clean = (s: string): string => {
    budget.charge(s);
    const out = budget.scrub(s);
    if (out !== s) changed = true;
    return out;
  };
  const st: WalkState = { incomplete: false, tick: budget.tick };
  const { value, tags } = collect(() => (served ? walk(r, clean, st) : { ...r, context: r.context?.map(clean) }));
  if (!changed) return { r, hidden: 0 };
  if (st.incomplete) return { r: withheldToolResult(r), hidden: 0 };
  return { r: value as ToolCallResult, hidden: countHidden(tags) };
}

// ------------------------------------------------------------ the seed

// How a seed file's text is read: the two kit memory database files by their
// keys ending in `assword`, the engine's credentials file by its keys ending
// in `Token` or `token`, a credentialFiles path ending in .env line by line,
// and any other credentialFiles path whole. An entry with a `skip` line is
// never read and logs that line: a credentialFiles entry that is not an
// absolute path, and the home directory where it could not be read. An
// `optional` file that is missing logs nothing.
export type SeedFile = { path: string; kind: "password" | "token" | "env" | "whole"; optional?: true; skip?: string };

// A path from a drive (`C:\` or `C:/`) or from the root (`/`), never one
// that opens with two separators, a network share.
const ABSOLUTE_PATH = /^(?:[A-Za-z]:[\\/]|\/(?![\\/]))/;

// The files session start reads: the three under the home's .claude
// directory where `home` is a non-empty string, the logins file among them
// read where it exists, and otherwise one skipped entry for the home; then
// each path the credentialFiles setting names, a comma-separated list,
// blanks dropped.
export function seedFiles(home: unknown, setting: unknown): SeedFile[] {
  const files: SeedFile[] = [];
  if (typeof home === "string" && home.trim() !== "") {
    const dir = `${home.trim().replace(/[/\\]+$/, "")}/.claude`;
    files.push(
      { path: `${dir}/kit-memory-db.json`, kind: "password" },
      { path: `${dir}/kit-memory-db-logins.json`, kind: "password", optional: true },
      { path: `${dir}/.credentials.json`, kind: "token" },
    );
  } else {
    files.push({ path: "the home directory", kind: "whole", skip: "redactor: the home directory could not be read, so its credential files seed nothing" });
  }
  if (typeof setting === "string") {
    for (const path of setting.split(",").map((p) => p.trim()).filter((p) => p !== "")) {
      const kind = /\.env$/i.test(path) ? "env" : "whole";
      files.push(ABSOLUTE_PATH.test(path) ? { path, kind } : { path, kind, skip: `redactor: the credentialFiles entry ${path} is not an absolute path, so it is not read` });
    }
  }
  return files;
}

// The keys whose values a JSON seed file contributes, by the file's kind.
const SEED_KEYS = { password: /assword$/, token: /[Tt]oken$/ };

// A .env key that names a secret: KEY, TOKEN, SECRET, PASSWORD, PASS or PWD,
// alone or after an underscore, in any case. DB_PASS and API_KEY name one;
// MONKEY_COUNT, DB_USER and PORT do not.
const ENV_SECRET_KEY = /(?:^|_)(?:KEY|TOKEN|SECRET|PASSWORD|PASS|PWD)$/i;

// A .env line: an optional `export `, the key, `=`, the value.
const ENV_LINE = /^\s*(?:export\s+)?([^=]*?)\s*=\s*(.*)$/;

// Every string at or under `v`.
function stringsUnder(v: unknown, out: string[]): void {
  if (typeof v === "string") out.push(v);
  else if (v !== null && typeof v === "object") for (const x of Object.values(v)) stringsUnder(x, out);
}

// The strings under each key `key` matches, at any depth.
function keyedStrings(v: unknown, key: RegExp, out: string[]): void {
  if (v === null || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v)) {
    if (!Array.isArray(v) && key.test(k)) stringsUnder(x, out);
    else keyedStrings(x, key, out);
  }
}

// The value of each line of a .env text whose key names a secret. A quoted
// value is what stands between its quotes, anything after the closing quote
// dropped; an unquoted one ends before a `#` that follows whitespace, and a
// value that opens a quote it never closes loses that one quote. A line
// whose key starts with # is a comment.
function envValues(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = ENV_LINE.exec(line);
    if (m === null || m[1].startsWith("#") || !ENV_SECRET_KEY.test(m[1])) continue;
    const quoted = /^(["'])(.*?)\1/.exec(m[2]);
    out.push(quoted !== null ? quoted[2] : m[2].replace(/^["']/, "").replace(/\s+#.*$/, ""));
  }
  return out;
}

// Seeds the vault: every value the environment reads settled with, and every
// value each file holds by its kind, goes through keepSecret, empty values
// aside. A file's text is undefined where it is missing or was not read and
// null where its read failed. An entry with a `skip` line, a missing file
// that is not optional, a failed read and a JSON file that does not parse
// each seed nothing and add one log line, which names the path and never the
// text, since a parse error quotes the text it stopped on. A value equal to
// ownId, the session's own id at its start, trimmed and in any case, is never
// kept, since the harness prints that id on every transcript line; each
// source that carried it, the environment name in envNames at its read's
// index or the file's path, logs one line, never the value. Where that id has
// the UUID shape and setOwnSessionId was handed the same id before this call,
// as index.ts does at the session-start seed, a value that is a part of it, as
// keepSecret refuses one, is not kept either and logs no line. A value that
// only contains the id is kept. Returns those lines for index.ts to log.
export function seedVault(env: readonly PromiseSettledResult<unknown>[], files: readonly (SeedFile & { text: string | null | undefined })[], ownId?: string, envNames: readonly string[] = []): string[] {
  const values: [string, string][] = [];
  const logs: string[] = [];
  env.forEach((r, i) => { if (r.status === "fulfilled" && typeof r.value === "string") values.push([r.value, envNames[i] ?? "an environment value"]); });
  for (const f of files) {
    if (f.skip !== undefined) {
      logs.push(f.skip);
    } else if (f.text === undefined) {
      if (!f.optional) logs.push(`redactor: ${f.path} is missing, so it seeds nothing`);
    } else if (f.text === null) {
      logs.push(`redactor: ${f.path} could not be read, so it seeds nothing`);
    } else if (f.kind === "env") {
      for (const v of envValues(f.text)) values.push([v, f.path]);
    } else if (f.kind === "whole") {
      values.push([f.text, f.path]);
    } else {
      const found: string[] = [];
      try {
        keyedStrings(JSON.parse(f.text.replace(/^\uFEFF/, "")), SEED_KEYS[f.kind], found);
      } catch {
        logs.push(`redactor: ${f.path} is not valid JSON, so it seeds nothing`);
        continue;
      }
      for (const v of found) values.push([v, f.path]);
    }
  }
  const own = ownId?.trim().toLowerCase() || undefined;
  const carriers = new Set<string>();
  for (const [v, source] of values) {
    const kept = v.trim();
    if (kept === "") continue;
    if (own !== undefined && kept.toLowerCase() === own) carriers.add(source);
    else keepSecret(kept);
  }
  for (const source of carriers) logs.push(`redactor: ${source} carried the session id, which is not kept`);
  return logs;
}
