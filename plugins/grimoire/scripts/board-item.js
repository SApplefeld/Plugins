#!/usr/bin/env node
// board-item: every act a session makes on its machine's DevOps board, on a
// plan's item and on the items of the features a plan ships switched off. No
// skill tells a session to call `az boards` itself.
//
//   node board-item.js resolve
//   node board-item.js create <plan> [--repo <name>] [--link <address>] [--area <WORD>] [--title "<words>"] [--print]
//   node board-item.js sync <plan> [--repo <name>] [--area <WORD>] [--title "<words>"]
//   node board-item.js link <plan> --text <address> [--area <WORD>] [--title "<words>"]
//   node board-item.js comment <plan> --file <path> [--section <n>]
//   node board-item.js comment <plan>|--item "<board> <id>" --text <text>
//   node board-item.js move <plan> --to <word> [--notes <path>|--text <reason>]
//   node board-item.js move --item "<board> <id>" --to <word> [--text <reason>]
//   node board-item.js check <plan>|--item "<board> <id>" --expect <word>
//   node board-item.js attach <plan> --file <path> --label <label>
//   node board-item.js attach <plan> --file <path> --check-only [--label <label>]
//   node board-item.js hold <plan> [--repo <name>]
//   node board-item.js held
//   node board-item.js unhold --item "<board> <id>" --to on|removed --text <reason>
//
// A word is started, ready, landed, abandoned or reopened. An area word is 2
// to 12 letters A to Z, uppercase, and any other value is a usage fault. A
// `--title` is 3 to 8 words on one line, with no colon and no closing period,
// given beside `--area`; any other value, or a `--title` with no `--area`, is
// a usage fault.
//
// It prints one line to stdout, its `board:` line, and exits with its code.
// `hold` prints one line for each feature it reached above that line, and
// `held` one for each item it lists:
//
//   0  board: ok <verb>, board: <name> from resolve, or board: none where the
//      machine has no board or the plan's line reads none
//   1  board: behind <id> <state>, or board: behind none for a plan with no
//      line, from check alone
//   2  board: foreign <the plan's board>, where the machine has a board and
//      the plan's item, or its owed line, is on another one; nothing is called
//   3  board: owed <verb>, where the board update could not be made: a
//      machine record was not answered, so nothing was called, the board
//      was not reached, a text was refused, check met an owed line
//      naming this machine's board, hold met a plan that names no item yet
//      or did not make or find an item for each feature, the lane board
//      answered but holds no single row for the record's lane or no lane
//      field, or the board answered but its item type has no state for the
//      item or the word, which the board's owner can add
//   4  board: usage, for a usage fault, a plan path that is a symbolic link,
//      a Shipped Off section not of its form given to hold, and an item
//      without the tag given to unhold among them
//
// A move's word follows the verb in its ok and owed lines, as an unhold's
// does. Under `create
// --print` the one line is the header line where the run would write one or
// leaves an owed line standing on a machine with no board, with the same exit
// code, save where the create made the item and the build that follows it
// failed: the header line then comes at exit 0 and the reason names the
// failed build. Where it would write none, the one line is the status line:
// `board: ok create` for a plan already naming an item, `board: none` for a
// plan whose line reads none, `board: foreign <board>` for an owed line naming
// another board, `board: owed create` where a machine record was not answered,
// and `board: usage` for a usage fault. One line of reason goes to stderr.
//
// The board is the machine's, never the account's. Two operator-tier records
// name it, read with `memq get <name> --operator --no-stamp`, the hostname
// lowercased: the switch `<hostname>-board-updates-granted`, which carries
// nothing, and the value record `machine-devops-board-<hostname>`, whose
// front matter names the machine and whose body holds four lines, `board:`,
// `organization:`, `project:` and `type:`. The body may also hold `assignee:`,
// the identity a new item is assigned to, and `team:`, `lane-board:` and
// `lane:` together, the team, its board and the row of that board a new item
// is placed in. Only a live record counts, and readRecord holds the closed
// list of reads that prove there is none. Either record proved absent or not
// live, a value record of another machine, any of the four lines absent,
// empty or malformed, any line repeated, an optional line present and empty
// or malformed, or one or two of the three lane lines alone leaves the
// machine with no board, and the reason names the line. So does a hostname
// that makes no record name memq takes, and then no record is read.
//
// Any other failed read, such as a memory database that did not answer, is
// unanswered and says nothing of the machine's board. Every verb that reads
// the records then prints `board: owed <verb>` at exit 3, `create --print`
// among them, calls nothing and writes nothing, and the reason names the
// record. An unanswered switch settles the run before the value is read.
//
// Where the record names a lane, create, and hold before each item it makes,
// read the lane board for the name of the field it keeps a card's row in, and
// a read that fails or finds not exactly one row named the lane is the owed
// line, with no create call.
//
// A create that makes an item then places it, after writing the header line
// where the run writes one: the type's states are read, and where the type
// lists two or more states of the Proposed category, one update sets the
// second of them in the endpoint's order, the placed state, and the lane
// where the record names one, with no comment. A board can drop the lane of
// an item in its type's first state, which the placed state leaves. Where the
// update's answer shows the state held and the lane not, one more update
// sends the lane alone, and none follows it. A type with fewer than two
// Proposed states takes no update, nor does a placed state equal to the state
// the create's answer names. Only a run whose create call made the item
// places it, so an item a plan already names is never placed. A failed states
// read, a type with fewer than two Proposed states, a placed state equal to
// the created one, and a placement whose state or lane did not hold each
// change no printed line, exit code or header line: the run's one reason line
// names which it was.
//
// The plan's header holds `Board Item: <board> <id>`, `Board Item: none` or
// `Board Item: owed <board>`, above its first `## ` heading, the owed line
// naming the board of the machine whose create failed. `create` writes it
// after the `Created:` line, or after the last header line where there is
// none, in the file's own line endings. `link`, `comment` and `move` on a
// plan with no line or with an owed line do create's steps first; `move --to
// abandoned` on a plan with no line writes `none` and calls nothing. An owed
// line naming another board is foreign, a machine with no board leaves an
// owed line as it stands, and a bare `owed` is not of the header's form.
//
// A create can make an item the plan never records: where the board takes
// the create but the call times out or answers badly, or writing the plan
// file fails, the plan names no item, and a later run creates a second one.
//
// The build writes an item's content from the plan and its brief,
// `docs/briefs/<plan file name>` for a plan in `docs/plans`, or
// `docs/archive/briefs/<plan file name>` for a plan archived in
// `docs/archive` or `docs/archive/plans`. `create` makes the item,
// writes the header line, then builds; `create --print` makes the item,
// builds, and prints the header line at exit 0 whatever the build answers,
// naming a failed build in the stderr reason. `sync` builds, doing create's
// steps first as `link` does. `link`, `comment` and `move` build an item
// their create steps made, then do their own work whatever the build
// answered, a `link` building with its address as a `--link` one. A section
// comment and a move with its final note build once, in their own work. A
// build that fails after a create leaves the header line written. Where the
// verb's own work went through, the run prints `board: owed sync` at exit 3,
// the reason naming the created item, the failed build and the work's answer.
// Where the work failed too, the run prints the verb's own line and exit
// code, its reason naming the failed build as well, so the owed verb is the
// one run again. The build sends a description in HTML with headed parts, the
// acceptance criteria and the effort where the item's type holds those
// fields, the repository's tag where the item lacks it, a `--link` address as
// the item's pull request link, and, with `--area` on a plan with a heading,
// the title `<WORD>: <the plan's heading>`, or `<WORD>: <the --title words>`
// where `--title` is given too. With no `--area` the build leaves the title
// as it finds it, and `create` titles the item with the plan's heading alone.
// The repository's tag is skipped where the name is not 1 to 100 characters
// of letters, digits, `.`, `_` and `-` opening with a letter or digit
// (REPO_TAG). Every text taken from a file is escaped for HTML, and the only
// tags are the build's own.
//
// Every build uploads the plan document as its own bytes and attaches it as
// an `AttachedFile` relation commented `Plan document`, removing each earlier
// relation of that type and comment in the same patch document, so the item
// holds one copy of the plan, the newest. A patch that removes a relation
// first tests the revision the item read answered, so an item changed since
// that read refuses the patch and the build fails. Only a regular `.md` file
// directly in `docs/plans`, `docs/archive` or `docs/archive/plans`, on the
// path as given and with every link resolved, is uploaded, so the build of
// any other plan path fails. A failed upload
// fails the build and sends no patch. `link` adds its address as a
// `Hyperlink` relation commented `Pull request` where the item holds no
// Hyperlink relation to it, in a patch document of its own, then adds the
// address as a comment as before; where the relation patch fails no comment
// is sent, so a second run adds each once. An address given to `link` or to
// create's `--link` opens `https://`, names a host and no user or password,
// and holds no space, quote or control character, a format character such as
// a bidirectional control among them, or the run is a usage fault. A `--text`
// that holds nothing once made board text is a usage fault for `link`,
// `comment` and a reopened `move`, before any call.
//
// The build sends its own HTTPS requests, since no az command carries a long
// text unchanged. Its token comes from one az call each run, `az account
// get-access-token` for the Azure DevOps resource, the one az call that names
// no organization. The token is held in memory for the run, printed nowhere,
// written to no file and placed on no command line. A request goes only to an
// address under the value record's organization address, and any other is
// refused before a byte is sent. A failed token call, a refused address, a
// status outside 200 to 299, a request past 60 seconds, or a patch document
// over 512,000 bytes is the owed line.
//
// A move takes an item to the first state of the word's category that its
// type lists: InProgress at started, Completed at ready and at landed,
// Removed at abandoned. The categories run Proposed, InProgress, Resolved,
// then Completed and Removed together as the end. A type with no Removed
// state takes Completed at abandoned. An item at the target's category or a
// later one is left alone, so a landed move on an item ready closed calls
// nothing. `check` reads the same target and says whether the item is at it
// or past it.
//
// A note is a file the session writes for the team: plain text of at most
// 8,000 characters, read only where it is a regular file whose own name is
// no symbolic link and whose path, every link resolved, sits inside the
// `.kit/scratch` folder of the checkout holding the plan, the folder above
// the `docs` of a plan in `docs/plans`, `docs/archive` or
// `docs/archive/plans`, where that folder, every link
// resolved, sits inside the checkout. A note goes only with a plan
// path, so `--file` and `--notes` by `--item` are each a usage fault. The
// script writes no part of a note. It is escaped for HTML, its
// line breaks kept and each run of lines opening `- ` set as a list, and sent
// as the item's comment in a patch document. In a section note and a final
// note, each label is set in bold as its own paragraph with its closing colon
// dropped, its text following as paragraphs and lists, and a run of lines
// opening with a number, a period and a space is also a list, each line's
// number kept. `comment --file` sends one.
// With `--section <n>`, given with `--file` on a plan path alone, the note
// holds the labels `Delivered:`, `Changed from the plan:` and `Concerns:`,
// each opening a line and followed by text on that line or the lines below it
// up to the next label, and `<n>` names a section of the plan's Sections of
// Work. The comment opens with `Step <n> of <m>: <the section's title>` in
// bold, and the build then runs with section `<n>` counted done: `board: ok
// comment` where both pass, `board: owed comment` where the comment failed
// and nothing more ran, and `board: owed sync` where only the build failed.
//
// `move --to ready` and `--to landed` take `--notes <path>`, the final note,
// on a plan path alone. Its labels are `Delivered:`, `How to test:`,
// `Follow-up:`, `Steps:` and `Cost:`, and under `Steps:` one line opens with
// each section's number and a period, a `- ` before the number allowed. A
// note given is checked before any call. An item at or past the target is left
// alone, with a note or without one. Behind it, a move on a plan path with no
// note is a usage fault that sends no update, and on a plan with no item yet
// it is one before any call. With a note, the note as the comment and the
// state go in one patch document, then the build runs: `board: owed move
// <word>` where the patch failed and nothing more ran, `board: owed sync`
// where only the build failed. A note is never sent by `--item`.
//
// `attach` adds one file of a plan's documentation pack, or its QA test
// guide, to its item, as an `AttachedFile` relation commented with its label:
// `Technical document` or `User guide`, each a file named `.md`, or
// `Explainer video`, a file named `.mp4`, the pack's three, or `QA test
// guide`, a file named `qa-guide.md`. A pack label runs only on a plan path whose
// header reads `Feature Pack: yes`, and the guide's only on one whose header
// reads `QA Review: yes`, each as plugins/grimoire/scripts/plan-contract.js
// passes it: one such line, the value exactly `yes`, and no second line of
// that key in any case. Neither mark stands in for the other. The file
// is a regular file of 1 to 10,485,760 bytes whose path, every link resolved,
// sits where the plan writes it: under `docs/features/<plan stem>/` of the
// plan's checkout for a document label, the plan stem being the plan file's
// name without `.md`, and under the checkout's `.kit/scratch` for the video
// label and the guide's. A plan whose stem is empty, `.` or `..` takes no document. The
// checkout is read as the folder above the plan's `docs` folder, every link
// resolved, and no git call confirms it is a checkout; the folder below it is
// taken with its links unresolved, so a file reached through a link in the
// folder's path is refused. Each of these is checked before any call, and
// any other label, name, size or place is a usage fault, so no other file of
// the checkout, such as `.git/config`, reaches an address the whole DevOps
// organization can fetch. The verb uploads the file's bytes, then reads them
// back by the vendor's Attachments - Get call at the address the upload
// answered, held in memory, and compares their SHA-256 with the file's. A
// failed upload, a failed read-back or a mismatch is `board: owed attach` at
// exit 3 and adds no relation. Where they match, one patch document removes
// each `AttachedFile` relation commented that label, by its place, highest
// place first, after a test of the revision the item read answered, and adds
// the new one, so the item holds one file per label. For the guide the same
// document also sets the item's tags to those its read answered with `QA`
// added, where no tag, trimmed, equals `QA` in any case, and it removes no
// tag. The build then runs, and
// a failed build is `board: owed sync` at exit 3. The built description lists
// each relation commented one of the four labels under Documentation, after
// Where. `--check-only` uploads, reads back and compares, and prints `board:
// ok attach` or `board: owed attach`, adding no relation and running no
// build: it needs no mark and no label, takes any file name, keeps the size
// rule, takes a file only under the checkout's `.kit/scratch`, whatever its
// label, and on a plan with no Board Item line or an owed one is a usage
// fault, so it creates no item.
//
// `reopened` is the one word that takes an item back, and no other word may:
// it moves an item in the Completed category to the first InProgress state
// with the comment `Plan reopened: <reason>`, the reason given with `--text`,
// which no other move takes, and on an item in any other category,
// Removed among them, it calls nothing and prints `board: ok move reopened`.
// On a plan whose `Status:` line reads Abandoned it is a usage fault, since a
// type with no Removed state keeps an abandoned item in Completed. `check
// --expect reopened` passes where the item is in the InProgress category.
//
// A plan names each feature it ships switched off on one line of its
// `## Shipped Off` section, in the form plugins/grimoire/scripts/plan-contract.js
// owns, and each such feature has an item of its own, tagged `Switched off`,
// which stays open after the plan's item closes. `hold` makes those items. A
// section not of the form, or two features whose names give one title, is a
// usage fault before any record is read, and a plan with no feature line is
// `board: ok hold` with none read. The plan's Board Item line then settles the
// run as it does for `check`, and a plan that names no item yet is owed. For
// each feature line in order, one list read finds an item of the record's
// project and type, in any state, that carries the tag, has the feature's name
// as its title and holds the plan's file name on its description's `Plan:`
// line. Where there is one none is made, so a second run makes no second item.
// On Windows az writes its answer in the machine's code page, and one character
// that page cannot hold makes it drop every character outside ASCII from the
// whole answer, so text read back holds only its ASCII characters reliably. The
// title and the `Plan:` line are therefore each compared by those alone, a name
// with no ASCII letter or digit is a usage fault, and `held` can print a title
// with characters lost. A double-byte code page, whose characters can hold an
// ASCII byte, is not read reliably even so.
// Where there is none, the item is created with the tag, the assignee and the
// lane, then placed as a plan's item is. A failed list read makes no item. A
// feature's line is `<board> <id> | made | <feature>`, `<board> <id> | found
// <state> | <feature>` or `none | failed | <feature>`, and a failed one does
// not stop the next. `hold` writes nothing into the plan.
//
// `held` lists the record's project's and type's tagged items in a state of
// the Proposed or InProgress category, oldest created first, each as `<board>
// <id> | <days open> days | by <date> | <title>`, with ` late` after a date
// before today. The date is read from the description's `By:` line, and an
// item whose description holds none prints `by unknown`. A failed read prints
// no item line. The list read is `az boards query`, which cuts its answer at
// QUERY_CAP items and does not say so, so an answer that long is a failed read.
//
// `unhold` closes one tagged item, by `--item` alone: it moves the item to
// the state a landed move chooses, with the comment `Switched on: <reason>`
// or `Removed: <reason>`. An item at or past that state is left alone, and an
// item without the tag is a usage fault that changes nothing. The tag is the
// one test, so a plan's item a person tagged by hand is closed too. No verb
// reopens an item `unhold` closed.
//
// Every az call but the token call passes `--organization` from the value
// record, `--detect false` and `--output json`, and `--project` where the
// command takes one, so
// no CLI default and no account's reach picks the board. A missing az, a
// failed sign-in, a non-zero exit, or output that is not the JSON expected is
// the owed line. The script never deletes an item and never sets an item's
// area, iteration or priority. It sets an assignee on the create call alone,
// from the machine's record. It sets the tag `Switched off` on hold's create
// call. It sets a lane, from the same record, on the create call, on the
// placing update that follows it in the same run and on that update's one
// lane-only resend, and the placed state on that placing update alone. It
// prints no token and no environment value, and writes the organization's
// address to no file.

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { neutralize } = require('./kit-endpoint-lib.js');
const { gitOutput } = require('../hooks/kit-git-lib.js');
const { TREE_END_BOUND_MS } = require('./run-with-limit.js');
const { SECTIONS_HEADING, CHAPTERS_HEADING, SECTION_HEADING, BLOCK_HEADING, HEADER_END, FEATURE_PACK_KEY, FEATURE_PACK_ANY_CASE, QA_REVIEW_KEY, QA_REVIEW_ANY_CASE, SHIPPED_OFF_FORM, shippedOff } = require('./plan-contract.js');

