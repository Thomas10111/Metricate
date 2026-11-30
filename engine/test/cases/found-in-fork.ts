// Cases found while fixing the Everything Metric fork (2026-11-29 and 30),
// on real pages and in code reviews. Where the fork placed a value inside a
// hyphenated word, these cases expect it after the whole word.

import { type Case, none, one } from './case.ts';

const guardian = { source: 'theguardian.com, 2026-11-29' };

export const quotationMarks: Case[] = [
    // a closing ’ of a quotation is not a feet sign
    none('Chris Van Hollen says he has ‘north of 15’ votes days before Senate leader election', guardian),
    none('‘We need 15’'),
    none('He said ‘it’s north of 15’ votes', { note: 'an apostrophe inside the quotation does not close it' }),
    none('‘We’re at 15’'),
    none('‘Don’t say 20’ he said'),
    none('He said ‘15’', { note: 'a quoted two-digit number is not a shortened year' }),
    none('The plan was ‘3 x 4’', { note: 'a quoted size is not in feet' }),
    none('The plan was ‘30 x 40’'),
    one('a 6’ fence', '6’', 1.8288, 'm', { note: 'a ’ outside a quotation is a feet sign' }),
    one('‘nice’ said the 6’ man', '6’', 1.8288, 'm'),
    one('Back in the ‘90s we built a 6’ fence', '6’', 1.8288, 'm', { note: 'a ‘ that shortens a word does not open a quotation' }),
    one('class of ‘99, a 6’ fence', '6’', 1.8288, 'm'),
    one('rock ‘n’ roll on a 6’ stage', '6’', 1.8288, 'm'),
    one('wait ‘til the 6’ fence', '6’', 1.8288, 'm'),
    one('a 3 x 4’ rug', '3 x 4’', [0.9144, 1.2192], 'm'),

    // a double quotation mark after a number is not always inches
    none('its 1931 "gold medal" for', { note: 'opens a quotation' }),
    none('in 1931, "That it is'),
    none('Boeing 747 "Double Decker" model'),
    none('747X vs A380 "How to Reduce Congestion"'),
    none('"Maluti": Boeing 747SP-44"', { note: 'after a model name' }),
    none('New York, NY 10118"', { note: 'a number of 1000 or more' }),
    none('the “747” project', { note: 'closes a quotation' }),
    none('D3D9 "but everyone"'),
    none('Linux Mint 20.2 "Uma"'),
    one('a 12" pizza', '12"', 30.48, 'cm'),
    one('he is 5\' 10" tall', '5\' 10"', 1.778, 'm'),
    one('Laser Cutter (24"x18")', '24"x18"', [60.96, 45.72], 'cm'),
    one('Box 12"W x 8"D x 4"H', '4"H', [30.48, 20.32, 10.16], 'cm'),
    { text: 'a 10“ ruler and a 12” pizza', expect: [
        { after: '10“', values: [25.4], unit: 'cm' },
        { after: '12”', values: [30.48], unit: 'cm' },
    ] },
    one('cushions: 31 1/8 "', '31 1/8 "', 79.06, 'cm'),
];

