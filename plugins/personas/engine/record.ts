// record.ts: the stand-in's record of each session's conversation, one file
// per session, which the kit's recap script and the stand-in's own forks
// read. host.ts opens it once at its start and tells it what was said; no
// adapter reads or writes it.
//
// The place. <run folder>/conversation/<key>/<session id>.jsonl, where <key>
// is projectKey, from bin/supervise-liveness.mjs, of the working folder the
// host was launched with, which holds the persona's own store
// .agentic-personas.json; the host computes it and hands it over. That is
// where bin/restart-recap.mjs looks when it is handed --projects <run
// folder>/conversation and --store <that store>, so the script reads the
// persona's session list and goal from the store and the sessions from here.
// The fleet store the host is started with is not that store. The run folder
// outlasts a child, so a later start of the persona finds the record its
// earlier sessions wrote.
//
// The lines. The file's first line is {"type":"engine-record","version":1,
// "engine":<name>,"persona":<name>}, which the recap script skips as it skips
// any line of a type it does not know. Every other line is one thing said, in
// the subset of Claude Code's transcript line the recap script reads: `type`,
// `timestamp` as an ISO time, and `message` holding `role` and `content`.
//   - A turn's opening: type `user` and a string content, the turn's text as
//     the turn queue held it when it handed the turn to the plugin, before
//     the plugin's submit chain and additions. The host writes it at that
//     hand, after the turn's turn.start chain returned, so it follows the
//     earlier turn's end, and a turn dropped before its hand writes none,
//     nor does a turn whose turn.start throws or that is ended while
//     turn.start runs. A turn the adapter then refuses keeps its opening with
//     no reply after it, and a persona tool call served while turn.start
//     runs can be written before the opening of the turn it serves. A turn
//     that came through openExternalTurn also
//     holds `origin`, kind `channel` from the relay's server, which the
//     recap script requires of a thread message; the host says which turns
//     those are from the origin the queue gave them, never from their text,
//     so a launcher line or a plugin submit that opens with the channel tag
//     carries no origin.
//   - A step that carries text: type `assistant` and one `text` block.
//   - A persona tool call the pipe served, or a reply the relay sent: type
//     `assistant` and one `tool_use` block with the tool's name and an
//     `input` that is empty, but for the relay's reply tool, whose input holds
//     `message` alone. No other tool input is written, and no tool result.
//   - A turn's end: type `assistant` and one `text` block holding the
//     adapter's answer, written only where the answer is not empty and differs
//     from the text of the turn's last written step.
// A text that is not a string writes no line, since the scrub passes a
// value of another type through unread. Every text a line carries is
// passed through the scrub the host hands over, the plugin's own scrubText
// as its loaded module holds it, so the record
// hides what the plugin's vault and detector hide; then a text over
// RECORD_TEXT_MAX_CHARS is cut to that and ends with the line CUT_LINE. In a
// thread turn's opening the envelope's opening tag, its first line, is kept
// whole and the scrub runs on the body, so the recap script's tag parser
// reads the tag. The body is
// scrubbed as it was sent, with the envelope's XML text escape undone, and
// is escaped again after, so a secret holding & or < is hidden as the vault
// holds it, and the closing tag stays the envelope's own. The tag's source,
// which the stand-in writes as turns.ts's EXTERNAL_TURN_SERVER, is rewritten
// for that reader to RELAY_SOURCE, the source a relay message carries on
// Claude Code, and every other attribute, sender_class among them, stays as
// the stand-in made it.
//
// The writes. Each line is appended with one synchronous write, so the lines
// keep the order the host told them in and none is lost to an exit. A write
// that fails is logged once for the session and never fails the turn; each
// later line is tried again. A file that passes RECORD_ROTATE_BYTES is
// renamed over <session id>.1.jsonl and a new one is started with the same
// first line. A rename that fails is logged once for the session, the file
// is written on as it is, and the rename is tried again each time the file
// has grown by another RECORD_ROTATE_BYTES past its size at the failed try.
//
// The exit. The record is a store, read by a recap of the sessions the
// persona's store entry names. So at each start, before it writes, the record
// empties <run folder>/conversation-removed/ and moves into it every
// session's record under the key's folder but the SESSIONS_KEPT sessions
// newest by their last write. A <session id>.1.jsonl file is kept or moved
// with its session and is not counted on its own. A session whose files hold
// no turn's opening is moved and not counted, so starts that ended before a
// turn do not push out a session that said something. The removed folder is
// the undo until the next start, which empties it of the plain files it
// holds. A removed folder that is a link, a junction among them, or is not a
// folder is neither emptied nor written into, so the sweep never reaches a
// folder elsewhere through it, and that start sweeps nothing and logs a line
// of its own saying so. A step of the sweep that fails is logged under the
// same once-per-session line as a write, and the steps after it still run.
//
// Reading back. recordTail renders the current session's file alone, each
// record line on one line of its own, and reads the file from its end back
// only as far as the text it returns needs. A newest line too long for the
// size asked is sent as its end, after its role prefix and a mark saying its
// start was cut.

