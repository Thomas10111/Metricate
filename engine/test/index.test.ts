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

// The first conversions to build, from docs/DESIGN.md. Each todo becomes a real test when its stage exists.
test.todo('a single value: 7 ft');
test.todo('a range: The 14- to 16-mile hike');
test.todo('a range with between: between 100 and 200 ft');
test.todo('"and" alone is not a range: 1 and 2 ft');
test.todo('a count is not part of the number: 2 10-inch pizzas');
test.todo('a compound unit: 30 miles per hour');
test.todo('a name is not a value: the F-16 ft');
