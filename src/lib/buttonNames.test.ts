import { describe, expect, it } from 'vitest';
import { loadDict, translate, type Lang } from './i18n';

/** Voice control users say the words they see: a button's spoken name must contain its visible label. */
const PAIRS = [['ra.connect', 'ra.connectA'], ['ra.sendReq', 'ra.sendA'], ['ra.cancel', 'ra.cancelA'], ['ra.accept', 'ra.acceptA'], ['ra.decline', 'ra.declineA']] as const;

describe('spoken names of the connection buttons', () => {
  it.each(['en', 'hi', 'kn'] as Lang[])('contain the visible words (%s)', async (lang) => {
    await loadDict(lang);
    for (const [seen, spoken] of PAIRS) expect(translate(lang, spoken).toLowerCase()).toContain(translate(lang, seen).toLowerCase());
  });
});