import { appendFileSync, closeSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, renameSync, rmSync, statSync } from "node:fs";
import { open, type FileHandle } from "node:fs/promises";
import { join } from "node:path";
import { REPLY_TOOL_NAME } from "./relay-client.ts";
import { EXTERNAL_TURN_SERVER } from "./turns.ts";

// The folders under the run folder: the records, and the records the last
// start moved out.
export const RECORD_FOLDER = "conversation";
export const REMOVED_FOLDER = "conversation-removed";
// The source a thread turn's opening tag is written with, the relay's server
// as Claude Code names it, which the recap script reads.
export const RELAY_SOURCE = "plugin:relay:channel-relay";
// The longest text a line holds, and the line a cut text ends with.
export const RECORD_TEXT_MAX_CHARS = 20_000;
export const CUT_LINE = "[cut by the record]";
// The size past which a session's file is renamed and a new one started.
export const RECORD_ROTATE_BYTES = 20_000_000;
// How many sessions that said something the sweep keeps.
export const SESSIONS_KEPT = 3;
// The file version the first line names.
const RECORD_VERSION = 1;
const RECORD_SUFFIX = ".jsonl";
const ROTATED_SUFFIX = ".1.jsonl";
// How a turn's opening line starts as JSON.stringify writes it. A string
// value inside a line escapes its quotes, so the bytes appear at a line's
// start alone.
const OPENING_MARK = Buffer.from('{"type":"user"');
const SCAN_CHUNK_BYTES = 64 * 1024;
// How much of the file recordTail reads at a time, from its end back.
export const TAIL_BLOCK_BYTES = 64 * 1024;
// The mark recordTail puts after a rendered line's role prefix where it sends
// only the line's end, the line's start cut off.
export const TAIL_START_CUT = "[start cut] ";
// The line a thread turn's envelope ends with, after its body.
const CLOSE_TAG_LINE = "\n</channel>";

export interface RecordOptions {
  rundir: string;
  // The key's folder name: projectKey of the working folder the host was
  // launched with, which holds the persona's own store.
  key: string;
  sessionId: string;
  engine: string;
  persona: string;
  // The plugin's scrubText: the text with its secrets hidden, or the
  // plugin's withheld mark where its scan failed.
  scrub: (text: string) => { text: string };
  // One line to engine.log.
  log: (text: string) => void;
  // The size past which the file is renamed: RECORD_ROTATE_BYTES where left
  // out, and smaller in a test.
  rotateBytes?: number;
}

