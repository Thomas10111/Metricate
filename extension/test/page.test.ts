// Block reader and page conversion, on HTML in jsdom.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { defaultOptions, insertionsFor } from '../../engine/src/index.ts';
import type { Options } from '../../engine/src/types.ts';
import { blockToReconvert, textBlocks } from '../src/blocks.ts';
import { conversionParts, convertElement, PartQueue, reconvertLabelled } from '../src/page.ts';

/** innerHTML writes the no-break space before the unit as &nbsp; */
const NBSP = '&nbsp;';

function body(html: string): HTMLElement {
    return new JSDOM(`<!doctype html><body>${html}</body>`).window.document.body;
}

/** Convert the HTML and return the body's HTML */
function converted(html: string): string {
    const b = body(html);
    convertElement(b, defaultOptions);
    return b.innerHTML;
}

describe('block reader', () => {
    test('inline elements join, block elements and <br> split', () => {
        const blocks = textBlocks(body('<p>a <b>12</b> <a href="#">inches</a></p><p>3 ft<br>4 ft</p><div>x<p>y</p>z</div>'));
        assert.deepEqual(blocks.map(b => b.text), ['a 12 inches', '3 ft', '4 ft', 'x', 'y', 'z']);
    });
    test('a superscript 2 or 3 reads as ² or ³', () => {
        assert.deepEqual(textBlocks(body('<p>4 mi<sup>3</sup> and 2 ft<sup>2</sup>, note<sup>12</sup></p>')).map(b => b.text), ['4 mi³ and 2 ft², note12']);
    });
    test('<link> and <meta> do not split a block', () => {
        // en.wikipedia.org/wiki/Pint: “570 mL[citation needed] (20 fl oz)”, with two <link> elements before the footnote
        assert.deepEqual(textBlocks(body('<p>get 570 mL<link rel="x"><meta><sup>[citation needed]</sup> (20 fl oz).</p>')).map(b => b.text),
            ['get 570 mL[citation needed] (20 fl oz).']);
    });
    test('a hidden inline element is skipped and splits the block; hidden block content is still read', () => {
        // en.wikipedia.org/wiki/Pint: the section number before “Imperial pint” in the table of contents is hidden
        const html = '<div><span style="display:none">2.1</span> <span>Imperial pint</span></div>'
            + '<p>a <span style="visibility:hidden">6 ft</span> wall</p><div style="display:none"><p>7 ft</p></div>';
        assert.deepEqual(textBlocks(body(html)).map(b => b.text.trim()), ['Imperial pint', 'a', 'wall', '7 ft']);
    });
    test('excluded elements are skipped and split blocks', () => {
        const html = '<p>5 ft <code>6 ft</code> 7 ft</p><textarea>8 ft</textarea><div contenteditable>9 ft</div>'
            + '<span translate="no">1 ft</span><span class="notranslate">2 ft</span><span role="textbox">3 ft</span><script>var x = "4 ft"</script>';
        assert.deepEqual(textBlocks(body(html)).map(b => b.text.trim()), ['5 ft', '7 ft']);
    });
});

describe('what the watcher converts again', () => {
    const doc = body('<div id="feed"><p id="p">a <b>12</b> inches</p></div>').ownerDocument;
    test('an inline element or text added in a paragraph: the paragraph', () => {
        const span = doc.createElement('span');
        doc.querySelector('#p b')!.append(span);
        assert.equal(blockToReconvert(span), doc.getElementById('p'));
        assert.equal(blockToReconvert(doc.querySelector('#p b')!.firstChild!), doc.getElementById('p'));
    });
    test('a card with blocks inside, added to a feed: only the card', () => {
        const card = doc.createElement('a');
        card.innerHTML = '<div>a 6 ft wall</div>';
        doc.getElementById('feed')!.append(card);
        assert.equal(blockToReconvert(card), card);
    });
    test('an inline element added to <body>: only the element, never the whole page', () => {
        const tip = doc.createElement('span');
        doc.body.append(tip);
        assert.equal(blockToReconvert(tip), tip);
    });
    test('text changing in an inline element in <body>, such as a clock: only the element, never the whole page', () => {
        const clock = doc.createElement('span');
        clock.textContent = '10:00';
        doc.body.append(clock);
        assert.equal(blockToReconvert(clock.firstChild!), clock);
    });
    test('a comment: nothing', () => {
        assert.equal(blockToReconvert(doc.createComment('x')), null);
    });
});

