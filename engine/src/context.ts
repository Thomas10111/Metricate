// Context rules (docs/DESIGN.md, Context rules): each rule looks at one
// candidate quantity and the tokens around it, and keeps it, rejects it, or
// changes it (a temperature becomes a temperature difference; a doubt is
// settled). Rules see only tokens, never re-read the text, and hardly depend
// on each other's order (signWord runs after temperatureDifference, so
// “minus 20 °F above zero” stays negative). They run before selectQuantities,
// so a rejected candidate leaves room for a shorter one.
//
// The three doubt rules run only on candidates with that doubt. A candidate
// whose doubts are not all settled is dropped: when in doubt, convert nothing.

import {
    approximateWords, currencyWords, differenceAfter, differenceBefore, differenceFillers, differenceNouns, differenceVerbs, dimensionWords,
    elisionWords, energyUnitWords, functionWords, harmfulJoinedWords, metricWords, ovenWords, pressureWords, wordsBeforeBracket,
} from './context-words.ts';
import { afterSizeSeparator } from './parser.ts';
import { glued, isHyphen, isKeyword, isPair, isTimes, looksLikeYear } from './tokens.ts';
import type { Doubt, Quantity, Token } from './types.ts';
import { degreeSigns, degreeWords, footQuotes, inchQuotes } from './units.ts';

/** A rejection that applies to the whole expression: every candidate overlapping this one is rejected too.
 *  “65 mph to 75 mph (105 to 120 km/h)” must not leave “65 mph” to be converted, nor “D-5'.5"” leave “.5"”. */
const rejectExpression = 'rejectExpression';

interface Rule {
    name: string;
    /** The candidate, possibly changed; null to reject it; rejectExpression to reject it and all candidates overlapping it */
    apply(q: Quantity, tokens: Token[]): Quantity | null | typeof rejectExpression;
}

const lower = (t: Token | undefined): string => t?.text.toLowerCase() ?? '';
const isWord = (t: Token | undefined): boolean => t?.kind === 'word' || t?.kind === 'keyword' || t?.kind === 'unit';
const isDegreeSign = (t: Token | undefined): boolean => t?.kind === 'punctuation' && degreeSigns.has(t.text);
const settle = (q: Quantity, doubt: Doubt): Quantity => ({ ...q, doubts: q.doubts.filter(d => d !== doubt) });

/** Index of the token of the first value; differs from q.tokens.first in “between 5 and 10 ft” */
const firstValueIndex = (q: Quantity): number => q.values[0]!.token;

// ---- Rules for every quantity ----

/** the F-16 ft, H-7', SP-44": a number joined to letters by a hyphen is part of a name.
 *  D-5'.5": a number glued to the unit of a number before it continues that expression, so it is not a value of its own */
const nameBeforeNumber: Rule = {
    name: 'name before the number',
    apply(q, tokens) {
        const k = firstValueIndex(q);
        const name = isHyphen(tokens[k - 1]) && glued(tokens[k - 1]) && glued(tokens[k]) && tokens[k - 2]?.kind === 'word';
        const continuation = glued(tokens[k]) && (tokens[k - 1]?.kind === 'quote' || tokens[k - 1]?.kind === 'unit') && tokens[k - 2]?.kind === 'number';
        // Four Mile Trail, Seven Mile Bridge: a number word and a unit, both capitalized
        const title = /^\p{Lu}\p{Ll}/u.test(tokens[k]?.text ?? '') && /^\p{Lu}/u.test(tokens[k + 1]?.text ?? '');
        if (name || title) {
            return rejectExpression;
        }
        // kW⋅h/100 mi: the “per” part of a unit; 181⁄2 ft: the end of a fraction glued to a whole number
        // but not after other words: 3 Years/36,000 Miles, Cost/100 Miles
        const unitBefore = tokens[k - 2]?.unit !== undefined || isMetricUnitAt(tokens, k - 2) || energyUnitWords.has(lower(tokens[k - 2]));
        const afterSlash = (tokens[k - 1]?.kind === 'slash' || '⁄∕'.includes(tokens[k - 1]?.text || 'x')) && glued(tokens[k - 1]) && glued(tokens[k])
            && (unitBefore || tokens[k - 2]?.kind === 'number');
        // only this candidate: the whole expression it continues (5'10", 6′2″) is a candidate of its own
        return continuation || afterSlash ? null : q;
    },
};