// The labels a section note and the final note hold, which the usage text
// states and runNote checks.
const SECTION_LABELS = ['Delivered:', 'Changed from the plan:', 'Concerns:'];
const FINAL_LABELS = ['Delivered:', 'How to test:', 'Follow-up:', 'Steps:', 'Cost:'];

const USAGE = 'usage: board-item.js resolve | create <plan> [--repo <name>] [--link <address>] [--area <WORD>] [--title "<words>"] [--print]'
    + ' | sync <plan> [--repo <name>] [--area <WORD>] [--title "<words>"] | link <plan> --text <address> [--area <WORD>] [--title "<words>"]'
    + ' | comment <plan> --file <path> [--section <n>] | comment <plan>|--item "<board> <id>" --text <text>'
    + ' | move <plan> --to <word> [--notes <path>|--text <reason>] | move --item "<board> <id>" --to <word> [--text <reason>]'
    + ' | check <plan>|--item "<board> <id>" --expect <word>'
    + ' | attach <plan> --file <path> --label <label> | attach <plan> --file <path> --check-only [--label <label>]'
    + ' | hold <plan> [--repo <name>] | held | unhold --item "<board> <id>" --to on|removed --text <reason>'
    + '; a word is started, ready, landed, abandoned or reopened'
    + '; a feature line of the plan\'s ## Shipped Off section, for hold, reads ' + SHIPPED_OFF_FORM
    + '; an attach label is Technical document or User guide, for a .md file, QA test guide, for a file named qa-guide.md, or Explainer video, for a .mp4 file'
    + '; a section note, for comment --section, holds the labels ' + SECTION_LABELS.join(', ') + ', each opening a line and followed by text'
    + '; a final note, for move --notes, holds the labels ' + FINAL_LABELS.join(', ') + ', each opening a line and followed by text,'
    + ' and under Steps: one line for each section, opening with the section\'s number and a period';

const VERBS = ['resolve', 'create', 'sync', 'link', 'move', 'comment', 'check', 'attach', 'hold', 'held', 'unhold'];
const WORDS = ['started', 'ready', 'landed', 'abandoned', 'reopened'];
const CATEGORIES = ['Proposed', 'InProgress', 'Resolved', 'Completed', 'Removed'];
// Completed and Removed share the end. A move goes only forward in this
// order, save a reopened one, which actOn takes back on its own rule.
const ORDER = { Proposed: 0, InProgress: 1, Resolved: 2, Completed: 3, Removed: 3 };
const WORD_CATEGORY = { started: 'InProgress', ready: 'Completed', landed: 'Completed', abandoned: 'Removed', reopened: 'InProgress' };
// The category a word takes where its type holds no state of its own one.
const FALLBACK = { abandoned: 'Completed' };
// The category a reopened move takes an item from.
const REOPENED_FROM = 'Completed';
// The words whose move takes the final note.
const END_WORDS = ['ready', 'landed'];
// The tag an item of a switched-off feature carries, the categories whose
// items `held` lists, and the words `unhold` takes, each with the opening of
// its comment.
const OFF_TAG = 'Switched off';
const OPEN_CATEGORIES = ['Proposed', 'InProgress'];
const UNHOLD_COMMENT = { on: 'Switched on: ', removed: 'Removed: ' };
// The items `az boards query` answers at most. It cuts a longer answer and says
// so in its log alone, so an answer that long may be a part.
const QUERY_CAP = 1000;
const DAY_MS = 86400000;

// The `az devops invoke` names of the work item type states endpoint,
// GET {organization}/{project}/_apis/wit/workitemtypes/{type}/states.
const STATES_AREA = 'wit';
const STATES_RESOURCE = 'workItemTypeStates';
// The `az devops invoke` names of the board read, GET
// {organization}/{project}/{team}/_apis/work/boards/{id}, whose answer holds
// the board's rows and the name of the field that holds a card's row.
const BOARD_AREA = 'work';
const BOARD_RESOURCE = 'boards';
const API_VERSION = '7.1';

const TITLE_CAP = 120;
const COMMENT_CAP = 1000;
// A note file's cap in characters.
const NOTE_CAP = 8000;
const STATE_SHOWN_CAP = 64;
const CALL_TIMEOUT_MS = 60000;
// How much longer than an az call's own limit the wait on its runner is: the
// longest the runner takes to end the call's processes, and 5 seconds for the
// runner to start and exit. A shorter wait could end the runner before it ends
// the call, and the call would run on.
const RUNNER_GRACE_MS = TREE_END_BOUND_MS + 5000;
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

// The Azure DevOps resource a token is asked for, and the media type of a
// work item update's body.
const DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798';
const PATCH_TYPE = 'application/json-patch+json';
const PATCH_CAP = 512000;
// The media type of an attachment's upload, and the comment that marks the
// item's attached plan.
const UPLOAD_TYPE = 'application/octet-stream';
const PLAN_DOCUMENT = 'Plan document';
// The value of plan-contract.js's Feature Pack key that `attach` needs for
// the documentation pack.
const FEATURE_PACK_YES = FEATURE_PACK_KEY + ' yes';
// The value of plan-contract.js's QA Review key that the QA test guide needs.
const QA_REVIEW_YES = QA_REVIEW_KEY + ' yes';
// The labels `attach` takes, each with the file name ending its file needs:
// the pack's three, which need the Feature Pack mark, and the QA test guide,
// which needs the QA Review mark, sits under `.kit/scratch` as the video
// does, and is named `qa-guide.md`, the one name the finishing pass writes.
// Then the tag the guide's attach adds to the item, and the largest file
// `attach` uploads, which its read-back holds in memory.
const PACK_LABELS = { 'Technical document': '.md', 'User guide': '.md', 'Explainer video': '.mp4' };
const QA_GUIDE_LABEL = 'QA test guide';
const QA_GUIDE_FILE = 'qa-guide.md';
const ATTACH_LABELS = { ...PACK_LABELS, [QA_GUIDE_LABEL]: '.md' };
const QA_TAG = 'QA';
const PACK_FILE_CAP = 10485760;
// A token goes in a request header, so it is printable ASCII with no space.
const TOKEN = /^[\x21-\x7e]+$/;
const AREA = /^[A-Z]{2,12}$/;
// A repository name the build may add as a tag; `;` would split it in two.
const REPO_TAG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const ACCEPTANCE_FIELD = 'Microsoft.VSTS.Common.AcceptanceCriteria';
// The effort fields, the first one the type holds taking the figure.
const EFFORT_FIELDS = ['Microsoft.VSTS.Scheduling.StoryPoints', 'Microsoft.VSTS.Scheduling.Effort'];
// The brief's seven parts, each opening a line as `**<label>.**`.
const BRIEF_PARTS = ['Why It Opened', 'The Pain', 'Approach', 'Solution', 'Good Enough', 'It Assumes', 'Serves'];
// The branches that are a trunk, with the remote's own default branch.
const TRUNKS = ['develop', 'main', 'master'];

