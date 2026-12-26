# Pure functions of the orphan sweeper. Dot-sourced by bin/orphan-sweep.ps1, the wrapper the
# KitOrphanSweep scheduled task runs, and by test-personas/orphan-sweep-unit-test.mjs, so the rule
# and the seen-set bookkeeping exist once.
#
#   . (Join-Path $PSScriptRoot 'orphan-sweep-functions.ps1')
#
# Nothing here reads the process table, writes a file or touches a process. The functions take
# rows shaped as Win32_Process reports them (ProcessId, ParentProcessId, Name, CreationDate as a
# DateTime, CommandLine, KernelModeTime and UserModeTime in 100-nanosecond units) and return data.
# Every live read and every process end lives in the wrapper. Runs under Windows PowerShell 5.1.

# The images the rule names, by Name without the .exe suffix: the script and tool runtimes a tool
# call starts. Every other image, claude.exe and env.exe among them, is outside the rule.
$script:OrphanRuntimeImages = @('bash', 'sh', 'python', 'python3', 'node', 'pwsh', 'powershell', 'cmd', 'dotnet')

# Win32_Process reports KernelModeTime and UserModeTime in 100-nanosecond units.
$script:OrphanTicksPerSecond = 10000000

<#
.SYNOPSIS
Returns the file name of every whitespace- or quote-delimited token of a command line.

