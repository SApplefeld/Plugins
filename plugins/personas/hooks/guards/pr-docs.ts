// pr-docs.ts: the before-tool guard that holds a pull request until docs/ is
// committed.
//
// The documentation work (drift curation, plan archival, backlog prune) ships in
// the same pull request as the code, not as a follow-up, so a PR-creation
// command (gh pr create, az repos pr create) is refused while docs/ has
// uncommitted changes. A chain that runs git commit ahead of the PR create
// commits the docs itself and is allowed. This applies to any caller, the
// main session included.
//
// The docs check runs where the PR create runs: a cd, pushd or Set-Location
// ahead of it moves the check to that directory, and a target that does not
// resolve to a directory allows, since the directory is then unknowable.
// Dirty docs at a checkout on the repo's default branch, or on a detached
// HEAD, never deny: no PR can originate there, so the dirt is another
// checkout's work. A session cwd at the wrong checkout that is dirty and on a
// non-default branch still denies.
//
// On a Bash call the guard reads a PR create only where it stands outside a
// quoted string, so an issue body or a search pattern that mentions the
// words runs; prCreateIndex says how. Quoted text is skipped only before the
// line's first substitution or expansion other than a cat-heredoc body
// (`$(cat <<'EOF'` ... `EOF` then `)`), and from there the line is read with
// no quote reading, so a quoted create inside or after any other
// substitution is still read. An ANSI-C string, a `$'` whose `$` stands in
// command text, is such a cut-off too, so a `$` closing a quoted search
// pattern leaves the pattern a mention, and so is a `#` the exact quote
// reading leaves as command text. Quoted text is a mention whatever command
// it is handed to, so a create inside a quoted string handed to `bash -c`,
// eval or any other command that runs the text it is handed is not read,
// and nor is a create inside a cat-heredoc body that stands in command
// position, whose printed text bash then runs.
//
// A Bash call that is one create alone, gh's or Azure's, with nothing else
// run on the line, and whose head branch differs from the checkout's allows,
// since that pull request opens from commits the checkout's working tree is
// not on, so its uncommitted docs are another branch's work. namedHead and
// headOf say how the head is read: every word after `create` must be a known
// flag of `gh pr create` or `az repos pr create` in one of the written forms
// headOf lists, so any word the guard cannot place gives no allow. On that
// path the checkout's branch is read in full,
// `git symbolic-ref --quiet HEAD`, and the allow stands only where the
// answer is `refs/heads/<name>` and `<name>` differs from the head, since
// the short answer reads `heads/<name>` where a tag shares the branch's
// name. A head the guard cannot read, the checkout's own branch, any other
// command on the line (a switch, a push, a cd or a substitution or expansion
// among them, save a cat-heredoc body) and a PowerShell call get no such
// allow.
//
// Every git query that fails (git missing, not a repo, a non-zero exit, the
// 5 second bound) allows, as the hook's own catches did, save the full
// branch query on the head-allow path: its failure gives no head allow, and
// the create is judged as one that names no head. Nothing here reads
// `$` (runner.ts says why); the queries go through the context host, which
// resolves `git` to an absolute path, and the directory test through the
// LexHost hooks/index.ts builds.

import type { BeforeGuard, GuardCall, GuardContext, GuardHost } from "./runner";
import { tokens, type LexHost } from "./readonly-agent";
import { effectiveDir, shellQuotingOf, type ShellQuoting } from "./after-hooks";

// How long one git query may run, the hook's own bound.
export const PR_DOCS_GIT_TIMEOUT_MS = 5000;

// The two PR-creation commands: gh's, then Azure's.
const PR_CREATE_PATTERNS = [/\bgh\s+pr\s+create\b/gi, /\baz\s+repos\s+pr\s+create\b/gi];

// Every PR-creation command in the string that shellQuotingOf reads as no
// mention, in the order they stand, each with its index in the string and
// whether it is gh's.
function prCreatesOf(cmd: string, quoting: ShellQuoting): { at: number; gh: boolean }[] {
  const out: { at: number; gh: boolean }[] = [];
  PR_CREATE_PATTERNS.forEach((pattern, k) => {
    const re = new RegExp(pattern.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = re.exec(cmd)) !== null) if (!quoting.mention(m.index)) out.push({ at: m.index, gh: k === 0 });
  });
  return out.sort((a, b) => a.at - b.at);
}

