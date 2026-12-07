<#
.SYNOPSIS
Provisions this host to run the broker: config, the hook settings its hook owner calls for, and
hardened ACLs.

.DESCRIPTION
Writes the broker's runtime configuration to %LOCALAPPDATA%\sapplefeld-channels\broker.env, outside
the repository. Substitutes this checkout's absolute SessionStart script path into the hooks
fragment and validates its shape. Then edits the user-level Claude Code settings file
(~/.claude/settings.json) by the host's hook owner (-HookOwner), backing that file up first: under
'settings' the fragment's hooks are merged into it, and under 'plugin' every hook entry of this
project's is removed from it and none is merged. The relay's reply permission rule is merged under
both. Hardens the ACL on the whole execution
surface a scheduled task and a Bypass-executed hook depend on: hooks/, relay/, wrapper/, install/,
broker/, the bot token file, and the state root that holds it, so only this process's own account,
Administrators, and SYSTEM can read or write any of them. On a -NoDiscord host, which has no token
file, the state root's announce folder is hardened in its place. Every file and subdirectory under
the code trees, hooks/, relay/, wrapper/, install/ and broker/, plus duet/ with -Duet, is then read
back through the broker's own protection check, as are, with -Duet, the web reader key file and the
Duet state file where it exists. The state root is not walked: it is verified through the token
file, or on a -NoDiscord host the announce folder, whose check also reads its parent's access list.
That parent is the state root for the announce folder and for a token file directly in the root,
as the default is; for a token file in a subfolder of the root, it is that subfolder. A path still
open to another account fails the install rather than being reported as provisioned.

Does not register the scheduled task; run Register-BrokerTask.ps1 separately, from an elevated
session, once this has completed.

The six web keys are each written only when given and non-empty, as the text the broker reads, so a
run that omits one leaves the value already in the file, and a run that omits all six changes no web
setting. The port is checked here as a TCP port. The other five are refused only if they hold a line
break or a NUL, since a line break would write a second key the broker cannot see as part of this
one. Everything else the broker checks on its own start, and a pattern here that was narrower than
its parse would refuse a value it accepts. CHANNEL_WEB_TAILSCALE and CHANNEL_WEB_STATIC_ROOT are not
parameters; they rarely need setting and are edited by hand.

.PARAMETER HostName
The label this host's sessions carry on every surface. Any name is valid: the launch wrapper does
not read it, and picks its channel flag from the machine's CHANNEL_LAUNCH_FLAG variable instead.

.PARAMETER ChannelId
The Discord channel this host's threads are opened in. A snowflake (17-20 digits). Required unless
-NoDiscord is given, and refused beside it.

.PARAMETER AllowedUserId
A Discord user ID allowed to send this host's sessions messages and approve their permission
prompts, as an operator. A snowflake. Stored in the same config file the broker reads, where its
sender gate is the only thing that admits an inbound message. A broker with a Discord connection
refuses to start without an operator, so this or an operator in -Senders is required.

.PARAMETER Senders
The host's roster of Discord users, as a comma-separated list of <snowflake>:operator and
<snowflake>:participant entries. An operator's word is the host owner's; a participant may talk to a
session and holds no more than that. Stored as CHANNEL_SENDERS beside CHANNEL_ALLOWED_USER_ID, and
the broker admits the union of the two. Optional when -AllowedUserId is given. A run that omits
either key keeps the value the last install wrote for it, so dropping an ID from the roster, or
retiring CHANNEL_ALLOWED_USER_ID, is an edit to broker.env followed by a broker restart.

.PARAMETER BotToken
The bot token, as a SecureString rather than plain text: a plain-text parameter lands in
PSReadLine's history file indefinitely, in the process command line for the life of the process, and
in any transcript. Prompted for with Read-Host -AsSecureString when neither this nor -BotTokenFile is
given. Written to a file inside the state root and hardened immediately, before this script does
anything else with it. Mutually exclusive with -BotTokenFile.

.PARAMETER BotTokenFile
Path to an existing file already holding the bot token. Must resolve inside the state root
(-StateRoot); a token file anywhere else is refused rather than hardened in place, because hardening
an operator-chosen directory outside the root this installer owns is how a `-BotTokenFile D:\token.txt`
strips a whole drive's ACL down to three entries. Mutually exclusive with -BotToken.

.PARAMETER NoDiscord
Installs a host with no Discord: no channel, no operator Discord ID, no roster and no bot token.
-ChannelId, -AllowedUserId, -Senders, -BotToken and -BotTokenFile are each refused beside it, since a
host with half a Discord configuration starts a broker with neither surface whole. No token prompt
runs, no token file is written, read or hardened, and broker.env receives no CHANNEL_DISCORD_CHANNEL,
CHANNEL_DISCORD_TOKEN_FILE, CHANNEL_ALLOWED_USER_ID or CHANNEL_SENDERS. A host whose broker.env already
holds any of those four keys, or whose state root holds discord-token.txt, is refused before anything
is written: this script moves no host off Discord, and removing those settings is a step a person
takes by hand. The state root is still hardened, and its announce folder takes the token file's place:
it is hardened as the token file is, and the state root's access list is verified through it.
-SkipAcl is refused beside the switch, since it would leave that state root neither hardened nor
verified. Such a host carries a conversation only where broker.env names CHANNEL_DOOR_KEY_FILE or
CHANNEL_WEB_BIND. It holds a tool approval for a person to settle only where CHANNEL_DOOR_STANDING is
operator, through the door, or where CHANNEL_WEB_BIND is set, through an operator the web page
admits; otherwise each approval goes to the console's own dialog. This script writes no door
setting.

.PARAMETER Port
The broker's listening port. Must equal the port already baked into every http hook URL in
hooks/settings-fragment.json, because nothing here rewrites hooks/session-start.ps1's own copy of
that literal, and settings-fragment.test.ts pins broker/config.ts's DEFAULT_PORT against both. A
-Port that disagreed with the fragment would open the broker on one port while every hook posts into
another, failing silently. Defaults to the fragment's own literal.

.PARAMETER RepoRoot
This checkout's root, defaulting to the directory this script's parent lives in. Overridable so a
test can point this at a fixture tree instead of the real checkout.

.PARAMETER SettingsPath
The Claude Code user settings file to merge into. Defaults to ~/.claude/settings.json. Overridable
so a test never writes to the operator's real settings file.

.PARAMETER StateRoot
Where the config file, token file, and (once the broker runs) its state and log files live, and the
root -BotTokenFile must resolve inside. Defaults to Get-ChannelStateRoot
(%LOCALAPPDATA%\sapplefeld-channels). Overridable for the same reason as -SettingsPath.