describe('a long page is converted in parts', () => {
    const ids = (els: Element[]) => els.map(el => el.id);
    test('an element with only blocks inside splits into them, down to parts of the given size', () => {
        const b = body('<div id="main">\n<!-- c --><p id="a">3 ft wall</p>\n<p id="b">4 ft wall</p></div><p id="c">5 ft wall</p>');
        assert.deepEqual(ids(conversionParts(b, 15)), ['a', 'b', 'c']);
    });
    test('an inline element without text between the blocks does not keep them together', () => {
        // Wikipedia's article text: <link> and <meta> between the paragraphs
        // and a <span> with only a <style> inside, before a table
        const b = body('<p id="a">3 ft wall</p><link rel="x"><meta><span></span><span><style>.x{}</style></span>'
            + '<span><style>.y{}</style></span><p id="b">4 ft wall</p>');
        assert.deepEqual(ids(conversionParts(b, 15)), ['a', 'b']);
    });
    test('small elements stay whole', () => {
        const b = body('<div id="main"><p id="a">3 ft wall</p><p id="b">4 ft wall</p></div>');
        assert.deepEqual(ids(conversionParts(b, 100)), ['']); // the body itself
    });
    test('text or two inline elements in a row directly inside: not split, because a value can continue across them', () => {
        const b = body('<div id="text">a 12 <p>x</p> inches</div><div id="inline"><b>12</b> <i>inches</i><p>x</p></div>');
        assert.deepEqual(ids(conversionParts(b, 5)), ['text', 'inline']);
    });
    test('one inline element between blocks is a part of its own', () => {
        // Wikipedia: the “Jump to content” link directly in <body>
        const b = body('<a id="a" href="#">Jump to content</a>\n<p id="b">4 ft wall</p><span id="c">6 ft</span><span style="display:none">2.1</span>');
        assert.deepEqual(ids(conversionParts(b, 5)), ['a', 'b', 'c']); // not the hidden one
    });
    test('converting the parts gives the same page as converting the whole', () => {
        const html = '<div><p>a 12 <b>inches</b> board</p><ul><li>3 ft</li><li>4 cups</li></ul></div>'
            + '<table><tr><td>151 ft</td><td>46 m</td></tr></table><p>5 ft 10 in</p>';
        const whole = body(html);
        convertElement(whole, defaultOptions);
        const inParts = body(html);
        for (const part of conversionParts(inParts, 1)) {
            convertElement(part, defaultOptions);
        }
        assert.equal(inParts.innerHTML, whole.innerHTML);
    });
    test('when splitting fails, the error is reported and the root is one part', () => {
        const b = body('<div id="main"><p>3 ft wall</p><p id="bad">4 ft wall</p></div>');
        Object.defineProperty(b.querySelector('#bad'), 'textContent', { get: () => { throw new Error('broken'); } });
        const errors: unknown[] = [];
        assert.deepEqual(conversionParts(b, 5, { onError: e => errors.push(e) }), [b]);
        assert.equal(errors.length, 1);
    });
});

