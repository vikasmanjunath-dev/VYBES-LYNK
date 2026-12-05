// After a deploy:  node scripts/verify-headers.mjs https://your-site.example   (needs the same VITE_* env as the build)
import { buildCsp, checkServedHeaders, STATIC_HEADERS } from './lib/headers.mjs';

const url = process.argv[2];
if (!url) { console.error('usage: node scripts/verify-headers.mjs <https://deployed-url>'); process.exit(2); }
const demo = process.argv.includes('--demo');
const expected = { ...STATIC_HEADERS, 'Content-Security-Policy': buildCsp({ supabaseUrl: process.env.VITE_SUPABASE_URL ?? '', tileUrl: process.env.VITE_TILE_URL ?? '', errorReportUrl: process.env.VITE_ERROR_REPORT_URL ?? '', demo }) };
const res = await fetch(url, { redirect: 'follow' });
const served = Object.fromEntries([...res.headers.entries()]);
const problems = checkServedHeaders(served, expected);
console.log(`${url} -> HTTP ${res.status}`);
if (problems.length) { console.error('HEADER PROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('All security headers are served as expected.');