.PARAMETER SkipAcl
Skips every ACL hardening step, and the verification that reads those paths back. Refuses to run at
all when a token is being provisioned (from either
-BotToken or -BotTokenFile), because a credential file this installer chose not to protect is worse
than one it never touched. Refused beside -NoDiscord too, whose state root is verified only by the
step this skips. For a test run against a fixture tree with no token involved, where hardening the
fixture's own ACL is not the thing under test.

.PARAMETER SkipNpmCi
Skips installing the dependencies, which install/ensure-dependencies.mjs does with `npm ci`. For a
test run, where installing the real dependency tree is not the thing under test and is slow to
repeat.

.PARAMETER HookOwner
Who posts this project's hook events on this host: 'settings' (the default) merges them into the
settings file from hooks/settings-fragment.json, and 'plugin' leaves them to the kit's persona plugin
(outside this repository) and removes every entry of this project's from the settings file. The
persona plugin's relay adapter posts five of them where its relayAdapter option reads 'live', and
not the question hold, so a 'plugin' host loses the question hold, as docs/install.md states under
"Hook owner: settings or plugin".
Case-insensitive. The value applied is recorded in broker.env as CHANNEL_HOOK_OWNER, and a run that
omits this parameter takes the recorded value, so a later re-run does not put removed hooks back.
A recorded value other than the two fails the run rather than falling back to either.

.PARAMETER Marketplace
The marketplace the relay plugin was installed from on this host: 'sapplefeld-channels' (the default,
this repository's private marketplace) or the public one. Recorded in broker.env as
CHANNEL_PLUGIN_MARKETPLACE, which the launch wrapper reads to name the plugin it loads, and a run
that omits this parameter takes the recorded value. Install-All.ps1 forwards the name only where it
was given, and this script resolves the rest. A run that names a different marketplace than the
recorded one fails rather than overwriting it, since the wrapper would then load a plugin the
host's allowlist and install never covered.

.PARAMETER WebBind
The web surface's bind address, written as CHANNEL_WEB_BIND.

.PARAMETER WebPort
The web surface's TCP port, 1 to 65535, written as CHANNEL_WEB_PORT in plain decimal.

.PARAMETER WebOperators
The tailnet logins the web surface admits, written as CHANNEL_WEB_OPERATORS.

.PARAMETER WebDevices
The tailnet node names of the operator's devices the web surface admits, written as
CHANNEL_WEB_DEVICES.

.PARAMETER WebSummaryPeers
The sibling sandboxes' tailnet node names, admitted to GET /web/summary alone, written as
CHANNEL_WEB_SUMMARY_PEERS.

.PARAMETER WebSiblings
The sibling sandboxes this host polls for the rail, as Name=address:port entries, written as
CHANNEL_WEB_SIBLINGS.

.PARAMETER Duet
Installs the Duet server, the read-only MCP endpoint Claude's connector reads this host through.
Writes CHANNEL_DUET_ENABLED=1, CHANNEL_DUET_PUBLIC_URL, CHANNEL_DUET_STATE under the state root,
and CHANNEL_WEB_READERS naming this host's own tailnet node, read from `tailscale status`, so the
Duet tools are admitted to the broker's read-only views. Writes the web reader key, 32 random bytes
as hex, to web-reader-key.txt under the state root where that file is missing, protected as the
token file is, and names it in CHANNEL_WEB_READER_KEY_FILE; the broker admits the reader node only
with that key in X-Channels-Reader. Hardens duet/ as the other trees are, and the Duet state file
where one exists. Then runs `tailscale funnel --bg --https=443` forwarding the node's HTTPS name to
the Duet port and reads `tailscale funnel status` back. Where `tailscale status` shows the node
without the `https` capability or the `funnel` attribute the command is not run, and a refusal is
a warning, since the operator enables both in the admin console. Requires CHANNEL_WEB_BIND, given
here or recorded, since the approval page binds there, and cannot be combined with -SkipAcl.
Omitted, no Duet key is written and no Funnel command runs.

.PARAMETER DuetPublicUrl
The node's HTTPS origin, written as CHANNEL_DUET_PUBLIC_URL. Defaults to https:// and the node's
MagicDNS name as `tailscale status` reports it. Read only with -Duet.

.PARAMETER DuetPort
The Duet public listener's loopback TCP port, 1 to 65535, written as CHANNEL_DUET_PORT, and the
port Funnel forwards to. Omitted, the key is left as the file has it and the server's default,
8790, applies. Read only with -Duet.

.PARAMETER DuetApprovePort
The Duet approval page's TCP port on the tailnet bind, 1 to 65535, written as
CHANNEL_DUET_APPROVE_PORT. Omitted, the key is left as the file has it and the server's default,
8791, applies. Read only with -Duet.
#>
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$HostName,

    # Not Mandatory: -NoDiscord installs a host with none, which the check below the parameters
    # enforces.
    [ValidatePattern('^\d{17,20}$')]
    [string]$ChannelId,

    # Not Mandatory: a -Senders list naming an operator stands in for it, which the check below the
    # parameters enforces.
    [ValidatePattern('^\d{17,20}$')]
    [string]$AllowedUserId,

    # Case-sensitive, as the broker's own parse is: 'Operator' is not a class it recognizes.
    [ValidatePattern('^\d{17,20}:(operator|participant)(,\d{17,20}:(operator|participant))*$',
        Options = 'None')]
    [string]$Senders,

    [System.Security.SecureString]$BotToken,

    [string]$BotTokenFile,

    [switch]$NoDiscord,

    [Nullable[int]]$Port,

    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),

    [string]$SettingsPath = (Join-Path $HOME '.claude\settings.json'),

    [string]$StateRoot,

    [switch]$SkipAcl,

    [switch]$SkipNpmCi,

    # ValidateSet compares case-insensitively, so 'Plugin' binds and is lowercased below.
    [ValidateSet('settings', 'plugin')]
    [string]$HookOwner,

    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9._-]*\z')]
    [string]$Marketplace,

    # No line break or NUL: each value is written as one "KEY=value" line of broker.env.
    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$WebBind,

    [ValidateRange(1, 65535)]
    [Nullable[int]]$WebPort,

    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$WebOperators,

    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$WebDevices,

    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$WebSummaryPeers,

    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$WebSiblings,

    [switch]$Duet,

    [ValidatePattern('^[^\r\n\x00]*\z')]
    [string]$DuetPublicUrl,

    [ValidateRange(1, 65535)]
    [Nullable[int]]$DuetPort,

    [ValidateRange(1, 65535)]
    [Nullable[int]]$DuetApprovePort
)

. (Join-Path $PSScriptRoot 'Install-Functions.ps1')

