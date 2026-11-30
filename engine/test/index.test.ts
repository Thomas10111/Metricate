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