describe('the queue of parts waiting to be converted', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(id => Object.assign(body('').ownerDocument.createElement('p'), { id }));
    const drain = (queue: PartQueue) => {
        const out: string[] = [];
        for (let part = queue.take(); part !== undefined; part = queue.take()) {
            out.push(part.id);
        }
        return out;
    };
    test('parts come out in the order they went in', () => {
        const queue = new PartQueue();
        queue.add([a!, b!]);
        queue.add([c!]);
        assert.deepEqual(drain(queue), ['a', 'b', 'c']);
    });
    test('a part already waiting is not added again, so a page that keeps changing never fills the queue', () => {
        const queue = new PartQueue();
        for (let i = 0; i < 100; i++) {
            queue.add([a!, b!]);
        }
        assert.equal(queue.size, 2);
        assert.deepEqual(drain(queue), ['a', 'b']);
        queue.add([a!]); // taken, so it may wait again
        assert.deepEqual(drain(queue), ['a']);
    });
    test('parts added first go before the parts still waiting: content the page adds is what the reader is looking at', () => {
        const queue = new PartQueue();
        queue.add([a!, b!]);
        assert.equal(queue.take(), a);
        queue.add([c!, d!, b!], true);
        assert.deepEqual(drain(queue), ['c', 'd', 'b']);
    });
});

describe('page language', () => {
    /** Convert a whole page whose <html> has the given lang attribute */
    function convertedPage(lang: string | null, html: string): string {
        const attribute = lang === null ? '' : ` lang="${lang}"`;
        const b = new JSDOM(`<!doctype html><html${attribute}><body>${html}</body></html>`).window.document.body;
        convertElement(b, defaultOptions);
        return b.innerHTML;
    }
    test('a page in another language stays as it is', () => {
        assert.equal(convertedPage('de', '<p>Ein Zaun von 6 ft Höhe</p>'), '<p>Ein Zaun von 6 ft Höhe</p>');
        assert.equal(convertedPage('fr-CA', '<p>6 ft</p>'), '<p>6 ft</p>');
    });
    test('English pages, and pages that do not say, are converted', () => {
        for (const lang of ['en', 'en-GB', 'EN-us', '', 'und', null]) {
            assert.equal(convertedPage(lang, '<p>6 ft</p>'), `<p>6 ft (1.83${NBSP}m)</p>`, `lang ${lang}`);
        }
    });
    test('the nearest lang attribute decides', () => {
        assert.equal(convertedPage('de', '<p>Er sagte: <q lang="en">a 6 ft fence</q></p>'), `<p>Er sagte: <q lang="en">a 6 ft (1.83${NBSP}m) fence</q></p>`);
        assert.equal(convertedPage('en', '<p>6 ft</p><p lang="de">7 ft hoch</p>'), `<p>6 ft (1.83${NBSP}m)</p><p lang="de">7 ft hoch</p>`);
    });
});

