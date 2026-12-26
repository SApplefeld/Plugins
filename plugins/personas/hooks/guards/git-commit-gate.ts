// git-commit-gate.ts: the before-tool guard that holds the commit discipline
// at the call: stage, commit and push as separate plain calls, stage by name,
// and title each commit on the house shape.
//
// It binds every session the module loads in, the main loop and every
// subagent alike, and keys on no agent type. It reads a Bash or PowerShell
// call's command and finds every git add, git stage, git commit and git push
// in it, and every git call whose subcommand it cannot know: one with no
// subcommand word after its global flags, one whose subcommand word the shell
// may rewrite or that is off a subcommand name's shape, and one whose -c or
// --config-env defines a git alias. It finds them at the top level, inside a
// command substitution, and inside a nested shell's payload, to the depth the
// read-only guard scans. A command running none of them passes. A command
// running any is judged in this order, and denied at the first rule it meets:
//   a git add and a git commit in one command, and a git commit and a git
//     push in one command, wherever each stands;
//   any other command holding one that is not one lone plain git command,
//     with the advice to run each git step as its own call and to write
//     git -C <dir> for a subdirectory. A lone command is one line whose first
//     word is git, holding no separator, pipe, background &, subshell, brace
//     group, script block, redirect, heredoc or backtick, so the shell runs
//     that one git call and nothing else (isLone states the reading). A
//     substitution on a lone command leaves it lone, its word refused below as
//     one the shell rewrites. A wrapper ahead of git, such as env, xargs or sudo, makes
//     git's word other than the first, so the command is compound. A command
//     whose one git call, found at any depth, leads it with its output handled
//     counts as lone: piped through tail, head or grep, or sent to a file,
//     where the file form may then take an echo of the exit code and, after
//     the echo, a read back of that file (handledEnd states the closed form).
//     It runs that one git step and filters or files its output. A redirect
//     target is /dev/null or a relative path of letters, digits, dots, dashes
//     and underscores in segments split by /, opening with no dash, with no
//     segment of two dots or more, none that is .git with any closing dots,
//     and none that is a Windows device name (targetPath states the rule).
//     The target is read as spelled, so a working directory inside a .git
//     folder, at the Git Bash root or under /dev, where a relative target
//     such as dev/sda names a device, or a link or junction on the path, is
//     not seen. A handled command is still refused where a redirect target is
//     spelled as one of the git call's own words, and where merged-pr-push,
//     asked through its own pushCall, finds a push in the git call alone and
//     reads the whole command otherwise, or reads a push in a command
//     holding a line continuation or a CRLF line ending (gateReason states
//     the comparison). The handled form is off on the PowerShell tool, so a
//     PowerShell call holding one is compound. The lone form reads a PowerShell call by bash
//     rules, and its residual is the shapes PowerShell reads otherwise, among
//     them a backslash escape, a backslash line continuation, a \$ or a
//     subexpression inside double quotes, the typographic quotes U+2018 to
//     U+201F, an unquoted comma, which PowerShell reads as an array whose
//     elements each reach git as its own word, a quoted span followed
//     directly by more text, which reaches git as two words, and a
//     single-dash word holding a period, which PowerShell splits there;
//   on the lone command, the git-grammar refusals below, over the call's own
//     words, which end where its handling begins.
// The git-grammar refusals deny:
//   a blanket git add, git stage being the same command: -A, --all, -u,
//     --update or --no-ignore-removal (git's other name for --all), alone, in
//     a short-flag cluster or as any abbreviation git accepts for the long
//     form; --pathspec-from-file, whose paths the guard cannot read; or an
//     operand that is ., a glob (one holding *, ? or [), pathspec magic (one
//     opening with :, such as :/), or a path that resolves to a directory
//     where the add runs;
//   a git commit carrying -a or --all, alone, in a short-flag cluster or as
//     any abbreviation git accepts for the long form, or a
//     --pathspec-from-file or an operand the blanket add rules refuse;
//   a git commit whose title is off the shape titleFault states, the title
//     being the first non-blank line of its first -m, or of the file its -F
//     names;
//   a git commit whose message the guard cannot read: an -m value holding a
//     variable, -F - (standard input), an -F file that cannot be read or
//     whose name is a Windows device such as CON or COM1, and a commit that
//     names no message outside the closed list below. An -m value
//     built by a substitution, the heredoc inside a substitution among them,
//     takes this rule, and so does -F - fed by a heredoc or a pipe;
//   a lone git add, commit or push holding a word the shell may rewrite before
//     git reads it (a variable, glob, escape or PowerShell expression) after
//     its git word, with the read-only guard's spelling advice, read after the
//     refusals above, so a command the guard does resolve is refused on what
//     it resolves to. A $, as a variable or a substitution spells it, marks
//     its word as one the shell rewrites rather than the command as compound,
//     so git add $f takes this refusal and git commit -m "$msg" the one above;
//   a lone git whose -c or --config-env defines a git alias, since the alias
//     value holds the subcommand git runs;
//   a lone git whose subcommand word the shell may rewrite or is off a
//     subcommand name's shape (git $(echo add) .), or whose -c or
//     --config-env value the shell may rewrite, since that value may define
//     an alias (git -c $a a .), with the spelling advice.
// A lone git with no subcommand word, such as git --version or git -C dir,
// passes where every word after its git word is literal.
// It passes a commit that names no message of its own, and the list is
// closed: --amend with --no-edit, -C, -c, --fixup, --squash and -t, each in
// its short or long spelling. An -m or an -F beside any of them is the
// message git records, so its title is checked. Every long commit option is
// read as the full option it abbreviates, as git reads it, so --mess is
// --message and takes the next word as its value.
//
// A title refusal quotes an -m title, the model's own words, folded to one
// line, cut to TITLE_SHOWN characters and its brackets neutralized. Every
// other command word a refusal quotes takes the same fold and bracket guard.
// A title read from an -F file is never quoted: the refusal names the fault
// and the file as the command spelled it, since the file can hold text the
// model never wrote and the deny text reaches the model and the decision
// journal as written.
//
// The two compound-command refusals, the one for a git step and the one for a
// git word read as an operand, end with the lexer's HEREDOC_BODY_ADVICE: where
// the refused text is prose or a script inside a heredoc body, write that file
// with the Write tool, since a guard reads a heredoc body as commands unless
// the whole call is one quoted cat, tee, gh or memq heredoc. No other refusal
// carries it.
//
// The directory a lone add or commit runs in is the session's working
// directory, moved by each git -C before the verb, so a directory operand and
// a relative -F path resolve where git resolves them. It is placed once per
// call. A call with no working directory skips the directory test, and its -F
// file cannot be read.
//
// A heredoc body on a Bash call is data, blanked out of the search, where the
// lexer's dataBodies reads it so by its six tests. Test 6 is the rule: the
// whole call is exactly one sink heredoc command, its intro line, its body
// and its terminator, with nothing before the intro and only blank lines
// after the terminator. A runner in the same call can execute a body by
// means no name list closes, source, a run by path, exec, at, a quoted shell
// name or a sink shadowed by a function among them, which is why only a lone
// sink call's body is data. A script a lone sink call writes and a later
// call runs is the gate's declared residual. Tests 1 to 5 are fail-closed
// preconditions that never widen what test 6 admits: the delimiter is
// quoted and plain, letters, digits, underscore, dot and hyphen alone
// between its quotes, so the line the lexer ends the body at and the line
// bash ends it at are one, where bash strips the backslash in <<"E\\OF"
// and ends that body a line before the lexer does; the intro line parses
// clean, carrying no pipe, separator, subshell or brace group,
// substitution, further input redirect, descriptor dup, word-start
// comment, second heredoc or continuation, and holds no $ directly before
// a quote, since bash reads $'...' as an ANSI-C quote whose \' escapes a
// quote the lexer reads as closing, so the two can disagree on whether the
// line's << is a heredoc at all; the first word, as written, is the
// bare name of a sink on the closed list cat, tee, gh (with issue, pr or
// api) or memq, each a command that stores, forwards or ignores its standard
// input and runs none of it; no name on the lexer's closed executor list stands in
// command position anywhere outside a body, a substitution interior
// included; and no unquoted heredoc introduction stands outside a quoted
// body on the masked copy, since the lexer reads no unquoted body and would
// find a quoted introduction inside one as a fresh body. A command holding a
// NUL byte has no data body, since bash drops the byte where it reads the
// command through a substitution and can end a body the lexer runs on, and
// nor has one holding a carriage return outside a CRLF pair, which Git Bash
// drops anywhere in a line, so a terminator can hide one. Every
// other body is searched as command text. A PowerShell call has no heredoc,
// so no body in one is data, and the lexer reads no <# block comment as a
// comment there.
// The gate reads a command a second time, as bash reads comments and heredoc
// bodies, where the first reading allowed it and it holds a # or a <, and
// refuses on either reading. A data body is blanked under each reading, and
// under a reading only where that reading holds the same body: the range
// dataBodies returned is one of the reading's own heredoc bodies, and its
// text stands unchanged where the reading's splice put it. Elsewhere nothing
// is blanked, and the body is searched as command text under that reading. A
// heredoc fault under either reading refuses the command before any body is
// blanked. The search reads each { and } outside quotes as a ;, so a git word
// opening a PowerShell script block stands in command position. The fixtures
// that bound the rule: 0050, 0052, 0077, 0091 and 0134 pass a body that is
// data; 0051, 0054, 0075, 0087, 0093 and 0139 keep a body fed to a shell or
// an interpreter command text, 0071, 0072 and 0136 one whose intro line
// carries a pipe or a separator, 0080 and 0083 one xargs or a while loop
// consumes, 0073, 0084, 0085 and 0138 one beside a bash, a trap, a
// backgrounded bash -c or a node in the same call, 0135 one with an echo
// after its terminator, 0137 one whose delimiter is unquoted, 0076, 0086 and
// 0092 one in a call that also introduces an unquoted heredoc, 0162 one
// whose intro line carries an ANSI-C quote, 0165 one whose ANSI-C quote
// opens after a continuation, 0163 one fed to ., which is no sink, 0164 one
// behind a cat function defined ahead of the intro, 0166 one whose body
// holds a NUL byte inside a terminator, 0098 one on a PowerShell call, and
// 0133 one fed to git itself. 0099, whose intro line
// carries a process substitution after the delimiter, and 0150, 0151 and
// 0153, whose delimiter is not plain, are refused as heredoc faults before
// any body is read.
//
// The lone rule costs false refusals, by design, since a shape the lexer could
// misread fails closed rather than open. Any chain, pipeline, wrapper,
// redirect or heredoc beside a git add, commit or push refuses, cd sub && git
// commit included, outside the handled-output form handledEnd states: run
// each git step as its own call, and write git -C sub in place of the cd. A
// heredoc whose body is not data, one fed to a shell or an
// interpreter, consumed by a loop or xargs, unquoted, on an intro line
// carrying an excluded construct, in a call that also introduces an
// unquoted heredoc, or in a call holding any text before its intro or after
// its terminator, is read as command text, so prose in it naming a git add,
// commit or push refuses: write the document with the Write tool, or feed it
// to a sink on the list in a call of its own, and run the git step on its
// own with git -C where it needs a directory. A heredoc whose delimiter word
// holds a
// quote or a backslash and is not plain, one word of [A-Za-z0-9_.-]+ inside
// one pair of quotes or after one backslash, refuses naming the word before
// any body is read, since bash removes quotes and backslashes from a
// delimiter where the gate compares the raw token, and a terminator line the
// two read differently puts the git lines inside the gate's body or inside a
// quote span a stray quote opens. Where a body that is not data names a git
// add and a git commit, or a git commit and a git push, the chain refusal
// answers first with its own advice, and the Write tool is still the way
// around it. A command after a terminator makes the call more than the
// sink, so a git push in a body with an echo on the line after it refuses as
// compound. A terminator line carrying leading or trailing spaces is body
// text to bash and to the lexer alike, so the body runs on to the next line
// that is the delimiter alone. Where no such line follows, the body has no
// terminator and test 6 refuses it, a false refusal and never a leak: spell
// the terminator alone on its line. A git with no subcommand word inside a
// compound command off the handled-output form refuses as compound too,
// git --version && node -v included, and so does a bare git word standing as
// an operand, as in which git, since the lexer reads it as a git call with no
// subcommand word. Where every git word a compound command holds reads as an
// operand, one with no word after it or a literal word off a subcommand
// name's shape, the refusal says to quote the word git. The word after git
// decides it: grep -rn git docs passes, since the guard reads docs as a
// subcommand it does not govern, while grep -rn git docs/ refuses. A # comment
// after a lone Bash git add or commit is read as words too, so a comment
// holding a character off a literal word's shape refuses: drop the comment.
//
// A ~/ path is read as the home directory only where bash expands it: on a
// Bash call, the ~ unquoted, the word on HOME_WORD's shape. Any other word
// opening with ~, a quoted one or one on a PowerShell call, which hands git the
// ~ as written, is refused as a word the guard cannot resolve, so a title is
// never checked from a file git does not read.
//
// On a PowerShell call a backslash outside quotes is a path separator, since
// PowerShell hands it to git as written, so docs\a.md resolves. Under Bash it
// is an escape the shell drops, and the word is refused as one the guard
// cannot resolve.
//
// The bar: the guard refuses the ordinary mistakes a cooperative session
// makes under load, and fails closed on a word the lexer marks unresolved. A
// shape the lexer mis-settles rather than flags, or one only a session evading
// the guard would spell, is a residual, listed below as the read-only guard
// lists its own.
//
// Out of its reach: a git name the shell rewrites, the split-name shape the
// read-only guard also leaves a miss, since the lexer finds git only where
// its name stands unquoted and whole: a quoted name ("git" add . or
// 'git' add .), a name split by an empty quote or an escape (g''it add . or
// gi\t add .), a name split or ended by a NUL byte, which bash drops where it
// reads the command through a substitution (git<NUL> add .), a name a
// variable supplies (G=git; $G add .), and on a
// PowerShell call a quoted path after the call operator
// (& "C:\Program Files\Git\cmd\git.exe" add .); a git alias defined outside
// the command line, in a config file or through GIT_CONFIG_PARAMETERS or
// GIT_CONFIG_GLOBAL in the environment, which the call does not show; a
// command git runs from a config value other than an alias, such as
// core.pager, core.sshCommand or diff.external, the read-only guard's own
// declared residual; a command
// nested past the depth the read-only guard scans, which passes; a git verb
// inside a quoted payload for an interpreter the read-only lexer does not
// open as a shell; and a script written in one call and run in a later one,
// since no single call shows both. The rule to read git diff --cached
// --name-only before the commit stays with the doctrine, since no single call
// shows it.
// The residual false hit is the lexer's: an unquoted git word in an operand
// list on a command line (echo git add .) reads as an invocation, and the
// command refuses as compound.
//
// The command is read through the read-only guard's lexer, in the order the
// shared-state guard reads it. A command with no "git" in it is passed by the
// matcher before any lexing, so the common shell call pays one string scan,
// and the lex host is built only where a path must be placed. A failure while
// reading a command denies, naming the failure, so the guard never throws to
// the runner and never passes a command it could not finish reading.
//
// Nothing here reads `$` (runner.ts says why). The path arithmetic and the
// directory test go through the LexHost hooks/index.ts builds, and the -F file
// is read through this guard's own readFile dependency, so LexHost is
// unchanged.