/** $3,750 Foot: a price */
const currencyBeforeNumber: Rule = {
    name: 'currency before the number',
    apply(q, tokens) {
        return tokens[firstValueIndex(q) - 1]?.kind === 'currency' ? null : q;
    },
};

/** 100 to 200 pounds (around $130 to $260), 50 pounds ($65), 20 pounds (25 euros): pounds sterling, converted to
 *  another currency in the bracket after. Only the word pound: in “a 100 ft ($50) fence” and “Dog food, 30 lbs ($45)”
 *  the price belongs to the thing measured, and money in pounds is never written lb. */
const poundsAsMoney: Rule = {
    name: 'pounds as money',
    apply(q, tokens) {
        const writtenOut = /^pounds?$/.test(lower(tokens[q.tokens.last]));
        if (q.unit.length !== 1 || q.unit[0]!.unit !== 'pound' || !writtenOut || tokens[q.tokens.last + 1]?.kind !== 'open') {
            return q;
        }
        let k = q.tokens.last + 2;
        while (approximateWords.has(lower(tokens[k])) || ['~', '≈', '.'].includes(tokens[k]?.text ?? '')) {
            k++;
        }
        // US$650: the country glued to the sign
        if (lower(tokens[k]) === 'us' && tokens[k + 1]?.kind === 'currency' && glued(tokens[k + 1])) {
            k++;
        }
        const sign = tokens[k]?.kind === 'currency';
        const word = tokens[k]?.kind === 'number' && currencyWords.has(lower(tokens[k + 1]));
        return sign || word ? rejectExpression : q;
    },
};

/** 54°40′: minutes of arc after degrees, not feet */
const arcminutes: Rule = {
    name: 'arcminutes',
    apply(q, tokens) {
        const k = firstValueIndex(q);
        const afterDegrees = isDegreeSign(tokens[k - 1]) && tokens[k - 2]?.kind === 'number';
        const sign = tokens[k + 1]?.text ?? '';
        const footSign = q.unit[0]?.unit === 'foot' && (sign === '′' || footQuotes.has(sign));
        return afterDegrees && footSign ? null : q;
    },
};

/** 2 ft 7 in (0.79 m), 860 miles (about 1,385 kilometers), 300 m/984 ft, 100 km (62 miles): the page already gives the metric value */
const metricAlreadyGiven: Rule = {
    name: 'metric value already given',
    apply(q, tokens) {
        // after: the rest of the imperial expression (2 ft| 7 in), a bracket, perhaps “about”, a number and a metric unit
        let k = q.tokens.last + 1;
        for (let rest = 0; rest < 6 && continuesExpression(tokens[k]); rest++) {
            k++;
        }
        // a temperature below or above zero, whose value goes after “zero”: 20 °F below zero (−29 °C)
        if (belowOrAboveZero(tokens, k - 1)) {
            k += 2;
        }
        // a word between, as Wikipedia's convert template writes it: 50 ft square (15 m), 7 feet high (2.1 m)
        if (wordsBeforeBracket.has(lower(tokens[k])) && tokens[k + 1]?.kind === 'open') {
            k++;
        }
        // footnote marks and unit abbreviations between: 14,406 ft[b] (4,391 m), cubic miles (mi³) (… cubic kilometers)
        for (let aside = skipAside(tokens, k); aside !== null; aside = skipAside(tokens, k)) {
            k = aside;
        }
        // a bracket, or “or”: (mi³), or 1,386 million cubic kilometers
        const opens = tokens[k]?.kind === 'open';
        if (tokens[k]?.text === ',' && lower(tokens[k + 1]) === 'or') {
            k++;
        }
        // inside a bracket, also a semicolon or comma: 90 nmi (100 mi; 170 km)
        const inBracket = tokens[firstValueIndex(q) - 1]?.kind === 'open' && (tokens[k]?.text === ';' || tokens[k]?.text === ',');
        if (opens || inBracket || lower(tokens[k]) === 'or') {
            k++;
            while (approximateWords.has(lower(tokens[k])) || ['~', '≈', '.'].includes(tokens[k]?.text ?? '')) {
                k++;
            }
            if (tokens[k]?.kind === 'number' && isMetricUnitAt(tokens, skipMetricNumbers(tokens, k))) {
                return rejectExpression;
            }
            // later in the bracket: 350 miles (304 nmi; 563 km), 25 miles (that's more than 132,000 feet, or 40 kilometers)
            for (let j = k; opens && j < k + 16 && tokens[j] !== undefined && tokens[j]!.kind !== 'close' && tokens[j]!.kind !== 'open'; j++) {
                if (tokens[j]!.kind === 'number' && isMetricUnitAt(tokens, skipMetricNumbers(tokens, j))) {
                    return rejectExpression;
                }
            }
        }
        return metricBefore(tokens, firstValueIndex(q)) ? rejectExpression : q;
    },
};

