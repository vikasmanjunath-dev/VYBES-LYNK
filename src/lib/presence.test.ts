import { describe, expect, it } from 'vitest';
import { ACTIVE_WINDOW_MS, HEARTBEAT_MS } from '../config/campus';
import { isActive } from './geo';

const NOW = Date.parse('2026-11-10T10:00:00Z');

describe('active-user expiry', () => {
  it('heartbeat is every 30 s and the active window is 3 min', () => {
    expect(HEARTBEAT_MS).toBe(30_000);
    expect(ACTIVE_WINDOW_MS).toBe(180_000);
  });
  it('is active just under 3 minutes and inactive from 3 minutes on', () => {
    expect(isActive(NOW - 179_999, NOW)).toBe(true);
    expect(isActive(NOW - 180_000, NOW)).toBe(false);
    expect(isActive(new Date(NOW - 10 * 60_000).toISOString(), NOW)).toBe(false);
  });
  it('tolerates a heartbeat slightly in the future (clock skew)', () => {
    expect(isActive(NOW + 5_000, NOW)).toBe(true);
  });
});