import type { BeforeGuard, GuardCall, GuardContext } from "./runner";
import {
  CONTINUATION_CAP_ADVICE, GIT_VALUE_FLAGS, HEREDOC_BODY_ADVICE, IN_WORD_PAIR_CAP, blankData, commandPositions, delimiterAdvice, delimiterWhat, exactReadingDiffers, heredocBodies, heredocWalk,
  maskExact, maskQuoted, memoized, nestedPayloads, offendingDelimiter, readUnderContinuations, resolveTarget, segment, spliceContinuations,
  tokens, type DelimiterFault, type LexHost, type VerdictMemo,
} from "./readonly-agent";
import { pushCall } from "./merged-pr-push";

// A half-open range of command indexes, the lexer's own span shape.
type Span = { from: number; to: number };

// The depth the read-only guard scans nested command text to; past it an
// unread payload passes here, as it does in the shared-state guard.
const DEPTH_BOUND = 2;

// The doctrine bullets each refusal enforces, by their opening words.
const WINDOW_RULE = "On a checkout another session may commit to, the index is a window";
const TITLE_RULE = "A commit title is the index line";
const SCOPE_RULE = "Stay in scope";

// One refusal line: what the command does, what to do instead, the doctrine
// bullet the refusal enforces, and a closing sentence where one is given.
function refusal(what: string, instead: string, rule: string, closing = ""): string {
  return `Blocked: git-commit-gate refuses ${what}. ${instead} (the doctrine's "${rule}" rule).${closing && ` ${closing}`}\n`;
}

const ADD_AND_COMMIT = refusal(
  "a git add and a git commit in one command",
  "Stage the files in one call, read git diff --cached --name-only as its own step, then commit in a later call",
  WINDOW_RULE,
);

const COMMIT_AND_PUSH = refusal(
  "a git commit and a git push in one command",
  "Commit in one call, read the landed commit's file list with git show --name-only, then push in a later call",
  WINDOW_RULE,
);

const COMPOUND = refusal(
  "a git add, commit or push inside a compound command",
  "Run each git step as its own plain call, and write git -C <dir> in place of cd <dir> && git",
  WINDOW_RULE,
  HEREDOC_BODY_ADVICE,
);

const GIT_OPERAND = refusal(
  "a git word it cannot read as a git step inside a compound command",
  "Quote the word git where it stands as an operand (grep 'git' file), and run each git step as its own plain call",
  WINDOW_RULE,
  HEREDOC_BODY_ADVICE,
);

const ALIAS_DEFINED = refusal(
  "a git alias defined on the command line (the subcommand is in the alias value, not on the command line)",
  "Run the git step the alias stands for as its own plain call",
  WINDOW_RULE,
);

