#Requires -Version 5.1
<#
.SYNOPSIS
Reports read-only status about a knowledge base repo: working-tree state,
unpushed commits, a page's last-change date, the inbox listing, the dirty
paths touched within a recent window, the words a revision of a source changed,
the faults in the wiki's index and links, or the pages the next lint reads.

.DESCRIPTION
The only read-only git access a knowledge base session has. Raw git is denied
by the permission allowlist, so this helper exposes exactly the git reads the
skills need, plus an inbox listing and checks of the wiki's pages, and nothing
else. Each mode validates
its own arguments and writes plain text to stdout. It only reads: it moves
nothing, writes nothing, and commits nothing.

.PARAMETER What
The read to perform. One of:
- Porcelain: the working tree's status in `git status --porcelain` form.
- Unpushed: the commits on the current branch not yet on its upstream. A branch
  with no configured upstream reports nothing, and so do a branch with no commit
  yet and a detached HEAD. Where an upstream is configured and its ref is gone,
  or git refuses the read, it stops with a one-line reason and exit 1.
- PageDate: the last-change date (YYYY-MM-DD) of one repo page.
- Pending: the files waiting in inbox/, one per line as
  `<handle><tab><bytes><tab><name>`, skipping .gitkeep. The handle is the
  first 12 lowercase hexadecimal digits of the SHA-256 of the name's UTF-8
  bytes. kb-move.ps1 -Handle and kb-commit.ps1 -SourceHandle recompute it from
  the live directory, so a skill moves and commits a file by its handle and
  no byte of the file's name sits on the command line.
- Sources: the files under sources/, in the Pending form, one per line as
  `<handle><tab><bytes><tab><name>`, skipping .gitkeep and any folder. It lists
  committed sources beside an orphan, a file a crashed ingest moved and never
  committed, so the ingest skill takes the orphan's handle from this listing
  and commits it with kb-commit.ps1 -SourceHandle, never by its name.
- Live: the dirty paths another run may still be writing, one per line as
  `<minutes ago><tab><path>`, oldest first, and nothing when none is live. It
  takes the paths `git status --porcelain` reports, each untracked file by its
  own path, and a renamed file by its new path. A path is live when its
  on-disk last-write time, read against this machine's clock in UTC, is less
  than -Minutes minutes back. The minutes shown are the whole minutes elapsed,
  rounded down, so a path 31 minutes old is outside a 30-minute window and
  inside a 60-minute one. A path with no file on disk, such as a tracked file
  deleted from the working tree, is never live. A last-write time in the
  future counts as live, at 0 minutes. Paths under inbox/ are skipped, because
  a drop is pending input rather than a run's write and the feeder moves each
  file into inbox/ in one rename, so none is half-written. An entry that is a
  folder, such as a nested repository, is skipped, because a folder's time is
  not a file's write. kb-move.ps1 writes a moved source into sources/ as a new
  file, so its last-write time is the time of that copy and it reads as live.
- Changes: the words that differ between one file under sources/, named by
  -Handle, and the revision of the same document before it. Two files are
  revisions of one document when both carry the name the feeder writes,
  `<source>--<path>--<7 hex digits>.<ext>`, and differ in those digits alone.
  The earlier revision is the one git added last before the commit that added
  the source, or last of all where the source is not committed. File times are
  not read, since a clone sets them all alike. A revision added in the source's
  own commit is not earlier, and where one commit added several, the one whose
  name sorts last is taken. A revision that is a reparse point, such as a
  symbolic link, is refused. The output is one of:
  - `no earlier revision`, alone, where the name is not a fed one or no
    revision was added before it.
  - `previous: sources/<name>`, then `no changed words` where only white space
    differs, or `not text: no comparison`. A pair is not text where the names do
    not end in .md or .txt, where either file holds a NUL byte, or where a git
    attribute or git itself calls either binary. No content is printed.
  - `previous: sources/<name>`, then `part <n> of <m>`, then that part of the
    comparison, at most 24,000 characters. A line opening `-` holds removed
    words, `+` added words and a space unchanged words, `@@` opens a changed
    place, and `~` alone ends a line of the document. An unchanged line over
    160 characters keeps its first and last 80 around ` [...] `. An added or
    removed line is never cut. One too long for a part is broken across parts,
    and each later piece repeats its first character. A byte that is not valid
    UTF-8 prints as the replacement character, U+FFFD, and so does a character
    inside a line that a reader can take for a line end: a carriage return with
    no line feed after it, U+0085, U+2028 and U+2029. An ordinary Windows line
    end, a carriage return and a line feed, is left alone.
- Health: the faults in index.md, log.md and every .md file directly under
  wiki/, each of which is a page. The first line is the summary, `pages <n>,
  missing <n>, dead <n>, duplicate <n>, orphan <n>, broken <n>, one-way <n>`,
  and stands alone where nothing is listed. Otherwise `part <n> of <m>` follows
  it, then that part of the findings, at most 24,000 characters, one a line and
  sorted by ordinal comparison within a kind. The kinds, in the order printed:
  - `missing<tab><page>`: a page index.md does not link.
  - `dead<tab><target>`: a link in index.md into wiki/ whose target is not on
    disk.
  - `duplicate<tab><page>`: a page index.md links more than once.
  - `orphan<tab><page>`: a page that neither index.md nor any other page links.
  - `broken<tab><file><tab><target>`: a link in log.md or a page whose target is
    not on disk, or one in index.md whose target is outside wiki/ and not on
    disk.
  One-way links are counted and not listed. One is a page that links another
  which does not link it back, where neither is a summary, a page whose name
  ends in -summary.md. A page prints as its path from the root and a target as
  the file spells it, less its #anchor. A control or format character in either
  prints as U+FFFD.

  A link is an inline markdown link, `[text](target)`, or an image, outside a
  fenced code block and a code span. A target opening http:, https: or mailto:
  is not checked. Any other is resolved from the linking file's folder, its
  percent escapes decoded, and a folder counts as on disk. A target that leaves
  the knowledge base, by a climb, a rooted path, a drive or a share, or that is
  or passes a reparse point, such as a junction, is not on disk, and nothing
  outside is opened or tested. A link whose target is longer than 4,096
  characters is not read as a link. An index.md, log.md or page that is a
  reparse point is refused.
