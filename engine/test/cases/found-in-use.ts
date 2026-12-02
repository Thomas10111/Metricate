// Cases found while using the signed add-on (from 2026-12-02), each with the page it came from.

import { type Case, none, one } from './case.ts';

const stern = { source: 'stern.de, 2026-12-02' };

export const foundInUse: Case[] = [
    // German quotation marks „…“: the closing “ after a number is not an inch sign
    none('Der gesundheitlich angeschlagene Rapper Haftbefehl („069“) hat sich mit einem kleinen Lebenszeichen aus seiner angekündigten Pause gemeldet.', stern),
    none('den rund zweiminütigen Track „GEN 100“ veröffentlicht', stern),
    none('„Model 3”', { note: '„…” as in Polish and Hungarian' }),
    none('‚Nummer 5’ lebt', { note: 'German single quotation marks ‚…‘, closed with ’' }),
    one('ein 27“ Monitor', '27“', 68.58, 'cm', { note: 'German pages write inches as “ too; no „ is open' }),
    one('„Top“ ist der 27“ Monitor', '27“', 68.58, 'cm', { note: 'the quotation „Top“ is closed before the number' }),
];