/** Before the imperial value at f: a metric value and a separator. 300 m/984 ft, 100 km (62 miles),
 *  (9,300 km; 5,800 mi), 2,820 m or 9,250 ft, (6,382.3 km, 3,965.8 mi), 160 km/h (100 mph),
 *  1,300 vertical metres (4,200 ft), and ranges: 7,000 and 8,600 m (23,000 and 28,200 ft), 1 cm to 1,500 m (0.4 in to 4,900 ft) */
function metricBefore(tokens: Token[], f: number): boolean {
    // the start of a range whose end is the value at f: (23,000 and| 28,200 ft), (0.4 in to| 4,900 ft)
    for (;;) {
        let j = f - 1;
        const connector = tokens[j]?.kind === 'dash' || isKeyword(tokens[j], 'to') || isKeyword(tokens[j], 'and');
        if (!connector) {
            break;
        }
        j--;
        if (tokens[j]?.unit !== undefined) {
            j--;
        }
        if (tokens[j]?.kind !== 'number') {
            break;
        }
        f = j;
    }
    // words such as “approximately” between the separator and the value: 4.54609 L (approximately 277.4194 cu in)
    // also abbreviated: 42.195 kilometres (c. 26.22 mi)
    while ((approximateWords.has(lower(tokens[f - 1])) && lower(tokens[f - 1]) !== 'or')
        || (tokens[f - 1]?.text === '.' && approximateWords.has(lower(tokens[f - 2])))) {
        f--;
    }
    const separator = tokens[f - 1];
    const comma = separator?.text === ',';
    if (!(separator?.kind === 'slash' || separator?.kind === 'open' || separator?.text === ';' || comma || lower(separator) === 'or')) {
        return false;
    }
    // a footnote mark between the metric value and the separator: 570 mL[citation needed] (20 fl oz)
    let end = f - 1;
    if (tokens[end - 1]?.text === ']') {
        for (let j = end - 2; j >= end - 7 && j >= 0; j--) {
            if (tokens[j]!.text === '[') {
                end = j;
                break;
            }
        }
    }
    // a recipe line that starts with the metric amount, with words about the ingredient before the bracket:
    // 250g of butter, softened (1 cup)
    if (separator?.kind === 'open' && startsWithMetric(tokens, end)) {
        return true;
    }
    // the nearest number before that, with one to three tokens between that hold a metric unit:
    // m, km/h, °C, vertical metres
    for (let n = end - 1; n >= end - 4 && n >= 0; n--) {
        if (tokens[n]!.kind !== 'number') {
            continue;
        }
        const between = tokens.slice(n + 1, end);
        const unit = between.some((_, i) => isMetricUnitAt(tokens, n + 1 + i));
        const plain = between.every(t => isWord(t) || t.kind === 'slash' || isHyphen(t) || isDegreeSign(t));
        // a comma only inside a bracket: (6,382.3 km, 3,965.8 mi), not “we walked 3 km, 2 miles of it uphill”
        const commaAllowed = !comma || tokens[n - 1]?.kind === 'open';
        return between.length > 0 && unit && plain && commaAllowed;
    }
    return false;
}

/** The text starts with a metric amount, followed only by words and commas up to `end` (at most ten tokens):
 *  “300g of icing sugar,sifted (”, not “100 m sprint, then 2 laps of 400 yards (” */
