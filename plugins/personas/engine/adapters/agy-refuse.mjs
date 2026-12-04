#!/usr/bin/env node
// agy-refuse.mjs: the one program the agy adapter's answerer registers as
// hooks, which refuses every tool the answerer's agy asks to run and proves
// that agy loaded the registration.
//
//   node refuse.mjs           the gate, for PreToolUse
//   node refuse.mjs proof     the proof, for PreInvocation
//
// The adapter copies this file into the answerer's folder as refuse.mjs and
// registers it there twice (agy-complete.ts): as a PreToolUse command
// matching every tool, and as a PreInvocation command with the argument
// `proof`. Either way it reads its input to the end and drops it, and where
// the input has not ended after DRAIN_MS it goes on anyway, so an input held
// open never holds the call.
//
// The gate prints {"decision":"deny","reason":"the answerer runs no tool"}
// on stdout and exits 0, whatever that input held. That is the shape of the
// gate measured under Answerer Facts on Windows
// (docs/engine-portability.md), which read its input whole before it wrote.
// agy stops a call on such a deny. Where the deny cannot be written, it
// exits 1, never 0, since agy runs a call whose hook exits 0 and prints
// nothing.
//
// The proof writes the value of PROOF_VALUE_NAME in its environment, which
// it inherits from agy and the adapter set for this call alone, as the whole
// content of PROOF_FILE beside this program. It prints nothing and exits 0,
// since a PreInvocation reply of nothing lets the turn run. Where the name is
// unset or empty it writes nothing and exits 1, and where the file cannot be
// written it exits 1. The adapter reads whether the file holds its call's
// value, not this exit code.
//
// It loads no module but node's own fs, so nothing it reads can change what
// it prints or where it writes.

import { writeFileSync } from "node:fs";

const DRAIN_MS = 2_000;
// The proof's file and the name of its value, which agy-complete.ts's
// PROOF_FILE and PROOF_VALUE_NAME also hold.
const PROOF_FILE = "invocation.proof";
const PROOF_VALUE_NAME = "AGY_ANSWERER_PROOF";
const proving = process.argv[2] === "proof";
let finished = false;
process.stdout.on("error", () => process.exit(1));
const finish = () => {
  if (finished) return;
  finished = true;
  if (proving) {
    const value = process.env[PROOF_VALUE_NAME];
    if (value === undefined || value === "") process.exit(1);
    let code = 0;
    try {
      writeFileSync(new URL(`./${PROOF_FILE}`, import.meta.url), value);
    } catch {
      code = 1;
    }
    process.exit(code);
  }
  process.stdout.write(`${JSON.stringify({ decision: "deny", reason: "the answerer runs no tool" })}\n`, (err) => process.exit(err ? 1 : 0));
};
process.stdin.on("data", () => {});
process.stdin.on("end", finish);
process.stdin.on("error", finish);
setTimeout(finish, DRAIN_MS);
