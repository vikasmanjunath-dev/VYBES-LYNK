import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo suggestions', () => {
  it('returns ranked people with reasons, never the caller, and drops people once a request is sent', async () => {
    const me = await as(A);
    const r = await api.profiles.suggestions({ limit: 20, offset: 0 });
    expect(r.length).toBeGreaterThan(0);
    expect(r.some((s) => s.id === me)).toBe(false);
    expect(r.every((s) => s.shared_interests.length + s.shared_vibes.length + s.shared_circles.length + s.mutuals > 0)).toBe(true);
    for (let i = 1; i < r.length; i++) expect(r[i - 1]!.score).toBeGreaterThanOrEqual(r[i]!.score);
    const first = r[0]!;
    await api.connections.send(first.id);
    expect((await api.profiles.suggestions({ limit: 20, offset: 0 })).some((s) => s.id === first.id)).toBe(false);
  });
  it('is throttled at 120 calls an hour and refuses a deep offset', async () => {
    const me = await as(A);
    expect(await api.profiles.suggestions({ limit: 5, offset: 41 })).toEqual([]);
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}');
    db.circleLog = Array.from({ length: 120 }, () => ({ user_id: me, kind: 'suggest', at: Date.now() }));
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
    expect(await codeOf(api.profiles.suggestions({ limit: 1, offset: 0 }))).toBe('rate_limited');
  });
});
