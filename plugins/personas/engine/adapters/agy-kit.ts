// agy-kit.ts: the kit's rules for an agy persona, written into its working
// directory once at each launch of the engine stand-in. agy reads its rules,
// skills and agents from <workdir>/.agents, and none of the files Claude Code
// reads the kit from, so the agy adapter's start calls prepareKit before it
// takes its record of .agents, and the record then holds every rendered file.
//
// The kit root. findKitRoot takes the folder `grimoire` beside the persona
// plugin's own root where that folder holds .claude-plugin/plugin.json, the
// layout of a checkout. Otherwise it takes the installPath of the
// grimoire@applefeld record with the greatest lastUpdated in Claude Code's
// install record, read with a bound of INSTALL_RECORD_MAX_BYTES, passing over
// a record with no string installPath or no readable lastUpdated, as
// boundaryKitInstallPathOf in plugins/personas/hooks/memq-boundary.ts reads
// it. Either folder counts only where it holds DOCTRINE_SKILL; where neither
// does, there is no kit root. Where the stand-in's own environment holds
// PERSONAS_KIT_ROOT, that folder is the kit root and no lookup is made; a
// relative value is resolved against the stand-in's own working directory,
// and a value naming a folder with no DOCTRINE_SKILL is a fault, never a fall
// back to the lookup.
//
// prepareKit runs, in order: the kit root, a check that the kit root holds
// its renderer, <kit-root>/scripts/agy-render.js, as a file, excludeAgents,
// and the renderer on the node this stand-in runs on, with --kit-root, --out
// <workdir>/.agents and --workdir, no shell, and a bound of RENDER_BOUND_MS.
// It resolves with the kit root, which the adapter hands the persona's own
// agy as CLAUDE_PLUGIN_ROOT.
// A renderer that runs past its bound has its process tree ended. No kit
// root, a kit root with no renderer, a renderer that cannot start, one that
// exits other than 0 and one that ran past its bound each throw one sentence,
// so start rejects, the stand-in exits 2 and no agy starts: a persona with no
// doctrine does not run.
//
// The sentence for a non-zero exit or the bound ends with one line of the
// renderer's stderr, so a person reads which fault stopped the launch. Each
// fault the renderer's own code catches is one line there opening
// `agy-render: `. A renderer that node cannot load leaves node's report
// instead: a stack, a blank line and node's version line. So the line taken
// is the last one opening `agy-render: `; where there is none, the first
// shaped as a node error, such as `Error: Cannot find module ...`; and where
// there is neither, the last non-empty line that is not node's version line.
// Each control or format character and each line or paragraph separator in
// it becomes a space, and it is cut to FAULT_LINE_MAX_CHARS on a code point
// boundary.
//
// The environment the renderer and git are started with is built new: each
// name of KIT_NAMES, the system names a program needs, and HOME,
// USERPROFILE and APPDATA, each with the stand-in's own value where it is
// set, and NoDefaultCurrentDirectoryInExePath set to 1. That setting
// removes only the implicit search of the working directory, for a
// program a script starts by bare name, in the launchers that read it:
// Windows' own program search and cmd.exe. PATH is passed with the
// stand-in's own value, so a relative or "." entry on it still resolves
// against the working directory. The environment holds nothing else. So
// no PERSONAS_PIPE_TOKEN, no KIT_EXTERNAL_ENGINE and no other variable of
// the stand-in reaches the kit's start scripts, which read the install
// record and the memory store under the operator's home.
// libuv on Windows copies HOMEDRIVE, HOMEPATH and LOGONSERVER from this
// process into a child's environment that lacks them, so each is unset for
// the one synchronous spawn call and set back after it.
//
// excludeAgents keeps .agents out of git's status. It finds git as the
// adapter finds agy: an absolute file on an absolute entry of the stand-in's
// PATH, each PATHEXT extension in order on Windows, never the working
// directory; a `.bat` or `.cmd` git is passed over, since only a program that
// starts with no shell is started. It runs `git rev-parse --git-path
// info/exclude` and `git rev-parse --show-prefix` in <workdir>, neither of
// which reads the index, each bounded by GIT_BOUND_MS. Where no git is found,
// or either call fails, it does nothing, since <workdir> is then in no work
// tree it can read. Otherwise the line is `/`, the prefix with git's pattern
// characters escaped, and `.agents/`, and it is appended to the exclude file,
// after a line end of its own where the file's last byte is not one, where
// no line of the file already reads so. A write that fails leaves the file as
// it is and the start goes on, since the rules were never at stake.

