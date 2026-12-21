#!/usr/bin/env node
// The persona child for the claude-sdk engine. It starts one Claude Code
// session through the Claude Agent SDK's query() and speaks the JSON lines
// `claude -p --input-format stream-json --output-format stream-json --verbose`
// speaks, so the supervisor reads it as it reads a headless child.
//
// Flags: --settings, --model, --effort, --permission-mode, --debug-file, zero
// or more --plugin-dir, and --name with --channels where a channel is asked
// for. The working directory is the session's. An unknown flag, a flag with
// no value, an empty value or a value starting with --, or a single flag given
// twice refuses the start with exit 2.
//
// The SDK root is AGENTIC_SDK_DIR where set and not empty, else
// C:\Program Files\SandboxSetup\agent-sdk. The SDK version folder is
// <SDK root>\<pin>, the pin read from the package.json beside this file, and
// is tried only where the pin is three numbers joined by dots, each of digits
// alone. Where the SDK version folder holds
// node_modules\@anthropic-ai\claude-agent-sdk\package.json as a file, it is the
// SDK folder; otherwise the SDK root is, which is the layout of a machine that
// holds one version. A folder that merely exists chooses nothing, and an SDK
// version folder chosen this way that holds another version is refused below
// without the SDK root being read.
// The child names both SDK files it runs by a fixed path in the SDK folder,
// so no package search decides either: it imports
// <SDK folder>/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs, and it
// passes the SDK the Claude Code binary
// <SDK folder>/node_modules/@anthropic-ai/claude-agent-sdk-<platform>-<arch>/claude
// (claude.exe on Windows), with Node's own platform and architecture, as
// pathToClaudeCodeExecutable. Where that binary is missing, the SDK fails at
// the session's start and the child exits 1.
// Where the SDK folder holds no SDK, a version other than the pin, or the pin
// in a form that does not load, one line goes to standard error naming the
// cause and the SDK folder it read, and the child exits 2 before any session
// starts. Where the pin names an SDK version folder and that folder holds no
// SDK, every such line also names the SDK version folder it looked for. Where
// the package.json beside this file cannot be read or names no version for the
// SDK, one line names that file and the cause, and the child exits 2 the same
// way. The plugin ships no node_modules
// and the supervisor never fetches a package at launch, so the pin is
// installed once per machine by copying this folder's two package files into
// the SDK version folder and running `npm ci` there.
//
// Standard input: one JSON object a line. A `user` message goes to the
// prompt stream unchanged. A control request of subtype `interrupt` calls the
// query's interrupt() and is answered on standard output in the shape the
// headless CLI answers with: on success
// {"type":"control_response","response":{"subtype":"success","request_id":<id>,"response":<receipt>}},
// where the receipt is what interrupt() resolved to, such as
// {"still_queued":[]}, and is left out where it resolved to nothing; on
// failure {"type":"control_response","response":{"subtype":"error","request_id":<id>,"error":<message>}}
// and a standard error line. The answer is written when the interrupt
// settles, so it can follow message lines written after the request, and an
// interrupt still unsettled when the query ends may get no answer, since the
// child exits on the query's end. Every other
// line goes to standard error and is dropped. Lines are read in their order,
// and no line waits on an interrupt.
//
// Standard output: each message query() yields, as one JSON line, unchanged
// and in order.
//
// Exits: 0 once input has ended and the query has ended, 1 where query()
// throws, 2 where the start is refused before query() is called.
//
// One-prompt mode, --once, is the installer's. It takes the flags above and
// four more: --append-system-prompt-file, whose file's text is appended to the
// claude_code system prompt preset; --setting-sources, a comma list whose
// items are each user, project or local, passed as the setting sources; the
// switch --strict-mcp-config; and --max-turns, a whole number above 0. --once
// and --strict-mcp-config take no value. Without --once the four are unknown
// flags, and a setting sources list with any other item or an empty one, or a
// charter file that cannot be read, refuses the start with exit 2. The whole of
// standard input is the one prompt, passed to query() as a string. The query
// runs to its end, and standard output is one line: the last message of type
// result it yielded, whole and unchanged. Its result field holds the session's
// text, and is the field the installer reads. Exits: 0 where that result's
// is_error is false and its subtype is success; 1 where it is anything else,
// where the query yields no result, or where query() throws, the last two with
// nothing on standard output and a standard error line.
//
// The child reads no credential and sets no environment: the SDK's own child
// inherits this process's environment as it stands.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SDK_PACKAGE = '@anthropic-ai/claude-agent-sdk';
const DEFAULT_SDK_DIR = 'C:\\Program Files\\SandboxSetup\\agent-sdk';
const HERE = path.dirname(fileURLToPath(import.meta.url));
// An empty AGENTIC_SDK_DIR counts as unset.
const SDK_ROOT = process.env.AGENTIC_SDK_DIR || DEFAULT_SDK_DIR;
const PIN_FILE = path.join(HERE, 'package.json');
// The pin, or null with the fault the start refuses on where the pin file
// cannot be read or names no version for the SDK.
let PINNED = null;
let PIN_FAULT = null;
try {
    const deps = JSON.parse(fs.readFileSync(PIN_FILE, 'utf8')).dependencies;
    const pin = deps !== null && typeof deps === 'object' ? deps[SDK_PACKAGE] : undefined;
    if (typeof pin === 'string' && pin !== '') PINNED = pin;
    else PIN_FAULT = 'it names no version for ' + SDK_PACKAGE;
} catch (err) {
    PIN_FAULT = String(err && err.message ? err.message : err).split(/\r?\n/)[0];
}
// The pin names a folder only in the form x.y.z of digits, so no other pin text
// reaches a path.
const SDK_VERSION_DIR = PINNED !== null && /^\d+\.\d+\.\d+$/.test(PINNED) ? path.join(SDK_ROOT, PINNED) : null;
const packageDirIn = (dir) => path.join(dir, 'node_modules', ...SDK_PACKAGE.split('/'));
function isFile(file) {
    try { return fs.statSync(file).isFile(); } catch { return false; }
}
// The SDK folder: the SDK version folder where its SDK package.json is a file,
// else the SDK root.
const VERSION_DIR_FOUND = SDK_VERSION_DIR !== null && isFile(path.join(packageDirIn(SDK_VERSION_DIR), 'package.json'));
const SDK_DIR = VERSION_DIR_FOUND ? SDK_VERSION_DIR : SDK_ROOT;
const SDK_PACKAGE_DIR = packageDirIn(SDK_DIR);
// The SDK's entry, imported by this path and never through the package's
// exports, so a file placed where a package search would look first is never
// the one loaded.
const SDK_ENTRY = path.join(SDK_PACKAGE_DIR, 'sdk.mjs');
// The SDK's bundled binary, by the SDK's own name rule as read in the pinned
// SDK's sdk.mjs for win32 and darwin: the package <SDK package>-<platform>-<arch>
// holding claude, with .exe on win32. On linux and android the SDK also tries
// a musl or android package, which this path does not name.
const CLAUDE_BINARY = path.join(SDK_DIR, 'node_modules', ...`${SDK_PACKAGE}-${process.platform}-${process.arch}`.split('/'),
    'claude' + (process.platform === 'win32' ? '.exe' : ''));