function startsWithMetric(tokens: Token[], end: number): boolean {
    if (tokens[0]?.kind !== 'number' || !isMetricUnitAt(tokens, 1) || end - 1 > 10) {
        return false;
    }
    return tokens.slice(1, end).every(t => isWord(t) || t.text === ',' || isHyphen(t));
}

/** A token that can continue an imperial expression such as 2 ft| 7 in: a number, a unit, a quote.
 *  Not “and”: in “5 ft and 10 lbs (4.5 kg)” the bracket belongs to the pounds only. */
function continuesExpression(t: Token | undefined): boolean {
    return t !== undefined && (t.kind === 'number' || t.unit !== undefined || t.kind === 'quote');
}

/** After a number in a bracket: more numbers of a range or size (1 to 1.5 m, 0.6 x 1.2 m, 4.0 by 1.5 m), then the index of the unit */
function skipMetricNumbers(tokens: Token[], k: number): number {
    let j = k + 1;
    const joins = (t: Token | undefined) =>
        t?.kind === 'dash' || t?.kind === 'slash' || isTimes(t) || isKeyword(t, 'to') || isKeyword(t, 'and') || isKeyword(t, 'by');
    while (joins(tokens[j]) && tokens[j + 1]?.kind === 'number') {
        j += 2;
    }
    return j;
}

/** A metric unit starts at token k: m, km, kg, °C, 100 Celsius, km/h */
function isMetricUnitAt(tokens: Token[], k: number): boolean {
    let j = k;
    if (isHyphen(tokens[j]) && glued(tokens[j])) {
        j++; // 2,000-metre
    }
    if (isKeyword(tokens[j], 'square') || isKeyword(tokens[j], 'cubic')) {
        j++; // three million cubic meters
    }
    const t = tokens[j];
    if (t === undefined) {
        return false;
    }
    if (isDegreeSign(t) && tokens[j + 1]?.text === 'C') {
        return true; // °C
    }
    if (degreeWords.has(lower(t)) && /^(?:C|celsius)$/i.test(tokens[j + 1]?.text ?? '')) {
        return true; // 175 degrees C
    }
    if (t.text === 'C') {
        return true; // (175 C): only checked right after a number given as the metric value
    }
    if (lower(t) === 'metric' && /^(?:tons?|tonnes?)$/i.test(tokens[j + 1]?.text ?? '')) {
        return true; // (2,300 metric tons)
    }
    return isWord(t) && metricWords.has(lower(t));
}

/** A footnote mark [b] or [31], or a bracket without a number such as (mi³): returns the index after it, or null */
function skipAside(tokens: Token[], k: number): number | null {
    const open = tokens[k];
    if (open?.kind !== 'open') {
        return null;
    }
    for (let j = k + 1; j <= k + 4 && j < tokens.length; j++) {
        const t = tokens[j]!;
        if (t.kind === 'close') {
            const inside = tokens.slice(k + 1, j);
            const footnote = open.text === '[' && glued(open);
            const abbreviation = open.text === '(' && inside.length > 0 && inside.every(x => x.kind === 'unit' || (x.kind === 'word' && x.unit !== undefined));
            return footnote || abbreviation ? j + 1 : null;
        }
    }
    return null;
}

/** by up to 15°F, in 25°F increments, a rise of 5°F: a temperature difference, converted without the 32 °F offset */
const temperatureDifference: Rule = {
    name: 'temperature difference',
    apply(q, tokens) {
        if (q.dimension !== 'temperature') {
            return q;
        }
        // 20°F below zero is −20°F: an absolute temperature with a sign, not a difference.
        // The value goes after “zero”, so the bracket does not read as a second minus: 20 °F below zero (−29 °C)
        if (belowOrAboveZero(tokens, q.tokens.last)) {
            const sign = lower(tokens[q.tokens.last + 1]) === 'below' ? -1 : 1;
            const zero = tokens[q.tokens.last + 2]!;
            return {
                ...q,
                values: q.values.map(v => ({ ...v, number: { ...v.number, value: sign * Math.abs(v.number.value) } })),
                tokens: { ...q.tokens, last: q.tokens.last + 2 },
                span: { ...q.span, end: zero.span.end },
            };
        }
        const f = firstValueIndex(q);
        let k = f - 1;
        while (differenceFillers.has(lower(tokens[k]))) {
            k--;
        }
        // a rise of 5 °F, warmer by 5 °F; and a verb right before a single value: drops 5 °F.
        // Not after a word between (dropped to 20 °F, dropped around 20 °F: the value reached), nor a range
        // (rose about 10 °F to 80 °F: its end is a temperature)
        const before = (differenceBefore.has(lower(tokens[k])) && (lower(tokens[k]) === 'by' || differenceNouns.has(lower(tokens[k - 1]))))
            || (differenceVerbs.has(lower(tokens[f - 1])) && q.shape === 'value');
        const after = differenceAfter.has(lower(tokens[q.tokens.last + 1]));
        return before || after ? { ...q, dimension: 'temperatureDifference' } : q;
    },
};

