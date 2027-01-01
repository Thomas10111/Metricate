// Word lists for the context rules (context.ts). Most new cases need a word
// here, not new code. All in lower case.

/** After “in”, “stone” or “F”: evidence that it is the unit (3 in wide, 4 in thick, 15 in of rain, 2 in in diameter) */
export const dimensionWords = new Set([
    'of', 'in',
    'wide', 'long', 'tall', 'high', 'deep', 'thick', 'diameter', 'across', 'around', 'apart', 'square',
    'width', 'length', 'height', 'depth', 'thickness', 'radius',
]);

/** After a possible unit: evidence that it is a preposition or something else (in the, in my, in which) */
export const functionWords = new Set([
    'the', 'a', 'an', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this', 'that', 'these', 'those',
    'which', 'what', 'whose', 'who', 'each', 'every', 'all', 'some', 'any', 'no', 'one', 'it', 'them', 'us',
    'him', 'me', 'you', 'we', 'they', 'there', 'here', 'order', 'total', 'part', 'front', 'case', 'time',
    'fact', 'general', 'particular', 'addition', 'between',
]);

/** Words joined to a unit by a hyphen that turn it into something else (in-flight, lb-ft, foot-pounds, stone-to-building) */
export const harmfulJoinedWords = new Set([
    'to', 'flight', 'depth', 'house', 'line', 'law', 'laws', 'store', 'game', 'ft', 'lb', 'lbs', 'pound', 'pounds',
    'foot', 'feet', 'person', 'joke',
]);

/** Shortened words after an opening ‘, which therefore opens no quotation: ‘til, rock ‘n’ roll */
export const elisionWords = new Set(['til', 'tis', 'twas', 'em', 'cause', 'n', 'bout', 'round']);

/** Words between “by” and a temperature: by up to 15 °F, by about 5 °F */
export const differenceFillers = new Set(['up', 'to', 'about', 'around', 'approximately', 'nearly', 'almost', 'as', 'much', 'roughly', 'some']);

/** Words before a temperature that make it a difference: a rise of 5 °F */
export const differenceBefore = new Set(['by', 'of']);
/** Verbs right before a temperature that make it a difference: drops 5 °F, fell 20 °F (not after “to”: rose to 350 °F) */
export const differenceVerbs = new Set([
    'drop', 'drops', 'dropped', 'dropping', 'fall', 'falls', 'fell', 'falling', 'rise', 'rises', 'rose', 'rising',
    'climb', 'climbs', 'climbed', 'climbing', 'jump', 'jumps', 'jumped', 'plunge', 'plunges', 'plunged', 'plummeted',
    'soar', 'soars', 'soared', 'warms', 'warmed', 'cools', 'cooled', 'increase', 'increases', 'increased',
    'decrease', 'decreases', 'decreased', 'dip', 'dips', 'dipped', 'spike', 'spikes', 'spiked',
]);
/** Nouns before “of” that make a temperature after it a difference: a rise of 5 °F */
export const differenceNouns = new Set(['rise', 'drop', 'increase', 'decrease', 'change', 'swing', 'difference', 'gain', 'fall', 'jump']);
/** Words after a temperature that make it a difference: in 25 °F increments, 5 °F warmer */
export const differenceAfter = new Set([
    'increments', 'increment', 'steps', 'warmer', 'cooler', 'colder', 'hotter', 'higher', 'lower',
    'above', 'below', 'difference', 'rise', 'drop', 'change',
]);

/** Words between a bracket and a metric value already given: (about 1,385 kilometers) */
export const approximateWords = new Set(['or', 'about', 'approx', 'approximately', 'around', 'ca', 'c', 'circa', 'roughly', 'nearly', 'some', 'over', 'under']);

/** Currencies written as a word after the amount: (25 euros), (4 million dollars), (650 USD) */
export const currencyWords = new Set(['dollar', 'dollars', 'euro', 'euros', 'usd', 'eur', 'cents']);

/** Metric units, as written after a number the page already gives: (0.79 m), (48km/h), (100 Celsius) */
export const metricWords = new Set([
    'mm', 'cm', 'm', 'km', 'mg', 'g', 'kg', 't', 'ml', 'cl', 'dl', 'l', 'ha',
    'm²', 'km²', 'cm²', 'm2', 'km2', 'm³', 'km³', 'cm³', 'm3', 'km3', 'cc',
    'pa', 'kpa', 'mpa', 'hpa', 'bar', 'mb', 'mbar', 'millibar', 'millibars', 'kw', 'w', 'kmh', 'kph', 'celsius', 'ºc', '℃',
    'millimetre', 'millimetres', 'millimeter', 'millimeters', 'centimetre', 'centimetres', 'centimeter', 'centimeters',
    'metre', 'metres', 'meter', 'meters', 'kilometre', 'kilometres', 'kilometer', 'kilometers',
    'gram', 'grams', 'kilogram', 'kilograms', 'tonne', 'tonnes', 'litre', 'litres', 'liter', 'liters',
    'millilitre', 'millilitres', 'milliliter', 'milliliters', 'hectare', 'hectares', 'kilowatt', 'kilowatts',
    'watt', 'watts', 'megawatt', 'megawatts', 'pascal', 'pascals', 'kilopascal', 'kilopascals',
    'megapascal', 'megapascals', 'hectopascal', 'hectopascals', 'newton', 'newtons', 'kn', 'joule', 'joules', 'kj',
]);

/** Words that can stand between a value and the bracket with its metric value, as Wikipedia's convert template
 *  writes them: 50 ft square (15 m), 7 feet high (2.1 m) */
export const wordsBeforeBracket = new Set(['square', 'high', 'tall', 'wide', 'long', 'deep', 'thick', 'across']);

/** Words before a barometer reading in inches of mercury: Pressure 30.23 in */
export const pressureWords = new Set(['pressure', 'barometer', 'barometric']);

/** Words before a temperature with a glued F that make it an oven temperature: preheat oven to 350F */
export const ovenWords = new Set(['preheat', 'preheated', 'oven']);

/** Energy units before a slash, as in kWh/100 mi (hours are already marked as units by the tokenizer) */
export const energyUnitWords = new Set(['kwh', 'wh']);
