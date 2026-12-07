import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoApi, DEMO_ADMIN_EMAIL, DEMO_PASSWORD, resetDemoData } from './demoApi';

const api = createDemoApi();
async function codeOf(p: Promise<unknown>) { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } }
const jpg = () => new Blob(['x'], { type: 'image/jpeg' });
async function newStudent(n: number) {
  const email = `new.student${n}@college.edu`;
  await api.auth.signUp({ fullName: `Student ${n}`, email, usn: `1DT26CS9${n}0`, branch: 'CSE', course: 'B.E.', year: 1, age: 19, password: 'Passw0rd!', acceptedTerms: true });
  return email;
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetDemoData(); });

describe('demo backend: ID-photo verification and response stats', () => {
  it('request with a photo, moderator views it (logged) and decides; the photo is gone afterwards', async () => {
    const e = await newStudent(1);
    await api.auth.signIn(e, 'Passw0rd!');
    await api.verification.requestWithId(jpg(), 'first year');
    expect((await api.verification.mine()).request).toMatchObject({ method: 'id_card', status: 'pending' });
    expect(await codeOf(api.verification.requestWithId(jpg()))).toBe('already_pending');
    expect(await codeOf(api.verification.adminRequests('pending'))).toBe('forbidden');
    expect(await codeOf(api.verification.adminStats(24))).toBe('forbidden');

    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    const [req] = await api.verification.adminRequests('pending');
    expect(req!.method).toBe('id_card');
    expect(await api.verification.adminPhoto(req!.id)).toBeTruthy();
    expect((await api.verification.adminStats(24)).pending).toBe(1);
    await api.verification.adminDecide(req!.id, true, 'matches');
    expect(await codeOf(api.verification.adminPhoto(req!.id))).toBe('not_found');
    expect(await codeOf(api.verification.adminDecide(req!.id, false))).toBe('invalid_transition');
    const s = await api.verification.adminStats(24);
    expect(s).toMatchObject({ pending: 0, decided_30d: 1, within_sla_pct: 100 });
    expect(s.moderators[0]!.decided).toBe(1);

    await api.auth.signIn(e, 'Passw0rd!');
    expect((await api.verification.mine()).verification).toBe('moderator');
  });

  it('a student can withdraw; it vanishes from the queue and the photo goes', async () => {
    const e = await newStudent(2);
    await api.auth.signIn(e, 'Passw0rd!');
    await api.verification.requestWithId(jpg());
    await api.verification.cancelRequest();
    expect((await api.verification.mine()).request).toBeNull();
    await api.auth.signIn(DEMO_ADMIN_EMAIL, DEMO_PASSWORD);
    expect(await api.verification.adminRequests('all')).toHaveLength(0);
  });

  it('three requests a week at most', async () => {
    const e = await newStudent(3);
    await api.auth.signIn(e, 'Passw0rd!');
    for (let i = 0; i < 3; i++) { await api.verification.requestWithId(jpg()); await api.verification.cancelRequest(); }
    expect(await codeOf(api.verification.requestWithId(jpg()))).toBe('rate_limited');
  });
});
