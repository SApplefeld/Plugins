// after-hooks.ts: the four after-call hooks the tool.call handler runs on a
// call's result through runner.ts: the C# formatter, the memory-recognition
// nudge, the pull request ready mark and the check mark. Each attaches what
// it has to say as context and nothing else, and each swallows its own
// failure, so a formatter that will not start, a nudge that cannot read the
// store or a mark whose emit failed attaches nothing and raises no
// GuardError.
//
// Nothing here reads `$` (runner.ts says why). Each hook reaches what it
// needs through deps hooks/index.ts builds over `$` and hands in: the
// formatter the session's working directory, a host to spawn through and
// the resolver for its launchers, the nudge the session's recognition index,
// the ready mark the call's shell line, the turn's plan holder, a host to
// ask GitHub or Azure DevOps through with what az starts from, the set of
// the entry's pull request fields and the kit
// event emit, and the check mark the call's shell line, the turn's plan
// holder and the kit event emit. None reads the shared GuardContext, so none
// fails where that context cannot be built. The formatter and the ready mark
// pass over a call whose result is an error, as the PostToolUse hook the
// formatter replaces fired on a call that succeeded alone. The check mark
// reads an error result too, since a failed check fails the shell call.

import type { AfterHook, GuardCall, GuardHost, GuardResult } from "./runner";
import { PUSH_HOST_TIMEOUT_MS, queryDepsOf, type AzStart } from "./merged-pr-push";
// The module sits one folder up; the specifier opens with ./ because the
// persona suites' resolve hooks append .ts to a ./ specifier alone.
import { azureOrganizationOf, readAzureChangedFiles, readAzurePullRequest, readPullRequestFiles, readPullRequestNames } from "./../pull-request-host";
import { exactMasker, heredocBodies, heredocWalk, maskQuoted, offendingDelimiter, resolveTarget, tokens, type LexHost } from "./readonly-agent";

// Whether a PATH entry names a directory absolutely: a drive path or a UNC
// path on Windows, a path from the root elsewhere.
function absolutePathEntry(entry: string, windows: boolean): boolean {
  return windows ? /^[A-Za-z]:[\\/]/.test(entry) || /^[\\/]{2}[^\\/]/.test(entry) : entry.startsWith("/");
}

/**
 * The absolute path of the executable a bare command name runs, read from
 * `pathValue` alone, or null where no PATH entry holds it. A direct spawn of
 * a bare name on Windows looks in the spawning process's working directory
 * before PATH, and a repository can plant an executable of that name there,
 * so every spawn of a bare name goes through this first and spawns the
 * answer. On Windows the entries are walked in order, `;`-separated, each
 * stripped of surrounding quotes; an entry that is empty or not absolute is
 * skipped, since a relative entry such as `.` reopens the same route; and
 * `<name>.com` then `<name>.exe` is tried in each, Windows' own search order
 * over the two a direct spawn runs. A command installed only as a `.cmd` or
 * `.bat` shim resolves to nothing, since a direct spawn cannot run one, so
 * such a launcher does not run. Elsewhere the entries are `:`-separated, a
 * relative one is skipped, and `<name>` alone is tried. `exists` answers
 * whether a path is a file, and one that throws reads as no.
 */
export async function resolveExecutable(
  name: string,
  pathValue: string,
  windows: boolean,
  exists: (path: string) => Promise<boolean>,
): Promise<string | null> {
  const entries = pathValue.split(windows ? ";" : ":");
  const candidates = windows ? [`${name}.com`, `${name}.exe`] : [name];
  for (const raw of entries) {
    const entry = windows ? raw.trim().replace(/^"(.*)"$/, "$1") : raw;
    if (entry === "" || !absolutePathEntry(entry, windows)) continue;
    const dir = entry.replace(/[\\/]+$/, "");
    for (const candidate of candidates) {
      const path = `${dir}${windows ? "\\" : "/"}${candidate}`;
      let found = false;
      try {
        found = await exists(path);
      } catch {
        found = false;
      }
      if (found) return path;
    }
  }
  return null;
}

// The C# formatter's launchers, tried in this order until one exits 0: the
// global tool and the older global tool name.
export const FORMATTER_LAUNCHERS: ReadonlyArray<readonly string[]> = [
  ["csharpier", "format"],
  ["dotnet-csharpier"],
];

// How long one launcher may run before $.process.run kills it, so a
// formatter that hangs holds the call for at most two of these.
export const FORMATTER_TIMEOUT_MS = 15_000;

// The tools whose file the formatter formats.
const FORMATTER_TOOLS: ReadonlySet<string> = new Set(["Edit", "MultiEdit", "Write"]);

// The file a call names, under the key the file tools spell it with, or "".
function filePathOf(e: GuardCall): string {
  const named = typeof e.file_path === "string" && e.file_path !== "" ? e.file_path : e.filePath;
  return typeof named === "string" ? named : "";
}

// What the formatter reaches through hooks/index.ts: the session's working
// directory, the host it checks the file and spawns through, and `resolve`,
// resolveExecutable over the session's PATH for a launcher's command name.
export type FormatterDeps = { cwd(): Promise<string>; host: GuardHost; resolve(name: string): Promise<string | null> };

/**
 * Formats a C# file an Edit, MultiEdit or Write wrote, where the call's
 * result is not an error: where the file exists, each launcher of
 * FORMATTER_LAUNCHERS runs on it in that order from the session's working
 * directory, its command name resolved to an absolute path first, each
 * bounded at FORMATTER_TIMEOUT_MS, until one exits 0. A launcher whose name
 * resolves to nothing spawns nothing, and one that exits otherwise, does not
 * start or times out, passes to the next. Attaches nothing.
 */
export function formatterHook(deps: FormatterDeps): AfterHook {
  return {
    name: "formatter",
    readsContext: false,
    matches: (e: GuardCall, r: GuardResult) => r.isError !== true && FORMATTER_TOOLS.has(e.tool) && filePathOf(e).toLowerCase().endsWith(".cs"),
    apply: async (e: GuardCall) => {
      const file = filePathOf(e);
      let cwd: string;
      try {
        if (!(await deps.host.fileExists(file))) return {};
        cwd = await deps.cwd();
      } catch {
        return {};
      }
      for (const launcher of FORMATTER_LAUNCHERS) {
        try {
          const executable = await deps.resolve(launcher[0]);
          if (executable === null) continue;
          const ran = await deps.host.run([executable, ...launcher.slice(1), file], { cwd, timeoutMs: FORMATTER_TIMEOUT_MS });
          if (ran.exitCode === 0) break;
        } catch {
          // this launcher did not resolve, did not start or ran past its
          // bound; the next one runs
        }
      }
      return {};
    },
  };
}

