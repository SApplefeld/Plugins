# Pure functions shared by the process keeper's scripts. Dot-sourced by bin/Start-Persona.ps1 (the
# wrapper the fleet supervisor starts per enabled entry), bin/Start-Fleet.ps1 (the fleet supervisor
# the scheduled task runs) and bin/keeper-probe.ps1 (the recorder that measures what a task
# delivers), so the allowlist, the env file reader, the roster readers, the supervisor invocation
# builder, the native argument quoting, the live supervisor and live keeper matches, the silence
# verdict, the child handle reader, the supervisor family selection, the repo URL check, the
# exit-code policy, the hand-off decision with its fleet supervisor match and the fleet decision
# each exist once.
#
#   . (Join-Path $PSScriptRoot 'keeper-functions.ps1')
#
# Nothing here sets an environment variable or launches a process, and one function writes a file:
# Build-SupervisorInvocation writes an entry's goal block to goal.json in the run directory it is
# given. A function that cannot produce its answer throws, and the error names the path it was
# reading, so the caller logs it and decides what to do. Every caller runs under Windows
# PowerShell 5.1.

# Every environment variable the keeper is willing to take from the env file. Named explicitly so
# that no key outside this list reaches the process that launches the supervisor. KEEPER_BASH_EXE
# names the executable that runs and is not exported; KEEPER_PATH_PREPEND decides where node and
# claude resolve and is prepended to the process PATH rather than set as a variable of its own.
$script:KeeperEnvAllowlist = @(
    'KEEPER_BASH_EXE',
    'KEEPER_PATH_PREPEND',
    'HOME',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'TEMP',
    'TMP'
)

# The exit-code policy's constants. The delay between relaunches starts at the base, doubles on a
# crash-class exit up to the cap, and returns to the base after a run that lasted the reset uptime.
# Exit 1 holds after the count below of consecutive exit-1 runs that each ended inside the short
# uptime, because a configuration error repeats at once while a launch-time fault a boot can hit
# once does not. Exit 7, a requested restart, waits no delay and leaves the ladder as exit 0 does:
# the keeper hands the persona to the fleet supervisor, or launches the supervisor again at once.
# The wrapper takes a delay in steps of at most KeeperWaitStepSeconds, and after each step it looks
# for a restart request in the run directory. A request dated after the wait began ends the wait,
# and the supervisor is launched at once with the ladder as the decision left it. Any other request,
# or none, leaves the wait to run its whole length.
$script:KeeperBaseDelaySeconds = 300
$script:KeeperMaxDelaySeconds = 14400
$script:KeeperResetUptimeSeconds = 3600
$script:KeeperExit1HoldCount = 3
$script:KeeperExit1ShortUptimeSeconds = 60
$script:KeeperWaitStepSeconds = 10
# A restart request's reader under node that has not exited inside this many real seconds, which
# -DelayScale does not scale, is killed and read as no request, and the wait runs on. The reader is
# not run again for that write time, and fleet_restart refuses a second request for fifteen minutes,
# so a request whose reader is killed waits out the rest of the delay; the bound is kept far above a
# cold reader's start, which takes well under a second.
$script:KeeperRequestReaderBoundSeconds = 10

# How long a live supervisor's log may go without a write before the keeper ends the supervisor and
# launches it again. The bound holds only while three settings the supervisor reads from its
# environment stay near their defaults, and the keeper reads none of them. A healthy supervisor
# writes a WAITING line every sixth poll, once a minute at the default supervisorPollMs of 10000, so
# a supervisorPollMs above 150000 puts more than the bound between two lines. A stop logs that its
# child's input closed and then nothing while it waits out supervisorStopGraceMs, so a grace above
# 900000 is more than the bound by itself. At the defaults the longest silence is a restart's
# patient wait, which logs one line once the stop grace has run and then nothing until the child's
# turn ends or supervisorStopBusyCapMs has passed since the child's input closed. That is about ten
# minutes at the default cap of 660000 and the default grace of 60000, and more than the bound once
# the cap is above about 960000. A supervisor whose environment raises any of the three past those
# values is ended by the keeper while it is healthy.
$script:KeeperSilenceBoundSeconds = 900

# The fleet supervisor's constants. A keeper that ends inside the quick-exit uptime on a route no
# marker explains waits the ladder's value before its next start, and the ladder doubles from the
# base to the cap on each such exit; a clone of an entry's repository that fails waits and doubles
# the same ladder, so a bad URL costs one git call per delay. A keeper that lived the keeper's own
# reset uptime ($script:KeeperResetUptimeSeconds) puts the ladder back at the base. The launcher names are the
# two scripts a keeper's command line can carry, the checkout's and the installed route's, so a
# fleet supervisor on either route finds a keeper started on the other.
$script:FleetBaseDelaySeconds = 60
$script:FleetMaxDelaySeconds = 1800
$script:FleetQuickExitSeconds = 60
$script:FleetKeeperLauncherNames = @('Start-Persona.ps1', 'Start-InstalledPersona.ps1')

<#
.SYNOPSIS
Decides what the keeper does after one supervisor exit, from the exit code and the run's shape.

.DESCRIPTION
Implements the policy table: exit 0 holds; exit 6 parks; exit 7, a requested restart the supervisor
ended its run on, hands off; exit 1 relaunches after the base delay
and holds once the consecutive short exit-1 count reaches the hold count; exit 2 relaunches after
the base delay with the ladder untouched; exit -1, the code Stop-Process and Process.Kill leave
where taskkill /F leaves 1, is a termination from outside with no signal and relaunches after the
base delay with the ladder untouched; 130 and 143 exit without relaunching; every other code
relaunches after the current delay and doubles it up to the cap. SilenceSeconds is how long the
supervisor's log had been silent when the keeper itself ended the supervisor, and 0 where it did
not. A positive value changes the reason of the exit -1 row alone, so the log tells the keeper's
own kill from one made outside it, and changes no other row and no other field. A run that lasted
the reset uptime or longer puts the ladder back at the base before the row is applied, so a persona
that ran for an hour and then crashed waits the base delay, not whatever the ladder had climbed to.

Returns a hashtable: Action is 'hold', 'park', 'handoff', 'relaunch' or 'exit'; DelaySeconds is how
long to wait before the next launch (0 when not relaunching); NextDelaySeconds is the ladder value
to carry into the next decision; NextExit1Count is the consecutive short exit-1 count to carry;
Reason is one line of text with no newline, fit for the DECIDE log line and the hold and park
markers. A park stops the wrapper as a hold does, and differs in that the next boot ends it on its
own, where a hold stops every later start until it is released. A hand-off ends the wrapper with
no marker, so the fleet supervisor starts the persona again, and Get-KeeperHandoffDecision below
says whether the wrapper takes it or launches the supervisor again itself with the values this row
carries.
#>
function Get-KeeperDecision {
    param(
        [Parameter(Mandatory)][int]$ExitCode,
        [Parameter(Mandatory)][int]$UptimeSeconds,
        [Parameter(Mandatory)][int]$PreviousDelaySeconds,
        [Parameter(Mandatory)][int]$ConsecutiveExit1Count,
        [int]$SilenceSeconds = 0
    )
    $delay = $PreviousDelaySeconds
    if ($delay -lt $script:KeeperBaseDelaySeconds) { $delay = $script:KeeperBaseDelaySeconds }
    if ($UptimeSeconds -ge $script:KeeperResetUptimeSeconds) { $delay = $script:KeeperBaseDelaySeconds }

    switch ($ExitCode) {
        0 {
            return @{
                Action = 'hold'; DelaySeconds = 0; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = 'supervisor exited 0: shutdown honored or stop complete'
            }
        }
        6 {
            return @{
                Action = 'park'; DelaySeconds = 0; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = "supervisor exited 6: parked, back at the next boot or a start after the operator's -Release, or at the fleet supervisor's release where fleet.retired is beside the park marker"
            }
        }
        7 {
            return @{
                Action = 'handoff'; DelaySeconds = 0; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = 'supervisor exited 7: requested restart, a hand-off to the fleet supervisor'
            }
        }
        1 {
            $count = 0
            if ($UptimeSeconds -lt $script:KeeperExit1ShortUptimeSeconds) { $count = $ConsecutiveExit1Count + 1 }
            if ($count -ge $script:KeeperExit1HoldCount) {
                return @{
                    Action = 'hold'; DelaySeconds = 0; NextDelaySeconds = $delay; NextExit1Count = $count
                    Reason = "supervisor exited 1 on $count consecutive runs each under $($script:KeeperExit1ShortUptimeSeconds) seconds: usage or configuration error"
                }
            }
            return @{
                Action = 'relaunch'; DelaySeconds = $script:KeeperBaseDelaySeconds; NextDelaySeconds = $delay; NextExit1Count = $count
                Reason = "supervisor exited 1: usage, configuration or launch-time fault, short exit-1 run $count of $($script:KeeperExit1HoldCount)"
            }
        }
        2 {
            return @{
                Action = 'relaunch'; DelaySeconds = $script:KeeperBaseDelaySeconds; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = 'supervisor exited 2: pre-launch gate failed or timed out'
            }
        }
        -1 {
            $reason = 'supervisor exited -1: ended from outside with no signal'
            if ($SilenceSeconds -gt 0) { $reason = "supervisor exited -1: ended by the keeper after $SilenceSeconds seconds of log silence" }
            return @{
                Action = 'relaunch'; DelaySeconds = $script:KeeperBaseDelaySeconds; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = $reason
            }
        }
        { $_ -eq 130 -or $_ -eq 143 } {
            return @{
                Action = 'exit'; DelaySeconds = 0; NextDelaySeconds = $delay; NextExit1Count = 0
                Reason = "supervisor exited ${ExitCode}: signaled"
            }
        }
        default {
            $meaning = switch ($ExitCode) {
                3 { 'crash loop' }
                4 { 'restart budget exhausted' }
                5 { 'a child process survived the stop' }
                default { 'unknown exit code' }
            }
            $next = $delay * 2
            if ($next -gt $script:KeeperMaxDelaySeconds) { $next = $script:KeeperMaxDelaySeconds }
            return @{
                Action = 'relaunch'; DelaySeconds = $delay; NextDelaySeconds = $next; NextExit1Count = 0
                Reason = "supervisor exited ${ExitCode}: $meaning"
            }
        }
    }
}

