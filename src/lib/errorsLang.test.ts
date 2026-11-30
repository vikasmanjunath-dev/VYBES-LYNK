import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError, friendlyMessage, type ErrorCode } from './errors';
import { loadDict, setLang, translate, type Key } from './i18n';

const CODES: ErrorCode[] = ['not_authenticated', 'unavailable', 'already_connected', 'already_pending', 'incoming_pending', 'cooldown', 'rate_limited', 'contact_info', 'not_found', 'forbidden', 'account_restricted', 'not_connected', 'invalid_message', 'invalid_credentials', 'email_not_confirmed', 'email_taken', 'weak_password', 'event_limit', 'board_limit', 'teamup_limit', 'team_full', 'event_full', 'circle_full', 'name_taken', 'expired', 'too_new', 'network', 'unknown', 'already_reported'];

describe('friendlyMessage languages', () => {
  beforeAll(async () => { await loadDict('kn'); });
  afterAll(() => setLang('en'));
  it('keeps the English keys equal to the built-in messages', () => {
    setLang('en');
    for (const c of CODES) expect(translate('en', `err.${c}` as Key)).toBe(friendlyMessage(new ApiError(c)));
  });
  it('answers in Kannada, and falls back to English for the rest', () => {
    setLang('kn');
    for (const c of CODES) expect(friendlyMessage(new ApiError(c)), c).toMatch(/[\u0C80-\u0CFF]/);
    expect(friendlyMessage(new ApiError('invalid_age'))).toBe('You must be 18 or older (max 60).');
  });
});
