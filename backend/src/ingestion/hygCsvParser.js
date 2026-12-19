// Minimal RFC4180 reader for the HYG CSV. A dependency would buy little here:
// the file has no embedded newlines, so records are lines and only field-level
// quoting and doubled quotes need handling.

const FIELD_SEPARATOR = ',';
const QUOTE = '"';
const CARRIAGE_RETURN = '\r';
const LINE_SEPARATOR = '\n';

function splitCsvLine(line) {
    const fields = [];
    let current = '';
    let insideQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const character = line[i];

        if (insideQuotes) {
            if (character !== QUOTE) {
                current += character;
            } else if (line[i + 1] === QUOTE) {
                current += QUOTE;
                i += 1;
            } else {
                insideQuotes = false;
            }
            continue;
        }

        if (character === QUOTE) {
            insideQuotes = true;
        } else if (character === FIELD_SEPARATOR) {
            fields.push(current);
            current = '';
        } else if (character !== CARRIAGE_RETURN) {
            current += character;
        }
    }

    fields.push(current);
    return fields;
}

function buildColumnIndex(headerLine) {
    const index = new Map();
    splitCsvLine(headerLine).forEach((name, position) => {
        index.set(name.trim(), position);
    });
    return index;
}

/**
 * Calls `onRecord(readField, lineNumber)` once per data row. `readField` resolves
 * a column by name so callers never depend on the upstream column order.
 */
function forEachCsvRecord(csvText, onRecord) {
    const lines = csvText.split(LINE_SEPARATOR);
    if (lines.length === 0) {
        return { columnIndex: new Map(), recordCount: 0 };
    }

    const columnIndex = buildColumnIndex(lines[0]);
    let recordCount = 0;

    for (let lineNumber = 1; lineNumber < lines.length; lineNumber++) {
        const line = lines[lineNumber];
        if (line === '' || line.trim() === '') {
            continue;
        }
        const fields = splitCsvLine(line);
        const readField = (name) => {
            const position = columnIndex.get(name);
            return position === undefined ? '' : fields[position];
        };
        onRecord(readField, lineNumber);
        recordCount += 1;
    }

    return { columnIndex, recordCount };
}

module.exports = {
    splitCsvLine,
    buildColumnIndex,
    forEachCsvRecord,
};
