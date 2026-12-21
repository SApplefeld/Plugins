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
# Test-AgentSdkPresent and Get-RunnableSdkSnapshot serve the persona launcher alone, which runs the
# snapshot created last whose pin the machine holds for a claude-sdk persona whose installed build
# pins an Agent SDK version the machine does not hold. The file is written to Windows PowerShell
# 5.1, since every task action runs the System32 powershell.exe. It defines variables and functions
# and runs nothing else.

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

# The SDK root a claude-sdk persona's child reads when AGENTIC_SDK_DIR is unset or empty, the
# default plugins/personas/sdk/child.mjs names.
$AgentSdkDefaultRoot = 'C:\Program Files\SandboxSetup\agent-sdk'

<#
.SYNOPSIS
Returns the string a JSON file holds under a path of keys, or $null.

.DESCRIPTION
Each key is matched by an ordinal comparison against exactly one property of an object, as the
child's lookup matches it in JavaScript, since a PowerShell property lookup ignores case and -ceq
compares by culture, which reads a key holding a soft hyphen as the plain key. The value at the end
of the path must be a string that is not empty. A file that does not read or parse, a level that is
not an object, a key no property or more than one property carries, and a value of another type each
return $null. The parse error of Windows PowerShell 5.1 prints the whole input, so it is never shown.
#>
function Read-JsonFileString {
    param([Parameter(Mandatory)][string]$Path, [Parameter(Mandatory)][string[]]$Keys)
    try {
        $value = ConvertFrom-Json -InputObject ([System.IO.File]::ReadAllText($Path)) -ErrorAction Stop
        foreach ($key in $Keys) {
            if ($value -isnot [System.Management.Automation.PSCustomObject]) { return $null }
            $found = @($value.PSObject.Properties | Where-Object { [string]::Equals($_.Name, $key, [System.StringComparison]::Ordinal) })
            if ($found.Count -ne 1) { return $null }
            $value = $found[0].Value
        }
        if ($value -is [string] -and $value.Length -gt 0) { return $value }
    } catch {
        return $null
    }
    return $null
}

<#
.SYNOPSIS
Tells whether the machine holds one pinned Agent SDK version where a claude-sdk persona's child
would load it.

.DESCRIPTION
Applies the child's rule (plugins/personas/sdk/child.mjs) and no wider. The SDK root is
AGENTIC_SDK_DIR where it is set and not empty, else $AgentSdkDefaultRoot. The SDK version folder is
<SDK root>\<pin>, and the pin names it only in the form x.y.z of digits, so no other pin text
reaches a path. Where the SDK version folder holds
node_modules\@anthropic-ai\claude-agent-sdk\package.json as a file, that file alone is read.
Otherwise the SDK root's file at the same place is read. Returns $true only where the file read
names the pin as its version, compared ordinally. A pin of any other form, and any read that fails,
return $false. That is stricter than the child, which reads the SDK root for such a pin: the
launcher then counts the pin absent and may run another build. AGENTIC_SDK_DIR is read from the
environment of the process that asks. The persona launcher's keeper and the child under it inherit
that environment, and the keeper's env file cannot set the variable ($script:KeeperEnvAllowlist in
bin/keeper-functions.ps1), so the launcher and the child read one SDK root where AGENTIC_SDK_DIR is
a full path. The function has three limits. A relative AGENTIC_SDK_DIR resolves against each
process's own working folder. ReadAllText, under Read-JsonFileString, accepts a UTF-8 byte-order
mark that the child's JSON.parse refuses. So an SDK package.json opening with one reads present
here, and a pin file (sdk\package.json) opening with one yields its pin to the persona launcher's
read of the installed build and to Get-RunnableSdkSnapshot, where the child refuses that build's
start. And a snapshot taken before the SDK version folder rule carries a child that reads the SDK
root alone, so Get-RunnableSdkSnapshot can call such a snapshot runnable where its pin sits only in
an SDK version folder.
#>
function Test-AgentSdkPresent {
    param([string]$Pin)
    try {
        if ([string]::IsNullOrEmpty($Pin) -or -not ($Pin -cmatch '\A[0-9]+\.[0-9]+\.[0-9]+\z')) { return $false }
        $root = $env:AGENTIC_SDK_DIR
        if ([string]::IsNullOrEmpty($root)) { $root = $AgentSdkDefaultRoot }
        $packageJson = 'node_modules\@anthropic-ai\claude-agent-sdk\package.json'
        $file = [System.IO.Path]::Combine([System.IO.Path]::Combine($root, $Pin), $packageJson)
        if (-not [System.IO.File]::Exists($file)) { $file = [System.IO.Path]::Combine($root, $packageJson) }
        $version = Read-JsonFileString -Path $file -Keys @('version')
        return ($null -ne $version -and [string]::Equals($version, $Pin, [System.StringComparison]::Ordinal))
    } catch {
        return $false
    }
}

<#
.SYNOPSIS
Returns the snapshot under the runtime root that a claude-sdk persona can run on this machine, or
$null.

.DESCRIPTION
A candidate is a folder directly under the runtime root whose name does not open with a dot, so no
temporary copy Install-PluginSnapshot is still writing, that holds bin\Start-Persona.ps1 and
sdk\package.json, and whose pin, read from that sdk\package.json, Test-AgentSdkPresent accepts. The
candidate created last is returned, by the folder's creation time, which Install-PluginSnapshot sets
when it copies the version and its rename keeps. The folder name comes from the directory listing,
never from a file's content. Nothing is created, changed or removed. A runtime root that does not
exist, or a listing that fails, returns $null.
#>
function Get-RunnableSdkSnapshot {
    param([Parameter(Mandatory)][string]$RuntimeRoot)
    try {
        if (-not [System.IO.Directory]::Exists($RuntimeRoot)) { return $null }
        $candidates = @(Get-ChildItem -LiteralPath $RuntimeRoot -Directory -Force -ErrorAction Stop | Where-Object {
            -not $_.Name.StartsWith('.', [System.StringComparison]::Ordinal) -and
            [System.IO.File]::Exists([System.IO.Path]::Combine($_.FullName, 'bin\Start-Persona.ps1')) -and
            (Test-AgentSdkPresent -Pin (Read-JsonFileString -Path ([System.IO.Path]::Combine($_.FullName, 'sdk\package.json')) -Keys @('dependencies', '@anthropic-ai/claude-agent-sdk')))
        })
        if ($candidates.Count -eq 0) { return $null }
        return ($candidates | Sort-Object -Property CreationTimeUtc -Descending | Select-Object -First 1).FullName
    } catch {
        return $null
    }
}
