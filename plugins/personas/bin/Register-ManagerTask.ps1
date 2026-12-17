# Turns the proven-done manager on or off on this machine: the one switch is the KitManager
# scheduled task, which keeps one manager loop running through bin/Start-InstalledManager.ps1.
#
#   .\bin\Register-ManagerTask.ps1 -User <name> -LauncherRoot <path> [-Credential <pscredential>]
#       [-Dir <path>] [-ConfigDir <path>] [-PluginId <id>] [-WhatIf]
#   .\bin\Register-ManagerTask.ps1 -Off [-Dir <path>] [-WhatIf]
#
# On, the default, copies bin/Start-InstalledManager.ps1 and the shared
# bin/installed-plugin-functions.ps1 it dot-sources into -LauncherRoot, deletes a stop.json in the
# record's folder whose "by" is not "launcher", registers KitManager, or updates and enables it
# where it exists, and starts it, so a launcher runs at once rather than at the next trigger.
# -User and -LauncherRoot are required for On. -Dir, -ConfigDir and -PluginId reach the task's
# action only where given, and the launcher takes its own default for each one left off.
#
# Off, with -Off, writes stop.json in the record's folder with "by" set to "operator" and disables
# the task. With -Dir left off it reads the folder from the registered task's action, and takes the
# launcher's default, proven-done under .claude in the profile folder, where the action names none.
# It ends no process and does not stop the task's running instance: the loop ends after the pass it
# is in, and the launcher then exits on the stop file.
#
# A -LauncherRoot under a plugins\marketplaces or plugins\cache folder is refused, since a plugin
# update replaces both, as is one inside the personas plugin folder this script runs from, and one
# that holds Start-InstalledFleet.ps1, so the manager's copies never share the fleet's folder.
#
# The task logs on with the Password logon type at the Limited run level, as the AgentFleet task
# does (bin/Register-PersonaTasks.ps1 states why): only a logon the scheduler holds the password for
# unlocks the account's stored git credentials, which the manager's fetch uses. -Credential carries
# that password. Left unbound on an On run from an elevated session, the script prompts for it with
# Get-Credential for -User; it is never taken from the command line, a file or the environment.
#
# The definition: the action runs the System32 powershell.exe with -NoProfile -NonInteractive
# -WindowStyle Hidden -ExecutionPolicy Bypass -File <LauncherRoot>\Start-InstalledManager.ps1 and
# the launcher's parameters. Two triggers: at startup after 2 minutes, and once at registration
# repeating every 5 minutes with no end. No execution time limit, IgnoreNew, StartWhenAvailable and
# both battery settings, so the repeating trigger starts a launcher only where none runs.
#
# On and Off each need an elevated session and refuse otherwise, before any ScheduledTasks cmdlet
# runs. -WhatIf is the unelevated inspection path: it prints what it would do and writes nothing.
#
# [CmdletBinding()] is what makes an unknown switch a binding error (exit 1) rather than a value
# that lands in $args while the body runs anyway.
[CmdletBinding()]
param(
    [string]$User,
    [string]$LauncherRoot,
    [pscredential]$Credential,
    [string]$Dir,
    [string]$ConfigDir,
    [string]$PluginId,
    [switch]$Off,
    [switch]$WhatIf
)

$ManagerTaskName = 'KitManager'
$ManagerStartupDelay = 'PT2M'
$ManagerRepeatInterval = New-TimeSpan -Minutes 5
$ManagerLauncherName = 'Start-InstalledManager.ps1'
$InstalledPluginFunctionsName = 'installed-plugin-functions.ps1'
$FleetLauncherName = 'Start-InstalledFleet.ps1'

# $PluginInstallFolderPattern, the folders a plugin update replaces, comes from the shared functions
# file beside this script, which an On run also copies beside the launcher.
if (-not (Test-Path -LiteralPath "$PSScriptRoot\installed-plugin-functions.ps1" -PathType Leaf)) {
    throw "Register-ManagerTask: '$PSScriptRoot\installed-plugin-functions.ps1' does not exist; " +
        "it ships beside this script in the personas plugin's bin folder."
}
. "$PSScriptRoot\installed-plugin-functions.ps1"

