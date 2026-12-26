import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo group chat, mute and push', () => {
  it('sends, lists oldest first, and rejects empty messages', async () => {
    await as(A);
    await api.groupChat.send('circle', 'c1', 'first');
    await api.groupChat.send('circle', 'c1', 'second');
    await expect(api.groupChat.send('circle', 'c1', '   ')).rejects.toMatchObject({ code: 'invalid_message' });
    const rows = await api.groupChat.list('circle', 'c1');
    expect(rows.map((r) => r.body)).toEqual(['first', 'second']);
    expect(rows.every((r) => r.mine)).toBe(true);
    expect(await api.groupChat.list('event', 'c1')).toEqual([]);
  });
  it('mute hides someone for the muter only; unmute brings them back', async () => {
    const a = await as(A);
    await api.groupChat.send('teamup', 't1', 'hello from A');
    await as(B);
    expect((await api.groupChat.list('teamup', 't1')).length).toBe(1);
    await api.safety.mute(a);
    expect((await api.groupChat.list('teamup', 't1')).length).toBe(0);
    expect((await api.safety.listMuted()).map((m) => m.id)).toEqual([a]);
    await api.safety.unmute(a);
    expect((await api.groupChat.list('teamup', 't1')).length).toBe(1);
  });
  it('deleted messages are blanked, reports need someone else\'s message', async () => {
    await as(A);
    await api.groupChat.send('circle', 'c2', 'oops');
    const [m] = await api.groupChat.list('circle', 'c2');
    await expect(api.groupChat.report(m!.id, 'x')).rejects.toMatchObject({ code: 'self_request' });
    await api.groupChat.remove(m!.id);
    const [d] = await api.groupChat.list('circle', 'c2');
    expect(d).toMatchObject({ deleted: true, body: '' });
  });
  it('self-mute is refused; appeals need a restriction; push register is a no-op', async () => {
    const a = await as(A);
    await expect(api.safety.mute(a)).rejects.toMatchObject({ code: 'self_request' });
    expect(await api.appeals.mine()).toBeNull();
    await expect(api.appeals.submit('please look again at this')).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(api.push.register('x'.repeat(40), 'android')).resolves.toBeUndefined();
  });
});

describe('demo group notification switch', () => {
  it('is saved per person and shown by unread', async () => {
    await as(A);
    const id = await api.circles.create({ name: 'Quiet Circle', description: 'd', topic: 'tech' });
    const mine = async () => (await api.groupChat.unread()).find((g) => g.scope_id === id);
    expect((await mine())?.notify).toBe(true);
    await api.groupChat.setNotify('circle', id, false);
    expect((await mine())?.notify).toBe(false);
    await as(B);
    await api.circles.join(id);
    expect((await mine())?.notify).toBe(true);
    await as(A);
    expect((await mine())?.notify).toBe(false);
    await api.groupChat.setNotify('circle', id, true);
    expect((await mine())?.notify).toBe(true);
  });
});
