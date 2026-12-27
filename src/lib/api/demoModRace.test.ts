import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('two moderators, one report', () => {
  it('a decided report cannot be decided again from a stale list, only restored', async () => {
    const b = await as('ananya.kulkarni2@college.edu');
    await as('aarav.joshi1@college.edu');
    await api.safety.report(b, 'keeps insulting people');
    await as(DEMO_ADMIN_EMAIL);
    const id = (await api.moderation.reports('open'))[0]!.id;
    await api.moderation.act(id, 'ban', {});
    await expect(api.moderation.act(id, 'dismiss', {})).rejects.toMatchObject({ code: 'invalid_transition' });
    expect((await api.moderation.reports('actioned')).map((r) => r.id)).toContain(id);
    await api.moderation.act(id, 'restore', {});
  });
});