// ---- Rules that settle doubts ----

/** A quote after a number is feet or inches, unless it belongs to a quotation (docs/DESIGN.md) */
const quoteAsUnit: Rule = {
    name: 'quote as feet or inches',
    apply(q, tokens) {
        if (!q.doubts.includes('quote')) {
            return q;
        }
        for (let k = q.tokens.first; k <= q.tokens.last; k++) {
            const t = tokens[k]!;
            if (t.kind !== 'quote' || tokens[k - 1]?.kind !== 'number') {
                continue;
            }
            const number = tokens[k - 1]!.number!;
            if (inchQuotes.has(t.text) && Number.isInteger(number.value) && number.value >= 1000) {
                return null; // NY 10118", its 1931 "gold medal"
            }
            if (t.spaceBefore && isWord(tokens[k + 1]) && glued(tokens[k + 1])) {
                return null; // 747 "Double Decker": the quote opens a quotation
            }
            if (lower(tokens[k + 1]) === 's' && glued(tokens[k + 1])) {
                return null; // the 747's, the 60's: an apostrophe
            }
            if (insideQuotation(tokens, k)) {
                return null; // ‘north of 15’ votes, the “747” project
            }
        }
        return settle(q, 'quote');
    },
};

/** The marks that close a quotation opened with a low quote: German „…“ and ‚…‘, Polish and Hungarian „…” */
const lowQuoteClosers: Record<string, string> = { '„': '“”', '‚': '‘’' };

/** Whether the quote at k closes a quotation that was opened before it */
function insideQuotation(tokens: Token[], k: number): boolean {
    const t = tokens[k]!;
    const family = "'’‘‚".includes(t.text) ? "'’‘‚" : '"”“„';
    const open: string[] = []; // the opening marks of the quotations not yet closed
    for (let j = 0; j < k; j++) {
        const s = tokens[j]!;
        if (s.kind !== 'quote' || !family.includes(s.text)) {
            continue;
        }
        const innermost = open.at(-1);
        if (innermost !== undefined && lowQuoteClosers[innermost]?.includes(s.text)) {
            open.pop(); // „Top“: in German, “ closes
        } else if (opensQuotation(tokens, j)) {
            open.push(s.text);
        } else if (innermost !== undefined && s.text !== '‘' && s.text !== '“') {
            open.pop();
        }
    }
    return open.length > 0;
}

/** A quote that opens a quotation: „ or ‚, ‘ or “ or a straight quote before a word, not after a number, and not ‘90s or ‘til */
function opensQuotation(tokens: Token[], j: number): boolean {
    const s = tokens[j]!;
    const next = tokens[j + 1];
    if (s.text === '„' || s.text === '‚') {
        return true; // never a unit, and never closes
    }
    if (tokens[j - 1]?.kind === 'number' && glued(s)) {
        return false; // 10“ ruler: inches
    }
    if (next === undefined || !glued(next)) {
        return false;
    }
    if (s.text === '‘') {
        // ‘90s, class of ‘99: a shortened year, unless it is a quoted number (‘15’) or size (‘30 x 40’)
        const year = next.kind === 'number' && /^\d{2}$/.test(next.text)
            && !(tokens[j + 2]?.kind === 'quote' && glued(tokens[j + 2])) && !isKeyword(tokens[j + 2], 'x');
        return !year && !elisionWords.has(lower(next));
    }
    if (s.text === '“') {
        return true;
    }
    // straight quotes open only after a space, a bracket or the start
    const previous = tokens[j - 1];
    return (s.text === "'" || s.text === '"') && (previous === undefined || s.spaceBefore || previous.kind === 'open' || previous.kind === 'punctuation');
}

