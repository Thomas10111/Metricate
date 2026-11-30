// Content script: converts the page once it has loaded, then watches for
// content added or changed later (pages that load as you scroll, pages built
// with JavaScript) and converts the blocks it touches. All conversion logic is
// in the engine; reading and writing the page is in blocks.ts and page.ts.

import { defaultOptions } from '../../engine/src/index.ts';
import { blockOf } from './blocks.ts';
import { convertElement } from './page.ts';

const options = defaultOptions;

/** Elements whose content changed and waits to be converted */
const pending = new Set<Element>();
let scheduled = false;

const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
        if (m.type === 'characterData') {
            const block = blockOf(m.target);
            if (block !== null) pending.add(block);
        } else {
            for (const node of m.addedNodes) {
                const block = node.nodeType === Node.ELEMENT_NODE ? node as Element : blockOf(node);
                if (block !== null) pending.add(block);
            }
        }
    }
    if (pending.size > 0 && !scheduled) {
        scheduled = true;
        setTimeout(convertPending, 200); // wait until the page has finished a burst of changes
    }
});

function watch(): void {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

/** Convert without reacting to our own changes */
function convertQuietly(roots: Iterable<Element>): void {
    observer.disconnect();
    for (const root of roots) {
        if (root.isConnected) {
            convertElement(root, options);
        }
    }
    observer.takeRecords();
    watch();
}

function convertPending(): void {
    scheduled = false;
    // an element inside another pending one is converted with it
    const roots = [...pending].filter(el => ![...pending].some(other => other !== el && other.contains(el)));
    pending.clear();
    convertQuietly(roots);
}

if (document.body !== null) { // XML and SVG documents have no body
    convertQuietly([document.body]);
}
