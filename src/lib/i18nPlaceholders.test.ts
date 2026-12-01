import { describe, expect, it } from 'vitest';
import { DICT } from './i18n';
import HI from './i18n.hi';
import KN from './i18n.kn';

const EN = DICT.en;

const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

/** A translation that drops or renames {name} or {n} shows raw braces or loses the name; catch it without reading the language. */
describe('translations keep the English placeholders', () => {
  for (const [lang, dict] of [['hi', HI], ['kn', KN]] as const) {
    it(lang, () => {
      const bad = Object.entries(EN).filter(([k, en]) => slots(en) !== slots(dict[k as keyof typeof HI] ?? '')).map(([k]) => k);
      expect(bad).toEqual([]);
    });
    it(`${lang}: no empty strings`, () => expect(Object.entries(dict).filter(([, v]) => !v.trim()).map(([k]) => k)).toEqual([]));
  }
});
