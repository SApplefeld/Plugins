#!/usr/bin/env node
// plan-contract: reads plan documents against the plan-doc machine contract,
// the table in skills/curating-docs/SKILL.md's "Plan Doc Machine Contract"
// section. `plan-contract.js <path>...` reads each path as given, with no glob
// expansion of its own, and prints one line per fault:
//
//   <path>:<line>: <fault>
//
// or, where no document holds a fault, one line:
//
//   plan-contract: <n> documents, 0 faults
//
// Each fault names the contract row it breaks. A path that cannot be read is a
// fault at line 0. Lines split on \r?\n, so a CRLF checkout reads as an LF one,
// and a leading byte-order mark is dropped, as the engine drops it.
//
// The header is the lines above the first line opening `##`, where the
// engine's Status read stops, so `##Notes` and `### Aside` end it too. A
// document is a spec where its file name's content type, the token between
// the last `_` and `_v`, reads `spec`, as in `claude-kit_x_spec_v1.md`. The
// header rows bind a spec alone, since the engine parks any other document by
// design. The block rows bind wherever their block's heading appears.
//
// The faults, one per row read in its failing direction:
//   Status header: a spec with no `Status:` line or one with no value, or a
//     value opening with `Complete` that is not exactly `Complete`, trimmed
//     and in any case.
//   Commit Model header: a spec with no `Commit Model:` line, or a value
//     opening with none of `Commit-and-Push`, `Branch-and-PR` and
//     `Review-Only`, in any case.
//   Board Item header: a spec whose first `Board Item:` line is not
//     `Board Item: ` followed by exactly `none`, `owed <board>` or
//     `<board> <id>`, or a second `Board Item:` line in the header. A board
//     name is 1 to 16 letters and digits, and an id is 1 to 10 digits with no
//     leading zero, the forms plugins/grimoire/scripts/board-item.js reads.
//     An absent line is no fault. The engine does not read this line, so it
//     is the kit's own row and no row of the contract table names it.
//   Feature Pack header: a spec whose first `Feature Pack:` line is not
//     `Feature Pack: ` followed by exactly `yes` or `no`, or a second
//     `Feature Pack:` line in the header, or a header line whose key reads
//     `Feature Pack:` in another case, such as `feature pack:`. An absent
//     line reads as `no` and is no fault. Like Board Item, it is the kit's own
//     row, which the engine does not read.
//   QA Review header: the same three faults for the `QA Review:` line, whose
//     two values are also exactly `yes` or `no`, and another kit-own row.
//   QA Review section: a spec whose one `QA Review:` line reads exactly
//     `QA Review: yes` and that holds no line reading exactly `## QA Review`,
//     the section a tester's checks are written in. The fault names the
//     `QA Review:` line. A `## QA Review` section under a line reading `no`
//     is no fault.
//   Shipped Off section: a spec with a second line reading exactly
//     `## Shipped Off` above its Chapters block, or a feature line of the
//     first such section, a line opening `- `, that is not SHIPPED_OFF_FORM:
//     six parts split on ` | `, the last five opening with their labels as
//     spelled there, each holding text, and the last a real calendar date. The
//     why: part opens with `cannot undo`, `outside` or `not ready`, in any
//     case, then a comma and the reason, so a feature is off only for one of
//     those three. A feature name a line above already holds, in any case, is
//     a fault too. Any other line of the section is prose and is not read. The
//     section names each feature the plan ships switched off, and an absent
//     one is no fault. It is the kit's own row, which the engine does not read.
//   Shipped Off heading: a spec with a heading above its Chapters block that
//     opens with the words Shipped Off and is not exactly `## Shipped Off`: in
//     another case, at another level, with a hyphen between the words, or with
//     a trailing space or trailing text. No feature under it is read. A
//     heading holding the words after other text is no fault, nor is one whose
//     Off runs on into a longer word or a hyphen, such as Offline or Off-Peak.
//     This checker alone reads the row, and shippedOff does not.
//   Needs pull request: a spec with a line opening `Needs pull request:` above
//     its Chapters block that does not sit between the Sections of Work
//     heading and the first section heading, the one place the start walk in
//     skills/executing-work/references/starting.md reads it. An absent line is
//     no fault. It is the kit's own row, which the engine does not read.
//   Sections of Work heading: a spec with no line reading exactly
//     `## Sections of Work`, a line opening with it that carries more text,
//     or a block holding no `### N.` heading.
//   Section heading: a `###` heading inside the block that is not
//     `### N. <Title>`, a `### N.` heading outside the block, or numbers that
//     do not run 1, 2, 3 in order with no gap or repeat.
//   Section model line: a section with no `Model:` line before the next `###`
//     or `##` heading, a first `Model:` value that trimmed and case-folded is
//     none of `haiku`, `sonnet`, `opus` and `fable`. Where the section has no
//     such line and its heading line itself carries `Model:`, the fault names
//     the heading-line form.
//   Chapters heading: a line opening `## Chapters` that carries more text.
//   Chapter heading: a `### Chapter N` heading outside the Chapters block.
//   Chapter completed line: a Chapter with no `Completed:` line, or a first
//     value that registers no section: it neither opens with a section's
//     number and a period or a space nor equals a section's title exactly.
//     A value carrying `finishing` in any case, or opening with `none`, is
//     exempt, those being the finishing and the abandoned Chapter's forms.
//
// A block is the engine's: the lines after its heading up to the next line
// opening `##`, whitespace and text, and only the first heading of a block's
// name opens it. The four heading literals are the board card's, the forms
// plugins/personas/hooks/plan-record.ts reads. They are exported with the
// block heading and the header end, so the test pins all six against that
// file. The two Board Item value forms are exported too, and the test pins
// them against board-item.js's own literals. The Feature Pack key and the QA
// Review key, each with its any-case form, are exported for board-item.js,
// which reads both marks by them. The Feature Pack values are exported for the
// test, which checks the key board-item.js exports and that `yes` is among
// them. SHIPPED_OFF_FORM and shippedOff, the form of a feature line and its
// reader, are exported for board-item.js, whose `hold` works each feature
// line by them. The script reads only: it writes no file, spawns nothing and
// reads no git state.
//
// Exit codes:
//   0  no fault, and the summary line printed
//   1  at least one fault, each on its own line
//   2  no path was given, with the usage on stderr

