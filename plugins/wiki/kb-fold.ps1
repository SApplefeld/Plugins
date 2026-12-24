#Requires -Version 7.0
<#
.SYNOPSIS
Folds the summary pages an older wiki holds for each revision of a fed document
into one page a document, in one commit that git revert undoes.

.DESCRIPTION
A wiki fed from a repository holds one file under sources/ for each revision of
a document. Under an older schema each of those files has its own summary page.
This script leaves one page a fed document, named and laid out as the schema
file given by -Schema states, and puts that file in place of the wiki's
CLAUDE.md. A person or a session runs it by hand.

A summary page is a file directly under wiki/ whose name ends in -summary.md. It
belongs to the source its first link into sources/ names, where that link stands
in its first ten lines. Two sources are revisions of one document where their
names, <source>--<path>--<7 hexadecimal digits>.<ext>, are equal once the seven
digits are left out. A page with no such link, one whose source is not named in
that form and one whose source is not on disk are left as they are and named in
the output.

A document's current revision is the one whose first line carries the latest
commit date. The revisions are taken in the order git added them, and each takes
the place of the one before unless both carry a date and its own is the earlier.
So where a date is missing or two are equal, the one added last is current. The
document's page is the prepared page where there is one, and otherwise the
current revision's page. An "Earlier revisions:" line goes under the paragraph
that names its source, where the text has none there.

Every inline relative link in wiki/, index.md and log.md to a folded page then
leads to the document's page, with any anchor dropped. A page's link to itself
becomes plain text. index.md keeps one entry a document, and the entries of its
Source Summaries become one list in title order. Another category the fold leaves
with no entry gets its "_(none yet)_" line back. Each file keeps its own line
endings.

Everything is worked out and checked before the first write. The script refuses
in each of these cases:

- The wiki's own ingest skill is missing or does not know the rule of one page a
  document. The next ingest would then write each document a second page.
- A link would break that was not broken before.
- A link definition, the line a reference-style link takes its target from,
  names a page to be removed. Such a link is not moved.
- index.md links a page to fold on a line that is not an entry. An entry is a
  list item at the left margin, "- " and then a link that closes on the same
  line.
- The Source Summaries hold another list item that opens with a link and is not
  an entry, or the start or the end of an HTML comment.
- index.md nests a list item under the entry of a page to fold.
- An HTML comment starts or ends in the entry of a page to fold, on its own line
  or one under it.
- A page the fold leaves in place would no longer be linked from index.md.
- Git does not hold a file to be changed or removed under its exact name, such
  as an ignored page, since nothing could bring that file back.
- The wiki changed while the fold was worked out.

It then makes one commit, "Fold: <n> documents, <m> pages removed", where <m>
counts the pages past one a document. It runs no git hook and never pushes.

Both forms hold the wiki's run lock, .git/kb-run.lock, for the whole run. Both
refuse where the lock is held, where a merge, a cherry-pick, a revert or a rebase
is in progress, or where the working tree is not clean outside inbox/. A file
staged under inbox/ is refused too, since the commit would take it. An untracked
one is not, and one may arrive during the run.

Every refusal is one stderr line, "kb-fold: <reason>", with exit 1 and nothing
changed. A failure after the first write says so in that line and names the
command that restores the tree. Two such failures are a HEAD that moved and a
merge that began meanwhile. The walker's hourly pull, which does not take the run
lock, can do either. The line then names the command that ends the merge too.
Restore the tree first, and commit nothing before the merge is ended.

.PARAMETER Path
The wiki's folder.

.PARAMETER Check
Writes nothing. Prints how many documents and pages there are, then these lines:

- refused<tab><file><tab><reason>, for an ingest skill without the rule of one
  page, for each line of index.md the fold does not read, for an index.md with no
  "## Source Summaries" heading and for a current page with no heading. The
  fold would refuse each.
- prepare<tab><the page's name><tab><the source to write it from>, for each
  document that needs a prepared page. A document needs one where its current
  revision has no page or more than one. A document with several pages also needs
  one where its current page is likely a note on a change, or says its source
  could not be read. Any of these marks such a page: a phrase that compares it
  with another revision, such as "only change"; a phrase that says a source was
  not read, such as "too large to read", or flags it for manual review;
  a section heading with a form of "change" or "differ", or with an earlier,
  previous or prior revision, copy or version; or a link to another page of the
  same document. A link to a file under sources/ is no such mark.
- current<tab><the page's name><tab><the current source><tab><its date>, for each
  document with more than one revision.
- left alone<tab><page><tab><reason>, for each summary page the fold does not take.

.PARAMETER Schema
The schema file that becomes the wiki's CLAUDE.md. It must hold the words "one
page for each fed document", and stand outside the wiki's folder.

.PARAMETER Prepared
A folder outside the wiki's folder that holds the prepared pages, each under the
name -Check printed. Beside each <name>.md stands <name>.index.txt, whose one
line is the page's description in index.md. A page prepared for a document that
needs none is used too.

.EXAMPLE
pwsh -NoProfile -File ./kb-fold.ps1 -Path D:\Wikis\acme -Check

.EXAMPLE
pwsh -NoProfile -File ./kb-fold.ps1 -Path D:\Wikis\acme -Schema D:\Temp\acme-CLAUDE.md -Prepared D:\Temp\acme-pages
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$Path,

    [switch]$Check,

    [string]$Schema,

    [string]$Prepared
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# The characters that could steer a terminal or break a line, the class
# kb-registry.ps1 defines under the same name.
$unsafeText = '[\p{Cc}\p{Cf}\u2028\u2029]|\uDB40[\uDC00-\uDC7F]'

# The wording that marks a page as a note on a change, matched in any letter
# case. The list errs toward asking for a prepared page, since a person can hand
# back the page as it stands.
$changeClauses = @(
    'word for word', 'only change', 'unchanged', 'everything else', 'differs from', 'compared with', 'compared against',
    'compared line by line', 'what changed', 'changes from the previous', 'changes from the earlier', 'same as the previous',
    'same as the earlier'
)

# The wording that marks a page as a note that its source could not be read, in
# whole or in part, matched the same way. An earlier revision may have a full
# page. The ingest skill writes such a note and flags it for a person.
$unreadClauses = @(
    'could not be read', 'cannot be read', 'too large to read', 'too long to read', 'too long to have been read',
    'manual review', 'manual attention'
)

# A section heading marks one too where it holds a form of "change" or "differ",
# or an earlier, previous or prior revision, copy or version, one or many. The
# pattern reads headings of level 2 to 6 written with # marks, those in a fenced
# block included, and nothing else.
$changeHeading = '(?im)^ {0,3}#{2,6}[ \t][^\n]*\b(?:chang(?:e[sd]?|ing)|differ(?:s|ed|ing|ent|ently|ences?)?|(?:earlier|previous|prior)[ \t]+(?:revisions?|cop(?:y|ies)|versions?))\b'

$utf8 = [System.Text.UTF8Encoding]::new($false)
$strictUtf8 = [System.Text.UTF8Encoding]::new($false, $true)

# True from the moment before the first write to the wiki until the commit.
$writing = $false

# The options that turn off each hook git's configuration names.
$hookGuards = @()

# The line on earlier revisions, alone, in a quote or as a list item.
$earlierLine = '\A[\s>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?Earlier revisions:'

# What ends a paragraph other than a blank line: a heading, a quote, a list item,
# a fence, a rule or a block of HTML. Any other line goes on with the paragraph,
# indented or not. A number opens a list there only where it is 1. The HTML tags
# are the block tags markdown names, since an inline one goes on with it too.
$blockTags = 'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|pre|script|search|section|style|summary|table|tbody|td|textarea|tfoot|th|thead|title|tr|track|ul'
$paragraphEnd = '^ {0,3}(?:#{1,6}(?:[ \t]|$)|>|(?:[-*+]|1[.)])[ \t]+\S|`{3,}[^`]*$|~{3}|(?:-[ \t]*){3,}$|(?:\*[ \t]*){3,}$|(?:_[ \t]*){3,}$|<(?:!--|/?(?:' + $blockTags + ')(?:[\s/>]|$)))'

# The end of a text that ends in a table: the row of dashes under a header row,
# and the rows under it. A row needs no pipe at its start.
$tableEnd = '(?m)^(?<=\S[ \t]*\n) {0,3}(?=[^\n]*[|:])\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*(?:\n(?!' + $paragraphEnd + ')(?=[^\n]*\S)[^\n]*)*\z'

# The heading in index.md that the entries of the documents stand under.
$sectionHeading = '(?m)^##[ \t]+Source Summaries[ \t]*\r?$'

# Text from a page, a file name or git as it may be printed. Each unsafe
# character becomes U+FFFD, since a name less one could spell another file's.
function ConvertTo-SafeText {
    param([string]$Text)
    return [regex]::Replace($Text, $unsafeText, [string][char]0xFFFD)
}

