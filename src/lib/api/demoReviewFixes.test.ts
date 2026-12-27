import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

// Same rules as migration 20261228 and the photo, group chat and export limits of the server.
const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const C = 'vihaan.menon3@college.edu';
const D = 'diya.rao4@college.edu';
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
const codeOf = (p: Promise<unknown>) => p.then(() => 'ok', (e: { code?: string }) => e.code);
const jpg = () => new Blob(['x'], { type: 'image/jpeg' });
const circle = (name = 'Fix Circle') => api.circles.create({ name, description: 'd', topic: 'tech' });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });
afterEach(() => { vi.useRealTimers(); });
const later = (ms: number) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(Date.now() + ms); };

describe('demo event waitlist', () => {
  const event = () => api.events.create({ title: 'Small room', category: 'tech', starts_at: new Date(Date.now() + 86_400_000).toISOString(), ends_at: null, venue: '', description: '', capacity: 2 });
  it('interested to waitlist joins the end of the queue', async () => {
    await as(A); const id = await event();
    await as(B); await api.events.rsvp(id, 'interested');
    await as(C); await api.events.rsvp(id, 'going');
    await as(D); await api.events.rsvp(id, 'going');
    later(1000);
    await as(DEMO_ADMIN_EMAIL); await api.events.rsvp(id, 'going');
    later(1000);
    await as(B); await api.events.rsvp(id, 'going');
    expect(await api.events.waitlistPosition(id)).toBe(2);
  });
});

describe('demo study rooms', () => {
  it('a host who joins another room hands their own over', async () => {
    await as(A); const r1 = await api.study.create({ name: 'Room one', subject: '', focus_min: 25, break_min: 5 });
    const b = await as(B); await api.study.join(r1);
    await as(D); const r2 = await api.study.create({ name: 'Room two', subject: '', focus_min: 25, break_min: 5 });
    await as(A); await api.study.join(r2);
    await as(B);
    const rooms = await api.study.rooms();
    expect(rooms.find((r) => r.id === r1)).toMatchObject({ host_id: b, member_count: 1 });
    expect(rooms.find((r) => r.id === r2)?.member_count).toBe(2);
  });
});

describe('demo photo rules', () => {
  const newcomer = () => api.auth.signUp({ email: 'fresh.one@college.edu', password: DEMO_PASSWORD, usn: '1DT28CS955', fullName: 'Fresh One', branch: 'CSE', course: 'B.E.', year: 1, age: 19, acceptedTerms: true });
  it('refuses accounts younger than a day', async () => {
    await newcomer();
    const id = await circle();
    expect(await codeOf(api.groupChat.sendImage('circle', id, jpg()))).toBe('too_new');
    later(25 * 3_600_000);
    expect(await codeOf(api.groupChat.sendImage('circle', id, jpg()))).toBe('ok');
  });
  it('10 photos an hour across direct and group chats', async () => {
    const a = await as(A);
    const b = await as(B);
    await api.connections.send(a).catch(() => undefined);
    await as(A);
    const req = (await api.connections.list()).find((c) => c.requester_id === b && c.status === 'pending');
    if (req) await api.connections.respond(req.id, true);
    const id = await circle();
    for (let i = 0; i < 5; i++) await api.chat.sendImage(b, jpg());
    for (let i = 0; i < 5; i++) await api.groupChat.sendImage('circle', id, jpg());
    expect(await codeOf(api.chat.sendImage(b, jpg()))).toBe('rate_limited');
    expect(await codeOf(api.groupChat.sendImage('circle', id, jpg()))).toBe('rate_limited');
    later(3_700_000);
    expect(await codeOf(api.chat.sendImage(b, jpg()))).toBe('ok');
  });
  it('10 board photos a day', async () => {
    await as(A);
    const id = await api.boards.create({ kind: 'lost', title: 'Blue bottle', details: '', place: 'Library', subject: '', when_at: null, days: 7 });
    for (let i = 0; i < 10; i++) await api.boards.setPhoto(id, jpg());
    expect(await codeOf(api.boards.setPhoto(id, jpg()))).toBe('rate_limited');
  });
});

describe('demo group chat membership and limits', () => {
  it('only members list and send, restricted people cannot', async () => {
    await as(A); const id = await circle();
    await as(B);
    for (const p of [api.groupChat.list('circle', id), api.groupChat.send('circle', id, 'hi'), api.groupChat.sendImage('circle', id, jpg()), api.groupChat.markRead('circle', id)]) {
      expect(await codeOf(p)).toBe('forbidden');
    }
  });
  it('20 messages a minute', async () => {
    await as(A); const id = await circle();
    for (let i = 0; i < 20; i++) await api.groupChat.send('circle', id, `m${i}`);
    expect(await codeOf(api.groupChat.send('circle', id, 'one more'))).toBe('rate_limited');
    later(61_000);
    expect(await codeOf(api.groupChat.send('circle', id, 'now fine'))).toBe('ok');
  });
  it('unread lists every group I am in; never opened counts only the last 3 days', async () => {
    await as(A); const id = await circle();
    const ev = await api.events.create({ title: 'Hosted one', category: 'tech', starts_at: new Date(Date.now() + 10 * 86_400_000).toISOString(), ends_at: null, venue: '', description: '', capacity: null });
    const team = await api.teamups.create({ kind: 'project', title: 'Build team', details: '', subject: '', slots: 3, days: 7 });
    await as(B); await api.circles.join(id);
    await api.groupChat.send('circle', id, 'old');
    later(4 * 86_400_000);
    await as(B); await api.groupChat.send('circle', id, 'new');
    await as(A);
    const rows = await api.groupChat.unread();
    expect(rows.find((g) => g.scope_id === id)).toMatchObject({ unread: 1 });
    expect(rows.map((g) => g.scope_id)).toEqual(expect.arrayContaining([id, ev, team]));
    await as(B);
    expect((await api.groupChat.unread()).some((g) => g.scope_id === ev || g.scope_id === team)).toBe(false);
  });
});

describe('demo data export and long lists', () => {
  it('5 exports an hour', async () => {
    await as(A);
    for (let i = 0; i < 5; i++) await api.auth.exportMyData();
    expect(await codeOf(api.auth.exportMyData())).toBe('rate_limited');
  });
});