<#
.SYNOPSIS
Decides whether a keeper whose supervisor exited 7 ends, from the four facts that say something will start the persona again.

.DESCRIPTION
A keeper that ends with no marker is started again only by a fleet supervisor that is running and
whose roster names the entry once and enabled, where the run directory holds no hold marker and no
boot marker naming this boot. FleetSupervisorLive says a fleet supervisor process serving the
keeper's roster is live. RosterEnabled says that roster names the entry once, with enabled as the
JSON boolean true and a workdir (Test-KeeperRosterHandoffEntry). BootMarkerClear says no boot
marker that can name this boot stands in the run directory. HoldClear says no keeper.hold stands
there, whatever stands beside it. The caller reads all four and hands them in, counting a fact it
could not read as false. Nothing here reads the process list or a file.

The facts answer the rows of Get-FleetDecision that leave a wanted entry down with no live keeper:
an entry not wanted, which the roster fact covers; held, which the hold fact covers; and parked,
which the boot marker fact covers. A retire in flight ends at a start a tick later, and the two
backoff rows only delay a start. The facts do not say whether the keeper the fleet supervisor
starts will launch: its launcher, env file and roster entry are read afresh at that start, as at a
boot, and a fault there stops it as it would stop a boot.

Returns a hashtable: Handoff is $true only where all four facts are true; Reason is one line of text
with no newline, fit for the log, naming each fact that is false, and empty for a hand-off.
#>
function Get-KeeperHandoffDecision {
    param(
        [Parameter(Mandatory)][bool]$FleetSupervisorLive,
        [Parameter(Mandatory)][bool]$RosterEnabled,
        [Parameter(Mandatory)][bool]$BootMarkerClear,
        [Parameter(Mandatory)][bool]$HoldClear
    )
    $failed = New-Object System.Collections.Generic.List[string]
    if (-not $FleetSupervisorLive) { $failed.Add('no fleet supervisor is live for this roster') }
    if (-not $RosterEnabled) { $failed.Add('the roster does not name the entry once, enabled, with a workdir') }
    if (-not $BootMarkerClear) { $failed.Add('a boot marker stands that may name this boot, since the boot time was not read at this keeper''s start') }
    if (-not $HoldClear) { $failed.Add('a hold marker stands in the run directory') }
    return @{ Handoff = ($failed.Count -eq 0); Reason = ($failed -join ' and ') }
}

<#
.SYNOPSIS
Reads the roster file and returns the enabled entry with the given name.

.DESCRIPTION
The roster is a JSON array of entry objects (see the roster table in the process keeper plan and
bin/fleet.example.json). The file is read as UTF-8. A file that cannot be read or parsed, a name no
entry carries, an entry that carries no enabled field, and an entry whose enabled field is not the
JSON boolean true are each a thrown error naming the roster path and the name, so a wrapper started
for a persona the roster does not run stops with a message rather than launching something.
#>
function Read-KeeperRoster {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Name
    )
    try {
        $raw = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop
        $parsed = ConvertFrom-Json -InputObject $raw -ErrorAction Stop
        # Windows PowerShell 5.1 returns a JSON array as one object[] rather than enumerating it,
        # so it is piped through ForEach-Object, which enumerates, before it is wrapped as a list.
        $entries = @($parsed | ForEach-Object { $_ })
    } catch {
        throw "roster '$Path' could not be read for persona '$Name': $($_.Exception.Message)"
    }
    $match = $null
    foreach ($entry in $entries) {
        if ($null -eq $entry) { continue }
        if ([string]$entry.name -eq $Name) { $match = $entry; break }
    }
    if ($null -eq $match) {
        throw "roster '$Path' has no entry named '$Name'"
    }
    # -ne coerces its right side to the left side's type, so a string "false" would compare against
    # "True" case-insensitively and pass as enabled. The field must be a JSON boolean. The property
    # is looked up rather than read through $match.enabled, so an entry that carries no such field
    # is told that, and one that carries the wrong type is told that instead.
    $enabledProperty = $match.PSObject.Properties['enabled']
    if ($null -eq $enabledProperty) {
        throw "roster '$Path' entry '$Name' has no 'enabled' field: write enabled true or false without quotes"
    }
    if ($enabledProperty.Value -isnot [bool]) {
        throw "roster '$Path' entry '$Name' has an 'enabled' field that is not a JSON boolean: write true or false without quotes"
    }
    if (-not $match.enabled) {
        throw "roster '$Path' entry '$Name' is not enabled"
    }
    return $match
}

<#
.SYNOPSIS
Tells whether the roster names an entry the way the fleet supervisor needs in order to start it.

.DESCRIPTION
The roster is read once, through Read-FleetRoster, the fleet supervisor's own reader, so a file it
refuses, one that does not parse or is not a JSON array, is $false here too. The entry is then judged
as Invoke-FleetTick in bin/Start-Fleet.ps1 judges one, which leaves alone, and so never starts, an
entry its roster names more than once, one whose enabled field is not a JSON boolean, and one that
names neither rundir nor workdir or names a repo with no workdir. Names compare as the fleet
supervisor compares them, lower-cased. Returns $true only where the roster names the entry once,
with enabled as the JSON boolean true and a workdir that is not blank. That is stricter than the
fleet supervisor's directory rule, because a keeper cannot launch without a workdir
(Build-SupervisorInvocation), so an entry with a rundir alone reads $false and the keeper launches
the supervisor again rather than hand off. This is the roster fact a keeper reads before a hand-off.
#>
function Test-KeeperRosterHandoffEntry {
    param(
        [Parameter(Mandatory)][string]$Path,
        [Parameter(Mandatory)][string]$Name
    )
    try {
        $entries = Read-FleetRoster -Path $Path
    } catch {
        return $false
    }
    $key = $Name.ToLowerInvariant()
    $found = @($entries | Where-Object { $null -ne $_ -and ([string]$_.name).ToLowerInvariant() -eq $key })
    if ($found.Count -ne 1) { return $false }
    $enabledProperty = $found[0].PSObject.Properties['enabled']
    if ($null -eq $enabledProperty -or $enabledProperty.Value -isnot [bool] -or -not $enabledProperty.Value) { return $false }
    return -not [string]::IsNullOrWhiteSpace([string]$found[0].workdir)
}

<#
.SYNOPSIS
Spells a Windows path the way the bash that runs the supervisor resolves it.

.DESCRIPTION
bin/supervise.sh treats any --rundir that does not start with / as relative to the directory bash
was started in and prefixes it, so D:/personas/dev/run would become <repo>/D:/personas/dev/run and
the supervisor's own files would land somewhere the wrapper never looks. Git bash mounts each drive
at /<letter>, so D:/personas/dev/run and /d/personas/dev/run name the same directory to bash while
only the second is absolute to it. Backslashes become forward slashes; a UNC path keeps its leading
//server/share; a path already in the bash form, and anything with no drive letter, is returned
with its separators normalized and nothing else changed. This converts arguments only: the wrapper's
own keeper.log, keeper.hold, keeper.park and supervisor.out keep the Windows spelling the roster
carries, which is what .NET resolves.
#>
function ConvertTo-BashPath {
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Path)
    if ($Path.Length -eq 0) { return $Path }
    $text = $Path -replace '\\', '/'
    if ($text -match '^([A-Za-z]):(/.*)?$') {
        $drive = $Matches[1].ToLowerInvariant()
        $rest = $Matches[2]
        return "/$drive$rest"
    }
    return $text
}

<#
.SYNOPSIS
Builds the supervisor's argument list and environment map from one roster entry.

.DESCRIPTION
Follows the roster table: the three positional arguments in the order bin/supervise.sh parses
them (<workdir> <persona> <permission-mode>), then --rundir and --channel-name where the entry
carries them, then the args field verbatim. workdir and rundir go through ConvertTo-BashPath,
because bash is the consumer of these two and a Windows spelling of the rundir reads to it as a
relative path. The args field is passed as written, since the keeper does not know what a flag it
has no row for means. model, effort, engine, controllerTickMs, nudgeFloorMs, nudgeIdleMs,
memoryGateDiscardPercent, channelLogRetentionDays, journalRetentionDays, coordinatorPersona,
architectPersona, liaisonPersona, roadmapPersona, fleetRoster, jevMode and checkpointRestart become
the MODEL, EFFORT, ENGINE, controllerTickMs, nudgeFloorMs, nudgeIdleMs, memoryGateDiscardPercent,
channelLogRetentionDays, journalRetentionDays, COORDINATOR_PERSONA, ARCHITECT_PERSONA,
LIAISON_PERSONA, ROADMAP_PERSONA, FLEET_ROSTER, JEV_MODE and CHECKPOINT_RESTART environment
variables, each present only where the entry carries the field, save ENGINE, which is always set
(see engine below). SETTINGS_FROM_ROSTER is set to
1 on every invocation, so the supervisor rewrites its settings file from the roster at each start.
jevLive is an array of question-set ids rather than a scalar, so it does not ride that same field
map: a non-empty array becomes JEV_LIVE as its members joined with a comma, since the shell halves
that read JEV_LIVE split on commas, and PowerShell's own [string] cast on an array joins with $OFS
(a space by default) instead. A jevLive field present and not a JSON array is thrown rather than
read as empty, naming the roster path, the persona and the field, the same rule Read-KeeperRoster
holds 'enabled' to. A missing required field, or an args element that is --prompt or starts with
--prompt=, is a thrown error naming the roster path, because the roster launches every persona
passive and a prompt is not a thing a boot-time relaunch may carry.

