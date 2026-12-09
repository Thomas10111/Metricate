// Manifest and zip of the Chrome package.

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { chromiumManifest, zip } from '../chromium.ts';

describe('Chromium manifest', () => {
    test('drops the Firefox settings and keeps everything else', () => {
        const firefox = {
            manifest_version: 3,
            version: '1.2.3',
            browser_specific_settings: { gecko: { id: 'x@y' } },
            content_scripts: [{ matches: ['<all_urls>'] }],
        };
        assert.deepEqual(chromiumManifest(firefox, '120'), {
            manifest_version: 3,
            version: '1.2.3',
            content_scripts: [{ matches: ['<all_urls>'] }],
            minimum_chrome_version: '120',
        });
        assert.ok('browser_specific_settings' in firefox, 'the Firefox manifest stays as it is');
    });
});

/** The entries of a zip, read from its central directory */
function unzip(archive: Buffer): Map<string, string> {
    const end = archive.length - 22;
    assert.equal(archive.readUInt32LE(end), 0x06054b50);
    const count = archive.readUInt16LE(end + 10);
    let at = archive.readUInt32LE(end + 16);
    const files = new Map<string, string>();
    for (let i = 0; i < count; i++) {
        assert.equal(archive.readUInt32LE(at), 0x02014b50);
        const packedSize = archive.readUInt32LE(at + 20);
        const nameLength = archive.readUInt16LE(at + 28);
        const name = archive.toString('utf8', at + 46, at + 46 + nameLength);
        const local = archive.readUInt32LE(at + 42);
        const dataStart = local + 30 + archive.readUInt16LE(local + 26);
        files.set(name, inflateRawSync(archive.subarray(dataStart, dataStart + packedSize)).toString('utf8'));
        at += 46 + nameLength;
    }
    return files;
}

describe('zip', () => {
    const entries = [
        { name: 'manifest.json', data: Buffer.from('{"a": 1}') },
        { name: 'dist/contentscript.js', data: Buffer.from('x'.repeat(1000) + ' 6 ft (1.83 m) °F') },
    ];
    test('holds the files under their names', () => {
        assert.deepEqual(unzip(zip(entries)), new Map([
            ['manifest.json', '{"a": 1}'],
            ['dist/contentscript.js', 'x'.repeat(1000) + ' 6 ft (1.83 m) °F'],
        ]));
    });
    test('the same files give the same bytes', () => {
        assert.deepEqual(zip(entries), zip(entries));
    });
});
