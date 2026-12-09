import { describe, expect, it } from 'vitest';
import { startsIn } from './startsIn';

const now = Date.parse('2026-12-09T10:00:00Z');
const at = (min: number) => new Date(now + min * 60_000).toISOString();

describe('startsIn', () => {
  it('speaks minutes under an hour and hours up to two days', () => {
    expect(startsIn(at(20), 'en', now)).toBe('in 20 minutes');
    expect(startsIn(at(180), 'en', now)).toBe('in 3 hours');
    expect(startsIn(at(0.2), 'en', now)).toBe('in 1 minute');
  });
  it('says nothing once started, too far ahead or with a bad date', () => {
    for (const v of [at(-5), at(0), at(49 * 60), 'nope']) expect(startsIn(v, 'en', now)).toBeNull();
  });
  it('follows the chosen language', () => expect(startsIn(at(180), 'hi', now)).toContain('घंटे'));
});