The goal block is an object, which no environment variable carries, so where the entry carries a
goal the block is written to <RunDirectory>/goal.json as UTF-8 without a byte order mark and
GOAL_FILE names that file in the Windows spelling, which the plugin reads through Node. The file is
rewritten at every start, and an entry with no goal removes a goal.json an earlier start left, so
the file always matches the roster. A goal with no -RunDirectory given is a thrown error, since the
block would otherwise be dropped. The block's own shape is the roster validator's to check, so it is
written as the roster holds it. LIFETIME is set on every invocation, to the entry's lifetime or to
standing where the entry has none; a lifetime present and not exactly standing or goal, null
included, is a thrown error naming the field.

engine names the program that runs the persona, claude-code, claude-sdk or agy, and an entry
without it runs on claude-code with ENGINE set to claude-code, so an ENGINE in the keeper's own
environment never reaches the supervisor for that entry. A claude-sdk entry starts Claude Code
through the Agent SDK and meets claude-code's rules. An engine present and not exactly one of the
three, null and the empty string included, is a thrown error, and so is an agy entry that carries no
model, carries effort, or runs on any permission mode but bypassPermissions. Each sentence is the
one hooks/roster.ts refuses the entry with, after the roster path and the persona.

Returns a hashtable: Arguments is a string array; Environment is an ordered hashtable.
#>
function Build-SupervisorInvocation {
    param(
        [Parameter(Mandatory)][object]$Entry,
        [Parameter(Mandatory)][string]$RosterPath,
        [string]$RunDirectory
    )
    $name = [string]$Entry.name
    foreach ($required in @('name', 'workdir', 'permissionMode')) {
        $value = $Entry.$required
        if ($null -eq $value -or [string]::IsNullOrWhiteSpace([string]$value)) {
            throw "roster '$RosterPath' entry '$name' is missing the required field '$required'"
        }
    }
    $arguments = New-Object System.Collections.Generic.List[string]
    $arguments.Add((ConvertTo-BashPath ([string]$Entry.workdir)))
    $arguments.Add($name)
    $arguments.Add([string]$Entry.permissionMode)
    if (-not [string]::IsNullOrWhiteSpace([string]$Entry.rundir)) {
        $arguments.Add('--rundir'); $arguments.Add((ConvertTo-BashPath ([string]$Entry.rundir)))
    }
    if (-not [string]::IsNullOrWhiteSpace([string]$Entry.channelName)) {
        $arguments.Add('--channel-name'); $arguments.Add([string]$Entry.channelName)
    }
    foreach ($extra in @($Entry.args)) {
        if ($null -eq $extra) { continue }
        $text = [string]$extra
        if ($text -eq '--prompt' -or $text.StartsWith('--prompt=')) {
            throw "roster '$RosterPath' entry '$name' carries --prompt in args, which the keeper refuses: every persona launches passive"
        }
        $arguments.Add($text)
    }
    # engine is a closed set compared byte-exact, the roster validator's rule, so a value the
    # validator would refuse never reaches ENGINE, and an agy entry is held to the validator's three
    # agy rules with its sentences.
    $engineProperty = $Entry.PSObject.Properties['engine']
    if ($null -ne $engineProperty) {
        $engine = $engineProperty.Value
        if (-not ($engine -is [string] -and ($engine -ceq 'claude-code' -or $engine -ceq 'claude-sdk' -or $engine -ceq 'agy'))) {
            throw "roster '$RosterPath' entry '$name' field 'engine' must be one of claude-code, claude-sdk, agy"
        }
        if ($engine -ceq 'agy') {
            # A null or blank model sets no MODEL in the loop below, so it reads as absent here.
            if ([string]::IsNullOrWhiteSpace([string]$Entry.model)) {
                throw "roster '$RosterPath' entry '$name' field 'model' is required where field 'engine' is agy, since the fleet's default model is a Claude model"
            }
            if ($null -ne $Entry.PSObject.Properties['effort']) {
                throw "roster '$RosterPath' entry '$name' field 'effort' is refused where field 'engine' is agy, since an agy model name carries its own level"
            }
            if (-not ($Entry.permissionMode -is [string] -and $Entry.permissionMode -ceq 'bypassPermissions')) {
                throw "roster '$RosterPath' entry '$name' field 'permissionMode' must be 'bypassPermissions' where field 'engine' is agy, since a headless agy session stalls on its first permission prompt"
            }
        }
    }

    $environment = [ordered]@{}
    $map = [ordered]@{
        model = 'MODEL'
        effort = 'EFFORT'
        engine = 'ENGINE'
        controllerTickMs = 'controllerTickMs'
        nudgeFloorMs = 'nudgeFloorMs'
        nudgeIdleMs = 'nudgeIdleMs'
        memoryGateDiscardPercent = 'memoryGateDiscardPercent'
        channelLogRetentionDays = 'channelLogRetentionDays'
        journalRetentionDays = 'journalRetentionDays'
        coordinatorPersona = 'COORDINATOR_PERSONA'
        architectPersona = 'ARCHITECT_PERSONA'
        liaisonPersona = 'LIAISON_PERSONA'
        roadmapPersona = 'ROADMAP_PERSONA'
        fleetRoster = 'FLEET_ROSTER'
        jevMode = 'JEV_MODE'
        checkpointRestart = 'CHECKPOINT_RESTART'
    }
    foreach ($field in $map.Keys) {
        $value = $Entry.$field
        if ($null -eq $value -or [string]::IsNullOrWhiteSpace([string]$value)) { continue }
        $environment[$map[$field]] = [string]$value
    }
    # An entry with no engine field runs on claude-code, and ENGINE is set to say so, because the
    # supervisor inherits the keeper's environment and an ENGINE set there would otherwise pick the
    # program for a Claude entry.
    if ($null -eq $engineProperty) { $environment['ENGINE'] = 'claude-code' }
    # jevLive is array-valued, so it cannot ride $map's loop above: a [string]
    # cast on an array joins with $OFS, a space by default, and both shell
    # halves split JEV_LIVE on commas, so a space-joined value would read back
    # as one bogus id and refuse the launch. An empty or absent array carries
    # nothing, the same "not set" state the loop above gives every other field.
    # A present field that is not an array, the likely typo of writing
    # jevLive as a bare string by analogy with the scalar jevMode beside it,
    # is thrown rather than silently dropped, the same rule Read-KeeperRoster
    # holds 'enabled' to: a field of the wrong type is told that instead of
    # being read as absent.
    $jevLiveProperty = $Entry.PSObject.Properties['jevLive']
    if ($null -ne $jevLiveProperty -and $null -ne $jevLiveProperty.Value -and $jevLiveProperty.Value -isnot [System.Array]) {
        throw "roster '$RosterPath' entry '$name' has a 'jevLive' field that is not a JSON array: write jevLive as an array, e.g. [`"turn-disposition`"]"
    }
    if ($Entry.jevLive -is [System.Array] -and $Entry.jevLive.Count -gt 0) {
        $environment['JEV_LIVE'] = ($Entry.jevLive | ForEach-Object { [string]$_ }) -join ','
    }
    # lifetime is a closed set compared byte-exact, the roster validator's rule,
    # so a value the validator would refuse is not read as standing here.
    $lifetimeProperty = $Entry.PSObject.Properties['lifetime']
    $lifetime = 'standing'
    if ($null -ne $lifetimeProperty) {
        $lifetime = $lifetimeProperty.Value
        if (-not ($lifetime -is [string] -and ($lifetime -ceq 'standing' -or $lifetime -ceq 'goal'))) {
            throw "roster '$RosterPath' entry '$name' has a 'lifetime' field that is not standing or goal"
        }
    }
    $goalProperty = $Entry.PSObject.Properties['goal']
    $hasGoal = $null -ne $goalProperty -and $null -ne $goalProperty.Value
    if ($hasGoal -and [string]::IsNullOrWhiteSpace($RunDirectory)) {
        throw "roster '$RosterPath' entry '$name' carries a 'goal' field and no -RunDirectory was given to write goal.json into"
    }
    if (-not [string]::IsNullOrWhiteSpace($RunDirectory)) {
        $goalPath = Join-Path $RunDirectory 'goal.json'
        if ($hasGoal) {
            # -InputObject rather than the pipeline, so the block is serialized as
            # the one object it is and its arrays stay arrays.
            $json = ConvertTo-Json -InputObject $goalProperty.Value -Depth 4
            [System.IO.File]::WriteAllText($goalPath, $json, [System.Text.UTF8Encoding]::new($false))
            $environment['GOAL_FILE'] = $goalPath
        } elseif (Test-Path -LiteralPath $goalPath -PathType Container) {
            throw "run directory '$RunDirectory' holds a goal.json that is not a file: remove it, since entry '$name' carries no goal"
        } elseif (Test-Path -LiteralPath $goalPath) {
            # A remove that fails stops the start, so a stale goal is never left
            # beside a launch that names none.
            try {
                Remove-Item -LiteralPath $goalPath -Force -ErrorAction Stop
            } catch {
                throw "could not remove the stale goal.json at '$goalPath': $($_.Exception.Message)"
            }
        }
    }
    $environment['LIFETIME'] = $lifetime
    # Every keeper-launched supervisor's run directory belongs to the roster,
    # so bin/supervise.sh is told to write settings.json fresh from this
    # environment at each start rather than keep a file an earlier start left.
    $environment['SETTINGS_FROM_ROSTER'] = '1'
    return @{ Arguments = $arguments.ToArray(); Environment = $environment }
}

<#
.SYNOPSIS
Quotes one argument for a native command line the way CreateProcess parsing expects.

.DESCRIPTION
A process is started from one command line rather than an argument array, so an argument carrying a
space (a workdir under a path with spaces) would arrive as two unless it is quoted here. An
argument with no space, tab or quote is passed as written. Every launch in this plugin that builds
a child's command line quotes through this one function, and Split-KeeperCommandLine below undoes
exactly what it writes, so a reader of the process list gets each argument back as it was given.
#>
function ConvertTo-NativeArgument {
    param([Parameter(Mandatory)][AllowEmptyString()][string]$Text)
    if ($Text.Length -gt 0 -and $Text -notmatch '[\s"]') { return $Text }
    $escaped = $Text -replace '(\\*)"', '$1$1\"'
    $escaped = $escaped -replace '(\\+)$', '$1$1'
    return '"' + $escaped + '"'
}

<#
.SYNOPSIS
Splits a Windows command line into its tokens, the executable first.

.DESCRIPTION
A command line is one string that the process which started another wrote, and the reader has to
undo its quoting. The executable is read as CreateProcess reads it: up to the closing quote when it
opens with one, otherwise up to the first space or tab, with no backslash handling, since a path
such as "C:\Program Files\Git\bin\bash.exe" carries backslashes that escape nothing. Every later
token follows the Microsoft C runtime rules that ConvertTo-NativeArgument above
writes to: a space or tab outside quotes ends a token, a quote toggles quoting, a doubled quote
inside quotes is one literal quote, 2n backslashes before a quote are n backslashes and the quote
toggles, 2n+1 backslashes before a quote are n backslashes and a literal quote, and backslashes
before anything else are kept as written. An unclosed quote runs to the end of the line.

Returns a string array, empty for a blank line.
#>
function Split-KeeperCommandLine {
    param([Parameter(Mandatory)][AllowEmptyString()][string]$CommandLine)
    $tokens = New-Object System.Collections.Generic.List[string]
    $text = $CommandLine
    $length = $text.Length
    $i = 0
    while ($i -lt $length -and ($text[$i] -eq [char]' ' -or $text[$i] -eq [char]"`t")) { $i++ }
    if ($i -ge $length) { return , $tokens.ToArray() }

    $token = New-Object System.Text.StringBuilder
    if ($text[$i] -eq [char]'"') {
        $i++
        while ($i -lt $length -and $text[$i] -ne [char]'"') { [void]$token.Append($text[$i]); $i++ }
        if ($i -lt $length) { $i++ }
    } else {
        while ($i -lt $length -and $text[$i] -ne [char]' ' -and $text[$i] -ne [char]"`t") { [void]$token.Append($text[$i]); $i++ }
    }
    $tokens.Add($token.ToString())

    while ($true) {
        while ($i -lt $length -and ($text[$i] -eq [char]' ' -or $text[$i] -eq [char]"`t")) { $i++ }
        if ($i -ge $length) { break }
        $token = New-Object System.Text.StringBuilder
        $quoted = $false
        while ($i -lt $length) {
            $c = $text[$i]
            if (-not $quoted -and ($c -eq [char]' ' -or $c -eq [char]"`t")) { break }
            if ($c -eq [char]'\') {
                $run = 0
                while ($i -lt $length -and $text[$i] -eq [char]'\') { $run++; $i++ }
                if ($i -lt $length -and $text[$i] -eq [char]'"') {
                    [void]$token.Append([char]'\', [int][Math]::Floor($run / 2))
                    if ($run % 2 -eq 1) { [void]$token.Append([char]'"'); $i++ }
                } else {
                    [void]$token.Append([char]'\', $run)
                }
                continue
            }
            if ($c -eq [char]'"') {
                if ($quoted -and $i + 1 -lt $length -and $text[$i + 1] -eq [char]'"') {
                    [void]$token.Append([char]'"'); $i += 2
                } else {
                    $quoted = -not $quoted; $i++
                }
                continue
            }
            [void]$token.Append($c); $i++
        }
        $tokens.Add($token.ToString())
    }
    return , $tokens.ToArray()
}

<#
.SYNOPSIS
Finds the live supervisor for this persona in a list of process records, or returns nothing.

.DESCRIPTION
Processes is a list of records carrying ProcessId, ParentProcessId and CommandLine, which is the
shape Get-CimInstance Win32_Process returns; a record with no command line is skipped. Executable
is the bash the wrapper launches with, and Arguments is the wrapper's full argument array: the
supervisor script path first, then what Build-SupervisorInvocation returned.

A record matches when its executable token equals Executable and the three tokens after it equal the
first three elements of Arguments, which are the supervise.sh path, the working directory and the
persona name. The executable is compared ignoring case and treating / and \ as the same character,
since the env file may spell the launcher either way, and nothing else about that path is
normalized. So Executable must be the full path the launcher runs as, spelled as its command line
carries it, since another spelling of the same file does not match. It is read because one
supervisor is three bash.exe processes carrying the same arguments: the Git launcher the keeper
starts and waits on, whose exit code is the supervisor's, and two MSYS bash.exe processes under it
spelled ..\usr\bin\bash.exe, one of them a long-lived fork. A fork orphaned by a supervisor that has
exited carries this persona's arguments with no live parent, and only the executable tells it from a
supervisor that is still running.

The three argument tokens are compared whole and ignoring case, as the roster lookup does, so dev
never matches dev-plugin. No later token is read, so a supervisor launched under an earlier roster,
with another channel name or extra arguments, still matches. The strings are compared in the forms
Build-SupervisorInvocation emits and no path is converted here, so a supervisor started under
another spelling of the same path does not match.

Among the matches, the record returned is the first whose parent is not itself a match, so a
launcher started from another launcher for the same persona yields the outer one.

Returns the matching record, or $null.
#>
function Find-KeeperLiveSupervisor {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Processes,
        [Parameter(Mandatory)][string]$Executable,
        [Parameter(Mandatory)][string[]]$Arguments
    )
    $ignoreCase = [System.StringComparison]::OrdinalIgnoreCase
    $launcher = $Executable.Replace('/', '\')
    $matched = New-Object System.Collections.Generic.List[object]
    foreach ($record in $Processes) {
        if ($null -eq $record) { continue }
        $line = [string]$record.CommandLine
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        # A match's command line carries the script path as written, since a path holds no quote
        # for the tokenizer to undo, so a line without it is passed over before it is tokenized.
        if ($line.IndexOf($Arguments[0], $ignoreCase) -lt 0) { continue }
        $tokens = Split-KeeperCommandLine -CommandLine $line
        if ($tokens.Count -lt 4) { continue }
        if (-not [string]::Equals($tokens[0].Replace('/', '\'), $launcher, $ignoreCase)) { continue }
        $same = $true
        for ($k = 0; $k -lt 3; $k++) {
            if (-not [string]::Equals($tokens[$k + 1], $Arguments[$k], $ignoreCase)) { $same = $false; break }
        }
        if ($same) { $matched.Add($record) }
    }
    $matchedIds = @($matched | ForEach-Object { [string]$_.ProcessId })
    foreach ($record in $matched) {
        if ($matchedIds -notcontains [string]$record.ParentProcessId) { return $record }
    }
    return $null
}

<#
.SYNOPSIS
Adds one wait step's elapsed time to the count of seconds a live supervisor's log has been quiet.

.DESCRIPTION
QuietSeconds is the count so far, which the caller sets to 0 at the start of its wait and whenever
the log's last write time reads differently from the read before. StepSeconds is how long one wait
step took, measured on a Stopwatch, which a change of the wall clock does not move. StepCapSeconds
is the most one step adds. A machine suspended or a virtual machine paused inside one step can make
that step read far longer than an ordinary one, and the cap counts such a step as no more than a
few ordinary steps, so time the machine did not run is not taken as the supervisor's silence.

Returns the new count. Nothing here reads a file or a clock.
#>
function Add-KeeperQuietSeconds {
    param(
        [Parameter(Mandatory)][double]$QuietSeconds,
        [Parameter(Mandatory)][double]$StepSeconds,
        [Parameter(Mandatory)][double]$StepCapSeconds
    )
    return ($QuietSeconds + [Math]::Min($StepSeconds, $StepCapSeconds))
}

<#
.SYNOPSIS
Says whether a live supervisor's log has been silent past the bound.

.DESCRIPTION
QuietSeconds is how long the supervisor's log has gone without a write, the caller's count from
Add-KeeperQuietSeconds in whole seconds, and BoundSeconds the silence allowed. The supervisor is
silent only once the count is more than the bound, so a count exactly at the bound is not yet
silence.

Returns $true or $false. Nothing here reads a file or the clock.
#>
function Test-KeeperSupervisorSilent {
    param(
        [Parameter(Mandatory)][int]$QuietSeconds,
        [Parameter(Mandatory)][int]$BoundSeconds
    )
    return ($QuietSeconds -gt $BoundSeconds)
}

<#
.SYNOPSIS
Returns the newest child handle a supervisor wrote under a run directory, or nothing.

.DESCRIPTION
A supervisor records the child it launched or adopted in <run directory>/child-<n>/handle.json.
Child directories are reused across supervisor runs, so the newest handle is the one with the
greatest launchedAt inside it, as the supervisor's own reader picks it, and never the newest file.
A handle that cannot be read or parsed, or that carries no numeric launchedAt, is passed over. A run
directory that cannot be listed throws.

Returns the parsed handle, whose process ids are the digit strings the supervisor wrote or $null,
or $null where the run directory holds no readable handle.
#>
function Read-KeeperNewestHandle {
    param([Parameter(Mandatory)][string]$RunDirectory)
    $best = $null
    $bestAt = [double]::NegativeInfinity
    foreach ($directory in @(Get-ChildItem -LiteralPath $RunDirectory -Directory -ErrorAction Stop)) {
        if ($directory.Name -notmatch '\Achild-[0-9]+\z') { continue }
        try {
            $path = Join-Path $directory.FullName 'handle.json'
            $handle = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8) | ConvertFrom-Json -ErrorAction Stop
            if ($null -eq $handle -or $null -eq $handle.launchedAt) { continue }
            $at = [double]$handle.launchedAt
        } catch {
            continue
        }
        if ($at -gt $bestAt) { $bestAt = $at; $best = $handle }
    }
    return $best
}

<#
.SYNOPSIS
Says whether two reads of one process id's start time name the same process.

.DESCRIPTION
RecordedUtc and StartedUtc are two start times read for one process id, each in UTC. Windows hands
an id out again once its process is gone, so a start more than ToleranceSeconds from the other
belongs to another process under the same id. The tolerance covers the precision each source keeps.

Returns $true for the same process, $false otherwise. Nothing here reads a process or the clock.
#>
function Test-KeeperStartWithin {
    param(
        [Parameter(Mandatory)][DateTime]$RecordedUtc,
        [Parameter(Mandatory)][DateTime]$StartedUtc,
        [Parameter(Mandatory)][double]$ToleranceSeconds
    )
    return ([Math]::Abs(($RecordedUtc - $StartedUtc).TotalSeconds) -le $ToleranceSeconds)
}

<#
.SYNOPSIS
Says whether start ticks a handle records match the ticks read for the process now.

.DESCRIPTION
Recorded is the start ticks a child handle carries, and Live the start ticks the caller read for the
same process id now, each Get-Process's StartTime.Ticks as a decimal digit string, or empty where
nothing was read. The supervisor compares its own pairs the same way, by equality of the one value
both reads take from Get-Process, so no time conversion stands between them. A Recorded that is not
ASCII digits within the Int64 range is no reading, and matches nothing.

Returns $true where both name one start, $false otherwise. Nothing here reads a process or throws.
#>
function Test-KeeperSameTicks {
    param(
        [AllowEmptyString()][string]$Recorded = '',
        [AllowEmptyString()][string]$Live = ''
    )
    $parsed = [int64]0
    if (-not [int64]::TryParse($Recorded, [System.Globalization.NumberStyles]::None, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$parsed)) { return $false }
    return [string]::Equals($Recorded, $Live, [System.StringComparison]::Ordinal)
}

<#
.SYNOPSIS
Selects the processes of one supervisor's family that the keeper ends beside the launcher it waited on.

.DESCRIPTION
Processes is a list of records carrying ProcessId, ParentProcessId, CommandLine and CreationDate,
read in one pass over the machine's process list. Arguments is the wrapper's full argument array, as
Find-KeeperLiveSupervisor takes it. LauncherId is the process the keeper waits on and ends through
its own handle. HolderId, ChildId, ChildTicks, SupervisorId and SupervisorTicks are what the newest
child handle records: the Windows process ids of the child's stdin holder, of the child and of the
supervisor that wrote the handle, and the child's and that supervisor's start ticks, each the digit
string the handle carries, or empty where no handle is readable or it records none. ChildLiveTicks
and SupervisorLiveTicks are the start ticks the caller read for the processes ChildId and
SupervisorId name now, as Get-Process gives them, or empty where the process is gone or its start
could not be read.

A record is in the family when the three tokens after its executable equal the first three elements
of Arguments, compared as Find-KeeperLiveSupervisor compares them. The executable is not compared,
since the interpreter and its forks run under another spelling of bash than the launcher. A record
with no command line is never in the family. From the family these are left out, in this order:

  launcher     the record whose id is LauncherId, which the keeper ends through its own handle;
  handle       a record HolderId or ChildId names, and every descendant of such a record.

Of the records left, the interpreter is each one whose parent is LauncherId and whose start time is
no earlier than the launcher record's. Windows keeps the parent link on a child after its parent has
exited and hands the parent's id out again, so a process an earlier supervisor left, such as its
child's pipeline stage, can name as its parent an id the launcher now holds. That process started
before the launcher, and the start time keeps it out. Where the list holds no record for LauncherId,
or either start time is missing, no interpreter is selected. The interpreter is the process a
relaunched supervisor would otherwise find still holding the handle, so it is selected whatever is
under it. The handle's supervisor id never selects or spares a record.

Every other record left that no record names as its parent is a stuck fork. A stuck fork is
selected only where it passes three tests, checked in this order:

  interpreter  its parent chain, followed from parent to parent through the records of the list,
               reaches a selected interpreter. A link is followed only where both start times are
               present and the parent started no later than the record under it, since a parent
               that started after its child holds a reused id and names no ancestor. The walk
               stops at an id it has already passed, and after 64 links, and reaches nothing then.
  child        the child is known: ChildId names a record of the family and ChildLiveTicks matches
               ChildTicks.
  handle       the handle is this supervisor's: SupervisorId is the id of a selected interpreter
               and SupervisorLiveTicks matches SupervisorTicks.

Both ticks pairs are compared by Test-KeeperSameTicks. A stuck fork that fails a test is returned as
left, for the caller to log and leave, with the name of the first test it fails and that test's
reason: interpreter, it is not under this supervisor's interpreter; child, the child is not known;
handle, the handle is not this supervisor's.

The child's pipeline stage is a bash under the interpreter carrying the interpreter's own command
line, and on this platform it has no child record of its own, since the engine runs under a process
whose parent is gone from the list. So only the child's id and start tell the stage from a stuck
fork. The supervisor starts its child's stage before it writes that child's handle, so until the
write the newest handle can be an older one whose child is still alive, and the fresh stage would
read as a stuck fork. Only a handle the interpreter wrote names the stage of this supervisor's
child. Where the child or the handle test fails, as with no handle, no ticks, an id naming no record
of the family, an id a stuck fork now holds after the child's process is gone, or a handle another
process wrote, no fork is selected. A stage an earlier supervisor of the same persona left has the
family's command line and nothing under it too, and no handle this supervisor wrote names it. Its
parent is that supervisor's interpreter, which is gone from the list or whose id a process started
after the stage now holds, so the interpreter test leaves it. The holder id and the child id spare
by the id alone, which can only spare too much: the holder runs another script, so it is never in
the family, and its id keeps out anything of the family under it.

Each parent link is read as the list gives it. The caller checks each selected record against the
live process before it ends it.

Returns an object whose Selected holds the records to end, the interpreter first, and whose Left
holds one object per stuck fork left, carrying its ProcessId, its Name, the Test it failed first as
one of the tokens interpreter, child or handle, and the Reason, the sentence the caller logs for
that test. Either may be empty. Nothing here throws on a value the handle or a read carries.
#>
function Select-KeeperSupervisorFamily {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Processes,
        [Parameter(Mandatory)][string[]]$Arguments,
        [Parameter(Mandatory)][int]$LauncherId,
        [AllowEmptyString()][string]$HolderId = '',
        [AllowEmptyString()][string]$ChildId = '',
        [AllowEmptyString()][string]$ChildTicks = '',
        [AllowEmptyString()][string]$ChildLiveTicks = '',
        [AllowEmptyString()][string]$SupervisorId = '',
        [AllowEmptyString()][string]$SupervisorTicks = '',
        [AllowEmptyString()][string]$SupervisorLiveTicks = ''
    )
    $ignoreCase = [System.StringComparison]::OrdinalIgnoreCase
    $launcher = [string]$LauncherId
    $childrenOf = @{}
    $byId = @{}
    $family = New-Object System.Collections.Generic.List[object]
    foreach ($record in $Processes) {
        if ($null -eq $record) { continue }
        $id = [string]$record.ProcessId
        $parent = [string]$record.ParentProcessId
        $byId[$id] = $record
        if ($parent.Length -gt 0 -and $parent -ne $id) {
            if (-not $childrenOf.ContainsKey($parent)) { $childrenOf[$parent] = New-Object System.Collections.Generic.List[string] }
            $childrenOf[$parent].Add($id)
        }
        $line = [string]$record.CommandLine
        if ([string]::IsNullOrWhiteSpace($line)) { continue }
        if ($line.IndexOf($Arguments[0], $ignoreCase) -lt 0) { continue }
        $tokens = Split-KeeperCommandLine -CommandLine $line
        if ($tokens.Count -lt 4) { continue }
        $same = $true
        for ($k = 0; $k -lt 3; $k++) {
            if (-not [string]::Equals($tokens[$k + 1], $Arguments[$k], $ignoreCase)) { $same = $false; break }
        }
        if ($same) { $family.Add($record) }
    }

    # Every id the handle clause leaves out: the two the handle names, then all under them. The
    # set also stops the walk at an id it has already taken, so a list whose parent links loop ends.
    $spared = New-Object 'System.Collections.Generic.HashSet[string]'
    $queue = New-Object 'System.Collections.Generic.Queue[string]'
    foreach ($named in @($HolderId, $ChildId)) {
        if ($named.Length -gt 0 -and $spared.Add($named)) { $queue.Enqueue($named) }
    }
    while ($queue.Count -gt 0) {
        $node = $queue.Dequeue()
        if (-not $childrenOf.ContainsKey($node)) { continue }
        foreach ($child in $childrenOf[$node]) {
            if ($spared.Add($child)) { $queue.Enqueue($child) }
        }
    }

    # The child is known only where the record the child id names started at the ticks the handle says.
    $childKnown = $false
    if ($ChildId.Length -gt 0 -and (Test-KeeperSameTicks -Recorded $ChildTicks -Live $ChildLiveTicks)) {
        foreach ($record in $family) { if ([string]$record.ProcessId -eq $ChildId) { $childKnown = $true; break } }
    }
    $launcherUtc = $null
    foreach ($record in $Processes) {
        if ($null -eq $record -or [string]$record.ProcessId -ne $launcher) { continue }
        if ($null -ne $record.CreationDate) { $launcherUtc = ([DateTime]$record.CreationDate).ToUniversalTime() }
        break
    }
    $interpreters = New-Object System.Collections.Generic.List[object]
    $stuck = New-Object System.Collections.Generic.List[object]
    foreach ($record in $family) {
        $id = [string]$record.ProcessId
        if ($id -eq $launcher -or $spared.Contains($id)) { continue }
        $underLauncher = [string]$record.ParentProcessId -eq $launcher -and $null -ne $launcherUtc -and
            $null -ne $record.CreationDate -and ([DateTime]$record.CreationDate).ToUniversalTime() -ge $launcherUtc
        if ($underLauncher) { $interpreters.Add($record) }
        elseif (-not $childrenOf.ContainsKey($id)) { $stuck.Add($record) }
    }

    # The handle is this supervisor's only where its writer is a selected interpreter that started at
    # the ticks the handle says. The id gates the forks and selects nothing.
    $chosen = New-Object 'System.Collections.Generic.HashSet[string]'
    foreach ($record in $interpreters) { [void]$chosen.Add([string]$record.ProcessId) }
    $handleOwn = $false
    if ($SupervisorId.Length -gt 0 -and (Test-KeeperSameTicks -Recorded $SupervisorTicks -Live $SupervisorLiveTicks)) {
        $handleOwn = $chosen.Contains($SupervisorId)
    }

    $forks = New-Object System.Collections.Generic.List[object]
    $left = New-Object System.Collections.Generic.List[object]
    foreach ($record in $stuck) {
        # The walk up the parent links to a selected interpreter. A link to a parent missing from the
        # list, started after the record under it, or with either start time missing is not followed,
        # and the ids passed and the link count end a list whose links loop or run long.
        $underInterpreter = $false
        $node = $record
        $passed = New-Object 'System.Collections.Generic.HashSet[string]'
        for ($links = 0; $links -lt 64; $links++) {
            $aboveId = [string]$node.ParentProcessId
            if ($aboveId.Length -eq 0 -or -not $passed.Add($aboveId) -or -not $byId.ContainsKey($aboveId)) { break }
            $above = $byId[$aboveId]
            if ($null -eq $node.CreationDate -or $null -eq $above.CreationDate) { break }
            if (([DateTime]$above.CreationDate).ToUniversalTime() -gt ([DateTime]$node.CreationDate).ToUniversalTime()) { break }
            if ($chosen.Contains($aboveId)) { $underInterpreter = $true; break }
            $node = $above
        }
        $test = $null
        $reason = $null
        if (-not $underInterpreter) { $test = 'interpreter'; $reason = "it is not under this supervisor's interpreter" }
        elseif (-not $childKnown) { $test = 'child'; $reason = 'the child is not known' }
        elseif (-not $handleOwn) { $test = 'handle'; $reason = "the handle is not this supervisor's" }
        if ($null -eq $test) { $forks.Add($record) }
        else { $left.Add([pscustomobject]@{ ProcessId = $record.ProcessId; Name = $record.Name; Test = $test; Reason = $reason }) }
    }
    return [pscustomobject]@{ Selected = @($interpreters.ToArray() + $forks.ToArray()); Left = @($left.ToArray()) }
}

# The two scripts a fleet supervisor's command line can name as the script it runs, the checkout's
# and the installed route's launcher, and the roster both read when their command line names none,
# which is the default each declares for -Roster.
$script:FleetSupervisorScriptNames = @('Start-Fleet.ps1', 'Start-InstalledFleet.ps1')
$script:FleetDefaultRosterPath = 'D:/personas/fleet.json'

<#
.SYNOPSIS
Says whether one command line is a fleet supervisor that will start the personas of the given roster.

.DESCRIPTION
A keeper that hands its persona off needs a fleet supervisor that keeps running and reads the
keeper's own roster. The line is tokenized with Split-KeeperCommandLine. It counts where the token
after the first -File is a path whose file name is one of the fleet scripts, compared whole and
ignoring case, so a line that only mentions such a script, as an editor's or a registration's
does, is not one. Among the tokens after the script, a -Once is the single tick a test or a hand
run starts, which ends before it would start anything again, so it does not count. The roster the
process serves is the token after -Roster, and the scripts' default where the line carries none.
It is compared with RosterPath ignoring case and treating / and \ as the same character, and
nothing else about either path is normalized, so a fleet supervisor on another roster does not
count. -File, -Once and -Roster are compared whole and ignoring case, and no abbreviation of them
is read.

Returns $true or $false. Nothing here reads the process list.
#>
function Test-KeeperFleetSupervisorCommandLine {
    param(
        [Parameter(Mandatory)][AllowEmptyString()][string]$CommandLine,
        [Parameter(Mandatory)][string]$RosterPath
    )
    $ignoreCase = [System.StringComparison]::OrdinalIgnoreCase
    # A line that names no fleet script is passed over before it is tokenized, as most lines of a
    # process list are.
    $carries = $false
    foreach ($name in $script:FleetSupervisorScriptNames) {
        if ($CommandLine.IndexOf($name, $ignoreCase) -ge 0) { $carries = $true; break }
    }
    if (-not $carries) { return $false }
    $tokens = Split-KeeperCommandLine -CommandLine $CommandLine
    $scriptAt = -1
    for ($k = 1; $k -lt $tokens.Count - 1; $k++) {
        if (-not [string]::Equals($tokens[$k], '-File', $ignoreCase)) { continue }
        $leaf = $tokens[$k + 1].Substring($tokens[$k + 1].LastIndexOfAny([char[]]@('\', '/')) + 1)
        foreach ($name in $script:FleetSupervisorScriptNames) {
            if ([string]::Equals($leaf, $name, $ignoreCase)) { $scriptAt = $k + 1; break }
        }
        break
    }
    if ($scriptAt -lt 0) { return $false }
    $served = $script:FleetDefaultRosterPath
    for ($k = $scriptAt + 1; $k -lt $tokens.Count; $k++) {
        if ([string]::Equals($tokens[$k], '-Once', $ignoreCase)) { return $false }
        if ([string]::Equals($tokens[$k], '-Roster', $ignoreCase) -and $k + 1 -lt $tokens.Count) { $served = $tokens[$k + 1] }
    }
    return [string]::Equals($served.Replace('/', '\'), $RosterPath.Replace('/', '\'), $ignoreCase)
}

# The two shapes a roster repo may take, the same two hooks/roster.ts's HTTPS_REPO_RE and
# SSH_REPO_RE admit: https://<host>/<path> with no userinfo, port, query or fragment, and
# git@<host>:<path>. A host is dot-separated labels of letters, digits and hyphens, neither
# starting nor ending with a hyphen. A path is slash-separated segments of letters, digits,
# underscore, hyphen and dot, each starting with something other than a dot, so no segment is .
# or .., with one trailing slash allowed. Anchored with \A and \z rather than ^ and $, since the
# .NET $ also matches before a trailing newline and the JavaScript $ does not.
$script:FleetRepoHostPattern = '[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*'
$script:FleetRepoSegmentPattern = '[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*'
$script:FleetRepoPathPattern = "$($script:FleetRepoSegmentPattern)(?:/$($script:FleetRepoSegmentPattern))*/?"
$script:FleetRepoHttpsPattern = "\Ahttps://(?:$($script:FleetRepoHostPattern))/(?:$($script:FleetRepoPathPattern))\z"
$script:FleetRepoSshPattern = "\Agit@(?:$($script:FleetRepoHostPattern)):(?:$($script:FleetRepoPathPattern))\z"

<#
.SYNOPSIS
Judges a roster repo value against the two shapes git may be handed, returning the refusal or nothing.

.DESCRIPTION
The fleet supervisor runs git clone on the value under the task account, so the value is checked
here, in the process that runs git, against the same two shapes the roster validator in
hooks/roster.ts admits: a roster hand-edited past that validator still cannot pass git an option
such as --upload-pack=x or a local path such as C:/anything. Neither shape can start with a
hyphen or name a local path. The host is unrestricted beyond its label shape, so a localhost or
an IP literal passes. The match is case-sensitive, as the validator's is, so the scheme and the
user are lower case; the host and the path may carry either case.

Returns $null for a value in one of the two shapes, else one line naming the rule, the same
sentence the validator's refusal carries.
#>
function Test-FleetRepoUrl {
    param([AllowNull()][AllowEmptyString()][string]$Url)
    $text = [string]$Url
    $options = [System.Text.RegularExpressions.RegexOptions]::CultureInvariant
    if ([regex]::IsMatch($text, $script:FleetRepoHttpsPattern, $options) -or [regex]::IsMatch($text, $script:FleetRepoSshPattern, $options)) { return $null }
    return 'must be https://<host>/<path> with no userinfo, port, query or fragment, or git@<host>:<path>'
}

<#
.SYNOPSIS
Reads a KEY=value env file into an ordered hashtable.

.DESCRIPTION
Blank lines and lines whose first non-blank character is # are skipped. The first = is the
separator, so a value may itself contain = or ;. Key and value are both trimmed of surrounding
whitespace, since a space either side of the = is spacing in the file rather than part of a path,
and an untrimmed one reaches CreateProcess as a file name that does not exist. A line with no =, or
with nothing before it, is skipped. A key that appears twice takes the last
value and is named in the Duplicates list, so the caller can record that the earlier value was
overridden. The file is read as UTF-8 (Windows PowerShell 5.1 would otherwise read a BOM-less file
in the ANSI code page) and a read failure throws so the caller records it rather than treating the
file as empty.

A value wrapped in a matching pair of double or single quotes loses that pair and is named in the
Unquoted list. Quoting a path with spaces is how the same value would be written in a shell, and a
quoted value passed through as written reaches CreateProcess with the quotes inside the file name,
which fails as file-not-found. Only a matching outer pair is stripped: a value carrying one quote,
or two that do not match, is kept as written.

Returns a hashtable: Values is an ordered hashtable of key to value; Duplicates and Unquoted are
lists of key names.
#>
function Read-KeeperEnvFile {
    param([Parameter(Mandatory)][string]$Path)
    $result = [ordered]@{}
    $duplicates = New-Object System.Collections.Generic.List[string]
    $unquoted = New-Object System.Collections.Generic.List[string]
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8 -ErrorAction Stop) {
        if ([string]::IsNullOrWhiteSpace($line) -or $line.TrimStart().StartsWith('#')) { continue }
        $parts = $line -split '=', 2
        if ($parts.Count -ne 2) { continue }
        $key = $parts[0].Trim()
        if ($key.Length -eq 0) { continue }
        $value = $parts[1].Trim()
        if ($value.Length -ge 2 -and ($value[0] -eq '"' -or $value[0] -eq "'") -and $value[-1] -eq $value[0]) {
            $value = $value.Substring(1, $value.Length - 2)
            if (-not $unquoted.Contains($key)) { $unquoted.Add($key) }
        }
        if ($result.Contains($key) -and -not $duplicates.Contains($key)) { $duplicates.Add($key) }
        $result[$key] = $value
    }
    return @{ Values = $result; Duplicates = $duplicates; Unquoted = $unquoted }
}

<#
.SYNOPSIS
Reads the roster file and returns every entry, enabled or not.

.DESCRIPTION
The fleet supervisor's reader: where Read-KeeperRoster answers for one name, this returns the whole
array, since the fleet supervisor decides for every entry and for every keeper whose entry is gone.
The file is read as UTF-8. A file that cannot be read or parsed, and one whose JSON is not an array,
are each a thrown error naming the roster path, so the caller logs the fault and leaves every live
keeper alone until the next tick. No entry is validated here: an entry's name, enabled field and
directories are judged per entry by the caller, so one bad entry costs that entry alone.

Returns an array of entry objects, empty for an empty array.
#>
function Read-FleetRoster {
    param([Parameter(Mandatory)][string]$Path)
    try {
        $raw = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop
        $parsed = ConvertFrom-Json -InputObject $raw -ErrorAction Stop
    } catch {
        throw "roster '$Path' could not be read: $($_.Exception.Message)"
    }
    if ($parsed -isnot [System.Array]) {
        throw "roster '$Path' reads as not an array: write a JSON array of entry objects"
    }
    # Windows PowerShell 5.1 returns a JSON array as one object[] rather than enumerating it, so it
    # is piped through ForEach-Object, which enumerates, before it is wrapped as a list.
    return , @($parsed | ForEach-Object { $_ })
}

<#
.SYNOPSIS
Returns the text that identifies what a keeper was started on: every field of the entry except enabled.

.DESCRIPTION
The fields are written as compact JSON in ordinal name order, so two entries carrying the same
values in another order fingerprint the same. enabled is left out because a flip of it is decided
as a retire or a start before any fingerprint is compared, so it reads as one action rather than a
retire followed by a restart on the new values.
#>
function Get-FleetEntryFingerprint {
    param([Parameter(Mandatory)][object]$Entry)
    $names = @($Entry.PSObject.Properties | ForEach-Object { $_.Name } | Where-Object { $_ -ne 'enabled' })
    [Array]::Sort($names, [System.StringComparer]::Ordinal)
    $ordered = [ordered]@{}
    foreach ($name in $names) { $ordered[$name] = $Entry.$name }
    return ConvertTo-Json -InputObject $ordered -Compress -Depth 10
}

<#
.SYNOPSIS
Reads the persona name a keeper's command line names, or returns nothing for a line that is no keeper's.

.DESCRIPTION
A keeper is a process whose command line carries one of LauncherNames as the file name of some
token, the path as the scheduler or the fleet supervisor wrote it, and a -Name token followed by a
value. The line is tokenized with Split-KeeperCommandLine, so a quoted path with spaces is one token
and the value comes back as it was given. The file name is the token's text after its last \ or /,
compared whole and ignoring case, so a token that merely contains a launcher's name inside a longer
file name is not it. -Name is compared ignoring case, as PowerShell binds it. A -Name with no value
after it, or one whose next token opens with a hyphen, names nothing. The fleet supervisor's own
line carries a launcher path after -KeeperLauncher and no -Name, so it names nothing either. A line
carrying -Release is the launcher's one-shot marker release, which exits without keeping anything,
so it names nothing.

Returns the -Name value, or $null.
#>
function Get-FleetKeeperName {
    param(
        [Parameter(Mandatory)][AllowEmptyString()][string]$CommandLine,
        [Parameter(Mandatory)][string[]]$LauncherNames
    )
    if ([string]::IsNullOrWhiteSpace($CommandLine)) { return $null }
    $ignoreCase = [System.StringComparison]::OrdinalIgnoreCase
    $carries = $false
    foreach ($launcher in $LauncherNames) {
        if ($CommandLine.IndexOf($launcher, $ignoreCase) -ge 0) { $carries = $true; break }
    }
    if (-not $carries) { return $null }
    $tokens = Split-KeeperCommandLine -CommandLine $CommandLine
    $launched = $false
    foreach ($token in $tokens) {
        $leaf = $token.Substring($token.LastIndexOfAny([char[]]@('\', '/')) + 1)
        foreach ($launcher in $LauncherNames) {
            if ([string]::Equals($leaf, $launcher, $ignoreCase)) { $launched = $true; break }
        }
        if ($launched) { break }
    }
    if (-not $launched) { return $null }
    foreach ($token in $tokens) {
        if ([string]::Equals($token, '-Release', $ignoreCase)) { return $null }
    }
    for ($k = 0; $k -lt $tokens.Count - 1; $k++) {
        if ([string]::Equals($tokens[$k], '-Name', $ignoreCase)) {
            $value = $tokens[$k + 1]
            if ($value.Length -eq 0 -or $value.StartsWith('-')) { return $null }
            return $value
        }
    }
    return $null
}

<#
.SYNOPSIS
Finds the live keeper for one persona in a list of process records, or returns nothing.

.DESCRIPTION
Processes is a list of records carrying ProcessId, ParentProcessId and CommandLine, the shape
Get-CimInstance Win32_Process returns; a record with no command line is skipped. A record matches
when Get-FleetKeeperName reads Name off its command line, compared whole and ignoring case as the
roster lookup compares, so alpha never matches alpha2. Find-KeeperLiveSupervisor is not reused here
because it compares the three tokens after the executable, and a keeper's line opens with the
PowerShell switches before the script path.

Among the matches, the record returned is the first whose parent is not itself a match, so a
keeper started through a shell wrapper yields the outer process.

Returns the matching record, or $null.
#>
function Find-FleetLiveKeeper {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Processes,
        [Parameter(Mandatory)][string[]]$LauncherNames,
        [Parameter(Mandatory)][string]$Name
    )
    $matched = New-Object System.Collections.Generic.List[object]
    foreach ($record in $Processes) {
        if ($null -eq $record) { continue }
        $found = Get-FleetKeeperName -CommandLine ([string]$record.CommandLine) -LauncherNames $LauncherNames
        if ($null -ne $found -and [string]::Equals($found, $Name, [System.StringComparison]::OrdinalIgnoreCase)) { $matched.Add($record) }
    }
    $matchedIds = @($matched | ForEach-Object { [string]$_.ProcessId })
    foreach ($record in $matched) {
        if ($matchedIds -notcontains [string]$record.ParentProcessId) { return $record }
    }
    return $null
}

<#
.SYNOPSIS
Decides what the fleet supervisor does for one persona this tick, from the roster, the state record, the live keeper and the markers.

.DESCRIPTION
Present and Enabled are the roster's reading of the entry; Fingerprint is Get-FleetEntryFingerprint
of the entry where present. Record is the entry's fleet-state.json record or $null, read for its
action, pid, fingerprint, nextDelaySeconds, notBefore and retireRequestedAt. LiveProcessId is the
live keeper's id or $null. HoldPresent, RetiredPresent, RequestPresent and BootCurrent say whether
the run directory holds keeper.hold, the fleet supervisor's own fleet.retired sidecar, a
shutdown.request, and a keeper.boot naming the current boot. UptimeSeconds is how long the keeper
the record names lived where it has exited, and -1 where no such keeper is known.

The rows, in the order they are tried. A live keeper the record is already retiring is left alone
until RetireBoundSeconds have passed since the request, which is recorded once as retire-timeout
and then left alone again; an entry absent or disabled with any other live keeper is retired, and
a live keeper the record does not name is adopted, clearing a sidecar no shutdown.request is still
in flight beside; a live keeper whose entry's fingerprint differs from the one it started on is
retired, so the next ticks restart it on the new values. With no
live keeper: a retire in flight has completed, which is retired; an entry not wanted is retired
with nothing written where its record says otherwise, and is otherwise nothing; a run directory
holding the sidecar is released and started, since the fleet supervisor wrote that sidecar when
it asked the keeper to stop; a hold with no sidecar, the keeper's own policy hold or the operator's,
is held; a boot marker
naming this boot is parked; a keeper that exited inside the quick-exit uptime waits the ladder's
delay and doubles it up to the cap, one that lived the reset uptime puts the ladder back at the
base, and any other exit starts at once; a backoff, or a clone-failed, whose time has not come
is nothing; and everything else starts. A clone-failed record is the fleet supervisor's own, written
where an entry's repository could not be cloned before its first start, and it waits out its
notBefore as a backoff does, carrying the same ladder. held, parked and retired are recorded once,
so a second tick in the same state is nothing. Only the sidecar and the request count with a live
keeper, since a live keeper is the truth about the rest of its own run directory. A new row that
leaves a wanted entry down with no live keeper needs a fact in Get-KeeperHandoffDecision.

Returns a hashtable: Action is one of none, start, adopted, retire, retire-timeout, retired, held,
parked and backoff; Reason is one line of text fit for the log; Release says a start first removes
the request, the hold, the park marker, the boot marker where the park marker is beside it, and
the sidecar: shutdown.request, keeper.hold, keeper.park, keeper.boot and fleet.retired, so a boot
marker alone, which a stop by TERM or INT leaves, stays; ClearRetired says an adoption removes a
stale sidecar; DelaySeconds is a backoff's wait; NextDelaySeconds is the ladder value to carry,
which a start after a failed clone reads as the delay the next failure waits.
#>
function Get-FleetDecision {
    param(
        [Parameter(Mandatory)][bool]$Present,
        [Parameter(Mandatory)][bool]$Enabled,
        [AllowNull()][AllowEmptyString()][string]$Fingerprint,
        [AllowNull()][object]$Record,
        [AllowNull()][object]$LiveProcessId,
        [Parameter(Mandatory)][bool]$HoldPresent,
        [Parameter(Mandatory)][bool]$RetiredPresent,
        [Parameter(Mandatory)][bool]$RequestPresent,
        [Parameter(Mandatory)][bool]$BootCurrent,
        [Parameter(Mandatory)][int]$UptimeSeconds,
        [Parameter(Mandatory)][DateTime]$Now,
        [Parameter(Mandatory)][int]$RetireBoundSeconds
    )
    $wanted = $Present -and $Enabled
    $ladder = $script:FleetBaseDelaySeconds
    $recordAction = ''
    $recordPid = -1
    $recordFingerprint = $null
    if ($null -ne $Record) {
        $recordAction = [string]$Record.action
        if ($null -ne $Record.pid -and [string]$Record.pid -ne '') { $recordPid = [int]$Record.pid }
        if ($null -ne $Record.nextDelaySeconds -and [string]$Record.nextDelaySeconds -ne '') { $ladder = [int]$Record.nextDelaySeconds }
        if ($null -ne $Record.fingerprint) { $recordFingerprint = [string]$Record.fingerprint }
    }
    if ($ladder -lt $script:FleetBaseDelaySeconds) { $ladder = $script:FleetBaseDelaySeconds }
    $retireInFlight = $recordAction -eq 'retiring' -or $recordAction -eq 'retire-timeout'
    $notWantedReason = if (-not $Present) { 'the entry has left the roster' } else { 'the entry reads enabled false' }
    $result = @{ Action = 'none'; Reason = ''; Release = $false; ClearRetired = $false; DelaySeconds = 0; NextDelaySeconds = $ladder }

    if ($null -ne $LiveProcessId) {
        $samePid = $recordPid -eq [int]$LiveProcessId
        if ($retireInFlight -and $samePid) {
            if ($recordAction -eq 'retiring') {
                $requested = ConvertTo-FleetUtcTime $Record.retireRequestedAt
                if ($null -ne $requested -and ($Now - $requested).TotalSeconds -ge $RetireBoundSeconds) {
                    $result.Action = 'retire-timeout'
                    $result.Reason = "still live $RetireBoundSeconds s after the shutdown request, left alone until it exits"
                }
            }
            return $result
        }
        if (-not $wanted) {
            $result.Action = 'retire'; $result.Reason = $notWantedReason
            return $result
        }
        if (-not $samePid) {
            $result.Action = 'adopted'; $result.ClearRetired = $RetiredPresent -and -not $RequestPresent
            $result.Reason = 'a live keeper the state did not name'
            return $result
        }
        if ($Fingerprint -ne $recordFingerprint) {
            $result.Action = 'retire'; $result.Reason = 'the entry changed since its keeper started'
            return $result
        }
        return $result
    }

    if ($retireInFlight) {
        $result.Action = 'retired'; $result.Reason = 'the keeper exited after the shutdown request'
        return $result
    }
    if (-not $wanted) {
        if ($null -ne $Record -and $recordAction -ne 'retired') {
            $result.Action = 'retired'; $result.Reason = "$notWantedReason and no keeper is live, nothing written"
        }
        return $result
    }
    if ($RetiredPresent) {
        $result.Action = 'start'; $result.Release = $true
        $result.Reason = 'released: fleet.retired marks the stop as one this fleet supervisor asked for'
        return $result
    }
    if ($HoldPresent) {
        if ($recordAction -ne 'held') { $result.Action = 'held'; $result.Reason = 'keeper.hold with no fleet.retired beside it, the keeper''s own policy hold or the operator''s' }
        return $result
    }
    if ($BootCurrent) {
        if ($recordAction -ne 'parked') { $result.Action = 'parked'; $result.Reason = 'keeper.boot names the current boot' }
        return $result
    }
    if ($recordAction -eq 'started' -or $recordAction -eq 'adopted') {
        if ($UptimeSeconds -ge 0 -and $UptimeSeconds -lt $script:FleetQuickExitSeconds) {
            $next = $ladder * 2
            if ($next -gt $script:FleetMaxDelaySeconds) { $next = $script:FleetMaxDelaySeconds }
            $result.Action = 'backoff'; $result.DelaySeconds = $ladder; $result.NextDelaySeconds = $next
            $result.Reason = "the keeper exited after $UptimeSeconds s on no marker, next start in $ladder s"
            return $result
        }
        $result.Action = 'start'
        if ($UptimeSeconds -ge $script:KeeperResetUptimeSeconds) {
            $result.NextDelaySeconds = $script:FleetBaseDelaySeconds
            $result.Reason = "the keeper exited after $UptimeSeconds s, ladder reset"
        } else {
            $result.Reason = "the keeper exited after $UptimeSeconds s"
        }
        return $result
    }
    if ($recordAction -eq 'backoff' -or $recordAction -eq 'clone-failed') {
        $notBefore = ConvertTo-FleetUtcTime $Record.notBefore
        if ($null -ne $notBefore -and $Now -lt $notBefore) { return $result }
        $result.Action = 'start'
        $result.Reason = if ($recordAction -eq 'backoff') { 'the backoff delay has passed' } else { 'the clone retry delay has passed' }
        return $result
    }
    $result.Action = 'start'
    $result.Reason = if ($null -eq $Record) { 'no keeper is live and no state record names one' } else { "no keeper is live after $recordAction" }
    return $result
}

<#
.SYNOPSIS
Reads a time the fleet state carries as UTC, or returns nothing for an absent or unreadable one.

.DESCRIPTION
The state file writes every time as an ISO 8601 round-trip string, and ConvertFrom-Json under
Windows PowerShell 5.1 hands such a string back as a local DateTime, so a value may arrive as
either. A string is parsed with the invariant culture keeping its offset, and both forms are
returned as UTC.
#>
function ConvertTo-FleetUtcTime {
    param([AllowNull()][object]$Value)
    if ($null -eq $Value) { return $null }
    if ($Value -is [DateTime]) { return $Value.ToUniversalTime() }
    $parsed = [DateTime]::MinValue
    if ([DateTime]::TryParse([string]$Value, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind, [ref]$parsed)) {
        return $parsed.ToUniversalTime()
    }
    return $null
}
