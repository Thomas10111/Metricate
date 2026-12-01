// Converts a part of a page: reads its text blocks, asks the engine where
// metric values go, and writes them in. No window globals, so it can be
// tested with jsdom.

import { insertionsFor } from '../../engine/src/index.ts';
import type { Insertion, Options } from '../../engine/src/types.ts';
import { applyToBlock, type Block, blockOf, excludedSelector, textBlocks, valueTag } from './blocks.ts';

/** Blocks without a digit or a number word cannot hold a quantity; skipping them keeps long pages fast */
const mayHoldQuantity = /[0-9０-９¼½¾⅓⅔⅛⅜⅝⅞]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|quarter|third)\b/i;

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
            const insertions = engine(block.text, options);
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
