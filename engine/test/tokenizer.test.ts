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
    ['1,453 feet 8+9⁄16 inches', [['1,453', 1453], ['8+9⁄16', 8.5625]], 'Wikipedia fractions'],
    ['about 2 and a half cups, two and a quarter miles', [['2 and a half', 2.5], ['two and a quarter', 2.25]]],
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
        ['unit', 'lb', 5, 7, true],
    ]);
});

/** Numbers, units, possible units (with ?) and keywords of a text; other tokens are left out */
function summary(text: string): string {
    return tokenize(text).flatMap(t => {
        if (t.kind === 'number') return [`#${t.number!.value}`];
        if (t.kind === 'unit') return [t.unit! + (t.power === 2 ? '²' : t.power === 3 ? '³' : '')];
        if (t.kind === 'keyword') return [`kw:${t.keyword}`];
        if (t.unit !== undefined) return [`${t.unit}?`];
        return [];
    }).join(' ');
}

const unitsAndKeywords: [text: string, expected: string, note?: string][] = [
    // length
    ['a 6 ft wall, 154ft high, 2 feet, 1 foot', '#6 foot #154 foot #2 foot #1 foot'],
    ['12 inches, 3 inch, 2 in.', '#12 inch #3 inch #2 inch?', '“in” is only a possible unit'],
    ['born in 1948 in the year', 'inch? #1948 inch?'],
    ['100 yards, 5 yd, 3 yds', '#100 yard #5 yard #3 yard'],
    ['30 miles, 10.00 mi, 1 mile', '#30 mile #10 mile #1 mile'],
    ["5′ 10″ and 5′′", '#5 foot #10 inch kw:and #5 inch', 'primes are units; two primes are inches'],
    ["5' 10\" tall", '#5 #10', 'quotes are not units: the context rules decide'],
    ['MILES and LBS', 'mile kw:and pound', 'any case'],
    // mass
    ['2 lbs, 1 lb, 12 oz, 2 pounds, 1 pound, 4 ounces', '#2 pound #1 pound #12 ounce #2 pound #1 pound #4 ounce'],
    ['10 stone', '#10 stone?', 'also a material'],
    // volume
    ['100 fl oz, 1 fl. oz, 8 fluid ounces, 1 fluid oz', '#100 fluidOunce #1 fluidOunce #8 fluidOunce #1 fluidOunce'],
    ['2 cups, 1 pint, 2 quarts, 1 qt, 1 gallon, 5 gal', '#2 cup #1 pint #2 quart #1 quart #1 gallon #5 gallon'],
    ['2 tbsp, 1 Tbsp, 1 tsp, 2 tablespoons, 1 teaspoon', '#2 tablespoon #1 tablespoon #1 teaspoon #2 tablespoon #1 teaspoon'],
    // area and volume
    ['5 acres', '#5 acre'],
    ['100 sq ft, 100 sq. ft., 100 square feet', '#100 kw:square foot #100 kw:square foot #100 kw:square foot'],
    ['100 ft², 100 ft2, 100 sqft, 30 miles², 4 in²', '#100 foot² #100 foot² #100 foot² #30 mile² #4 inch²'],
    ['100 cubic feet, 10 cu mi, 2 cu. ft, 15 ft³, 4 mi³', '#100 kw:cubic foot #10 kw:cubic mile #2 kw:cubic foot #15 foot³ #4 mile³'],
    // temperature
    ['212 °F, 212°F, 212 ° F, 212 ºF, 212 ℉', '#212 fahrenheit #212 fahrenheit #212 fahrenheit #212 fahrenheit #212 fahrenheit'],
    ['212 degrees F, 212 degrees Fahrenheit, 212 deg F, 212 Fahrenheit', '#212 fahrenheit #212 fahrenheit #212 fahrenheit #212 fahrenheit'],
    ['212 F', '#212 fahrenheit?', 'F alone can also be a grade or a name'],
    ['parallel 54°40′ north', '#54 #40 foot', 'the tokenizer only describes; arcminutes are a context rule'],
    // speed, fuel, power, time
    ['60 mph, 60 MPH, 12 mpg', '#60 mph #60 mph #12 mpg'],
    ['300 hp, 300 horsepower, 200 bhp', '#300 horsepower #300 horsepower #200 horsepower'],
    ['30 miles per hour, 1,200 feet per minute', '#30 mile kw:per hour? #1200 foot kw:per minute?'],
    ['6.8 sec, 2 hrs, the second floor', '#6.8 second? #2 hour? second?'],
    // keywords
    ['14 to 16 miles, between 100 and 200 ft', '#14 kw:to #16 mile kw:between #100 kw:and #200 foot'],
    ['from 2007, up to 15°F, by 4 feet', 'kw:from #2007 kw:up kw:to #15 fahrenheit kw:by #4 foot'],
    ['3 x 4 ft, 12"W x 8"D', '#3 kw:x #4 foot #12 kw:x #8'],
    ['24"x18" and 3x4 ft', '#24 kw:x #18 kw:and #3 kw:x #4 foot', 'an x glued to digits'],
    ['Xbox 360', '#360'],
    // not units
    ['Xbox and the 1st floor', 'kw:and', 'x only as a whole word; ordinals are words'],
];

describe('units and keywords', () => {
    for (const [text, expected, note] of unitsAndKeywords) {
        test(text + (note ? ` (${note})` : ''), () => {
            assert.equal(summary(text), expected);
        });
    }
});

test('words that are names of JavaScript object properties are plain words', () => {
    const tokens = tokenize('the constructor toString valueOf hasOwnProperty __proto__ 5 ft');
    assert.deepEqual(tokens.filter(t => t.kind === 'number' || t.kind === 'unit').map(t => [t.kind, t.text]), [['number', '5'], ['unit', 'ft']]);
});

test('a merged unit keeps its position and spelling', () => {
    const t = tokenize('212 degrees F').find(x => x.kind === 'unit')!;
    assert.deepEqual([t.text, t.span.start, t.span.end, t.spaceBefore], ['degrees F', 4, 13, true]);
});
