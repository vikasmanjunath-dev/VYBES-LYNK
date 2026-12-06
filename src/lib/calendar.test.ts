import { describe, expect, it } from 'vitest';
import { clashingIds, dayHeading } from './calendar';

const e = (id: string, h: number, to: number | null = null) => ({ id, starts_at: new Date(2026, 10, 27, h).toISOString(), ends_at: to === null ? null : new Date(2026, 10, 27, to).toISOString() });
const L = { today: 'Today', tomorrow: 'Tomorrow' };

describe('calendar', () => {
  it('flags overlapping events but not back-to-back ones', () => {
    expect([...clashingIds([e('a', 10, 12), e('b', 11), e('c', 12)])].sort()).toEqual(['a', 'b']);
  });
  it('names today and tomorrow', () => {
    const now = new Date(2026, 10, 27, 8);
    expect(dayHeading(e('a', 10).starts_at, L, now)).toBe('Today');
    expect(dayHeading(new Date(2026, 10, 28, 1).toISOString(), L, now)).toBe('Tomorrow');
    expect(dayHeading(new Date(2026, 11, 2).toISOString(), L, now)).toContain('Dec');
  });
});