'use strict';

const fs = require('fs');

const SECTIONS_HEADING = /^##\s+Sections of Work\s*$/;
const CHAPTERS_HEADING = /^##\s+Chapters\s*$/;
const CHAPTER_HEADING = /^###\s+Chapter\s+(\d+)/;
const SECTION_HEADING = /^###\s+(\d+)\.\s+(.*)$/;

// The block heading, the card's /^##\s+.+$/ in plan-record.ts's linear form,
// which accepts the same lines without backtracking over a whitespace run.
const TERMINATORS = '\\r' + String.fromCharCode(0x2028) + String.fromCharCode(0x2029);
const NON_TERMINATOR = `[^${TERMINATORS}]`;
const BLOCK_HEADING = new RegExp(`^##(?:\\s${NON_TERMINATOR}|\\s*[${TERMINATORS}]${NON_TERMINATOR})${NON_TERMINATOR}*$`);

const HEADER_END = /^##/;
const STATUS_LINE = /^status:(.*)$/i;
const COMMIT_MODELS = ['commit-and-push', 'branch-and-pr', 'review-only'];
const MODELS = ['haiku', 'sonnet', 'opus', 'fable'];
// The Board Item line's key and its two valued forms, as the board script
// writes and reads them. The third form is the bare value `none`.
const BOARD_ITEM_KEY = 'Board Item:';
const ITEM_VALUE = /^([A-Za-z0-9]{1,16}) ([1-9][0-9]{0,9})$/;
const OWED_VALUE = /^owed ([A-Za-z0-9]{1,16})$/;
// The two values a mark line takes.
const MARK_VALUES = ['yes', 'no'];
// The Feature Pack line's key and its two values. The line marks a plan whose
// finish writes the documentation pack.
const FEATURE_PACK_KEY = 'Feature Pack:';
const FEATURE_PACK_VALUES = MARK_VALUES;
// The Feature Pack key in any case, so a line the exact key misses still faults.
const FEATURE_PACK_ANY_CASE = /^feature pack:/i;
// The QA Review line's key, in exact and any case, with the same two values.
// The line marks a plan with parts a person can test by hand, whose finish
// writes a QA test guide, and `yes` needs the plan's `## QA Review` section.
const QA_REVIEW_KEY = 'QA Review:';
const QA_REVIEW_ANY_CASE = /^qa review:/i;
const QA_REVIEW_SECTION = /^## QA Review$/;
// The section naming the features a plan ships switched off, the form of its
// feature lines, and the labels that open the parts after the feature's name.
const SHIPPED_OFF_HEADING = /^## Shipped Off$/;
// A heading that opens with the section's words, the exact one among them. A
// word that only begins with Off, such as Offline or Off-Peak, is not one.
const SHIPPED_OFF_NEAR = /^#{1,6}\s+shipped[\s-]+off(?![\w-])/i;
const SHIPPED_OFF_FORM = '- <feature> | why: <cannot undo, outside or not ready>, <the reason> | switch: <the setting or flag> | on when: <what ends the reason> | read by: <who> | by: YYYY-MM-DD';
const SHIPPED_OFF_LABELS = ['why:', 'switch:', 'on when:', 'read by:', 'by:'];
// The phrases that may open a why: part, and the opening each makes, a phrase
// with a comma straight after it and then text.
const SHIPPED_OFF_PHRASES = ['cannot undo', 'outside', 'not ready'];
const SHIPPED_OFF_WHY = new RegExp('^(?:' + SHIPPED_OFF_PHRASES.join('|') + '),\\s*\\S', 'i');
// The line naming the pull requests a plan needs landed before its start.
const NEEDS_KEY = 'Needs pull request:';
// The line that ends a section's search for its Model: line.
const SECTION_END = /^###?\s/;

