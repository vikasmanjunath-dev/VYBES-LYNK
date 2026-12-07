import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';
import { emptyEventStore, pruneEvents } from './demoEvents';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

async function official() {
  await as(C);
  const cid = await api.circles.create({ name: 'Announce club', description: '', topic: 'tech' });
  await as(DEMO_ADMIN_EMAIL); await api.clubs.setOfficial(cid, true);
  return cid;
}

describe('club announcements', () => {
  it('only owners/mods of official clubs post; members read; outsiders cannot', async () => {
    await as(C);
    const plain = await api.circles.create({ name: 'Plain club', description: '', topic: 'tech' });
    expect(await codeOf(api.clubs.announce(plain, 'Hello everyone'))).toBe('not_official');
    const cid = await official();
    await as(B); await api.circles.join(cid);
    expect(await codeOf(api.clubs.announce(cid, 'Hello everyone'))).toBe('forbidden');
    await as(A);
    expect(await codeOf(api.clubs.announcements(cid))).toBe('unavailable');
    await as(C);
    const id = await api.clubs.announce(cid, '  Build night moved to Friday ');
    await as(B);
    const list = await api.clubs.announcements(cid);
    expect(list.map((a) => [a.id, a.body, a.can_delete])).toEqual([[id, 'Build night moved to Friday', false]]);
    expect(await codeOf(api.clubs.deleteAnnouncement(id))).toBe('forbidden');
  });
  it('validates length and contact details, throttles to 3 a day, keeps one pin', async () => {
    const cid = await official();
    await as(C);
    expect(await codeOf(api.clubs.announce(cid, 'hi'))).toBe('invalid_request');
    expect(await codeOf(api.clubs.announce(cid, 'x'.repeat(281)))).toBe('invalid_request');
    expect(await codeOf(api.clubs.announce(cid, 'Join https://example.com now'))).toBe('contact_info');
    expect(await codeOf(api.clubs.announce(cid, 'Call 98450 12345 today'))).toBe('contact_info');
    const first = await api.clubs.announce(cid, 'First notice', true);
    const second = await api.clubs.announce(cid, 'Second notice', true);
    const list = await api.clubs.announcements(cid);
    expect(list.map((a) => [a.id, a.pinned])).toEqual([[second, true], [first, false]]);
    await api.clubs.announce(cid, 'Third notice');
    expect(await codeOf(api.clubs.announce(cid, 'Fourth notice'))).toBe('rate_limited');
  });
  it('blocked authors are hidden, authors and mods delete, expiry prunes', async () => {
    const cid = await official();
    await as(C);
    const id = await api.clubs.announce(cid, 'Hello club');
    const cId = (await api.auth.getUserId())!;
    await as(B); await api.circles.join(cid);
    await api.safety.block(cId);
    expect(await api.clubs.announcements(cid)).toEqual([]);
    await api.safety.unblock(cId);
    expect(await api.clubs.announcements(cid)).toHaveLength(1);
    await as(C);
    expect((await api.clubs.announcements(cid))[0]!.can_delete).toBe(true);
    await api.clubs.deleteAnnouncement(id);
    expect(await api.clubs.announcements(cid)).toEqual([]);
    const store = emptyEventStore();
    store.clubAnnouncements.push({ id: 'x', circle_id: cid, author_id: 'u', body: 'old', pinned: false, created_at: '2026-01-01T00:00:00Z', expires_at: '2026-01-15T00:00:00Z' });
    pruneEvents(store, Date.parse('2026-01-16T00:00:00Z'));
    expect(store.clubAnnouncements).toEqual([]);
  });
});

describe('notice feed', () => {
  it('lists pinned-first notices from official clubs I am in only', async () => {
    const cid = await official();
    await as(C);
    await api.clubs.announce(cid, 'Plain notice here');
    await api.clubs.announce(cid, 'Pinned notice here', true);
    await as(B);
    expect(await api.clubs.noticeFeed()).toEqual([]);
    await api.circles.join(cid);
    const feed = await api.clubs.noticeFeed();
    expect(feed.map((n) => [n.body, n.circle_name])).toEqual([['Pinned notice here', 'Announce club'], ['Plain notice here', 'Announce club']]);
    await as(DEMO_ADMIN_EMAIL); await api.clubs.setOfficial(cid, false);
    await as(B);
    expect(await api.clubs.noticeFeed()).toEqual([]);
  });
});
