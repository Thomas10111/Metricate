// Context rules: each rule in both directions, as the text a reader sees.
// The cases in engine/test/cases/ cover the rules too; these are the
// sentences written while building them.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ruleNames } from '../src/context.ts';
import { metricate } from '../src/index.ts';

const NBSP = ' ';

const byRule: [rule: string, text: string, expected: string][] = [
    ['name before the number', 'the F-16 ft', 'the F-16 ft'],
    ['name before the number', "D-5'.5\"", "D-5'.5\""],
    ['name before the number', 'Route 66-5 miles', `Route 66-5 miles (8${NBSP}km)`],

    ['currency before the number', 'rates of $5 per foot', 'rates of $5 per foot'],
    ['currency before the number', 'a $5 bag of 2 lbs', `a $5 bag of 2 lbs (910${NBSP}g)`],

    ['pounds as money', 'fines of 100 to 200 pounds (around $130 to $260)', 'fines of 100 to 200 pounds (around $130 to $260)'],
    ['pounds as money', 'tickets cost 20 pounds (25 euros)', 'tickets cost 20 pounds (25 euros)'],
    ['pounds as money', 'the bag weighs 5 pounds (a heavy load)', `the bag weighs 5 pounds (2.27${NBSP}kg) (a heavy load)`],

    ['arcminutes', 'parallel 54°40′ north', 'parallel 54°40′ north'],
    ['arcminutes', 'a 40′ yacht', `a 40′ (12.2${NBSP}m) yacht`],

    ['metric value already given', '2 ft 7 in (0.79 m)', '2 ft 7 in (0.79 m)'],
    ['metric value already given', 'it is 62 miles (100 km) away', 'it is 62 miles (100 km) away'],
    ['metric value already given', 'it is 100 km (62 miles) away', 'it is 100 km (62 miles) away'],
    ['metric value already given', '(300 m/984 ft and taller)', '(300 m/984 ft and taller)'],
    ['metric value already given', '860 miles (about 1,385 kilometers)', '860 miles (about 1,385 kilometers)'],
    ['metric value already given', 'heat to 325°F (160°C)', 'heat to 325°F (160°C)'],
    ['metric value already given', 'a 62 mile (long) trail', `a 62 mile (100${NBSP}km) (long) trail`],
    ['metric value already given', '3 to 5 ft (1 to 1.5 m)', '3 to 5 ft (1 to 1.5 m)'],
    ['metric value already given', '2 x 4 ft (0.6 x 1.2 m)', '2 x 4 ft (0.6 x 1.2 m)'],
    ['metric value already given', 'a box of 5 ft and 10 lbs (4.5 kg)', `a box of 5 ft (1.52${NBSP}m) and 10 lbs (4.5 kg)`],

    ['temperature difference', 'temperatures rose by 5°F overnight', `temperatures rose by 5°F (2.8${NBSP}°C) overnight`],
    ['temperature difference', 'by up to 15°F', `by up to 15°F (8.3${NBSP}°C)`],
    ['temperature difference', 'it is 5°F warmer today', `it is 5°F (2.8${NBSP}°C) warmer today`],
    ['temperature difference', 'a rise of 10°F', `a rise of 10°F (5.6${NBSP}°C)`],
    ['temperature difference', 'heat the oven to 350°F', `heat the oven to 350°F (177${NBSP}°C)`],
    ['temperature difference', 'from 250°F up to 450°F', `from 250°F (121${NBSP}°C) up to 450°F (232${NBSP}°C)`],
    ['temperature difference', 'temperatures 5°F above normal', `temperatures 5°F (2.8${NBSP}°C) above normal`],
    ['temperature difference', 'it was 20°F below zero', `it was 20°F below zero (−29${NBSP}°C)`],
    ['temperature difference', 'it was 30 deg Fahrenheit below zero.', `it was 30 deg Fahrenheit below zero (−34${NBSP}°C).`],
    ['temperature difference', '5 °F above zero', `5 °F above zero (−15${NBSP}°C)`],
    ['temperature difference', 'the temperature drops 5 °F overnight', `the temperature drops 5 °F (2.8${NBSP}°C) overnight`],
    ['temperature difference', 'temperatures dropped around 20 °F overnight', `temperatures dropped around 20 °F (−7${NBSP}°C) overnight`],
    ['temperature difference', 'the temperature dropped to 20 °F', `the temperature dropped to 20 °F (−7${NBSP}°C)`],
    ['temperature difference', 'a warm 75 °F day', `a warm 75 °F (24${NBSP}°C) day`],

    ['quote as feet or inches', 'a 12" pizza', `a 12" (30.5${NBSP}cm) pizza`],
    ['quote as feet or inches', 'is 6\' 2" tall', `is 6' 2" (1.88${NBSP}m) tall`],
    ['quote as feet or inches', 'he has ‘north of 15’ votes', 'he has ‘north of 15’ votes'],
    ['quote as feet or inches', "it said 'only 5' on the box", "it said 'only 5' on the box"],
    ['quote as feet or inches', 'Back in the ‘90s we built a 6’ fence', `Back in the ‘90s we built a 6’ (1.83${NBSP}m) fence`],
    ['quote as feet or inches', 'Linux Mint 20.2 "Uma"', 'Linux Mint 20.2 "Uma"'],

    ['evidence for a possible unit', 'a board 3 in wide', `a board 3 in (7.6${NBSP}cm) wide`],
    ['evidence for a possible unit', 'about 15 in of rain fell', `about 15 in (38${NBSP}cm) of rain fell`],
    ['evidence for a possible unit', '2 in in diameter', `2 in (5.1${NBSP}cm) in diameter`],
    ['evidence for a possible unit', 'a 3 in. thick slab', `a 3 in. (7.6${NBSP}cm) thick slab`],
    ['evidence for a possible unit', 'a pipe of 3 in.', `a pipe of 3 in (7.6${NBSP}cm).`],
    ['evidence for a possible unit', 'born in 1948 in the year of the dragon', 'born in 1948 in the year of the dragon'],
    ['evidence for a possible unit', 'a 1 in 10 chance', 'a 1 in 10 chance'],
    ['evidence for a possible unit', 'the 10 stone wall', 'the 10 stone wall'],
    ['evidence for a possible unit', 'he weighs 10 stone', `he weighs 10 stone (64${NBSP}kg)`],
    ['evidence for a possible unit', 'a 10 stone wall', 'a 10 stone wall'],
    ['evidence for a possible unit', 'a 55 in TV', `a 55 in (140${NBSP}cm) TV`],
    ['evidence for a possible unit', 'a 2-in-1 laptop', 'a 2-in-1 laptop'],
    ['evidence for a possible unit', 'a 10-in board', `a 10-in (25.4${NBSP}cm) board`],
    ['evidence for a possible unit', 'it was 30 F below zero', `it was 30 F below zero (−34${NBSP}°C)`],
    ['evidence for a possible unit', 'Roasting at 325F. Done', `Roasting at 325F (163${NBSP}°C). Done`],
    ['evidence for a possible unit', 'preheat oven to 350F for 10 minutes', `preheat oven to 350F (177${NBSP}°C) for 10 minutes`],
    ['evidence for a possible unit', 'the Boeing 777F', 'the Boeing 777F'],
    ['evidence for a possible unit', 'upgraded to 747F', 'upgraded to 747F'],
    ['evidence for a possible unit', 'Pressure 30.23 in', 'Pressure 30.23 in'],
    ['evidence for a possible unit', 'a board 30.23 in long', `a board 30.23 in (76.78${NBSP}cm) long`],

    ['word joined to the unit', 'a 6-foot-tall man', `a 6-foot-tall (1.83${NBSP}m) man`],
    ['word joined to the unit', 'and 53 in-flight accidents', 'and 53 in-flight accidents'],
    ['word joined to the unit', '163 lb-ft of torque', '163 lb-ft of torque'],
    ['unit multiplied by another', 'a capacity of 28,537,000 acre⋅ft', 'a capacity of 28,537,000 acre⋅ft'],
    ['unit multiplied by another', 'a 5 acre field', `a 5 acre (2.02${NBSP}ha) field`],
    ['sign written as a word', 'fell to minus 108 F, a record', `fell to minus 108 F (−78${NBSP}°C), a record`],
    ['sign written as a word', '10 minus 3 ft', `10 minus 3 ft (91${NBSP}cm)`],
    ['sign written as a word', 'minus 5 ft 10 in', `minus 5 ft 10 in (−1.78${NBSP}m)`],
    ['end of a larger size', 'white, 53 1/2/53 1/2x11x93 1/4 "', 'white, 53 1/2/53 1/2x11x93 1/4 "'],
    ['end of a larger size', 'white, 63x11x79 1/2 "', `white, 63x11x79 1/2 " (160 × 28 × 200${NBSP}cm)`],
    ['end of a larger size', 'a box of 3 x 4 x 5 x 6 ft', 'a box of 3 x 4 x 5 x 6 ft'],
    ['end of a larger size', '5 ft x 10 ft x 2 in', `5 ft (1.52${NBSP}m) x 10 ft (3.05${NBSP}m) x 2 in (5.1${NBSP}cm)`],
    ['end of a larger size', 'a 3 x 4 x 5 ft box', `a 3 x 4 x 5 ft (0.91 × 1.22 × 1.52${NBSP}m) box`],
    ['free throws', '(9-12 FG, 2-3 3Pt, 0-1 FT)', '(9-12 FG, 2-3 3Pt, 0-1 FT)'],
    ['free throws', 'a 6 FT fence', `a 6 FT (1.83${NBSP}m) fence`],
];

