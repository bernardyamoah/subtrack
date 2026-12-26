// Fills the built page's <div id="root"> with its server-rendered HTML, then drops the SSR bundle.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { render } = await import(`${root}dist-ssr/server.js`);
const latest = JSON.parse(readFileSync(root + 'public/downloads/latest.json', 'utf8'));
const path = root + 'dist/index.html';
const empty = '<div id="root"></div>';

let html = readFileSync(path, 'utf8');
if (!html.includes(empty)) throw new Error('dist/index.html: no empty #root');
const font = readdirSync(root + 'dist/assets').find((f) => /^inter-latin-opsz-normal.*woff2$/.test(f));
if (!font) throw new Error('dist/assets: no Inter latin font to preload');
html = html
  .replace('</title>', () => `</title>\n    <link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin>`)
  .replace(empty, () => `<div id="root">${render()}</div>`);

for (const needed of [`href="${latest.url}"`, `Version ${latest.version}`, 'Every payment that leaves, found for you</h1>'])
  if (!html.includes(needed)) throw new Error(`prerendered page is missing: ${needed}`);
const apk = readdirSync(root + 'dist', { recursive: true }).find((f) => f.endsWith('.apk'));
if (apk) throw new Error(`dist/${apk}: Pages rejects files over 25 MB, the APK belongs in R2`);

writeFileSync(path, html);
rmSync(root + 'dist-ssr', { recursive: true, force: true });
console.log(`Prerendered dist/index.html for v${latest.version}`);
