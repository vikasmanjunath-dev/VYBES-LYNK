import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
const B = 'ananya.kulkarni2@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); return (await api.auth.getUserId())!; }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('deleting an account', () => {
  it('leaves none of the person\'s rows behind, as the database cascade does', async () => {
    const b = await as(B);
    const a = await as(A);
    const c = await api.connections.send(b);
    await as(B); await api.connections.respond(c.id, true);
    await api.safety.mute(a);
    await as(A);
    await api.feedback.send('idea', 'my idea words');
    await api.chat.send(b, 'private words');
    await api.safety.mute(b);
    await api.auth.deleteAccount();
    const stored = localStorage.getItem('vl-demo-db-v2')!;
    expect(stored).not.toContain('private words');
    expect(stored).not.toContain('my idea words');
    const db = JSON.parse(stored) as Record<string, unknown>;
    expect(Object.keys(db).filter((k) => JSON.stringify(db[k]).includes(a))).toEqual([]);
    expect(localStorage.getItem('vl-demo-group') ?? '').not.toContain(a);
  });

  it('keeps one person\'s mutes to that person', async () => {
    const b = await as(B);
    await as(A); await api.safety.mute(b);
    expect((await api.safety.listMuted()).map((u) => u.id)).toEqual([b]);
    await as('diya.rao4@college.edu');
    expect(await api.safety.listMuted()).toEqual([]);
  });
});
