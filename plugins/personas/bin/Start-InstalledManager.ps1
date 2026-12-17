# Runs the proven-done manager loop from a copy of the installed personas plugin, and starts it
# again where it ends. This is the script the KitManager task runs, under Windows PowerShell 5.1:
#
#   powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File <LauncherRoot>\Start-InstalledManager.ps1 -LauncherRoot <folder> [-Dir <folder>] [-ConfigDir <folder>] [-PluginId <id>]
#
# bin/Register-ManagerTask.ps1 copies this file and bin/installed-plugin-functions.ps1, which it
# dot-sources for the record lookup and the copy, into the launcher root, a folder outside the
# plugin cache, so the task's action names one path no plugin update moves. The copy here follows
# a new build only when the operator runs the registration again; the fleet supervisor does not
# keep it current.
#
# The launcher works in steps and repeats from step 1 where a step says so.
#
# 1. It reads stop.json in -Dir. A file whose "by" is not "launcher" is the operator's off: the
#    launcher logs "switched off" and exits 0. A file whose "by" is "launcher" is a move that was
#    cut short, and the launcher deletes it.
# 2. It reads the installed plugin's record with Get-InstalledPluginRecord and takes that version's
#    copy with Install-PluginSnapshot under <LauncherRoot>\runtime. It needs manager\loop.mjs in the
#    copy and node on the PATH. A missing record, copy, file or node is one ERROR line and exit 1,
#    and the task's next trigger tries again. This step deletes no folder, since a loop that
#    outlived an earlier launcher can still run a check from an older copy.
# 3. It starts node <copy>\manager\loop.mjs --dir <Dir> with no shell and no window, with the copy
#    as its working folder, and appends the child's standard output and standard error to
#    <LauncherRoot>\manager.log. Before the start, a manager.log over 1 MB becomes manager.log.old.
# 4. While the child runs, it reads the record again every 60 seconds. At the first read, with the
#    child still running, it deletes the temporary copies Remove-StaleTempCopies finds stale and
#    every other version folder under the runtime folder: a child that met another manager would
#    have exited 3 at once, so the child still running is the one manager. A loop the heartbeat
#    missed can still work in an older copy, so each folder is first renamed to .<name>.<pid>.del,
#    and a folder Windows refuses to rename stays. That keeps a copy a loop works in, as every loop
#    a launcher starts does; a loop started by hand from another working folder is not kept. A
#    delete that fails is logged, stops nothing, and is tried again at a later launcher's first
#    read. Where the record names another version and no stop.json exists, it writes stop.json, by
#    "launcher", through a temporary file it renames.
# 5. When the child ends: exit 0 beside a stop.json by "launcher" deletes the file and repeats from
#    step 1 at once; exit 0 beside any other stop.json logs "switched off" and exits 0; exit 3, the
#    loop's code for another manager already running, writes a stop.json by "launcher" where none
#    exists, so that loop ends after its pass and a later trigger takes over, and exits 0. Any
#    other end, exit 0 with no stop.json among them, waits and repeats from step 1. The wait is 60
#    seconds, doubles at each such end to at most 1800, and returns to 60 after a child that ran
#    3600 seconds or more, the figures of bin/Start-InstalledFleet.ps1.
#
# The launcher never ends a running child. It asks the loop to end only through stop.json, which
# the loop reads between passes, so a check in flight finishes on the build that started it.
#
# Each line of the launcher's own goes to <LauncherRoot>\manager-launcher.log with a time, since a
# scheduled task gives standard error no console.
[CmdletBinding()]
param(
    # The folder this script was copied to, which holds the logs and the runtime copies.
    [Parameter(Mandatory)][string]$LauncherRoot,
    # The Claude Code configuration folder holding plugins\installed_plugins.json. CLAUDE_CONFIG_DIR
    # overrides it for Claude Code itself, so it overrides it here too.
    [string]$ConfigDir,
    # The installed plugin id whose manager runs.
    [string]$PluginId = 'personas@applefeld',
    # The record's folder, handed to the loop as --dir and read for stop.json.
    [string]$Dir,
    # Multiplies the 60 second read of step 4 and the waits of step 5, and nothing else. Exists so
    # the suite can run the steps in seconds; a task never passes it.
    [ValidateRange(0.001, 1.0)]
    [double]$WaitScale = 1.0
)

