// bin/remove-record-bodies.mjs - Removes named body files from one persona's
// body folder.
//
//   node bin/remove-record-bodies.mjs <folder> [<name> ...]
//
// A record's long text can sit in a body file at
// <home>/.claude/agentic-records/<persona>/<id>.<field>.txt, and the persona
// plugin's hooks hold no file delete. The owner's controller tick
// (hooks/controller-tick.ts) runs this script to remove the files of the
// records its sweep and window roll removed, and the files no record of the
// store has named for 30 days.
//
// The whole request is checked before anything is removed. The folder's last
// two path parts, after path.resolve, must be `agentic-records` and a
// persona name of one or more ASCII letters, digits, underscores and
// hyphens. Every name must be 32 lower-case hexadecimal characters, a dot, a
// moved field's name (`text`, `question` or `brief`) and `.txt`, with no path
// separator. A name carries no record kind, so any of the three fields
// passes in any persona's folder. At most MAX_NAMES names are taken in one
// run. Where any check fails, nothing is removed, the check that failed is
// written to stderr and the exit code is 1.
//
// Otherwise each name is looked up with lstat, so a link is never followed.
// A plain file directly inside the folder is removed; a name that is absent,
// or is a link, a folder or anything else, is passed over. The count of
// files removed is printed on stdout as one number. A removal that fails for
// one file does not stop the rest; where any removal failed, the count is
// still printed and the exit code is 2, so the caller logs the run as
// failed and the file waits for the next removal. Nothing from a file is
// ever printed.
//
// This script states the name and folder forms itself, since a script under
// bin does not import a hook module. hooks/record-bodies.ts holds the
// hooks' own statement (isBodyId, MOVED_FIELDS, bodyFileIdOf and
// isBodyFolderName), and test-personas/record-bodies-unit-test.mjs runs one
// list of names through both and reads the same verdict for each.

import fs from 'node:fs/promises';
import path from 'node:path';

// A body file's name: a body id, a moved field and `.txt`.
const BODY_FILE_NAME = /^[0-9a-f]{32}\.(text|question|brief)\.txt$/;
// A persona name that may name a body folder.
const BODY_FOLDER_NAME = /^[A-Za-z0-9_-]+$/;
// The folder every persona's body folder sits in.
const BODY_PARENT_FOLDER = 'agentic-records';
// The most names one run takes.
const MAX_NAMES = 200;

/**
 * The checked request, or the check that refused it.
 * @param {string[]} argv the arguments after the script's own path
 * @returns {{folder: string, names: string[]} | {refused: string}}
 */
function checkedRequest(argv) {
  const [folderArg, ...names] = argv;
  if (typeof folderArg !== 'string' || folderArg === '') return { refused: 'no folder' };
  if (names.length > MAX_NAMES) return { refused: 'more than ' + MAX_NAMES + ' names' };
  const folder = path.resolve(folderArg);
  const persona = path.basename(folder);
  const parent = path.basename(path.dirname(folder));
  if (parent !== BODY_PARENT_FOLDER || !BODY_FOLDER_NAME.test(persona)) return { refused: 'the folder is not a body folder' };
  for (const name of names) {
    if (name.includes('/') || name.includes('\\')) return { refused: 'a name holds a path separator' };
    if (!BODY_FILE_NAME.test(name)) return { refused: 'a name is not a body file name' };
  }
  return { folder, names };
}

async function main() {
  const request = checkedRequest(process.argv.slice(2));
  if ('refused' in request) {
    process.stderr.write('remove-record-bodies: refused, nothing removed: ' + request.refused + '\n');
    return 1;
  }
  let removed = 0;
  let failed = 0;
  for (const name of request.names) {
    const file = path.join(request.folder, name);
    let info;
    try {
      info = await fs.lstat(file);
    } catch {
      continue;
    }
    if (!info.isFile()) continue;
    try {
      await fs.unlink(file);
      removed += 1;
    } catch (e) {
      // A file another process removed between the lookup and the removal
      // is gone, which is the outcome asked for; any other failure leaves it.
      if (e && e.code !== 'ENOENT') failed += 1;
    }
  }
  process.stdout.write(removed + '\n');
  if (failed > 0) {
    process.stderr.write('remove-record-bodies: ' + failed + ' removals failed\n');
    return 2;
  }
  return 0;
}

process.exitCode = await main();
