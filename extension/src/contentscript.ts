// Content script: reads the page, asks the engine where metric values go, and
// writes them into the text nodes. All conversion logic lives in the engine.
//
// Planned (docs/DESIGN.md, step "block reader"): join the text nodes of a block
// element with an offset map, so “mi<sup>3</sup>” is read as one quantity, and
// watch for new content with a MutationObserver. For now each text node is
// handled on its own.

import { defaultOptions, insertionsFor, applyInsertions } from '../../engine/src/index.ts';

const skippedElements = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT']);

function shouldSkip(node: Text): boolean {
    for (let el = node.parentElement; el !== null; el = el.parentElement) {
        if (skippedElements.has(el.tagName) || el.isContentEditable || el.getAttribute('translate') === 'no') {
            return true;
        }
    }
    return false;
}

function convertTextNodes(root: Node): void {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node !== null; node = walker.nextNode() as Text | null) {
        const text = node.data;
        if (!/\d|[¼½¾⅓⅔⅛⅜⅝⅞]/.test(text) || shouldSkip(node)) {
            continue;
        }
        const insertions = insertionsFor(text, defaultOptions);
        if (insertions.length > 0) {
            node.data = applyInsertions(text, insertions);
        }
    }
}

if (document.body !== null) { // XML and SVG documents have no body
    convertTextNodes(document.body);
}
