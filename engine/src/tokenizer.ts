// Tokenizer: splits block text into tokens with positions (docs/DESIGN.md).
//
// Every written form of a number becomes one number token with its value and
// significant figures; units, unit symbols and keywords get their own tokens
// (spellings in units.ts).
//
// The tokenizer settles what can be settled from the characters alone (is
// "2 10" one number or two?) and leaves the rest to the parser and the
// context rules (is this dash a range or a minus sign? is this “in” inches?).

import type { ParsedNumber, Token, TokenKind } from './types.ts';
import { areaVolumeWords, degreeSigns, degreeWords, keywords, possibleUnitWords, unitSymbols, unitWords } from './units.ts';

export const unicodeFractions: Record<string, number> = {
    '¼': 1 / 4, '½': 1 / 2, '¾': 3 / 4, '⅐': 1 / 7, '⅑': 1 / 9, '⅒': 1 / 10,
    '⅓': 1 / 3, '⅔': 2 / 3, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5,
    '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const fractionSlashes = '/÷∕⁄';
const signs = '+-−';
/** Spaces that may separate groups of thousands: space, no-break space, narrow no-break space, thin space */
const groupSpaces = '    ';
/** Characters after which a + or - is a sign rather than a dash: “a -5 lb change”, “(-40 °F)” */
const beforeSign = '([{“‘„‚"\'≈~:=';

const singleCharKinds: [string, TokenKind][] = [
    ['-–—−‐‑', 'dash'],
    ['/', 'slash'],
    ['×*', 'times'],
    ['$€£¥', 'currency'],
    ['([{', 'open'],
    [')]}', 'close'],
    ['\'’‘‚"“”„', 'quote'],
];

const isDigit = (c: string | undefined): boolean => c !== undefined && c >= '0' && c <= '9';
const isAlphanumeric = (c: string | undefined): boolean => c !== undefined && /[\p{L}\p{N}]/u.test(c);
const isSpace = (c: string | undefined): boolean => c !== undefined && /\s/u.test(c);

const wordPattern = /[\p{L}\p{M}](?:[\p{L}\p{M}\p{N}]|['’](?=\p{L}))*/uy;

interface NumberRead {
    end: number;
    number: ParsedNumber;
}

/** Split text into tokens */
export function tokenize(text: string): Token[] {
    // Read from a copy with full-width digits (０ to ９, used on Chinese and Japanese pages) as ASCII
    // digits. Each is one UTF-16 unit, like its replacement, so positions stay the same.
    const scan = text.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    const tokens: Token[] = [];
    let i = 0;
    let spaceBefore = false;
    const push = (kind: TokenKind, end: number, number?: ParsedNumber) => {
        const token: Token = { kind, text: text.slice(i, end), span: { start: i, end }, spaceBefore };
        if (number !== undefined) {
            token.number = number;
        }
        tokens.push(token);
        i = end;
        spaceBefore = false;
    };

    while (i < text.length) {
        const c = String.fromCodePoint(scan.codePointAt(i)!); // a whole character, also outside the BMP (𝟭, emoji)
        if (isSpace(c)) {
            spaceBefore = true;
            i += c.length;
            continue;
        }
        const ordinal = /^\d+(?:st|nd|rd|th)(?![\p{L}\p{N}])/iu.exec(scan.slice(i));
        if (ordinal !== null) {
            push('word', i + ordinal[0].length); // 1st, 25th: a position, not a quantity
            continue;
        }
        const number = readNumber(scan, i);
        if (number !== null) {
            push('number', number.end, number.number);
            continue;
        }
        if (isDigit(c)) {
            // digits that are not a number, such as a version or a date: 1.2.3, 29.11.2026
            push('word', i + /^[\d.]+/.exec(scan.slice(i))![0].length);
            continue;
        }
        wordPattern.lastIndex = i;
        const word = wordPattern.exec(scan);
        if (word !== null) {
            // “24"x18"”, “3x4”: an x glued to digits is the multiplication sign, not the start of a word
            push('word', i + (/^[xX]\d/.test(word[0]) ? 1 : word[0].length));
            continue;
        }
        const kind = singleCharKinds.find(([chars]) => chars.includes(c))?.[1] ?? 'punctuation';
        push(kind, i + c.length);
    }
    return classifyUnitsAndKeywords(combineUnitPhrases(text, combineAndAHalf(text, combineNumberWords(text, combineWordSequences(text, tokens)))));
}

// ---- Numbers written with digits ----

/** Read a number at position i, or return null when there is none */
function readNumber(text: string, start: number): NumberRead | null {
    let i = start;
    let sign = 1;
    const c = text[i]!;
    if (signs.includes(c)) {
        const next = text[i + 1];
        const startsNumber = isDigit(next) || (next === '.' && isDigit(text[i + 2])) || (next !== undefined && next in unicodeFractions);
        const previous = text[i - 1];
        // a sign must start the number and must not be glued to what comes before: “3-5” is a range, “F-16” a name
        if (!startsNumber || !(previous === undefined || isSpace(previous) || beforeSign.includes(previous))) {
            return null;
        }
        sign = c === '+' ? 1 : -1;
        i++;
    }

    const unicode = unicodeFractions[text[i]!];
    if (unicode !== undefined) {
        return { end: i + 1, number: { value: sign * unicode, sigFigs: 0 } };
    }
    const fraction = readAsciiFraction(text, i);
    if (fraction !== null) {
        return { end: fraction.end, number: { value: sign * fraction.number.value, sigFigs: 0 } };
    }
    const decimal = readDecimal(text, i);
    if (decimal === null) {
        return null;
    }
    if (decimal.isInteger) {
        const mixed = readMixedFraction(text, decimal.end);
        if (mixed !== null) {
            return { end: mixed.end, number: { value: sign * (decimal.number.value + mixed.number.value), sigFigs: 0 } };
        }
    }
    return { end: decimal.end, number: { value: sign * decimal.number.value, sigFigs: decimal.number.sigFigs } };
}

/** Read 1/2, 1 / 2, 15/16 with / ÷ ∕ ⁄; only a proper fraction, and not part of a list such as 44/44/43 or 53/46 */
function readAsciiFraction(text: string, start: number): NumberRead | null {
    if (fractionSlashes.includes(text[start - 1] ?? 'x') || isDigit(text[start - 1])) {
        return null;
    }
    // the fraction slash ⁄ is only ever a fraction, so it takes larger numbers: 1⁄9600 pint
    const match = /^(\d{1,3})\s?[/÷∕]\s?(\d{1,3})(?!\d)(?![.,]\d)/.exec(text.slice(start)) ?? /^(\d{1,5})⁄(\d{1,5})(?!\d)(?![.,]\d)/.exec(text.slice(start));
    if (match === null) {
        return null;
    }
    const end = start + match[0].length;
    if (/^\s?[/÷∕⁄]\s?\d/.test(text.slice(end))) {
        return null; // a list: 44/44/43
    }
    const numerator = Number(match[1]);
    const denominator = Number(match[2]);
    if (numerator < 1 || numerator >= denominator || (denominator > 128 && !match[0].includes('⁄'))) {
        return null; // 53/46 ft³ is a list, 24/7 is not a fraction
    }
    return { end, number: { value: numerator / denominator, sigFigs: 0 } };
}

/** After a whole number: ½, “ ½”, “ 1/2” or “-1/2”, as in 3½, 3 ½, 3 1/2, 1-1/2 */
function readMixedFraction(text: string, start: number): NumberRead | null {
    const unicode = /^[  ]?([¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/.exec(text.slice(start));
    if (unicode !== null) {
        return { end: start + unicode[0].length, number: { value: unicodeFractions[unicode[1]!]!, sigFigs: 0 } };
    }
    const separator = /^(?:[  ]|[-+](?=\d+\s?[/÷∕⁄]))/.exec(text.slice(start)); // 3 1/2, 1-1/2, and Wikipedia's 8+9⁄16
    if (separator === null) {
        return null;
    }
    return readAsciiFraction(text, start + separator[0].length);
}

interface DecimalRead extends NumberRead {
    isInteger: boolean;
}

/** Read digits with thousands separators, a decimal point or comma, and an exponent */
function readDecimal(text: string, start: number): DecimalRead | null {
    let i = start;
    if (text[i] === '.') {
        // a leading point only when it is not the end of a word or a number: “Elev. 7 ft” is 7, not .7
        if (!isDigit(text[i + 1]) || isAlphanumeric(text[i - 1]) || text[i - 1] === '.') {
            return null;
        }
    } else if (!isDigit(text[i])) {
        return null;
    }

    const lead = /^\d*/.exec(text.slice(i))![0];
    let digits = lead;
    i += lead.length;

    // thousands: a comma or a space followed by exactly three digits, after a lead of one to three digits
    let separator: string | null = null;
    while (lead.length >= 1 && lead.length <= 3) {
        const s = text[i];
        if (s === undefined || !(s === ',' || groupSpaces.includes(s))) {
            break;
        }
        const kind = s === ',' ? ',' : ' ';
        if (separator !== null && kind !== separator) {
            break;
        }
        const group = text.slice(i + 1, i + 4);
        if (!/^\d{3}$/.test(group) || isDigit(text[i + 4])) {
            break;
        }
        // “2 100-foot towers”: three digits joined to a word are a value of their own, not thousands
        if (kind === ' ' && /^-\p{L}/u.test(text.slice(i + 4))) {
            break;
        }
        separator = kind;
        digits += group;
        i += 4;
    }

    let isInteger = true;
    if (text[i] === '.' && isDigit(text[i + 1])) {
        const decimals = /^\d+/.exec(text.slice(i + 1))![0];
        if (text[i + 1 + decimals.length] === '.' && isDigit(text[i + 2 + decimals.length])) {
            return null; // a version or a date: 1.2.3
        }
        digits += '.' + decimals;
        i += 1 + decimals.length;
        isInteger = false;
    } else if (separator === null && lead.length >= 1 && lead.length <= 3 && text[i] === ',') {
        // decimal comma: “3,5”, but not in a list such as “8,10,12”, nor after a year: “In 2023,45 people”
        const decimals = /^\d{1,2}(?!\d)/.exec(text.slice(i + 1))?.[0];
        const inList = /^,\d/.test(text.slice(i + 1 + (decimals?.length ?? 0))) || (text[start - 1] === ',' && isDigit(text[start - 2]));
        if (decimals !== undefined && !inList) {
            digits += '.' + decimals;
            i += 1 + decimals.length;
            isInteger = false;
        }
    }

    let exponent = 0;
    const e = /^[eE]([+-]?\d+)/.exec(text.slice(i));
    if (e !== null && !isAlphanumeric(text[i + e[0].length])) {
        exponent = Number(e[1]);
        i += e[0].length;
        isInteger = false;
    }

    const value = Number(digits) * 10 ** exponent;
    return { end: i, isInteger, number: { value, sigFigs: significantFigures(digits) } };
}

/** Significant figures of digits as written: 1,000 has 1, 1,000.5 has 5, 10.00 has 4, 0.05 has 1 */
function significantFigures(digits: string): number {
    if (digits.includes('.')) {
        const all = digits.replace('.', '').replace(/^0+/, '');
        return Math.max(all.length, 1);
    }
    return Math.max(digits.replace(/^0+/, '').replace(/0+$/, '').length, 1);
}

// ---- Numbers written as words ----

const cardinals: Record<string, number> = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19,
};
const tens: Record<string, number> = {
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const fractionWords: Record<string, number> = {
    half: 1 / 2, halves: 1 / 2, third: 1 / 3, thirds: 1 / 3, quarter: 1 / 4, quarters: 1 / 4,
    fourth: 1 / 4, fourths: 1 / 4, eighth: 1 / 8, eighths: 1 / 8,
};
const ordinals = new Set(['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth']);
const scales: Record<string, number> = {
    hundred: 1e2, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12,
};

const lower = (t: Token | undefined): string => t?.kind === 'word' ? t.text.toLowerCase() : '';
const wholeNumber = (t: Token | undefined): number | undefined => cardinals[lower(t)] ?? tens[lower(t)];
const glued = (t: Token | undefined): boolean => t !== undefined && !t.spaceBefore;

/** Merge sequences of number words that add up: twenty five, two hundred fifty, five hundred and fifty, two hundred twenty-five.
 *  Only sequences with such a step; single words, “twenty-five” and “two hundred” are left to combineNumberWords. */
function combineWordSequences(text: string, tokens: Token[]): Token[] {
    const merged: Token[] = [];
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!;
        if (wholeNumber(t) === undefined || tokens[i - 1]?.kind === 'number' || wholeNumber(tokens[i - 1]) !== undefined) {
            merged.push(t);
            continue;
        }
        let total = 0;
        let current = wholeNumber(t)!;
        let adds = false; // a step that adds, which combineNumberWords does not read
        let end = i;
        for (let j = i + 1; j < tokens.length; j++) {
            const w = tokens[j]!;
            const n = wholeNumber(w);
            const part = current % 100;
            if (n !== undefined && w.spaceBefore && !(isDashToken(tokens[j + 1]) && glued(tokens[j + 1]) && cardinals[lower(tokens[j + 2])] === undefined) && part % 10 === 0 && ((part >= 20 && n >= 1 && n <= 9) || (part === 0 && current + total > 0 && n > 0))) {
                current += n; // twenty five; two hundred fifty
                adds = true;
            } else if (isDashToken(w) && glued(w) && part >= 20 && part % 10 === 0 && glued(tokens[j + 1]) && (cardinals[lower(tokens[j + 1])] ?? 0) >= 1 && cardinals[lower(tokens[j + 1])]! <= 9) {
                current += cardinals[lower(tokens[j + 1])]!; // two hundred twenty-five
                j++;
            } else if (lower(w) === 'hundred' && w.spaceBefore && current > 0 && current < 100) {
                current *= 100;
            } else if (scales[lower(w)] !== undefined && lower(w) !== 'hundred' && w.spaceBefore && current > 0) {
                total += current * scales[lower(w)]!;
                current = 0;
            } else if (lower(w) === 'and' && (current >= 100 || total > 0) && current % 100 === 0 && (wholeNumber(tokens[j + 1]) ?? 0) > 0) {
                // five hundred and fifty; not “two and three feet”
            } else {
                break;
            }
            end = j;
        }
        if (!adds || lower(tokens[end]) === 'and') {
            merged.push(t);
            continue;
        }
        const last = tokens[end]!;
        merged.push({
            kind: 'number', text: text.slice(t.span.start, last.span.end), span: { start: t.span.start, end: last.span.end },
            spaceBefore: t.spaceBefore, number: { value: total + current, sigFigs: 0 },
        });
        i = end;
    }
    return merged;
}

const isDashToken = (t: Token | undefined): boolean => t?.kind === 'dash' && t.text === '-';

/** Merge number words into number tokens: two, twenty-five, a half, one-half, three quarters, 332.5 million */
function combineNumberWords(text: string, tokens: Token[]): Token[] {
    const merged: Token[] = [];
    const make = (from: Token, to: Token, value: number, sigFigs: number): Token => ({
        kind: 'number',
        text: text.slice(from.span.start, to.span.end),
        span: { start: from.span.start, end: to.span.end },
        spaceBefore: from.spaceBefore,
        number: { value, sigFigs },
    });

    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!;
        const [next, afterNext] = [tokens[i + 1], tokens[i + 2]];
        const whole = wholeNumber(t);
        const hyphenated = next?.kind === 'dash' && next.text === '-' && glued(next) && glued(afterNext);

        if (tens[lower(t)] !== undefined && hyphenated && ordinals.has(lower(afterNext))) {
            merged.push(t, next!, afterNext!); // Forty-Second Street, Forty-Third Street: a name, not a number
            i += 2;
            continue;
        } else if (whole !== undefined && hyphenated && tens[lower(t)] !== undefined && (cardinals[lower(afterNext)] ?? 0) >= 1 && cardinals[lower(afterNext)]! <= 9) {
            merged.push(make(t, afterNext!, whole + cardinals[lower(afterNext)]!, 0)); // twenty-five
            i += 2;
        } else if (cardinals[lower(t)] !== undefined && hyphenated && fractionWords[lower(afterNext)] !== undefined) {
            merged.push(make(t, afterNext!, cardinals[lower(t)]! * fractionWords[lower(afterNext)]!, 0)); // one-half, three-quarters
            i += 2;
        } else if ((lower(t) === 'a' || lower(t) === 'an') && fractionWords[lower(next)] !== undefined && !lower(next).endsWith('s')) {
            merged.push(make(t, next!, fractionWords[lower(next)]!, 0)); // a half, a quarter
            i += 1;
        } else if (whole !== undefined && fractionWords[lower(next)] !== undefined) {
            merged.push(make(t, next!, whole * fractionWords[lower(next)]!, 0)); // three quarters
            i += 1;
        } else if (whole !== undefined) {
            merged.push(make(t, t, whole, 0)); // two
        } else if (lower(t) === 'half') {
            merged.push(make(t, t, 0.5, 0)); // half an inch
        } else if (t.kind === 'number' && t.number !== undefined && scales[lower(next)] !== undefined && next!.spaceBefore) {
            merged.push(make(t, next!, t.number.value * scales[lower(next)]!, t.number.sigFigs)); // 332.5 million
            i += 1;
        } else {
            merged.push(t);
            continue;
        }
        // a scale word after a number word: two hundred, two hundred thousand
        let last = merged[merged.length - 1]!;
        while (scales[lower(tokens[i + 1])] !== undefined && tokens[i + 1]!.spaceBefore) {
            const scale = tokens[i + 1]!;
            last = make(last, scale, last.number!.value * scales[lower(scale)]!, last.number!.sigFigs);
            merged[merged.length - 1] = last;
            i += 1;
        }
    }
    return merged;
}

/** “2 and a half”, “two and a quarter”: a number plus a fraction */
function combineAndAHalf(text: string, tokens: Token[]): Token[] {
    const merged: Token[] = [];
    for (let i = 0; i < tokens.length; i++) {
        const [t, and, fraction] = [tokens[i]!, tokens[i + 1], tokens[i + 2]];
        if (t.kind === 'number' && Number.isInteger(t.number!.value) && lower(and) === 'and'
            && fraction?.kind === 'number' && /^an? /i.test(fraction.text) && fraction.number!.value < 1) {
            merged.push({
                kind: 'number', text: text.slice(t.span.start, fraction.span.end), span: { start: t.span.start, end: fraction.span.end },
                spaceBefore: t.spaceBefore, number: { value: t.number!.value + fraction.number!.value, sigFigs: 0 },
            });
            i += 2;
        } else {
            merged.push(t);
        }
    }
    return merged;
}

// ---- Units and keywords ----

/** Merge units written as several tokens: °F, ° F, degrees F, deg Fahrenheit, fl oz, fl. oz, fluid ounces, ′′; and sq. or cu. with its dot */
function combineUnitPhrases(text: string, tokens: Token[]): Token[] {
    const merged: Token[] = [];
    const make = (from: Token, to: Token, kind: TokenKind): Token => ({
        kind,
        text: text.slice(from.span.start, to.span.end),
        span: { start: from.span.start, end: to.span.end },
        spaceBefore: from.spaceBefore,
    });
    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!;
        const next = tokens[i + 1];
        const word = t.kind === 'word' ? t.text.toLowerCase() : '';
        // a dot glued to an abbreviation: fl. oz, sq. ft
        const dotted = next?.kind === 'punctuation' && next.text === '.' && !next.spaceBefore;
        const afterAbbreviation = dotted ? tokens[i + 2] : next;
        const afterWord = afterAbbreviation?.kind === 'word' ? afterAbbreviation.text : '';

        if (degreeSigns.has(t.text) && next?.kind === 'word' && next.text === 'F') {
            merged.push({ ...make(t, next, 'unit'), unit: 'fahrenheit' }); // °F, ° F, ºF
            i += 1;
        } else if (degreeWords.has(word) && next?.kind === 'word' && (next.text === 'F' || next.text.toLowerCase() === 'fahrenheit')) {
            merged.push({ ...make(t, next, 'unit'), unit: 'fahrenheit' }); // degrees F, degrees Fahrenheit
            i += 1;
        } else if (word === 'fl' && /^(oz|ounces?)$/i.test(afterWord)) {
            merged.push({ ...make(t, afterAbbreviation!, 'unit'), unit: 'fluidOunce' }); // fl oz, fl. oz
            i += dotted ? 2 : 1;
        } else if (word === 'fluid' && /^(oz|ounces?)$/i.test(next?.kind === 'word' ? next.text : '')) {
            merged.push({ ...make(t, next!, 'unit'), unit: 'fluidOunce' }); // fluid ounces
            i += 1;
        } else if ((word === 'sq' || word === 'cu') && dotted) {
            merged.push({ ...make(t, next!, 'keyword'), keyword: word === 'sq' ? 'square' : 'cubic' }); // sq. ft
            i += 1;
        } else if (t.text === '′' && next?.text === '′' && !next.spaceBefore) {
            merged.push({ ...make(t, next, 'unit'), unit: 'inch' }); // ′′ written for ″
            i += 1;
        } else {
            merged.push(t);
        }
    }
    return merged;
}

/** Mark single tokens that are units, possible units or keywords */
function classifyUnitsAndKeywords(tokens: Token[]): Token[] {
    for (const t of tokens) {
        if (t.kind === 'punctuation' && unitSymbols[t.text] !== undefined) {
            t.kind = 'unit';
            t.unit = unitSymbols[t.text]!;
            continue;
        }
        if (t.kind !== 'word') {
            continue;
        }
        const word = t.text.toLowerCase();
        const powered = /^(\p{L}+)([²³23])$/u.exec(word); // ft², in³, ft2
        const base = powered?.[1] ?? '';
        if (unitWords[word] !== undefined) {
            t.kind = 'unit';
            t.unit = unitWords[word]!;
        } else if (t.text === 'ºF') {
            t.kind = 'unit'; // º is a letter in Unicode, so ºF is read as one word
            t.unit = 'fahrenheit';
        } else if (powered !== null && (unitWords[base] ?? possibleUnitWords[base]) !== undefined) {
            t.kind = 'unit';
            t.unit = (unitWords[base] ?? possibleUnitWords[base])!;
            t.power = powered[2] === '²' || powered[2] === '2' ? 2 : 3;
        } else if (areaVolumeWords[word] !== undefined) {
            t.kind = 'unit';
            [t.unit, t.power] = areaVolumeWords[word]!;
        } else if (keywords[word] !== undefined) {
            t.kind = 'keyword';
            t.keyword = keywords[word]!;
        } else if (possibleUnitWords[word] !== undefined) {
            t.unit = possibleUnitWords[word]!; // stays a word: “in”, “stone”, “second”
        } else if (t.text === 'F') {
            t.unit = 'fahrenheit'; // 212 F, but also a grade or a name
        }
    }
    return tokens;
}
