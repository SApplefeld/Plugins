// docs-write.ts: the before-tool guard that keeps a non-curator subagent from
// writing into docs/.
//
// Only a main session (interactive, or the bare "claude" agent type a
// background job runs as) and the docs-curator agent curate docs/. Reviewers,
// qa and implementers must not write there: their reports and scratch belong
// in .kit/ (gitignored), and the durable record is the plan's Chapter. The
// docs-curator's own Write, Edit and MultiEdit are bounded the other way: a
// file outside the docs/ and .kit/ folders at a checkout root in the session's
// tree and outside each docs folder that root's .docs-roots file lists, or
// outside the docs/ folder at a checkout root beyond that tree, refuses, and
// so does a file whose path holds a .git segment.
//
// Covers Write, Edit and MultiEdit exactly, by the file they name. A shell
// command refuses only by these rules, at any depth the reading walks to, and
// every other command runs. A target that is the docs directory itself counts
// as inside docs/, as does a redirect or writer target whose . and ..
// segments resolve to it, so rm -rf docs and cp .kit/r.md docs/. refuse.
//
// 1. An output redirect (>, >> or >|) whose target is inside docs/, or holds
//    a substitution that names a docs/ path, as rule 2 reads a writer's.
// 2. A writer command whose target is inside docs/, or holds a substitution
//    that names a docs/ path. A command is a writer where its command word,
//    read past any leading LINE_LEADERS word, function keyword and the name
//    after it, NAME=value word and wrapper word (xargs, env, command,
//    builtin, exec, nohup, time, sudo, with the options WRAPPER_OPTIONS
//    reads), is on DOCS_WRITE_COMMANDS; or is sed, gsed, awk or gawk run in
//    place, by inPlaceRewrite; perl or ruby with an i in a short option
//    cluster before a value letter, d (debug) not one; or git rm, mv,
//    checkout, restore, clean or apply. A copy word's target is its
//    destination, as writerOf reads it, dd's is its of= value, and every
//    other writer's is each word after it, less the one word of a
//    perl or ruby call that withoutProgramText reads as program text. So
//    cp .kit/r.md docs/r.md and rm $(ls docs/x.md) refuse, and
//    cp docs/x.md .kit/x.md and perl -pi -e 's/a/docs\/x.md/' a.md run.
// 3. A writer that takes its targets from the pipe, behind xargs or as a
//    PowerShell writer cmdlet (where read as PowerShell, on that tool or in a
//    nested payload, its alias rm, mv, cp or rmdir too) with no path of its
//    own, as writerOf reads one, where an earlier command in its pipeline
//    names a docs/ path; Out-File and Tee-Object take only content from it.
//    So ls docs/*.md | xargs rm and Get-ChildItem docs | Remove-Item refuse,
//    and ls docs/*.md | xargs cp -t .kit/b runs.
// 4. find with -delete, -fprint, -fls or a FIND_RUN_PRIMARIES primary running
//    a writer, whose targets are its words; a find so run is no writer itself.
// 5. A bound path. Where the text binds a docs/ path or the docs directory to
//    a name, by a NAME=value word (a first word too, past a subshell's (), a
//    PowerShell $name = value or a for header's list, a redirect or writer
//    target holding a $ or a substitution other than a >( ) refuses. That
//    name is kept, as is one whose value holds a substitution naming a docs/
//    path or expands a kept name, and a target expanding a kept name ($name
//    or ${name), in its text or in a substitution in it, refuses. Where a
//    DIRECTORY_SWITCHES command word (read past builtin, command, time -p,
//    eval, whose quoted operand is read as the words it holds, PowerShell's
//    . and &) switches into docs/, by an operand inside it, expanding a kept
//    name or holding a substitution naming a docs/ path, a relative redirect
//    or writer target refuses, and so does a writer fed by the pipe. Both
//    reach substitutions, >( ) too, and nested payloads, which take this
//    scope from the text around them alone, and past DEPTH_BOUND such a text
//    holding a $ or expanding a kept name, or any such text after the switch,
//    refuses. So (f=$(ls docs/y.md); rm $f) and d=docs; cd $d && rm y.md
//    refuse, and f=docs/x.md; grep -n foo $f and cd docs && ls | head run.
// 6. A nested shell's payload, by nestedPayloads (bash -c, pwsh -Command,
//    cmd /c, eval and their kin), read one level deeper as a substitution is.
// 7. A text the guard cannot read: a heredoc fault, more in-word line
//    continuations than the cap, and a substitution or nested payload past
//    DEPTH_BOUND, or any payload of a text holding more than PAYLOAD_CAP,
//    that names a docs/ path or that rule 5 reaches, each refused whatever it
//    names. The payload count alone refuses nothing.
//
// A quoted heredoc body is data where cat or tee receives it standing alone
// in its pipeline; a body any other command receives names the docs/ paths in
// it, which rule 3 and a substitution around it read.
//
// A line continuation is read as the tool's shell reads it. Bash joins a
// backslash-newline, save one ending a word-start # comment (at the top level
// or in a $( ) or <( )), which ends the comment and so is a line break.
// PowerShell continues a line on a trailing backtick alone, so there every
// backslash-newline is left as typed and read as a line break, and a Windows
// path ending in a backslash never glues on the next line's command, in a
// string handed to or piped into bash too, though bash joins the pair there.
//
// What the rules do not stop, each a write that runs: a script's write
// (node -e, python3 -, perl -e, a heredoc fed to an interpreter or to bash,
// a script file run by path); a write through a variable the text does not
// bind, one set in an earlier call, in the environment or by read; and a
// write by a word off the list, or one a read word makes when spelled on
// purpose (sed's w command, awk's print >). The reading also misses a path
// the shell assembles past what it reads: a spelling the shell expands into
// docs/ (d{o,}cs/, find . -path '*docs*' -delete), a writer word with a
// directory prefix (/bin/rm), a directory switch off DIRECTORY_SWITCHES
// (git -C docs, make -C), and docs/ paths a writer takes from a file
// (xargs rm < .kit/list). For a read-only agent the readonly-agent guard
// still refuses some of these; an implementer's shows in the section's diff.
//
// Seven false refusals are accepted: git checkout -b docs/tidy, a branch name
// read as a path; cd docs && ls > ../.kit/list.txt, a relative redirect
// leaving docs/; a target expanding a kept name that lands outside docs/
// (slug=$(basename docs/plans/x.md .md); mkdir -p .kit/scratch/$slug); a kept
// name in single quotes, which does not expand (f=$(ls docs/x.md); rm '$f');
// a wrapper option on no list followed by a read word then a writer word
// (xargs --verb grep install after a pipeline naming docs/); a copy out of
// docs/ by a PowerShell writer cmdlet whose path follows a switch PS_SWITCHES
// does not name; and a copy whose last operand is a trailing option's value
// naming docs/ (rsync -a docs/ .kit/b --exclude docs/archive). The list is
// not closed.
//
// The tree the guard protects is the session project's own: a target is
// resolved and judged by containment against the git root at or above the
// session's working directory, so a docs/ segment outside the project is out
// of scope. A file tool's target placed inside that root is read on its path
// below the root. So is a redirect's target placed there and spelled as a plain
// word, save where the command's text names a directory switch, as told below.
// The first of these to match decides:
//   a. The path opens with the folder .kit, in any letter case: no docs/ write.
//   b. The path opens with the folder docs, in any letter case: a docs/ write.
//   c. The path holds a later folder spelled docs in lower case: a docs/ write.
//   d. Any other path: no docs/ write.
// A folder is a segment with a separator after it. So Docs/x.md and a
// worktree's .claude/worktrees/x/docs/a.md refuse, and a code file under
// tests/Pages/Docs/ and a scratch repository's docs/ under .kit/ run.
//
// A relative redirect word is placed twice, from the session's directory and
// from the root, and it runs only where both readings spare it. The second
// reading is there because the shell can stand at the root after a change of
// directory the command's text does not plainly name. The session's directory
// is the agent's own: on Claude Code 2.1.358, for an agent the Agent tool
// starts, the guard, the agent's shell and its file tools all read from the
// folder the agent was started in. That is not measured for an agent a Workflow
// starts or for a teammate. So echo a > docs/x.md refuses from a folder below
// .kit/, and echo a > Docs/a.cs refuses from src/, where a Write of that path
// runs. A file tool's target is placed once, from the session's directory.
//
// This rule leaves these classes of write open:
//   - A deeper folder named docs spelled with a capital letter. On a file system
//     that ignores letter case it opens the lower case folder, so
//     echo a > reporting/Docs/a.md reaches reporting/docs/.
//   - Any path below .kit/. The path's spelling is read and no link is followed,
//     so ln -s .. .kit/p; echo a > .kit/p/docs/x.md reaches the root docs/.
//   - Text an inner shell runs whose plain word an outer command rewrites, since
//     that text is read on its own words. So
//     echo .. | xargs -IX bash -c 'echo a > .kit/X/docs/x.md' reaches the root
//     docs/.
//   - A redirect run in a third folder, neither the session's directory nor the
//     root, which a shell stands in after a change of directory the guard does
//     not see. For example, it sits in a script the command sources
//     (. ./up.sh) or, in PowerShell, calls (./up.ps1), in PowerShell's bare
//     drive name (D:), in a name cut by an escape or a quote or joined to an
//     escape (c\d .., eval 'c""d ..', eval $'true\ncd ..'), or in the command
//     that starts an inner shell (env -C .. bash -c). From the folder above a root named repo,
//     echo a > repo/Docs/x.md reaches the root docs/ where letter case is
//     ignored, and where that root is itself below a .kit/ folder,
//     echo a > .kit/s/repo/docs/x.md reaches its docs/ from the folder that
//     holds that .kit/. From a folder below the root, echo a > .kit/docs/x.md reaches the docs/ under that folder's own
//     .kit/.
//
// Every other docs/ path in a shell command counts where it lies inside the
// root with a folder named docs at any depth in any letter case, .kit/
// included. Three kinds are read so. The first is a redirect's target that is
// no plain word. A plain word holds, after an optional drive letter and its
// colon, only ASCII letters, digits, ., _, - and separators, with * and ? after
// its last separator alone; it opens with no -, and holds no .. and no \ beside
// a /. Any other word can name another path than the one the guard places, so
// redirects to $(pwd)/Docs/x.md, .kit/*/docs/x.md and .kit/p/../docs/x.md
// refuse. The second is every target of a writer command, by rules 2 to 4: rm,
// touch, tee, mkdir, Set-Content and Remove-Item, a copy, a move, a link,
// New-Item, git, find, sed in place, and any verb behind another word. Such a
// command can write a place that none of its words names, so mv src/Docs .,
// Copy-Item -Recurse .kit/out/docs and Remove-Item ../* -Include Docs refuse,
// and so do rm .kit/p/docs/a.md and touch tests/Pages/Docs/a.cs.
// The third is a path that is no write's own target: one bound to a name, piped
// on, or named in a substitution or a heredoc body, since the shell can cut it
// into a path under the root's docs/
// (f=.kit/out/docs/x.md; cp $f ${f#.kit/out/}). So a write into .kit/ or a
// folder named Docs spelled in any of these ways still refuses.
//
// A target holding a $, a % or a backtick, or opening with a ~, cannot be
// placed before the shell runs. It is judged by its shape alone, a folder named
// docs at any depth in any letter case, in the root or out of it. So is every
// target in a command line that holds a directory switch as a word of its own:
// a cd, pushd, Set-Location or kin standing as any word of any command (a
// subshell, a brace group, after if, builtin or command, or in PowerShell's
// & { }), or a git -C, --git-dir or --work-tree. A curator's file write is the
// exception: an unresolved target refuses.
//
// A DIRECTORY_SWITCHES member named anywhere in a command's text, inside a word
// too, leaves every redirect of that command out of rules a to d, since the
// folder a later word is placed from is not known. Such a target inside the
// root counts with a folder named docs at any depth in any letter case. So
// cd..; echo a > Docs/x.md and eval 'cd ..'; echo a > Docs/x.md refuse from a
// folder below the root. A name with a letter, a digit, _ or - beside it is not
// read as a switch (--cd).
//
// A curator's file write is read against each checkout root that holds its
// target inside the session's tree. A checkout root is the git root at or
// above the session's working directory, or that directory where there is
// none, or a directory below it, at or above the target's folder, that holds
// a .git entry, a file or a folder. So a curator in a session launched above a
// worktree, a submodule or a clone writes that checkout's docs/ and .kit/ as a
// session launched inside it would. The guard reads the entry's presence and
// not its contents, so the three are admitted alike. A target outside the
// session's tree is read against each folder at or above it that holds a
// .git entry, up to 64 folders, and runs only where its path below such a
// folder opens with docs/, so a curator sent to a checkout elsewhere on disk
// writes that checkout's docs/ and not its .kit/, where other sessions keep
// state. A target whose path below the session's root holds a .git segment
// refuses too, inside docs/ and .kit/ as anywhere, and so does a target
// outside the session's tree whose whole resolved path holds one, so a
// curator writes no path that resolves to one holding a .git segment, a
// stream suffix on it included. The containment and the bound read the
// path's spelling and follow no link, so a linked folder is followed by the
// existence check and by the write.
//
// A checkout lists its further docs folders in .docs-roots at its root, one
// folder a line. The guard reads the file for a curator's file write alone,
// after the bound above has refused it at every checkout root inside the
// session's tree, and at each of those roots tests the target's path below
// that root against that root's own list. The list admits a target below a
// listed folder in any letter case, and never the folder itself. An entry is
// two to eight segments joined by single forward slashes, the last one docs in
// lower case, each opening and ending with an ASCII letter, a digit, a hyphen
// or an underscore and holding only those and dots. A file that is absent or
// unreadable, holds more than 4096 characters or 32 entries, or holds one line
// that is neither empty nor an entry is no list and admits nothing. A
// byte-order mark or a space at a line's end makes such a line. The curator
// cannot widen its own bound within a session: no list admits .docs-roots at
// the session's git root, and a nested root whose .docs-roots it can write lies
// in a folder it already writes. A later session started inside that nested
// root reads that file as its own root's list. The file is read as it stands on
// disk, committed or not. A target outside the session's tree takes no list.
//
// Nothing here reads `$` (runner.ts says why). The .git walk and the path
// arithmetic go through the LexHost hooks/index.ts builds, as the readonly
// guard's do.

