import { describe, expect, it } from 'vitest';
import { minutesDone, stop, type Focus } from './focus';
import { streak } from './habits';
import { fine } from './library';
import { pruneMood } from './mood';
import { searchNotes, notesText } from './notes';
import { shuffle, teams } from './pick';
import { fill } from './studyPlan';
import { count } from './words';

const seeded = () => { let s = 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
describe('batch 4 logic', () => {
  it('S28 floors minutes and caps a stale start', () => {
    const f: Focus = { startedAt: 0, len: 25, log: {} };
    expect([minutesDone(f, 90_000), minutesDone(f, 99_000_000)]).toEqual([1, 25]);
    expect(stop(f, 90_000, '2026-01-01')).toEqual({ startedAt: null, len: 25, log: { '2026-01-01': 1 } });
  });
  it('S29 fills only free time, the same way every time', () => {
    const slots = [{ day: 0, start: 480, end: 1020 }];
    const p = fill(slots, ['a', 'b'], 3);
    expect(p).toEqual(fill(slots, ['a', 'b'], 3));
    expect(p.filter((x) => x.day === 0).map((x) => x.start)).toEqual([1020, 1080]);
    expect(p.slice(0, 3).map((x) => x.subject)).toEqual(['a', 'b', 'a']);
    expect(fill(slots, [], 2)).toEqual([]);
  });
  it('S31 fines late days only', () => { expect([fine('2026-01-05', new Date(2026, 0, 5), 2), fine('2026-01-05', new Date(2026, 0, 8), 2)]).toEqual([0, 6]); });
  it('S32 searches and groups', () => {
    const n = [{ id: '1', subject: 'B', title: 'Stack', body: 'LIFO', updated: 0 }, { id: '2', subject: 'A', title: 'Q', body: 'fifo', updated: 0 }];
    expect(searchNotes(n, 'lifo')).toHaveLength(1);
    expect(notesText(n)).toBe('## A\n\nQ\nfifo\n\n## B\n\nStack\nLIFO\n');
  });
  it('S34 streak resets on a gap and crosses months', () => {
    expect([streak(['2026-02-01', '2026-01-31'], '2026-02-01'), streak(['2026-01-31'], '2026-02-01'), streak(['2026-01-29'], '2026-02-01')]).toEqual([2, 1, 0]);
  });
  it('S35 keeps 90 days', () => { expect(Object.keys(pruneMood({ '2025-01-01': 1, '2026-01-01': 2 }, '2026-01-02'))).toEqual(['2026-01-01']); });
  it('S36 uses everyone once with even teams', () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    expect([...shuffle(names, seeded())].sort()).toEqual(names);
    const t = teams(names, 2, seeded());
    expect(t.map((x) => x.length).sort()).toEqual([2, 3]);
    expect(t.flat().sort()).toEqual(names);
  });
  it('S37 counts Indian scripts and emoji', () => {
    expect(count('ನಮಸ್ಕಾರ ಗೆಳೆಯ। क्या हाल?')).toMatchObject({ words: 4, sentences: 2 });
    expect([count('🙂').chars, count('').sentences]).toEqual([1, 0]);
  });
});
