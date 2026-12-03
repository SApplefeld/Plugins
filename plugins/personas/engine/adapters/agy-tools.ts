// agy-tools.ts: the agy adapter's tool table, kept apart from its process
// code.
//
// Three pure functions turn an agy hook input into the call the persona
// plugin reads, or into an answer of the module's own, and turn the tool's
// result back. The module holds no guard, starts no process, holds no state
// and loads no other module, not even for a type, so the adapter can load it
// in any order. It holds no rule about a path: the working directory bound,
// the protected folder and the shell's start are the stand-in's
// (engine/tool-bounds.ts), and this module only names the directory a shell
// call asked to start in.
//
// agy 1.5.22 on Windows hands each hook `{ toolCall: { id, name, args }, ... }`
// (docs/engine-portability.md, Hook Facts on Windows, facts 1, 2 and 8). The
// table keys on the name the hook receives, which can differ from the name
// in agy's `init` tool list, and classes each name it knows:
//   mapped    the tool's whole effect is one Claude Code tool's, and its
//             arguments are renamed to that tool's: run_command to the
//             shell the stand-in names (PowerShell for pwsh, fact 3),
//             write_file to Write, edit_file to Edit with replace_all true
//             (agy replaces every occurrence of the target), read_file to
//             Read
//   passed    no counterpart, writes nothing, runs nothing, starts no agent;
//             no tool is in it, and the class stays for a later row
//   dispatch  starts, defines or messages a subagent (fact 9)
//   mcp       call_mcp_tool, allowed for the stand-in's own server alone
//   refused   every other name the table holds
// A name the table does not hold is refused like a refused one, so a tool a
// later agy adds, or one neither of agy's lists shows, is refused.
//
// A mapped tool refuses the argument forms the kit cannot read: an edit_file
// with an Edits list, a write_file that appends, a write_file or edit_file
// whose ArtifactMetadata holds a value, a read_file by byte offset, and a
// run_command started as a daemon or outside agy's sandbox. An edit_file or
// write_file whose text is missing or not a string is refused too, since the
// guards read only string values. Any argument the row does not name is
// dropped, since no guard reads it. A mapped call or a call_mcp_tool is
// refused where an argument key is spelled otherwise than a key its row
// names and equals it once both are folded, or where an argument key holds a
// character outside ASCII: the gate reads agy's arguments by exact spelling,
// every key agy sends or describes is ASCII, and a decoder may match a key by
// a letter table the gate does not hold, so such a key could carry a value
// the guards never see. Only the top-level argument keys are read for this,
// never a value or a nested key, so a path or a command outside ASCII maps.

// The shell run_command runs in, as the stand-in reads it from agy.
export type AgyShell = "pwsh" | "bash";

// What the mapping is told beside the input.
export interface AgyToolsConfig {
  // The shell agy's run_command runs a command line in.
  shell: AgyShell;
  // The name of the stand-in's own MCP server, the one call_mcp_tool may
  // reach.
  server: string;
}

export type AgyToolClass = "mapped" | "passed" | "dispatch" | "mcp" | "refused";

// When an argument refuses the call: `set` where it holds any value but
// null, `on` where it holds any value but null or false, `filled` where it
// holds any value but null, "", an empty list or an empty object.
export type AgyRefuseWhen = "set" | "on" | "filled";

export interface AgyRefusal {
  readonly when: AgyRefuseWhen;
  // What the model should do instead, where the reason names it.
  readonly instead?: string;
}

export interface AgyToolRow {
  readonly class: AgyToolClass;
  // For a mapped tool: the Claude Code tool, `shell` standing for the one
  // AgyToolsConfig.shell names.
  readonly tool?: "shell" | "Write" | "Edit" | "Read";
  // For a mapped tool: agy's argument name to the Claude Code tool's, each
  // carried where present.
  readonly args?: Readonly<Record<string, string>>;
  // For a mapped tool: the argument that must hold a non-empty string, by
  // agy's name.
  readonly needs?: string;
  // For a mapped tool: arguments the Claude Code call always carries.
  readonly fixed?: Readonly<Record<string, unknown>>;
  // For a mapped tool: the arguments that refuse the call, by agy's name.
  readonly refuse?: Readonly<Record<string, AgyRefusal>>;
  // For a mapped tool: the arguments that must hold a string, the empty
  // string among them, by agy's name.
  readonly strings?: readonly string[];
  // For the Read tool: the arguments naming the first and the last line,
  // which become Read's offset and its count of lines.
  readonly lines?: readonly [first: string, last: string];
  // For the shell tool: the argument naming a directory to start in.
  readonly cwd?: string;
  // For call_mcp_tool: the argument naming the server the call reaches.
  readonly server?: string;
}

