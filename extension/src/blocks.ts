// Block reader (docs/DESIGN.md, Block reader): joins the text nodes of one
// block of a page into one text, so the engine sees “4 mi<sup>3</sup>” or
// “<a>12</a> inches” as one expression, and writes the metric values back
// into the right text nodes.
//
// Only DOM interfaces of the given nodes are used (no window globals), so the
// same code runs in Firefox and in tests with jsdom.

import type { Insertion } from '../../engine/src/types.ts';

/** Elements that continue the text around them; every other element is a boundary */
const inlineTags = new Set([
    'A', 'ABBR', 'B', 'BDI', 'BDO', 'CITE', 'DATA', 'DFN', 'EM', 'FONT', 'I', 'KBD', 'MARK', 'NOBR', 'Q', 'S',
    'SAMP', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'TIME', 'TT', 'U', 'VAR', 'WBR', 'INS', 'DEL', 'LABEL',
    'METRICATE-VALUE', 'METRICATE-LABEL',
    'LINK', 'META', // no text; Wikipedia puts them between “570 mL” and its footnote mark
]);

/** An inline element that is not shown, such as a section number hidden by the page's style: “2.1” before
 *  “Imperial pint” in Wikipedia's table of contents. Only inline elements are checked: hidden block content
 *  (a collapsed section) is still converted, so it is ready when it opens. */
export function hiddenInline(el: Element): boolean {
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    return style !== undefined && (style.display === 'none' || style.visibility === 'hidden');
}

/** The element around a value with a label such as “US cups”; clicking it switches the system.
 *  An element of its own, so page styles for span or abbr do not reach it. */
export const valueTag = 'metricate-value';
/** The badge with the label inside the value */
const labelTag = 'metricate-label';

/** Elements whose text is never converted: code, input, editable text, text marked as not to translate */
export const excludedSelector = [
    'script', 'style', 'noscript', 'template', 'textarea', 'input', 'select', 'code', 'pre', 'kbd', 'samp', 'svg', 'math',
    '[contenteditable]:not([contenteditable="false"])', '[translate="no"]', '[role="textbox"]', '.notranslate',
].join(',');

// NodeFilter and Node constants, written out so no window globals are needed
const SHOW_ELEMENT_AND_TEXT = 0x1 | 0x4;
const FILTER_ACCEPT = 1;
const FILTER_REJECT = 2;
export const TEXT_NODE = 3;
export const ELEMENT_NODE = 1;

interface Piece {
    node: Text;
    /** Position of the node's text in the block text */
    start: number;
}

export interface Block {
    pieces: Piece[];
    /** The joined text, with a superscript 2 or 3 written as ² or ³ (same length, so positions match), and a space
     *  between a whole number and a fraction in separate elements (separateFractions) */
    text: string;
}

export const isInline = (el: Element): boolean => inlineTags.has(el.tagName.toUpperCase());

/** Whether text in el is in a language other than English, by the nearest lang attribute: a German page
 *  (`<html lang="de">`) needs no conversion, but an English quotation in it (`<p lang="en">`) does.
 *  No lang, an empty one or “und” (undetermined) counts as English. */
function inOtherLanguage(el: Element | null): boolean {
    const lang = el?.closest('[lang]')?.getAttribute('lang')?.trim().toLowerCase() ?? '';
    return lang !== '' && lang !== 'und' && !/^en(-|$)/.test(lang);
}