- Batch: the content pages the next lint reads, those the model has not read
  since they last changed, as many as one run can finish. A content page is a
  page that is no summary, both as Health has them. Batch refuses a missing
  index.md, log.md or wiki/, one of them or a page that is a reparse point, a
  history git cannot read, and, where any page is due, a content page it cannot
  read. The output is:
  - `due <n>, batch <n>`, alone where no page is due.
  - `page<tab><bytes><tab><page>` for each page of the batch.
  - `one-way<tab><page><tab><target>` for each one-way link from a page of the
    batch. A page with more than 50 lists its first 50 by name, and
    `more one-way links on this page: <n>` follows them.
  - `Pages read: <page> | <page>`, naming the whole batch. A lint records what
    it read by writing this line in its log.md entry, less any page it did not
    finish.

  Git holds the record: the `Pages read:` lines that commits with a subject
  opening `Lint:` added to log.md. A line in any other commit, or not committed,
  counts for nothing. A page is due where no such commit names it, or where a
  commit changed it that is neither the newest one naming it nor an ancestor of
  that one. A commit with a subject opening `Lint:` makes no page due, unless it
  has no parent. A commit with no parent, such as the edge of a shallow clone,
  names no page and changes every page it holds. A merge names no page, and
  changes a page only where the page differs from every one of its parents.
  Pages never read come first, by name, then the longest unread, and after all
  of these each page whose name prints with U+FFFD, since a lint cannot open
  it by the name printed. The batch ends before the first page that
  would bring it past 60 pages, 400 KB or 50 one-way links, and holds at least
  one page where any is due.

.PARAMETER Path
Required for PageDate and rejected by every other mode: the repo-relative path
of the page whose last-change date to report. It must be under wiki/ or
sources/, or be exactly index.md or log.md, and must exist on disk.

.PARAMETER Minutes
Optional for Live and rejected by every other mode: the width of the window in
whole minutes, 1 or more. Defaults to 30.

.PARAMETER Handle
Required for Changes and rejected by every other mode: the twelve-digit handle
of a file under sources/, as -What Pending or -What Sources prints it.

.PARAMETER Part
Optional for Changes and Health and rejected by every other mode: which part of
the output to print, 1 or more. Defaults to 1.

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Porcelain

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Unpushed

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What PageDate -Path 'wiki/acme-corp.md'

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Pending

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Sources

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Live

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Live -Minutes 60

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Changes -Handle '0123456789ab'

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Changes -Handle '0123456789ab' -Part 2

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Health

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Health -Part 2

.EXAMPLE
pwsh -NoProfile -File ./.claude/kb-status.ps1 -What Batch
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Porcelain', 'Unpushed', 'PageDate', 'Pending', 'Sources', 'Live', 'Changes', 'Health', 'Batch')]
    [string]$What,

    [string]$Path,

    [int]$Minutes = 30,

    [string]$Handle,

    [int]$Part = 1
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Git failures are surfaced by checking $LASTEXITCODE explicitly, so native
# command failures must not auto-throw and produce a stack trace.
$PSNativeCommandUseErrorActionPreference = $false

# Writes a single-line reason to stderr and stops with a non-zero exit code, so
# a refusal is legible to an unattended caller without a PowerShell stack trace.
function Stop-WithReason {
    param([string]$Reason)
    [Console]::Error.WriteLine("kb-status: $Reason")
    exit 1
}

# The handle of a file name: the first 12 lowercase hexadecimal digits of the
# SHA-256 digest of the name's UTF-8 bytes, with no byte-order mark, no case
# folding and no Unicode normalisation. It depends on the name alone, so a
# listing and a later call agree while the file keeps its name. The same
# function sits in kb-move.ps1 and kb-commit.ps1 byte for byte.
function Get-NameHandle {
    param([string]$Name)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $digest = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($Name))
    } finally {
        $sha.Dispose()
    }
    return -join ($digest[0..5] | ForEach-Object { $_.ToString('x2') })
}

# The most characters of a long output one part holds, its line ends counted. A
# headless run's Bash tool writes output past about 30,000 characters to a file
# outside the knowledge base, which the run must then read in further calls.
$partLimit = 24000

# Runs git and returns its exit code and its stdout as one UTF-8 string. The
# pipeline is not used, because it splits text at a lone carriage return, which
# would leave the rest of a document's line without the character that says
# whether it was added. Git's stderr is read and dropped, so a warning never
# reaches the caller. The program is resolved on PATH first, because a bare name
# would be looked for in the working directory before it.
#
# -NoRepository runs git in PowerShell's own folder with every GIT_ variable
# taken away, and with no user or system configuration or attributes. The
# ceiling stops git looking for a repository above that folder. It does not stop
# git using one rooted at the folder itself, which only a person who can write
# to PowerShell's install could put there. So git reads neither the knowledge
# base's configuration nor its attributes. That matters for a comparison of
# files on disk: git runs an attribute's clean filter over each one, and no
# option of git diff turns that off.
function Invoke-GitRead {
    param([string]$Arguments, [switch]$NoRepository)
    $gitCmd = Get-Command -Name 'git' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($null -eq $gitCmd) {
        Stop-WithReason 'git was not found on PATH.'
    }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $gitCmd.Source
    $psi.Arguments = $Arguments
    $psi.WorkingDirectory = $repoRoot
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = New-Object System.Text.UTF8Encoding($false)
    if ($NoRepository) {
        $psi.WorkingDirectory = $PSHOME
        foreach ($name in @($psi.EnvironmentVariables.Keys | Where-Object { $_ -like 'GIT_*' })) {
            $psi.EnvironmentVariables.Remove($name)
        }
        $psi.EnvironmentVariables['GIT_CONFIG_NOSYSTEM'] = '1'
        $psi.EnvironmentVariables['GIT_CONFIG_GLOBAL'] = 'NUL'
        $psi.EnvironmentVariables['GIT_ATTR_NOSYSTEM'] = '1'
        $psi.EnvironmentVariables['GIT_CEILING_DIRECTORIES'] = Split-Path -Parent $PSHOME
        $psi.Arguments = "-c core.attributesFile=NUL $Arguments"
    }
    $process = [System.Diagnostics.Process]::Start($psi)
    $stderrTask = $process.StandardError.ReadToEndAsync()
    $text = $process.StandardOutput.ReadToEnd()
    $null = $stderrTask.Result
    $process.WaitForExit()
    return [pscustomobject]@{ ExitCode = $process.ExitCode; Text = $text }
}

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

