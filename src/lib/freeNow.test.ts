import { describe, expect, it } from 'vitest';
import { campusHours, freeUntil } from './freeNow';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, 21 + day, h, m); // 21 Dec 2026 is a Monday
const windows = [{ day: 0, start: 720, end: 800 }];

describe('free right now', () => {
  it('returns when the shared free time ends', () => expect(freeUntil(windows, at(0, 12, 10))).toBe(800));
  it('ignores other days, earlier times and a window about to close', () => {
    expect(freeUntil(windows, at(1, 12, 10))).toBeNull();
    expect(freeUntil(windows, at(0, 11, 59))).toBeNull();
    expect(freeUntil(windows, at(0, 13, 5))).toBeNull();
  });
  it('asks nothing on Sunday, early or late', () => {
    expect(campusHours(at(0, 12))).toBe(true);
    expect(campusHours(at(6, 12))).toBe(false);
    expect(campusHours(at(0, 7))).toBe(false);
    expect(campusHours(at(0, 18, 50))).toBe(false);
  });
});
