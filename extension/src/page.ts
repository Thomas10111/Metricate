// Converts a part of a page: reads its text blocks, asks the engine where
// metric values go, and writes them in. No window globals, so it can be
// tested with jsdom.

import { insertionsFor } from '../../engine/src/index.ts';
import type { Options } from '../../engine/src/types.ts';
import { applyToBlock, excludedSelector, textBlocks } from './blocks.ts';

/** Blocks without a digit or a number word cannot hold a quantity; skipping them keeps long pages fast */
const mayHoldQuantity = /[0-9０-９¼½¾⅓⅔⅛⅜⅝⅞]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|quarter|third)\b/i;

/** Convert every block inside root; returns the number of values inserted */
export function convertElement(root: Element, options: Options): number {
    if (root.closest(excludedSelector) !== null) {
        return 0;
    }
    let count = 0;
    for (const block of textBlocks(root)) {
        if (!mayHoldQuantity.test(block.text)) {
            continue;
        }
        const insertions = insertionsFor(block.text, options);
        if (insertions.length > 0) {
            applyToBlock(block, insertions);
            count += insertions.length;
        }
    }
    return count;
}