// Index of the first PR-creation command (gh pr create, az repos pr create)
// in the string, a mention counted, or -1 if none. commitsBefore and
// effectiveDir read the command up to this index. Each pattern is read
// through a fresh non-global copy, so no lastIndex is shared.
function firstCreateIndex(cmd: unknown): number {
  const c = String(cmd || "");
  const matches = PR_CREATE_PATTERNS.map((pattern) => new RegExp(pattern.source, "i").exec(c))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => m.index);
  return matches.length ? Math.min(...matches) : -1;
}

// Index of the first PR-creation command (gh pr create, az repos pr create)
// in the string that is no mention, or -1 if none. On a Bash call a match
// whose first character stands, before the line's cut-off, in a quoted
// string or a quoted heredoc body under both of the kit's quote readings, or
// in a cat-heredoc body, is a mention, as shellQuotingOf reads it; a match
// inside any other substitution, or after one, counts. On any other tool
// every match counts.
function prCreateIndex(cmd: unknown, tool: string): number {
  const c = String(cmd || "");
  const creates = prCreatesOf(c, shellQuotingOf(c, tool));
  return creates.length ? creates[0].at : -1;
}

// A character that ends a word where it stands outside quotes.
const WORD_END = " \t\r\n;&|()<>`";

// A half-open range of the command's indexes.
type Span = { from: number; to: number };

// The words of the create whose first word stands at `at`, outside every
// substitution and subshell: where they end, and the substitutions and
// subshells they open, each from its `(` or opening backtick to just past its
// close. The words end at the create's own nesting level alone, at the first
// raw separator (`&&`, `||`, `|`, `;`, a line break), one inside quoted text
// included, a lone `&` that sends the create to the background (one in `>&`,
// `<&` or `&>` is a redirection and ends nothing), or a `#` comment. A `(`
// or a backtick among the words opens a construct that runs to its own
// close, so a separator, a comment or a line break inside it, a heredoc's
// lines among them, ends nothing. A character after a backslash is literal,
// and a `(`, a `)` or a backtick that shellQuotingOf reads as a mention opens
// and closes nothing.
// Null where the guard cannot tell what a parenthesis or a backtick closes:
// a `)` with no open `(` to close, a backtick met inside a `(` while a
// backtick substitution is open, and an escaped backtick inside a backtick
// substitution.
function createWords(cmd: string, at: number, quoting: ShellQuoting): { end: number; nested: Span[] } | null {
  const stack: ("(" | "`")[] = [];
  let ticks = 0;
  const nested: Span[] = [];
  let open = 0;
  for (let i = at; i < cmd.length; i++) {
    if (quoting.comment(i)) {
      if (stack.length === 0) return { end: i, nested };
      continue;
    }
    const c = cmd[i];
    if (stack.length === 0) {
      if (c === ";" || c === "\n" || c === "|") return { end: i, nested };
      if ((c === "\r" && cmd[i + 1] === "\n") || (c === "&" && cmd[i + 1] === "&")) return { end: i, nested };
      if (c === "&" && cmd[i - 1] !== ">" && cmd[i - 1] !== "<" && cmd[i - 1] !== "&" && cmd[i + 1] !== ">") return { end: i, nested };
    }
    if (quoting.mention(i)) continue;
    if (c === "\\") {
      if (cmd[i + 1] === "`" && ticks > 0) return null;
      i++;
      continue;
    }
    if (stack.length === 0 && (c === "(" || c === "`")) open = i;
    if (c === "(") stack.push("(");
    else if (c === ")") {
      if (stack[stack.length - 1] !== "(") return null;
      stack.pop();
      if (stack.length === 0) nested.push({ from: open, to: i + 1 });
    } else if (c === "`") {
      if (stack[stack.length - 1] === "`") {
        stack.pop();
        ticks--;
        if (stack.length === 0) nested.push({ from: open, to: i + 1 });
      } else if (ticks > 0) return null;
      else { stack.push("`"); ticks++; }
    }
  }
  if (stack.length > 0) nested.push({ from: open, to: cmd.length });
  return { end: cmd.length, nested };
}

// The branch a head value names as the shell hands it to gh, or null where
// the guard cannot read it. `raw` is the value as written. One pair of
// surrounding quotes is dropped, and so is an `<owner>:` prefix. A value
// that is then empty or opens with `refs/` or `heads/`, that holds any other
// quote, `$`, a backtick, `%`, a blank or a control character, or whose shell
// reading `tokens` finds is not its literal text (an escape, a glob, a brace
// or a tilde outside quotes) reads as no head. Git resolves `heads/<name>` to
// `refs/heads/<name>`, and no branch name git accepts holds a blank or a
// control character, so such a value can name the checkout's own branch
// through a ref lookup or a trim the guard does not see.
function headValue(raw: string): string | null {
  const quote = raw[0];
  const inner = raw.length >= 2 && (quote === "'" || quote === '"') && raw[raw.length - 1] === quote ? raw.slice(1, -1) : raw;
  for (const c of ["'", '"', "$", "`", "%"]) if (inner.includes(c)) return null;
  const literal: boolean[] = [];
  const read = tokens(raw, literal);
  if (read.length !== 1 || !literal[0]) return null;
  const branch = read[0].slice(read[0].indexOf(":") + 1);
  return branch === "" || branch.startsWith("refs/") || branch.startsWith("heads/") || /[\s\x00-\x1f\x7f]/.test(branch) ? null : branch;
}

