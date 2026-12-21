# Runs one persona's keeper from the installed personas plugin rather than from a repository
# checkout. This is the script the fleet supervisor starts per enabled roster entry when the
# AgentFleet task runs bin/Start-InstalledFleet.ps1, which bin/Register-PersonaTasks.ps1 points it
# at when run with -LauncherRoot, under Windows PowerShell 5.1:
#
#   powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File <LauncherRoot>\Start-InstalledPersona.ps1 -Name <n> [-Roster <path>] [-EnvFile <path>]
#
# Registration first copies this file into the launcher root, a folder outside the plugin folder,
# the marketplace and the plugin cache, so the path the fleet supervisor starts is one no plugin
# update moves. It copies bin/installed-plugin-functions.ps1 beside it, which this script
# dot-sources for the record lookup and the snapshot. A fleet supervisor running from a snapshot
# under this folder keeps both copies current: once in each run, after its first minute, it
# replaces each one whose bytes differ from its own build's (bin/Start-Fleet.ps1), and each keeper
# start after that runs the replaced file. At each start the
# script reads the installed plugin's record from installed_plugins.json, copies that version's
# plugin folder into <LauncherRoot>\runtime\<version> unless the snapshot is already there, and runs
# the snapshot's bin\Start-Persona.ps1 with -Name, -Roster and -EnvFile, exiting with its exit code.
# A claude-sdk persona can run another snapshot instead, as the wait below says.
#
# The keeper runs from the snapshot rather than from the cache folder for two reasons. The cache
# folder is named for one version, so a keeper started from it keeps that version after an update.
# And Claude Code's cache cleanup may remove a folder no longer installed, while bash reads a running
# supervise.sh from disk as it goes. Nothing removes a snapshot. Each version's snapshot is its own
# folder, so the supervisor path in the
# keeper's command line names the version, and a keeper never adopts a supervisor of another one
# (Open-KeeperLiveSupervisor in bin/Start-Persona.ps1 matches on the full command line).
#
# A claude-sdk persona waits on a build whose Agent SDK the machine holds. Where the roster entry
# named -Name carries engine claude-sdk, the script reads the pin from the installed build's
# sdk\package.json and asks Test-AgentSdkPresent whether the machine holds that version where the
# persona's child (plugins/personas/sdk/child.mjs) would load it, under the SDK root that
# AGENTIC_SDK_DIR names, or the default root where it is unset or empty. Where the machine does not,
# and Get-RunnableSdkSnapshot finds a snapshot under <LauncherRoot>\runtime whose own pin the
# machine holds, the script takes the snapshot created last among them. That snapshot need not be
# older than the installed build: after the install record is moved back to an older version, it can
# be a newer one. The script writes one FALLBACK line naming the persona, the installed version,
# its pin, the version it runs in its place and step 7.6 of docs/client-sandbox.md, which installs
# the pinned version. The pin is written only in the form x.y.z of digits, and any other pin text
# as a fixed marker. It then writes its START line naming that version and runs that snapshot's
# keeper. It takes no snapshot of the installed version and changes no snapshot. The persona moves
# to the installed build at its keeper's first start after the pinned version is installed. Where
# no snapshot qualifies, where the entry carries no engine or another one, where the roster cannot
# be read or holds no entry for the persona, and where the installed build holds no
# sdk\package.json, the start goes on as for any other persona, and a claude-sdk child that cannot
# load its pin refuses the start naming the SDK folder it read. An installed sdk\package.json that
# exists but cannot be read or names no pin counts as a version the machine lacks and takes the
# search, since the child refuses that build too. So does a pin not of the form x.y.z, which is
# stricter than the child, as Test-AgentSdkPresent says. One pin file the child refuses reads here:
# a sdk\package.json opening with a UTF-8 byte-order mark. ReadAllText strips the mark, so the
# script reads the pin, while the child's JSON.parse refuses the file. Where that pin is present,
# the script runs the installed build and the child refuses the start.
#
# A new plugin version reaches a persona at its keeper's next start. A reboot brings one, and so
# does every requested restart: the keeper ends on it and the fleet supervisor starts the persona
# again through this script (bin/Start-Persona.ps1 says when the keeper launches the supervisor
# again itself instead). A supervisor the keeper launches again after a fault keeps the path the
# keeper started with. Where the keeper restarts while an older version's supervisor is still
# alive, the new supervisor waits at its pre-launch gate, exits 2 on GATE TIMEOUT, and the keeper
# relaunches it after the base delay (keeper-functions.ps1, the exit-2 row) until the old
# supervisor has ended. Stop the old one the way the README's stop procedure says to move the
# persona over at once.
#
# The fleet supervisor starts up to five keepers in one tick, and bin/Start-InstalledFleet.ps1
# takes its own snapshot under the same runtime root, so several launchers can build one snapshot at
# the same moment. Install-PluginSnapshot (bin/installed-plugin-functions.ps1) copies into a
# temporary folder per process and renames it into place, so one copy wins and the others use it.
#
# A copy is renamed into place only when it holds every file the fleet supervisor, the keeper and
# the supervisor need ($InstalledPluginRequiredFiles in the shared functions file), so an install
# folder Claude Code has not finished writing never becomes a version's snapshot. A temporary copy
# left by a launcher that was killed mid-copy is removed by a later start once it is an hour old,
# far longer than any copy takes.
#
# A refusal (a missing shared functions file, an unreadable or missing record, a version that
# cannot name a folder, an install folder with no keeper in it, an incomplete copy, a copy that
# fails) is one line in <LauncherRoot>\launcher.log and exit 1, since a keeper the fleet supervisor
# starts has no console. The fleet supervisor reads an exit inside 60 seconds of the start as a
# quick exit and starts the keeper again after its backoff delay (bin/Start-Fleet.ps1).
[CmdletBinding()]
param(
    # Required. Checked in the body rather than marked Mandatory, for the reason
    # bin/Start-Persona.ps1 gives: a Mandatory prompt under a scheduled task hangs the run.
    [string]$Name,
    [string]$Roster = 'D:/personas/fleet.json',
    [string]$EnvFile = 'D:/personas/keeper.env',
    # The installed plugin id whose version the keeper runs. AGENTIC_MARKETPLACE in
    # bin/agentic-common.sh names the same marketplace.
    [string]$PluginId = 'personas@applefeld',
    # The Claude Code configuration folder holding plugins\installed_plugins.json. CLAUDE_CONFIG_DIR
    # overrides it for Claude Code itself, so it overrides it here too.
    [string]$ConfigDir
)

