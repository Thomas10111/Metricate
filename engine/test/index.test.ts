import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyInsertions, metricate } from '../src/index.ts';

test('text without quantities is unchanged', () => {
    assert.equal(metricate('No numbers here.'), 'No numbers here.');
});

test('insertions are applied at positions of the original text', () => {
    assert.equal(
        applyInsertions('7 ft and 2 lb', [{ at: 4, text: ' (2.13 m)' }, { at: 13, text: ' (0.91 kg)' }]),
        '7 ft (2.13 m) and 2 lb (0.91 kg)',
    );
});

test('insertions at the same position keep their order', () => {
    assert.equal(applyInsertions('ab', [{ at: 1, text: 'X' }, { at: 1, text: 'Y' }]), 'aXYb');
});

test('unusual input never throws', () => {
    const inputs = [
        '', ' ', '.', '(', ')', '((((', '))))', '"', "'", '-', '−', '/', '×', '°', '°F', 'ft', 'in', '½', '⁄',
        '1e999999 ft', '1e-999999 ft', '0 ft', '-0 ft', '000000000000000000001 ft', '9'.repeat(400) + ' ft',
        '½½½ cups', '1/0 ft', '0/0 mi', '3 - - - 5 ft', '3 to to 5 ft', 'between and ft', 'from to miles',
        '5 ft (', '5 ft ( 1', '5 ft (1.5', '( 5 ft', '5 U.', '5 U.S', '5 US', '5 mpg-', '5 gal (US', '5 gal (',
        '5\u0000ft', '5�ft', '5 ft\uD800', '\uDC00 5 ft', '５ ｆｔ', '5 ft '.repeat(2000),
        'x'.repeat(10000), '1 '.repeat(5000), 'ft '.repeat(5000), '3 x 4 x 5 x 6 x 7 x 8 ft', '1/2/3/4/5/6/7 mpg',
    ];
    for (const input of inputs) {
        assert.doesNotThrow(() => metricate(input), `input: ${JSON.stringify(input.slice(0, 40))}`);
        assert.doesNotThrow(() => metricate(input, { imperial: true, imperialCups: true, rounding: false, spoons: true }));
    }
});
