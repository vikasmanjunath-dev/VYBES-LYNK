import { describe, expect, it } from 'vitest';
import { translate } from './i18n';
import { promptFor } from './dailyPrompt';

describe('promptFor', () => {
  it('is the same all day, changes the next day and repeats weekly', () => {
    const q = (d: number, h = 0) => promptFor(new Date(2026, 11, d, h)).q;
    expect(q(1, 0)).toBe(q(1, 23));
    expect(q(2)).not.toBe(q(1));
    expect(q(8)).toBe(q(1));
    expect(new Set([1, 2, 3, 4, 5, 6, 7].map((d) => q(d))).size).toBe(7);
  });
  it('the English strings match the prompt table, so translations stay on the right question', () => {
    for (let d = 1; d <= 7; d++) {
      const p = promptFor(new Date(2026, 11, d));
      expect([translate('en', `dp.${p.id}q`), translate('en', `dp.${p.id}a`), translate('en', `dp.${p.id}b`)]).toEqual([p.q, p.a.label, p.b.label]);
    }
  });
});