/** “below zero” or “above zero” right after the token at k */
function belowOrAboveZero(tokens: Token[], k: number): boolean {
    const word = lower(tokens[k + 1]);
    return (word === 'below' || word === 'above') && lower(tokens[k + 2]) === 'zero';
}

/** A glued F is a temperature after “at”, “preheat” or “oven”, and after “to” that follows one of them:
 *  roasting at 325F, preheat oven to 350F; not “the 777F” or “upgraded to 747F” */
function ovenBefore(tokens: Token[], k: number): boolean {
    const word = lower(tokens[k - 1]);
    return word === 'at' || ovenWords.has(word) || (word === 'to' && ovenWords.has(lower(tokens[k - 2])));
}

/** “in”, “stone”, “F” are units only with evidence for it (docs/DESIGN.md) */
const possibleUnitEvidence: Rule = {
    name: 'evidence for a possible unit',
    apply(q, tokens) {
        if (!q.doubts.includes('possibleUnit')) {
            return q;
        }
        let u = q.tokens.first;
        while (u <= q.tokens.last && !(tokens[u]!.kind === 'word' && tokens[u]!.unit !== undefined)) {
            u++;
        }
        const unitToken = tokens[u];
        if (unitToken === undefined) {
            return q;
        }
        const f = firstValueIndex(q);
        const number = tokens[f]!;
        const next = tokens[u + 1];
        const fahrenheit = unitToken.unit === 'fahrenheit';
        const inch = unitToken.unit === 'inch';
        const oven = fahrenheit && ovenBefore(tokens, f);

        // evidence against
        if (fahrenheit
            && ((!unitToken.spaceBefore && !oven)
                || (isHyphen(tokens[f - 1]) && glued(number))
                || (next !== undefined && glued(next) && (next.kind === 'dash' || isWord(next))))) {
            return null; // a lone F only as in “212 F” or “roasting at 325F”: not 747-200F, 747-8F or F-BPVJ
        }
        if (inch && tokens.slice(Math.max(0, u - 4), u).some(t => pressureWords.has(lower(t)))) {
            return null; // Pressure 30.23 in: inches of mercury, not a length
        }
        if (next?.kind === 'number' || (inch && isHyphen(next) && glued(next) && tokens[u + 2]?.kind === 'number' && glued(tokens[u + 2]))) {
            return null; // 1 in 10; a 2-in-1 laptop
        }
        if (isWord(next) && !glued(next) && functionWords.has(lower(next)) && !oven) {
            return null; // in the, in my; but bake at 350F for 10 minutes
        }
        if (next?.kind === 'word' && /^\p{Lu}\p{Ll}/u.test(next.text)) {
            return null; // in Ohio
        }
        if (q.shape === 'value' && looksLikeYear(number.number!.value)) {
            return null; // 1948 in: a year
        }

        // evidence for
        const before = tokens[u - 1];
        const article = tokens[f - 1];
        const evidence =
            q.shape === 'size'
            || (isHyphen(before) && glued(before)) // 10-in
            || /[./¼½¾⅛⅜⅝⅞]/.test(number.text) // 12.3 in, 31 1/8 in
            || next === undefined || next.kind === 'punctuation' || next.kind === 'close' || next.kind === 'open' || next.kind === 'quote'
            || isTimes(next) || (isHyphen(next) && glued(next))
            || dimensionWords.has(lower(next))
            || oven // bake at 350F for
            || (fahrenheit && belowOrAboveZero(tokens, u)) // 30 F below zero
            || (inch && /^an?$/i.test(article?.text ?? '') && next.kind === 'word'); // a 55 in TV, but not a 10 stone wall
        return evidence ? settle(q, 'possibleUnit') : null;
    },
};