// The tools whose call runs a shell line, named in any case, as
// hooks/recognition.ts names them for its `cmd:` match.
const PR_READY_TOOLS = /^(bash|powershell)$/i;

// A half-open range of a text's indexes: a heredoc body or a substitution's
// interior, as readonly-agent.ts's readings return them.
type Span = { from: number; to: number };

// The states shellQuotingOf's readings give an index: command text (COMMAND,
// 0, the fill of a new Uint8Array, so no constant names it), quoted text, or
// a comment.
const QUOTED = 1;
const COMMENT = 2;

// A cat-heredoc span: the index of its `$(`, its body's first index and the
// index just past it, and the index just past its closing `)`.
type CatSpan = { open: number; bodyFrom: number; bodyTo: number; end: number };

// The opening of a cat-heredoc span: `$(cat <<'D'` or `$(cat <<-'D'`, the
// delimiter a shell name, then a line break, with no `$` directly before the
// `$(`, read across any run of backslash-newline pairs between them, which
// bash deletes before it reads the line. Inside a double-quoted string bash
// reads `$$(cat` as `$$`, the shell's process id, then a `(` that opens
// nothing, so the text the span would call a body is double-quoted text,
// where a `$(` or a backtick runs. A `$$$(cat`, whose third `$` does open a
// substitution, so makes no span either, and its `$(` cuts the line off.
const CAT_SPAN_OPENER = /(?<!\$(?:\\\n)*)\$\(cat <<(-?)'([A-Za-z_][A-Za-z0-9_]*)'\n/g;

// The cat-heredoc spans of `command`, in order. A span opens at each
// CAT_SPAN_OPENER. Its body ends at the first line that begins with the
// delimiter once that line's leading tabs are dropped, and the span stands
// only where that line is the delimiter alone and the character after its
// line break is `)`; under `<<` the line also carries no leading tab. Bash
// ends the heredoc at the first line that is the delimiter, under `<<-` with
// its leading tabs dropped, and every such line begins with the delimiter, so
// where a span stands bash ends the body at the same line and the `)` after
// it closes the substitution. A body line that only begins with the delimiter,
// as `EOFX` or `EOF)`, and a body that runs to the text's end make no span.
// An opener inside a span's body opens nothing. The lines that begin with
// each opener's delimiter are found in one pass over the text, through a
// trie of the delimiters, and each opener looks up its first such line after
// its own, so the search stays linear in the text's length however many
// openers find no end.
function catSpansOf(command: string): CatSpan[] {
  const openers = [...command.matchAll(CAT_SPAN_OPENER)];
  if (openers.length === 0) return [];
  type Node = { next: Map<string, Node>; ends: string | null };
  const trie: Node = { next: new Map(), ends: null };
  for (const m of openers) {
    let node = trie;
    for (const c of m[2]) {
      let child = node.next.get(c);
      if (child === undefined) node.next.set(c, (child = { next: new Map(), ends: null }));
      node = child;
    }
    node.ends = m[2];
  }
  // Per delimiter, in text order, each line beginning with it once its
  // leading tabs are dropped: the line's start, where its tabs end, and its
  // line break's index, or -1 where it runs to the text's end.
  const lines = new Map<string, { at: number; bare: number; nl: number }[]>();
  for (let at = 0; ; ) {
    const nl = command.indexOf("\n", at);
    let k = at;
    while (command[k] === "\t") k++;
    const bare = k;
    for (let node = trie.next.get(command[k]); node !== undefined; node = node.next.get(command[++k])) {
      if (node.ends === null) continue;
      const found = lines.get(node.ends);
      if (found === undefined) lines.set(node.ends, [{ at, bare, nl }]);
      else found.push({ at, bare, nl });
    }
    if (nl < 0) break;
    at = nl + 1;
  }
  const spans: CatSpan[] = [];
  let past = 0;
  for (const m of openers) {
    if (m.index < past) continue;
    const delimiter = m[2];
    const bodyFrom = m.index + m[0].length;
    const found = lines.get(delimiter) ?? [];
    let lo = 0;
    let hi = found.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (found[mid].at < bodyFrom) lo = mid + 1;
      else hi = mid;
    }
    if (lo === found.length) continue;
    const { at, bare, nl } = found[lo];
    if (nl >= 0 && nl - bare === delimiter.length && (m[1] === "-" || bare === at) && command[nl + 1] === ")") {
      spans.push({ open: m.index, bodyFrom, bodyTo: at, end: nl + 2 });
      past = nl + 2;
    }
  }
  return spans;
}