const BOARD_NAME = /^[A-Za-z0-9]{1,16}$/;
const ITEM_VALUE = /^([A-Za-z0-9]{1,16}) ([1-9][0-9]{0,9})$/;
const OWED_VALUE = /^owed ([A-Za-z0-9]{1,16})$/;
// A project or work item type name.
const AZURE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/;
// An organization's name on dev.azure.com, or its label on visualstudio.com.
const ORG_NAME = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
// The characters memq takes in a record name.
const RECORD_NAME = /^[A-Za-z0-9_.-]+$/;
// memq's limit on a record name's length, its NAME_CAP. memq refuses a longer
// name as a usage fault, so no record can hold one.
const MEMQ_NAME_CAP = 80;
const HEADER_LINE = /^[A-Z][A-Za-z ]*: /;
const RECORD_LINES = ['board', 'organization', 'project', 'type'];
// The value record's optional lines. The three lane lines name a team, its
// board and the row of that board a new item is placed in, and stand
// together: all present or all absent.
const LANE_LINES = ['team', 'lane-board', 'lane'];
const OPTIONAL_LINES = ['assignee'].concat(LANE_LINES);
const RECORD_LINE = /^(board|organization|project|type|assignee|team|lane-board|lane):(.*)$/;
// A board row's name: 1 to 64 characters, opening with a letter or digit.
// It admits an apostrophe, so it goes to az only as the value of a TEXT_FLAGS
// flag, never as a plain word.
const LANE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._'-]{0,63}$/;
// The identity a new item is assigned to: 1 to 128 characters, opening with a
// letter or digit, and admitting `@` so an email address can be named.
const ASSIGNEE = /^[A-Za-z0-9][A-Za-z0-9 ._'@-]{0,127}$/;
// The reference name of the field a board keeps a card's row in, in the shape
// Azure DevOps gives a board's lane field. The create sets the field a
// board's answer names, so this pin is what keeps it from setting any other
// field, such as an area, an iteration, a priority or an assignee.
const ROW_FIELD = /^WEF_[0-9A-Fa-f]+_Kanban\.Lane$/;
// A field name from a board's answer that a reason may print.
const SHOWN_FIELD = /^[A-Za-z0-9_.]{1,128}$/;

// The characters one word of an az command line may hold, the AZ_WORD rule of
// plugins/grimoire/scripts/landing-protection.js. None is an operator, an
// expansion or a quote to cmd.exe, inside double quotes or outside them.
const AZ_WORD = /^[A-Za-z0-9 ._\/:=-]+$/;
// The flags whose value is text, an assignee and a `<field>=<row>` pair among
// them, since each may hold an apostrophe that AZ_WORD refuses: the value
// always goes inside double quotes, where cmd.exe acts on no character this
// rule lets through. It refuses `"`,
// which would end the quotes, `%` and `!`, which cmd.exe expands inside them,
// and control characters. It refuses a leading `@`, which az reads as a file
// to load, and a leading `-`, which az reads as a flag, and a trailing `\`,
// which would escape the closing quote.
const TEXT_FLAGS = ['--title', '--description', '--discussion', '--state', '--assigned-to', '--fields', '--wiql'];
const AZ_TEXT = /^(?![@-])[^"%!\x00-\x1f\x7f]*[^"%!\\\x00-\x1f\x7f]$/;
const CMD_RUNNABLE_PATH = /^[^%"&^@<>|\x00-\x1f]+$/;

const WINDOWS = process.platform === 'win32';
const MEMQ_SCRIPT = path.join(__dirname, 'memq.js');
const LIMIT_SCRIPT = path.join(__dirname, 'run-with-limit.js');

const result = (code, line, reason, extra) => ({ code, line, reason, ...extra });
const usage = (reason) => result(4, 'board: usage', reason + '; ' + USAGE);
// `fault`, where given, names the record, and its line where one is at fault,
// that left the machine with no board or was not answered.
const noneLine = (reason, fault) => result(0, 'board: none', reason, fault ? { fault } : {});
const verbWords = (a) => (a.verb === 'move' || a.verb === 'unhold' ? a.verb + ' ' + a.to : a.verb);
const owed = (a, reason, fault) => result(3, 'board: owed ' + verbWords(a), reason, fault ? { fault } : {});
// The owed line where a machine record was not answered, `fault` naming which.
// Every verb answers it before any call and any write.
const unansweredLine = (a, machine) => owed(a, 'a record was not answered, so nothing was called', machine.fault);

// Text bound for the board, made to pass AZ_TEXT: control and invisible
// characters stripped, `"` made `'`, `%` made ` percent` and `!` made `.`,
// whitespace collapsed, cut to `cap` characters, then a leading `@` or `-`
// and a trailing `\` trimmed with the spaces around them.
function boardText(text, cap) {
    if (typeof text !== 'string') return '';
    const plain = neutralize(text.replace(/"/g, '\'').replace(/%/g, ' percent').replace(/!/g, '.'));
    return Array.from(plain).slice(0, cap).join('').replace(/^[@\s-]+/, '').replace(/[\\\s]+$/, '');
}

// ---------------------------------------------------------------- arguments --

function parseArgs(argv) {
    const verb = argv[0];
    if (!VERBS.includes(verb)) return { fault: 'the first word is not one of ' + VERBS.join(', ') };
    const valued = ['--item', '--repo', '--link', '--text', '--to', '--expect', '--area', '--title', '--file', '--section', '--notes', '--label'];
    const a = { verb };
    for (let i = 1; i < argv.length; i++) {
        const w = argv[i];
        if (w === '--print' || w === '--check-only') {
            const key = w.slice(2);
            if (a[key]) return { fault: w + ' is given twice' };
            a[key] = true;
        } else if (valued.includes(w)) {
            const key = w.slice(2);
            if (argv[i + 1] === undefined) return { fault: w + ' has no value' };
            if (a[key] !== undefined) return { fault: w + ' is given twice' };
            a[key] = argv[++i];
        } else if (w.startsWith('--')) {
            return { fault: 'unknown flag ' + boardText(w, 40) };
        } else {
            if (a.path !== undefined) return { fault: 'a second plan path' };
            a.path = w;
        }
    }
    const allowed = {
        resolve: [],
        create: ['path', 'repo', 'link', 'area', 'title', 'print'],
        sync: ['path', 'repo', 'area', 'title'],
        link: ['path', 'text', 'area', 'title'],
        comment: ['path', 'item', 'text', 'file', 'section'],
        move: ['path', 'item', 'to', 'notes', 'text'],
        check: ['path', 'item', 'expect'],
        attach: ['path', 'file', 'label', 'check-only'],
        hold: ['path', 'repo'],
        held: [],
        unhold: ['item', 'to', 'text']
    }[verb];
    for (const key of ['path', 'item', 'repo', 'link', 'area', 'title', 'print', 'text', 'to', 'expect', 'file', 'section', 'notes', 'label', 'check-only']) {
        if (a[key] !== undefined && !allowed.includes(key)) return { fault: verb + ' takes no ' + (key === 'path' ? 'plan path' : '--' + key) };
    }
    if (verb === 'resolve' || verb === 'held') return a;
    if (a.area !== undefined && !AREA.test(a.area)) return { fault: '--area is not 2 to 12 letters A to Z, uppercase' };
    if (a.title !== undefined && !titleWords(a.title, a.area)) return { fault: '--title is not 3 to 8 words on one line with no colon and no closing period' };
    if (a.title !== undefined && a.area === undefined) return { fault: '--title is given with no --area' };
    if (verb === 'create' || verb === 'sync' || verb === 'link' || verb === 'attach' || verb === 'hold') {
        if (a.path === undefined) return { fault: verb + ' takes a plan path' };
    } else if (verb === 'unhold') {
        if (a.item === undefined) return { fault: 'unhold takes --item' };
        if (!Object.keys(UNHOLD_COMMENT).includes(a.to)) return { fault: 'unhold takes --to with one of ' + Object.keys(UNHOLD_COMMENT).join(', ') };
        if (a.text === undefined) return { fault: 'unhold takes --text with its reason' };
    } else if ((a.path === undefined) === (a.item === undefined)) {
        return { fault: verb + ' takes a plan path or --item, one of them' };
    }
    if (verb === 'link' && a.text === undefined) return { fault: 'link takes --text' };
    if (verb === 'comment' && (a.text === undefined) === (a.file === undefined)) return { fault: 'comment takes --text or --file, one of them' };
    if (a.file !== undefined && a.item !== undefined) return { fault: '--file is given with --item, which has no plan to read' };
    if (verb === 'attach') {
        if (a.file === undefined) return { fault: 'attach takes --file' };
        if (a.label === undefined && !a['check-only']) return { fault: 'attach takes --label, or --check-only' };
        if (a.label !== undefined && !Object.prototype.hasOwnProperty.call(ATTACH_LABELS, a.label)) {
            return { fault: '--label is not one of ' + Object.keys(ATTACH_LABELS).join(', ') };
        }
        if (!a['check-only'] && !a.file.toLowerCase().endsWith(ATTACH_LABELS[a.label])) {
            return { fault: 'a ' + a.label + ' file is named ' + ATTACH_LABELS[a.label] };
        }
    }
    if (a.section !== undefined) {
        if (a.file === undefined) return { fault: '--section is given with no --file' };
        if (!/^[1-9][0-9]{0,3}$/.test(a.section)) return { fault: '--section is not a section number' };
    }
    if (verb === 'move' && !WORDS.includes(a.to)) return { fault: 'move takes --to with one of ' + WORDS.join(', ') };
    if (verb === 'move') {
        if (a.to === 'reopened' && a.text === undefined) return { fault: 'a reopened move takes --text with its reason' };
        if (a.to !== 'reopened' && a.text !== undefined) return { fault: 'move takes --text only with --to reopened' };
        if (a.notes !== undefined && !END_WORDS.includes(a.to)) return { fault: 'move takes --notes only with --to ' + END_WORDS.join(' or ') };
        if (a.notes !== undefined && a.item !== undefined) return { fault: '--notes is given with --item, which has no plan to read' };
    }
    if (a.text !== undefined && boardText(a.text, COMMENT_CAP) === '') return { fault: '--text holds no text' };
    const address = verb === 'link' ? a.text : a.link;
    const addressWhy = address === undefined ? null : addressFault(address);
    if (addressWhy !== null) return { fault: (verb === 'link' ? 'the --text address ' : 'the --link address ') + addressWhy };
    if (verb === 'check' && !WORDS.includes(a.expect)) return { fault: 'check takes --expect with one of ' + WORDS.join(', ') };
    return a;
}

// The title text sent to the board for these words: `<area>: <words>` where
// an area word is given, else the words, made board text and cut to `cap`,
// TITLE_CAP unless given. The --title check and the item's title both read
// it, so the words checked are the words the board gets.
const sentTitle = (area, words, cap = TITLE_CAP) => boardText(area === undefined ? words : area + ': ' + words, cap);

// Whether a --title value is an item title's words: on one line as given,
// and, read after the `<area>: ` prefix in the title sent to the board, left
// whole by the cut to TITLE_CAP, 3 to 8 words, holding no colon and not
// closing with a full stop. The colon rule names `:` and its look-alikes
// U+FF1A, U+FE55, U+FE13, U+2236 and U+A789; the full stop rule names `.`,
// U+FF0E, U+FE52, U+FF61, U+3002 and U+2024. Those are named members, not
// every colon-like or stop-like character Unicode holds.
function titleWords(title, area) {
    if (/[\r\n\v\f\u0085\u2028\u2029]/.test(title)) return false;
    const sent = sentTitle(area, title);
    if (sent !== sentTitle(area, title, Infinity)) return false;
    const prefix = area === undefined ? '' : area + ': ';
    const text = sent.startsWith(prefix) ? sent.slice(prefix.length) : '';
    if (/[:\uff1a\ufe55\ufe13\u2236\ua789]/.test(text) || /[.\uff0e\ufe52\uff61\u3002\u2024]$/.test(text)) return false;
    const count = text.split(' ').filter((w) => w !== '').length;
    return count >= 3 && count <= 8;
}

// Why an address may not be an item's pull request link, or null where it may:
// it opens `https://`, holds no space, no quote and no control character, a
// C1 control such as U+0085 and a format character such as the bidirectional
// control U+202E among them, names a host, and names no user or password,
// since the address is written into a relation, a link and a comment the team
// reads. An address the URL parser refuses, such as one with a port past
// 65535, is refused as such.
function addressFault(address) {
    if (!address.startsWith('https://')) return 'does not open with https://';
    if (/[\p{Cc}\p{Cf}]/u.test(address)) return 'holds a control character';
    if (/\s/.test(address)) return 'holds a space';
    if (/["']/.test(address)) return 'holds a quote';
    let url;
    try {
        url = new URL(address);
    } catch {
        return 'is not an address the URL parser takes';
    }
    if (/^https:\/\/(?:[/?#]|$)/.test(address) || url.hostname === '') return 'names no host';
    if (url.username !== '' || url.password !== '') return 'names a user or a password';
    return null;
}

// ------------------------------------------------------------------ records --

// The openings of the stderr lines by which memq says why a record is not
// served live. `archived` is a line's opening and the words after the record's
// name. `outage` opens every line memq writes where the database did not
// answer and a stored copy was looked for.
const MEMQ_SAYS = {
    nothingNamed: 'memq: nothing named \'',
    unconfigured: 'memq: no memory database is configured on this machine',
    archived: ['memq: \'', '\' is archived in '],
    outage: 'memq: the memory database at '
};

// One record's read: { text } for a live record, else { why }, with
// `unanswered` true where the read proves nothing. Only a live record counts,
// as the rail's resolution read in skills/role/references/grants.md states: one
// printed at exit 0 with nothing on stderr. The reads that prove there is no
// live record are the four below, and the list is closed. Every other read,
// such as a stored copy, an unreachable database or a reader that timed out,
// is unanswered, since it cannot say what the operator's record holds now.
// `deps.read(name)` answers like spawnSync: { status, stdout, stderr, error }.
function readRecord(deps, name) {
    const unanswered = { why: 'not answered', unanswered: true };
    let res;
    try {
        res = deps.read(name);
    } catch {
        return unanswered;
    }
    if (!res || res.error || typeof res.stdout !== 'string' || typeof res.stderr !== 'string') return unanswered;
    const lines = res.stderr.split(/\r?\n/);
    const says = (opening) => lines.some((l) => l.startsWith(opening));
    // No record of the name, or no memory database on this machine.
    if (res.status === 1 && (says(MEMQ_SAYS.nothingNamed) || says(MEMQ_SAYS.unconfigured))) return { why: 'absent' };
    if (res.status !== 0) return unanswered;
    // A process whose store is not the machine's own prints no record.
    if (res.stdout.trim() === '') return { why: 'absent' };
    if (res.stderr === '') return { text: res.stdout };
    // A record the database itself holds archived. A stored copy of one says
    // so too, beside the outage line.
    const [opening, after] = MEMQ_SAYS.archived;
    const archived = lines.some((l) => l.startsWith(opening) && l.slice(l.indexOf('\'', opening.length)).startsWith(after));
    return archived && !says(MEMQ_SAYS.outage) ? { why: 'not live' } : unanswered;
}

// The machine's board, { board: { name, organization, project, type,
// assignee, lane: { team, board, name } } }, the last two only where the
// record names them, or { board: null, fault: { record, line, why } } naming
// what left it with none. `unanswered` is true beside a fault whose record
// read proves nothing, and the machine may then have a board. The switch is
// read first, so a switch proved not live settles the run as no board. A
// hostname that makes no record name memq takes, by its characters or its
// length, has no record, so it settles the run as no board with no read.
function machineBoard(deps) {
    const host = String(deps.host || '').toLowerCase();
    const fault = (record, line, why) => ({ board: null, fault: { record, line, why } });
    const failed = (record, read) => ({ ...fault(record, null, read.why), unanswered: read.unanswered === true });
    const switchName = host + '-board-updates-granted';
    const valueName = 'machine-devops-board-' + host;
    if (!RECORD_NAME.test(host) || [switchName, valueName].some((n) => n.length > MEMQ_NAME_CAP)) return fault('switch', null, 'the hostname is not a record name');
    const live = readRecord(deps, switchName);
    if (live.why) return failed('switch', live);
    const value = readRecord(deps, valueName);
    if (value.why) return failed('value', value);
    const text = value.text;
    // memq prints one line of its own, then every line of the record indented
    // by two spaces: the front matter between `---` lines, the `# ` heading,
    // the body, and its own trailing lines.
    const lines = [];
    for (const raw of text.split(/\r?\n/).slice(1)) {
        if (raw === '' || raw === ' ' || raw === '  ') lines.push('');
        else if (raw.startsWith('  ')) lines.push(raw.slice(2));
    }
    const open = lines.findIndex((l) => l.trim() !== '');
    const close = open >= 0 && lines[open].trim() === '---' ? lines.indexOf('---', open + 1) : -1;
    if (close < 0) return fault('value', 'machine', 'absent');
    const machine = lines.slice(open + 1, close).filter((l) => /^machine:/.test(l));
    if (machine.length !== 1) return fault('value', 'machine', machine.length === 0 ? 'absent' : 'malformed');
    if (machine[0].slice('machine:'.length).trim().toLowerCase() !== host) return fault('value', 'machine', 'another machine');
    const body = {};
    for (const l of lines.slice(close + 1)) {
        const m = RECORD_LINE.exec(l);
        if (!m) continue;
        if (Object.prototype.hasOwnProperty.call(body, m[1])) return fault('value', m[1], 'malformed');
        body[m[1]] = m[2].trim();
    }
    for (const key of RECORD_LINES) {
        if (!Object.prototype.hasOwnProperty.call(body, key)) return fault('value', key, 'absent');
        if (body[key] === '') return fault('value', key, 'empty');
    }
    if (!BOARD_NAME.test(body.board)) return fault('value', 'board', 'malformed');
    const organization = organizationAddress(body.organization);
    if (organization === null) return fault('value', 'organization', 'malformed');
    if (!AZURE_NAME.test(body.project)) return fault('value', 'project', 'malformed');
    if (!AZURE_NAME.test(body.type)) return fault('value', 'type', 'malformed');
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
    for (const key of OPTIONAL_LINES) {
        if (has(key) && body[key] === '') return fault('value', key, 'empty');
    }
    const laneAbsent = LANE_LINES.find((key) => !has(key));
    if (laneAbsent !== undefined && LANE_LINES.some(has)) return fault('value', laneAbsent, 'absent');
    if (has('assignee') && !ASSIGNEE.test(body.assignee)) return fault('value', 'assignee', 'malformed');
    if (has('team') && !AZURE_NAME.test(body.team)) return fault('value', 'team', 'malformed');
    if (has('lane-board') && !AZURE_NAME.test(body['lane-board'])) return fault('value', 'lane-board', 'malformed');
    if (has('lane') && !LANE_NAME.test(body.lane)) return fault('value', 'lane', 'malformed');
    const board = { name: body.board, organization, project: body.project, type: body.type };
    if (has('assignee')) board.assignee = body.assignee;
    if (has('lane')) board.lane = { team: body.team, board: body['lane-board'], name: body.lane };
    return { board };
}

// The organization's address as az takes it, or null. It is https, with no
// user, port, query or fragment, on dev.azure.com with exactly one path
// segment, or on <label>.visualstudio.com with no path.
function organizationAddress(text) {
    let url;
    try {
        url = new URL(text);
    } catch {
        return null;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
    const host = url.hostname.toLowerCase();
    const segments = url.pathname.split('/').filter((s) => s !== '');
    if (host === 'dev.azure.com') {
        if (segments.length !== 1 || url.pathname.replace(/\/$/, '') !== '/' + segments[0] || !ORG_NAME.test(segments[0])) return null;
        return 'https://dev.azure.com/' + segments[0];
    }
    const label = /^([^.]+)\.visualstudio\.com$/.exec(host);
    if (label && ORG_NAME.test(label[1]) && url.pathname === '/') return 'https://' + host;
    return null;
}

// --------------------------------------------------------------------- plan --

// Whether the named path itself is a symbolic link. Only the path's last
// part is checked: a linked folder above it or a hard link is not seen.
function isLink(file) {
    try {
        return fs.lstatSync(file).isSymbolicLink();
    } catch {
        return false;
    }
}

// The plan's lines, its line ending, its title, whether its header's
// `Status:` line reads Abandoned, whether it is marked for the documentation
// pack and for QA review, and its Board Item line:
// { kind: 'absent' | 'none' | 'owed' | 'board' | 'malformed', at, board, id }.
function readPlan(file) {
    let text;
    try {
        text = fs.readFileSync(file, 'utf8');
    } catch {
        return null;
    }
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const lines = text.split(/\r?\n/);
    let end = lines.findIndex((l) => l.startsWith('## '));
    if (end < 0) end = lines.length;
    const titleAt = lines.slice(0, end).findIndex((l) => l.startsWith('# '));
    const at = lines.slice(0, end).findIndex((l) => l.startsWith('Board Item:'));
    const item = at < 0 ? { kind: 'absent' } : { ...itemValue(lines[at].slice('Board Item:'.length).replace(/^ /, '')), at };
    if (at >= 0 && !lines[at].startsWith('Board Item: ')) item.kind = 'malformed';
    // An abandoned plan's line may name its successor or reason after the
    // word, as `Status: Abandoned, superseded by <plan>`.
    const status = lines.slice(0, end).find((l) => /^status:/i.test(l));
    const abandoned = status !== undefined && /^abandoned\b/i.test(status.slice('Status:'.length).trim());
    return { file, eol, lines, end, titleAt, title: titleAt < 0 ? null : lines[titleAt].slice(2).trim(), abandoned,
        featurePack: marked(text, FEATURE_PACK_KEY, FEATURE_PACK_ANY_CASE), qaReview: marked(text, QA_REVIEW_KEY, QA_REVIEW_ANY_CASE), item };
}

// Whether the plan carries a yes-or-no mark as yes, the documentation pack's
// or the QA review's, read by plan-contract.js's rule for the line, so a
// header that checker passes as yes is marked and one it faults is not. The
// header is the lines above the first line opening `##`, a leading byte
// order mark dropped. It is marked where exactly one header line opens with
// `key`, that line reads the key, one space and `yes` with nothing after it,
// and no header line spells the key in another case.
function marked(text, key, anyCase) {
    const BOM = String.fromCharCode(0xfeff);
    const lines = (text.startsWith(BOM) ? text.slice(1) : text).split(/\r?\n/);
    let end = lines.findIndex((l) => HEADER_END.test(l));
    if (end < 0) end = lines.length;
    const header = lines.slice(0, end);
    const marks = header.filter((l) => l.startsWith(key));
    const otherCase = header.some((l) => !l.startsWith(key) && anyCase.test(l));
    return marks.length === 1 && marks[0] === key + ' yes' && !otherCase;
}

// An owed line names the board of the machine whose create failed.
function itemValue(value) {
    if (value === 'none') return { kind: 'none' };
    const owedOn = OWED_VALUE.exec(value);
    if (owedOn) return { kind: 'owed', board: owedOn[1] };
    const m = ITEM_VALUE.exec(value);
    return m ? { kind: 'board', board: m[1], id: m[2] } : { kind: 'malformed' };
}

// Write `Board Item: <value>` into the plan: over its own line where it has
// one, else after `Created:`, else after the last header line, else after the
// title.
function writeItem(plan, value) {
    const lines = plan.lines.slice();
    const line = 'Board Item: ' + value;
    if (plan.item.at !== undefined) {
        lines[plan.item.at] = line;
    } else {
        const from = plan.titleAt + 1;
        const header = lines.slice(from, plan.end);
        const created = header.findIndex((l) => l.startsWith('Created:'));
        let last = -1;
        for (let i = 0; i < header.length && (HEADER_LINE.test(header[i]) || (last < 0 && header[i].trim() === '')); i++) {
            if (HEADER_LINE.test(header[i])) last = i;
        }
        const after = created >= 0 ? created : last;
        lines.splice(after >= 0 ? from + after + 1 : from, 0, line);
    }
    fs.writeFileSync(plan.file, lines.join(plan.eol));
}

// ----------------------------------------------------------------------- az --

// One az call's parsed JSON, or null where az cannot be started, the call did
// not run to a zero exit, or its stdout is not JSON. `deps.az` is null where
// az cannot be started, else a function of the words answering like
// spawnSync: { status, stdout, error, signal }. `blank` is the answer where a
// call that ran to a zero exit wrote nothing.
function azJson(deps, words, blank = null) {
    if (typeof deps.az !== 'function') return null;
    let res;
    try {
        res = deps.az(words);
    } catch {
        return null;
    }
    if (!res || res.error || res.signal || res.status !== 0 || typeof res.stdout !== 'string') return null;
    if (res.stdout.trim() === '') return blank;
    try {
        return JSON.parse(res.stdout);
    } catch {
        return null;
    }
}

const scope = (board) => ['--organization', board.organization, '--detect', 'false', '--output', 'json'];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// The new item, { id, state } with the state its answer names or null, or
// null. The record's assignee is set here and on no other call. Where `field`
// names the board's row field, its lane is set here, on the placing update
// that follows in the same run and on that update's one lane-only resend, and
// on no other call. `tag`, where given, is the item's one tag. `--fields` takes
// every pair after one flag, and the lane pair goes first, since only the word
// straight after the flag may hold an apostrophe.
function createItem(deps, board, title, description, field, tag) {
    const words = ['boards', 'work-item', 'create', '--title', title, '--type', board.type,
        '--description', description, '--project', board.project];
    if (board.assignee !== undefined) words.push('--assigned-to', board.assignee);
    const pairs = field === undefined ? [] : [field + '=' + board.lane.name];
    if (tag !== undefined) pairs.push('System.Tags=' + tag);
    if (pairs.length > 0) words.push('--fields', ...pairs);
    const out = azJson(deps, words.concat(scope(board)));
    if (!isObject(out) || !Number.isSafeInteger(out.id) || out.id <= 0) return null;
    const state = isObject(out.fields) ? out.fields['System.State'] : null;
    return { id: String(out.id), state: typeof state === 'string' && state !== '' ? state : null };
}

// { field }, the name of the field the record's lane board keeps a card's row
// in, or { why } where the read fails, the answer names no such field, the
// field it names is not a lane field, or not exactly one of its rows is named
// the record's lane.
function laneField(deps, board) {
    const failed = { why: 'the board read failed or names no single row for the lane' };
    const out = azJson(deps, ['devops', 'invoke', '--area', BOARD_AREA, '--resource', BOARD_RESOURCE,
        '--route-parameters', 'project=' + board.project, 'team=' + board.lane.team, 'id=' + board.lane.board,
        '--api-version', API_VERSION].concat(scope(board)));
    if (!isObject(out) || !isObject(out.fields) || !isObject(out.fields.rowField) || !Array.isArray(out.rows)) return failed;
    const field = out.fields.rowField.referenceName;
    if (typeof field !== 'string' || field === '') return failed;
    if (!ROW_FIELD.test(field)) {
        const shown = SHOWN_FIELD.test(field) ? field : '(a name with other characters)';
        return { why: 'the board\'s row field ' + shown + ' is not a lane field' };
    }
    return out.rows.filter((row) => isObject(row) && row.name === board.lane.name).length === 1 ? { field } : failed;
}

// The item's state name and whether it carries OFF_TAG, { state, off }, or
// null where the read fails or names no state.
function itemState(deps, board, id) {
    const out = azJson(deps, ['boards', 'work-item', 'show', '--id', id].concat(scope(board)));
    const state = isObject(out) && isObject(out.fields) ? out.fields['System.State'] : null;
    return typeof state === 'string' && state !== '' ? { state, off: taggedOff(out.fields) } : null;
}

// Whether an item's fields hold OFF_TAG as one whole tag, in any case.
const taggedOff = (fields) => typeof fields['System.Tags'] === 'string'
    && fields['System.Tags'].split(';').some((t) => t.trim().toLowerCase() === OFF_TAG.toLowerCase());

// The items of the record's project and type that carry OFF_TAG, in any state,
// oldest created first, each { id, title, state, created, lines }, `created` in
// milliseconds and `lines` its description's text lines. Null where the read
// fails, answers QUERY_CAP items or more, or answers an item without one of
// those fields. The command writes nothing where the query matches no item. The
// project and type names pass AZURE_NAME, so neither can end its quotes, and
// CONTAINS matches a part of a tag, so the tag is checked again here.
function offItems(deps, board) {
    const wiql = 'SELECT [System.Id], [System.Title], [System.State], [System.Tags], [System.CreatedDate], [System.Description] FROM WorkItems'
        + ' WHERE [System.TeamProject] = \'' + board.project + '\' AND [System.WorkItemType] = \'' + board.type
        + '\' AND [System.Tags] CONTAINS \'' + OFF_TAG + '\'';
    const out = azJson(deps, ['boards', 'query', '--wiql', wiql, '--project', board.project].concat(scope(board)), []);
    if (!Array.isArray(out) || out.length >= QUERY_CAP) return null;
    const items = [];
    for (const row of out) {
        if (!isObject(row) || !Number.isSafeInteger(row.id) || row.id <= 0 || !isObject(row.fields)) return null;
        const [title, state, date] = ['System.Title', 'System.State', 'System.CreatedDate'].map((name) => row.fields[name]);
        const created = Date.parse(date);
        if (typeof title !== 'string' || typeof state !== 'string' || Number.isNaN(created)) return null;
        if (taggedOff(row.fields)) items.push({ id: String(row.id), title, state, created, lines: htmlLines(row.fields['System.Description']) });
    }
    return items.sort((x, y) => x.created - y.created);
}

// The type's states in the order the endpoint lists them, each { name,
// category }, or null. The first state of a category is the first one of it
// in that order, since the endpoint's answer carries no order field.
function typeStates(deps, board) {
    const out = azJson(deps, ['devops', 'invoke', '--area', STATES_AREA, '--resource', STATES_RESOURCE,
        '--route-parameters', 'project=' + board.project, 'type=' + board.type,
        '--api-version', API_VERSION].concat(scope(board)));
    if (!isObject(out) || !Array.isArray(out.value) || out.value.length === 0) return null;
    const ok = out.value.every((s) => isObject(s) && typeof s.name === 'string' && s.name !== '' && CATEGORIES.includes(s.category));
    return ok ? out.value.map((s) => ({ name: s.name, category: s.category })) : null;
}

// An update of the item's answer where it is the item, else null.
function updatedItem(deps, board, id, extra) {
    const out = azJson(deps, ['boards', 'work-item', 'update', '--id', id].concat(extra, scope(board)));
    return isObject(out) && out.id === Number(id) ? out : null;
}

// Whether an update of the item answered with the item.
function updateItem(deps, board, id, extra) {
    return updatedItem(deps, board, id, extra) !== null;
}

// The state a new item is placed in: the second state of the Proposed
// category in the endpoint's order, or null where the type has fewer than two.
function placedState(states) {
    const proposed = states.filter((s) => s.category === 'Proposed');
    return proposed.length < 2 ? null : proposed[1];
}

// Places the item a create just made: one update to the placed state, with
// the lane where `field` names the lane field, and, where the answer shows the
// state held and the lane not, one more update carrying the lane alone. A
// value holds where the answer's field equals it character for character.
// `from` is the state the create's answer named, or null; a placed state equal
// to it sends no update, since the item would stay where it was made.
// Answers the reason naming what did not hold, or undefined where all held.
function placeItem(deps, board, id, field, from) {
    const states = typeStates(deps, board);
    if (states === null) return 'the states read failed, so the item was not placed';
    const placed = placedState(states);
    if (placed === null) return 'the type has fewer than two Proposed states, so the item was not placed';
    if (placed.name === from) return 'the second Proposed state is the state the item was created in, so the item was not placed';
    const holds = (out, name, value) => out !== null && isObject(out.fields) && out.fields[name] === value;
    const lane = field === undefined ? [] : ['--fields', field + '=' + board.lane.name];
    const out = updatedItem(deps, board, id, ['--state', placed.name].concat(lane));
    const state = holds(out, 'System.State', placed.name);
    let laned = field === undefined || holds(out, field, board.lane.name);
    if (state && !laned) laned = holds(updatedItem(deps, board, id, lane), field, board.lane.name);
    if (state && laned) return undefined;
    if (field === undefined) return 'the placing update did not hold the state';
    if (state) return 'the placing update held the state and not the lane';
    return laned ? 'the placing update held the lane and not the state' : 'the placing update held neither the state nor the lane';
}

// The state a word moves an item to on these states, the fallbacks
// included, or null.
function targetState(states, word) {
    const first = (category) => states.find((s) => s.category === category) || null;
    return first(WORD_CATEGORY[word]) || (FALLBACK[word] ? first(FALLBACK[word]) : null);
}

// A function that runs az with the given words and answers like spawnSync,
// or null where az cannot be started here. Its word check and its command line
// are those of plugins/grimoire/scripts/landing-protection.js, whose header and
// azRunner comment state what the cmd.exe line closes. On Windows az is a
// `.cmd` shim that only cmd.exe starts, so the line is written here whole:
//
//   cmd.exe /d /s /c ""<az path>" <word> "<text>" ..."
//
// Every word passes AZ_WORD, and is quoted where it holds a space or `=`. The
// value of a TEXT_FLAGS flag, an assignee or a `<field>=<row>` pair among
// them, passes AZ_TEXT instead and is always quoted. A word that passes
// neither starts nothing.
//
// The program is started by plugins/grimoire/scripts/run-with-limit.js, run by
// this node with no shell. At `limitMs` that runner ends the program and every
// process under it, less the cases its header names, and exits non-zero, which
// azJson reads as a failed call, so az does not go on to finish a request
// after the script printed the owed line. A request the server took before the
// limit still counts there. The wait on the runner is RUNNER_GRACE_MS longer.
// A runner that outlasts it, or output past MAX_OUTPUT_BYTES, is ended by
// spawnSync, which on Windows leaves what cmd.exe started, az itself, running.
function azRunner(limitMs = CALL_TIMEOUT_MS) {
    const start = (program, args) => spawnRead(process.execPath, [LIMIT_SCRIPT, String(limitMs), program, ...args],
        { timeout: limitMs + RUNNER_GRACE_MS });
    const quoted = (words) => {
        const out = [];
        for (let i = 0; i < words.length; i++) {
            const text = i > 0 && TEXT_FLAGS.includes(words[i - 1]);
            if (text ? !AZ_TEXT.test(words[i]) : !AZ_WORD.test(words[i])) return null;
            out.push(text || /[ =]/.test(words[i]) ? '"' + words[i] + '"' : words[i]);
        }
        return out;
    };
    if (!WINDOWS) {
        const az = resolveOnPath('az', ['']);
        return az === null ? null : (words) => (quoted(words) === null ? null : start(az, words));
    }
    const root = process.env.SystemRoot;
    const cmd = root ? root.replace(/[\\/]+$/, '') + '\\System32\\cmd.exe' : resolveOnPath('cmd', ['.com', '.exe']);
    const az = resolveOnPath('az', ['.com', '.exe', '.cmd']);
    if (cmd === null || /[\s"]/.test(cmd) || az === null || !CMD_RUNNABLE_PATH.test(az)) return null;
    return (words) => {
        const q = quoted(words);
        if (q === null) return null;
        const line = ['"' + az + '"'].concat(q).join(' ');
        return start(cmd, ['/d', '/s', '/c', '"' + line + '"']);
    };
}

// The absolute path of the first file on PATH named `name` plus one of
// `extensions`, or null. Only an absolute PATH entry is searched.
function resolveOnPath(name, extensions) {
    for (const raw of String(process.env.PATH || '').split(path.delimiter)) {
        const entry = raw.trim().replace(/^"(.*)"$/, '$1');
        const absolute = WINDOWS ? /^[A-Za-z]:[\\/]/.test(entry) || /^[\\/]{2}[^\\/]/.test(entry) : entry.startsWith('/');
        if (!absolute) continue;
        for (const extension of extensions) {
            const candidate = path.join(entry, name + extension);
            try {
                if (!fs.statSync(candidate).isFile()) continue;
                if (!WINDOWS) fs.accessSync(candidate, fs.constants.X_OK);
                return candidate;
            } catch { /* not this one */ }
        }
    }
    return null;
}

function spawnRead(file, args, options) {
    try {
        return spawnSync(file, args, {
            cwd: __dirname,
            encoding: 'utf8',
            timeout: CALL_TIMEOUT_MS,
            maxBuffer: MAX_OUTPUT_BYTES,
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
            env: { ...process.env, NoDefaultCurrentDirectoryInExePath: '1' },
            ...options
        });
    } catch (error) {
        return { status: null, stdout: null, error };
    }
}

// The record reader: this plugin's own memq.js, run by this node with no
// shell, so nothing on PATH picks the code that reads the records. Its
// stderr is kept, since a line there says why a record is not served live.
function memqReader() {
    return (name) => (RECORD_NAME.test(name)
        ? spawnRead(process.execPath, [MEMQ_SCRIPT, 'get', name, '--operator', '--no-stamp'], { stdio: ['ignore', 'pipe', 'pipe'] })
        : null);
}

// ----------------------------------------------------------------- requests --

// The HTTPS sender: a function of { method, url, headers, body, cap }
// answering a promise of { status, body, bytes }, the answer as text and as
// its own bytes, or of null where the request failed, ran past 60 seconds in
// all, or answered past its ceiling, `cap` bytes where given and
// MAX_OUTPUT_BYTES where not. It follows no redirect, so a 3xx answer is a
// status outside 200 to 299.
function httpsSender() {
    const https = require('https');
    return (req) => new Promise((resolve) => {
        const ceiling = Number.isSafeInteger(req.cap) && req.cap > 0 ? req.cap : MAX_OUTPUT_BYTES;
        let settled = false;
        let sent = null;
        const timer = setTimeout(() => finish(null), CALL_TIMEOUT_MS);
        function finish(value) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (value === null && sent !== null) sent.destroy();
            resolve(value);
        }
        try {
            sent = https.request(new URL(req.url), { method: req.method, headers: req.headers }, (res) => {
                const chunks = [];
                let size = 0;
                res.on('data', (chunk) => {
                    size += chunk.length;
                    if (size > ceiling) finish(null);
                    else chunks.push(chunk);
                });
                res.on('end', () => {
                    const bytes = Buffer.concat(chunks);
                    finish({ status: res.statusCode, body: bytes.toString('utf8'), bytes });
                });
                res.on('error', () => finish(null));
            });
            sent.on('error', () => finish(null));
            sent.end(req.body);
        } catch {
            finish(null);
        }
    });
}

// The bearer token for Azure DevOps from the signed-in az, or null.
function accessToken(deps) {
    const out = azJson(deps, ['account', 'get-access-token', '--resource', DEVOPS_RESOURCE, '--output', 'json']);
    return isObject(out) && typeof out.accessToken === 'string' && TOKEN.test(out.accessToken) ? out.accessToken : null;
}

// Whether an address sits under the organization's address: the same origin,
// and a path inside the organization's own.
function onOrganization(address, organization) {
    let url;
    try {
        url = new URL(address);
    } catch {
        return false;
    }
    return url.origin === new URL(organization).origin && url.href.startsWith(organization.replace(/\/$/, '') + '/');
}

// One request to the board on `route`, { deps, board, token }, answering
// { body, bytes } for a status of 200 to 299, `bytes` being the answer's own
// bytes where the sender gave them, else { why }. The address is checked
// before a byte is sent, and before the token is asked for where the route
// holds none yet. The token is asked for once for the route and kept on it.
// `options.accept` is the media type asked for, JSON where not given, and
// `options.cap` the answer's ceiling in bytes, the sender's own where not.
async function boardRequest(route, method, address, type, body, options = {}) {
    if (!onOrganization(address, route.board.organization)) return { why: 'a request address is not under the organization\'s address, so nothing was sent' };
    if (typeof route.deps.request !== 'function') return { why: 'no request can be sent here' };
    if (route.token === undefined) route.token = accessToken(route.deps);
    if (route.token === null) return { why: 'the token call failed' };
    const headers = { Authorization: 'Bearer ' + route.token, Accept: options.accept || 'application/json' };
    if (body !== undefined) {
        headers['Content-Type'] = type;
        headers['Content-Length'] = String(Buffer.byteLength(body));
    }
    const req = { method, url: address, headers, body };
    if (options.cap !== undefined) req.cap = options.cap;
    let res;
    try {
        res = await route.deps.request(req);
    } catch {
        res = null;
    }
    if (!isObject(res) || typeof res.status !== 'number') return { why: 'a ' + method + ' request failed or ran past its bound' };
    if (res.status < 200 || res.status > 299) return { why: 'a ' + method + ' request answered ' + res.status };
    return { body: typeof res.body === 'string' ? res.body : '', bytes: Buffer.isBuffer(res.bytes) ? res.bytes : undefined };
}

// A request's answer parsed as JSON, or null.
function answerJson(answer) {
    if (answer.why !== undefined) return null;
    try {
        return JSON.parse(answer.body);
    } catch {
        return null;
    }
}

// The address of the project's work item tracking area, under which every
// build request goes.
const witAddress = (board) => board.organization + '/' + encodeURIComponent(board.project) + '/_apis/wit/';

// The reference names of the fields the record's item type holds, by the
// vendor's Work Item Types Field - List call. A failed read answers an empty
// set.
async function typeFields(route) {
    const out = answerJson(await boardRequest(route, 'GET',
        witAddress(route.board) + 'workitemtypes/' + encodeURIComponent(route.board.type) + '/fields?api-version=' + API_VERSION));
    const names = isObject(out) && Array.isArray(out.value) ? out.value.map((f) => (isObject(f) ? f.referenceName : null)) : [];
    return new Set(names.filter((n) => typeof n === 'string'));
}

// The item's revision, its tags and its relations in order, by the vendor's
// Work Items - Get Work Item call with `$expand=relations`, or null. A
// relation that is not an object stands as an empty one, so each keeps its
// place, which a remove names. The revision is undefined where the answer
// holds no whole number for it.
async function readItem(route, id) {
    const out = answerJson(await boardRequest(route, 'GET',
        witAddress(route.board) + 'workitems/' + id + '?$expand=relations&api-version=' + API_VERSION));
    if (!isObject(out) || !isObject(out.fields)) return null;
    const tags = typeof out.fields['System.Tags'] === 'string' ? out.fields['System.Tags'] : '';
    return {
        rev: Number.isSafeInteger(out.rev) ? out.rev : undefined,
        tags: tags.split(';').map((t) => t.trim()).filter((t) => t !== ''),
        relations: Array.isArray(out.relations) ? out.relations.map((r) => (isObject(r) ? r : {})) : []
    };
}

// The plan document uploaded as its own bytes by the vendor's Attachments -
// Create call, answering { url }, the address the board gives the file, or
// { why }. Only a regular file named `.md` in one of docsFolder's three
// places, `docs/plans`, `docs/archive` or `docs/archive/plans`, on the path as
// given and on the path with every folder or file link resolved, is uploaded,
// so no other file reached by its name or through such a link, such as a
// memory record or a notes file, leaves the machine. A hard link is a second
// name for one file and passes as the name it is given.
async function uploadPlan(route, file) {
    if (path.extname(file).toLowerCase() !== '.md') return { why: 'the plan path does not name a .md file, so nothing was uploaded' };
    if (docsFolder(file) === null) return { why: 'the plan path is not in a docs/plans or docs/archive folder, so nothing was uploaded' };
    let bytes;
    try {
        // The name and folder tests hold again on the path with every link
        // resolved, so a linked folder above the plan carries no other file
        // out, and the path read is the one those tests passed.
        const real = fs.realpathSync(file);
        if (path.extname(real).toLowerCase() !== '.md' || docsFolder(real) === null) {
            return { why: 'the plan path resolves outside a docs/plans or docs/archive folder, so nothing was uploaded' };
        }
        if (!fs.statSync(real).isFile()) return { why: 'the plan path is not a regular file, so nothing was uploaded' };
        bytes = fs.readFileSync(real);
    } catch {
        return { why: 'the plan document could not be read for its upload' };
    }
    return uploadBytes(route, path.basename(file), bytes);
}

// A file's bytes uploaded under `name` by the vendor's Attachments - Create
// call, answering { url }, the address the board gives the file, or { why }.
async function uploadBytes(route, name, bytes) {
    const sent = await boardRequest(route, 'POST', witAddress(route.board) + 'attachments?fileName='
        + encodeURIComponent(name) + '&api-version=' + API_VERSION, UPLOAD_TYPE, bytes);
    if (sent.why !== undefined) return sent;
    const out = answerJson(sent);
    return isObject(out) && typeof out.url === 'string' && out.url !== '' ? { url: out.url } : { why: 'the upload answered no address' };
}

// Whether the file the upload answered at `address` reads back as `bytes`:
// one download by the vendor's Attachments - Get call on the run's route,
// whose organization check holds for an address the board answered, held in
// memory up to PACK_FILE_CAP, and its SHA-256 compared with theirs. Answers
// {} where they match, else { why }.
async function readBack(route, address, bytes) {
    let url;
    try {
        url = new URL(address);
    } catch {
        return { why: 'the upload answered an address that is not a URL' };
    }
    url.searchParams.set('api-version', API_VERSION);
    const got = await boardRequest(route, 'GET', url.href, undefined, undefined, { accept: UPLOAD_TYPE, cap: PACK_FILE_CAP });
    if (got.why !== undefined) return { why: 'the read-back failed: ' + got.why };
    if (got.bytes === undefined) return { why: 'the read-back answered no bytes' };
    const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
    return sha(got.bytes) === sha(bytes) ? {} : { why: 'the read-back\'s bytes differ from the file\'s' };
}

// The patch operation adding `address` to the item as a Hyperlink relation
// commented `Pull request`, or null where the item already holds a Hyperlink
// relation to it.
function pullRequestLink(item, address) {
    if (item.relations.some((r) => r.rel === 'Hyperlink' && r.url === address)) return null;
    return { op: 'add', path: '/relations/-', value: { rel: 'Hyperlink', url: address, attributes: { comment: 'Pull request' } } };
}

// Whether a JSON patch document was taken by the item, by the vendor's Work
// Items - Update call. Answers { why } where it was not.
async function patchItem(route, id, operations) {
    const body = JSON.stringify(operations);
    if (Buffer.byteLength(body) > PATCH_CAP) return { why: 'the patch document is over ' + PATCH_CAP + ' bytes, so nothing was sent' };
    const sent = await boardRequest(route, 'PATCH', witAddress(route.board) + 'workitems/' + id + '?api-version=' + API_VERSION, PATCH_TYPE, body);
    return sent.why === undefined ? {} : sent;
}

// ------------------------------------------------------------------ content --

// Text escaped for HTML, so a file's text can hold no tag of its own.
const escapeHtml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The text lines of an HTML field as a board answers it: a line ends at a
// break or at a block tag, every other tag is dropped, and the character
// references escapeHtml writes, an apostrophe's and a hard space's are read
// back. A value that is no text has none.
function htmlLines(html) {
    if (typeof html !== 'string') return [];
    const references = { lt: '<', gt: '>', quot: '"', '#39': '\'', nbsp: ' ', amp: '&' };
    return html.replace(/\s+/g, ' ').replace(/<(?:br|\/?(?:p|div|ul|ol|li))\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
        .replace(/&(lt|gt|quot|#39|nbsp|amp);/g, (m, name) => references[name]).split('\n').map(neutralize);
}

// Each paragraph of a text, its control and invisible characters stripped and
// its lines joined, escaped and set in `<p>`.
const paragraphs = (text) => text.split(/\r?\n\s*\r?\n/).map(neutralize).filter((p) => p !== '').map((p) => '<p>' + escapeHtml(p) + '</p>').join('');
const list = (items) => (items.length === 0 ? '' : '<ul>' + items.map((i) => '<li>' + i + '</li>').join('') + '</ul>');

// The lines of the plan's block under `heading`, up to the next `## ` heading,
// or null where the plan has none.
function block(plan, heading) {
    const at = plan.lines.findIndex((l) => heading.test(l));
    if (at < 0) return null;
    const end = plan.lines.findIndex((l, i) => i > at && BLOCK_HEADING.test(l));
    return plan.lines.slice(at + 1, end < 0 ? plan.lines.length : end);
}

// The plan's parts the build reads: its Goal, its sections { number, title,
// done }, and its Operator Verification bullets.
function planParts(plan) {
    const goal = block(plan, /^##\s+Goal\s*$/);
    const sections = (block(plan, SECTIONS_HEADING) || []).map((l) => SECTION_HEADING.exec(l)).filter((m) => m)
        .map((m) => ({ number: m[1], title: m[2].trim() }));
    // A Chapter's Completed: line names a section by its number and a period
    // or a space, or by its title, as plugins/grimoire/scripts/plan-contract.js
    // reads it.
    const completed = (block(plan, CHAPTERS_HEADING) || []).filter((l) => l.startsWith('Completed:'))
        .map((l) => l.slice('Completed:'.length).trim());
    for (const s of sections) {
        s.done = completed.some((v) => v.startsWith(s.number + '.') || v.startsWith(s.number + ' ') || v === s.title);
    }
    const bullets = [];
    for (const l of block(plan, /^##\s+Operator Verification\s*$/) || []) {
        if (l.startsWith('- ')) bullets.push(l.slice(2));
        else if (l.trim() !== '' && bullets.length > 0 && /^\s/.test(l)) bullets[bullets.length - 1] += ' ' + l.trim();
    }
    return { goal: goal === null ? '' : goal.join('\n'), sections, bullets: bullets.map(neutralize).filter((b) => b !== '') };
}

// Whether `file` sits below `folder`, both paths resolved: compared by path
// parts, so `.kit/scratch-other` is not below `.kit/scratch`, and on Windows
// without regard to case. The folder itself is not below itself.
function below(folder, file) {
    const inside = path.relative(folder, file);
    return !(inside === '' || path.isAbsolute(inside) || inside.split(path.sep)[0] === '..');
}

// A note file's text, { text }, or { why } where its own name is a symbolic
// link; where the plan is in none of docsFolder's three places, or its
// checkout, the folder above its `docs`, holds no `.kit/scratch` folder;
// where that folder, every link resolved, is not inside the checkout, every
// link resolved, so a `.kit` or `.kit/scratch` that is a link out of the
// checkout bounds no note; where the note's path, every link resolved, is not
// inside that folder's path, every link resolved; or where it is not a
// regular file, cannot be read, or holds more than NOTE_CAP characters. The
// resolved path the folder test passed is opened once, and the kind, the
// size and the text all come off that descriptor, so they describe the file
// read. The open takes kit-read-lib's flags: non-blocking off win32, so a
// FIFO returns a descriptor the kind check refuses rather than an open that
// waits for a writer. A file of more than four bytes a character cannot be
// under the cap, so it is refused unread.
function readNote(file, flag, plan) {
    if (isLink(file)) return { why: 'the ' + flag + ' file is a symbolic link' };
    const docs = plan === null ? null : docsPath(plan.file);
    if (docs === null) return { why: 'the ' + flag + ' file goes only with a plan in a docs/plans or docs/archive folder' };
    const checkout = path.dirname(docs);
    let scratch;
    let realCheckout;
    try {
        scratch = fs.realpathSync(path.join(checkout, '.kit', 'scratch'));
        realCheckout = fs.realpathSync(checkout);
    } catch {
        return { why: 'the plan\'s checkout has no .kit/scratch folder for the ' + flag + ' file' };
    }
    if (!below(realCheckout, scratch)) return { why: 'the .kit/scratch folder of the plan\'s checkout is a link out of the checkout' };
    let text;
    let fd = null;
    try {
        const real = fs.realpathSync(file);
        if (!below(scratch, real)) return { why: 'the ' + flag + ' file is not inside the .kit/scratch folder of the plan\'s checkout' };
        fd = fs.openSync(real, WINDOWS ? fs.constants.O_RDONLY : fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
        const stat = fs.fstatSync(fd);
        if (!stat.isFile()) return { why: 'the ' + flag + ' file is not a regular file' };
        if (stat.size > NOTE_CAP * 4) return { why: 'the ' + flag + ' file holds more than ' + NOTE_CAP + ' characters' };
        text = fs.readFileSync(fd, 'utf8');
    } catch {
        return { why: 'the ' + flag + ' file cannot be read' };
    } finally {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch { /* already closed */ }
        }
    }
    if (Array.from(text).length > NOTE_CAP) return { why: 'the ' + flag + ' file holds more than ' + NOTE_CAP + ' characters' };
    return { text };
}

// The bytes of an `attach` file, { bytes }, or { why } where the plan is in
// none of docsFolder's three places, so its checkout is not known; where
// the file's path, every link resolved, is not inside the folder the plan
// writes such a file to; where, with a label and no `--check-only`, that
// resolved path's name does not end as the label needs, or, under the QA
// test guide's label, is not QA_GUIDE_FILE; or where it is not
// a regular file, cannot be read, or holds fewer than 1 or more than
// PACK_FILE_CAP bytes. The folder is `docs/features/<plan stem>` for a
// document label and `.kit/scratch` for the video label, the QA test guide's
// label and every `--check-only` file, the plan stem being the plan file's name without
// `.md`. A document's folder must sit directly under `docs/features`, so a
// plan whose stem is empty, `.` or `..`, which names `docs/features` itself
// or `docs`, takes no document. The folder is read below the checkout, the
// folder above the plan's `docs` folder with every link resolved, which no
// git call confirms is a checkout, and the folder's own path is taken as it
// stands there, its links unresolved. So a file reached through a link, in
// the folder's path or in the folder, to somewhere outside the checkout or to
// another place inside it, resolves outside the folder and is refused: no
// file of the checkout outside those folders, such as `.git/config`, reaches
// the address an attached file sits at, which the whole DevOps organization
// can fetch. This is stricter than readNote by intent: the bound is checked
// on the real path, so a `.kit` or `.kit/scratch` that is a link is refused
// rather than followed, even where it stays inside the checkout. The
// resolved path is opened once, and the kind, the size and the bytes come
// off that descriptor, as readNote reads a note.
function readPackFile(file, a, plan) {
    const docs = docsPath(plan.file);
    if (docs === null) return { why: 'the plan is in no docs/plans or docs/archive folder, so its checkout is not known' };
    const checkout = path.dirname(docs);
    const document = !a['check-only'] && PACK_LABELS[a.label] === '.md';
    let bytes;
    let fd = null;
    try {
        const realCheckout = fs.realpathSync(checkout);
        const features = path.join(realCheckout, 'docs', 'features');
        const folder = document ? path.join(features, path.basename(plan.file).replace(/\.md$/i, ''))
            : path.join(realCheckout, '.kit', 'scratch');
        if (document && path.dirname(folder) !== features) {
            return { why: 'the plan\'s file name leaves no plan stem to name its own folder under docs/features' };
        }
        const real = fs.realpathSync(file);
        if (!below(folder, real)) {
            return { why: 'the --file file is not inside ' + (document ? 'the docs/features folder named for the plan' : 'the .kit/scratch folder') + ' of the plan\'s checkout' };
        }
        if (!a['check-only'] && !real.toLowerCase().endsWith(ATTACH_LABELS[a.label])) return { why: 'the --file file resolves to a name not ending ' + ATTACH_LABELS[a.label] };
        if (!a['check-only'] && a.label === QA_GUIDE_LABEL && path.basename(real).toLowerCase() !== QA_GUIDE_FILE) return { why: 'the --file file resolves to a name other than ' + QA_GUIDE_FILE };
        fd = fs.openSync(real, WINDOWS ? fs.constants.O_RDONLY : fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
        const stat = fs.fstatSync(fd);
        if (!stat.isFile()) return { why: 'the --file file is not a regular file' };
        if (stat.size < 1 || stat.size > PACK_FILE_CAP) return { why: 'the --file file does not hold 1 to ' + PACK_FILE_CAP + ' bytes' };
        bytes = fs.readFileSync(fd);
    } catch {
        return { why: 'the --file file cannot be read' };
    } finally {
        if (fd !== null) {
            try { fs.closeSync(fd); } catch { /* already closed */ }
        }
    }
    if (bytes.length < 1 || bytes.length > PACK_FILE_CAP) return { why: 'the --file file does not hold 1 to ' + PACK_FILE_CAP + ' bytes' };
    return { bytes };
}

// The label of `labels` a note line opens with that is not in the set `met`,
// or undefined. A label met a second time is text. `noteParts` and `noteHtml`
// both read a label line by this rule, so the check and the drawn comment
// agree on where each part starts.
const labelOf = (line, labels, met) => labels.find((l) => line.startsWith(l) && !met.has(l));

// A note's parts by label, each the lines from its label to the next label,
// the text after the label on its own line first, or { why } naming the
// first label absent or holding no text. Each line is read with its control
// and invisible characters stripped and its ends trimmed. A label opens a
// line, and a label met a second time is text of the part it falls in.
function noteParts(text, labels) {
    const parts = {};
    const met = new Set();
    let current = null;
    for (const line of text.split(/\r?\n/).map(neutralize)) {
        const label = labelOf(line, labels, met);
        if (label !== undefined) {
            met.add(label);
            current = label;
            parts[label] = [line.slice(label.length).trim()];
        } else if (current !== null) {
            parts[current].push(line);
        }
    }
    for (const label of labels) {
        if (parts[label] === undefined) return { why: 'the note has no ' + label + ' part' };
        if (parts[label].every((l) => l === '')) return { why: 'the note\'s ' + label + ' part holds no text' };
    }
    return { parts };
}

// A note's text as HTML: each line escaped, a run of lines opening `- ` set
// as a list, other lines kept as paragraphs whose line breaks stay, and a
// blank line closing any of them. Where `labels` are given, a line opening
// with a label the note has not yet shown, by the rule `noteParts` reads,
// closes what is open and is drawn as the label in bold, without its closing
// colon, as its own paragraph, and the rest of the line, where it holds
// text, is read as any other line. In such a note a run of lines opening
// with a number, a period and a space is one list, each item the whole line
// with its number kept, and a `- ` run beside it is a list of its own.
function noteHtml(text, labels = []) {
    const html = [];
    const met = new Set();
    let lines = [];
    let items = [];
    let numbered = false;
    const close = () => {
        if (lines.length > 0) html.push('<p>' + lines.join('<br>') + '</p>');
        if (items.length > 0) html.push(list(items));
        lines = [];
        items = [];
        numbered = false;
    };
    const draw = (line) => {
        if (line === '') {
            close();
        } else if (line.startsWith('- ')) {
            if (lines.length > 0 || numbered) close();
            items.push(escapeHtml(line.slice(2)));
        } else if (labels.length > 0 && /^[0-9]+\. /.test(line)) {
            if (lines.length > 0 || (items.length > 0 && !numbered)) close();
            numbered = true;
            items.push(escapeHtml(line));
        } else {
            if (items.length > 0) close();
            lines.push(escapeHtml(line));
        }
    };
    for (const line of text.split(/\r?\n/).map(neutralize)) {
        const label = labelOf(line, labels, met);
        if (label === undefined) {
            draw(line);
        } else {
            met.add(label);
            close();
            html.push('<p><strong>' + escapeHtml(label.slice(0, -1)) + '</strong></p>');
            draw(line.slice(label.length).trim());
        }
    }
    close();
    return html.join('');
}

// The note a run sends, checked before any call: { html } for a comment's
// `--file` or a move's `--notes`, {} where the run takes none, or { why }
// for a note that may not go. A section note is checked for its three labels
// and the section it names, and opens with the line `Step <n> of <m>: <the
// section's title>` in bold. A final note is checked for its five labels and
// a line under `Steps:` opening with each section's number and a period, a
// `- ` before the number allowed. Both are drawn with their labels as bold
// paragraphs; a note sent with no `--section` is drawn with none.
function runNote(a, plan) {
    const file = a.verb === 'comment' ? a.file : a.verb === 'move' ? a.notes : undefined;
    if (file === undefined) return {};
    const flag = a.verb === 'comment' ? '--file' : '--notes';
    const note = readNote(file, flag, plan);
    if (note.why !== undefined) return note;
    if (a.verb === 'comment' && a.section === undefined) return { html: noteHtml(note.text) };
    const sections = planParts(plan).sections;
    const parts = noteParts(note.text, a.verb === 'comment' ? SECTION_LABELS : FINAL_LABELS);
    if (parts.why !== undefined) return parts;
    if (a.verb === 'comment') {
        const at = sections.findIndex((s) => Number(s.number) === Number(a.section));
        if (at < 0) return { why: '--section ' + a.section + ' names no section of the plan' };
        const step = 'Step ' + a.section + ' of ' + sections.length + ': ' + sections[at].title;
        return { html: '<p><strong>' + escapeHtml(neutralize(step)) + '</strong></p>' + noteHtml(note.text, SECTION_LABELS) };
    }
    const named = (s) => parts.parts['Steps:'].some((l) => {
        const m = /^(?:- )?([0-9]+)\./.exec(l);
        return m !== null && Number(m[1]) === Number(s.number);
    });
    const missing = sections.find((s) => !named(s));
    if (missing !== undefined) return { why: 'the note\'s Steps: part has no line for section ' + missing.number };
    return { html: noteHtml(note.text, FINAL_LABELS) };
}

// The plan folder a file sits in, else null: `plans` for `docs/plans/<file>`,
// and `archive` for `docs/archive/<file>` and `docs/archive/plans/<file>`.
// These three are the only plan places, so a file anywhere else under
// `docs/archive`, such as a brief, answers null.
function docsFolder(file) {
    const dir = path.dirname(path.resolve(file));
    const folder = path.basename(dir);
    const above = path.basename(path.dirname(dir));
    if (above === 'docs') return folder === 'plans' || folder === 'archive' ? folder : null;
    return folder === 'plans' && above === 'archive' && path.basename(path.dirname(path.dirname(dir))) === 'docs' ? 'archive' : null;
}

// The path of the `docs` folder holding a file docsFolder passes, else null:
// one folder above the plan's folder, or two above it for a plan in
// `docs/archive/plans`.
function docsPath(file) {
    if (docsFolder(file) === null) return null;
    const dir = path.dirname(path.resolve(file));
    return path.basename(path.dirname(dir)) === 'docs' ? path.dirname(dir) : path.dirname(path.dirname(dir));
}

// The brief's path for a plan in one of docsFolder's three places, or null:
// `docs/briefs/<file>` for a plan under `docs/plans`, and
// `docs/archive/briefs/<file>` for a plan in either archive place.
function briefPath(file) {
    const docs = docsPath(file);
    if (docs === null) return null;
    return path.join(docs, docsFolder(file) === 'plans' ? '' : 'archive', 'briefs', path.basename(file));
}

// The brief's parts by label, each the text from its label to the next label
// or heading, or null where the plan has no brief. A brief reached through a
// symbolic link is read as none.
function readBrief(file) {
    const at = briefPath(file);
    if (at === null || isLink(at)) return null;
    let text;
    try {
        text = fs.readFileSync(at, 'utf8');
    } catch {
        return null;
    }
    const parts = {};
    let current = null;
    for (const line of text.split(/\r?\n/)) {
        const m = /^\*\*([^*]+?)\.\*\*\s*(.*)$/.exec(line);
        if (m && BRIEF_PARTS.includes(m[1]) && parts[m[1]] === undefined) {
            current = m[1];
            parts[current] = [m[2]];
        } else if (m || line.startsWith('#')) {
            current = null;
        } else if (current !== null) {
            parts[current].push(line);
        }
    }
    for (const key of Object.keys(parts)) parts[key] = parts[key].join('\n');
    return parts;
}

// Where the work lives: { repo, branch, at }. The repository is `--repo` or
// the checkout's origin's name. The branch is named only for a plan under
// `docs/plans` on a checkout whose branch is not a trunk. `at` is the plan's
// path from the checkout, the folder above its `docs`, with forward slashes,
// or the file's name alone for a plan in none of docsFolder's places.
function whereParts(plan, a, deps) {
    const dir = path.dirname(path.resolve(plan.file));
    const git = (args) => (typeof deps.git === 'function' ? deps.git(dir, args) : null);
    let repo = a.repo;
    if (repo === undefined) {
        const origin = git(['remote', 'get-url', 'origin']);
        const name = origin === null ? '' : origin.trim().replace(/[\\/]+$/, '').split(/[\\/:]/).pop().replace(/\.git$/, '');
        if (REPO_TAG.test(name)) repo = name;
    }
    const folder = docsFolder(plan.file);
    let branch;
    if (folder === 'plans') {
        const head = git(['rev-parse', '--abbrev-ref', 'HEAD']);
        const name = head === null ? '' : head.trim();
        const remoteHead = git(['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
        const trunks = TRUNKS.concat(remoteHead === null ? [] : [remoteHead.trim().replace(/^refs\/remotes\/origin\//, '')]);
        if (name !== '' && name !== 'HEAD' && !trunks.includes(name)) branch = name;
    }
    const docs = docsPath(plan.file);
    const at = docs !== null ? path.relative(path.dirname(docs), path.resolve(plan.file)).split(path.sep).join('/') : path.basename(plan.file);
    return { repo, branch, at };
}

// The labelled files on the item, the pack's and the QA test guide, in the
// order its relations stand: each AttachedFile relation commented one of the
// labels `attach` takes, as { label, name }. The name is the relation's own
// `name` attribute, else the `fileName` of its address, else ''.
function packFiles(relations) {
    const files = [];
    for (const r of relations) {
        const label = isObject(r.attributes) ? r.attributes.comment : undefined;
        if (r.rel !== 'AttachedFile' || typeof label !== 'string' || !Object.prototype.hasOwnProperty.call(ATTACH_LABELS, label)) continue;
        let name = typeof r.attributes.name === 'string' ? r.attributes.name : '';
        if (name === '' && typeof r.url === 'string') {
            try {
                name = new URL(r.url).searchParams.get('fileName') || '';
            } catch { /* an address the parser refuses names no file */ }
        }
        files.push({ label, name });
    }
    return files;
}

// The item's fields built from the plan and its brief: { description,
// acceptance, effort }, acceptance being '' where neither source holds it.
// `fields` is the set the type holds; acceptance text it has no field for
// joins the description. `pullRequest` is the pull request's address or
// undefined. `section`, where given, is the number of a section counted done
// though no Chapter names it yet, the run's `--section`. `pack` is the pack's
// files on the item, from packFiles, listed under Documentation where any.
function itemContent(plan, brief, where, pullRequest, fields, section, pack = []) {
    const parts = planParts(plan);
    const b = brief || {};
    const text = (...labels) => labels.map((l) => paragraphs(b[l] || '')).join('');
    const isDone = (s) => s.done || (section !== undefined && Number(s.number) === Number(section));
    const done = parts.sections.filter(isDone).length;
    const steps = parts.sections.length === 0 ? ''
        : list(parts.sections.map((s) => escapeHtml(neutralize(s.number + '. ' + s.title)) + (isDone(s) ? ' (done)' : '')))
            + '<p>' + done + ' of ' + parts.sections.length + ' steps done</p>';
    const link = pullRequest === undefined ? null
        : /^https:\/\//.test(pullRequest) ? '<a href="' + escapeHtml(pullRequest) + '">' + escapeHtml(pullRequest) + '</a>' : escapeHtml(pullRequest);
    const placed = [];
    if (where.repo !== undefined && neutralize(where.repo) !== '') placed.push('Repository: ' + escapeHtml(neutralize(where.repo)));
    if (where.branch !== undefined) placed.push('Branch: ' + escapeHtml(neutralize(where.branch)));
    placed.push('Plan: ' + escapeHtml(neutralize(where.at)));
    if (link !== null) placed.push('Pull request: ' + link);
    const acceptance = text('Good Enough') + list(parts.bullets.map(escapeHtml));
    const part = (heading, html) => (html === '' ? '' : '<h2>' + heading + '</h2>' + html);
    const documentation = pack.map((f) => escapeHtml(f.label) + (neutralize(f.name) === '' ? '' : ': ' + escapeHtml(neutralize(f.name))));
    const description = [
        part('What It Is', paragraphs(parts.goal)),
        part('Why', text('Why It Opened', 'The Pain')),
        part('How', text('Approach', 'Solution')),
        part('Steps', steps),
        part('Where', list(placed)),
        part('Documentation', list(documentation)),
        part('It Assumes', text('It Assumes')),
        fields.has(ACCEPTANCE_FIELD) ? '' : part('Acceptance', acceptance),
        part('Made By', '<p>An AI session of the fleet wrote this item and keeps it from the plan document attached to it.</p>')
    ].join('');
    return { description, acceptance: fields.has(ACCEPTANCE_FIELD) ? acceptance : '', effort: parts.sections.length };
}

// The build: asks for the token where its route holds none, reads the
// type's fields and the item,
// uploads the plan document, then sends the item's content from the plan and
// its brief in one patch document. The patch first removes each AttachedFile
// relation commented `Plan document` by its place, highest place first, and
// last adds the uploaded file as the one such relation. A `--link` address
// opening `https://` is added to the item as a Hyperlink relation commented
// `Pull request` where no Hyperlink relation holds it, so a later build with
// no `--link` still names it. A `--section` section is counted done. `shared`,
// where given, is the route the run's other requests go on, so the run asks
// for its token once. Answers {} or { why }.
async function build(plan, board, id, a, deps, shared) {
    try {
        const route = shared || { deps, board, token: undefined };
        if (route.token === undefined) route.token = accessToken(route.deps);
        if (route.token === null) return { why: 'the token call failed' };
        const [fields, item] = await Promise.all([typeFields(route), readItem(route, id)]);
        if (item === null) return { why: 'the item read failed' };
        const upload = await uploadPlan(route, plan.file);
        if (upload.why !== undefined) return upload;
        const relation = item.relations.find((r) => r.rel === 'Hyperlink' && isObject(r.attributes) && r.attributes.comment === 'Pull request');
        const pullRequest = a.link !== undefined ? a.link : relation !== undefined && typeof relation.url === 'string' ? relation.url : undefined;
        const where = whereParts(plan, a, deps);
        const content = itemContent(plan, readBrief(plan.file), where, pullRequest, fields, a.section, packFiles(item.relations));
        const field = (name, value) => ({ op: 'add', path: '/fields/' + name, value });
        const removes = removeAttached(item, PLAN_DOCUMENT);
        if (removes.why !== undefined) return removes;
        const operations = removes.operations;
        operations.push(field('System.Description', content.description));
        const link = a.link !== undefined ? pullRequestLink(item, a.link) : null;
        if (link !== null) operations.push(link);
        const title = a.area === undefined ? '' : itemTitle(plan, a);
        if (title !== '') operations.push(field('System.Title', title));
        if (content.acceptance !== '') operations.push(field(ACCEPTANCE_FIELD, content.acceptance));
        const effort = EFFORT_FIELDS.find((f) => fields.has(f));
        if (effort !== undefined && content.effort > 0) operations.push(field(effort, content.effort));
        if (where.repo !== undefined && REPO_TAG.test(where.repo) && !item.tags.some((t) => t.toLowerCase() === where.repo.toLowerCase())) {
            operations.push(field('System.Tags', item.tags.concat(where.repo).join('; ')));
        }
        operations.push({ op: 'add', path: '/relations/-', value: { rel: 'AttachedFile', url: upload.url, attributes: { comment: PLAN_DOCUMENT } } });
        return await patchItem(route, id, operations);
    } catch {
        return { why: 'the build failed on an error of its own' };
    }
}

// The patch operations removing each AttachedFile relation on the item
// commented `comment`, by its place, highest place first, { operations }, or
// { why } where there is one to remove and the item read answered no
// revision. A remove names a place in the order the read answered, so a
// patch holding one first tests the revision that read saw: an item changed
// since then refuses the whole document rather than losing another relation
// at a shifted place.
function removeAttached(item, comment) {
    const earlier = item.relations.map((r, at) => (r.rel === 'AttachedFile' && isObject(r.attributes) && r.attributes.comment === comment ? at : -1))
        .filter((at) => at >= 0);
    if (earlier.length > 0 && item.rev === undefined) return { why: 'the item read answered no revision, so no relation was removed' };
    const operations = earlier.length > 0 ? [{ op: 'test', path: '/rev', value: item.rev }] : [];
    for (const at of earlier.reverse()) operations.push({ op: 'remove', path: '/relations/' + at });
    return { operations };
}

// An attach's own work on the run's route: the file's bytes uploaded and
// read back, then, unless `--check-only`, one patch document that swaps each
// relation carrying the label for the new one, then the build. For the QA
// test guide the same patch document sets the item's tags to the tags the
// item read answered with QA_TAG added, where no tag, trimmed, equals it
// without regard to case. It removes no tag: the document first tests the
// revision that read saw, so a tag another writer added since refuses the
// whole document rather than being lost. A failed upload, read-back or item
// read adds no relation and runs no build.
async function attachFile(a, route, item, plan, bytes) {
    try {
        const upload = await uploadBytes(route, path.basename(a.file), bytes);
        if (upload.why !== undefined) return owed(a, 'the file was not uploaded: ' + upload.why);
        const back = await readBack(route, upload.url, bytes);
        if (back.why !== undefined) return owed(a, back.why + ', so no relation was added');
        if (a['check-only']) return result(0, 'board: ok attach', 'the file was uploaded and read back unchanged, and no relation was added');
        const read = await readItem(route, item.id);
        if (read === null) return owed(a, 'the file was uploaded and read back, and the item read failed, so no relation was added');
        const removes = removeAttached(read, a.label);
        if (removes.why !== undefined) return owed(a, removes.why);
        const operations = removes.operations;
        if (a.label === QA_GUIDE_LABEL && !read.tags.some((t) => t.toLowerCase() === QA_TAG.toLowerCase())) {
            if (read.rev === undefined) return owed(a, 'the item read answered no revision, so no tag was set and no relation was added');
            if (operations.length === 0) operations.push({ op: 'test', path: '/rev', value: read.rev });
            operations.push({ op: 'add', path: '/fields/System.Tags', value: read.tags.concat(QA_TAG).join('; ') });
        }
        operations.push({ op: 'add', path: '/relations/-', value: { rel: 'AttachedFile', url: upload.url, attributes: { comment: a.label } } });
        const sent = await patchItem(route, item.id, operations);
        if (sent.why !== undefined) return owed(a, 'the relation was not added: ' + sent.why);
        const built = await build(plan, route.board, item.id, a, route.deps, route);
        return built.why === undefined
            ? result(0, 'board: ok attach', 'the file was attached as ' + a.label + ' and the item was built from the plan')
            : result(3, 'board: owed sync', 'the file was attached as ' + a.label + ' and the build failed: ' + built.why);
    } catch {
        return owed(a, 'the attach failed on an error of its own');
    }
}

// The pull request link `link` adds: the item read, then a patch document
// holding the Hyperlink relation alone, sent only where the item lacks it,
// on the run's route. Answers {} or { why }.
async function linkItem(route, id, address) {
    try {
        if (route.token === undefined) route.token = accessToken(route.deps);
        if (route.token === null) return { why: 'the token call failed' };
        const item = await readItem(route, id);
        if (item === null) return { why: 'the item read failed' };
        const link = pullRequestLink(item, address);
        return link === null ? {} : await patchItem(route, id, [link]);
    } catch {
        return { why: 'the link failed on an error of its own' };
    }
}

// -------------------------------------------------------------------- verbs --

// Create's steps on a plan: the item where the machine has a board, else
// `none`, else `owed <board>` where the board read or the create call failed.
// Where the record names a lane, the board is read for its row field before
// the create, and a failed read makes no create call. An item the create made
// is then placed by placeItem, after the header line is written unless
// `print`, and a placement that does not hold leaves the create standing.
// Answers { value, why, placing }: the value written, the reason the create
// failed where it did, and the reason the placement did not hold where it
// did not.
function makeItem(plan, machine, deps, a) {
    let value;
    let made = null;
    let from = null;
    let read = {};
    let why = 'the create call failed';
    if (machine.board === null) {
        value = 'none';
    } else {
        const title = itemTitle(plan, a);
        // Every percent-escape in the address is decoded first, a reserved one
        // such as `%2F` or `%26` among them, so a `%20` reaches the board as a
        // space rather than as ` percent20`. An address holding a malformed
        // escape goes as given. Either way boardText makes the text pass
        // AZ_TEXT.
        let link = a.link;
        if (link !== undefined) {
            try {
                link = decodeURIComponent(link);
            } catch { /* not a well-formed escape: the address as given */ }
        }
        const description = boardText([path.basename(plan.file), a.repo, link].filter((p) => p !== undefined).join(' '), COMMENT_CAP);
        read = title === '' || machine.board.lane === undefined ? {} : laneField(deps, machine.board);
        if (read.why !== undefined) why = read.why;
        const created = title === '' || read.why !== undefined ? null : createItem(deps, machine.board, title, description, read.field);
        made = created === null ? null : created.id;
        from = created === null ? null : created.state;
        value = made === null ? 'owed ' + machine.board.name : machine.board.name + ' ' + made;
    }
    if (!a.print) writeItem(plan, value);
    // The header line is written before the placement, so a run cut short
    // while placing still records the item it made.
    const placing = made === null ? undefined : placeItem(deps, machine.board, made, read.field, from);
    return { value, why, placing };
}

// A run's answer with the reason a placement did not hold added to its one
// reason line, or the answer as given where the placement held.
const withPlacing = (out, placing) => (placing === undefined ? out : { ...out, reason: out.reason + '; ' + placing });

// An item's title: the plan's heading, or with an area word `<WORD>: ` and
// the --title words where given, else the heading. It is '' where those words
// or that heading hold nothing once made board text.
function itemTitle(plan, a) {
    const words = a.area !== undefined && a.title !== undefined ? a.title : plan.title;
    if (boardText(words, TITLE_CAP) === '') return '';
    return sentTitle(a.area, words);
}

// The answer for a plan reading `owed` before create's steps, or null where
// they go ahead: on a machine with no board the line is left as it stands,
// and an owed line naming another board is foreign.
function owedElsewhere(item, machine) {
    if (item.kind !== 'owed') return null;
    if (machine.board === null) return noneLine('the machine has no board, so the owed line is left as it stands', machine.fault);
    if (item.board !== machine.board.name) {
        return result(2, 'board: foreign ' + item.board, 'the item is owed on another machine\'s board, so nothing was called');
    }
    return null;
}

async function create(a, deps) {
    const plan = readPlan(a.path);
    if (plan === null) return usage('the plan cannot be read');
    if (plan.item.kind === 'malformed') return usage('the plan\'s Board Item line is not of the header\'s form');
    if (plan.item.kind === 'none') return noneLine('the plan\'s line reads none');
    if (plan.item.kind === 'board') return result(0, 'board: ok create', 'the plan already names an item, so nothing changed');
    const machine = machineBoard(deps);
    if (machine.unanswered) return unansweredLine(a, machine);
    const held = owedElsewhere(plan.item, machine);
    // On a machine with no board the owed line stands, so it is the header
    // line `--print` prints.
    if (held !== null && a.print && machine.board === null) return result(0, plan.lines[plan.item.at], held.reason, { fault: machine.fault });
    if (held !== null) return held;
    if (plan.title === null) return usage('the plan has no # title above its first ## heading');
    const { value, why, placing } = makeItem(plan, machine, deps, a);
    const failed = value.startsWith('owed');
    const code = failed ? 3 : 0;
    const reason = value === 'none' ? 'the machine has no board' : failed ? why : 'the item was created';
    if (a.print && !failed && value !== 'none') {
        // The item exists, so the header line printed stands at exit 0 whatever
        // the build answers: an exit 3 here would lead the caller to create a
        // second item. A failed build is named in the reason.
        const builtNew = await build(plan, machine.board, itemValue(value).id, a, deps);
        return withPlacing(result(0, 'Board Item: ' + value, builtNew.why === undefined ? reason : reason + ', and its build failed: ' + builtNew.why), placing);
    }
    if (a.print) return result(code, 'Board Item: ' + value, reason, value === 'none' ? { fault: machine.fault } : {});
    if (value === 'none') return noneLine(reason, machine.fault);
    if (failed) return owed(a, reason);
    const built = await build(plan, machine.board, itemValue(value).id, a, deps);
    return withPlacing(built.why === undefined ? result(0, 'board: ok create', reason) : result(3, 'board: owed sync', 'the item was created and its build failed: ' + built.why), placing);
}

// A line of a switched-off feature's item's description as the board is sent
// it, less its escaping. Each line is cut on its own, so a long on-when text
// never cuts the `Plan:` or the `By:` line off.
const offText = (label, text) => boardText(label + ': ' + text, COMMENT_CAP);

// The part of a text that az answers as it was sent, on a machine whose code
// page is not a double-byte one: its ASCII characters, runs of spaces read as
// one.
const asciiKey = (text) => text.replace(/[^\x20-\x7e]/g, '').replace(/ +/g, ' ').trim();

// `hold`: an item for each feature the plan's Shipped Off section names. The
// list is read before each create, so no create runs on a board the script did
// not read.
function holdFeatures(a, deps) {
    const plan = readPlan(a.path);
    if (plan === null) return usage('the plan cannot be read');
    const off = shippedOff(plan.lines);
    if (off.faults.length > 0) return usage('line ' + (off.faults[0].index + 1) + ' of the plan: ' + off.faults[0].why);
    const features = off.features.map((f) => ({ ...f, title: boardText(f.feature, TITLE_CAP) }));
    const titles = features.map((f) => asciiKey(f.title).toLowerCase());
    const clash = titles.findIndex((t, i) => !/[a-z0-9]/.test(t) || titles.indexOf(t) !== i);
    if (clash >= 0) return usage('the feature ' + neutralize(features[clash].feature) + ' has no ASCII letter or digit, or has the ASCII characters of a feature above it, so its item could not be told apart');
    if (features.length === 0) return result(0, 'board: ok hold', 'the plan names no feature it ships switched off');
    const item = plan.item;
    if (item.kind === 'malformed') return usage('the plan\'s Board Item line is not of the header\'s form');
    if (item.kind === 'none') return noneLine('the line reads none');
    const machine = machineBoard(deps);
    if (machine.unanswered) return unansweredLine(a, machine);
    const board = machine.board;
    const elsewhere = owedElsewhere(item, machine);
    if (elsewhere !== null) return elsewhere;
    if (board === null) return noneLine('the machine has no board, so nothing was called', machine.fault);
    if (item.kind !== 'board') return owed(a, 'the plan names no item yet, and its own item comes first');
    if (item.board !== board.name) return result(2, 'board: foreign ' + item.board, 'the plan\'s item is not on this machine\'s board, so nothing was called');
    const planLine = offText('Plan', path.basename(plan.file));
    const planKey = asciiKey(planLine);
    const repo = neutralize(whereParts(plan, a, deps).repo) || 'not known';
    const lines = [];
    const failed = [];
    const placings = [];
    for (const f of features) {
        const name = neutralize(f.feature);
        const items = offItems(deps, board);
        const found = items === null ? undefined : items.find((i) => asciiKey(i.title) === asciiKey(f.title) && i.lines.some((l) => asciiKey(l) === planKey));
        if (found !== undefined) {
            lines.push(board.name + ' ' + found.id + ' | found ' + boardText(found.state, STATE_SHOWN_CAP) + ' | ' + name);
            continue;
        }
        const read = items === null ? { why: 'the list read failed' } : board.lane === undefined ? {} : laneField(deps, board);
        const description = [planLine, offText('Repository', repo), offText('Plan item', item.board + ' ' + item.id), offText('Why', f.why),
            offText('Switch', f.switch), offText('On when', f.when), offText('Read by', f.reader), offText('By', f.by)].map(escapeHtml).join('<br>');
        const created = read.why !== undefined ? null : createItem(deps, board, f.title, description, read.field, OFF_TAG);
        if (created === null) {
            lines.push('none | failed | ' + name);
            failed.push(name + ': ' + (read.why || 'the create call failed'));
            continue;
        }
        lines.push(board.name + ' ' + created.id + ' | made | ' + name);
        const placing = placeItem(deps, board, created.id, read.field, created.state);
        if (placing !== undefined) placings.push(name + ': ' + placing);
    }
    const out = failed.length > 0 ? owed(a, 'not made: ' + failed.join('; ')) : result(0, 'board: ok hold', 'each feature has its item');
    return { ...withPlacing(out, placings.length > 0 ? placings.join('; ') : undefined), lines };
}

// `held`: the open items of the switched-off features on the machine's board.
// `deps.now`, where given, is the time the ages and the late mark are read at.
function listHeld(a, deps) {
    const machine = machineBoard(deps);
    if (machine.unanswered) return unansweredLine(a, machine);
    const board = machine.board;
    if (board === null) return noneLine('the machine has no board', machine.fault);
    const items = offItems(deps, board);
    if (items === null) return owed(a, 'the list read failed');
    const states = typeStates(deps, board);
    if (states === null) return owed(a, 'the states read failed');
    const category = new Map(states.map((s) => [s.name, s.category]));
    const strange = items.find((i) => !category.has(i.state));
    if (strange !== undefined) return owed(a, 'the state of the item ' + strange.id + ' is not one of its type\'s states');
    const now = deps.now || new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const lines = items.filter((i) => OPEN_CATEGORIES.includes(category.get(i.state))).map((i) => {
        const by = i.lines.map((l) => /^By: (\d{4}-\d{2}-\d{2})$/.exec(l)).find((m) => m !== null);
        const date = by === undefined ? 'unknown' : by[1] + (by[1] < today ? ' late' : '');
        const days = Math.max(0, Math.floor((now - i.created) / DAY_MS));
        return board.name + ' ' + i.id + ' | ' + days + ' days | by ' + date + ' | ' + neutralize(i.title);
    });
    return result(0, 'board: ok held', 'the list was read', { lines });
}

async function act(a, deps) {
    let plan = null;
    let item;
    if (a.item !== undefined) {
        item = itemValue(a.item);
        if (item.kind === 'malformed' || item.kind === 'owed') return usage('--item is not "<board> <id>"');
    } else {
        plan = readPlan(a.path);
        if (plan === null) return usage('the plan cannot be read');
        item = plan.item;
        if (item.kind === 'malformed') return usage('the plan\'s Board Item line is not of the header\'s form');
        if (a.verb === 'move' && a.to === 'reopened' && plan.abandoned) return usage('an abandoned plan is not reopened');
    }
    // A note is read and checked before any call, so a note that may not go
    // starts none.
    const note = runNote(a, plan);
    if (note.why !== undefined) return usage(note.why);
    // An attach's plan and file are checked, and the file read, before any
    // call, so a file that may not go starts none.
    let pack = {};
    if (a.verb === 'attach') {
        // Each label needs its own mark: the QA test guide the QA Review mark,
        // and each pack label the Feature Pack mark, neither standing in for
        // the other.
        if (!a['check-only'] && a.label === QA_GUIDE_LABEL && !plan.qaReview) return usage('attach --label ' + QA_GUIDE_LABEL + ' takes a plan whose header reads ' + QA_REVIEW_YES);
        if (!a['check-only'] && a.label !== QA_GUIDE_LABEL && !plan.featurePack) return usage('attach takes a plan whose header reads ' + FEATURE_PACK_YES);
        if (a['check-only'] && (item.kind === 'absent' || item.kind === 'owed')) return usage('attach --check-only takes a plan that names its item, and creates none');
        pack = readPackFile(a.file, a, plan);
        if (pack.why !== undefined) return usage(pack.why);
    }
    if (item.kind === 'none') return noneLine('the line reads none');
    if (a.verb === 'check' && item.kind === 'absent') return result(1, 'board: behind none', 'the plan has no Board Item line');
    if (a.verb === 'move' && a.to === 'abandoned' && item.kind === 'absent') {
        writeItem(plan, 'none');
        return noneLine('an abandoned plan with no line takes none');
    }
    // An item not yet made is behind every end word, so a move to one with no
    // note is refused before any call.
    if (a.verb === 'move' && END_WORDS.includes(a.to) && note.html === undefined && (item.kind === 'absent' || item.kind === 'owed')) {
        return usage('a move to ' + a.to + ' on a plan path takes --notes');
    }
    const machine = machineBoard(deps);
    if (machine.unanswered) return unansweredLine(a, machine);
    // An owed line on another board is foreign and one on a machine with no
    // board is none; only one naming this machine's board is still owed.
    if (a.verb === 'check' && item.kind === 'owed') return owedElsewhere(item, machine) || owed(a, 'the plan\'s item is still owed');
    // Every request of the run goes on this one route, so the run asks for
    // its token once.
    const route = { deps, board: machine.board, token: undefined };
    if (item.kind === 'board') {
        if (machine.board === null) return noneLine('the machine has no board, so nothing was called', machine.fault);
        if (item.board !== machine.board.name) {
            return result(2, 'board: foreign ' + item.board, 'the item is not on this machine\'s board, so nothing was called');
        }
    } else {
        const held = owedElsewhere(item, machine);
        if (held !== null) return held;
        if (plan.title === null) return usage('the plan has no # title above its first ## heading');
        const made = makeItem(plan, machine, deps, { area: a.area, title: a.title, repo: a.repo });
        if (made.value === 'none') return noneLine('the machine has no board', machine.fault);
        if (made.value.startsWith('owed')) return owed(a, made.why);
        item = itemValue(made.value);
        // As create does, the new item is built before the verb's own work,
        // which runs whatever the build answers. A sync, a section comment and
        // a move with its final note build in their own work, so the item is
        // built once. A link's build carries its address, so the build's one
        // patch adds the pull request link and the link finds it there. A
        // failed build is the owed sync line at exit 3 where the verb's work
        // answered code 0.
        // Where the work failed too, the work's own line and code stand, its
        // reason naming the failed build, since the coordinator runs again
        // only the verb a line names, and the next section close or ending
        // builds the item in any case.
        const buildsInWork = a.verb === 'sync' || a.verb === 'attach' || (a.verb === 'comment' && a.section !== undefined) || (a.verb === 'move' && note.html !== undefined);
        if (!buildsInWork) {
            const built = await build(plan, machine.board, item.id, a.verb === 'link' ? { ...a, link: a.text } : a, deps, route);
            const done = await actOn(a, route, item, plan, note, pack);
            if (built.why === undefined) return withPlacing(done, made.placing);
            if (done.code === 0) {
                return withPlacing(result(3, 'board: owed sync', 'the item ' + made.value + ' was created and its build failed: ' + built.why
                    + '; the ' + verbWords(a) + ' answered: ' + done.reason), made.placing);
            }
            return withPlacing(result(done.code, done.line, done.reason + '; the new item ' + made.value + ' was created and its build failed: ' + built.why), made.placing);
        }
        // An attach builds only after its relation is added, so an attach that
        // failed leaves the item this run created unbuilt, and its reason names
        // that item.
        if (a.verb === 'attach') {
            const done = await actOn(a, route, item, plan, note, pack);
            return withPlacing(done.code === 0 ? done : result(done.code, done.line, done.reason + '; the new item ' + made.value + ' was created by this run'), made.placing);
        }
        return withPlacing(await actOn(a, route, item, plan, note, pack), made.placing);
    }
    return actOn(a, route, item, plan, note, pack);
}

// The verb's own work on an item of the machine's board, its requests on the
// run's `route`. `note` is the run's checked note, { html } or {}, and `pack`
// an attach's checked file, { bytes } or {}.
async function actOn(a, route, item, plan, note, pack) {
    const { deps, board } = route;
    if (a.verb === 'attach') return attachFile(a, route, item, plan, pack.bytes);
    if (a.verb === 'sync') {
        const built = await build(plan, board, item.id, a, deps, route);
        return built.why === undefined ? result(0, 'board: ok sync', 'the item was built from the plan') : owed(a, built.why);
    }
    // A note goes as the item's comment in a patch document on the request
    // route, and a section note's build follows it on the same route.
    if (a.verb === 'comment' && note.html !== undefined) {
        const sent = await patchItem(route, item.id, [{ op: 'add', path: '/fields/System.History', value: note.html }]);
        if (sent.why !== undefined) return owed(a, 'the comment was not added: ' + sent.why);
        if (a.section === undefined) return result(0, 'board: ok comment', 'the comment was added');
        const built = await build(plan, board, item.id, a, deps, route);
        return built.why === undefined
            ? result(0, 'board: ok comment', 'the comment was added and the item was built from the plan')
            : result(3, 'board: owed sync', 'the comment was added and the build failed: ' + built.why);
    }
    if (a.verb === 'link' || a.verb === 'comment') {
        const text = boardText(a.text, COMMENT_CAP);
        // The relation goes first and the comment only after it, so a run that
        // is owed adds each once when run again.
        if (a.verb === 'link') {
            const linked = await linkItem(route, item.id, a.text);
            if (linked.why !== undefined) return owed(a, 'the pull request link was not added, so no comment was sent: ' + linked.why);
            return updateItem(deps, board, item.id, ['--discussion', text])
                ? result(0, 'board: ok link', 'the pull request link and the comment were added')
                : owed(a, 'the pull request link was added and the comment call failed');
        }
        return updateItem(deps, board, item.id, ['--discussion', text])
            ? result(0, 'board: ok ' + a.verb, 'the comment was added')
            : owed(a, 'the comment call failed');
    }
    const read = itemState(deps, board, item.id);
    if (read === null) return owed(a, 'the item read failed');
    if (a.verb === 'unhold' && !read.off) return usage('the item does not carry the tag ' + OFF_TAG + ', so nothing was changed');
    const state = read.state;
    const states = typeStates(deps, board);
    if (states === null) return owed(a, 'the states read failed');
    const now = states.find((s) => s.name === state);
    if (!now) return owed(a, 'the item\'s state is not one of its type\'s states');
    const word = a.verb === 'move' ? a.to : a.verb === 'unhold' ? 'landed' : a.expect;
    const target = targetState(states, word);
    if (target === null) return owed(a, 'the type has no state for ' + word);
    // A reopened item is in the InProgress category, and the rank rule is not
    // read for it: a reopened move goes back, and only from Completed.
    const reached = word === 'reopened' ? now.category === target.category : ORDER[now.category] >= ORDER[target.category];
    if (a.verb === 'check') {
        if (reached) return result(0, 'board: ok check', 'the item is at or past ' + word);
        return result(1, 'board: behind ' + item.id + ' ' + boardText(state, STATE_SHOWN_CAP), 'the item is behind ' + word);
    }
    if (word === 'reopened' && now.category !== REOPENED_FROM) {
        return result(0, 'board: ok move reopened', 'the item is not in the Completed category, so nothing was called');
    }
    if (word !== 'reopened' && reached) return result(0, 'board: ok ' + verbWords(a), 'the item is at or past ' + word + ', so nothing was called');
    if (END_WORDS.includes(word) && plan !== null && note.html === undefined) {
        return usage('the item is behind ' + word + ', and a move to it on a plan path takes --notes');
    }
    // The final note and the state go in one patch document, so the item
    // never reads closed without its note, then the build runs on the same
    // route.
    if (note.html !== undefined) {
        const sent = await patchItem(route, item.id, [{ op: 'add', path: '/fields/System.History', value: note.html },
            { op: 'add', path: '/fields/System.State', value: target.name }]);
        if (sent.why !== undefined) return owed(a, 'the final note and the move were not sent: ' + sent.why);
        const built = await build(plan, board, item.id, a, deps, route);
        return built.why === undefined
            ? result(0, 'board: ok move ' + word, 'the item moved with its final note and was built from the plan')
            : result(3, 'board: owed sync', 'the item moved with its final note and the build failed: ' + built.why);
    }
    const comment = a.verb === 'unhold' ? boardText(UNHOLD_COMMENT[a.to] + a.text, COMMENT_CAP)
        : word === 'reopened' ? boardText('Plan reopened: ' + a.text, COMMENT_CAP) : 'Plan ' + word;
    return updateItem(deps, board, item.id, ['--state', target.name, '--discussion', comment])
        ? result(0, 'board: ok ' + verbWords(a), 'the item moved')
        : owed(a, 'the move call failed');
}

// One run, answering { code, line, reason, fault, lines }, `lines` the lines
// `hold` and `held` print above `line`. `deps` holds `az` (a
// runner or null), `request` (the HTTPS sender), `git` (a git read, or absent
// where none is made), `read` (the record reader) and `host` (the lowercased
// hostname).
async function run(argv, deps) {
    const a = parseArgs(argv);
    if (a.fault) return usage(a.fault);
    if (a.verb === 'resolve') {
        const machine = machineBoard(deps);
        if (machine.unanswered) return unansweredLine(a, machine);
        return machine.board === null
            ? noneLine('the machine has no board', machine.fault)
            : result(0, 'board: ' + machine.board.name, 'the machine\'s board');
    }
    if (a.verb === 'held') return listHeld(a, deps);
    if (a.path !== undefined && isLink(a.path)) return usage('the plan path is a symbolic link');
    if (a.verb === 'create') return create(a, deps);
    if (a.verb === 'hold') return holdFeatures(a, deps);
    return act(a, deps);
}

module.exports = { run, machineBoard, MEMQ_SAYS, azRunner, memqReader, boardRequest, AZ_TEXT, STATES_AREA, STATES_RESOURCE, TITLE_CAP, COMMENT_CAP, SECTION_LABELS, FINAL_LABELS, FEATURE_PACK_KEY, FEATURE_PACK_YES };

if (require.main === module) {
    const argv = process.argv.slice(2);
    const failed = () => {
        const a = parseArgs(argv);
        return a.fault ? usage(a.fault) : owed(a, 'the run failed on an error of its own');
    };
    let running;
    try {
        running = run(argv, { az: azRunner(), request: httpsSender(), git: gitOutput, read: memqReader(), host: os.hostname().toLowerCase() });
    } catch {
        running = Promise.resolve(failed());
    }
    running.catch(failed).then((out) => {
        const f = out.fault;
        const why = f ? ' (' + f.record + ' record' + (f.line ? ', ' + f.line + ' line' : '') + ': ' + f.why + ')' : '';
        process.stderr.write('board-item: ' + out.reason + why + '\n');
        process.stdout.write((out.lines || []).concat(out.line).join('\n') + '\n');
        process.exitCode = out.code;
    });
}