// Ends the process once every line already written to standard output and
// standard error has been handed on, so no last line is lost to the exit.
function exitWith(code) {
    process.stderr.write('', () => process.stdout.write('', () => process.exit(code)));
}

function refuse(text) {
    process.stderr.write('sdk child: ' + text + '\n');
    exitWith(2);
}

// The flags, each single flag under its option name.
const SINGLE = {
    '--settings': 'settings',
    '--model': 'model',
    '--effort': 'effort',
    '--permission-mode': 'permissionMode',
    '--debug-file': 'debugFile',
    '--name': 'name',
    '--channels': 'channels',
};
// The flags one-prompt mode takes beside those, each single flag under its
// name in the parsed flags. The two switches take no value.
const ONCE_SINGLE = {
    '--append-system-prompt-file': 'charterFile',
    '--setting-sources': 'settingSources',
    '--max-turns': 'maxTurns',
};
const ONCE_SWITCH = {
    '--once': 'once',
    '--strict-mcp-config': 'strictMcpConfig',
};

// Without --once among the arguments, the once-only flags are unknown flags.
function parseFlags(argv) {
    const once = argv.includes('--once');
    const single = once ? { ...SINGLE, ...ONCE_SINGLE } : SINGLE;
    const flags = { pluginDirs: [] };
    for (let i = 0; i < argv.length; i += 2) {
        const flag = argv[i];
        if (once && flag in ONCE_SWITCH) {
            if (ONCE_SWITCH[flag] in flags) return flag + ' was given twice';
            flags[ONCE_SWITCH[flag]] = true;
            i -= 1;
            continue;
        }
        const value = argv[i + 1];
        if (flag !== '--plugin-dir' && !(flag in single)) return 'unknown flag ' + flag;
        // An empty value counts as none, so an empty model, permission mode or
        // path never reaches query() as if it were a setting.
        if (value === undefined || value === '' || value.startsWith('--')) return flag + ' has no value';
        if (flag === '--plugin-dir') flags.pluginDirs.push(value);
        else if (single[flag] in flags) return flag + ' was given twice';
        else flags[single[flag]] = value;
    }
    if (flags.maxTurns !== undefined && !/^[1-9][0-9]{0,8}$/.test(flags.maxTurns)) return '--max-turns takes a whole number above 0';
    if (flags.settingSources !== undefined && !/^(user|project|local)(,(user|project|local))*$/.test(flags.settingSources)) {
        return '--setting-sources takes a comma list of user, project and local, with no empty item';
    }
    return flags;
}