# The Duet server's defaults, as duet/config.ts sets them: the Funnel command below names the public
# port, so the value the server will run on is resolved here when none is given.
$DefaultDuetPort = 8790

# Before anything is written or prompted for: a -NoDiscord host holds no Discord value, so each
# parameter that would give it one is refused beside the switch rather than ignored, and a Discord
# host is refused without its channel.
if ($NoDiscord) {
    $discordParameters = @()
    if ($ChannelId) { $discordParameters += '-ChannelId' }
    if ($AllowedUserId) { $discordParameters += '-AllowedUserId' }
    if ($Senders) { $discordParameters += '-Senders' }
    if ($BotToken) { $discordParameters += '-BotToken' }
    if ($BotTokenFile) { $discordParameters += '-BotTokenFile' }
    if ($discordParameters.Count -gt 0) {
        throw "Install-Host: -NoDiscord installs a host with no Discord, and cannot be combined with " +
            "$($discordParameters -join ', '). Drop -NoDiscord to install a Discord host, or drop " +
            "$($discordParameters -join ', ') to install one with none."
    }
} elseif (-not $ChannelId) {
    throw "Install-Host: -ChannelId is required. The ID comes from Discord with Developer Mode on; " +
        "docs/install.md step 1 walks through it. Pass -NoDiscord for a host that is to run with none."
}

# Before anything is written or prompted for: a config with no operator is one the broker refuses
# to start on. This checks only that an operator is named; an ID given two classes across the two
# keys is caught by Install-All.ps1's resolver and by the broker's own startup check. A -NoDiscord
# host names no Discord account, so it has no operator here to check.
$senderEntries = if ($Senders) { @($Senders -split ',') } else { @() }
if (-not $NoDiscord -and -not $AllowedUserId -and -not ($senderEntries -clike '*:operator')) {
    throw "Install-Host: pass -AllowedUserId, or a -Senders list naming at least one " +
        "<snowflake>:operator entry. A broker with a Discord connection and no operator refuses " +
        "to start."
}

if ($BotToken -and $BotTokenFile) {
    throw "Install-Host: pass -BotToken or -BotTokenFile, not both."
}
if ($SkipAcl -and ($BotToken -or $BotTokenFile)) {
    throw "Install-Host: -SkipAcl cannot be combined with a token. A credential file this " +
        "installer left unprotected is worse than one it never wrote; run without -SkipAcl, or " +
        "without a token for a dry run against a fixture tree."
}
if ($SkipAcl -and $NoDiscord) {
    throw "Install-Host: -SkipAcl cannot be combined with -NoDiscord. A -NoDiscord host's state root " +
        "is verified through its announce folder, and -SkipAcl would leave that root neither hardened " +
        "nor verified. Run without -SkipAcl."
}
if ($SkipAcl -and $Duet) {
    throw "Install-Host: -SkipAcl cannot be combined with -Duet, which writes the web reader key file, " +
        "a credential this installer protects as it protects the token file."
}

if (-not $StateRoot) { $StateRoot = Get-ChannelStateRoot }
# A -NoDiscord run on a host that already has Discord settings is refused before anything is written,
# the state root's own folders included. The broker.env writer keeps every key it finds, a blank one
# too, so a run past them would leave a host still naming Discord, and stripping them would cut a live
# host's threads. Moving a host off Discord is a step a person takes by hand.
if ($NoDiscord) {
    $discordFound = @()
    $existingEnvFile = Join-Path $StateRoot 'broker.env'
    if (Test-Path -LiteralPath $existingEnvFile) {
        $existingEnv = Get-ChannelEnvFile -Path $existingEnvFile
        foreach ($key in @('CHANNEL_DISCORD_CHANNEL', 'CHANNEL_DISCORD_TOKEN_FILE', 'CHANNEL_ALLOWED_USER_ID',
                'CHANNEL_SENDERS')) {
            if ($existingEnv.ContainsKey($key)) { $discordFound += "$key in '$existingEnvFile'" }
        }
    }
    $existingTokenFile = Join-Path $StateRoot 'discord-token.txt'
    if (Test-Path -LiteralPath $existingTokenFile) { $discordFound += "the token file '$existingTokenFile'" }
    if ($discordFound.Count -gt 0) {
        throw "Install-Host: -NoDiscord was given, but this host has Discord settings: " +
            "$($discordFound -join ', '). This installer moves no host off Discord. Removing those " +
            "settings is a step a person takes by hand, after which -NoDiscord can be run again."
    }
}
if (-not (Test-Path -LiteralPath $StateRoot)) {
    New-Item -ItemType Directory -Path $StateRoot -Force | Out-Null
}
# The announce folder, where hooks/session-start.ps1 spools an announcement no broker was listening
# for and broker/announce-spool.ts reads it back at the session's relay attach. Created here, under
# the root Protect-ChannelPath hardens below, so it inherits the root's grant from the first install
# on; the hook creates it too where a root installed earlier lacks it, inheriting the same grant. On a
# -NoDiscord host it is also hardened in its own right below, since it stands in for the token file.
$announceDir = Join-Path $StateRoot 'announce'
if (-not (Test-Path -LiteralPath $announceDir)) {
    New-Item -ItemType Directory -Path $announceDir -Force | Out-Null
}

# The hook owner: -HookOwner where given, else the value the last install recorded, else 'settings'.
# Resolved before the token prompt and before the settings file is touched, so a bad recorded value
# stops the run with nothing written. A recorded value outside the two fails rather than falling back,
# since a fallback to 'settings' would merge hooks onto a host whose operator meant to remove them.
$envFile = Join-Path $StateRoot 'broker.env'
if ($HookOwner) {
    $HookOwner = $HookOwner.ToLowerInvariant()
} else {
    $HookOwner = 'settings'
    if (Test-Path -LiteralPath $envFile) {
        $recorded = Get-ChannelEnvFile -Path $envFile
        if ($recorded.ContainsKey('CHANNEL_HOOK_OWNER')) {
            $recordedOwner = [string]$recorded['CHANNEL_HOOK_OWNER']
            $normalizedOwner = $recordedOwner.Trim().ToLowerInvariant()
            if ($normalizedOwner -cnotin @('settings', 'plugin')) {
                throw "Install-Host: CHANNEL_HOOK_OWNER in '$envFile' is '$recordedOwner', which is " +
                    "neither 'settings' nor 'plugin'. Fix that line, or pass -HookOwner settings or " +
                    "-HookOwner plugin to override it."
            }
            $HookOwner = $normalizedOwner
        }
    }
}

