// Formatter: rounding and the text of a metric value (docs/DESIGN.md,
// Formatter and inserter).

import type { Assumption, MetricValue, System, UnitId } from './types.ts';

/** Largest rounding error allowed, relative to the exact value */
const maxError = 0.01;

/** Round to at least 2 significant digits, at least as many as the source has,
 *  and more until the result is within 1 % of the exact value.
 *  3 in = 7.62 cm → 7.6; 6 in = 15.24 cm → 15.2 (15 would be 1.6 % off) */
export function roundValue(exact: number, sourceSigFigs: number): number {
    if (exact === 0 || !Number.isFinite(exact)) {
        return exact;
    }
    for (let digits = Math.max(2, sourceSigFigs); digits <= 15; digits++) {
        const rounded = Number(exact.toPrecision(digits));
        if (Math.abs(rounded - exact) <= maxError * Math.abs(exact)) {
            return rounded;
        }
    }
    return exact;
}

/** Temperatures in whole degrees: at most 0.5 °C off */
export function roundTemperature(celsius: number): number {
    const rounded = Math.round(celsius);
    return rounded === 0 ? 0 : rounded; // no -0
}

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 10 });

/** A number with thousands separators: 1,385,920,000 */
export function formatNumber(n: number): string {
    return numberFormat.format(n === 0 ? 0 : n).replace('-', '−');
}

const separators: Record<MetricValue['shape'], string> = {
    value: '', range: ' to ', list: '/', size: ' × ', feetAndInches: '', poundsAndOunces: '',
};

const systemNames: Record<System, string> = { us: 'US', imperial: 'UK' };

/** The units that differ between the systems, as the label names them: singular and plural */
const unitNames: Partial<Record<UnitId, [string, string]>> = {
    cup: ['cup', 'cups'], pint: ['pint', 'pints'], quart: ['quart', 'quarts'], gallon: ['gallon', 'gallons'],
    fluidOunce: ['fl oz', 'fl oz'], teaspoon: ['tsp', 'tsp'], tablespoon: ['tbsp', 'tbsp'], mpg: ['mpg', 'mpg'],
};

/** The label after a value that depends on an assumed system: “US cups”, “UK pint”, “US mpg” */
export function assumptionLabel(a: Assumption): string {
    const names = unitNames[a.unit] ?? [a.unit, a.unit];
    return `${systemNames[a.system]} ${names[a.plural ? 1 : 0].replace(' ', ' ')}`;
}

/** The text inserted after the expression: “ (7.6 cm)”, “ (22.5 to 25.7 km)”, “ (30.5 × 20.3 cm)”, “ (470 mL US cups)”,
 *  with a no-break space before the unit and the label */
export function formatMetric(m: MetricValue): string {
    const numbers = m.numbers.map(formatNumber).join(separators[m.shape]);
    const label = m.assumed === undefined ? '' : ` ${assumptionLabel(m.assumed)}`;
    return ` (${numbers} ${m.unit}${label})`;
}
