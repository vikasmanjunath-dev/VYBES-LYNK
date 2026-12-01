import { describe, expect, it } from 'vitest';
import { dayMark } from './dayLabel';

const L = { today: 'Today', yesterday: 'Yesterday' };
const now = new Date(2026, 10, 27, 12);
const at = (m: number, d: number, y = 2026) => new Date(y, m, d, 9).toISOString();

describe('dayMark', () => {
  it('names the first message of each day only', () => {
    expect(dayMark(at(10, 27), undefined, L, now)).toBe('Today');
    expect(dayMark(at(10, 27), at(10, 27), L, now)).toBeNull();
    expect(dayMark(at(10, 26), at(10, 20), L, now)).toBe('Yesterday');
    expect(dayMark(at(10, 2), undefined, L, now)).toContain('Nov');
    expect(dayMark(at(11, 2, 2025), undefined, L, now)).toContain('2025');
  });
});
