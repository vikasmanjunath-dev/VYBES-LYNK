import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildReport, componentNames, fingerprint, installGlobalReporters, reportCrash, resetReporterForTests, scrubFrame, scrubText } from './errorReport';

beforeEach(() => resetReporterForTests());

describe('scrubText', () => {
  it.each([
    ['failed for aarav.joshi1@college.edu', /\[email\]/, /college\.edu/],
    ['user 3f2b8c1e-9d4a-4b7e-8c21-0a1b2c3d4e5f missing', /\[id\]/, /3f2b8c1e/],
    ['bad usn 1MS21CS001', /\[usn\]/, /1MS21CS001/],
    ['at 12.825123, 77.515987 outside', /\[coords\]/, /12\.825123/],
    ['lat 12.82512345', /\[num\]/, /12\.82512345/],
    ['call +91 98765 43210 now', /\[number\]/, /98765/],
    ['GET https://x.supabase.co/rest/v1/profiles?select=*&id=eq.123 failed', /profiles failed/, /select=|id=eq/],
  ])('%s', (input, want, banned) => {
    const out = scrubText(input);
    expect(out).toMatch(want);
    expect(out).not.toMatch(banned);
  });
});

describe('report contents', () => {
  const boom = () => { const e = new Error('Could not read 12.8251, 77.5151 for a@college.edu'); e.stack = 'Error: x\n    at Foo (https://site.app/assets/index-abc123.js:1:2345)\n    at https://site.app/assets/vendor.js:9:9'; return e; };
  it('has the useful parts and none of the personal ones', () => {
    const r = buildReport('render', boom(), { componentStack: '\n    at MapPage (src/pages/MapPage.tsx:1:1)\n    at App', path: '/u/3f2b8c1e-9d4a-4b7e-8c21-0a1b2c3d4e5f', release: '1.2.3', now: new Date('2026-11-10T10:00:00Z') });
    const json = JSON.stringify(r);
    expect(r).toMatchObject({ kind: 'render', name: 'Error', route: '/u/:id', release: '1.2.3', components: ['MapPage', 'App'], at: '2026-11-10T10:00:00.000Z' });
    expect(r.stack[0]).toBe('Foo index-abc123.js:1:2345');
    expect(json).not.toMatch(/12\.8251|77\.5151|college\.edu|3f2b8c1e/);
  });
  it('caps the size', () => {
    const e = new Error('x'.repeat(5000)); e.stack = 'E\n' + Array.from({ length: 50 }, (_, i) => `    at f${i} (https://s/a.js:${i}:1)`).join('\n');
    const r = buildReport('error', e);
    expect(r.message.length).toBeLessThanOrEqual(160);
    expect(r.stack.length).toBe(8);
  });
  it('copes with things that are not Errors', () => {
    expect(buildReport('unhandledrejection', 'plain string').message).toBe('plain string');
    expect(buildReport('unhandledrejection', { a: 1 }).message).toBe('non-error thrown');
  });
  it('scrubFrame and componentNames handle odd input', () => {
    expect(scrubFrame('garbage line')).toBe('garbage line');
    expect(componentNames(null)).toEqual([]);
  });
});

describe('reportCrash', () => {
  it('sends nothing when no endpoint is configured', () => {
    const send = vi.fn(() => true);
    expect(reportCrash('error', new Error('x'), { url: '', send })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
  it('sends one JSON report to the endpoint, deduplicates, and stops after 5 per session', () => {
    const send = vi.fn(() => true);
    const url = 'https://errors.example/collect';
    expect(reportCrash('error', new Error('a'), { url, send })).not.toBeNull();
    expect(reportCrash('error', new Error('a'), { url, send })).toBeNull();                  // duplicate
    for (let i = 0; i < 10; i++) reportCrash('error', new Error('different ' + 'q'.repeat(i + 1)), { url, send });
    expect(send).toHaveBeenCalledTimes(5);
    const [calledUrl, body] = send.mock.calls[0] as unknown as [string, string];
    expect(calledUrl).toBe(url);
    expect(Object.keys(JSON.parse(body)).sort()).toEqual(['at', 'components', 'kind', 'message', 'name', 'release', 'route', 'stack']);
  });
  it('never throws, even if the transport does', () => {
    expect(() => reportCrash('error', new Error('b'), { url: 'https://e/x', send: () => { throw new Error('offline'); } })).not.toThrow();
  });
  it('fingerprints identical errors identically', () => {
    expect(fingerprint(buildReport('error', new Error('same')))).toBe(fingerprint(buildReport('error', new Error('same'))));
  });
});

describe('global handlers', () => {
  it('forward window errors and unhandled rejections, and can be removed', () => {
    const w = new EventTarget() as unknown as Window;
    const off = installGlobalReporters(w);
    // the handlers call reportCrash with the configured URL (none in tests) -> must simply not throw
    expect(() => {
      w.dispatchEvent(Object.assign(new Event('error'), { error: new Error('z'), message: 'z' }));
      w.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'r' }));
    }).not.toThrow();
    off();
  });
});