describe('page conversion', () => {
    test('a plain paragraph', () => {
        assert.equal(converted('<p>a 6 ft wall</p>'), `<p>a 6 ft (1.83${NBSP}m) wall</p>`);
    });
    test('every number word the engine reads passes the quick check', { todo: 'thirteen to nineteen, thousand: build the list from the tokenizer' }, () => {
        assert.equal(converted('<p>a fifteen feet drop</p>'), `<p>a fifteen feet (4.6${NBSP}m) drop</p>`);
    });
    test('every fraction character the engine reads passes the quick check', () => {
        assert.equal(converted('<p>a ⅕ mile walk</p>'), `<p>a ⅕ mile (320${NBSP}m) walk</p>`);
    });
    test('number and unit in different elements; the value goes after a link, not into its text', () => {
        assert.equal(converted('<p>a <b>12</b> <a href="#">inches</a> board</p>'), `<p>a <b>12</b> <a href="#">inches</a> (30.5${NBSP}cm) board</p>`);
    });
    test('inside a link when the expression ends inside it', () => {
        assert.equal(converted('<p><a href="#">a 6 ft wall</a></p>'), `<p><a href="#">a 6 ft (1.83${NBSP}m) wall</a></p>`);
    });
    test('cubic miles written with <sup>: the value goes after the superscript, not inside it', () => {
        assert.equal(converted('<p>about 4 mi<sup>3</sup> of water</p>'), `<p>about 4 mi<sup>3</sup> (16.7${NBSP}km³) of water</p>`);
    });
    test('the metric value already on the page, split over elements', () => {
        const html = '<p>About 3,100 mi<sup>3</sup> (12,900 km<sup>3</sup>) of water</p>';
        assert.equal(converted(html), html);
    });
    test('a block boundary is never crossed', () => {
        assert.equal(converted('<p>12</p><p>inches</p>'), '<p>12</p><p>inches</p>');
    });
    test('code and editable text stay as they are', () => {
        const html = '<p>run <code>sleep 5 ft</code></p><div contenteditable="true">6 ft</div>';
        assert.equal(converted(html), html);
    });
    test('several values in one block land in the right nodes', () => {
        assert.equal(converted('<li>Low: <b>54 °F</b>, High: <b>59 °F</b></li>'), `<li>Low: <b>54 °F (12${NBSP}°C)</b>, High: <b>59 °F (15${NBSP}°C)</b></li>`);
    });
    test('a value that depends on the system gets a clickable US or UK label', () => {
        const b = body('<p>2 pints of milk and a 6 ft wall</p>');
        convertElement(b, defaultOptions);
        const value = b.querySelector('metricate-value');
        assert.equal(value?.textContent, ' (950 mL US pints)');
        assert.equal(value?.querySelector('metricate-label')?.textContent, 'US pints', 'the label is a badge of its own');
        assert.match(value?.getAttribute('title') ?? '', /Converted as US pints\. Click to use UK pints\./);
        assert.equal(b.textContent, '2 pints (950 mL US pints) of milk and a 6 ft (1.83 m) wall');
        assert.equal(b.querySelectorAll('metricate-value').length, 1, 'feet need no label');
        assert.equal(value?.getAttribute('data-system'), 'us', 'the click reads which system the value assumed');
    });
    test('on a UK page, pints are UK and cups stay US', () => {
        const b = body('<p>2 cups of flour and 1 pint of milk</p>');
        convertElement(b, { ...defaultOptions, imperial: true });
        assert.deepEqual([...b.querySelectorAll('metricate-value')].map(v => [v.querySelector('metricate-label')?.textContent, v.getAttribute('data-system')]),
            [['US cups', 'us'], ['UK pint', 'imperial']]);
    });
    test('switching the system converts only the labelled values again', () => {
        const b = body('<ul><li>2 pints of <b>milk</b></li><li>a <a href="#">1 gallon</a> jug, 3 US gallons, 5 ft</li></ul>');
        convertElement(b, defaultOptions);
        reconvertLabelled(b, { ...defaultOptions, imperial: true, imperialCups: true });
        assert.equal(b.textContent, '2 pints (1.14 L UK pints) of milka 1 gallon (4.55 L UK gallon) jug, 3 US gallons (11.4 L), 5 ft (1.52 m)');
        reconvertLabelled(b, defaultOptions);
        assert.equal(b.textContent, '2 pints (950 mL US pints) of milka 1 gallon (3.8 L US gallon) jug, 3 US gallons (11.4 L), 5 ft (1.52 m)');
        const once = b.innerHTML;
        convertElement(b, defaultOptions);
        assert.equal(b.innerHTML, once, 'converting again changes nothing');
    });
    test('a metric value in the next or previous table cell counts as given', () => {
        // en.wikipedia.org/wiki/Statue_of_Liberty: a table with an imperial and a metric column
        const imperialFirst = '<table><tr><td>Height of copper statue</td><td>151 ft 1 in</td><td>46 m</td></tr></table>';
        assert.equal(converted(imperialFirst), body(imperialFirst).innerHTML);
        const metricFirst = '<table><tr><td>Height</td><td>46 m</td><td>151 ft 1 in</td></tr></table>';
        assert.equal(converted(metricFirst), body(metricFirst).innerHTML);
    });
    test('a table cell next to cells without a metric value is converted', () => {
        assert.equal(converted('<table><tr><td>Height</td><td>6 ft</td><td>tall</td></tr></table>'),
            `<table><tbody><tr><td>Height</td><td>6 ft (1.83${NBSP}m)</td><td>tall</td></tr></tbody></table>`);
        assert.equal(converted('<table><tr><td>5 ft</td><td>6 ft</td></tr></table>'),
            `<table><tbody><tr><td>5 ft (1.52${NBSP}m)</td><td>6 ft (1.83${NBSP}m)</td></tr></tbody></table>`);
        // only the end of a cell is next to the following cell
        assert.equal(converted('<table><tr><td>6 ft<br>tall</td><td>2 m</td></tr></table>'),
            `<table><tbody><tr><td>6 ft (1.83${NBSP}m)<br>tall</td><td>2 m</td></tr></tbody></table>`);
    });
    test('a fraction written with elements reads as a mixed number', () => {
        // en.wikipedia.org/wiki/Gridiron_football: 18½ written as 18<span class="frac">1⁄2</span>
        assert.equal(converted('<p>18<span class="frac"><span class="num">1</span>⁄<span class="den">2</span></span> ft wide</p>'),
            `<p>18<span class="frac"><span class="num">1</span>⁄<span class="den">2</span></span> ft (5.6${NBSP}m) wide</p>`);
    });
    test('converting twice changes nothing more', () => {
        const html = '<p>a 6 ft wall, 3-5 lbs, 2 pints, 4 mi<sup>3</sup>, 98.6°F, 3 x 4 ft, 44/44/43 mpg, 60 mph, -500 to 2,000 ft, 5 acres</p>';
        const once = converted(html);
        assert.equal(converted(once), once);
        assert.notEqual(once, html);
    });
});