// The SDK's query(), or null after the refusal line. A pin file that named no
// pin is refused first, naming that file. A folder holding no SDK
// or one off the pin is refused naming both versions. A folder holding the pin
// that does not load is refused on its own line naming the load error's first
// line, since reinstalling the same version may not be the remedy. A chosen
// SDK version folder off the pin is refused the same way, and the SDK root is
// not read in its place.
async function loadQuery() {
    if (PINNED === null) {
        refuse('the pin file ' + PIN_FILE + ' does not name the SDK version this child loads: ' + PIN_FAULT);
        return null;
    }
    const sdkDir = SDK_DIR;
    const pinned = PINNED;
    let installed = 'no SDK';
    try {
        installed = JSON.parse(fs.readFileSync(path.join(SDK_PACKAGE_DIR, 'package.json'), 'utf8')).version;
    } catch { /* no installed package; refused below */ }
    // The default root is administrator-only on a client sandbox, where the child's own folder is the
    // fleet account's plugin copy, so that root's install is the runbook's step 7.6 and never a copy from here.
    // Any other root takes the pin in its SDK version folder, or in the root itself where the pin names none.
    const install = SDK_ROOT === DEFAULT_SDK_DIR
        ? 'take step 7.6 of docs/client-sandbox.md, which installs the pin there as the administrator from the administrator\'s clone.'
        : 'copy package.json and package-lock.json from ' + HERE + ' into ' + (SDK_VERSION_DIR || SDK_ROOT) + ' and run npm ci there.';
    const lookedFor = SDK_VERSION_DIR !== null && !VERSION_DIR_FOUND
        ? ', and no SDK version folder holds an SDK at ' + SDK_VERSION_DIR
        : '';
    if (installed !== pinned) {
        refuse('the SDK folder ' + sdkDir + ' holds ' + SDK_PACKAGE + ' ' + installed + lookedFor + ', and this child is pinned to ' + pinned
            + '. Install the pin: ' + install);
        return null;
    }
    let query = null;
    let loadError = 'it exports no query function';
    try {
        ({ query } = await import(pathToFileURL(SDK_ENTRY).href));
    } catch (err) {
        loadError = String(err && err.message ? err.message : err).split(/\r?\n/)[0];
    }
    if (typeof query === 'function') return query;
    refuse('the SDK folder ' + sdkDir + ' holds ' + SDK_PACKAGE + ' ' + pinned + ', the pinned version, and it did not load: '
        + loadError + lookedFor + '. To reinstall it, ' + install);
    return null;
}

function optionsFrom(flags) {
    const options = {
        cwd: process.cwd(),
        pathToClaudeCodeExecutable: CLAUDE_BINARY,
        systemPrompt: { type: 'preset', preset: 'claude_code' },
        plugins: flags.pluginDirs.map((p) => ({ type: 'local', path: p })),
        stderr: (data) => process.stderr.write(data),
    };
    if (flags.model !== undefined) options.model = flags.model;
    if (flags.effort !== undefined) options.effort = flags.effort;
    if (flags.permissionMode !== undefined) options.permissionMode = flags.permissionMode;
    if (flags.permissionMode === 'bypassPermissions') options.allowDangerouslySkipPermissions = true;
    if (flags.debugFile !== undefined) options.debugFile = flags.debugFile;
    if (flags.settings !== undefined) options.settings = flags.settings;
    const extraArgs = {};
    if (flags.name !== undefined) extraArgs.name = flags.name;
    if (flags.channels !== undefined) extraArgs.channels = flags.channels;
    if (Object.keys(extraArgs).length > 0) options.extraArgs = extraArgs;
    if (flags.charterText !== undefined) options.systemPrompt = { type: 'preset', preset: 'claude_code', append: flags.charterText };
    if (flags.settingSources !== undefined) options.settingSources = flags.settingSources.split(',');
    if (flags.strictMcpConfig) options.strictMcpConfig = true;
    if (flags.maxTurns !== undefined) options.maxTurns = Number(flags.maxTurns);
    return options;
}

