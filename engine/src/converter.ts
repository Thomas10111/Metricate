// Converter: a quantity in US customary or imperial units → a metric value
// (docs/DESIGN.md, Formatter and inserter). Units are algebra: each unit term
// is converted to SI and multiplied, so compound units need no entries of
// their own. The metric unit is chosen from the source unit (inches give cm,
// feet m, miles km) and stepped down or up when the number gets too small or
// too large. Numbers are rounded here, by the rules in formatter.ts.

import { roundTemperature, roundValue } from './formatter.ts';
import type { MetricValue, Options, Quantity, UnitId, UnitTerm } from './types.ts';
import { systemUnits } from './units.ts';

/** Size of each unit in SI: metres, kilograms, cubic metres, square metres, seconds, watts */
const siUS: Partial<Record<UnitId, number>> = {
    inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344,
    ounce: 0.028349523125, pound: 0.45359237, stone: 6.35029318,
    fluidOunce: 29.5735295625e-6, cup: 236.5882365e-6, pint: 473.176473e-6, quart: 946.352946e-6,
    gallon: 3.785411784e-3, teaspoon: 4.92892159375e-6, tablespoon: 14.78676478125e-6,
    acre: 4046.8564224,
    hour: 3600, minute: 60, second: 1,
    horsepower: 745.69987158227,
};

/** Imperial (UK) cooking and liquid measures, used with the imperial option */
const siImperial: Partial<Record<UnitId, number>> = {
    fluidOunce: 28.4130625e-6, cup: 284.130625e-6, pint: 568.26125e-6, quart: 1136.5225e-6,
    gallon: 4.54609e-3, teaspoon: 5.919388e-6, tablespoon: 17.758164e-6,
};

/** Standard gravity: pounds per square inch are pound-force */
const gravity = 9.80665;
/** Kilometres per litre for 1 mile per gallon */
const kmPerLitre = { us: 1.609344 / 3.785411784, imperial: 1.609344 / 4.54609 };

interface Step {
    unit: string;
    /** Size in SI */
    size: number;
    /** Step up to the next unit from this display value */
    upAt: number;
}

const lengthSteps: Step[] = [
    { unit: 'mm', size: 1e-3, upAt: 10 },
    { unit: 'cm', size: 1e-2, upAt: 1000 },
    { unit: 'm', size: 1, upAt: 10000 },
    { unit: 'km', size: 1e3, upAt: Infinity },
];
const areaSteps: Step[] = [
    { unit: 'cm²', size: 1e-4, upAt: 10000 },
    { unit: 'm²', size: 1, upAt: Infinity },
];
const largeAreaSteps: Step[] = [
    { unit: 'm²', size: 1, upAt: 1e6 },
    { unit: 'km²', size: 1e6, upAt: Infinity },
];
const volumeSteps: Step[] = [
    { unit: 'mL', size: 1e-6, upAt: 1000 },
    { unit: 'L', size: 1e-3, upAt: 10000 },
    { unit: 'm³', size: 1, upAt: 1e9 },
    { unit: 'km³', size: 1e9, upAt: Infinity },
];
const massSteps: Step[] = [
    { unit: 'g', size: 1e-3, upAt: 1000 },
    { unit: 'kg', size: 1, upAt: 10000 },
    { unit: 't', size: 1000, upAt: Infinity },
];

/** The metric unit to start from, by the source unit */
const startUnit: Partial<Record<UnitId, string>> = {
    inch: 'cm', foot: 'm', yard: 'm', mile: 'km',
    ounce: 'g', pound: 'kg', stone: 'kg',
    fluidOunce: 'mL', cup: 'mL', pint: 'mL', teaspoon: 'mL', tablespoon: 'mL', quart: 'L', gallon: 'L',
};
const startVolumeOfCube: Partial<Record<UnitId, string>> = { inch: 'mL', foot: 'L', yard: 'm³', mile: 'km³' };
const startAreaOfSquare: Partial<Record<UnitId, string>> = { inch: 'cm²', foot: 'm²', yard: 'm²', mile: 'km²' };
const timeUnit: Partial<Record<UnitId, string>> = { hour: 'h', minute: 'min', second: 's' };

