# Running memq

Part of the memory-system skill, read before running a `memq` verb.

## memq Reference

| Command | Does |
|---|---|
| `memq log <key> pass\|fail "<summary>" [--tag t]... [--detail "..."]` | Append one outcome to the journal. Compose the summary to 120 characters and `--detail` to 500, since past a cap the tail is dropped and the success line announces the cut. When a cut is announced, re-log the lost tail as its own entry. |
| `memq find <term> [--tag t] [--memories\|--all] [--archived]` | Hybrid search. The lexical block first, one summary line per substring hit over this project's records, as `<name>  [tags]  <description>`. Then, where an embedding endpoint is configured, the database's semantic block over this project and the shared tiers. `--archived` shows archived records, labeled and demoted. |
| `memq get <name> [--type\|--type=<type>\|--operator] [--no-stamp]` | The body from the first tier holding the name, else exit 1. A name the memory database answers absent for leaves this machine's snapshot. It opens with memq's own `# <name>` heading, and a write verb given a body opening with it holds it once. A read stamp lands in the tier served, and `--no-stamp` writes none. |
| `memq recall [--situation "<text>"]` | The whole store as one bounded digest, no search term. It writes no stamp. Run at effort start, at a seat takeover, and again at a boundary taking the hand walk under Applied Stamps. |
| `memq recent [--since <n>d\|<n>h]` | What the store recorded inside a window (default `1d`), grouped by write surface. Writes nothing, not even a read stamp. Run at close-out. |
| `memq unstamped [--since <n>d\|<n>h]` | The records opened inside a window (default `1d`) and never stamped applied. Writes nothing. Run at every Chapter boundary and once more at close-out. |
| `memq touch <name> --applied [--type\|--type=<type>\|--operator]` | Stamp a record as applied, in the tier a flag names. `--type=<type>` is what stamps a type-tier record from a project that declares no type, and it is withheld under the engine store signals. One tier flag or neither, never both. |
| `memq anchor <name> <path>... [--operator] [--prune-missing]` | Record which files a record is about, at their current bytes, as `<path>@<sha>` entries merged into any existing list. Its lines name the root the paths were hashed against. `--prune-missing` first drops each carried entry whose file is gone, repairing a renamed or deleted file, and lets the call omit paths. |
| `memq triggers <name> [<type>:<pattern>...] [--type\|--type=<type>\|--operator] [--replace [--confirm-shared]]` | Record the triggers a record should be surfaced by, as a list of `<type>:<pattern>` entries. Types are `cmd`, `err`, `skill`, `agent`, `tool` and `glob`, and the pattern is stored verbatim. With no tier flag it writes the project tier, refusing inside a run a name the pending tier holds. Bare `--type` means the type the working project declared with `memq declare-type`, and `--type=<type>` names the tier. Keep the value on the flag word. Only `--replace` removes an entry. |
| `memq add-type <type> <name> "<description>" [--body "..."\|--body-file <path>] [--tag t]... [--trigger <type>:<pattern>]... [--supersedes <name>] [--update [(--body ...) --confirm-shared]] [--replace --confirm-shared]` | Write a type-tier record, the only type-tier authoring path. Use `--body-file` for any body with newlines in it. The success line reports the stored body's length, which is the signal that a body arrived whole. `--update` alone rewrites the description, and with a body flag and `--confirm-shared` it replaces the body. `--replace` with `--confirm-shared` writes the record over an existing name and keeps every list the call does not name. On creation the verb prints its neighbours block on stderr before the write, and the block warns and never gates. |
| `memq add-operator <name> "<description>" [--body "..."\|--body-file <path>] [--tag t]... [--machine <name>] [--trigger <type>:<pattern>]... [--supersedes <name>] [--update [(--body ...) --confirm-shared]] [--replace --confirm-shared]` | The same for the operator tier, with the same refusals, body channels, `--supersedes` pointer, `--update` repair and `--replace`. It is the only operator-tier authoring path. `--machine` scopes the fact to one machine. Like `--tag` and `--supersedes`, it is set at creation or by `--replace`, and `--update` carrying any of them is refused. The neighbours block prints here too, with each hit's `machine:` scope on its line, so discount a `likely overlap` on a record about another machine. |
| `memq put <name> "<description>" (--body "..."\|--body-file <path>) [--tag t]... [--trigger <type>:<pattern>]... [--supersedes <name>] [--author <a>] [--replace]` | Write one project-tier record, carrying the checkout's space; `--replace` overwrites an existing name, restating every scalar but the pin and keeping every list the call does not name. Inside a run it lands in `memory/pending/<run-id>/`. |
| `memq forget <name> --confirm` | Mark a project-tier record's row deleted in the memory database, with the local queue behind it where the host does not answer. Confirmed, it drops the snapshot copy. Without the flag it refuses, having sent nothing. |
| `memq delete-type <type> <name> --confirm-shared` | Mark a type-tier record's row deleted in the memory database. Names the projects declaring the type before it acts. Without the flag it refuses, having sent nothing. |
| `memq delete-operator <name> --confirm-shared` | The same for the operator tier. |
| `memq decay-scan [--pairs <n\|all>] [--candidates <n\|all>]` | Report decay candidates with their evidence dates, `kept` among them, the pinned class, a superseded record whatever its decay clock, and a standing usage-evidence line. On stderr it adds the anchor-drift block, then the neighbour-pairs block of live same-tier records at or above the overlap floor. That block never reads the pending tier and withholds pairs a `supersedes:` pointer joins or `machine:` scopes split, so a missing pair is no evidence of no duplicate. It also withholds a pair recorded with `memq two-facts` while both records stand unchanged, and counts those on the tier's heading. It lists ten candidates per class and tier, oldest first, and ten pairs per tier, counting the rest on stderr. `--candidates <n\|all>` and `--pairs <n\|all>` list that many, or all, on your own ask. Writes no record, index line, journal entry or stamp. |
| `memq decay-prune [--archive <name>]... [--archive-type <name>]... [--archive-operator <name>]... [--confirm-shared]` | The pass's one mutation path over the store's own records, and it archives only what its flags name. A shared-tier archival needs `--confirm-shared`: always for `--archive-operator`, and for `--archive-type` whenever the scan of declaring projects finds more than one or cannot run. Running the Decay Pass owns when to supply it. Refuses a pinned target. |
| `memq declare-type <type>\|--none` | Record the type tier this project opts into, keyed by the working directory's project key, in this machine's `~/.claude/memory-snapshot/project-types.json`. `--none` clears it. Bare `--type`, the type surfaces of `find` and `recall`, and session start's type block read it. |