// The refusal of a command on the heredoc fault `offendingDelimiter`
// returned, any `DelimiterFault` kind, through the quote dependency since the
// fault's text is the command's own text on its way to the model.
function delimiterRefusal(fault: DelimiterFault, io: GateIo): string {
  return refusal(delimiterWhat(fault, io.quote), delimiterAdvice(fault), WINDOW_RULE);
}

// The refusal of a command whose text, at any depth, carries more in-word
// line continuations than `IN_WORD_PAIR_CAP`, so the gate refuses it unread.
const CAPPED_CONTINUATIONS = refusal(
  `a command carrying more than ${IN_WORD_PAIR_CAP} line continuations inside its words, past what the gate reads`,
  CONTINUATION_CAP_ADVICE,
  WINDOW_RULE,
);

const MESSAGE_ADVICE = "Write the message to a file and pass -F with its path";
const STDIN_MESSAGE = refusal("a commit message read from standard input (git commit -F -)", MESSAGE_ADVICE, TITLE_RULE);

// True when a commit's words name standard input as its message file, spelled
// -F -, -F-, --file - or --file=-, each word literal.
function readsStdin(args: readonly Word[]): boolean {
  return args.some((w, k) => w.literal && (w.text === "-F-" || w.text === "--file=-"
    || ((w.text === "-F" || w.text === "--file") && args[k + 1]?.literal === true && args[k + 1].text === "-")));
}

// A path's last element naming a Windows device, in any letter case and with
// any extension, which Windows opens as the device wherever it stands, so a
// read of it can wait on the console rather than return.
const DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

// A command word as the deny quotes it: a substitution span rides out of the
// lexer as its sentinel bytes, which are named as what they stand for, in the
// read-only guard's own words, and the word then takes the quote dependency,
// the fold and bracket guard, since a quoted word can carry a line break or a
// bracket the model would read as a line the guard wrote.
function shown(word: string, io: GateIo): string {
  return io.quote(word.replace(/\x02+/g, "$(unresolved substitution)"));
}

// The advice every refusal of a path the guard will not stage or commit
// whole carries, in the verb the command spelled.
function nameEachFile(verb: string): string {
  return `Name each file you changed (git ${verb} path/to/file)`;
}

function blanketPath(verb: string, word: string, io: GateIo): string {
  return refusal(
    `a blanket git ${verb} (git ${verb} ${shown(word, io)}), which ${verb === "commit" ? "commits" : "stages"} every change under it, another session's included`,
    nameEachFile(verb),
    SCOPE_RULE,
  );
}

function pathspecMagic(verb: string, word: string, io: GateIo): string {
  return refusal(
    `a git ${verb} pathspec it cannot bound (git ${verb} ${shown(word, io)} is pathspec magic, which can name any file in the tree)`,
    nameEachFile(verb),
    SCOPE_RULE,
  );
}

function pathspecFromFile(verb: string, word: string, io: GateIo): string {
  return refusal(
    `a git ${verb} that reads its paths from a file (git ${verb} ${shown(word, io)}), which it cannot bound`,
    nameEachFile(verb),
    SCOPE_RULE,
  );
}

function commitAll(flag: string, io: GateIo): string {
  return refusal(
    `git commit ${shown(flag, io)}, which stages every tracked change, another session's included`,
    "Stage the files you changed by name, then commit without it",
    SCOPE_RULE,
  );
}

// The read-only guard's spelling advice for a word it cannot resolve, keyed
// to the verb's bullet.
function unresolvedWord(verb: string, word: string, io: GateIo): string {
  return refusal(
    `a git ${verb} it cannot resolve (${shown(word, io)} is a word the shell may rewrite before git reads it: a variable, brace, glob, escape or PowerShell expression)`,
    "Spell each word literally, single-quoted where it carries a special character",
    verb === "commit" ? TITLE_RULE : SCOPE_RULE,
  );
}

