import { describe, expect, it } from 'vitest';
import { computeSuggestions, scoreOf, type MatchDb, type MatchUser } from './demoMatch';

const u = (id: string, o: Partial<MatchUser> = {}): MatchUser => ({
  id, full_name: id, branch: 'CSE', course: 'B.E.', year: 2, age: 20, show_age: true, bio: '', avatar_url: null, interests: [], vibes: [], created_at: '2027-01-01', ...o,
});
const env = (blocked: [string, string][] = [], restricted: string[] = []) => ({
  isBlockedPair: (a: string, b: string) => blocked.some(([x, y]) => (x === a && y === b) || (x === b && y === a)),
  isRestricted: (id: string) => restricted.includes(id),
});
const db = (users: MatchUser[], extra: Partial<MatchDb> = {}): MatchDb => ({ users, connections: [], circles: [], circleMembers: [], ...extra });

describe('computeSuggestions (mirror of suggested_people)', () => {
  const me = u('me', { interests: ['robotics', 'chess', 'music'], vibes: ['Chill'] });

  it('ranks by what is shared and names the facts', () => {
    const eli = u('eli', { branch: 'ECE', interests: ['robotics', 'music', 'anime'], vibes: ['Chill', 'Night Owl'] });
    const sam = u('sam', { interests: ['chess'] });
    const r = computeSuggestions(db([me, eli, sam]), 'me', env());
    expect(r.map((s) => s.id)).toEqual(['eli', 'sam']);
    expect(r[0]).toMatchObject({ shared_interests: ['music', 'robotics'], shared_vibes: ['Chill'], cross_branch: true, score: 3 * 2 + 2 + 1 + 2 });
    expect(r[1]).toMatchObject({ score: 3 + 1, cross_branch: false });
  });
  it('excludes self, nothing-in-common, blocked, restricted and anyone with a connection row', () => {
    const users = [me, u('none', { year: 2 }), u('blk', { interests: ['chess'] }), u('sus', { interests: ['chess'] }), u('pend', { interests: ['chess'] }), u('dec', { interests: ['chess'] }), u('ok', { interests: ['chess'] })];
    const connections = [{ requester_id: 'pend', receiver_id: 'me', status: 'pending' }, { requester_id: 'me', receiver_id: 'dec', status: 'declined' }];
    expect(computeSuggestions(db(users, { connections }), 'me', env([['me', 'blk']], ['sus'])).map((s) => s.id)).toEqual(['ok']);
  });
  it('counts a shared active circle (not a hidden one) and mutual friends (not blocked/restricted ones)', () => {
    const users = [me, u('cal'), u('mo'), u('fran'), u('ghost')];
    const circles = [{ id: 'c1', name: 'Robo Hangout', status: 'active' as const }, { id: 'c2', name: 'Secret', status: 'hidden' as const }];
    const circleMembers = [{ circle_id: 'c1', user_id: 'me' }, { circle_id: 'c1', user_id: 'cal' }, { circle_id: 'c2', user_id: 'me' }, { circle_id: 'c2', user_id: 'ghost' }];
    const connections = [
      { requester_id: 'fran', receiver_id: 'me', status: 'accepted' }, { requester_id: 'fran', receiver_id: 'mo', status: 'accepted' },
    ];
    const r = computeSuggestions(db(users, { circles, circleMembers, connections }), 'me', env());
    expect(r.map((s) => [s.id, s.score, s.shared_circles, s.mutuals])).toEqual([['cal', 5, ['Robo Hangout'], 0], ['mo', 4, [], 1]]);
    // a restricted friend no longer counts as a mutual
    expect(computeSuggestions(db(users, { circles, circleMembers, connections }), 'me', env([], ['fran'])).map((s) => s.id)).toEqual(['cal']);
  });
  it('hides age when the person hides it, caps limit/offset, and is stable within a day', () => {
    const many = Array.from({ length: 30 }, (_, i) => u(`p${String(i).padStart(2, '0')}`, { interests: ['chess'], show_age: false }));
    const d = db([me, ...many]);
    const a = computeSuggestions(d, 'me', env(), 500, 0, '2027-01-01');
    expect(a).toHaveLength(20);
    expect(a[0]!.age).toBeNull();
    expect(computeSuggestions(d, 'me', env(), 20, 0, '2027-01-01').map((s) => s.id)).toEqual(a.map((s) => s.id));
    expect(computeSuggestions(d, 'me', env(), 20, 0, '2027-01-02').map((s) => s.id)).not.toEqual(a.map((s) => s.id));
    expect(computeSuggestions(d, 'me', env(), 10, 41)).toEqual([]);
    expect(computeSuggestions(d, 'me', env(), 20, 20)).toHaveLength(10);
    expect(computeSuggestions(db([]), 'me', env())).toEqual([]);
  });
  it('scoreOf caps each factor like the SQL does', () => {
    const base = { shared_interests: [], shared_vibes: [], shared_circles: [], mutuals: 0, cross_branch: false, sameYear: false };
    expect(scoreOf({ ...base, shared_interests: Array(9).fill('x') })).toBe(15);
    expect(scoreOf({ ...base, shared_vibes: Array(5).fill('x') })).toBe(6);
    expect(scoreOf({ ...base, mutuals: 9 })).toBe(9);
  });
});
