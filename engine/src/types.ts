// The internal representation: what a piece of page text means, independent of
// how it was written (front end) and of how the metric value is shown (back end).
// See docs/DESIGN.md.

/** A range of positions in the block text, end exclusive (UTF-16 code units, as JavaScript strings count) */
export interface Span {
    start: number;
    end: number;
}

// ---- Front end: tokens ----

export type TokenKind =
    | 'number'      // 14, 2,990, 1 000, 3,5, -5, ½, 1 1/2, two, million
    | 'unit'        // ft, feet, foot, ′, ', mi, lb, °F, mpg
    | 'keyword'     // to, and, between, from, per, by, up to, square, cubic
    | 'word'        // any other word
    | 'dash'        // - – — − (meaning decided by the parser: range, hyphen or minus)
    | 'slash'       // / (fraction, list or "per")
    | 'times'       // x × * between numbers
    | 'currency'    // $ € £
    | 'open'        // ( [ “ ‘ "
    | 'close'       // ) ] ” ’ "
    | 'punctuation' // . , : ; ! ?
    | 'marker';     // a metric value that is already on the page, or that Metricate inserted

export interface Token {
    kind: TokenKind;
    text: string;
    span: Span;
    /** Set for kind 'number' */
    number?: ParsedNumber;
    /** Set for kind 'unit' */
    unit?: UnitId;
    /** Whitespace between the previous token and this one */
    spaceBefore: boolean;
}

export interface ParsedNumber {
    value: number;
    /** Significant figures as written, so rounding follows the source: “about 1,000 ft” vs “1,000.5 ft” */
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
    | 'mpg';

/** One factor of a compound unit: pounds per square inch is [{pound, 1}, {inch, -2}] */
export interface UnitTerm {
    unit: UnitId;
    power: number;
}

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

export interface Quantity {
    shape: Shape;
    /** One value, or the ends of a range, the items of a list, the sides of a size */
    values: QuantityValue[];
    unit: UnitTerm[];
    dimension: Dimension;
    /** The whole expression in the block text; the metric value goes after span.end */
    span: Span;
}

// ---- Back end ----

export interface MetricValue {
    /** Numbers in the metric unit, one per value of the quantity */
    numbers: number[];
    /** The metric unit as shown: m, km, kg, L, m³, km/h, kPa, °C, L/100 km */
    unit: string;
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
}

export interface Options {
    /** Use imperial (UK) instead of US customary values for gallons, pints, cups and fluid ounces */
    imperial: boolean;
    /** Round to about 3 % instead of 2 decimal places */
    rounding: boolean;
}
