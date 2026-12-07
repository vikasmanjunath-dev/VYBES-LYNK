import { describe, expect, it } from 'vitest';
import { percentages, timeLeft } from './feed';

describe('feed helpers', () => {
  const now = Date.parse('2026-11-18T10:00:00Z');
  it('words the time left', () => {
    expect(timeLeft('2026-11-18T10:00:30Z', now)).toBe('1m left');
    expect(timeLeft('2026-11-18T10:45:00Z', now)).toBe('45m left');
    expect(timeLeft('2026-11-18T15:10:00Z', now)).toBe('5h left');
    expect(timeLeft('2026-11-21T10:00:00Z', now)).toBe('3d left');
    expect(timeLeft('2026-11-18T09:00:00Z', now)).toBe('ended');
    expect(timeLeft('garbage', now)).toBe('ended');
  });
  it('percentages add up to 100', () => {
    expect(percentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(percentages([3, 0])).toEqual([100, 0]);
    expect(percentages([0, 0, 0])).toEqual([0, 0, 0]);
    for (const c of [[5, 7, 11], [1, 2], [9, 9, 9, 9], [100, 1, 1]]) expect(percentages(c).reduce((a, b) => a + b, 0)).toBe(100);
  });
});
