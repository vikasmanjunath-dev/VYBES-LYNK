import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const U = ['aarav.joshi1@college.edu', 'ananya.kulkarni2@college.edu', 'vihaan.menon3@college.edu', 'diya.rao4@college.edu'];
const as = async (email: string) => { await api.auth.signIn(email, DEMO_PASSWORD); };
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: study rooms', () => {
  it('create rules, one room per person, join and leave pass the host seat on', async () => {
    await as(U[0]!);
    expect(await codeOf(api.study.create({ name: 'ab', subject: '', focus_min: 25, break_min: 5 }))).toBe('invalid_request');
    expect(await codeOf(api.study.create({ name: 'Call 9876543210', subject: '', focus_min: 25, break_min: 5 }))).toBe('contact_info');
    const id = await api.study.create({ name: 'Night owls', subject: 'DSA', focus_min: 25, break_min: 5 });
    expect(await codeOf(api.study.create({ name: 'Second', subject: '', focus_min: 25, break_min: 5 }))).toBe('room_limit');
    await as(U[1]!);
    await api.study.join(id);
    expect((await api.study.members(id)).map((m) => m.full_name).length).toBe(2);
    await as(U[0]!);
    await api.study.leave(id);
    await as(U[1]!);
    expect((await api.study.rooms()).find((r) => r.id === id)!.is_host).toBe(true);
    await api.study.leave(id);
    expect((await api.study.rooms()).find((r) => r.id === id)).toBeUndefined();
  });
  it('non-members cannot list members; blocks hide rooms; only the host closes', async () => {
    await as(U[0]!);
    const id = await api.study.create({ name: 'Quiet', subject: '', focus_min: 50, break_min: 10 });
    await as(U[1]!);
    expect(await codeOf(api.study.members(id))).toBe('unavailable');
    await api.study.close(id);
    expect((await api.study.rooms()).some((r) => r.id === id)).toBe(true);
    const host = (await api.study.rooms()).find((r) => r.id === id)!.host_id;
    await api.safety.block(host);
    expect((await api.study.rooms()).some((r) => r.id === id)).toBe(false);
    expect(await codeOf(api.study.join(id))).toBe('unavailable');
    await as(U[0]!);
    await api.study.close(id);
    expect((await api.study.rooms()).some((r) => r.id === id)).toBe(false);
  });
});

describe('demo backend: timetable', () => {
  it('only connected people who share get the free windows, never the classes', async () => {
    await as(U[0]!);
    const me = (await api.profiles.getMine())!.id;
    await api.timetable.save([{ day: 0, start: 540, end: 660 }]);
    await as(U[1]!);
    const other = (await api.profiles.getMine())!.id;
    await api.timetable.save([{ day: 0, start: 600, end: 720 }]);
    expect(await codeOf(api.timetable.overlap(me))).toBe('unavailable');   // not connected
    await api.connections.send(me);
    await as(U[0]!);
    const c = (await api.connections.list()).find((x) => x.requester_id === other)!;
    await api.connections.respond(c.id, true);
    expect(await codeOf(api.timetable.overlap(other))).toBe('unavailable');   // they have not shared
    await as(U[1]!);
    await api.timetable.setShare(true);
    await as(U[0]!);
    const w = await api.timetable.overlap(other);
    expect(w.filter((x) => x.day === 0)).toEqual([{ day: 0, start: 480, end: 540 }, { day: 0, start: 720, end: 1140 }]);
    expect(JSON.stringify(w)).not.toContain('"slots"');
  });
  it('rejects bad slots', async () => {
    await as(U[0]!);
    expect(await codeOf(api.timetable.save([{ day: 0, start: 541, end: 600 }]))).toBe('invalid_request');
    expect(await codeOf(api.timetable.save(Array.from({ length: 41 }, () => ({ day: 0, start: 540, end: 600 }))))).toBe('invalid_request');
  });
});

describe('demo backend: mentor matches', () => {
  it('matches an ask with an offer on the same subject (case-insensitive)', async () => {
    let senior = '';
    for (const e of [...U, 'admin@college.edu']) { await as(e); if ((await api.profiles.getMine())!.year >= 3) { senior = e; break; } }
    expect(senior).not.toBe('');
    await as(senior);
    await api.boards.create({ kind: 'mentor_offer', title: 'Can help with DSA', details: '', place: '', subject: 'DSA', when_at: null, days: 7 });
    await as(U.find((e) => e !== senior)!);
    expect(await api.boards.mentorMatches()).toEqual([]);
    await api.boards.create({ kind: 'mentor_ask', title: 'Need DSA help', details: '', place: '', subject: 'dsa', when_at: null, days: 7 });
    const m = await api.boards.mentorMatches();
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ my_kind: 'mentor_ask', subject: 'DSA' });
  });
});
