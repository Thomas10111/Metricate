// Small predicates on tokens and quantities, shared by the tokenizer, the
// parser, the context rules and the converter.

import type { Keyword, Shape, Token } from './types.ts';

export const isNumber = (t: Token | undefined): boolean => t?.kind === 'number';
export const isKeyword = (t: Token | undefined, k: Keyword): boolean => t?.kind === 'keyword' && t.keyword === k;
/** A hyphen, as opposed to a range dash or a minus sign: - ‐ ‑ */
export const isHyphen = (t: Token | undefined): boolean => t?.kind === 'dash' && '-‐‑'.includes(t.text);
/** Written without a space before it */
export const glued = (t: Token | undefined): boolean => t !== undefined && !t.spaceBefore;
/** The x or × between the sides of a size */
export const isTimes = (t: Token | undefined): boolean => isKeyword(t, 'x') || t?.kind === 'times';

/** A whole number that looks like a year: 1948, not a length or a weight */
export const looksLikeYear = (value: number): boolean => Number.isInteger(value) && value >= 1000 && value <= 2100;

/** Feet and inches, pounds and ounces: one value in two units */
export const isPair = (shape: Shape): boolean => shape === 'feetAndInches' || shape === 'poundsAndOunces';