export interface ConversationRecord {
  // A turn's text as the queue held it at its hand; `thread` where it came
  // through openExternalTurn, which alone gives the line its origin.
  opening(text: string, thread: boolean): void;
  // A step's text.
  step(text: string): void;
  // A tool call served or a reply sent, by the name the plugin's handler
  // saw; `message` is the reply's, and is never passed for another tool.
  tool(name: string, message?: string): void;
  // A turn was handed to the adapter, so no step of an earlier turn is its
  // last step.
  turnHanded(): void;
  // The adapter's answer at a turn's end.
  turnEnded(answer: string): void;
}

// The file recordTail reads: the current session's, once a record is open.
let currentFile: string | null = null;

function codeOf(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "error";
}

// A text cut to RECORD_TEXT_MAX_CHARS, with CUT_LINE after it where it was cut.
function cut(text: string): string {
  return text.length <= RECORD_TEXT_MAX_CHARS ? text : `${text.slice(0, RECORD_TEXT_MAX_CHARS)}\n${CUT_LINE}`;
}

// A thread message's body as turns.ts's envelopeBodyOf writes it: every `&`
// as `&amp;` first, then every `<` as `&lt;`.
function escapedBodyOf(body: string): string {
  return body.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

// The body as it was sent, from the text escapedBodyOf wrote: every `&lt;`
// back to `<` first, then every `&amp;` back to `&`, the reverse order, so a
// sent `&lt;`, written `&amp;lt;`, comes back as it was sent.
function unescapedBodyOf(text: string): string {
  return text.replace(/&lt;/g, "<").replace(/&amp;/g, "&");
}

// Whether `file` holds a turn's opening, read in chunks so a large file is
// read only as far as its first opening.
function holdsOpening(file: string): boolean {
  const keep = OPENING_MARK.length - 1;
  const buffer = Buffer.alloc(SCAN_CHUNK_BYTES + keep);
  const fd = openSync(file, "r");
  try {
    let carried = 0;
    let position = 0;
    for (;;) {
      const read = readSync(fd, buffer, carried, SCAN_CHUNK_BYTES, position);
      if (read === 0) return false;
      const filled = carried + read;
      if (buffer.subarray(0, filled).includes(OPENING_MARK)) return true;
      position += read;
      carried = Math.min(keep, filled);
      buffer.copyWithin(0, filled - carried, filled);
    }
  } finally {
    closeSync(fd);
  }
}

// The session a record file belongs to, by its name, or null for a file that
// is no session's record.
function sessionOfName(name: string): string | null {
  const id = name.endsWith(ROTATED_SUFFIX) ? name.slice(0, -ROTATED_SUFFIX.length) : name.endsWith(RECORD_SUFFIX) ? name.slice(0, -RECORD_SUFFIX.length) : "";
  return id === "" ? null : id;
}

// Empties `removed` of its plain files, leaving any link or folder in it,
// then moves into it the files of every session in `folder` but the
// SESSIONS_KEPT newest of those that hold a turn's opening. A folder that
// does not exist yet holds nothing to sweep. A `removed` that is a link, a
// junction among them, or is not a folder is told to `refused` and the sweep
// does nothing more, so no step reaches through it. `failed` is told each
// other failure and the sweep goes on: each file is emptied from `removed`
// or moved into it in a try of its own, so one that fails leaves the rest to
// go.
function sweep(folder: string, removed: string, failed: (err: unknown) => void, refused: () => void): void {
  let entries: string[] = [];
  try {
    const stat = lstatSync(removed);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      refused();
      return;
    }
    entries = readdirSync(removed);
  } catch (err) {
    if (codeOf(err) !== "ENOENT") failed(err);
  }
  for (const name of entries) {
    const path = join(removed, name);
    try {
      if (lstatSync(path).isFile()) rmSync(path, { force: true });
    } catch (err) {
      failed(err);
    }
  }
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch (err) {
    if (codeOf(err) !== "ENOENT") failed(err);
    return;
  }
  const sessions = new Map<string, { files: string[]; lastWrite: number; opened: boolean }>();
  for (const name of names) {
    const id = sessionOfName(name);
    if (id === null) continue;
    const path = join(folder, name);
    try {
      const stat = statSync(path);
      if (!stat.isFile()) continue;
      const session = sessions.get(id) ?? { files: [], lastWrite: 0, opened: false };
      session.files.push(name);
      session.lastWrite = Math.max(session.lastWrite, stat.mtimeMs);
      session.opened ||= holdsOpening(path);
      sessions.set(id, session);
    } catch (err) {
      failed(err);
    }
  }
  const kept = new Set([...sessions.entries()].filter(([, s]) => s.opened).sort(([, a], [, b]) => b.lastWrite - a.lastWrite).slice(0, SESSIONS_KEPT).map(([id]) => id));
  const moving = [...sessions.entries()].filter(([id]) => !kept.has(id));
  if (moving.length === 0) return;
  try {
    mkdirSync(removed, { recursive: true });
  } catch (err) {
    failed(err);
    return;
  }
  for (const [, session] of moving) {
    for (const name of session.files) {
      try {
        renameSync(join(folder, name), join(removed, name));
      } catch (err) {
        failed(err);
      }
    }
  }
}

