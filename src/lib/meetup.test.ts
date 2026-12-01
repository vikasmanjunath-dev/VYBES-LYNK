import { beforeEach, describe, expect, it } from 'vitest';
import { composeMeetupMessage, composeSafeMessage, firstName, meetupProblem, noteShare, sharesToday, MEETUP_DAILY_LIMIT } from './meetup';

describe('meetup safety share', () => {
  beforeEach(() => localStorage.clear());
  const now = new Date('2026-11-19T10:00:00+05:30');

  it('composes a note with first name, place and a return time, and nothing identifying', () => {
    const m = composeMeetupMessage({ otherName: 'Ananya  Kulkarni', place: 'Library cafe, DSATM', windowMins: 120, now });
    expect(m).toContain('meeting Ananya (met through Vybes Lynk) at Library cafe, DSATM');
    expect(m).toContain('back by 12:00 pm');
    expect(m).not.toContain('Kulkarni');
    expect(m).not.toMatch(/\d{10}|@|1DT|usn/i);
  });
  it('falls back when the name is empty and strips hidden characters', () => {
    expect(firstName('‮Isha​ Rao')).toBe('Isha');
    expect(composeMeetupMessage({ otherName: '', place: 'Main gate', windowMins: 30, now })).toContain('a friend from college');
  });
  it('refuses a place that is empty, long or carries contact details', () => {
    expect(meetupProblem(' a ')).toBe('place_short');
    expect(meetupProblem('x'.repeat(81))).toBe('place_long');
    for (const bad of ['call 9876543210', 'meet.me@x', 'http://x.co', 'my.site.com', '1DT22CS0012345', 'with 1dt22cs001']) expect(meetupProblem(bad)).toBe('place_contact');
    expect(meetupProblem('Cafe near Udayapura metro')).toBeNull();
  });
  it('counts shares per user per day for the 3-a-day courtesy limit', () => {
    expect(sharesToday('u1', now)).toBe(0);
    for (let i = 0; i < MEETUP_DAILY_LIMIT; i++) noteShare('u1', now);
    expect(sharesToday('u1', now)).toBe(MEETUP_DAILY_LIMIT);
    expect(sharesToday('u2', now)).toBe(0);
    expect(sharesToday('u1', new Date('2026-11-20T10:00:00+05:30'))).toBe(0);
  });
  it('has a safe-arrival note', () => { expect(composeSafeMessage()).toMatch(/safe/); });
});
