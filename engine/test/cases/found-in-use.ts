// Cases found while using the signed add-on (from 2026-12-02), each with the page it came from.

import { type Case, none, one } from './case.ts';

const stern = { source: 'stern.de, 2026-12-02' };
const everest = { source: 'en.wikipedia.org/wiki/Mount_Everest, 2026-12-02' };
const zugspitze = { source: 'en.wikipedia.org/wiki/Zugspitze, 2026-12-02' };
const seriousEats = { source: 'seriouseats.com, chocolate chip cookies, 2026-12-02' };
const pint = { source: 'en.wikipedia.org/wiki/Pint, 2026-12-02' };
const katrina = { source: 'en.wikipedia.org/wiki/Hurricane_Katrina, 2026-12-02' };
const hoover = { source: 'en.wikipedia.org/wiki/Hoover_Dam, 2026-12-02' };
const englishKitchen = { source: 'theenglishkitchen.co, classic British biscuits, 2026-12-03' };
const marathon ={ source: 'en.wikipedia.org/wiki/Marathon, 2026-12-02' };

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
    none('must specifically request "an Imperial pint of beer" to get 570 mL[citation needed] (20 fl oz).', { ...pint, note: 'a footnote between the metric value and the bracket' }),
    // the metric value after a semicolon or comma in the bracket
    none('tropical storm force winds extended outward around 90 nmi (100 mi; 170 km) from the center', { ...katrina, note: 'Wikipedia’s convert template for nautical miles' }),
    none('a hurricane passing within 65 nautical miles (75 mi; 120 km) of New Orleans', katrina),
    none('a distance of (75 mi, 120 km)', { note: 'a comma instead of the semicolon' }),
    one('(5 miles; a long walk)', '5 miles', 8.04672, 'km', { note: 'no metric value after the semicolon' }),
    one('we drove 100 mi; 170 km more would have been too much', '100 mi', 160.9344, 'km', { note: 'not in a bracket' }),
    one('One US liquid pint of water weighs 1.043 pounds (473.1 g) (16.69 oz)', '1.043 pounds', 473.1, 'g', {
        ...pint, limitation: 'two brackets in a row: the metric value is in the first one; telling it from “231 cubic inches (3.79 L) (3 in × 7 in × 11 in)”, a different quantity, needs the dimension of the metric unit',
    }),
    // the metric value later in the bracket, after another value or words
    none('guaranteed to broadcast over a radius of 350 miles (304 nmi; 563 km)', { source: 'en.wikipedia.org/wiki/Titanic, 2026-12-02' }),
    none("Olympus Mons stands more than 25 miles (that's more than 132,000 feet, or 40 kilometers) high", { source: 'science.nasa.gov/mars/facts, 2026-12-02' }),
    // metric units written out, and words between the separator and the value
    none('the water pressure is over 5,300 pounds per square inch (37 megapascals)', { source: 'en.wikipedia.org/wiki/Titanic, 2026-12-02' }),
    none('exactly 4.54609 L (approximately 277.4194 cu in)', { source: 'en.wikipedia.org/wiki/Imperial_units, 2026-12-02' }),
    // a distance after a slash is the “per” part of a unit
    none('Efficiency 26 kW⋅h/100 mi (16 kWh/100 km)', { source: 'en.wikipedia.org/wiki/Tesla_Model_3, 2026-12-02' }),
    none('uses 26 kWh/100 mi on the highway', { note: 'energy per distance; Metricate does not convert it' }),
    one('Nissan LEAF 75kWh (18 inch Wheels)', '18 inch', 45.72, 'cm', { source: 'fueleconomy.gov, 2026-12-02', note: 'kWh before the bracket is energy, not a metric value of the wheels' }),
    // a dimension word between the value and the bracket, as Wikipedia's convert template writes it
    none('some as large as 50 ft square (15 m) and 5 feet (1.5 m) high', { ...hoover, note: '“square” before the bracket' }),
    none('huge steel buckets 7 feet high (2.1 m) and', hoover),
    none('Each gate weighs 5,000,000 pounds (2,300 metric tons) and can be operated manually', { ...hoover, note: '“metric tons”' }),
    none('followed by a lap (586 yards 2 feet; 536 m) of the track', { ...marathon, note: 'yards and feet as one value' }),
    none('a distance of 42.195 kilometres (c. 26.22 mi), usually run as a road race', { ...marathon, note: '“c.” for circa' }),
    one('the course of 26 miles 385 yards', '26 miles 385 yards', 42.194988, 'km', { note: 'miles and yards as one value' }),
    one('a lap of 586 yards 2 feet', '586 yards 2 feet', 536.4480, 'm'),
    // a recipe line that starts with the metric amount, and the cups in a bracket after the ingredient
    none('250g of butter, softened (1 cup)', englishKitchen),
    none('300g of icing sugar,sifted (2 1/3 cup)', { ...englishKitchen, note: 'no space after the comma' }),
    none('170g of seedless raspberry jam (about 3/4 cup)', englishKitchen),
    none('375g of plain flour, sifted (2 1/2 cups plus 3 TBS)', englishKitchen),
    none('100g caster sugar (1/2 cup plus 3 1/2 TBS)', englishKitchen),
    one('Mix 250g of butter with the sugar (1 cup)', '1 cup', 236.5882365, 'mL', { note: 'the metric amount does not start the line' }),
    one('250g of butter, softened, and 2 cups of flour (sifted)', '2 cups', 473.176473, 'mL', { note: 'another amount after the metric one' }),
    // and where the metric value before is not the same quantity
    one('a 10 km run or a 5 mile walk', '5 mile', 8.04672, 'km', { note: 'not right before the imperial value' }),
    one('we walked 3 km and then 2 miles (along the river)', '2 miles', 3.218688, 'km'),
];

