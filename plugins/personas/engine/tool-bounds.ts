// tool-bounds.ts: the three bounds the stand-in puts on a tool call an engine
// runs itself, with no prompt, before the plugin's handler sees the call.
//
// - The working directory bound. A Read, Write or Edit whose path resolves
//   outside the persona's working directory is refused.
// - The protected folder. A Write or Edit whose path is inside the folder the
//   adapter names is refused, with source `protected`.
// - The shell's start. A Bash or PowerShell call that names a directory to
//   start in other than the working directory is refused, so the guards read
//   the call against the repository it runs in.
//
// No other tool is bounded: a shell command can still read and write
// anywhere, as on Claude Code. A path is resolved against the working
// directory with links followed as far as the path exists, the part that
// does not exist yet joined back on, as engine/run.mjs resolves its folders,
// and compared with the working directory resolved the same way, by whole
// path segments. The working directory test compares the strings exactly:
// the working directory exists, so the real path gives every part of it as
// the disk spells it, and a path inside it shares that spelling. The
// protected folder test lowercases both paths on Windows and macOS, after
// Unicode compatibility normalization, since that folder may not exist yet;
// lowercasing can only refuse more. A path spelled with two leading
// separators, a network share or a `\\?\` or `\\.\` device path, is
// outside, read from the spelling as the handle's NETWORK_LOCATION reads it.
// On Windows a path past its drive holding a name that ends in a dot or a
// space, holds a colon, or is a reserved device name such as NUL or COM1 is
// outside too, since Windows reads such a name as another name, a stream or
// a device. A path that cannot be resolved is outside, a link or junction
// whose target is missing among them, so every doubt refuses.
//
// The checks read the disk through node's promises API, so a slow path never
// blocks the stand-in's thread, and the caller's time limit covers them.
//
// This module imports node's path and fs and nothing else.

import { promises as fsp } from "node:fs";
import path from "node:path";

export interface BoundConfig {
  // The persona's working directory.
  workdir: string;
  // The folder no Write or Edit may reach, where the adapter names one.
  protect?: string;
  // The directory a shell call named to start in, where it named one.
  shellCwd?: string;
}

export type BoundRefusal = { sentence: string; source: "bound" | "protected" };

// The platforms whose file systems ignore case by default, for the protected
// folder test alone.
const CASE_FOLDED = process.platform === "win32" || process.platform === "darwin";
const FILE_TOOLS: ReadonlySet<string> = new Set(["Read", "Write", "Edit"]);
const WRITING_TOOLS: ReadonlySet<string> = new Set(["Write", "Edit"]);
const SHELL_TOOLS: ReadonlySet<string> = new Set(["Bash", "PowerShell"]);
const NETWORK_LOCATION = /^[\\/]{2}/;
// A name Windows reads as another name: one ending in a dot or a space, one
// holding a colon, a stream of a file or folder, or a reserved device name,
// alone or before a dot.
const WINDOWS_ALIAS = /[. ]$|:|^(con|prn|aux|nul|conin\$|conout\$|(com|lpt)[0-9\u00b9\u00b2\u00b3]) *(\.|$)/i;

const codeOf = (err: unknown) => (err as { code?: unknown } | null)?.code;
const missing = (err: unknown) => codeOf(err) === "ENOENT" || codeOf(err) === "ENOTDIR";

// `target` with every link resolved: the real path of its nearest existing
// folder, with the part below it that does not exist yet joined back on.
// Rejects where a part exists and cannot be resolved, a link or junction
// whose target is missing among them, since joining such a link's own name
// back on would place the path where the link's target is not.
async function realPathOf(target: string): Promise<string> {
  let head = path.resolve(target);
  const tail: string[] = [];
  for (;;) {
    try {
      return path.join(await fsp.realpath(head), ...tail);
    } catch (err) {
      if (!missing(err)) throw err;
      let linked = false;
      try {
        linked = (await fsp.lstat(head)).isSymbolicLink();
      } catch (inner) {
        if (!missing(inner)) throw inner;
      }
      if (linked) throw new Error(`${head} is a link whose target cannot be resolved`);
      const parent = path.dirname(head);
      if (parent === head) return path.join(head, ...tail);
      tail.unshift(path.basename(head));
      head = parent;
    }
  }
}

// `p` as the protected folder test compares it: where the platform ignores
// case, normalized and lowercased.
const fold = (p: string) => (CASE_FOLDED ? p.normalize("NFKC").toLowerCase() : p);

// Whether `full`, an absolute path, holds a name Windows reads as another
// name. The drive, the first part, is not read.
const windowsAlias = (full: string) => process.platform === "win32" && full.split(path.sep).slice(1).some((part) => part !== "" && WINDOWS_ALIAS.test(part));

// `named` resolved against the working directory, links followed, or null
// where it is spelled as a share or device path, holds a name Windows reads
// as another name, or cannot be resolved.
async function placeOf(named: string, workdir: string): Promise<string | null> {
  if (NETWORK_LOCATION.test(named)) return null;
  const full = path.resolve(workdir, named);
  if (windowsAlias(full)) return null;
  try {
    return await realPathOf(full);
  } catch {
    return null;
  }
}

// Whether `place` is `root` or below it, by whole segments.
function within(place: string, root: string): boolean {
  return place === root || place.startsWith(root.endsWith(path.sep) ? root : `${root}${path.sep}`);
}

// The bound that refuses `e`, with its sentence and source, or undefined
// where none does.
export async function boundRefusal(e: Record<string, unknown>, config: BoundConfig): Promise<BoundRefusal | undefined> {
  const tool = typeof e.tool === "string" ? e.tool : "";
  if (!FILE_TOOLS.has(tool) && !SHELL_TOOLS.has(tool)) return undefined;
  const root = await placeOf(config.workdir, config.workdir);
  if (root === null) return { sentence: `the persona's working directory could not be resolved, so ${tool} cannot be kept to it`, source: "bound" };
  if (SHELL_TOOLS.has(tool)) {
    if (config.shellCwd === undefined) return undefined;
    const start = await placeOf(config.shellCwd, config.workdir);
    if (start !== null && start === root) return undefined;
    return { sentence: `${tool} names ${JSON.stringify(config.shellCwd)} to start in. A shell call starts in the persona's working directory, so start there and change directory inside the command`, source: "bound" };
  }
  // The path under the key Claude Code's file tools name it with.
  const named = e.file_path;
  if (typeof named !== "string" || named === "") return { sentence: `${tool} names no file path, so it cannot be kept to the persona's working directory`, source: "bound" };
  const place = await placeOf(named, config.workdir);
  if (place === null || !within(place, root)) {
    return { sentence: `${tool} names ${JSON.stringify(named)}, which is outside the persona's working directory, and this engine's file tools are kept to it`, source: "bound" };
  }
  if (WRITING_TOOLS.has(tool) && config.protect !== undefined) {
    const guarded = await placeOf(config.protect, config.workdir);
    if (guarded === null || within(fold(place), fold(guarded))) {
      return { sentence: `${tool} names ${JSON.stringify(named)}, inside ${JSON.stringify(config.protect)}, the folder that holds this engine's own settings for the persona, which no file tool may change`, source: "protected" };
    }
  }
  return undefined;
}
