// Claude Code's own commands, as a thread message can open with one. A channel message reaches the
// session as words in its conversation, so a listed command sent from a thread never runs. The
// router tells the operator so once the session or the response gate's buffer has the message.

/**
 * The commands a thread message is answered for, spelled as Claude Code spells them. Source:
 * https://code.claude.com/docs/en/commands, read 2026-12-23 beside Claude Code 2.1.354.
 *
 * The list is closed, and a name it lacks gets no notice. It holds the commands that change or read
 * the session itself, which an operator away from the console would want. A bundled skill stays off
 * it, since the session can load a skill it is asked for in words and the notice would be false.
 */
const CONSOLE_COMMANDS: ReadonlySet<string> = new Set([
  "compact",
  "autocompact",
  "clear",
  "new",
  "reset",
  "resume",
  "continue",
  "rewind",
  "checkpoint",
  "undo",
  "branch",
  "exit",
  "quit",
  "restart",
  "update",
  "model",
  "effort",
  "fast",
  "context",
  "usage",
  "cost",
  "stats",
  "status",
  "config",
  "settings",
  "permissions",
  "allowed-tools",
  "mcp",
  "plugin",
  "reload-plugins",
  "rename",
  "goal",
  "login",
  "logout",
]);

/**
 * The listed command `text` opens with, in the list's own spelling, or null. The slash is the
 * text's first character, the name follows it directly in any letter case, and white space or the
 * end of the text follows the name, so a file path and a longer name are neither.
 */
export function consoleCommand(text: string): string | null {
  const name = /^\/([a-z-]+)(?!\S)/i.exec(text)?.[1]?.toLowerCase();
  return name !== undefined && CONSOLE_COMMANDS.has(name) ? name : null;
}