// The Claude Code tool each shell names.
export const AGY_SHELL_TOOLS: Readonly<Record<AgyShell, string>> = { pwsh: "PowerShell", bash: "Bash" };

// The prefix a passed or dispatch tool's name takes, so no guard matches it.
export const AGY_CALL_PREFIX = "agy_";

const FOREGROUND = "Run the command in the foreground, without that flag";
const ONE_REPLACEMENT = "Send one Target and one Replacement per edit_file call";
const ARTIFACT: AgyRefusal = { when: "filled" };
const REFUSED: AgyToolRow = { class: "refused" };
const DISPATCH: AgyToolRow = { class: "dispatch" };

// One row per name agy's init event lists (60) and per name the model
// reported holding, save update_steps, which stays out and so is refused as
// a name the table does not hold.
export const AGY_TOOLS: Readonly<Record<string, AgyToolRow>> = {
  run_command: {
    class: "mapped",
    tool: "shell",
    args: { CommandLine: "command" },
    needs: "CommandLine",
    refuse: { IsDaemon: { when: "on", instead: FOREGROUND }, BypassSandbox: { when: "on", instead: FOREGROUND } },
    // No recorded run_command carries a directory, so the name Cwd is
    // unmeasured. Mapping it can only add a refusal, since the shell-start
    // bound refuses any directory but the working directory.
    cwd: "Cwd",
  },
  write_file: {
    class: "mapped",
    tool: "Write",
    args: { Path: "file_path", Content: "content" },
    needs: "Path",
    strings: ["Content"],
    refuse: { Append: { when: "on" }, ArtifactMetadata: ARTIFACT },
  },
  edit_file: {
    class: "mapped",
    tool: "Edit",
    args: { Path: "file_path", Target: "old_string", Replacement: "new_string" },
    needs: "Path",
    strings: ["Target", "Replacement"],
    fixed: { replace_all: true },
    refuse: { Edits: { when: "set", instead: ONE_REPLACEMENT }, ArtifactMetadata: ARTIFACT },
  },
  // StartLine and EndLine become Read's offset and limit by `lines`, since
  // the limit is a count of lines and not a renamed argument.
  read_file: {
    class: "mapped",
    tool: "Read",
    args: { Path: "file_path" },
    needs: "Path",
    lines: ["StartLine", "EndLine"],
    refuse: { ByteOffset: { when: "set" } },
  },
  define_subagent: DISPATCH,
  invoke_subagent: DISPATCH,
  manage_subagents: DISPATCH,
  send_message: DISPATCH,
  call_mcp_tool: { class: "mcp", server: "ServerName" },
  // Starts agents outside the dispatch tools.
  swarm: REFUSED,
  // Run or plan work the guards cannot read, send a request off the machine,
  // or wait on a person no one is.
  manage_task: REFUSED,
  run_workflow: REFUSED,
  schedule: REFUSED,
  search_web: REFUSED,
  ask_question: REFUSED,
  // The rest of the init list, the 11 the model reported it does not hold
  // among them.
  ask_custom_permission: REFUSED,
  ask_permission: REFUSED,
  browser_click_element: REFUSED,
  browser_drag_pixel_to_pixel: REFUSED,
  browser_get_dom: REFUSED,
  browser_get_network_request: REFUSED,
  browser_input: REFUSED,
  browser_list_network_requests: REFUSED,
  browser_mouse_down: REFUSED,
  browser_mouse_up: REFUSED,
  browser_move_mouse: REFUSED,
  browser_press_key: REFUSED,
  browser_refresh_page: REFUSED,
  browser_resize_window: REFUSED,
  browser_scroll: REFUSED,
  browser_scroll_dom: REFUSED,
  browser_select_option: REFUSED,
  browser_subagent: REFUSED,
  capture_browser_console_logs: REFUSED,
  capture_browser_screenshot: REFUSED,
  click_browser_pixel: REFUSED,
  command_status: REFUSED,
  delete_knowledge: REFUSED,
  execute_browser_javascript: REFUSED,
  find_by_name: REFUSED,
  finish: REFUSED,
  generate_image: REFUSED,
  grep_search: REFUSED,
  list_browser_pages: REFUSED,
  list_dir: REFUSED,
  list_permissions: REFUSED,
  list_plugin_accounts: REFUSED,
  list_resources: REFUSED,
  manage_inbox: REFUSED,
  multi_replace_file_content: REFUSED,
  notebook_edit: REFUSED,
  notebook_execution: REFUSED,
  open_browser_url: REFUSED,
  read_browser_page: REFUSED,
  read_resource: REFUSED,
  read_url_content: REFUSED,
  replace_file_content: REFUSED,
  search_marketplace: REFUSED,
  sed_file: REFUSED,
  send_command_input: REFUSED,
  view_file: REFUSED,
  wait: REFUSED,
  wait_5_seconds: REFUSED,
  write_to_file: REFUSED,
};

