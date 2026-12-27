#!/usr/bin/env node
// explainer-3d: finds, installs and runs the one pinned 3D tool an explainer's
// builder may use, a program named sculta that turns a short script into a
// picture of a 3D object. Usage:
//
//   node explainer-3d.js check
//   node explainer-3d.js install
//   node explainer-3d.js render <script> <out.png> --camera <camera.json>
//
// check says whether the tool is at its one install path (stdout). Exits:
//
//   0  3d tool: found <path>
//   1  3d tool: absent
//      or, where a file whose SHA-256 is not the pinned one stands there:
//        3d tool: absent (hash differs at <path>)
//      A file that cannot be read is absent.
//
// install downloads the tool's release file, and puts the one program in it at
// the install path. Exits:
//
//   0  3d tool: installed <path>   (stdout)
//   1  explainer-3d: <the step that failed, and why>
//      No file of this run is left at the install path. Where one could not be
//      removed, the line says so.
//   2  explainer-3d: <a refusal>, with nothing downloaded: a system other than
//      Windows on a 64-bit x86 processor under 64-bit Node, the tool already
//      installed, or anything else at the install path, which a person removes.
//
// An install ended from outside cleans up nothing. It can leave its temporary
// folder, and a partial file at the install path where it ended while writing
// the program. check reads that file as absent, and each later install refuses
// until a person removes it.
//
// render makes one picture. The camera file holds eye, target, up, width,
// height and fov_y_degrees. Exits:
//
//   0  the tool exited 0
//   1  explainer-3d: the tool failed (exit <status>)
//      or, where it ran past its limit, a line naming the limit. Where a file
//      then stands at the output path, one more line names it: it may be a
//      partial picture, it is not removed, and a retry under that name is
//      refused until it is.
//   2  explainer-3d: <a refusal>, one line for each, all of them at once, with
//      nothing started: no tool, no script or camera file, or an output that
//      exists
//
// Each line the tool wrote prints as `tool: <line>`, on the stream the tool
// wrote it to. The kit's channel guard renders each line: home directory
// elided, characters outside printable ASCII removed, length cut. The lines of
// a stream past OUTPUT_LINES are counted and not shown.
//
// Every command exits 2 for a refused argument. The caller chooses the three
// paths and nothing else, so any other word or flag is refused.
//
// WHAT IS TRUSTED. The two SHA-256 values below, and no host. The release file
// comes from one literal address over https, through at most MAX_REDIRECTS
// redirects, each to an https address, and is read into memory up to
// MAX_ARCHIVE_BYTES within DOWNLOAD_MS. Nothing is written before its hash
// matches. It is then unpacked by the tar.exe explainer-lib.js names, in
// a new temporary folder, which is removed whether the install succeeds or
// fails. The bytes of the program in it are hashed, and those same bytes are
// written to the install path.
//
// WHAT THE TOOL MAY DO. It is started only where its hash matches, with the
// flag --no-fs, which turns off its script's file access. It runs in the
// folder of the caller's script for at most RENDER_MS, with the short
// environment explainer-lib.js builds.

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { WINDOWS_TAR, scultaPath, scultaEnvironment } = require('./explainer-lib.js');
const { classifyThrow, discardBody } = require('./kit-endpoint-lib.js');

const ADDRESS = 'https://github.com/wrong-nebula/sculta/releases/download/v0.5.1/sculta-windows-x86_64.zip';
// The SHA-256 of the release file and of the program inside it.
const PINS = Object.freeze({
    archive: '34cb428eb7bfc8f0e9391e2efd12511395beeaa3183711d9cf2ead05947faf47',
    program: '94a038da7e9868b0b98cf42176a766965d8a6b55904fa8372da569d49391a947'
});
const PROGRAM = 'sculta.exe';
const MAX_REDIRECTS = 3;
const REDIRECTS = [301, 302, 303, 307, 308];
const MAX_ARCHIVE_BYTES = 200 * 1024 * 1024;
const DOWNLOAD_MS = 5 * 60 * 1000;
const UNPACK_MS = 2 * 60 * 1000;
const RENDER_MS = 60 * 1000;
const MAX_BUFFER = 1024 * 1024;
const OUTPUT_LINES = 60;
const LINE_CUT = 300;
const USAGE = 'usage: node explainer-3d.js check | install | render <script> <out.png> --camera <camera.json>';

// An argument or a state the script refuses, which exits 2 with its message.
class Refusal extends Error {}

// A step of the install that failed, which exits 1 with its message.
class Failure extends Error {}

function sha256(bytes) {
    return crypto.createHash('sha256').update(bytes).digest('hex');
}