$script:Utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$script:LogPath = Join-Path $LauncherRoot 'manager-launcher.log'
$script:ChildLogPath = Join-Path $LauncherRoot 'manager.log'
$script:RuntimeRoot = Join-Path $LauncherRoot 'runtime'
$script:ChildLogLimitBytes = 1MB
$script:ReadIntervalSeconds = 60
$script:WaitBaseSeconds = 60
$script:WaitMaxSeconds = 1800
$script:WaitResetRunSeconds = 3600
# The loop's exit code where another manager's heartbeat is fresh (plugins/personas/manager/loop.mjs).
$script:AnotherManagerExitCode = 3

<#
.SYNOPSIS
Appends one timestamped line to manager-launcher.log as UTF-8 without a byte-order mark.
#>
function Write-LauncherLog {
    param([Parameter(Mandatory)][string]$Text)
    $stamp = [DateTime]::UtcNow.ToString('o', [System.Globalization.CultureInfo]::InvariantCulture)
    try {
        [System.IO.File]::AppendAllText($script:LogPath, "$stamp $Text" + [Environment]::NewLine, $script:Utf8NoBom)
    } catch {
        [Console]::Error.WriteLine("Start-InstalledManager: could not append to '$script:LogPath': $($_.Exception.Message)")
    }
}

<#
.SYNOPSIS
Logs a refusal, writes it to stderr and exits 1.
#>
function Stop-LauncherWithError {
    param([Parameter(Mandatory)][string]$Text)
    Write-LauncherLog "ERROR $Text"
    [Console]::Error.WriteLine("Start-InstalledManager: $Text")
    exit 1
}

<#
.SYNOPSIS
Quotes one argument for a child's command line the way CreateProcess parsing reads it back.

.DESCRIPTION
The rule of ConvertTo-NativeArgument in bin/keeper-functions.ps1, which this launcher cannot load,
since its root holds only the shared functions file. An argument with no space, tab or quote passes
as written; otherwise backslashes before a quote and at the end are doubled and the whole is quoted.
#>
function ConvertTo-ChildArgument {
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Text)
    if ($Text.Length -gt 0 -and $Text -notmatch '[\s"]') { return $Text }
    $escaped = $Text -replace '(\\*)"', '$1$1\"'
    $escaped = $escaped -replace '(\\+)$', '$1$1'
    return '"' + $escaped + '"'
}

<#
.SYNOPSIS
Returns the "by" of stop.json in -Dir: $null where no file exists, '' where it cannot be read.
#>
function Read-StopBy {
    if (-not (Test-Path -LiteralPath $script:StopPath -PathType Leaf)) { return $null }
    try {
        $parsed = Get-Content -LiteralPath $script:StopPath -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
        if ($null -ne $parsed -and $parsed.by -is [string]) { return $parsed.by }
    } catch { }
    return ''
}

<#
.SYNOPSIS
Writes stop.json by "launcher" through a temporary file it renames, where no stop.json exists.

.DESCRIPTION
The rename refuses an existing target, so a file the operator writes at the same moment is kept.
A write that fails is logged and stops nothing.
#>
function Write-LauncherStop {
    param([Parameter(Mandatory)][string]$Why)
    $temp = Join-Path $Dir ".stop.$PID.tmp"
    try {
        [void][System.IO.Directory]::CreateDirectory($Dir)
        $at = [DateTime]::UtcNow.ToString('o', [System.Globalization.CultureInfo]::InvariantCulture)
        [System.IO.File]::WriteAllText($temp, '{ "v": 1, "by": "launcher", "at": "' + $at + '" }', $script:Utf8NoBom)
        [System.IO.File]::Move($temp, $script:StopPath)
        Write-LauncherLog "STOP asked by launcher: $Why"
    } catch {
        Write-LauncherLog "STOP not written ($Why): $($_.Exception.Message)"
        try { [System.IO.File]::Delete($temp) } catch { }
    }
}

<#
.SYNOPSIS
Moves every line a child stream has finished into manager.log, and keeps a read pending.

.DESCRIPTION
State holds the reader, its pending ReadLineAsync task and whether the stream has ended. A finished
read is appended and the next is started, so the child never blocks on a full pipe.
#>
function Receive-ChildLines {
    param([Parameter(Mandatory)][hashtable]$State)
    while (-not $State.Done -and $State.Task.IsCompleted) {
        $line = $null
        try { $line = $State.Task.Result } catch { $State.Done = $true; break }
        if ($null -eq $line) { $State.Done = $true; break }
        try {
            [System.IO.File]::AppendAllText($script:ChildLogPath, $line + [Environment]::NewLine, $script:Utf8NoBom)
        } catch { }
        $State.Task = $State.Reader.ReadLineAsync()
    }
}