/** Known limitations: these need an understanding of the sentence, not of the tokens around a value */
export const idioms: Case[] = [
    none('that one change killed both birds with one stone', { ...seriousEats, limitation: 'an idiom: “one stone” is not 6.4 kg' }),
    none('the first person to put two feet on the summit', { ...everest, limitation: 'feet as a body part' }),
    none('a fine of 500 pounds', { limitation: 'pounds sterling with no £ sign and no other currency after them' }),
    none('Retailers who sell tobacco products to underage consumers may face immediate fines from local trading standards officers of 100 to 200 pounds, or possible prosecution.', {
        source: 'nytimes.com, UK smoking ban, 2026-12-31, without the dollar amounts in brackets',
        limitation: 'pounds sterling without a £ sign or a currency in brackets after them: only the sentence (“fines”) says it is money',
    }),
];

export const foundInUse: Case[] = [
    // German quotation marks „…“: the closing “ after a number is not an inch sign
    none('Der gesundheitlich angeschlagene Rapper Haftbefehl („069“) hat sich mit einem kleinen Lebenszeichen aus seiner angekündigten Pause gemeldet.', stern),
    none('den rund zweiminütigen Track „GEN 100“ veröffentlicht', stern),
    none('„Model 3”', { note: '„…” as in Polish and Hungarian' }),
    none('‚Nummer 5’ lebt', { note: 'German single quotation marks ‚…‘, closed with ’' }),
    one('ein 27“ Monitor', '27“', 68.58, 'cm', { note: 'German pages write inches as “ too; no „ is open' }),
    one('„Top“ ist der 27“ Monitor', '27“', 68.58, 'cm', { note: 'the quotation „Top“ is closed before the number' }),

    // feet and inches without a space
    one('he is 5\'10" tall', '5\'10"', 1.778, 'm', { note: 'the usual way to write a height' }),
    one('he is 6′2″ tall', '6′2″', 1.8796, 'm'),
    { text: 'Measurement of lifeboats: 1–2: 25\'2" long by 7\'2" wide by 3\'2" deep; 326.6 cubic feet (9.25 m³)', expect: [
        { after: '25\'2"', values: [7.6708], unit: 'm' },
        { after: '7\'2"', values: [2.1844], unit: 'm' },
        { after: '3\'2"', values: [0.9652], unit: 'm' },
    ], source: 'en.wikipedia.org/wiki/Titanic, 2026-12-02', note: 'three values, each feet and inches; the words between keep them from being one size' },

    // a sign written as a word
    one('New Hampshire summit fell to minus 108 F, likely lowest recorded', '108 F', -77.78, '°C', { source: 'en.wikipedia.org/wiki/Mount_Washington_(New_Hampshire), 2026-12-02' }),
    one('a low of minus 20 °F', '20 °F', -28.89, '°C'),
    // a unit joined to another with ⋅: acre-feet are a volume, not an area
    none('Total capacity 28,537,000 acre⋅ft (35.200 km3)', hoover),
    none('a reservoir of 10,000 acre·ft', { note: 'Metricate does not convert acre-feet; better nothing than an area' }),

    // popular pages, 2026-12-04
    none('James finished with 20 points (9-12 FG, 2-3 3Pt, 0-1 FT), seven rebounds, seven assists', { source: 'nba.com, player page, 2026-12-04', note: 'free throws' }),
    one('Roasting at 325F. Been in for 2 hours.', '325F', 162.7778, '°C', { source: 'reddit.com/r/Cooking, 2026-12-04', note: 'a glued F after “at”' }),
    none('Pressure 30.23 in', { source: 'cnn.com/weather, 2026-12-04', note: 'inches of mercury' }),
    none('30.23 in', { source: 'cnn.com/weather, 2026-12-04', limitation: 'the label “Pressure” is in the block before; the engine sees only “30.23 in”' }),
    none('Bookcase corner comb w ext units, white, 53 1/2/53 1/2x11x93 1/4 "', { source: 'ikea.com/us, BILLY, 2026-12-04', note: 'two widths with a slash: better nothing than the end of the size' }),
    none('Bookcase with foldable table, white, 31 1/2x12 3/4/44 1/4x41 3/4 "', { source: 'ikea.com/us, BILLY, 2026-12-04' }),
    one('Bookcase, white, 31 1/2x11x79 1/2 "', '79 1/2 "', [80.01, 27.94, 201.93], 'cm', { source: 'ikea.com/us, BILLY, 2026-12-04' }),
    one('Clinique Happy by Clinique perfume women EDP 1.7 oz New in Box', '1.7 oz', 50.276, 'mL', {
        source: 'ebay.com, 2026-12-04', limitation: 'perfume is sold by the fluid ounce: “oz” is a volume here, which needs to know the product',
    }),

    // fractions with ⁄ (Wikipedia's frac template)
    one('minim (1⁄9600 pint)', '1⁄9600 pint', 0.04928921594, 'mL', { source: 'en.wikipedia.org/wiki/Imperial_units, 2026-12-02', note: 'a denominator of four digits' }),
    one('a length of 39 47⁄127 inches', '39 47⁄127 inches', 100, 'cm', { note: 'a mixed number with a large denominator' }),
    none('At back of end zones 181⁄2 ft. wide', { source: 'en.wikipedia.org/wiki/Gridiron_football, 2026-12-02', note: '18½ with the elements of the page removed: better nothing than “2 ft”' }),

    // a system word glued to a number is not a qualifier
    none('2.1Imperial pint', { ...pint, note: 'a section number in Wikipedia’s table of contents, hidden on the page' }),
    none('2.2US liquid pint', pint),
    one('2 imperial pints', 'imperial pints', 1.1365225, 'L', { note: 'with a space, it is a qualifier' }),

    // pounds sterling without a £ sign: the bracket after gives the amount in another currency
    none('Retailers who sell tobacco products to underage consumers may face immediate fines from local trading standards officers of 100 to 200 pounds (around $130 to $260), or possible prosecution.', {
        source: 'nytimes.com, UK smoking ban, 2026-12-31', note: 'a range of pounds with a dollar conversion in brackets',
    }),
    none('a fine of 500 pounds (about US$650)', { note: '“US” glued to the dollar sign' }),
    none('he was fined 50 pounds ($65) for it', { note: 'no word between the bracket and the currency sign' }),
    none('tickets cost 20 pounds (25 euros)', { note: 'the currency as a word after the number' }),
    none('a bonus of 3 million pounds (4 million dollars)', { note: 'a number word between the number and the currency' }),
    one('the bag weighs 5 pounds (a heavy load)', '5 pounds', 2.26796, 'kg', { note: 'a bracket without money' }),
    one('5 pounds (2 bags)', '5 pounds', 2.26796, 'kg', { note: 'a number in the bracket, but no currency' }),
    one('a 100 ft ($50) fence', '100 ft', 30.48, 'm', { note: 'only pounds can be money: a price after feet is the price of the fence' }),
    one('Dog food, 30 lbs ($45)', '30 lbs', 13.6077711, 'kg', { note: 'money in pounds is never written lb: the price of the bag on a US shop page' }),
    one('Charcoal briquets, 16 lb (around $20)', '16 lb', 7.25747792, 'kg', { note: 'lb without s, and “around” before the price' }),
];
