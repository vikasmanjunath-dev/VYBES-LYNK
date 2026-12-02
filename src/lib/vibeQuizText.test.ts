import { expect, it } from 'vitest';
import { translate, type Key } from './i18n';
import { ARCHETYPES, QUIZ } from './vibeQuiz';

it('every quiz question and option has the matching English string, so a translated tap scores the right answer', () => {
  for (const q of QUIZ) {
    expect(translate('en', `qz.${q.id}.q` as Key)).toBe(q.q);
    expect(q.options.map((_, i) => translate('en', `qz.${q.id}.${i}` as Key))).toEqual(q.options.map((o) => o.label));
  }
});

it('every vibe has its result name and blurb in the string table', () => {
  for (const [vibe, a] of Object.entries(ARCHETYPES)) {
    const key = `va.${vibe.replace(' ', '')}`;
    expect([translate('en', `${key}.n` as Key), translate('en', `${key}.b` as Key)]).toEqual([a.name, a.blurb]);
  }
});