// The content type in a file name, the token between the last `_` and `_v`.
function contentType(relPath) {
    const name = String(relPath || '').split(/[\\/]/).pop();
    const m = /_([^_]*)_v[^_]*$/.exec(name);
    return m ? m[1] : null;
}

// The faults of one yes-or-no mark line in a spec's header, sent to `fault`:
// a header line spelling `key` in another case, a first line that is not
// `key`, one space and exactly yes or no, and each later line. `row` names the
// contract row and `gets` what the mark gives the plan. Answers { at, yes },
// `at` the first line's index and `yes` true where the header holds no fault
// of this mark and that line reads yes.
function markFaults(header, row, key, anyCase, gets, fault) {
    const marks = [];
    let otherCase = false;
    header.forEach((l, i) => {
        if (l.startsWith(key)) {
            marks.push(i);
        } else if (anyCase.test(l)) {
            otherCase = true;
            fault(i, row + ' header row: the line "' + l + '" spells its key in another case, and the key must be spelled exactly ' + key + ', so a later step reads the plan as having no mark.');
        }
    });
    if (marks.length === 0) return { at: -1, yes: false };
    const line = header[marks[0]];
    const value = line.slice(key.length + 1);
    const wellFormed = line.startsWith(key + ' ') && MARK_VALUES.includes(value);
    if (!wellFormed) {
        fault(marks[0], row + ' header row: the line "' + line + '" is not ' + key + ', one space and exactly yes or no, so a later step cannot tell whether the plan gets ' + gets + '.');
    }
    for (const at of marks.slice(1)) {
        fault(at, row + ' header row: this is a second ' + key + ' line in the header, after the one on line ' + (marks[0] + 1) + ', so the mark reads two ways.');
    }
    return { at: marks[0], yes: wellFormed && value === 'yes' && marks.length === 1 && !otherCase };
}

// Whether a value is a calendar date written YYYY-MM-DD.
function isDate(value) {
    const time = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value + 'T00:00:00Z') : NaN;
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

