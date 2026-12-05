// How units and keywords are written. All lookups are in lower case, except
// where a capital matters (F for Fahrenheit).

import type { Keyword, System, UnitId } from './types.ts';

/** A table looked up with words from the page: without Object's prototype, so “constructor” or “toString” find
 *  nothing instead of an inherited function */
export function wordTable<T>(entries: Record<string, T>): Record<string, T> {
    return Object.assign(Object.create(null) as Record<string, T>, entries);
}

/** Words that are units when they follow a number */
export const unitWords: Record<string, UnitId> = wordTable({
    inch: 'inch', inches: 'inch',
    foot: 'foot', feet: 'foot', ft: 'foot',
    yard: 'yard', yards: 'yard', yd: 'yard', yds: 'yard',
    mile: 'mile', miles: 'mile', mi: 'mile',
    ounce: 'ounce', ounces: 'ounce', oz: 'ounce',
    pound: 'pound', pounds: 'pound', lb: 'pound', lbs: 'pound',
    cup: 'cup', cups: 'cup',
    pint: 'pint', pints: 'pint',
    quart: 'quart', quarts: 'quart', qt: 'quart', qts: 'quart',
    gallon: 'gallon', gallons: 'gallon', gal: 'gallon', gals: 'gallon',
    teaspoon: 'teaspoon', teaspoons: 'teaspoon', tsp: 'teaspoon', tsps: 'teaspoon',
    tablespoon: 'tablespoon', tablespoons: 'tablespoon', tbsp: 'tablespoon', tbsps: 'tablespoon',
    acre: 'acre', acres: 'acre',
    fahrenheit: 'fahrenheit', fahrenheits: 'fahrenheit',
    horsepower: 'horsepower', hp: 'horsepower', bhp: 'horsepower',
    mph: 'mph',
    psi: 'psi',
    mpg: 'mpg',
});

/** Words that are more often something else; a unit only with evidence (docs/DESIGN.md, context rules) */
export const possibleUnitWords: Record<string, UnitId> = wordTable({
    in: 'inch',
    stone: 'stone', stones: 'stone',
    hour: 'hour', hours: 'hour', hr: 'hour', hrs: 'hour',
    minute: 'minute', minutes: 'minute', min: 'minute', mins: 'minute',
    second: 'second', seconds: 'second', sec: 'second', secs: 'second',
    h: 'hour', s: 'second', // as in ft/s, mi/h; time alone is never converted
});

/** Unit symbols that are one character */
export const unitSymbols: Record<string, UnitId> = wordTable({
    '′': 'foot', // prime; also arcminutes after a degree sign, which the context rules handle
    '″': 'inch', // double prime
    '℉': 'fahrenheit',
});

/** Units written as one word with the area or volume in it: sqft, cuft */
export const areaVolumeWords: Record<string, [UnitId, number]> = wordTable({
    sqft: ['foot', 2], sqin: ['inch', 2], sqyd: ['yard', 2], sqmi: ['mile', 2],
    cuft: ['foot', 3], cuin: ['inch', 3], cuyd: ['yard', 3], cumi: ['mile', 3],
});

export const keywords: Record<string, Keyword> = wordTable({
    to: 'to', and: 'and', between: 'between', from: 'from', per: 'per', by: 'by', up: 'up',
    square: 'square', sq: 'square',
    cubic: 'cubic', cu: 'cubic',
    x: 'x',
});

/** Words for degrees before F or Fahrenheit: 212 degrees F */
export const degreeWords = new Set(['degree', 'degrees', 'deg']);
/** Degree signs before F: °F, ºF (the masculine ordinal º is often used as a degree sign) */
export const degreeSigns = new Set(['°', 'º']);
/** Quotes read as feet or inches after a number: 6' or 6’, 12" or 12” or 12“ */
export const footQuotes = new Set(["'", '’']);
export const inchQuotes = new Set(['"', '”', '“']);

/** What each unit measures; compound units are built from these (dimensionOf in parser.ts) */
export const unitDimensions: Record<UnitId, 'length' | 'mass' | 'volume' | 'area' | 'time' | 'temperature' | 'power' | 'fuelEconomy'> = {
    inch: 'length', foot: 'length', yard: 'length', mile: 'length',
    ounce: 'mass', pound: 'mass', stone: 'mass',
    fluidOunce: 'volume', cup: 'volume', pint: 'volume', quart: 'volume', gallon: 'volume',
    teaspoon: 'volume', tablespoon: 'volume',
    acre: 'area',
    fahrenheit: 'temperature',
    hour: 'time', minute: 'time', second: 'time',
    horsepower: 'power',
    mph: 'length', // expanded to mile per hour before use
    psi: 'mass', // expanded to pound per square inch before use
    mpg: 'fuelEconomy',
};

/** Units that are short for a compound unit */
export const compoundUnits: Partial<Record<UnitId, { unit: UnitId, power: number }[]>> = {
    mph: [{ unit: 'mile', power: 1 }, { unit: 'hour', power: -1 }],
    psi: [{ unit: 'pound', power: 1 }, { unit: 'inch', power: -2 }],
};

/** Words that say which system a gallon, pint or cup is in: 3 US gallons, 36 mpg-imp. Case matters (“us” is a pronoun);
 *  U.S. and U.K. are read in the parser, because the tokenizer splits them at the dots */
export const systemWords: Record<string, System> = wordTable({
    US: 'us', American: 'us',
    UK: 'imperial', British: 'imperial', imperial: 'imperial', Imperial: 'imperial', imp: 'imperial',
});

/** Units whose size differs between US customary and imperial */
export const systemUnits = new Set<UnitId>(['fluidOunce', 'cup', 'pint', 'quart', 'gallon', 'teaspoon', 'tablespoon', 'mpg']);