/** 33-foot-wide is a length; in-flight, lb-ft, foot-pounds and stone-to-building are not */
const joinedWord: Rule = {
    name: 'word joined to the unit',
    apply(q, tokens) {
        if (!q.doubts.includes('joinedWord')) {
            return q;
        }
        // the unit is the first token with a unit after the last number; check only the words joined after it
        let unit = q.values.at(-1)!.token + 1;
        while (unit <= q.tokens.last && tokens[unit]!.unit === undefined) {
            unit++;
        }
        for (let k = unit + 2; k <= q.tokens.last; k += 2) {
            if (isHyphen(tokens[k - 1]) && harmfulJoinedWords.has(lower(tokens[k]))) {
                return null;
            }
        }
        return settle(q, 'joinedWord');
    },
};

/** acre⋅ft, lb·ft: a unit multiplied by another is a different quantity (acre-feet are a volume, not an area),
 *  which Metricate does not convert */
const multipliedUnit: Rule = {
    name: 'unit multiplied by another',
    apply(q, tokens) {
        const dot = tokens[q.tokens.last + 1];
        const next = tokens[q.tokens.last + 2];
        return dot !== undefined && '⋅·'.includes(dot.text) && glued(dot) && isWord(next) && glued(next) ? rejectExpression : q;
    },
};

/** minus 108 F, negative 20 °F: a sign written as a word. Not after a number: 10 minus 3 ft is arithmetic. */
const signWord: Rule = {
    name: 'sign written as a word',
    apply(q, tokens) {
        const k = firstValueIndex(q);
        const word = lower(tokens[k - 1]);
        if ((word !== 'minus' && word !== 'negative') || tokens[k - 2]?.kind === 'number') {
            return q;
        }
        // minus 5 ft 10 in is −(5 ft 10 in): both parts of the pair are negative
        const pair = isPair(q.shape);
        const negative = (v: Quantity['values'][number]) => ({ ...v, number: { ...v.number, value: -Math.abs(v.number.value) } });
        const [first, ...rest] = q.values;
        return { ...q, values: [negative(first!), ...(pair ? rest.map(negative) : rest)] };
    },
};

/** 53 1/2/53 1/2x11x93 1/4", 3 x 4 x 5 x 6 ft: when only the end of a size can be read, converting that end would be wrong.
 *  A side before the x with a unit of its own is a value of its own: 5 ft x 10 ft x 2 in converts each side. */
const sizeTail: Rule = {
    name: 'end of a larger size',
    apply(q, tokens) {
        return afterSizeSeparator(tokens, q.tokens.first) && tokens[q.tokens.first - 2]?.kind === 'number' ? null : q;
    },
};

/** 9-12 FG, 0-1 FT: free throws in a basketball box score, not feet */
const freeThrows: Rule = {
    name: 'free throws',
    apply(q, tokens) {
        const unit = tokens.slice(q.tokens.first, q.tokens.last + 1).find(t => t.unit === 'foot');
        return unit?.text === 'FT' && tokens.some(t => t.text === 'FG') ? rejectExpression : q;
    },
};

const rules: Rule[] = [
    nameBeforeNumber, currencyBeforeNumber, poundsAsMoney, arcminutes, metricAlreadyGiven, temperatureDifference,
    quoteAsUnit, possibleUnitEvidence, joinedWord, multipliedUnit, signWord, sizeTail, freeThrows,
];

/** Apply the context rules to the candidates; drops rejected ones and those with unsettled doubts */
export function applyContextRules(candidates: Quantity[], tokens: Token[]): Quantity[] {
    const rejected: Quantity[] = [];
    const kept = candidates.flatMap(candidate => {
        let q: Quantity = candidate;
        for (const rule of rules) {
            const result = rule.apply(q, tokens);
            if (result === rejectExpression) {
                rejected.push(candidate);
                return [];
            }
            if (result === null) {
                return [];
            }
            q = result;
        }
        return q.doubts.length === 0 ? [q] : [];
    });
    const overlaps = (a: Quantity, b: Quantity) => a.tokens.first <= b.tokens.last && b.tokens.first <= a.tokens.last;
    return kept.filter(q => !rejected.some(r => overlaps(q, r)));
}

/** The names of the rules, for documentation and tests */
export const ruleNames = rules.map(r => r.name);