/** The text blocks inside root, in document order. Excluded elements and block boundaries split blocks. */
export function textBlocks(root: Element): Block[] {
    const doc = root.ownerDocument;
    const blocks: Block[] = [];
    let current: Block = { pieces: [], text: '' };
    const flush = () => {
        if (current.pieces.length > 0) {
            blocks.push(separateFractions(current));
        }
        current = { pieces: [], text: '' };
    };
    // an excluded element is skipped with its content, and is a boundary: “5 ft <code>x</code> 7 ft” is two blocks
    let skippedExcluded = false;
    // A content script reaches every page node through a wrapper, so each DOM property read is slow on long
    // pages: what the filter finds out about a node is kept for the loop, and the answers that are the same for
    // all text in one element (its language, its block) are kept per element.
    const otherLanguage = new Map<Element | null, boolean>();
    const blockOfParent = new Map<Element | null, Element | null>();
    /** Whether the node the filter accepted last is a text node or an inline element; the walker returns that node next */
    let acceptedText = false;
    let acceptedInline = false;
    const walker = doc.createTreeWalker(root, SHOW_ELEMENT_AND_TEXT, {
        acceptNode: node => {
            if (node.nodeType === TEXT_NODE) {
                const parent = node.parentElement;
                let other = otherLanguage.get(parent);
                if (other === undefined) {
                    other = inOtherLanguage(parent);
                    otherLanguage.set(parent, other);
                }
                if (other) {
                    skippedExcluded = true;
                    return FILTER_REJECT;
                }
                acceptedText = true;
                return FILTER_ACCEPT;
            }
            const el = node as Element;
            if (el.matches(excludedSelector)) {
                skippedExcluded = true;
                return FILTER_REJECT;
            }
            const inline = isInline(el);
            // an empty element hides nothing: <link> and <meta> are display: none themselves
            if (inline && el.firstChild !== null && hiddenInline(el)) {
                skippedExcluded = true; // skipped with its content, and a boundary
                return FILTER_REJECT;
            }
            acceptedText = false;
            acceptedInline = inline;
            return FILTER_ACCEPT;
        },
    });
    // a boundary before every element that is not inline (a paragraph, a <br>, a table cell, an excluded element)
    let previousBlock: Element | null | undefined;
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (skippedExcluded) {
            flush();
            skippedExcluded = false;
        }
        if (!acceptedText) {
            if (!acceptedInline) {
                flush();
            }
            continue;
        }
        const text = node as Text;
        const parent = text.parentElement;
        let block = blockOfParent.get(parent);
        if (block === undefined) {
            block = blockOf(text);
            blockOfParent.set(parent, block);
        }
        // leaving a block element also ends the block: <p>a</p>b
        if (previousBlock !== undefined && block !== previousBlock) {
            flush();
        }
        previousBlock = block;
        current.pieces.push({ node: text, start: current.text.length });
        current.text += superscript(text, parent);
    }
    flush();
    return blocks;
}

/** A space between a whole number and a fraction in an element of its own: Wikipedia writes 18½ as
 *  18<span class="frac">1⁄2</span>, which would read as “181⁄2”. The space is in the block text only, between two
 *  pieces; applyToBlock puts a value at that position at the end of the piece before it. */
function separateFractions(block: Block): Block {
    let text = '';
    const pieces: Piece[] = [];
    for (const [i, piece] of block.pieces.entries()) {
        const rest = block.text.slice(piece.start);
        if (i > 0 && /\d$/.test(text) && /^\d+\s?[⁄/]\s?\d/.test(rest)) {
            text += ' ';
        }
        pieces.push({ node: piece.node, start: text.length });
        text += block.text.slice(piece.start, block.pieces[i + 1]?.start ?? block.text.length);
    }
    return { pieces, text };
}

/** The nearest ancestor that is not inline */
export function blockOf(node: Node): Element | null {
    let el = node.nodeType === TEXT_NODE ? node.parentElement : node as Element;
    while (el !== null && isInline(el)) {
        el = el.parentElement;
    }
    return el;
}

/** What to convert again when the page adds a node: the block it belongs to, so a value split across it, or a metric
 *  value already given next to it, is seen. But an added element with blocks inside (a card in a feed) is converted
 *  on its own, and an added inline element, or text changing in one (a clock), never makes the whole <body> pending. */
export function blockToReconvert(node: Node): Element | null {
    if (node.nodeType !== TEXT_NODE && node.nodeType !== ELEMENT_NODE) {
        return null;
    }
    if (node.nodeType === ELEMENT_NODE) {
        const el = node as Element;
        if (!isInline(el) || hasBlockInside(el)) {
            return el;
        }
        return blockOrSelf(el);
    }
    const parent = node.parentElement;
    return parent === null || !isInline(parent) ? parent : blockOrSelf(parent);
}

