// Parser: finds quantity expressions in tokens (docs/DESIGN.md, Parser).
//
// Every rule is tried at every number and every match is kept, even when
// matches overlap: “20 feet to 35 feet” gives a range and two values. The
// context rules then drop candidates that do not fit, and selectQuantities
// picks the longest of the rest without overlap. A long reading that is
// rejected therefore leaves room for a shorter one (“Route 66-5 miles” is
// not a range, but “5 miles” still is a value).
//
// What the parser cannot settle is recorded in Quantity.doubts and left to
// the context rules: a word that is only sometimes a unit, a quote read as
// feet or inches, a unit joined to a word by a hyphen.

import type { Dimension, Doubt, Keyword, Quantity, Shape, System, Token, UnitId, UnitTerm } from './types.ts';
import { compoundUnits, systemUnits, systemWords, unitDimensions } from './units.ts';

const isNumber = (t: Token | undefined): boolean => t?.kind === 'number';
const isKeyword = (t: Token | undefined, k: Keyword): boolean => t?.kind === 'keyword' && t.keyword === k;
const isDash = (t: Token | undefined): boolean => t?.kind === 'dash';
const isHyphen = (t: Token | undefined): boolean => t?.kind === 'dash' && '-‐‑'.includes(t.text);
/** Written without a space before it */
const glued = (t: Token | undefined): boolean => t !== undefined && !t.spaceBefore;

interface UnitRead {
    terms: UnitTerm[];
    /** Index of the first token after the unit */
    next: number;
    doubts: Doubt[];
}

/** All candidate quantities in the tokens, overlapping */
export function parseQuantities(tokens: Token[]): Quantity[] {
    const found: Quantity[] = [];
    for (let i = 0; i < tokens.length; i++) {
        if (!isNumber(tokens[i])) {
            continue;
        }
        for (const rule of [valueRule, rangeRule, listRule, sizeRule, pairRule]) {
            const q = rule(tokens, i);
            if (q !== null) {
                found.push(q);
            }
        }
    }
    return found;
}

/** The longest candidates that do not overlap, in text order */
export function selectQuantities(candidates: Quantity[]): Quantity[] {
    const length = (q: Quantity) => q.tokens.last - q.tokens.first;
    const sorted = [...candidates].sort((a, b) => length(b) - length(a) || a.tokens.first - b.tokens.first);
    const taken = new Set<number>();
    const chosen: Quantity[] = [];
    for (const q of sorted) {
        let free = true;
        for (let k = q.tokens.first; k <= q.tokens.last && free; k++) {
            free = !taken.has(k);
        }
        if (free) {
            for (let k = q.tokens.first; k <= q.tokens.last; k++) {
                taken.add(k);
            }
            chosen.push(q);
        }
    }
    return chosen.sort((a, b) => a.span.start - b.span.start);
}

// ---- Rules ----

/** number unit: 7 ft, 16-mile, 30 miles per hour, 100 square feet, 33-foot-wide, three quarters of an inch */
function valueRule(tokens: Token[], i: number): Quantity | null {
    const tail = readValueTail(tokens, i);
    return tail === null ? null : make(tokens, 'value', [i], tail.terms, i, tail.next - 1, tail.doubts);
}

/** 3-5 lbs, 8 to 18 mph, 14- to 16-mile, 20 feet to 35 feet, 105°F-115°F, between 100 and 200 ft */
function rangeRule(tokens: Token[], i: number): Quantity | null {
    if (isKeyword(tokens[i - 1], 'x') || tokens[i - 1]?.kind === 'times') {
        return null; // 2 x 4 - 8 ft: the 4 belongs to a size
    }
    const lowerTail = readValueTail(tokens, i);
    let j = lowerTail?.next ?? i + 1;
    // a suspended hyphen: 14- to 16-mile, 5- and 10-foot
    const suspended = lowerTail === null && isHyphen(tokens[j]) && glued(tokens[j])
        && (isKeyword(tokens[j + 1], 'to') || isKeyword(tokens[j + 1], 'and')) && tokens[j + 1]!.spaceBefore;
    if (suspended) {
        j++;
    }
    const between = isKeyword(tokens[i - 1], 'between');
    if (between) {
        if (!isKeyword(tokens[j], 'and')) {
            return null;
        }
        j++;
    } else if (isKeyword(tokens[j], 'to')) {
        j++;
    } else if (isDash(tokens[j]) && !suspended) {
        j++;
    } else {
        return null;
    }
    if (!isNumber(tokens[j])) {
        return null;
    }
    const upperTail = readValueTail(tokens, j);
    if (upperTail === null || (lowerTail !== null && !sameTerms(lowerTail.terms, upperTail.terms))) {
        return null;
    }
    const lower = tokens[i]!.number!.value;
    const upper = tokens[j]!.number!.value;
    // a range goes up, or down to 0 (70–0 mph); it may go down only when it is clearly a range:
    // a unit on both ends, a suspended hyphen (1/2- to 1/4-inch), or “between” (between 5 and 3 ft).
    // Not: Route 66-5 miles, from 2007 to 3 miles, between 2010 and 5 miles
    const year = Number.isInteger(lower) && lower >= 1000 && lower <= 2100;
    if (!(lower < upper || upper === 0 || lowerTail !== null || suspended || (between && !year))) {
        return null;
    }
    const doubts = [...(lowerTail?.doubts ?? []), ...upperTail.doubts];
    return make(tokens, 'range', [i, j], upperTail.terms, between ? i - 1 : i, upperTail.next - 1, doubts);
}