describe('errors never break the page', () => {
    /** The real engine, except that it fails on blocks containing “boom” */
    const failing = (text: string, options: Options) => {
        if (text.includes('boom')) {
            throw new Error('simulated engine bug');
        }
        return insertionsFor(text, options);
    };
    test('an engine error skips only that block', () => {
        const errors: unknown[] = [];
        const b = body('<p>a 6 ft wall</p><p>boom: 3 ft</p><p>5 miles away</p>');
        const count = convertElement(b, defaultOptions, { engine: failing, onError: e => errors.push(e) });
        assert.equal(b.innerHTML, `<p>a 6 ft (1.83${NBSP}m) wall</p><p>boom: 3 ft</p><p>5 miles (8${NBSP}km) away</p>`);
        assert.equal(count, 2);
        assert.equal(errors.length, 1);
    });
    test('an insertion that cannot be written skips only that block', () => {
        const errors: unknown[] = [];
        const b = body('<p>a 6 ft wall</p><p>3 ft and 4 ft</p>');
        const badPosition = (text: string, options: Options) =>
            text === '3 ft and 4 ft' ? [{ at: 999, text: ' (x)' }, ...insertionsFor(text, options)] : insertionsFor(text, options);
        convertElement(b, defaultOptions, { engine: badPosition, onError: e => errors.push(e) });
        assert.equal(b.innerHTML, `<p>a 6 ft (1.83${NBSP}m) wall</p><p>3 ft and 4 ft</p>`, 'the good values of that block are not written either');
        assert.equal(errors.length, 1);
    });
    test('switching the system survives an engine error', () => {
        const errors: unknown[] = [];
        const b = body('<p>2 pints</p><p>boom: 1 gallon</p>');
        convertElement(b, defaultOptions);
        reconvertLabelled(b, { ...defaultOptions, imperial: true }, { engine: failing, onError: e => errors.push(e) });
        assert.equal(b.textContent, '2 pints (1.14 L UK pints)boom: 1 gallon');
        assert.equal(errors.length, 1);
    });
});
