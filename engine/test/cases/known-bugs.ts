// Cases the Everything Metric fork still got wrong at version 3.5.4, mostly
// found on real pages (2026-11-29 and 30). They are why Metricate uses a
// tokenizer and a parser. Duplicates of cases in other files are left out.

import { type Case, none, one } from './case.ts';

export const knownBugs: Case[] = [
    // temperature differences (weather.gov heat index, seriouseats.com)
    one('by up to 15°F.', '15°F', 8.33, '°C', { note: 'a difference: 15 × 5/9, without the 32 offset' }),
    one('in 25°F increments', '25°F', 13.89, '°C', { note: 'a difference' }),

    // number syntax
    one('Passenger Volume, F/R: 53/46 ft³', 'ft³', [1500.8, 1302.58], 'L', { source: 'caranddriver.com', note: 'a list front/rear, not a fraction' }),
    one('Up to 7 3,5” harddrives', '3,5”', 8.89, 'cm', { note: 'a count of 7, and a decimal comma' }),
    none('D-5\'.5"', { note: 'a model name, like the F-16' }),
    one('14-16" wide', '14-16"', [35.56, 40.64], 'cm', { note: 'a range, not -16 inches' }),
    one('into 1/2- to 1/4-inch chunks', '1/4-inch', [12.7, 6.35], 'mm', { source: 'seriouseats.com', note: 'a range from larger to smaller' }),

    // cubic miles written as mi<sup>3</sup> (usgs.gov)
    one('a total volume of about 4 mi³ of water', 'mi³', 16.6727, 'km³', { note: 'mi<sup>3</sup> on the page; the block reader turns a superscript 3 into ³' }),
    none('About 3,100 mi³ (12,900 km³) of water', { note: 'mi<sup>3</sup> and km<sup>3</sup> on the page; the metric value is already given' }),

    // false positives
    none('parallel 54°40′ north', { source: 'en.wikipedia.org/wiki/Mount_Rainier', note: 'arcminutes, not feet' }),
    none('Indicates $3,750 Foot Top Rental', { source: 'en.wikipedia.org/wiki/Empire_State_Building', note: 'a rent per front foot' }),
    none('according to 6sqft', { note: 'the name of a website', limitation: 'a website name that is also a unit; too rare for a rule' }),

    // compound units
    one('30 miles per hour', 'per hour', 48.28, 'km/h'),
    one('45-mile-per-hour speed', '45-mile-per-hour', 72.42, 'km/h'),
    one('1,200 feet per minute', 'per minute', 365.76, 'm/min'),
    one('42 pounds per square foot', 'per square foot', 2.01097, 'kPa'),
    one('18,000 pounds per square inch', 'per square inch', 124.11, 'MPa'),

    // placement
    one('60 mph: 6.8 sec', '60 mph', 96.56, 'km/h', { note: 'before the colon' }),
    one('(Elev. 7 ft)', '7 ft', 2.1336, 'm', { note: 'inside the brackets' }),
    one('two (1-pound) balls', '1-pound', 453.59, 'g', { note: 'inside the brackets' }),
    one('measures up: 14,411 feet"', '14,411 feet', 4392.47, 'm', { note: 'before the closing quotation mark' }),

    // ranges and lists with the unit on every value
    one('range from 20 feet to 35 feet', '35 feet', [6.096, 10.668], 'm'),
    one('warm water (105°F-115°F)', '115°F', [40.56, 46.11], '°C', { note: 'open question: inside or after the brackets' }),
    one('Combined/City/Highway: 44/44/43 mpg', '43 mpg', [5.34579, 5.34579, 5.47011], 'L/100 km'),

    // metric value already given
    none('(300 m/984 ft and taller)'),
    none('2 ft 7 in (0.79 m)'),
    none('860 miles (about 1,385 kilometers)'),

    // numbers in words
    one('about 332.5 million cubic miles', 'cubic miles', 1385920457, 'km³'),
    one('widened by two feet', 'two feet', 0.6096, 'm'),
    one('most within one-half mile of the surface', 'one-half mile', 804.67, 'm'),
    one('between a half and three quarters of an inch', 'of an inch', [1.27, 1.905], 'cm'),
];
