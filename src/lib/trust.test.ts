import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_NOTIFY, DEFAULT_QUIET, loadNotify, notifyAllowed, parseNotify, saveNotify, icebreakers, inQuietHours, loadQuiet, mutualText, parseQuiet, profileBadges, quietNow, saveQuiet } from './trust';

const NOW = new Date('2026-11-11T10:00:00Z').getTime();
const at = (h: number, m = 0) => new Date(2026, 10, 11, h, m);
beforeEach(() => localStorage.clear());

describe('profileBadges', () => {
  const p = (o: Record<string, unknown> = {}) => ({ created_at: new Date(NOW - 5 * 86400_000).toISOString(), bio: '', interests: [] as string[], vibes: [] as string[], ...o });
  it('new vs member since, and profile filled in', () => {
    expect(profileBadges(p(), NOW)).toEqual(['New this month']);
    expect(profileBadges(p({ created_at: new Date(NOW - 90 * 86400_000).toISOString() }), NOW)[0]).toMatch(/^Member since /);
    expect(profileBadges(p({ bio: 'hi', interests: ['a', 'b', 'c'], vibes: ['Chill'] }), NOW)).toEqual(['New this month', 'Profile filled in']);
    expect(profileBadges(p({ bio: 'hi', interests: ['a', 'b'], vibes: ['Chill'] }), NOW)).toEqual(['New this month']);
    expect(profileBadges(p({ created_at: 'junk' }), NOW)).toEqual([]);
  });
});

describe('mutualText', () => {
  const m = (names: string[], total = names.length) => ({ total, people: names.map((n, i) => ({ user_id: `u${i}`, full_name: n, avatar_url: null })) });
  it('words the list', () => {
    expect(mutualText(m([]))).toBeNull();
    expect(mutualText(m(['Fay Friend']))).toBe('1 mutual connection: Fay');
    expect(mutualText(m(['Fay Friend', 'Gus G']))).toBe('2 mutual connections: Fay and Gus');
    expect(mutualText(m(['Fay F', 'Gus G', 'Al B'], 3))).toBe('3 mutual connections: Fay, Gus and Al');
    expect(mutualText(m(['Fay F', 'Gus G', 'Al B'], 7))).toBe('7 mutual connections: Fay, Gus and Al and 4 more');
  });
});

describe('icebreakers', () => {
  const a = { id: 'a', interests: ['chess', 'robotics'], vibes: ['Chill', 'Gamer'] };
  const b = { id: 'b', interests: ['chess', 'robotics', 'jazz'], vibes: ['Gamer'] };
  it('uses what is shared first, then generic lines, stable for a pair', () => {
    const x = icebreakers(a, b);
    expect(x).toHaveLength(3);
    expect(x.slice(0, 2)).toEqual(['What got you into chess?', 'What got you into robotics?']);
    expect(x[2]).toContain('Gamer vibe');
    expect(icebreakers(a, b)).toEqual(x);
  });
  it('falls back to generic lines without a profile or overlap, never repeating', () => {
    const none = icebreakers(null, undefined);
    expect(new Set(none).size).toBe(3);
    const noOverlap = icebreakers({ id: 'a', interests: ['x'], vibes: [] }, { id: 'b', interests: ['y'], vibes: ['Gym'] });
    expect(noOverlap).toHaveLength(3);
    expect(icebreakers(a, b, 1)).toHaveLength(1);
    expect(icebreakers(a, b, 9).length).toBeLessThanOrEqual(5);
  });
});

describe('quiet hours', () => {
  const q = (on: boolean, start: string, end: string) => ({ on, start, end });
  it('wraps midnight, is start-inclusive / end-exclusive, and off means never', () => {
    expect(inQuietHours(q(true, '22:00', '07:00'), at(23))).toBe(true);
    expect(inQuietHours(q(true, '22:00', '07:00'), at(3))).toBe(true);
    expect(inQuietHours(q(true, '22:00', '07:00'), at(22, 0))).toBe(true);
    expect(inQuietHours(q(true, '22:00', '07:00'), at(7, 0))).toBe(false);
    expect(inQuietHours(q(true, '22:00', '07:00'), at(12))).toBe(false);
    expect(inQuietHours(q(true, '13:00', '15:00'), at(14))).toBe(true);
    expect(inQuietHours(q(true, '13:00', '15:00'), at(15))).toBe(false);
    expect(inQuietHours(q(true, '09:00', '09:00'), at(9))).toBe(false);
    expect(inQuietHours(q(false, '00:00', '23:59'), at(5))).toBe(false);
  });
  it('parses defensively and persists per user', () => {
    expect(parseQuiet(null)).toEqual(DEFAULT_QUIET);
    expect(parseQuiet('nope')).toEqual(DEFAULT_QUIET);
    expect(parseQuiet('{"on":true,"start":"25:00","end":"06:30"}')).toEqual({ on: true, start: '22:00', end: '06:30' });
    expect(parseQuiet('{"on":"yes"}').on).toBe(false);
    saveQuiet('u1', q(true, '00:00', '23:59'));
    expect(loadQuiet('u1').on).toBe(true);
    expect(loadQuiet('u2')).toEqual(DEFAULT_QUIET);
    expect(quietNow('u1', at(5))).toBe(true);
    expect(quietNow('u2', at(5))).toBe(false);
  });
});

describe('notification types', () => {
  beforeEach(() => localStorage.clear());
  it('defaults to everything on and survives bad data', () => {
    expect(parseNotify(null)).toEqual(DEFAULT_NOTIFY);
    expect(parseNotify('{bad')).toEqual(DEFAULT_NOTIFY);
    expect(parseNotify('{"messages":false,"requests":"x"}')).toEqual({ requests: true, accepts: true, messages: false });
  });
  it('is stored per user and gates each kind', () => {
    saveNotify('u1', { requests: false, accepts: true, messages: true });
    expect(notifyAllowed('u1', 'requests')).toBe(false);
    expect(notifyAllowed('u1', 'messages')).toBe(true);
    expect(loadNotify('u2')).toEqual(DEFAULT_NOTIFY);
  });
});
