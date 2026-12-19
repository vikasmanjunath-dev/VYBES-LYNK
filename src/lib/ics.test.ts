import { describe, expect, it } from 'vitest';
import { eventsToIcs } from './ics';

describe('eventsToIcs', () => {
  const e = { id: 'e1', title: 'Hack; night, 2026', description: 'Line1\nLine2', venue: 'Block A', starts_at: '2026-12-01T10:00:00.000Z', ends_at: null };
  it('builds a valid calendar with escaped text and a default 1h length', () => {
    const s = eventsToIcs([e], new Date('2026-11-01T00:00:00Z'));
    expect(s).toContain('BEGIN:VCALENDAR');
    expect(s).toContain('SUMMARY:Hack\\; night\\, 2026');
    expect(s).toContain('DTSTART:20261201T100000Z');
    expect(s).toContain('DTEND:20261201T110000Z');
    expect(s).toContain('DESCRIPTION:Line1\\nLine2');
    expect(s.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('folds long non-ASCII text by bytes without cutting a character, and keeps it intact', () => {
    const title = 'ಕನ್ನಡ ಹಬ್ಬ 🎉'.repeat(12);
    const s = eventsToIcs([{ ...e, title }]);
    for (const line of s.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(s.replace(/\r\n /g, '')).toContain(`SUMMARY:${title}`);
  });
  it('a lone carriage return cannot add a calendar line', () => {
    expect(eventsToIcs([{ ...e, title: 'x\rATTENDEE:evil' }])).toContain('SUMMARY:x\\nATTENDEE:evil');
  });
  it('skips events with a bad date', () => {
    expect(eventsToIcs([{ ...e, starts_at: 'nope' }])).not.toContain('VEVENT');
  });
});

describe('eventsToIcs RSVP', () => {
  const base = { title: 'T', description: '', venue: 'V', starts_at: '2026-12-20T10:00:00Z', ends_at: null };
  it('marks interested and waitlisted as tentative, going as confirmed, and never drops an event', () => {
    const out = eventsToIcs([{ ...base, id: 'a', my_rsvp: 'going' }, { ...base, id: 'b', my_rsvp: 'interested' }, { ...base, id: 'c', my_rsvp: 'waitlist' }]);
    expect(out.match(/STATUS:CONFIRMED/g)).toHaveLength(1);
    expect(out.match(/STATUS:TENTATIVE/g)).toHaveLength(2);
    expect(out).toContain('c@vybes-lynk');
  });
});

describe('eventsToIcs edges', () => {
  const base = { id: 'x', title: 'T', description: '', venue: 'V', starts_at: '2026-12-20T10:00:00Z' };
  it('repairs an end at or before the start', () => {
    expect(eventsToIcs([{ ...base, ends_at: '2026-12-20T09:00:00Z' }])).toContain('DTEND:20261220T110000Z');
  });
  it('uses the given reminder text, escaped', () => {
    expect(eventsToIcs([{ ...base, ends_at: null }], new Date(), 'Starts, soon')).toContain('DESCRIPTION:Starts\\, soon');
  });
});
