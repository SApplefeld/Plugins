// Runs one check's script and reads its outcome from the exit code.
//
// The script runs under this process's own node, as `node <scriptFile>
// <commit>` with the work folder as its working folder, no standard input, no
// shell and no window. Exit 0 is `pass` and exit 20 is `fail`; every other end
// is `broken`, since a script that crashed, ran past its limit or never started
// says nothing about the work. At the limit the child and every process under
// it are ended. When the child ends on its own, its process group is ended on
// POSIX, and a run whose output pipes a process the check started still holds
// is `broken`. This module returns a value and never touches the record.
//
// runCheck's promise never rejects: every failure is a returned outcome.
//
// judge.mjs starts its session under the same rules, so this module also
// exports the parts both runs share: the child's environment, the tree kill,
// the output kept to a file, the slice period and the last-line reader.

import { spawn, spawnSync } from 'node:child_process';
import { closeSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { dirname, win32 } from 'node:path';

// How often a run calls its caller's onSlice with the child's id.
export const SLICE_MS = 10000;
const KEEP_BYTES = 256 * 1024;
const TREE_KILL_TIMEOUT_MS = 30000;
const MAX_LIMIT_SECONDS = 1800;
// How long the run waits, after the child exits, for its output pipes to
// close. A process the script left running can hold them open for ever. On
// Windows, once the child has exited, taskkill /T no longer finds the tree
// under it, so a process still holding the pipes is reported, not ended.
export const CLOSE_GRACE_MS = 2000;
const STILL_RUNS = 'a process the check started still runs';

// The manager's environment less every GIT_* variable and the model key, in
// any letter case, with no terminal prompt for git and no executable lookup in
// the working folder of anything the script starts through a shell. The same
// strip as tools/trunk-gate/run.mjs's childEnv.
export function childEnv() {
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
        if (/^GIT_/i.test(key) || /^ANTHROPIC_API_KEY$/i.test(key)) delete env[key];
    }
    env.GIT_TERMINAL_PROMPT = '0';
    env.NoDefaultCurrentDirectoryInExePath = '1';
    return env;
}

// Ends the child and every process it started. On Windows that is taskkill /T
// /F over the tree, by its path under System32 so no taskkill.exe elsewhere on
// PATH runs in its place, as tools/trunk-gate/run.mjs's treeKillCommand builds
// it. Elsewhere the child leads its own process group, and the group is
// killed. The child is then killed by its own handle, so the run settles even
// where the tree kill failed. A child that has already ended is left alone.
export function endTree(child) {
    if (child.exitCode !== null || child.signalCode !== null) return;
    try {
        if (process.platform === 'win32') {
            if (process.env.SystemRoot && Number.isInteger(child.pid) && child.pid > 0) {
                const taskkill = win32.join(process.env.SystemRoot, 'System32', 'taskkill.exe');
                spawnSync(taskkill, ['/T', '/F', '/PID', String(child.pid)], {
                    cwd: dirname(taskkill), env: childEnv(), stdio: 'ignore', timeout: TREE_KILL_TIMEOUT_MS, windowsHide: true
                });
            }
        } else if (Number.isInteger(child.pid) && child.pid > 0) {
            process.kill(-child.pid, 'SIGKILL');
        }
    } catch { /* the kill by handle below still ends the child */ }
    try { child.kill('SIGKILL'); } catch { /* already gone */ }
}

// The last line of the text holding a character other than white space, or ''.
export function lastLine(text) {
    const lines = text.split(/\r\n|\r|\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
        if (/\S/.test(lines[i])) return lines[i];
    }
    return '';
}

// A child's output, written to `outputFile` as it arrives. `take(chunk)`
// adds one piece, in the order received. `close()` closes the file and
// returns the last KEEP_BYTES of the output; where the output was longer, or
// the file missed a piece, the file is written again with that tail alone. A
// file that cannot be opened or written leaves the output kept in memory.
export function keepOutput(outputFile) {
    const chunks = [];
    let kept = 0;
    let received = 0;
    let fd = null;
    let fileWhole = false;
    if (typeof outputFile === 'string') {
        try {
            fd = openSync(outputFile, 'w');
            fileWhole = true;
        } catch { /* the outcome stands without its output file */ }
    }

    const take = (chunk) => {
        received += chunk.length;
        chunks.push(chunk);
        kept += chunk.length;
        while (kept - chunks[0].length >= KEEP_BYTES) kept -= chunks.shift().length;
        if (fd === null) return;
        try {
            writeSync(fd, chunk);
        } catch {
            fileWhole = false;
            try { closeSync(fd); } catch { /* already closed */ }
            fd = null;
        }
    };

    const close = () => {
        let output = Buffer.concat(chunks);
        if (output.length > KEEP_BYTES) output = output.subarray(output.length - KEEP_BYTES);
        if (fd !== null) {
            try { closeSync(fd); } catch { fileWhole = false; }
            fd = null;
        }
        if (typeof outputFile === 'string' && !(fileWhole && received <= KEEP_BYTES)) {
            try { writeFileSync(outputFile, output); } catch { /* the outcome stands without its output file */ }
        }
        return output;
    };

    return { take, close };
}

