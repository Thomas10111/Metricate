// A test case: a piece of page text and the conversions Metricate should make in it.
//
// Cases describe the quantity, not the exact output text, so they survive
// changes to formatting and rounding: where the value goes, which numbers,
// which unit. Numbers are compared after converting both sides to a base unit
// (so 25.4 cm and 254 mm are equal) and may differ by 1 %, as the rounding
// rule allows; expected values must therefore be exact, not rounded.

import type { Options } from '../../src/types.ts';

export interface ExpectedConversion {
    /** The metric value goes right after this text (its first occurrence, or the nth with `nth`) */
    after: string;
    nth?: number;
    /** One number for a value, two for a range, one per item for a list or a size */
    values: number[];
    /** The metric unit: mm, cm, m, km, m², km², ha, g, kg, mL, L, m³, km³, °C, km/h, m/min, kPa, MPa, kW, L/100 km */
    unit: string;
}

export interface Case {
    text: string;
    /** Every conversion in the text; an empty list means nothing must be converted */
    expect: ExpectedConversion[];
    options?: Partial<Options>;
    /** Where the case comes from (a web page, a code review) */
    source?: string;
    /** Why the expected result is what it is */
    note?: string;
    /** A known limitation that is accepted for now; the case is reported as todo instead of failing */
    limitation?: string;
}

/** Shorthand for a case with one conversion */
export function one(text: string, after: string, values: number | number[], unit: string, extra: Partial<Case> = {}): Case {
    return { text, expect: [{ after, values: Array.isArray(values) ? values : [values], unit }], ...extra };
}

/** Shorthand for a case where nothing must be converted */
export function none(text: string, extra: Partial<Case> = {}): Case {
    return { text, expect: [], ...extra };
}