// The features a plan's lines name as shipped switched off, read from the
// first Shipped Off section above the Chapters block, as { features, faults }:
// each feature { feature, why, switch, when, reader, by }, its `why` the why:
// part as written, and each fault { index, why }, `index` the line's place in
// `lines` and its `why` the fault's sentence.
function shippedOff(lines) {
    const features = [];
    const faults = [];
    const chapters = lines.findIndex((l) => CHAPTERS_HEADING.test(l));
    const above = chapters < 0 ? lines : lines.slice(0, chapters);
    const first = above.findIndex((l) => SHIPPED_OFF_HEADING.test(l));
    if (first < 0) return { features, faults };
    const next = above.findIndex((l, i) => i > first && BLOCK_HEADING.test(l));
    const end = next < 0 ? above.length : next;
    for (let i = first + 1; i < end; i++) {
        if (!above[i].startsWith('- ')) continue;
        const parts = above[i].slice(2).split(' | ');
        const values = parts.map((part, k) => {
            const label = k === 0 ? '' : SHIPPED_OFF_LABELS[k - 1] + ' ';
            return part.startsWith(label) ? part.slice(label.length).trim() : '';
        });
        const [feature, reason, setting, when, reader, by] = values;
        if (parts.length !== SHIPPED_OFF_LABELS.length + 1 || values.includes('')) {
            faults.push({ index: i, why: 'the feature line is not of the form ' + SHIPPED_OFF_FORM + ' with text in each part' });
        } else if (!SHIPPED_OFF_WHY.test(reason)) {
            faults.push({ index: i, why: 'the feature line\'s why: part does not open with one of ' + SHIPPED_OFF_PHRASES.join(', ') + ', then a comma and the reason' });
        } else if (!isDate(by)) {
            faults.push({ index: i, why: 'the feature line\'s by: part is not a calendar date written YYYY-MM-DD' });
        } else if (features.some((f) => f.feature.toLowerCase() === feature.toLowerCase())) {
            faults.push({ index: i, why: 'the feature line names a feature a line above already names' });
        } else {
            features.push({ feature, why: reason, switch: setting, when, reader, by });
        }
    }
    above.forEach((l, i) => {
        if (i > first && SHIPPED_OFF_HEADING.test(l)) faults.push({ index: i, why: 'this is a second ## Shipped Off section, and only the first is read' });
    });
    return { features, faults };
}

