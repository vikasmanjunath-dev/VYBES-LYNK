import { describe, expect, it } from 'vitest';
import { expiresToday } from './boards';

const now = Date.parse('2026-11-27T10:00:00Z');
const p = (h: number, status: 'open' | 'closed' = 'open') => ({ status, expires_at: new Date(now + h * 3_600_000).toISOString() });

describe('expiresToday', () => {
  it('is true only for an open post in its last day', () => {
    expect(expiresToday(p(5), now)).toBe(true);
    expect(expiresToday(p(30), now)).toBe(false);
    expect(expiresToday(p(-1), now)).toBe(false);
    expect(expiresToday(p(5, 'closed'), now)).toBe(false);
  });
});