function codeOf(err) {
    return err && err.code ? err.code : 'no error code';
}

function isFile(p) {
    try { return fs.statSync(p).isFile(); } catch { return false; }
}

// Whether anything is at `p`, a link whose target is gone included.
function stands(p) {
    return fs.lstatSync(p, { throwIfNoEntry: false }) !== undefined;
}

// The command and its paths, or a thrown Refusal.
function parseArgs(argv) {
    const [command, ...rest] = argv;
    if (command === 'check' || command === 'install') {
        if (rest.length) throw new Refusal(`${command} takes no argument; ${USAGE}`);
        return { command };
    }
    if (command !== 'render') throw new Refusal(USAGE);
    const positional = [];
    let camera = null;
    for (let i = 0; i < rest.length; i++) {
        const arg = rest[i];
        if (arg === '--camera' && camera === null) {
            camera = rest[++i];
            if (camera === undefined || camera === '' || camera.startsWith('-')) throw new Refusal('--camera takes one path');
        } else if (arg === '' || arg.startsWith('-')) throw new Refusal(`refused argument ${arg}; ${USAGE}`);
        else positional.push(arg);
    }
    if (positional.length !== 2 || camera === null) throw new Refusal(USAGE);
    return { command, script: positional[0], output: positional[1], camera };
}

// Whether the pinned tool is at `toolPath`. `differs` says a file that can be
// read stands there with another hash.
function findTool(toolPath, pins = PINS) {
    let bytes;
    try {
        if (!fs.statSync(toolPath).isFile()) return { found: false, differs: false };
        bytes = fs.readFileSync(toolPath);
    } catch {
        return { found: false, differs: false };
    }
    const found = sha256(bytes) === pins.program;
    return { found, differs: !found };
}

function toolLine(tool, toolPath) {
    if (tool.found) return `3d tool: found ${toolPath}`;
    return '3d tool: absent' + (tool.differs ? ` (hash differs at ${toolPath})` : '');
}

// ------------------------------------------------------------------ install --

// The release file's bytes, or a thrown Failure. One clock covers every
// redirect and the whole read.
async function download(io) {
    const controller = new AbortController();
    const timer = setTimeout(() => { controller.abort(); }, DOWNLOAD_MS);
    try {
        let address = ADDRESS;
        for (let followed = 0; ; followed++) {
            const res = await io.fetch(address, { redirect: 'manual', signal: controller.signal });
            if (res.status === 200) return await readArchive(res);
            await discardBody(res);
            if (!REDIRECTS.includes(res.status)) throw new Failure(`the download failed (status ${res.status})`);
            if (followed === MAX_REDIRECTS) throw new Failure(`the download was redirected more than ${MAX_REDIRECTS} times`);
            let next = null;
            try { next = new URL(res.headers.get('location') || '', address); } catch { /* refused below */ }
            if (next === null || !res.headers.get('location')) throw new Failure('the download was redirected to no address that can be read');
            if (next.protocol !== 'https:') throw new Failure('the download was redirected to an address that is not https');
            address = next.href;
        }
    } catch (err) {
        if (err instanceof Failure) throw err;
        const thrown = classifyThrow(err);
        throw new Failure(`the download failed (${thrown.status}: ${thrown.detail})`);
    } finally {
        clearTimeout(timer);
    }
}

async function readArchive(res) {
    if (!res.body) throw new Failure('the download was empty');
    const reader = res.body.getReader();
    const parts = [];
    let size = 0;
    for (;;) {
        const step = await reader.read();
        if (step.done) return Buffer.concat(parts);
        size += step.value.length;
        if (size > MAX_ARCHIVE_BYTES) {
            try { await reader.cancel(); } catch { /* the bound is what mattered */ }
            throw new Failure(`the download is past ${MAX_ARCHIVE_BYTES} bytes`);
        }
        parts.push(Buffer.from(step.value));
    }
}

// Every regular file named PROGRAM under `folder`. A link is neither followed
// nor counted.
function programsUnder(folder) {
    const found = [];
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        const at = path.join(folder, entry.name);
        if (entry.isDirectory()) found.push(...programsUnder(at));
        else if (entry.isFile() && entry.name === PROGRAM) found.push(at);
    }
    return found;
}