// The faults in one document's text, as { line, fault } in line order.
function checkPlanText(text, relPath) {
    const BOM = String.fromCharCode(0xfeff);
    const lines = (text.startsWith(BOM) ? text.slice(1) : text).split(/\r?\n/);
    const faults = [];
    const fault = (index, sentence) => faults.push({ line: index + 1, fault: sentence });

    // The header rows.
    let headerEnd = lines.findIndex((l) => HEADER_END.test(l));
    if (headerEnd < 0) headerEnd = lines.length;
    if (contentType(relPath) === 'spec') {
        const absentAt = headerEnd < lines.length ? headerEnd : 0;
        const header = lines.slice(0, headerEnd);
        // The engine's own Status match, so a line holding a lone carriage
        // return or a Unicode line separator is passed over as the engine
        // passes it over.
        const status = header.findIndex((l) => STATUS_LINE.test(l));
        const noStatus = 'Status header row: the spec has no Status: line above its first ## heading, so it never reads as complete.';
        if (status < 0) {
            fault(absentAt, noStatus);
        } else {
            const value = STATUS_LINE.exec(header[status])[1].trim();
            // The engine reads an empty value as no Status line at all.
            if (value === '') {
                fault(status, noStatus);
            } else if (value.toLowerCase().startsWith('complete') && value.toLowerCase() !== 'complete') {
                fault(status, 'Status header row: the value "' + value + '" opens with Complete but is not exactly Complete, so the plan reads as open. Write Status: Complete with nothing after it.');
            }
        }
        const commit = header.findIndex((l) => l.startsWith('Commit Model:'));
        if (commit < 0) {
            fault(absentAt, 'Commit Model header row: the spec has no Commit Model: line above its first ## heading, so the engine parks the run.');
        } else {
            const value = header[commit].slice('Commit Model:'.length).trim();
            if (!COMMIT_MODELS.some((m) => value.toLowerCase().startsWith(m))) {
                fault(commit, 'Commit Model header row: the value "' + value + '" opens with none of Commit-and-Push, Branch-and-PR and Review-Only, so the engine parks the run.');
            }
        }
        const items = [];
        header.forEach((l, i) => { if (l.startsWith(BOARD_ITEM_KEY)) items.push(i); });
        if (items.length > 0) {
            const line = header[items[0]];
            const value = line.slice(BOARD_ITEM_KEY.length + 1);
            const wellFormed = line.startsWith(BOARD_ITEM_KEY + ' ')
                && (value === 'none' || OWED_VALUE.test(value) || ITEM_VALUE.test(value));
            if (!wellFormed) {
                fault(items[0], 'Board Item header row: the line "' + line + '" is not Board Item:, one space and exactly none, owed <board> or <board> <id>, where a board is 1 to 16 letters and digits and an id is 1 to 10 digits with no leading zero, so the board script reads it as malformed.');
            }
        }
        for (const at of items.slice(1)) {
            fault(at, 'Board Item header row: this is a second Board Item: line in the header, after the one on line ' + (items[0] + 1) + ', and the board script reads only the first.');
        }
        markFaults(header, 'Feature Pack', FEATURE_PACK_KEY, FEATURE_PACK_ANY_CASE, 'a documentation pack', fault);
        const qa = markFaults(header, 'QA Review', QA_REVIEW_KEY, QA_REVIEW_ANY_CASE, 'a QA test guide', fault);
        if (qa.yes && !lines.some((l) => QA_REVIEW_SECTION.test(l))) {
            fault(qa.at, 'QA Review section row: the line reads QA Review: yes and the spec has no line reading exactly ## QA Review, so a tester has no list of what to check.');
        }
        for (const off of shippedOff(lines).faults) fault(off.index, 'Shipped Off section row: ' + off.why + '.');
        const chaptersAt = lines.findIndex((l) => CHAPTERS_HEADING.test(l));
        lines.slice(0, chaptersAt < 0 ? lines.length : chaptersAt).forEach((l, i) => {
            if (SHIPPED_OFF_NEAR.test(l) && !SHIPPED_OFF_HEADING.test(l)) {
                fault(i, 'Shipped Off heading row: the heading "' + l + '" is not exactly ## Shipped Off, so no feature under it is read.');
            }
        });
        const needsFrom = lines.findIndex((l) => SECTIONS_HEADING.test(l));
        const needsTo = needsFrom < 0 ? -1 : lines.findIndex((l, i) => i > needsFrom && (SECTION_HEADING.test(l) || BLOCK_HEADING.test(l)));
        lines.slice(0, chaptersAt < 0 ? lines.length : chaptersAt).forEach((l, i) => {
            if (l.startsWith(NEEDS_KEY) && !(needsFrom >= 0 && i > needsFrom && (needsTo < 0 || i < needsTo))) {
                fault(i, 'Needs pull request row: the start walk reads it only between ## Sections of Work and the first ### N. heading, so this line is skipped and the plan starts without what it needs. Move it there.');
            }
        });
        if (!lines.some((l) => SECTIONS_HEADING.test(l))) {
            fault(absentAt, 'Sections of Work heading row: the spec has no line reading exactly ## Sections of Work, so the engine counts no section.');
        }
    }

    // The block rows, walking the blocks as the engine does.
    let inSections = false;
    let inChapters = false;
    let sectionsOpened = false;
    let chaptersOpened = false;
    let sectionsAt = -1;
    let expected = 1;
    const sections = [];
    const chapters = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (BLOCK_HEADING.test(line)) {
            if (inSections && sections.length === 0) {
                fault(sectionsAt, 'Sections of Work heading row: the block holds no ### N. heading, so the engine reads zero sections.');
            }
            inSections = !sectionsOpened && SECTIONS_HEADING.test(line);
            inChapters = !chaptersOpened && CHAPTERS_HEADING.test(line);
            if (inSections) { sectionsOpened = true; sectionsAt = i; }
            if (inChapters) chaptersOpened = true;
            if (/^##\s+Sections of Work/.test(line) && !SECTIONS_HEADING.test(line)) {
                fault(i, 'Sections of Work heading row: text after "Sections of Work" means this line opens no block. Write ## Sections of Work alone.');
            }
            if (/^##\s+Chapters/.test(line) && !CHAPTERS_HEADING.test(line)) {
                fault(i, 'Chapters heading row: text after "Chapters" means this line opens no block, so no Chapter under it registers. Write ## Chapters alone.');
            }
            continue;
        }
        const section = SECTION_HEADING.exec(line);
        if (inSections) {
            if (section) {
                sections.push({ index: i, number: section[1], title: section[2].trim() });
                if (Number(section[1]) !== expected) {
                    fault(i, 'Section heading row: section numbers must run 1, 2, 3 in order, and this heading reads ' + section[1] + ' where ' + expected + ' belongs, so a Chapter\'s Completed: line cannot key on it.');
                }
                expected = Number(section[1]) + 1;
            } else if (/^###(?!#)/.test(line)) {
                fault(i, 'Section heading row: a ### heading inside Sections of Work must read ### N. Title, a number, a period, whitespace and the title, and this one does not, so the engine counts nothing here.');
            }
        } else if (section) {
            fault(i, 'Section heading row: this ### N. heading sits outside the Sections of Work block, so the engine never counts it.');
        }
        if (CHAPTER_HEADING.test(line)) {
            if (inChapters) chapters.push(i);
            else fault(i, 'Chapter heading row: this ### Chapter N heading sits outside the ## Chapters block, so it counts nothing.');
        }
    }
    if (inSections && sections.length === 0) {
        fault(sectionsAt, 'Sections of Work heading row: the block holds no ### N. heading, so the engine reads zero sections.');
    }

    for (const s of sections) {
        let model = -1;
        for (let i = s.index + 1; i < lines.length && !SECTION_END.test(lines[i]); i++) {
            if (lines[i].startsWith('Model:')) { model = i; break; }
        }
        if (model < 0 && /Model:/.test(lines[s.index])) {
            fault(s.index, 'Section model line row: the heading line carries Model:, which the engine never reads. Put the Model: line on its own line under the heading.');
        } else if (model < 0) {
            fault(s.index, 'Section model line row: this section has no Model: line before the next heading, so it dispatches at the engine\'s default model.');
        } else {
            const value = lines[model].slice('Model:'.length).trim();
            if (!MODELS.includes(value.toLowerCase())) {
                fault(model, 'Section model line row: the value "' + value + '" is not exactly haiku, sonnet, opus or fable, so the section dispatches at the engine\'s default model. Move any note to its own line.');
            }
        }
    }

    chapters.forEach((at, k) => {
        const end = k + 1 < chapters.length ? chapters[k + 1] : lines.length;
        let completed = -1;
        for (let i = at + 1; i < end && !BLOCK_HEADING.test(lines[i]); i++) {
            if (lines[i].startsWith('Completed:')) { completed = i; break; }
        }
        if (completed < 0) {
            fault(at, 'Chapter completed line row: this Chapter has no Completed: line, so it closes no section.');
            return;
        }
        const value = lines[completed].slice('Completed:'.length).trim();
        if (/finishing/i.test(value) || /^none/i.test(value)) return;
        const registers = sections.some((s) => value.startsWith(s.number + '.') || value.startsWith(s.number + ' ') || value === s.title);
        if (!registers) {
            fault(completed, 'Chapter completed line row: the value "' + value + '" registers no section. Open it with the section number and a period or a space, or write the section title exactly.');
        }
    });

    return faults.sort((a, b) => a.line - b.line);
}

