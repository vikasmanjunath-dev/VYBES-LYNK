import { describe, expect, it } from 'vitest';
import { validateBoardForm } from './boards';
import { careerProblem, isCareerKind } from './career';
import { createDemoApi, DEMO_PASSWORD, resetDemoData } from './api/demoApi';

describe('career boards', () => {
  it('flags contact details and pay-to-apply wording, lets normal postings through', () => {
    expect(careerProblem(['SDE intern', 'Bengaluru, 6 months, stipend 25k. Apply on the company careers page.'])).toBeNull();
    expect(careerProblem(['Mail me at a.b@example.com'])).toBe('contact_info');
    expect(careerProblem(['Pay Rs 500 registration fee'])).toBe('scam_risk');
    expect(careerProblem(['Join our WhatsApp group'])).toBe('scam_risk');
    expect(careerProblem(['Guaranteed placement'])).toBe('scam_risk');
    expect(careerProblem(['Send your OTP'])).toBe('scam_risk');
    expect(careerProblem(['Interview at Hotspot Ltd: 2 rounds'])).toBeNull();
  });
  it('applies to the four career kinds only', () => {
    for (const k of ['internship', 'referral', 'interview', 'seeking']) expect(isCareerKind(k)).toBe(true);
    expect(isCareerKind('notes')).toBe(false);
  });
  it('the form warns early, and only for career kinds', () => {
    const f = { kind: 'referral' as const, title: 'Acme referral', details: 'call 98765 43210', place: '', subject: 'Acme', when: '', days: '7' };
    expect(validateBoardForm(f, 2).details).toMatch(/links, handles and phone/);
    expect(validateBoardForm({ ...f, kind: 'notes' }, 2).details).toBeUndefined();
    expect(validateBoardForm({ ...f, details: 'Pay Rs 1000 first' }, 2).details).toMatch(/fees/);
  });
});

describe('demo backend: career boards', () => {
  const api = createDemoApi();
  const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code: string }).code; } };
  it('same rules as the database', async () => {
    localStorage.clear(); sessionStorage.clear(); resetDemoData();
    await api.auth.signIn('aarav.joshi1@college.edu', DEMO_PASSWORD);
    const d = { kind: 'referral' as const, title: 'Acme referral', details: '', place: '', subject: 'Acme', when_at: null, days: 7 };
    expect(await code(api.boards.create({ ...d, subject: '' }))).toBe('invalid_board_post');
    expect(await code(api.boards.create({ ...d, details: 'mail a@b.com' }))).toBe('contact_info');
    expect(await code(api.boards.create({ ...d, details: 'training fee 500' }))).toBe('scam_risk');
    expect(await code(api.boards.create(d))).toBe('ok');
    expect((await api.boards.list({ kind: 'referral' })).some((p) => p.title === 'Acme referral')).toBe(true);
    await api.auth.signUp({ fullName: 'Fresh Face', email: 'fresh.face@college.edu', usn: '1DT26CS955', branch: 'CSE', course: 'B.E.', year: 2, age: 19, password: 'Passw0rd!', acceptedTerms: true });
    await api.auth.signIn('fresh.face@college.edu', 'Passw0rd!');
    expect(await code(api.boards.create({ ...d, kind: 'internship', title: 'Backend intern' }))).toBe('verify_first');
  });
});
