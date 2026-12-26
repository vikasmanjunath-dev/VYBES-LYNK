#!/usr/bin/env node
// D-02: one command that says whether VYBES LYNK is up. Used by .github/workflows/healthcheck.yml (every 15 min) and by hand.
//   SITE_URL=https://<your-domain> SUPABASE_URL=https://<ref>.supabase.co SUPABASE_ANON_KEY=<anon key> node scripts/ops/healthcheck.mjs
//   SITE_URL=https://<your-domain> node scripts/ops/healthcheck.mjs --deploy-env      (Supabase URL and anon key come from ./deploy.env)
// Exit 0 = all checks pass, 1 = at least one failed (the output says which). Prints no secrets.
import { readFileSync } from 'node:fs';
import { parseEnv } from '../config-sql.mjs';
// only on request, so a scheduled run or a test never picks up a local file by accident
const file = process.argv.includes('--deploy-env') ? parseEnv(readFileSync('deploy.env', 'utf8')) : {};
const env = { SUPABASE_URL: file.VITE_SUPABASE_URL, SUPABASE_ANON_KEY: file.VITE_SUPABASE_ANON_KEY, ...process.env };
const need = (k) => { const v = env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v.replace(/\/$/, ''); };
const site = need('SITE_URL'), sb = need('SUPABASE_URL'), key = need('SUPABASE_ANON_KEY');
// New-style publishable keys (sb_publishable_...) are not JWTs: send them as `apikey` only. Legacy anon keys (JWTs) also go in Authorization.
const auth = key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {};
const slowMs = Number(process.env.SLOW_MS ?? 3000);
const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try { const note = await fn(); const ms = Date.now() - t0; results.push({ name, ok: true, ms, note: note ?? '', slow: ms > slowMs }); }
  catch (e) { results.push({ name, ok: false, ms: Date.now() - t0, note: String(e.message ?? e) }); }
}
const get = async (url, init) => { const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }); return r; };

await check('site: / returns the app shell', async () => {
  const r = await get(site + '/'); if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  const t = await r.text(); if (!/<div id="root"/.test(t)) throw new Error('no #root in the HTML');
});
await check('site: security headers present', async () => {
  const r = await get(site + '/'); const h = r.headers;
  const miss = ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'referrer-policy'].filter((k) => !h.get(k));
  if (miss.length) throw new Error('missing ' + miss.join(', '));
});
await check('site: service worker is served', async () => { const r = await get(site + '/sw.js'); if (r.status !== 200) throw new Error(`HTTP ${r.status}`); });
await check('database: health() answers', async () => {
  const r = await get(`${sb}/rest/v1/rpc/health`, { method: 'POST', headers: { apikey: key, ...auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  const j = await r.json(); if (j?.ok !== true) throw new Error('unexpected body');
  const skew = Math.abs(Date.now() - Date.parse(j.time)); if (!(skew < 60_000)) throw new Error(`clock skew ${Math.round(skew / 1000)} s`);
});
await check('auth: GoTrue is up', async () => { const r = await get(`${sb}/auth/v1/health`, { headers: { apikey: key } }); if (r.status !== 200) throw new Error(`HTTP ${r.status}`); });
await check('anonymous callers cannot read people (RLS still on)', async () => {
  const r = await get(`${sb}/rest/v1/profiles?select=id&limit=1`, { headers: { apikey: key, ...auth } });
  if (!r.ok && r.status !== 401 && r.status !== 403) throw new Error(`HTTP ${r.status}: could not tell`);   // only a refusal proves anything
  const body = r.ok ? await r.json() : null;
  if (r.ok && Array.isArray(body) && body.length > 0) throw new Error('anon can read profiles');
});

let failed = 0;
for (const r of results) { if (!r.ok) failed++; console.log(`${r.ok ? (r.slow ? 'SLOW' : 'ok  ') : 'FAIL'}  ${String(r.ms).padStart(5)} ms  ${r.name}${r.note ? '  - ' + r.note : ''}`); }
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
process.exit(failed ? 1 : 0);