// The faults in each file, as { path, faults }, a file that cannot be read
// holding one fault at line 0.
function checkPlanFiles(paths) {
    return paths.map((p) => {
        let text;
        try {
            text = fs.readFileSync(p, 'utf8');
        } catch (err) {
            return { path: p, faults: [{ line: 0, fault: 'the file could not be read: ' + ((err && err.code) || 'read failed') + '.' }] };
        }
        return { path: p, faults: checkPlanText(text, p) };
    });
}

function main(argv) {
    if (argv.length === 0) {
        process.stderr.write('usage: plan-contract.js <plan path>...\n');
        return 2;
    }
    const found = checkPlanFiles(argv);
    let count = 0;
    for (const doc of found) {
        for (const f of doc.faults) {
            process.stdout.write(doc.path + ':' + f.line + ': ' + f.fault + '\n');
            count++;
        }
    }
    if (count > 0) return 1;
    process.stdout.write('plan-contract: ' + found.length + ' documents, 0 faults\n');
    return 0;
}

module.exports = { checkPlanText, checkPlanFiles, SECTIONS_HEADING, CHAPTERS_HEADING, CHAPTER_HEADING, SECTION_HEADING, BLOCK_HEADING, HEADER_END, ITEM_VALUE, OWED_VALUE, FEATURE_PACK_KEY, FEATURE_PACK_VALUES, FEATURE_PACK_ANY_CASE, QA_REVIEW_KEY, QA_REVIEW_ANY_CASE, SHIPPED_OFF_FORM, shippedOff };

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
}
