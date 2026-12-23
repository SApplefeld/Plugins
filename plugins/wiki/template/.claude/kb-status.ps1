#Requires -Version 5.1
<#
.SYNOPSIS
Reports read-only status about a knowledge base repo: working-tree state,
unpushed commits, a page's last-change date, the inbox listing, the dirty
paths touched within a recent window, or the words a revision of a source
changed.

.DESCRIPTION
The only read-only git access a knowledge base session has. Raw git is denied
by the permission allowlist, so this helper exposes exactly the git reads the
skills need, plus an inbox listing, and nothing else. Each mode validates
its own arguments and writes plain text to stdout. It only reads: it moves
nothing, writes nothing, and commits nothing.

.PARAMETER What
The read to perform. One of:
- Porcelain: the working tree's status in `git status --porcelain` form.
- Unpushed: the commits on the current branch not yet on its upstream. A branch
  with no configured upstream reports nothing.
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
Optional for Changes and rejected by every other mode: which part of the
comparison to print, 1 or more. Defaults to 1.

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
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Porcelain', 'Unpushed', 'PageDate', 'Pending', 'Sources', 'Live', 'Changes')]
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

# The most characters of a comparison one part holds, its line ends counted. A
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

    $parts = New-Object System.Collections.Generic.List[string]
    $current = New-Object System.Text.StringBuilder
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
        $status = & git -C $repoRoot status --porcelain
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
        # A branch with no configured upstream is not an error: there is simply
        # nothing to compare against, so report nothing and stop cleanly.
        & git -C $repoRoot rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>$null | Out-Null
        if ($LASTEXITCODE -ne 0) {
            exit 0
        }
        $commits = & git -C $repoRoot log --oneline '@{u}..HEAD'
        if ($LASTEXITCODE -ne 0) {
            Stop-WithReason 'git log @{u}..HEAD failed.'
        }
        if ($null -ne $commits) {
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
        # taking index.lock while another run commits.
        $savedEncoding = $null
        try {
            $savedEncoding = [Console]::OutputEncoding
            [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
        } catch { }
        try {
            $status = & git -C $repoRoot --no-optional-locks status --porcelain -z --untracked-files=all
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
            $header = "previous: sources/$previous`n"
            if ($source -notmatch '\.(md|txt)$') {
                $header += 'not text: no comparison'
            } else {
                $parts = @(Get-ComparisonParts $previous $source)
                if ($parts.Count -eq 0) {
                    $header += 'not text: no comparison'
                } elseif ($parts[0] -eq '') {
                    $header += 'no changed words'
                    $parts = @()
                }
            }
        }
        $partCount = [Math]::Max(1, $parts.Count)
        if ($Part -gt $partCount) {
            Stop-WithReason "-Part $Part is past the last: the output has $partCount part(s)."
        }
        $output = "$header`n"
        if ($parts.Count -gt 0) {
            $output = "${header}part $Part of $partCount`n" + $parts[$Part - 1]
        }

        # The bytes go to stdout directly, so they are UTF-8 on both hosts
        # whatever the console's own encoding is.
        $bytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($output)
        $stdout = [Console]::OpenStandardOutput()
        $stdout.Write($bytes, 0, $bytes.Length)
        $stdout.Flush()
    }
}

exit 0
