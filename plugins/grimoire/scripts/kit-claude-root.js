// The kit's .claude folder: where the memory store, the memory client's
// config, the snapshot, the coordinator directory and the plugin install sit.
// This module is the rule's one owner. Every kit command a session's own
// shell runs takes the folder from here rather than joining the home itself,
// and memq-shim.js carries an inline copy of the rule, since its installed
// copy sits in ~/.claude/bin outside every payload and cannot load this file.
//
// Ordinarily the answer is the home's own .claude folder. A pointer file
// named .kit-claude-root, directly under the folder os.homedir() returns, can
// name another one. That is how a session whose engine gives it a private
// home, with no kit folder in it, still reaches the machine's real one. The
// pointer holds one line, the absolute path of a folder, in UTF-8; a leading
// byte-order mark and leading and trailing white space are removed before it
// is judged, so a closing newline changes nothing.
//
// The pointer is followed where its text is one line, path.isAbsolute accepts
// it, and fs.statSync reports a folder there. That test is the whole rule. A
// pointer that is present and fails it in any way (empty, relative, holding a
// line break, naming no folder, or a file that cannot be read) is ignored
// with one stderr note per process, and the home's own folder is used, so a
// bad file never sends a command to a folder it names. The note names no
// path: a model reads this output, and both paths carry the account name.
// One pointer is followed and never a chain: a pointer file inside the folder
// returned is not read.
//
// The pointer takes no second signal, unlike KIT_MEMORY_ROOT and
// KIT_PLUGINS_ROOT, because it is read from the home alone: a repository's
// committed file can set an environment variable but cannot write the home,
// and whoever can write the home can already write the home's .claude folder.
//
// A throw from os.homedir() propagates to the caller, as it did from each
// site's own join. Node core modules only, CommonJS.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const POINTER_FILE = '.kit-claude-root';

let badPointerNoted = false;

// The home's own folder, after the once-per-process note that the pointer
// was ignored.
function ignorePointer(ownFolder) {
    if (!badPointerNoted) {
        badPointerNoted = true;
        process.stderr.write('kit: ignoring the ' + POINTER_FILE + ' pointer file in the home folder '
            + '(it must hold one line naming an existing folder by its absolute path), so the home\'s '
            + 'own .claude folder is used\n');
    }
    return ownFolder;
}

function kitClaudeRoot() {
    const home = os.homedir();
    const ownFolder = path.join(home, '.claude');
    let text;
    try {
        text = fs.readFileSync(path.join(home, POINTER_FILE), 'utf8');
    } catch (err) {
        // No file there is the ordinary case and says nothing; any other
        // failure to read one is a pointer that is present and unusable.
        if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) return ownFolder;
        return ignorePointer(ownFolder);
    }
    const line = text.replace(/^\uFEFF/, '').trim();
    if (!/[\r\n]/.test(line) && path.isAbsolute(line)) {
        try {
            if (fs.statSync(line).isDirectory()) return line;
        } catch {
            // Falls through to the note: the path names nothing statSync can read.
        }
    }
    return ignorePointer(ownFolder);
}

module.exports = { kitClaudeRoot };
