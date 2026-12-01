// Formatter: the 1 % rounding rule digit for digit (docs/DESIGN.md, Formatter),
// and the converter's choice of metric unit, shown as the text a reader sees.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { formatNumber, roundTemperature, roundValue } from '../src/formatter.ts';
import { defaultOptions, insertionsFor, metricate } from '../src/index.ts';

describe('rounding: at most 1 % error, at least 2 digits, at least the source digits', () => {
    const cases: [exact: number, sourceSigFigs: number, shown: number, note: string][] = [
        [7.62, 1, 7.6, '3 in'],
        [15.24, 1, 15.2, '6 in: 15 would be 1.6 % off'],
        [30.48, 2, 30.5, '12 in'],
        [91.44, 1, 91, '100 yards'],
        [96.56, 2, 97, '60 mph'],
        [1524, 1, 1520, '5,000 ft: 1,500 would be 1.6 % off'],
        [304.9524, 5, 304.95, '1,000.5 ft: the source has 5 digits'],
        [-2.268, 1, -2.27, '-5 lb'],
        [0, 1, 0, 'zero'],
        [1385920456.96, 4, 1386000000, 'about 332,500,000 cubic miles'],
    ];
    for (const [exact, sigFigs, shown, note] of cases) {
        test(`${exact} → ${shown} (${note})`, () => {
            assert.equal(roundValue(exact, sigFigs), shown);
            assert.ok(Math.abs(shown - exact) <= 0.01 * Math.abs(exact));
        });
    }
});

test('a temperature difference follows the 1 % rule, without the offset', async () => {
    const { convert } = await import('../src/converter.ts');
    const q = {
        shape: 'value' as const, values: [{ number: { value: 15, sigFigs: 2 }, span: { start: 0, end: 2 } }],
        unit: [{ unit: 'fahrenheit' as const, power: 1 }], dimension: 'temperatureDifference' as const,
        span: { start: 0, end: 5 }, tokens: { first: 0, last: 1 }, doubts: [],
    };
    assert.deepEqual(convert(q, defaultOptions), { shape: 'value', numbers: [8.3], unit: '°C' });
});

test('temperatures in whole degrees', () => {
    assert.equal(roundTemperature(11.11), 11);
    assert.equal(roundTemperature(-17.78), -18);
    assert.equal(Object.is(roundTemperature(-0.3), 0), true, 'no -0');
});

test('numbers with thousands separators and a real minus sign', () => {
    assert.equal(formatNumber(1386000000), '1,386,000,000');
    assert.equal(formatNumber(304.95), '304.95');
    assert.equal(formatNumber(-2.27), '−2.27');
});