# The plugin marketplace: -Marketplace where given, else the value the last install recorded, else
# 'sapplefeld-channels'. A recorded value is validated by the parameter's own pattern, and one that
# disagrees with a supplied name stops the run with no file written, as the hook owner's bad value does.
$defaultMarketplace = 'sapplefeld-channels'
$recordedMarketplace = $null
if (Test-Path -LiteralPath $envFile) {
    $recordedEnv = Get-ChannelEnvFile -Path $envFile
    if ($recordedEnv.ContainsKey('CHANNEL_PLUGIN_MARKETPLACE')) {
        $recordedMarketplace = ([string]$recordedEnv['CHANNEL_PLUGIN_MARKETPLACE']).Trim()
        if ($recordedMarketplace -cnotmatch '^[A-Za-z0-9][A-Za-z0-9._-]*\z') {
            throw "Install-Host: CHANNEL_PLUGIN_MARKETPLACE in '$envFile' is '$recordedMarketplace', " +
                "which is not a marketplace name. Fix that line, or remove it to take the default."
        }
    }
}
if ($Marketplace) {
    if ($recordedMarketplace -and $recordedMarketplace -cne $Marketplace) {
        throw "Install-Host: CHANNEL_PLUGIN_MARKETPLACE in '$envFile' is '$recordedMarketplace', but " +
            "-Marketplace is '$Marketplace'. A host installs from one marketplace; re-run with " +
            "-Marketplace $recordedMarketplace, or edit that line to move the host."
    }
} elseif ($recordedMarketplace) {
    $Marketplace = $recordedMarketplace
} else {
    $Marketplace = $defaultMarketplace
}

# The Duet server's prerequisites, checked before the token prompt so a run that cannot install Duet
# stops with nothing written. The approval page binds on the web surface's address, so the server
# refuses to start without CHANNEL_WEB_BIND; the Tailscale CLI names this node and opens the Funnel.
$tailscalePath = $null
$tailscaleSelf = $null
if ($Duet) {
    $recordedBind = $null
    # The file as the last install and the operator left it, read once here. A Duet path or URL it
    # already records is kept by a re-run that does not name it, as every web key is.
    $recordedForDuet = @{}
    if (Test-Path -LiteralPath $envFile) {
        $recordedForDuet = Get-ChannelEnvFile -Path $envFile
        if ($recordedForDuet.ContainsKey('CHANNEL_WEB_BIND')) {
            $recordedBind = ([string]$recordedForDuet['CHANNEL_WEB_BIND']).Trim()
        }
    }
    if (-not $WebBind -and -not $recordedBind) {
        throw "Install-Host: -Duet needs the web surface: pass -WebBind and -WebOperators, or install " +
            "the web surface first. The Duet approval page binds on CHANNEL_WEB_BIND, and the server " +
            "refuses to start without it."
    }
    $tailscaleCommand = Get-Command tailscale -ErrorAction SilentlyContinue
    if ($tailscaleCommand) {
        $tailscalePath = $tailscaleCommand.Source
    } elseif (Test-Path -LiteralPath (Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe')) {
        $tailscalePath = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
    } else {
        throw "Install-Host: -Duet needs the Tailscale CLI, and no 'tailscale' is on PATH or under " +
            "'$env:ProgramFiles\Tailscale'. Install Tailscale on this host first."
    }
    # The node's MagicDNS name, which gives the reader entry and the public URL. Read here, before
    # anything is written, so a CLI that cannot answer stops the run. The reader entry is the name's
    # first label, lower-cased: that label is the node name `tailscale whois` answers as
    # Node.ComputedName, which the broker's gate compares. The OS host name in Self.HostName can
    # differ from it in case, spacing and suffix, so it is never the entry.
    $global:LASTEXITCODE = $null
    $statusText = & $tailscalePath status --self --json 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Install-Host: 'tailscale status --self --json' failed (exit code $LASTEXITCODE): $statusText"
    }
    $tailscaleSelf = (ConvertFrom-Json -InputObject ($statusText -join "`n")).Self
    $selfDnsName = ''
    if ($tailscaleSelf) { $selfDnsName = ([string]$tailscaleSelf.DNSName).Trim().TrimEnd('.') }
    $duetReaderNode = ($selfDnsName -split '\.', 2)[0].ToLowerInvariant()
    if ([string]::IsNullOrWhiteSpace($duetReaderNode)) {
        throw "Install-Host: 'tailscale status --self --json' named no DNSName for this node, so neither " +
            "its node name for CHANNEL_WEB_READERS nor its public URL is known. Is Tailscale signed in " +
            "on this host, with MagicDNS on for the tailnet?"
    }
    # -DuetPublicUrl where given, else the URL the file records, else the node's own HTTPS name.
    if (-not $DuetPublicUrl) {
        $recordedUrl = [string]$recordedForDuet['CHANNEL_DUET_PUBLIC_URL']
        $DuetPublicUrl = if ([string]::IsNullOrWhiteSpace($recordedUrl)) { 'https://' + $selfDnsName } else { $recordedUrl.Trim() }
    }
}

if (-not $NoDiscord -and -not $BotToken -and -not $BotTokenFile) {
    $BotToken = Read-Host -AsSecureString -Prompt 'Discord bot token'
}

# The token file. Written and hardened back to back, with nothing else run in between: a comment
# claiming there is no window between the write and the guard is only true if nothing actually runs
# there, so nothing does. A pre-existing file named by -BotTokenFile is hardened where it is, once
# that location is confirmed to be inside the root this installer owns. A -NoDiscord host has none,
# and every step below that reads it is skipped.
$tokenFile = $null
if (-not $NoDiscord) {
    $tokenFile = if ($BotTokenFile) { $BotTokenFile } else { Join-Path $StateRoot 'discord-token.txt' }
}
if ($BotToken) {
    # Converted to plain text only for the instant it takes to write the file. SecureString does not
    # make the token unrecoverable in memory, but it does keep it off the command line, out of
    # PSReadLine's history, and out of a transcript, which a [string] parameter cannot.
    $plainToken = [System.Net.NetworkCredential]::new('', $BotToken).Password
    try {
        Set-Utf8NoBomFile -Path $tokenFile -Content $plainToken
    } finally {
        $plainToken = $null
    }
}
if ($tokenFile -and -not (Test-Path -LiteralPath $tokenFile)) {
    throw "Install-Host: token file '$tokenFile' does not exist."
}