/** 44/44/43 mpg, 53/46 ft³ */
function listRule(tokens: Token[], i: number): Quantity | null {
    if (tokens[i - 1]?.kind === 'slash') {
        return null; // only from the first item
    }
    const items = [i];
    let k = i;
    while (tokens[k + 1]?.kind === 'slash' && glued(tokens[k + 1]) && isNumber(tokens[k + 2]) && glued(tokens[k + 2])) {
        k += 2;
        items.push(k);
    }
    if (items.length < 2) {
        return null;
    }
    const tail = readValueTail(tokens, k);
    return tail === null ? null : make(tokens, 'list', items, tail.terms, i, tail.next - 1, tail.doubts);
}

/** 3 x 4 ft, 1×2×3 in, 4 by 8 feet, 24"x18", 12"W x 8"D x 4"H */
/** The number at i follows an x or × that follows a side: 4 in “3 x 4 ft”, 5 in “3" x 5"” */
export function afterSizeSeparator(tokens: Token[], i: number): boolean {
    const x = tokens[i - 1];
    const side = tokens[i - 2];
    return (isKeyword(x, 'x') || x?.kind === 'times') && (isNumber(side) || side?.kind === 'unit' || side?.kind === 'quote');
}

function sizeRule(tokens: Token[], i: number): Quantity | null {
    if (afterSizeSeparator(tokens, i)) {
        return null; // only from the first side: 3 x 4 x 5 x 6 ft must not leave 4 x 5 x 6 ft
    }
    const sides = [i];
    const units: (UnitRead | null)[] = [];
    let k = i + 1;
    for (;;) {
        const hyphenated = isHyphen(tokens[k]) && glued(tokens[k]) && glued(tokens[k + 1]) && tokens[k + 1]?.kind !== 'keyword';
        const unit = readUnit(tokens, k, false) ?? readQuote(tokens, k) ?? (hyphenated ? readUnit(tokens, k + 1, true) : null); // 5-foot
        units.push(unit);
        if (unit !== null) {
            k = unit.next;
            // a letter for the side: 12"W, 20" H
            if (tokens[k]?.kind === 'word' && /^[WHDL]$/i.test(tokens[k]!.text) && (glued(tokens[k]) || /^[WHDL]$/.test(tokens[k]!.text))) {
                k++;
            }
        }
        const separator = tokens[k];
        // 13-by-5-foot
        if (isHyphen(separator) && glued(separator) && isKeyword(tokens[k + 1], 'by') && glued(tokens[k + 1])
            && isHyphen(tokens[k + 2]) && glued(tokens[k + 2]) && isNumber(tokens[k + 3]) && glued(tokens[k + 3])) {
            sides.push(k + 3);
            k += 4;
            continue;
        }
        if (!(isKeyword(separator, 'x') || separator?.kind === 'times' || isKeyword(separator, 'by')) || !isNumber(tokens[k + 1])) {
            break;
        }
        sides.push(k + 1);
        k += 2;
    }
    const last = units[units.length - 1];
    if (sides.length < 2 || last === null || last === undefined || sides.length > 3) {
        return null;
    }
    if (units.some(u => u !== null && !sameTerms(u.terms, last.terms))) {
        return null;
    }
    const doubts = units.flatMap(u => u?.doubts ?? []);
    return make(tokens, 'size', sides, last.terms, i, k - 1, doubts);
}