// What headOf reads one create's words by: its leading words, its flags
// that take no value, those that take one value word, those that take one
// or more, those whose one value word may stand or be left out but is then
// `true` or `false`, those whose value may be a cat-heredoc body, and the
// long and short spellings of the flag that names the head.
type CreateGrammar = {
  words: readonly string[];
  noValue: ReadonlySet<string>;
  value: ReadonlySet<string>;
  multi: ReadonlySet<string>;
  optional: ReadonlySet<string>;
  span: ReadonlySet<string>;
  head: { long: string; short: string };
};

// gh pr create's flags, as `gh pr create --help` lists them at gh 2.101.0,
// with the inherited --help and --repo, `--head` apart.
const GH_CREATE: CreateGrammar = {
  words: ["gh", "pr", "create"],
  noValue: new Set([
    "-d", "--draft", "--dry-run", "-e", "--editor", "-f", "--fill", "--fill-first", "--fill-verbose",
    "--no-maintainer-edit", "-w", "--web", "--help",
  ]),
  value: new Set([
    "-a", "--assignee", "--attach", "-B", "--base", "-b", "--body", "-F", "--body-file", "-l", "--label",
    "-m", "--milestone", "-p", "--project", "--recover", "-r", "--reviewer", "-T", "--template", "-t", "--title",
    "-R", "--repo",
  ]),
  multi: new Set(),
  optional: new Set(),
  span: new Set(["-b", "--body", "-t", "--title"]),
  head: { long: "--head", short: "-H" },
};

// az repos pr create's flags, as `az repos pr create --help` lists them at
// the azure-devops extension 1.0.8, with the global flags that take no
// value and --output, --query and --subscription, `--source-branch` apart.
// az takes each true-or-false flag bare as true, and a list flag's values as
// the words up to the next that opens with a dash.
const AZ_CREATE: CreateGrammar = {
  words: ["az", "repos", "pr", "create"],
  noValue: new Set(["--open", "--debug", "--verbose", "--only-show-errors", "-h", "--help"]),
  value: new Set([
    "--bypass-policy-reason", "--merge-commit-message", "--org", "--organization", "-p", "--project",
    "-r", "--repository", "-t", "--target-branch", "--title", "-o", "--output", "--query", "--subscription",
  ]),
  multi: new Set(["-d", "--description", "--labels", "--optional-reviewers", "--reviewers", "--required-reviewers", "--work-items"]),
  optional: new Set([
    "--auto-complete", "--bypass-policy", "--delete-source-branch", "--detect", "--draft", "--squash",
    "--transition-work-items",
  ]),
  span: new Set(["-d", "--description", "--title"]),
  head: { long: "--source-branch", short: "-s" },
};