// The title shape: an UPPERCASE prefix of letters, digits and hyphens, a colon
// and a space, then a capital letter, digit, backtick or quote, a closing
// period, and at most TITLE_CEILING characters. The fault named is the first
// one in that reading order after the prefix, with the closing period read
// ahead of the opening character and the length last, so each refusal names
// the one part a title missed. No fault quotes the title.
const TITLE_PREFIX = /^[A-Z0-9-]+: /;
const TITLE_OPENING = /^[A-Z0-9-]+: [A-Z0-9`'"]/;
const TITLE_CEILING = 100;

// The most of an -m title a refusal quotes, the cut index.ts gives a stored
// title.
const TITLE_SHOWN = 80;

function titleFault(title: string): string | null {
  if (!TITLE_PREFIX.test(title)) return "it does not open with an UPPERCASE prefix of letters, digits and hyphens, a colon and a space";
  if (!title.endsWith(".")) return "it does not close with a period";
  if (!TITLE_OPENING.test(title)) return "the text after its prefix does not open with a capital letter, digit, backtick or quote";
  const length = [...title].length;
  if (length > TITLE_CEILING) return `it runs ${length} characters, past the ${TITLE_CEILING}-character ceiling`;
  return null;
}

// The title git records from a message under the whitespace cleanup it gives
// -m and -F: the first line that is not blank, trailing whitespace removed.
function titleOf(message: string): string {
  const first = message.replace(/\r\n/g, "\n").split("\n").find((line) => line.trim() !== "");
  return first === undefined ? "" : first.replace(/\s+$/, "");
}

// The refusal for a message's title, or null where it is on the shape. An -m
// title (file null) is cut, then quoted through the quote dependency, the
// fold and bracket guard every model-bound text in the module takes. A title
// read from a file is named by the file alone.
function titleReason(message: string, file: string | null, quote: (text: string) => string): string | null {
  const title = titleOf(message);
  const fault = titleFault(title);
  if (fault === null) return null;
  const subject = file === null
    ? `the commit title "${quote([...title].slice(0, TITLE_SHOWN).join(""))}"`
    : `the commit title in the -F file ${quote(file)}`;
  return refusal(
    `${subject}, since ${fault}`,
    `A title is an UPPERCASE prefix, a colon and a space, then a capital letter, digit, backtick or quote, closing with a period within ${TITLE_CEILING} characters; rewrite it to that shape`,
    TITLE_RULE,
  );
}

// An add short-flag cluster that stages every change: one holding A or u,
// since every short flag git add takes is boolean.
const BLANKET_ADD_SHORT = /^-[A-Za-z]*[Au][A-Za-z]*$/;

// The long add options that stage every change. --no-ignore-removal is git's
// other name for --all.
const BLANKET_ADD_LONG = ["--all", "--update", "--no-ignore-removal"];

const PATHSPEC_FROM_FILE = "--pathspec-from-file";

// True where a word spells a long option as git reads it: the option itself
// or an abbreviation of it, since git takes any unambiguous prefix of a long
// option (--al is --all), with any =value after it. A prefix git would refuse
// as ambiguous matches too, which refuses a command git would not run.
function longSpelling(word: string, option: string): boolean {
  const eq = word.indexOf("=");
  const name = eq < 0 ? word : word.slice(0, eq);
  return name.length >= 3 && name.startsWith("--") && option.startsWith(name);
}

// An operand that names everything under it as written: ., ./ or .\, or a
// glob, which git expands as a pathspec whether or not the shell does.
const BLANKET_OPERAND = /^\.[\\/]?$|[*?[]/;

// The short commit flags that take a value: the rest of the cluster where any
// is left, else the next word. -S and -u take an optional value attached to
// the cluster and so end it.
const COMMIT_SHORT_VALUE = "mFCct";
const COMMIT_SHORT_OPTIONAL = "Su";

// The long options git commit takes, by full name, the set an abbreviation is
// read against. Of the negated forms git also accepts, the list holds
// --no-edit, which the guard reads, and the two git names as options of their
// own. A negation it lacks is read as naming no option.
const COMMIT_LONG = [
  "--ahead-behind", "--all", "--allow-empty", "--allow-empty-message", "--amend", "--author", "--branch", "--cleanup",
  "--date", "--dry-run", "--edit", "--file", "--fixup", "--gpg-sign", "--include", "--interactive", "--long", "--message",
  "--no-edit", "--no-post-rewrite", "--no-verify", "--null", "--only", "--patch", "--pathspec-file-nul",
  "--pathspec-from-file", "--porcelain", "--post-rewrite", "--quiet", "--reedit-message", "--reset-author",
  "--reuse-message", "--short", "--signoff", "--squash", "--status", "--template", "--trailer", "--untracked-files",
  "--verbose", "--verify",
];

// The long commit options that take the next word as their value where no =
// joins one to them.
const COMMIT_LONG_VALUE = new Set([
  "--message", "--file", "--reuse-message", "--reedit-message", "--fixup", "--squash", "--template", "--author", "--date",
  "--cleanup", "--trailer", "--pathspec-from-file",
]);

// The full commit options a long option's name spells: the option it names
// exactly, else every option it abbreviates, since git takes any unambiguous
// prefix of a long option (--mes is --message). A prefix naming more than one
// is read as each of them, as longSpelling reads an add option, and git
// refuses that command as ambiguous, so nothing it commits rides on the
// reading. A name that abbreviates no option names none.
function commitLongOf(name: string): string[] {
  if (COMMIT_LONG.includes(name)) return [name];
  return COMMIT_LONG.filter((o) => longSpelling(name, o));
}

// The options under which a commit names no message of its own, each taking
// its message from a commit or a template, the long ones by full name.
// --amend joins them only with --no-edit.
const NO_OWN_MESSAGE = new Set(["-C", "-c", "--reuse-message", "--reedit-message", "--fixup", "--squash", "-t", "--template"]);

// What a lone git add or commit's own words earn: the refusal and, apart, the
// first word the guard could not resolve.
type Invocation = { verb: string; reason: string | null; unresolved: string | null };

// A word as the lexer read it: its text, and whether the shell hands it to git
// as written.
type Word = { text: string; literal: boolean };

// Where an invocation's paths resolve: the lex host, and the directories the
// verb runs in or the word that stops the guard from placing them.
type Placement = { host: LexHost; bases: string[] | { word: string } };

// The directory a lone git call runs in, as a list of none or one, or the word
// that stops the guard from placing it: the session's working directory,
// moved by the git -C values in order. No working directory answers none.
function basesOf(cwd: string | null, dirs: readonly Word[], host: LexHost): string[] | { word: string } {
  if (cwd === null) return [];
  let base = cwd;
  for (const d of dirs) {
    if (!d.literal) return { word: d.text };
    const r = resolveTarget(d.text, base, host);
    if (r === null) return { word: d.text };
    base = r;
  }
  return [base];
}

// What one pathspec operand of a git add or commit earns: a refusal where it
// names more than one file as written (pathspec magic, ., a glob) or resolves
// to a directory where the verb runs, the refusal for a word the guard cannot
// place, or null.
async function operandOf(verb: string, a: Word, place: () => Promise<Placement>, io: GateIo): Promise<{ reason: string } | { unresolved: string } | null> {
  if (a.text.startsWith(":")) return { reason: pathspecMagic(verb, a.text, io) };
  if (BLANKET_OPERAND.test(a.text)) return { reason: blanketPath(verb, a.text, io) };
  if (!a.literal) return { unresolved: unresolvedWord(verb, a.text, io) };
  const { host, bases } = await place();
  if (!Array.isArray(bases)) return { unresolved: unresolvedWord(verb, bases.word, io) };
  for (const b of bases) {
    const resolved = resolveTarget(a.text, b, host);
    if (resolved === null) return { unresolved: unresolvedWord(verb, a.text, io) };
    if (await host.isDirectory(resolved)) return { reason: blanketPath(verb, a.text, io) };
  }
  return null;
}

// A git add, or git stage under its own name: blanket flags and operands,
// then each remaining operand placed under the directories the add runs in. A
// blanket shape anywhere wins over a word the guard could not resolve.
async function addOf(verb: string, args: readonly Word[], place: () => Promise<Placement>, io: GateIo): Promise<Invocation> {
  let unresolved: string | null = null;
  let operandsOnly = false;
  for (const a of args) {
    if (!operandsOnly && a.literal && a.text === "--") { operandsOnly = true; continue; }
    if (!operandsOnly && a.literal && a.text.startsWith("-")) {
      if (BLANKET_ADD_SHORT.test(a.text) || BLANKET_ADD_LONG.some((o) => longSpelling(a.text, o))) {
        return { verb: "add", reason: blanketPath(verb, a.text, io), unresolved };
      }
      if (longSpelling(a.text, PATHSPEC_FROM_FILE)) return { verb: "add", reason: pathspecFromFile(verb, a.text, io), unresolved };
      continue;
    }
    const r = await operandOf(verb, a, place, io);
    if (r === null) continue;
    if ("reason" in r) return { verb: "add", reason: r.reason, unresolved };
    unresolved ??= r.unresolved;
  }
  return { verb: "add", reason: null, unresolved };
}

// A git commit: its -a, its paths, its message sources and the options that
// name no message of its own, read off its words, then judged in that order.
async function commitOf(args: readonly Word[], place: () => Promise<Placement>, io: GateIo): Promise<Invocation> {
  let unresolved: string | null = null;
  let all: string | null = null;
  let fromFile: string | null = null;
  const operands: Word[] = [];
  const messages: Word[] = [];
  let file: Word | null = null;
  let amend = false;
  let noEdit = false;
  let reuse = false;
  const take = (name: string, value: Word | null) => {
    if (name === "-m" || name === "--message") messages.push(value ?? { text: "", literal: true });
    else if (name === "-F" || name === "--file") file = value;
    else if (NO_OWN_MESSAGE.has(name)) reuse = true;
  };
  let operandsOnly = false;
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (operandsOnly || !a.text.startsWith("-") || a.text === "-") {
      if (!a.literal) unresolved ??= unresolvedWord("commit", a.text, io);
      operands.push(a);
      continue;
    }
    if (a.literal && a.text === "--") { operandsOnly = true; continue; }
    if (a.text.startsWith("--")) {
      const eq = a.text.indexOf("=");
      const name = eq < 0 ? a.text : a.text.slice(0, eq);
      let value: Word | null = eq < 0 ? null : { text: a.text.slice(eq + 1), literal: a.literal };
      if (eq < 0 && !a.literal) { unresolved ??= unresolvedWord("commit", a.text, io); continue; }
      // Each option the name spells, read by its full name, so an
      // abbreviated value option takes its next word as the full one does.
      const options = commitLongOf(name);
      if (eq < 0 && options.some((o) => COMMIT_LONG_VALUE.has(o))) {
        value = args[k + 1] ?? null;
        k++;
      }
      for (const o of options) {
        if (o === PATHSPEC_FROM_FILE) fromFile ??= a.text;
        else if (o === "--all") all = a.text;
        else if (o === "--amend") amend = true;
        else if (o === "--no-edit") noEdit = true;
        else take(o, value);
      }
      continue;
    }
    // A short-flag cluster: boolean letters until one that takes a value.
    let valued = false;
    for (let j = 1; j < a.text.length; j++) {
      const c = a.text[j];
      if (COMMIT_SHORT_VALUE.includes(c)) {
        const rest = a.text.slice(j + 1);
        if (rest !== "") take(`-${c}`, { text: rest, literal: a.literal });
        else { take(`-${c}`, args[k + 1] ?? null); k++; }
        valued = true;
        break;
      }
      if (COMMIT_SHORT_OPTIONAL.includes(c)) { valued = true; break; }
      if (c === "a") all = a.text;
    }
    if (!valued && !a.literal) unresolved ??= unresolvedWord("commit", a.text, io);
  }
  const reasonOf = async (): Promise<string | null> => {
    if (all !== null) return commitAll(all, io);
    if (fromFile !== null) return pathspecFromFile("commit", fromFile, io);
    for (const o of operands) {
      const r = await operandOf("commit", o, place, io);
      if (r === null) continue;
      if ("reason" in r) return r.reason;
      unresolved ??= r.unresolved;
    }
    if (messages.some((m) => !m.literal)) {
      return refusal("a commit message the shell rewrites before git reads it (an -m value holding a variable or a substitution)", MESSAGE_ADVICE, TITLE_RULE);
    }
    const f = file as Word | null;
    if (f !== null && f.literal && f.text === "-") return STDIN_MESSAGE;
    if (messages.length > 0) return titleReason(messages[0].text, null, io.quote);
    if (f === null) {
      if (reuse || (amend && noEdit)) return null;
      return refusal("a git commit that names no message, whose title it cannot check", "Pass -m with a title on the shape, or -F with a file whose first line is on it", TITLE_RULE);
    }
    if (!f.literal) { unresolved ??= unresolvedWord("commit", f.text, io); return null; }
    if (DEVICE_NAME.test(f.text.split(/[\\/]/).pop() ?? "")) {
      return refusal(`a commit message file that names a device (${shown(f.text, io)}), which git reads until the device closes`, "Write the message to a file with an ordinary name, then pass -F with its path", TITLE_RULE);
    }
    const { host, bases } = await place();
    if (!Array.isArray(bases)) { unresolved ??= unresolvedWord("commit", bases.word, io); return null; }
    for (const b of bases) {
      const resolved = resolveTarget(f.text, b, host);
      if (resolved === null) { unresolved ??= unresolvedWord("commit", f.text, io); return null; }
      const text = await io.readFile(resolved);
      if (text !== null) return titleReason(text, f.text, io.quote);
    }
    return refusal(`a commit message file it cannot read (${shown(f.text, io)})`, "Write the file in its own call first, then pass -F with its path", TITLE_RULE);
  };
  const reason = await reasonOf();
  return { verb: "commit", reason, unresolved };
}

// A segment's literal flags as PowerShell reads them. tokens() marks a word
// holding a backslash outside quotes as one the shell may rewrite, which is
// bash's reading, since bash drops a backslash before a letter. PowerShell
// hands it to git as written, so each such backslash is read as the path
// separator it is, by reading the segment again with it spelled as a slash.
// A backslash before a quote is left to tokens(), as is every other
// character, so a $, a backtick or a brace stays one the shell may rewrite.
// `segMasked` is the masked command over the segment's range, where a
// backslash still standing is one outside quotes.
function powershellLiteral(seg: string, segMasked: string): boolean[] {
  const chars = seg.split("");
  for (let k = 0; k < chars.length; k++) {
    if (chars[k] === "\\" && segMasked[k] === "\\" && chars[k + 1] !== '"' && chars[k + 1] !== "'") chars[k] = "/";
  }
  const literal: boolean[] = [];
  tokens(chars.join(""), literal);
  return literal;
}

// The verbs the guard governs. git stage is git add under another name.
const GOVERNED_VERBS = new Set(["add", "stage", "commit", "push"]);

// A word git can read as a subcommand name.
const SUBCOMMAND_SHAPE = /^[A-Za-z][A-Za-z0-9-]*$/;

// A config key defining a git alias, the bound the read-only guard reads: -c
// alias.x=..., --config-env alias.x=... or --config-env=alias.x..., the key
// in any letter case.
const ALIAS_KEY = /^alias\./i;
const ALIAS_JOINED = /^--config-env=alias\./i;

// A word whose one character outside tokens()'s literal set is a leading ~
// before a slash. On a Bash call, where tokens() marked such a word
// rewritten, the ~ standing unquoted, bash expands it to the home directory,
// one fixed value, and resolveTarget expands it the same way, so it is read as
// literal. Every other word opening with ~ is read as one the guard cannot
// resolve: resolveTarget expands a ~ whether or not it was quoted, while bash
// hands git a quoted ~ as written and PowerShell any ~.
const HOME_WORD = /^~\/[A-Za-z0-9_\-./:=,+]*$/;

// Why a git call's verb is unknown to the guard: no verb word is left after
// its global flags (absent); the verb word, or a -c or --config-env value
// ahead of it, is one the shell rewrites, or the verb word is off a subcommand
// name's shape (unread), since a rewritten config value may define an alias;
// or a -c or --config-env ahead of it defines a git alias, whose real verb
// sits in the alias value (alias).
type UnknownVerb = { why: "absent" } | { why: "unread"; word: string; literal: boolean } | { why: "alias" };

// One git call the guard governs: a git add, stage, commit or push, or a call
// whose verb it cannot know. Its verb, lowercased, or "unknown" with why; the
// nesting depth it was found at; the index just past its git word in the
// command it was found in; the -C values ahead of the verb; every word after
// the git word; and the words after the verb.
type GitCall = { verb: string; unknown: UnknownVerb | null; depth: number; at: number; dirs: Word[]; words: Word[]; args: Word[] };

// The git call whose words start at `at`, or null where its verb is a
// literal, well-shaped one the guard does not govern and no alias is defined
// ahead of it: its global flags stepped over as the read-only guard steps
// over them, with each -C value kept and each alias key noted, then its verb.
// `powershell` is true for the words of a PowerShell call's own command line.
function gitCallAt(cmd: string, masked: string, at: number, depth: number, powershell: boolean): GitCall | null {
  const seg = segment(cmd, masked, at);
  let literal: boolean[] = [];
  const toks = tokens(seg, literal);
  if (powershell) {
    const read = powershellLiteral(seg, masked.slice(at, at + seg.length));
    if (read.length === literal.length) literal = read;
  }
  const words: Word[] = toks.map((text, k) => ({ text, literal: text.startsWith("~") ? !powershell && HOME_WORD.test(text) && !literal[k] : literal[k] }));
  const dirs: Word[] = [];
  let alias = false;
  let config: string | null = null;
  let i = 0;
  while (i < words.length && words[i].text.startsWith("-")) {
    const flag = words[i].text;
    if (flag === "-C" && i + 1 < words.length) dirs.push(words[i + 1]);
    if (((flag === "-c" || flag === "--config-env") && ALIAS_KEY.test(words[i + 1]?.text ?? "")) || ALIAS_JOINED.test(flag)) alias = true;
    if ((flag === "-c" || flag === "--config-env") && words[i + 1] !== undefined && !words[i + 1].literal) config ??= words[i + 1].text;
    if (/^--config-env=/i.test(flag) && !words[i].literal) config ??= flag;
    i += GIT_VALUE_FLAGS.test(flag) ? 2 : 1;
  }
  const args = words.slice(i + 1);
  const unknown: UnknownVerb | null = alias ? { why: "alias" }
    : config !== null ? { why: "unread", word: config, literal: false }
      : i >= words.length ? { why: "absent" }
        : !words[i].literal || !SUBCOMMAND_SHAPE.test(words[i].text) ? { why: "unread", word: words[i].text, literal: words[i].literal }
          : null;
  if (unknown !== null) return { verb: "unknown", unknown, depth, at, dirs, words, args };
  const verb = words[i].text.toLowerCase();
  if (!GOVERNED_VERBS.has(verb)) return null;
  return { verb, unknown: null, depth, at, dirs, words, args };
}

// A command read the read-only guard's way, in the shared-state guard's
// order, under the reading `exact` selects. The legacy reading: a heredoc
// delimiter word `offendingDelimiter` refuses returned before any body is
// read, as `delimiter`, with the text left unmasked; otherwise heredoc bodies
// found on a body-blind mask, so a quote inside a body opens no span that
// would hide the command text after it, continuations spliced, then the quote
// mask, with each substitution interior collected into `subs`. The exact
// reading: the first fault `heredocWalk` returns, any `DelimiterFault` kind,
// returned the same way; otherwise the walk's data and live bodies,
// continuations spliced outside the data bodies, a live body's among them
// since bash removes them as it reads the body, then `maskExact`, which reads
// a word-start # as a comment and a body's quotes as bytes. The splice reads
// the reading's
// own quote mask of the text as handed in, so a pair inside a single-quoted
// span stays as typed. `join` and `boundary` are the splice's reading of this
// text, as `spliceContinuations` takes them; the joined readings shorten the
// text, so the data spans come back shifted and the live spans are read
// through the splice's map onto it.
//
// Where `data` is set, each body the lexer's dataBodies reads as data is
// then blanked to spaces in the masked copy under either reading, through
// `blankData`, so the git-word search and the nested-payload read see
// nothing in it; a substitution opener inside a body the reading holds is
// data the mask never collects. Every other body stays command text, and a
// heredoc fault returns before any body is blanked. `data` is set only at
// the top level of a Bash call. A PowerShell call has no heredoc, so every
// body-shaped range in one stays command text. Below the top level the text
// is a payload some executor was handed, and what consumes that executor's
// own output sits in the command around it, out of this string (sh -c "cat
// <<'EOF' ... EOF" | sh runs the body while the payload alone reads as a
// sink copying stdin), so no body there is data.
function maskOf(cmd: string, subs: Span[], join: boolean, boundary: number, exact: boolean, data: boolean): { cmd: string; masked: string; delimiter: DelimiterFault | null } {
  if (exact) {
    const walk = heredocWalk(cmd, "", true);
    if (walk.fault !== null) return { cmd, masked: cmd, delimiter: walk.fault };
    const joined = spliceContinuations(cmd, walk.data, maskExact(cmd, walk.data, walk.live), join, boundary);
    const live = walk.live.map(s => ({ from: joined.at(s.from), to: joined.at(s.to) }));
    const masked = maskExact(joined.cmd, joined.bodies, live, subs);
    return { cmd: joined.cmd, masked: data ? blankData(cmd, walk.data, joined, masked) : masked, delimiter: null };
  }
  const bare = maskQuoted(cmd);
  const delimiter = offendingDelimiter(cmd, bare);
  if (delimiter !== null) return { cmd, masked: cmd, delimiter };
  const bodies = heredocBodies(cmd, bare);
  const joined = spliceContinuations(cmd, bodies, maskQuoted(cmd, bodies), join, boundary);
  const masked = maskQuoted(joined.cmd, joined.bodies, subs);
  return { cmd: joined.cmd, masked: data ? blankData(cmd, bodies, joined, masked) : masked, delimiter: null };
}

// What one text's read finds: its git calls, or the heredoc fault that ended
// the read with none, or that the text was refused unread for its in-word
// continuations.
type GitCalls = { calls: GitCall[]; delimiter: DelimiterFault | null; capped: boolean };

// Every git add, stage, commit and push the command runs, and every git call
// of unknown verb: the top level's in reading order, then each substitution
// interior and nested payload read one level deeper, to DEPTH_BOUND, as
// command text whatever shell runs it, so only the top level reads a
// PowerShell call's backslashes as separators, each read under the reading
// `exact` selects. A nested text whose heredoc fault `maskOf` returns ends the
// read there, as `delimiter` with no calls, so the gate refuses on it before
// any git call is judged.
// The search reads each { and } outside quotes as a ;, so a git word opening
// a PowerShell script block, as in if (...) {git add .} or &{git add .},
// stands in command position as PowerShell reads it. Each nested text is read
// under `readUnderContinuations` on its own text, under the same `exact`, and
// the calls it yields are those every reading of it finds, so a call any
// reading shows is judged; a heredoc fault or the continuation cap under any
// reading ends the read. The read of each nested text is held in `memo`, the
// call's, keyed on the text, its depth and `exact`, so the same text handed
// down by several outer readings reads once and yields the same calls.
async function gitCallsOf(cmd: string, masked: string, subs: readonly Span[], depth: number, powershell: boolean, exact: boolean, memo: VerdictMemo): Promise<GitCalls> {
  const search = masked.replace(/[{}]/g, ";");
  const calls: GitCall[] = [];
  for (const hit of commandPositions(search, ["git"])) {
    const call = gitCallAt(cmd, search, hit.at, depth, powershell && depth === 0);
    if (call !== null) calls.push(call);
  }
  if (depth >= DEPTH_BOUND) return { calls, delimiter: null, capped: false };
  const inner = [...subs.map((s) => cmd.slice(s.from, s.to)), ...nestedPayloads(cmd, search)];
  for (const text of inner) {
    const nested = await memoized(memo, `${depth + 1}:${exact ? "exact" : "legacy"}`, text, () => readUnderContinuations<GitCalls>(
      text,
      exact,
      (t, join, boundary) => {
        const innerSubs: Span[] = [];
        const read = maskOf(t, innerSubs, join, boundary, exact, false);
        if (read.delimiter !== null) return { calls: [], delimiter: read.delimiter, capped: false };
        return gitCallsOf(read.cmd, read.masked, innerSubs, depth + 1, powershell, exact, memo);
      },
      (r) => r.delimiter !== null || r.capped,
      () => ({ calls: [], delimiter: null, capped: true }),
      (rs) => ({ calls: rs.flatMap((r) => r.calls), delimiter: null, capped: false }),
    ));
    if (nested.delimiter !== null || nested.capped) return nested;
    calls.push(...nested.calls);
  }
  return { calls, delimiter: null, capped: false };
}

// What makes a command compound, read on the masked command, where every
// quoted character is blanked: a separator, pipe or background &; a subshell,
// brace group or script block; a redirect or heredoc; a backtick; a line
// break. A $ is not among them, nor a substitution's sentinel: as a variable
// or a substitution spells it, it marks its word as one the shell rewrites,
// which commitOf or loneReason refuses, and a git call inside a substitution
// is never the lone top-level call.
const COMPOUND_MARK = /[;|&(){}<>`\r\n]/;

