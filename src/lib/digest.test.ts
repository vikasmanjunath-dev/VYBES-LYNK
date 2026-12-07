import { beforeEach, describe, expect, it } from 'vitest';
import { buildDigest, digestSeen, markDigestSeen, weekKey } from './digest';

const DAY = 86400_000;
const NOW = new Date('2026-11-11T10:00:00Z').getTime();
beforeEach(() => localStorage.clear());

describe('weekKey', () => {
  it('follows ISO weeks across year boundaries', () => {
    const cases: [string, string][] = [['2026-11-11', '2026-W46'], ['2026-01-01', '2026-W01'], ['2025-12-29', '2026-W01'], ['2024-12-30', '2025-W01'],
      ['2021-01-03', '2020-W53'], ['2026-12-31', '2026-W53'], ['2027-01-03', '2026-W53'], ['2027-01-04', '2027-W01']];
    for (const [d, k] of cases) expect(weekKey(new Date(`${d}T12:00:00`))).toBe(k);
  });
  it('Sunday belongs to the week that started on the Monday before', () => {
    expect(weekKey(new Date('2026-11-15T12:00:00'))).toBe(weekKey(new Date('2026-11-09T12:00:00')));
    expect(weekKey(new Date('2026-11-16T12:00:00'))).not.toBe(weekKey(new Date('2026-11-15T12:00:00')));
  });
});

describe('buildDigest', () => {
  const base = { now: NOW, me: 'me', connections: [], unread: {}, events: [], pendingAnswers: 0 };
  const conn = (o: Record<string, unknown>) => ({ status: 'accepted', requester_id: 'me', receiver_id: 'x', updated_at: new Date(NOW - DAY).toISOString(), ...o }) as never;
  const ev = (o: Record<string, unknown>) => ({ id: 'e1', title: 'Open mic', phase: 'upcoming', starts_at: new Date(NOW + DAY).toISOString(), my_rsvp: 'going', friends_going: 0, ...o }) as never;
  it('is empty when there is nothing to say', () => expect(buildDigest(base)).toEqual([]));
  it('counts waiting requests, unread, new connections, events and team-up answers', () => {
    const items = buildDigest({
      ...base,
      connections: [conn({ status: 'pending', requester_id: 'a', receiver_id: 'me' }), conn({ status: 'pending', requester_id: 'b', receiver_id: 'me' }), conn({}), conn({ updated_at: new Date(NOW - 9 * DAY).toISOString() }),
        conn({ status: 'pending', requester_id: 'me', receiver_id: 'z' })],
      unread: { a: 2, b: 1 },
      events: [ev({}), ev({ id: 'e2', title: 'Hack night', friends_going: 2, starts_at: new Date(NOW + 2 * DAY).toISOString() }), ev({ id: 'e3', title: 'Quiz' })],
      pendingAnswers: 3,
    });
    expect(items.map((i) => i.id)).toEqual(['requests', 'unread', 'new', 'events', 'answers']);
    expect(items[0]!.text).toBe('2 people want to connect with you.');
    expect(items[1]!.text).toBe('3 unread messages waiting.');
    expect(items[2]!.text).toBe('You made 1 new connection this week.');
    expect(items[3]!.text).toBe("3 events you're going to this week: Open mic, Quiz and 1 more (2 friends going too).");
    expect(items[4]!.text).toBe('3 people have answered your team-up posts.');
  });
  it('singular wording, and events only when going, upcoming and within 7 days', () => {
    const one = buildDigest({ ...base, connections: [conn({ status: 'pending', requester_id: 'a', receiver_id: 'me' })], unread: { a: 1 }, pendingAnswers: 1, events: [ev({})] });
    expect(one.map((i) => i.text)).toEqual(['1 person wants to connect with you.', '1 unread message waiting.', "1 event you're going to this week: Open mic.", '1 person has answered your team-up posts.']);
    const none = buildDigest({ ...base, events: [ev({ my_rsvp: 'interested' }), ev({ phase: 'ended' }), ev({ phase: 'cancelled' }), ev({ starts_at: new Date(NOW + 8 * DAY).toISOString() })] });
    expect(none).toEqual([]);
  });
  it('speaks the chosen language and keeps odd event titles literal', () => {
    const odd = buildDigest({ ...base, events: [ev({ title: 'Win $& {n}' })] });
    expect(odd[0]!.text).toBe("1 event you're going to this week: Win $& {n}.");
    const hi = buildDigest({ ...base, pendingAnswers: 2 }, (k) => (k === 'wd.ansN' ? '{n} जवाब' : k));
    expect(hi[0]!.text).toBe('2 जवाब');
  });
  it('a connection dated in the future is not "this week"', () => {
    expect(buildDigest({ ...base, connections: [conn({ updated_at: new Date(NOW + DAY).toISOString() })] })).toEqual([]);
  });
});

describe('seen flag', () => {
  it('is per user and per week', () => {
    const wed = new Date('2026-11-11T12:00:00'); const nextMon = new Date('2026-11-16T12:00:00');
    expect(digestSeen('u1', wed)).toBe(false);
    markDigestSeen('u1', wed);
    expect(digestSeen('u1', wed)).toBe(true);
    expect(digestSeen('u1', new Date('2026-11-15T12:00:00'))).toBe(true);
    expect(digestSeen('u1', nextMon)).toBe(false);
    expect(digestSeen('u2', wed)).toBe(false);
  });
});
