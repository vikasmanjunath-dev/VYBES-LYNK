import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';
import { emptyTeamupStore, pruneTeamups } from './demoTeamups';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
const D = 'diya.rao4@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const draft = (title: string, slots = 2) => ({ kind: 'study' as const, title, details: '', subject: '', slots, days: 14 });
function patchDb(fn: (db: Record<string, unknown>) => void) {
  const db = JSON.parse(localStorage.getItem('vl-demo-db-v2') ?? '{}'); fn(db);
  localStorage.setItem('vl-demo-db-v2', JSON.stringify(db));
  window.dispatchEvent(new StorageEvent('storage', { key: 'vl-demo-db-v2' }));
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('team-ups: create and browse', () => {
  it('seeds a few posts, creates a cleaned one, enforces validation and the open-post cap', async () => {
    await as(A);
    expect((await api.teamups.list()).length).toBeGreaterThanOrEqual(3);
    const id = await api.teamups.create({ kind: 'project', title: '  Robo\u200b   build ', details: 'Line one\n\nLine two\u0007', subject: ' IoT ', slots: 3, days: 999 });
    const t = (await api.teamups.get(id))!;
    expect([t.title, t.details, t.subject, t.is_mine, t.status]).toEqual(['Robo build', 'Line one\n\nLine two', 'IoT', true, 'open']);
    expect(new Date(t.expires_at).getTime()).toBeLessThan(Date.now() + 30.01 * 86400_000);
    expect(await codeOf(api.teamups.create(draft('abc')))).toBe('invalid_teamup');
    expect(await codeOf(api.teamups.create(draft('Valid title', 0)))).toBe('invalid_teamup');
    expect(await codeOf(api.teamups.create(draft('Valid title', 10)))).toBe('invalid_teamup');
    expect(await codeOf(api.teamups.create({ ...draft('Valid title'), details: 'd'.repeat(401) }))).toBe('invalid_teamup');
    await api.teamups.create(draft('Second post')); await api.teamups.create(draft('Third post'));
    expect(await codeOf(api.teamups.create(draft('Fourth post')))).toBe('teamup_limit');
  });
  it('filters by kind and query; "mine" shows my posts and answers', async () => {
    await as(A);
    const all = await api.teamups.list();
    expect((await api.teamups.list({ kind: 'project' })).every((t) => t.kind === 'project')).toBe(true);
    expect((await api.teamups.list({ query: 'zzzz-none' }))).toHaveLength(0);
    expect((await api.teamups.list({ query: 'dsa' })).length).toBeGreaterThan(0);
    expect((await api.teamups.list({ mine: true }))).toHaveLength(0);
    await api.teamups.respond(all[0]!.id, 'hi');
    expect((await api.teamups.list({ mine: true })).map((t) => t.id)).toEqual([all[0]!.id]);
  });
});

describe('team-ups: respond, decide, team', () => {
  it('walks the full flow: apply, review, accept, fill, reopen, withdraw', async () => {
    const author = await as(B);
    const id = await api.teamups.create(draft('Calc group', 1));
    const u1 = await as(C); await api.teamups.respond(id, ' I  know\u200b it ');
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('already_applied');
    expect((await api.teamups.get(id))!.my_response).toBe('pending');
    expect(await codeOf(api.teamups.responses(id))).toBe('not_found');
    expect(await codeOf(api.teamups.team(id))).toBe('not_found');
    const u2 = await as(D); await api.teamups.respond(id, 'me too');

    await as(B);
    expect((await api.teamups.get(id))!.pending_count).toBe(2);
    const rs = await api.teamups.responses(id);
    expect(rs.map((r) => r.user_id).sort()).toEqual([u1, u2].sort());
    expect(rs.find((r) => r.user_id === u1)!.note).toBe('I know it');
    await api.teamups.decide(id, u1, true);
    expect((await api.teamups.get(id))!.status).toBe('filled');
    expect(await codeOf(api.teamups.decide(id, u2, true))).toBe('team_full');
    expect(await codeOf(api.teamups.update(id, { details: '', slots: 0 }))).toBe('invalid_teamup');
    await api.teamups.update(id, { details: 'More room', slots: 2 });
    expect((await api.teamups.get(id))!.status).toBe('open');
    await api.teamups.decide(id, u2, false);
    expect((await api.teamups.responses(id)).find((r) => r.user_id === u2)!.status).toBe('declined');
    expect((await api.teamups.team(id)).map((m) => [m.user_id, m.is_author])).toEqual([[author, true], [u1, false]]);

    await as(D);
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('already_applied');   // declined stays declined
    await as(C);
    expect((await api.teamups.team(id))).toHaveLength(2);
    await api.teamups.withdraw(id);
    expect((await api.teamups.get(id))!.accepted_count).toBe(0);
    expect(await codeOf(api.teamups.withdraw(id))).toBe('not_found');
    await api.teamups.respond(id, 'again');
    expect((await api.teamups.get(id))!.my_response).toBe('pending');
  });
  it('cannot answer your own post, a filled one, or one that blocked you', async () => {
    await as(B);
    const id = await api.teamups.create(draft('Own post', 1));
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('unavailable');
    const c = await as(C); await api.teamups.respond(id, '');
    await as(B); await api.teamups.decide(id, c, true);
    await as(D);
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('team_full');
    const b = await as(B);
    await as(D); await api.safety.block(b);
    expect(await api.teamups.get(id)).toBeNull();
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('unavailable');
  });
  it('closing hides a post from others; reopening works until it expires', async () => {
    await as(B);
    const id = await api.teamups.create(draft('Close me'));
    await api.teamups.close(id);
    expect((await api.teamups.get(id))!.status).toBe('closed');
    await as(C); expect(await api.teamups.get(id)).toBeNull();
    await as(B); await api.teamups.close(id, false);
    expect((await api.teamups.get(id))!.status).toBe('open');
    patchDb((db) => { for (const t of db.teamups as { id: string; expires_at: string }[]) if (t.id === id) t.expires_at = new Date(Date.now() - 3600_000).toISOString(); });
    expect((await api.teamups.get(id))!.status).toBe('expired');
    expect(await codeOf(api.teamups.close(id, false))).toBe('expired');
    await as(C); expect(await api.teamups.get(id)).toBeNull();
    expect(await codeOf(api.teamups.respond(id, ''))).toBe('unavailable');
  });
});

describe('team-ups: reports and moderation', () => {
  it('report, hide, restore, dismiss', async () => {
    await as(B);
    const id = await api.teamups.create(draft('Spammy post'));
    expect(await codeOf(api.teamups.report(id, 'spam spam'))).toBe('unavailable');   // own post
    await as(C);
    expect(await codeOf(api.teamups.report(id, 'x'))).toBe('invalid_report');
    await api.teamups.report(id, '  Selling   notes ');
    expect(await codeOf(api.teamups.report(id, 'again again'))).toBe('already_reported');
    expect(await codeOf(api.moderation.teamupReports('open'))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const [r] = await api.moderation.teamupReports('open');
    expect([r!.reason, r!.teamup_title]).toEqual(['Selling notes', 'Spammy post']);
    await api.moderation.actTeamup(r!.id, 'hide', 'Confirmed');
    expect((await api.moderation.teamupReports('actioned'))).toHaveLength(1);
    await as(B); expect(await api.teamups.get(id)).toBeNull();
    await as(DEMO_ADMIN_EMAIL);
    await api.moderation.actTeamup(r!.id, 'restore');
    await as(C); expect(await api.teamups.get(id)).not.toBeNull();
    await api.teamups.report(id, 'second report');
    await as(DEMO_ADMIN_EMAIL);
    const [r2] = await api.moderation.teamupReports('open');
    await api.moderation.actTeamup(r2!.id, 'dismiss');
    expect(await api.moderation.teamupReports('open')).toHaveLength(0);
    expect(await codeOf(api.moderation.actTeamup('nope', 'hide'))).toBe('not_found');
  });
});

describe('team-ups: retention', () => {
  it('prunes posts that ended 30+ days ago and old resolved reports', () => {
    const s = emptyTeamupStore();
    const now = Date.now();
    const post = (id: string, o: Partial<(typeof s.teamups)[number]>) => ({ id, author_id: 'a', kind: 'study' as const, title: id, details: '', subject: '', slots: 1, status: 'open' as const, expires_at: new Date(now + 86400_000).toISOString(), created_at: '', updated_at: new Date(now).toISOString(), ...o });
    s.teamups.push(post('fresh', {}), post('old', { expires_at: new Date(now - 31 * 86400_000).toISOString() }), post('closed-old', { status: 'closed', updated_at: new Date(now - 31 * 86400_000).toISOString() }));
    s.teamupResponses.push({ teamup_id: 'old', user_id: 'x', note: '', status: 'pending', created_at: '' }, { teamup_id: 'fresh', user_id: 'x', note: '', status: 'pending', created_at: '' });
    s.teamupReports.push(
      { id: 'r1', teamup_id: 'fresh', reporter_id: 'x', reason: 'abc', status: 'dismissed', action: 'dismiss', admin_note: null, created_at: '', resolved_at: new Date(now - 400 * 86400_000).toISOString() },
      { id: 'r2', teamup_id: 'fresh', reporter_id: 'y', reason: 'abc', status: 'dismissed', action: 'dismiss', admin_note: null, created_at: '', resolved_at: new Date(now).toISOString() },
    );
    pruneTeamups(s, now);
    expect(s.teamups.map((t) => t.id)).toEqual(['fresh']);
    expect(s.teamupResponses.map((r) => r.teamup_id)).toEqual(['fresh']);
    expect(s.teamupReports.map((r) => r.id)).toEqual(['r2']);
  });
});