import type { BeforeGuard, GuardCall, GuardContext } from "./runner";
import {
  CONTINUATION_CAP_ADVICE, CREATING_CMDS, DESTRUCTIVE_CMDS, GIT_VALUE_FLAGS, IN_WORD_PAIR_CAP, PS_CREATING, PS_DESTRUCTIVE, PS_WRITE, QUOTED_HEREDOC_INTRO,
  cmdletOperands, delimiterAdvice, delimiterWhat, exactMasker, exactReadingDiffers, excludedPairs, heredocBodies, heredocWalk, maskQuoted, memoized, nestedPayloads,
  offendingDelimiter, readUnderContinuations, repoRoot, segment, spliceContinuations, tokens, type DelimiterFault, type LexHost, type PairExclusion, type VerdictMemo,
} from "./readonly-agent";

type Span = { from: number; to: number };

// How many levels of command substitution the shell reading walks into, the
// bound the read-only guard's siblings use. Past it a substitution's text is
// judged by its docs/ paths alone, which refuses any it names.
const DEPTH_BOUND = 2;

// The most nested payloads a text's payloads are read deeper for; past it each
// is judged as one past DEPTH_BOUND, since a run of evals hands on a payload
// per eval holding the rest, and reading each costs the run's length cubed.
const PAYLOAD_CAP = 16;

// The tools the guard reads, as the kit's dispatch table routed it.
const DOCS_WRITE_TOOLS: ReadonlySet<string> = new Set(["Write", "Edit", "MultiEdit", "Bash", "PowerShell"]);

// docs-curator is the one subagent allowed to curate docs/, matched by suffix
// so a plugin-namespaced id ("grimoire:docs-curator") still resolves. Its
// file writes are bounded to the docs/ and .kit/ folders at a checkout root in
// the session's tree, with the docs folders that root lists, and to the docs/
// folder at a checkout root outside it, and a path holding a .git segment is
// refused there too.
function isCurator(t: string): boolean {
  return /(^|[:/])docs-curator$/i.test(t);
}

// A user-launched background session presents as the bare catch-all "claude"
// agent type. It is the main session of its job, so it authors plan docs like
// any main session. Exact match only: namespaced ids and named types stay
// governed, and a deliberately dispatched catch-all "claude" agent shares the
// type and so also passes.
function isBackgroundMain(t: string): boolean {
  return /^claude$/i.test(t);
}

// A filesystem path that points inside a docs/ directory, absolute or
// relative, with Windows or POSIX separators. "mydocs/" does not match.
export function targetsDocs(s: unknown): boolean {
  return /(^|[\\/])docs[\\/]/i.test(String(s || ""));
}

// True when a path below the session's root is a docs/ write, by the rule the
// header states as a to d. `rel` is relative to that root, with
// Windows or POSIX separators and its . and .. segments already resolved.
export function opensGuardedDocs(rel: string): boolean {
  if (/^\.kit[\\/]/i.test(rel)) return false;
  return /^docs[\\/]/i.test(rel) || /[\\/]docs[\\/]/.test(rel);
}

// The characters of a word that names one path as it is spelled: an optional
// drive letter and its colon, folders of ASCII letters, digits, _, . and -, and
// a last segment that may hold * and ? too. A glob in a folder is left out,
// since it can match .. or no folder at all (.kit/.?/docs/x.md, **/Docs/x.md).
const PLAIN_WORD = /^(?!-)(?:[A-Za-z]:)?(?:[\w.-]*[\\/])*[\w.*?-]*$/;

// True when a shell word is a path and nothing else, so the file the shell
// opens is the one the guard places. The pattern names what such a word may
// hold, so a character it does not name, a space or a letter outside ASCII
// among them, makes the word no plain one. Nor is a word plain where it holds a
// .., or a \ beside a /, since a \ is a separator in one shell and not in
// another.
function plainWord(w: string): boolean {
  return PLAIN_WORD.test(w) && !w.includes("..") && !(w.includes("\\") && w.includes("/"));
}

// The docs-curator's bound, read on a path relative to a checkout root: it
// opens with docs/ or .kit/. A docs or .kit folder further down from that
// root is outside, since an allow shape stays narrow where a refuse shape may
// be wide.
function opensCuratorBound(rel: unknown): boolean {
  return /^(?:docs|\.kit)[\\/]/i.test(String(rel || ""));
}

// The file at a checkout root that lists its further docs folders, and the
// most characters and entries a list holds.
const DOCS_ROOTS_FILE = ".docs-roots";
const DOCS_ROOTS_MAX_CHARS = 4096;
const DOCS_ROOTS_MAX_ENTRIES = 32;

