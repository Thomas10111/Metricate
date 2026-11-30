// Metricate engine: text in, metric values out. No browser code here, so it
// runs in the add-on and in Node alike.
//
// Pipeline (docs/DESIGN.md): tokenize → parse quantities → apply context rules
// → convert → format and place. Each stage gets its own module as it is built.

import type { Conversion, Insertion, Options, Quantity } from './types.ts';

export type * from './types.ts';

export const defaultOptions: Options = {
    imperial: false,
    rounding: true,
};

/** Find the quantities in a block of text (not implemented yet) */
export function findQuantities(_text: string, _options: Options = defaultOptions): Quantity[] {
    return [];
}

/** Convert the quantities in a block of text: where each metric value goes and its numbers and unit (not implemented yet) */
export function conversionsFor(_text: string, _options: Options = defaultOptions): Conversion[] {
    return [];
}

/** Compute the metric text to insert for each quantity (not implemented yet) */
export function insertionsFor(_text: string, _options: Options = defaultOptions): Insertion[] {
    return [];
}

/** Apply insertions to the text; later insertions must not shift earlier ones, so apply from the end */
export function applyInsertions(text: string, insertions: readonly Insertion[]): string {
    const sorted = [...insertions].sort((a, b) => b.at - a.at);
    let result = text;
    for (const { at, text: inserted } of sorted) {
        result = result.slice(0, at) + inserted + result.slice(at);
    }
    return result;
}

/** Convenience for tests: the text with all metric values inserted */
export function metricate(text: string, options: Options = defaultOptions): string {
    return applyInsertions(text, insertionsFor(text, options));
}
