import { describe, expect, it } from 'vitest';
import { cell, priority, sheet } from './i18n-review.mjs';

describe('i18n review sheet', () => {
  it('puts safety text before the rest', () => {
    const out = sheet({ 'ev.more': 'Show more', 'sf.title': 'Safety' }, {}, {}).split('\n');
    expect(out[1]).toContain('sf.title');
    expect([priority('sf.title'), priority('err.network'), priority('ev.more')]).toEqual([1, 2, 3]);
  });
  it('quotes cells and defuses formulas', () => {
    expect(cell('say "hi"')).toBe('"say ""hi"""');
    expect(cell('=1+1')).toBe('"\'=1+1"');
  });
});
