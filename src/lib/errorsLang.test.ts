import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError, ERROR_CODES, friendlyMessage, toApiError } from './errors';
import { loadDict, setLang, translate, type Key } from './i18n';


const rejected = () => toApiError(new Error('Database error saving new user'));

describe('friendlyMessage languages', () => {
  beforeAll(async () => { await loadDict('hi'); await loadDict('kn'); });
  afterAll(() => setLang('en'));
  it('keeps the English keys equal to the built-in messages', () => {
    setLang('en');
    for (const c of ERROR_CODES) expect(translate('en', `err.${c}` as Key), c).toBe(friendlyMessage(new ApiError(c)));
    expect(translate('en', 'err.signup_rejected')).toBe(friendlyMessage(rejected()));
  });
  it.each([['hi', /[\u0900-\u097F]/], ['kn', /[\u0C80-\u0CFF]/]] as const)('answers every code in %s, including a rejected sign-up', (lang, script) => {
    setLang(lang);
    for (const c of ERROR_CODES) expect(friendlyMessage(new ApiError(c)), c).toMatch(script);
    expect(friendlyMessage(rejected())).toMatch(script);
  });
});