// Unpacks the release file in `folder` and returns the program's bytes, whose
// hash matched, or throws.
function unpack(archive, folder, io) {
    const zip = path.join(folder, 'release.zip');
    const into = path.join(folder, 'unpacked');
    fs.writeFileSync(zip, archive, { flag: 'wx' });
    fs.mkdirSync(into);
    const res = io.spawn(WINDOWS_TAR, ['-xf', zip, '-C', into],
        { cwd: path.dirname(WINDOWS_TAR), env: scultaEnvironment(), encoding: 'utf8', timeout: UNPACK_MS, maxBuffer: MAX_BUFFER, windowsHide: true });
    if (res.status !== 0) {
        const said = String(res.stderr || '').trim().split(/\r?\n/)[0];
        throw new Failure(`the release file did not unpack (${exitOf(res)})` + (said ? `: ${shown(said)}` : ''));
    }
    const programs = programsUnder(into);
    if (programs.length !== 1) throw new Failure(`the release file holds ${programs.length} files named ${PROGRAM}, not one`);
    const program = fs.readFileSync(programs[0]);
    if (sha256(program) !== io.pins.program) throw new Failure(`the hash of ${PROGRAM} in the release file is not the pinned one`);
    return program;
}

// The program's bytes, by way of a new temporary folder that is gone when this
// returns or throws. A folder that cannot be removed is a failed step.
function programOf(archive, io) {
    let folder;
    try {
        folder = fs.mkdtempSync(path.join(io.tempRoot, 'explainer-3d-'));
    } catch (err) {
        throw new Failure(`no temporary folder could be made (${codeOf(err)})`);
    }
    let program = null;
    let fault = null;
    try {
        program = unpack(archive, folder, io);
    } catch (err) {
        fault = err instanceof Failure ? err.message : `a file step in the temporary folder failed (${codeOf(err)})`;
    }
    try {
        fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (err) {
        fault = (fault ? fault + '; ' : '') + `the temporary folder could not be removed (${codeOf(err)}): ${folder}`;
    }
    if (fault) throw new Failure(fault);
    return program;
}

// Writes the program to the install path as a new file and reads it back. A
// file this run made there is removed where a later step fails.
function place(program, io) {
    let handle;
    try {
        fs.mkdirSync(path.dirname(io.toolPath), { recursive: true });
        handle = fs.openSync(io.toolPath, 'wx');
    } catch (err) {
        throw new Failure(`the install path could not be written (${codeOf(err)}): ${io.toolPath}`);
    }
    let fault = null;
    try {
        fs.writeFileSync(handle, program);
    } catch (err) {
        fault = `the program could not be written (${codeOf(err)}): ${io.toolPath}`;
    }
    try { fs.closeSync(handle); } catch (err) { fault = fault || `the program could not be written (${codeOf(err)}): ${io.toolPath}`; }
    if (!fault && !findTool(io.toolPath, io.pins).found) fault = `the installed file does not read back with the pinned hash: ${io.toolPath}`;
    if (!fault) return;
    try {
        fs.rmSync(io.toolPath, { force: true, maxRetries: 5, retryDelay: 200 });
    } catch (err) {
        fault += `; it could not be removed (${codeOf(err)})`;
    }
    throw new Failure(fault);
}

async function install(io, out) {
    if (io.platform !== 'win32' || io.arch !== 'x64') throw new Refusal(`install works only on 64-bit x86 Windows under 64-bit Node, and this is Node for ${io.platform} ${io.arch}`);
    if (findTool(io.toolPath, io.pins).found) throw new Refusal(`the 3d tool is already installed at ${io.toolPath}`);
    let standing = true;
    try {
        fs.lstatSync(io.toolPath);
    } catch (err) {
        if (codeOf(err) !== 'ENOENT') throw new Refusal(`the install path cannot be read (${codeOf(err)}): ${io.toolPath}`);
        standing = false;
    }
    if (standing) throw new Refusal(`something other than the 3d tool is at ${io.toolPath}; a person looks at it and removes it`);

    const archive = await download(io);
    if (sha256(archive) !== io.pins.archive) throw new Failure('the hash of the downloaded release file is not the pinned one');
    place(programOf(archive, io), io);
    out.stdout.push(`3d tool: installed ${io.toolPath}`);
}

// ------------------------------------------------------------------- render --

// One line of an outside program's text, through the kit's guard for a channel
// a model reads. The guard is loaded here and not at the head, so the preflight,
// which takes findTool from this file, still names a guard that did not load.
function shown(line) {
    const { sanitizeForOutput } = require('../hooks/kit-compact-lib.js');
    return sanitizeForOutput(line.replace(/\t/g, ' '), LINE_CUT);
}

function toolLines(text) {
    const lines = String(text || '').split(/\r\n|\r|\n/).filter((line) => line.trim() !== '');
    const kept = lines.slice(0, OUTPUT_LINES).map((line) => 'tool: ' + shown(line));
    if (lines.length > OUTPUT_LINES) kept.push(`explainer-3d: ${lines.length - OUTPUT_LINES} more lines of the tool are not shown`);
    return kept;
}

// How a program's run ended: its exit code, else its signal, with the spawn's
// own error code.
function exitOf(res) {
    const status = res.status !== null && res.status !== undefined ? res.status : (res.signal || 'none');
    return `exit ${status}` + (res.error ? `, ${codeOf(res.error)}` : '');
}

function render(options, io, out) {
    const script = path.resolve(options.script);
    const output = path.resolve(options.output);
    const camera = path.resolve(options.camera);
    const problems = [];
    const tool = findTool(io.toolPath, io.pins);
    if (!tool.found) problems.push(tool.differs ? toolLine(tool, io.toolPath) : `no 3d tool at ${io.toolPath}`);
    if (!isFile(script)) problems.push(`no script file at ${script}`);
    if (!isFile(camera)) problems.push(`no camera file at ${camera}`);
    if (stands(output)) problems.push(`the output exists: ${output}`);
    if (problems.length) {
        out.code = 2;
        for (const problem of problems) out.stderr.push('explainer-3d: ' + problem);
        return;
    }

    const res = io.spawn(io.toolPath, ['render', '--no-fs', '--scene', '--camera', camera, '--out', output, script],
        { cwd: path.dirname(script), env: scultaEnvironment(), encoding: 'utf8', timeout: RENDER_MS, maxBuffer: MAX_BUFFER, windowsHide: true });
    out.stdout.push(...toolLines(res.stdout));
    out.stderr.push(...toolLines(res.stderr));
    if (res.status === 0 && !res.error) return;
    out.code = 1;
    out.stderr.push(res.error && res.error.code === 'ETIMEDOUT'
        ? `explainer-3d: the tool ran past its limit of ${RENDER_MS / 1000} seconds and was ended`
        : `explainer-3d: the tool failed (${exitOf(res)})`);
    if (stands(output)) out.stderr.push(`explainer-3d: a partial picture may stand at ${output}; a retry under that name is refused until it is removed`);
}

// --------------------------------------------------------------------- run --

const SEAMS = {
    fetch: (url, init) => fetch(url, init),
    spawn: spawnSync,
    toolPath: scultaPath(),
    pins: PINS,
    platform: process.platform,
    arch: process.arch,
    tempRoot: os.tmpdir()
};

// Runs the command `argv` names. Resolves to { code, stdout, stderr }, each
// stream a list of lines. `seams` replaces any of SEAMS: `fetch` takes the
// global fetch's arguments, `spawn` spawnSync's, and `pins` holds the two
// hashes, so a test's stand-in program can pass the check.
async function run(argv, seams = {}) {
    const io = { ...SEAMS, ...seams };
    const out = { code: 0, stdout: [], stderr: [] };
    try {
        const options = parseArgs(argv);
        if (options.command === 'install') await install(io, out);
        else if (options.command === 'render') render(options, io, out);
        else {
            const tool = findTool(io.toolPath, io.pins);
            out.stdout.push(toolLine(tool, io.toolPath));
            out.code = tool.found ? 0 : 1;
        }
    } catch (err) {
        if (!(err instanceof Refusal) && !(err instanceof Failure)) throw err;
        out.code = err instanceof Refusal ? 2 : 1;
        out.stderr.push('explainer-3d: ' + err.message);
    }
    return out;
}

// Every line goes out through the kit's one path renderer, so a path under the
// home directory prints as ~ and the account name stays out of the session.
async function main(argv, scrub) {
    const result = await run(argv);
    if (result.stdout.length) process.stdout.write(scrub(result.stdout.join('\n')) + '\n');
    if (result.stderr.length) process.stderr.write(scrub(result.stderr.join('\n')) + '\n');
    return result.code;
}

module.exports = { run, findTool };

if (require.main === module) {
    let scrub;
    try {
        ({ scrub } = require('../hooks/kit-compact-lib.js'));
    } catch {
        process.stderr.write('explainer-3d: the kit path renderer hooks/kit-compact-lib.js did not load, so nothing ran\n');
        process.exitCode = 2;
    }
    if (scrub) {
        main(process.argv.slice(2), scrub).then((code) => { process.exitCode = code; }, (err) => {
            process.stderr.write(scrub('explainer-3d: ' + String(err && err.message ? err.message : err).replace(/\s+/g, ' ').trim().slice(0, LINE_CUT)) + '\n');
            process.exitCode = 2;
        });
    }
}
