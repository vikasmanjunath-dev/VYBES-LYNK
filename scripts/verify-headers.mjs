// After a deploy:  npm run verify:headers -- https://your-site.example   (settings come from deploy.env, like the deploy itself)
import fs from 'node:fs';
import { parseEnv } from './config-sql.mjs';
import { buildCsp, checkServedHeaders, STATIC_HEADERS } from './lib/headers.mjs';

const url = process.argv[2];
if (!url) { console.error('usage: node scripts/verify-headers.mjs <https://deployed-url>'); process.exit(2); }
const demo = process.argv.includes('--demo');
const env = { ...(fs.existsSync('deploy.env') ? parseEnv(fs.readFileSync('deploy.env', 'utf8')) : {}), ...process.env };
const expected = { ...STATIC_HEADERS, 'Content-Security-Policy': buildCsp({ supabaseUrl: env.VITE_SUPABASE_URL ?? '', tileUrl: env.VITE_TILE_URL ?? '', errorReportUrl: env.VITE_ERROR_REPORT_URL ?? '', demo }) };
const res = await fetch(url, { redirect: 'follow' });
const served = Object.fromEntries([...res.headers.entries()]);
const problems = checkServedHeaders(served, expected);
if (!res.ok) problems.unshift(`the page answered HTTP ${res.status}`);
console.log(`${url} -> HTTP ${res.status}`);
if (problems.length) { console.error('HEADER PROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('All security headers are served as expected.');
