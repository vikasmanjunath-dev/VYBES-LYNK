import { describe, expect, it } from 'vitest';
import { clock, phaseAlert, timerAt } from './studyTimer';
import { freeWindows, fmtMin, fromInput, toInput, validSlot } from './timetable';

describe('study timer', () => {
  const t0 = Date.parse('2026-11-18T10:00:00Z');
  it('starts in focus, then break, then the next round', () => {
    expect(timerAt(t0, 25, 5, t0)).toMatchObject({ phase: 'focus', cycle: 1, remainingMs: 25 * 60_000 });
    expect(timerAt(t0, 25, 5, t0 + 24 * 60_000 + 59_000).remainingMs).toBe(1000);
    expect(timerAt(t0, 25, 5, t0 + 25 * 60_000)).toMatchObject({ phase: 'break', cycle: 1, remainingMs: 5 * 60_000, phaseMs: 5 * 60_000 });
    expect(timerAt(t0, 25, 5, t0 + 30 * 60_000)).toMatchObject({ phase: 'focus', cycle: 2 });
    expect(timerAt(t0, 50, 10, t0 + 125 * 60_000)).toMatchObject({ phase: 'focus', cycle: 3, remainingMs: 45 * 60_000 });
  });
  it('same instant gives the same answer on every phone, and a clock in the future does not go negative', () => {
    expect(timerAt(new Date(t0).toISOString(), 25, 5, t0 + 1234)).toEqual(timerAt(t0, 25, 5, t0 + 1234));
    expect(timerAt(t0, 25, 5, t0 - 5000).remainingMs).toBe(25 * 60_000);
  });
  it('formats mm:ss', () => { expect(clock(65_000)).toBe('01:05'); expect(clock(0)).toBe('00:00'); expect(clock(-5)).toBe('00:00'); expect(clock(59_001)).toBe('01:00'); });
});

describe('timetable helpers', () => {
  it('formats and parses times', () => {
    expect(fmtMin(540)).toBe('9:00 AM'); expect(fmtMin(0 + 12 * 60)).toBe('12:00 PM'); expect(fmtMin(13 * 60 + 5)).toBe('1:05 PM');
    expect(toInput(545)).toBe('09:05'); expect(fromInput('09:05')).toBe(545); expect(fromInput('nope')).toBeNull();
  });
  it('validates slots like the database', () => {
    expect(validSlot({ day: 0, start: 540, end: 600 })).toBe(true);
    for (const s of [{ day: 7, start: 540, end: 600 }, { day: 0, start: 541, end: 600 }, { day: 0, start: 600, end: 540 }, { day: 0, start: 300, end: 360 }, { day: 0, start: 1300, end: 1325 }]) expect(validSlot(s)).toBe(false);
  });
  it('free windows are where neither of us has a class (30 min or more, Mon-Sat, 8 AM-7 PM)', () => {
    const a = [{ day: 0, start: 540, end: 660 }, { day: 0, start: 780, end: 900 }];
    const b = [{ day: 0, start: 600, end: 720 }];
    expect(freeWindows(a, b).filter((w) => w.day === 0)).toEqual([{ day: 0, start: 480, end: 540 }, { day: 0, start: 720, end: 780 }, { day: 0, start: 900, end: 1140 }]);
    expect(freeWindows(a, b).filter((w) => w.day === 1)).toEqual([{ day: 1, start: 480, end: 1140 }]);
    expect(freeWindows(a, b).some((w) => w.day === 6)).toBe(false);
    expect(freeWindows([{ day: 0, start: 500, end: 1130 }], []).filter((w) => w.day === 0)).toEqual([]);   // 20 + 10 minutes: too short
  });
});

describe('phaseAlert', () => {
  it('speaks only when the phase changes', () => {
    expect(phaseAlert(null, 'focus')).toBeNull();
    expect(phaseAlert('focus', 'focus')).toBeNull();
    expect(phaseAlert('focus', 'break')).toContain('Break');
    expect(phaseAlert('break', 'focus')).toContain('focus');
  });
});
