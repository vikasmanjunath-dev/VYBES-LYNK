import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DICT, getLang, isLang, LANGS, loadDict, loadLang, resetLangCache, setLang, subscribeLang, translate } from './i18n';

describe('i18n', () => {
  beforeAll(async () => { await loadDict('hi'); await loadDict('kn'); });
  beforeEach(() => { localStorage.clear(); resetLangCache(); });
  it('has every key in every language and no empty strings', () => {
    const keys = Object.keys(DICT.en);
    for (const l of LANGS) {
      expect(Object.keys(DICT[l.code]!).sort()).toEqual([...keys].sort());
      for (const k of keys) expect((DICT[l.code] as Record<string, string>)[k]!.trim().length).toBeGreaterThan(0);
    }
  });
  it('translates and defaults to English', () => {
    expect(loadLang()).toBe('en');
    expect(translate('hi', 'nav.map')).toBe('नक्शा');
    expect(translate('kn', 'nav.map')).toBe('ನಕ್ಷೆ');
    expect(translate('en', 'nav.map')).toBe('Map');
  });
  it('ignores bad stored values', () => {
    localStorage.setItem('vl-lang', 'xx');
    expect(loadLang()).toBe('en');
    expect(isLang('hi')).toBe(true);
    expect(isLang('de')).toBe(false);
  });
  it('stores the choice, sets the document language and notifies subscribers', () => {
    let n = 0; const off = subscribeLang(() => { n++; });
    setLang('kn');
    expect(getLang()).toBe('kn');
    expect(localStorage.getItem('vl-lang')).toBe('kn');
    expect(document.documentElement.lang).toBe('kn');
    expect(n).toBe(1);
    off(); setLang('en');
    expect(n).toBe(1);
  });
});
