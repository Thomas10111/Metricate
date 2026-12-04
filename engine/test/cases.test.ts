// Runs every case in engine/test/cases/ through conversionsFor.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { convertExact } from '../src/converter.ts';
import { conversionsFor, defaultOptions, findQuantities, metricate } from '../src/index.ts';
import type { Conversion } from '../src/types.ts';
import type { Case, ExpectedConversion } from './cases/case.ts';
import { basics } from './cases/basics.ts';
import { quotationMarks, ranges, hyphensAndNames, numberSyntax, volumes } from './cases/found-in-fork.ts';
import { knownBugs } from './cases/known-bugs.ts';
import { realPages } from './cases/real-pages.ts';
import { foundInUse, idioms, metricFirst } from './cases/found-in-use.ts';

/** Metric units as [base unit, size in the base unit] */
const unitSizes: Record<string, [string, number]> = {
    'mm': ['m', 1e-3], 'cm': ['m', 1e-2], 'm': ['m', 1], 'km': ['m', 1e3],
    'cm²': ['m²', 1e-4], 'm²': ['m²', 1], 'ha': ['m²', 1e4], 'km²': ['m²', 1e6],
    'mL': ['L', 1e-3], 'L': ['L', 1], 'm³': ['L', 1e3], 'km³': ['L', 1e12],
    'g': ['g', 1], 'kg': ['g', 1e3], 't': ['g', 1e6],
    '°C': ['°C', 1],
    'km/h': ['km/h', 1], 'm/min': ['m/min', 1],
    'Pa': ['Pa', 1], 'kPa': ['Pa', 1e3], 'MPa': ['Pa', 1e6],
    'W': ['W', 1], 'kW': ['W', 1e3],
    'L/100 km': ['L/100 km', 1],
};

/** The rounding rule allows 1 % (docs/DESIGN.md); expected values are exact */
const relativeTolerance = 0.01;

function inBaseUnit(value: number, unit: string): [number, string] {
    const size = unitSizes[unit];
    if (size === undefined) {
        throw new Error(`unknown metric unit “${unit}”: add it to unitSizes`);
    }
    return [value * size[1], size[0]];
}

function positionAfter(text: string, expected: ExpectedConversion): number {
    let from = 0;
    let index = -1;
    for (let n = 0; n < (expected.nth ?? 1); n++) {
        index = text.indexOf(expected.after, from);
        if (index < 0) {
            throw new Error(`bad test: “${expected.after}” is not in the text`);
        }
        from = index + 1;
    }
    return index + expected.after.length;
}

function describeConversion(text: string, c: { at: number, values: number[], unit: string }): string {
    return `“…${text.slice(Math.max(0, c.at - 20), c.at)}” (${c.values.join(' to ')} ${c.unit})`;
}

function check(c: Case): void {
    const actual: Conversion[] = [...conversionsFor(c.text, { ...defaultOptions, ...c.options })].sort((a, b) => a.at - b.at);
    const expected = c.expect.map(e => ({ at: positionAfter(c.text, e), values: e.values, unit: e.unit })).sort((a, b) => a.at - b.at);

    const show = (list: { at: number, values: number[], unit: string }[]) =>
        list.length === 0 ? 'nothing' : list.map(x => describeConversion(c.text, x)).join(', ');
    const actualList = actual.map(a => ({ at: a.at, values: a.metric.numbers, unit: a.metric.unit }));
    const message = `\n  text:     ${c.text}\n  expected: ${show(expected)}\n  actual:   ${show(actualList)}` +
        (c.note ? `\n  note:     ${c.note}` : '');

    assert.equal(actualList.length, expected.length, message);
    for (let i = 0; i < expected.length; i++) {
        const e = expected[i]!;
        const a = actualList[i]!;
        assert.equal(a.at, e.at, message);
        assert.equal(a.values.length, e.values.length, message);
        for (let k = 0; k < e.values.length; k++) {
            const [ev, eBase] = inBaseUnit(e.values[k]!, e.unit);
            const [av, aBase] = inBaseUnit(a.values[k]!, a.unit);
            assert.equal(aBase, eBase, message);
            const tolerance = eBase === '°C' ? 0.6 : Math.abs(ev) * relativeTolerance;
            assert.ok(Math.abs(av - ev) <= tolerance, message);
        }
    }
}

const groups: [string, Case[]][] = [
    ['basics', basics],
    ['quotation marks', quotationMarks],
    ['ranges', ranges],
    ['hyphens and names', hyphensAndNames],
    ['number syntax', numberSyntax],
    ['volumes', volumes],
    ['known bugs of the fork', knownBugs],
    ['real pages', realPages],
    ['found in use', foundInUse],
    ['metric value first', metricFirst],
    ['idioms', idioms],
];

/** Expected values must be exact, not rounded: with a 1 % tolerance, a value rounded by 0.5 % lets
 *  a rounding error of 1.5 % pass, or fails a correct one (docs/DESIGN.md, Testing) */
function checkExact(c: Case): void {
    if (c.limitation !== undefined) {
        return; // the expected conversion is one Metricate cannot make yet, so there is nothing exact to compare with
    }
    const options = { ...defaultOptions, ...c.options };
    const quantities = findQuantities(c.text, options);
    for (const e of c.expect) {
        const q = quantities.find(q => q.span.end === positionAfter(c.text, e));
        const exact = q === undefined ? null : convertExact(q, options);
        if (exact === null || e.unit === '°C') {
            continue; // not found yet, which the case itself reports; temperatures are whole degrees
        }
        for (let k = 0; k < e.values.length; k++) {
            const [ev] = inBaseUnit(e.values[k]!, e.unit);
            const [xv] = inBaseUnit(exact.numbers[k]!, exact.unit);
            assert.ok(Math.abs(xv - ev) <= 1e-4 * Math.abs(xv || 1),
                `expected value ${e.values[k]} ${e.unit} after “${e.after}” is not exact: ${Number((xv / inBaseUnit(1, e.unit)[0]).toPrecision(6))} ${e.unit}`);
        }
    }
}

/** Converting the converted text again changes nothing: the page watcher may see a block twice */
function checkIdempotent(c: Case): void {
    const options = { ...defaultOptions, ...c.options };
    const once = metricate(c.text, options);
    assert.equal(metricate(once, options), once, `converted twice: ${c.text}`);
}

describe('converting twice changes nothing', () => {
    for (const [name, cases] of groups) {
        test(name, () => cases.forEach(checkIdempotent));
    }
});

describe('expected values are exact', () => {
    for (const [name, cases] of groups) {
        test(name, () => cases.forEach(checkExact));
    }
});

for (const [name, cases] of groups) {
    describe(name, () => {
        for (const c of cases) {
            const name = c.text.length > 80 ? c.text.slice(0, 77) + '...' : c.text;
            test(name, c.limitation === undefined ? {} : { todo: c.limitation }, () => check(c));
        }
    });
}