// One-prompt mode: the whole of standard input is one prompt, the query runs
// to its end, and the last result message it yielded is printed whole as one
// line. Its result field holds the session's text, which the installer reads.
async function runOnce(query, flags) {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const prompt = Buffer.concat(chunks).toString('utf8');
    let last = null;
    try {
        for await (const message of query({ prompt, options: optionsFrom(flags) })) {
            if (message !== null && typeof message === 'object' && message.type === 'result') last = message;
        }
    } catch (err) {
        process.stderr.write('sdk child: query() threw: ' + (err && err.stack ? err.stack : String(err)) + '\n');
        return 1;
    }
    if (last === null) {
        process.stderr.write('sdk child: the query ended with no result message\n');
        return 1;
    }
    process.stdout.write(JSON.stringify(last) + '\n');
    return last.is_error === false && last.subtype === 'success' ? 0 : 1;
}

async function main() {
    const flags = parseFlags(process.argv.slice(2));
    if (typeof flags === 'string') { refuse(flags); return; }
    if (flags.charterFile !== undefined) {
        try {
            flags.charterText = fs.readFileSync(flags.charterFile, 'utf8');
        } catch (err) {
            refuse('--append-system-prompt-file ' + flags.charterFile + ' cannot be read: ' + (err && err.code ? err.code : String(err)));
            return;
        }
    }
    const query = await loadQuery();
    if (query === null) return;
    if (flags.once) { exitWith(await runOnce(query, flags)); return; }

    // The prompt stream: user messages queued from standard input, ended by
    // the input's end.
    const queue = [];
    let wakeInput = null;
    let inputDone = false;
    async function* prompt() {
        while (true) {
            if (queue.length > 0) { yield queue.shift(); continue; }
            if (inputDone) return;
            await new Promise((resolve) => { wakeInput = resolve; });
            wakeInput = null;
        }
    }
    const wake = () => { if (wakeInput) wakeInput(); };

    let q;
    try {
        q = query({ prompt: prompt(), options: optionsFrom(flags) });
    } catch (err) {
        process.stderr.write('sdk child: query() threw: ' + (err && err.stack ? err.stack : String(err)) + '\n');
        exitWith(1);
        return;
    }
    const ended = (async () => {
        try {
            for await (const message of q) process.stdout.write(JSON.stringify(message) + '\n');
            return 0;
        } catch (err) {
            process.stderr.write('sdk child: query() threw: ' + (err && err.stack ? err.stack : String(err)) + '\n');
            return 1;
        }
    })();

    (async () => {
        const lines = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
        for await (const line of lines) {
            let msg = null;
            try { msg = JSON.parse(line); } catch { /* not JSON; dropped below */ }
            if (msg !== null && typeof msg === 'object' && !Array.isArray(msg) && msg.type === 'user') {
                queue.push(msg);
                wake();
            } else if (msg !== null && typeof msg === 'object' && !Array.isArray(msg) && msg.type === 'control_request'
                && msg.request && msg.request.subtype === 'interrupt') {
                // Not awaited, so a slow interrupt never holds back the lines after it.
                const requestId = msg.request_id;
                Promise.resolve().then(() => q.interrupt()).then((receipt) => {
                    const response = { subtype: 'success', request_id: requestId };
                    if (receipt !== undefined) response.response = receipt;
                    process.stdout.write(JSON.stringify({ type: 'control_response', response }) + '\n');
                }, (err) => {
                    const error = err && err.message ? err.message : String(err);
                    process.stdout.write(JSON.stringify({ type: 'control_response', response: { subtype: 'error', request_id: requestId, error } }) + '\n');
                    process.stderr.write('sdk child: interrupt() failed for ' + JSON.stringify(requestId) + ': ' + error + '\n');
                });
            } else {
                process.stderr.write('sdk child: dropped a line: ' + line + '\n');
            }
        }
        inputDone = true;
        wake();
    })();

    exitWith(await ended);
}

await main();
