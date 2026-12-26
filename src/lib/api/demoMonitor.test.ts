import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetReporterForTests, reportCrash, setCrashSink, type CrashReport } from '../errorReport';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); };
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } };
const base = { kind: 'error' as const, name: 'TypeError', message: 'bad thing for a.b@college.edu 1MS21CS001', route: '/boards/123e4567-e89b-12d3-a456-426614174000?q=x', release: 'r1', components: ['BoardCard'] };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); resetReporterForTests(); setCrashSink(null); });

describe('demo backend: monitoring', () => {
  it('stores scrubbed errors without any user id, counts repeats, only moderators read them', async () => {
    await as('aarav.joshi1@college.edu');
    await api.monitor.report(base); await api.monitor.report(base);
    expect(await code(api.monitor.errors())).toBe('forbidden');
    expect(await code(api.monitor.insights())).toBe('forbidden');
    expect(JSON.stringify(JSON.parse(localStorage.getItem('vl-demo-monitor')!).rows)).not.toMatch(/user|aarav|college\.edu|1MS21CS001/);
    await as('admin@college.edu');
    const e = await api.monitor.errors(7);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ total: 2, message: 'bad thing for [email] [usn]', route: '/boards/[id]' });
    const i = await api.monitor.insights(7);
    expect(i.days).toHaveLength(7);
    expect(i.totals.errors_today).toBe(2);
    expect(Object.keys(i.days[0]!).sort()).toEqual(['connections', 'day', 'errors', 'messages', 'posts', 'reports', 'signups']);
  });
  it('files things under the campus day, not the UTC day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-10T19:30:00Z'));   // 01:00 on 11 June on campus
    try {
      await as('aarav.joshi1@college.edu'); await api.monitor.report(base);
      await as('admin@college.edu');
      const i = await api.monitor.insights(3);
      expect(i.days.at(-1)).toMatchObject({ day: '2026-06-11', errors: 1 });
    } finally { vi.useRealTimers(); }
  });
  it('rejects unknown kinds and throttles a flood', async () => {
    await as('aarav.joshi1@college.edu');
    expect(await code(api.monitor.report({ ...base, kind: 'x' as 'error' }))).toBe('invalid_request');
    for (let i = 0; i < 20; i++) await api.monitor.report({ ...base, message: `m${i}` });
    expect(await code(api.monitor.report({ ...base, message: 'one more' }))).toBe('rate_limited');
  });
  it('the crash reporter feeds the sink once per distinct error, even without a report URL', () => {
    const got: CrashReport[] = [];
    setCrashSink((r) => got.push(r));
    reportCrash('error', new Error('boom'), { path: '/feed', url: '' });
    reportCrash('error', new Error('boom'), { path: '/feed', url: '' });
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ message: 'boom', route: '/feed' });
  });
});
