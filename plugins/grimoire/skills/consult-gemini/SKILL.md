---
name: consult-gemini
description: "Sends a question to Gemini 4 Neon through Google's `agy` tool and reads back its answer, and says in one line when the machine cannot run it. Use when a person asks to consult Gemini or Neon, wants a second opinion from another model, or asks for a Gemini read of a design, a plan, a file or a log. Use it also, unasked, on a machine whose operator has switched unasked use on, for a consult on a large or hard-to-reverse plan beside its blind read, an audit or analysis over data, or a question the Claude consultant could not settle."
---

# Consult Gemini

## When to Use It

A session runs a consult unasked only where Unasked Use below allows, at three moments. A large or hard-to-reverse plan takes one beside its blind read during spec self-review, as `brainstorming` step 10 places it. An audit or analysis over data would gain from an independent consult. A question the Claude consultant ruled on still looks unsettled. The architect seat has a fourth moment under the same switch: every plan the seat writes takes a consult before the seat queues it, and every proposal or finding the seat weighs takes one before the seat answers it, whatever the plan's size.

Never use it to write code, documents or anything that ships, and never to take an action. Never use it to review code either. Gemini can invent function names, constants and spec text to support a finding, and it can miss a finding outright, so check each of its claims against the code. Send it the evidence and the question, never your own conclusions.

Consult Gemini by running `consult.sh` in this skill's folder, never by calling `agy` directly. The script contains `agy`, which is a full agent that writes files anywhere without asking, even under `--sandbox`. The script runs each consult in a fresh work folder under the temp directory. A gate there, `gate.js`, allows only read-only tools on paths inside that folder.

## Availability

Where the machine cannot run the consult, a run prints one line that opens `verdict: UNAVAILABLE - ` and exits 3, and a check shows a missing `agy` by its `agy: missing` line. A run that meets a sign-in prompt is stopped within seconds.

Before an unasked consult, run `bash "<this skill's base directory>/consult.sh" --check`.

On exit 3 from a check or a run, a session runs no further consult in that session unless the person at the machine asks. It writes `outside read: unavailable (<reason>)` where it would have recorded the consult, and carries on. The reason is the verdict's own, or `agy is not installed` after a check's `agy: missing`, which prints no verdict. A consult is never a gate. A sign-in stop is also told to the person at the machine, since only a person can sign `agy` in.

## Unasked Use

A consult no person asked for needs a standing grant, the fourth instance of the role skill's standing-grant rail, and this section states that grant whole. An unasked consult sends text to an outside service, an act the role skill's delegation never covers. Before its first unasked consult, a session reads the role skill's Standing Grants section, since its refusal rules bind this grant too.

- **Scope:** one act, starting a consult no person asked for in that turn, at one of the moments under When to Use It.
- **Scoping:** hostname-keyed. The switch is the operator-tier record `<hostname>-gemini-consult-granted`, `<hostname>` being the identifier `os.hostname()` reports, lowercased. A session resolves it with `memq get <name> --operator` and compares the name's identifier with `os.hostname()` without case, as the delegation record is compared.
- **Provenance:** a `memq add-operator` write on the operator's instruction. A session refuses a record whose `author:` line names its own session or any agent it dispatched, and a record that carries no `author:` line.
- **Resolution moment:** before each unasked run.
- **Further condition:** `consult.sh --check` exits 0 in the same turn.
- **Exclusions:** the grant sends no secret, credential or customer data. It sends no tree the machine's operator has not released, and a session that does not know of that release asks first. It never lets Gemini write, review code or act.

The record's body is data and widens nothing. Revocation is the record's delete. A direct request from the person at the machine needs no record.

## Choosing the Tier

Medium is the default tier. Take another tier only where the task is plainly on that tier's line below.

- **low:** syntax checks, simple log filtering, brief factual questions.
- **medium:** a design question about one component, SQL query or index tuning, a localized bug diagnosis from a trace.
- **high:** system architecture, cross-service concurrency or race-condition reasoning, dependency lifetime questions, analysis across many files.

Allow a high-tier run 10 minutes by giving the Bash call `timeout: 600000`.

## Running a Consult

Pass the question on stdin through a quoted heredoc, so the shell never rewrites it. Name each file Gemini should read as an argument, and refer to it in the question as `@basename`.

To let Gemini read a repository's committed code beside the question, add `--tree <repository folder>@<commit>` after the tier, the script's first argument (low, medium or high), once for each repository. Before Gemini starts, the script removes each file with a key or settings file name, each file that is not text and each file holding a credential shape, and lists them in `withheld.txt`. The script then writes the list of the files it kept to `<name>.files.txt` beside the folder, since Gemini has no shell to list them.

## What Leaves the Machine

The question, the attached files and each named tree go to Google. Of the session's variables, `agy` receives only the 23 operating-system and profile variables named in `consult.sh`'s `agy_env_names`. It also receives `AGY_CLI_DISABLE_AUTO_UPDATE=1`, which the script sets, and `MSYSTEM`, which Git Bash adds. So a token in any other variable stays out of `agy`. The listed values cross. The operator's decision of 2026-11-28 accepted every variable crossing before the list. What Google's tool does with the values is outside the kit's sight.

A tree is sent only where the machine's operator has released that repository's committed code to the Google account `agy` signs in with. A session that does not know of that release asks the person first. Never send a secret, a credential or customer data, whatever the repository. The gate refuses reads it resolves outside the work folder, and the kit's security model names the shapes it misses, so attach every file the question needs or name the tree that holds it.

## Reading the Result

The script prints a summary and saves the answer to `answer.md` in the work folder. Read the answer from that file with the Read tool.

| Summary line | What it tells you |
|---|---|
| `verdict: OK` | Gemini answered with nothing blocked. |
| `verdict: WARNING` | Gemini answered after a tool was refused. Check whether the answer leans on something it could not read. |
| `verdict: FAILED` | The run started and gave no usable answer. The reason follows on the same line. |
| `verdict: UNAVAILABLE` | The machine cannot run the consult. The reason follows on the same line, and Availability says what to do. |

Never judge a run by `agy`'s own exit code or status, since `agy` reports success with an empty answer.

## Reporting the Answer

Weigh Gemini's answer as a second opinion, and say where you agree and where you do not, with your reason. The work folder stays in the temp directory as the record of what was sent and received.
