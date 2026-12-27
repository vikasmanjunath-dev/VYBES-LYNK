import { describe, expect, it } from 'vitest';
import { cue } from './clock';
import { convert } from './convert';
import { question } from './drill';
import { minutesText } from './minutes';
import { pickNext } from './interview';
import { net } from './owe';
import { overlaps } from './plan';
import { summary } from './portfolio';
import { report } from './report';
import { week } from './semester';

describe('batch 5 logic', () => {
  it('S39 cues at three quarters and at the end', () => { expect([cue(44, 60), cue(45, 60), cue(60, 60)]).toEqual([null, 'wrap', 'up']); });
  it('S40 matches the sources', () => {
    const r = report({ attendance: { min: 85, subjects: [{ id: '1', name: 'M', held: 4, attended: 3, days: [] }] }, budget: { limit: 0, spends: [{ id: '1', amount: 500, cat: 'food', note: '', date: '2026-01-02' }] }, focus: { startedAt: null, len: 25, log: { '2026-01-02': 25, '2025-01-01': 9 } }, due: [{ id: '1', title: '', kind: 'lab', date: '2026-01-01', done: true }] }, new Date(2026, 0, 3));
    expect(r).toEqual({ attendance: [['M', 75]], spent: 500, focus: 25, done: 1 });
  });
  it('S41 lists owner and date', () => { expect(minutesText({ id: '1', title: 'T', date: '2026-01-01', notes: 'n', actions: [{ id: 'a', what: 'book hall', who: 'Ravi', due: '2026-02-01', done: false }] })).toContain('- book hall (Ravi, 2026-02-01)'); });
  it('S42 same person cannot overlap; back-to-back is fine', () => {
    const s = [{ id: '1', who: 'A', start: '2026-01-01T09:00', end: '2026-01-01T10:00' }];
    expect([overlaps(s, { who: ' a ', start: '2026-01-01T09:30', end: '2026-01-01T11:00' }), overlaps(s, { who: 'A', start: '2026-01-01T10:00', end: '2026-01-01T11:00' }), overlaps(s, { who: 'B', start: s[0]!.start, end: s[0]!.end })]).toEqual([true, false, false]);
  });
  it('S44 never repeats at once', () => { for (let i = 0; i < 50; i++) expect(pickNext(3, 1, () => i / 50)).not.toBe(1); });
  it('S45 answers are whole and match the text', () => {
    let s = 7; const rand = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 1000; i++) {
      const q = question(rand, (1 + (i % 3)) as 1 | 2 | 3);
      expect(Number.isInteger(q.answer)).toBe(true);
      const [, a, op, b] = /^(\d+) (\+|-|x|÷|% of) (\d+)$/.exec(q.text)!;
      const x = Number(a), y = Number(b);
      expect({ '+': x + y, '-': x - y, x: x * y, '÷': x / y, '% of': (x * y) / 100 }[op!]).toBe(q.answer);
    }
  });
  it('S46 leaves hidden items out', () => { expect(summary([{ id: '1', kind: 'cert', title: 'A', detail: '', show: true }, { id: '2', kind: 'skill', title: 'B', detail: '', show: false }])).toBe('A'); });
  it('S48 nets per name and skips settled', () => {
    const o = (who: string, amount: number, dir: 'lent' | 'borrowed', settled = false) => ({ id: who + amount, who, amount, dir, note: '', settled });
    expect(net([o('Ravi', 500, 'lent'), o(' ravi ', 200, 'borrowed'), o('Ravi', 999, 'lent', true)])).toEqual([['Ravi', 300]]);
  });
  it('S49 converts and refuses', () => {
    expect([convert('base', '1010', '2', '10'), convert('temp', '100', 'C', 'F'), convert('base', '2', '2', '10'), convert('length', '1', 'km', 'm'), convert('data', 'x', 'B', 'KB')]).toEqual(['10', '212', null, '1000', null]);
  });
  it('S50 clamps', () => {
    expect(week('2026-02-01', '2026-05-31', new Date(2026, 0, 1))).toMatchObject({ pct: 0 });
    expect(week('2026-02-01', '2026-05-31', new Date(2026, 8, 1))).toMatchObject({ pct: 100 });
    expect(week('2026-05-01', '2026-02-01', new Date())).toBeNull();
  });
});