// Opens the session's record: sweeps the key's folder, then writes the
// file's first line. Every failure is logged once and the record goes on, so
// a record that cannot be written costs the session nothing else.
export function openRecord(options: RecordOptions): ConversationRecord {
  const folder = join(options.rundir, RECORD_FOLDER, options.key);
  const file = join(folder, `${options.sessionId}${RECORD_SUFFIX}`);
  const rotated = join(folder, `${options.sessionId}${ROTATED_SUFFIX}`);
  const header = `${JSON.stringify({ type: "engine-record", version: RECORD_VERSION, engine: options.engine, persona: options.persona })}\n`;
  let failureLogged = false;
  const failed = (err: unknown) => {
    if (failureLogged) return;
    failureLogged = true;
    options.log(`the conversation record could not be written under ${folder} (${codeOf(err)}); the session goes on, and a later failure is not logged`);
  };
  const rotateBytes = options.rotateBytes ?? RECORD_ROTATE_BYTES;
  let renameLogged = false;
  let bytes = 0;
  // The size past which a rename is tried: rotateBytes, or rotateBytes past
  // the size at the last rename that failed.
  let renameAt = rotateBytes;
  const append = (line: string) => {
    try {
      appendFileSync(file, line, "utf8");
    } catch (err) {
      failed(err);
      return;
    }
    bytes += Buffer.byteLength(line, "utf8");
    if (bytes <= renameAt) return;
    try {
      renameSync(file, rotated);
    } catch (err) {
      renameAt = bytes + rotateBytes;
      if (!renameLogged) {
        renameLogged = true;
        options.log(`the conversation record ${file} could not be renamed over ${rotated} (${codeOf(err)}), so it is written on as it is and the rename is tried again after another ${rotateBytes} bytes; a later failure is not logged`);
      }
      return;
    }
    bytes = 0;
    renameAt = rotateBytes;
    append(header);
  };
  // A text scrubbed then cut, or null for a value that is not a string,
  // which the caller writes no line for: the scrub passes such a value
  // through unread. Every text a line carries passes through here or
// threadText; a tool's name and a thread opening's tag line do not.
  const clean = (text: unknown): string | null => (typeof text === "string" ? cut(options.scrub(text).text) : null);
  // A thread turn's opening: its first line, the envelope's opening tag,
  // kept whole with its source rewritten; then the body, scrubbed as it was
  // sent and escaped again; then the closing tag line as the envelope wrote
  // it. A text of any other shape is scrubbed whole, and a value that is not
  // a string gives null.
  const threadText = (text: unknown): string | null => {
    if (typeof text !== "string") return null;
    const at = text.indexOf("\n");
    const prefix = `<channel source="${EXTERNAL_TURN_SERVER}"`;
    const bodyEnd = text.length - CLOSE_TAG_LINE.length;
    if (at < 0 || !text.startsWith(prefix) || !text.endsWith(CLOSE_TAG_LINE) || bodyEnd < at) return clean(text);
    const tag = `<channel source="${RELAY_SOURCE}"${text.slice(prefix.length, at)}`;
    const body = options.scrub(unescapedBodyOf(text.slice(at + 1, bodyEnd))).text;
    return cut(`${tag}\n${escapedBodyOf(body)}${CLOSE_TAG_LINE}`);
  };
  const said = (type: "user" | "assistant", message: unknown, origin?: unknown) => {
    append(`${JSON.stringify({ type, timestamp: new Date().toISOString(), message, ...(origin !== undefined ? { origin } : {}) })}\n`);
  };
  // The text of the turn's last written step, or null where the turn has
  // written none.
  let lastStep: string | null = null;

  const removed = join(options.rundir, REMOVED_FOLDER);
  sweep(folder, removed, failed, () => options.log(`the folder ${removed} is a link or not a folder, so it is neither emptied nor written into and this start moves no record`));
  try {
    mkdirSync(folder, { recursive: true });
  } catch (err) {
    failed(err);
  }
  append(header);
  currentFile = file;

  return {
    opening(text, thread) {
      const content = thread ? threadText(text) : clean(text);
      if (content === null) return;
      said("user", { role: "user", content }, thread ? { kind: "channel", server: RELAY_SOURCE } : undefined);
    },
    step(text) {
      const content = clean(text);
      if (content === null) return;
      lastStep = text;
      said("assistant", { role: "assistant", content: [{ type: "text", text: content }] });
    },
    tool(name, message) {
      let input = {};
      if (name === REPLY_TOOL_NAME && message !== undefined) {
        const content = clean(message);
        if (content === null) return;
        input = { message: content };
      }
      said("assistant", { role: "assistant", content: [{ type: "tool_use", name, input }] });
    },
    turnHanded() {
      lastStep = null;
    },
    turnEnded(answer) {
      const last = lastStep;
      lastStep = null;
      if (answer === "" || answer === last) return;
      const content = clean(answer);
      if (content === null) return;
      said("assistant", { role: "assistant", content: [{ type: "text", text: content }] });
    },
  };
}

