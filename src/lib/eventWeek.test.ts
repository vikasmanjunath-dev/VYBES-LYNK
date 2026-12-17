import { describe, expect, it } from 'vitest';
import { inNextWeek } from './eventWeek';

const now = Date.parse('2026-12-09T10:00:00Z');
const h = (n: number) => new Date(now + n * 3600_000).toISOString();

describe('inNextWeek', () => {
  it('accepts events inside 7 days', () => { expect(inNextWeek(h(1), null, now)).toBe(true); expect(inNextWeek(h(24 * 7), null, now)).toBe(true); });
  it('rejects later events', () => expect(inNextWeek(h(24 * 7 + 1), null, now)).toBe(false));
  it('accepts a running event', () => expect(inNextWeek(h(-2), h(1), now)).toBe(true));
  it('rejects ended or past-without-end events', () => { expect(inNextWeek(h(-5), h(-1), now)).toBe(false); expect(inNextWeek(h(-5), null, now)).toBe(false); });
  it('rejects bad dates', () => expect(inNextWeek('x', null, now)).toBe(false));
});
