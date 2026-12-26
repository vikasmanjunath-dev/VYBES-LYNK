// Initial JS budget: every script the entry HTML loads eagerly (script + modulepreload), gzipped, must stay under 250 KB.
// The in-browser demo backend (chunk "demo") is excluded: production builds tree-shake it away.
// The map (Leaflet), Framer Motion's feature bundle and the /design page are lazy chunks and not counted.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const files = [...new Set([...html.matchAll(/<(?:script[^>]*src|link[^>]*rel="modulepreload"[^>]*href)="([^"]+\.js)"/g)].map((m) => m[1]))];
// Nothing matched means the HTML shape changed, not that the app is weightless: fail instead of reporting 0 KB.
if (!files.length) { console.error('No scripts found in index.html; the budget was not checked'); process.exit(1); }
let total = 0;
for (const f of files) {
  if (/\/assets\/demo-[^/]*\.js$/.test(f)) { console.log(`        (skipped: demo backend, not in production builds) ${f}`); continue; }
  const gz = gzipSync(readFileSync(join(dir, f.replace(/^\//, '')))).length;
  total += gz;
  console.log(`${(gz / 1024).toFixed(1).padStart(7)} KB gz  ${f}`);
}
const budget = 250 * 1024;
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB gz  TOTAL initial JS (budget 250 KB)`);
if (total > budget) { console.error('Over budget'); process.exit(1); }