/** 5 ft 10 in, 5' 10", 5′ 10″, 1 yd 2 in, 1 lb 2 oz; and heights such as 7-foot-2 (7 ft 2 in) */
function pairRule(tokens: Token[], i: number): Quantity | null {
    const height = heightRule(tokens, i);
    if (height !== null) {
        return height;
    }
    const big = readUnit(tokens, i + 1, false) ?? readQuote(tokens, i + 1);
    if (big === null || big.terms.length !== 1 || big.terms[0]!.power !== 1) {
        return null;
    }
    let j = big.next;
    if (tokens[j]?.kind === 'punctuation' && tokens[j]!.text === '.' && glued(tokens[j])) {
        j++; // 5 ft. 10 in.
    }
    if (!isNumber(tokens[j])) {
        return null;
    }
    const small = readUnit(tokens, j + 1, false) ?? readQuote(tokens, j + 1);
    if (small === null || small.terms.length !== 1 || small.terms[0]!.power !== 1) {
        return null;
    }
    const bigUnit = big.terms[0]!.unit;
    const smallUnit = small.terms[0]!.unit;
    // 5 ft 10 in, 1 yd 2 in, 586 yards 2 feet, 26 miles 385 yards
    const isLengthPair = ((bigUnit === 'foot' || bigUnit === 'yard') && smallUnit === 'inch') || (bigUnit === 'yard' && smallUnit === 'foot')
        || (bigUnit === 'mile' && (smallUnit === 'yard' || smallUnit === 'foot'));
    const isMassPair = bigUnit === 'pound' && smallUnit === 'ounce';
    if (!isLengthPair && !isMassPair) {
        return null;
    }
    // the first unit is evidence that a following “in” means inches
    const doubts = [...big.doubts, ...small.doubts.filter(d => d !== 'possibleUnit')];
    const end = afterAbbreviationDot(tokens, small.next);
    const q = make(tokens, isLengthPair ? 'feetAndInches' : 'poundsAndOunces', [i, j], big.terms, i, end - 1, doubts);
    if (q !== null) {
        q.subunit = smallUnit;
    }
    return q;
}

/** 7-foot-2, 6-foot-11: feet and inches written as a height, the inches without a unit */
function heightRule(tokens: Token[], i: number): Quantity | null {
    const [dash1, foot, dash2, inches] = [tokens[i + 1], tokens[i + 2], tokens[i + 3], tokens[i + 4]];
    if (!(isHyphen(dash1) && glued(dash1) && foot?.kind === 'unit' && foot.unit === 'foot' && glued(foot)
        && isHyphen(dash2) && glued(dash2) && inches?.kind === 'number' && glued(inches))) {
        return null;
    }
    if (!Number.isInteger(inches.number!.value) || inches.number!.value > 11 || isHyphen(tokens[i + 5])) {
        return null; // not inches, or 7-foot-2-inch, which the joined words cover
    }
    const q = make(tokens, 'feetAndInches', [i, i + 4], [{ unit: 'foot', power: 1 }], i, i + 4, []);
    if (q !== null) {
        q.subunit = 'inch';
    }
    return q;
}

// ---- Reading units ----

/** “a 3 in. thick slab”, “6 ft. 2 in. tall”: the dot of an abbreviation belongs to it when the sentence goes on
 *  (a number or a lower-case word follows); at the end of a sentence it is a full stop */
function afterAbbreviationDot(tokens: Token[], next: number): number {
    const [dot, after] = [tokens[next], tokens[next + 1]];
    const abbreviation = tokens[next - 1]!.text.length <= 3;
    return dot?.kind === 'punctuation' && dot.text === '.' && glued(dot) && abbreviation
        && after !== undefined && (after.kind === 'number' || /^\p{Ll}/u.test(after.text)) ? next + 1 : next;
}