// The head one create names, read from its words, those from its first word
// at `at` to the end createWords gives, by `grammar`, or null where the
// guard gives the create no head it can trust. The words are split at
// blanks, a space or a tab outside quoted text; any other character that
// ends a word outside quoted text, a redirection's `<` or `>` among them,
// gives null. A word is one literal word of `tokens`'s reading, and is
// written bare where its text is that word. A nested span, the
// substitutions createWords lists, stands only as one whole word: a `"`
// after a blank, the span, then a `"` before a blank or the words' end. The
// grammar's leading words must stand first, written bare, and then each
// word, in order, one of these forms:
//  - a known flag that takes no value, written bare;
//  - a known flag that takes one value, written bare, then one value word,
//    which for a flag the grammar's span set names may be a nested span;
//  - a known flag that takes one or more values, written bare, then one
//    such value word and every word after it up to one that opens with a
//    dash;
//  - a known true-or-false flag, written bare, then `true` or `false` where
//    the next word opens with no dash;
//  - `--<flag>=<value>` for a known value, list or true-or-false flag, the
//    flag and `=` bare;
//  - the head flag's long spelling then `=<value>`, its short spelling with
//    the value joined, one `=` after it dropped, or either written bare then
//    one value word.
// Any other word gives null, a bundle of short flags such as `-dHfeature`
// and a `"$` before a span at a flag's place among them. The head is the
// value of the last head flag, read by headValue, and a value it cannot read
// gives null. Null too where no head flag stands.
function headOf(cmd: string, at: number, words: { end: number; nested: Span[] }, quoting: ShellQuoting, grammar: CreateGrammar): string | null {
  const blank = (i: number) => (cmd[i] === " " || cmd[i] === "\t") && !quoting.mention(i);
  const spanAt = new Map<number, number>();
  for (const s of words.nested) {
    const from = s.from - 2;
    const to = s.to + 1;
    if (cmd[from] !== '"' || cmd[s.to] !== '"' || !blank(from - 1) || (to < words.end && !blank(to))) return null;
    spanAt.set(from, to);
  }
  const parts: { from: number; to: number; span: boolean }[] = [];
  for (let i = at; i < words.end; ) {
    const whole = spanAt.get(i);
    if (whole !== undefined) {
      parts.push({ from: i, to: whole, span: true });
      i = whole;
      continue;
    }
    if (blank(i)) { i++; continue; }
    const from = i;
    while (i < words.end && !blank(i)) {
      if (WORD_END.includes(cmd[i]) && !quoting.mention(i)) return null;
      i++;
    }
    parts.push({ from, to: i, span: false });
  }
  const read = (p: { from: number; to: number; span: boolean }): { raw: string; word: string; bare: boolean } | null => {
    if (p.span || quoting.mention(p.from)) return null;
    const raw = cmd.slice(p.from, p.to);
    const literal: boolean[] = [];
    const got = tokens(raw, literal);
    return got.length === 1 && literal[0] ? { raw, word: got[0], bare: got[0] === raw } : null;
  };
  const lead = grammar.words.length;
  for (let w = 0; w < lead; w++) {
    const got = parts[w] === undefined ? null : read(parts[w]);
    if (got === null || !got.bare || got.word !== grammar.words[w]) return null;
  }
  const { long, short } = grammar.head;
  let head: string | null = null;
  for (let w = lead; w < parts.length; w++) {
    const flag = read(parts[w]);
    if (flag === null) return null;
    const { raw, word, bare } = flag;
    if (bare && grammar.noValue.has(word)) continue;
    if (bare && grammar.optional.has(word)) {
      const next = parts[w + 1];
      if (next === undefined) continue;
      const value = read(next);
      if (value !== null && value.word.startsWith("-")) continue;
      if (value === null || !value.bare || !/^(?:true|false)$/.test(value.word)) return null;
      w++;
      continue;
    }
    if (bare && (grammar.value.has(word) || grammar.multi.has(word) || word === long || word === short)) {
      const next = parts[++w];
      if (next === undefined) return null;
      if (next.span) {
        if (!grammar.span.has(word)) return null;
      } else {
        if (read(next) === null) return null;
        if (word === long || word === short) {
          head = headValue(cmd.slice(next.from, next.to));
          if (head === null) return null;
        }
      }
      if (grammar.multi.has(word)) {
        for (; w + 1 < parts.length; w++) {
          const more = parts[w + 1];
          if (more.span) {
            if (!grammar.span.has(word)) return null;
            continue;
          }
          const value = read(more);
          if (value === null) return null;
          if (value.word.startsWith("-")) break;
        }
      }
      continue;
    }
    if (raw.startsWith(`${long}=`) || (raw.startsWith(short) && raw.length > short.length)) {
      head = headValue(raw.startsWith(short) ? raw.slice(short.length).replace(/^=/, "") : raw.slice(long.length + 1));
      if (head === null) return null;
      continue;
    }
    const eq = raw.indexOf("=");
    const named = raw.slice(0, eq);
    if (raw.startsWith("--") && eq > 2 && (grammar.value.has(named) || grammar.multi.has(named) || grammar.optional.has(named))) continue;
    return null;
  }
  return head;
}

/**
 * The head branch a Bash call's one PR creation names, gh's `--head` or
 * Azure's `--source-branch`, as headOf reads its words by that command's
 * grammar, or null where the guard gives the call no head allow. The
 * branch git reports is a fact about the create only where nothing else on
 * the line runs first, since any other command, a rename, a symbolic-ref
 * write, a push to another branch or a pull request checkout among them, can
 * move the checkout before the create runs, and no list of such commands is
 * closed. So the line must have no cut-off under shellQuotingOf: no
 * substitution or expansion stands on it but a cat-heredoc body both quote
 * readings trust, no ANSI-C string and no `#` the exact reading leaves as
 * command text. The create must open the line, and its words, as
 * createWords reads them, must run to the line's end with no substitution or
 * subshell among them but such a body, since any other runs a command before
 * the create does. A line holding a second creation, or whose words the
 * guard cannot read, gives null.
 */
