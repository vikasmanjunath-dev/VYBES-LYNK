// Writes vercel.json with the CSP/HSTS headers for the real hosts.
//   VITE_SUPABASE_URL=https://<ref>.supabase.co VITE_TILE_URL=https://tiles.example/{z}/{x}/{y}.png node scripts/csp.mjs
//   node scripts/csp.mjs --demo        (demo-only deploy: public OSM tiles, no backend)
//   node scripts/csp.mjs --check       (exit 1 if vercel.json is not what the environment would produce)
import { readFileSync, writeFileSync } from 'node:fs';
import { buildVercelConfig } from './lib/headers.mjs';

const args = new Set(process.argv.slice(2));
const demo = args.has('--demo');
const o = { supabaseUrl: process.env.VITE_SUPABASE_URL ?? '', tileUrl: process.env.VITE_TILE_URL ?? '', errorReportUrl: process.env.VITE_ERROR_REPORT_URL ?? '', demo };
if (!demo && !o.supabaseUrl) { console.error('VITE_SUPABASE_URL is not set (use --demo for a demo-only deploy).'); process.exit(1); }
const next = JSON.stringify(buildVercelConfig(o), null, 2) + '\n';
const file = new URL('../vercel.json', import.meta.url);
if (args.has('--check')) {
  let cur = '';
  try { cur = readFileSync(file, 'utf8'); } catch { /* missing */ }
  if (cur !== next) { console.error('vercel.json does not match the headers for this environment. Run: npm run csp:apply'); process.exit(1); }
  console.log('vercel.json headers match this environment.'); process.exit(0);
}
writeFileSync(file, next);
console.log('vercel.json written. Content-Security-Policy:\n' + JSON.parse(next).headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value);