/** Convert a quantity to metric, or null when it is not converted (teaspoons without the option, 0 mpg) */
export function convert(q: Quantity, options: Options): MetricValue | null {
    return withSystem(q, options, convertAny(q, inSystem(q, options), false));
}

/** The same, without rounding: for tests that compare with exact values */
export function convertExact(q: Quantity, options: Options): MetricValue | null {
    return withSystem(q, options, convertAny(q, inSystem(q, options), true));
}

/** The system the text names wins over the option: “3 US gallons” on a UK page */
function inSystem(q: Quantity, options: Options): Options {
    return q.system === undefined ? options : { ...options, imperial: q.system === 'imperial', imperialCups: q.system === 'imperial' };
}

/** Finite numbers only, and the assumed system when the value depends on it and the text does not say */
function withSystem(q: Quantity, options: Options, metric: MetricValue | null): MetricValue | null {
    if (metric === null || !metric.numbers.every(Number.isFinite)) {
        return null;
    }
    const term = q.unit.find(t => systemUnits.has(t.unit));
    if (q.system !== undefined || term === undefined) {
        return metric;
    }
    // singular for 1 and less: 1 cup, ½ cup, ½ to 1 cup; plural otherwise: 2 cups, 1½ cups, 0 cups
    const plural = q.values.some(v => !(v.number.value > 0 && v.number.value <= 1));
    return { ...metric, assumed: { system: isImperial(term.unit, options) ? 'imperial' : 'us', unit: term.unit, plural } };
}