// True where the command is one lone plain git command, so the shell runs the
// git call `first` and nothing else: the masked command, trimmed, holds no
// COMPOUND_MARK, and `first` is a top-level call whose git word is the
// command's first word, in any spelling commandPositions accepts (\git, a path
// prefix, .exe).
function isLone(masked: string, first: GitCall): boolean {
  if (COMPOUND_MARK.test(masked.trim())) return false;
  return leadsCommand(masked, first, /\s/);
}

// What the text before a handled call's git word may not hold: a blank, a
// COMPOUND_MARK, a $, a quote, or a control character, the quote mask and the
// substitution sentinel among them. The handled form reads no mark before the
// git word, so this test alone keeps a command glued in front of it, as in
// ls;git push | tail -3, out of the form, while \git, a path prefix and .exe
// still lead.
const HANDLED_LEAD_REFUSED = new RegExp(`[\\s$'"\\x00-\\x1f]|${COMPOUND_MARK.source}`);

// True where `first` is a top-level call whose git word is the command's
// first word: the text from the command's first non-blank character to the
// end of the git word holds nothing `refused` matches.
function leadsCommand(masked: string, first: GitCall, refused: RegExp): boolean {
  if (first.depth !== 0) return false;
  const lead = masked.length - masked.trimStart().length;
  return !refused.test(masked.slice(lead, first.at));
}

