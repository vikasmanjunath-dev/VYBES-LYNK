import { execFile } from 'node:child_process';
import http from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const script = path.resolve(process.cwd(), 'scripts/ops/healthcheck.mjs');
const servers = [];
const listen = (handler) => new Promise((res) => { const s = http.createServer(handler); servers.push(s); s.listen(0, '127.0.0.1', () => res(`http://127.0.0.1:${s.address().port}`)); });
afterEach(() => { servers.splice(0).forEach((s) => s.close()); });
const run = (env) => new Promise((res) => execFile('node', [script], { env: { PATH: process.env.PATH, ...env } }, (err, stdout, stderr) => res({ code: err ? err.code : 0, out: stdout + stderr })));

const HEADERS = { 'content-security-policy': "default-src 'self'", 'strict-transport-security': 'max-age=63072000', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' };
const goodSite = (req, res) => { res.writeHead(req.url === '/sw.js' ? 200 : 200, HEADERS); res.end('<html><div id="root"></div></html>'); };
const goodApi = (req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url.startsWith('/rest/v1/rpc/health')) return res.end(JSON.stringify({ ok: true, time: new Date().toISOString() }));
  if (req.url.startsWith('/auth/v1/health')) return res.end('{}');
  if (req.url.startsWith('/rest/v1/profiles')) return res.end('[]');
  res.statusCode = 404; res.end('{}');
};

describe('healthcheck.mjs', () => {
  it('reads the Supabase settings from deploy.env only when asked', async () => {
    const site = await listen(goodSite), api = await listen(goodApi);
    const dir = mkdtempSync(path.join(tmpdir(), 'hc-'));
    writeFileSync(path.join(dir, 'deploy.env'), `VITE_SUPABASE_URL=${api}\nVITE_SUPABASE_ANON_KEY=k\n`);
    const go = (args) => new Promise((res) => execFile('node', [script, ...args], { cwd: dir, env: { PATH: process.env.PATH, SITE_URL: site } }, (err, o, e) => res({ code: err ? err.code : 0, out: o + e })));
    expect((await go(['--deploy-env'])).code).toBe(0);
    expect((await go([])).out).toContain('missing SUPABASE_URL');
  });
  it('passes against a healthy deployment', async () => {
    const site = await listen(goodSite), api = await listen(goodApi);
    const r = await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'k' });
    expect(r.code).toBe(0);
    expect(r.out).toContain('all checks passed');
  });
  it('sends a new-style publishable key as apikey only, and a legacy JWT key in Authorization too', async () => {
    const seen = [];
    const api = await listen((req, res) => { seen.push({ key: req.headers.apikey, auth: req.headers.authorization }); goodApi(req, res); });
    const site = await listen(goodSite);
    await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'sb_publishable_abc' });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((h) => h.key === 'sb_publishable_abc' && h.auth === undefined)).toBe(true);
    seen.length = 0;
    await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'eyJhbGciOi.x.y' });
    expect(seen.some((h) => h.auth === 'Bearer eyJhbGciOi.x.y')).toBe(true);
  });
  it('fails (exit 1) and names the check when the database probe is down', async () => {
    const site = await listen(goodSite);
    const api = await listen((req, res) => { if (req.url.startsWith('/rest/v1/rpc/health')) { res.statusCode = 503; return res.end('{}'); } goodApi(req, res); });
    const r = await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'k' });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/FAIL.*database: health\(\) answers.*HTTP 503/);
  });
  it('fails when security headers disappear', async () => {
    const site = await listen((req, res) => { res.writeHead(200, {}); res.end('<div id="root"></div>'); });
    const api = await listen(goodApi);
    const r = await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'k' });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/FAIL.*security headers.*content-security-policy/);
  });
  it('fails when anonymous callers can read people', async () => {
    const site = await listen(goodSite);
    const api = await listen((req, res) => { if (req.url.startsWith('/rest/v1/profiles')) { res.setHeader('content-type', 'application/json'); return res.end('[{"id":"x"}]'); } goodApi(req, res); });
    const r = await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'k' });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/anon can read profiles/);
  });
  it('refuses to run without its settings', async () => {
    const r = await run({});
    expect(r.code).toBe(2);
    expect(r.out).toMatch(/missing SITE_URL/);
  });
  it('does not call RLS safe when the people query errors', async () => {
    const site = await listen(goodSite);
    const api = await listen((req, res) => { if (req.url.startsWith('/rest/v1/profiles')) { res.statusCode = 500; return res.end('{}'); } goodApi(req, res); });
    const r = await run({ SITE_URL: site, SUPABASE_URL: api, SUPABASE_ANON_KEY: 'k' });
    expect(r.code).toBe(1);
    expect(r.out).toContain('could not tell');
  });
});
