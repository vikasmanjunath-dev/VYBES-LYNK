import { afterEach, describe, expect, it } from 'vitest';
import { agoText } from './activity';
import { rideTime } from './boards';
import { dayHeading } from './calendar';
import { dayMark } from './dayLabel';
import { resetLangCache } from './i18n';
import { deviceLocale } from './badgeText';

const use = (l: string) => { localStorage.setItem('vl-lang', l); resetLangCache(); };
afterEach(() => { localStorage.clear(); resetLangCache(); });
const KANNADA = /[\u0C80-\u0CFF]/, HINDI = /[\u0900-\u097F]/;
const OLD = '2026-03-09T10:00:00Z', NOW = new Date('2026-12-25T10:00:00Z');

describe('dates follow the app language', () => {
  it('keeps the English default per caller', () => {
    use('en');
    expect(deviceLocale()).toBeUndefined();
  });
  it.each([['kn', KANNADA], ['hi', HINDI]] as const)('writes dates in %s', (lang, script) => {
    use(lang);
    expect(deviceLocale()).toBe(`${lang}-IN`);
    expect(dayHeading(OLD, { today: 't', tomorrow: 'm' }, NOW)).toMatch(script);
    expect(dayMark(OLD, undefined, { today: 't', yesterday: 'y' }, NOW)).toMatch(script);
    expect(agoText(OLD, NOW.getTime())).toMatch(script);
    expect(rideTime(OLD)).toMatch(script);
  });
});