// A tool call in the tool.call event's shape: the tool the plugin reads, the
// call id agy gave, and the tool's arguments. It carries no agent id, since
// agy's hook input names no agent.
export type AgyEngineCall = { tool: string; tool_use_id: string; [argument: string]: unknown };

export type AgyDenySource = "shape" | "table";

// The mapping's answer: a refusal and where it came from, an allow of the
// module's own, or the call to put to the plugin's handler, with the
// directory a shell call named to start in, where it named one.
export type AgyCallAnswer =
  | { deny: string; source: AgyDenySource }
  | { allow: true }
  | { call: AgyEngineCall; cwd?: string };

// The tool's result as the plugin reads it, the stand-in's EngineToolResult.
export type AgyEngineResult = { result: unknown; isError?: boolean; text?: string };

// The keys a tool.call event reserves, which a passed or dispatch tool's
// argument never sets: host.ts's RESERVED_EVENT_KEYS.
const RESERVED_EVENT_KEYS: readonly string[] = ["tool", "tool_use_id", "agentId", "consent", "requestMeta"];
// The most characters of a tool name a reason quotes.
const NAME_CHARS = 128;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const quoted = (name: string) => JSON.stringify(name.slice(0, NAME_CHARS));
const holds = (args: Record<string, unknown>, key: string) => Object.hasOwn(args, key) && args[key] !== undefined && args[key] !== null;

// A key folded: lowercased, with every underscore and hyphen removed.
const folded = (key: string) => key.toLowerCase().replace(/[_-]/g, "");

// Every argument name `row` names, mapped or refusing.
function rowKeys(row: AgyToolRow): string[] {
  const named = [row.needs, ...(row.strings ?? []), ...(row.lines ?? []), row.cwd, row.server];
  return [...Object.keys(row.args ?? {}), ...Object.keys(row.refuse ?? {}), ...named.filter((key): key is string => key !== undefined)];
}

// The deny for a call holding an argument key with a character outside
// ASCII, or one spelled otherwise than a key its row names that equals that
// key once both are folded, or null. It reads the top-level keys alone.
function respelled(name: string, row: AgyToolRow, args: Record<string, unknown>): AgyCallAnswer | null {
  const keys = rowKeys(row);
  const byFold = new Set(keys.map(folded));
  for (const key of Object.keys(args)) {
    if (/[^\x00-\x7f]/.test(key)) {
      return { deny: `${name} holds the argument ${quoted(key)}, which has a character outside ASCII, so the call is refused`, source: "table" };
    }
    if (keys.includes(key) || !byFold.has(folded(key))) continue;
    return { deny: `${name} holds the argument ${quoted(key)}, spelled otherwise than the name the kit's guards read, so the call is refused`, source: "table" };
  }
  return null;
}

function refuses(value: unknown, when: AgyRefuseWhen): boolean {
  if (value === undefined || value === null) return false;
  if (when === "on") return value !== false;
  if (when === "filled") return !(value === "" || (Array.isArray(value) && value.length === 0) || (isRecord(value) && Object.keys(value).length === 0));
  return true;
}

// The toolCall of a hook input that names a tool and holds an argument
// object, or null.
function toolCallOf(input: unknown): { name: string; args: Record<string, unknown>; id: unknown } | null {
  if (!isRecord(input) || !isRecord(input.toolCall)) return null;
  const { name, args, id } = input.toolCall;
  if (typeof name !== "string" || name === "" || !isRecord(args)) return null;
  return { name, args, id };
}