# The name of the revision git added last before the source's own adding commit,
# or last of all where the source is not committed, or $null where there is none.
# $Candidates holds the names of the document's other revisions on disk.
function Get-EarlierRevision {
    param([string]$Name, [System.Collections.Generic.HashSet[string]]$Candidates)
    if ($Candidates.Count -eq 0) {
        return $null
    }
    # The settings and options here undo the configuration that would change
    # which files are listed or start a program: a hidden root commit, a
    # followed rename, a signature check, a file-system monitor.
    $log = Invoke-GitRead '-c core.fsmonitor=false -c log.showRoot=true --no-optional-locks --no-pager log --no-show-signature --no-ext-diff --no-textconv --no-follow --no-renames --diff-filter=A --name-only -z --format=%H -- sources/'
    if ($log.ExitCode -ne 0) {
        Stop-WithReason 'git log over sources/ failed.'
    }
    # Newest commit first, one list of added names each. An entry that is not a
    # path under sources/ is the hash that opens the next commit.
    $commits = New-Object System.Collections.Generic.List[object]
    $own = -1
    foreach ($entry in $log.Text.Split([char]0)) {
        $entry = $entry.TrimStart("`n")
        if (-not $entry.StartsWith('sources/', [System.StringComparison]::Ordinal)) {
            $commits.Add((New-Object System.Collections.Generic.List[string]))
            continue
        }
        $added = $entry.Substring('sources/'.Length)
        $commits[$commits.Count - 1].Add($added)
        if ($own -lt 0 -and [string]::Equals($added, $Name, [System.StringComparison]::Ordinal)) {
            $own = $commits.Count - 1
        }
    }
    for ($i = $own + 1; $i -lt $commits.Count; $i++) {
        $last = $null
        foreach ($added in $commits[$i]) {
            if ($Candidates.Contains($added) -and [string]::CompareOrdinal($added, $last) -gt 0) {
                $last = $added
            }
        }
        if ($null -ne $last) {
            return $last
        }
    }
    return $null
}

