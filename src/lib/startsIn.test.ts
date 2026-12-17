import { describe, expect, it } from 'vitest';
import { translate } from './i18n';
import { startsIn } from './startsIn';

const now = Date.parse('2026-12-09T10:00:00Z');
const at = (min: number) => new Date(now + min * 60_000).toISOString();
const en = (k: Parameters<typeof translate>[1]) => translate('en', k);

describe('startsIn', () => {
  it('uses the same words as the dashboard card', () => {
    expect(startsIn(at(20), en, now)).toBe('in 20 min');
    expect(startsIn(at(185), en, now)).toBe('in 3 h 5 min');
  });
  it('says nothing once started, more than two days ahead or with a bad date', () => {
    for (const v of [at(-5), at(0), at(49 * 60), 'nope']) expect(startsIn(v, en, now)).toBeNull();
  });
});
