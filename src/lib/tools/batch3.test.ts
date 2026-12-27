import { describe, expect, it } from 'vitest';
import { leaveBy, nextBus } from './bus';
import { dueNow } from './dues';
import { check } from './eligible';
import { HELPLINES } from './helplines';
import { sortJobs, type Job } from './jobs';
import { safeUrl } from './links';
import { toText, type Resume } from './resume';
import { saveTool } from './store';

describe('batch 3 logic', () => {
  it('S16 wraps to tomorrow', () => {
    expect([nextBus([480, 600], 500), nextBus([480], 1000), nextBus([], 0), leaveBy(540, 45), leaveBy(30, 45)]).toEqual([{ time: 600, tomorrow: false }, { time: 480, tomorrow: true }, null, 495, 0]);
  });
  it('S17 numbers are digits', () => { for (const [n] of HELPLINES) expect(n).toMatch(/^\d+$/); });
  it('S18 nearest future first, past is not upcoming, closed last', () => {
    const j = (company: string, stage: Job['stage'], date?: string): Job => ({ id: company, company, role: '', stage, date, note: '' });
    expect(sortJobs([j('closed', 'closed', '2026-02-01'), j('none', 'saved'), j('past', 'applied', '2025-01-01'), j('soon', 'test', '2026-01-05')], new Date(2026, 0, 1)).map((x) => x.company)).toEqual(['soon', 'none', 'past', 'closed']);
  });
  it('S19 text omits empty sections and bad links are dropped', () => {
    const r: Resume = { headline: '', email: 'a@b.c', phone: '', links: [], edu: [], projects: [], skills: '' };
    expect(toText(r, 'Asha', { edu: 'Education', projects: 'Projects', skills: 'Skills', links: 'Links' })).toBe('Asha\na@b.c');
    expect([safeUrl('javascript:alert(1)'), safeUrl('http://x.io'), safeUrl('https://x.io/a')]).toEqual([null, null, 'https://x.io/a']);
  });
  it('S20 fees are due work', () => {
    saveTool('f', 'fees', [{ id: '1', title: 'Exam fee', date: '2026-01-01', done: false, docs: [] }]);
    expect(dueNow('f', new Date(2026, 0, 3))[0]).toMatchObject({ title: 'Exam fee', to: '/tools/fees' });
  });
  it('S21 equal passes, blank rule skipped, blank value fails', () => {
    const me = { cgpa: '7', tenth: '', twelfth: '60', backlogs: '0', history: false };
    expect(check(me, { minCgpa: '7', minTenth: '', minTwelfth: '', maxBacklogs: '0', allowHistory: false })).toEqual([]);
    expect(check({ ...me, history: true }, { minCgpa: '7.1', minTenth: '60', minTwelfth: '', maxBacklogs: '', allowHistory: false })).toEqual(['cgpa', 'tenth', 'history']);
  });
});