// The filters a handled git call's output may pass through or be read back
// by, each spelled bare and lowercase. Each reads its input or a named file
// and writes only to its own output.
const HANDLED_FILTERS = new Set(["tail", "head", "grep"]);

// A redirect target's spelling the handled form reads: a relative path of
// letters, digits, dots, dashes and underscores, in segments split by single
// slashes, opening with no dash.
const TARGET_PATH = /^(?!-)[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

// A target segment that names a Windows device, with or without an
// extension. Some Windows versions open such a name as the device in any
// folder, so the form refuses it in any segment.
const TARGET_DEVICE = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\..*)?$/i;

// An echo word: $? and ASCII letters, digits and _ = : . / -, bare, or the
// same with blanks inside one pair of double quotes.
const ECHO_WORD = /^(?:[A-Za-z0-9_=:./-]|\$\?)+$|^"(?:[A-Za-z0-9 \t_=:./-]|\$\?)*"$/;

// A word the lexer would read as a git call's name.
const GIT_NAME = /^(?:.*\/)?git(?:\.(?:exe|cmd|bat|ps1))?$/i;

// The characters that end a word in the handled tail, and the ones the tail
// refuses wherever they stand outside quotes.
const TAIL_BREAK = " \t\n;|&<>";
const TAIL_REFUSED = "(){}`#\r";

// One piece of the text after a handled git call: a word, as its range in the
// command; a pipe; a separator, ; or a line break; or a redirect, with the
// descriptors it sends (1 standard output, 2 standard error) and its
// target's range, or no target for 2>&1.
type Piece = { kind: "word"; from: number; to: number } | { kind: "pipe" } | { kind: "sep" }
  | { kind: "redirect"; fds: number; target: { from: number; to: number } | null };

// The end of the word that opens at `from` in the masked text, or -1 where the
// word holds a character the tail refuses: one of TAIL_REFUSED, a control
// character other than a quoted span's mask, the substitution sentinel, or a
// backslash escaping a blank, a break, a refused character, a $ or nothing.
function tailWordEnd(masked: string, from: number, to: number): number {
  let j = from;
  while (j < to && !TAIL_BREAK.includes(masked[j])) {
    const c = masked[j];
    if (TAIL_REFUSED.includes(c) || c === "\x02" || (c < " " && c !== "\x00" && c !== "\t")) return -1;
    if (c === "\\") {
      const next = masked[j + 1];
      if (j + 1 >= to || TAIL_BREAK.includes(next) || TAIL_REFUSED.includes(next) || next === "$" || next < " ") return -1;
      j += 2;
      continue;
    }
    j++;
  }
  return j;
}

// The pieces of the masked text over [from, to), or null where any of it is
// off the handled grammar's alphabet: a character the tail refuses, &&, ||, |&,
// a lone &, <, >|, >&, &>>, a descriptor other than a lone 2 before a redirect,
// a 2> other than 2>&1, 2> or 2>>, or a redirect with no target.
function tailPieces(masked: string, from: number, to: number): Piece[] | null {
  const pieces: Piece[] = [];
  // True where index `k` lies inside the tail and holds one of `set`.
  const charIn = (set: string, k: number): boolean => k < to && set.includes(masked[k]);
  // The target word after a redirect operator ending at `at`, blanks allowed
  // before it, or null where none stands there or it is a descriptor number.
  const targetAt = (at: number): { from: number; to: number } | null => {
    let k = at;
    while (k < to && (masked[k] === " " || masked[k] === "\t")) k++;
    const e = tailWordEnd(masked, k, to);
    if (e <= k || (/^[0-9]+$/.test(masked.slice(k, e)) && charIn("<>&", e))) return null;
    return { from: k, to: e };
  };
  // A redirect whose operator ends at `opEnd`, sending `fds`.
  const redirect = (opEnd: number, fds: number): number => {
    if (charIn("&|(<>", opEnd)) return -1;
    const target = targetAt(opEnd);
    if (target === null) return -1;
    pieces.push({ kind: "redirect", fds, target });
    return target.to;
  };
  let i = from;
  while (i < to) {
    const c = masked[i];
    if (c === " " || c === "\t") { i++; continue; }
    if (c === "\n" || c === ";") { pieces.push({ kind: "sep" }); i++; continue; }
    if (c === "|") {
      if (masked[i + 1] === "|" || masked[i + 1] === "&") return null;
      pieces.push({ kind: "pipe" });
      i++;
      continue;
    }
    if (c === "&") {
      if (masked[i + 1] !== ">" || masked[i + 2] === ">") return null;
      i = redirect(i + 2, 3);
    } else if (c === ">") {
      i = masked[i + 1] === ">" ? redirect(i + 2, 1) : redirect(i + 1, 1);
    } else if (c === "<") {
      return null;
    } else {
      const e = tailWordEnd(masked, i, to);
      if (e < 0) return null;
      const word = masked.slice(i, e);
      if (/^[0-9]+$/.test(word) && charIn("<>&", e)) {
        if (word !== "2" || masked[e] !== ">") return null;
        if (masked.startsWith(">&1", e) && (e + 3 >= to || " \t\n;|>".includes(masked[e + 3]))) {
          pieces.push({ kind: "redirect", fds: 2, target: null });
          i = e + 3;
        } else {
          i = masked[e + 1] === ">" ? redirect(e + 2, 2) : redirect(e + 1, 2);
        }
      } else {
        pieces.push({ kind: "word", from: i, to: e });
        i = e;
      }
    }
    if (i < 0) return null;
  }
  return pieces;
}

