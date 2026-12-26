import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, resetDemoData } from './demoApi';

// US-ACC-2, same rules as the server (supabase/tests/p10.sql): only first-years may join without a USN and add it later.
const api = createDemoApi();
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const join = (n: number, year: number) => api.auth.signUp({
  fullName: `Fresher ${n}`, email: `fresher${n}@college.edu`, usn: '', noUsn: true,
  branch: 'CSE', course: 'B.E.', year, age: 18, password: 'Passw0rd!', acceptedTerms: true,
});
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: joining without a USN', () => {
  it('lets first-years join, any number of them, and nobody else', async () => {
    expect(await codeOf(join(1, 1))).toBe('ok');
    await api.auth.signOut();
    expect(await codeOf(join(2, 1))).toBe('ok');
    await api.auth.signOut();
    expect(await codeOf(join(3, 3))).toBe('invalid_usn');
  });

  it('adds the USN once, checked like the server', async () => {
    await join(1, 1);
    await api.auth.signIn('fresher1@college.edu', 'Passw0rd!');
    expect((await api.verification.mine()).has_usn).toBe(false);
    expect(await codeOf(api.verification.setUsn('BAD'))).toBe('invalid_usn');
    expect(await codeOf(api.verification.setUsn('1DT24CS101x'))).toBe('invalid_usn');
    expect(await codeOf(api.verification.setUsn(' 1dt26cs990 '))).toBe('ok');
    expect((await api.verification.mine()).has_usn).toBe(true);
    expect(await codeOf(api.verification.setUsn('1DT26CS991'))).toBe('already_has_usn');
  });

  it('refuses a USN someone else holds', async () => {
    await join(1, 1);
    await api.auth.signIn('fresher1@college.edu', 'Passw0rd!');
    await api.verification.setUsn('1DT26CS990');
    await api.auth.signOut();
    await join(2, 1);
    await api.auth.signIn('fresher2@college.edu', 'Passw0rd!');
    expect(await codeOf(api.verification.setUsn('1DT26CS990'))).toBe('usn_taken');
  });
});