/** The block of an inline element, or the element itself when that block is the whole page */
function blockOrSelf(el: Element): Element {
    const block = blockOf(el);
    return block === null || block === el.ownerDocument.body || block === el.ownerDocument.documentElement ? el : block;
}

/** Whether an element has a block element inside; stops at the first, since a feed card can be large */
function hasBlockInside(el: Element): boolean {
    for (const child of el.querySelectorAll('*')) {
        if (!isInline(child)) {
            return true;
        }
    }
    return false;
}

/** The piece that holds the character before the position */
function pieceBefore(block: Block, at: number): Piece | undefined {
    for (let k = block.pieces.length - 1; k >= 0; k--) {
        if (block.pieces[k]!.start < at) {
            return block.pieces[k];
        }
    }
    return block.pieces[0];
}

/** A superscript 2 or 3 as ² or ³, so “mi<sup>3</sup>” reads as “mi³”; other text as it is */
function superscript(text: Text, parent: Element | null): string {
    const data = text.data;
    if ((data === '2' || data === '3') && parent?.tagName.toUpperCase() === 'SUP') {
        return data === '2' ? '²' : '³';
    }
    return data;
}

/** The element the value goes after, when the position is at the very end of a link, <sup> or <sub>:
 *  the value should not become part of a link's text, nor be raised or lowered */
function closingElement(node: Text, offset: number): Element | null {
    if (offset !== node.data.length) {
        return null;
    }
    const el = node.parentElement?.closest('a, sup, sub') ?? null;
    if (el === null || blockOf(el) !== blockOf(node)) {
        return null;
    }
    // only when the node is the last text in that element
    let last: Node | null = el;
    while (last !== null && last.lastChild !== null) {
        last = last.lastChild;
    }
    return last === node ? el : null;
}

/** Write insertions (positions in block.text) into the text nodes. A value never goes inside a link, <sup> or <sub>. */
export function applyToBlock(block: Block, insertions: Insertion[]): void {
    // check every position before writing any, so a bad one leaves the block as it was
    if (insertions.some(i => !(i.at >= 0 && i.at <= block.text.length))) {
        throw new RangeError('insertion outside the block text');
    }
    // from the end, so earlier positions stay valid
    for (const insertion of [...insertions].sort((a, b) => b.at - a.at)) {
        const piece = pieceBefore(block, insertion.at);
        if (piece === undefined) {
            continue;
        }
        const node = piece.node;
        // at most the end of the node: a position after a space that separateFractions added
        const offset = Math.min(insertion.at - piece.start, node.data.length);
        const closing = closingElement(node, offset);
        const doc = node.ownerDocument;
        const inserted = insertion.label === undefined ? doc.createTextNode(insertion.text) : switchableValue(doc, insertion.text, insertion.label);
        if (closing !== null) {
            closing.after(inserted); // after mi<sup>3</sup> or <a>inches</a>
        } else if (insertion.label === undefined) {
            node.insertData(offset, insertion.text);
        } else {
            node.splitText(offset).before(inserted);
        }
    }
}

/** A value with a label such as “US cups”, in an element the content script recognizes when it is clicked.
 *  The label is a badge (a thin frame in the text colour), which reads as something to click. */
function switchableValue(doc: Document, text: string, label: string): Element {
    const el = doc.createElement(valueTag);
    const labelAt = text.length - 1 - label.length; // the text ends with the label and the closing bracket
    const badge = doc.createElement(labelTag);
    badge.textContent = label;
    Object.assign(badge.style, {
        border: '1px solid currentColor', borderRadius: '0.3em', padding: '0 0.25em', fontSize: '0.8em', lineHeight: '1',
    });
    el.append(text.slice(0, labelAt), badge, text.slice(labelAt + label.length));
    const us = label.startsWith('US');
    const other = us ? label.replace('US', 'UK') : label.replace('UK', 'US');
    el.setAttribute('data-system', us ? 'us' : 'imperial'); // the system this value assumed
    el.setAttribute('title', `Converted as ${label}. Click to use ${other}.`.replace(/ /g, ' '));
    el.style.cursor = 'pointer';
    return el;
}