.DESCRIPTION
A token's file name is the text after its last forward or back slash. A null or empty command
line has no tokens. The allowlist matches on these names and never on a substring of the line,
so a process is spared where an allowlisted name is the file name of one of its tokens, a path
to that script among them, and a name that appears only inside a longer token spares nothing.
#>
function Get-OrphanTokenNames {
    param([AllowNull()][string]$CommandLine)
    $names = New-Object 'System.Collections.Generic.List[string]'
    if ([string]::IsNullOrEmpty($CommandLine)) { return , $names.ToArray() }
    foreach ($token in [regex]::Split($CommandLine, '[\s"'']+')) {
        if ($token.Length -eq 0) { continue }
        $cut = $token.LastIndexOfAny([char[]]@('/', '\'))
        $names.Add($token.Substring($cut + 1))
    }
    return , $names.ToArray()
}

<#
.SYNOPSIS
Classifies a process table and returns each flagged root with its subtree and the tree's CPU seconds.

.DESCRIPTION
A row is a flagged root when all four clauses hold, checked in this order:
  image      its Name without .exe is one of -Images (ordinal, case-insensitive);
  parent     its ParentProcessId names no row, or names a row created after it, which is a reused id;
  age        its CreationDate is more than -MinAgeHours hours before -Now;
  allowlist  no -Allowlist entry's match equals the file name of one token of its CommandLine.
A row with no CreationDate cannot be aged and is refused by the age clause.

The subtree comes from one parent-to-children map built once over the table. The map holds no edge
whose parent row was created after its child, so a reused-id orphan is a root of its own and never
appears inside another root's tree. The walk is breadth-first from the root, so Tree lists the root
first, and a visited set keeps a malformed table from looping.

Returns an array of PSCustomObjects, one per flagged root, in table order: Row (the root's row),
Tree (an int array of the subtree's process ids, root first), CpuSeconds (KernelModeTime plus
UserModeTime summed over the tree, in seconds) and MemberCpuSeconds (a hashtable of each member's
own CPU seconds, keyed by its Get-OrphanId id, or by its pid alone where the row has no CreationDate).
MemberCpuSeconds leaves out the members Get-OrphanAllowlistedIds spares, and CpuSeconds counts them.
Where -Refusals is given, each refused row's
ProcessId is set in it to the name of the clause that refused it, so a caller can tell which
clause kept a row out.
#>
function Select-OrphanRoots {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Rows,
        [Parameter(Mandatory)][DateTime]$Now,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Allowlist,
        [string[]]$Images = $script:OrphanRuntimeImages,
        [double]$MinAgeHours = 3,
        [hashtable]$Refusals
    )
    $imageSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($i in $Images) { [void]$imageSet.Add($i) }
    $allowSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $Allowlist) { [void]$allowSet.Add([string]$entry.match) }

    $byPid = @{}
    foreach ($row in $Rows) { $byPid[[int]$row.ProcessId] = $row }

    # One pass builds the children map. A parent is live for a row where its row exists and was
    # not created after the row; a row naming itself as parent carries no edge.
    $children = @{}
    $liveParent = @{}
    foreach ($row in $Rows) {
        $id = [int]$row.ProcessId
        $parent = $byPid[[int]$row.ParentProcessId]
        $live = $null -ne $parent -and ($null -eq $parent.CreationDate -or $null -eq $row.CreationDate -or $parent.CreationDate -le $row.CreationDate)
        $liveParent[$id] = $live
        if ($live -and [int]$parent.ProcessId -ne $id) {
            $key = [int]$parent.ProcessId
            if (-not $children.ContainsKey($key)) { $children[$key] = New-Object 'System.Collections.Generic.List[object]' }
            $children[$key].Add($row)
        }
    }

    $roots = New-Object 'System.Collections.Generic.List[object]'
    foreach ($row in $Rows) {
        $id = [int]$row.ProcessId
        $image = [string]$row.Name
        if ($image.EndsWith('.exe', [System.StringComparison]::OrdinalIgnoreCase)) { $image = $image.Substring(0, $image.Length - 4) }
        $clause = $null
        if (-not $imageSet.Contains($image)) { $clause = 'image' }
        elseif ($liveParent[$id]) { $clause = 'parent' }
        elseif ($null -eq $row.CreationDate -or ($Now.ToUniversalTime() - ([DateTime]$row.CreationDate).ToUniversalTime()).TotalHours -le $MinAgeHours) { $clause = 'age' }
        else {
            foreach ($name in (Get-OrphanTokenNames -CommandLine $row.CommandLine)) {
                if ($allowSet.Contains($name)) { $clause = 'allowlist'; break }
            }
        }
        if ($null -ne $clause) {
            if ($null -ne $Refusals) { $Refusals[$id] = $clause }
            continue
        }

        $tree = New-Object 'System.Collections.Generic.List[int]'
        $visited = New-Object 'System.Collections.Generic.HashSet[int]'
        $queue = New-Object 'System.Collections.Generic.Queue[object]'
        $queue.Enqueue($row)
        [void]$visited.Add($id)
        $ticks = [double]0
        $members = New-Object 'System.Collections.Generic.List[object]'
        while ($queue.Count -gt 0) {
            $node = $queue.Dequeue()
            $nodeId = [int]$node.ProcessId
            $tree.Add($nodeId)
            $members.Add($node)
            $ticks += [double]$node.KernelModeTime + [double]$node.UserModeTime
            if ($children.ContainsKey($nodeId)) {
                foreach ($child in $children[$nodeId]) {
                    if ($visited.Add([int]$child.ProcessId)) { $queue.Enqueue($child) }
                }
            }
        }
        $spared = Get-OrphanAllowlistedIds -Tree $tree.ToArray() -RowsById $byPid -Allowlist $Allowlist
        $memberCpu = @{}
        foreach ($member in $members) {
            if ($spared.ContainsKey([int]$member.ProcessId)) { continue }
            if ($null -eq $member.CreationDate) { $memberId = [string][int]$member.ProcessId } else { $memberId = Get-OrphanId -Row $member }
            $memberCpu[$memberId] = ([double]$member.KernelModeTime + [double]$member.UserModeTime) / $script:OrphanTicksPerSecond
        }
        $roots.Add([pscustomobject]@{
            Row              = $row
            Tree             = $tree.ToArray()
            CpuSeconds       = $ticks / $script:OrphanTicksPerSecond
            MemberCpuSeconds = $memberCpu
        })
    }
    return , $roots.ToArray()
}

<#
.SYNOPSIS
Returns the pids of a flagged tree that the allowlist spares, each with the reason.

.DESCRIPTION
The allowlist clause of Select-OrphanRoots judges a root alone, and the walk takes in every
descendant whatever its command line, so a keeper started under a flagged root sits in its tree.
A member is spared on the clause's own comparison: an -Allowlist entry's match equals the file
name of one token of its CommandLine. A member whose ParentProcessId names a spared member is
spared too. -Tree lists the pids breadth-first, root first, as Select-OrphanRoots returns them, so
each member's parent is judged before it. -RowsById maps each pid to the row the sweep read.

Returns a hashtable of pid to a reason naming the allowlist; a pid absent from it is not spared.
#>
function Get-OrphanAllowlistedIds {
    param(
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Tree,
        [Parameter(Mandatory)][hashtable]$RowsById,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Allowlist
    )
    $allowSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $Allowlist) { [void]$allowSet.Add([string]$entry.match) }
    $spared = @{}
    foreach ($id in $Tree) {
        $id = [int]$id
        $row = $RowsById[$id]
        if ($null -eq $row) { continue }
        foreach ($name in (Get-OrphanTokenNames -CommandLine $row.CommandLine)) {
            if ($allowSet.Contains($name)) { $spared[$id] = 'allowlisted: a command-line token is on the allowlist'; break }
        }
        if (-not $spared.ContainsKey($id) -and $spared.ContainsKey([int]$row.ParentProcessId)) {
            $spared[$id] = 'allowlisted: below an allowlisted process in the tree'
        }
    }
    return $spared
}