export const ranges: Case[] = [
    // both ends are converted, in the unit of the upper end
    one('2,990 - 14,000 LBS', 'LBS', [1356.24, 6350.29], 'kg', { note: 'upstream issue #17' }),
    one('2,990-14,000 LBS', 'LBS', [1356.24, 6350.29], 'kg'),
    one('3-5 lbs', '3-5 lbs', [1.36078, 2.26796], 'kg', { note: 'a hyphen between numbers is not a minus sign' }),
    one('6-40 inches', '6-40 inches', [15.24, 101.6], 'cm'),
    one('500 - 2,000 ft', '2,000 ft', [152.4, 609.6], 'm'),
    one('5–60 mph', '5–60 mph', [8.04672, 96.5606], 'km/h'),
    one('8 to 18 mph', '18 mph', [12.8748, 28.9682], 'km/h'),
    one('The 14 to 16-mile hike', '16-mile', [22.53, 25.75], 'km'),
    one('The 14- to 16-mile hike', '16-mile', [22.53, 25.75], 'km', { note: 'the user wants this converted as a range' }),
    one('between 100 and 200 ft', '200 ft', [30.48, 60.96], 'm', { note: '“and” makes a range after “between”' }),
    one('Between 2 and 3 cups', '3 cups', [473.18, 709.77], 'mL'),
    one('between 5- and 10-foot walls', '10-foot', [1.524, 3.048], 'm'),
    one('Add 2–3 cups', '2–3 cups', [473.18, 709.77], 'mL'),
    one('0.5-3 lb', '0.5-3 lb', [0.226796, 1.36078], 'kg'),
    one('0.5-2 miles', '0.5-2 miles', [0.804672, 3.21869], 'km'),
    one('1/2-1 cup', '1/2-1 cup', [118.29, 236.59], 'mL'),
    one('1 1/2 to 2 cups', '2 cups', [354.88, 473.18], 'mL'),
    one('1-1/2 to 2 inches', '2 inches', [3.81, 5.08], 'cm'),
    one('½-1 cup', '½-1 cup', [118.29, 236.59], 'mL'),
    one('¼ to ½ cup', '½ cup', [59.15, 118.29], 'mL'),
    one('-500 to 2,000 ft', '2,000 ft', [-152.4, 609.6], 'm'),
    one('2 990 - 14 000 lbs', '14 000 lbs', [1356.24, 6350.29], 'kg', { note: 'space thousands separators' }),
    one('Braking, 70–0 mph', '70–0 mph', [112.65, 0], 'km/h', { note: 'a range down to 0' }),
    // not ranges
    one('Route 66-5 miles', '5 miles', 8.04672, 'km', { note: 'a lower end that is not smaller is not a range' }),
    one('from 2007 to 3 miles', '3 miles', 4.82803, 'km'),
    one('2 x 4 - 8 ft', '8 ft', 2.4384, 'm', { note: 'the 4 belongs to the size 2 x 4' }),
    one('1 and 2 ft', '2 ft', 0.6096, 'm', { note: '“and” without “between” can be a list; the user decided to convert only 2 ft' }),
];

export const hyphensAndNames: Case[] = [
    none('the F-16 ft', { note: 'a number joined to letters by a hyphen is a name; the user decided not to convert' }),
    none("H-7' D-5'"),
    none('a 1:200 stone-to-building ratio', { note: 'a unit joined to a word that turns it into something else' }),
    none('and 53 in-flight accidents'),
    none('163 lb-ft of torque'),
    none('30,000,000 foot-pounds force'),
    none('an in-depth look'),
    one('a 33-foot-wide road', '33-foot-wide', 10.0584, 'm', { note: 'after the whole adjective, not inside it' }),
    one('a 10 ft-tall wall', 'ft-tall', 3.048, 'm'),
    one('a 3 in-diameter pipe', 'in-diameter', 7.62, 'cm'),
    one('a 10 lb-bag', 'lb-bag', 4.53592, 'kg'),
    one('a 5 mile-radius', 'mile-radius', 8.04672, 'km'),
];

export const numberSyntax: Case[] = [
    one('Elev. 7 ft high', '7 ft', 2.1336, 'm', { source: 'forecast.weather.gov', note: 'a full stop before a number is not a decimal point' }),
    one('a .5 ft gap', '.5 ft', 15.24, 'cm'),
    one('2 10-inch pizzas', '10-inch', 25.4, 'cm', { source: 'simplyrecipes.com', note: 'a count before a value is not part of the number' }),
    one('2 10 inch pizzas', '10 inch', 25.4, 'cm'),
    one('3 2-lb bags', '2-lb', 907.18, 'g'),
    one('2 100-foot towers', '100-foot', 30.48, 'm', { note: 'three digits joined to a word are not thousands' }),
    one('10 000 ft', '10 000 ft', 3048, 'm', { note: 'a space separates thousands when three digits follow' }),
    one('12 345 678 lbs', '12 345 678 lbs', 5599900.8, 'kg'),
    one('1 000-2 000 ft', '1 000-2 000 ft', [304.8, 609.6], 'm'),
    one('2 1/2 inches', '2 1/2 inches', 6.35, 'cm'),
    one('a -5 lb change', '-5 lb', -2.26796, 'kg', { note: 'a minus sign after a space; the fork showed -2,270 g' }),
];

export const volumes: Case[] = [
    one('about 332,500,000 cubic miles of water', 'cubic miles', 1385920457, 'km³', { source: 'usgs.gov', note: 'the fork showed (0 )' }),
    one('10 cu mi', '10 cu mi', 41.68, 'km³'),
    one('1,000 cubic yards', '1,000 cubic yards', 764.55, 'm³'),
    one('2-3 cubic yards', '2-3 cubic yards', [1.52911, 2.29366], 'm³'),
    none('5 cubic pounds', { note: 'a unit without a volume' }),
];