// The mapped call for `row`, or the deny that refuses it.
function mappedCall(name: string, row: AgyToolRow, args: Record<string, unknown>, id: string, config: AgyToolsConfig): AgyCallAnswer {
  const second = respelled(name, row, args);
  if (second !== null) return second;
  for (const [arg, refusal] of Object.entries(row.refuse ?? {})) {
    if (!refuses(args[arg], refusal.when)) continue;
    const instead = refusal.instead !== undefined ? `. ${refusal.instead}` : "";
    return { deny: `${name} with ${arg} is a form the kit's guards have no reading of on agy, so the call is refused${instead}`, source: "table" };
  }
  if (row.needs === undefined || !isText(args[row.needs])) {
    return { deny: `${name} names no ${row.needs ?? "argument"}, so the kit's guards cannot read it`, source: "shape" };
  }
  for (const key of row.strings ?? []) {
    if (typeof args[key] !== "string") return { deny: `${name} holds no ${key} as text, so the kit's guards cannot read it`, source: "shape" };
  }
  const tool = row.tool === "shell" ? AGY_SHELL_TOOLS[config.shell] : row.tool;
  if (tool === undefined) return { deny: `${name} has no Claude Code tool in the table, so the call is refused`, source: "table" };
  const call: AgyEngineCall = { tool, tool_use_id: id };
  for (const [from, to] of Object.entries(row.args ?? {})) {
    if (holds(args, from)) call[to] = args[from];
  }
  if (row.lines !== undefined) {
    const first = args[row.lines[0]];
    const last = args[row.lines[1]];
    if (typeof first === "number") call.offset = first;
    if (typeof last === "number") call.limit = last - (typeof first === "number" ? first : 1) + 1;
  }
  Object.assign(call, row.fixed ?? {});
  if (row.cwd === undefined || !holds(args, row.cwd)) return { call };
  const cwd = args[row.cwd];
  if (!isText(cwd)) return { deny: `${name} names a directory to start in that is not a path, so the call is refused`, source: "shape" };
  return { call, cwd };
}

// The call the plugin reads for an agy hook input, an allow of the module's
// own, or a deny. Never throws: a throw inside becomes a deny.
export function agyCallToEngine(input: unknown, config: AgyToolsConfig): AgyCallAnswer {
  try {
    const toolCall = toolCallOf(input);
    if (toolCall === null) return { deny: "the hook input names no tool, or holds no argument object, so the call is refused", source: "shape" };
    const { name, args, id } = toolCall;
    const row = Object.hasOwn(AGY_TOOLS, name) ? AGY_TOOLS[name] : undefined;
    if (row !== undefined && row.class === "mcp") {
      const second = respelled(name, row, args);
      if (second !== null) return second;
      if (row.server !== undefined && typeof config.server === "string" && config.server !== "" && args[row.server] === config.server) return { allow: true };
      return { deny: `${name} names a server other than the persona's own, and the kit's guards have no reading of another server's tools on agy, so the call is refused`, source: "table" };
    }
    if (row === undefined || row.class === "refused") {
      return { deny: `${quoted(name)} is a tool the kit has no reading of on agy, so the call is refused`, source: "table" };
    }
    if (!isText(id)) return { deny: `${name} carries no call id, so the call is refused`, source: "shape" };
    if (row.class === "mapped") return mappedCall(name, row, args, id, config);
    const passed: Record<string, unknown> = { ...args };
    for (const key of RESERVED_EVENT_KEYS) delete passed[key];
    return { call: { ...passed, tool: `${AGY_CALL_PREFIX}${name}`, tool_use_id: id } };
  } catch {
    return { deny: "the hook input could not be read, so the call is refused", source: "shape" };
  }
}

// JSON with every object's keys in sorted order.
function sortedJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => sortedJson(item === undefined ? null : item)).join(",")}]`;
  if (isRecord(value)) {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${sortedJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

// The string that ties the PreToolUse and PostToolUse inputs of one call:
// agy's call id where the input carries one, and otherwise the tool's name
// with its arguments as JSON with sorted keys. An input that names no tool
// gives "".
export function agyCallKey(input: unknown): string {
  try {
    const toolCall = toolCallOf(input);
    if (toolCall === null) return "";
    if (isText(toolCall.id)) return toolCall.id;
    return `${toolCall.name} ${sortedJson(toolCall.args)}`;
  } catch {
    return "";
  }
}

// The result the plugin reads for the call `_call`, from agy's PostToolUse
// input: agy's `result` text as the result and its text, or `error` as the
// text where `result` is empty, and isError from `error`. agy gives the
// same two fields for every tool (fact 8), so the call does not change the
// shape. `result` is always a key, undefined where agy gives no string
// there; isError is present only where agy gives `error` as a string, and
// text only where one of the two is a non-empty string. An input with
// neither gives a result with no output.
export function agyResultToEngine(input: unknown, _call: AgyEngineCall): AgyEngineResult {
  const post = isRecord(input) ? input : {};
  const result = typeof post.result === "string" ? post.result : undefined;
  const error = typeof post.error === "string" ? post.error : undefined;
  const text = isText(result) ? result : isText(error) ? error : undefined;
  return {
    result,
    ...(error !== undefined ? { isError: error !== "" } : {}),
    ...(text !== undefined ? { text } : {}),
  };
}