// True where a word reaches its command as the text written: no substitution,
// no $ or backtick outside single quotes, every quote closed, and the masked
// copy agreeing with the reading here on which characters are quoted, so the
// word is read as the mask read it.
function literalWord(raw: string, mask: string): boolean {
  if (mask.includes("\x02")) return false;
  let q = "";
  for (let k = 0; k < raw.length; k++) {
    const ch = raw[k];
    if (q !== "") {
      if (ch === q) { if (mask[k] !== ch) return false; q = ""; continue; }
      if (mask[k] !== "\x00") return false;
      if (q === '"' && (ch === "$" || ch === "`")) return false;
      if (q === '"' && ch === "\\") { k++; if (mask[k] !== "\x00") return false; }
      continue;
    }
    if (mask[k] !== ch || ch === "$" || ch === "`" || ch < " ") return false;
    if (ch === "'" || ch === '"') q = ch;
    else if (ch === "\\") { k++; if (mask[k] !== raw[k]) return false; }
  }
  return q === "";
}

// A redirect target's path as the shell opens it, or null where the gate does
// not read it as a file the git step's output may go to. The target is bare,
// or wrapped whole in one pair of quotes, with the masked copy reading the
// same quotes. Inside them it is /dev/null, or a relative path TARGET_PATH
// reads, so it holds no colon, no backslash, no blank, no expansion and no
// quote, and opens with no slash and no dash. No segment of that path is two
// dots or more, which climbs out of the checkout; .git in any letter case
// with any closing dots, since a write there can plant a hook or rewrite a
// ref; or a name TARGET_DEVICE reads, since Windows opens it as a device.
function targetPath(raw: string, mask: string): string | null {
  const wrapped = raw.length >= 2 && (raw[0] === '"' || raw[0] === "'") && raw[raw.length - 1] === raw[0];
  const inner = wrapped ? raw.slice(1, -1) : raw;
  if (mask !== (wrapped ? raw[0] + "\x00".repeat(inner.length) + raw[0] : raw)) return null;
  if (inner === "/dev/null") return inner;
  if (!TARGET_PATH.test(inner)) return null;
  const refused = (s: string) => /^\.{2,}$/.test(s) || /^\.git\.*$/i.test(s) || TARGET_DEVICE.test(s);
  return inner.split("/").some(refused) ? null : inner;
}

// Where the command is one git call with its output handled, the index at
// which the call's own words end and the path of each redirect target, as the
// shell opens it; null where it is not. The command fits where `first`, the
// only git call found at any depth that the gate governs or whose verb it
// cannot know, leads it with nothing HANDLED_LEAD_REFUSED matches before its
// git word, the masked text, trimmed, holds no #, the call's
// words end at a mark no backslash escapes, and the text after them is one
// of:
//   piped: an optional 2>&1, then one stage or more, each | and a filter of
//     HANDLED_FILTERS with literal words and no redirect;
//   to a file or to the caller: one or two redirects with nothing between
//     them, each >, >>, 2>, 2>> or &> with a target targetPath reads, or
//     2>&1, which stands only beside a redirect with a target, the two
//     sending different descriptors;
// then, only after the to-a-file form whose redirects send standard output to
// a file, since only there does $? report on the git step rather than on a
// filter, one echo after ; or a line break, its words ECHO_WORD and none a git
// name; then, after the echo alone, one read back after ; or a line break, a filter of
// HANDLED_FILTERS with literal words whose last word is the standard-output
// target spelled as the redirect spells it. Nothing else follows. A
// descriptor digit directly before a redirect, the 2 of 2>&1, is part of the
// redirect, so the call's words end before it.
function handledEnd(cmd: string, masked: string, first: GitCall): { end: number; targets: string[] } | null {
  if (!leadsCommand(masked, first, HANDLED_LEAD_REFUSED)) return null;
  const to = masked.trimEnd().length;
  if (masked.slice(0, to).includes("#")) return null;
  let mark = first.at;
  while (mark < to && !COMPOUND_MARK.test(masked[mark])) mark++;
  if (mark >= to) return null;
  let escapes = 0;
  while (masked[mark - 1 - escapes] === "\\") escapes++;
  if (escapes % 2 === 1) return null;
  let end = mark;
  let d = mark;
  while (d > first.at && /[0-9]/.test(masked[d - 1])) d--;
  if (d < mark && /\s/.test(masked[d - 1]) && "<>&".includes(masked[mark])) {
    if (masked.slice(d, mark) !== "2" || masked[mark] !== ">") return null;
    end = d;
  }
  const pieces = tailPieces(masked, end, to);
  if (pieces === null) return null;
  const raw = (w: { from: number; to: number }) => cmd.slice(w.from, w.to);
  const literal = (w: { from: number; to: number }) => literalWord(raw(w), masked.slice(w.from, w.to));
  let p = 0;
  // A filter and its literal words, from piece p, or null where p opens no
  // filter or a word after it is not literal.
  const filter = (): Extract<Piece, { kind: "word" }>[] | null => {
    const name = pieces[p];
    if (name?.kind !== "word" || !HANDLED_FILTERS.has(raw(name))) return null;
    const words = [name];
    for (p++; pieces[p]?.kind === "word"; p++) {
      const w = pieces[p] as Extract<Piece, { kind: "word" }>;
      if (!literal(w)) return null;
      words.push(w);
    }
    return words;
  };
  let stdout: { from: number; to: number } | null = null;
  const targets: string[] = [];
  const lead = pieces[0];
  if (lead?.kind === "redirect" && lead.target === null && pieces[1]?.kind === "pipe") p = 1;
  if (pieces[p]?.kind === "pipe") {
    while (pieces[p]?.kind === "pipe") {
      p++;
      if (filter() === null) return null;
    }
  } else {
    const redirects: Extract<Piece, { kind: "redirect" }>[] = [];
    while (redirects.length < 2 && pieces[p]?.kind === "redirect") redirects.push(pieces[p++] as Extract<Piece, { kind: "redirect" }>);
    if (redirects.length === 0 || redirects.every((r) => r.target === null)) return null;
    if (redirects.length === 2 && (redirects[0].fds & redirects[1].fds) !== 0) return null;
    for (const r of redirects) {
      if (r.target === null) continue;
      const target = targetPath(raw(r.target), masked.slice(r.target.from, r.target.to));
      if (target === null) return null;
      targets.push(target);
      if ((r.fds & 1) !== 0) stdout = r.target;
    }
  }
  if (pieces[p]?.kind === "sep") {
    if (stdout === null) return null;
    p++;
    const echo = pieces[p];
    if (echo?.kind !== "word" || raw(echo) !== "echo") return null;
    let words = 0;
    for (p++; pieces[p]?.kind === "word"; p++, words++) {
      const w = pieces[p] as Extract<Piece, { kind: "word" }>;
      if (!ECHO_WORD.test(raw(w)) || masked.slice(w.from, w.to).includes("\x02") || GIT_NAME.test(raw(w))) return null;
    }
    if (words === 0) return null;
    if (pieces[p]?.kind === "sep") {
      p++;
      const read = filter();
      if (read === null || read.length < 2 || raw(read[read.length - 1]) !== raw(stdout)) return null;
    }
  }
  return p === pieces.length ? { end, targets } : null;
}

// The refusal a lone git call's own words earn, or null. A call of unknown
// verb is refused for a command-line alias or a verb word it cannot read, and
// one with no verb word, such as git --version, goes on with no grammar of its
// own. Then the add or commit grammar's own refusal, then the first word it
// could not resolve, then any other word after the git word the shell may
// rewrite, since a lone command passes only with literal words. The order
// refuses a command the guard does resolve on what it resolves to.
async function loneReason(call: GitCall, cwd: string | null, host: () => Promise<LexHost>, io: GateIo): Promise<string | null> {
  const unknown = call.unknown;
  if (unknown !== null && unknown.why === "alias") return ALIAS_DEFINED;
  if (unknown !== null && unknown.why === "unread") return unresolvedWord("subcommand", unknown.word, io);
  let placed: Promise<Placement> | null = null;
  const place = () => (placed ??= host().then((h) => ({ host: h, bases: basesOf(cwd, call.dirs, h) })));
  const judged = call.verb === "commit" ? await commitOf(call.args, place, io)
    : call.verb === "push" || call.unknown !== null ? null
      : await addOf(call.verb, call.args, place, io);
  if (judged !== null && judged.reason !== null) return judged.reason;
  if (judged !== null && judged.unresolved !== null) return judged.unresolved;
  const rewritten = call.words.find((w) => !w.literal);
  return rewritten === undefined ? null : unresolvedWord(call.unknown === null ? call.verb : "subcommand", rewritten.text, io);
}

