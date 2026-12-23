#!/usr/bin/env node
// run-with-limit: runs one program and ends it with every process under it at
// a time limit, for a caller that waits in place on spawnSync, whose own
// timeout ends only the process it started.
//
//   node run-with-limit.js <limit in ms> <program> [<argument>...]
//
// The limit, the program and its arguments come from this command line alone.
// The program is started with no shell. On Windows its arguments are joined
// with single spaces and handed over verbatim, so the caller writes any quotes
// they need, and the program's own path holds no space. It takes this
// process's folder, environment, stdin, stdout and stderr as its own, so its
// output goes straight to the caller and none of it is read here.
//
// It exits with the program's own exit code, or with NO_RESULT where the
// program could not be started, was ended by a signal, or was ended here. Given
// a program, it prints nothing.
//
// Some cases leave a process running. Once the program has exited by itself,
// nothing it left behind is ended. Where this process is itself ended by force,
// what the program started runs on with no limit. On Windows any end of the
// caller does that, Ctrl+C at the caller's console included, and so does the
// caller's own spawnSync limit or output ceiling. Elsewhere SIGKILL does it, one
// sent to the caller's whole process group included, and the program itself runs
// on too, since it leads a group of its own. A suspend there, as Ctrl+Z asks
// for, stops the limit and not the program. On Windows, a process whose parent
// under the program has exited is outside the tree taskkill reads, and where
// taskkill cannot run or fails, or SystemRoot is unset, the program alone is
// ended. Elsewhere the limit ends all that is still in the program's process
// group.

'use strict';

const path = require('path');
const { spawn, spawnSync } = require('child_process');

// The exit code for a program that gave no result of its own.
const NO_RESULT = 124;
// How long ending a program's tree may take before it is given up.
const TREE_END_BOUND_MS = 10000;

// Ends `child` with every process under it, as endTree in
// plugins/grimoire/scripts/agy-render.js does: on Windows by taskkill /T /F at
// its System32 path, so no other taskkill.exe runs in its place, and elsewhere
// through the process group the child leads. The child is then ended by its
// handle, so it ends even where ending the tree failed.
function endTree(child) {
    try {
        if (process.platform === 'win32') {
            const taskkill = path.win32.join(process.env.SystemRoot, 'System32', 'taskkill.exe');
            spawnSync(taskkill, ['/T', '/F', '/PID', String(child.pid)],
                { cwd: path.dirname(taskkill), stdio: 'ignore', timeout: TREE_END_BOUND_MS, windowsHide: true });
        } else {
            process.kill(-child.pid, 'SIGKILL');
        }
    } catch { /* the handle below still ends the child */ }
    try { child.kill('SIGKILL'); } catch { /* it has already exited */ }
}

function main([limit, program, ...args]) {
    const child = spawn(program, args, {
        stdio: 'inherit',
        windowsHide: true,
        windowsVerbatimArguments: true,
        detached: process.platform !== 'win32'
    });
    const stop = () => {
        endTree(child);
        process.exit(NO_RESULT);
    };
    child.on('error', () => process.exit(NO_RESULT));
    child.on('exit', (code) => process.exit(code === null ? NO_RESULT : code));
    setTimeout(stop, Number(limit));
    // Off Windows the program leads a process group of its own, so a signal
    // that ends this process does not reach it. A forced end on Windows, such as
    // spawnSync's timeout, sends no signal to handle.
    for (const signal of ['SIGINT', 'SIGQUIT', 'SIGTERM', 'SIGHUP']) process.on(signal, stop);
}

module.exports = { TREE_END_BOUND_MS };

if (require.main === module) main(process.argv.slice(2));