if ([string]::IsNullOrWhiteSpace($ConfigDir)) {
    $ConfigDir = $env:CLAUDE_CONFIG_DIR
    if ([string]::IsNullOrWhiteSpace($ConfigDir)) { $ConfigDir = Join-Path $env:USERPROFILE '.claude' }
}
if ([string]::IsNullOrWhiteSpace($Dir)) { $Dir = Join-Path (Join-Path $env:USERPROFILE '.claude') 'proven-done' }
$script:ListPath = Join-Path (Join-Path $ConfigDir 'plugins') 'installed_plugins.json'
$script:StopPath = Join-Path $Dir 'stop.json'

# Get-InstalledPluginRecord and Install-PluginSnapshot live in the shared functions file
# registration copies beside this one.
$sharedFunctions = Join-Path $PSScriptRoot 'installed-plugin-functions.ps1'
if (-not (Test-Path -LiteralPath $sharedFunctions -PathType Leaf)) {
    Stop-LauncherWithError "the shared functions file '$sharedFunctions' is missing; re-run the registration to install it"
}
. "$sharedFunctions"

$waitSeconds = $script:WaitBaseSeconds
while ($true) {
    # Step 1.
    $stopBy = Read-StopBy
    if ($null -ne $stopBy) {
        if ($stopBy -ne 'launcher') {
            Write-LauncherLog "switched off: stop.json in '$Dir' is not the launcher's"
            exit 0
        }
        try {
            [System.IO.File]::Delete($script:StopPath)
            Write-LauncherLog "deleted the launcher's own stop.json left from a move"
        } catch {
            Stop-LauncherWithError "the launcher's stop.json in '$Dir' could not be deleted: $($_.Exception.Message)"
        }
    }

    # Step 2.
    try {
        $record = Get-InstalledPluginRecord -Path $script:ListPath -Id $PluginId
    } catch {
        Stop-LauncherWithError $_.Exception.Message
    }
    try {
        $copy = Install-PluginSnapshot -InstallPath $record.InstallPath -Version $record.Version -RuntimeRoot $script:RuntimeRoot
    } catch {
        Stop-LauncherWithError "copy of '$($record.InstallPath)' failed: $($_.Exception.Message)"
    }
    $loopScript = Join-Path $copy 'manager\loop.mjs'
    if (-not (Test-Path -LiteralPath $loopScript -PathType Leaf)) {
        Stop-LauncherWithError "'$PluginId' $($record.Version) copy '$copy' holds no manager\loop.mjs"
    }
    $node = @(Get-Command -Name 'node' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($node.Count -eq 0) {
        Stop-LauncherWithError "node was not found on the PATH"
    }

    # Step 3.
    try {
        if ((Test-Path -LiteralPath $script:ChildLogPath -PathType Leaf) -and
            (Get-Item -LiteralPath $script:ChildLogPath).Length -gt $script:ChildLogLimitBytes) {
            Move-Item -LiteralPath $script:ChildLogPath -Destination "$($script:ChildLogPath).old" -Force -ErrorAction Stop
        }
    } catch {
        Write-LauncherLog "manager.log could not be renamed: $($_.Exception.Message)"
    }
    $info = New-Object System.Diagnostics.ProcessStartInfo
    $info.FileName = $node[0].Source
    $info.Arguments = (@($loopScript, '--dir', $Dir) | ForEach-Object { ConvertTo-ChildArgument $_ }) -join ' '
    $info.WorkingDirectory = $copy
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true
    $info.StandardOutputEncoding = $script:Utf8NoBom
    $info.StandardErrorEncoding = $script:Utf8NoBom
    try {
        $child = [System.Diagnostics.Process]::Start($info)
    } catch {
        Stop-LauncherWithError "node could not start '$loopScript': $($_.Exception.Message)"
    }
    # Its input is closed at once, so the loop reads end of input rather than the launcher's own.
    try { $child.StandardInput.Close() } catch { }
    Write-LauncherLog "START $PluginId $($record.Version) pid=$($child.Id) from '$copy'"
    $streams = @(
        @{ Reader = $child.StandardOutput; Task = $child.StandardOutput.ReadLineAsync(); Done = $false },
        @{ Reader = $child.StandardError; Task = $child.StandardError.ReadLineAsync(); Done = $false }
    )

    # Step 4.
    $clock = [System.Diagnostics.Stopwatch]::StartNew()
    $readEveryMs = [Math]::Max(1, [Math]::Round($script:ReadIntervalSeconds * 1000 * $WaitScale))
    $nextReadMs = $readEveryMs
    $firstRead = $true
    while (-not $child.WaitForExit(100)) {
        foreach ($stream in $streams) { Receive-ChildLines -State $stream }
        if ($clock.ElapsedMilliseconds -lt $nextReadMs) { continue }
        $nextReadMs += $readEveryMs
        if ($firstRead) {
            $firstRead = $false
            Remove-StaleTempCopies -RuntimeRoot $script:RuntimeRoot
            foreach ($folder in @(Get-ChildItem -LiteralPath $script:RuntimeRoot -Directory -Force -ErrorAction SilentlyContinue)) {
                if ([string]::Equals($folder.FullName.TrimEnd('\'), $copy.TrimEnd('\'), [StringComparison]::OrdinalIgnoreCase)) { continue }
                if ($folder.Name -like '.*.tmp') { continue }
                # Windows refuses to rename a folder a live process works in, and a loop works in
                # its copy, so a refused rename keeps a copy that an older loop still runs from.
                $retired = $folder.FullName
                if ($folder.Name -notlike '.*.del') {
                    $retired = Join-Path $script:RuntimeRoot ".$($folder.Name).$PID.del"
                    try {
                        [System.IO.Directory]::Move($folder.FullName, $retired)
                    } catch {
                        Write-LauncherLog "the older copy '$($folder.FullName)' could not be renamed and stays: $($_.Exception.GetType().Name): $($_.Exception.Message)"
                        continue
                    }
                }
                try {
                    Remove-Item -LiteralPath $retired -Recurse -Force -ErrorAction Stop
                    Write-LauncherLog "deleted the older copy '$($folder.FullName)'"
                } catch {
                    Write-LauncherLog "the older copy '$retired' could not be deleted: $($_.Exception.Message)"
                }
            }
        }
        $current = $null
        try { $current = Get-InstalledPluginRecord -Path $script:ListPath -Id $PluginId } catch { }
        if ($null -ne $current -and $current.Version -ne $record.Version -and $null -eq (Read-StopBy)) {
            Write-LauncherStop "the plugin list names $($current.Version), and $($record.Version) runs"
        }
    }

    # Step 5. The streams are drained to their end, bounded, since a process the loop started can
    # still hold them open.
    $child.WaitForExit()
    $code = $child.ExitCode
    $ranSeconds = $clock.Elapsed.TotalSeconds
    $drain = [System.Diagnostics.Stopwatch]::StartNew()
    while ($drain.ElapsedMilliseconds -lt 5000 -and @($streams | Where-Object { -not $_.Done }).Count -gt 0) {
        foreach ($stream in $streams) {
            if (-not $stream.Done) { try { [void]$stream.Task.Wait(200) } catch { } }
            Receive-ChildLines -State $stream
        }
    }
    $child.Dispose()
    $ran = $ranSeconds.ToString('0.0', [System.Globalization.CultureInfo]::InvariantCulture)
    Write-LauncherLog "EXIT $PluginId $($record.Version) code=$code after $ran s"

    if ($ranSeconds -ge $script:WaitResetRunSeconds) { $waitSeconds = $script:WaitBaseSeconds }
    $stopBy = Read-StopBy
    if ($code -eq 0 -and $stopBy -eq 'launcher') {
        try {
            [System.IO.File]::Delete($script:StopPath)
        } catch {
            Stop-LauncherWithError "the launcher's stop.json in '$Dir' could not be deleted: $($_.Exception.Message)"
        }
        Write-LauncherLog "MOVE the loop ended on the launcher's stop.json; starting again"
        continue
    }
    if ($code -eq 0 -and $null -ne $stopBy) {
        Write-LauncherLog "switched off: the loop ended on a stop.json that is not the launcher's"
        exit 0
    }
    if ($code -eq $script:AnotherManagerExitCode) {
        if ($null -eq $stopBy) {
            Write-LauncherStop "another manager runs and no launcher watches it for a new build"
        }
        Write-LauncherLog "another manager runs; this launcher ends and a later trigger takes over"
        exit 0
    }
    Write-LauncherLog "RESTART $PluginId $($record.Version) exit $code; starting again in $waitSeconds s"
    Start-Sleep -Milliseconds ([int][Math]::Round($waitSeconds * 1000 * $WaitScale))
    $waitSeconds = [Math]::Min($waitSeconds * 2, $script:WaitMaxSeconds)
}
