// Chrome package (npm run package:chromium): the same content script as for Firefox, bundled for
// Chromium, with the manifest from chromiumManifest. Writes web-ext-artifacts/metricate-chromium-<version>.zip
// for the store and the same files unpacked in web-ext-artifacts/metricate-chromium/ for "Load unpacked".

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import { chromiumManifest, type Manifest, zip, type ZipEntry } from './chromium.ts';

const MINIMUM_CHROME_VERSION = '120';
const OUT = 'web-ext-artifacts';
const UNPACKED = join(OUT, 'metricate-chromium');

const firefox = JSON.parse(readFileSync('extension/manifest.json', 'utf8')) as Manifest;
const manifest = chromiumManifest(firefox, MINIMUM_CHROME_VERSION);

const bundle = await build({
    entryPoints: ['extension/src/contentscript.ts'],
    bundle: true,
    format: 'iife',
    target: `chrome${MINIMUM_CHROME_VERSION}`,
    write: false,
});

const icons = Object.values(firefox.icons as Record<string, string>);
const entries: ZipEntry[] = [
    { name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2) + '\n') },
    { name: 'dist/contentscript.js', data: bundle.outputFiles[0]!.contents },
    ...icons.map(icon => ({ name: icon, data: readFileSync(join('extension', icon)) })),
];

rmSync(UNPACKED, { recursive: true, force: true });
for (const { name, data } of entries) {
    const path = join(UNPACKED, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
}
const zipPath = join(OUT, `metricate-chromium-${String(firefox.version)}.zip`);
writeFileSync(zipPath, zip(entries));
console.log(`Chrome package: ${zipPath}\nUnpacked: ${UNPACKED}`);
