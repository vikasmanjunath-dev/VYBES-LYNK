import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const U = ['aarav.joshi1@college.edu', 'ananya.kulkarni2@college.edu', 'vihaan.menon3@college.edu', 'diya.rao4@college.edu'];
const as = async (email: string) => { await api.auth.signIn(email, DEMO_PASSWORD); };
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: campus feed', () => {
  it('seeds a feed, and confessions never carry an author', async () => {
    await as(U[0]!);
    expect((await api.feed.list('story')).length).toBeGreaterThan(0);
    const c = await api.feed.list('confession');
    expect(c.length).toBeGreaterThan(0);
    for (const x of c) expect([x.author_id, x.author_name, x.author_avatar, x.author_branch]).toEqual([null, null, null, null]);
    expect((await api.feed.list('story'))[0]!.author_name).toBeTruthy();
  });

  it('post rules: contact info, bad input, new accounts, daily limits', async () => {
    await as(U[0]!);
    expect(await codeOf(api.feed.post({ kind: 'story', body: 'dm me @someone', mood: 'ocean' }))).toBe('contact_info');
    expect(await codeOf(api.feed.post({ kind: 'story', body: 'see www.example.com', mood: 'ocean' }))).toBe('contact_info');
    expect(await codeOf(api.feed.post({ kind: 'story', body: 'call 98765 43210', mood: 'ocean' }))).toBe('contact_info');
    expect(await codeOf(api.feed.post({ kind: 'story', body: 'no colour' }))).toBe('invalid_request');
    expect(await codeOf(api.feed.post({ kind: 'confession', body: 'short' }))).toBe('invalid_request');
    expect(await codeOf(api.feed.post({ kind: 'poll', body: 'Pick one', options: ['A'] }))).toBe('invalid_request');
    expect(await codeOf(api.feed.post({ kind: 'poll', body: 'Pick one', options: ['A', 'a'] }))).toBe('invalid_request');
    expect(await codeOf(api.feed.post({ kind: 'poll', body: 'Pick one', options: ['A', 'B'], days: 2 as 1 }))).toBe('invalid_request');
    await api.feed.post({ kind: 'confession', body: 'I never return library books on time.' });
    await api.feed.post({ kind: 'confession', body: 'I talk to the canteen cat every day.' });
    expect(await codeOf(api.feed.post({ kind: 'confession', body: 'A third one the same day, long enough.' }))).toBe('rate_limited');
    await api.auth.signUp({ fullName: 'Fresh Face', email: 'fresh.face@college.edu', usn: '1DT26CS955', branch: 'CSE', course: 'B.E.', year: 1, age: 19, password: 'Passw0rd!', acceptedTerms: true });
    await api.auth.signIn('fresh.face@college.edu', 'Passw0rd!');
    expect(await codeOf(api.feed.post({ kind: 'story', body: 'hello', mood: 'ocean' }))).toBe('too_new');
  });

  it('confession: hidden until a moderator approves; moderators see text only', async () => {
    await as(U[0]!);
    await api.feed.post({ kind: 'confession', body: 'I changed my branch and have not told anyone.' });
    expect((await api.feed.list('confession')).find((x) => x.status === 'pending')?.is_mine).toBe(true);
    await as(U[1]!);
    expect((await api.feed.list('confession')).some((x) => x.body.startsWith('I changed my branch'))).toBe(false);
    expect(await codeOf(api.feed.adminPending())).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const [p] = await api.feed.adminPending();
    expect(Object.keys(p!).sort()).toEqual(['body', 'created_at', 'id']);
    await api.feed.adminDecide(p!.id, true);
    expect(await codeOf(api.feed.adminDecide(p!.id, true))).toBe('invalid_transition');
    await as(U[1]!);
    expect((await api.feed.list('confession')).some((x) => x.body.startsWith('I changed my branch'))).toBe(true);
  });

  it('polls: one vote, results only after voting, not on your own... except the author sees results', async () => {
    await as(U[0]!);
    const id = await api.feed.post({ kind: 'poll', body: 'Best canteen item?', options: ['Dosa', 'Vada', 'Puri'], days: 3 });
    expect((await api.feed.list('poll')).find((x) => x.id === id)!.counts).toEqual([0, 0, 0]);
    expect(await codeOf(api.feed.vote(id, 0))).toBe('unavailable');
    await as(U[1]!);
    expect((await api.feed.list('poll')).find((x) => x.id === id)!.counts).toBeNull();
    await api.feed.vote(id, 1);
    expect(await codeOf(api.feed.vote(id, 0))).toBe('already_voted');
    expect(await codeOf(api.feed.vote(id, 7))).toBe('invalid_request');
    const mine = (await api.feed.list('poll')).find((x) => x.id === id)!;
    expect(mine.counts).toEqual([0, 1, 0]);
    expect(mine.my_vote).toBe(1);
    await as(U[2]!); await api.feed.vote(id, 1);
    expect((await api.feed.list('poll')).find((x) => x.id === id)!.counts).toEqual([0, 2, 0]);
  });

  it('hearts toggle, not on polls or your own posts', async () => {
    await as(U[0]!);
    const own = await api.feed.post({ kind: 'story', body: 'Fresh chai at the north canteen', mood: 'ember' });
    expect(await codeOf(api.feed.heart(own, true))).toBe('unavailable');
    await as(U[1]!);
    await api.feed.heart(own, true); await api.feed.heart(own, true);
    expect((await api.feed.list('story')).find((x) => x.id === own)!).toMatchObject({ hearts: 1, hearted: true });
    await api.feed.heart(own, false);
    expect((await api.feed.list('story')).find((x) => x.id === own)!.hearts).toBe(0);
    const poll = (await api.feed.list('poll'))[0]!;
    expect(await codeOf(api.feed.heart(poll.id, true))).toBe('unavailable');
  });

  it('three reports hide a post; moderator can dismiss to restore; reveal needs a report, a reason, and is for confessions only', async () => {
    await as(U[0]!);
    await api.feed.post({ kind: 'confession', body: 'A confession that will get reported soon.' });
    await as(DEMO_ADMIN_EMAIL);
    await api.feed.adminDecide((await api.feed.adminPending())[0]!.id, true);
    const id = (await api.feed.list('confession')).find((x) => x.body.startsWith('A confession that will'))!.id;
    expect(await codeOf(api.feed.adminReveal(id, 'investigating harassment complaint'))).toBe('not_found');   // not reported yet
    for (const u of [U[1]!, U[2]!]) { await as(u); await api.feed.report(id, 'Names a real person'); }
    expect(await codeOf(api.feed.report(id, 'again'))).toBe('already_reported');
    await as(U[3]!);
    expect((await api.feed.list('confession')).some((x) => x.id === id)).toBe(true);
    await api.feed.report(id, 'Targets a group');
    expect((await api.feed.list('confession')).some((x) => x.id === id)).toBe(false);   // hidden at three
    await as(U[1]!);
    expect(await codeOf(api.feed.adminReports('open'))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const reps = await api.feed.adminReports('open');
    expect(reps).toHaveLength(3);
    expect(reps[0]).toMatchObject({ author_id: null, author_name: null, distinct_reporters: 3 });
    expect(await codeOf(api.feed.adminReveal(id, 'short'))).toBe('invalid_request');
    expect((await api.feed.adminReveal(id, 'investigating a harassment complaint')).author_name).toBe('Aarav Joshi');
    for (const r of reps) await api.feed.adminAct(r.id, 'dismiss');
    await as(U[1]!);
    expect((await api.feed.list('confession')).some((x) => x.id === id)).toBe(true);   // restored once nothing is open
  });

  it('blocked authors disappear from stories; own posts can be deleted', async () => {
    await as(U[0]!);
    const id = await api.feed.post({ kind: 'story', body: 'Rain! Bring an umbrella.', mood: 'ocean' });
    const aaravId = (await api.auth.getUserId())!;
    await as(U[1]!);
    expect((await api.feed.list('story')).some((x) => x.id === id)).toBe(true);
    await api.safety.block(aaravId);
    expect((await api.feed.list('story')).some((x) => x.id === id)).toBe(false);
    await api.safety.unblock(aaravId);
    await as(U[0]!);
    await api.feed.remove(id);
    expect((await api.feed.list('story')).some((x) => x.id === id)).toBe(false);
  });
});