// An entry of that file, by the rule the header states. No segment it admits
// opens with a dot, is .., or ends in a dot or a space.
const DOCS_ROOTS_ENTRY = /^(?:[A-Za-z0-9_-](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?\/){1,7}docs$/;

// True when `rel`, a path relative to a checkout root, lies below a folder
// that `text`, that root's .docs-roots, lists. A null text, one over either
// bound, and one holding a line that is neither empty nor an entry each list
// nothing. An entry's dots are its only characters a pattern reads specially.
function opensListedDocs(rel: string, text: string | null): boolean {
  if (text === null || text.length > DOCS_ROOTS_MAX_CHARS) return false;
  const entries = text.split("\n").map((line) => line.replace(/\r$/, "")).filter((line) => line !== "");
  if (entries.length > DOCS_ROOTS_MAX_ENTRIES || !entries.every((entry) => DOCS_ROOTS_ENTRY.test(entry))) return false;
  const below = rel.replace(/\\/g, "/");
  return entries.some((entry) => new RegExp(`^${entry.replace(/\./g, "\\.")}/`, "i").test(below));
}

// True when a path holds a segment that is .git in any letter case: the path
// relative to the session's root for a target inside it, and the resolved
// absolute path for a target outside it. The segment is matched with or
// without trailing dots and spaces, which
// Windows may drop when it opens a name, so .GIT. and ".git " can open
// .git, and with or without a stream suffix that a colon opens. The last
// segment counts: a file named .git points git at a folder elsewhere. The
// test reads the spelling alone and asks the host nothing: a name with a
// stream suffix is in the spelling and is refused, and a short name (git~1)
// is not and is not caught.
function holdsGitSegment(rel: string): boolean {
  return /(?:^|[\\/])\.git[. ]*(?:[:\\/]|$)/i.test(rel);
}

// A target resolved against the directory the write runs in, with the
// alternate spellings of an absolute path normalized first: a \\?\
// extended-length prefix on a drive path is stripped, and on a Windows host
// the Git-Bash form /<drive>/<rest> becomes <drive>:/<rest>. Null for a path
// that cannot be resolved before the shell runs (a variable, a home-relative
// path), which the caller judges by shape alone.
function resolveTarget(raw: unknown, base: string, host: LexHost): string | null {
  let s = String(raw || "").trim().replace(/^["']|["']$/g, "");
  if (!s) return null;
  if (/^\\\\\?\\[A-Za-z]:/.test(s)) s = s.slice(4);
  if (host.path.sep === "\\" && /^\/[A-Za-z]\//.test(s)) s = `${s[1]}:${s.slice(2)}`;
  if (/[$%`]/.test(s) || s.startsWith("~")) return null;
  try {
    return host.path.resolve(base, s);
  } catch {
    return null;
  }
}

// Judges whether a path is a docs/ write in the project tree. `own` marks a
// target the write itself opens: "file" a file tool's, and "redirect" a shell
// redirect's spelled as a plain word.
type DocsJudge = (raw: unknown, own?: "file" | "redirect") => Promise<boolean>;

// The judge for one call: true when a target is a docs/ write in the project
// tree this guard protects. With a cwd to place it against, a path resolving
// outside the git root at or above that cwd is out of scope whatever
// segments it contains. A path inside it is judged on the root-relative
// remainder, by `opensGuardedDocs` where `own` is set and by `targetsDocs`
// where it is not. A "redirect" is placed a second time, from the git root, and
// counts where either reading says so, since the shell can stand at the root
// after a directory change the command's text does not plainly name. A plain
// word holds no .., so a relative one placed from the cwd stays in the root and
// both readings are made, save one that names another drive (C:docs/x.md),
// which lands outside the root. An absolute one is placed the same both times. Without a cwd, or for an unresolvable target,
// `targetsDocs` judges the raw text by its shape. The git root is found once
// per call, at the first target that needs it. `shape` is a caller's own test,
// which stands in for each of these: the curator's call passes the curator's
// bound, and its judge reads true for a target inside that bound in the
// project tree.
// `nested` is set by the curator's file write alone. With it, a target inside
// the git root that the shape refuses there is read again against each nested
// checkout root that holds it, by `opensAtNestedRoot`. Without it the judge
// reads the one root, and a target the shape admits at the git root takes no
// further check either way. `found` is the git root where the caller has
// already walked to it, so the judge does not walk again.
function guardedDocsJudge(cwd: string | null, host: LexHost, shape: ((s: unknown) => boolean) | null = null, nested = false, found: Promise<string> | null = null): DocsJudge {
  const unplaced = shape ?? targetsDocs;
  let root: Promise<string> | null = found;
  return async (raw, own) => {
    if (!cwd) return unplaced(raw);
    const resolved = resolveTarget(raw, cwd, host);
    if (resolved === null) return unplaced(raw);
    root ??= repoRoot(cwd, host);
    const rel = host.path.relative(await root, resolved);
    if (host.path.isAbsolute(rel) || /^\.\.(?:[\\/]|$)/.test(rel)) return false;
    const inside = shape ?? (own ? opensGuardedDocs : targetsDocs);
    if (own === "redirect" && inside(host.path.relative(await root, resolveTarget(raw, await root, host) ?? resolved))) return true;
    return inside(rel) || (nested && (await opensAtNestedRoot(await root, resolved, host, inside)));
  };
}

// True when `resolved`, a path inside `root`, passes `shape`, handed the path
// relative to a nested checkout root that holds it and that root's own path. A
// nested checkout root is a directory below `root`, at or above the target's
// parent folder, that holds a .git entry, a file or a folder alike. Every such
// directory is read and not the nearest alone, so a docs/ folder that is
// itself a checkout does not hide the checkout root above it. The walk goes
// from the target's parent folder upward, stops below `root`, and looks at no
// more than 64 folders, the bound `repoRoot` walks to, so a target deeper than
// that below a nested root reads false. An existence check that fails counts
// as no .git entry in that folder.
async function opensAtNestedRoot(root: string, resolved: string, host: LexHost, shape: (rel: string, at: string) => boolean | Promise<boolean>): Promise<boolean> {
  const path = host.path;
  let cur = path.dirname(resolved);
  for (let i = 0; i < 64; i++) {
    const below = path.relative(root, cur);
    if (below === "" || path.isAbsolute(below) || /^\.\.(?:[\\/]|$)/.test(below)) break;
    let holds = false;
    try { holds = await host.exists(path.join(cur, ".git")); } catch { holds = false; }
    if (holds && (await shape(path.relative(cur, resolved), cur))) return true;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return false;
}

// True when `resolved`, a path outside the session's root, opens with docs/
// and a separator read relative to a checkout root that holds it: a folder at
// or above the target's parent folder that holds a .git entry, a file or a
// folder alike. Every such folder is read and not the nearest alone, as
// `opensAtNestedRoot` reads them, so a file anywhere under a checkout's docs/
// is admitted, a checkout nested in that folder included. .kit/ is not
// admitted here, since other sessions keep state files in their .kit/
// folders. The walk goes from the target's parent folder upward to the
// filesystem's root and looks at no more than 64 folders, the bound
// `repoRoot` walks to. An existence check that fails counts as no .git entry
// in that folder. A path opening with two separators reads false before any
// existence check: a network location (`\\host\share`, `//host/share`, a
// `\\?\UNC\` or `\\.\UNC\` path), whose stat makes the machine authenticate
// outbound to the host the target names and wait for the connection's
// timeout, and with it any other `\\?\` or `\\.\` device path. The pattern
// is namesNetworkShare's in hooks/compaction.ts, and it is tested only where
// the host's separator is a backslash, since on a POSIX host a path opening
// with two slashes is a local one. The curator's file write alone calls it.
async function opensDocsAtOutsideRoot(resolved: string, host: LexHost): Promise<boolean> {
  const path = host.path;
  if (path.sep === "\\" && /^[\\/]{2}/.test(resolved)) return false;
  let cur = path.dirname(resolved);
  for (let i = 0; i < 64; i++) {
    let holds = false;
    try { holds = await host.exists(path.join(cur, ".git")); } catch { holds = false; }
    if (holds && /^docs[\\/]/i.test(path.relative(cur, resolved))) return true;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return false;
}

// The judge for every target in a command line that changes directory: the
// directory a target is reached from is not known before the shell runs, so
// the shape alone decides.
const SHAPE_JUDGE: DocsJudge = async (raw) => targetsDocs(raw);

// The command words that change the directory later commands run in, lowercased.
const DIRECTORY_SWITCHES: ReadonlySet<string> = new Set([
  "cd", "pushd", "popd", "chdir", "set-location", "sl", "push-location", "pop-location",
]);

// A DIRECTORY_SWITCHES member anywhere in a text, inside a word too: cd.., \cd,
// try{cd and eval 'cd ..'. The bounds keep it from matching inside a longer
// name (abcd.md).
const SWITCH_IN_TEXT = new RegExp(`(?<![\\w-])(?:${[...DIRECTORY_SWITCHES].join("|")})(?![\\w-])`, "i");

// The find primaries that delete, run a command, or write a file.
const FIND_WRITE_PRIMARIES: ReadonlySet<string> = new Set([
  "-delete", "-exec", "-execdir", "-ok", "-okdir", "-fprint", "-fprint0", "-fprintf", "-fls",
]);

// True when an argument is the long flag `full` or an abbreviation of it of
// three characters or more, with or without an =value.
function longFlag(arg: string, full: string): boolean {
  const name = arg.split("=")[0];
  return name.length >= 3 && name.startsWith("--") && full.startsWith(name);
}

// The xargs options whose next word is their value where the option stands
// apart from it, the read-only guard's own list at its xargs reading.
const XARGS_VALUE_OPTIONS = /^-(?:n|I|P|L|d|E|s|a)$/;

// True when a simple command's words run sed or awk in place, the one
// reading of in-place the docs-write guard and the inplace-rewrite guard
// share: sed with an i anywhere in a short-flag cluster (-i, -i.bak, -ni) or
// any spelling of --in-place, its =suffix and a three-character abbreviation
// (--in-pl) included; awk or gawk with -i, -l, --include or --load, likewise
// abbreviated, or an operand whose last path element is inplace or
// inplace.awk. The verb is the first word, or, where the first word is
// xargs, the first word after xargs's own short options, so xargs sed -i
// reads as sed -i. A long option whose value stands apart (--max-args 1) ends
// the step early and reads false, and a guard that finds the verb's own
// command position, as inplace-rewrite does, catches that call there. Any
// other verb reads false: the > redirect test the docs-write
// guard holds awk to is a redirect check and stays with its caller.
export function inPlaceRewrite(words: readonly string[]): boolean {
  let k = 0;
  if ((words[0] ?? "").toLowerCase() === "xargs") {
    k = 1;
    while (k < words.length && words[k].startsWith("-")) k += XARGS_VALUE_OPTIONS.test(words[k]) ? 2 : 1;
  }
  const verb = (words[k] ?? "").toLowerCase();
  const args = words.slice(k + 1);
  switch (verb) {
    case "sed":
      return args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith("--in-place") || longFlag(a, "--in-place"));
    case "awk":
    case "gawk":
      return args.some((a) => /^-[il]/.test(a) || a.startsWith("--include") || a.startsWith("--load")
        || longFlag(a, "--include") || longFlag(a, "--load") || /(^|[\\/])inplace(\.awk)?$/.test(a));
    default:
      return false;
  }
}

// The characters a docs/ path cannot run across inside one word, so a path
// standing inside a program text (python -c "open('docs/x.md','w')"), after an
// = (of=docs/x.md) or after a : (-FilePath:docs/x.md, HEAD:docs/x.md) is read
// as a path of its own.
const PATH_BREAK = /[\s"'`(),;=<>|&{}[\]:]+/;

// A path ending at a directory named docs (docs, docs/, other/docs\), which
// names the directory itself rather than a path inside it. Only a whole word,
// an option's value or an assignment's value is read this way: a piece split
// out of a word (the DOCS in a commit title "DOCS: X.") is prose as often as
// a path.
const DOCS_DIR = /(^|[\\/])docs[\\/]*$/i;

// The docs/-shaped paths a word carries: the word whole where it is a path
// inside a docs directory or names the directory itself, and each piece of it
// between PATH_BREAK characters where that piece is a path inside a docs
// directory, its separator after docs included. An option word's value is
// read as a word of its own: the text after its first = or :
// (--target-directory=docs, -Path:docs), and for a single-dash word the text
// after an option letter, since short options cluster (-tdocs, -rtdocs,
// -xCdocs, -odocs/x.md). Such a value starts with docs only as the last four
// letters of the word's leading run of letters, so that one place is read,
// once, and a glued argument (-m"Update docs") is not read as a value. An
// assignment word (d=docs, or PowerShell's $d=docs) has its text after the
// first = read as a value the same way.
function docsPathsIn(word: string): string[] {
  const found = new Set<string>();
  if (targetsDocs(word) || DOCS_DIR.test(word)) found.add(word);
  for (const p of word.split(PATH_BREAK)) if (targetsDocs(p)) found.add(p);
  const assign = word.match(/^\$?[A-Za-z_][A-Za-z0-9_]*=/);
  if (assign) {
    const v = word.slice(assign[0].length);
    if (targetsDocs(v) || DOCS_DIR.test(v)) found.add(v);
  }
  if (word.startsWith("-")) {
    const values: string[] = [];
    const sep = word.search(/[=:]/);
    if (sep >= 0) values.push(word.slice(sep + 1));
    if (word[1] !== "-") {
      const letters = (word.match(/^-[A-Za-z]*/) || ["-"])[0];
      if (letters.length >= 6 && letters.slice(-4).toLowerCase() === "docs") values.push(word.slice(letters.length - 4));
    }
    for (const v of values) if (targetsDocs(v) || DOCS_DIR.test(v)) found.add(v);
  }
  return [...found];
}

// One simple command of a shell line: its words in order, with each word's
// span and whether it is an input redirect's operand or opens with an unquoted
// NAME=, the shape bash reads as an assignment whatever the value's quoting;
// its output redirects' targets, with each one's span and whether it is a
// descriptor duplication's, its operator ending in & (>&2, 2>&1); the quoted
// heredoc bodies it receives, its pipeline, and the span of the line it covers.
type SimpleCommand = {
  words: string[]; spans: Span[]; inputs: boolean[]; assignments: boolean[]; outputs: string[]; outSpans: Span[]; duplicates: boolean[]; bodies: string[]; pipeline: number; from: number; to: number;
};

// The heredoc introductions the reading took a data body for, each mapped
// from the index of its << to the index of its body in `bodies`. The
// introduction pattern is `heredocBodies`'s own, `QUOTED_HEREDOC_INTRO`, read
// on the same text through `maskAt`, the reading's own mask, and its four
// skips are too, so an introduction the reading passed over owns no body: one
// standing in a quoted span or a substitution, where the mask is NUL or the
// substitution sentinel, one inside a body in `passed`, one with an empty
// delimiter, or one with no line after it. Under the legacy reading, `exact`
// null, `passed` is `bodies` and `maskAt` reads the body-blind mask. Under
// the exact reading `maskAt` is the exact masker's own view, on which a
// comment position reads as NUL, so an introduction inside a comment owns no
// body; `passed` holds the walk's data and live bodies; and the walk's two
// further skips apply, a << inside an arithmetic (( )), the shift bash reads,
// and a << whose first < is escaped by a backslash, with the line after the
// introduction ending at the first newline the mask leaves standing, as the
// walk's body start does. Each skip reads only local text: the introductions
// come in order and `passed` is sorted by start, so one index walks the
// bodies once, and a line break's continuation is judged by the backslashes
// just before it.
type ExactIntroRules = { passed: readonly Span[]; arithOpenAt(i: number): boolean };
function bodyIntros(cmd: string, maskAt: (i: number) => string, bodies: readonly Span[], exact: ExactIntroRules | null): Map<number, number> {
  const owners = new Map<number, number>();
  const intro = new RegExp(QUOTED_HEREDOC_INTRO, "g");
  const passed = exact === null ? bodies : exact.passed;
  let next = 0;
  let inside = 0;
  let m: RegExpExecArray | null;
  while ((m = intro.exec(cmd)) !== null && next < bodies.length) {
    const at = m.index;
    const mk = maskAt(at);
    if (mk === "\x00" || mk === "\x02") continue;
    while (inside < passed.length && passed[inside].to <= at) inside++;
    if (inside < passed.length && at >= passed[inside].from) continue;
    if ((m[2] ?? m[3]) === "") continue;
    if (exact !== null) {
      let bs = 0;
      while (at - bs - 1 >= 0 && cmd[at - bs - 1] === "\\") bs++;
      if (bs % 2 === 1 || exact.arithOpenAt(at)) continue;
    }
    let nl = cmd.indexOf("\n", at + m[0].length);
    while (nl >= 0) {
      let k = nl;
      while (k > 0 && cmd[k - 1] === "\\") k--;
      if ((nl - k) % 2 === 0 && (exact === null || maskAt(nl) === "\n")) break;
      nl = cmd.indexOf("\n", nl + 1);
    }
    if (nl < 0) continue;
    owners.set(at, next++);
  }
  return owners;
}

// The simple commands of a masked command line, walked one `segment` at a
// time. A segment ends at a separator, a pipe, a redirect or a line break; at
// a redirect the command goes on, and the first word after a >, >>, >|, &> or
// >& is an output target, a descriptor duplication's where the operator ends
// in &, while the word after a < or << is an operand, marked as an input
// redirect's. A word's span is its run on the mask, where a quoted run blanks
// its inside and a substitution is one sentinel run, or the whole piece where
// the masked piece splits into a different count of words than the piece. A
// word is an assignment where its masked run, a first word's past a leading (,
// opens with NAME=, under the same alignment, so f="x" and (f=x are and 'x=y'
// and "x"=y are not. A single | or |& ends the command and keeps its pipeline,
// and so does a line break whose next non-blank character is such a |; every
// other cut ends both, except that an empty command after a pipe (the blank
// space and line breaks a trailing | continues across) keeps it. A
// quoted-delimiter heredoc body is stepped over as shell text and handed to
// the command whose << `intros` maps to it.
function simpleCommands(cmd: string, masked: string, bodies: readonly Span[], intros: ReadonlyMap<number, number>): SimpleCommand[] {
  const out: SimpleCommand[] = [];
  const n = cmd.length;
  let pipeline = 0;
  const fresh = (at: number): SimpleCommand => ({ words: [], spans: [], inputs: [], assignments: [], outputs: [], outSpans: [], duplicates: [], bodies: [], pipeline, from: at, to: at });
  let cur = fresh(0);
  let pending: "out" | "dup" | "in" | null = null;
  let afterPipe = false;
  const owners: SimpleCommand[] = [];
  const close = (at: number, pipe: boolean) => {
    const empty = !cur.words.length && !cur.outputs.length;
    if (!empty) out.push(cur);
    const keep = pipe || (empty && afterPipe);
    if (!keep) pipeline++;
    afterPipe = keep;
    cur = fresh(at);
    pending = null;
  };
  // The index of the | a line break at `at` continues into, or -1. The blank
  // run last scanned is kept, so a break inside it reads the run's end
  // without walking it again, and a run of blank lines is walked once.
  let blankFrom = -1;
  let blankTo = -1;
  const pipeAfterBreak = (at: number): number => {
    if (b < bodies.length && bodies[b].from === at) return -1;
    if (at < blankFrom || at > blankTo) {
      let k = at;
      while (k < n && /[ \t\n]/.test(masked[k])) k++;
      blankFrom = at;
      blankTo = k;
    }
    const k = blankTo;
    return masked[k] === "|" && masked[k + 1] !== "|" ? k : -1;
  };
  let b = 0;
  let p = 0;
  while (p < n) {
    while (b < bodies.length && bodies[b].to <= p) b++;
    if (b < bodies.length && p >= bodies[b].from) {
      owners[b]?.bodies.push(cmd.slice(bodies[b].from, bodies[b].to));
      p = bodies[b].to;
      close(p, false);
      continue;
    }
    let piece = segment(cmd, masked, p);
    const next = b < bodies.length && bodies[b].from < p + piece.length ? bodies[b] : null;
    if (next) piece = piece.slice(0, next.from - p);
    const end = p + piece.length;
    const words = tokens(piece);
    const runs = [...masked.slice(p, end).matchAll(/\S+/g)];
    const spelled = runs.map((m) => m[0]);
    words.forEach((word, i) => {
      const at = spelled.length === words.length ? { from: p + (runs[i].index ?? 0), to: p + (runs[i].index ?? 0) + spelled[i].length } : { from: p, to: end };
      if (pending === "out" || pending === "dup") {
        cur.outputs.push(word);
        cur.outSpans.push(at);
        cur.duplicates.push(pending === "dup");
      } else {
        cur.words.push(word);
        cur.spans.push(at);
        cur.inputs.push(pending === "in");
        cur.assignments.push(spelled.length === words.length && ASSIGNMENT_WORD.test(cur.words.length === 1 ? spelled[i].replace(/^\(+/, "") : spelled[i]));
      }
      pending = null;
    });
    cur.to = end;
    if (next || end >= n) {
      close(end, false);
      p = end;
      continue;
    }
    const c = masked[end];
    let q = end + 1;
    const pipeAt = c === "\n" ? pipeAfterBreak(q) : -1;
    if (c === ">" || (c === "&" && masked[q] === ">")) {
      while (q < n && /[>|&]/.test(masked[q])) q++;
      pending = masked[q - 1] === "&" ? "dup" : "out";
    } else if (c === "<") {
      const owned = intros.get(end);
      if (owned !== undefined) owners[owned] = cur;
      while (q < n && /[<-]/.test(masked[q])) q++;
      pending = "in";
    } else if (c === "|" && masked[end - 1] !== "|" && masked[q] !== "|") {
      if (masked[q] === "&") q++;
      close(q, true);
    } else if (pipeAt >= 0) {
      q = pipeAt;
    } else {
      close(q, false);
    }
    p = q;
  }
  close(n, false);
  return out;
}

// The writer words, compared in lower case: the read-only guard's lists of
// commands and cmdlets that destroy, create or write a file, less chmod,
// which changes no content, and the words this guard adds. Set-Content's
// alias sc stays out, for the reason readonly-agent.ts gives beside PS_WRITE.
// sed, gsed, awk, gawk, perl, ruby, git and find write only under a
// condition, which `writerOf` reads.
export const DOCS_WRITE_COMMANDS: ReadonlySet<string> = new Set(
  [...DESTRUCTIVE_CMDS, ...CREATING_CMDS.filter((w) => w !== "chmod"), ...PS_WRITE, ...PS_DESTRUCTIVE, ...PS_CREATING,
    "tee", "mkdir", "md", "ln", "dd", "install", "rsync", "shred", "unlink", "patch", "xcopy", "robocopy"].map((w) => w.toLowerCase()),
);

// The writer words whose target is their destination, as `writerOf` reads it.
const COPY_WORDS: ReadonlySet<string> = new Set(["cp", "install", "rsync", "ln", "copy-item", "cpi", "copy", "xcopy", "robocopy"]);

// The PowerShell writer cmdlets rule 3 reads; `writerOf` adds the aliases.
const PS_WRITERS: ReadonlySet<string> = new Set([...PS_WRITE, ...PS_DESTRUCTIVE, ...PS_CREATING].map((w) => w.toLowerCase()));

// The parameters cmdletOperands in readonly-agent.ts reads by full name, its
// PS_VALUE_PARAMS first; a shortened name is read as the first one it begins.
const PS_PARAM_NAMES = ["encoding", "value", "delimiter", "filter", "include", "exclude", "itemtype", "name", "newname", "width", "inputobject", "stream", "filepath", "path", "literalpath", "destination"];

// The writer cmdlets' switch parameters, after which a path is the cmdlet's.
const PS_SWITCHES = ["force", "recurse", "whatif", "confirm", "verbose", "debug", "passthru", "nonewline", "noclobber", "append", "asbytestream", "container"];

// The words a command word is read past, each with options of its own.
const WRAPPERS: ReadonlySet<string> = new Set(["xargs", "env", "command", "builtin", "exec", "nohup", "time", "sudo"]);

// Each wrapper's options by its manual (xargs --help, env --help, bash's help
// exec and help command, the GNU time and sudo(8) pages): those taking the
// next word as a value, then the switches taking none; builtin takes none.
// One glued to its value takes none, and one on neither is read both ways:
// the next word is the command word where it leads a writer, and is skipped
// as the value only where the word after it does. env -S's value is its words.
const WRAPPER_OPTIONS: Readonly<Record<string, readonly [RegExp, RegExp]>> = {
  xargs: [/^(?:-[aEdILnPs]|--(?:arg-file|delimiter|max-lines|max-args|max-procs|max-chars|process-slot-var))$/, /^(?:-[0eiloprtx]|--(?:null|eof|replace|open-tty|interactive|no-run-if-empty|show-limits|verbose|exit|help|version))$/],
  env: [/^(?:-[uCS]|--(?:unset|chdir|split-string))$/, /^(?:-[i0v]?|--(?:ignore-environment|null|debug|block-signal|default-signal|ignore-signal|list-signal-handling|help|version))$/],
  command: [/^$/, /^-[pvV]+$/],
  exec: [/^-a$/, /^-[cl]+$/],
  nohup: [/^$/, /^--(?:help|version)$/],
  time: [/^(?:-[fo]|--(?:format|output))$/, /^(?:-[apqvV]|--(?:append|portability|quiet|verbose|help|version))$/],
  sudo: [/^(?:-[CDgpRrTtUu]|--(?:close-from|chdir|group|host|prompt|chroot|role|command-timeout|type|other-user|user))$/,
    /^(?:-[ABbEeHiKklNnPSsVv]|--(?:askpass|bell|background|preserve-env|edit|set-home|login|remove-timestamp|reset-timestamp|list|no-update|non-interactive|preserve-groups|stdin|shell|validate|help|version))$/],
};

// True when a word leads a writer: a writer word, or one that writes only
// under a condition `writerOf` reads.
const leadsWriter = (w = ""): boolean => DOCS_WRITE_COMMANDS.has(w.toLowerCase()) || /^(?:sed|gsed|awk|gawk|perl|ruby|git|find)$/i.test(w);

// The git subcommands that write the work tree.
const GIT_WRITE_SUBCOMMANDS: ReadonlySet<string> = new Set(["rm", "mv", "checkout", "restore", "clean", "apply"]);

// The find primaries that run a command, which write where that command does.
const FIND_RUN_PRIMARIES = /^-(?:exec|execdir|ok|okdir)$/;

// A writer's targets, whether it takes them from the pipe, and the words its
// targets are cut from, where they are cut out of option words.
type Writer = { targets: string[]; piped: boolean; words?: string[] };

// Where the value of a copy word's own target option stands, or null, by its
// word's index and its start past a name glued to it: cp's, install's and
// ln's -t (apart, glued or clustered, -rtdocs) or --target-directory, and the
// -Destination of Copy-Item, cpi, copy or cp, cut to three letters or more.
function copyTarget(verb: string, args: readonly string[]): { at: number; from: number } | null {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const name = a.split(":")[0].toLowerCase();
    const short = /^-[A-Za-z]*?t(.*)$/.exec(a);
    const from = /^(?:copy-item|cpi|copy|cp)$/.test(verb) && name.length >= 3 && "-destination".startsWith(name) ? a.indexOf(":") + 1
      : !/^(?:cp|install|ln)$/.test(verb) ? -1 : longFlag(a, "--target-directory") ? a.indexOf("=") + 1 : short && a[1] !== "-" ? a.length - short[1].length : -1;
    if (from > 0 && from < a.length) return { at: i, from };
    if (from >= 0) return i + 1 < args.length ? { at: i + 1, from: 0 } : null;
  }
  return null;
}

// The perl and ruby switch letters a short option cluster is read past. A
// letter left out, i, e and E aside, takes the rest of the cluster as its
// value (-MEncode, -rdate), and so does i, as a backup suffix (-pie).
const SCRIPT_SWITCHES = /[0-9ABGHJLNOPQRSTUVWXYZabcdfghjklnopqstuvwyz]*/.source;
const SCRIPT_IN_PLACE = new RegExp(`^-${SCRIPT_SWITCHES}i`);
const SCRIPT_PROGRAM = new RegExp(`^-${SCRIPT_SWITCHES}[eE]$`);

// The words after perl or ruby less one, the word after the first word that
// holds an e or E, where that first word is a SCRIPT_PROGRAM cluster. No
// program stands before that cluster, so the word after it is the program
// text or, where the cluster is the value of a switch before it (-I -e),
// another switch or the script: never a file the call writes, where the shell
// passes it as the one word typed. A word the shell expands into a program
// and a file (-e {1,docs/x.md}) runs unread. ruby's -E takes an encoding,
// which is no such file either. Where an earlier word holds an e, it may be
// the program glued to its switch (-e1 -I -e docs/x.md), so every word stays
// a target. So does every word where the first word with no hyphen, a -- or a
// lone - stands before the cluster, since what follows may be the script's
// files. So a program text naming docs/ still refuses behind such a word
// (perl -pi.save -e, perl -I lib -pi -e), and so does a second -e's text.
function withoutProgramText(args: readonly string[]): string[] {
  const end = args.findIndex((a) => !a.startsWith("-") || a === "-" || a === "--");
  const at = args.findIndex((a) => /e/i.test(a));
  return at < 0 || (end >= 0 && end < at) || !SCRIPT_PROGRAM.test(args[at]) ? args.slice() : args.filter((_, i) => i !== at + 1);
}

// The writer a simple command's words make, or null, by rules 2 to 4 of the
// header, with a leading ( or { taken off each word read up to the command
// word, a word so emptied and a function keyword with its name read past,
// and a wrapper's options read by WRAPPER_OPTIONS. A copy word's target is
// its copyTarget value; else xcopy's and robocopy's second operand past their /switches,
// robocopy's source too under /MOV or /MOVE, and every operand where under two
// stand, since a one-segment path (/src) reads as a switch; else its last
// operand and the last one no option word precedes. A target cut from an
// option word (of=, -tdocs) holds that word's substitutions, which the caller
// reads. `ps` marks a text read as PowerShell; a path-shaped word is as
// looksLikePath reads one. `inFind` marks a find's run
// primary's command, where a nested find is no writer: the outer scan reads
// its primaries, and reading them again per level costs twice per level.
function writerOf(all: readonly string[], ps: boolean, inFind = false): Writer | null {
  const words = all.slice();
  let k = 0;
  let wrapper = "";
  while (k < words.length) {
    const w = (words[k] = words[k].replace(/^[({]+/, ""));
    if (w === "" || LINE_LEADERS.has(w) || ASSIGNMENT_WORD.test(w)) k++;
    else if (FUNCTION_WORD.test(w)) k += 2;
    else if (WRAPPERS.has(w.toLowerCase())) { wrapper = w.toLowerCase(); k++; }
    else if (wrapper === "env" && /^(?:-S|--split-string)$/.test(w)) words.splice(k, 2, ...tokens(words[k + 1] ?? ""));
    else if (wrapper && w.startsWith("-")) {
      const [value, flag] = WRAPPER_OPTIONS[wrapper] ?? [/^$/, /^$/];
      const name = w.replace(/^(--[^=]+)=.*$/, "$1");
      k += flag.test(name) || (name !== w && value.test(name)) ? 1 : value.test(w) ? 2 : leadsWriter(words[k + 1]) || !leadsWriter(words[k + 2]) ? 1 : 2;
    } else break;
  }
  const xargs = words.slice(0, k).some((w) => w.toLowerCase() === "xargs");
  const verb = (words[k] ?? "").toLowerCase();
  if (inFind && verb === "find") return null;
  const args = words.slice(k + 1);
  const operands = args.filter((a) => !a.startsWith("-") && !DESCRIPTOR.test(a));
  let depth = 0;
  const own = args.filter((a) => { if (!depth && !/^(?:-\w+:)?\{/.test(a)) return true; depth += a.split("{").length - a.split("}").length; return false; });
  const { named, positional } = cmdletOperands(own.map((a) => { const m = /^-([A-Za-z]+)(:.*)?$/.exec(a); const p = m ? PS_PARAM_NAMES.find((n) => n.startsWith(m[1].toLowerCase())) : undefined; return m && p ? `-${p}${m[2] ?? ""}` : a; }));
  // The cmdlet's own path: its first word, a path-shaped word after a word that
  // is no parameter, after one glued to its value or after a PS_SWITCHES
  // switch, or a -Path, -LiteralPath or -FilePath value, named whole or
  // shortened; a script block is none.
  const owns = own.some((a, i) => positional.includes(a) && !DESCRIPTOR.test(a) && (i === 0 || (/[\\/]|^\.|\.[A-Za-z0-9]{1,8}$/.test(a)
    && (!own[i - 1].startsWith("-") || own[i - 1].includes(":") || PS_SWITCHES.some((n) => n.startsWith(own[i - 1].slice(1).toLowerCase())))))) || named.path || named.literalpath || named.filepath;
  const piped = xargs || ((PS_WRITERS.has(verb) || (ps && /^(?:rm|mv|cp|rmdir)$/.test(verb))) && !/^(?:out-file|tee-object)$/.test(verb) && !owns);
  if (verb === "xcopy" || verb === "robocopy") {
    const paths = operands.filter((a) => !/^\/[A-Za-z]+\+?(?::.*)?$/.test(a));
    return { targets: paths.length < 2 ? operands : verb === "robocopy" && args.some((a) => /^\/mov(?:e)?$/i.test(a)) ? paths.slice(0, 2) : paths.slice(1, 2), piped: false };
  }
  if (COPY_WORDS.has(verb)) {
    const own = copyTarget(verb, args);
    const free = args.filter((a, i) => !a.startsWith("-") && !DESCRIPTOR.test(a) && !/^-[^=]*$/.test(args[i - 1] ?? ""));
    return own !== null ? { targets: [args[own.at].slice(own.from)], words: [args[own.at]], piped: false } : { targets: [...operands.slice(-1), ...free.slice(-1)], piped };
  }
  if (verb === "dd") { const of = args.filter((a) => /^of=/i.test(a)); return { targets: of.map((a) => a.slice(3)), words: of, piped: false }; }
  if (DOCS_WRITE_COMMANDS.has(verb)) return { targets: args, piped };
  let writes = false;
  if (verb === "sed" || verb === "gsed") writes = inPlaceRewrite(["sed", ...args]);
  else if (verb === "awk" || verb === "gawk") writes = inPlaceRewrite([verb, ...args]);
  else if (verb === "perl" || verb === "ruby") return args.some((a) => SCRIPT_IN_PLACE.test(a)) ? { targets: withoutProgramText(args), piped: xargs } : null;
  else if (verb === "find") writes = args.some((a, i) => FIND_WRITE_PRIMARIES.has(a) && (!FIND_RUN_PRIMARIES.test(a) || writerOf(args.slice(i + 1), ps, true) !== null));
  else if (verb === "git") {
    let j = 0;
    while (j < args.length && args[j].startsWith("-")) j += GIT_VALUE_FLAGS.test(args[j]) ? 2 : 1;
    writes = GIT_WRITE_SUBCOMMANDS.has(args[j] ?? "");
    if (writes) return { targets: args.slice(j + 1), piped: xargs };
  }
  return writes ? { targets: args, piped: xargs } : null;
}

// True when any of `words` carries a docs/ path inside the project tree. A
// path naming a docs directory itself resolves to a root-relative docs with no
// separator after it, so it is judged by a child placed under it: rm -rf docs
// and cd docs name the tree's docs/ as surely as rm docs/x.md does. So is a
// `target` path, a redirect's or a writer's, ending in a . or .. segment, so
// one resolving to that directory (docs/., docs/plans/..) counts, and a word
// that is no target (ls docs/.) is read as written. A piece split out of a
// word reaches here only with its separator after docs, so a bare docs inside
// a word (git commit -m "update docs") names nothing. `redirect` marks
// redirect targets, each judged as a "redirect" where its word is plain.
async function namesGuardedDocs(words: readonly string[], judge: DocsJudge, target = false, redirect = false): Promise<boolean> {
  for (const w of words) {
    const own = redirect && plainWord(w) ? "redirect" : undefined;
    for (const p of docsPathsIn(w)) {
      const dir = DOCS_DIR.test(p) || (target && /(^|[\\/])\.\.?[\\/]*$/.test(p));
      if (await judge(dir ? p.replace(/[\\/]*$/, "/_") : p, own)) return true;
    }
  }
  return false;
}

// The git flags that run git against another directory.
const GIT_DIRECTORY_FLAG = /^(?:-C|--git-dir|--work-tree)(?:=|$)/;

// True when a simple command changes the directory commands run in: a word
// of it, with a leading ( or { stripped, is a DIRECTORY_SWITCHES member
// wherever it stands (if cd x, builtin cd x, (cd x, & { cd x), or it is a
// git command carrying a directory flag (git -C x, --git-dir, --work-tree).
function changesDirectory(c: SimpleCommand): boolean {
  const words = c.words.map((w) => w.replace(/^[({]+/, "").toLowerCase());
  if (words.some((w) => DIRECTORY_SWITCHES.has(w))) return true;
  const git = words.indexOf("git");
  return git >= 0 && c.words.slice(git + 1).some((w) => GIT_DIRECTORY_FLAG.test(w));
}
// The shell words read past at the front of a command to reach its command
// word, compared as written, and the function keyword, in any letter case as
// PowerShell reads it, read past with the name after it.
const LINE_LEADERS: ReadonlySet<string> = new Set(["do", "then", "else", "elif", "while", "until", "if", "!"]);
const FUNCTION_WORD = /^function$/i;

// A NAME=value word, and a word that is a descriptor number, which is what
// the cut leaves of a redirect such as 2>&1.
const ASSIGNMENT_WORD = /^[A-Za-z_][A-Za-z0-9_]*=/;
const DESCRIPTOR = /^\d+$/;

// A NAME, the word a for header binds.
const NAME_WORD = /^[A-Za-z_][A-Za-z0-9_]*$/;

// What one shell text does to docs/: whether it writes there by a rule the
// header states, and whether any command in it, at any depth, names a docs/
// path in the project in its words, any heredoc body it receives (a lone
// cat's data included, since a substitution hands that text on), or its
// substitutions. `delimiter` is the heredoc fault, `offendingDelimiter`'s or
// `heredocWalk`'s, that stopped the read at any depth before any body was
// taken, or null. `capped` is true where a text at any depth carried more
// in-word line continuations than `IN_WORD_PAIR_CAP`, refused unread.
type ShellReading = { writes: boolean; names: boolean; delimiter: DelimiterFault | null; capped: boolean };

// The reading of a text refused unread for its in-word continuations.
const CAPPED: ShellReading = { writes: true, names: true, delimiter: null, capped: true };

// Whether a reading is a refusal rather than an allow.
const refusedReading = (r: ShellReading): boolean => r.delimiter !== null || r.capped || r.writes;

// The allow composed from every reading of one text, naming a docs/ path
// where any reading does, so the caller weighing `names` loses none.
const allowedReading = (rs: readonly ShellReading[]): ShellReading => ({ writes: false, names: rs.some(r => r.names), delimiter: null, capped: false });

// What a text takes from the texts around it: whether a docs/ path or the docs
// directory is bound, the names kept and whether a switch goes into docs/
// (rule 5), and whether it is read as PowerShell, on that tool or as a payload.
type Scope = { bound: boolean; kept: readonly string[]; inDocs: boolean; ps: boolean };

// True when a target may expand to a bound name's value: it holds a $ or a
// substitution's sentinel other than a >( )'s, which rides as a > before it.
const expands = (t: string): boolean => /[$\x02]/.test(t.replace(/>\x02+/g, ""));

// True when a target is placed against the directory the shell runs in.
const relativeTarget = (t: string): boolean => !/^(?:[\\/]|[A-Za-z]:[\\/]|~)/.test(t);

// The mask with each >( ) the masker leaves standing masked as a substitution
// is, to the ) balancing it on the mask, where quotes and substitutions are
// blanked: its interior pushed onto `subs`, its > masked as \x03, which
// `segment` passes on as the >, and the rest as the sentinel. A >( at an
// index `hidden` reads, in a heredoc body or a comment, opens nothing.
function maskOutputSubs(masked: string, hidden: (i: number) => boolean, subs: Span[]): string {
  const chars = masked.split("");
  for (let i = 0; i + 1 < chars.length; i++) {
    if (chars[i] !== ">" || chars[i + 1] !== "(" || hidden(i)) continue;
    let j = i + 2;
    for (let depth = 1; j < chars.length && (chars[j] !== ")" || --depth > 0); j++) if (chars[j] === "(") depth++;
    subs.push({ from: i + 2, to: j });
    chars[i] = "\x03";
    chars.fill("\x02", i + 1, j + 1);
    i = j;
  }
  return chars.join("");
}

// Reads a shell text for a write into docs/ under the seven rules the header
// states. A command names the docs/ paths in its words, in a quoted heredoc
// body it receives unless it is cat or tee standing alone in its pipeline, and
// in any substitution inside it that names one at any depth. Where a command
// changes directory, the line's targets are judged by shape alone. `outer` is
// the scope of the texts around this one, which this text's own bindings
// and switches widen for itself and every text inside it. The command is read
// the read-only guard's way, under the reading `exact` selects. The legacy
// reading: heredoc bodies found on a body-blind mask through `heredocBodies`,
// continuations spliced, then the quote mask `maskQuoted`. The exact reading:
// the data and live bodies `heredocWalk` finds, continuations spliced outside
// the data bodies, a live body's among them since bash removes them as it reads
// the body, then the exact masker, which reads a word-start # as a comment and
// a body's quotes as bytes, a live body walked as shell text since bash runs
// its substitutions. Under either, the splice reads the reading's own quote
// mask of the text as handed in, so a pair inside a single-quoted span stays as
// typed; each substitution's interior and each nested shell's payload is read
// one level deeper to DEPTH_BOUND, past which rules 5 and 7 judge it; and a
// heredoc fault the reading returns, `offendingDelimiter`'s or the walk's, at
// any depth, ends the read before any body is taken, as the reading's refusal,
// since bash and the guard would bound that body at different lines. `join` and
// `boundary` are the splice's reading of this text alone, as
// `spliceContinuations` takes them, and `exact` is the reading the guard's
// decide chose for this pass, carried unchanged to every depth, as is
// `exclusion`, the pairs the tool's shell reads as line breaks: under the exact
// reading a comment-ending pair, since bash reads a comment inside `$( )` by
// the same rule, and on PowerShell every pair. Every span found on the text as
// handed in, the body spans and each << index among them, is read through the
// splice's map onto the joined text. Each inner text is read under
// `readUnderContinuations` on its own text, its composed reading held in
// `memo`, the call's, keyed on the text, its depth, its judge (the placed one
// or `SHAPE_JUDGE`), `exact` and its scope.
async function readShell(command: string, placed: DocsJudge, depth: number, join: boolean, boundary: number, exact: boolean, exclusion: PairExclusion, outer: Scope, memo: VerdictMemo): Promise<ShellReading> {
  const WRITES: ShellReading = { writes: true, names: true, delimiter: null, capped: false };
  const subs: Span[] = [];
  let bodies: Span[], cmd: string, masked: string, intros: Map<number, number>;
  if (exact) {
    const walk = heredocWalk(command, "", true);
    if (walk.fault !== null) return { writes: true, names: true, delimiter: walk.fault, capped: false };
    // The splice is handed the data bodies and the exact mask of the text as
    // handed in, whose comment test the exclusion reads, and the data and
    // live spans the masker reads are shifted through its map; the
    // introduction map is built on the joined text, so its << indexes are the
    // joined ones, and the bodies it passes over are every body the walk
    // took, sorted by start.
    const before = exactMasker(command, walk.data, walk.live);
    const joined = spliceContinuations(command, walk.data, before.full(), join, boundary, excludedPairs(exclusion, before.commentAt));
    cmd = joined.cmd;
    bodies = joined.bodies;
    const live = walk.live.map((s) => ({ from: joined.at(s.from), to: joined.at(s.to) }));
    const masker = exactMasker(cmd, bodies, live, subs);
    const passed = [...bodies, ...live].sort((a, b) => a.from - b.from);
    masked = maskOutputSubs(masker.full(), (i) => masker.at(i) === "\x00" || passed.some((s) => i >= s.from && i < s.to), subs);
    intros = bodyIntros(cmd, masker.at, bodies, { passed, arithOpenAt: (i) => masker.counter.arithOpenAt(i) });
  } else {
    const bare = maskQuoted(command);
    const delimiter = offendingDelimiter(command, bare);
    if (delimiter !== null) return { writes: true, names: true, delimiter, capped: false };
    // The introduction map is built on the text as handed in, where the
    // body-blind mask reads, and each << index is then read through the
    // splice's map onto the joined text.
    const found = heredocBodies(command, bare);
    const joined = spliceContinuations(command, found, maskQuoted(command, found), join, boundary, excludedPairs(exclusion, null));
    cmd = joined.cmd;
    bodies = joined.bodies;
    intros = new Map([...bodyIntros(command, (i) => bare[i], found, null)].map(([at, body]) => [joined.at(at), body]));
    masked = maskOutputSubs(maskQuoted(cmd, bodies, subs), (i) => bodies.some((s) => i >= s.from && i < s.to), subs);
  }
  const commands = simpleCommands(cmd, masked, bodies, intros);
  const judge = commands.some(changesDirectory) ? SHAPE_JUDGE : placed;
  // Rule 5's scope: a NAME=value word, a PowerShell $name = value (one word,
  // or every word after its =) or a for header's list binds where its value
  // is a docs/ path or the docs directory, and keeps its name there or where
  // its value holds a substitution naming a docs/ path or expands a kept name.
  const scope: Scope = { ...outer };
  // Whether a substitution inside a span names a docs/ path, read by its words
  // with any nested in it opened; whether a text, or a substitution inside
  // `at`, expands a kept name.
  const subDocs = async (at: Span): Promise<boolean> =>
    (await Promise.all(subs.filter((s) => s.from >= at.from && s.to <= at.to).map((s) => namesGuardedDocs(tokens(cmd.slice(s.from, s.to).replace(/[$`()]/g, " ")), judge)))).some(Boolean);
  const keptAt = (t: string, at: Span | null): boolean => {
    if (!scope.kept.length) return false;
    const re = new RegExp(`\\$\\{?(?:${scope.kept.join("|")})(?!\\w)`, scope.ps ? "i" : "");
    return re.test(t) || (at !== null && subs.some((s) => s.from >= at.from && s.to <= at.to && re.test(cmd.slice(s.from, s.to))));
  };
  for (const c of commands) {
    let words = c.words.map((w) => w.replace(/^[({]+/, ""));
    let k = 0;
    while (k < words.length && (LINE_LEADERS.has(words[k]) || words[k] === "" || FUNCTION_WORD.test(words[k]))) k += FUNCTION_WORD.test(words[k]) ? 2 : 1;
    const binds: [string, string[], Span[]][] = [];
    words.forEach((w, i) => {
      if (c.assignments[i] && ASSIGNMENT_WORD.test(w)) binds.push([w.slice(0, w.indexOf("=")), [w.slice(w.indexOf("=") + 1)], [c.spans[i]]]);
      const ps = /^\$([A-Za-z_][\w:]*)(=?)/.exec(w);
      if (ps && ps[2]) binds.push([ps[1], [w.slice(ps[0].length)], [c.spans[i]]]);
      else if (ps && ps[0] === w && words[i + 1] === "=" && i + 2 < words.length) binds.push([ps[1], words.slice(i + 2), c.spans.slice(i + 2)]);
    });
    if (words[k] === "for" && NAME_WORD.test(words[k + 1] ?? "") && words[k + 2] === "in") binds.push([words[k + 1], words.slice(k + 3), c.spans.slice(k + 3)]);
    for (const [name, values, spans] of binds) {
      const literal = await namesGuardedDocs(values, judge);
      if (literal) scope.bound = true;
      if (scope.kept.includes(name)) continue;
      let held = literal || values.some((v, j) => keptAt(v, spans[j] ?? null));
      for (const at of spans) held ||= await subDocs(at);
      if (held) scope.kept = [...scope.kept, name];
    }
    // A switch counts only as the command word, read past the words rule 5
    // names, an eval's operands read again as the words they hold.
    let s = k;
    for (; s < words.length && (/^(?:builtin|command|time|-p|eval|)$/i.test(words[s]) || (scope.ps && /^[.&]$/.test(words[s])) || ASSIGNMENT_WORD.test(words[s])); s++) if (/^eval$/i.test(words[s])) words = [...words.slice(0, s + 1), ...tokens(words.slice(s + 1).join(" "))];
    const to = DIRECTORY_SWITCHES.has((words[s] ?? "").toLowerCase()) ? words.slice(s + 1).find((w) => !w.startsWith("-")) : undefined;
    const sub = to?.includes("\x02") ? c : null;
    if (to !== undefined && ((await namesGuardedDocs([to], judge)) || keptAt(to, sub) || (sub !== null && (await subDocs(sub))))) scope.inDocs = true;
  }
  // Rules 6 and 7: each substitution and nested payload, a payload read as
  // PowerShell, is read one level deeper, past DEPTH_BOUND by rules 5 and 7,
  // and so is every payload of a text holding more than PAYLOAD_CAP of them.
  const subNames: boolean[] = [];
  const payloads = nestedPayloads(cmd, masked);
  for (const [i, text] of [...subs.map((s) => cmd.slice(s.from, s.to)), ...payloads].entries()) {
    const past = depth >= DEPTH_BOUND || (payloads.length > PAYLOAD_CAP && i >= subs.length);
    const within: Scope = { ...scope, ps: scope.ps || i >= subs.length };
    const key = `${depth + 1}:${judge === SHAPE_JUDGE ? "shape" : "placed"}:${exact ? "exact" : "legacy"}:${within.bound ? "b" : ""}${within.inDocs ? "d" : ""}${within.ps ? "p" : ""}:${within.kept.join(",")}`;
    if (past && ((scope.bound && text.includes("$")) || scope.inDocs || keptAt(text, null) || (await namesGuardedDocs([text], judge)))) return WRITES;
    const inner = past ? allowedReading([]) : await memoized(memo, key, text, () =>
      readUnderContinuations(text, exact, (t, j, b) => readShell(t, judge, depth + 1, j, b, exact, exclusion, within, memo), refusedReading, () => CAPPED, allowedReading, exclusion));
    if (refusedReading(inner)) return inner;
    subNames.push(inner.names);
  }
  const sizes = new Map<number, number>();
  for (const c of commands) sizes.set(c.pipeline, (sizes.get(c.pipeline) ?? 0) + 1);
  const pipeNames = new Map<number, boolean>();
  let named = false;
  // True when a substitution naming a docs/ path stands inside a span.
  const docsSub = (at: Span): boolean => subs.some((s, i) => subNames[i] && s.from >= at.from && s.to <= at.to);
  for (const c of commands) {
    // Rules 1 and 5 on the redirects; a descriptor duplication names no file.
    if (await namesGuardedDocs(c.outputs, judge, true, true)) return WRITES;
    if (c.outputs.some((o, i) => !(c.duplicates[i] && DESCRIPTOR.test(o)) && ((o.includes("\x02") && docsSub(c.outSpans[i])) || (scope.bound && expands(o)) || keptAt(o, c.outSpans[i])
      || (scope.inDocs && relativeTarget(o))))) return WRITES;
    const bodyData = /^(?:cat|tee)$/i.test(c.words[0] ?? "") && sizes.get(c.pipeline) === 1;
    const inWords = await namesGuardedDocs(c.words, judge);
    const inBodies = await namesGuardedDocs(c.bodies, judge);
    const names = inWords || (inBodies && !bodyData) || docsSub(c);
    named ||= names || inBodies;
    // Rules 2 to 5 on a writer, its input redirects' operands left out; a
    // target cut from an option word holds that word's substitutions.
    const w = writerOf(c.words.filter((_, i) => !c.inputs[i]), scope.ps);
    if (w !== null) {
      if ((await namesGuardedDocs(w.targets, judge, true)) || c.words.some((x, i) => x.includes("\x02") && (w.words ?? w.targets).includes(x) && (docsSub(c.spans[i]) || keptAt(x, c.spans[i])))
        || (scope.bound && w.targets.some(expands)) || w.targets.some((t) => keptAt(t, null)) || (scope.inDocs && (w.piped || w.targets.some((t) => !t.startsWith("-") && relativeTarget(t))))
        || (w.piped && pipeNames.get(c.pipeline))) return WRITES;
    }
    pipeNames.set(c.pipeline, (pipeNames.get(c.pipeline) ?? false) || names);
  }
  return { writes: false, names: named, delimiter: null, capped: false };
}

// The fixed words of the hook's refusal after the agent type, which the
// shadow reading looks for in the command hook's error text.
export const DOCS_WRITE_COMMAND_PHRASE = "subagent may not write into docs/. docs/ holds curated content only";

// The sentence a shell command's refusal carries after the file refusal's
// text, one space after its closing period and before its trailing newline.
export const DOCS_WRITE_SENTENCE =
  "A shell command is refused only where a redirect or a file-changing command aims at docs/.";

// What the guard reaches through hooks/index.ts: the path host for one call,
// the text of a checkout root's .docs-roots, null for any failed read, and the
// fold and bracket guard a quoted command word takes on its way to the model,
// which the refused heredoc delimiter word passes through.
export type DocsWriteDeps = { lexHost(): Promise<LexHost>; readFile(path: string): Promise<string | null>; quote(text: string): string };

/**
 * Denies a subagent's write into the project's docs/, by the file a Write,
 * Edit or MultiEdit names or by a recognised write in a shell command, with
 * the hook's refusal as the reason. A call from the main loop matches
 * nothing, since the hook allowed every call that carried no agent type; the
 * bare "claude" type allows. The docs-curator's file writes are bounded: a
 * Write, Edit or MultiEdit it makes outside the docs/ and .kit/ folders at a
 * checkout root that holds the file inside the session's tree and outside each
 * docs folder that root's .docs-roots lists, outside the docs/ folder at a
 * checkout root that holds a file beyond that tree, or whose target the guard
 * cannot place, is denied with that bound as the reason, and
 * any other call of its allows. Inside the session's tree a checkout root is
 * the git root at or above the session's working directory, or that directory
 * where there is none, or a directory below it that holds a .git entry; beyond
 * it, a folder at or above the file that holds a .git entry. A file write of
 * its whose path holds a .git segment, below the session's root or anywhere in
 * a resolved path beyond it, is denied with a reason of its own, inside docs/
 * and .kit/ too.
 */
export function docsWriteGuard(deps: DocsWriteDeps): BeforeGuard {
  return {
    name: "docs-write",
    commandPhrase: DOCS_WRITE_COMMAND_PHRASE,
    matches: (e: GuardCall) => DOCS_WRITE_TOOLS.has(e.tool) && typeof e.agentId === "string" && e.agentId !== "",
    decide: async (e: GuardCall, ctx: GuardContext) => {
      const t = typeof ctx.agentType === "string" ? ctx.agentType.trim() : "";
      if (!t) return {};
      if (isBackgroundMain(t)) return {};
      const fp = e.file_path || e.path;
      const cwd = typeof ctx.cwd === "string" && ctx.cwd.trim() ? ctx.cwd.trim() : null;
      const host = await deps.lexHost();
      // The curator's file write runs only inside the docs/ and .kit/ folders
      // at a checkout root inside the session's tree that holds the file: the
      // git root at or above the session's directory, or that directory where
      // there is none, read first, or a directory below that root holding a
      // .git entry. Where every one of those roots refuses the file, the guard
      // reads their .docs-roots files in the same order, and the write runs
      // inside a folder one of them lists for its own root. Outside that git
      // root it runs only inside the docs/ folder at a checkout root that
      // holds the file, a folder at or above it holding a .git entry. Its call
      // naming no file runs, since its charter grants no shell. A target the
      // guard cannot place, with no cwd, a quote at either end or one
      // resolveTarget declines, refuses, since the raw text says nothing of
      // where the file lands, and resolveTarget strips a quote the Write tool
      // keeps as part of the name. A placed target refuses before the bound is
      // read against any checkout root where it holds a .git segment: its path
      // below the git root inside, or its whole resolved path outside. So no
      // docs/ or .kit/ folder the curator writes admits a path that resolves
      // to one holding a .git segment. The git root is walked to once and
      // handed to the judge. No refusal quotes a path or a list's text, so no
      // caller text reaches the model through it. The bound's refusal names
      // the listed folders save for a target outside the git root, where no
      // list is read.
      if (isCurator(t)) {
        if (!fp) return {};
        const quoted = /^["']|["']$/.test(String(fp).trim());
        const resolved = cwd !== null && !quoted ? resolveTarget(fp, cwd, host) : null;
        let bound = "at the root of the project tree and under a docs folder its .docs-roots file lists, and this file is outside them.";
        if (cwd !== null && resolved !== null) {
          const root = repoRoot(cwd, host);
          const rel = host.path.relative(await root, resolved);
          const inside = !host.path.isAbsolute(rel) && !/^\.\.(?:[\\/]|$)/.test(rel);
          if (holdsGitSegment(inside ? rel : resolved)) {
            return {
              deny:
                `Blocked: the ${t} subagent writes nothing inside a .git folder and no file named .git, and this file's path holds a .git segment. ` +
                `Return the content in your final message for the orchestrator to land.\n`,
            };
          }
          if (inside) {
            const listed = async (below: string, at: string) => opensListedDocs(below, await deps.readFile(host.path.join(at, DOCS_ROOTS_FILE)));
            if (await guardedDocsJudge(cwd, host, opensCuratorBound, true, root)(fp)) return {};
            if ((await listed(rel, await root)) || (await opensAtNestedRoot(await root, resolved, host, listed))) return {};
          } else {
            if (await opensDocsAtOutsideRoot(resolved, host)) return {};
            bound = "at the root of the project tree, and this file is outside both.";
          }
        }
        return {
          deny:
            `Blocked: the ${t} subagent writes only under the docs/ and .kit/ folders ${bound} ` +
            `Return the content in your final message for the orchestrator to land.\n`,
        };
      }
      const refusal =
        `Blocked: the ${t} subagent may not write into docs/. docs/ holds curated content only ` +
        `(plans and the docs-curator's docs). A report or scratch file goes to .kit/ (gitignored), ` +
        `and the durable record is the plan's Chapter. Write to .kit/ instead, or return the content ` +
        `in your final message.`;
      const judge = guardedDocsJudge(cwd, host);
      if (fp && (await judge(fp, "file"))) return { deny: `${refusal}\n` };
      if (typeof e.command !== "string") return {};
      // A PowerShell line ending in a backtick continues onto the next line,
      // the way a bash backslash-newline does, and a backslash-newline there
      // continues nothing, so every such pair is excluded from the splice and
      // the newline stays a line break. On Bash the pair ending a word-start
      // comment is excluded, since bash ends the comment at the newline.
      const unix = e.command.replace(/\r\n/g, "\n");
      const command = e.tool === "PowerShell" ? unix.replace(/`\n/g, "  ") : unix;
      const exclusion: PairExclusion = e.tool === "PowerShell" ? "all" : "comment";
      // Where the text names a directory switch, no redirect's target is judged
      // as the write's own, since the folder it is placed from is not known.
      const shellJudge: DocsJudge = SWITCH_IN_TEXT.test(command) ? (raw) => judge(raw) : judge;
      // The command is read under every reading of its continuations, the
      // two-space reading first so every refusal it gives keeps its reason
      // byte for byte, and a refusal from any reading is the guard's refusal.
      // That family runs under the legacy reading of comments and heredoc
      // bodies first. Where it allows and the exact reading can differ, by
      // `exactReadingDiffers`, it runs again under the exact reading, so a
      // refusal from any pairing of a continuation reading with either
      // stands. The memo holds each nested text's composed reading for this
      // call.
      const memo: VerdictMemo = new Map();
      const under = (exact: boolean) => readUnderContinuations(command, exact, (text, join, boundary) => readShell(text, shellJudge, 0, join, boundary, exact, exclusion, { bound: false, kept: [], inDocs: false, ps: exclusion === "all" }, memo), refusedReading, () => CAPPED, allowedReading, exclusion);
      let reading = await under(false);
      if (!refusedReading(reading) && exactReadingDiffers(command)) reading = await under(true);
      // A delimiter fault stops the read before any docs/ path is weighed, so
      // its refusal names the fault and its way around, never a docs/ write.
      // A text past the in-word continuation cap is refused unread the same
      // way.
      if (reading.delimiter !== null) {
        const what = delimiterWhat(reading.delimiter, deps.quote);
        return {
          deny:
            `Blocked: the docs/ write guard cannot tell whether the ${t} subagent's command writes into docs/, ` +
            `because the command is ${what}, refused before its body is read. ${delimiterAdvice(reading.delimiter)}.\n`,
        };
      }
      if (reading.capped) {
        return {
          deny:
            `Blocked: the docs/ write guard cannot tell whether the ${t} subagent's command writes into docs/, ` +
            `because the command carries more than ${IN_WORD_PAIR_CAP} line continuations inside its words, past what the guard reads. ` +
            `${CONTINUATION_CAP_ADVICE}.\n`,
        };
      }
      if (reading.writes) return { deny: `${refusal} ${DOCS_WRITE_SENTENCE}\n` };
      return {};
    },
  };
}