<#
.SYNOPSIS
Returns whether a flagged root is quiet: its command line holds every string of one shape.

.DESCRIPTION
-Root is an object Select-OrphanRoots returned. Its Row's CommandLine alone is read, never a child's.
-Shapes is the quiet file's list, each entry's all a list of one or more non-empty strings. Each is
found anywhere in the line as plain text, ordinal and case-insensitive, never as a pattern. A null or
empty command line holds no such string, so its root is not quiet, and an empty list makes no root quiet.
#>
function Test-OrphanQuiet {
    param(
        [Parameter(Mandatory)][object]$Root,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Shapes
    )
    $line = [string]$Root.Row.CommandLine
    foreach ($shape in $Shapes) {
        $holdsAll = $true
        foreach ($text in $shape.all) {
            if ($line.IndexOf($text, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { $holdsAll = $false; break }
        }
        if ($holdsAll) { return $true }
    }
    return $false
}

<#
.SYNOPSIS
Returns the id the sweeper gives a process: its pid and its CreationDate's DateTime.Ticks.

.DESCRIPTION
Windows hands a process id out again once its holder is gone, so the creation ticks tell this
process from any other that held the same id.
#>
function Get-OrphanId {
    param([Parameter(Mandatory)][object]$Row)
    return ([string][int]$Row.ProcessId) + '-' + ([DateTime]$Row.CreationDate).Ticks.ToString([System.Globalization.CultureInfo]::InvariantCulture)
}

<#
.SYNOPSIS
Parses a seen entry's stamp, the ISO 8601 round-trip text Update-OrphanSeen writes, back to a DateTime.
#>
function ConvertFrom-OrphanStamp {
    param([Parameter(Mandatory)][string]$Text)
    return [DateTime]::Parse($Text, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind)
}

<#
.SYNOPSIS
Splits the flagged roots into those to write, those due a repeat notice and those overdue an end,
and carries the seen set forward.

.DESCRIPTION
-Seen is a hashtable keyed by id whose values are hashtables shaped
  @{ firstSeen; lastSeen; lastNoticed; notices; cpuSeconds; cpuSecondsSinceNotice; memberCpuSeconds;
     lastActive; ends; lastEnded }
each stamp ISO 8601 round-trip text, the last two absent until the wrapper records an end attempt.
cpuSeconds is the whole tree's figure at the last notice. No line here reads it; it is written for an
earlier build of this function, which does. cpuSecondsSinceNotice is the CPU seconds that the tree's
members were seen to use between sweeps since the last notice. It leaves out a member the allowlist
spares, and the work of one that exits or leaves the tree before the next sweep. A member absent from
the earlier reading counts whole, so one the allowlist no longer spares brings all its seconds. An
entry an earlier build made has no such field and reads as zero, so its first repeat notice reports
the work since the update and not since the last notice. An earlier build that takes over an entry
holding the field copies it unread, so after a return to this build the first repeat notice also
counts the sum held from before. memberCpuSeconds is
the reading the rise is judged from: a hashtable, the root's MemberCpuSeconds at the last sweep that
flagged it. lastActive is the last sweep that found the tree working, absent until one does.
A root whose id is already in it is not in Write again. The returned set keeps a prior entry only
while a live row still carries its id, so an entry whose process is gone, or whose pid now names a
later process, is dropped and the set stays the size of the live orphan set. Every root flagged now
is in the returned set with lastSeen set to -Now.

A root seen before, one whose prior entry carries firstSeen, is due a repeat notice once
-RepeatHours have passed since lastNoticed. This sweep's rise is in the figure the notice reports. Its
entry then takes notices plus one, lastNoticed set to -Now, cpuSeconds set to the tree's figure now and
cpuSecondsSinceNotice set to zero. It is overdue an end where -EndAfterHours is given, the
entry holds a reading from an earlier sweep, and that many hours have passed since the latest of
firstSeen, lastEnded and lastActive, those the entry carries.

A root not seen before, or whose entry lacks firstSeen as entries written before the field
existed do, takes -Now as firstSeen and lastNoticed with notices 0, the tree's cpuSeconds and
cpuSecondsSinceNotice zero, so it is neither due nor overdue this sweep, so a root this sweep records
for the first time is never ended in it. The seen file is the record of earlier sweeps,
so an entry written there by hand can still make a root overdue with no earlier sweep.

A tree is working at a sweep where its members' CPU seconds rose by 1 or more in all since the
reading, and lastActive then takes -Now, so the wait before an end starts again. The rise is summed
over the members live now. One the reading does not hold counts whole, and one whose figure fell
counts nothing. One that exited is not in the sum, so the tree's total can fall while it works. Each
sweep with a reading adds its rise to cpuSecondsSinceNotice, and one with none adds nothing.
An entry whose memberCpuSeconds is absent or not a hashtable has no reading, so its tree is neither
working nor overdue at this sweep. Every flagged root's entry then takes the reading of this sweep.

An empty stamp counts as absent. A value that is read and cannot be parsed throws, so the sweep
faults and ends nothing. lastNoticed is read at every sweep of a root seen before, with firstSeen in its
place where it is empty. A figure in memberCpuSeconds is read at every sweep where its member is live.
cpuSecondsSinceNotice is read at every sweep that flags its root, and an absent one reads as zero.
firstSeen, lastEnded and lastActive are read for the end only where -EndAfterHours is given and the
entry has a reading, so without it an unparsable lastEnded or lastActive passes unseen.

Returns a hashtable: Write is the array of roots not seen before, in the order given; Repeat is the
array of PSCustomObjects for the roots due a notice, each Root, Notice (the count after this one),
CpuSecondsSinceNotice (the entry's cpuSecondsSinceNotice with this sweep's rise added) and
NoticeHours; Overdue is the array of roots due an end, empty where
-EndAfterHours is not given; Seen is the new hashtable of id to entry.
#>
function Update-OrphanSeen {
    param(
        [Parameter(Mandatory)][hashtable]$Seen,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Roots,
        [Parameter(Mandatory)][AllowEmptyCollection()][object[]]$Rows,
        [Parameter(Mandatory)][DateTime]$Now,
        [double]$RepeatHours = 1,
        [Nullable[double]]$EndAfterHours = $null
    )
    $liveIds = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::Ordinal)
    foreach ($row in $Rows) {
        if ($null -ne $row.CreationDate) { [void]$liveIds.Add((Get-OrphanId -Row $row)) }
    }
    $next = @{}
    foreach ($key in $Seen.Keys) {
        if ($liveIds.Contains([string]$key)) { $next[[string]$key] = $Seen[$key] }
    }
    $write = New-Object 'System.Collections.Generic.List[object]'
    $repeat = New-Object 'System.Collections.Generic.List[object]'
    $overdue = New-Object 'System.Collections.Generic.List[object]'
    $nowUtc = $Now.ToUniversalTime()
    $stamp = $Now.ToString('o', [System.Globalization.CultureInfo]::InvariantCulture)
    # The rise in a tree's CPU seconds, summed over its members, that counts as work. The sweeper's still
    # records hold whole-tree totals. There an idle tree uses under 1 CPU second in an hour and a
    # working one 5 or more, so 1 between two sweeps a quarter of an hour apart separates them.
    $activeCpuSeconds = 1
    foreach ($root in $Roots) {
        $id = Get-OrphanId -Row $root.Row
        $cpu = [double]$root.CpuSeconds
        $prior = $null
        if ($Seen.ContainsKey($id)) { $prior = $Seen[$id] } else { $write.Add($root) }
        $entry = @{}
        if ($null -ne $prior) { foreach ($k in $prior.Keys) { $entry[[string]$k] = $prior[$k] } }
        $reading = $entry['memberCpuSeconds']
        $hasReading = $reading -is [hashtable]
        if ($hasReading) {
            $rise = [double]0
            foreach ($member in $root.MemberCpuSeconds.Keys) {
                # A member absent from the reading reads as null, which casts to 0, so it counts whole.
                $rise += [Math]::Max([double]0, $root.MemberCpuSeconds[$member] - [double]$reading[$member])
            }
            if ($rise -ge $activeCpuSeconds) { $entry['lastActive'] = $stamp }
        }
        # An absent field reads as null, which casts to 0.
        $entry['cpuSecondsSinceNotice'] = [double]$entry['cpuSecondsSinceNotice']
        if ($hasReading) { $entry['cpuSecondsSinceNotice'] += $rise }
        $entry['memberCpuSeconds'] = $root.MemberCpuSeconds
        $reported = $null -ne $prior -and $prior.ContainsKey('firstSeen') -and -not [string]::IsNullOrEmpty([string]$prior['firstSeen'])
        if (-not $reported) {
            $entry['firstSeen'] = $stamp
            $entry['lastNoticed'] = $stamp
            $entry['notices'] = 0
            $entry['cpuSeconds'] = $cpu
            $entry['cpuSecondsSinceNotice'] = [double]0
        } else {
            $noticedText = [string]$entry['lastNoticed']
            if ([string]::IsNullOrEmpty($noticedText)) { $noticedText = [string]$entry['firstSeen'] }
            $sinceNotice = ($nowUtc - (ConvertFrom-OrphanStamp -Text $noticedText).ToUniversalTime()).TotalHours
            if ($sinceNotice -ge $RepeatHours) {
                $notice = [int]$entry['notices'] + 1
                $repeat.Add([pscustomobject]@{
                    Root                  = $root
                    Notice                = $notice
                    CpuSecondsSinceNotice = $entry['cpuSecondsSinceNotice']
                    NoticeHours           = $sinceNotice
                })
                $entry['notices'] = $notice
                $entry['lastNoticed'] = $stamp
                $entry['cpuSeconds'] = $cpu
                $entry['cpuSecondsSinceNotice'] = [double]0
            }
            if ($null -ne $EndAfterHours -and $hasReading) {
                # Compared as times and never as text, since two stamps can carry different UTC offsets.
                $since = [DateTime]::MinValue
                foreach ($field in 'firstSeen', 'lastEnded', 'lastActive') {
                    $text = [string]$entry[$field]
                    if ([string]::IsNullOrEmpty($text)) { continue }
                    $at = (ConvertFrom-OrphanStamp -Text $text).ToUniversalTime()
                    if ($at -gt $since) { $since = $at }
                }
                if (($nowUtc - $since).TotalHours -ge $EndAfterHours) { $overdue.Add($root) }
            }
        }
        $entry['lastSeen'] = $stamp
        $next[$id] = $entry
    }
    return @{ Write = $write.ToArray(); Repeat = $repeat.ToArray(); Overdue = $overdue.ToArray(); Seen = $next }
}
