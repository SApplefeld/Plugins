# Pull Request Host

Part of the finishing-work skill: the command for each pull request act on GitHub and on Azure DevOps, and what a session does where the act, the tool or the login is missing.

## Remote Address Names the Host

Read the host from the repository's remote address, with `git remote get-url origin` in the repository's checkout.

- **GitHub.** `https://github.com/<owner>/<repo>` or `git@github.com:<owner>/<repo>`, with or without a closing `.git`.
- **Azure DevOps.** `https://dev.azure.com/<organization>/<project>/_git/<repository>`, where a `<user>@` may stand before the host. Also `https://<organization>.visualstudio.com/<project>/_git/<repository>`, with or without `DefaultCollection/` before `<project>`, `git@ssh.dev.azure.com:v3/<organization>/<project>/<repository>` and `<user>@vs-ssh.visualstudio.com:v3/<organization>/<project>/<repository>`.
- **Any other address.** Neither host. Run no command below, and take each act as a failed read.

Read the host name with case aside, and read the address in each repository.

## Links Name One Pull Request

A link takes one of two forms:

- GitHub: `https://github.com/<owner>/<repo>/pull/<n>`.
- Azure DevOps: `https://dev.azure.com/<organization>/<project>/_git/<repository>/pullrequest/<number>`.

A `Pull request:` field takes a link alone, in either form. Each entry on a `Needs pull request:` line is a link in either form or a bare pull request number. Either number is digits alone. Write the number where the plan's `Disclosure:` list bars a web address or a login name, and either one elsewhere. An Azure DevOps link's organization, project and repository match the remote address's. On GitHub, take `<owner>/<name>` from the remote address, without a closing `.git`. Read a bare number with `-R github.com/<owner>/<name>`. Hand a link to the read whole, and only where its owner and name hold letters, digits, `.`, `_` and `-` alone. The address a link's read prints must be the GitHub form above with exactly the owner and name `gh repo view github.com/<owner>/<name> --json nameWithOwner` prints, case aside, before any other value of the read is used. Take that name once for the walk. On Azure DevOps, for either form, `az repos pr show --id <number> --query "[repository.project.name,repository.name]" -o tsv` must print the project and the repository the remote address names, a line each, compared case aside with the address percent-decoded. Any other print of either is a failed read.

## Operands Reach the Tool Intact

- **Branch names.** Every branch-name operand is written and reported as finishing-work's step 7 states, in its paragraph opening "Before every push to a branch with a pull request".
- **Azure DevOps names a pull request by its id.** Read `<id>` from the branch first, with the id read in the table. An empty `<id>` is a failed read, save where the id read says the branch has none.
- **Azure DevOps prints a branch as `refs/heads/<name>`.** Drop the `refs/heads/` before the name is used.
- **The organization comes from the remote.** Run each `az` command in the repository's checkout. An `az` error that it cannot find the organization or project is a failed read.
- **The quotes are the calling shell's.** On Windows `az` runs through cmd.exe, which reads no single quote and ends an argument at a line break. Carry an Azure DevOps branch outside `^[A-Za-z0-9][A-Za-z0-9._/-]*$` in no `az` command, and report it.
- **A body never rides the command line.** `gh` takes it by `--body-file <path>`, and `az` by `--description '@<path>'`.

## Each Act's Command per Host

A failed read takes the outcome its step gives one. The last column says what the session does where the host lacks the act, or the machine lacks `gh`, `az` or a login reaching the repository.