// One record line rendered for recordTail on one line, each of its line
// breaks turned to a space, so no text it holds can spell a line of its own;
// or null for a line that says nothing: the first line, a line that is not
// JSON, or one of no known shape. A line break is \r\n or any one of \n, \r,
// \v, \f, U+0085, U+2028 and U+2029, each of which a reader may break a line
// at.
function renderedLine(line: string): string | null {
  const rendered = renderedText(line);
  return rendered === null ? null : rendered.replace(/\r\n|[\n\r\v\f\u0085\u2028\u2029]/g, " ");
}

// The role prefix each rendered line opens with: a turn's opening, a step or
// answer, a reply and any other tool. No one of them opens another.
const USER_PREFIX = "user: ";
const ASSISTANT_PREFIX = "assistant: ";
const REPLIED_PREFIX = "assistant replied: ";
const USED_PREFIX = "assistant used ";
const RENDERED_PREFIXES: readonly string[] = [USER_PREFIX, ASSISTANT_PREFIX, REPLIED_PREFIX, USED_PREFIX];

// The rendering of one record line, its line breaks still in it.
function renderedText(line: string): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return null;
  }
  const record = parsed as { type?: unknown; message?: { content?: unknown } } | null;
  const content = record?.message?.content;
  if (record?.type === "user") return typeof content === "string" ? `${USER_PREFIX}${content}` : null;
  if (record?.type !== "assistant" || !Array.isArray(content)) return null;
  const block = content[0] as { type?: unknown; text?: unknown; name?: unknown; input?: { message?: unknown } } | undefined;
  if (block?.type === "text" && typeof block.text === "string") return `${ASSISTANT_PREFIX}${block.text}`;
  if (block?.type !== "tool_use" || typeof block.name !== "string") return null;
  if (block.name === REPLY_TOOL_NAME) return `${REPLIED_PREFIX}${typeof block.input?.message === "string" ? block.input.message : ""}`;
  return `${USED_PREFIX}${block.name}`;
}

