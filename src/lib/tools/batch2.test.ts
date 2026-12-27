import { describe, expect, it } from 'vitest';
import { afterLeave } from './attendance';
import { monthStats, type Budget } from './budget';
import { decodeDeck, encodeDeck, next } from './cards';
import { classesToIcs } from './classIcs';
import { clashes } from './clash';
import { dueNow, sortDues } from './dues';
import { freeText } from './freeText';
import { toPaise } from './money';
import { plan } from './revision';
import { splitEqual, splitWeighted } from './split';
import { saveTool } from './store';
import { nextClass } from './today';

describe('S06 revision', () => {
  it('covers every module and ends revising all', () => {
    const p = plan(['a', 'b', 'c'], '2026-01-01', '2026-01-08');
    expect(p).toHaveLength(7);
    expect(new Set(p.flatMap((d) => d.items))).toEqual(new Set(['a', 'b', 'c']));
    expect(p.at(-1)).toMatchObject({ revision: true, date: '2026-01-07' });
    const tight = plan(['a', 'b', 'c', 'd', 'e'], '2026-01-01', '2026-01-04');
    expect(tight.slice(0, -1).flatMap((d) => d.items)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(plan(['a'], '2026-01-01', '2026-01-02')).toEqual([{ date: '2026-01-01', items: ['a'], revision: true }]);
  });
});
describe('S07 cards', () => {
  it('round-trips and rejects bad text', () => {
    const d = { name: 'ಕನ್ನಡ', cards: [{ front: 'a\nb', back: 'ಉತ್ತರ' }] };
    expect(decodeDeck(encodeDeck(d))).toEqual(d);
    for (const bad of ['x', 'VLD1:{', 'VLD1:{"n":1,"c":[]}', 'VLD1:{"n":"a","c":[["a",2]]}']) expect(() => decodeDeck(bad)).toThrow();
    expect([next([1, 2, 3, 4, 5], false), next([1], true)]).toEqual([[2, 3, 4, 1, 5], []]);
  });
});
describe('S08 due', () => {
  it('orders open by date then done and gathers what is due', () => {
    expect(sortDues([{ date: '2026-02-01', done: true }, { date: '2026-03-01', done: false }, { date: '2026-01-01', done: false }]).map((x) => x.date)).toEqual(['2026-01-01', '2026-03-01', '2026-02-01']);
    saveTool('u', 'due', [{ id: '1', title: 'lab', date: '2026-01-02', done: false }, { id: '2', title: 'far', date: '2026-06-01', done: false }]);
    expect(dueNow('u', new Date(2026, 0, 2)).map((x) => x.title)).toEqual(['lab']);
  });
});
describe('S09-S12 timetable', () => {
  const mon = [{ day: 0, start: 540, end: 600 }];
  it('finds the current and next class', () => {
    expect(nextClass(mon, new Date(2026, 0, 5, 9, 30))).toMatchObject({ state: 'now', minutes: 30 });
    expect(nextClass(mon, new Date(2026, 0, 5, 11, 0))).toMatchObject({ state: 'other_day', dayOffset: 7 });
    expect(nextClass(mon, new Date(2026, 0, 4, 11, 0))).toMatchObject({ dayOffset: 1 });
  });
  it('writes a calendar file without injected lines', () => {
    const ics = classesToIcs(mon, { '0-540': 'L1\rBEGIN:X' }, [], new Date(2026, 0, 7), 'Class');
    expect(ics).toContain('DTSTART:20260112T090000\r\n');
    expect(ics).not.toContain('\rBEGIN:X');
  });
  it('lists free time and omits a fully busy day', () => {
    const text = freeText([{ day: 0, start: 480, end: 1140 }], 'Free');
    expect(text.split('\n')).toHaveLength(6);
    expect(text).not.toContain('Mon');
  });
  it('warns on overlap, not back-to-back', () => {
    const e = { starts_at: new Date(2026, 0, 5, 9, 30).toISOString(), ends_at: null };
    expect(clashes(e, mon, [])).toHaveLength(1);
    expect(clashes({ ...e, starts_at: new Date(2026, 0, 5, 10, 0).toISOString() }, mon, [])).toHaveLength(0);
    expect(clashes(e, [], [{ subject: 'CN', date: '2026-01-05' }])).toEqual([{ kind: 'exam', label: 'CN' }]);
  });
});
describe('S13-S15 money and leave', () => {
  it('budget', () => {
    const b: Budget = { limit: 300000, spends: [{ id: '1', amount: 100000, cat: 'food', note: '', date: '2026-04-02' }, { id: '2', amount: 5, cat: 'fun', note: '', date: '2026-03-02' }] };
    expect(monthStats(b, new Date(2026, 3, 21))).toMatchObject({ spent: 100000, left: 200000, perDay: 20000 });
    expect([toPaise('-1'), toPaise('a'), toPaise('12.50')]).toEqual([null, null, 1250]);
  });
  it('leave counts inclusive class days', () => {
    const s = [{ id: 's', name: 'M', held: 10, attended: 9, days: [0] }];
    expect(afterLeave(s, '2026-01-05', '2026-01-12', 85)).toEqual([{ id: 's', pct: 75, under: true }]);
    expect(afterLeave(s, '2026-01-12', '2026-01-05', 85)).toBeNull();
  });
  it('split sums exactly', () => {
    expect(splitEqual(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitWeighted(100, [1, 0, 2])).toEqual([33, 0, 67]);
    expect(splitEqual(100, 1)).toEqual([]);
  });
});
