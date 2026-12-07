// bin/remove-liveness-files.mjs - Removes named liveness files a day after
// their session last wrote them.
//
//   node bin/remove-liveness-files.mjs <folder> [<name> ...]
//
// Each persona session writes its liveness stamp to
// <home>/.claude/agentic-liveness/<sessionId>.json, and the persona plugin's
// hooks hold no file delete. The owner's controller tick
// (hooks/controller-tick.ts) runs this script with the files of sessions the
// store holds no commons entry for.
//
// The whole request is checked before anything is removed. The folder's last
// two path parts, after path.resolve, must be `.claude` and
// `agentic-liveness`. Every name must be a session id of 1 to 120 ASCII
// letters, digits, underscores and hyphens followed by `.json`, with no path
// separator. At most MAX_NAMES names are taken in one run. Where any check
// fails, nothing is removed, the check that failed is written to stderr and
// the exit code is 1.
//
// Otherwise each name is looked up with lstat, so a link is never followed.
// A plain file directly inside the folder whose modification time is more
// than MIN_AGE_MS before now is removed; a newer file is passed over, and a
// name that is absent, or is a link, a folder or anything else, is passed
// over too. The count of files removed is printed on stdout as one number. A
// removal that fails for one file does not stop the rest; where any removal
// failed, the count is still printed and the exit code is 2, so the caller
// logs the run as failed and the file waits for the next removal. Nothing
// from a file is ever printed.
//
// This script states the name and folder forms itself, since a script under
// bin does not import a hook module. hooks/commons.ts holds the hooks' own
// statement (LIVENESS_SESSION_ID, LIVENESS_DIR and LIVENESS_ORPHAN_MS).

import fs from 'node:fs/promises';
import path from 'node:path';

// A liveness file's name: a session id, as LIVENESS_SESSION_ID in
// hooks/commons.ts reads one, and `.json`.
const LIVENESS_FILE_NAME = /^[A-Za-z0-9_-]{1,120}\.json$/;
// The liveness folder and the folder it sits in.
const LIVENESS_FOLDER = 'agentic-liveness';
const LIVENESS_PARENT_FOLDER = '.claude';
// How old a file must be before it is removed: one day.
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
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
  if (path.basename(folder) !== LIVENESS_FOLDER || path.basename(path.dirname(folder)) !== LIVENESS_PARENT_FOLDER) {
    return { refused: 'the folder is not the liveness folder' };
  }
  for (const name of names) {
    if (name.includes('/') || name.includes('\\')) return { refused: 'a name holds a path separator' };
    if (!LIVENESS_FILE_NAME.test(name)) return { refused: 'a name is not a liveness file name' };
  }
  return { folder, names };
}

async function main() {
  const request = checkedRequest(process.argv.slice(2));
  if ('refused' in request) {
    process.stderr.write('remove-liveness-files: refused, nothing removed: ' + request.refused + '\n');
    return 1;
  }
  const now = Date.now();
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
    if (!info.isFile() || !(now - info.mtimeMs > MIN_AGE_MS)) continue;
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
    process.stderr.write('remove-liveness-files: ' + failed + ' removals failed\n');
    return 2;
  }
  return 0;
}

process.exitCode = await main();