// A rendered line longer than `maxChars` cut to fit: its role prefix,
// TAIL_START_CUT, then as much of the line's end as fits, so the result is
// `maxChars` characters or fewer. A cut that would start on the second half
// of a surrogate pair starts one character later, so no character is split.
// The empty text where `maxChars` holds no character past the prefix and the
// mark.
function endOfLine(rendered: string, maxChars: number): string {
  const prefix = RENDERED_PREFIXES.find((candidate) => rendered.startsWith(candidate));
  if (prefix === undefined) return "";
  let from = rendered.length - (maxChars - prefix.length - TAIL_START_CUT.length);
  const code = rendered.charCodeAt(from);
  if (code >= 0xdc00 && code <= 0xdfff) from++;
  return from < rendered.length ? `${prefix}${TAIL_START_CUT}${rendered.slice(from)}` : "";
}

// The current session's record, from its current file alone, rendered as
// `user: <text>`, `assistant: <text>`, `assistant replied: <message>` for a
// reply and `assistant used <name>` for any other tool, one rendered line per
// record line and joined by line breaks, the newest last. It is cut to the
// newest whole lines whose rendering fits in `maxChars`, so it never opens
// part way through a line. A newest line longer than `maxChars` alone gives
// that one line cut by endOfLine: its role prefix, TAIL_START_CUT and the
// line's end, `maxChars` characters or fewer, or the empty text where
// `maxChars` is too small to hold a character past the prefix and the mark.
// Empty where no record is open or the file cannot be read.
//
// The file is read from its end back, TAIL_BLOCK_BYTES at a time, and the
// read stops once the rendering is full or the file's start is reached, so
// a large record costs the newest lines' read alone. A block's bytes before
// its first line break are a line whose start is not read yet, and wait for
// the block before it. A line break byte never falls inside a character in
// UTF-8, so each line is decoded whole.
export async function recordTail(maxChars: number): Promise<string> {
  if (currentFile === null || !(maxChars > 0)) return "";
  const kept: string[] = [];
  let size = 0;
  let handle: FileHandle;
  try {
    handle = await open(currentFile, "r");
  } catch {
    return "";
  }
  try {
    let end = (await handle.stat()).size;
    let carried = Buffer.alloc(0);
    while (end > 0) {
      const start = Math.max(0, end - TAIL_BLOCK_BYTES);
      const block = Buffer.alloc(end - start);
      for (let filled = 0; filled < block.length; ) {
        const { bytesRead } = await handle.read(block, filled, block.length - filled, start + filled);
        if (bytesRead === 0) return kept.reverse().join("\n");
        filled += bytesRead;
      }
      const bytes = carried.length === 0 ? block : Buffer.concat([block, carried]);
      // The whole lines this read holds start after its first line break, or
      // at its start where the file's start is in it.
      const first = start === 0 ? -1 : bytes.indexOf(0x0a);
      end = start;
      if (first < 0 && start > 0) {
        carried = bytes;
        continue;
      }
      carried = bytes.subarray(0, Math.max(first, 0));
      const lines = bytes.subarray(first + 1).toString("utf8").split("\n");
      for (let at = lines.length - 1; at >= 0; at--) {
        const rendered = lines[at] === "" ? null : renderedLine(lines[at]);
        if (rendered === null) continue;
        const cost = rendered.length + (kept.length > 0 ? 1 : 0);
        if (size + cost > maxChars) return kept.length > 0 ? kept.reverse().join("\n") : endOfLine(rendered, maxChars);
        kept.push(rendered);
        size += cost;
      }
    }
    return kept.reverse().join("\n");
  } catch {
    return "";
  } finally {
    await handle.close().catch(() => {});
  }
}
