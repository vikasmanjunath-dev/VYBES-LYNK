import { describe, expect, it } from 'vitest';
import { buildCsp, buildVercelConfig, checkServedHeaders, hostOf, STATIC_HEADERS, tileHostPattern } from './headers.mjs';

describe('csp builder', () => {
  const o = { supabaseUrl: 'https://abcd1234.supabase.co', tileUrl: 'https://tiles.example.org/{z}/{x}/{y}.png' };
  it('allows exactly the Supabase project and the tile host, nothing wider', () => {
    const csp = buildCsp(o);
    expect(csp).toContain('connect-src \'self\' https://abcd1234.supabase.co wss://abcd1234.supabase.co');
    expect(csp).toContain('img-src \'self\' data: blob: https://abcd1234.supabase.co https://tiles.example.org');
    expect(csp).not.toMatch(/\*\.supabase\.co/);
    expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
  });
  it('inline style attributes are allowed, <style> elements are not', () => {
    const csp = buildCsp(o);
    expect(csp).toContain("style-src 'self';");
    expect(csp).toContain("style-src-attr 'unsafe-inline'");
  });
  it('{s} subdomain tile hosts get a wildcard of that family only', () => {
    expect(tileHostPattern('https://{s}.tile.example.org/{z}/{x}/{y}.png')).toBe('*.tile.example.org');
    expect(buildCsp({ ...o, tileUrl: 'https://{s}.tile.example.org/{z}/{x}/{y}.png' })).toContain('https://*.tile.example.org');
  });
  it('a demo-only deploy has no backend hosts and uses the public OSM tiles', () => {
    const csp = buildCsp({ demo: true });
    expect(csp).toContain('https://tile.openstreetmap.org');
    expect(csp).not.toMatch(/supabase/);
  });
  it('a real deploy without a tile URL allows no tile host (the release guard blocks such a build anyway)', () => {
    expect(buildCsp({ supabaseUrl: o.supabaseUrl })).not.toMatch(/tile/);
  });
  it('hostOf copes with junk', () => { expect(hostOf('')).toBe(''); expect(hostOf('not a url')).toBe(''); expect(hostOf('https://a.b/c')).toBe('a.b'); });
  it('vercel.json carries the SPA rewrite and every static header', () => {
    const cfg = buildVercelConfig(o);
    expect(cfg.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
    const keys = cfg.headers[0].headers.map((h) => h.key);
    for (const k of [...Object.keys(STATIC_HEADERS), 'Content-Security-Policy']) expect(keys).toContain(k);
  });
});

describe('served header check', () => {
  const o = { supabaseUrl: 'https://abcd1234.supabase.co', tileUrl: 'https://tiles.example.org/{z}/{x}/{y}.png' };
  const expected = { ...STATIC_HEADERS, 'Content-Security-Policy': buildCsp(o) };
  const served = Object.fromEntries(Object.entries(expected).map(([k, v]) => [k.toLowerCase(), v]));
  it('passes when everything is served as built', () => expect(checkServedHeaders(served, expected)).toEqual([]));
  it('reports a missing header', () => {
    const { 'strict-transport-security': _h, ...rest } = served;
    expect(checkServedHeaders(rest, expected).join()).toMatch(/Strict-Transport-Security: missing/);
  });
  it('reports a weakened CSP', () => {
    const bad = { ...served, 'content-security-policy': served['content-security-policy'].replace("script-src 'self'", "script-src 'self' 'unsafe-inline'") };
    expect(checkServedHeaders(bad, expected).join('\n')).toMatch(/differs|inline scripts/);
  });
  it('reports the old wildcard and leftover placeholders', () => {
    const wild = { ...served, 'content-security-policy': "default-src 'self'; connect-src https://*.supabase.co __SUPABASE_HOST__" };
    const p = checkServedHeaders(wild, { 'Content-Security-Policy': wild['content-security-policy'] }).join('\n');
    expect(p).toMatch(/every Supabase project/);
    expect(p).toMatch(/placeholder/);
  });
});

describe('error-report endpoint', () => {
  it('is allowed in connect-src only when configured', () => {
    expect(buildCsp({ supabaseUrl: 'https://a.supabase.co', errorReportUrl: 'https://errors.example/collect' })).toContain("connect-src 'self' https://a.supabase.co wss://a.supabase.co https://errors.example");
    expect(buildCsp({ supabaseUrl: 'https://a.supabase.co' })).not.toContain('errors.example');
  });
});
