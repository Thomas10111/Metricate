// The content script on a long page, in jsdom: the page is converted in slices, so it keeps reacting, and in
// the end every value is there.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { JSDOM } from 'jsdom';

test('a long page is converted in slices, top first, and completely', async () => {
    const paragraphs = Array.from({ length: 3000 }, (_, i) => `<p>wall ${i}: a 6 ft wall and 2 cups of water</p>`).join('');
    const dom = new JSDOM(`<!doctype html><body><div id="main">${paragraphs}</div></body>`, { url: 'https://example.com/' });
    const { window } = dom;
    Object.assign(globalThis, { window, document: window.document, Node: window.Node, MutationObserver: window.MutationObserver, location: window.location });
    await import('../src/contentscript.ts');

    const ps = window.document.querySelectorAll('p');
    // the first slice ran right away, and stopped long before the end of the page
    assert.match(ps[0]!.textContent!, /6 ft \(1\.83/);
    assert.doesNotMatch(ps[2999]!.textContent!, /\(1\.83/);

    for (let i = 0; i < 200 && !/\(1\.83/.test(ps[2999]!.textContent!); i++) {
        await sleep(50);
    }
    const done = [...ps].filter(p => /6 ft \(1\.83\s?m\) wall and 2 cups \(470\s?mL/.test(p.textContent!));
    assert.equal(done.length, 3000);
});
