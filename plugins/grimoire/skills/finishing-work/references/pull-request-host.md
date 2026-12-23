# Pull Request Host

Part of the finishing-work skill: the command for each pull request act on GitHub and on Azure DevOps, and what a session does where the act, the tool or the login is missing. Every skill line that names a pull request act states its rule and points here for the command.

## Remote Address Names the Host

The repository's remote address names its host. Read it with `git remote get-url origin` in the repository's checkout. The kit's `landing-protection.js` script reads an address the same way, in its `parseAddress`.

- **GitHub.** `https://github.com/<owner>/<repo>` or `git@github.com:<owner>/<repo>`, either one with or without a closing `.git`.
- **Azure DevOps.** `https://dev.azure.com/<organization>/<project>/_git/<repository>`, where a `<user>@` may stand before the host. Also `https://<organization>.visualstudio.com/<project>/_git/<repository>`, with or without `DefaultCollection/` before `<project>`, `git@ssh.dev.azure.com:v3/<organization>/<project>/<repository>` and `<user>@vs-ssh.visualstudio.com:v3/<organization>/<project>/<repository>`.
- **Any other address.** It is neither host. No command below runs, and each act reads as a failed read.

The host name is read with case aside. One machine can hold repositories on both hosts, so read the address in each repository.

## Links Name One Pull Request

A link names one pull request, in one of two forms:

- GitHub: `https://github.com/<owner>/<repo>/pull/<n>`.
- Azure DevOps: `https://dev.azure.com/<organization>/<project>/_git/<repository>/pullrequest/<number>`.

A `Pull request:` field or a `Needs pull request:` line takes either form. The link names the repository it sits in. A GitHub link's owner and name match the remote's, case aside. An Azure DevOps link's organization, project and repository match the remote address's.

## Operands Reach the Tool Intact

- **Branch names.** Every branch-name operand is written and reported as finishing-work's step 7 states, in its paragraph opening "Before every push to a branch with a pull request".
- **Azure DevOps names a pull request by its id.** Read `<id>` from the branch first, with the id read in the table. An empty `<id>` is a failed read, save where the id read says the branch has none.
- **Azure DevOps prints a branch as `refs/heads/<name>`.** Drop the `refs/heads/` before the name is used.
- **The organization comes from the remote.** Run each `az` command in the repository's checkout, where `az` reads the organization and project from the Azure DevOps remote. An `az` error that it cannot find them is a failed read.
- **The quotes are the calling shell's.** Git Bash removes each cell's single quotes before the tool sees the word. On Windows `az` then runs through cmd.exe, which reads no single quote, so an Azure DevOps branch outside `^[A-Za-z0-9][A-Za-z0-9._/-]*$` is carried by no `az` command and is reported. cmd.exe ends an argument at its first line break, so a body always goes through a file.
- **A body never rides the command line.** `gh` takes it by `--body-file <path>`, and `az` by `--description '@<path>'`, the Azure CLI's own file form.

## Each Act's Command per Host

A failed read takes the outcome the step that ran it gives a failed read. The last column says what the session does where the host lacks the act, or the machine lacks `gh`, `az` or a login reaching the repository.

| Act | GitHub | Azure DevOps | No such act, tool or login |
|---|---|---|---|
| Read the repository's name | `gh repo view --json nameWithOwner -q .nameWithOwner` prints `<owner>/<repo>` | No command: the remote address carries the organization, project and repository | A failed read on GitHub |
| Read the default branch | `gh repo view --json defaultBranchRef` | `git ls-remote --symref origin HEAD` prints `ref: refs/heads/<name>`, and serves either host | Use the `git` form, which needs no host tool |
| Read a pull request's id | None needed: `gh` takes the branch | `az repos pr list --source-branch '<branch>' --status all --query "[].[pullRequestId,status]" -o tsv` prints a line for each pull request of any state. `<id>` is the one active line's, or, with none active, the one line's. No line says the branch has none | A failed read. Two active lines, or two lines with none active, are a failed read too |
| Read its state | `gh pr view '<branch>' --json state -q .state` prints OPEN, MERGED or CLOSED. `no pull requests found` says the branch has none | `az repos pr show --id <id> --query status -o tsv` prints a status, read as a state: active as OPEN, completed as MERGED, abandoned as CLOSED | A failed read |
| Read one its link names: state, draft mark, head branch and head commit | `gh pr view <number> --json state,isDraft,headRefName,headRefOid`, in the checkout of the repository the link names | `az repos pr show --id <number> --query "[status,isDraft,sourceRefName,lastMergeSourceCommit.commitId]" -o tsv` prints the four values a line each, the draft mark as the draft read prints it | A failed read |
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
| Read whether a landing push is refused | `gh api 'repos/<owner>/<repo>/rules/branches/<base>' --jq 'map(select(.type=="pull_request" and .parameters.required_approving_review_count>0).ruleset_id)[]'` prints the number of each ruleset requiring an approval. For each, `gh api 'repos/<owner>/<repo>/rulesets/<id>' --jq .current_user_can_bypass` prints `never` where this account cannot pass it | No such read | The push stays the test, after a failed read too |