| Act | GitHub | Azure DevOps | No such act, tool or login |
|---|---|---|---|
| Read the repository's name | `gh repo view --json nameWithOwner -q .nameWithOwner` prints `<owner>/<repo>` | No command: the remote address carries the organization, project and repository | A failed read on GitHub |
| Read the default branch | `gh repo view --json defaultBranchRef` | `git ls-remote --symref origin HEAD` prints `ref: refs/heads/<name>`, and serves either host | Use the `git` form, which needs no host tool |
| Read a pull request's id | None needed: `gh` takes the branch | `az repos pr list --source-branch '<branch>' --status all --query "[].[pullRequestId,status]" -o tsv` prints a line for each pull request of any state. `<id>` is the one active line's, or, with none active, the one line's. No line says the branch has none | A failed read. Two active lines, or two lines with none active, are a failed read too |
| Read its state | `gh pr view '<branch>' --json state -q .state` prints OPEN, MERGED or CLOSED. `no pull requests found` says the branch has none | `az repos pr show --id <id> --query status -o tsv` prints a status, read as a state: active as OPEN, completed as MERGED, abandoned as CLOSED | A failed read |
| Read one its link names: state, draft mark, head branch and head commit | `gh pr view <number> -R github.com/<owner>/<name> --json state,isDraft,headRefName,headRefOid,baseRefName,url` for a bare number, and `gh pr view '<link>' --json` with the same fields for a link, prints those with the base and the address | `az repos pr show --id <number> --query "[status,isDraft,sourceRefName,lastMergeSourceCommit.commitId,targetRefName]" -o tsv` prints the five values a line each, the base last, the draft mark as the draft read prints it. `<number>` is the one the link ends in, or the bare number | A failed read |
| Read its base, head, head commit, maker and draft mark | `gh pr view '<branch>' --json baseRefName,headRefName,headRefOid,author,isDraft`, the maker at `author.login`. `"isDraft":true` is a draft and `"isDraft":false` is not | `az repos pr show --id <id> --query "[targetRefName,sourceRefName,lastMergeSourceCommit.commitId,createdBy.uniqueName,isDraft]" -o tsv` prints the five values a line each. The last line `true` is a draft and `false` is not, and any other print is a failed read | A failed read |
| Read whether it can merge and whether auto-merge is armed | `gh pr view '<branch>' --json mergeable,autoMergeRequest,reviewDecision`. `mergeable` reads MERGEABLE, CONFLICTING or UNKNOWN, `"autoMergeRequest":null` says no arm stands, and `REVIEW_REQUIRED` says the host still owes a review | No such read | On Azure DevOps the coordinator arms none, naming each in its report, so a stacked child's take-in reads no arm standing. The start walk disarms unread, stopping on a failed disarm. Elsewhere a failed read |
| Read its checks | `gh pr checks '<branch>'` | `az repos pr policy list --id <id>` lists the policies on it. `base-is-ready`, a GitHub workflow check, is never found here, so the read sends nothing | A failed read |
| List the pull requests on a branch | Open ones: `gh pr list --head '<branch>' --state open --limit 2 --json number,headRefName,baseRefName,isDraft,author,body`, where `[]` is none. Onto one base: add `--base '<base>'`. Every state: `gh pr list --head '<branch>' --state all --json number,state,mergedAt,baseRefName` | Open ones: `az repos pr list --source-branch '<branch>' --status active --top 2 --query "[].[pullRequestId,targetRefName,isDraft,createdBy.uniqueName]" -o tsv`, a line each, `isDraft` reading `True` or `False`, and no line is none. Onto one base: add `--target-branch '<base>'`. Every state: `az repos pr list --source-branch '<branch>' --status all --query "[].[pullRequestId,status,closedDate,targetRefName]" -o tsv`, where `closedDate` stands for GitHub's `mergedAt` on a completed one | A failed read |
| List the pull requests whose base is a branch | `gh pr list --base '<branch>' --state open --json number,headRefName` | `az repos pr list --target-branch '<branch>' --status active --query "[].[pullRequestId,sourceRefName]" -o tsv` | A failed read |
| List every open pull request with its maker and review decision | `gh pr list --state open --limit 1000 --json number,headRefName,baseRefName,isDraft,createdAt,author,reviewDecision` | No such list | A failed read, so the restack stops and the pull request goes ready on its current base, named to the operator |
| Open one | `gh pr create --base '<integration>' --body-file <path>` | `az repos pr create --target-branch '<integration>'`, then write the body by the body write below | Surface the "create a pull request" address the host prints on the push |
| Change its base | `gh pr edit '<branch>' --base '<target>'` | `az repos pr update` has no base option. Run `az rest --method patch --resource 499b84ac-1321-427f-aa17-267ca6975798 --url "<repository url>/pullrequests/<id>?api-version=7.1" --headers Content-Type=application/json --body '@<path>'`. `<repository url>` is what `az repos pr show --id <id> --query repository.url -o tsv` prints, and `<path>` is a file under the plan's `.kit/scratch/` folder holding `{"targetRefName": "refs/heads/<target>"}` | A failed write. Read the base again after either write |
| Change its title | `gh pr edit '<branch>' --title <title>` | `az repos pr update --id <id> --title <title>` | A failed write |
| Change its body and read it back | `gh pr edit '<branch>' --body-file <path>`, then `gh pr view '<branch>' --json body -q .body` | `az repos pr update --id <id> --description '@<path>'`, then `az repos pr show --id <id> --query description -o tsv` | A failed write or read |
| Take it out of draft | `gh pr ready '<branch>'` | `az repos pr update --id <id> --draft false` | A failed write. The pull request stays a draft, named in the close-out |
| Arm auto-merge | `gh api graphql -f query='mutation($id: ID!) { enablePullRequestAutoMerge(input: {pullRequestId: $id, mergeMethod: MERGE}) { clientMutationId } }' -f id="$(gh pr view '<branch>' --json id -q .id)"`, the `$(...)` being the calling shell's. Never `gh pr merge --auto`, which merges at once where the pull request can already merge | `az repos pr update --id <id> --auto-complete true --squash false` | The pull request stays ready and unarmed, named in the close-out |
| Disarm auto-merge | `gh pr merge '<branch>' --disable-auto` | `az repos pr update --id <id> --auto-complete false` | A failed write |
| Comment on it | `gh pr comment '<branch>' --body-file <path>` | `az repos pr` has no comment command, so the comment's text opens the description instead, written by the body write above | A failed write leaves the pull request as it stands, named in the close-out |
| Close it | `gh pr close '<branch>'`, never with a branch-deleting flag | `az repos pr update --id <id> --status abandoned` | A failed write, named in the close-out |
| Read a branch's push rules | `gh ruleset check '<branch>'` | No such read | On Azure DevOps the rules read as unreadable, as step 7's state read takes rules it cannot read |
| Read whether a landing push is refused | `gh api 'repos/<owner>/<repo>/rules/branches/<base>' --jq 'map("\(select(.type=="pull_request").ruleset_id) \(.parameters.required_approving_review_count)")[]'` prints each pull request rule's `<id>` and approval count. For each, `gh api 'repos/<owner>/<repo>/rulesets/<id>' --jq .current_user_can_bypass` prints `never` where this account cannot pass it | No such read | The push stays the test, after a failed read too |
