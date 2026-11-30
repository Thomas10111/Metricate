// Parser: which quantities are selected in a text, before the context rules.
// Doubts are shown with ?, because the context rules that settle them come later.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseQuantities, selectQuantities } from '../src/parser.ts';
import { tokenize } from '../src/tokenizer.ts';
import type { Quantity } from '../src/types.ts';

function unitText(q: Quantity): string {
    const terms = q.unit.map(t => t.unit + (t.power === 1 ? '' : '^' + t.power)).join('·');
    return terms + (q.subunit ? '+' + q.subunit : '');
}

function summary(text: string): string[] {
    return selectQuantities(parseQuantities(tokenize(text))).map(q =>
        `${q.shape}(${q.values.map(v => v.number.value).join(', ')} ${unitText(q)}) "${text.slice(q.span.start, q.span.end)}"`
        + q.doubts.map(d => ' ?' + d).join(''));
}

const cases: [text: string, expected: string[], note?: string][] = [
    // values
    ['a 7 ft wall', ['value(7 foot) "7 ft"']],
    ['2 10-inch pizzas', ['value(10 inch) "10-inch"'], 'a count before a value'],
    ['widened by two feet', ['value(2 foot) "two feet"']],
    ['three quarters of an inch', ['value(0.75 inch) "three quarters of an inch"']],
    ['half a mile', ['value(0.5 mile) "half a mile"']],
    ['a 6’ fence', ['value(6 foot) "6’" ?quote']],
    ['born in 1948 in the year', ['value(1948 inch) "1948 in" ?possibleUnit'], 'kept until the context rules'],
    ['212 degrees F', ['value(212 fahrenheit) "212 degrees F"']],
    ['Saying 212 °F is the same as saying 100°C', ['value(212 fahrenheit) "212 °F"']],
    ['a 33-foot-wide road', ['value(33 foot) "33-foot-wide" ?joinedWord']],
    ['No numbers here', []],
    // area, volume and compound units
    ['100 square feet', ['value(100 foot^2) "100 square feet"']],
    ['100 ft²', ['value(100 foot^2) "100 ft²"']],
    ['10 sq in', ['value(10 inch^2) "10 sq in"'], 'sq before “in” is evidence for inches'],
    ['10 cu mi', ['value(10 mile^3) "10 cu mi"']],
    ['about 332,500,000 cubic miles of water', ['value(332500000 mile^3) "332,500,000 cubic miles"']],
    ['5 cubic pounds', [], 'no such dimension'],
    ['a 1,200-square-foot home', ['value(1200 foot^2) "1,200-square-foot"']],
    ['a 10-cubic-foot fridge', ['value(10 foot^3) "10-cubic-foot"']],
    ['it grows 6 inches per year', ['value(6 inch) "6 inches"'], '“per” with a word that is not a unit'],
    ['3 ft x 4 in', ['value(3 foot) "3 ft"', 'value(4 inch) "4 in" ?possibleUnit'], 'known limitation: a size with mixed units'],
    ['30 miles per hour', ['value(30 mile·hour^-1) "30 miles per hour"']],
    ['45-mile-per-hour speed', ['value(45 mile·hour^-1) "45-mile-per-hour"']],
    ['60 mph', ['value(60 mile·hour^-1) "60 mph"']],
    ['1,200 feet per minute', ['value(1200 foot·minute^-1) "1,200 feet per minute"']],
    ['42 pounds per square foot', ['value(42 pound·foot^-2) "42 pounds per square foot"']],
    ['25 miles per gallon', ['value(25 mile·gallon^-1) "25 miles per gallon"']],
    // ranges
    ['The 14- to 16-mile hike', ['range(14, 16 mile) "14- to 16-mile"']],
    ['The 14 to 16-mile hike', ['range(14, 16 mile) "14 to 16-mile"']],
    ['between 100 and 200 ft', ['range(100, 200 foot) "between 100 and 200 ft"']],
    ['between 5- and 10-foot walls', ['range(5, 10 foot) "between 5- and 10-foot"']],
    ['between a half and three quarters of an inch', ['range(0.5, 0.75 inch) "between a half and three quarters of an inch"']],
    ['1 and 2 ft', ['value(2 foot) "2 ft"'], '“and” without “between” is not a range'],
    ['2,990 - 14,000 LBS', ['range(2990, 14000 pound) "2,990 - 14,000 LBS"']],
    ['3-5 lbs', ['range(3, 5 pound) "3-5 lbs"']],
    ['1 1/2 to 2 cups', ['range(1.5, 2 cup) "1 1/2 to 2 cups"']],
    ['range from 20 feet to 35 feet', ['range(20, 35 foot) "20 feet to 35 feet"'], 'one range, not two values'],
    ['warm water (105°F-115°F)', ['range(105, 115 fahrenheit) "105°F-115°F"']],
    ['32-212 °F', ['range(32, 212 fahrenheit) "32-212 °F"']],
    ['Braking, 70–0 mph', ['range(70, 0 mile·hour^-1) "70–0 mph"'], 'down to 0'],
    ['into 1/2- to 1/4-inch chunks', ['range(0.5, 0.25 inch) "1/2- to 1/4-inch"'], 'downwards, with a suspended hyphen'],
    ['Route 66-5 miles', ['value(5 mile) "5 miles"'], 'downwards without evidence is not a range'],
    ['from 2007 to 3 miles', ['value(3 mile) "3 miles"']],
    ['2 x 4 - 8 ft', ['value(8 foot) "8 ft"'], 'the 4 belongs to a size'],
    ['-500 to 2,000 ft', ['range(-500, 2000 foot) "-500 to 2,000 ft"']],
    // lists
    ['Combined/City/Highway: 44/44/43 mpg', ['list(44, 44, 43 mpg) "44/44/43 mpg"']],
    ['Passenger Volume, F/R: 53/46 ft³', ['list(53, 46 foot^3) "53/46 ft³"']],
    // sizes
    ['S = 1×2×3 in', ['size(1, 2, 3 inch) "1×2×3 in" ?possibleUnit']],
    ['a 3 x 4 ft rug', ['size(3, 4 foot) "3 x 4 ft"']],
    ['a 4 by 8 ft sheet', ['size(4, 8 foot) "4 by 8 ft"']],
    ['Laser Cutter (24"x18")', ['size(24, 18 inch) "24"x18"" ?quote']],
    ['Box 12"W x 8"D x 4"H', ['size(12, 8, 4 inch) "12"W x 8"D x 4"H" ?quote']],
    ['a cargo box (20" H x 40" W x 50" L)', ['size(20, 40, 50 inch) "20" H x 40" W x 50" L" ?quote']],
    // pairs
    ['he is 5 ft 10 in tall', ['feetAndInches(5, 10 foot+inch) "5 ft 10 in"'], 'feet before it make “in” inches'],
    ['he is 5\' 10" tall', ['feetAndInches(5, 10 foot+inch) "5\' 10"" ?quote']],
    ['5′ 10″', ['feetAndInches(5, 10 foot+inch) "5′ 10″"']],
    ['1 yd 2 in', ['feetAndInches(1, 2 yard+inch) "1 yd 2 in"']],
    ['1 lb 2 oz', ['poundsAndOunces(1, 2 pound+ounce) "1 lb 2 oz"']],
    // several in one text
    ['Low: 54 °F, High: 59 °F', ['value(54 fahrenheit) "54 °F"', 'value(59 fahrenheit) "59 °F"']],
];

describe('selected quantities', () => {
    for (const [text, expected, note] of cases) {
        test(text + (note ? ` (${note})` : ''), () => {
            assert.deepEqual(summary(text), expected);
        });
    }
});

test('overlapping candidates are all kept before selection', () => {
    const candidates = parseQuantities(tokenize('range from 20 feet to 35 feet')).map(q => q.shape).sort();
    assert.deepEqual(candidates, ['range', 'value', 'value']);
});