// One reading of `text`, the command with each span's body blanked, its line
// breaks kept: where its quoted text and comments stand, written into `out`,
// which starts as all COMMAND, and its cut-off, the first index from which
// the reading is not used. The legacy reading takes the quoted-delimiter
// heredoc bodies `heredocBodies` finds and masks through `maskQuoted`, and
// the exact reading takes the bodies `heredocWalk` finds and masks through
// `exactMasker`, as git-commit-gate.ts reads them. Each runs once over the
// whole text, and no substitution's interior is read on its own.
//
// A span is trusted in the reading where the reading opens a substitution at
// the span's `$(`, ends it at the span's `)` and masks every index between
// as that substitution, and the `$(` lies in none of the reading's heredoc
// bodies, quoted or not. The cut-off is the first of these indexes:
//  - one that opens a span the reading does not trust, wherever it stands,
//    since the body blanked under it is then text the reading never saw;
//  - one the reading masks as any other substitution (`$(`, a backtick, `<(`
//    and an arithmetic `$((` among them), wherever it stands; neither reader
//    opens a substitution inside a quoted heredoc body;
//  - one outside the reading's quoted heredoc bodies that is a raw `${`, `$[`
//    or `>(`, quoted or not;
//  - the `$` of a `$'` that the reading places in command text, outside every
//    quoted string, heredoc body and comment, where it opens an ANSI-C string
//    whose escaped quote neither reader takes;
//  - under the exact reading, a `#` it leaves as command text, outside every
//    quoted string, comment and heredoc body. Such a `#` opens no comment,
//    and a comment's line-ending backslash is one way to make it so, while
//    the legacy reading may take an apostrophe after it as an open quote.
// Each pair above is read as adjacent across any run of backslash-newline
// pairs between its two characters, since bash deletes each such pair
// before it reads the line. Each reader can end a substitution, an
// expansion or an ANSI-C string at a character bash does not end it at, a
// `)` in a `case` pattern, one inside `${...}`, one after an escaped quote or
// on a heredoc line among them, and then reads the rest of the line's quotes
// inverted, so nothing the reading says from there on is used. Before the
// cut-off an index inside a single- or double-quoted string, or inside a
// quoted heredoc body, is QUOTED, and under the exact reading an index inside
// a word-start `#` comment is COMMENT; a trusted span's characters stay
// COMMAND. A reading whose heredoc walk faults, or that throws, cuts off at 0.
function readingOf(text: string, exact: boolean, spans: readonly CatSpan[], out: Uint8Array): number {
  const subs: Span[] = [];
  let masked: string;
  let data: readonly Span[];
  let live: readonly Span[] = [];
  let commentAt: ((i: number) => boolean) | null = null;
  try {
    if (exact) {
      const walk = heredocWalk(text, "", true);
      if (walk.fault !== null) return 0;
      const masker = exactMasker(text, walk.data, walk.live, subs);
      masked = masker.full();
      data = walk.data;
      live = walk.live;
      commentAt = masker.commentAt;
    } else {
      const bare = maskQuoted(text);
      if (offendingDelimiter(text, bare) !== null) return 0;
      data = heredocBodies(text, bare);
      masked = maskQuoted(text, data, subs);
    }
  } catch {
    return 0;
  }
  const interiors = new Set(subs.map((s) => `${s.from}:${s.to}`));
  const inData = new Uint8Array(text.length);
  const inBody = new Uint8Array(text.length);
  for (const b of data) {
    inData.fill(1, b.from, b.to);
    inBody.fill(1, b.from, b.to);
  }
  for (const b of live) inBody.fill(1, b.from, b.to);
  const trusted = (span: CatSpan): boolean => {
    if (inBody[span.open] === 1 || !interiors.has(`${span.open + 2}:${span.end - 1}`)) return false;
    for (let k = span.open; k < span.end; k++) if (masked[k] !== "\x02") return false;
    return true;
  };
  // For each index, the first index at or after it that opens no
  // backslash-newline pair, filled once from the text's end, so a long run of
  // such pairs costs the reading linear time rather than a rescan per index.
  const past = new Int32Array(text.length + 1);
  past[text.length] = text.length;
  for (let j = text.length - 1; j >= 0; j--) past[j] = text[j] === "\\" && text[j + 1] === "\n" ? past[j + 2] : j;
  // The character after index `k`, past any run of backslash-newline pairs.
  const after = (k: number): string | undefined => text[past[k + 1]];
  let cut = text.length;
  let s = 0;
  for (let k = 0; k < text.length; k++) {
    if (s < spans.length && spans[s].open === k) {
      if (!trusted(spans[s])) {
        cut = k;
        break;
      }
      k = spans[s++].end - 1;
      continue;
    }
    if (masked[k] === "\x02") {
      cut = k;
      break;
    }
    if (inData[k] === 0) {
      const c = text[k];
      const n = after(k);
      if ((c === "$" && (n === "{" || n === "[")) || (c === ">" && n === "(")) {
        cut = k;
        break;
      }
    }
    const comment = commentAt !== null && commentAt(k);
    if (text[k] === "$" && after(k) === "'" && masked[k] === "$" && inBody[k] === 0 && !comment) {
      cut = k;
      break;
    }
    if (exact && text[k] === "#" && masked[k] === "#" && inBody[k] === 0 && !comment) {
      cut = k;
      break;
    }
    if (masked[k] === "\x00") out[k] = QUOTED;
    else if (comment) out[k] = COMMENT;
  }
  for (const b of data) if (b.from < cut) out.fill(QUOTED, b.from, Math.min(b.to, cut));
  return cut;
}

/**
 * Where a shell line's characters stand under the kit's two readings of its
 * quotes, for the two pull request guards. On a Bash call, the tool named in
 * any case, each cat-heredoc span catSpansOf finds has its body blanked, and
 * each reading, the legacy one `maskQuoted` gives and the exact one
 * `exactMasker` gives, runs once over that text, as readingOf states. The
 * line's cut-off is the lower of the two readings' cut-offs, and `cutoff()`
 * answers it, the line's length where neither reading cuts off.
 *
 * `mention(i)` is true only before the cut-off, where index `i` lies in the
 * body of a span both readings trust, or both readings place it in quoted
 * text: a single- or double-quoted string or a quoted-delimiter heredoc body.
 * A command substitution is no such construct, and a quoted string inside
 * one, or after one, stands at or past the cut-off, so a match there is read
 * as a command. From the cut-off on every index is command text, as the
 * line is read with no quote reading. So an index is command text where
 * either reading leaves it so, and a `#` comment holding an apostrophe, which
 * the legacy reading takes as an open quote to the text's end, hides nothing
 * the exact reading reads as a command on the next line. `comment(i)` is true
 * before the cut-off where the exact reading places index `i` in a
 * word-start `#` comment. `catSpan(open, end)` is true where a span both
 * readings trust opens its `$(` at `open` and ends just before `end`.
 *
 * Quoted text is a mention whatever command it is handed to, so a quoted
 * string or a quoted heredoc body that `bash -c`, `eval`, a pipe into a
 * shell or any other command runs as a command is still a mention, and a
 * match inside it is not read. A trusted span standing where a command is
 * expected, as in `x;$(cat <<'EOF'` with a body line `gh pr create` and then
 * `EOF` and `)`, has its output run as a command by bash, and its body is
 * still a mention. An ANSI-C string, `$'`, whose escaped quote neither reading
 * takes, cuts the line off at its `$` where that `$` is command text, so a
 * quoted search pattern ending in `$` is still a mention. A `#` the exact
 * reading leaves as command text cuts the line off too, so a comment's
 * line-ending backslash cannot turn the next line's apostrophe into a quote
 * that hides a command. A call on any other
 * tool, PowerShell among them, cuts off at 0: there no index is a mention, a
 * comment or in a span, and the line is read as it stands. The readings run
 * once, on the first question asked.
 */