// The refusal for a command under the reading `exact` selects, or null. A
// command carrying a heredoc fault `maskOf` returns, at any depth read, is
// refused naming the fault's text before any git call is judged. A command running no git add,
// stage, commit or push, and no git call of unknown verb, passes. One running any is
// refused by the two chain rules over every named verb it runs, then as
// compound unless it is one lone plain git command, or, on the Bash tool, its
// one git call with its output handled as handledEnd reads it, which takes
// its own words' refusal, the handled call read over its words alone, with a
// redirect target spelled as one of those words refused as compound. So a git
// with no verb word passes alone or, on the Bash tool, as that one call with
// its output handled, as in git --version 2>&1 | head -1, and is compound
// anywhere else.
// A compound command whose every git word reads as an operand, with no word
// after it or a literal one off a subcommand name's shape, is refused with
// the advice to quote the word. A compound command whose every git call is a
// commit reading its message from standard input, as a heredoc or a pipe
// feeds it, takes the standard-input refusal, whose advice it can follow.
// `join` and `boundary` are the splice's reading of the top-level text, as
// `spliceContinuations` takes them, `exact` the reading of comments and
// heredoc bodies the gate's decide chose for this pass, carried to every
// depth, and `cmd` arrives with its CRLF pairs normalized once by the gate's
// decide, while `raw` is the command as the hook received it, the text
// merged-pr-push reads. A text at any depth past the in-word continuation
// cap is refused unread. `memo` is the call's, holding each nested text's
// read.
async function gateReason(cmd: string, raw: string, cwd: string | null, powershell: boolean, join: boolean, boundary: number, exact: boolean, host: () => Promise<LexHost>, io: GateIo, memo: VerdictMemo): Promise<string | null> {
  const subs: Span[] = [];
  const read = maskOf(cmd, subs, join, boundary, exact, !powershell);
  if (read.delimiter !== null) return delimiterRefusal(read.delimiter, io);
  const calls = await gitCallsOf(read.cmd, read.masked, subs, 0, powershell, exact, memo);
  if (calls.delimiter !== null) return delimiterRefusal(calls.delimiter, io);
  if (calls.capped) return CAPPED_CONTINUATIONS;
  const found = calls.calls;
  if (found.length === 0) return null;
  const runs = (...verbs: string[]) => found.some((x) => verbs.includes(x.verb));
  if (runs("add", "stage") && runs("commit")) return ADD_AND_COMMIT;
  if (runs("commit") && runs("push")) return COMMIT_AND_PUSH;
  const operands = found.every((x) => x.unknown !== null && (x.unknown.why === "absent" || (x.unknown.why === "unread" && x.unknown.literal)));
  if (found.every((x) => x.verb === "commit" && readsStdin(x.args))) return STDIN_MESSAGE;
  if (isLone(read.masked, found[0])) return loneReason(found[0], cwd, host, io);
  const handled = found.length === 1 && !powershell ? handledEnd(read.cmd, read.masked, found[0]) : null;
  if (handled === null) return operands ? GIT_OPERAND : COMPOUND;
  // A handled command passes only where merged-pr-push, which reads the same
  // hook command through its own pushCall, judges it no more weakly than the
  // git call alone. Where pushCall finds a push in the command as the hook holds
  // it, the command is off the form unless the gate read that text unchanged,
  // with no line continuation and no CRLF, so the handling's offset is an
  // offset in it. Then pushCall reads the command again, cut where the
  // handling begins. Where it finds a push there too, both readings must name
  // the same -C folders and the same redirecting option, and the whole
  // reading's operands, split on blanks, must be the cut reading's, or those
  // followed by one final 2, the descriptor digit of 2>&1 or 2>, which
  // pushCall keeps. That 2 is tolerated only where the cut reading holds no
  // word, or two or more, not opening with -: merged-pr-push takes the second
  // such word as the branch, so beside exactly one it would stand as the
  // branch and the checkout read would be skipped. So where merged-pr-push
  // reads a push in the git call alone, no word of the handling, and no later
  // push word in a quoted operand, moves it.
  const whole = pushCall(raw);
  if (whole !== null) {
    if (read.cmd !== raw) return COMPOUND;
    const lone = pushCall(raw.slice(0, handled.end));
    if (lone !== null) {
      const words = (text: string) => text.split(/\s+/).filter((t) => t !== "");
      const cut = words(lone.operands);
      const all = words(whole.operands);
      const digit = all.length === cut.length + 1 && all[cut.length] === "2";
      const sameDirs = whole.dirs.length === lone.dirs.length && whole.dirs.every((d, k) => d === lone.dirs[k]);
      if (whole.redirect !== lone.redirect || !sameDirs) return COMPOUND;
      if (!cut.every((t, k) => all[k] === t) || !(all.length === cut.length || digit)) return COMPOUND;
      if (digit && cut.filter((t) => !t.startsWith("-")).length === 1) return COMPOUND;
    }
  }
  // The call read again over its own words alone, which end where its
  // handling begins. A redirect target spelled as one of those words, such as
  // the file a git add stages or the file a commit's -F reads, is off the
  // form, since the shell empties the file before git reads it.
  const call = gitCallAt(read.cmd.slice(0, handled.end), read.masked.slice(0, handled.end), found[0].at, 0, powershell);
  if (call === null || call.words.some((w) => handled.targets.includes(w.text))) return COMPOUND;
  return loneReason(call, cwd, host, io);
}

// The no-git test the matcher and decide share: a plain scan, in any letter
// case, since the lexer matches the git name in any case. It runs on the raw
// text and, where that misses, on the text with every backslash-newline pair
// removed, a carriage return between the two included, so a git name split
// across a line continuation reaches the lexer, which reads the joined name.
// The second scan only adds matches, so no call the raw scan passed to the
// lexer is lost. It removes one backslash per pair, so a name split by a
// doubled backslash and a newline inside a double-quoted payload, which a
// nested shell joins once the outer shell halves the run, still passes
// unlexed. On the PowerShell tool, where a backslash-newline continues no
// line, the second scan can hand the lexer a name PowerShell never forms,
// and the lexer's joined reading refuses it, an over-deny accepted with the
// guard's reading of PowerShell text as bash.
function namesGit(cmd: unknown): cmd is string {
  const git = /git/i;
  return typeof cmd === "string" && (git.test(cmd) || git.test(cmd.replace(/\\\r?\n/g, "")));
}

// What the guard reaches through hooks/index.ts: the lexer's host for one
// call, the text of a file, or null where it cannot be read, and the fold and
// bracket guard a quoted title takes on its way to the model.
export type GitCommitGateDeps = {
  lexHost(): Promise<LexHost>;
  readFile(path: string): Promise<string | null>;
  quote(text: string): string;
};

type GateIo = Pick<GitCommitGateDeps, "readFile" | "quote">;

/**
 * Denies a Bash or PowerShell command that chains a git add with a git commit
 * or a git commit with a git push, holds a git add, commit or push inside a
 * compound command, stages or commits by blanket, commits with -a, commits a
 * title off the shape or a message the guard cannot read, holds a word the
 * shell may rewrite in a lone git add, commit or push, or runs a git whose
 * subcommand it cannot know, a git with no subcommand passing only alone or,
 * on the Bash tool, with its output handled,
 * with one line naming the shape, what to do instead and the doctrine bullet.
 * Any session's call, keyed on no agent type. A command with no "git" in it
 * matches nothing. The cwd is the session's, trimmed.
 */
export function gitCommitGateGuard(deps: GitCommitGateDeps): BeforeGuard {
  return {
    name: "git-commit-gate",
    matches: (e: GuardCall) => (e.tool === "Bash" || e.tool === "PowerShell") && namesGit(e.command),
    decide: async (e: GuardCall, ctx: GuardContext) => {
      const cmd = e.command;
      if (!namesGit(cmd)) return {};
      const cwd = typeof ctx.cwd === "string" && ctx.cwd.trim() ? ctx.cwd.trim() : null;
      let lexHost: Promise<LexHost> | null = null;
      const host = () => (lexHost ??= deps.lexHost());
      try {
        // The command, its CRLF pairs normalized once here, is read under
        // every reading of its continuations, the two-space reading first so
        // every refusal it gives keeps its reason byte for byte, and a refusal
        // from any reading is the gate's refusal. That family runs under the
        // legacy reading of comments and heredoc bodies first. Where it allows
        // and the exact reading can differ, by `exactReadingDiffers`, it runs
        // again under the exact reading, so a refusal from any pairing of a
        // continuation reading with either stands. The memo holds each nested
        // text's read for this call.
        const memo: VerdictMemo = new Map();
        const unix = cmd.replace(/\r\n/g, "\n");
        const under = (exact: boolean) => readUnderContinuations(
          unix,
          exact,
          (text, join, boundary) => gateReason(text, cmd, cwd, e.tool === "PowerShell", join, boundary, exact, host, deps, memo),
          (r) => r !== null,
          () => CAPPED_CONTINUATIONS,
        );
        let reason = await under(false);
        if (reason === null && exactReadingDiffers(unix)) reason = await under(true);
        return reason === null ? {} : { deny: reason };
      } catch (err) {
        const failure = (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").trim();
        return { deny: refusal(`a command it could not finish reading (${deps.quote(failure)}), rather than pass an unread git add, commit or push`, "Run each git step as its own plain call", WINDOW_RULE) };
      }
    },
  };
}
