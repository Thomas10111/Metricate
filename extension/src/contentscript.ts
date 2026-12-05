// Content script: converts the page once it has loaded, then watches for
// content added or changed later (pages that load as you scroll, pages built
// with JavaScript) and converts the blocks it touches. All conversion logic is
// in the engine; reading and writing the page is in blocks.ts and page.ts.

import { defaultOptions } from '../../engine/src/index.ts';
import { blockOf, blockToReconvert, valueTag } from './blocks.ts';
import { conversionParts, convertElement, reconvertLabelled } from './page.ts';

/** Gallons, pints and mpg are imperial on .uk sites and US elsewhere; cups are US everywhere, because British
 *  recipes hardly use cups. A click on a label then chooses one system for everything on the page. */
let options = { ...defaultOptions, imperial: /\.uk$/i.test(location.hostname), imperialCups: false };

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
                const block = blockToReconvert(node);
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

/** Change the page without reacting to our own changes */
function quietly(change: () => void): void {
    observer.disconnect();
    try {
        change();
    } catch (error) {
        console.warn('Metricate:', error); // never leave the page unwatched because of a bug
    } finally {
        observer.takeRecords();
        watch();
    }
}

/** Parts of the page waiting to be converted, in document order */
const queue: Element[] = [];
let running = false;
/** A part this long takes a few milliseconds; a slice of the queue at most about sliceMs, then the page gets its turn */
const partChars = 5000;
const sliceMs = 30;

/** Convert roots in slices: the first slice now, the rest after the page has had a turn, so a long page never
 *  freezes for long. Converting a part twice changes nothing, so a part that the watcher adds again does no harm. */
function convertQuietly(roots: Iterable<Element>): void {
    for (const root of roots) {
        queue.push(...conversionParts(root, partChars));
    }
    if (!running) {
        running = true;
        convertSlice();
    }
}

function convertSlice(): void {
    const start = performance.now();
    quietly(() => {
        while (queue.length > 0 && performance.now() - start < sliceMs) {
            const part = queue.shift()!;
            if (part.isConnected) {
                convertElement(part, options);
            }
        }
    });
    if (queue.length > 0) {
        setTimeout(convertSlice, 0);
    } else {
        running = false;
    }
}

// A click on a value with a label switches the whole page to the other system: clicking “US cups” makes
// everything UK, clicking “UK pints” everything US. In the capture phase, so a value inside a link does not
// follow the link.
document.addEventListener('click', event => {
    // no instanceof: page nodes reach a content script through a wrapper
    const target = event.target as Element | null;
    const value = typeof target?.closest === 'function' ? target.closest(valueTag) : null;
    if (value === null) {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const imperial = value.getAttribute('data-system') !== 'imperial';
    options = { ...options, imperial, imperialCups: imperial };
    quietly(() => reconvertLabelled(document.body, options));
}, true);

function convertPending(): void {
    scheduled = false;
    // an element inside another pending one is converted with it
    const roots = [...pending].filter(el => {
        for (let up = el.parentElement; up !== null; up = up.parentElement) {
            if (pending.has(up)) {
                return false;
            }
        }
        return true;
    });
    pending.clear();
    convertQuietly(roots);
}

if (document.body !== null) { // XML and SVG documents have no body
    convertQuietly([document.body]);
}
