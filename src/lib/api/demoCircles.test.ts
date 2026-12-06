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
const draft = (name: string, topic: 'tech' | 'arts' = 'tech') => ({ name, description: '', topic });

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('circles: create and browse', () => {
  it('starts with seeded circles and creates a cleaned, unique one', async () => {
    await as(A);
    expect((await api.circles.list()).length).toBeGreaterThanOrEqual(4);
    const id = await api.circles.create({ name: '  Chess\u202e\u200b\t Club ', description: 'Line one\n\nLine two\u0007', topic: 'other' });
    const c = (await api.circles.get(id))!;
    expect(c.name).toBe('Chess Club');
    expect(c.description).toBe('Line one\n\nLine two');
    expect([c.my_role, c.member_count]).toEqual(['owner', 1]);
    expect(await codeOf(api.circles.create(draft('chess club')))).toBe('name_taken');
    expect(await codeOf(api.circles.create(draft('x')))).toBe('invalid_circle');
    expect(await codeOf(api.circles.create({ ...draft('Fine name'), description: 'd'.repeat(281) }))).toBe('invalid_circle');
  });
  it('caps owned circles at 3 and creation at 3 per day', async () => {
    await as(E);
    for (const n of ['One Circle', 'Two Circle', 'Three Circle']) await api.circles.create(draft(n));
    expect(await codeOf(api.circles.create(draft('Four Circle')))).toBe('rate_limited');
  });
  it('searches by name, treats the query literally, filters by topic and mine', async () => {
    await as(A);
    expect((await api.circles.list({ query: 'robot' })).map((c) => c.name)).toContain('Robotics and Embedded');
    expect(await api.circles.list({ query: '%' })).toHaveLength(0);
    expect((await api.circles.list({ topic: 'sports' })).every((c) => c.topic === 'sports')).toBe(true);
    expect((await api.circles.list({ mine: true })).every((c) => c.is_member)).toBe(true);
  });
});

describe('circles: membership, roles, bans', () => {
  it('joins idempotently, lists members for members only, and succeeds the owner', async () => {
    await as(A);
    const id = await api.circles.create(draft('Study Group', 'tech'));
    const owner = (await api.auth.getUserId())!;
    const member = await as(B);
    await api.circles.join(id); await api.circles.join(id);
    expect((await api.circles.get(id))!.member_count).toBe(2);
    expect((await api.circles.members(id))[0]!.user_id).toBe(owner);
    await as(C);
    expect(await codeOf(api.circles.members(id))).toBe('forbidden');
    await as(A);
    await api.circles.leave(id);                                  // owner leaves: B inherits
    await as(B);
    expect((await api.circles.get(id))!.my_role).toBe('owner');
    expect((await api.circles.members(id)).map((m) => m.user_id)).toEqual([member]);
    await api.circles.leave(id);
    expect(await api.circles.get(id)).toBeNull();                 // empty circle is gone
  });
  it('enforces roles: members cannot manage, moderators cannot remove moderators or the owner, bans stick', async () => {
    await as(A);
    const id = await api.circles.create(draft('Mod Test'));
    const a = (await api.auth.getUserId())!;
    const b = await as(B); await api.circles.join(id);
    const c = await as(C); await api.circles.join(id);
    await as(D); await api.circles.join(id);
    const patch = { description: 'x', topic: 'tech' as const, meet_at: null, meet_note: null };
    await as(B);
    expect(await codeOf(api.circles.update(id, patch))).toBe('forbidden');
    expect(await codeOf(api.circles.setRole(id, c, 'mod'))).toBe('forbidden');
    await as(A);
    await api.circles.setRole(id, b, 'mod'); await api.circles.setRole(id, c, 'mod');
    await as(B);
    await api.circles.update(id, { ...patch, topic: 'arts', description: 'by mod' });
    expect(await api.circles.get(id)).toMatchObject({ topic: 'tech', description: 'by mod' });   // moderator cannot change the topic
    expect(await codeOf(api.circles.removeMember(id, a))).toBe('forbidden');
    expect(await codeOf(api.circles.removeMember(id, c))).toBe('forbidden');
    expect(await codeOf(api.circles.removeMember(id, b))).toBe('self_request');
    const d = (await api.circles.members(id)).find((m) => m.role === 'member')!.user_id;
    await api.circles.removeMember(id, d);
    await as(D);
    expect(await codeOf(api.circles.join(id))).toBe('circle_banned');
  });
  it('validates the meet-up window', async () => {
    await as(A);
    const id = await api.circles.create(draft('Meetups'));
    const base = { description: '', topic: 'tech' as const, meet_note: null };
    expect(await codeOf(api.circles.update(id, { ...base, meet_at: new Date(Date.now() + 91 * 86400_000).toISOString() }))).toBe('invalid_circle');
    expect(await codeOf(api.circles.update(id, { ...base, meet_at: new Date(Date.now() - 2 * 3600_000).toISOString() }))).toBe('invalid_circle');
    expect(await codeOf(api.circles.update(id, { ...base, meet_at: new Date(Date.now() + 86400_000).toISOString(), meet_note: 'Lab 3' }))).toBe('ok');
    expect((await api.circles.get(id))!.meet_note).toBe('Lab 3');
  });
});

describe('circles: blocks, reports, moderation, account deletion', () => {
  it('hides circles from someone the owner blocked, and drops them from the owner member list', async () => {
    const owner = await as(A);
    const id = await api.circles.create(draft('Blocky'));
    const blocked = await as(B); await api.circles.join(id);
    await as(A); await api.safety.block(blocked);
    expect((await api.circles.members(id)).some((m) => m.user_id === blocked)).toBe(false);
    await as(C);
    await api.safety.block(owner);                                // C blocks the owner: cannot see or join the circle
    expect(await api.circles.get(id)).toBeNull();
    expect(await codeOf(api.circles.join(id))).toBe('unavailable');
  });
  it('reports once per circle, admin can hide, restore and dismiss', async () => {
    await as(A);
    const id = await api.circles.create(draft('Spammy'));
    await as(B);
    expect(await codeOf(api.circles.report(id, 'x'))).toBe('invalid_report');
    await api.circles.report(id, 'Spam links in the description');
    expect(await codeOf(api.circles.report(id, 'Again please'))).toBe('already_reported');
    expect(await codeOf(api.moderation.circleReports('open'))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const [r] = await api.moderation.circleReports('open');
    expect(r!.circle_name).toBe('Spammy');
    await api.moderation.actCircle(r!.id, 'hide', 'Confirmed');
    await as(B);
    expect(await api.circles.get(id)).toBeNull();
    expect(await codeOf(api.circles.join(id))).toBe('unavailable');
    await as(DEMO_ADMIN_EMAIL);
    await api.moderation.actCircle(r!.id, 'restore');
    await as(B);
    expect(await api.circles.get(id)).not.toBeNull();
    await api.circles.report(id, 'Second report after restore');
    await as(DEMO_ADMIN_EMAIL);
    const [r2] = await api.moderation.circleReports('open');
    await api.moderation.actCircle(r2!.id, 'dismiss');
    expect((await api.moderation.circleReports('open'))).toHaveLength(0);
  });
  it('account deletion hands circles over and removes the account from the rest', async () => {
    await as(A);
    const id = await api.circles.create(draft('Handover'));
    const b = await as(B); await api.circles.join(id);
    await as(A);
    await api.auth.deleteAccount();
    await as(B);
    expect((await api.circles.get(id))!.my_role).toBe('owner');
    expect((await api.circles.members(id)).map((m) => m.user_id)).toEqual([b]);
  });
});