$script:Utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$script:LogPath = Join-Path $PSScriptRoot 'launcher.log'
# Write-LauncherLog tries one append this many times, with this wait between two tries, so the
# waits together come to 1.9 seconds.
$script:LogAppendTries = 20
$script:LogAppendWaitMs = 100

<#
.SYNOPSIS
Appends one timestamped line to launcher.log as UTF-8 without a byte-order mark.

.DESCRIPTION
An append that throws is tried again after $script:LogAppendWaitMs, up to $script:LogAppendTries
tries, and only a line still unwritten after the last try goes to stderr, the only other channel the
launcher has. The fleet supervisor starts several keepers in one tick and each one's launcher appends
to this one file, so one launcher can find it held by another for the length of that one's append.
A try that finds the file held throws before it writes, so a retry after it never writes a line
twice. A line keeps the time of its first try, so a line that lands on a later try can sit below
another launcher's later line. An error that does not clear, such as a launcher root this account
cannot write, spends the whole bound before its stderr line. A failed append never stops the start.
The log is not rotated: it takes one line per keeper start, and two on a start that falls back to
another snapshot (FALLBACK, then START), so it grows by a few lines per boot and one or two per
requested restart.
#>
function Write-LauncherLog {
    param([Parameter(Mandatory)][string]$Text)
    $stamp = [DateTime]::UtcNow.ToString('o', [System.Globalization.CultureInfo]::InvariantCulture)
    for ($try = 1; ; $try++) {
        try {
            [System.IO.File]::AppendAllText($script:LogPath, "$stamp $Text" + [Environment]::NewLine, $script:Utf8NoBom)
            return
        } catch {
            if ($try -ge $script:LogAppendTries) {
                [Console]::Error.WriteLine("Start-InstalledPersona: could not append to '$script:LogPath': $($_.Exception.Message)")
                return
            }
            Start-Sleep -Milliseconds $script:LogAppendWaitMs
        }
    }
}

<#
.SYNOPSIS
Logs a refusal, writes it to stderr and exits 1.
#>
function Stop-LauncherWithError {
    param([Parameter(Mandatory)][string]$Text)
    Write-LauncherLog "ERROR $Text"
    [Console]::Error.WriteLine("Start-InstalledPersona: $Text")
    exit 1
}

if ([string]::IsNullOrWhiteSpace($Name)) {
    Stop-LauncherWithError '-Name is required.'
}
if ([string]::IsNullOrWhiteSpace($ConfigDir)) {
    $ConfigDir = $env:CLAUDE_CONFIG_DIR
    if ([string]::IsNullOrWhiteSpace($ConfigDir)) { $ConfigDir = Join-Path $env:USERPROFILE '.claude' }
}
$listPath = Join-Path (Join-Path $ConfigDir 'plugins') 'installed_plugins.json'

# Get-InstalledPluginRecord, Install-PluginSnapshot, Remove-StaleTempCopies, Read-JsonFileString,
# Test-AgentSdkPresent and Get-RunnableSdkSnapshot live in the shared functions file registration
# copies beside this one.
$sharedFunctions = Join-Path $PSScriptRoot 'installed-plugin-functions.ps1'
if (-not (Test-Path -LiteralPath $sharedFunctions -PathType Leaf)) {
    Stop-LauncherWithError "$Name`: the shared functions file '$sharedFunctions' is missing; re-run the registration to install it"
}
. "$sharedFunctions"

