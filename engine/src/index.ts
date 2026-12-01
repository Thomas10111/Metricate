// Metricate engine: text in, metric values out. No browser code here, so it
// runs in the add-on and in Node alike.
//
// Pipeline (docs/DESIGN.md): tokenize → parse quantities → apply context rules
// → convert → format and place. Each stage gets its own module as it is built.

import type { Conversion, Insertion, Options, Quantity } from './types.ts';
import { applyContextRules } from './context.ts';
import { convert } from './converter.ts';
import { assumptionLabel, formatMetric } from './formatter.ts';
import { parseQuantities, selectQuantities } from './parser.ts';
import { tokenize } from './tokenizer.ts';

export type * from './types.ts';

export const defaultOptions: Options = {
    imperial: false,
    imperialCups: false,
    rounding: true,
    spoons: false,
};

/** Find the quantities in a block of text: tokenize, parse every candidate, apply the context rules, select the longest */
export function findQuantities(text: string, _options: Options = defaultOptions): Quantity[] {
    const tokens = tokenize(text);
    return selectQuantities(applyContextRules(parseQuantities(tokens), tokens));
}

/** Convert the quantities in a block of text: where each metric value goes, and its numbers and unit */
export function conversionsFor(text: string, options: Options = defaultOptions): Conversion[] {
    return findQuantities(text, options)
        .flatMap(q => {
            const metric = convert(q, options);
            return metric === null ? [] : [{ at: q.span.end, metric }];
        });
}

/** The metric text to insert for each quantity */
export function insertionsFor(text: string, options: Options = defaultOptions): Insertion[] {
    return conversionsFor(text, options).map(c => ({
        at: c.at,
        text: formatMetric(c.metric),
        ...(c.metric.assumed === undefined ? {} : { label: assumptionLabel(c.metric.assumed) }),
    }));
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