# One line of output: its fields made safe, with a tab between each two.
function Join-Fields { return (@($args | ForEach-Object { ConvertTo-SafeText $_ }) -join "`t") }

# Prints lines as UTF-8 bytes, whatever the console's own encoding is.
function Write-Lines {
    param([string[]]$Lines)
    $bytes = $utf8.GetBytes(($Lines -join "`n") + "`n")
    $stdout = [Console]::OpenStandardOutput()
    $stdout.Write($bytes, 0, $bytes.Length)
    $stdout.Flush()
}

# Writes a single-line reason to stderr and stops with exit code 1, so a refusal
# is legible to the calling session without a PowerShell stack trace. After the
# first write the line names the command that restores the tree. The new pages
# are in the index before any file is written, so that command takes them away
# too, and it leaves inbox/ alone.
function Stop-WithReason {
    param([string]$Reason)
    if ($script:writing) {
        $Reason += "; the wiki is partly written, and this command restores it: $wikiGit restore --source=HEAD --staged --worktree -- wiki index.md log.md CLAUDE.md"
    }
    [Console]::Error.WriteLine("kb-fold: $(ConvertTo-SafeText $Reason)")
    exit 1
}

# Runs git in the wiki with no hook and no prompt, and returns its exit code,
# its stdout, and the first line of its stderr. $InputText is its whole standard
# input. The variables taken away are those that would point git at another
# repository, and GIT_CONFIG, for the reason given at its removal. A git that has
# not taken its input, ended and closed its output within ten minutes is stopped
# with every process under it.
function Invoke-Git {
    param([string[]]$Arguments, [string]$InputText = '')
    $psi = [System.Diagnostics.ProcessStartInfo]::new($gitExe)
    $guards = @('-C', $repoRoot, '-c', "core.hooksPath=$hooksDir", '-c', 'core.fsmonitor=false', '-c', 'core.longpaths=true', '-c', 'core.safecrlf=false')
    foreach ($argument in $guards + $hookGuards + $Arguments) { $psi.ArgumentList.Add($argument) }
    foreach ($name in @('GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE')) { [void]$psi.Environment.Remove($name) }
    # GIT_CONFIG points git config, and no other git command, at one file, so the
    # hook names read under it would miss hooks that git still runs.
    [void]$psi.Environment.Remove('GIT_CONFIG')
    $psi.Environment['GIT_TERMINAL_PROMPT'] = '0'
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardInputEncoding = $utf8
    $psi.StandardOutputEncoding = $utf8
    $psi.StandardErrorEncoding = $utf8
    $process = [System.Diagnostics.Process]::Start($psi)
    try {
        $stdout = $process.StandardOutput.ReadToEndAsync()
        $stderr = $process.StandardError.ReadToEndAsync()
        $limit = [System.Threading.CancellationTokenSource]::new(600000)
        # A git that ends early closes the pipe, and its exit code says why.
        try {
            $process.StandardInput.WriteAsync($InputText).Wait($limit.Token)
            $process.StandardInput.Close()
        } catch {
            if ($_.Exception.GetBaseException() -isnot [System.IO.IOException] -and -not $limit.IsCancellationRequested) { throw }
        }
        try {
            [System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]@($stdout, $stderr, $process.WaitForExitAsync()), $limit.Token)
        } catch [System.OperationCanceledException] {
            $process.Kill($true)
            Stop-WithReason "git $($Arguments -join ' ') did not finish within 10 minutes and was stopped"
        }
        $errorLine = @($stderr.Result -split "`r?`n" | Where-Object { $_.Trim() -ne '' }) + 'no error text' | Select-Object -First 1
        return [pscustomobject]@{ ExitCode = $process.ExitCode; Text = $stdout.Result; ErrorLine = $errorLine }
    } finally {
        $process.Dispose()
    }
}

# Runs git and returns its stdout, or stops the run where git fails.
function Invoke-GitOrStop {
    param([string[]]$Arguments, [string]$InputText = '')
    $result = Invoke-Git $Arguments $InputText
    if ($result.ExitCode -ne 0) {
        Stop-WithReason "git $($Arguments -join ' ') failed with exit $($result.ExitCode): $($result.ErrorLine)"
    }
    return $result.Text
}

# The git command whose merge, cherry-pick or revert is in progress, or nothing
# where none is.
function Get-BegunCommand {
    foreach ($state in @(@('MERGE_HEAD', 'merge'), @('CHERRY_PICK_HEAD', 'cherry-pick'), @('REVERT_HEAD', 'revert'))) {
        $begun = Invoke-Git @('rev-parse', '-q', '--verify', $state[0])
        if ($begun.ExitCode -eq 0) { return $state[1] }
        if ($begun.ExitCode -ne 1) { Stop-WithReason "git rev-parse $($state[0]) failed with exit $($begun.ExitCode): $($begun.ErrorLine)" }
    }
}

# What git status names, less the untracked files under inbox/, which may wait
# there and arrive at any time.
function Get-Status {
    $status = Invoke-GitOrStop @('--no-optional-locks', 'status', '--porcelain', '-z', '--untracked-files=all', '--no-renames')
    return @($status.Split([char]0) | Where-Object { -not $_.StartsWith('?? inbox/', [System.StringComparison]::Ordinal) }) -join [char]0
}

# --- From here to the end of Resolve-LinkTarget the code matches
# template/.claude/kb-status.ps1, so that the fold reads a link and a revision as
# that helper's checks do: Get-RevisionKey, the lines that build $linkPattern,
# Test-SummaryPage, Get-FolderListing and Resolve-LinkTarget.

# A fed name with its seven digits left out, which is the same for every
# revision of one document, or $null for a name the feeder did not write. The
# pattern is feed-inbox.ps1's, with the extension captured.
function Get-RevisionKey {
    param([string]$Name)
    $match = [regex]::Match($Name, '^(.+--)[0-9a-f]{7}(\.[^.]+)?$', [System.Text.RegularExpressions.RegexOptions]::CultureInvariant)
    if (-not $match.Success) {
        return $null
    }
    return $match.Groups[1].Value + $match.Groups[2].Value
}

# The one pattern Get-LinkTargets walks a file with. Each match is a whole fenced
# block, an escaped character, a whole code span, an opening bracket, or a
# closing bracket with the target that follows it, whichever comes first, so
# brackets inside code never match by themselves.
#
# A fence closes at a line of the same character at least as long, inside the
# same quotes and list items the fence opened in, or ends at the first line
# outside them, or at the end of the file. So a quoted line does not close a
# fence that stands in no quote. A code span closes at a run of as many
# backticks and does not reach into another block, so a stray backtick hides no
# link past its own paragraph, list item, heading or table row. A target is
# <bracketed>, or holds no space and balanced parentheses, with a title allowed
# after it. Its length is bounded, which bounds the work an unclosed one costs,
# and the blanks before it are never given back, for the same reason.
#
# $fenceLead is what stands before a fence on its line, and $fenceInside what a
# later line opens with where it is still inside. They are built one quote at a
# time, for up to five, and a deeper fence is not read as one. Group quote<n> is
# the n-th quote mark. Group item<n> holds one capture for each character of the
# list markers before that mark, their blanks included, and item6 those after
# the last mark. A line is inside a list item where it is blank or its indent
# uses up those captures, a tab counting for up to four. The indent is weighed in
# a negative lookahead, which puts the captures back for the next line.
$fenceLead = ''
$fenceInside = ''
foreach ($level in 6..1) {
    $item = "item$level"
    $markers = "(?:(?>(?<$item>[ \t])*(?:(?:(?<$item>[-*+])|(?<$item>\d){1,9}(?<$item>[.)]))(?<$item>[ \t])+)+)|[ \t]*)"
    $tab = "\t(?<-$item>)(?:(?<-$item>)(?:(?<-$item>)(?<-$item>)?)?)?"
    $indented = "(?!(?!(?>(?:(?<-$item> )|$tab)*)(?($item)(?!))))"
    if ($level -eq 6) {
        $fenceLead = $markers
        $fenceInside = "(?($item)(?:$indented|(?=[ \t]*(?:\n|\z))))"
    } else {
        $fenceLead = "(?:$markers(?<quote$level>>)(?> ?))?$fenceLead"
        $fenceInside = "(?(quote$level)(?($item)$indented)[ \t]*>(?> ?))$fenceInside"
    }
}
$fenceOpen = '(?<fence>(?<mark>[`~])\k<mark>{2,})(?!\k<mark>)(?:(?<=~)|(?=[^`\n]*(?:\n|\z)))'
$fenceClose = '[ \t]*\k<fence>\k<mark>*[ \t]*(?:\n|\z)'
$blockStart = '[ \t>]*(?:\n|\z|\||#{1,6}[ \t]|[-*+][ \t]|\d{1,9}[.)][ \t]|~{3}|`{3,}[^`\n]*(?:\n|\z))'
$linkTitle = '"(?:\\[^\n]|[^"\\])*"|''(?:\\[^\n]|[^''\\])*''|\((?:\\[^\n]|[^()\\])*\)'
$linkTarget = '<(?<target>(?:\\[^\n]|[^<>\\\n]){0,4096})>|(?!<)(?<target>(?>(?:\\[!-/:-@\[-`{-~]|[^\x00-\x20()]|(?<paren>\()|(?<-paren>\))){0,4096})(?(paren)(?!)))'
$linkPattern = New-Object System.Text.RegularExpressions.Regex -ArgumentList (
    "^(?>$fenceLead)$fenceOpen[^\n]*(?:\n|\z)(?>(?:$fenceInside(?!$fenceClose)(?:[^\n]*\n|[^\n]+\z))*)(?:$fenceInside$fenceClose)?" +
    '|\\[^\n]' +
    "|(?<!``)(?<ticks>``+)(?!``)(?>(?:[^``\n]+|\n(?!$blockStart)|(?!\k<ticks>(?!``))``+)*)\k<ticks>(?!``)" +
    '|\[' +
    "|\](?:\((?>\s*)(?:$linkTarget)(?:\s+(?:$linkTitle))?\s*\))?"
), ([System.Text.RegularExpressions.RegexOptions]'Multiline, CultureInvariant, Compiled')

