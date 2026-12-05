// Converts a part of a page: reads its text blocks, asks the engine where
// metric values go, and writes them in. No window globals, so it can be
// tested with jsdom.

import { insertionsFor } from '../../engine/src/index.ts';
import { unicodeFractions } from '../../engine/src/tokenizer.ts';
import type { Insertion, Options } from '../../engine/src/types.ts';
import {
    applyToBlock, type Block, blockOf, ELEMENT_NODE, excludedSelector, hiddenInline, isInline, TEXT_NODE, textBlocks, valueTag,
} from './blocks.ts';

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

/** Parts of root that can be converted one at a time, in document order, so a long page is converted in short
 *  slices and stays responsive. An element whose children are blocks is split into them, until the parts have at
 *  most maxChars of text: no value continues across a block boundary, so each part reads the same as within the
 *  whole. One inline element between blocks (Wikipedia's “Jump to content” link in <body>) is a block of its own and
 *  a part of its own. An element with text directly inside, or two inline elements in a row, stays whole. */
export function conversionParts(root: Element, maxChars: number, hooks: Pick<Hooks, 'onError'> = {}): Element[] {
    const parts: Element[] = [];
    const split = (el: Element) => {
        if ((el.textContent?.length ?? 0) <= maxChars) {
            parts.push(el);
            return;
        }
        // the children with text; comments, white space and elements without text (the <link> and <meta> between
        // Wikipedia's paragraphs, or a <span> with only a <style> inside) neither join nor separate anything.
        // A hidden inline element is skipped, as the reader does (it checks the elements inside a part, but not the
        // part itself).
        const children = [...el.childNodes].filter(child => child.nodeType === TEXT_NODE ? hasText(child)
            : child.nodeType === ELEMENT_NODE && hasText(child) && !(isInline(child as Element) && hiddenInline(child as Element)));
        const inline = children.map(child => child.nodeType === TEXT_NODE || isInline(child as Element));
        const separate = children.length > 0
            && children.every((child, i) => child.nodeType === ELEMENT_NODE && !(inline[i] && inline[i - 1]));
        if (!separate) {
            parts.push(el);
            return;
        }
        for (const child of children) {
            split(child as Element);
        }
    };
    try {
        split(root);
        return parts;
    } catch (error) {
        (hooks.onError ?? reportError)(error); // convert the root as a whole, as before parts existed
        return [root];
    }
}

/** Parts waiting to be converted, in order. A part already waiting is not added again, so a page that keeps
 *  changing (a clock, a ticker) never makes the queue grow. */
export class PartQueue {
    #parts: Element[] = [];
    #next = 0;
    readonly #waiting = new Set<Element>();

    get size(): number {
        return this.#parts.length - this.#next;
    }

    /** Add parts at the end, or with first before the parts still waiting */
    add(parts: Element[], first = false): void {
        const fresh = parts.filter(part => !this.#waiting.has(part));
        for (const part of fresh) {
            this.#waiting.add(part);
        }
        this.#parts = first ? [...fresh, ...this.#parts.slice(this.#next)] : [...this.#parts.slice(this.#next), ...fresh];
        this.#next = 0;
    }

    /** The next part, or undefined when none is waiting */
    take(): Element | undefined {
        const part = this.#parts[this.#next];
        if (part !== undefined) {
            this.#next++;
            this.#waiting.delete(part);
        }
        return part;
    }
}

/** Whether a node has text the reader would read: not only white space, and not only the content of excluded
 *  elements directly inside it */
function hasText(node: Node): boolean {
    if (node.textContent?.trim() === '') {
        return false;
    }
    return node.nodeType !== ELEMENT_NODE || [...node.childNodes].some(child => child.nodeType === TEXT_NODE ? child.textContent?.trim() !== ''
        : child.nodeType === ELEMENT_NODE && !(child as Element).matches(excludedSelector));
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