export type ShellQuoting = { mention(i: number): boolean; comment(i: number): boolean; cutoff(): number; catSpan(open: number, end: number): boolean };
export function shellQuotingOf(command: string, tool: string): ShellQuoting {
  if (!/^bash$/i.test(tool)) return { mention: () => false, comment: () => false, cutoff: () => 0, catSpan: () => false };
  let read: { legacy: Uint8Array; exact: Uint8Array; cut: number; ends: Map<number, number>; body: Uint8Array } | null = null;
  const readings = () => {
    if (read !== null) return read;
    const spans = catSpansOf(command);
    const chars = command.split("");
    for (const span of spans) for (let k = span.bodyFrom; k < span.bodyTo; k++) if (chars[k] !== "\n") chars[k] = " ";
    const text = chars.join("");
    const legacy = new Uint8Array(command.length);
    const exact = new Uint8Array(command.length);
    const cut = Math.min(readingOf(text, false, spans, legacy), readingOf(text, true, spans, exact));
    const ends = new Map<number, number>();
    const body = new Uint8Array(command.length);
    for (const span of spans) {
      if (span.end > cut) break;
      ends.set(span.open, span.end);
      body.fill(1, span.bodyFrom, span.bodyTo);
    }
    read = { legacy, exact, cut, ends, body };
    return read;
  };
  return {
    mention: (i: number) => {
      const r = readings();
      return i < r.cut && (r.body[i] === 1 || (r.legacy[i] === QUOTED && r.exact[i] === QUOTED));
    },
    comment: (i: number) => {
      const r = readings();
      return i < r.cut && r.exact[i] === COMMENT;
    },
    cutoff: () => readings().cut,
    catSpan: (open: number, end: number) => readings().ends.get(open) === end,
  };
}

// The separators a shell line is cut at: `&&`, `||`, `|`, `;` and a line
// break.
const SHELL_SEPARATOR = /&&|\|\|?|;|\r?\n/g;

/**
 * The `gh pr ready` command in a shell line, read at a simple-command
 * position alone: the text's start, or after `&&`, `||`, `;`, `|` or a line
 * break. `tool` is the call's tool name. The line is cut at every one of
 * those separators on its raw text, one inside a substitution or inside
 * quoted text included, and a segment's words are its raw text to the next
 * separator split at blanks. On a Bash call the one thing the quote reading
 * decides is that a segment whose `gh` shellQuotingOf reads as a mention is
 * passed over. So a quoted string holding a separator and then
 * `gh pr ready`, as in `echo "done; gh pr ready 12"`, or a search pattern
 * such as `'gh pr edit|gh pr ready'`, reads as no ready, and a ready on the
 * line after a comment holding an apostrophe still reads as one. A ready
 * whose own words run into quoted text holding a separator, as in
 * `gh pr ready 12 2>'x | --undo y'`, keeps only the words before that
 * separator, so nothing quoted after it reaches the `--undo` test or the
 * pull request the guard names. From the line's cut-off on, at or after its
 * first substitution or expansion other than a cat-heredoc body, every `gh`
 * counts, so a quoted ready inside or after such a substitution is read as
 * a ready. A PowerShell call is read with no quote reading. The first
 * command that reads as a ready and whose words hold no `--undo` is the one
 * read. Returns its words after `ready` and the index of its `gh` in the
 * shell line, both the original text's, or null where no such command
 * stands. The ready mark and the draft-body guard both read a shell line
 * through this, so the two see the same commands.
 */
export function prReadySegmentOf(command: string, tool: string): { words: string[]; index: number } | null {
  if (!command.includes("ready")) return null;
  const quoting = shellQuotingOf(command, tool);
  const separator = new RegExp(SHELL_SEPARATOR.source, "g");
  let start = 0;
  for (;;) {
    const cut = separator.exec(command);
    const segment = command.slice(start, cut === null ? command.length : cut.index);
    const words = segment.trim().split(/\s+/);
    if (words[0] === "gh" && words[1] === "pr" && words[2] === "ready" && !words.includes("--undo")) {
      const index = start + segment.length - segment.trimStart().length;
      if (!quoting.mention(index)) return { words: words.slice(3), index };
    }
    if (cut === null) return null;
    start = cut.index + cut[0].length;
  }
}

// The repositories a host query may carry: an owner, one slash and a name,
// each of letters, digits, dots, dashes and underscores, the owner opening
// with a letter or digit. The draft-body guard holds a command's repository
// to it and the ready mark the repository in gh's line.
export const REPOSITORY_FORM = /^[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9._-]+$/;

// Where a shell comment opens in one command's text: the first `#` that
// starts a word outside single or double quotes, else the text's length. A
// backslash escapes the next character outside quotes and inside double
// quotes, as the shells read it.
function commentStartOf(text: string): number {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote !== null) {
      if (c === "\\" && quote === '"') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "\\") i++;
    else if (c === '"' || c === "'") quote = c;
    else if (c === "#" && (i === 0 || /\s/.test(text[i - 1]))) return i;
  }
  return text.length;
}

// Whether a long flag's name, the text after `--` and before any `=`, is
// one az 2.87.0's parser reads as `az repos pr update`'s organization:
// `org`, or a prefix of `organization` four or more letters long. A
// shorter prefix, `o` or `or`, is one az refuses as ambiguous.
function namesOrganizationFlag(name: string): boolean {
  return name === "org" || (name.length >= 4 && "organization".startsWith(name));
}

// Whether a long flag's name is one az 2.87.0's parser reads as `--detect`:
// a prefix of `detect` three or more letters long. `de` is one az refuses
// as ambiguous.
function namesDetectFlag(name: string): boolean {
  return name.length >= 3 && "detect".startsWith(name);
}

/**
 * The Azure DevOps command that takes a pull request out of draft, `az repos
 * pr update` with `--draft false`, in a shell line, read as prReadySegmentOf
 * reads `gh pr ready`: at a simple-command position, the line cut at the
 * same separators on its raw text, and a segment whose `az` shellQuotingOf
 * reads as a mention passed over. A segment's words are its text up to a
 * shell comment, as commentStartOf finds it, read by `tokens` in
 * readonly-agent.ts, so a quoted value is one word with its quotes
 * removed. The first four must be exactly `az`, `repos`, `pr` and
 * `update`. Of the words after them, the last `--id` value, the next word or
 * the text after `--id=`, is the pull request's number, one to nine digits
 * with no leading zero, and the last `--draft` value, the next word where it
 * opens with no dash or the text after `--draft=`, must be `false` in any
 * letter case. A `--draft` with no value sets draft mode, as az reads it.
 * The last organization value, after a flag namesOrganizationFlag reads or
 * after its `=`, is the organization az asks: the name azureOrganizationOf
 * in hooks/pull-request-host.ts reads from it, false where it reads none, and
 * null where no such flag stands. A value the shell rewrites holds a
 * character that form refuses, so it reads as false. With no organization
 * flag, a last `--detect` value of `false` in any letter case, after a flag
 * namesDetectFlag reads, the next word or its `=`, is false too: az then
 * skips origin and asks its configured default organization, which the hook
 * cannot place. A `--detect` with no value, or `true`, leaves az on origin.
 * The first such command is the one read.
 * Returns its number, the index of its `az` in the shell line and the
 * organization, or null where no such command stands. The ready mark and the
 * draft-body guard both read a shell line through this.
 */
