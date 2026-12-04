// Converts a part of a page: reads its text blocks, asks the engine where
// metric values go, and writes them in. No window globals, so it can be
// tested with jsdom.

import { insertionsFor } from '../../engine/src/index.ts';
import { unicodeFractions } from '../../engine/src/tokenizer.ts';
import type { Insertion, Options } from '../../engine/src/types.ts';
import { applyToBlock, type Block, blockOf, excludedSelector, textBlocks, valueTag } from './blocks.ts';

/** Blocks without a digit or a number word cannot hold a quantity; skipping them keeps long pages fast */
const mayHoldQuantity = new RegExp(
    `[0-9０-９${Object.keys(unicodeFractions).join('')}]`
    + '|\\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|quarter|third)\\b',
    'i');

export interface Hooks {
    /** The engine; tests replace it to simulate a failure */
    engine?: (text: string, options: Options) => Insertion[];
    /** Called when a block could not be converted */
    onError?: (error: unknown) => void;
}

/** A bug in Metricate must never break the page: the block is skipped and the rest is converted */
const reportError = (error: unknown) => console.warn('Metricate skipped a block:', error);

/** Convert every block inside root; returns the number of values inserted */
export function convertElement(root: Element, options: Options, hooks: Hooks = {}): number {
    const { engine = insertionsFor, onError = reportError } = hooks;
    let blocks: Block[];
    try {
        if (root.closest(excludedSelector) !== null) {
            return 0;
        }
        blocks = textBlocks(root);
    } catch (error) {
        onError(error);
        return 0;
    }
    let count = 0;
    for (const block of blocks) {
        if (!mayHoldQuantity.test(block.text)) {
            continue;
        }
        try {
            // the neighbouring table cells as context: “151 ft 1 in” | “46 m” reads as “151 ft 1 in (46 m)”
            const [before, after] = neighbourCells(block);
            const insertions = before === '' && after === '' ? engine(block.text, options) : engine(`${before}${block.text}${after}`, options)
                .filter(i => i.at > before.length && i.at <= before.length + block.text.length) // only the block's own values
                .map(i => ({ ...i, at: i.at - before.length }));
            if (insertions.length > 0) {
                applyToBlock(block, insertions);
                count += insertions.length;
            }
        } catch (error) {
            onError(error);
        }
    }
    return count;
}

/** A table with a column for the imperial and one for the metric values: the text of the cell before, as
 *  “46 m (”, and of the cell after, as “ (46 m)”, so the engine sees the metric value as already given. Only for a
 *  block at the start or end of its cell, and only short cells; otherwise empty. */
function neighbourCells(block: Block): [string, string] {
    const first = block.pieces[0]?.node;
    const cell = first?.parentElement?.closest('td, th');
    if (cell === null || cell === undefined) {
        return ['', ''];
    }
    const own = cell.textContent?.trim() ?? '';
    const text = block.text.trim();
    const short = (el: Element | null): string => {
        const t = el !== null && /^T[DH]$/i.test(el.tagName) ? el.textContent?.trim() ?? '' : '';
        return t.length <= 40 ? t : '';
    };
    const previous = own.startsWith(text) ? short(cell.previousElementSibling) : '';
    const next = own.endsWith(text) ? short(cell.nextElementSibling) : '';
    return [previous === '' ? '' : `${previous} (`, next === '' ? '' : ` (${next})`];
}

/** Convert the values with a label such as “US cups” again with other options: remove them, then convert their blocks.
 *  Values without a label stay, and are recognized as metric values already given. */
export function reconvertLabelled(root: Element, options: Options, hooks: Hooks = {}): void {
    const blocks = new Set<Element>();
    for (const el of root.querySelectorAll(valueTag)) {
        const block = blockOf(el);
        const parent = el.parentElement;
        el.remove();
        parent?.normalize(); // join the text the value split
        if (block !== null) {
            blocks.add(block);
        }
    }
    for (const block of blocks) {
        convertElement(block, options, hooks);
    }
}
