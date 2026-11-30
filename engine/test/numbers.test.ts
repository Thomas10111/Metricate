// Number syntax: each text must be read as ONE number token with this value.
// Cases for the tokenizer, independent of units.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { tokenize } from '../src/tokenizer.ts';

const oneNumber: [text: string, value: number, note?: string][] = [
    // integers and decimals
    ['1', 1],
    ['1001', 1001],
    ['3.14', 3.14],
    ['.5', 0.5],
    ['+3.14', 3.14],
    ['-3.14', -3.14],
    ['−3.14', -3.14, 'U+2212 minus sign'],
    // thousands separators: comma, space or no-break space followed by exactly three digits
    ['123,456,789', 123456789],
    ['2,990', 2990],
    ['10 000', 10000],
    ['10 000', 10000],
    ['12 345 678', 12345678],
    ['1 000.5', 1000.5],
    // decimal comma: one or two digits after the comma
    ['3,5', 3.5],
    ['12,25', 12.25],
    // exponents
    ['1e3', 1000],
    ['1.5e3', 1500],
    // fractions
    ['½', 0.5],
    ['¾', 0.75],
    ['1/2', 0.5],
    ['1 / 2', 0.5],
    ['1/ 2', 0.5],
    ['1 /2', 0.5],
    ['1÷2', 0.5],
    ['1∕2', 0.5, 'U+2215 division slash'],
    ['1⁄2', 0.5, 'U+2044 fraction slash'],
    // mixed numbers
    ['3½', 3.5],
    ['3 ½', 3.5],
    ['3 1/2', 3.5],
    ['3 1 / 2', 3.5],
    ['1-1/2', 1.5],
    ['31 1/8', 31.125],
    // number words
    ['two', 2],
    ['a half', 0.5],
    ['one-half', 0.5],
    ['three quarters', 0.75],
    ['332.5 million', 332500000],
];

// Texts that are NOT a single number
const notOneNumber: [text: string, note: string][] = [
    ['2 10', 'a count and a value: the space is followed by two digits only'],
    ['2 100-foot', 'three digits joined to a word by a hyphen are not thousands'],
    ['3-5', 'a range'],
    ['F-16', 'a name'],
    ['1.2.3', 'not a number'],
    ['1e2e3', 'not a number'],
];

describe('one number', () => {
    for (const [text, value, note] of oneNumber) {
        test(text + (note ? ` (${note})` : ''), () => {
            const tokens = tokenize(text);
            assert.equal(tokens.length, 1, `“${text}” should be one token, got ${tokens.length}`);
            const token = tokens[0]!;
            assert.equal(token.kind, 'number');
            assert.deepEqual(token.span, { start: 0, end: text.length });
            assert.ok(Math.abs((token.number?.value ?? NaN) - value) < 1e-9, `value of “${text}”: ${token.number?.value}, expected ${value}`);
        });
    }
});

describe('not one number', () => {
    for (const [text, note] of notOneNumber) {
        test(`${text} (${note})`, () => {
            const tokens = tokenize(text);
            assert.ok(tokens.length > 0, 'the tokenizer returned nothing');
            assert.ok(!(tokens.length === 1 && tokens[0]!.kind === 'number'), `“${text}” must not be a single number`);
        });
    }
});
