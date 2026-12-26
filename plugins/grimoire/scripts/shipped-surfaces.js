// shipped-surfaces: the one walk over the markdown the kit ships under its
// plugin root, for every sweep that reads that markdown. A surface added to or
// excluded from the walk here reaches every sweep at once, so no sweep's scope
// can drift from another's through a copy edited in one place only.
//
// Three test files walk with it: test/doctrine-parity.test.js,
// test/em-dash-sweep.test.js and test/markdown-marker-parity.test.js.
//
// One exclusion holds: grimoire-doctrine.md directly at the plugin root. It is
// gitignored build output the doctrine-refresh hook regenerates from the
// operating-instructions skill body, not a file anyone authors. A file of that
// name anywhere below the root is walked.
//
// The module lives in the scripts directory rather than under test/ because a
// test file exports nothing, and kit-size.js leaves this directory unmeasured.
// It reads the tree and writes nothing.

'use strict';

const fs = require('fs');
const path = require('path');

// Every .md file under root, depth first in readdirSync order, each file
// pushed as the walk meets it. root is the plugin root the caller resolves.
// A directory the walk cannot read throws as readdirSync does, so an
// unreadable surface is never a silent pass.
function shippedKitMarkdown({ root } = {}) {
    if (typeof root !== 'string' || root === '') {
        throw new TypeError('shippedKitMarkdown needs root, the plugin root path');
    }
    const files = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { walk(full); continue; }
            if (entry.name === 'grimoire-doctrine.md' && dir === root) continue;
            if (entry.name.endsWith('.md')) files.push(full);
        }
    };
    walk(root);
    return files;
}

module.exports = {
    shippedKitMarkdown
};
