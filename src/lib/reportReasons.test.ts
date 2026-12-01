import { expect, it } from 'vitest';
import { REPORT_REASONS } from '../config/options';
import { translate } from './i18n';

it('each report reason has a matching English string, so a translated option never reports the wrong thing', () => {
  expect(REPORT_REASONS.map((_, i) => translate('en', `rr.${i as 0}`))).toEqual(REPORT_REASONS.map((r) => r.label));
});