export function azureReadySegmentOf(command: string, tool: string): { pullRequest: number; index: number; organization: string | false | null } | null {
  if (!command.includes("draft")) return null;
  const quoting = shellQuotingOf(command, tool);
  const separator = new RegExp(SHELL_SEPARATOR.source, "g");
  let start = 0;
  for (;;) {
    const cut = separator.exec(command);
    const segment = command.slice(start, cut === null ? command.length : cut.index);
    const words = tokens(segment.slice(0, commentStartOf(segment)));
    if (words[0] === "az" && words[1] === "repos" && words[2] === "pr" && words[3] === "update") {
      let id: string | null = null;
      let draft: string | null = null;
      let organization: string | false | null = null;
      let detect: string | null = null;
      for (let i = 4; i < words.length; i++) {
        const word = words[i];
        const flag = /^--([^=]*)(=?)/.exec(word);
        if (flag !== null && namesOrganizationFlag(flag[1])) {
          const value = flag[2] === "=" ? word.slice(flag[0].length) : words[++i];
          organization = value === undefined ? false : azureOrganizationOf(value) ?? false;
        } else if (flag !== null && namesDetectFlag(flag[1])) detect = flag[2] === "=" ? word.slice(flag[0].length) : words[i + 1] === undefined || words[i + 1].startsWith("-") ? "true" : words[++i];
        else if (word === "--id") id = words[++i] ?? null;
        else if (word.startsWith("--id=")) id = word.slice("--id=".length);
        else if (word === "--draft") draft = words[i + 1] === undefined || words[i + 1].startsWith("-") ? "true" : words[++i];
        else if (word.startsWith("--draft=")) draft = word.slice("--draft=".length);
      }
      if (organization === null && detect !== null && /^false$/i.test(detect)) organization = false;
      const index = start + segment.length - segment.trimStart().length;
      if (id !== null && /^[1-9][0-9]{0,8}$/.test(id) && draft !== null && /^false$/i.test(draft) && !quoting.mention(index)) return { pullRequest: Number(id), index, organization };
    }
    if (cut === null) return null;
    start = cut.index + cut[0].length;
  }
}

// The quoted-or-bare target of the last cd, pushd or Set-Location before
// position `end`, or null when the command switches no directory ahead of
// the command at `end`. A "cd" inside that command's own words, a PR title
// or body among them, sits after it and cannot reach here.
function lastPathSwitchBefore(cmd: unknown, end: number): string | null {
  const re = /(?:^|[\s;&|(])(?:cd|pushd|Set-Location)\s+("[^"]*"|'[^']*'|[^\s;&|)]+)/gi;
  const c = String(cmd || "");
  let target: string | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(c)) !== null) {
    if (m.index >= end) break;
    target = m[1];
  }
  return target;
}

