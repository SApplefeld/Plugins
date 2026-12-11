The files named `kit-doctrine-<nn>.md` are the doctrine, `kit-style.md` the style and `kit-notices.md` this machine's state at the session's start, and a session holds some of them only as a path and a description. Where the description names a moment to read the file, read it whole at that moment. Read any other of them held that way whole before any other work.

This session runs on `agy`. Its rule files are the kit's doctrine and style, rendered from the installed kit. Where the doctrine names `CLAUDE.md`, it means these rule files.

A skill loads by its folder name, such as `memory-system`.

A tool the doctrine names is called on `agy` as this table gives.

| The doctrine's tool | The `agy` tool |
| --- | --- |
| `Read` | `read_file` |
| `Write` | `write_file` |
| `Edit` | `edit_file` |
| `Bash`, `PowerShell` | `run_command`, which runs PowerShell |
| `Agent` | `invoke_subagent` |
| `Workflow` | none, `run_workflow` is refused |

The kit's memory CLI is `memq`, run from the working directory.

One line of `.kit-claude-root` in this session's home names the kit's `.claude` folder, holding the coordinator directory. The folder is outside the working directory, reached only by the shell. Under `CLAUDE_PLUGIN_ROOT`, the kit's root, `hooks/kit-registry-stamp.js enter` writes the registry entry.

The kit's charters are the files under `.agents/agents/`, one to a charter. A helper is started with one by `invoke_subagent`, its `TypeName` set to the charter's `name`.

No guard acts on a helper's calls by the helper's kind on `agy`, since `readonly-agent`, `docs-write`, `shared-state` and `dispatch-docs` do not act there. So a reviewer is held by its charter alone, and the session starts a reviewer only with read-only work.

A rule that names a guard holds on `agy` only where that guard is not among these: the four above; `inplace-rewrite`, which reads no PowerShell line; `pr-docs`, `draft-body` and `merged-pr-push`, which have no refusal shown on `agy`; and the secret redactor on `agy`'s own tools. Where a rule names one of them, the session keeps the rule by its own conduct.