# A file's words with one space between each two, or $null where the file is not
# text: it holds a NUL byte. Git looks for a NUL in the first 8,000 bytes alone
# and drops what follows a later one. Each byte is read as one Latin-1
# character, so words are equal only where their bytes are, in a file that is
# not UTF-8 too. The words are never printed. White space is the characters the
# comparison's word pattern leaves out. Git does not follow a link and a read
# here would, so a reparse point is refused before it is read.
function Get-FileWords {
    param([string]$FullPath)
    try {
        if (([System.IO.File]::GetAttributes($FullPath) -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            Stop-WithReason 'a revision under sources/ is a reparse point, such as a symbolic link; only plain files are compared.'
        }
        $bytes = [System.IO.File]::ReadAllBytes($FullPath)
    } catch {
        Stop-WithReason 'a file under sources/ could not be read.'
    }
    $text = [System.Text.Encoding]::GetEncoding(28591).GetString($bytes)
    if ($text.IndexOf([char]0) -ge 0) {
        return $null
    }
    return [regex]::Replace($text, '[\t-\r ]+', ' ').Trim(' ')
}

# The index at which to break a text at or before $Index, one earlier where the
# break would part the two halves of a character outside the basic plane.
function Get-BreakIndex {
    param([string]$Text, [int]$Index)
    if ([char]::IsHighSurrogate($Text[$Index - 1]) -and [char]::IsLowSurrogate($Text[$Index])) {
        return $Index - 1
    }
    return $Index
}

# Lines as an array of parts, each at most $partLimit characters with its line
# ends. A line too long for a part is broken across parts, and each later piece
# repeats its first character. No line gives one empty part.
function Split-IntoParts {
    param([System.Collections.Generic.List[string]]$Lines)
    $parts = New-Object System.Collections.Generic.List[string]
    $current = New-Object System.Text.StringBuilder
    foreach ($line in $Lines) {
        if ($current.Length -gt 0 -and $current.Length + $line.Length + 1 -gt $partLimit) {
            $parts.Add($current.ToString())
            $null = $current.Clear()
        }
        while ($line.Length + 1 -gt $partLimit) {
            $cut = Get-BreakIndex $line ($partLimit - 1)
            $parts.Add($line.Substring(0, $cut) + "`n")
            $line = $line.Substring(0, 1) + $line.Substring($cut)
        }
        $null = $current.Append($line).Append("`n")
    }
    $parts.Add($current.ToString())
    return $parts.ToArray()
}

# Prints the header and the part -Part names under its `part <n> of <m>` line, or
# the header alone where there is no part. A -Part past the last is refused.
function Write-PartedOutput {
    param([string]$Header, [string[]]$Parts)
    $partCount = [Math]::Max(1, $Parts.Count)
    if ($Part -gt $partCount) {
        Stop-WithReason "-Part $Part is past the last: the output has $partCount part(s)."
    }
    $output = "$Header`n"
    if ($Parts.Count -gt 0) {
        $output += "part $Part of $partCount`n" + $Parts[$Part - 1]
    }

    # The bytes go to stdout directly, so they are UTF-8 on both hosts
    # whatever the console's own encoding is.
    $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($output)
    $stdout = [Console]::OpenStandardOutput()
    $stdout.Write($bytes, 0, $bytes.Length)
    $stdout.Flush()
}

# The comparison of two files, from its first @@ line, as an array of parts. One
# empty part means the files hold the same words, and an empty array means one of
# them is not text.
function Get-ComparisonParts {
    param([string]$OldName, [string]$NewName)
    $oldFull = Join-Path $sourcesDir $OldName
    $newFull = Join-Path $sourcesDir $NewName
    $oldWords = Get-FileWords $oldFull
    $newWords = Get-FileWords $newFull
    if ($null -eq $oldWords -or $null -eq $newWords) {
        return @()
    }
    # Git runs outside the repository for the comparison itself, so whether an
    # attribute marks either file binary is asked here. This read runs no
    # program. A mark set solely through the configuration of a diff driver the
    # attribute names is not read. A Windows file name holds no quotation mark,
    # so the quotes around each name are enough.
    $attributes = Invoke-GitRead "-c core.fsmonitor=false --no-optional-locks check-attr -z diff -- `"sources/$OldName`" `"sources/$NewName`""
    if ($attributes.ExitCode -ne 0) {
        Stop-WithReason 'git check-attr over sources/ failed.'
    }
    # Three entries a file: its path, the attribute's name and its value.
    $values = $attributes.Text.Split([char]0)
    if ($values[2] -ceq 'unset' -or $values[5] -ceq 'unset') {
        return @()
    }
    if ([string]::Equals($oldWords, $newWords, [System.StringComparison]::Ordinal)) {
        return @('')
    }

    # A word is a run of anything but tab to carriage return and the space.
    # Git's [[:space:]] is not used, because it reads one byte at a time and
    # takes 0xA0, the second byte of an accented a, for white space.
    $wordPattern = "[^`t-`r ]+"
    $diff = Invoke-GitRead -NoRepository "-c core.longpaths=true -c core.autocrlf=false -c core.safecrlf=false --no-pager diff --no-index --no-ext-diff --no-textconv --no-color -U0 --word-diff=porcelain `"--word-diff-regex=$wordPattern`" -- `"$oldFull`" `"$newFull`""
    # Exit 1 is git's answer for two files that differ, and also for a file it
    # could not open, where it prints neither a comparison nor the binary line.
    $start = $diff.Text.IndexOf("`n@@", [System.StringComparison]::Ordinal)
    if ($diff.ExitCode -eq 1 -and $start -lt 0 -and $diff.Text.IndexOf("`nBinary files ", [System.StringComparison]::Ordinal) -ge 0) {
        return @()
    }
    if ($diff.ExitCode -ne 1 -or $start -lt 0) {
        Stop-WithReason "git diff of the two revisions gave no comparison, exit $($diff.ExitCode)."
    }

    # A reader can take a lone carriage return, U+0085, U+2028 or U+2029 for a
    # line end, and the words after it for a line of the comparison. Each prints
    # as the replacement character. Git prints a `~` line where a line of the
    # document ends, so a carriage return just before one belongs to a CRLF line
    # end and is kept.
    $text = [regex]::Replace($diff.Text.Substring($start + 1), '\r(?!\n~\n)|[\u0085\u2028\u2029]', [string][char]0xFFFD)

    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($line in $text.TrimEnd("`n").Split("`n")) {
        # Git adds an unchanged line of the document, as a heading, after the
        # positions a hunk line holds.
        if ($line.StartsWith('@@', [System.StringComparison]::Ordinal)) {
            $line = $line.Substring(0, $line.IndexOf('@@', 2) + 2)
        }
        if ($line.Length -gt 160 -and $line[0] -eq ' ') {
            $head = Get-BreakIndex $line 80
            $tail = Get-BreakIndex $line ($line.Length - 80)
            $line = $line.Substring(0, $head) + ' [...] ' + $line.Substring($tail)
        }
        $lines.Add($line)
    }
    return Split-IntoParts $lines
}

# The characters that could steer a terminal or break a line, the class
# kb-registry.ps1 defines under the same name.
$unsafeText = '[\p{Cc}\p{Cf}\u2028\u2029]|\uDB40[\uDC00-\uDC7F]'

# Text from a page or a file name as it may be printed. Each unsafe character
# becomes U+FFFD in place of being taken out, since the rest alone could spell
# the name of some other file.
function Get-PrintableText {
    param([string]$Text)
    return [regex]::Replace($Text, $unsafeText, [string][char]0xFFFD)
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
# link past its own paragraph, list item, heading or table row, with one
# exception: a block quote directly below a paragraph is not read as a new block,
# so a span can reach into its text. A target is <bracketed>, or holds no space
# and balanced parentheses, with a title allowed after it. Its length is bounded,
# which bounds the work an unclosed one costs, and the blanks before it are never
# given back, for the same reason.
#
# $fenceLead is what stands before a fence on its line, and $fenceInside what a
# later line opens with where it is still inside. They are built one quote at a
# time, for up to five, and a deeper fence is not read as one. Group quote<n> is
# the n-th quote mark. Group item<n> holds one capture for each character of the
# list markers before that mark, their blanks included, and item6 those after
# the last mark. A line is inside a list item where it is blank or its indent
# uses up those captures, a tab counting for up to four. A tab after a list marker
# is one capture, so it counts as one column there, and a later line indented less
# than that tab's real width is still read as inside the item. The indent is
# weighed in a negative lookahead, which puts the captures back for the next line.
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

# The targets of a markdown text's links, in order, each as the text spells it
# less its #anchor. A target that is an anchor alone, or opens http:, https: or
# mailto:, is left out.
function Get-LinkTargets {
    param([string]$Text)
    $targets = New-Object System.Collections.Generic.List[string]
    $open = 0
    $Text = $Text.Replace("`r`n", "`n")
    $match = $linkPattern.Match($Text)
    while ($match.Success) {
        $first = $Text[$match.Index]
        if ($first -eq '[') {
            $open++
        } elseif ($first -eq ']' -and $open -gt 0) {
            $open--
            if ($match.Length -gt 1) {
                $target = $match.Groups['target'].Value
                if ($target.IndexOf('#') -ge 0) {
                    # A # after a backslash is part of the name, not an anchor.
                    $target = [regex]::Match($target, '\A(?:\\[!-/:-@\[-`{-~]|[^#])*').Value
                }
                if ($target -ne '' -and $target -notmatch '^(?:https?|mailto):') {
                    $targets.Add($target)
                }
            }
        }
        $match = $match.NextMatch()
    }
    return , $targets
}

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

# The pages: every .md file directly under wiki/, by its path from the root.
# A missing or linked index.md, log.md or wiki/, and a page that is a reparse
# point, end the run.
function Get-WikiPages {
    $rootListing = Get-FolderListing ''
    foreach ($needed in @(@('index.md', 'file', 'index.md'), @('log.md', 'file', 'log.md'), @('wiki', 'folder', 'wiki/'))) {
        $listed = $null
        $kind = $null
        if ($rootListing.Spelling.TryGetValue($needed[0], [ref]$listed)) {
            $kind = $rootListing.Kinds[$listed]
        }
        if ($kind -eq 'link') {
            Stop-WithReason "$($needed[2]) is a reparse point, such as a symbolic link; only a plain one is read."
        }
        if ($kind -ne $needed[1]) {
            Stop-WithReason "$($needed[2]) does not exist."
        }
    }

    $pages = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
    $wikiKinds = (Get-FolderListing 'wiki').Kinds
    foreach ($name in $wikiKinds.Keys) {
        if (-not $name.EndsWith('.md', [System.StringComparison]::OrdinalIgnoreCase) -or $wikiKinds[$name] -eq 'folder') {
            continue
        }
        if ($wikiKinds[$name] -eq 'link') {
            Stop-WithReason 'a page under wiki/ is a reparse point, such as a symbolic link; only plain files are read.'
        }
        $null = $pages.Add("wiki/$name")
    }
    return , $pages
}

# The links of index.md, log.md or a page, in order: each target as the file
# spells it, with the Path and Exists Resolve-LinkTarget gives. $Folder is the
# file's own, and a target is resolved once a folder.
$resolvedLinks = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
function Get-FileLinks {
    param([string]$File, [string]$Folder)
    try {
        $text = [System.IO.File]::ReadAllText((Join-Path $repoRoot $File), [System.Text.Encoding]::UTF8)
    } catch {
        Stop-WithReason 'index.md, log.md or a page under wiki/ could not be read.'
    }
    $links = New-Object System.Collections.Generic.List[object]
    foreach ($target in (Get-LinkTargets $text)) {
        $link = $null
        if (-not $resolvedLinks.TryGetValue("$Folder|$target", [ref]$link)) {
            $result = Resolve-LinkTarget $Folder $target
            $link = [pscustomobject]@{ Target = $target; Path = $result.Path; Exists = $result.Exists }
            $resolvedLinks["$Folder|$target"] = $link
        }
        $links.Add($link)
    }
    return , $links
}

# The one-way links of each content page: the content pages it links that do not
# link it back, sorted by name. $PageLinks maps each page to the set of paths it
# links, and holds every content page.
function Get-OneWayLinks {
    param([System.Collections.Generic.Dictionary[string,object]]$PageLinks)
    $oneWay = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
    foreach ($page in $PageLinks.Keys) {
        if (Test-SummaryPage $page) {
            continue
        }
        $targets = New-Object System.Collections.Generic.List[string]
        foreach ($other in $PageLinks[$page]) {
            if ($PageLinks.ContainsKey($other) -and -not (Test-SummaryPage $other) -and -not $PageLinks[$other].Contains($page)) {
                $targets.Add($other)
            }
        }
        $targets.Sort([System.StringComparer]::Ordinal)
        $oneWay[$page] = $targets
    }
    return $oneWay
}

# The content pages a lint has still to read, in the order it takes them: those
# no lint has named, by name, then the rest by the commit that last named them,
# the oldest first, and by name within one commit.
#
# A page is named by a `Pages read:` line that a commit whose subject opens
# `Lint:` added to log.md. It is due where no commit names it, or where a commit
# changed it that is neither the newest one naming it nor an ancestor of that
# one. A `Lint:` commit with a parent makes no page due.
#
# A merge names nothing, since its lines came from another commit, and it changes
# a page only where the page differs from every parent. A page equal to one
# parent's came from that side, whose own commits say whether it is due. A commit
# with no parent names nothing and changes every page it holds, whatever its
# subject: it can be the edge of a shallow clone, where git shows the whole of
# log.md as added by it.
function Get-DuePages {
    param([string[]]$ContentPages)
    # The settings and options here undo the configuration that would change what
    # is listed or start a program, as in Get-EarlierRevision. --full-history and
    # --sparse keep git from leaving out a side branch or a commit.
    $log = '-c core.fsmonitor=false -c log.showRoot=true -c log.diffMerges=separate --no-optional-locks --no-pager log --topo-order --full-history --encoding=UTF-8 --no-color --no-show-signature --no-ext-diff --no-textconv --no-follow --no-renames --relative'
    $history = Invoke-GitRead "$log --sparse -m --name-only -z --format=%x01%H%x20%P%x01%s -- wiki/"
    if ($history.ExitCode -ne 0) {
        # Exit 1 is git's answer for a branch with no commit yet, where git log
        # fails and prints nothing.
        $head = Invoke-GitRead '--no-optional-locks rev-parse --quiet --verify HEAD'
        if ($head.ExitCode -ne 1) {
            Stop-WithReason 'git log over wiki/ failed.'
        }
    }

    # Newest commit first, and no commit before one of its descendants. The
    # changes are matched in any letter case, since git can hold a page in
    # another case than the disk does.
    $commits = New-Object System.Collections.Generic.List[object]
    $positions = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([System.StringComparer]::Ordinal)
    $changes = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($page in $ContentPages) {
        $changes[$page] = New-Object System.Collections.Generic.List[int]
    }
    $commit = $null
    $changed = $null
    # How many parents of the commit being read each page differs from. The count
    # is kept here because git's own list of such pages, log -c, ignores
    # --relative.
    $differs = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([System.StringComparer]::Ordinal)
    foreach ($entry in $history.Text.Split([char]0)) {
        if ($entry.Length -gt 0 -and $entry[0] -eq [char]1) {
            # A merge opens an entry for each of its parents.
            $fields = $entry.Split([char[]]@([char]1), 3)
            $ids = $fields[1].Trim().Split(' ')
            if (-not $positions.ContainsKey($ids[0])) {
                $commit = [pscustomobject]@{
                    Parents = @($ids | Select-Object -Skip 1)
                    IsLint  = $fields[2].StartsWith('Lint:', [System.StringComparison]::Ordinal)
                }
                $positions[$ids[0]] = $commits.Count
                $commits.Add($commit)
                $differs.Clear()
            }
        } elseif ($changes.TryGetValue($entry.TrimStart("`n"), [ref]$changed) -and (-not $commit.IsLint -or $commit.Parents.Count -eq 0)) {
            $count = 0
            $null = $differs.TryGetValue($entry.TrimStart("`n"), [ref]$count)
            $count++
            $differs[$entry.TrimStart("`n")] = $count
            if ($count -ge $commit.Parents.Count) {
                $changed.Add($commits.Count - 1)
            }
        }
    }

    # A name on a line is looked up among the names as Batch prints them, so a
    # page whose name holds an unsafe character can be named. A printed name two
    # pages share names neither.
    $printed = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([System.StringComparer]::Ordinal)
    foreach ($page in $ContentPages) {
        $name = Get-PrintableText $page
        $printed[$name] = $(if ($printed.ContainsKey($name)) { '' } else { $page })
    }
    # The position of the newest commit that names each page.
    $namedAt = New-Object 'System.Collections.Generic.Dictionary[string,int]' ([System.StringComparer]::Ordinal)
    if ($commits.Count -gt 0) {
        $entries = Invoke-GitRead "$log --min-parents=1 --max-parents=1 --fixed-strings --grep=Lint: --patch --unified=0 --text --format=%x01%H -- log.md"
        if ($entries.ExitCode -ne 0) {
            Stop-WithReason 'git log over log.md failed.'
        }
        # A line of a patch opens with +, - or another mark, so no text in log.md
        # can open a line with the character that opens a commit.
        foreach ($entry in [regex]::Split($entries.Text, '(?m)^\x01')) {
            $position = 0
            if (-not $positions.TryGetValue($entry.Split("`n")[0], [ref]$position) -or -not $commits[$position].IsLint) {
                continue
            }
            # A line the commit removed and wrote again is not its own. Git shows
            # one so where the commit changed only the line's ending, as it does
            # by writing below a last line that had none. Each removed line answers
            # for one added line, since the commit can also add its own line with
            # the same names.
            $removed = New-Object System.Collections.Generic.List[string]
            $lines = [regex]::Matches($entry, '(?m)^(?<mark>[-+])[ \t]*(?:(?:[-*+]|[0-9]{1,9}[.)])[ \t]+)?Pages read:(?<names>[^\n]*)')
            foreach ($line in $lines) {
                if ($line.Groups['mark'].Value -eq '-') {
                    $removed.Add($line.Groups['names'].Value.Trim())
                }
            }
            foreach ($line in $lines) {
                $names = $line.Groups['names'].Value.Trim()
                if ($line.Groups['mark'].Value -eq '-' -or $removed.Remove($names)) {
                    continue
                }
                foreach ($name in $names.Split('|')) {
                    $page = ''
                    if ($printed.TryGetValue($name.Trim(), [ref]$page) -and $page -ne '' -and
                        (-not $namedAt.ContainsKey($page) -or $position -lt $namedAt[$page])) {
                        $namedAt[$page] = $position
                    }
                }
            }
        }
    }

    # For each naming commit, whether each commit is that one or its ancestor.
    $covered = @{}
    # Each due page after eleven digits that sort it. The first is 1 for a page
    # whose name prints with U+FFFD. The lint skill opens no such page, so it
    # stays due, and ahead of the others it could fill every batch. The other ten
    # are a number, smaller the older the commit that named the page last, and
    # zero for a page never named.
    $due = New-Object System.Collections.Generic.List[string]
    foreach ($page in $ContentPages) {
        $last = $(if ((Get-PrintableText $page).IndexOf([char]0xFFFD) -lt 0) { '0' } else { '1' })
        if (-not $namedAt.ContainsKey($page)) {
            $due.Add("${last}0000000000$page")
            continue
        }
        $position = $namedAt[$page]
        if (-not $covered.ContainsKey($position)) {
            $reached = New-Object bool[] $commits.Count
            $reached[$position] = $true
            for ($i = $position; $i -lt $commits.Count; $i++) {
                if ($reached[$i]) {
                    foreach ($parent in $commits[$i].Parents) {
                        $reached[$positions[$parent]] = $true
                    }
                }
            }
            $covered[$position] = $reached
        }
        foreach ($change in $changes[$page]) {
            if (-not $covered[$position][$change]) {
                $due.Add($last + ($commits.Count - $position).ToString('D10') + $page)
                break
            }
        }
    }
    $due.Sort([System.StringComparer]::Ordinal)
    return @($due | ForEach-Object { $_.Substring(11) })
}

# The repo root is the parent of the .claude/ directory this script lives in.
$repoRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).ProviderPath

$pathSupplied = -not [string]::IsNullOrEmpty($Path)
$minutesSupplied = $PSBoundParameters.ContainsKey('Minutes')
$handleSupplied = -not [string]::IsNullOrEmpty($Handle)
$partSupplied = $PSBoundParameters.ContainsKey('Part')

switch ($What) {
    'Porcelain' {
        if ($pathSupplied) {
            Stop-WithReason 'Porcelain takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Porcelain takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Porcelain takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Porcelain takes no -Part.'
        }
        # git status can start the program core.fsmonitor names, and without
        # --no-optional-locks it writes the index, which fires a hook on an
        # index change.
        $status = & git -C $repoRoot -c core.fsmonitor=false --no-optional-locks status --porcelain
        if ($LASTEXITCODE -ne 0) {
            Stop-WithReason 'git status --porcelain failed.'
        }
        if ($null -ne $status) {
            Write-Output $status
        }
    }
    'Unpushed' {
        if ($pathSupplied) {
            Stop-WithReason 'Unpushed takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Unpushed takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Unpushed takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Unpushed takes no -Part.'
        }
        # Three states have nothing to compare and are not errors: a detached
        # HEAD, a branch with no commit yet and a branch with no configured
        # upstream. Each is reported as nothing only where git's answer names
        # it, and any other failed or empty answer stops. The reads run in this
        # order because each one's answer is plain only once the read before it
        # has passed. They go through Invoke-GitRead, which drops git's error
        # text without a PowerShell redirect: while $ErrorActionPreference is
        # Stop, Windows PowerShell 5.1 turns a redirected error line into a
        # terminating error.
        #
        # Exit 1 is a detached HEAD. A branch whose own ref git cannot read
        # fails with another code.
        $branch = Invoke-GitRead '--no-optional-locks symbolic-ref --quiet HEAD'
        if ($branch.ExitCode -eq 1) {
            exit 0
        }
        if ($branch.ExitCode -ne 0) {
            Stop-WithReason 'git could not read the current branch.'
        }
        # Exit 1 is a branch with no commit yet.
        $head = Invoke-GitRead '--no-optional-locks rev-parse --quiet --verify HEAD'
        if ($head.ExitCode -eq 1) {
            exit 0
        }
        if ($head.ExitCode -ne 0) {
            Stop-WithReason 'git could not read the last commit of this branch.'
        }
        # This fails both where no upstream is configured and where the
        # configured one has no readable ref. The second read tells them apart:
        # its line for the current branch opens with a * and then names the
        # configured upstream, whether or not its ref exists.
        $upstream = Invoke-GitRead '--no-optional-locks rev-parse --quiet --verify @{u}'
        if ($upstream.ExitCode -ne 0) {
            $configured = Invoke-GitRead '--no-optional-locks for-each-ref "--format=%(HEAD)%(upstream)" refs/heads/'
            if (($configured.ExitCode -ne 0) -or ($configured.Text -cnotmatch '(?m)^\*')) {
                Stop-WithReason 'git could not read the upstream of this branch.'
            }
            if ($configured.Text -cmatch '(?m)^\*[^\r\n]') {
                Stop-WithReason 'the upstream configured for this branch has no readable ref here, so its unpushed commits cannot be read.'
            }
            exit 0
        }
        $unpushed = Invoke-GitRead '--no-optional-locks log --oneline @{u}..HEAD'
        if ($unpushed.ExitCode -ne 0) {
            Stop-WithReason 'git log @{u}..HEAD failed.'
        }
        # The commits are printed from a second run in the pipeline, which hands
        # on git's bytes in the console's own code page. The text read above is
        # decoded as UTF-8, and printing it would change a subject that is not
        # ASCII on a console with another code page. The redirect drops git's
        # error text. It is safe under Windows PowerShell 5.1 because
        # $ErrorActionPreference is Continue for this one call, so an error line
        # from git does not terminate the script. The exit code decides.
        if ($unpushed.Text -ne '') {
            $savedPreference = $ErrorActionPreference
            try {
                $ErrorActionPreference = 'Continue'
                $commits = & git -C $repoRoot log --oneline '@{u}..HEAD' 2>$null
            }
            finally {
                $ErrorActionPreference = $savedPreference
            }
            if ($LASTEXITCODE -ne 0) {
                Stop-WithReason 'git log @{u}..HEAD failed.'
            }
            Write-Output $commits
        }
    }
    'PageDate' {
        if ($minutesSupplied) {
            Stop-WithReason 'PageDate takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'PageDate takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'PageDate takes no -Part.'
        }
        if (-not $pathSupplied) {
            Stop-WithReason 'PageDate requires -Path.'
        }
        if ([System.IO.Path]::IsPathRooted($Path)) {
            Stop-WithReason "path must be repo-relative, not rooted: $Path"
        }
        if ($Path -like '*..*') {
            Stop-WithReason "path must not contain '..': $Path"
        }
        if ($Path.Contains(':')) {
            Stop-WithReason "path must not contain ':': $Path"
        }
        $normalized = $Path -replace '\\', '/'
        $inScope = ($normalized -eq 'index.md') -or
                   ($normalized -eq 'log.md') -or
                   ($normalized -like 'sources/*') -or
                   ($normalized -like 'wiki/*')
        if (-not $inScope) {
            Stop-WithReason "path is outside the readable set (sources/, wiki/, index.md, log.md): $Path"
        }
        $full = Join-Path $repoRoot $Path
        if (-not (Test-Path -LiteralPath $full)) {
            Stop-WithReason "path does not exist on disk: $Path"
        }

        # The path is passed as its own argument after --, never interpolated
        # into a string, so a name cannot be read as an option or a pathspec.
        $date = & git -C $repoRoot log -1 --format=%as -- $Path
        if ($LASTEXITCODE -ne 0) {
            Stop-WithReason "git log for $Path failed."
        }
        if ($null -ne $date) {
            Write-Output $date
        }
    }
    'Pending' {
        if ($pathSupplied) {
            Stop-WithReason 'Pending takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Pending takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Pending takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Pending takes no -Part.'
        }
        $inboxDir = Join-Path $repoRoot 'inbox'
        if (-not (Test-Path -LiteralPath $inboxDir -PathType Container)) {
            Stop-WithReason 'inbox/ does not exist.'
        }
        # The handle leads so a reader splitting on the tab finds it at a fixed
        # position. A Windows file name cannot hold a tab, so the three columns
        # are unambiguous.
        $items = @(Get-ChildItem -LiteralPath $inboxDir -File | Where-Object { $_.Name -ne '.gitkeep' })
        foreach ($item in $items) {
            Write-Output ("{0}`t{1}`t{2}" -f (Get-NameHandle $item.Name), $item.Length, $item.Name)
        }
    }
    'Sources' {
        if ($pathSupplied) {
            Stop-WithReason 'Sources takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Sources takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Sources takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Sources takes no -Part.'
        }
        $sourcesDir = Join-Path $repoRoot 'sources'
        if (-not (Test-Path -LiteralPath $sourcesDir -PathType Container)) {
            Stop-WithReason 'sources/ does not exist.'
        }
        # The Pending columns over sources/, read from the same file list
        # kb-commit.ps1 -SourceHandle resolves a handle against, so a handle
        # printed here names the file that call commits.
        $items = @(Get-ChildItem -LiteralPath $sourcesDir -File | Where-Object { $_.Name -ne '.gitkeep' })
        foreach ($item in $items) {
            Write-Output ("{0}`t{1}`t{2}" -f (Get-NameHandle $item.Name), $item.Length, $item.Name)
        }
    }
    'Live' {
        if ($pathSupplied) {
            Stop-WithReason 'Live takes no -Path.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Live takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Live takes no -Part.'
        }
        if ($Minutes -lt 1) {
            Stop-WithReason "-Minutes must be 1 or more: $Minutes"
        }

        # -z keeps every path unquoted and unescaped, and --untracked-files=all
        # lists an untracked file by its own path, where the default collapses a
        # new folder into one directory entry whose time is the folder's. The
        # output is read as UTF-8 so a non-ASCII path resolves on disk; a host
        # with no console to set keeps its default encoding, and the console's
        # encoding is put back afterward. --no-optional-locks keeps the read from
        # taking index.lock while another run commits, and from writing the index,
        # which fires a hook on an index change. git status can start the program
        # core.fsmonitor names, so that setting is off.
        $savedEncoding = $null
        try {
            $savedEncoding = [Console]::OutputEncoding
            [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
        } catch { }
        try {
            $status = & git -C $repoRoot -c core.fsmonitor=false --no-optional-locks status --porcelain -z --untracked-files=all
            $gitExit = $LASTEXITCODE
        } finally {
            if ($null -ne $savedEncoding) {
                try { [Console]::OutputEncoding = $savedEncoding } catch { }
            }
        }
        if ($gitExit -ne 0) {
            Stop-WithReason 'git status --porcelain failed.'
        }

        # Each entry is `XY path`. A rename or copy is followed by one more
        # entry holding its origin, which is skipped: the new path is the one
        # that exists on disk.
        $entries = @((@($status) -join "`n") -split "`0" | Where-Object { $_ -ne '' })
        $now = [DateTime]::UtcNow
        $live = New-Object System.Collections.Generic.List[object]
        for ($i = 0; $i -lt $entries.Count; $i++) {
            $entry = $entries[$i]
            if ($entry.Length -lt 4) {
                continue
            }
            if ($entry.Substring(0, 2) -cmatch '[RC]') {
                $i++
            }
            $relative = $entry.Substring(3)
            if ($relative.StartsWith('inbox/', [System.StringComparison]::Ordinal)) {
                continue
            }

            # A deleted path has no file to read. The lookup is guarded rather
            # than pre-tested, so a file removed between the status read and
            # this read is skipped the same way and never throws.
            try {
                $item = Get-Item -LiteralPath (Join-Path $repoRoot $relative) -Force -ErrorAction Stop
            } catch {
                continue
            }
            if ($item.PSIsContainer) {
                continue
            }
            $elapsed = $now - $item.LastWriteTimeUtc
            $whole = [int][Math]::Max(0, [Math]::Floor($elapsed.TotalMinutes))
            if ($whole -lt $Minutes) {
                $live.Add([pscustomobject]@{ Ticks = $elapsed.Ticks; Minutes = $whole; Path = $relative })
            }
        }
        foreach ($row in @($live | Sort-Object -Property @{ Expression = 'Ticks'; Descending = $true }, @{ Expression = 'Path'; Descending = $false })) {
            Write-Output ("{0}`t{1}" -f $row.Minutes, $row.Path)
        }
    }
    'Changes' {
        if ($pathSupplied) {
            Stop-WithReason 'Changes takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Changes takes no -Minutes.'
        }
        if (-not $handleSupplied) {
            Stop-WithReason 'Changes requires -Handle.'
        }
        if ($Part -lt 1) {
            Stop-WithReason "-Part must be 1 or more: $Part"
        }
        # The handle resolves as kb-commit.ps1 -SourceHandle resolves one. The
        # shape is checked before the directory is read, so a value that is not
        # a handle is refused as such whatever the tree holds.
        if ($Handle -cnotmatch '^[0-9a-f]{12}\z') {
            Stop-WithReason 'Handle must be twelve lowercase hexadecimal digits, as kb-status.ps1 -What Pending or -What Sources prints it.'
        }
        $sourcesDir = Join-Path $repoRoot 'sources'
        if (-not (Test-Path -LiteralPath $sourcesDir -PathType Container)) {
            Stop-WithReason 'sources/ does not exist.'
        }
        $names = @(Get-ChildItem -LiteralPath $sourcesDir -File | Where-Object { $_.Name -ne '.gitkeep' } | ForEach-Object { $_.Name })
        $matched = @($names | Where-Object { (Get-NameHandle $_) -ceq $Handle })
        if ($matched.Count -eq 0) {
            Stop-WithReason "no file under sources/ has the handle $Handle."
        }
        if ($matched.Count -gt 1) {
            Stop-WithReason "more than one file under sources/ has the handle $Handle."
        }
        $source = $matched[0]

        $previous = $null
        $key = Get-RevisionKey $source
        if ($null -ne $key) {
            $candidates = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
            foreach ($name in $names) {
                if ([string]::Equals((Get-RevisionKey $name), $key, [System.StringComparison]::Ordinal)) {
                    $null = $candidates.Add($name)
                }
            }
            $null = $candidates.Remove($source)
            $previous = Get-EarlierRevision $source $candidates
        }

        # The settings refuse the Read tool some files by the shape of their
        # names, such as *.pem, so only the two endings no such rule names are
        # compared and this mode is no way round them.
        $parts = @()
        if ($null -eq $previous) {
            $header = 'no earlier revision'
        } else {
            $header = "previous: sources/$previous"
            if ($source -notmatch '\.(md|txt)$') {
                $header += "`nnot text: no comparison"
            } else {
                $parts = @(Get-ComparisonParts $previous $source)
                if ($parts.Count -eq 0) {
                    $header += "`nnot text: no comparison"
                } elseif ($parts[0] -eq '') {
                    $header += "`nno changed words"
                    $parts = @()
                }
            }
        }
        Write-PartedOutput $header $parts
    }
    'Health' {
        if ($pathSupplied) {
            Stop-WithReason 'Health takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Health takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Health takes no -Handle.'
        }
        if ($Part -lt 1) {
            Stop-WithReason "-Part must be 1 or more: $Part"
        }
        $pages = Get-WikiPages

        # The kinds in the order they print. A set holds each line once.
        $findings = [ordered]@{}
        foreach ($kind in @('missing', 'dead', 'duplicate', 'orphan', 'broken')) {
            $findings[$kind] = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
        }
        $indexed = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
        $linked = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
        # The pages each page links, itself left out.
        $pageLinks = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)

        foreach ($file in @('index.md', 'log.md') + @($pages)) {
            $folder = ''
            $others = $null
            if ($pages.Contains($file)) {
                $folder = 'wiki'
                $others = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
                $pageLinks[$file] = $others
            }
            foreach ($link in (Get-FileLinks $file $folder)) {
                if (-not $link.Exists) {
                    if ($file -ceq 'index.md' -and $null -ne $link.Path -and $link.Path.StartsWith('wiki/', [System.StringComparison]::Ordinal)) {
                        $null = $findings['dead'].Add("dead`t$(Get-PrintableText $link.Target)")
                    } else {
                        $null = $findings['broken'].Add("broken`t$(Get-PrintableText $file)`t$(Get-PrintableText $link.Target)")
                    }
                } elseif ($pages.Contains($link.Path)) {
                    if ($null -ne $others) {
                        if (-not [string]::Equals($link.Path, $file, [System.StringComparison]::Ordinal)) {
                            $null = $others.Add($link.Path)
                            $null = $linked.Add($link.Path)
                        }
                    } elseif ($file -ceq 'index.md' -and -not $indexed.Add($link.Path)) {
                        $null = $findings['duplicate'].Add("duplicate`t$(Get-PrintableText $link.Path)")
                    }
                }
            }
        }

        foreach ($page in $pages) {
            if (-not $indexed.Contains($page)) {
                $null = $findings['missing'].Add("missing`t$(Get-PrintableText $page)")
                if (-not $linked.Contains($page)) {
                    $null = $findings['orphan'].Add("orphan`t$(Get-PrintableText $page)")
                }
            }
        }
        $oneWay = 0
        foreach ($targets in (Get-OneWayLinks $pageLinks).Values) {
            $oneWay += $targets.Count
        }

        $lines = New-Object System.Collections.Generic.List[string]
        $summary = "pages $($pages.Count)"
        foreach ($kind in $findings.Keys) {
            $summary += ", $kind $($findings[$kind].Count)"
            $sorted = [string[]]@($findings[$kind])
            [System.Array]::Sort($sorted, [System.StringComparer]::Ordinal)
            $lines.AddRange($sorted)
        }
        $parts = @()
        if ($lines.Count -gt 0) {
            $parts = @(Split-IntoParts $lines)
        }
        Write-PartedOutput "$summary, one-way $oneWay" $parts
    }
    'Batch' {
        if ($pathSupplied) {
            Stop-WithReason 'Batch takes no -Path.'
        }
        if ($minutesSupplied) {
            Stop-WithReason 'Batch takes no -Minutes.'
        }
        if ($handleSupplied) {
            Stop-WithReason 'Batch takes no -Handle.'
        }
        if ($partSupplied) {
            Stop-WithReason 'Batch takes no -Part.'
        }
        $contentPages = @((Get-WikiPages) | Where-Object { -not (Test-SummaryPage $_) })
        $due = @(Get-DuePages $contentPages)

        $pageLinks = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([System.StringComparer]::Ordinal)
        if ($due.Count -gt 0) {
            foreach ($page in $contentPages) {
                $others = New-Object System.Collections.Generic.HashSet[string] (, [System.StringComparer]::Ordinal)
                foreach ($link in (Get-FileLinks $page 'wiki')) {
                    if ($link.Exists) {
                        $null = $others.Add($link.Path)
                    }
                }
                $pageLinks[$page] = $others
            }
        }
        $oneWayLinks = Get-OneWayLinks $pageLinks

        # The batch stops before the first page that would bring it past a limit,
        # and its first page is taken whatever its size.
        $pageLimit = 60
        $byteLimit = 400KB
        $linkLimit = 50
        $names = New-Object System.Collections.Generic.List[string]
        $pageLines = New-Object System.Collections.Generic.List[string]
        $linkLines = New-Object System.Collections.Generic.List[string]
        $byteCount = 0
        $linkCount = 0
        foreach ($page in $due) {
            $bytes = (New-Object System.IO.FileInfo (Join-Path $repoRoot $page)).Length
            $targets = $oneWayLinks[$page]
            $byteCount += $bytes
            $linkCount += $targets.Count
            if ($names.Count -gt 0 -and ($names.Count -eq $pageLimit -or $byteCount -gt $byteLimit -or $linkCount -gt $linkLimit)) {
                break
            }
            $name = Get-PrintableText $page
            $names.Add($name)
            $pageLines.Add("page`t$bytes`t$name")
            for ($i = 0; $i -lt [Math]::Min($targets.Count, $linkLimit); $i++) {
                $linkLines.Add("one-way`t$name`t$(Get-PrintableText $targets[$i])")
            }
            if ($targets.Count -gt $linkLimit) {
                $linkLines.Add("more one-way links on this page: $($targets.Count - $linkLimit)")
            }
        }
        $output = @("due $($due.Count), batch $($names.Count)") + $pageLines + $linkLines
        if ($names.Count -gt 0) {
            $output += "Pages read: $($names -join ' | ')"
        }
        Write-PartedOutput ($output -join "`n") @()
    }
}

exit 0