describe('context rules', () => {
    for (const [rule, text, expected] of byRule) {
        test(`${rule}: ${text}`, () => {
            assert.equal(metricate(text), expected);
        });
    }
    test('every rule has tests', () => {
        assert.deepEqual([...new Set(byRule.map(([rule]) => rule))].sort(), [...ruleNames].sort());
    });
});

describe('found on real pages (block reader smoke test)', () => {
    const cases: [text: string, expected: string, note: string][] = [
        ['1,453 feet 8+9⁄16 inches (443.092 m) tall', '1,453 feet 8+9⁄16 inches (443.092 m) tall', 'Wikipedia writes fractions as 8+9⁄16'],
        ["the 747's first flight", "the 747's first flight", 'a quote before s is an apostrophe'],
        ["East 60's and 70's", "East 60's and 70's", 'a quote before s is an apostrophe'],
        ['the 747-200F and 747-8F', 'the 747-200F and 747-8F', 'a lone F glued to a model number'],
        ['Boeing 747-128 F-BPVJ', 'Boeing 747-128 F-BPVJ', 'F starts a registration'],
        ['water boils at 212 F.', `water boils at 212 F (100${NBSP}°C).`, 'a lone F with a space is Fahrenheit'],
        ['a range of 5,000 nautical miles (9,300 km; 5,800 mi)', 'a range of 5,000 nautical miles (9,300 km; 5,800 mi)', 'metric before a semicolon'],
        ['about 2 and a half cups', `about 2 and a half cups (590${NBSP}mL${NBSP}US${NBSP}cups)`, '2 and a half'],
        ['a 13-by-5-foot flag', `a 13-by-5-foot (4 × 1.52${NBSP}m) flag`, 'a size written with hyphens'],
        ['heat the oven to 350 degrees F (175 degrees C).', 'heat the oven to 350 degrees F (175 degrees C).', 'degrees C written out'],
        ['more than four million cubic yards (three million cubic meters) of earth', 'more than four million cubic yards (three million cubic meters) of earth', 'cubic before the metric unit'],
        ['across the 6,700-foot (2,000-metre) strait', 'across the 6,700-foot (2,000-metre) strait', 'a hyphen before the metric unit'],
        ['about 332,500,000 cubic miles (mi³) (1,386,000,000 cubic kilometers (km³))', 'about 332,500,000 cubic miles (mi³) (1,386,000,000 cubic kilometers (km³))', 'an abbreviation in brackets first'],
        ['about 332.5 million cubic miles (mi³), or 1,386 million cubic kilometers', 'about 332.5 million cubic miles (mi³), or 1,386 million cubic kilometers', 'or instead of a bracket'],
        ['At 14,406 ft[b] (4,391 m) it is the highest', 'At 14,406 ft[b] (4,391 m) it is the highest', 'a footnote mark between'],
        ['the 203 ft[31] (62 m) pinnacle', 'the 203 ft[31] (62 m) pinnacle', 'a numbered footnote between'],
        ['heat to 350 degrees F (175 C)', 'heat to 350 degrees F (175 C)', 'a bare C after the metric number'],
        ['about 5 miles (or 8 km)', 'about 5 miles (or 8 km)', 'or inside the bracket'],
        ['it is 5 miles or 8 km away', 'it is 5 miles or 8 km away', 'or between the values'],
        ['the 100-metre (330 ft) sprint', 'the 100-metre (330 ft) sprint', 'the metric value first, with a hyphen'],
        ['it is 5 miles or 10 miles away', `it is 5 miles (8${NBSP}km) or 10 miles (16${NBSP}km) away`, 'or between two imperial values'],
        ['a 6 ft (wide) wall', `a 6 ft (1.83${NBSP}m) (wide) wall`, 'a bracket with a word is not an abbreviation'],
        ['a 13-by-5-foot (4.0 by 1.5 m) etched-glass installation', 'a 13-by-5-foot (4.0 by 1.5 m) etched-glass installation', 'the metric size is already given, with by; seen in Firefox'],
        ['the Four Mile Trail', 'the Four Mile Trail', 'a name'],
        ['Barometer 30.00 in (1016.3 mb)', 'Barometer 30.00 in (1016.3 mb)', 'millibars are metric'],
    ];
    for (const [text, expected, note] of cases) {
        test(`${text} (${note})`, () => assert.equal(metricate(text), expected));
    }
});

describe('found while writing the rules', () => {
    test('heights: 7-foot-2', () => assert.equal(metricate('the 7-foot-2 center'), `the 7-foot-2 (2.2${NBSP}m) center`));
    test('abbreviation dots: 6 ft. 2 in. tall', () => assert.equal(metricate('He is 6 ft. 2 in. tall'), `He is 6 ft. 2 in. (1.88${NBSP}m) tall`));
    test('a full stop after an abbreviation', () => assert.equal(metricate('It weighs 5 lb. Then'), `It weighs 5 lb (2.27${NBSP}kg). Then`));
});