/** After a number: an optional joining hyphen, the unit, and words joined to it by hyphens */
function readValueTail(tokens: Token[], n: number): UnitRead | null {
    let j = n + 1;
    const hyphenated = isHyphen(tokens[j]) && glued(tokens[j]) && glued(tokens[j + 1]);
    let qualified = false;
    if (hyphenated) {
        j++;
    } else {
        j = skipArticle(tokens, n, j);
        const system = readSystem(tokens, j); // 3 US gallons, 2 imperial pints, 5 U.S. fl oz
        if (system !== null && j === n + 1 && glued(tokens[j])) {
            return null; // 2.1Imperial pint: a section number glued to a heading, not a quantity
        }
        if (system !== null) {
            j = system.next;
            qualified = true;
        }
    }
    const unit = readUnit(tokens, j, hyphenated) ?? (hyphenated || qualified ? null : readQuote(tokens, j));
    if (unit === null || (qualified && !unit.terms.some(t => systemUnits.has(t.unit)))) {
        return null; // not “3 British pounds”: only a unit that differs between the systems takes a qualifier
    }
    let next = afterAbbreviationDot(tokens, unit.next);
    const after = isHyphen(tokens[next]) && glued(tokens[next]) && glued(tokens[next + 1]) ? readSystem(tokens, next + 1) : null;
    if (after !== null) {
        next = after.next; // 30 mpg-US, 36 mpg-imp, as Wikipedia writes them
    } else if (tokens[next]?.kind === 'open') {
        const inBrackets = readSystem(tokens, next + 1); // 1 gal (US)
        if (inBrackets !== null && tokens[inBrackets.next]?.kind === 'close') {
            next = inBrackets.next + 1;
        }
    }
    const doubts = [...unit.doubts];
    // 33-foot-wide, lb-bag, in-flight, stone-to-building: the context rules decide
    while (isHyphen(tokens[next]) && glued(tokens[next]) && glued(tokens[next + 1])
        && ['word', 'unit', 'keyword'].includes(tokens[next + 1]?.kind ?? '')) {
        next += 2;
        if (!doubts.includes('joinedWord')) {
            doubts.push('joinedWord');
        }
    }
    return { terms: unit.terms, next, doubts };
}

/** US, U.S., UK, U.K., imperial, imp, British, American: which system a gallon, pint or cup is in */
function readSystem(tokens: Token[], k: number): { system: System, next: number } | null {
    const t = tokens[k];
    if (t?.kind !== 'word') {
        return null;
    }
    const system = systemWords[t.text];
    if (system !== undefined) {
        return { system, next: k + 1 };
    }
    // U.S. and U.K. arrive as U . S .
    const [dot, letter, dot2] = [tokens[k + 1], tokens[k + 2], tokens[k + 3]];
    if (t.text === 'U' && dot?.text === '.' && glued(dot) && glued(letter) && (letter?.text === 'S' || letter?.text === 'K')) {
        return { system: letter.text === 'S' ? 'us' : 'imperial', next: dot2?.text === '.' && glued(dot2) ? k + 4 : k + 3 };
    }
    return null;
}

/** The system named inside an expression, if any */
function systemIn(tokens: Token[], first: number, last: number): System | undefined {
    for (let k = first; k <= last; k++) {
        const system = readSystem(tokens, k);
        if (system !== null) {
            return system.system;
        }
    }
    return undefined;
}

/** “three quarters of an inch”, “half a mile”: skip “of” and “a”/“an” after a fraction */
function skipArticle(tokens: Token[], n: number, j: number): number {
    const value = tokens[n]!.number!.value;
    if (value >= 1 && !/\p{L}/u.test(tokens[n]!.text)) {
        return j;
    }
    let k = j;
    if (tokens[k]?.kind === 'word' && tokens[k]!.text.toLowerCase() === 'of') {
        k++;
    }
    if (tokens[k]?.kind === 'word' && /^an?$/i.test(tokens[k]!.text)) {
        return k + 1;
    }
    return j;
}

/** A unit with an optional square or cubic and an optional “per” part: ft, sq ft, ft², miles per hour, pounds per square inch, -mile-per-hour, ft/s */
function readUnit(tokens: Token[], j: number, hyphenated: boolean): UnitRead | null {
    const first = readSimpleUnit(tokens, j, hyphenated);
    if (first === null) {
        return null;
    }
    const doubts: Doubt[] = first.possible ? ['possibleUnit'] : [];
    let terms = first.terms;
    let k = first.next;

    let m = k;
    if (hyphenated) {
        if (isHyphen(tokens[m]) && glued(tokens[m]) && isKeyword(tokens[m + 1], 'per') && glued(tokens[m + 1]) && isHyphen(tokens[m + 2]) && glued(tokens[m + 2])) {
            m += 3;
        }
    } else if (isKeyword(tokens[m], 'per')) {
        m += 1;
    } else if (tokens[m]?.kind === 'slash' && glued(tokens[m]) && glued(tokens[m + 1])) {
        m += 1;
    }
    if (m > k) {
        const denominator = readSimpleUnit(tokens, m, hyphenated);
        if (denominator !== null) {
            terms = [...terms, ...denominator.terms.map(t => ({ unit: t.unit, power: -t.power }))];
            k = denominator.next;
        }
    }
    return { terms, next: k, doubts };
}

