import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

// Same rules as public.appeal_submit / appeal_mine / admin_appeals / admin_decide_appeal (migration 20261125).
const api = createDemoApi();
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const STUDENT = 'aarav.joshi1@college.edu';
const as = async (email: string) => { await api.auth.signOut(); await api.auth.signIn(email, DEMO_PASSWORD); };
/** Puts a restriction straight into the demo database, as a moderator's suspend or ban would. */
function sanction(status: 'suspended' | 'banned' | 'warned', until: string | null = null) {
  const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
  const id = db.users.find((u: { email: string }) => u.email === STUDENT).id;
  db.sanctions[id] = { status, until, note: 'spam' };
  localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
}
const WHY = 'This was a misunderstanding, please look again.';
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: appeals', () => {
  it('only a restricted person can appeal, with a real message, one at a time', async () => {
    await as(STUDENT);
    expect(await codeOf(api.appeals.submit(WHY))).toBe('invalid_request');
    sanction('warned');
    expect(await codeOf(api.appeals.submit(WHY))).toBe('invalid_request');
    sanction('suspended', new Date(Date.now() - 1000).toISOString());
    expect(await codeOf(api.appeals.submit(WHY))).toBe('invalid_request');
    sanction('banned');
    expect(await codeOf(api.appeals.submit('   short   '))).toBe('invalid_message');
    expect(await codeOf(api.appeals.submit('x'.repeat(1001)))).toBe('invalid_message');
    expect(await codeOf(api.appeals.submit(WHY))).toBe('ok');
    expect(await codeOf(api.appeals.submit(WHY))).toBe('invalid_request');
    expect(await api.appeals.mine()).toMatchObject({ status: 'pending', decision_note: null });
  });

  it('a moderator sees it, decides once, and reversing lifts the restriction; two a week at most', async () => {
    await as(STUDENT);
    sanction('suspended');
    await api.appeals.submit(WHY);
    expect(await codeOf(api.appeals.adminList('pending'))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const [a] = await api.appeals.adminList('pending');
    expect(a).toMatchObject({ user_name: expect.stringContaining('Aarav'), message: WHY, sanction: 'suspended', sanction_note: 'spam' });
    await api.appeals.adminDecide(a!.id, false, '  stands  ');
    expect(await codeOf(api.appeals.adminDecide(a!.id, true))).toBe('invalid_request');
    expect(await api.appeals.adminList('pending')).toEqual([]);
    await as(STUDENT);
    expect(await api.appeals.mine()).toMatchObject({ status: 'upheld', decision_note: 'stands' });
    await api.appeals.submit(WHY);
    await as(DEMO_ADMIN_EMAIL);
    await api.appeals.adminDecide((await api.appeals.adminList('pending'))[0]!.id, true);
    expect((await api.appeals.adminList('all')).map((x) => x.sanction)).toEqual([null, null]);
    await as(STUDENT);
    sanction('banned');
    expect(await codeOf(api.appeals.submit(WHY))).toBe('rate_limited');
  });

  it('exports what the server exports, and lists at most 50', async () => {
    await as(STUDENT);
    sanction('suspended');
    await api.appeals.submit(WHY);
    await as(DEMO_ADMIN_EMAIL);
    await api.appeals.adminDecide((await api.appeals.adminList('pending'))[0]!.id, false, 'no');
    await as(STUDENT);
    const data = (await api.auth.exportMyData()) as { appeals: Record<string, unknown>[] };
    expect(Object.keys(data.appeals[0]!).sort()).toEqual(['created_at', 'decided_at', 'decision_note', 'message', 'status']);
    expect(data.appeals[0]!.decided_at).toBeTruthy();
    const db = JSON.parse(localStorage.getItem('vl-demo-db-v2')!);
    db.appeals = Array.from({ length: 60 }, (_, i) => ({ ...db.appeals[0], id: `x${i}` }));
    localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
    await as(DEMO_ADMIN_EMAIL);
    expect(await api.appeals.adminList('all')).toHaveLength(50);
  });
});
