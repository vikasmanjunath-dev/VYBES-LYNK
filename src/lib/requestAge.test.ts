import { describe, expect, it } from 'vitest';
import { oldestFirst, waitingDays } from './requestAge';

const NOW = Date.parse('2026-12-17T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe('waitingDays', () => {
  it('is null under a day, and for a time in the future or unreadable', () => {
    expect(waitingDays(ago(23), NOW)).toBeNull();
    expect(waitingDays(ago(-5), NOW)).toBeNull();
    expect(waitingDays('nope', NOW)).toBeNull();
  });
  it('flips exactly at 24 h, to the millisecond', () => {
    expect(waitingDays(new Date(NOW - 86_400_000 + 1).toISOString(), NOW)).toBeNull();
    expect(waitingDays(new Date(NOW - 86_400_000).toISOString(), NOW)).toBe(1);
  });
  it('is null for empty, whitespace or non-finite input', () => {
    expect(waitingDays('', NOW)).toBeNull();
    expect(waitingDays('   ', NOW)).toBeNull();
    expect(waitingDays(ago(48), NaN)).toBeNull();
  });
  it('counts whole days', () => {
    expect(waitingDays(ago(24), NOW)).toBe(1);
    expect(waitingDays(ago(71), NOW)).toBe(2);
    expect(waitingDays(ago(24 * 9), NOW)).toBe(9);
  });
});

describe('oldestFirst', () => {
  it('puts the longest wait first, unreadable last, without touching the input', () => {
    const a = { updated_at: ago(5) }, b = { updated_at: ago(50) }, c = { updated_at: 'bad' };
    const input = [a, c, b];
    expect(oldestFirst(input)).toEqual([b, a, c]);
    expect(input).toEqual([a, c, b]);
  });
  it('keeps order for equal and for several unreadable times (stable, no NaN compare)', () => {
    const x = { id: 1, updated_at: 'bad' }, y = { id: 2, updated_at: 'bad' }, z = { id: 3, updated_at: ago(5) }, w = { id: 4, updated_at: ago(5) };
    expect(oldestFirst([x, z, y, w]).map((i) => i.id)).toEqual([3, 4, 1, 2]);
    expect(oldestFirst([])).toEqual([]);
  });
});
