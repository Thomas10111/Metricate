// The content script's page watcher, on HTML in jsdom: content that a page adds later is converted with
// the rest of its block.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

const NBSP = '&nbsp;';

test('an inline element added later is read with the rest of its block', async () => {
    const dom = new JSDOM('<!doctype html><body><p id="given">Height: <span></span> (0.9 m)</p><p id="split">a <b></b> inches board</p></body>',
        { url: 'https://example.com/' });
    const { window } = dom;
    Object.assign(globalThis, { window, document: window.document, Node: window.Node, MutationObserver: window.MutationObserver, location: window.location });
    await import('../src/contentscript.ts');

    const doc = window.document;
    const span = doc.createElement('span');
    span.textContent = '3 ft';
    doc.querySelector('#given span')!.append(span);
    const i = doc.createElement('i');
    i.textContent = '12';
    doc.querySelector('#split b')!.append(i);
    await sleep(400); // the watcher waits 200 ms for a burst of changes

    // the metric value next to the added element is seen, so nothing is added
    assert.equal(doc.getElementById('given')!.innerHTML, 'Height: <span><span>3 ft</span></span> (0.9 m)');
    // the added number and the unit after it are read together
    assert.equal(doc.getElementById('split')!.innerHTML, `a <b><i>12</i></b> inches (30.5${NBSP}cm) board`);
});
