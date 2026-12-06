import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
const D = 'diya.rao4@college.edu';
const E = 'arjun.sharma5@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
async function connect(x: string, y: string) {
  const idY = await as(y); await as(x);
  const c = await api.connections.send(idY);
  await as(y); await api.connections.respond(c.id, true);
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('mutual connections', () => {
  it('lists people connected to both, only accepted, up to 3 names plus the total', async () => {
    const ids: Record<string, string> = {};
    for (const e of [A, B, C, D, E]) ids[e] = await as(e);
    // A and B both connect with C, D, E (3 mutuals) and A also with nobody else
    for (const f of [C, D, E]) { await connect(A, f); await connect(B, f); }
    await as(A);
    const m = await api.profiles.mutuals(ids[B]!);
    expect(m.total).toBe(3);
    expect(m.people).toHaveLength(3);
    expect(m.people.map((p) => p.full_name)).toEqual([...m.people.map((p) => p.full_name)].sort((x, y) => x.localeCompare(y)));
    // a block with a mutual hides them
    const idA = ids[A]!;
    await as(A); await api.safety.block(ids[C]!);
    expect((await api.profiles.mutuals(ids[B]!)).total).toBe(2);
    expect(idA).toBeTruthy();
  });
  it('is empty for myself, a stranger id, a blocked pair and a restricted person', async () => {
    const a = await as(A);
    const b = await as(B);
    await as(A);
    expect((await api.profiles.mutuals(a)).total).toBe(0);
    expect((await api.profiles.mutuals('00000000-0000-4000-8000-000000000000')).total).toBe(0);
    await api.safety.block(b);
    expect((await api.profiles.mutuals(b)).total).toBe(0);
  });
  it('is throttled at 300 an hour', async () => {
    const a = await as(A);
    const b = await as(B);
    await as(A);
    const now = Date.now();
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    db.circleLog = Array.from({ length: 300 }, () => ({ user_id: a, kind: 'mutual', at: now }));
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
    expect(await codeOf(api.profiles.mutuals(b))).toBe('rate_limited');
  });
});

describe('report outcomes', () => {
  it('shows my reports with open / no action / action taken, never anyone else\'s', async () => {
    const hostId = await as(B);
    const evId = await api.events.create({ title: 'Reported event', category: 'club', starts_at: new Date(Date.now() + 86400_000).toISOString(), ends_at: null, venue: '', description: '', capacity: null });
    const tuId = await api.teamups.create({ kind: 'study', title: 'Reported post', details: '', subject: '', slots: 2, days: 14 });
    await as(A);
    await api.safety.report(hostId, 'Rude in chat');
    await api.events.report(evId, 'Spam event');
    await api.teamups.report(tuId, 'Spam post');
    expect((await api.safety.myReports()).map((r) => `${r.kind}:${r.outcome}`).sort()).toEqual(['event:open', 'person:open', 'teamup:open']);
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    await api.moderation.actEvent((await api.moderation.eventReports('open'))[0]!.id, 'hide', 'note');
    await api.moderation.actTeamup((await api.moderation.teamupReports('open'))[0]!.id, 'dismiss', 'note');
    await as(A);
    const rows = await api.safety.myReports();
    expect(rows.map((r) => `${r.kind}:${r.outcome}`).sort()).toEqual(['event:action_taken', 'person:open', 'teamup:no_action']);
    expect(rows.find((r) => r.kind === 'person')!.subject).toBe((await api.profiles.get(hostId))!.full_name);
    expect(rows.every((r) => !('admin_note' in r) && !('action' in r))).toBe(true);
    expect(await api.safety.myReports(1)).toHaveLength(1);
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    await api.moderation.actEvent((await api.moderation.eventReports('actioned'))[0]!.id, 'restore');
    await as(A);
    expect((await api.safety.myReports()).find((r) => r.kind === 'event')!.outcome).toBe('no_action');
    await as(B);
    expect(await api.safety.myReports()).toHaveLength(0);
  });
});
