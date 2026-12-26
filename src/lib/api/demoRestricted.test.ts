import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const as = async (e: string) => { await api.auth.signIn(e, DEMO_PASSWORD); return (await api.auth.getUserId())!; };
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo matches SQL for a suspended account', () => {
  it('shows no connections or unread counts and refuses group unread, report outcomes and new reports', async () => {
    const a = await as('aarav.joshi1@college.edu'), b = await as('ananya.kulkarni2@college.edu');
    await api.safety.report(a, 'suspend me please');
    const request = await api.connections.send(a);
    await as('aarav.joshi1@college.edu');
    await api.connections.respond(request.id, true);
    expect((await api.connections.list()).length).toBeGreaterThan(0);
    await as(DEMO_ADMIN_EMAIL);
    const [rep] = await api.moderation.reports('open');
    await api.moderation.act(rep!.id, 'suspend', { days: 3 });
    await as('aarav.joshi1@college.edu');
    expect(await api.connections.list()).toEqual([]);
    expect(await api.chat.unreadCounts()).toEqual({});
    expect(await code(api.groupChat.unread())).toBe('account_restricted');
    expect(await code(api.safety.myReports())).toBe('account_restricted');
    expect(await code(api.safety.report(b, 'from a suspended account'))).toBe('account_restricted');
  });
});
