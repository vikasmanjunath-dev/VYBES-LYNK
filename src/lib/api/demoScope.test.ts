import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, demoSetCampus, demoSetModerator, resetDemoData } from './demoApi';

const api = createDemoApi();
const [A, B, C, D] = ['aarav.joshi1', 'ananya.kulkarni2', 'vihaan.menon3', 'diya.rao4'].map((n) => `${n}@college.edu`) as [string, string, string, string];
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo moderation follows per-campus scope', () => {
  it('a campus moderator sees and acts on their own campus only; the super admin sees all', async () => {
    const a = await as(A), b = await as(B), c = await as(C), d = await as(D);
    demoSetCampus(c, 'north'); demoSetCampus(d, 'north');
    demoSetModerator(b, 'north');

    // main campus: A is reported, and files feedback, a verification request and content
    await as(A);
    await api.feedback.send('bug', 'Main campus bug note');
    await api.verification.request('id_card', 'check me');
    const circle = await api.circles.create({ name: 'Main Circle', description: 'd', topic: 'tech' });
    const board = await api.boards.create({ kind: 'lost', title: 'Main ride', details: 'seat free', place: 'gate', subject: 'City' } as never);
    await as(B);
    await api.safety.report(a, 'main campus report');
    await api.circles.report(circle, 'main circle report');
    await api.boards.report(board, 'main board report');

    await as(DEMO_ADMIN_EMAIL);
    const [rep] = await api.moderation.reports('open');
    const [ver] = await api.verification.adminRequests('pending');
    const [fb] = await api.feedback.adminList('new');
    const [circ] = await api.moderation.circleReports('open');
    const [brd] = await api.moderation.boardReports('open');
    expect([rep, ver, fb, circ, brd].every(Boolean)).toBe(true);

    await as(B);
    expect(await api.moderation.reports('all')).toEqual([]);
    expect(await api.verification.adminRequests('all')).toEqual([]);
    expect((await api.verification.adminStats(24)).pending).toBe(0);
    expect(await api.feedback.adminList('new')).toEqual([]);
    expect(await api.moderation.circleReports('all')).toEqual([]);
    expect(await api.moderation.boardReports('all')).toEqual([]);
    expect(await code(api.moderation.act(rep!.id, 'ban'))).toBe('not_found');
    expect(await code(api.verification.adminDecide(ver!.id, true))).toBe('not_found');
    expect(await code(api.feedback.adminDone(fb!.id))).toBe('not_found');
    expect(await code(api.moderation.actCircle(circ!.id, 'hide'))).toBe('not_found');
    expect(await code(api.moderation.actBoard(brd!.id, 'hide'))).toBe('not_found');
    expect(await code(api.clubs.setOfficial(circle, true))).toBe('not_found');

    // their own campus still works
    await as(D);
    await api.safety.report(c, 'north report');
    await as(B);
    const own = await api.moderation.reports('open');
    expect(own.map((r) => r.reported_id)).toEqual([c]);
    expect(await code(api.moderation.act(own[0]!.id, 'dismiss'))).toBe('ok');
  });
  it('announcement deletion and event stats follow the author\'s / host\'s campus', async () => {
    const b = await as(B), c = await as(C);
    demoSetCampus(c, 'north');
    demoSetModerator(b, 'north');
    const club = async (owner: string, name: string) => {
      await as(owner);
      const id = await api.circles.create({ name, description: '', topic: 'tech' });
      await as(DEMO_ADMIN_EMAIL); await api.clubs.setOfficial(id, true);
      await as(owner); await api.clubs.announce(id, 'Meet at five today');
      return (await api.clubs.announcements(id))[0]!.id;
    };
    const event = async (host: string) => {
      await as(host);
      return api.events.create({ title: 'Scope meet', description: '', category: 'tech', venue: 'Hall', starts_at: new Date(Date.now() + 86_400_000).toISOString(), ends_at: null, capacity: null });
    };
    const mainNote = await club(A, 'Main club'), northNote = await club(C, 'North club');
    const mainEvent = await event(A), northEvent = await event(C);
    await as(B);
    expect(await code(api.clubs.deleteAnnouncement(mainNote))).toBe('forbidden');
    expect(await code(api.events.stats(mainEvent))).toBe('not_found');
    expect(await code(api.clubs.deleteAnnouncement(northNote))).toBe('ok');
    expect(await code(api.events.stats(northEvent))).toBe('ok');
    await as(DEMO_ADMIN_EMAIL);
    expect(await code(api.events.stats(mainEvent))).toBe('ok');
    expect(await code(api.clubs.deleteAnnouncement(mainNote))).toBe('ok');
  });
});
