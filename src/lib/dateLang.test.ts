import { afterEach, describe, expect, it } from 'vitest';
import { agoText } from './activity';
import { rideTime } from './boards';
import { dayHeading } from './calendar';
import { dayMark } from './dayLabel';
import { loadDict, resetLangCache } from './i18n';
import { describeFilters } from './filters';
import { deviceLocale } from './badgeText';
import { dayName, fmtRange } from './timetable';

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

describe('the timetable follows the app language', () => {
  it('keeps the English wording', () => {
    use('en');
    expect(dayName(0)).toBe('Mon'); expect(dayName(6)).toBe('Sun');
    expect(fmtRange({ start: 540, end: 750 })).toBe('9:00 AM to 12:30 PM');
  });
  it.each([['kn', KANNADA], ['hi', HINDI]] as const)('writes days and times in %s', (lang, script) => {
    use(lang);
    expect(dayName(0)).toMatch(script);
    expect(fmtRange({ start: 540, end: 750 })).not.toContain(' to ');
    expect(fmtRange({ start: 540, end: 750 })).toContain('–');
  });
});

describe('generated labels follow the app language', () => {
  it.each([['en', 'CSE · Year 2 · 18+ yrs'], ['hi', 'CSE · वर्ष 2 · 18+ साल'], ['kn', 'CSE · ವರ್ಷ 2 · 18+ ವರ್ಷ']] as const)('names a saved search in %s', async (lang, want) => {
    use(lang);
    await loadDict(lang);
    expect(describeFilters({ branch: 'CSE', year: 2, ageMin: 18 })).toBe(want);
  });
});
