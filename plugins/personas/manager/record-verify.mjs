// Prints what the verifier finds in a verdict record folder.
//
// Usage: node plugins/personas/manager/record-verify.mjs <dir>
//
// Prints one summary line, `record: <n> lines in <f> files, <t> torn, <k> faults`,
// then one `<file>:<lineNumber> <reason>` line for each fault. Exits 0 with no
// fault, 1 with a fault, and 2 where it is not given exactly one argument.
// Torn lines do not change the exit. It only reads.

import { readRecord } from './record.mjs';

const args = process.argv.slice(2);
if (args.length !== 1) {
    console.error('usage: node record-verify.mjs <dir>');
    process.exitCode = 2;
} else {
    const found = readRecord(args[0]);
    console.log('record: ' + found.lines.length + ' lines in ' + found.files.length + ' files, '
        + found.torn + ' torn, ' + found.faults.length + ' faults');
    for (const fault of found.faults) console.log(fault.file + ':' + fault.lineNumber + ' ' + fault.reason);
    process.exitCode = found.faults.length > 0 ? 1 : 0;
}
