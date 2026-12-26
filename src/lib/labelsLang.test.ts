import { describe, expect, it } from 'vitest';
import { factText } from './badgeText';
import { MOOD_LABEL } from './feed';
import { badgesFor, EMPTY_MILESTONES } from './badges';
import { loadDict, translate, type Key } from './i18n';
import { BOARD_GROUPS, FEEDBACK_KINDS, MESSAGE_REACTIONS } from './types';
import { TEXT_SIZES } from './textSize';

// Lists defined in English in code: each entry needs a key whose English matches, and a real Hindi and Kannada text.
const LABELS: [string, string][] = [
  ...badgesFor(EMPTY_MILESTONES).flatMap((b): [string, string][] => [[`bdg.${b.id}`, b.label], [`bdg.${b.id}.hint`, b.hint]]),
  ...BOARD_GROUPS.map((g): [string, string] => [`bgp.${g.id}`, g.label]),
  ...FEEDBACK_KINDS.map((k): [string, string] => [`fb.k.${k.id}`, k.label]),
  ...MESSAGE_REACTIONS.map((r): [string, string] => [`rx.${r.id}`, r.label]),
  ...Object.entries(MOOD_LABEL).map(([k, v]): [string, string] => [`mood.${k}`, v]),
  ...TEXT_SIZES.map((s): [string, string] => [`tsz.${s.value}`, s.label]),
];

describe('labels defined in code', () => {
  it('have the same English in the dictionary', () => {
    for (const [key, english] of LABELS) expect(translate('en', key as Key), key).toBe(english);
  });
  it.each([['hi', /[\u0900-\u097F]/], ['kn', /[\u0C80-\u0CFF]/]] as const)('are translated into %s', async (lang, script) => {
    await loadDict(lang);
    for (const [key] of LABELS) expect(translate(lang, key as Key), key).toMatch(script);
  });
  it('translates profile facts, keeping the date', async () => {
    await loadDict('kn');
    const kn = (k: Key) => translate('kn', k);
    expect(factText('Member since Nov 2026', kn)).toContain('Nov 2026');
    for (const f of ['Member since Nov 2026', 'New this month', 'Profile filled in']) expect(factText(f, kn), f).toMatch(/[\u0C80-\u0CFF]/);
    expect(factText('something else', kn)).toBe('something else');
  });
});