<#
.SYNOPSIS
True when the current process is running elevated.
#>
function Test-IsElevated {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

<#
.SYNOPSIS
Resolves a possibly-relative path to an absolute one, against the caller's own location, with no
trailing separator except on a drive root.
#>
function Resolve-AbsolutePath {
    param([Parameter(Mandatory)][string]$Path)
    $unresolved = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Path)
    $trimmed = [IO.Path]::GetFullPath($unresolved).TrimEnd('\', '/')
    if ($trimmed -match '^[A-Za-z]:$') { $trimmed += '\' }
    return $trimmed
}

<#
.SYNOPSIS
The record's folder the launcher takes when its action names no -Dir, under the profile of the
account the task runs as.

.DESCRIPTION
The launcher reads its default from its own profile, the task account's. The caller's profile
serves where no account is named or the account is the caller's. Another account's profile comes
from the machine's profile list, and an account with none there is refused, naming -Dir.
#>
function Get-DefaultManagerDir {
    param([string]$Account)
    $profileDir = $env:USERPROFILE
    if (-not [string]::IsNullOrEmpty($Account)) {
        try {
            $sid = ([Security.Principal.NTAccount]::new($Account)).Translate([Security.Principal.SecurityIdentifier]).Value
        } catch {
            throw "Register-ManagerTask: the account '$Account' could not be resolved; pass -Dir to name the record folder."
        }
        if ($sid -ne [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) {
            $key = "Registry::HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\$sid"
            $profileDir = (Get-ItemProperty -LiteralPath $key -Name ProfileImagePath -ErrorAction SilentlyContinue).ProfileImagePath
            if ([string]::IsNullOrEmpty($profileDir)) {
                throw "Register-ManagerTask: '$Account' has no profile on this machine yet; pass -Dir to name the record folder."
            }
        }
    }
    return Join-Path (Join-Path $profileDir '.claude') 'proven-done'
}

<#
.SYNOPSIS
Quotes one action value; a trailing backslash is doubled, since before the closing quote it would
escape it on powershell.exe's command line.
#>
function Format-ActionValue {
    param([Parameter(Mandatory)][string]$Value)
    # A quote would end the value early and add parameters to the action.
    if ($Value.Contains('"')) { throw "Format-ActionValue: the action value '$Value' holds a double quote." }
    if ($Value.EndsWith('\')) { $Value += '\' }
    return "`"$Value`""
}

<#
.SYNOPSIS
Reads the -Dir value out of a task action's argument string, or $null where it names none.
#>
function Get-ActionDir {
    param([string]$Arguments)
    if ([string]::IsNullOrEmpty($Arguments)) { return $null }
    $match = [regex]::Match($Arguments, '(?:^|\s)-Dir\s+"([^"]*)"')
    if (-not $match.Success) { return $null }
    $value = $match.Groups[1].Value
    if ($value.EndsWith('\\')) { $value = $value.Substring(0, $value.Length - 1) }
    return $value
}

<#
.SYNOPSIS
Builds the KitManager definition: action, two triggers, principal and settings.

.DESCRIPTION
Every object comes from the ScheduledTasks builders, which work in memory and contact no service,
so -WhatIf can print what they built. The powershell.exe path is pinned rather than the bare name.
The startup trigger takes no repetition, so the repetition is a second trigger: once at this
moment, every 5 minutes, with no duration, which the scheduler reads as no end. StopAtDurationEnd
is cleared, since a -Once repetition arrives with it set.
#>
function Get-ManagerTaskDefinition {
    param(
        [Parameter(Mandatory)][string]$LauncherRoot,
        [Parameter(Mandatory)][string]$User,
        [string]$Dir,
        [string]$ConfigDir,
        [string]$PluginId
    )
    if ([string]::IsNullOrEmpty($env:SystemRoot)) {
        throw "Get-ManagerTaskDefinition: `$env:SystemRoot is empty or unset; it does not " +
            "resolve to a working Windows installation on this session."
    }
    $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    if (-not (Test-Path -LiteralPath $psExe -PathType Leaf)) {
        throw "Get-ManagerTaskDefinition: '$psExe' does not exist; `$env:SystemRoot " +
            "('$env:SystemRoot') does not resolve to a working Windows installation on this session."
    }
    $scriptPath = Join-Path $LauncherRoot $ManagerLauncherName
    $argumentString = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass " +
        "-File $(Format-ActionValue $scriptPath) -LauncherRoot $(Format-ActionValue $LauncherRoot)"
    if (-not [string]::IsNullOrEmpty($Dir)) { $argumentString += " -Dir $(Format-ActionValue $Dir)" }
    if (-not [string]::IsNullOrEmpty($ConfigDir)) { $argumentString += " -ConfigDir $(Format-ActionValue $ConfigDir)" }
    if (-not [string]::IsNullOrEmpty($PluginId)) { $argumentString += " -PluginId $(Format-ActionValue $PluginId)" }
    $action = New-ScheduledTaskAction -Execute $psExe -Argument $argumentString

    $boot = New-ScheduledTaskTrigger -AtStartup
    $boot.Delay = $ManagerStartupDelay
    $repeat = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval $ManagerRepeatInterval
    $repeat.Repetition.StopAtDurationEnd = $false

    # The principal is what -WhatIf prints and what the write reads its account and run level
    # from; the password reaches only the cmdlet call, since a principal object cannot carry one.
    $principal = New-ScheduledTaskPrincipal -UserId $User -LogonType Password -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet `
        -ExecutionTimeLimit ([TimeSpan]::Zero) `
        -MultipleInstances IgnoreNew `
        -StartWhenAvailable `
        -AllowStartIfOnBatteries `
        -DontStopIfGoingOnBatteries

    return [pscustomobject]@{
        TaskName  = $ManagerTaskName
        Action    = $action
        Trigger   = @($boot, $repeat)
        Principal = $principal
        Settings  = $settings
    }
}

<#
.SYNOPSIS
Prints the block of fields the task registers with, read off the built objects.

.DESCRIPTION
The settings object's DisallowStartIfOnBatteries and StopIfGoingOnBatteries are inverted from the
switches that built them, so the print negates them back to the switch names' own sense.
#>
function Write-ManagerTaskDefinition {
    param([Parameter(Mandatory)]$Definition)
    Write-Output "task $($Definition.TaskName)"
    Write-Output "  action: $($Definition.Action.Execute) $($Definition.Action.Arguments)"
    foreach ($trigger in $Definition.Trigger) {
        $duration = $trigger.Repetition.Duration
        Write-Output ("  trigger: $($trigger.CimClass.CimClassName) delay=$($trigger.Delay) " +
            "repetition=$($trigger.Repetition.Interval) " +
            "duration=$(if ([string]::IsNullOrEmpty($duration)) { 'indefinite' } else { $duration })")
    }
    Write-Output "  account: $($Definition.Principal.UserId)"
    Write-Output "  logon: $($Definition.Principal.LogonType)"
    Write-Output "  runlevel: $($Definition.Principal.RunLevel)"
    Write-Output "  executionTimeLimit: $($Definition.Settings.ExecutionTimeLimit)"
    Write-Output "  multipleInstances: $($Definition.Settings.MultipleInstances)"
    Write-Output "  startWhenAvailable: $($Definition.Settings.StartWhenAvailable)"
    Write-Output "  allowStartIfOnBatteries: $(-not $Definition.Settings.DisallowStartIfOnBatteries)"
    Write-Output "  dontStopIfGoingOnBatteries: $(-not $Definition.Settings.StopIfGoingOnBatteries)"
}

<#
.SYNOPSIS
Throws where -LauncherRoot names a folder the launcher must not be installed in.

.DESCRIPTION
The root is compared in its canonical form, with a separator appended, against
$PluginInstallFolderPattern, so a folder whose name merely starts with marketplaces or cache is no
match. A root inside the plugin folder this script runs from is refused as the sibling
registrations refuse it, and a root holding the fleet's launcher is refused so the two tasks never
share a launcher folder.
#>
function Confirm-ManagerLauncherRoot {
    param([Parameter(Mandatory)][string]$LauncherRoot)
    $launcherFull = [IO.Path]::GetFullPath($LauncherRoot).TrimEnd('\', '/') + '\'
    if ($launcherFull -match $PluginInstallFolderPattern) {
        throw "Register-ManagerTask: -LauncherRoot '$LauncherRoot' sits under a plugins\marketplaces " +
            "or plugins\cache folder, which a plugin update replaces. Name a folder outside both, " +
            "such as one under the account's profile."
    }
    $pluginFull = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot)).TrimEnd('\', '/') + '\'
    if ($launcherFull.StartsWith($pluginFull, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Register-ManagerTask: -LauncherRoot '$LauncherRoot' sits inside the personas plugin folder " +
            "'$pluginFull', which a checkout removal or a plugin update replaces. Name a folder outside it."
    }
    if (Test-Path -LiteralPath (Join-Path $LauncherRoot $FleetLauncherName) -PathType Leaf) {
        throw "Register-ManagerTask: -LauncherRoot '$LauncherRoot' holds $FleetLauncherName, the fleet " +
            "task's launcher folder. Name a folder of the manager's own."
    }
    foreach ($name in @($ManagerLauncherName, $InstalledPluginFunctionsName)) {
        $source = Join-Path $PSScriptRoot $name
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
            throw "Register-ManagerTask: '$source' does not exist; run this script from a " +
                "personas plugin folder whose bin holds the files -LauncherRoot installs."
        }
    }
}

<#
.SYNOPSIS
Returns the "by" of stop.json in a folder: $null where no file exists, '' where it cannot be read.
#>
function Read-ManagerStopBy {
    param([Parameter(Mandatory)][string]$Path)
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { return $null }
    try {
        $parsed = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
        if ($null -ne $parsed -and $parsed.by -is [string]) { return $parsed.by }
    } catch { }
    return ''
}

<#
.SYNOPSIS
Turns the manager on or off, or under -WhatIf prints what it would do.

.DESCRIPTION
On checks -User and -LauncherRoot, then the root, then elevation and the credential, each before
any ScheduledTasks cmdlet and before any copy, so a refused run reads and writes nothing. The
credential's checks are those of bin/Register-PersonaTasks.ps1: its user name must be -User,
ignoring case, and its password must not be empty. The shared file is copied before the launcher,
so a launcher never lands without the file it reads. An existing task is updated with
Set-ScheduledTask, which keeps the run level it was registered with, and enabled; a missing one is
registered. Every scheduler call carries -TaskPath '\'. The password is read off the credential at
each call and no output line carries it. $IsElevated is a parameter so a caller can drive the guard.

Off writes stop.json through a temporary file it renames over any file there, and disables the task
where it exists. It calls no cmdlet that stops a task and ends no process.
#>
function Register-ManagerTask {
    param(
        [string]$User,
        [string]$LauncherRoot,
        [pscredential]$Credential,
        [string]$Dir,
        [string]$ConfigDir,
        [string]$PluginId,
        [switch]$Off,
        [switch]$WhatIf,
        [bool]$IsElevated = (Test-IsElevated)
    )

    if ($Off) {
        if (-not $WhatIf -and -not $IsElevated) {
            throw "Register-ManagerTask: -Off must run from an elevated PowerShell session " +
                "(right-click PowerShell, 'Run as Administrator'), since it disables a task under " +
                "the Task Scheduler root."
        }
        $existing = @(Get-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' -ErrorAction SilentlyContinue)
        $stopDir = $Dir
        if ([string]::IsNullOrEmpty($stopDir) -and $existing.Count -gt 0) {
            $stopDir = Get-ActionDir -Arguments ((@($existing[0].Actions | ForEach-Object { $_.Arguments })) -join ' ')
        }
        if ([string]::IsNullOrEmpty($stopDir)) {
            $taskAccount = $null
            if ($existing.Count -gt 0) { $taskAccount = [string]$existing[0].Principal.UserId }
            $stopDir = Get-DefaultManagerDir -Account $taskAccount
        }
        $stopPath = Join-Path $stopDir 'stop.json'
        if ($WhatIf) {
            Write-Output "would write $stopPath by operator"
            if ($existing.Count -gt 0) { Write-Output "would disable $ManagerTaskName" } else { Write-Output "no task $ManagerTaskName to disable" }
            return
        }
        [void][System.IO.Directory]::CreateDirectory($stopDir)
        $temp = Join-Path $stopDir ".stop.$PID.tmp"
        $at = [DateTime]::UtcNow.ToString('o', [System.Globalization.CultureInfo]::InvariantCulture)
        # CreateNew fails on any file or link already at the name, so the write never follows one.
        $bytes = [System.Text.UTF8Encoding]::new($false).GetBytes('{ "v": 1, "by": "operator", "at": "' + $at + '" }')
        $stream = [System.IO.File]::Open($temp, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write, [System.IO.FileShare]::None)
        try { $stream.Write($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
        Move-Item -LiteralPath $temp -Destination $stopPath -Force -ErrorAction Stop
        Write-Output "wrote $stopPath by operator; the loop ends after the pass it is in"
        if ($existing.Count -gt 0) {
            Disable-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' | Out-Null
            Write-Output "disabled $ManagerTaskName"
        } else {
            Write-Output "no task $ManagerTaskName to disable"
        }
        return
    }

    if ([string]::IsNullOrEmpty($User) -or [string]::IsNullOrEmpty($LauncherRoot)) {
        throw "Register-ManagerTask: -User and -LauncherRoot are both required to turn the manager on."
    }
    Confirm-ManagerLauncherRoot -LauncherRoot $LauncherRoot
    if (-not $WhatIf -and -not $IsElevated) {
        throw "Register-ManagerTask: this must run from an elevated PowerShell session " +
            "(right-click PowerShell, 'Run as Administrator'). Registering a scheduled task under " +
            "the Task Scheduler root fails without it, with an access-denied error that does not " +
            "say why."
    }
    if ($null -ne $Credential) {
        if (-not [string]::Equals($Credential.UserName, $User, [StringComparison]::OrdinalIgnoreCase)) {
            throw "Register-ManagerTask: -Credential names '$($Credential.UserName)' but -User is " +
                "'$User'; the task's account and its stored logon must be the same account."
        }
        if ([string]::IsNullOrEmpty($Credential.GetNetworkCredential().Password)) {
            throw "Register-ManagerTask: -Credential carries an empty password, which the Task " +
                "Scheduler cannot store a logon under."
        }
    } elseif (-not $WhatIf) {
        throw "Register-ManagerTask: -Credential is required to register or update $ManagerTaskName, " +
            "since a task with the Password logon type cannot be written without the account's password."
    }

    $definition = Get-ManagerTaskDefinition -LauncherRoot $LauncherRoot -User $User -Dir $Dir -ConfigDir $ConfigDir -PluginId $PluginId
    $stopDir = $Dir
    if ([string]::IsNullOrEmpty($stopDir)) { $stopDir = Get-DefaultManagerDir -Account $User }
    $stopPath = Join-Path $stopDir 'stop.json'
    $sharedTarget = Join-Path $LauncherRoot $InstalledPluginFunctionsName
    $launcherTarget = Join-Path $LauncherRoot $ManagerLauncherName
    $stopBy = Read-ManagerStopBy -Path $stopPath

    if ($WhatIf) {
        Write-ManagerTaskDefinition -Definition $definition
        Write-Output "would install shared functions $sharedTarget"
        Write-Output "would install launcher $launcherTarget"
        Write-Output "would register or update $ManagerTaskName"
        if ($null -ne $stopBy -and $stopBy -ne 'launcher') { Write-Output "would delete $stopPath" }
        Write-Output "would start $ManagerTaskName"
        return
    }

    $existing = @(Get-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' -ErrorAction SilentlyContinue)
    [void][System.IO.Directory]::CreateDirectory($LauncherRoot)
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $InstalledPluginFunctionsName) -Destination $sharedTarget -Force -ErrorAction Stop
    Write-Output "installed shared functions $sharedTarget"
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $ManagerLauncherName) -Destination $launcherTarget -Force -ErrorAction Stop
    Write-Output "installed launcher $launcherTarget"
    if ($existing.Count -gt 0) {
        Set-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' -Action $definition.Action `
            -Trigger $definition.Trigger -Settings $definition.Settings `
            -User $definition.Principal.UserId `
            -Password $Credential.GetNetworkCredential().Password -ErrorAction Stop | Out-Null
        Write-Output "updated $ManagerTaskName"
    } else {
        Register-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' -Action $definition.Action `
            -Trigger $definition.Trigger -Settings $definition.Settings `
            -User $definition.Principal.UserId -RunLevel $definition.Principal.RunLevel `
            -Password $Credential.GetNetworkCredential().Password -ErrorAction Stop | Out-Null
        Write-Output "registered $ManagerTaskName"
    }
    # After the scheduler write, so a write that throws leaves the operator's off in place.
    if ($null -ne $stopBy -and $stopBy -ne 'launcher') {
        Remove-Item -LiteralPath $stopPath -Force -ErrorAction Stop
        Write-Output "deleted $stopPath"
    }
    # Explicit, for a task an earlier -Off disabled.
    Enable-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\' | Out-Null
    Start-ScheduledTask -TaskName $ManagerTaskName -TaskPath '\'
    Write-Output "started $ManagerTaskName"
    Write-ManagerTaskDefinition -Definition $definition
}

if ($MyInvocation.InvocationName -ne '.') {
    # Stop turns a thrown .NET exception into a terminating error in this scope, same as every
    # `throw` above, so it reaches the catch and the exit 1 below.
    $ErrorActionPreference = 'Stop'
    try {
        $resolved = @{}
        foreach ($name in 'LauncherRoot', 'Dir', 'ConfigDir') {
            $value = Get-Variable -Name $name -ValueOnly
            if ([string]::IsNullOrEmpty($value)) { continue }
            try {
                $resolved[$name] = Resolve-AbsolutePath -Path $value
            } catch {
                throw "Register-ManagerTask: -$name '$value' could not be resolved: $($_.Exception.Message)"
            }
        }
        # Before the prompt, so a refused root never reaches a password prompt, and gated on
        # elevation, so an unelevated run meets the elevation refusal rather than a prompt.
        if (-not $Off -and -not [string]::IsNullOrEmpty($User) -and $resolved.ContainsKey('LauncherRoot')) {
            Confirm-ManagerLauncherRoot -LauncherRoot $resolved['LauncherRoot']
        }
        if (-not $Off -and -not $WhatIf -and $null -eq $Credential -and -not [string]::IsNullOrEmpty($User) -and (Test-IsElevated)) {
            $Credential = Get-Credential -UserName $User -Message (
                "Password for $User, stored by the Task Scheduler so the $ManagerTaskName task runs " +
                "under a logon that unlocks this account's credential stores.")
            if ($null -eq $Credential) {
                throw "Register-ManagerTask: no credential was entered, so nothing was registered or updated."
            }
        }
        Register-ManagerTask -User $User -LauncherRoot $resolved['LauncherRoot'] -Credential $Credential `
            -Dir $resolved['Dir'] -ConfigDir $resolved['ConfigDir'] -PluginId $PluginId -Off:$Off -WhatIf:$WhatIf
    } catch {
        # Console.Error.WriteLine, not Write-Error: Write-Error under $ErrorActionPreference =
        # 'Stop' raises a terminating error of its own, which skips the exit 1 below.
        [Console]::Error.WriteLine($_.Exception.Message)
        exit 1
    }
}