function convertAny(q: Quantity, options: Options, exact: boolean): MetricValue | null {
    if (!options.spoons && q.unit.some(t => t.unit === 'teaspoon' || t.unit === 'tablespoon')) {
        return null;
    }
    const values = q.shape === 'feetAndInches' || q.shape === 'poundsAndOunces'
        ? [{ value: q.values[0]!.number.value * siSize(q.unit[0]!.unit, options) + q.values[1]!.number.value * siSize(q.subunit!, options), sigFigs: 0, si: true }]
        : q.values.map(v => ({ value: v.number.value, sigFigs: v.number.sigFigs, si: false }));
    const round = (x: number, sigFigs: number) => exact ? x : options.rounding ? roundValue(x, sigFigs) : Math.round(x * 100) / 100;

    switch (q.dimension) {
        case 'temperature': {
            const numbers = values.map(v => (v.value - 32) * 5 / 9).map(x => exact ? x : options.rounding ? roundTemperature(x) : Math.round(x * 100) / 100);
            return { shape: q.shape, numbers, unit: '°C' };
        }
        case 'temperatureDifference': // no offset, and the 1 % rule: “up to 15 °F” is 8.3 °C, not 8 °C
            return { shape: q.shape, numbers: values.map(v => round(v.value * 5 / 9, v.sigFigs)), unit: '°C' };
        case 'fuelEconomy': {
            // litres per 100 km; “miles per gallon” written out is first turned into mpg
            const mpg = q.unit.length === 1 ? 1 : siProduct(q.unit, options) / (siSize('mile', options) / siSize('gallon', options));
            const factor = options.imperial ? kmPerLitre.imperial : kmPerLitre.us;
            const numbers = values.map(v => round(100 / (v.value * mpg * factor), v.sigFigs));
            return { shape: q.shape, numbers, unit: 'L/100 km' };
        }
        case 'speed': {
            // the length unit becomes its metric unit, the time unit stays: mph → km/h, ft/min → m/min
            const length = q.unit.find(t => t.power === 1)!;
            const time = q.unit.find(t => t.power === -1)!;
            const lengthUnit = startUnit[length.unit] === 'cm' ? 'cm' : startUnit[length.unit] === 'km' ? 'km' : 'm';
            const factor = siSize(length.unit, options) / lengthSteps.find(s => s.unit === lengthUnit)!.size;
            const numbers = values.map(v => round(v.value * factor, v.sigFigs));
            return { shape: q.shape, numbers, unit: `${lengthUnit}/${timeUnit[time.unit]}` };
        }
        case 'pressure': {
            const si = values.map(v => v.value * siProduct(q.unit, options) * gravity);
            const max = Math.max(...si.map(Math.abs));
            const [unit, size] = max >= 1e6 ? ['MPa', 1e6] : max >= 1000 ? ['kPa', 1e3] : ['Pa', 1];
            return { shape: q.shape, numbers: si.map((x, k) => round(x / size, values[k]!.sigFigs)), unit };
        }
        case 'power':
            return { shape: q.shape, numbers: values.map(v => round(v.value * siSize('horsepower', options) / 1000, v.sigFigs)), unit: 'kW' };
        case 'area':
            if (q.unit[0]!.unit === 'acre') {
                return { shape: q.shape, numbers: values.map(v => round(v.value * siSize('acre', options) / 1e4, v.sigFigs)), unit: 'ha' };
            }
            // square inches in cm²; square feet, yards and miles in m² or km² (6 sq ft is 0.56 m², not 5,600 cm²)
            return stepped(values, q, options, q.unit[0]!.unit === 'inch' ? areaSteps : largeAreaSteps, startAreaOfSquare[q.unit[0]!.unit] ?? 'm²', round);
        case 'volume':
            return stepped(values, q, options, volumeSteps,
                q.unit[0]!.power === 3 ? startVolumeOfCube[q.unit[0]!.unit] ?? 'L' : startUnit[q.unit[0]!.unit] ?? 'L', round);
        case 'mass':
            return stepped(values, q, options, massSteps, startUnit[q.unit[0]!.unit] ?? 'kg', round);
        case 'length':
            return stepped(values, q, options, lengthSteps, startUnit[q.unit[0]!.unit] ?? 'm', round);
    }
}

/** Convert to SI, then pick the unit: start from the source's metric unit, step down below 1 and up at the step's limit */
function stepped(values: { value: number, sigFigs: number, si: boolean }[], q: Quantity, options: Options, steps: Step[], start: string,
    round: (x: number, sigFigs: number) => number): MetricValue {
    const si = values.map(v => v.si ? v.value : v.value * siProduct(q.unit, options));
    const max = Math.max(...si.map(Math.abs));
    let k = Math.max(0, steps.findIndex(s => s.unit === start));
    while (max > 0 && k > 0 && max / steps[k]!.size < 1) {
        k--;
    }
    while (k < steps.length - 1 && max / steps[k]!.size >= steps[k]!.upAt) {
        k++;
    }
    const step = steps[k]!;
    return { shape: q.shape === 'feetAndInches' || q.shape === 'poundsAndOunces' ? 'value' : q.shape,
        numbers: si.map((x, n) => round(x / step.size, values[n]!.sigFigs)), unit: step.unit };
}

function siSize(unit: UnitId, options: Options): number {
    const size = (isImperial(unit, options) ? siImperial[unit] : undefined) ?? siUS[unit];
    if (size === undefined) {
        throw new Error(`no SI size for ${unit}`);
    }
    return size;
}

/** Whether a unit is taken in its imperial size: cups have an option of their own */
function isImperial(unit: UnitId, options: Options): boolean {
    return unit === 'cup' ? options.imperialCups : options.imperial;
}

/** Size in SI of a compound unit: the product of its terms */
function siProduct(terms: UnitTerm[], options: Options): number {
    return terms.reduce((product, t) => product * siSize(t.unit, options) ** t.power, 1);
}