// True where `limitSeconds` is a whole number of seconds from 1 to 1800, the
// only limit a run starts under.
export function isLimit(limitSeconds) {
    return Number.isInteger(limitSeconds) && limitSeconds >= 1 && limitSeconds <= MAX_LIMIT_SECONDS;
}

// Runs the script and resolves `{ outcome, detail, pid }`, where `pid` is the
// child's process id or null where none started. A limit isLimit refuses
// starts nothing.
export function runCheck(input) {
    const { scriptFile, workDir, commit, limitSeconds, outputFile, onSlice } = input || {};
    if (!isLimit(limitSeconds)) {
        return Promise.resolve({ outcome: 'broken', detail: 'bad limit', pid: null });
    }
    return new Promise((resolvePromise) => {
        let child;
        let settled = false;
        let started = false;
        let timedOut = false;
        let exit = null;
        let limitTimer = null;
        let sliceTimer = null;
        let graceTimer = null;
        const { take, close } = keepOutput(outputFile);

        const slice = (pid) => {
            if (typeof onSlice !== 'function') return;
            try { onSlice(pid); } catch { /* the caller's slice hook decides nothing here */ }
        };

        const finish = (result) => {
            if (settled) return;
            settled = true;
            clearTimeout(limitTimer);
            clearInterval(sliceTimer);
            clearTimeout(graceTimer);
            const output = close();
            if (child) {
                try { child.stdout.destroy(); child.stderr.destroy(); } catch { /* already closed */ }
            }
            if (result.outcome === 'pass' || result.outcome === 'fail') result.detail = lastLine(output.toString('utf8'));
            resolvePromise({ ...result, pid: started ? child.pid : null });
        };

        // `held` is true where the grace ran out with the output pipes still
        // open, which a process the check started is holding.
        const outcomeOfExit = (held) => {
            if (timedOut) return { outcome: 'broken', detail: 'timed out after ' + limitSeconds + ' s' };
            if (held) return { outcome: 'broken', detail: STILL_RUNS };
            if (exit.code === 0) return { outcome: 'pass', detail: '' };
            if (exit.code === 20) return { outcome: 'fail', detail: '' };
            if (exit.code !== null) return { outcome: 'broken', detail: 'exit ' + exit.code };
            return { outcome: 'broken', detail: 'killed by ' + exit.signal };
        };

        try {
            child = spawn(process.execPath, [scriptFile, commit], {
                cwd: workDir,
                env: childEnv(),
                stdio: ['ignore', 'pipe', 'pipe'],
                windowsHide: true,
                shell: false,
                detached: process.platform !== 'win32'
            });
        } catch (err) {
            finish({ outcome: 'broken', detail: 'did not start: ' + (err && err.code ? err.code : 'EUNKNOWN') });
            return;
        }

        child.on('error', (err) => {
            if (!started) finish({ outcome: 'broken', detail: 'did not start: ' + (err && err.code ? err.code : 'EUNKNOWN') });
        });
        child.on('spawn', () => {
            started = true;
            slice(child.pid);
            sliceTimer = setInterval(() => slice(child.pid), SLICE_MS);
            limitTimer = setTimeout(() => {
                timedOut = true;
                endTree(child);
            }, limitSeconds * 1000);
        });
        child.stdout.on('data', take);
        child.stderr.on('data', take);
        child.on('exit', (code, signal) => {
            exit = { code, signal };
            clearTimeout(limitTimer);
            clearInterval(sliceTimer);
            // The child led its own process group, so what it left running is
            // ended with the group. The group's id is the reaped child's pid, so
            // where the group is already empty a new group leader given that id
            // in this moment would take the signal; that window is accepted.
            if (process.platform !== 'win32' && Number.isInteger(child.pid) && child.pid > 0) {
                try { process.kill(-child.pid, 'SIGKILL'); } catch { /* the group is already empty */ }
            }
            graceTimer = setTimeout(() => finish(outcomeOfExit(true)), CLOSE_GRACE_MS);
        });
        child.on('close', () => {
            if (exit) finish(outcomeOfExit(false));
        });
    });
}