describe('metric unit and text', () => {
    const NBSP = ' ';
    const cases: [text: string, converted: string, note?: string][] = [
        // length: inches in cm, feet and yards in m, miles in km; down below 1, up at the limit
        ['3 inches', `3 inches (7.6${NBSP}cm)`],
        ['0.2 inches', `0.2 inches (5.1${NBSP}mm)`],
        ['7 ft', `7 ft (2.13${NBSP}m)`],
        ['2 ft', `2 ft (61${NBSP}cm)`],
        ['50,000 ft', `50,000 ft (15.2${NBSP}km)`],
        ['0.5 miles', `0.5 miles (800${NBSP}m)`],
        ['5 ft 10 in', `5 ft 10 in (1.78${NBSP}m)`],
        // mass
        ['12 oz', `12 oz (340${NBSP}g)`],
        ['3 lbs', `3 lbs (1.36${NBSP}kg)`],
        ['0.5 lb', `0.5 lb (227${NBSP}g)`],
        ['20,000 lbs', `20,000 lbs (9,100${NBSP}kg)`],
        ['30,000 lbs', `30,000 lbs (13.6${NBSP}t)`],
        ['1 lb 2 oz', `1 lb 2 oz (510${NBSP}g)`],
        // volume
        ['2 cups', `2 cups (470${NBSP}mL${NBSP}US${NBSP}cups)`],
        ['1 gallon', `1 gallon (3.8${NBSP}L${NBSP}US${NBSP}gallon)`],
        ['100 cubic feet', `100 cubic feet (2,830${NBSP}L)`],
        ['1,000 cubic yards', `1,000 cubic yards (760${NBSP}m³)`],
        // area: square feet stay in m² below 1 (6 sq ft is 0.56 m², not 5,600 cm²)
        ['100 sq ft', `100 sq ft (9.3${NBSP}m²)`],
        ['6 sq ft', `6 sq ft (0.56${NBSP}m²)`],
        ['10 sq in', `10 sq in (65${NBSP}cm²)`],
        ['5 acres', `5 acres (2.02${NBSP}ha)`],
        // compound units
        ['60 mph', `60 mph (97${NBSP}km/h)`],
        ['1,200 feet per minute', `1,200 feet per minute (366${NBSP}m/min)`],
        ['42 pounds per square foot', `42 pounds per square foot (2${NBSP}kPa)`],
        ['30 mpg', `30 mpg (7.8${NBSP}L/100 km${NBSP}US${NBSP}mpg)`],
        ['300 hp', `300 hp (224${NBSP}kW)`],
        ['1 ft/s', `1 ft/s (0.305${NBSP}m/s)`],
        ['0.5 psi', `0.5 psi (3.45${NBSP}kPa)`],
        ['0 mpg', '0 mpg', 'no infinite values'],
        ['1e400 ft', '1e400 ft', 'no infinite values'],
        // temperature
        ['212 °F', `212 °F (100${NBSP}°C)`],
        ['98.6°F', `98.6°F (37${NBSP}°C)`],
        // shapes: one unit for all numbers, chosen by the largest
        ['3-5 lbs', `3-5 lbs (1.36 to 2.27${NBSP}kg)`],
        ['3 x 4 ft', `3 x 4 ft (0.91 × 1.22${NBSP}m)`],
        ['44/44/43 mpg', `44/44/43 mpg (5.3/5.3/5.5${NBSP}L/100 km${NBSP}US${NBSP}mpg)`],
        // options
        ['2 tbsp', '2 tbsp', 'small cooking measures stay by default'],
    ];
    for (const [text, converted, note] of cases) {
        test(text + (note ? ` (${note})` : ''), () => {
            assert.equal(metricate(text), converted);
        });
    }
    test('imperial pints', () => {
        assert.equal(metricate('1 pint', { ...defaultOptions, imperial: true }), `1 pint (570${NBSP}mL${NBSP}UK${NBSP}pint)`);
    });
    test('the system shows only where it matters and the text does not say it', () => {
        const uk = { ...defaultOptions, imperial: true };
        assert.equal(metricate('2 pints of milk'), `2 pints (950${NBSP}mL${NBSP}US${NBSP}pints) of milk`);
        assert.equal(metricate('2 pints of milk', uk), `2 pints (1.14${NBSP}L${NBSP}UK${NBSP}pints) of milk`);
        assert.equal(metricate('a 2-gallon bucket', uk), `a 2-gallon (9.1${NBSP}L${NBSP}UK${NBSP}gallons) bucket`);
        assert.equal(metricate('2 cups and 2 pints', uk), `2 cups (470${NBSP}mL${NBSP}US${NBSP}cups) and 2 pints (1.14${NBSP}L${NBSP}UK${NBSP}pints)`, 'cups stay US');
        assert.equal(metricate('2 cups', { ...uk, imperialCups: true }), `2 cups (570${NBSP}mL${NBSP}UK${NBSP}cups)`);
        assert.equal(metricate('12 UK cups'), `12 UK cups (3.4${NBSP}L)`, 'the text says UK');
        assert.equal(metricate('a 6 ft wall', uk), `a 6 ft (1.83${NBSP}m) wall`, 'feet are the same in both');
        assert.equal(metricate('3 US gallons', uk), `3 US gallons (11.4${NBSP}L)`, 'the text says US');
        assert.equal(metricate('2 imperial pints'), `2 imperial pints (1.14${NBSP}L)`, 'the text says imperial');
    });
    test('the label names the unit, singular for 1 and less', () => {
        assert.equal(metricate('1 cup'), `1 cup (237${NBSP}mL${NBSP}US${NBSP}cup)`);
        assert.equal(metricate('½ cup'), `½ cup (118${NBSP}mL${NBSP}US${NBSP}cup)`);
        assert.equal(metricate('1½ cups'), `1½ cups (355${NBSP}mL${NBSP}US${NBSP}cups)`);
        assert.equal(metricate('2 to 3 cups'), `2 to 3 cups (470 to 710${NBSP}mL${NBSP}US${NBSP}cups)`);
        assert.equal(metricate('8 fl oz'), `8 fl oz (237${NBSP}mL${NBSP}US${NBSP}fl${NBSP}oz)`);
        assert.equal(metricate('5 gal'), `5 gal (19${NBSP}L${NBSP}US${NBSP}gallons)`, 'the full word, even when the text abbreviates');
        assert.equal(metricate('30 miles per gallon'), `30 miles per gallon (7.8${NBSP}L/100 km${NBSP}US${NBSP}gallons)`, 'the unit inside a compound unit');
    });
    test('the label is reported with the insertion', () => {
        assert.deepEqual(insertionsFor('2 pints'), [{ at: 7, text: ` (950${NBSP}mL${NBSP}US${NBSP}pints)`, label: `US${NBSP}pints` }]);
        assert.deepEqual(insertionsFor('6 ft'), [{ at: 4, text: ` (1.83${NBSP}m)` }]);
    });
    test('spoons with the option', () => {
        assert.equal(metricate('2 tbsp', { ...defaultOptions, spoons: true }), `2 tbsp (29.6${NBSP}mL${NBSP}US${NBSP}tbsp)`);
    });
});