import { spawn, type ChildProcess } from "node:child_process";
import { appendFileSync, closeSync, mkdirSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The kit plugin's key in Claude Code's install record.
export const KIT_PLUGIN_KEY = "grimoire@applefeld";
// The largest install record read; a larger one gives no kit root.
export const INSTALL_RECORD_MAX_BYTES = 1_000_000;
// The doctrine skill a folder must hold to count as the kit root.
export const DOCTRINE_SKILL = join("skills", "operating-instructions", "SKILL.md");
// The renderer's bound, spent inside the stand-in's START_BOUND_MS.
export const RENDER_BOUND_MS = 60_000;
// Each git call's bound.
const GIT_BOUND_MS = 10_000;
// The most of a child's stdout kept, and the most of the end of its stderr.
const OUTPUT_MAX_CHARS = 65_536;
// The most of the renderer's stderr line a thrown sentence carries.
const FAULT_LINE_MAX_CHARS = 2_000;
// The persona plugin's own root, found from this file's own place.
const PLUGIN_ROOT = fileURLToPath(new URL("../../", import.meta.url).href);
// The names libuv adds on Windows to a child's environment from this
// process's own where the given one lacks them, held out of the renderer's
// and git's environment where it does not set them.
const KIT_HELD_ON_WINDOWS = ["HOMEDRIVE", "HOMEPATH", "LOGONSERVER"];
// The system names the renderer and git take with the stand-in's own value.
const KIT_NAMES = [
  "SystemRoot", "SystemDrive", "windir", "ComSpec", "PATHEXT", "PATH", "TEMP", "TMP",
  "USERNAME", "USERDOMAIN", "COMPUTERNAME", "LOCALAPPDATA",
  "ProgramData", "ProgramFiles", "ProgramFiles(x86)", "CommonProgramFiles",
  "OS", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE",
];
const HOME_NAMES = ["HOME", "USERPROFILE", "APPDATA"];

const WINDOWS = process.platform === "win32";
const DEFAULT_PATHEXT = ".COM;.EXE;.BAT;.CMD";
const DIRECT_KINDS = [".com", ".exe"];

type Environment = Record<string, string | undefined>;

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

// Whether `path` is a file a program can be started from: any file on
// Windows, an executable file elsewhere.
function isProgram(path: string): boolean {
  try {
    const found = statSync(path);
    return found.isFile() && (WINDOWS || (found.mode & 0o111) !== 0);
  } catch {
    return false;
  }
}

const holdsDoctrine = (root: string): boolean => isFile(join(root, DOCTRINE_SKILL));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The text of `file`, or null where it cannot be read or holds more than
// INSTALL_RECORD_MAX_BYTES.
function readBounded(file: string): string | null {
  let fd: number;
  try {
    fd = openSync(file, "r");
  } catch {
    return null;
  }
  try {
    const buffer = Buffer.alloc(INSTALL_RECORD_MAX_BYTES + 1);
    let length = 0;
    while (length < buffer.length) {
      const read = readSync(fd, buffer, length, buffer.length - length, null);
      if (read === 0) break;
      length += read;
    }
    return length > INSTALL_RECORD_MAX_BYTES ? null : buffer.subarray(0, length).toString("utf8");
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

// The installPath of the KIT_PLUGIN_KEY record with the greatest lastUpdated
// in the install record `file`, or null where no record has a string
// installPath and a readable lastUpdated, or the file is absent, too large or
// not that shape.
function installPathOf(file: string): string | null {
  const text = readBounded(file);
  if (text === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
  const plugins = isRecord(parsed) ? parsed.plugins : undefined;
  if (!isRecord(plugins) || !Object.hasOwn(plugins, KIT_PLUGIN_KEY)) return null;
  const records = plugins[KIT_PLUGIN_KEY];
  if (!Array.isArray(records)) return null;
  let best: { installPath: string; at: number } | null = null;
  for (const record of records) {
    if (!isRecord(record) || typeof record.installPath !== "string" || record.installPath.trim().length === 0) continue;
    const at = typeof record.lastUpdated === "string" ? Date.parse(record.lastUpdated) : NaN;
    if (Number.isNaN(at)) continue;
    if (best === null || at > best.at) best = { installPath: record.installPath.trim(), at };
  }
  return best === null ? null : best.installPath;
}

// The kit root for the persona plugin at `pluginRoot`, as the header says, or
// null where neither the checkout's sibling folder nor the install record at
// `installedPluginsPath` gives a folder holding DOCTRINE_SKILL.
export function findKitRoot(pluginRoot: string, installedPluginsPath: string): string | null {
  const sibling = join(dirname(resolve(pluginRoot)), "grimoire");
  if (isFile(join(sibling, ".claude-plugin", "plugin.json")) && holdsDoctrine(sibling)) return sibling;
  const installed = installPathOf(installedPluginsPath);
  return installed !== null && holdsDoctrine(installed) ? installed : null;
}

// Whether a PATH entry names a folder absolutely: a drive or UNC path on
// Windows, a path from the root elsewhere.
function absoluteEntry(entry: string): boolean {
  return WINDOWS ? /^[A-Za-z]:[\\/]/.test(entry) || /^[\\/]{2}[^\\/]/.test(entry) : entry.startsWith("/");
}

// The program `name` on `pathValue`, as the adapter's findAgy looks for agy,
// taking on Windows only a `.com` or `.exe`; null where no entry holds one.
function findProgram(name: string, pathValue: string, pathext: string | undefined): string | null {
  const kinds = WINDOWS ? (pathext !== undefined && pathext.trim() !== "" ? pathext : DEFAULT_PATHEXT).split(";").map((kind) => kind.trim()).filter((kind) => kind !== "") : [""];
  for (const raw of pathValue.split(delimiter)) {
    const entry = WINDOWS ? raw.trim().replace(/^"(.*)"$/, "$1") : raw;
    if (entry === "" || !absoluteEntry(entry)) continue;
    for (const kind of kinds) {
      if (WINDOWS && !DIRECT_KINDS.includes(kind.toLowerCase())) continue;
      const candidate = join(entry, `${name}${kind}`);
      if (isProgram(candidate)) return candidate;
    }
  }
  return null;
}

// The renderer's and git's environment, built new as the header says.
function kitEnvironment(env: Environment): Record<string, string> {
  const built: Record<string, string> = {};
  const names = [...KIT_NAMES, ...HOME_NAMES];
  for (const name of names) {
    const value = env[name];
    if (value !== undefined) built[name] = value;
  }
  built.NoDefaultCurrentDirectoryInExePath = "1";
  return built;
}

// Ends `child` and every process below it: taskkill /T /F by its System32
// path on Windows, and the process alone elsewhere. Where taskkill cannot run
// or fails, the process started is ended alone.
function endTree(child: ChildProcess): void {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const root = process.env.SystemRoot;
  if (WINDOWS && Number.isInteger(child.pid) && (child.pid as number) > 0 && root !== undefined && root !== "") {
    const killer = spawn(join(root, "System32", "taskkill.exe"), ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", shell: false, windowsHide: true });
    killer.on("error", () => child.kill());
    killer.on("close", (code) => {
      if (code !== 0) child.kill();
    });
  } else child.kill("SIGKILL");
}

type Ran = { code: number | null; out: string; err: string; error: string | null; timedOut: boolean };

// Starts `file` with `args` in `cwd` with `env` alone and no shell, and
// resolves once it has closed, or once it could not start, with its exit
// code, up to OUTPUT_MAX_CHARS of its stdout, the last OUTPUT_MAX_CHARS of its
// stderr, the error code where it could not start, and whether it ran past
// `boundMs`, at which its tree is ended. Where at `boundMs` the child has
// already exited but its pipes have not closed, it resolves then with the
// child's own exit code, and output written after that moment is not kept.
function runBounded(file: string, args: readonly string[], cwd: string, env: Record<string, string>, boundMs: number): Promise<Ran> {
  const held = WINDOWS ? KIT_HELD_ON_WINDOWS.filter((name) => process.env[name] !== undefined && env[name] === undefined).map((name) => [name, process.env[name] as string] as const) : [];
  for (const [name] of held) delete process.env[name];
  let child: ChildProcess;
  try {
    child = spawn(file, [...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"], shell: false, windowsHide: true });
  } catch (err) {
    return Promise.resolve({ code: null, out: "", err: "", error: String((err as { code?: unknown } | null)?.code ?? "error"), timedOut: false });
  } finally {
    for (const [name, value] of held) process.env[name] = value;
  }
  return new Promise((done) => {
    let out = "";
    let err = "";
    let error: string | null = null;
    let timedOut = false;
    let settled = false;
    const settle = (code: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done({ code, out, err, error, timedOut });
    };
    const timer = setTimeout(() => {
      // A child that has exited and not yet closed did not run past its
      // bound, so it settles with its own exit code rather than as ended.
      if (child.exitCode !== null || child.signalCode !== null) {
        settle(child.exitCode);
        return;
      }
      timedOut = true;
      endTree(child);
    }, boundMs);
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      if (out.length < OUTPUT_MAX_CHARS) out += chunk.slice(0, OUTPUT_MAX_CHARS - out.length);
    });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      err = (err + chunk).slice(-OUTPUT_MAX_CHARS);
    });
    child.on("error", (err) => {
      error = String((err as { code?: unknown } | null)?.code ?? "error");
      // A process that never started has no close to wait on.
      if (child.pid === undefined) settle(null);
    });
    child.on("close", (code) => settle(code));
  });
}

// ": " and the line of the renderer's stderr `err` the header names, or
// nothing where `err` holds no line to take.
function faultLine(err: string): string {
  const lines = err.split(/\r?\n|\r/).map((held) => held.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").trim()).filter((held) => held !== "");
  const line = lines.filter((held) => held.startsWith("agy-render: ")).pop()
    ?? lines.find((held) => /^\w*Error\b/.test(held))
    ?? lines.filter((held) => !held.startsWith("Node.js v")).pop();
  if (line === undefined) return "";
  let cut = line.slice(0, FAULT_LINE_MAX_CHARS);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1);
  return `: ${cut}`;
}

// Keeps <workdir>/.agents out of git's status, as the header says. Never
// throws.
export async function excludeAgents(workdir: string, env: Environment): Promise<void> {
  const git = findProgram("git", env.PATH ?? "", env.PATHEXT);
  if (git === null) return;
  const built = kitEnvironment(env);
  const ok = (ran: Ran) => ran.error === null && !ran.timedOut && ran.code === 0;
  const where = await runBounded(git, ["rev-parse", "--git-path", "info/exclude"], workdir, built, GIT_BOUND_MS);
  if (!ok(where)) return;
  const prefix = await runBounded(git, ["rev-parse", "--show-prefix"], workdir, built, GIT_BOUND_MS);
  if (!ok(prefix)) return;
  const excludePath = where.out.replace(/\r?\n$/, "");
  if (excludePath === "") return;
  const file = resolve(workdir, excludePath);
  const line = `/${prefix.out.replace(/\r?\n$/, "").replace(/[\\*?[]/g, (c) => `\\${c}`)}.agents/`;
  try {
    let text = "";
    try {
      text = readFileSync(file, "utf8");
    } catch (err) {
      if ((err as { code?: unknown } | null)?.code !== "ENOENT") return;
    }
    if (text.split("\n").some((held) => held.replace(/\r$/, "") === line)) return;
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${text !== "" && !text.endsWith("\n") ? "\n" : ""}${line}\n`);
  } catch {
    // The exclude file is left as it is; the rules do not depend on it.
  }
}

// Renders the kit into <workdir>/.agents, as the header says, and resolves
// with the kit root. `env` is the stand-in's own environment. Throws one
// sentence on a fault.
export async function prepareKit(workdir: string, env: Environment): Promise<string> {
  let kitRoot: string;
  const named = env.PERSONAS_KIT_ROOT;
  if (named !== undefined) {
    if (named.trim() === "" || !holdsDoctrine(resolve(named))) throw new Error(`PERSONAS_KIT_ROOT names ${named}, which holds no ${DOCTRINE_SKILL}, so the stand-in starts no agy without the kit's doctrine`);
    kitRoot = resolve(named);
  } else {
    const found = findKitRoot(PLUGIN_ROOT, join(homedir(), ".claude", "plugins", "installed_plugins.json"));
    if (found === null) throw new Error(`no kit root holding ${DOCTRINE_SKILL} was found beside the persona plugin or in Claude Code's install record, so the stand-in starts no agy without the kit's doctrine`);
    kitRoot = found;
  }
  const renderer = join(kitRoot, "scripts", "agy-render.js");
  if (!isFile(renderer)) throw new Error(`the kit root ${kitRoot} holds no renderer at ${renderer}, so the stand-in starts no agy without the kit's rules`);
  await excludeAgents(workdir, env);
  const ran = await runBounded(process.execPath, [renderer, "--kit-root", kitRoot, "--out", join(workdir, ".agents"), "--workdir", workdir], workdir, kitEnvironment(env), RENDER_BOUND_MS);
  if (ran.timedOut) throw new Error(`the kit renderer ${renderer} ran past its bound of ${RENDER_BOUND_MS} ms and was ended${faultLine(ran.err)}, so the stand-in starts no agy without the kit's rules`);
  if (ran.error !== null && ran.code === null) throw new Error(`the kit renderer ${renderer} could not be started (${ran.error}), so the stand-in starts no agy without the kit's rules`);
  if (ran.code !== 0) throw new Error(`the kit renderer ${renderer} exited ${ran.code ?? "with no code"}${faultLine(ran.err)}, so the stand-in starts no agy without the kit's rules`);
  return kitRoot;
}