function namedHead(cmd: string, quoting: ShellQuoting): string | null {
  if (quoting.cutoff() < cmd.length) return null;
  const creates = prCreatesOf(cmd, quoting);
  if (creates.length !== 1) return null;
  const at = creates[0].at;
  if (at !== cmd.length - cmd.trimStart().length) return null;
  const words = createWords(cmd, at, quoting);
  if (words === null || cmd.slice(words.end).trim() !== "") return null;
  if (words.nested.some((s) => cmd[s.from - 1] !== "$" || !quoting.catSpan(s.from - 1, s.to))) return null;
  return headOf(cmd, at, words, quoting, creates[0].gh ? GH_CREATE : AZ_CREATE);
}

// True if a git commit appears before position `end` in the command string,
// so the chain commits the docs itself. A chained commit whose pathspec
// excludes docs/ also passes.
function commitsBefore(cmd: unknown, end: number): boolean {
  const m = /\bgit\s+commit\b/i.exec(String(cmd || ""));
  return m !== null && m.index < end;
}

// One git query's stdout, or null where it did not run, exited non-zero or
// ran past its bound, the cases where the hook's execSync threw.
async function git(host: GuardHost, args: readonly string[], cwd: string): Promise<string | null> {
  try {
    const ran = await host.run(["git", ...args], { cwd, timeoutMs: PR_DOCS_GIT_TIMEOUT_MS });
    return ran.exitCode === 0 ? ran.stdout : null;
  } catch {
    return null;
  }
}

// The fixed words the hook's refusal opens with, which the shadow reading
// looks for in the command hook's error text.
export const PR_DOCS_COMMAND_PHRASE = "Blocked: docs/ has uncommitted changes, so this PR would ship without them.";

// The hook's stderr line, byte for byte.
const PR_DOCS_REFUSAL =
  `Blocked: docs/ has uncommitted changes, so this PR would ship without them. The documentation ` +
  `work (curation, plan archival, backlog prune) ships in the same PR as the code, ` +
  `never as a follow-up. Commit the docs work into the branch (the finishing-work close-out runs ` +
  `curating-docs), then open the PR.\n`;

// What the guard reaches through hooks/index.ts: the path host for one call.
export type PrDocsDeps = { lexHost(): Promise<LexHost> };

/**
 * Denies a Bash or PowerShell PR-creation command while docs/ has
 * uncommitted changes at the checkout the PR is created from, with the
 * hook's refusal as the reason. A command that creates no PR, or commits
 * ahead of the create, matches nothing.
 */
export function prDocsGuard(deps: PrDocsDeps): BeforeGuard {
  return {
    name: "pr-docs",
    commandPhrase: PR_DOCS_COMMAND_PHRASE,
    matches: (e: GuardCall) => {
      if ((e.tool !== "Bash" && e.tool !== "PowerShell") || !e.command) return false;
      return prCreateIndex(e.command, e.tool) >= 0 && !commitsBefore(e.command, firstCreateIndex(e.command));
    },
    decide: async (e: GuardCall, ctx: GuardContext) => {
      const cmd = e.command;
      if (!cmd) return {};
      if (prCreateIndex(cmd, e.tool) < 0) return {};
      const prAt = firstCreateIndex(cmd);
      if (commitsBefore(cmd, prAt)) return {};
      const dir = await effectiveDir(cmd, prAt, ctx.cwd, await deps.lexHost());
      if (dir === null) return {};
      const status = await git(ctx.host, ["status", "--porcelain", "--", "docs"], dir);
      if (status === null || status.trim().length === 0) return {};
      const branch = (await git(ctx.host, ["symbolic-ref", "--quiet", "--short", "HEAD"], dir))?.trim() || null;
      if (branch === null) return {};
      if (e.tool === "Bash") {
        const named = namedHead(String(cmd), shellQuotingOf(String(cmd), e.tool));
        if (named !== null) {
          const ref = (await git(ctx.host, ["symbolic-ref", "--quiet", "HEAD"], dir))?.trim() ?? "";
          const full = /^refs\/heads\/(.+)$/.exec(ref);
          if (full !== null && full[1] !== named) return {};
        }
      }
      const head = await git(ctx.host, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"], dir);
      const def = head === null ? null : head.trim().replace(/^refs\/remotes\/origin\//, "") || null;
      if (def !== null && branch === def) return {};
      return { deny: PR_DOCS_REFUSAL };
    },
  };
}
