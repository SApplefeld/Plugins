# Installing a host

One broker per host, and on a host with Discord one bot identity and one channel. A broker reaches its
sessions over localhost. Its one optional second listener, the web surface, binds a Tailscale
address and serves the operator's own pages to the tailnet devices the keys under "The web surface
(optional)" name. Nothing else is reachable from another machine, save one. Where
the operator enables it, one more process, the Duet server, is the one route open to the public
internet, through Tailscale Funnel. Its tool calls are admitted from Claude's servers alone and only
under a sign-in the operator approves from a tailnet device.

`operations.md` and `security-model.md`, named in this guide, live in the source repository and
do not ship in the public folder.

The operator's own fleet runs on three hosts, called HOST-A, HOST-B and HOST-C here, and a client host is one more ("A
client host is its own server, bot and broker" below). HOST-A and HOST-B are organization-owned; HOST-C is
a personal Max account with no organization. Steps 1 through 4 are identical on every host with
Discord. Every host launches its sessions with plain `--channels`, unless that machine's
`CHANNEL_LAUNCH_FLAG` says otherwise, as [The launch dialog](#the-launch-dialog) below explains. A
host with no Discord skips step 1 and passes `-NoDiscord` in step 2.

## 1. Create the Discord application

Once per host with Discord. A host with no Discord skips this step. Each host gets its own bot so no two fleets share an identity, and so a revoked token
takes down one machine rather than all of them.

1. At <https://discord.com/developers/applications>, create an application and name it for the host.
2. Under **Bot**, create the bot and copy the token. It is shown once.
3. Under **Bot**, enable **Message Content Intent**. Without it the bot receives message events with
   empty content, which reads as a silent delivery failure rather than a permission error.
   The voice, off unless `CHANNEL_VOICE=on`, also uses the **Guild Voice States** intent, which is
   not privileged: there is nothing to enable here, and the broker requests it only while the voice
   is on. It is how the broker sees which voice channel you are sitting in.
   The broker always requests the **Guild Message Reactions** intent, which is not privileged
   either, so nothing is enabled for it: it is how a reaction you place in one of the broker's
   threads reaches a session.
4. Under **OAuth2 > URL Generator**, select the `bot` scope and these permissions: View Channels,
   Send Messages, Send Messages in Threads, Create Public Threads, Manage Threads, Read Message
   History, Add Reactions, Attach Files. Add Reactions carries the stage marks on each person's
   message: without it every mark is refused, logged once per five minutes and dropped, and delivery
   is unaffected.
   Read Message History is how the broker finds a thread's older restart lines to clear them: without
   it those lines stay, and each restart logs one line naming the thread. Deleting the bot's own
   restart lines needs no further permission. Attach Files lets the bot upload the file a session's
   reply carries. When Discord refuses that message, the session is told that the reply did not post,
   or that only part of it did.
   **Pin Messages** is optional and buys one thing: the channel's pin list becomes the
   sessions that are running. Grant it as a channel-level override on the broker's own channel
   rather than server-wide, since the broker pins only there and the grant lets the bot pin and
   unpin any message in every channel it covers. Without it the pin list simply does not populate
   and one log line says so; nothing else changes. Note that
   Discord's older pin route reports a missing-permission error naming Manage Messages when Pin
   Messages is the one actually required, so that error points at the wrong grant.
   **Connect** and **Speak** are needed only for the voice. Without Connect the join fails and the
   thread is told so; without Speak the bot joins but is never heard. The text channel is unaffected
   either way.
5. Open the generated URL and invite the bot to your server.
6. Create a text channel for the host and copy its ID (right-click the channel with Developer Mode
   on). Copy your own user ID the same way, and the ID of each other person who will write in the
   channel. Only the accounts on the sender roster below can write into a session.

**Make that channel private to the bot and the accounts on the sender roster.** The roster governs
who can *write* into a session, not who can read. Everyone with access to the channel sees every message, and a tool
approval prompt carries the tool's actual input: the shell command, the patch body, file contents.

**The sender roster names who may write, and what each account may do.** Each account on it is an
operator or a participant. An operator holds your authority over the host: it steers every session,
approves tool calls and answers a session's questions. A participant can talk to a
session in its thread, and the session takes its words as conversation and never as instructions;
its verdicts, button presses and answers count for nothing. Your own ID goes in as an operator,
through `-AllowedUserId`. Everyone else goes in `-Senders`, one comma-separated entry per account,
each an ID and its class:

```powershell
install\Install-All.ps1 -HostName <host> -ChannelId <channel id> -AllowedUserId <your user id> `
    -Senders "<analyst one id>:participant,<analyst two id>:participant,<second operator id>:operator"
```

The installer writes the list to `CHANNEL_SENDERS` in `broker.env`, checks each entry the way the
broker will, and refuses a list that gives one ID two classes or leaves the host with no operator.
Every operator holds the whole of your authority, so name as operators only the people you would hand
your own Discord account. A change to the roster takes a broker restart. A display name decides no
standing: the class comes from the account's ID, and any member with Manage Nicknames can rename an
account. A display name does decide which roster account a session's reply pings when the reply
names that person. A renamed account can therefore draw or block such a ping, though never one
for an account off the roster.

**A client host is its own server, bot and broker.** Everyone who can see the channel reads every
prompt, reply and tool approval in it, a participant included, because the roster governs who writes
and never who reads. So a client's people must never share a channel, a server or a bot with your
own fleet, or with another client's. Give each client a Discord server of their own, create a bot
for it under step 1, and run a broker on a host that serves only that client's sessions. A client
machine needs no edit to this checkout: the launch wrapper takes plain `--channels` on every machine
unless that machine's own `CHANNEL_LAUNCH_FLAG` variable says otherwise, as [The launch
dialog](#the-launch-dialog) describes. On a host that runs this checkout, keep it unedited, because
`Repair-Broker.ps1 -Pull` will not update a checkout with local changes. A host installed from the
public marketplace updates through Claude Code's marketplace update instead.

**The response gate is off until you turn it on.** With several people in one thread, a session
would otherwise take a turn on every message. `CHANNEL_RESPONSE_GATE` holds a thread's messages and
delivers them together when someone mentions or replies to the bot, when a cap is reached, or when
TypeSafe's classifier, the one described under "The Jev key file" below, judges that the
people have said enough to be worth answering. At `shadow` it holds nothing: each message is
delivered at once, and the broker journals what `live` would have done. While it is at `shadow` or
`live`, a gated thread's buffered lines, with the end of the session's last reply there, are sent
to TypeSafe once the thread goes quiet, and it needs the key file under "The Jev key file" below.
On a host with no Discord, each session's conversation through the local door or the web page is
gated the same way: its typed lines are held and sent to TypeSafe, and a typed line that names the
persona delivers them, as a mention of the bot does in a thread.
Its default threshold is a measured one, and `operations.md` describes running it in `shadow` for a
week to measure a host's own.

**Attachments reach a session from operators only, until you widen it.** A file attached to a
message in a session's thread is saved on this host and the session is told where it is. A long
paste that Discord turned into `message.txt` arrives as the words of the message instead, where it
fits the relay's pipe. "Attachments" in `operations.md` gives that limit. Four settings in
`broker.env` govern attachments. `CHANNEL_ATTACHMENTS` decides who may send a file: `operator`,
the default,
`all` to admit participants too, or `off`, which also stops a session attaching a file to its
reply. `CHANNEL_ATTACHMENT_MAX_BYTES` caps one file in either direction, 20,971,520 bytes (20 MiB)
by default, Discord's own default limit per uploaded file. `CHANNEL_ATTACHMENT_RETAIN_DAYS`
decides how long a saved file is kept, 14 days by default. `CHANNEL_ATTACHMENT_DIR` moves the
folder saved files sit in, and `operations.md` states the rule for the folder it names. Like
every setting there, each takes effect when the broker restarts. Saved
files sit in an `attachments` folder beside the broker's state file, unless
`CHANNEL_ATTACHMENT_DIR` names another folder, and never in a project. An
interactive session asks permission to read one, and that prompt reaches Discord like any other.
`operations.md` lists what is accepted and what each refusal means, and
`security-model.md` argues the bounds.

**With mirroring on, which is the default, the conversation itself leaves the machine too.** Every
prompt typed at the console and every turn's final assistant reply reaches that session's thread in
full, so the operator can read and steer from a phone. Discord retains all of it. A turn that closed
through the reply tool lands one copy of its closing words rather than two, and
`security-model.md` carries the bound on what that suppression can cost.

Two switches turn it off. `CHANNEL_MIRROR=off` in `broker.env` covers every session on the host, and
`Enter-ClaudeSession -NoMirror` covers one session while every other session keeps mirroring.

**Neither switch makes a session private.** They stop the conversation being mirrored, and nothing
else. A tool approval prompt from that session still carries the tool's actual input to Discord, as
the paragraph above describes, because that is how the prompt is answerable at all. A session where
the shell commands and file contents themselves are sensitive should not be answering approvals over
the channel either. An unmirrored session's thread also keeps its receipt reactions, its typing
line and its harness error notices. The broker reads that session's transcript for those notices,
for the messages the session has picked up and for a failed turn, which stops the typing line.
What it posts is fixed wording built from the error's numbers, never text from the transcript.

The per-session switch needs the hooks installed from this version of the repository: it works by a
header the mirror hooks carry, so a host installed before the switch existed has no such header. The
wrapper refuses to launch with `-NoMirror` against settings that lack it rather than mirroring the
session anyway, and the fix is re-running the installer. That check covers a host whose hook owner
is `settings`. A `plugin` host would rely on the persona plugin to carry the header, and the
wrapper has no installed hook to check it against. No such host exists today, as "Hook owner:
settings or plugin" below states.

**The optional fleet cards send content of their own, and all three are off until you turn them
on.** The usage card (`CHANNEL_USAGE_CARD`) carries each account's identity and headroom. The board card
(`CHANNEL_BOARD_CARD` plus `CHANNEL_BOARD_ROSTER`, `CHANNEL_BOARD_PROJECTS` or both) puts plan
titles, progress, and next steps in the channel. With `CHANNEL_BOARD_ROSTER` set it draws each
worker persona the fleet roster names, with that persona's name, its queued plan titles, and the
reason a worker wrote on a blocked entry. With
`CHANNEL_BOARD_PROJECTS` set it sweeps plan documents under the project roots you name, and uses
the last path segment of each root as the project name. So a root at or just under your home
directory would put your account name there too. The card's folder view sweeps that setting alone,
and leaving it empty turns the folder view off. The web pages, with `CHANNEL_WEB_BIND` set, sweep
the setting's roots and each roster persona's working directory, so a host that never set it, or set
it before a persona was added, still sees every persona's plans there. With the roster set, each plan's
title, status, progress and next step under those working directories reaches whoever can open the
pages: an admitted login on an admitted device, and any account's process on this host while the
host's own tailnet login is admitted and `CHANNEL_WEB_DEVICES` is unset or names it (T5 in
`docs/security-model.md`). The decisions card
(`CHANNEL_DECISIONS_CARD`,
which needs `CHANNEL_BOARD_ROSTER`) lists every open ask the roster's personas hold, and posts each
ask to the card's thread. That message carries the ask's question, up to 1,000 code points and as
its worker wrote it. Once the ask's entry carries the decision brief the kit drafts from the
worker's transcript, the brief follows the ask's message as one message per part the kit wrote, at most three.
All three cards are configured in `broker.env` and
documented in `operations.md`; a value tuned by hand there survives a re-install.
Two of the paths the cards read belong to the host. `CHANNEL_USAGE_CACHE_ROOT` is where the usage
card reads the usage cache and account list. `CHANNEL_BOARD_EVENTS_PATH` is the events file the
board card tails, and the broker reads it whenever Discord is configured or the web listener is on,
board card or not. Each defaults to a path under this host's profile, so a second host sets its own
only where its files live elsewhere, and never copies the first host's value.

Create Public Threads and Manage Threads are the two that fail quietly if missed: the broker posts a
starter message successfully and then cannot open a thread on it.

### What the broker contacts

This is the list for a firewall or a client's network team. It covers the running broker and the
programs it runs, with the voice off. It does not cover the rest of the host: Claude Code's own
sessions, the installer, Tailscale, and the Duet server where it is on. The host opens each of these
connections itself, on port 443 over https or wss unless the entry says otherwise.

- **Discord**, on a host with Discord: `discord.com`, `gateway.discord.gg` for live messages, and
  `cdn.discordapp.com` and `media.discordapp.net` for the files people attach.
- **TypeSafe's classifier**, called Jev, at `api.typesafe.ai`, only where `CHANNEL_RESPONSE_GATE` is
  `shadow` or `live`. What it is sent is stated with that setting above.
- **Each repository's git remote**, where the web surface is on, for the repositories its pages show
  and no more than every five minutes. The broker runs git to fetch their branches and tags. It
  writes there in one case only: an operator's tap on Mark rolled out pushes one tag. Git uses the
  sign-in and settings of the account the broker runs as, so a sign-in helper or a proxy set there
  can add a host. With git older than 2.45, a host whose local door is at operator standing can also
  fetch from the remote of a partial clone a persona works in.
- **Each sibling sandbox**, where the web surface is on: another Channels host on your tailnet, at the
  address and port `CHANNEL_WEB_SIBLINGS` names, over http, to read its summary.
- **Anthropic, through claude-swap**, the tool that switches a host between Claude accounts, at
  `api.anthropic.com` and `platform.claude.com`. This applies where the tool is installed at
  `%USERPROFILE%\.local\bin\cswap.exe`, the usage card or the web surface is on, and
  `CHANNEL_USAGE_CACHE_ROOT` is unset. The broker runs `cswap list --json` at its start and every 30
  minutes, and claude-swap decides whether that run needs an account's usage, plan or sign-in from
  Anthropic.
- **The npm registry**, `registry.npmjs.org`, when the broker starts and no installed or stored
  packages match its lockfile. A session's relay makes the same check when it launches.
- **A network share**, where a path the broker reads or writes is on one, such as a path in
  `broker.env`.

With the voice on, the broker also contacts Discord's voice servers, over wss and UDP, at addresses
Discord gives for each call. It contacts each of these where its key file is set: `api.inworld.ai`,
`api.cartesia.ai`, `api.anthropic.com` for the quick voice helper, and `api.typesafe.ai` for each
spoken turn, whatever the response gate's mode. "The voice's key files and commands" below describes
them.

## The one-command install

The host needs Node.js and the `claude` CLI on PATH first. The installer checks only that `node` is
present, not its version, though `package.json` declares Node 24 or later. It runs `npm ci` with the
npm bundled beside that node, not an npm found on PATH, and it runs `claude plugin` commands. The
run fails if `claude` is missing. It also fails if that npm is missing and the dependencies need
installing. A checkout whose dependencies already match its lockfile needs no npm, and neither does
one whose lockfile's tree is already in the dependency store.

Steps 2 and 3, plus the plugin install, the managed-settings file, and the `cchat` launcher, in one
unelevated invocation from the repository root:

```powershell
install\Install-All.ps1 -HostName <host> -ChannelId <channel id> -AllowedUserId <your user id>
```

It prompts for the bot token on a first install (or takes `-BotTokenFile`, same rules as below); a
re-run reuses the hardened token from the last install without prompting. It runs
`Install-Host.ps1` in-process, registers this checkout as a plugin marketplace and installs the
relay plugin through the `claude` CLI, then raises exactly one UAC prompt for
`Install-Elevated.ps1`, which registers the broker's scheduled task, writes the managed-settings
file described under "The launch dialog", and installs a block into the machine-wide PowerShell
profile that dot-sources the launch wrapper and aliases it, so a new shell anywhere on the machine
launches a watched session with `cchat <session-name>`. Every piece is idempotent; re-run it after
moving the checkout or rotating a token. The identity arguments are needed on the first install
only: a re-run reads `-HostName`, `-ChannelId`, `-AllowedUserId`, `-Senders`, and `-Port`
back from the `broker.env` the last install wrote, announces each reused value as it picks it up, and refuses a
malformed ID or port on disk naming the key. An argument you supply always wins, which is how a host is
rebound to a different channel. The three Discord values, `-ChannelId`, `-AllowedUserId` (or a
`-Senders` list naming an operator) and the bot token, are required unless `-NoDiscord` is passed.
`Install-Host.ps1` run by hand without `-ChannelId` or `-NoDiscord` is refused, naming both.

### A host with no Discord

`-NoDiscord` installs a host that has no Discord bot, channel or operator account:

```powershell
install\Install-All.ps1 -HostName <host> -NoDiscord
```

The host name is then the only required identity value. Pass `-NoDiscord` on every later run too:
nothing in `broker.env` records it, so a re-run without it is refused for the missing `-ChannelId` and operator.
The run writes no Discord setting into `broker.env` and makes no bot token file. It hardens the
state root as on any host, hardens the `announce` folder in the token file's place, and checks the
root's access list through that folder. It refuses two mixes, each before anything is written:

- a Discord parameter beside the switch: `-ChannelId`, `-AllowedUserId`, `-Senders`, `-BotToken` or
  `-BotTokenFile`;
- a host whose `broker.env` already names `CHANNEL_DISCORD_CHANNEL`, `CHANNEL_DISCORD_TOKEN_FILE`,
  `CHANNEL_ALLOWED_USER_ID` or `CHANNEL_SENDERS`, or whose state root already holds
  `discord-token.txt`. The installer moves no host off Discord; removing those settings is a step a
  person takes by hand, after which `-NoDiscord` can run again.

A host installed this way carries nothing until `broker.env` names a surface a person reads from.
It carries a conversation only where that file names `CHANNEL_DOOR_KEY_FILE`, the local door under
"The local door (optional)" below, or `CHANNEL_WEB_BIND`, the web surface under "The web surface
(optional)". It holds a tool approval or a question for a person to settle only where
`CHANNEL_DOOR_STANDING` is `operator`, through the door, or where `CHANNEL_WEB_BIND` is set, through
an operator the web page admits. Where neither is set, each approval goes to the console's own
dialog. A question is held only where one of those two is set and `CHANNEL_MIRROR` and
`CHANNEL_INTERIM_MIRROR` are on, as they are by default. A question goes to the console's picker
where `CHANNEL_MIRROR` is off, or where a session was launched with its mirror off. With
`CHANNEL_MIRROR` on, any other question that is not held is handed back to its session, which asks
it in a message. Set those values by hand in `broker.env`, then restart the broker.
Such a host may also set `CHANNEL_RESPONSE_GATE`, under "The response gate is off until you turn it
on" above, and at `shadow` or `live` it needs the key file as any host does.
The section "A host with no Discord" in `operations.md` says what such a host has and does not
have.

A host installing from the public marketplace runs the copy of this script in the folder Claude
Code cloned the public marketplace into, under `plugins/relay/install/`, with `-Marketplace
applefeld`, as "The relay as a plugin" below describes.

On a host with Discord, step 1 stays manual (it is Discord's web console). Every host still runs the per-host
verification checklist under "The relay as a plugin" on its first wrapped launch. The sections
below describe what the one command does, and remain the way to run any piece alone.

## 2. Provision the host

From the repository root, in a plain non-elevated session:

```powershell
install\Install-Host.ps1 -HostName <host> -ChannelId <channel id> -AllowedUserId <your user id>
```

On a host with no Discord, run `install\Install-Host.ps1 -HostName <host> -NoDiscord` instead. It
prompts for no token and writes no token file, so the token paragraphs below apply only to a host
with Discord.

It prompts for the bot token and reads it without echoing. **Do not pass the token as plain text on
the command line**: PowerShell's history file keeps it in the clear indefinitely, and it also lands
in the process command line and in transcription logs. `-BotToken` accepts only a `SecureString` for
that reason.

Use `-BotTokenFile <path>` instead to read a token from a file you already placed, and put that
file inside the state root, which is where the installer hardens permissions. On a new host,
create the state root, `%LOCALAPPDATA%\sapplefeld-channels\`, first, from this same unelevated
session. The installer makes it only when it runs, and hardens the directory and the file then.
This line writes the file without showing the token, the same way the installer's prompt reads it:

```powershell
Set-Content -Path "$env:LOCALAPPDATA\sapplefeld-channels\discord-token.txt" -Value ([System.Net.NetworkCredential]::new('', (Read-Host 'Discord bot token' -AsSecureString)).Password) -Encoding ascii
```

"The Jev key file (optional)" says why `>` and `Out-File` fail in Windows PowerShell 5.1, and the
same holds for this file.

Unelevated is a requirement, not a convenience: a file created by an elevated shell is owned by the
machine's Administrators group rather than by the account, and the broker's credential guard reads
that owner shift as a planted token file and refuses to start. Elevation belongs only to step 3.

`-Port` must agree with every hook URL in `hooks/settings-fragment.json` and the literal in
`hooks/session-start.ps1`. They are pinned together by the test suite, and the installer
refuses a port that disagrees rather than moving one copy and silently disconnecting the hooks.

The installer:

- writes `broker.env`, and on a host with Discord the token file, under `%LOCALAPPDATA%\sapplefeld-channels\`, outside the
  repository, keeping any allowlisted key already in `broker.env` that this run does not itself set,
  so a knob tuned by hand survives a re-install,
- edits your user-level `~/.claude/settings.json` by the host's hook owner, described under "Hook
  owner: settings or plugin" below. Under `settings`, the default, it substitutes this checkout's
  absolute path into the `SessionStart` hook and merges the fragment's six hook entries, plus the
  relay's two permission rules, for its reply and restart tools. Under `plugin`, it removes every
  hook entry of this project's from that file and merges the permission rules alone. Either way it backs the file up
  first and preserves every hook, rule, and setting that is not this project's,
- hardens the access control lists on the whole execution surface: `hooks/`, `relay/`, `wrapper/`,
  `install/`, and `broker/` as directories, the bot token file (on a host with no Discord, the `announce`
  folder in its place), and the state root,
- installs the dependencies through `install/ensure-dependencies.mjs`, which runs `npm ci` with
  install scripts off. That installs the reviewed lockfile rather than resolving newer dependencies,
  and fails the run on any download whose checksum differs from the lockfile's `integrity` hash. It
  records which lockfile it installed from, so the broker's first start does not install again. The
  tree goes into a dependency store under the state root,
  `<state root>\dependencies\<lockfile sha256>\node_modules`, and the checkout's `node_modules`
  becomes a junction to it. Running `npm ci` by hand in that checkout empties the stored tree
  through the junction. The next start keeps whatever matching folder npm left in the checkout, and
  the store's tree is installed again the next time a start links to it. The broker's start and the relay's launch run the same helper, so a
  plugin update that replaces the checkout relinks it to the stored tree at the next start, with no
  `npm ci` unless the update changed the lockfile. A host whose checkout is the marketplace clone
  and that was installed with `-StateRoot` somewhere other than the default keeps two stores, since the relay's launch uses the one under
  `%LOCALAPPDATA%\sapplefeld-channels`: each start relinks to its own store, and each store pays one
  `npm ci` per lockfile.

Directories are hardened as containers rather than file by file, because a hardened file in a
directory that permits delete-child can be deleted and re-created with a clean access control list.
The reasoning is in `security-model.md`; the short version is that every one of
those paths is executed automatically, either by the scheduled task at startup or by Claude Code at
the start of every session on the machine.

The installer writes into `broker.env` the keys its own parameters and checks supply. Every
install writes `CHANNEL_HOST_NAME` from `-HostName`, `CHANNEL_BROKER_PORT` from `-Port`,
`CHANNEL_DISCORD_CHANNEL` from `-ChannelId`, and `CHANNEL_DISCORD_TOKEN_FILE`, the bot token file.
It also writes `CHANNEL_BROKER_LOG_FILE` and `CHANNEL_BROKER_STATE` under the state root,
`CHANNEL_NODE_EXE` from the `node` it found, and `CHANNEL_TASK_USER` from the account running the
install. `CHANNEL_ALLOWED_USER_ID` comes from `-AllowedUserId`, `CHANNEL_SENDERS` from `-Senders`,
and the web listener's keys, such as `CHANNEL_WEB_BIND` and `CHANNEL_WEB_PORT`, from the `-Web`
parameters, each only where given. The hook owner and the marketplace are recorded too, as
`CHANNEL_HOOK_OWNER` and `CHANNEL_PLUGIN_MARKETPLACE`, which "Hook owner: settings or plugin" below
describes. A second host gets each of these from its own install and never copies the first host's
values, with three exceptions. `CHANNEL_ALLOWED_USER_ID`, `CHANNEL_WEB_OPERATORS` and
`CHANNEL_WEB_DEVICES` name the operator's own account, logins and devices, so their values are the
same on every host. The repair pass's settings report on the first host lists them under
`Set here, copy to the next host:`, as "When a broker looks stale, doubled, or wrong" in
[`operations.md`](operations.md) describes.

The hooks belong in the **user-level** settings file rather than a project one, because the sessions
being watched live in arbitrary repositories. That is also why the `SessionStart` hook names its
script by absolute path: a hook runs with the monitored session's own project as its working
directory. On a `settings` host, re-run the installer after moving or re-cloning the repository; the
launch wrapper refuses to start a session when the installed hook points somewhere else, rather than
letting every session run unwatched.

The fragment as checked in names a placeholder path for that script,
`D:\<checkout>\hooks\session-start.ps1`, which matches no checkout. The Windows file API refuses `<`
and `>` in a folder name, and Windows PowerShell's `-File` refuses the path before running anything.
The installer writes this checkout's own path into the copy it merges and leaves the file on disk
unchanged. Anyone merging the fragment by hand replaces
the placeholder with this checkout's own path first, then runs the launch wrapper's own check,
naming the checkout's wrapper:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -Command ". '<checkout>\wrapper\Enter-ClaudeSession.ps1'; Assert-InstalledHookPath"
```

It prints an error when the installed hook still names the placeholder or names another checkout.
Silence means it found no contradiction. That also covers no file at `~/.claude/settings.json`,
the only settings file it reads, a settings file it could not parse, and one holding no
`SessionStart` hook of this project, so read the merged file back if in doubt. A
placeholder left in place runs nothing: the hook fails to start, every session starts unannounced,
and the launch wrapper refuses to start a session against it.

The two mirror hooks carry a 10-second timeout, pinned to that exact value by the test suite.
They post the console prompt and the turn's final reply, which are larger than a liveness tick
and slower to accept, and the CLI holds the turn open while the post runs, so the value is what a
prompt pays at worst when the broker is busy rather than a cost every prompt pays. It is paid by
every session on the machine, though, not only the ones being watched: on a `settings` host these
hooks are installed user-level and fire for every Claude Code session on the host.

A session saturated enough to blow through the timeout says so at the console, on a line
beginning `UserPromptSubmit hook timed out after 10s`. That line on its own does not mean the
prompt was lost: the broker answers the post once it has read the body and delivers afterwards, so
a hook the CLI abandons after that point still reaches the thread. What the timeout costs is the
prompt the CLI gave up on before the broker had the body. On a host running mid-turn narration that
one is usually recovered too, because the transcript tailer reads the turn-opening prompt off the
session's own transcript and posts it within a poll interval.

That recovery has a reach and a shape, and both matter on a loaded host. Its reach is the tailer's
read position: a session is read only from the baseline taken whenever the broker comes to hold
both a mirror-on verdict for it and the path to its transcript, and a prompt written before that
position is behind the tailer for good. Which prompts those are depends on when the session was
armed, so what to know is the shape of the case rather than a count of it: a prompt typed before
the tailer had a baseline for that session is not recovered, whether that is a session's very first
prompt or the first after a stretch in which nothing armed it. The same position moves forward
without reading when a transcript grows past the tailer's per-pass ceiling between two polls, and
wherever else the tailer gives up a stretch it can no longer read, taking that stretch with it.

Its shape is what the reading will accept. The recovery refuses a line carrying a console command's
markup rather than the words typed, a prompt whose content is anything other than plain text or a
single block of text beside images, a line missing either of the harness stamps the whole reading
rests on, a line the harness marked as its own injection, and a prompt that would draw blank once
invisible characters are stripped. `security-model.md` carries the same gate
field by field, as the enumeration a reader audits the code against.

With `CHANNEL_INTERIM_MIRROR` off no tailer is constructed at all and a lost prompt is simply
gone, leaving a reply in the thread with no question above it. A run of those console lines means
the host is oversubscribed either way.

Changing the value means editing the fragment and its pin together. A timeout edited by hand in
a host's own `~/.claude/settings.json` does not survive: the installer recognizes this project's
hook entries by their headers, ignores their timeouts, and re-adds them from the fragment as
written. For the same reason a host already installed keeps whatever value it was installed with
until its next `Install-Host` run, and nothing at launch reports the difference, so a fleet host
that has not been re-installed since a timeout change is still running the old one. All of this
describes a `settings` host. On a `plugin` host the timeouts would be whatever the persona plugin
set, and re-running the installer would change none of them. No such host exists today, as "Hook
owner: settings or plugin" below states.

### Hook owner: settings or plugin

A host has one hook owner, recorded as `CHANNEL_HOOK_OWNER` in `broker.env`, and it decides whether
the installer puts this project's hooks in the settings file. Under `settings`, the default, the
installer merges the fragment's hook entries into `~/.claude/settings.json` as described above.
The `plugin` owner exists for a persona plugin that carries the same events itself. Under it, the
installer removes every hook entry of this project's from the settings file and merges none. It
edits the file through the same backup and atomic write the merge uses, and leaves every other
tool's hooks where they are. It still merges the relay tools' two permission rules. Both tools reach
a session through this repository's relay plugin under either owner, so the rules are needed either
way.

**No host is served on `plugin` today.** The kit's persona plugin has a relay adapter,
`plugins/personas/hooks/relay-adapter.ts` in the kit, switched by the plugin's `relayAdapter`
option, which ships `off`. Where the option reads `live` and the session carries the process token
the launch wrapper gives it, the adapter posts five of this project's six hook events: `SessionStart`,
`UserPromptSubmit`, `PostToolUse` and both `Stop` entries. It skips any event a settings hook still
posts, and its mirror posts carry the `X-Channel-Mirror` header. It does not take the question hold
on `AskUserQuestion`, which stays a settings hook because the hold waits for hours and the
adapter's post gives up after 30 seconds. The installer removes that entry too under `plugin`, so
a `plugin` host loses the question hold, and every host stays on `settings`. With the adapter
`off`, a host switched to `plugin` has no hook of this project's anywhere, so no hook announces a
session on it. Each session there gets its thread only from its relay's announcement, about 30
seconds after its relay connects, and the thread shows no activity. No question in it is
answerable from Discord. The kit's README for the persona plugin names keeping the question hold
under the `plugin` owner as follow-up work for this repository.

Three things here carry the word plugin, and they are separate. `plugin` is a value of the hook
owner. The relay plugin, under `plugins/relay` in this repository, carries the relay's MCP server
into a session, and it is the same under both owners. The persona plugin is a separate Claude Code
plugin that this repository does not hold. It ships from the kit, the operator's
separate kit repository. It is the plugin the `plugin` owner relies on to post this project's
hook events, through the relay adapter the paragraph above describes.

Pass `-HookOwner settings` or `-HookOwner plugin` to `Install-All.ps1` or `Install-Host.ps1`. A run
without the switch applies the owner the last install recorded, and a host with no recorded owner
gets `settings`. So a token rotation months later keeps a switched host switched, and returning a
host to the settings file is a run with `-HookOwner settings`. A recorded value that is neither word
stops the run, naming the file and the value, rather than guessing which way the operator meant.

To see which owner a host is on, read the `CHANNEL_HOOK_OWNER` line in
`%LOCALAPPDATA%\sapplefeld-channels\broker.env`. A host last installed before the switch existed has
no such line and is on `settings`. The installer's `Provisioned` line also names the owner it
applied.

The installer also records the marketplace the relay plugin installs from as
`CHANNEL_PLUGIN_MARKETPLACE` in the same file, and the launch wrapper reads it to name the plugin it
loads. A host with no such line is on `sapplefeld-channels`. A re-run of `Install-All.ps1` or
`Install-Host.ps1` that omits `-Marketplace` keeps the recorded value, and one that names a
different marketplace than the recorded one stops, naming the file and the value.

A `plugin` host gives up two things this repository otherwise checks. The launch wrapper's two
installed-hook checks find no hook of this project's and stay silent: the one comparing the
`SessionStart` hook's path with this checkout, and the one confirming the mirror switch header that
`-NoMirror` relies on. And the hook timeouts and headers would be whatever the plugin set, not the
values in `hooks/settings-fragment.json` and its pins. The fragment stays in the repository as the
`settings` owner's template.

A `plugin` host would also rely on the adapter for a session's start directory. The broker reads it
from the `cwd` field of the `SessionStart` post that launches the session, never a compaction's,
and it bounds the one file a session's reply may carry
("A session can send one file" in `operations.md`). Where the adapter's `SessionStart` post carries
no `cwd`, the relay's announcement fills the directory from the file Claude Code keeps for the
session, about 30 seconds after the relay connects. Where neither names one, every file a session
names is refused as `this session's working directory is not recorded or no longer exists`, and
the reply's text is not posted either.

**Switch a host only when the persona plugin is known to carry the hooks.** Today its relay adapter
carries five of the six, and not the question hold. Removing them first leaves every session
started afterwards with no hook to announce it or report its activity. Its relay's announcement
still gives it a thread, which shows no activity, and no question in it is answerable from Discord. A kit plan closes each finished section with a Chapter
appended at its end, recording what the section delivered. The conditions below read the section 5
Chapter of the kit's core module plan, archived in the kit at
`docs/archive/claude-kit_core-module_spec_v1.md`, where the hook entries an adapter took over would
be recorded. That plan closed section 5 by a ruling with nothing built and wrote no section 5
Chapter, so the Chapter does not exist and condition 1 holds on every host. The conditions do not
yet read the kit's relay adapter, and rewriting them against it would take a plan of this
repository's own.
Read these conditions in order:

1. Keep the default `settings` until the kit's core module plan has merged and its section 5 Chapter
   names which of the six the adapter took.
2. Where that Chapter names all six and the adapter can read the settings file, set `relayAdapter`
   to `live` first, and watch one round trip in a session's thread: the session announces itself,
   and a question asked in the session is answered from Discord. While the six entries are still in
   the settings file the adapter skips every event they cover, so this round trip comes from the
   settings hooks. It shows the host still works with the adapter on and that nothing posts twice,
   not that the adapter posts. Then run `Install-All.ps1 -HookOwner plugin`, or `Install-Host.ps1`
   with the same switch, start a new session, and watch the same round trip again. That second
   round trip is the adapter's own.
3. Where that Chapter names fewer than six, do not switch, whatever the kit records about the
   settings file. The entries the adapter did not take must stay in the settings file, and the
   installer removes all six under `plugin`, so the installer needs a change first.
4. Where that Chapter names all six and the kit's core module plan records, in its section 1 or
   section 5 Chapter, that the adapter cannot read the settings file, so it has no way to skip an
   event whose hook is still there, run the installer under `plugin` first and then set
   `relayAdapter` to `live`. Between the two steps the settings file holds no hook of this
   project's and the adapter is off.

`operations.md` names that window, and the order for switching back, under
"Switching the hook owner".

### The Jev key file (optional)

The response gate and the voice each ask TypeSafe's Jev classifier a question. The gate asks whether
the people in a thread have said enough to be worth answering, and the voice ranks each spoken
turn. Those calls need a TypeSafe API key, and the key is read from a file rather than from
`broker.env`, because a scheduled task's environment is readable by anything that can read the task
definition. This step is optional while the gate is `off` and the voice is off, and without the
file nothing leaves the machine on this path.

Create the file inside the state root, `%LOCALAPPDATA%\sapplefeld-channels\`, beside
`discord-token.txt` where the host has one, from the same plain non-elevated session step 2
requires. It holds one line,
the key alone. Step 2 hardens the state root with the access control list the token file carries,
granting only the owner, Administrators and SYSTEM, and a file created under that directory inherits
the list, so a file placed there needs no hardening of its own. This command asks for the key at the
console and writes it as plain ASCII, in Windows PowerShell 5.1 and in PowerShell 7 alike:

```powershell
Set-Content -Path "$env:LOCALAPPDATA\sapplefeld-channels\jev-key.txt" -Value (Read-Host 'TypeSafe key') -Encoding ascii
```

In Windows PowerShell 5.1, `>` and `Out-File` write UTF-16 with a byte-order mark. The broker
refuses such a file as holding a character a request header cannot carry. `Read-Host` keeps the key
out of the command history, but it shows the key on screen and in any PowerShell transcription log.
A trailing newline is fine.

Then name the file in `broker.env`:

```
CHANNEL_JEV_KEY_FILE=C:\Users\<you>\AppData\Local\sapplefeld-channels\jev-key.txt
```

A `broker.env` that still names the file under its older key, `CHANNEL_INBOX_JUDGE_KEY_FILE`, keeps
working: the broker reads the same file and logs one warning at start naming `CHANNEL_JEV_KEY_FILE`.
Rename the key when you next edit the file.

The broker checks the key file at start exactly as it checks the token file: the file and its
directory must be owned by the broker's account or an administrative identity, must grant nobody
beyond those three trustees, and must not be a symbolic link or junction. Where that check failing
on the token file stops the broker, failing on this file is warned once in the start log, naming the
file and the cause, and the voice then sends every spoken turn to the session unranked and lets a turn's word count decide whether it stops a reading. With
`CHANNEL_RESPONSE_GATE` at `shadow` or `live` the broker refuses to start instead, naming the mode
and the cause, because the gate cannot run without the key. A file
that is missing, unreadable or empty, or one whose content, once leading and trailing whitespace is
dropped, holds anything but visible ASCII with no spaces, is refused the same way. The key is
on the installer's allowlist, so a value set by hand here survives the next install.

### The voice's key files and commands (optional)

The voice lets an operator talk to a session from a Discord voice channel. It is off unless `CHANNEL_VOICE=on`, and this step is optional: without it nothing of the voice runs, and no audio leaves the machine. Step 1 covers the Discord side, the Guild Voice States intent and the Connect and Speak permissions.

Three key files serve it. Each holds one line, the key alone.

- `CHANNEL_VOICE_STT_KEY_FILE` names the file holding the Inworld key that transcribes the operator's audio, ends each turn and reads its tone. The file holds the ready-made Base64 Basic credential that Inworld's portal gives, and the broker sends it as stored, adding nothing. Without it the bot joins deaf and mute, and answers stay in the thread, since speech needs this file as well as the Cartesia one.
- `CHANNEL_SPEECH_KEY_FILE` names the file holding the Cartesia key that speaks the persona's lines, in the voice Skylar unless `CHANNEL_SPEECH_VOICE` names another Cartesia voice id. Without it the bot joins mute, and answers stay in the thread.
- `CHANNEL_VOICE_FAST_KEY_FILE` names the file holding the Anthropic key the fast model answers under. Without it no turn is answered by the fast model, and every turn goes to the session.

Create each file inside the state root, `%LOCALAPPDATA%\sapplefeld-channels\`, beside `discord-token.txt`, from the same plain non-elevated session step 2 requires. A file created under that directory inherits the access control list step 2 set. That session also makes the operator's own account the owner of each file. With `CHANNEL_VOICE` on, the broker reads the voice key files at start and checks each one's owner and grants. On a default Windows policy, a file written from an elevated prompt is owned by `BUILTIN\Administrators`. The broker accepts that owner. But the operator's inherited grant then counts as access beyond the owner, so the broker refuses to start. Write each file with the command from the Jev key step above, changing the path and the prompt. These three lines write the Inworld, Cartesia and Anthropic key files:

```powershell
Set-Content -Path "$env:LOCALAPPDATA\sapplefeld-channels\inworld-key.txt" -Value (Read-Host 'Inworld key') -Encoding ascii
Set-Content -Path "$env:LOCALAPPDATA\sapplefeld-channels\cartesia-key.txt" -Value (Read-Host 'Cartesia key') -Encoding ascii
Set-Content -Path "$env:LOCALAPPDATA\sapplefeld-channels\anthropic-key.txt" -Value (Read-Host 'Anthropic key') -Encoding ascii
```

None of the keys goes in `broker.env`, only the paths.

The broker checks all three files at start exactly as it checks the token file: the file and its directory must be owned by the broker's account or an administrative identity, must grant nobody beyond the owner, Administrators and SYSTEM, and must not be a symbolic link or junction. Each path must also sit inside the state root, the directory holding the broker's state file, and a path equal to the root or outside it is refused before the file is opened. Unlike the Jev key file, a named file that fails any of this stops a broker with the voice on, naming the file and the cause, as an unusable token file does. A file that is missing, unreadable or empty, or whose content holds anything but visible ASCII with no spaces, is refused the same way. A trailing newline is fine.

The voice also ranks each spoken turn with the Jev key file, `CHANNEL_JEV_KEY_FILE`, from the step above. It is read whenever the voice is on, and the voice needs no other TypeSafe key. With no usable Jev key every spoken turn goes to the session unranked. A turn is ranked only where the fast key file is also named, since without it no answer could follow the ranking. A named Jev key file that cannot be used is warned once and does not stop the broker, unless `CHANNEL_RESPONSE_GATE` is `shadow` or `live`, which refuses as the step above says.

Add the keys to `broker.env`:

```
CHANNEL_VOICE=on
CHANNEL_VOICE_STT_KEY_FILE=C:\Users\<you>\AppData\Local\sapplefeld-channels\inworld-key.txt
CHANNEL_SPEECH_KEY_FILE=C:\Users\<you>\AppData\Local\sapplefeld-channels\cartesia-key.txt
CHANNEL_VOICE_FAST_KEY_FILE=C:\Users\<you>\AppData\Local\sapplefeld-channels\anthropic-key.txt
```

The other voice settings have defaults and need no entry: the loopback switch, off, the idle window, the end-of-turn threshold, which unset leaves to Inworld's own default, the short-turn word count, the two ranking thresholds, the fast model, the memory length, the three limits on the largest code block, table and list that are read aloud, the hand-off line's wait, the hand-off line switch, on, the waiting pulse's period and volume, the turn hold's mode, length and completeness threshold, the interruption threshold, the Cartesia voice and the speech timeout. `operations.md` carries each one's range in its tunables table. All twenty-five voice keys are on the installer's allowlist, so values set by hand here survive the next install. A session's reply is read whole, with no word limit, so a long reply is billed in full even where the reading is stopped early, as Cartesia's documentation states its billing, its audio is held in memory until it is played or stopped, and a reply past a length limit Cartesia does not state fails as any speech failure does. `operations.md` states the three costs and what a small or large code block, table or list is spoken as.

`CHANNEL_SPEECH_VOICE` takes only a Cartesia voice id, lowercase hex in groups of 8, 4, 4, 4 and 12 joined by hyphens. Unset, it is Skylar, `db6b0ed5-d5d3-463d-ae85-518a07d3c2b4`. A value left from the earlier voice vendor, a name starting `flux-` such as `flux-cole-en`, stops the broker at start, naming the rule. Delete that line from `broker.env`, or replace it with a Cartesia voice id, before the restart below.

To turn the voice on and join a channel:

1. Restart the broker with `.\install\Repair-Broker.ps1` from an elevated prompt at the root that "When a broker looks stale, doubled, or wrong" in [`operations.md`](operations.md) names. Every setting takes effect at a restart. The start log then reads `the voice is on`, and says whether the channel can hear and speak. It hears only with the Inworld key file, and speaks only with both the Inworld and the Cartesia key files. It also says whether the Jev and fast keys are read, and says that the hand-off line is off where `CHANNEL_VOICE_HAND_OFF_LINE=off` is set. Where the channel can hear, it also says whether the turn hold is off, plain or judged, and how long it holds a turn's end.
2. Join an ordinary voice channel in the server. A stage channel is not supported.
3. In the thread of a live session, type `voice on` from an operator account. The bot joins the channel you are sitting in. If you are in no voice channel, the thread gets one notice saying so.
4. Talk. A light question is answered by the quick voice helper, a small model that says it is not the main model. A technical or factual question is handed to the session's main model. The helper says so once, in a short hand-off line, where the turn before was not handed off too and `CHANNEL_VOICE_HAND_OFF_LINE=off` is not set, and the session's reply is spoken when it returns. A quick answer that comes back after you have said more, or after the main model's reply, is dropped unspoken, and its question goes to the main model with no hand-off line; that turn does not count as the turn before. Speak over the voice to stop it; a "mm-hm" lets it carry on. Your spoken turns and the helper's answers are mirrored into the thread as text, the helper's as `<session name> (voice helper): <text>`, unless `CHANNEL_MIRROR=off`, and the session's replies are there already. Hand-off lines are spoken only. "Talking to a session aloud" in `operations.md` describes each of these in full.
5. Type `voice off` in the same thread to end it, which works after the session has ended too. The bot also leaves when the last operator leaves the channel and after `CHANNEL_VOICE_IDLE_MS` with no operator audio, so an empty channel is not metered.

The two commands are whole-line and not case-sensitive, and only an operator's are commands. From a participant, `voice on` is words for the session and the bot does not join. One voice runs per broker: from another session's thread, `voice on` and `voice off` are told the voice is in use. `voice on` needs a live session; in a thread whose session has ended it is handled as any message to an ended session is, while `voice off` there still ends the voice. The bot hears operator accounts only; a participant's voice is dropped before anything reads it. With `CHANNEL_VOICE` off, `voice on` and `voice off` are ordinary text for the session.

### The web surface (optional)

The broker can serve its own status pages to your phone and desktop over Tailscale, and a talk
page from which you answer a session without opening Discord. It is off
unless `CHANNEL_WEB_BIND` is set, and off means no second listener exists. Install Tailscale on
this host and on each device, signed in under one login. Then pass the web parameters to the
installer, as "A new sandbox" below shows, or add to `broker.env` by hand:

```
CHANNEL_WEB_BIND=tailscale
CHANNEL_WEB_OPERATORS=you@example.com
CHANNEL_WEB_DEVICES=your-phone,your-desktop
```

`CHANNEL_WEB_BIND` is this host's tailnet IPv4 address, or the word `tailscale`, which reads it
from `tailscale ip -4` at each bind attempt. A broker that starts before Tailscale has an address
waits for it and binds the pages within 30 seconds of the address appearing. A written address outside 100.64.0.0/10 refuses the start, and a
`tailscale` answer outside it counts as no address, so the pages can never be served on loopback,
a LAN or a public interface. The Duet server is the one listener reached from off the tailnet, on
loopback behind Funnel, and its approval page binds this same address and admits the same operators
and devices. `CHANNEL_WEB_OPERATORS` is the
comma-separated list of tailnet logins admitted, at least one. `CHANNEL_WEB_DEVICES` is optional.
When it is set, a device must be on it by its tailnet node name as well as signed in under an
admitted login, since a fleet machine signed in under your login would otherwise be admitted too.
Set it, and leave this host off it. A process run by any account on this host can reach the pages
as this host's node, so a list without the host refuses it (T5 in `docs/security-model.md`).
With Duet on, `CHANNEL_WEB_READERS` names this host's node, but it admits a `GET` view only
with the key in `CHANNEL_WEB_READER_KEY_FILE`, which only this host's Duet process reads. A
browser on this host is refused too, so open the pages from the phone or another desktop.
`CHANNEL_WEB_PORT` (default 8788), `CHANNEL_WEB_TAILSCALE` (the CLI, default `tailscale` on PATH)
and `CHANNEL_WEB_STATIC_ROOT` (the pages' directory, an absolute path) rarely need setting.
`CHANNEL_WEB_SIBLINGS` names the other sandboxes as comma-separated `Name=address:port` entries,
each address a tailnet IPv4. With it set, every screen shows a pill per sibling with its needs-you
count, and a tap lands on the sibling's screen. Each sibling's listener must admit this host's node and login.
`CHANNEL_WEB_SUMMARY_PEERS` names the sibling nodes admitted to the summary route alone, as "Three
sandboxes on one tailnet" below sets out.
`CHANNEL_DIRECTION_LEDGER` is the absolute path of this machine's direction ledger, the
`direction.md` file under the kit's coordinator directory. With it set, the standup page draws
the ledger's newest item as the sandbox's heading. Unset, the page draws no sandbox heading.

Every request is identified by `tailscale whois`, so there is no token and no password. All eleven
keys are on the installer's allowlist, so a value set by hand survives the next install. The
installer writes six of them from its `-Web` parameters, and a run that omits a parameter leaves
that key's value as it is. It writes `CHANNEL_WEB_READERS` and `CHANNEL_WEB_READER_KEY_FILE` with `-Duet` alone. `CHANNEL_WEB_TAILSCALE`, `CHANNEL_WEB_STATIC_ROOT` and
`CHANNEL_DIRECTION_LEDGER` stay hand-set.

The pages' rollout cards, which show what each `clients/*` branch has merged since its last
deploy, need git 2.37 or later on the scheduled task account's `PATH`. The reader finds repositories
through the `CHANNEL_BOARD_PROJECTS` roots and the roster personas' working directories, and fetches
over https under the task account's stored git credential. Mark rolled out also needs a committer
identity, `user.name` and `user.email`, in that account's git config. The Changelog screen reads
each repository's changelog entries through the same reader, so it needs git too. A host without
git draws no rollout card and no changelog entries, and every other page works as before. [`operations.md`](operations.md) names the tag
convention and the undo command.

On Windows, allow the web port inbound on the Tailscale interface. Windows Firewall can place that
interface in a profile where Node has no inbound rule, and a device's request is then dropped
before the broker sees it. An install run given `-WebPort` adds this rule in its elevated step, and
leaves a rule of that name already present as it is, whatever port it names. So after changing
the port, edit the rule's port by hand or remove it and re-run. To add it by hand, from an elevated
PowerShell, with the port matching `CHANNEL_WEB_PORT`:

```
New-NetFirewallRule -DisplayName 'Channels web surface' -Direction Inbound -Protocol TCP -LocalPort 8788 -InterfaceAlias 'Tailscale' -Action Allow
```

The rule admits that one port on that one interface, and
`Remove-NetFirewallRule -DisplayName 'Channels web surface'` takes it out. Restart the broker. Where
Tailscale is not up yet, its log first reads `broker: web surface waiting for <address>:<port>, the
address is not available yet; retrying every 30 seconds`, and nothing more is needed. Its log then
reads `broker: web surface on http://<address>:<port>, admitting N login(s) on M device(s)
and P summary peer(s)`, with `on any device` in place of the device count where the list is unset.
Open that exact address from an admitted device, since any other spelling of it answers 400.
[`operations.md`](operations.md) describes the pages under "The web surface".

The pages outlive a logoff only where Tailscale runs in unattended mode. By default Tailscale on
Windows runs for the signed-in user and stops carrying traffic when that user logs off, so the
broker keeps running in its scheduled task and no device can reach its pages. Turn unattended mode
on with the Tailscale client's "Run unattended" menu item, or with `tailscale set --unattended`.
Either sets the `ForceDaemon` preference, which `tailscale debug prefs` shows as `true`. A host with
unattended mode on can still lose the pages after a logoff, with the tunnel up and carrying traffic
one way only. "When something is wrong" in [`operations.md`](operations.md) names that fault, the
readings that identify it and its remedy.

#### Three sandboxes on one tailnet

Three sandboxes on one tailnet each serve their own pages and read each other's counts for the
rail. Two settings make that work. The tailnet policy lets the right devices reach each web port,
and each broker admits its siblings to the summary route alone.

On each sandbox, set two keys in `broker.env` beside the web keys above. `CHANNEL_WEB_SIBLINGS`
names the other two sandboxes. `CHANNEL_WEB_SUMMARY_PEERS` names their tailnet node names. A node on
the peer list is admitted to `GET /web/summary` and answered 403 on every page and every other
route. Its login must still be on `CHANNEL_WEB_OPERATORS`, so sign every sandbox in to Tailscale
under a login on that list. Leave the sandboxes off `CHANNEL_WEB_DEVICES`. On the first sandbox,
with the addresses the fragment below uses:

```
CHANNEL_WEB_SIBLINGS=sandbox-b=100.100.0.2:8788,sandbox-c=100.100.0.3:8788
CHANNEL_WEB_SUMMARY_PEERS=sandbox-b,sandbox-c
```

The peer list takes each sibling's node name as the admin console's Machines page lists it,
whatever alias the policy below gives that host. It works only beside a device list. With
`CHANNEL_WEB_DEVICES` unset, every node under an admitted login reaches every route. Every sibling
VM then reaches this sandbox's pages and the routes that carry your word, and the peer list adds
nothing. The broker's start-up log says so in a line of its own.

Then merge this fragment into the tailnet's policy file in the Tailscale admin console. The names
are placeholders. Replace each address under `hosts` with that device's tailnet address, the two
operator entries with your own phone and desktop, and `other-device` with a device that should
reach no sandbox. On a tailnet holding only your own devices and the sandboxes, delete
`other-device` from `hosts` and remove its test. Replace 8788 wherever `CHANNEL_WEB_PORT` differs.
The fragment is strict JSON. The policy file accepts it, since its format, HuJSON, is JSON that
also allows comments and trailing commas.

```json
{
  "hosts": {
    "sandbox-a": "100.100.0.1",
    "sandbox-b": "100.100.0.2",
    "sandbox-c": "100.100.0.3",
    "operator-phone": "100.100.0.4",
    "operator-desktop": "100.100.0.5",
    "other-device": "100.100.0.6"
  },
  "acls": [
    {
      "action": "accept",
      "src": ["operator-phone", "operator-desktop"],
      "dst": ["sandbox-a:8788", "sandbox-b:8788", "sandbox-c:8788", "sandbox-a:8791", "sandbox-b:8791", "sandbox-c:8791"]
    },
    {
      "action": "accept",
      "src": ["sandbox-a", "sandbox-b", "sandbox-c"],
      "dst": ["sandbox-a:8788", "sandbox-b:8788", "sandbox-c:8788"]
    }
  ],
  "tests": [
    {
      "src": "operator-phone",
      "accept": ["sandbox-a:8788", "sandbox-b:8788", "sandbox-c:8788", "sandbox-a:8791", "sandbox-b:8791", "sandbox-c:8791"]
    },
    {
      "src": "sandbox-a",
      "accept": ["sandbox-b:8788", "sandbox-c:8788"],
      "deny": [
        "sandbox-b:8787",
        "sandbox-b:22",
        "sandbox-b:3389",
        "sandbox-b:445",
        "sandbox-b:5985",
        "sandbox-c:8787",
        "sandbox-c:22",
        "sandbox-c:3389",
        "sandbox-c:445",
        "sandbox-c:5985",
        "operator-phone:22",
        "operator-phone:3389",
        "operator-phone:445",
        "operator-phone:5985",
        "operator-desktop:22",
        "operator-desktop:3389",
        "operator-desktop:445",
        "operator-desktop:5985"
      ]
    },
    {
      "src": "sandbox-b",
      "accept": ["sandbox-a:8788", "sandbox-c:8788"],
      "deny": [
        "sandbox-a:8787",
        "sandbox-a:22",
        "sandbox-a:3389",
        "sandbox-a:445",
        "sandbox-a:5985",
        "sandbox-c:8787",
        "sandbox-c:22",
        "sandbox-c:3389",
        "sandbox-c:445",
        "sandbox-c:5985",
        "operator-phone:22",
        "operator-phone:3389",
        "operator-phone:445",
        "operator-phone:5985",
        "operator-desktop:22",
        "operator-desktop:3389",
        "operator-desktop:445",
        "operator-desktop:5985"
      ]
    },
    {
      "src": "sandbox-c",
      "accept": ["sandbox-a:8788", "sandbox-b:8788"],
      "deny": [
        "sandbox-a:8787",
        "sandbox-a:22",
        "sandbox-a:3389",
        "sandbox-a:445",
        "sandbox-a:5985",
        "sandbox-b:8787",
        "sandbox-b:22",
        "sandbox-b:3389",
        "sandbox-b:445",
        "sandbox-b:5985",
        "operator-phone:22",
        "operator-phone:3389",
        "operator-phone:445",
        "operator-phone:5985",
        "operator-desktop:22",
        "operator-desktop:3389",
        "operator-desktop:445",
        "operator-desktop:5985"
      ]
    },
    {
      "src": "other-device",
      "deny": ["sandbox-a:8788", "sandbox-b:8788", "sandbox-c:8788"]
    }
  ]
}
```

The first rule lets your phone and desktop reach every sandbox's web port. The second lets each
sandbox reach its siblings' web port, and lists every sandbox for brevity, so each is also granted
its own port, which changes nothing it can reach. A policy grants by port, never by path, so it
cannot narrow a sibling to the summary route. That bound is the broker's peer list.

The console runs the `tests` on every save and refuses a policy whose tests fail. They assert that
each sandbox reaches its siblings' web port. They assert that it reaches none of their ports 8787
(the broker's loopback port), 22 (SSH), 3389 (Remote Desktop), 445 (file sharing) or 5985
(PowerShell remoting), and none of those but 8787 on your phone and desktop. They also assert that
`other-device` reaches no sandbox's web port. A test names one port at a time, so the tests sample
the ports that lead to a machine's account rather than prove every other port closed. They catch
the rules that open everything: the starting rule that lets every device reach every port, and a
rule that lets your own devices reach each other, by your login or by `autogroup:self`, Tailscale's
name for all of one login's devices. Since
every sandbox signs in under your login, such a rule lets each sandbox reach your desktop too.
Narrow it to the devices you name before you merge, or the save fails.

To undo, remove the fragment's hosts, rules and tests from the policy, clear the two keys on each
sandbox, and restart its broker.

#### A new sandbox

A new sandbox has its pages, its rail and its sibling admission on first start when it is built
from the checkout and the installer. That pair is the base image this repository defines. No disk
image or template exists. In order:

1. Install Tailscale on the new VM and sign it in under a login you will name in `-WebOperators`.
2. Run the one-command install from the repository root with the web parameters. In
   `-WebSiblings`, give each sibling the name it was installed with, its `-HostName`, which the
   installer writes as `CHANNEL_HOST_NAME`, so a sandbox is called one thing on every page. For
   the first sandbox of the fragment above:

   ```powershell
   install\Install-All.ps1 -HostName sandbox-a -ChannelId <channel id> -AllowedUserId <your user id> -WebBind tailscale -WebPort 8788 -WebOperators 'you@example.com' -WebDevices 'operator-phone,operator-desktop' -WebSiblings 'sandbox-b=100.100.0.2:8788,sandbox-c=100.100.0.3:8788' -WebSummaryPeers 'sandbox-b,sandbox-c'
   ```

   The command reuses the fragment's names for brevity. Give `-WebDevices` and `-WebSummaryPeers`
   the node names the admin console's Machines page lists, which may differ from the aliases.
   Each parameter writes one key:

   - `-WebBind`, this VM's tailnet address or the word `tailscale`, writes `CHANNEL_WEB_BIND`.
   - `-WebPort`, the web port, writes `CHANNEL_WEB_PORT` and adds the firewall rule above.
   - `-WebOperators`, the tailnet logins admitted, writes `CHANNEL_WEB_OPERATORS`.
   - `-WebDevices`, your phone's and desktop's node names, writes `CHANNEL_WEB_DEVICES`.
   - `-WebSiblings`, the other sandboxes' names and addresses, writes `CHANNEL_WEB_SIBLINGS`.
   - `-WebSummaryPeers`, the other sandboxes' node names, writes `CHANNEL_WEB_SUMMARY_PEERS`.

   Keep each list in single quotes, since PowerShell reads an unquoted `a,b` as two values. The
   installer refuses a port outside 1 to 65535 and any value holding a line break or a NUL
   character, before it writes anything.
3. Add the new sandbox's host, rules and tests to the policy fragment above, apply it in the
   Tailscale admin console, and let its tests pass on save. Add the new sandbox to each sibling's
   `CHANNEL_WEB_SIBLINGS` and `CHANNEL_WEB_SUMMARY_PEERS` too.
4. Restart the broker on each sibling whose keys changed. The installer has already restarted the
   new sandbox's broker with its keys written.
5. Check the new sandbox's log for the start-up line, which counts one summary peer per sibling,
   and open any screen from your phone. The row at the top of the list shows one pill per
   sibling.

### The local door (optional)

`CHANNEL_DOOR_KEY_FILE` turns on the local door: four routes on the broker's loopback listener,
or ten at operator standing, and twelve where `CHANNEL_ATTACHMENTS` is not `off` too,
that a program on this host uses to read each persona's recent conversation lines and to hand in
a line a named person wrote. It is off by default, and the installer never writes it. To turn it
on, set it by hand in `broker.env` to the path of a key file inside the state root, protected as
the bot token file is and holding a key of at least 32 visible ASCII characters. With
`CHANNEL_DOOR_STANDING` unset, every line handed in through the door is a participant's, so it
never approves a tool call or answers a held question. With `CHANNEL_DOOR_STANDING=operator`, the
door hands in lines with the operator's standing and can also answer held questions, allow or
deny tool calls, and answer a persona's open ask with `POST /door/ask`, which takes the ask off
the operator's page. It also lists those asks with `GET /door/pending`, reads each live
session's state, model, last activity time and goal with `GET /door/status`, and lists the plans on
the host with `GET /door/plans`, each with its title, brief, steps, cost so far from the kit's
plan costs file, an estimated range and the column that says where it stands. So any process that reads
the key, a session on the host included, can take those four acts as the operator: a line, an
answer to a held question, a verdict on a tool call and an answer to an ask, and a fifth where
`CHANNEL_ATTACHMENTS` is not `off`, a file written for a line to name. Use the value
`operator` only on a host inside a boundary that contains its sessions, so that what any of them can
do with the operator's standing stays inside it. At operator standing with `CHANNEL_ATTACHMENTS`
not `off`, the door also carries files both ways: `POST /door/upload` saves a file for a line to
name, and `GET /door/file` serves a file a line lists, a reply's file among them. The read takes
no lineage, so the key's holder can read the listed files of every conversation on the host. The section
"The local door" in
`operations.md` sets out how to make the key file and how to turn the door off.

### Claude Duet (optional)

`Install-Host.ps1 -Duet` sets `CHANNEL_DUET_ENABLED` to `1`. It sets `CHANNEL_DUET_PUBLIC_URL` to `-DuetPublicUrl` where given, else keeps the URL `broker.env` records, else takes this node's MagicDNS name under `https://`. Where `broker.env` holds no value, it sets `CHANNEL_DUET_STATE` to `duet-state.json` under the state root and `CHANNEL_WEB_READER_KEY_FILE` to `web-reader-key.txt` there. It adds this host's own tailnet node, the part of its MagicDNS name before the first dot, to `CHANNEL_WEB_READERS`, keeping any node already there. Where the key file is missing, it writes a 32-byte random reader key there, protected as the bot token file is. A recorded key file or state file outside the state root stops the install. The broker admits that node to its read-only views, and nothing else, only on a request carrying the key, which the Duet process reads at start. `CHANNEL_DUET_PORT` (default 8790) is the loopback port Funnel forwards to, and `CHANNEL_DUET_APPROVE_PORT` (default 8791) is the approval page's port on the web surface's address. Pass `-DuetPort` or `-DuetApprovePort` to change either. The admin-console steps, the sign-in and the off switch are under "Claude Duet" below.

## 3. Install the service

Elevated, once:

```powershell
install\Register-BrokerTask.ps1 -User <the account that ran step 2>
```

`Install-Host.ps1` prints that exact command with the account already filled in, and `-User` matters:
the ACLs from step 2 grant the account that ran it, so a task registered under a different principal
starts a broker that cannot read its own token file. It also scopes the logon trigger, since an
unscoped one fires on any account's logon and a second broker cannot bind the port the first holds.

The task starts the broker at system startup, thirty seconds in, at the operator's logon, and every
two minutes while the task is not running, with no execution time limit. Starting at boot rather
than at logon is what keeps a reboot from leaving the relay down until somebody signs in. The delay
keeps the broker from racing the network stack, since it awaits its Discord login as part of starting
and exits when that fails. The two-minute trigger is what brings back a broker that exited, for that
reason or any other. A trigger firing while the broker runs starts nothing, since the task ignores a
second start while one is running. The task's restart settings, every minute up to 999 times, cover
the other failure: a task whose script could not be launched at all. Running the script again updates the existing task in place rather than
creating a second one. It refuses to run unelevated with a message saying so, rather than failing
with an access error further in.

The task's script, `install/Start-Broker.ps1`, starts the broker again whenever it exits with code
75, the broker's own request to be restarted. Before each start it re-reads
`install/Install-Functions.ps1`, which holds the key allowlist, and then `broker.env`. Any other
exit ends the script with the broker's code, so the loop never restarts a broker that crashed.
This is what lets a session or the operator restart the broker without elevation, as
[`operations.md`](operations.md) describes under "Restarting the broker". The script is read when
the task starts, so a task that started before the script carried the loop runs without it until
it next starts. Its broker refuses a restart request with a reason that opens "nothing would
start the broker again". Restart the task once on such a host, with `.\install\Repair-Broker.ps1` from an
elevated prompt or a reboot.

Before each start the script also runs `install/ensure-dependencies.mjs` against the dependency
store in the `dependencies` folder beside `broker.env`. When the checkout's `node_modules` no longer
links to the store's tree for `package-lock.json`, it links the tree already there, or installs it
into the store first when the lockfile is new. A real `node_modules` that still matches the lockfile
is left as it is. A failed install or link ends the script with the helper's exit code, and the
broker does not start on that pass.

## 4. Launch a session

```powershell
. .\wrapper\Enter-ClaudeSession.ps1
Enter-ClaudeSession -Name 'host-a-warden'
```

The name is yours to choose, appears in the thread title, and may repeat across sessions: thread
identity is the session ID, not the name. It is restricted to printable ASCII, because the name
travels as an HTTP header and a non-ASCII one would fail in a way that silently prevents the session
from ever being announced. It is a starting name rather than a fixed one: `/rename` inside the
session moves the thread title afterwards, on any session that is mirrored, which
`operations.md` covers under "Renaming a session".

The wrapper refuses to launch rather than launching a session that cannot be watched. It throws when
the hook script or the relay is missing, when the installed `SessionStart` hook in your user settings
names a different checkout or still names the fragment's placeholder, or when the hook script has
lost the permissions the installer set. Each message names the command that fixes it, which is
almost always re-running `Install-Host.ps1` from this checkout. On a fresh clone where the installer
has not run, expect the permission refusal. The installed-hook refusal needs a `SessionStart` hook
of this project's in the settings file, so a host whose hook owner is `plugin` never meets it.

Each launch also rewrites `%LOCALAPPDATA%\sapplefeld-channels\relay-mcp.json`, which is the
`--mcp-config` that registers the relay for that one session. It is regenerated from the wrapper's
own location every time, so unlike the installed hook path it can never come to name a checkout that
has moved.

Confirm the session registered:

```powershell
curl.exe -s http://127.0.0.1:8787/sessions
```

## Claude Duet

Claude Duet, your assistant in Anthropic's cloud, can read this fleet through a connector that
can change nothing. It sees what the pages show: the standup, the needs-me list the Today screen orders, the workers,
each ask, each repository's plans and briefs, the health view, the sibling sandboxes' counts and
up to 50 recent lines of a persona's talk. It cannot post, answer an ask, approve a prompt, steer
a session or open a file. The server runs on one host, beside that host's broker, and needs the
web surface set up there first ("The web surface", above).

### Before the install

Two settings in the Tailscale admin console are yours, and the install cannot make either:

1. Enable HTTPS certificates for the tailnet, under DNS.
2. Grant this node the `funnel` attribute in the tailnet policy, as `tailscale funnel` prompts.

Paste the amended policy fragment under "Three sandboxes on one tailnet" too. Its operator grant
names port 8791 beside 8788, so your devices reach the approval page.

### Install

Run the one-command install with the host's usual parameters and `-Duet` added:

```powershell
install\Install-All.ps1 -HostName <host> -ChannelId <channel id> -AllowedUserId <your user id> <your web parameters> -Duet
```

The run writes the keys "Claude Duet (optional)" above names. It runs `tailscale funnel --bg
--https=443 http://127.0.0.1:8790` and prints `tailscale funnel status`. Its elevated step then
registers the scheduled task `SapplefeldChannelsDuet` after the broker's task and opens the approval
port in the firewall. A node missing either admin-console setting gets a warning naming the step,
and the run skips Funnel and carries on. Enable the setting, then run the install again with
`-Duet`. A node whose `tailscale status` names no MagicDNS name refuses the install, since the
reader entry is the part of that name before its first dot. The run ends by restarting the broker, which then reads the
new reader list and key. The Duet task starts within two minutes on its own, from its repeat
trigger.

The state file, `duet-state.json` under the state root unless `CHANNEL_DUET_STATE` names another
file there, appears when Duet first registers. It takes the state root's protection by
inheritance, as the broker's own state file does, and a later `-Duet` run hardens and checks it
where it already exists.

### Connect Duet

1. In your personal Claude account's connector settings, add a custom connector with the URL
   `https://<node>.<tailnet>.ts.net/mcp`, the `CHANNEL_DUET_PUBLIC_URL` in `broker.env` with `/mcp` added.
2. Sign in. The page that opens shows a six-character code and waits.
3. From a phone or desktop on the tailnet, open `http://<bind>:8791/approve`, check the code,
   the client and the redirect host, and approve it. The first page then finishes the sign-in.
4. Ask Duet for the fleet summary. It should match the Standup page.

A sign-in waits ten minutes for the approval. Approve only a code you started yourself, since
the code is all that names a sign-in.

### Revoke or turn off

Every grant lives in the state file, so deleting it revokes them all. Hold the task off while
you do, in the order "The Duet server" in [`operations.md`](operations.md) gives. Duet then asks
for a new sign-in on its next call.

To turn Duet off, run `tailscale funnel --https=443 off` and set `CHANNEL_DUET_ENABLED` to `0` in
`broker.env`, then run `Disable-ScheduledTask SapplefeldChannelsDuet`. The task
would otherwise start every two minutes and exit at once. Disabling leaves a running process up, so
end it with the task's stop and the port check the revoke steps in `operations.md` give. Remove this host's node from
`CHANNEL_WEB_READERS` and restart the broker to close the reader path too.

## The launch dialog

A custom channel is not on Anthropic's approved allowlist, so it normally requires
`--dangerously-load-development-channels` and a full-screen warning that needs a keypress at the
terminal. Setting `allowedChannelPlugins` to include the relay replaces the Anthropic allowlist
entirely and removes both.

`channelsEnabled` and `allowedChannelPlugins` are managed settings, deliverable on Windows as a local
file at `C:\Program Files\ClaudeCode\managed-settings.json`, a `managed-settings.d\` drop-in
directory, or `HKLM\SOFTWARE\Policies\ClaudeCode`. All three are machine-scoped rather than
account-scoped, so one file per host survives every account rotation, and a local file is honored
even on a personal account with no organization behind it. That is what makes this route available on
every host rather than only the organization-owned ones, and it is also what stops a rotation onto an
account without `channelsEnabled` from silently killing message delivery.

**Note that the replacement is total.** Once `allowedChannelPlugins` is set, any shipped channel
plugin you also want must be listed alongside this project's.

The file this project needs on a host installed from this checkout follows. A host installed from
the public marketplace carries `applefeld` as the marketplace instead.

```json
{
  "channelsEnabled": true,
  "allowedChannelPlugins": [
    { "marketplace": "sapplefeld-channels", "plugin": "relay" }
  ]
}
```

The wrapper launches every machine with plain `--channels` unless the machine's
`CHANNEL_LAUNCH_FLAG` environment variable names `--dangerously-load-development-channels`, and
that flag decides the rest of the launch line. Any other value in the variable refuses the launch,
so a misspelt flag never quietly falls back. On `--dangerously-load-development-channels` the
wrapper passes the generated `--mcp-config` and the entry `server:channel-relay`. On plain
`--channels` it passes `plugin:relay@<marketplace>` and no `--mcp-config`, because the plugin
carries the same server and registering it twice would run two relays against one session. The
marketplace is the host's recorded `CHANNEL_PLUGIN_MARKETPLACE`, so a host with no such line
launches `plugin:relay@sapplefeld-channels` and a public-route host `plugin:relay@applefeld`. A
recorded value that is not a marketplace name refuses the launch rather than falling back. Plain
`--channels` is the default because `Install-All.ps1` installs and allowlists the plugin, and an
installed plugin's relay loads in every session regardless of route, which makes the development
flag beside it exactly that double registration. A new host runs the verification below on its
first wrapped launch.

The variable lives in the machine's user environment, not in this checkout and not in `broker.env`.
On a host that runs this checkout, an edit to it leaves it with local changes, which
`Repair-Broker.ps1 -Pull` refuses to update; a public-marketplace host updates through Claude Code's
marketplace update. The installer rewrites `broker.env` keeping only the broker's own keys and the
metadata keys it writes itself, so a flag written there would vanish on the next install. Set it,
then open a fresh shell:

```powershell
[Environment]::SetEnvironmentVariable('CHANNEL_LAUNCH_FLAG', '--dangerously-load-development-channels', 'User')
```

Clear it with the same call and `$null` as the value.

## The relay as a plugin

This repository is a plugin marketplace hosting one plugin, and that plugin provides the relay as a
channel. `.claude-plugin/marketplace.json` names the marketplace `sapplefeld-channels` and lists
the plugin `relay` at `./plugins/relay`; `plugins/relay/.claude-plugin/plugin.json` declares the
channel, and `plugins/relay/.mcp.json` registers the server behind it. What the plugin route buys
is the removal of the development flag and its launch dialog, and with it the option of an
unattended supervisor that restarts a crashed session, which the dialog forecloses because a
keypress at the terminal cannot be automated away.

Install it on a host, from a session in any directory:

```
/plugin marketplace add <path to this checkout>
/plugin install relay@sapplefeld-channels
```

A host with no checkout of this repository installs from the public marketplace instead:

```
/plugin marketplace add SApplefeld/plugins
/plugin install relay@applefeld
```

The installed plugin is a cache copy without `install/`, so run the host install from the folder
Claude Code cloned the public marketplace into, under `plugins/relay/install/`. Claude Code records
that folder as `installLocation` under the marketplace's name in
`%USERPROFILE%\.claude\plugins\known_marketplaces.json`, and it is usually
`%USERPROFILE%\.claude\plugins\marketplaces\applefeld`. Run the script by its full path under that
folder, naming the marketplace:

```powershell
& "$env:USERPROFILE\.claude\plugins\marketplaces\applefeld\plugins\relay\install\Install-All.ps1" `
  -Marketplace applefeld -HostName <host> -ChannelId <channel id> -AllowedUserId <your user id>
```

The host runs whatever the public marketplace carries. Claude Code refreshes that folder on its own,
and each refresh runs the new code in every account's PowerShell on this host, elevated shells
included, with no re-install and no check. The source repository's publish job is the one path this
project provides to the marketplace, and that job's `publish` environment is where a reviewer gate
belongs.

Under any `-Marketplace` other than the default `sapplefeld-channels`, `Install-All.ps1` registers
no marketplace, since that folder came from one. It installs `relay@<name>`, `relay@applefeld` on
the route above, only if `claude plugin list` does not already show it, and fails naming it if it
still does not appear. The managed-settings allowlist entry is written under the same name, beside
any private entry already in the file.

An installed plugin is a copy of its own directory in Claude Code's plugin cache, not this
checkout, so the plugin cannot run the relay itself: `relay/index.ts` imports sibling repository
modules and this repository's `node_modules`, and neither exists beside a cached copy. The plugin
ships a shim instead, `plugins/relay/launch.mjs`. It reads
`%LOCALAPPDATA%\sapplefeld-channels\relay-mcp.json`, the registration the wrapper rewrites on every
launch, and runs the relay named there with the MCP conversation passed straight through. The relay
serving the channel is therefore always the one in the checkout that launched the session, and a
checkout that moves needs no reinstall. The shim also hands the relay the claude process's id, its
own parent's, since the shim stands between that process and the relay. The relay finds the
session it serves in the file Claude Code keeps for that process, and announces the session to the
broker from it. Before it starts the relay, the shim heals that checkout's
dependencies. It passes the dependency store only when the checkout sits inside the marketplace
clone its own cache copy came from, mapping `<plugins>\cache\<marketplace>\relay\<version>\` to
`<plugins>\marketplaces\<marketplace>\`, so a development checkout installs in place as before. A
missing or unreadable registration makes the shim exit
non-zero with one line on stderr naming the path it looked for, rather than registering a channel
that is silently dead.

Claude Code builds each relay tool's permission rule from the key the server arrives under, and
the plugin route scopes that key by the plugin carrying it. `hooks/settings-fragment.json` ships two
allow rules, `mcp__plugin_relay_channel-relay__reply` and
`mcp__plugin_relay_channel-relay__restart_broker`, the names a plugin-route session's tool calls
carry on the wire. Six repository places hold those names in agreement: the fragment,
`install/Install-Functions.ps1`'s `$script:AllowedChannelPermissionRules`,
`relay/reply-permission.test.ts`, `install/Install-Functions.test.ts`,
`install/Install-Host.test.ts`, and `plugins/manifest.test.ts`. The development route's rules,
`mcp__channel-relay__reply` and `mcp__channel-relay__restart_broker`, are deliberately absent from
all of them: every fleet host runs the plugin route, and a rule with no route that needs it is a
standing squattable pre-approval. A host dropped back onto the development flag therefore parks
its first reply or restart on a permission prompt; for a longer stay, add those rules by hand to
that host's `~/.claude/settings.json` and remove them when the host returns. `Install-Host.ps1` adds rules and never removes one already there, so a host
provisioned while the fragment still shipped the development rule keeps it until the same hand
edit removes it.

**This is the one place a host can be installed into a half-working state.** A host launched with
plain `--channels` before its plugin is installed and allowlisted has its channel refused, and then
the session starts, the hooks announce it, the thread opens and the card ticks, and messages typed
into the thread reach nothing. That is the same shape as the `channelsEnabled` failure
`operations.md` describes. So verify a host on its first wrapped launch:

1. Install the marketplace and the plugin on that host, and write the managed-settings file above.
2. Make sure that host's `CHANNEL_LAUNCH_FLAG` is unset or `--channels`, and launch through the
   wrapper, from a freshly dot-sourced shell. The wrapper is the only route worth testing: a
   session started without it carries no process token, so it gets no thread and there is nothing
   to answer.
3. Check three things: no full-screen warning dialog at launch; a message typed in the session's
   thread reaching the session; and a reply from the session landing back in the thread. The
   in-terminal launch output looks no different on a healthy plugin-route launch, so the thread
   round-trip is the check, not the banner.
4. Confirm the permission rule matched. A session running with permissions bypassed raises no
   prompt, so the direct check is the wire: after the reply lands, `curl.exe -s
   http://127.0.0.1:8787/sessions` shows that session's `lastTool` as
   `mcp__plugin_relay_channel-relay__reply`. A session that instead parks its reply on a permission
   prompt is showing you the rule name Claude Code built; if it is not the shipped rule, that
   observed name replaces the plugin-scoped one in the six places above.
5. If any check fails, set that host's `CHANNEL_LAUNCH_FLAG` to
   `--dangerously-load-development-channels` before working on the host again, and expect the first
   reply or restart there to raise a permission prompt: the development route's rules are not
   installed.
