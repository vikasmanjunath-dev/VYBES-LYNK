import { expect, it } from 'vitest';
import { KIND_HELP, RIDE_SAFETY } from './boards';
import { CAREER_SAFETY } from './career';
import { NO_CONTACT_NOTE } from './feed';
import { translate, type Key } from './i18n';

it('the English strings shown on screen are the same words as the documented rules', () => {
  for (const [kind, text] of Object.entries(KIND_HELP)) expect(translate('en', `bh.${kind}` as Key)).toBe(text);
  expect([translate('en', 'bh.rideSafe'), translate('en', 'bh.careerSafe'), translate('en', 'bh.noContact')]).toEqual([RIDE_SAFETY, CAREER_SAFETY, NO_CONTACT_NOTE]);
});
