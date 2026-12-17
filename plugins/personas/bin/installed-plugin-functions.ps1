# The installed-plugin pieces the four launchers, the fleet supervisor and the three registration
# scripts share. Each of the eight dot-sources this file from its own folder:
#
#   . "$PSScriptRoot\installed-plugin-functions.ps1"
#
# bin/Register-PersonaTasks.ps1, bin/Register-OrphanSweepTask.ps1 and bin/Register-ManagerTask.ps1
# read it from the plugin's bin folder, and with -LauncherRoot, which the third always takes, each
# copies it into the launcher root beside its launchers, where bin/Start-InstalledFleet.ps1,
# bin/Start-InstalledPersona.ps1, bin/Start-InstalledOrphanSweep.ps1 and
# bin/Start-InstalledManager.ps1 read it at every start. bin/Start-Fleet.ps1 reads the copy in its
# own snapshot's bin folder, and only where the fleet launcher gave it the four values that turn
# its new-build check on. Once it
# has run a minute, the fleet supervisor also replaces the launcher root's copy where its bytes
# differ from its own build's. The running fleet launcher reads the record through the copy it
# loaded at the task's start, and the fleet supervisor reads it through its own build's copy, so a
# change to which record or version Get-InstalledPluginRecord returns can meet the launcher's
# NO-MOVE rule on its first move: where the launcher's copy still names the version the fleet
# supervisor was given, the launcher holds the running build until the task's next start.
# The file is written to Windows PowerShell 5.1, since every task
# action runs the System32 powershell.exe. It defines variables and functions and runs nothing else.

# The folders a plugin update replaces, written once: a plugins\marketplaces or plugins\cache
# segment pair under either separator, matched in a path that carries a segment after it, so a
# folder whose name merely starts with marketplaces or cache is no match. The registration scripts
# test the paths a task action would name against it.
$PluginInstallFolderPattern = '(?i)[\\/]plugins[\\/](marketplaces|cache)[\\/]'

# What a copy must hold before it becomes a snapshot: the fleet supervisor, the keeper, their
# functions, the supervisor, the supervisor's shared helpers and the plugin manifest. The fleet
# launcher and the persona launcher build their snapshots under one runtime root, one folder per
# version, so a copy either of them makes must hold what both run from it.
$InstalledPluginRequiredFiles = @(
    'bin\Start-Fleet.ps1',
    'bin\Start-Persona.ps1',
    'bin\keeper-functions.ps1',
    'bin\supervise.sh',
    'bin\agentic-common.sh',
    '.claude-plugin\plugin.json'
)

# How old a leftover temporary copy must be before a start removes it.
$InstalledPluginStaleTempAge = [TimeSpan]::FromHours(1)

<#
.SYNOPSIS
Returns the install path and version installed_plugins.json records for one plugin id.

.DESCRIPTION
The file maps each plugin id to an array of install records, one per scope. The user-scope record
is taken where there is one, since that is the scope a fleet machine installs the plugin at, and the
first record otherwise. The version becomes a folder name under
the launchers' runtime root, so it must start with a letter, digit, underscore or hyphen,
hold only those and dots after that, and not end in a dot, which Windows drops from a folder name. A
reserved device name (CON, PRN, AUX, NUL, COM1 to COM9, LPT1 to LPT9), with or without an extension,
is refused too. Every refusal is a throw. The persona and orphan sweep launchers catch it, log it
and exit 1, and so does the fleet launcher on its first pass; on a later pass the fleet launcher
falls back to the version that ran before, and the fleet supervisor logs it and keeps running.
#>
function Get-InstalledPluginRecord {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string]$Id)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "installed plugin list '$Path' does not exist"
    }
    try {
        $parsed = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    } catch {
        throw "installed plugin list '$Path' could not be read: $($_.Exception.Message)"
    }
    $property = $null
    if ($null -ne $parsed.plugins) { $property = $parsed.plugins.PSObject.Properties[$Id] }
    if ($null -eq $property) {
        throw "installed plugin list '$Path' has no record for '$Id'"
    }
    $records = @($property.Value)
    $record = @($records | Where-Object { $_.scope -eq 'user' }) | Select-Object -First 1
    if ($null -eq $record) { $record = $records | Select-Object -First 1 }
    $installPath = [string]$record.installPath
    $version = [string]$record.version
    if ([string]::IsNullOrWhiteSpace($installPath)) {
        throw "the '$Id' record in '$Path' carries no installPath"
    }
    if ($version -notmatch '\A[A-Za-z0-9_-][A-Za-z0-9._-]*\z' -or $version.EndsWith('.') -or
        $version -match '\A(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?\z') {
        throw "the '$Id' record in '$Path' carries version '$version', which cannot name a folder"
    }
    return @{ InstallPath = $installPath; Version = $version; Scope = [string]$record.scope }
}

<#
.SYNOPSIS
Returns the snapshot folder for one plugin version, copying it from the install folder first where
it is not there yet.

.DESCRIPTION
The copy goes to a temporary folder named for this process and is renamed into place, so a reader
never sees a half-copied snapshot. The rename is atomic on one volume, so where several launchers
build one snapshot at the same moment, one copy wins, and a rename that loses finds the snapshot
present, discards its own copy and returns the winner's. A copy missing a file
$InstalledPluginRequiredFiles names is discarded and refused as incomplete, so an install folder
Claude Code has not finished writing never becomes a version's snapshot. A snapshot already present
is used as it stands, since an install folder is written once per version and never changed
afterward.
#>
function Install-PluginSnapshot {
    param(
        [Parameter(Mandatory)][string]$InstallPath,
        [Parameter(Mandatory)][string]$Version,
        [Parameter(Mandatory)][string]$RuntimeRoot
    )
    $snapshot = Join-Path $RuntimeRoot $Version
    if (Test-Path -LiteralPath $snapshot -PathType Container) { return $snapshot }
    [void][System.IO.Directory]::CreateDirectory($RuntimeRoot)
    $temp = Join-Path $RuntimeRoot ".$Version.$PID.tmp"
    try {
        if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction Stop }
        Copy-Item -LiteralPath $InstallPath -Destination $temp -Recurse -Force -ErrorAction Stop
        $missing = @($InstalledPluginRequiredFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $temp $_) -PathType Leaf) })
        if ($missing.Count -gt 0) {
            throw "the install folder is incomplete, missing $($missing -join ', ')"
        }
        try {
            [System.IO.Directory]::Move($temp, $snapshot)
        } catch {
            if (-not (Test-Path -LiteralPath $snapshot -PathType Container)) { throw }
            Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
        }
    } catch {
        Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
        throw
    }
    return $snapshot
}

<#
.SYNOPSIS
Removes temporary copies under the runtime root that are older than $InstalledPluginStaleTempAge.

.DESCRIPTION
A launcher killed mid-copy leaves its temporary copy behind. Only folders named the way
Install-PluginSnapshot names its temporary copies are touched, and only once they are old enough,
far longer than any copy takes, that no live copy can still be writing them. A removal that fails
is left for a later start.
#>
function Remove-StaleTempCopies {
    param([Parameter(Mandatory)][string]$RuntimeRoot)
    if (-not (Test-Path -LiteralPath $RuntimeRoot -PathType Container)) { return }
    $cutoff = [DateTime]::UtcNow - $InstalledPluginStaleTempAge
    foreach ($dir in @(Get-ChildItem -LiteralPath $RuntimeRoot -Directory -Force -ErrorAction SilentlyContinue)) {
        if ($dir.Name -like '.*.tmp' -and $dir.LastWriteTimeUtc -lt $cutoff) {
            Remove-Item -LiteralPath $dir.FullName -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}