/** An optional square or cubic, then one unit token */
function readSimpleUnit(tokens: Token[], j: number, hyphenated: boolean): { terms: UnitTerm[], next: number, possible: boolean } | null {
    let k = j;
    let power = 1;
    if (isKeyword(tokens[k], 'square') || isKeyword(tokens[k], 'cubic')) {
        power = isKeyword(tokens[k], 'square') ? 2 : 3;
        k++;
        if (hyphenated && isHyphen(tokens[k]) && glued(tokens[k])) {
            k++; // 1,200-square-foot
        }
    }
    const t = tokens[k];
    if (t === undefined || t.unit === undefined || (t.kind !== 'unit' && t.kind !== 'word') || (hyphenated && !glued(t))) {
        return null;
    }
    if (t.power !== undefined) {
        if (power !== 1) {
            return null; // square ft²
        }
        power = t.power;
    }
    // square or cubic before it is evidence for the unit: 10 sq in
    return { terms: expand(t.unit, power), next: k + 1, possible: t.kind === 'word' && k === j };
}

/** ' ’ as feet and " ” “ '' as inches; always a doubt for the context rules */
function readQuote(tokens: Token[], j: number): UnitRead | null {
    const t = tokens[j];
    if (t?.kind !== 'quote') {
        return null;
    }
    if (t.text === "'" && tokens[j + 1]?.text === "'" && glued(tokens[j + 1])) {
        return { terms: [{ unit: 'inch', power: 1 }], next: j + 2, doubts: ['quote'] }; // ''
    }
    const unit: UnitId | null = "'’".includes(t.text) ? 'foot' : '"”“'.includes(t.text) ? 'inch' : null;
    return unit === null ? null : { terms: [{ unit, power: 1 }], next: j + 1, doubts: ['quote'] };
}

function expand(unit: UnitId, power: number): UnitTerm[] {
    const parts = compoundUnits[unit];
    return parts === undefined ? [{ unit, power }] : parts.map(p => ({ unit: p.unit, power: p.power * power }));
}

function sameTerms(a: UnitTerm[], b: UnitTerm[]): boolean {
    return a.length === b.length && a.every((t, k) => t.unit === b[k]!.unit && t.power === b[k]!.power);
}

// ---- Dimensions ----

/** What a unit measures, or null when the combination makes no sense (cubic pounds) */
export function dimensionOf(terms: UnitTerm[]): Dimension | null {
    if (terms.length === 1 && terms[0]!.power === 1) {
        const d = unitDimensions[terms[0]!.unit];
        if (d === 'temperature' || d === 'power' || d === 'fuelEconomy') {
            return d;
        }
    }
    const e = { length: 0, mass: 0, time: 0, volume: 0, area: 0 };
    for (const t of terms) {
        const d = unitDimensions[t.unit];
        if (d !== 'length' && d !== 'mass' && d !== 'time' && d !== 'volume' && d !== 'area') {
            return null;
        }
        e[d] += t.power;
    }
    const is = (length: number, mass: number, time: number, volume: number, area: number) =>
        e.length === length && e.mass === mass && e.time === time && e.volume === volume && e.area === area;
    if (is(1, 0, 0, 0, 0)) return 'length';
    if (is(2, 0, 0, 0, 0) || is(0, 0, 0, 0, 1)) return 'area';
    if (is(3, 0, 0, 0, 0) || is(0, 0, 0, 1, 0)) return 'volume';
    if (is(0, 1, 0, 0, 0)) return 'mass';
    if (is(1, 0, -1, 0, 0)) return 'speed';
    // pounds per square inch or foot are a pressure; per acre or square yard they are a rate or a fabric weight,
    // which Metricate does not convert: 200 pounds per acre, 8 oz per square yard
    if (is(-2, 1, 0, 0, 0) && terms.every(t => t.power !== -2 || t.unit === 'inch' || t.unit === 'foot')) return 'pressure';
    if (is(1, 0, 0, -1, 0)) return 'fuelEconomy'; // miles per gallon
    return null;
}

function make(tokens: Token[], shape: Shape, valueIndices: number[], terms: UnitTerm[], first: number, last: number, doubts: Doubt[]): Quantity | null {
    const dimension = dimensionOf(terms);
    if (dimension === null) {
        return null;
    }
    const system = systemIn(tokens, first, last);
    return {
        shape,
        values: valueIndices.map(k => ({ number: tokens[k]!.number!, span: tokens[k]!.span })),
        unit: terms,
        dimension,
        span: { start: tokens[first]!.span.start, end: tokens[last]!.span.end },
        tokens: { first, last },
        doubts: [...new Set(doubts)],
        ...(system === undefined ? {} : { system }),
    };
}
