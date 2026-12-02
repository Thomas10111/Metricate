// Cases found while using the signed add-on (from 2026-12-02), each with the page it came from.

import { type Case, none, one } from './case.ts';

const stern = { source: 'stern.de, 2026-12-02' };
const everest = { source: 'en.wikipedia.org/wiki/Mount_Everest, 2026-12-02' };
const zugspitze = { source: 'en.wikipedia.org/wiki/Zugspitze, 2026-12-02' };
const seriousEats = { source: 'seriouseats.com, chocolate chip cookies, 2026-12-02' };

/** The metric value comes first and the page gives the imperial one after it: nothing to add */
export const metricFirst: Case[] = [
    none('the Zugspitzeck (2,820 m or 9,250 ft) and Schneefernerkopf (2,874 m or 9,429 ft)', { ...zugspitze, note: '“or”, as Wikipedia’s convert template writes it' }),
    none('with more lateral movement (27 mm or 1.1 in)', everest),
    none('(altitudes higher than 8,000 m or 26,000 ft)', everest),
    none('People climb Denali [6,190 m or 20,320 ft] or Aconcagua [6,960 m or 22,834 ft]', everest),
    none("farther from Earth's centre (6,384.4 km or 3,967.1 mi) than that of Everest (6,382.3 km, 3,965.8 mi)", { ...everest, note: 'a comma inside the bracket' }),
    none('the wind gap (Riffelscharte, 2,161 m or 7,090 ft)', zugspitze),
    none('The bulk of Mount Everest, between 7,000 and 8,600 m (23,000 and 28,200 ft), consists of the North Col Formation', { ...everest, note: 'a range with “and” in the bracket' }),
    none('between 2,000 and 2,650 m (6,560 and 8,690 ft)', zugspitze),
    none('ranging in thickness from 1 cm to 1,500 m (0.4 in to 4,900 ft)', { ...everest, note: 'a range with a unit at both ends' }),
    none('Winds commonly attain 160 km/h (100 mph) when it is winter', { ...everest, note: 'a metric unit of several tokens' }),
    none('the route ascended nearly 1,300 vertical metres (4,200 ft)', { ...everest, note: 'a word between the number and the unit' }),
    // and where the metric value before is not the same quantity
    one('a 10 km run or a 5 mile walk', '5 mile', 8.04672, 'km', { note: 'not right before the imperial value' }),
    one('we walked 3 km and then 2 miles (along the river)', '2 miles', 3.218688, 'km'),
];

/** Known limitations: these need an understanding of the sentence, not of the tokens around a value */
export const idioms: Case[] = [
    none('that one change killed both birds with one stone', { ...seriousEats, limitation: 'an idiom: “one stone” is not 6.4 kg' }),
    none('the first person to put two feet on the summit', { ...everest, limitation: 'feet as a body part' }),
];

export const foundInUse: Case[] = [
    // German quotation marks „…“: the closing “ after a number is not an inch sign
    none('Der gesundheitlich angeschlagene Rapper Haftbefehl („069“) hat sich mit einem kleinen Lebenszeichen aus seiner angekündigten Pause gemeldet.', stern),
    none('den rund zweiminütigen Track „GEN 100“ veröffentlicht', stern),
    none('„Model 3”', { note: '„…” as in Polish and Hungarian' }),
    none('‚Nummer 5’ lebt', { note: 'German single quotation marks ‚…‘, closed with ’' }),
    one('ein 27“ Monitor', '27“', 68.58, 'cm', { note: 'German pages write inches as “ too; no „ is open' }),
    one('„Top“ ist der 27“ Monitor', '27“', 68.58, 'cm', { note: 'the quotation „Top“ is closed before the number' }),
];
