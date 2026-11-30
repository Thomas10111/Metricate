// Tokenizer: which numbers are found in a text, as [text, value] pairs.
// Only the number tokens are compared, so these tests stay valid when units
// and keywords are recognized later.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { tokenize } from '../src/tokenizer.ts';

const numbersIn: [text: string, numbers: [string, number][], note?: string][] = [
    ['Elev. 7 ft high', [['7', 7]], 'a full stop before a number is not a decimal point'],
    ['a .5 ft gap', [['.5', 0.5]]],
    ['3-5 lbs', [['3', 3], ['5', 5]], 'a dash glued to a digit is not a minus sign'],
    ['a -5 lb change', [['-5', -5]], 'a minus sign after a space'],
    ['(-40 °F)', [['-40', -40]]],
    ['the F-16 ft', [['16', 16]], 'a dash glued to a letter is not a minus sign'],
    ['2,990 - 14,000 LBS', [['2,990', 2990], ['14,000', 14000]]],
    ['-500 to 2,000 ft', [['-500', -500], ['2,000', 2000]]],
    ['2 10-inch pizzas', [['2', 2], ['10', 10]], 'a count before a value'],
    ['2 100-foot towers', [['2', 2], ['100', 100]], 'three digits joined to a word are not thousands'],
    ['1 000-2 000 ft', [['1 000', 1000], ['2 000', 2000]]],
    ['2 990 - 14 000 lbs', [['2 990', 2990], ['14 000', 14000]]],
    ['1/4-Mile: 15.1 sec @ 94 mph', [['1/4', 0.25], ['15.1', 15.1], ['94', 94]]],
    ['Combined/City/Highway: 44/44/43 mpg', [['44', 44], ['44', 44], ['43', 43]], 'a list, not fractions'],
    ['Passenger Volume, F/R: 53/46 ft³', [['53', 53], ['46', 46]], 'an improper fraction is a list'],
    ['24/7 support', [['24', 24], ['7', 7]]],
    ['½-1 cup', [['½', 0.5], ['1', 1]]],
    ['1 1/2 to 2 cups', [['1 1/2', 1.5], ['2', 2]]],
    ['1-1/2 to 2 inches', [['1-1/2', 1.5], ['2', 2]]],
    ['cushions: 31 1/8 "', [['31 1/8', 31.125]]],
    ['Up to 7 3,5” harddrives', [['7', 7], ['3,5', 3.5]], 'a count, then a decimal comma'],
    ['sizes 8,10,12', [['8', 8], ['10', 10], ['12', 12]], 'a list, not decimal commas'],
    ['Route 66-5 miles', [['66', 66], ['5', 5]]],
    ['Indicates $3,750 Foot', [['3,750', 3750]]],
    ['Linux Mint 20.2 "Uma"', [['20.2', 20.2]]],
    ['version 1.2.3 and 29.11.2026', [], 'a version and a date are not numbers'],
    ['D3D9 "but everyone"', [], 'digits inside a word'],
    ['Boeing 747SP-44"', [['747', 747], ['44', 44]]],
    ['Back in the ‘90s', [['90', 90]]],
    ['parallel 54°40′ north', [['54', 54], ['40', 40]]],
    ['a 1:200 ratio', [['1', 1], ['200', 200]]],
    ['widened by two feet', [['two', 2]]],
    ['twenty-five miles', [['twenty-five', 25]]],
    ['between a half and three quarters of an inch', [['a half', 0.5], ['three quarters', 0.75]]],
    ['most within one-half mile', [['one-half', 0.5]]],
    ['half an inch', [['half', 0.5]]],
    ['about 332.5 million cubic miles', [['332.5 million', 332500000]]],
    ['two hundred feet', [['two hundred', 200]]],
    ['It is a nice day', [], '“a” alone is not a number'],
    ['North of Forty-Second St.', [], 'an ordinal street name'],
    ['on Forty-Third Street', [], 'not 40 × 1/3'],
    ['3/1000 in', [['3', 3], ['1000', 1000]], 'not 3/100 followed by 0'],
    ['In 2023,45 people', [['2023', 2023], ['45', 45]], 'no decimal comma after four digits'],
    ['a 1st floor and the 25th mile', [], 'ordinals are positions, not quantities'],
    ['２０ ft', [['２０', 20]], 'full-width digits'],
    ['size 𝟭𝟮 ft, 😀 5 ft', [['5', 5]], 'characters outside the BMP are not split'],
    ['v2.0.1', [['0.1', 0.1]], 'known limitation: a version after a letter is read as 0.1'],
];

const significantFigures: [text: string, sigFigs: number][] = [
    ['1,000', 1],
    ['1,000.5', 5],
    ['10.00', 4],
    ['0.05', 1],
    ['1931', 4],
    ['1.5e3', 2],
    ['332.5 million', 4],
    ['½', 0],
    ['two', 0],
];

describe('numbers in a text', () => {
    for (const [text, expected, note] of numbersIn) {
        test(text + (note ? ` (${note})` : ''), () => {
            const actual = tokenize(text).filter(t => t.kind === 'number').map(t => [t.text, t.number!.value]);
            assert.deepEqual(actual, expected);
        });
    }
});

describe('significant figures', () => {
    for (const [text, sigFigs] of significantFigures) {
        test(text, () => {
            const tokens = tokenize(text);
            assert.equal(tokens.length, 1);
            assert.equal(tokens[0]!.number?.sigFigs, sigFigs);
        });
    }
});

test('positions and spaces', () => {
    const tokens = tokenize('a -5 lb');
    assert.deepEqual(tokens.map(t => [t.kind, t.text, t.span.start, t.span.end, t.spaceBefore]), [
        ['word', 'a', 0, 1, false],
        ['number', '-5', 2, 4, true],
        ['word', 'lb', 5, 7, true],
    ]);
});