// The directory the command at `prAt` runs in, a PR create for pr-docs and a
// ready for draft-body and the ready mark: the last path switch ahead of it,
// resolved against the cwd through resolveTarget, so a Git Bash /<drive>/
// spelling on a Windows host names its drive path; else the cwd. Null where
// a switch names no existing directory or a target resolveTarget cannot
// place before the shell runs.
export async function effectiveDir(cmd: unknown, prAt: number, cwd: string, lex: LexHost): Promise<string | null> {
  const target = lastPathSwitchBefore(cmd, prAt);
  if (target === null) return cwd;
  const bare = target.replace(/^["']|["']$/g, "");
  if (!bare || bare.startsWith("-")) return null;
  try {
    const resolved = resolveTarget(bare, cwd, lex);
    if (resolved === null) return null;
    return (await lex.isDirectory(resolved)) ? resolved : null;
  } catch {
    return null;
  }
}

// How long each git read of an Azure DevOps pull request's checkout may run.
export const HOST_GIT_TIMEOUT_MS = 5000;

// Whether a call's result carries az's answer to an update that took pull
// request `pullRequest` out of draft: one of the texts resultTextsOf reads
// is, whole, one JSON object whose pullRequestId is that number and whose
// isDraft is false. `az repos pr update` prints the pull request it updated,
// as JSON unless `-o`, `--query` or az's configured output says otherwise.
// The ready mark reads it only where its own `az repos pr show` gave no
// answer. Like gh's line, it is text the session's own command can print.
function azureReadyAnswered(r: GuardResult, pullRequest: number): boolean {
  return resultTextsOf(r).some((text) => {
    let answer: unknown;
    try {
      answer = JSON.parse(text);
    } catch {
      return false;
    }
    return typeof answer === "object" && answer !== null && (answer as Record<string, unknown>).pullRequestId === pullRequest && (answer as Record<string, unknown>).isDraft === false;
  });
}

// gh's line for a ready, from its start to its end: an optional lead and one
// space, then `Pull request <repository>#<number> is marked as "ready for
// review"`, which gh 2.97.0 prints for a pull request it marked ready, or
// the same with `is already`, which it prints for one ready before the
// command. The lead is `!` alone, or one to three characters that are each
// outside ASCII and no space. That class is there for gh's U+2713 mark,
// whether shown as written or as a one-byte code page shows its three bytes.
// The number is one to nine digits with no leading zero.
const GH_READY_LINE = /^(?:(?:!|[^\x00-\x7f\s]{1,3}) )?Pull request ([^\s#]+)#([1-9][0-9]{0,8}) is (?:marked as|already) "ready for review"$/u;

// The texts a bash or powershell call's result carries, in the order the
// ready mark and the check mark read them: its standard error, then its
// standard output, the two streams core hands over under `result`, then its
// `text`. A value that is no string is left out.
function resultTextsOf(r: GuardResult): string[] {
  const streams: { stdout?: unknown; stderr?: unknown } = typeof r.result === "object" && r.result !== null ? r.result : {};
  return [streams.stderr, streams.stdout, r.text].filter((text): text is string => typeof text === "string");
}

/**
 * The repository and the pull request number gh's line for a ready names in
 * a bash or powershell call's result, or null where the result holds no such
 * line. The result's standard error is read, then its standard output, the
 * two streams core hands over under `result`, then its `text`, and the first
 * such line in that order is the one read. A line is read with a trailing
 * carriage return dropped and must be GH_READY_LINE whole, so a search hit,
 * which prints a path before the text, a line carrying colour codes and the
 * line gh prints for a closed pull request are each no ready. A line whose
 * repository is off REPOSITORY_FORM, or whose repository name is `.` or
 * `..`, is no ready either: a tool result is text the session's own model
 * can write, and the ready mark puts the repository into the path of a host
 * query, where such a name would be a dot segment.
 */
export function ghReadyLineOf(r: GuardResult): { repo: string; number: number } | null {
  for (const text of resultTextsOf(r)) {
    for (const line of text.split("\n")) {
      const read = GH_READY_LINE.exec(line.endsWith("\r") ? line.slice(0, -1) : line);
      if (read !== null && REPOSITORY_FORM.test(read[1]) && !/\/\.\.?$/.test(read[1])) return { repo: read[1], number: Number(read[2]) };
    }
  }
  return null;
}

// The paths a pull request's file list may name the plan document at: the
// entry's planPath, with its backslashes turned to forward slashes and a
// leading `./` dropped, and that path's file name under each of
// `archiveDirs`, the folders a finished plan's document sits in. Null where
// the planPath is empty or no relative path, which no host path can be
// compared with.
function planDocumentPlaces(planPath: string, archiveDirs: readonly string[]): string[] | null {
  const cleaned = planPath.replace(/\\/g, "/").replace(/^\.\//, "");
  if (cleaned === "" || cleaned.startsWith("/") || /^[A-Za-z]:/.test(cleaned)) return null;
  const name = cleaned.slice(cleaned.lastIndexOf("/") + 1);
  return [cleaned, ...archiveDirs.map((dir) => `${dir}/${name}`)];
}

// Whether a changed-file list names the plan document, which makes the pull
// request the plan's own: true where a path equals one of `places`,
// planDocumentPlaces' answer, exactly, case read, the places read as paths
// from the repository's root; the list as it stands where it is false, the
// host's answer that no such pull request exists, or null, no answer.
function namesPlanDocument(files: readonly string[] | false | null, places: readonly string[]): boolean | null {
  return files === null || files === false ? files : files.some((path) => places.includes(path));
}

// The three values a ready hands the session for the plan's entry, each as
// the host gave it: the number in gh's line, and the pull request's link and
// head branch.
export type PrReadyFields = { pullRequest: number; pullRequestUrl: string; branch: string };

// What the ready mark reaches through hooks/index.ts: `command` reads the
// call's shell line as hooks/recognition.ts's shellCommandOf does, `holder`
// is the plan holder of the entry the turn started on, a goal node carrying
// planPath, or undefined where the turn started on none or the session does
// not own the persona, `archiveDirs` is the plan archive folders, the
// PLAN_ARCHIVE_DIRS of hooks/plan-record.ts, `host` runs the host reads,
// `azStart` is what hooks/pull-request-host.ts starts az from, `cwd` is the
// session's working directory as it stood before the call ran, and `lexHost` the LexHost effectiveDir reads
// a directory switch through, `set` writes the three fields onto the entry
// of that id, holding each to the store's shape and never rejecting, and `emit` writes one
// pr-ready event for that holder's plan, awaited to the stream's bound and
// never rejecting. The holder is read for its id and its plan alone: its
// stored branch and pull request decide nothing, since a queue record's
// words fill them.
export type PrReadyDeps = {
  command(e: GuardCall): string;
  holder(): { id: string; planPath?: string } | undefined;
  archiveDirs: readonly string[];
  host: GuardHost;
  azStart: AzStart;
  cwd(): Promise<string>;
  lexHost(): Promise<LexHost>;
  set(entryId: string, fields: PrReadyFields): Promise<void>;
  emit(plan: string, detail?: string): Promise<void>;
};

/**
 * Writes pr-ready where three things hold of a bash or powershell call whose
 * result is not an error, on either host.
 *
 * On GitHub, its command ran `gh pr ready` at a simple-command position, as
 * prReadySegmentOf reads it. Its result holds gh's own line for a ready, as
 * ghReadyLineOf reads it at gh 2.97.0, so a command that only mentions the
 * ready writes nothing; a line the command itself prints, an echo among
 * them, reads as gh's. And the pull request that line names is the plan's
 * own, as readPullRequestFiles in hooks/pull-request-host.ts lists its
 * files, or the host could not be asked.
 *
 * On Azure DevOps, its command takes a pull request out of draft, as
 * azureReadySegmentOf reads it, with any organization it names one the
 * guard can read. readAzurePullRequest asks the host for that pull request
 * from the checkout the command runs in: effectiveDir's reading of `cwd`,
 * the session's directory before the call ran, and any directory switch
 * ahead of the command. The answer must be origin's own pull request, and
 * the host must hold it out of draft; only where the host gave no draft
 * flag does az's printed answer in the result, as azureReadyAnswered reads
 * it, stand in. And the pull request is the plan's own, as
 * readAzureChangedFiles lists its files from that checkout, or the files
 * could not be read. An origin off Azure DevOps, an answer in another
 * organization or repository, a host that still holds the pull request a
 * draft, a named organization the host gave no answer for, and a directory
 * switch effectiveDir cannot place each write nothing.
 *
 * The plan is the plan holder of the entry the turn started on, and a turn
 * with no plan holder writes nothing and asks the host nothing.
 *
 * A real ready so has three outcomes. For the plan's own pull request the
 * mark is written, detail `pr <number>` with the number in gh's line or the
 * az command, and the entry takes that number with the link and head branch
 * the host reads, readPullRequestNames on GitHub and readAzurePullRequest on
 * Azure DevOps. For another pull request, or one GitHub says does not exist,
 * nothing is written. Where the host could not be asked, or the link and
 * branch could not be read, the mark is written and nothing is set. On
 * GitHub the reads are built from gh's line alone, so no word of the command
 * reaches a host query; on Azure DevOps the number is the command's, held to
 * digits, and nothing else of it reaches one. Never blocks or edits the
 * command: it reads the finished call. Attaches nothing.
 */
export function prReadyHook(deps: PrReadyDeps): AfterHook {
  // gh's ready line where the command ran `gh pr ready`, else null.
  const ghReadyOf = (e: GuardCall, r: GuardResult) => (prReadySegmentOf(deps.command(e), e.tool) !== null ? ghReadyLineOf(r) : null);
  // The az update that takes a pull request out of draft, where any
  // organization it names is one the guard can read, else null. Whether the
  // update took is read in apply, from the host.
  const azureReadyOf = (e: GuardCall) => {
    const azure = azureReadySegmentOf(deps.command(e), e.tool);
    return azure !== null && azure.organization !== false ? azure : null;
  };
  return {
    name: "pr-ready",
    readsContext: false,
    matches: (e: GuardCall, r: GuardResult) => r.isError !== true && PR_READY_TOOLS.test(e.tool) && (ghReadyOf(e, r) !== null || azureReadyOf(e) !== null),
    apply: async (e: GuardCall, r: GuardResult) => {
      try {
        const holder = deps.holder();
        if (holder === undefined || !holder.planPath) return {};
        const places = planDocumentPlaces(holder.planPath, deps.archiveDirs);
        const hostDeps = queryDepsOf(deps.host, deps.azStart);
        const ready = ghReadyOf(e, r);
        if (ready !== null) {
          const own = places === null ? null : namesPlanDocument(await readPullRequestFiles(hostDeps, ready.repo, ready.number, PUSH_HOST_TIMEOUT_MS), places);
          if (own === false) return {};
          await deps.emit(holder.planPath, `pr ${ready.number}`);
          if (own === null) return {};
          const named = await readPullRequestNames(hostDeps, ready.repo, ready.number, PUSH_HOST_TIMEOUT_MS);
          if (named !== null) await deps.set(holder.id, { pullRequest: ready.number, pullRequestUrl: named.link, branch: named.branch });
          return {};
        }
        const azure = azureReadyOf(e);
        if (azure === null) return {};
        const dir = await effectiveDir(deps.command(e), azure.index, await deps.cwd(), await deps.lexHost());
        if (dir === null) return {};
        const pr = await readAzurePullRequest(hostDeps, azure.pullRequest, dir, HOST_GIT_TIMEOUT_MS, azure.organization as string | null);
        // Another repository's or organization's pull request is another pull
        // request, as `gh pr ready -R other` is: nothing is written. So is a
        // named organization the host gave no answer for, which cannot be
        // placed as origin's.
        if (pr === false || (pr !== null && !pr.origin) || (pr === null && azure.organization !== null)) return {};
        // The host's own answer says whether the update took; az's printed
        // answer stands in only where the host gave no draft flag.
        if (pr !== null && pr.draft !== null ? pr.draft : !azureReadyAnswered(r, azure.pullRequest)) return {};
        const own = pr === null || places === null ? null : namesPlanDocument(await readAzureChangedFiles(hostDeps, pr, dir, HOST_GIT_TIMEOUT_MS), places);
        if (own === false) return {};
        await deps.emit(holder.planPath, `pr ${azure.pullRequest}`);
        if (own === null || pr === null || pr.link === null || pr.branch === null) return {};
        await deps.set(holder.id, { pullRequest: azure.pullRequest, pullRequestUrl: pr.link, branch: pr.branch });
      } catch {
        // the stream is observability; a failed read, emit or set leaves
        // what was written before it standing
      }
      return {};
    },
  };
}

// The recorder's one printed line, as the grimoire plugin's check-record.js
// prints it: the check's name, its exit code and the commit word, seven hex
// digits with `+` where the tree had changes, or `none`.
const CHECK_RESULT_LINE = /^check-result ([a-z0-9][a-z0-9-]{0,19}) exit ([0-9]{1,3}) at ([0-9a-f]{7}\+?|none)$/;

// The words that open or close a bash checked command whose status is not
// one program's: a compound command, a coprocess and a timed pipeline. A
// compound holds its own `;` or line break, so the checked command read back
// to the nearest one opens on the compound's closing word, `fi`, `done` or
// `esac`. A coprocess runs in the background and leaves status 0. A closed
// list.
const BASH_STATUS_WORDS: ReadonlySet<string> = new Set(["if", "while", "until", "for", "case", "time", "coproc", "fi", "done", "esac"]);

// A PowerShell cmdlet's name: letters, one hyphen, letters. A cmdlet leaves
// $LASTEXITCODE at an earlier program's code.
const CMDLET_FORM = /^[A-Za-z]+-[A-Za-z]+$/;

// The text a shell line may hold before the recorder: ASCII letters and
// digits, spaces, tabs and `- _ . / = : , @ + %`, with commands joined by `;`,
// `&&` or a line break, a line feed with or without a carriage return before
// it. No character that quotes, comments, substitutes, redirects, pipes,
// groups or continues a line is among them, so every `;` in the text ends a
// command, and a line break does except after `&&` or, on PowerShell, after a
// comma.
const BEFORE_RECORDER = /^(?:[A-Za-z0-9 \t\-_./=:,@+%;\n]|\r\n|&&)*$/;

// The recorder's path word: the characters BEFORE_RECORDER allows in a word,
// and the backslash a Windows path holds.
const RECORDER_PATH = /^[A-Za-z0-9\-_./=:,@+%\\]+$/;

// A comma that ends a line, blanks after it allowed. It carries a PowerShell
// statement onto the next line, so that line break joins no commands. Bash
// gives a comma no such meaning.
const COMMA_AT_LINE_END = /,[ \t]*\r?\n/;

// A recorder word in one pair of surrounding quotes, read without them.
const unquoted = (word: string): string => (/^(["']).*\1$/.test(word) ? word.slice(1, -1) : word);

/**
 * The recorder call that ends a shell line, read on a bash or powershell
 * call, or null where the line ends in none. `tool` is the call's tool name.
 * Answers the recorder's `--name` word where every rule below holds.
 *
 * The line, its trailing blanks and one trailing `;` dropped, is cut with
 * SHELL_SEPARATOR as prReadySegmentOf cuts it, and its last command is the
 * recorder: its first word `node` or `node.exe`, its second a path whose
 * file name is `check-record.js` and whose every character RECORDER_PATH
 * allows, so the path word runs nothing. The separator before it is `;` or a
 * line break, since a recorder after `&&` would record passes alone and one after
 * `||` or `|` reads no checked command's status. After the path its words
 * are exactly `--name <name>` and `--code <code>`, in either order, each
 * once, so a recorder handed an extra argument, which it refuses, is no
 * recorder. The name word's form is not checked here. The code word is the
 * shell's status word, `$?` on bash and `$LASTEXITCODE` in any letter case
 * on powershell, so a code the session typed is no recorder. The name word
 * is read without one pair of surrounding quotes.
 *
 * Every character before the recorder's `node` is one BEFORE_RECORDER
 * allows. So no text before the recorder hides a command, a status or a
 * join, and the recorder is never inside a quote, a comment or a
 * here-document. On powershell, no comma ends a line there and no `&&`
 * stands there, since a cmdlet that fails in an earlier `&&` part skips the
 * checked command and leaves $LASTEXITCODE at an earlier program's code.
 *
 * The checked command is the text from the nearest earlier `;` or line
 * break, or from the line's start, to the recorder's separator. The first
 * word of its last `&&` part is not blank, so a `&&` that ends the line
 * before the recorder joins nothing to it. That word is, on bash, not on
 * BASH_STATUS_WORDS, and on powershell, not of CMDLET_FORM.
 */
export function checkRecorderOf(command: string, tool: string): { name: string } | null {
  if (!command.includes("check-record.js")) return null;
  const bash = /^bash$/i.test(tool);
  if (!bash && !/^powershell$/i.test(tool)) return null;
  const line = command.replace(/\s*;?\s*$/, "");
  const separator = new RegExp(SHELL_SEPARATOR.source, "g");
  let start = 0;
  let before: string | null = null;
  for (let cut = separator.exec(line); cut !== null; cut = separator.exec(line)) {
    before = cut[0];
    start = cut.index + cut[0].length;
  }
  if (before === null || (before !== ";" && !before.endsWith("\n"))) return null;
  const segment = line.slice(start);
  const words = segment.trim().split(/\s+/);
  if ((words[0] !== "node" && words[0] !== "node.exe") || words[1]?.split(/[\\/]/).pop() !== "check-record.js") return null;
  if (!RECORDER_PATH.test(words[1])) return null;
  const preceding = line.slice(0, start + segment.length - segment.trimStart().length);
  if (!BEFORE_RECORDER.test(preceding)) return null;
  if (!bash && (preceding.includes("&&") || COMMA_AT_LINE_END.test(preceding))) return null;
  if (words.length !== 6) return null;
  const nameAt = words[2] === "--name" ? 3 : words[4] === "--name" ? 5 : -1;
  const codeAt = words[2] === "--code" ? 3 : words[4] === "--code" ? 5 : -1;
  if (nameAt < 0 || codeAt < 0) return null;
  const code = words[codeAt];
  if (bash ? code !== "$?" : !/^\$LASTEXITCODE$/i.test(code)) return null;
  const name = unquoted(words[nameAt]);
  const head = line.slice(0, start - before.length);
  const checked = head.slice(Math.max(head.lastIndexOf(";"), head.lastIndexOf("\n")) + 1);
  const parts = checked.split("&&");
  const first = parts[parts.length - 1].trim().split(/\s+/)[0];
  if (first === "") return null;
  if (bash ? BASH_STATUS_WORDS.has(first) : CMDLET_FORM.test(first)) return null;
  return { name };
}

/**
 * The recorder's line in a bash or powershell call's result, or null where
 * the result holds none. The result's texts are read in resultTextsOf's
 * order, each line with a trailing carriage return dropped and held whole to
 * CHECK_RESULT_LINE, and the last such line is the one read.
 */
export function checkResultLineOf(r: GuardResult): { name: string; code: number; commit: string } | null {
  let found: { name: string; code: number; commit: string } | null = null;
  for (const text of resultTextsOf(r)) {
    for (const line of text.split("\n")) {
      const read = CHECK_RESULT_LINE.exec(line.endsWith("\r") ? line.slice(0, -1) : line);
      if (read !== null) found = { name: read[1], code: Number(read[2]), commit: read[3] };
    }
  }
  return found;
}

// What the check mark reaches through hooks/index.ts: `command` reads the
// call's shell line as the ready mark's does, `holder` is the plan holder of
// the entry the turn started on, as the ready mark reads it, and `emit`
// writes one check-result event for that holder's plan, awaited to the
// stream's bound and never rejecting.
export type CheckResultDeps = {
  command(e: GuardCall): string;
  holder(): { id: string; planPath?: string } | undefined;
  emit(plan: string, detail: string): Promise<void>;
};

/**
 * Writes check-result where a bash or powershell call's shell line ends in
 * the recorder, as checkRecorderOf reads it, and its result holds the
 * recorder's line, as checkResultLineOf reads it, naming the check the
 * recorder's `--name` names. The result is read whether or not it is an
 * error, since a failed check fails the shell call. The plan is the plan
 * holder of the entry the turn started on, and a turn with no plan holder
 * writes nothing. The detail is `<name> exit <code> <commit word>` from the
 * line, at most 38 characters. A line the command itself prints, an echo
 * among them, reads as the recorder's. Asks the host nothing, never blocks
 * or edits the command and attaches nothing.
 */
export function checkResultHook(deps: CheckResultDeps): AfterHook {
  const recordedOf = (e: GuardCall, r: GuardResult) => {
    const recorder = checkRecorderOf(deps.command(e), e.tool);
    if (recorder === null) return null;
    const line = checkResultLineOf(r);
    return line !== null && line.name === recorder.name ? line : null;
  };
  return {
    name: "check-result",
    readsContext: false,
    matches: (e: GuardCall, r: GuardResult) => PR_READY_TOOLS.test(e.tool) && recordedOf(e, r) !== null,
    apply: async (e: GuardCall, r: GuardResult) => {
      try {
        const line = recordedOf(e, r);
        const holder = deps.holder();
        if (line === null || holder === undefined || !holder.planPath) return {};
        await deps.emit(holder.planPath, `${line.name} exit ${line.code} ${line.commit}`);
      } catch {
        // the stream is observability; a failed read or emit writes nothing
      }
      return {};
    },
  };
}

// What the nudge reaches through hooks/index.ts: `nudge` reads one main-loop
// call and its result and answers the pointer texts it claims, the
// PreToolUse reading's and the PostToolUse reading's in that order, each
// once, or none.
export type RecognitionDeps = { nudge(e: GuardCall, r: GuardResult): Promise<string[]> };

/**
 * Points a main-loop call at the stored records whose triggers or anchors it
 * matches, as context on its result. A subagent's call matches nothing,
 * since a pointer reaches the loop whose context it lands in and the nudge
 * stands down on a subagent's calls.
 */
export function recognitionHook(deps: RecognitionDeps): AfterHook {
  return {
    name: "recognition-nudge",
    readsContext: false,
    matches: (e: GuardCall) => typeof e.tool === "string" && e.tool !== "" && !(typeof e.agentId === "string" && e.agentId !== ""),
    apply: async (e: GuardCall, r: GuardResult) => {
      try {
        const texts = await deps.nudge(e, r);
        return texts.length > 0 ? { context: texts } : {};
      } catch {
        return {};
      }
    },
  };
}
