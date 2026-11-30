// Metricate engine: text in, metric values out. No browser code here, so it
// runs in the add-on and in Node alike.
//
// Pipeline (docs/DESIGN.md): tokenize → parse quantities → apply context rules
// → convert → format and place. Each stage gets its own module as it is built.

import type { Conversion, Insertion, Options, Quantity } from './types.ts';
import { parseQuantities, selectQuantities } from './parser.ts';
import { tokenize } from './tokenizer.ts';

export type * from './types.ts';

export const defaultOptions: Options = {
    imperial: false,
    rounding: true,
};

/** Find the quantities in a block of text. Context rules are not applied yet, so doubts are not resolved. */
export function findQuantities(text: string, _options: Options = defaultOptions): Quantity[] {
    return selectQuantities(parseQuantities(tokenize(text)));
}

/** Convert the quantities in a block of text: where each metric value goes and its numbers and unit (not implemented yet) */
export function conversionsFor(_text: string, _options: Options = defaultOptions): Conversion[] {
    return [];
}

/** Compute the metric text to insert for each quantity (not implemented yet) */
export function insertionsFor(_text: string, _options: Options = defaultOptions): Insertion[] {
    return [];
}

/** Apply insertions to the text at positions of the original text; several at one position keep their order */
export function applyInsertions(text: string, insertions: readonly Insertion[]): string {
    const sorted = [...insertions].sort((a, b) => a.at - b.at);
    let result = '';
    let from = 0;
    for (const { at, text: inserted } of sorted) {
        result += text.slice(from, at) + inserted;
        from = at;
    }
    return result + text.slice(from);
}

/** Convenience for tests: the text with all metric values inserted */
export function metricate(text: string, options: Options = defaultOptions): string {
    return applyInsertions(text, insertionsFor(text, options));
}
