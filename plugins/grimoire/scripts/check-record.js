#!/usr/bin/env node
// check-record: prints one line that names a check, its exit code and the
// commit it ran on. Run it in the checkout the check ran in, right after the
// checked command:
//
//   node check-record.js --name <name> --code <code>
//
// It prints one line on standard output and nothing else there:
//
//   check-result <name> exit <code> at <commit word>
//
// <name> is 1 to 20 characters, lower-case letters, digits and hyphens,
// opening with a letter or digit. <code> is a whole number with an optional
// leading minus sign. A code from 0 to 255 is kept, and any other whole
// number is recorded as 255, since a Windows program can exit on a code
// outside that range. The commit word is the first seven characters of
// `git rev-parse --short=7 HEAD`, with `+` after them where
// `git status --porcelain` prints any line, and `none` where either git call
// fails, as it does outside a repository.
//
// The two shell forms that record a check run the checked command at a
// command position and hand the shell's own status to this script:
//
//   Bash:        <command> ; node <path>/check-record.js --name <name> --code $?
//   PowerShell:  <command> ; node <path>/check-record.js --name <name> --code $LASTEXITCODE
//
// On PowerShell the checked command must be a program, since $LASTEXITCODE
// keeps an earlier program's code after a cmdlet. Where no program has run,
// $LASTEXITCODE is $null, and PowerShell passes an empty --code or drops the
// argument, so --code is empty or absent, and either is refused.
//
// The personas plugin sees this call and writes a `check-result` line to the
// kit's events file for the plan the turn works on. A session with no persona
// plugin gets the printed line alone.
//
// Both git calls go through `gitRun` in plugins/grimoire/hooks/kit-git-lib.js,
// as gate-ledger.js's do, with `--no-optional-locks` so the status read does
// not rewrite the index. The script writes no file and reads no environment
// variable of its own. Git runs under the environment gitRun gives it.
//
// Exit codes:
//   the recorded code  the line printed, so a failed check still fails the
//                      shell call
//   2                  a missing or malformed --name or --code, or any other
//                      argument, was refused: the reason goes to standard
//                      error and no line is printed
//
// A check that exits 2 and a refused call both exit 2. The printed line tells
// them apart: a recorded check prints it, and a refused call prints nothing on
// standard output.

'use strict';

const { gitRun } = require('../hooks/kit-git-lib.js');

const GIT_TIMEOUT_MS = 30000;
const NAME_FORM = /^[a-z0-9][a-z0-9-]{0,19}$/;
const CODE_FORM = /^-?[0-9]+$/;
const USAGE = 'usage: check-record.js --name <name> --code <code>';

// The name and the recorded code, or a thrown reason for a refused call.
function parseArgs(argv) {
    const seen = {};
    for (let i = 0; i < argv.length; i += 2) {
        const flag = argv[i];
        if (flag !== '--name' && flag !== '--code') throw new Error(JSON.stringify(flag) + ' is not an argument this script takes');
        if (Object.prototype.hasOwnProperty.call(seen, flag)) throw new Error(flag + ' is given twice');
        if (i + 1 >= argv.length) throw new Error(flag + ' has no value');
        seen[flag] = argv[i + 1];
    }
    if (!('--name' in seen)) throw new Error('--name is missing');
    if (!('--code' in seen)) throw new Error('--code is missing');
    const name = seen['--name'];
    if (!NAME_FORM.test(name)) throw new Error('--name ' + JSON.stringify(name) + ' is not 1 to 20 lower-case letters, digits and hyphens opening with a letter or digit');
    const raw = seen['--code'];
    if (!CODE_FORM.test(raw)) throw new Error('--code ' + JSON.stringify(raw) + ' is not a whole number');
    const value = Number(raw);
    const code = value >= 0 && value <= 255 ? value : 255;
    return { name, code };
}

// The commit word for the working directory's checkout: seven characters of
// the commit, `+` where the tree holds a change, or `none` where git fails.
// gitRun answers null for a run that did not finish, and { status, stdout }
// for one that did, whatever its exit code.
function commitWord(dir) {
    const head = gitRun(dir, ['--no-optional-locks', 'rev-parse', '--short=7', 'HEAD'], { timeoutMs: GIT_TIMEOUT_MS });
    if (!head || head.status !== 0) return 'none';
    const status = gitRun(dir, ['--no-optional-locks', 'status', '--porcelain'], { timeoutMs: GIT_TIMEOUT_MS });
    if (!status || status.status !== 0) return 'none';
    return head.stdout.trim().slice(0, 7) + (status.stdout.trim() === '' ? '' : '+');
}

let args;
try {
    args = parseArgs(process.argv.slice(2));
} catch (err) {
    process.stderr.write('check-record: ' + err.message + '\n' + USAGE + '\n');
    process.exitCode = 2;
}
if (args) {
    process.stdout.write('check-result ' + args.name + ' exit ' + args.code + ' at ' + commitWord(process.cwd()) + '\n');
    process.exitCode = args.code;
}
