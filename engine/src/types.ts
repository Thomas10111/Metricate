// The internal representation: what a piece of page text means, independent of
// how it was written (front end) and of how the metric value is shown (back end).
// See docs/DESIGN.md.

/** A range of positions in the block text, end exclusive (UTF-16 code units, as JavaScript strings count) */
export interface Span {
    start: number;
    end: number;
}

// ---- Front end: tokens ----

// The tokenizer describes what a piece of text could be; it never decides
// between readings that need context. Those are left to the parser and the
// context rules: a dash can be a range, a hyphen or a minus sign; a quote can
// be feet or inches or a quotation mark.
export type TokenKind =
    | 'number'      // 14, 2,990, 10 000, 3,5, .5, -5, ½, 1 1/2, 1-1/2, 1.5e3, two, a half, 332.5 million
    | 'unit'        // ft, feet, foot, ′, ″, mi, lb, °F, degrees F, fl oz, mph, ft² (never a quote character)
    | 'keyword'     // to, and, between, from, per, by, up, square (sq, sq.), cubic (cu, cu.), x
    | 'word'        // any other word
    | 'dash'        // - – — − (range, hyphen or minus: decided by the parser)
    | 'slash'       // / (fraction, list or "per": decided by the tokenizer for fractions, else the parser)
    | 'times'       // × * between numbers (the letter x is a word)
    | 'currency'    // $ € £
    | 'open'        // ( [
    | 'close'       // ) ]
    | 'quote'       // ' ’ ‘ " “ ” (feet, inches or a quotation mark: decided by the context rules)
    | 'punctuation' // . , : ; ! ? and other symbols
    | 'break'       // a boundary inside a block, such as <br>; no expression crosses it
    | 'marker';     // a metric value that is already on the page, or that Metricate inserted

export interface Token {
    kind: TokenKind;
    text: string;
    span: Span;
    /** Set for kind 'number' */
    number?: ParsedNumber;
    /** Set for kind 'unit'; also set on a word that is only sometimes a unit (“in”, “stone”,
     *  “second”, “F”): a possible reading that the context rules accept only with evidence */
    unit?: UnitId;
    /** 2 or 3 when written with the unit: ft², in³, ft2, sqft */
    power?: number;
    /** Set for kind 'keyword', in normal form: sq and square are both 'square' */
    keyword?: Keyword;
    /** Whitespace between the previous token and this one */
    spaceBefore: boolean;
}

export interface ParsedNumber {
    value: number;
    /** Significant figures as written, so rounding follows the source: “about 1,000 ft” (1) vs “1,000.5 ft” (5).
     *  0 for fractions and number words, whose precision is not written. */
    sigFigs: number;
}

// ---- Units ----

/** US customary and imperial units the front end recognizes */
export type UnitId =
    | 'inch' | 'foot' | 'yard' | 'mile'
    | 'ounce' | 'pound' | 'stone'
    | 'fluidOunce' | 'cup' | 'pint' | 'quart' | 'gallon' | 'teaspoon' | 'tablespoon'
    | 'acre'
    | 'fahrenheit'
    | 'hour' | 'minute' | 'second'
    | 'horsepower'
    | 'mph'
    | 'psi'
    | 'mpg';

/** Words the parser rules use */
export type Keyword = 'to' | 'and' | 'between' | 'from' | 'per' | 'by' | 'up' | 'square' | 'cubic' | 'x';

/** One factor of a compound unit: pounds per square inch is [{pound, 1}, {inch, -2}] */
export interface UnitTerm {
    unit: UnitId;
    power: number;
}

/** Which gallon, pint, cup or fluid ounce is meant: US customary or imperial (UK) */
export type System = 'us' | 'imperial';

export type Dimension =
    | 'length' | 'area' | 'volume' | 'mass'
    | 'temperature' | 'temperatureDifference'
    | 'speed' | 'pressure' | 'power' | 'fuelEconomy';

// ---- The quantity ----

export type Shape =
    | 'value'          // 7 ft
    | 'range'          // 14 to 16 miles, between 100 and 200 ft
    | 'list'           // 44/44/43 mpg
    | 'size'           // 3 x 4 ft, 12"W x 8"D
    | 'feetAndInches'  // 5' 10", 2 ft 7 in
    | 'poundsAndOunces'; // 1 lb 2 oz

export interface QuantityValue {
    number: ParsedNumber;
    span: Span;
}

/** What the parser could not settle about a quantity; the context rules check each with evidence */
export type Doubt =
    | 'possibleUnit' // a word that is only sometimes a unit: 3 in, 10 stone, 212 F
    | 'quote'        // ' ’ " ” “ read as feet or inches: 6’ fence, 12" pizza
    | 'joinedWord';  // the unit is joined to a word by a hyphen: 33-foot-wide, in-flight, lb-ft

export interface Quantity {
    shape: Shape;
    /** One value, or the ends of a range, the items of a list, the sides of a size;
     *  for feetAndInches and poundsAndOunces the value in unit, then the value in subunit */
    values: QuantityValue[];
    unit: UnitTerm[];
    /** The smaller unit of feetAndInches (inch) and poundsAndOunces (ounce) */
    subunit?: UnitId;
    dimension: Dimension;
    /** The whole expression in the block text; the metric value goes after span.end */
    span: Span;
    /** Token indices of the expression, first and last (inclusive) */
    tokens: { first: number, last: number };
    doubts: Doubt[];
    /** Set when the text says which system is meant: 3 US gallons, 2 imperial pints, 36 mpg-imp */
    system?: System;
}

// ---- Back end ----

export interface MetricValue {
    /** How the numbers are joined: one value, a range (to), a list (/), a size (×) */
    shape: Shape;
    /** Numbers in the metric unit, rounded, one per value of the quantity (one for feet and inches) */
    numbers: number[];
    /** The metric unit as shown: m, km, kg, L, m³, km/h, kPa, °C, L/100 km */
    unit: string;
    /** Set only when the value depends on the system and the text does not say which: the system that was
     *  assumed and the unit it applies to, shown as “US cups” after the value, so the reader sees it and can switch */
    assumed?: Assumption;
}

export interface Assumption {
    system: System;
    /** The unit that differs between the systems: cup in “2 cups”, gallon in “gallons per minute” */
    unit: UnitId;
    /** “2 cups” but “1 cup” and “½ cup” */
    plural: boolean;
}

/** A converted quantity and where its metric value goes, before any formatting */
export interface Conversion {
    /** Position in the block text right after the expression */
    at: number;
    metric: MetricValue;
}

/** Text to insert into the block, at a position of the original text */
export interface Insertion {
    at: number;
    text: string;
    /** “US cups” when the value depends on an assumed system; the label is at the end of text, before the bracket */
    label?: string;
}

export interface Options {
    /** Use imperial (UK) instead of US customary values for gallons, quarts, pints, fluid ounces, spoons and mpg */
    imperial: boolean;
    /** The same for cups, separately: British recipes hardly use cups, so a cup on a UK page is
     *  usually a US cup, and imperial cups only make sense when the reader asks for them */
    imperialCups: boolean;
    /** Round to at most 1 % error; when false, show 2 decimal places */
    rounding: boolean;
    /** Convert teaspoons and tablespoons too; small cooking measures stay as they are by default */
    spoons: boolean;
}