# Whether a page is a per-source summary. The name decides, never the content.
function Test-SummaryPage {
    param([string]$Page)
    return $Page.EndsWith('-summary.md', [System.StringComparison]::OrdinalIgnoreCase)
}

# What one folder of the knowledge base holds, read from disk once a run. Kinds
# maps each name to file, folder, or link for a reparse point, and Spelling maps
# a name in any letter case to the name on disk. $Folder is a path from the root
# built from names already listed, never from a link's text.
$folderListings = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
function Get-FolderListing {
    param([string]$Folder)
    $listing = $null
    if ($folderListings.TryGetValue($Folder, [ref]$listing)) {
        return $listing
    }
    $kinds = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([System.StringComparer]::Ordinal)
    $spelling = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([System.StringComparer]::OrdinalIgnoreCase)
    try {
        $entries = (New-Object System.IO.DirectoryInfo (Join-Path $repoRoot $Folder)).GetFileSystemInfos()
    } catch {
        Stop-WithReason 'a folder of the knowledge base could not be listed.'
    }
    foreach ($entry in $entries) {
        $kind = 'file'
        if (($entry.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            $kind = 'link'
        } elseif (($entry.Attributes -band [System.IO.FileAttributes]::Directory) -ne 0) {
            $kind = 'folder'
        }
        $kinds[$entry.Name] = $kind
        $spelling[$entry.Name] = $entry.Name
    }
    $listing = [pscustomobject]@{ Kinds = $kinds; Spelling = $spelling }
    $folderListings[$Folder] = $listing
    return $listing
}

# Where a link's target leads from a folder, which is the root as an empty string
# or wiki. Path is the target's path from the root, in the spelling on disk as
# far as it exists, or $null where the target leaves the knowledge base. Exists
# is whether it is there.
#
# The path is worked out as text and then looked up one name at a time in the
# listings, so a device name, a drive, a share or a file: address is a name no
# folder holds, and none is tested on disk. A reparse point reads as not there,
# whether the target ends at it or passes it, since what it leads to can be
# outside and is not looked at.
function Resolve-LinkTarget {
    param([string]$Folder, [string]$Target)
    $path = [regex]::Replace($Target, '\\([!-/:-@\[-`{-~])', '$1')
    $path = [System.Uri]::UnescapeDataString($path).Replace('\', '/')
    $names = New-Object System.Collections.Generic.List[string]
    $outside = $path.StartsWith('/', [System.StringComparison]::Ordinal)
    if ($Folder -ne '') {
        $names.Add($Folder)
    }
    foreach ($name in $path.Split('/')) {
        if ($name.Length -eq 0 -or [string]::Equals($name, '.', [System.StringComparison]::Ordinal)) {
            continue
        }
        if (-not [string]::Equals($name, '..', [System.StringComparison]::Ordinal)) {
            $names.Add($name)
        } elseif ($names.Count -gt 0) {
            $names.RemoveAt($names.Count - 1)
        } else {
            $outside = $true
        }
    }
    if ($outside) {
        return [pscustomobject]@{ Path = $null; Exists = $false }
    }

    $found = ''
    $kind = 'folder'
    for ($i = 0; $i -lt $names.Count; $i++) {
        $name = $names[$i]
        $nextKind = $null
        if ($kind -eq 'folder') {
            $listing = Get-FolderListing $found
            if (-not $listing.Kinds.TryGetValue($name, [ref]$nextKind)) {
                # A name listed in another letter case is the same file only
                # where the folder ignores case, which the file system answers.
                $listed = $null
                if ($listing.Spelling.TryGetValue($name, [ref]$listed)) {
                    $full = Join-Path (Join-Path $repoRoot $found) $name
                    if ([System.IO.File]::Exists($full) -or [System.IO.Directory]::Exists($full)) {
                        $name = $listed
                        $nextKind = $listing.Kinds[$listed]
                    }
                }
            }
        }
        if ($null -eq $nextKind) {
            $rest = $names.GetRange($i, $names.Count - $i) -join '/'
            return [pscustomobject]@{ Path = "$found/$rest".TrimStart('/'); Exists = $false }
        }
        $found = "$found/$name".TrimStart('/')
        $kind = $nextKind
    }
    # A closing slash asks for a folder, and a file does not answer it.
    $exists = $kind -eq 'folder' -or ($kind -eq 'file' -and -not $path.EndsWith('/', [System.StringComparison]::Ordinal))
    return [pscustomobject]@{ Path = $found; Exists = $exists }
}

# The target of a link definition, matched from the bracket that closes its label.
$definitionTarget = [regex]'\G\]:\s*(?:<(?<target>[^<>\n]*)>|(?<target>[^\s<]\S*))'

# The links of a markdown text, in order, read as Get-LinkTargets in that helper
# reads them, and with their places. Every place is counted in the text with LF
# line ends. Open is the opening bracket, Close the closing one, End the first
# character past the link, and Start and Length the target as written, its anchor
# included. Target is the target less its anchor. With -Definitions it gives the
# link definitions, "[label]: target", in place of the links.
function Get-Links {
    param([string]$Text, [switch]$Definitions)
    $links = [System.Collections.Generic.List[object]]::new()
    $open = [System.Collections.Generic.Stack[int]]::new()
    $lfText = $Text.Replace("`r`n", "`n")
    $match = $linkPattern.Match($lfText)
    while ($match.Success) {
        $first = $match.Value[0]
        if ($first -eq '[') {
            $open.Push($match.Index)
        } elseif ($first -eq ']' -and $open.Count -gt 0) {
            $opened = $open.Pop()
            $written = $match.Groups['target']
            $counts = $written.Success
            if ($Definitions) {
                # The label opens its line, quote marks and list markers aside.
                $lineStart = $lfText.LastIndexOf("`n", $opened) + 1
                $written = $definitionTarget.Match($lfText, $match.Index).Groups['target']
                $counts = $written.Success -and $lfText.Substring($lineStart, $opened - $lineStart) -match '^[ \t>]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)*$'
            }
            if ($counts) {
                # A # after a backslash is part of the name, not an anchor.
                $target = [regex]::Match($written.Value, '\A(?:\\[!-/:-@\[-`{-~]|[^#])*').Value
                if ($target -ne '' -and $target -notmatch '^(?:https?|mailto):') {
                    $links.Add([pscustomobject]@{
                        Open = $opened; Close = $match.Index; End = $match.Index + $match.Length
                        Start = $written.Index; Length = $written.Length; Target = $target
                    })
                }
            }
        }
        $match = $match.NextMatch()
    }
    return , $links
}

# Where a link leads, each target looked up once for each folder.
$resolved = [System.Collections.Generic.Dictionary[string, object]]::new([System.StringComparer]::Ordinal)
function Get-LinkResult {
    param([string]$Folder, [string]$Target)
    $result = $null
    if (-not $resolved.TryGetValue("$Folder|$Target", [ref]$result)) {
        $result = Resolve-LinkTarget $Folder $Target
        $resolved["$Folder|$Target"] = $result
    }
    return $result
}

# A text with its edits made. Each edit's place is counted with LF line ends, as
# Get-Links counts, and is carried over to the text as it is, so no line end
# outside an edit changes.
function Edit-Text {
    param([string]$Text, [System.Collections.Generic.List[object]]$Edits)
    $crlf = [System.Collections.Generic.List[int]]::new()
    foreach ($match in [regex]::Matches($Text, "`r`n")) { $crlf.Add($match.Index - $crlf.Count) }
    $builder = [System.Text.StringBuilder]::new()
    $done = 0
    foreach ($edit in ($Edits | Sort-Object -Property Start, Length)) {
        $places = foreach ($place in @($edit.Start, ($edit.Start + $edit.Length))) {
            $before = $crlf.BinarySearch($place)
            if ($before -lt 0) { $before = -bnot $before }
            $place + $before
        }
        # A substring, since a PowerShell call of Append with a start and a count
        # takes time in proportion to the whole text.
        [void]$builder.Append($Text.Substring($done, $places[0] - $done)).Append($edit.With)
        $done = $places[1]
    }
    return $builder.Append($Text.Substring($done)).ToString()
}

# The text of a file, any byte-order mark kept as its first character. A file
# that is not UTF-8 is refused, since writing it back would change its bytes.
function Read-Text {
    param([string]$FullPath)
    try {
        return $strictUtf8.GetString([System.IO.File]::ReadAllBytes($FullPath))
    } catch {
        if ($_.Exception.GetBaseException() -isnot [System.Text.DecoderFallbackException]) { throw }
        Stop-WithReason "$FullPath is not UTF-8 text"
    }
}

# A page as the fold works on it: its text, its links, and the name of the source
# its first link into sources/ names. Source is $null where the first ten lines
# hold no such link, or it leads to no file.
function New-Page {
    param([string]$Name, [string]$Text)
    $page = [pscustomobject]@{ Name = $Name; Text = $Text; Links = (Get-Links $Text); Source = $null; SourceStart = 0 }
    $firstLines = [regex]::Match($Text.Replace("`r`n", "`n"), '\A(?:[^\n]*\n){10}')
    foreach ($link in $page.Links) {
        if ($firstLines.Success -and $link.Start -ge $firstLines.Length) { break }
        $result = Get-LinkResult 'wiki' $link.Target
        if ($null -eq $result.Path -or -not $result.Path.StartsWith('sources/', [System.StringComparison]::Ordinal)) { continue }
        if ($result.Exists -and $sourceNames.Contains($result.Path.Substring(8))) {
            $page.Source = $result.Path.Substring(8)
            $page.SourceStart = $link.Start
        }
        break
    }
    return $page
}

# The commit date in a fed source's first line, as a moment, or the earliest
# moment there is where the line holds none. The feeder writes that line into .md
# and .txt files alone, so the first line of any other file is the document's.
function Get-CommitDate {
    param([string]$Name)
    if ($Name -notmatch '\.(md|txt)$') { return [DateTimeOffset]::MinValue }
    $reader = [System.IO.StreamReader]::new((Join-Path $repoRoot "sources/$Name"), $utf8)
    try {
        $buffer = [char[]]::new(8192)
        $line = [string]::new($buffer, 0, $reader.ReadBlock($buffer, 0, $buffer.Length)).Split("`n")[0]
    } finally {
        $reader.Dispose()
    }
    $match = [regex]::Match($line, '\A> Fed by .* commit \S+ dated (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d))\.\r?\z', 'CultureInvariant')
    $moment = [DateTimeOffset]::MinValue
    if ($match.Success) { [void][DateTimeOffset]::TryParse($match.Groups[1].Value, [cultureinfo]::InvariantCulture, 'None', [ref]$moment) }
    return $moment
}

# A page's first heading as the text of a link, or $null where the page has none.
# A bracket, backtick or backslash that could end the link early is escaped.
function Get-Title {
    param([string]$Text)
    $heading = [regex]::Match($Text.Replace("`r`n", "`n"), '(?m)^\uFEFF? {0,3}#{1,6}[ \t]+(\S.*?)(?:[ \t]+#+)?[ \t]*$')
    if (-not $heading.Success) { return $null }
    return [regex]::Replace($heading.Groups[1].Value, '(?<keep>\\.|(?<!`)(?<ticks>`+)(?!`).+?(?<!`)\k<ticks>(?!`))|[\[\]`\\]', {
        param($match)
        if ($match.Groups['keep'].Success) { $match.Value } else { '\' + $match.Value }
    })
}

# The edits that lead each link of a file to a folded page to its document's
# page. $Self is the document the file is the page of, or $null. A link to that
# same page becomes plain text.
function Get-LinkEdits {
    param([string]$Folder, [System.Collections.Generic.List[object]]$Links, $Self)
    $edits = [System.Collections.Generic.List[object]]::new()
    foreach ($link in $Links) {
        $where = Get-LinkResult $Folder $link.Target
        if ($null -eq $where.Path -or -not $where.Path.StartsWith('wiki/', [System.StringComparison]::Ordinal)) { continue }
        $name = $where.Path.Substring(5)
        $document = $null
        if ($where.Exists) {
            [void]$folded.TryGetValue($name, [ref]$document)
        } elseif ($null -ne $Self -and $name -ieq $Self.PageName) {
            # A prepared page can name itself before it is in the wiki.
            $document = $Self
        }
        if ($null -eq $document) { continue }
        if ([object]::ReferenceEquals($document, $Self)) {
            $edits.Add([pscustomobject]@{ Start = $link.Open; Length = 1; With = '' })
            $edits.Add([pscustomobject]@{ Start = $link.Close; Length = $link.End - $link.Close; With = '' })
        } elseif ($name -cne $document.PageName) {
            $prefix = if ($Folder -eq '') { 'wiki/' } else { '' }
            $edits.Add([pscustomobject]@{ Start = $link.Start; Length = $link.Length; With = $prefix + $document.PageName })
        } elseif ($link.Length -gt $link.Target.Length) {
            $edits.Add([pscustomobject]@{ Start = $link.Start + $link.Target.Length; Length = $link.Length - $link.Target.Length; With = '' })
        }
    }
    return , $edits
}

# The edit that puts the line on earlier revisions under the paragraph that names
# the page's source, or nothing where such a line stands in that paragraph or is
# the first text after it. A quoted paragraph is passed with the whole of its
# quote, so the line parts no two quoted ones, and a blank line goes between it
# and text directly under the quote. Under a table a blank line goes first, since
# the line would be one more row of it.
function Get-EarlierLineEdit {
    param($Page, $Document)
    $text = $Page.Text.Replace("`r`n", "`n")
    $newline = if ($Page.Text.Contains("`r`n")) { "`r`n" } else { "`n" }
    $line = "Earlier revisions: any other file under sources/ named $($Document.Stem)--???????$($Document.Ending). Git keeps the earlier versions of this page."
    $end = $text.IndexOf("`n", $Page.SourceStart)
    $from = $text.Substring($text.LastIndexOf("`n", $Page.SourceStart) + 1)
    # A heading is one line, so no line under it goes on with it.
    $goesOn = $from -notmatch '^ {0,3}#{1,6}[ \t]'
    $quoted = $from -match '^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)*>'
    $quoteEnded = $false
    $after = ''
    while ($end -ge 0) {
        $next = $text.IndexOf("`n", $end + 1)
        $under = if ($next -lt 0) { $text.Substring($end + 1) } else { $text.Substring($end + 1, $next - $end - 1) }
        if ($under -cmatch $earlierLine) { return }
        $inQuote = $quoted -and $under -match '^[ \t]*>'
        if (-not $goesOn -or $under.Trim() -eq '' -or ($under -match $paragraphEnd -and -not $inQuote)) { break }
        # Under an empty quoted line, text with no mark is outside the quote.
        if ($quoteEnded -and -not $inQuote) { $after = $newline; break }
        $quoteEnded = $inQuote -and $under -match '^[ \t>]*$'
        $end = $next
    }
    $above = if ($end -lt 0) { $text } else { $text.Substring(0, $end) }
    if ($from -match '^ {0,3}\|' -or $above -match $tableEnd) { $line = $newline + $line }
    if ($end -lt 0) { return [pscustomobject]@{ Start = $text.Length; Length = 0; With = $newline + $line } }
    if ($text.Substring($end + 1) -cmatch $earlierLine) { return }
    return [pscustomobject]@{ Start = $end + 1; Length = 0; With = $line + $newline + $after }
}

# index.md read for the fold. Lines is what stays, Entries what is taken out, and
# Categories has one item for each heading, whose At is the place in Lines that
# its entries go back to. Every link is already moved to its document's page.
#
# An entry is a list item at the left margin, "- " and then a link that closes
# on the same line, with the lines under it that markdown reads as part of it.
# The entries of the pages to fold are taken out wherever they stand, and with
# them the other entries of the Source Summaries, to be sorted. Faults names each
# line that cannot be read so, and a fold stops at the first.
function Read-Index {
    param($Index)
    # Only targets change here, so the links before and after pair off in order.
    $text = Edit-Text $Index.Text (Get-LinkEdits '' $Index.Links $null)
    $moved = Get-Links $text
    $links = @(@(for ($i = 0; $i -lt $moved.Count; $i++) {
                $page = "$((Get-LinkResult '' $Index.Links[$i].Target).Path)"
                $document = $null
                if ($page.StartsWith('wiki/', [System.StringComparison]::Ordinal)) { [void]$folded.TryGetValue($page.Substring(5), [ref]$document) }
                [pscustomobject]@{ Open = $moved[$i].Open; Close = $moved[$i].Close; End = $moved[$i].End; Page = $page; Document = $document }
            }) | Sort-Object -Property Open)

    $lines = [System.Collections.Generic.List[string]]::new()
    $entries = [System.Collections.Generic.List[object]]::new()
    $faults = [System.Collections.Generic.List[string]]::new()
    $categories = [System.Collections.Generic.List[object]]::new()
    $category = [pscustomobject]@{ Sources = $false; At = 0; Taken = $false; Kept = $false }
    $at = 0
    $number = 0
    $next = 0
    $entry = $null
    $blanks = ''
    $inComment = $false
    foreach ($raw in [regex]::Matches($text, '[^\n]*\n|[^\n]+\z')) {
        $line = $raw.Value
        $start = $at
        $at += $line.Replace("`r`n", "`n").Length
        $number++
        # A blank line belongs to the entry above it where the next line does.
        if ($null -ne $entry -and $line.Trim() -eq '') {
            $blanks += $line
            continue
        }
        $bare = $line.TrimEnd("`r", "`n")
        $opened = @(while ($next -lt $links.Count -and $links[$next].Open -lt $at) { $links[$next++] })
        $marker = [regex]::Match($bare, '^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)')
        $first = if ($marker.Success -and $opened.Count -gt 0 -and $opened[0].Open -eq $start + $marker.Length) { $opened[0] } else { $null }
        $isEntry = $null -ne $first -and $bare.StartsWith('- [', [System.StringComparison]::Ordinal) -and $first.End -le $start + $bare.Length
        $inEntry = $null -ne $entry -and ($bare -match '^(?:  | ?\t)' -or ($blanks -eq '' -and $bare -notmatch $paragraphEnd))
        # A --> with no comment open is an arrow in the text.
        $commentStart = $bare.LastIndexOf('<!--', [System.StringComparison]::Ordinal)
        $commentEnd = $bare.LastIndexOf('-->', [System.StringComparison]::Ordinal)
        $marksComment = $commentStart -ge 0 -or ($inComment -and $commentEnd -ge 0)
        if ($marksComment) { $inComment = $commentStart -gt $commentEnd }

        if (-not $isEntry -and (($category.Sources -and $null -ne $first) -or @($opened | Where-Object { $null -ne $_.Document }).Count -gt 0)) {
            $faults.Add("line $number links a page in a form the fold does not read; write it as a list item at the left margin, ""- "" and then a link that closes on the same line, or take the link out")
        } elseif ($category.Sources -and $marksComment) {
            $faults.Add("line $number holds the start or the end of an HTML comment among the Source Summaries, whose entries the fold sorts; take it out")
        } elseif ($marksComment -and (($isEntry -and $null -ne $first.Document) -or ($inEntry -and $null -ne $entry.Document))) {
            $faults.Add("line $number holds the start or the end of an HTML comment in the entry of a page to fold, which the fold takes out; give the comment a place of its own, or take it out")
        } elseif ($marker.Success -and $inEntry -and $null -ne $entry.Document) {
            $faults.Add("line $number nests a list item under the entry of a page to fold; give it a place of its own first")
        }

        if ($inEntry) {
            $entry.Lines += $blanks + $line
            $blanks = ''
            continue
        }
        $entry = $null
        if ($isEntry -and ($category.Sources -or $null -ne $first.Document)) {
            $entry = [pscustomobject]@{
                Lines = $line; Key = $line.Substring(3, $first.Close - $first.Open - 1) + "`0" + $first.Page
                Page = $first.Page; Document = $first.Document; Tail = $first.End - $start; Sources = $category.Sources
            }
            $entries.Add($entry)
        }
        if ($null -ne $entry -or ($category.Sources -and $bare.Trim() -ceq '_(none yet)_')) {
            if (-not $category.Taken) { $category.At = $lines.Count }
            $category.Taken = $true
            $blanks = ''
            continue
        }

        # The blank lines after an entry taken out stay where none is above it.
        if ($blanks -ne '' -and $lines.Count -gt 0 -and $lines[$lines.Count - 1].Trim() -ne '') { $lines.Add($blanks) }
        $blanks = ''
        $lines.Add($line)
        if ($line -match '^#{1,6}[ \t]') {
            $isSources = $line -match $sectionHeading -and @($categories | Where-Object { $_.Sources }).Count -eq 0
            $category = [pscustomobject]@{ Sources = $isSources; At = $lines.Count; Taken = $false; Kept = $false }
            $categories.Add($category)
        } elseif ($marker.Success) {
            $category.Kept = $true
        }
    }
    if (@($categories | Where-Object { $_.Sources }).Count -eq 0) { $faults.Add('holds no "## Source Summaries" heading') }
    return [pscustomobject]@{ Lines = $lines; Entries = $entries; Categories = $categories; Faults = $faults }
}

# index.md with one entry a document, and those and the other entries of its
# Source Summaries as one list in title order. Another category left with no list
# item gets its placeholder back.
function Get-FoldedIndex {
    param($Index)
    $read = Read-Index $Index
    if ($read.Faults.Count -gt 0) { Stop-WithReason "index.md $($read.Faults[0])" }
    $newline = if ($Index.Text.Contains("`r`n")) { "`r`n" } else { "`n" }

    # A page's description is what follows the link in its entry in the Source
    # Summaries, or else in the first of its entries that holds one.
    $tails = @{}
    foreach ($entry in ($read.Entries | Sort-Object -Property { -not $_.Sources } -Stable)) {
        $tail = $entry.Lines.Substring($entry.Tail)
        if ($tail.Trim() -ne '' -and -not $tails.ContainsKey($entry.Page)) { $tails[$entry.Page] = $tail }
    }

    # One entry a document: its page's first heading, then the prepared
    # description, or the current revision's.
    $entries = [System.Collections.Generic.List[object]]::new()
    foreach ($entry in $read.Entries) { if ($null -eq $entry.Document) { $entries.Add($entry) } }
    foreach ($document in $documents) {
        $title = Get-Title $document.NewText
        if ($null -eq $title) { Stop-WithReason "the text for wiki/$($document.PageName) holds no heading to take its index title from; prepare a page that does" }
        $tail = if ($null -ne $document.Description) { " - $($document.Description)" } else { $tails["wiki/$($document.Current.Name)"] }
        if ($null -eq $tail) { $notes.Add((Join-Fields 'no description' "wiki/$($document.PageName)" 'index.md holds none for its current page')) }
        $entries.Add([pscustomobject]@{ Lines = "- [$title](wiki/$($document.PageName))$tail"; Key = "$title`0$($document.PageName)" })
    }
    $entries.Sort([System.Comparison[object]] { param($left, $right) [string]::Compare($left.Key.Replace('\', ''), $right.Key.Replace('\', ''), [System.StringComparison]::OrdinalIgnoreCase) })

    # The last category goes first, so the places in the others stand.
    $lines = $read.Lines
    for ($i = $read.Categories.Count - 1; $i -ge 0; $i--) {
        $category = $read.Categories[$i]
        if (-not $category.Sources -and ($category.Kept -or -not $category.Taken)) { continue }
        $block = if ($category.Sources) { $entries.Lines } else { '_(none yet)_' }
        if (-not $lines[$category.At - 1].EndsWith("`n")) { $lines[$category.At - 1] += $newline }
        if ($category.At -lt $lines.Count -and $lines[$category.At].Trim() -ne '') { $lines.Insert($category.At, $newline) }
        $lines.InsertRange($category.At, [string[]]@($block | ForEach-Object { if ($_.EndsWith("`n")) { $_ } else { $_ + $newline } }))
    }
    return -join $lines
}

# --- The arguments.
if ($Check -eq $PSBoundParameters.ContainsKey('Schema')) { Stop-WithReason 'give either -Check or -Schema' }
if ($Check -and $PSBoundParameters.ContainsKey('Prepared')) { Stop-WithReason '-Check takes no -Prepared' }
$here = (Get-Location -PSProvider FileSystem).ProviderPath
$schemaPath = $null
$preparedPath = $null
try {
    $repoRoot = [System.IO.Path]::TrimEndingDirectorySeparator([System.IO.Path]::GetFullPath($Path, $here))
    if (-not $Check) { $schemaPath = [System.IO.Path]::GetFullPath($Schema, $here) }
    if ($PSBoundParameters.ContainsKey('Prepared')) { $preparedPath = [System.IO.Path]::GetFullPath($Prepared, $here) }
} catch {
    Stop-WithReason 'a path given is not a valid path'
}
# Git for this wiki, as a command a person can paste in any folder.
$wikiGit = "git -C '$([System.Management.Automation.Language.CodeGeneration]::EscapeSingleQuotedStringContent($repoRoot))' -c core.longpaths=true"
if (-not [System.IO.Directory]::Exists((Join-Path $repoRoot '.git'))) { Stop-WithReason "-Path is not a folder with a git repository of its own: $repoRoot" }
foreach ($outside in @($schemaPath, $preparedPath) -ne $null) {
    if ("$outside\".StartsWith("$repoRoot\", [System.StringComparison]::OrdinalIgnoreCase)) { Stop-WithReason "$outside stands inside the wiki's folder; -Schema and -Prepared stand outside it" }
}
if ($null -ne $schemaPath -and -not [System.IO.File]::Exists($schemaPath)) { Stop-WithReason "-Schema is not a file: $schemaPath" }
if ($null -ne $preparedPath -and -not [System.IO.Directory]::Exists($preparedPath)) { Stop-WithReason "-Prepared is not a folder: $preparedPath" }

# A bare name would be looked for in the working directory before PATH.
$gitExe = Get-Command -Name 'git' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if ($null -eq $gitExe) { Stop-WithReason 'git was not found on PATH' }

$lock = $null
$hooksDir = $null
try {
    # The hourly update brings the ingest skill, so a wiki may still have the one
    # that writes a page for each revision. -Check names that and goes on.
    $skillFile = '.claude/skills/wiki-ingest/SKILL.md'
    $skillPath = Join-Path $repoRoot $skillFile
    $skillFault = $null
    if (-not [System.IO.File]::Exists($skillPath) -or -not [System.IO.File]::ReadAllText($skillPath).Contains('One page for a fed document', [System.StringComparison]::Ordinal)) {
        $skillFault = 'it is missing or does not hold the words "One page for a fed document", so the next ingest would write each document a second page; do step 1 of "Before you start" under "Changing to one page" in docs/runbook_automation.md first'
    }
    if (-not $Check) {
        $schemaBytes = [System.IO.File]::ReadAllBytes($schemaPath)
        if (-not $utf8.GetString($schemaBytes).Contains('one page for each fed document', [System.StringComparison]::Ordinal)) {
            Stop-WithReason "$schemaPath does not hold the words ""one page for each fed document"", so it is no schema to fold to"
        }
        if ($null -ne $skillFault) { Stop-WithReason "${skillFile}: $skillFault" }
    }

    # The lock, taken as template/.claude/kb-run.ps1 takes it: a file held open
    # with no sharing, which no child inherits and which the operating system
    # releases however this process ends.
    try {
        $lock = [System.IO.File]::Open((Join-Path $repoRoot '.git\kb-run.lock'), [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite, [System.IO.FileShare]::None)
    } catch {
        $lockError = $_.Exception.GetBaseException()
        # 32 is ERROR_SHARING_VIOLATION: another run holds the file open.
        if ($lockError -is [System.IO.IOException] -and ($lockError.HResult -band 0xFFFF) -eq 32) { Stop-WithReason "another run holds the lock for $repoRoot" }
        Stop-WithReason "taking the lock $repoRoot\.git\kb-run.lock failed: $($lockError.Message)"
    }

    # An empty folder for git's hooks, so no hook file in the wiki or the account
    # runs. From git 2.54 configuration can name a hook too, which that folder
    # does not reach, so each such hook is turned off by its name.
    $hooksDir = Join-Path ([System.IO.Path]::GetTempPath()) "kb-fold-$([guid]::NewGuid().ToString('N'))"
    [void][System.IO.Directory]::CreateDirectory($hooksDir)
    $named = Invoke-Git @('config', '--null', '--name-only', '--get-regexp', '^hook\..*\.(event|command)$')
    if ($named.ExitCode -notin @(0, 1)) { Stop-WithReason "git config failed with exit $($named.ExitCode): $($named.ErrorLine)" }
    $hookGuards = @(foreach ($key in $named.Text.Split([char]0, [System.StringSplitOptions]::RemoveEmptyEntries)) {
            # git -c takes what stands before the first = as the setting's name,
            # and U+FFFD stands for bytes that are not UTF-8, which no argument
            # can carry.
            if ($key -match '[=\uFFFD]') { Stop-WithReason "git's configuration names a hook that cannot be turned off here: $key" }
            '-c'
            $key.Substring(0, $key.LastIndexOf('.')) + '.enabled=false'
        })

    # --- The state of the tree.
    $begun = Get-BegunCommand
    if ($null -ne $begun) { Stop-WithReason "a $begun is in progress" }
    foreach ($folder in @('rebase-merge', 'rebase-apply')) {
        if ([System.IO.Directory]::Exists((Join-Path $repoRoot ".git\$folder"))) { Stop-WithReason 'a rebase is in progress' }
    }
    $headCommand = @('rev-parse', '--verify', 'HEAD')
    $head = Invoke-GitOrStop $headCommand
    $status = Get-Status
    foreach ($item in $status.Split([char]0, [System.StringSplitOptions]::RemoveEmptyEntries)) {
        $name = $item.Substring(3)
        if (-not $name.StartsWith('inbox/', [System.StringComparison]::Ordinal)) { Stop-WithReason "the working tree is not clean outside inbox/: $name" }
        if ($item[0] -ne ' ') { Stop-WithReason "a file under inbox/ is staged, which the fold's commit would take: $name" }
    }
    $rootKinds = (Get-FolderListing '').Kinds
    foreach ($needed in @(@('index.md', 'file'), @('log.md', 'file'), @('CLAUDE.md', 'file'), @('wiki', 'folder'), @('sources', 'folder'))) {
        if (-not $rootKinds.ContainsKey($needed[0]) -or $rootKinds[$needed[0]] -ne $needed[1]) { Stop-WithReason "the wiki holds no plain $($needed[1]) named $($needed[0])" }
    }

    # --- The documents: every fed source, under its name less the seven digits.
    $sourceNames = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    $byKey = [System.Collections.Generic.SortedDictionary[string, object]]::new([System.StringComparer]::Ordinal)
    $sourceKinds = (Get-FolderListing 'sources').Kinds
    foreach ($name in $sourceKinds.Keys) {
        if ($sourceKinds[$name] -ne 'file') { continue }
        [void]$sourceNames.Add($name)
        # A fed name has a source before its path, which a file dropped by hand
        # as <name>--<7 digits>.<ext> has not.
        $key = Get-RevisionKey $name
        if ($null -eq $key -or $key -notmatch '^(?<stem>.+?--.+)--(?<ending>\.[^.]+)?$') { continue }
        if (-not $byKey.ContainsKey($key)) {
            $byKey[$key] = [pscustomobject]@{
                Stem = $Matches['stem']; Ending = "$($Matches['ending'])"; PageName = $null
                Revisions = [System.Collections.Generic.List[string]]::new(); Pages = [System.Collections.Generic.List[object]]::new()
                CurrentSource = $null; CurrentDate = $null; Current = $null; NeedsPage = $false; PreparedPage = $null; Description = $null; NewText = $null
            }
        }
        $byKey[$key].Revisions.Add($name)
    }
    $documents = @($byKey.Values)
    if ($documents.Count -eq 0) { Stop-WithReason 'sources/ holds no fed document' }

    # --- The pages, each with the document it belongs to.
    $notes = [System.Collections.Generic.List[string]]::new()
    $folded = [System.Collections.Generic.Dictionary[string, object]]::new([System.StringComparer]::OrdinalIgnoreCase)
    $otherPages = [System.Collections.Generic.List[object]]::new()
    $wikiKinds = (Get-FolderListing 'wiki').Kinds
    $wikiNames = [string[]]@($wikiKinds.Keys)
    [Array]::Sort($wikiNames, [System.StringComparer]::Ordinal)
    foreach ($name in $wikiNames) {
        if ($wikiKinds[$name] -eq 'folder') {
            foreach ($nested in [System.IO.Directory]::EnumerateFiles((Join-Path $repoRoot "wiki/$name"), '*.md', [System.IO.SearchOption]::AllDirectories)) {
                Stop-WithReason "wiki/$name is a folder that holds a page; the fold reads pages directly under wiki/ alone"
            }
            continue
        }
        if (-not $name.EndsWith('.md', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
        if ($wikiKinds[$name] -eq 'link') { Stop-WithReason "wiki/$name is a reparse point, such as a symbolic link; only plain files are read" }
        $page = New-Page $name (Read-Text (Join-Path $repoRoot "wiki/$name"))
        $document = $null
        if (Test-SummaryPage $name) {
            if ($null -eq $page.Source) {
                $notes.Add((Join-Fields 'left alone' "wiki/$name" 'its first ten lines link no file under sources/'))
            } else {
                $key = Get-RevisionKey $page.Source
                if ($null -eq $key -or -not $byKey.TryGetValue($key, [ref]$document)) {
                    $notes.Add((Join-Fields 'left alone' "wiki/$name" 'its source is not named in the form of a fed file'))
                }
            }
        }
        if ($null -eq $document) {
            $otherPages.Add($page)
        } else {
            $folded[$name] = $document
            $document.Pages.Add($page)
        }
    }

    # --- The current revision of each. One read of history gives the commit that
    # added each source, newest first. Two sources one commit added take the
    # ordinal order of their names, as kb-status.ps1 -What Changes does. The
    # settings undo what would hide a commit or start a program.
    $addedIn = [System.Collections.Generic.Dictionary[string, int]]::new([System.StringComparer]::Ordinal)
    $history = Invoke-GitOrStop @('-c', 'log.showRoot=true', '--no-optional-locks', '--no-pager', 'log', '--no-show-signature', '--no-ext-diff', '--no-textconv', '--no-follow', '--no-renames', '--diff-filter=A', '--name-only', '-z', '--format=%H', '--', 'sources/')
    $commit = 0
    foreach ($item in $history.Split([char]0)) {
        $item = $item.TrimStart("`n")
        if ($item.StartsWith('sources/', [System.StringComparison]::Ordinal)) {
            [void]$addedIn.TryAdd($item.Substring(8), $commit)
        } else {
            $commit++
        }
    }
    foreach ($document in $documents) {
        # The first added comes first, and a source no commit in the history
        # added comes before them all.
        $document.Revisions.Sort([System.Comparison[string]] {
                param($left, $right)
                $leftAdded = if ($addedIn.ContainsKey($left)) { $addedIn[$left] } else { [int]::MaxValue }
                $rightAdded = if ($addedIn.ContainsKey($right)) { $addedIn[$right] } else { [int]::MaxValue }
                if ($leftAdded -ne $rightAdded) { return $rightAdded.CompareTo($leftAdded) }
                return [string]::CompareOrdinal($left, $right)
            })
        $undated = [DateTimeOffset]::MinValue
        $currentDate = $undated
        foreach ($name in $document.Revisions) {
            $date = Get-CommitDate $name
            if ($date -ne $undated -and $date -lt $currentDate) { continue }
            $document.CurrentSource = $name
            $currentDate = $date
        }
        $document.CurrentDate = if ($currentDate -eq $undated) { 'no date' } else { $currentDate.ToString('yyyy-MM-ddTHH:mm:sszzz', [cultureinfo]::InvariantCulture) }
        # Which of two pages for the current revision stays is a person's to say.
        $candidates = @($document.Pages | Where-Object { $_.Source -ceq $document.CurrentSource })
        $document.NeedsPage = $candidates.Count -ne 1
        if (-not $document.NeedsPage) { $document.Current = $candidates[0] }
        if (-not $document.NeedsPage -and $document.Pages.Count -gt 1) {
            # A clause can run over a line end, so each run of blanks reads as one.
            $words = [regex]::Replace($document.Current.Text, '\s+', ' ')
            foreach ($clause in $changeClauses + $unreadClauses) {
                if ($words.Contains($clause, [System.StringComparison]::OrdinalIgnoreCase)) { $document.NeedsPage = $true }
            }
            if ($document.Current.Text -match $changeHeading) { $document.NeedsPage = $true }
            # A page that leans on another page of its document may say only what
            # is new since then, in words no list holds. A page in the new form
            # may name an earlier source, so a link into sources/ does not count.
            foreach ($link in $document.Current.Links) {
                $where = Get-LinkResult 'wiki' $link.Target
                if (-not $where.Exists -or -not $where.Path.StartsWith('wiki/', [System.StringComparison]::Ordinal)) { continue }
                $name = $where.Path.Substring(5)
                $linked = $null
                if ($folded.TryGetValue($name, [ref]$linked) -and [object]::ReferenceEquals($linked, $document) -and $name -cne $document.Current.Name) { $document.NeedsPage = $true }
            }
        }
    }

    # --- The name of each document's page, by the schema's slug and the ingest
    # skill's suffixes. A page the fold leaves alone keeps its name.
    $taken = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $wikiNames) {
        if (-not $folded.ContainsKey($name)) { [void]$taken.Add($name) }
    }
    foreach ($document in $documents) {
        $slug = [regex]::Replace($document.Stem.ToLowerInvariant(), '[^\p{L}\p{Nd}]+', '-').Trim('-')
        $document.PageName = "$slug-summary.md"
        for ($n = 2; -not $taken.Add($document.PageName); $n++) { $document.PageName = "$slug-$n-summary.md" }
    }

    $needing = @($documents | Where-Object { $_.NeedsPage })
    $summary = "documents $($documents.Count), pages $($folded.Count), to prepare $($needing.Count), left alone $($notes.Count)"
    if ($Check) {
        $text = Read-Text (Join-Path $repoRoot 'index.md')
        $refused = @(
            if ($null -ne $skillFault) { Join-Fields 'refused' $skillFile $skillFault }
            foreach ($fault in (Read-Index ([pscustomobject]@{ Text = $text; Links = (Get-Links $text) })).Faults) { Join-Fields 'refused' 'index.md' $fault }
            foreach ($document in $documents) {
                if (-not $document.NeedsPage -and $null -eq (Get-Title $document.Current.Text)) {
                    Join-Fields 'refused' "wiki/$($document.Current.Name)" "it holds no heading to take its index title from; give it one, or prepare $($document.PageName)"
                }
            }
        )
        $prepare = @($needing | ForEach-Object { Join-Fields 'prepare' $_.PageName "sources/$($_.CurrentSource)" })
        $current = @($documents | Where-Object { $_.Revisions.Count -gt 1 } | ForEach-Object { Join-Fields 'current' $_.PageName "sources/$($_.CurrentSource)" $_.CurrentDate })
        Write-Lines (@($summary) + $refused + $prepare + $current + $notes)
        exit 0
    }

    # --- The prepared pages.
    if ($null -ne $preparedPath) {
        foreach ($file in [System.IO.Directory]::GetFiles($preparedPath, '*.md')) {
            $name = [System.IO.Path]::GetFileName($file)
            $document = $documents | Where-Object { $_.PageName -ieq $name } | Select-Object -First 1
            if ($null -eq $document) { Stop-WithReason "the prepared page $name has the name of no document's page" }
            $document.PreparedPage = New-Page $name (Read-Text $file)
            if ($document.PreparedPage.Source -cne $document.CurrentSource) { Stop-WithReason "the prepared page $name does not name the document's current source first in its first ten lines: sources/$($document.CurrentSource)" }
            $description = [System.IO.Path]::ChangeExtension($file, '.index.txt')
            if (-not [System.IO.File]::Exists($description)) { Stop-WithReason "the prepared page $name has no index line: $description does not exist" }
            $document.Description = (Read-Text $description).Trim([char[]]"$([char]0xFEFF) `t`r`n")
            if ($document.Description -eq '' -or $document.Description.Contains("`n")) { Stop-WithReason "the index line of the prepared page $name is not one line: $description" }
        }
    }
    $missing = @($needing | Where-Object { $null -eq $_.PreparedPage })
    if ($missing.Count -gt 0) { Stop-WithReason "$($missing.Count) document(s) need a prepared page and have none, which -Check lists; the first is $($missing[0].PageName), from sources/$($missing[0].CurrentSource)" }

    # --- The new text of each file that changes, by its path in the wiki. Each
    # change also names the folder its links start from and the texts it takes
    # the place of, for the check on broken links.
    $writes = [ordered]@{}
    $changes = [System.Collections.Generic.List[object]]::new()
    foreach ($document in $documents) {
        $page = if ($null -ne $document.PreparedPage) { $document.PreparedPage } else { $document.Current }
        $edits = Get-LinkEdits 'wiki' $page.Links $document
        $earlier = Get-EarlierLineEdit $page $document
        if ($null -ne $earlier) { $edits.Add($earlier) }
        $document.NewText = Edit-Text $page.Text $edits
        $changes.Add([pscustomobject]@{ File = "wiki/$($document.PageName)"; Folder = 'wiki'; Before = $document.Pages; Text = $document.NewText; Broken = $null })
    }
    foreach ($page in $otherPages) {
        $edits = Get-LinkEdits 'wiki' $page.Links $null
        if ($edits.Count -eq 0) { continue }
        $changes.Add([pscustomobject]@{ File = "wiki/$($page.Name)"; Folder = 'wiki'; Before = @($page); Text = (Edit-Text $page.Text $edits); Broken = $null })
    }
    foreach ($name in @('index.md', 'log.md')) {
        $text = Read-Text (Join-Path $repoRoot $name)
        $file = [pscustomobject]@{ Name = $name; Text = $text; Links = (Get-Links $text) }
        $new = if ($name -eq 'index.md') { Get-FoldedIndex $file } else { Edit-Text $text (Get-LinkEdits '' $file.Links $null) }
        $changes.Add([pscustomobject]@{ File = $name; Folder = ''; Before = @($file); Text = $new; Broken = $null })
    }
    foreach ($change in $changes) {
        $leaf = $change.File.Substring($change.File.IndexOf('/') + 1)
        if (@($change.Before | Where-Object { $_.Name -ceq $leaf -and $_.Text -ceq $change.Text }).Count -eq 0) { $writes[$change.File] = $change.Text }
    }
    $newNames = [System.Collections.Generic.HashSet[string]]::new([string[]]@($documents | ForEach-Object { $_.PageName }), [System.StringComparer]::Ordinal)
    $removed = @($folded.Keys | Where-Object { -not $newNames.Contains($_) })
    # The two schemas are compared as git would store them, since a checkout can
    # give CLAUDE.md other line ends, which no commit would record.
    $blobs = (Invoke-GitOrStop @('hash-object', '--path=CLAUDE.md', '--', $schemaPath, (Join-Path $repoRoot 'CLAUDE.md'))).Trim().Split("`n")
    $schemaStands = $blobs[0] -ceq $blobs[1]
    if ($writes.Count -eq 0 -and $removed.Count -eq 0 -and $schemaStands) { Stop-WithReason 'every fed document has its one page and the schema is in place, so there is nothing to fold' }

    # --- Git must hold each file the fold changes or removes, under that name, or
    # neither git revert nor the restore command could bring it back. git status
    # says nothing of an ignored file, so a clean tree does not show this.
    $tracked = [System.Collections.Generic.HashSet[string]]::new([string[]](Invoke-GitOrStop @('--no-optional-locks', 'ls-files', '-z')).Split([char]0), [System.StringComparer]::Ordinal)
    $rewritten = @($writes.Keys | Where-Object { $_.StartsWith('wiki/', [System.StringComparison]::Ordinal) -and $wikiKinds.ContainsKey($_.Substring(5)) })
    foreach ($file in @('index.md', 'log.md', 'CLAUDE.md') + @($removed | ForEach-Object { "wiki/$_" }) + $rewritten) {
        if (-not $tracked.Contains($file)) { Stop-WithReason "git does not hold $file under that name, so the fold of it could not be undone; commit it, or move it out of the wiki" }
    }

    # --- No text that stays may define a link to a page that goes.
    $standing = @($documents | ForEach-Object { [pscustomobject]@{ File = "wiki/$($_.PageName)"; Folder = 'wiki'; Text = $_.NewText } }) +
        @($otherPages | ForEach-Object { [pscustomobject]@{ File = "wiki/$($_.Name)"; Folder = 'wiki'; Text = $_.Text } }) +
        @($changes | Where-Object { $_.Folder -eq '' })
    foreach ($file in $standing) {
        if (-not $file.Text.Contains(']:')) { continue }
        foreach ($link in (Get-Links $file.Text -Definitions)) {
            $where = Get-LinkResult $file.Folder $link.Target
            if ($where.Exists -and $where.Path.StartsWith('wiki/', [System.StringComparison]::Ordinal) -and $removed -ccontains $where.Path.Substring(5)) {
                Stop-WithReason "a link definition in $($file.File) names $($where.Path), which the fold removes; write that link inline first"
            }
        }
    }

    # --- No link may break that was not broken before in the same file or, for a
    # document's page, in a page it takes the place of. A file that does not
    # change links to no folded page, so its links stand as before.
    foreach ($change in $changes) {
        $change.Broken = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
        foreach ($page in $change.Before) {
            foreach ($link in $page.Links) {
                if (-not (Get-LinkResult $change.Folder $link.Target).Exists) { [void]$change.Broken.Add($link.Target) }
            }
        }
    }
    $after = [System.Collections.Generic.Dictionary[string, string]]::new([System.StringComparer]::Ordinal)
    $spelling = [System.Collections.Generic.Dictionary[string, string]]::new([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($name in $wikiNames) {
        if (-not $folded.ContainsKey($name)) { $after[$name] = $wikiKinds[$name] }
    }
    foreach ($name in $newNames) { $after[$name] = 'file' }
    foreach ($name in $after.Keys) { $spelling[$name] = $name }
    $folderListings['wiki'] = [pscustomobject]@{ Kinds = $after; Spelling = $spelling }
    $resolved.Clear()
    foreach ($change in $changes) {
        foreach ($link in (Get-Links $change.Text)) {
            if (-not (Get-LinkResult $change.Folder $link.Target).Exists -and -not $change.Broken.Contains($link.Target)) {
                Stop-WithReason "the fold would leave a broken link in $($change.File): $($link.Target)"
            }
        }
    }

    # --- Nor may index.md lose a page that stays, such as one linked from the
    # description of an older revision.
    $index = $changes | Where-Object { $_.File -ceq 'index.md' }
    $listed = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
    foreach ($link in (Get-Links $index.Text)) { [void]$listed.Add("$((Get-LinkResult '' $link.Target).Path)") }
    foreach ($link in $index.Before[0].Links) {
        $where = Get-LinkResult '' $link.Target
        if ($where.Exists -and $where.Path.StartsWith('wiki/', [System.StringComparison]::Ordinal) -and -not $listed.Contains($where.Path)) {
            Stop-WithReason "the fold would leave $($where.Path) out of index.md, which links it from the entry of a page it folds; give it an entry of its own first"
        }
    }
    [void](Invoke-GitOrStop @('var', 'GIT_COMMITTER_IDENT'))

    # --- The writes. The new names enter the index first, as empty files, which
    # lets the one restore command take away a page written by then.
    $emptyBlob = (Invoke-GitOrStop @('hash-object', '-w', '--stdin')).Trim()
    $added = @($newNames | Where-Object { -not $wikiKinds.ContainsKey($_) })
    # A person's session takes no lock, so a page it saved since the first read
    # is looked for here, before a write could replace or delete it.
    if ((Invoke-GitOrStop $headCommand) -cne $head -or (Get-Status) -cne $status) {
        Stop-WithReason 'the wiki changed while the fold was worked out; run it again once nothing else writes there'
    }
    $writing = $true
    [void](Invoke-GitOrStop @('update-index', '-z', '--index-info') (-join @($added | ForEach-Object { "100644 $emptyBlob`twiki/$_`0" })))
    foreach ($name in $removed) { [System.IO.File]::Delete((Join-Path $repoRoot "wiki/$name")) }
    foreach ($file in $writes.Keys) { [System.IO.File]::WriteAllBytes((Join-Path $repoRoot $file), $utf8.GetBytes($writes[$file])) }
    if (-not $schemaStands) { [System.IO.File]::WriteAllBytes((Join-Path $repoRoot 'CLAUDE.md'), $schemaBytes) }

    # --- The commit. The removals enter the index by name, since git add would
    # find a removed name again in a new one that differs in letter case alone.
    [void](Invoke-GitOrStop @('update-index', '-z', '--index-info') (-join @($removed | ForEach-Object { "0 $('0' * $emptyBlob.Length)`twiki/$_`0" })))
    [void](Invoke-GitOrStop @('--literal-pathspecs', 'add', '--pathspec-from-file=-', '--pathspec-file-nul') (-join @(@($writes.Keys) + 'CLAUDE.md' | ForEach-Object { "$_`0" })))
    # The pull in kb-walk.ps1 holds another lock and can move HEAD during the
    # writes. A commit on top of it would undo what it brought. A pull that stops
    # on a conflict leaves HEAD alone, and a commit would end its merge without
    # the pulled lines. The restore command brings back all of wiki/, index.md,
    # log.md and CLAUDE.md, and leaves the merge begun with what else it staged.
    # Its own --abort ends it, and a commit before that would drop the pulled lines.
    $begun = Get-BegunCommand
    if ($null -ne $begun) { Stop-WithReason "a $begun began while the fold was written; restore the tree first and commit nothing before the $begun is ended, then run the fold again; where the $begun is still in progress, this command ends it: $wikiGit $begun --abort" }
    if ((Invoke-GitOrStop $headCommand) -cne $head) { Stop-WithReason 'HEAD moved while the fold was written, as a pull moves it; restore the tree, then run the fold again' }
    $extra = 0
    foreach ($document in $documents) { $extra += [Math]::Max(0, $document.Pages.Count - 1) }
    $subject = "Fold: $($documents.Count) documents, $extra pages removed"
    [void](Invoke-GitOrStop @('-c', 'gc.auto=0', '-c', 'maintenance.auto=false', 'commit', '-q', '-m', $subject))
    $writing = $false
    Write-Lines (@($summary, (Join-Fields 'committed' $subject)) + $notes)
    exit 0
} catch {
    Stop-WithReason "$($_.Exception.GetBaseException().Message) (line $($_.InvocationInfo.ScriptLineNumber))"
} finally {
    if ($null -ne $hooksDir -and [System.IO.Directory]::Exists($hooksDir)) { [System.IO.Directory]::Delete($hooksDir, $true) }
    if ($null -ne $lock) { $lock.Dispose() }
}