$resolvedStateRoot = (Resolve-Path -LiteralPath $StateRoot).ProviderPath
if ($tokenFile) {
    $tokenDirectory = Split-Path -Parent (Resolve-Path -LiteralPath $tokenFile).ProviderPath
    $insideStateRoot = $tokenDirectory -eq $resolvedStateRoot -or
        $tokenDirectory.StartsWith("$resolvedStateRoot\", [StringComparison]::OrdinalIgnoreCase)
    if (-not $SkipAcl -and -not $insideStateRoot) {
        throw "Install-Host: the token file '$tokenFile' is outside the state root " +
            "'$resolvedStateRoot'. Hardening an operator-chosen directory outside the root this " +
            "installer owns is how a token file at a drive root strips the whole drive's ACL down to " +
            "three entries. Move the token file into the state root (or pass -StateRoot to match " +
            "wherever it already lives) and re-run."
    }
}

$sessionStartScript = Join-Path $RepoRoot 'hooks\session-start.ps1'
# Claude Code runs this at the start of every session on the machine, from the user-level settings
# file, so it is hardened alongside the hook script rather than trusted.
$relayScript = Join-Path $RepoRoot 'relay\index.ts'
$wrapperScript = Join-Path $RepoRoot 'wrapper\Enter-ClaudeSession.ps1'
$hooksDir = Join-Path $RepoRoot 'hooks'
$relayDir = Join-Path $RepoRoot 'relay'
$wrapperDir = Join-Path $RepoRoot 'wrapper'
$installDir = Join-Path $RepoRoot 'install'
$brokerDir = Join-Path $RepoRoot 'broker'
# The module holding the protection check the verification pass below runs. Resolved under
# -RepoRoot rather than from $PSScriptRoot so a run pointed at a fixture tree uses that tree's copy.
$credentialsScript = Join-Path $brokerDir 'discord\credentials.ts'
# The Duet server's tree, which its scheduled task executes as the broker's task executes broker/.
# Required and hardened only with -Duet: a checkout without it installs the broker as before.
$duetDir = Join-Path $RepoRoot 'duet'
$requiredPaths = @($sessionStartScript, $relayScript, $wrapperScript, $credentialsScript,
    $hooksDir, $relayDir, $wrapperDir, $installDir, $brokerDir)
if ($Duet) { $requiredPaths += @($duetDir, (Join-Path $duetDir 'index.ts')) }
foreach ($required in $requiredPaths) {
    if (-not (Test-Path -LiteralPath $required)) {
        throw "Install-Host: expected path not found at '$required'. Is -RepoRoot correct?"
    }
}

$fragmentPath = Join-Path $RepoRoot 'hooks\settings-fragment.json'
if (-not (Test-Path -LiteralPath $fragmentPath)) {
    throw "Install-Host: expected file not found at '$fragmentPath'. Is -RepoRoot correct?"
}

# The port every http hook in the fragment already posts to. hooks/session-start.ps1 carries the
# same literal, hardcoded and unmoved by this installer, so -Port is validated against the fragment
# rather than substituted into it: rewriting the fragment's copies and not the script's would
# silently reintroduce exactly the drift settings-fragment.test.ts's port pin exists to catch.
#
# Every http url is read, not one of them. The broker is opened on the port this resolves to, so a
# single url checked here would leave the other hooks free to name a different local port: whatever
# is listening there would receive this machine's console prompts, assistant replies, and process
# token, from a fragment that installs cleanly and a broker that runs healthy on the real port.
$fragmentPreview = ConvertTo-OrderedHashtable (Get-Content -LiteralPath $fragmentPath -Raw | ConvertFrom-Json)
$fragmentPort = $null
foreach ($eventName in $fragmentPreview['hooks'].Keys) {
    foreach ($entry in @($fragmentPreview['hooks'][$eventName])) {
        foreach ($hook in @($entry['hooks'])) {
            # SessionStart's is a command hook and has no url to read.
            if ([string]$hook['type'] -ne 'http') { continue }
            $hookPort = [int]([uri][string]$hook['url']).Port
            if ($null -eq $fragmentPort) { $fragmentPort = $hookPort }
            if ($hookPort -ne $fragmentPort) {
                throw "Install-Host: the http hooks in '$fragmentPath' do not agree on a port " +
                    "($fragmentPort and $hookPort). The broker is opened on one port, so the hooks " +
                    "naming another would post this machine's hook traffic, and the mirror's " +
                    "content, to whatever is listening there. Fix the fragment before installing."
            }
        }
    }
}
if ($null -eq $fragmentPort) {
    throw "Install-Host: '$fragmentPath' declares no http hook, so there is no port to install " +
        "against. A fragment without them installs a session announcement and nothing that reports " +
        "a session is alive."
}
if (-not $Port) { $Port = $fragmentPort }
if ($Port -ne $fragmentPort) {
    throw "Install-Host: -Port $Port disagrees with the port already baked into " +
        "'$fragmentPath' ($fragmentPort). Nothing here rewrites hooks/session-start.ps1's own " +
        "copy of that literal, so a different port here would open the broker on one port while " +
        "every hook posts into another. Change the fragment (and session-start.ps1, and " +
        "broker/config.ts's DEFAULT_PORT) if the port must move; do not pass a different one here."
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
    throw "Install-Host: no 'node' found on PATH. install/Start-Broker.ps1 needs an absolute path " +
        "pinned at install time, rather than resolving 'node' from PATH itself under " +
        "-ExecutionPolicy Bypass at every start of the task."
}
$nodePath = $nodeCommand.Source

# A Duet file's path: the one the env file records under $Key where it records one, since the broker
# and the server read the file from that path, else $DefaultName under the state root. A recorded
# path outside the state root is refused, as a token file outside the root is refused: hardening it
# could strip a directory this installer does not own. $Why names who else refuses the path there.
function Resolve-DuetRecordedPath {
    param([string]$Key, [string]$DefaultName, [string]$Why)
    $recorded = [string]$recordedForDuet[$Key]
    if ([string]::IsNullOrWhiteSpace($recorded)) { return (Join-Path $StateRoot $DefaultName) }
    $recorded = $recorded.Trim()
    $full = [System.IO.Path]::GetFullPath($recorded)
    if (-not $full.StartsWith("$resolvedStateRoot\", [StringComparison]::OrdinalIgnoreCase)) {
        throw "Install-Host: $Key in '$envFile' is '$recorded', which is outside the state root " +
            "'$resolvedStateRoot'. $Why Point that line inside the state root, or remove it to take " +
            "the default, and re-run."
    }
    return $recorded
}

# The web reader key, which the broker requires of the Duet process's view reads in
# X-Channels-Reader, so a node name alone admits nothing. Written only where missing, so a re-run
# keeps the key the broker and the server already hold: 32 bytes from the system's cryptographic
# generator, as hex. Written after every precondition above and hardened on the next line, with
# nothing run in between, as the token file is; an existing file is hardened again below. The Duet
# state file, which holds every client's token hashes, is resolved here too, so the path hardened
# and verified below is the one the server writes.
$readerKeyFile = Join-Path $StateRoot 'web-reader-key.txt'
$duetStateFile = Join-Path $StateRoot 'duet-state.json'
if ($Duet) {
    $readerKeyFile = Resolve-DuetRecordedPath -Key 'CHANNEL_WEB_READER_KEY_FILE' `
        -DefaultName 'web-reader-key.txt' -Why 'The broker refuses a reader key file there.'
    $duetStateFile = Resolve-DuetRecordedPath -Key 'CHANNEL_DUET_STATE' -DefaultName 'duet-state.json' `
        -Why 'The install hardens the state file, and refuses to harden a path it does not own.'
}
if ($Duet -and -not (Test-Path -LiteralPath $readerKeyFile)) {
    $keyBytes = New-Object byte[] 32
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($keyBytes) } finally { $generator.Dispose() }
    Set-Utf8NoBomFile -Path $readerKeyFile -Content (-join ($keyBytes | ForEach-Object { $_.ToString('x2') }))
    Protect-ChannelPath -Path $readerKeyFile
}

if (-not $SkipAcl) {
    # The whole execution surface a scheduled task and a Bypass-executed hook depend on: the hook
    # script and the wrapper (Chapter 3/4), and now install/ and broker/ too, since Register-
    # BrokerTask.ps1 points a scheduled task at install/Start-Broker.ps1, which runs broker/index.ts,
    # and neither was hardened before. Directories are hardened as containers so a file added to
    # either tree later inherits the same three-trustee grant rather than arriving open.
    Protect-ChannelPath -Path $hooksDir
    # relay/ joins them: the merged settings file names relay\index.ts as an MCP server command, so
    # Claude Code executes it at the start of every session on the machine.
    Protect-ChannelPath -Path $relayDir
    Protect-ChannelPath -Path $wrapperDir
    Protect-ChannelPath -Path $installDir
    Protect-ChannelPath -Path $brokerDir
    if ($Duet) {
        Protect-ChannelPath -Path $duetDir
        # The Duet state file holds every client's token hashes, so it takes the same grant the token file
        # does, in its own right rather than through the state root's inheritance alone. The server
        # creates it at its first sign-in, so a first install finds none and the root's grant covers
        # the file once written.
        if (Test-Path -LiteralPath $duetStateFile) { Protect-ChannelPath -Path $duetStateFile }
        Protect-ChannelPath -Path $readerKeyFile
    }
    # The path the verification below reads for the state root: the token file, or on a -NoDiscord
    # host, which has none, the announce folder. Hardened here with the token file's own call, so the
    # installer owns what it verifies. Protect-ChannelPath takes ownership as this account, and a
    # folder an elevated process created is owned by Administrators, whose inherited grant to this
    # account the check reads as foreign. The folder keeps the three-trustee grant every hardened
    # path carries, which reaches what the session hooks and the broker write under it.
    $stateRootTarget = if ($tokenFile) { $tokenFile } else { $announceDir }
    Protect-ChannelPath -Path $stateRootTarget
    # The state root unconditionally, not only "the token's parent directory": with -BotTokenFile
    # pointed elsewhere inside the root, or with no token at all, broker.env, the broker's state
    # file, and its log file still live here and are still worth the same three-trustee grant.
    Protect-ChannelPath -Path $resolvedStateRoot

    # Hardening is read back rather than assumed, by the same check broker/discord/credentials.ts
    # runs at every broker start. This script's last line prints success and an operator acts on it,
    # so a path left open here is an execution surface the whole install reported as closed: hooks/
    # is run under -ExecutionPolicy Bypass at the start of every session on the machine, and
    # install/ and broker/ are what a scheduled task executes at every start of the task.
    #
    # Every file and subdirectory under each hardened tree, not one file standing in for its tree.
    # Protect-ChannelPath grants a directory an inheritable list, which reaches a child only while
    # that child still inherits: a file whose inheritance was detached keeps whatever explicit
    # entries it carries, gains nothing from the parent's grant, and is exactly what a check of one
    # representative per tree would miss. The files that matter are the ordinary ones, not the
    # representatives, since Start-Broker.ps1 and Install-Functions.ps1 are what the scheduled task
    # executes at every start of the task and settings-fragment.json is merged into machine-wide settings.
    #
    # Passed from inside each tree rather than as the tree root. The check reads a path and the
    # directory holding it, so each entry covers its own parent, and every tree root is covered by
    # its direct children; passing a tree root itself would instead check the checkout's root, a
    # directory this installer does not harden and has no business hardening.
    # The state root is verified through the token file alone, not by walking what is under it. The
    # check's rule is owner-relative: it permits a grant to the path's own owner, to Administrators,
    # and to SYSTEM, which is the right standard for a credential. The state root holds runtime
    # artifacts instead, written by the broker and the launch wrapper, so each one is owned by
    # whichever process created it. A state file owned by Administrators that correctly inherits the
    # three-trustee list therefore reads as granting a foreign account, and refusing the install over
    # it would be refusing a path that is exactly as protected as it should be. What the state root
    # needs proven is its own list, and the token file's check covers that as its parent where the
    # token file sits directly in the root, as the default does, which is also precisely the check
    # the broker itself runs at every start. A token file in a subfolder of the root has that
    # subfolder as its parent, so the root's own list is hardened above and not read back.
    #
    # A -NoDiscord host has no token file, and its state root is where the door's key is kept, so the
    # announce folder stands in for the token file: it exists under the root from the step above that
    # creates it where missing, it was hardened above as the token file is, and it is read with the
    # root as its parent, the same pair the token file gives.
    $verifyTargets = @($stateRootTarget)
    # The reader key file, and the Duet state file holding hashed client tokens where one exists,
    # are read back as the token file is. The check reads each file's access list, never its
    # contents, and a refusal names the path alone.
    if ($Duet) {
        $verifyTargets += $readerKeyFile
        if (Test-Path -LiteralPath $duetStateFile) { $verifyTargets += $duetStateFile }
    }
    $verifyTrees = @($hooksDir, $relayDir, $wrapperDir, $installDir, $brokerDir)
    if ($Duet) { $verifyTrees += $duetDir }
    foreach ($tree in $verifyTrees) {
        $verifyTargets += @(Get-ChildItem -LiteralPath $tree -Recurse -Force | ForEach-Object { $_.FullName })
    }
    try {
        Assert-ChannelPathProtected -Path $verifyTargets -NodePath $nodePath `
            -CredentialsScriptPath $credentialsScript
    } catch {
        # The token file was written earlier in this run and holds the bot token in plain text. If
        # this install wrote it, it is removed here rather than left behind at a path just reported
        # as reachable by other accounts. A pre-existing file named by -BotTokenFile is the
        # operator's and is named instead, since deleting it would destroy a credential this run did
        # not create.
        $residue = ''
        if ($BotToken) {
            Remove-Item -LiteralPath $tokenFile -Force -ErrorAction SilentlyContinue
            $residue = " The token file this run wrote at '$tokenFile' has been deleted rather than " +
                "left in plain text under a path this check just refused."
        } elseif ($tokenFile) {
            $residue = " The token file at '$tokenFile' holds the bot token in plain text and is " +
                "still there; move or revoke it if the path it sits under is reachable by other " +
                "accounts."
        } else {
            $residue = " With -NoDiscord there is no token file, so the state root " +
                "'$resolvedStateRoot' is verified through '$stateRootTarget' in its place."
        }
        # The remedy names both shapes, because the likelier one is not the ownership case. Hardening
        # applies to each tree's root and is inherited by what sits under it, so a child whose
        # inheritance was detached earlier keeps its own grants and is not repaired by re-running:
        # that path has to have its extra grants removed, or inheritance re-enabled, by hand.
        throw "Install-Host: hardening did not hold. $($_.Exception.Message).$residue Nothing here " +
            "is provisioned against an execution surface another account on this machine can still " +
            "write to. If the named path is a file or directory inside one of the hardened trees, " +
            "remove the grants it carries or re-enable inheritance on it, since re-running hardens " +
            "the trees rather than their children. If it is a tree root, take ownership of it as " +
            "the account running this install. Then re-run."
    }
    Write-Host "Verified $($verifyTargets.Count) hardened path(s) under the execution surface."
}

$envValues = [ordered]@{
    CHANNEL_HOST_NAME          = $HostName
    CHANNEL_BROKER_PORT        = $Port
    CHANNEL_DISCORD_CHANNEL    = $ChannelId
    CHANNEL_DISCORD_TOKEN_FILE = $tokenFile
    # The broker's sender gate checks every inbound message's author against the union of these
    # two, and refuses to start without an operator in one of them whenever Discord is configured.
    CHANNEL_ALLOWED_USER_ID    = $AllowedUserId
    CHANNEL_SENDERS            = $Senders
    CHANNEL_BROKER_LOG_FILE    = (Join-Path $StateRoot 'broker.log')
    CHANNEL_BROKER_STATE       = (Join-Path $StateRoot 'broker-state.json')
    # Pinned rather than left to Start-Broker.ps1 to resolve from PATH under -ExecutionPolicy
    # Bypass at every start of the task, where PATH is whatever the task's account happened to carry.
    CHANNEL_NODE_EXE           = $nodePath
    # The account Register-BrokerTask.ps1 is told to run the scheduled task as. Recorded here, not
    # only passed at registration time, so a mismatch between the account that installed (and so
    # owns every hardened path) and the account the task actually runs as is something an operator
    # reading this file, or later code, can detect instead of the broker simply failing to read its
    # own token file with no signal pointing back at this.
    CHANNEL_TASK_USER          = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    # The hook owner this run applies, read back by the next run that omits -HookOwner. Installer
    # metadata like the two above: it is not on the broker's env allowlist.
    CHANNEL_HOOK_OWNER         = $HookOwner
    # The marketplace the relay plugin installs from, read back by this script's next run and by the
    # launch wrapper. Written on every run, so the key is never dropped by the rewrite. Metadata,
    # not on the broker's env allowlist.
    CHANNEL_PLUGIN_MARKETPLACE = $Marketplace
}
# A roster key this run was not given is left out rather than written empty, so the value the last
# install wrote survives the merge instead of being blanked by a run that only passed the other one.
foreach ($key in @('CHANNEL_ALLOWED_USER_ID', 'CHANNEL_SENDERS')) {
    if (-not $envValues[$key]) { $envValues.Remove($key) }
}
# A -NoDiscord host's file names no channel and no token file. The refusal above made sure the file
# holds neither already, so the writer carries none forward either.
if ($NoDiscord) {
    $envValues.Remove('CHANNEL_DISCORD_CHANNEL')
    $envValues.Remove('CHANNEL_DISCORD_TOKEN_FILE')
}
# The web keys follow the same rule from the other side: a parameter that was not given adds no key,
# so the value already in the file survives the merge.
# The port is written as the integer's plain decimal text.
$webPortText = $null
if ($null -ne $WebPort) { $webPortText = $WebPort.ToString([cultureinfo]::InvariantCulture) }
$webValues = [ordered]@{
    CHANNEL_WEB_BIND          = $WebBind
    CHANNEL_WEB_PORT          = $webPortText
    CHANNEL_WEB_OPERATORS     = $WebOperators
    CHANNEL_WEB_DEVICES       = $WebDevices
    CHANNEL_WEB_SUMMARY_PEERS = $WebSummaryPeers
    CHANNEL_WEB_SIBLINGS      = $WebSiblings
}
foreach ($key in $webValues.Keys) {
    if ($webValues[$key]) { $envValues[$key] = $webValues[$key] }
}
# The Duet keys, with -Duet alone. The switch is written on every Duet install. The public URL is
# -DuetPublicUrl, else the recorded URL, else the node's name, so a re-run naming none writes back
# what the file holds. The state file and the reader key file are written only where the file holds
# no value, and the two ports only when given, as the web port is, so a hand-set value survives a
# re-run. The reader entry is this node's own name as read above, lower-cased as the broker folds
# every node list, so the Duet tools, which read the broker's views from this host, are admitted to
# the read-only route class and nothing else.
if ($Duet) {
    $envValues['CHANNEL_DUET_ENABLED'] = '1'
    $envValues['CHANNEL_DUET_PUBLIC_URL'] = $DuetPublicUrl
    if ([string]::IsNullOrWhiteSpace([string]$recordedForDuet['CHANNEL_DUET_STATE'])) {
        $envValues['CHANNEL_DUET_STATE'] = $duetStateFile
    }
    # Joined to any reader the file already names rather than replacing the list, so a node the
    # operator added by hand survives a rerun.
    $readers = [System.Collections.Generic.List[string]]::new()
    if (Test-Path -LiteralPath $envFile) {
        $recorded = (Get-ChannelEnvFile -Path $envFile)['CHANNEL_WEB_READERS']
        if ($recorded) {
            foreach ($entry in ($recorded -split ',')) {
                $name = $entry.Trim().ToLowerInvariant()
                if ($name -and -not $readers.Contains($name)) { $readers.Add($name) }
            }
        }
    }
    if (-not $readers.Contains($duetReaderNode)) { $readers.Add($duetReaderNode) }
    $envValues['CHANNEL_WEB_READERS'] = $readers -join ','
    if ([string]::IsNullOrWhiteSpace([string]$recordedForDuet['CHANNEL_WEB_READER_KEY_FILE'])) {
        $envValues['CHANNEL_WEB_READER_KEY_FILE'] = $readerKeyFile
    }
    if ($null -ne $DuetPort) { $envValues['CHANNEL_DUET_PORT'] = $DuetPort.ToString([cultureinfo]::InvariantCulture) }
    if ($null -ne $DuetApprovePort) {
        $envValues['CHANNEL_DUET_APPROVE_PORT'] = $DuetApprovePort.ToString([cultureinfo]::InvariantCulture)
    }
}
Set-ChannelEnvFile -Path $envFile -Values $envValues

$fragment = Get-SubstitutedFragment -FragmentPath $fragmentPath -SessionStartScriptPath $sessionStartScript
Merge-ChannelSettingsFile -SettingsPath $SettingsPath -Fragment $fragment -HookOwner $HookOwner | Out-Null

if (-not $SkipNpmCi) {
    # The dependency helper runs `npm ci`, not `npm install`, so an install host resolves exactly the
    # reviewed lockfile rather than whatever a dependency's newer compatible version happens to be
    # on install day. It runs under the node pinned above, takes npm from beside that node, and
    # records which lockfile it installed from, so the broker's first start finds the dependencies
    # current rather than installing them again. A tree already current is left as it is. The tree
    # goes into the dependency store under the state root, which a plugin update does not replace,
    # and the checkout's node_modules becomes a junction to it.
    $global:LASTEXITCODE = $null
    & $nodePath (Join-Path $PSScriptRoot 'ensure-dependencies.mjs') --root $RepoRoot --store (Join-Path $StateRoot 'dependencies')
    if ($LASTEXITCODE -ne 0) {
        $code = if ($null -eq $LASTEXITCODE) { 'none, as node could not be launched' } else { $LASTEXITCODE }
        throw "Install-Host: installing the dependencies with install\ensure-dependencies.mjs failed " +
            "(exit code $code). Its reason is above."
    }
}

$hooksApplied = if ($HookOwner -eq 'plugin') {
    "hook owner 'plugin': this project's hook entries removed from '$SettingsPath' and the reply " +
        "permission merged"
} else {
    "hook owner 'settings': hooks merged into '$SettingsPath'"
}
Write-Host "Provisioned '$HostName': config at '$envFile', $hooksApplied."
# The env file path is printed into the command rather than left to the elevated session to resolve:
# that session may belong to a different account, whose %LOCALAPPDATA% is a different profile, and
# the task's broker has no user profile of its own to fall back on.
Write-Host ("Run install\Register-BrokerTask.ps1 -User '$([Security.Principal.WindowsIdentity]::GetCurrent().Name)' " +
    "-EnvFile '$envFile' from an elevated session to install the scheduled task.")
if ($NoDiscord) {
    Write-Host ("'$envFile' names no Discord channel, token file, operator or sender list. " +
        "This host carries a conversation only where that " +
        "file names CHANNEL_DOOR_KEY_FILE or CHANNEL_WEB_BIND. It holds a tool approval for a person to " +
        "settle only where CHANNEL_DOOR_STANDING is operator, through the door, or where CHANNEL_WEB_BIND " +
        "is set, through an operator the web page admits; otherwise each approval goes to the console's " +
        "own dialog. This installer writes no door setting.")
}

if ($Duet) {
    # The Funnel route: the node's HTTPS name on 443 forwarded to the Duet public listener on
    # loopback. Funnel is the one path from outside the tailnet to this host, and it reaches that
    # port alone. The port is the one the server will bind: -DuetPort where given, else the key the
    # file already holds, else the server's default. `--bg` records the route in Tailscale's own
    # serve configuration, so it survives a reboot without this script. A refusal is a warning
    # rather than a failure: Funnel needs the tailnet's policy to grant `funnel` to this node, which
    # the operator does in the admin console, and the rest of the install is sound without it.
    $written = Get-ChannelEnvFile -Path $envFile
    $funnelPort = $DefaultDuetPort
    if ($written.Contains('CHANNEL_DUET_PORT') -and -not [string]::IsNullOrWhiteSpace($written['CHANNEL_DUET_PORT'])) {
        $funnelPort = [int]$written['CHANNEL_DUET_PORT']
    }
    # The node's capabilities are read first, from the status read above, since the command on a node
    # without them may print an enable link and wait rather than exit. The CLI's own check needs the
    # `https` capability and the `funnel` node attribute, so a missing one skips the command.
    $selfCaps = @()
    if ($tailscaleSelf.CapMap) { $selfCaps = @($tailscaleSelf.CapMap.PSObject.Properties | ForEach-Object { $_.Name }) }
    $missingCaps = @(@('https', 'funnel') | Where-Object { $selfCaps -cnotcontains $_ })
    $funnelCommand = "tailscale funnel --bg --https=443 http://127.0.0.1:$funnelPort"
    if ($missingCaps.Count -gt 0) {
        Write-Warning ("Install-Host: '$funnelCommand' was not run, since this node lacks the " +
            "$(($missingCaps | ForEach-Object { "'$_'" }) -join ' and ') capability in 'tailscale status'. " +
            "Enable HTTPS certificates and Funnel for this node in the Tailscale admin console, then " +
            "re-run with -Duet.")
    } else {
        $global:LASTEXITCODE = $null
        $funnelOutput = & $tailscalePath funnel --bg --https=443 "http://127.0.0.1:$funnelPort" 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Warning ("Install-Host: '$funnelCommand' was refused (exit code $LASTEXITCODE): " +
                "$funnelOutput. Enable Funnel for this node in the Tailscale admin console, then run " +
                "that command yourself.")
        }
    }
    $global:LASTEXITCODE = $null
    $funnelStatus = & $tailscalePath funnel status 2>&1
    $funnelStatusText = ($funnelStatus -join "`n")
    Write-Host "tailscale funnel status:"
    Write-Host $funnelStatusText
    if ($LASTEXITCODE -ne 0 -or $funnelStatusText -notmatch [regex]::Escape("http://127.0.0.1:$funnelPort")) {
        Write-Warning ("Install-Host: 'tailscale funnel status' does not name http://127.0.0.1:$funnelPort, so " +
            "$DuetPublicUrl does not reach the Duet server yet.")
    }
    Write-Host ("Run install\Register-DuetTask.ps1 -User '$([Security.Principal.WindowsIdentity]::GetCurrent().Name)' " +
        "-EnvFile '$envFile' from an elevated session to install the Duet scheduled task.")
}