try {
    $record = Get-InstalledPluginRecord -Path $listPath -Id $PluginId
} catch {
    Stop-LauncherWithError "$Name`: $($_.Exception.Message)"
}
if (-not (Test-Path -LiteralPath (Join-Path $record.InstallPath 'bin\Start-Persona.ps1') -PathType Leaf)) {
    Stop-LauncherWithError "$Name`: '$PluginId' $($record.Version) at '$($record.InstallPath)' holds no bin\Start-Persona.ps1"
}
$runtimeRoot = Join-Path $PSScriptRoot 'runtime'
Remove-StaleTempCopies -RuntimeRoot $runtimeRoot

# The wait for a claude-sdk persona, before the installed version's snapshot is taken. The roster is
# read here rather than through bin/keeper-functions.ps1, as the JSON array of entries the keeper
# reads, and the entry is the first whose name matches -Name ignoring case, as the keeper matches
# it. The name and engine keys are matched ignoring case, as the keeper's property lookup matches
# them, and each must be carried by exactly one property. The engine value must be exactly
# claude-sdk. Every failure in this block, a shared functions file from a build without these
# functions among them, leaves $fallback empty, so the start goes on as below.
$fallback = $null
$installedPin = $null
try {
    $isSdkEntry = $false
    $rosterJson = Get-Content -LiteralPath $Roster -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    foreach ($entry in @($rosterJson | ForEach-Object { $_ })) {
        if ($entry -isnot [System.Management.Automation.PSCustomObject]) { continue }
        $entryName = @($entry.PSObject.Properties | Where-Object { [string]::Equals($_.Name, 'name', [System.StringComparison]::OrdinalIgnoreCase) })
        if ($entryName.Count -ne 1 -or $entryName[0].Value -isnot [string] -or
            -not [string]::Equals($entryName[0].Value, $Name, [System.StringComparison]::OrdinalIgnoreCase)) { continue }
        $entryEngine = @($entry.PSObject.Properties | Where-Object { [string]::Equals($_.Name, 'engine', [System.StringComparison]::OrdinalIgnoreCase) })
        $isSdkEntry = $entryEngine.Count -eq 1 -and $entryEngine[0].Value -is [string] -and
            [string]::Equals($entryEngine[0].Value, 'claude-sdk', [System.StringComparison]::Ordinal)
        break
    }
    $installedPinFile = [System.IO.Path]::Combine($record.InstallPath, 'sdk\package.json')
    if ($isSdkEntry -and [System.IO.File]::Exists($installedPinFile)) {
        $installedPin = Read-JsonFileString -Path $installedPinFile -Keys @('dependencies', '@anthropic-ai/claude-agent-sdk')
        if (-not (Test-AgentSdkPresent -Pin $installedPin)) {
            $fallback = Get-RunnableSdkSnapshot -RuntimeRoot $runtimeRoot
        }
    }
} catch {
    $fallback = $null
}
if ($fallback) {
    $fallbackVersion = [System.IO.Path]::GetFileName($fallback)
    # The pin reaches the log only in the form x.y.z of digits, so no pin text can carry a line
    # break or a field of its own into launcher.log.
    $pinText = if ($null -eq $installedPin) { '(unreadable)' }
        elseif ($installedPin -cmatch '\A[0-9]+\.[0-9]+\.[0-9]+\z') { $installedPin }
        else { '(not-x.y.z)' }
    Write-LauncherLog "FALLBACK $Name $PluginId installed=$($record.Version) pin=$pinText running=$fallbackVersion $fallback - the machine does not hold Agent SDK $pinText where the child loads it, so the persona runs $fallbackVersion until step 7.6 of docs/client-sandbox.md installs the pinned version"
    Write-LauncherLog "START $Name $PluginId $fallbackVersion scope=$($record.Scope) $fallback"
    $global:LASTEXITCODE = 0
    & (Join-Path $fallback 'bin\Start-Persona.ps1') -Name $Name -Roster $Roster -EnvFile $EnvFile
    exit $LASTEXITCODE
}

try {
    $snapshot = Install-PluginSnapshot -InstallPath $record.InstallPath -Version $record.Version -RuntimeRoot $runtimeRoot
} catch {
    Stop-LauncherWithError "$Name`: snapshot of '$($record.InstallPath)' failed: $($_.Exception.Message)"
}

Write-LauncherLog "START $Name $PluginId $($record.Version) scope=$($record.Scope) $snapshot"
$global:LASTEXITCODE = 0
& (Join-Path $snapshot 'bin\Start-Persona.ps1') -Name $Name -Roster $Roster -EnvFile $EnvFile
exit $LASTEXITCODE
