import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

// a circle A owns and B has joined, leaving B signed out
async function circleOfAandB() {
  await as(A);
  const id = await api.circles.create({ name: 'Chat Circle', description: 'd', topic: 'tech' });
  await as(B);
  await api.circles.join(id);
  return id;
}

describe('demo group chat, mute and push', () => {
  it('sends, lists oldest first, and rejects empty messages', async () => {
    const c1 = await circleOfAandB();
    await as(A);
    await api.groupChat.send('circle', c1, 'first');
    await api.groupChat.send('circle', c1, 'second');
    await expect(api.groupChat.send('circle', c1, '   ')).rejects.toMatchObject({ code: 'invalid_message' });
    const rows = await api.groupChat.list('circle', c1);
    expect(rows.map((r) => r.body)).toEqual(['first', 'second']);
    expect(rows.every((r) => r.mine)).toBe(true);
    await expect(api.groupChat.list('event', c1)).rejects.toMatchObject({ code: 'forbidden' });
  });
  it('mute hides someone for the muter only; unmute brings them back', async () => {
    const t1 = await circleOfAandB();
    const a = await as(A);
    await api.groupChat.send('circle', t1, 'hello from A');
    await as(B);
    expect((await api.groupChat.list('circle', t1)).length).toBe(1);
    await api.safety.mute(a);
    expect((await api.groupChat.list('circle', t1)).length).toBe(0);
    expect((await api.safety.listMuted()).map((m) => m.id)).toEqual([a]);
    await api.safety.unmute(a);
    expect((await api.groupChat.list('circle', t1)).length).toBe(1);
  });
  it('deleted messages are blanked, reports need someone else\'s message', async () => {
    const c2 = await circleOfAandB();
    await as(A);
    await api.groupChat.send('circle', c2, 'oops');
    const [m] = await api.groupChat.list('circle', c2);
    await expect(api.groupChat.report(m!.id, 'x')).rejects.toMatchObject({ code: 'self_request' });
    await api.groupChat.remove(m!.id);
    const [d] = await api.groupChat.list('circle', c2);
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

describe('demo group chat permissions match group_delete and group_report', () => {
  const C = 'vihaan.menon3@college.edu';
  async function withMessage() {
    const c1 = await circleOfAandB();
    await as(B);
    await api.groupChat.send('circle', c1, 'from B');
    await as(A);
    await api.groupChat.send('circle', c1, 'from A');
    const [fromB, fromA] = await api.groupChat.list('circle', c1);
    return { c1, fromB: fromB!.id, fromA: fromA!.id };
  }
  it('only the sender or a group manager may delete, and the button says so', async () => {
    const { c1, fromA } = await withMessage();
    await as(B);
    expect((await api.groupChat.list('circle', c1)).map((r) => r.can_delete)).toEqual([true, false]);
    await expect(api.groupChat.remove(fromA)).rejects.toMatchObject({ code: 'forbidden' });
    await as(C);
    await expect(api.groupChat.remove(fromA)).rejects.toMatchObject({ code: 'forbidden' });
    await as(A);   // the owner may delete anyone's
    expect((await api.groupChat.list('circle', c1)).map((r) => r.can_delete)).toEqual([true, true]);
  });
  it('an outsider or a deleted message cannot be reported', async () => {
    const { fromB } = await withMessage();
    await as(C);
    await expect(api.groupChat.report(fromB, 'rude words')).rejects.toMatchObject({ code: 'unavailable' });
    await as(A);
    await api.groupChat.remove(fromB);
    await expect(api.groupChat.report(fromB, 'rude words')).rejects.toMatchObject({ code: 'unavailable' });
  });
});
