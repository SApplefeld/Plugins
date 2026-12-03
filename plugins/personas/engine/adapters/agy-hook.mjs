#!/usr/bin/env node
// agy-hook.mjs: the command agy runs for each hook the agy adapter
// registers, which hands the hook to the stand-in over its hook pipe.
//
//   node agy-hook.mjs <PreToolUse|PostToolUse|PreInvocation> --connect <pipe> --bound-ms <n>
//
// It reads the hook's input to its end, reads the pipe token from
// PERSONAS_PIPE_TOKEN in its environment, connects to the pipe, and writes
// two lines: the token, then {"event": <event>, "input": <the input>}. It
// reads one line back. The token is never an argument and is never printed.
// It loads node's own modules alone, so its start costs no TypeScript load.
//
// The pipe closes a second line past LINE_MAX_BYTES as UTF-8. Where the line
// would pass it, a PostToolUse has its input's `result` and `error` cut, and
// a PreInvocation has each text field at the top of its input cut, in both
// cases largest first, each to the longest start that fits, so the line fits and each
// field stays a string. A PreToolUse is never cut: past the bound the pipe
// closes it and the client prints a deny.
//
// What it prints, always on stdout:
//   PreToolUse     {"decision":"allow"} where the answer is an allow, and
//                  {"decision":"deny","reason":<text>} where it is a deny.
//                  Every other path prints a deny: an argument missing or
//                  malformed, the token unset, an input that is no JSON, a
//                  pipe that cannot be reached or closes with no answer, no
//                  answer within --bound-ms plus GRACE_MS, an answer that is
//                  no JSON or carries no decision, and any throw, which the
//                  outermost handler catches.
//   PostToolUse    {} on every path, since the call has already run.
//   PreInvocation  nothing on every path. It waits for the pipe's one-line
//                  acknowledgement before it exits, so the stand-in has
//                  counted the event before agy goes on.
// It exits 0 once its line is written, and 1 where stdout fails, since agy
// lets a call run on exit 0 with no output and stops it on exit 1.
// A reply holds only the fields agy was measured to accept: `decision` and
// `reason` on PreToolUse, none on PostToolUse.

import net from "node:net";

const EVENTS = ["PreToolUse", "PostToolUse", "PreInvocation"];
// The time past --bound-ms the client waits for an answer, from its own
// start. The registration's bound is 20,000 ms, so the client gives up at
// 21,000 ms from its start, under the 31,000 ms agy was measured to wait on
// a hook with no timeout field, which leaves 10,000 ms for cmd.exe and node
// to start and for the line to be printed.
const GRACE_MS = 1_000;
// The most bytes of the second line the pipe reads: stream.ts's
// LAUNCHER_LINE_MAX_CHARS, which agy-hooks.ts counts in bytes.
const LINE_MAX_BYTES = 4 * 1024 * 1024;

const event = process.argv[2];
let done = false;

process.stdout.on("error", () => process.exit(1));

// Prints `line`, where there is one, and exits, once.
function finish(line) {
  if (done) return;
  done = true;
  if (line === null) process.exit(0);
  process.stdout.write(`${line}\n`, (err) => process.exit(err ? 1 : 0));
}

// The line printed where the client could not get an answer: a deny for
// PreToolUse or an event it does not know, an empty allow for PostToolUse,
// and nothing for PreInvocation.
function failed(why) {
  if (event === "PostToolUse") return "{}";
  if (event === "PreInvocation") return null;
  return JSON.stringify({ decision: "deny", reason: `the kit's hook client ${why}, so the call is refused` });
}

process.on("uncaughtException", () => finish(failed("failed")));

function answerOf(text) {
  if (event === "PostToolUse") return "{}";
  if (event === "PreInvocation") return null;
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return failed("got an answer that is no JSON");
  }
  if (parsed !== null && typeof parsed === "object" && parsed.decision === "allow") return JSON.stringify({ decision: "allow" });
  if (parsed !== null && typeof parsed === "object" && parsed.decision === "deny") {
    return JSON.stringify({ decision: "deny", reason: typeof parsed.reason === "string" ? parsed.reason : "the kit's guards refused the call" });
  }
  return failed("got an answer with no decision");
}

const bytesOf = (value) => Buffer.byteLength(JSON.stringify(value), "utf8");

// The longest start of `text` whose JSON takes at most `max` bytes, never
// ending inside a surrogate pair. A text's JSON is never shorter than the
// text, so the search starts at `max` characters at most.
function cut(text, max) {
  let low = 0;
  let high = Math.min(text.length, max);
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (bytesOf(text.slice(0, mid)) <= max) low = mid;
    else high = mid - 1;
  }
  const code = text.charCodeAt(low - 1);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? low - 1 : low);
}

// The second line for `input`, cut as the header says where it would pass
// LINE_MAX_BYTES.
function lineOf(input) {
  let line = JSON.stringify({ event, input });
  let over = Buffer.byteLength(line, "utf8") - LINE_MAX_BYTES;
  if (over <= 0 || event === "PreToolUse" || input === null || typeof input !== "object" || Array.isArray(input)) return line;
  const fields = (event === "PostToolUse" ? ["result", "error"] : Object.keys(input))
    .filter((key) => typeof input[key] === "string")
    .sort((a, b) => input[b].length - input[a].length);
  const fitted = { ...input };
  for (const key of fields) {
    fitted[key] = cut(fitted[key], Math.max(2, bytesOf(fitted[key]) - over));
    line = JSON.stringify({ event, input: fitted });
    over = Buffer.byteLength(line, "utf8") - LINE_MAX_BYTES;
    if (over <= 0) break;
  }
  return line;
}

try {
  const args = process.argv.slice(3);
  const valueOf = (flag) => {
    const at = args.indexOf(flag);
    return at >= 0 && at + 1 < args.length ? args[at + 1] : undefined;
  };
  const pipe = valueOf("--connect");
  const boundText = valueOf("--bound-ms");
  const bound = boundText !== undefined && /^\d{1,7}$/.test(boundText) ? Number(boundText) : NaN;
  if (!EVENTS.includes(event) || pipe === undefined || pipe === "" || !(bound > 0)) {
    finish(failed("was started with an argument missing or malformed"));
  } else {
    setTimeout(() => finish(failed(`got no answer within ${bound + GRACE_MS} ms`)), bound + GRACE_MS);
    const token = process.env.PERSONAS_PIPE_TOKEN;
    if (token === undefined || token === "") finish(failed("found no pipe token in its environment"));
    else {
      const chunks = [];
      process.stdin.on("data", (chunk) => chunks.push(chunk));
      process.stdin.on("error", () => finish(failed("could not read its input")));
      process.stdin.on("end", () => {
        let input;
        try {
          input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          finish(failed("got an input that is no JSON"));
          return;
        }
        const line = lineOf(input);
        // The answer's bytes, decoded once its newline has arrived, so a
        // character split across two chunks is read whole.
        const answer = [];
        const socket = net.connect(pipe);
        socket.on("connect", () => socket.write(`${token}\n${line}\n`));
        socket.on("data", (chunk) => {
          answer.push(chunk);
          if (!chunk.includes(0x0a)) return;
          const bytes = Buffer.concat(answer);
          socket.destroy();
          finish(answerOf(bytes.subarray(0, bytes.indexOf(0x0a)).toString("utf8")));
        });
        socket.on("error", () => finish(failed("could not reach the stand-in's hook pipe")));
        socket.on("close", () => finish(failed("saw the hook pipe close with no answer")));
      });
    }
  }
} catch {
  finish(failed("failed"));
}