Read a record with `get` and never write its output back, since memq's status lines follow the record.

## Repair and Delete Verbs

- **Repair** is `add-type <type> <name> "<description>" --body "..."` (or `--body-file <path>`) `--update --confirm-shared`, and the operator twin. It replaces the body whole, and the mandatory description rewrites the one every project reads, so pass the one the record should keep. Repair refuses `--tag`, `--supersedes`, `--trigger` and, on the operator twin, `--machine`, so such a change is a `--replace` or a delete and a fresh write. Triggers are the exception, which the triggers verb corrects in place.
- **Delete** is `delete-type <type> <name> --confirm-shared`, and the operator twin. It marks the record's database row deleted, which no read serves. The deleting machine's snapshot drops the row and body copy at once, and another machine's shows it until its next refresh or a get there the memory database answers absent for. With the host down, the deletion queues like any other write. A name the host holds no undeleted record of is refused, and an archived record is deleted like a live one.

## `supersedes:` Field

`--supersedes <name>` on `put`, `add-type` and `add-operator` writes the field.

The `supersedes:` field's grammar:

- One name, matching the record-name charset, naming a live record of the same tier.
- Same tier only.

## `triggers:` Field

Six types, each saying how its pattern is read: `cmd:<pattern>` against a Bash command and the text a Write, Edit or MultiEdit puts in a `.sh`, `.bash`, `.zsh`, `.ps1`, `.cmd` or `.bat` script, a closed list, `err:<pattern>` against a failed call's output, `skill:<name>` for a skill invocation, `agent:<type>` for an agent dispatch, `tool:<name>` for a tool name, and `glob:<path-glob>` for a path.

**A `cmd:` pattern names the shape of the command, never the invocation that carried a credential.** A credential that reached a trigger line is rotated, per the deletion rule under Shared-Tier Repair and Removal.
