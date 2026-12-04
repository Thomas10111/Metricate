// Basic coverage: each unit and each kind of expression at least once.

import { type Case, none, one } from './case.ts';

export const basics: Case[] = [
    // length
    one('a 12 inch board', '12 inch', 30.48, 'cm'),
    one('a 6 ft wall', '6 ft', 1.8288, 'm'),
    one('the 100 yards of the field', '100 yards', 91.44, 'm'),
    one('30 miles away', '30 miles', 48.28, 'km'),
    one('he is 5 ft 10 in tall', '5 ft 10 in', 1.778, 'm', { note: 'feet and inches are one value' }),
    one('1 ft 2 in', '1 ft 2 in', 0.3556, 'm'),
    one('1 yd 2 in', '1 yd 2 in', 0.9652, 'm'),
    one('1 yd 2 inches', '1 yd 2 inches', 0.9652, 'm'),
    one("1' 2\"", "1' 2\"", 35.56, 'cm'),
    one('a 3" pipe', '3"', 7.62, 'cm'),

    // area and volume
    one('30 miles² of forest', 'miles²', 77.7, 'km²'),
    one('a 100 sq ft room', '100 sq ft', 9.29, 'm²'),
    one('100 square feet of office space', '100 square feet', 9.29, 'm²'),
    one('100 ft² of tiles', '100 ft²', 9.29, 'm²'),
    one('5 acres of land', '5 acres', 2.02343, 'ha'),
    one('100 cubic feet of storage', '100 cubic feet', 2831.68, 'L'),
    one('100 ft³ of storage', '100 ft³', 2831.68, 'L'),

    // sizes
    one('S = 1×2 ft', '1×2 ft', [0.3048, 0.6096], 'm', { note: 'a size gives one value per side' }),
    one('S = 1×2 in', '1×2 in', [2.54, 5.08], 'cm'),
    one('V = 1×2×3 in', '1×2×3 in', [2.54, 5.08, 7.62], 'cm'),

    // mass
    one('12 oz of cheese', '12 oz', 340.19, 'g'),
    one('2 pounds of flour', '2 pounds', 907.18, 'g'),
    one('0 pounds of stuff', '0 pounds', 0, 'g'),
    one('1½ pounds of stuff', '1½ pounds', 680.39, 'g'),
    one('1 ½ pounds of stuff', '1 ½ pounds', 680.39, 'g'),
    one('1 lb 2 oz', '1 lb 2 oz', 0.5103, 'kg', { note: 'pounds and ounces are one value' }),
    one('he weighs 10 stone', '10 stone', 63.5, 'kg'),

    // cooking volumes: US customary by default, imperial with the option; cups have their own option
    one('2 cups of milk', '2 cups', 473.18, 'mL'),
    one('2 cups of milk', '2 cups', 473.18, 'mL', { options: { imperial: true }, note: 'a cup on a UK page is usually a US cup' }),
    one('2 cups of milk', '2 cups', 568.26, 'mL', { options: { imperialCups: true } }),
    one('100 fl oz', '100 fl oz', 2957.35, 'mL'),
    one('100 fl oz', '100 fl oz', 2841.31, 'mL', { options: { imperial: true } }),
    one('1 pint of beer', '1 pint', 473.18, 'mL'),
    one('1 pint of beer', '1 pint', 568.26, 'mL', { options: { imperial: true } }),
    one('1 quart of stock', '1 quart', 0.946353, 'L'),
    one('a 1 gallon jug', '1 gallon', 3.78541, 'L'),
    one('a 1 gallon jug', '1 gallon', 4.546, 'L', { options: { imperial: true } }),
    none('2 tbsp of butter and 1 tsp of salt', { note: 'small cooking measures stay as they are by default' }),

    // the text says which system: it wins over the option
    one('3 US gallons of water', '3 US gallons', 11.356235, 'L', { options: { imperial: true } }),
    one('5 U.S. gallons of water', '5 U.S. gallons', 18.92706, 'L', { options: { imperial: true } }),
    one('2 imperial pints', '2 imperial pints', 1.1365225, 'L'),
    one('12 UK cups', '12 UK cups', 3.4095675, 'L'),
    one('5 US fl oz', '5 US fl oz', 147.8676, 'mL', { options: { imperial: true } }),
    one('3 to 5 US gallons', '3 to 5 US gallons', [11.356235, 18.92706], 'L', { options: { imperial: true } }),
    one('1 gal (US)', '1 gal (US)', 3.785412, 'L', { options: { imperial: true } }),
    one('2 pints-UK', '2 pints-UK', 1.1365225, 'L'),
    { text: '30 mpg‑US and 36 mpg‑imp', expect: [
        { after: '30 mpg‑US', values: [7.840486], unit: 'L/100 km' },
        { after: '36 mpg‑imp', values: [7.846531], unit: 'L/100 km' },
    ], source: 'en.wikipedia.org, convert template', note: 'mpg in US and in imperial gallons, as Wikipedia writes them' },
    none('10 US gallons (38 L; 8.3 imp gal)', { note: 'the page already gives the metric value, and the imperial value is a conversion of it' }),
    none('3 British pounds', { note: 'money; only a unit that differs between the systems takes a qualifier' }),
    one('give us 5 gallons', '5 gallons', 18.92706, 'L', { note: 'lower-case “us” is a pronoun, not the system' }),

    // temperature
    one('water boils at 212 °F', '212 °F', 100, '°C'),
    one('212°F', '212°F', 100, '°C'),
    one('212 degrees F', '212 degrees F', 100, '°C'),
    one('212 degrees Fahrenheit', '212 degrees Fahrenheit', 100, '°C'),
    one('a body temperature of 98.6°F', '98.6°F', 37, '°C'),
    one('0 °F', '0 °F', -17.78, '°C'),
    one('-40 °F', '-40 °F', -40, '°C'),
    one('-212 °F', '-212 °F', -135.56, '°C'),
    one('temperatures of 1,203 °F', '1,203 °F', 650.56, '°C'),
    one('32-212 °F', '32-212 °F', [0, 100], '°C'),
    one('Saying 212 °F is the same as saying 100°C', '212 °F', 100, '°C'),
    none('212 Fahrenheit (100 Celsius)', { note: 'the page already gives the metric value' }),
    none('(212 °)', { note: 'a degree sign without F can be an angle' }),

    // speed, fuel economy, power
    one('60 mph', '60 mph', 96.56, 'km/h'),
    one('12 mpg', '12 mpg', 19.6, 'L/100 km'),
    one('300 horsepower', '300 horsepower', 223.71, 'kW'),
    one('a 300 hp engine', '300 hp', 223.71, 'kW'),

    // “in”: inches only with evidence for it, otherwise a preposition
    none('born in 1948 in Ohio', { note: '“in” is a preposition here' }),
    none('a 1 in 10 chance', { note: '“in” followed by a number' }),
    none('born in 1948 in the year of the dragon', { note: 'an article after “in”, and a number that looks like a year' }),
    none('invested 500 in a fund', { note: 'an article after “in”' }),
    none('there were 3 in my class', { note: 'a pronoun after “in”' }),
    one('a 55 in TV', '55 in', 139.7, 'cm', { note: '“a” before the number and a noun after “in”: a size' }),
    one('12 in x 8 in', '8 in', [30.48, 20.32], 'cm', { note: 'part of a size' }),
    one('a board 3 in wide', '3 in', 7.62, 'cm', { note: 'a dimension word after “in”' }),
    one('a pipe of 3 in.', '3 in', 7.62, 'cm', { note: 'end of the sentence' }),
    one('a 10-in screen', '10-in', 25.4, 'cm', { note: 'glued to the number with a hyphen' }),
    one('the screen is 12.3 in', '12.3 in', 31.24, 'cm', { note: 'a decimal' }),
    none('12 in (30 cm)', { note: 'the page already gives the metric value' }),

    // not a unit
    none('No numbers here.'),

    // found in the code review of 2026-12-04
    none('a 2-in-1 laptop', { note: 'a product type, not inches' }),
    one('twenty five feet tall', 'twenty five feet', 7.62, 'm', { note: 'number words without a hyphen' }),
    one('five hundred and fifty feet', 'five hundred and fifty feet', 167.64, 'm'),
    one('two hundred twenty-five feet', 'two hundred twenty-five feet', 68.58, 'm'),
    one('room for twenty five-foot boats', 'five-foot', 1.524, 'm', { note: 'a count before a hyphenated value, as in 2 10-inch pizzas' }),
    one('between 5 and 3 ft', '3 ft', [1.524, 0.9144], 'm', { note: 'a range from high to low' }),
    none('apply 200 pounds per acre', { note: 'a rate, not a pressure; Metricate does not convert mass per area' }),
    none('spread 8 oz per square yard', { note: 'a fabric or spreading weight, not a pressure' }),
    one('the temperature drops 5 °F overnight', '5 °F', 2.7778, '°C', { note: 'a verb makes it a difference' }),
    one('it was 20 °F below zero', 'below zero', -28.8889, '°C', { note: 'the value goes after “zero”' }),
    one('minus 5 ft 10 in', '5 ft 10 in', -1.778, 'm', { note: 'both parts are negative' }),
    none('a box of 3 x 4 x 5 x 6 ft', { note: 'four sides: better nothing than three of them' }),
    one('between 2010 and 5 miles', '5 miles', 8.04672, 'km', { note: 'a year is not the start of a range' }),
    {
        text: 'the high rose about 10 °F to 80 °F',
        expect: [{ after: '10 °F', values: [5.5556], unit: '°C' }, { after: '80 °F', values: [26.6667], unit: '°C' }],
        limitation: 'a change, then the temperature reached; read as one range, the change is shown as −12 °C',
    },
    one('a pack of 6 x 12 oz cans', '12 oz', 340.19, 'g', {
        limitation: 'a count, not a size: “6 x 12 oz” is shown as 170 × 340 g; sizes other than lengths need a unit on every side',
    }),
];
