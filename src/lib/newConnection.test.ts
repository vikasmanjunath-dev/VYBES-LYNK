import { describe, expect, it } from 'vitest';
import { connectedDays, isNewConnection, isRecent } from './newConnection';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const ago = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

describe('isNewConnection', () => {
  it('is true inside 48 hours, false from 48 hours on', () => {
    expect([0, 1, 47].map((h) => isNewConnection(ago(h), NOW))).toEqual([true, true, true]);
    expect([48, 49, 500].map((h) => isNewConnection(ago(h), NOW))).toEqual([false, false, false]);
  });
  it('is false for the future and for unreadable times', () => {
    expect(isNewConnection(ago(-2), NOW)).toBe(false);
    expect(isNewConnection('nope', NOW)).toBe(false);
  });
});

describe('connectedDays', () => {
  it('counts whole days, 0 for today', () => {
    expect([0, 23, 24, 71, 24 * 40].map((h) => connectedDays(ago(h), NOW))).toEqual([0, 0, 1, 2, 40]);
  });
  it('is null for the future and unreadable times', () => {
    expect(connectedDays(ago(-1), NOW)).toBeNull();
    expect(connectedDays('x', NOW)).toBeNull();
  });
});

describe('isRecent', () => {
  it('uses the given window, false for the future and unreadable', () => {
    expect(isRecent(ago(23), 24, NOW)).toBe(true);
    expect(isRecent(ago(24), 24, NOW)).toBe(false);
    expect(isRecent(ago(-1), 24, NOW)).toBe(false);
    expect(isRecent('x', 24, NOW)).toBe(false);
  });
});
