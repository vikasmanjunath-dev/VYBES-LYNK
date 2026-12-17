import { describe, expect, it } from 'vitest';
import { waitingDays } from './requestAge';

const NOW = Date.parse('2026-12-17T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe('waitingDays', () => {
  it('is null under a day, and for a time in the future or unreadable', () => {
    expect(waitingDays(ago(23), NOW)).toBeNull();
    expect(waitingDays(ago(-5), NOW)).toBeNull();
    expect(waitingDays('nope', NOW)).toBeNull();
  });
  it('counts whole days', () => {
    expect(waitingDays(ago(24), NOW)).toBe(1);
    expect(waitingDays(ago(71), NOW)).toBe(2);
    expect(waitingDays(ago(24 * 9), NOW)).toBe(9);
  });
});
