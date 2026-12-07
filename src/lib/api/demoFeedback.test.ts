import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
const A = 'aarav.joshi1@college.edu';
async function as(email: string) { await api.auth.signIn(email, DEMO_PASSWORD); }
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('feedback', () => {
  it('validates, rate-limits at 5 a day, keeps non-admins out, and moderators close notes', async () => {
    await as(A);
    expect(await codeOf(api.feedback.send('rant' as never, 'This is not a kind'))).toBe('invalid_request');
    expect(await codeOf(api.feedback.send('bug', ' hi '))).toBe('invalid_request');
    expect(await codeOf(api.feedback.send('bug', 'x'.repeat(501)))).toBe('invalid_request');
    await api.feedback.send('bug', 'Map   pin\n does not move', '/map');
    for (let i = 0; i < 4; i++) await api.feedback.send('idea', `Idea number ${i} for the team`);
    expect(await codeOf(api.feedback.send('other', 'Sixth note over the limit'))).toBe('rate_limited');
    expect(await codeOf(api.feedback.adminList('new'))).toBe('forbidden');
    await as(DEMO_ADMIN_EMAIL);
    const list = await api.feedback.adminList('new');
    expect(list).toHaveLength(5);
    const bug = list.find((f) => f.kind === 'bug')!;
    expect(bug.body).toBe('Map pin does not move');
    expect(bug.page).toBe('/map');
    expect(bug.author_name).toContain('Aarav');
    await api.feedback.adminDone(bug.id);
    expect(await codeOf(api.feedback.adminDone(bug.id))).toBe('not_found');
    expect(await api.feedback.adminList('new')).toHaveLength(4);
    expect(await api.feedback.adminList('done')).toHaveLength(1);
  });
});
