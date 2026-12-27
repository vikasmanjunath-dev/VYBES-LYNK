import { beforeEach, describe, expect, it } from 'vitest';
import { addDismissed, loadDismissed, reasonChips, sharedWithMe } from './match';

describe('reasonChips', () => {
  const base = { shared_interests: [], shared_vibes: [], shared_circles: [], mutuals: 0, cross_branch: false, branch: 'ECE' };
  it('is empty when nothing is shared', () => expect(reasonChips(base)).toEqual([]));
  it('lists the most specific reason first and trims long lists', () => {
    const r = reasonChips({ ...base, shared_circles: ['Robo Hangout'], shared_interests: ['a', 'b', 'c'], shared_vibes: ['Chill'], mutuals: 2, cross_branch: true }, 'CSE');
    expect(r).toEqual(['Both in Robo Hangout', 'Both into a, b +1', 'Same vibe: Chill', '2 mutual connections', 'ECE meets CSE']);
  });
  it('singular mutual and no branch of mine', () => {
    expect(reasonChips({ ...base, mutuals: 1, cross_branch: true })).toEqual(['1 mutual connection', 'From ECE']);
  });
});
describe('sharedWithMe', () => {
  const me = { interests: ['chess', 'music'], vibes: ['Chill'] };
  it('null without a profile or overlap', () => {
    expect(sharedWithMe(null, { interests: ['chess'], vibes: [] })).toBeNull();
    expect(sharedWithMe(me, { interests: ['art'], vibes: ['Gym'] })).toBeNull();
  });
  it('describes interests and vibes', () => {
    expect(sharedWithMe(me, { interests: ['music', 'chess'], vibes: ['Chill'] })).toBe('You both like music, chess · same vibe: Chill');
    expect(sharedWithMe(me, { interests: [], vibes: ['Chill'] })).toBe('Same vibe: Chill');
  });
});
describe('dismissed (device-local)', () => {
  beforeEach(() => localStorage.clear());
  it('remembers per user and caps the list', () => {
    expect(loadDismissed('u1').size).toBe(0);
    addDismissed('u1', 'a'); addDismissed('u1', 'b');
    expect([...loadDismissed('u1')]).toEqual(['a', 'b']);
    expect(loadDismissed('u2').size).toBe(0);
    for (let i = 0; i < 250; i++) addDismissed('u1', `x${i}`);
    expect(loadDismissed('u1').size).toBe(200);
    expect(loadDismissed('u1').has('x249')).toBe(true);
  });
  it('survives broken storage', () => {
    localStorage.setItem('vl-suggest-dismissed:u3', '{not json');
    expect(loadDismissed('u3').size).toBe(0);
  });
});

import { matchBreakdown } from './match';
describe('matchBreakdown', () => {
  it('itemises with the server weights and caps, omitting zeros', () => {
    const parts = matchBreakdown({ shared_interests: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], shared_vibes: ['v'], shared_circles: ['C'], mutuals: 5, cross_branch: true, year: 2 }, 2);
    expect(Object.fromEntries(parts.map((p) => [p.key, p.points]))).toEqual({ interests: 15, vibes: 2, circles: 4, mutuals: 9, year: 1, cross: 2 });
    expect(parts.reduce((n, p) => n + p.points, 0)).toBe(33);
  });
  it('is empty when nothing is shared, and cross-branch needs shared tastes', () => {
    expect(matchBreakdown({ shared_interests: [], shared_vibes: [], shared_circles: [], mutuals: 0, cross_branch: true, year: 1 }, 3)).toEqual([]);
  });
});

describe('dismissed suggestions with stored data of the wrong shape', () => {
  it.each(['"abc"', '{"a":1}', 'null', '7', '[1,null,{}]', 'not json'])('reads %s as nobody dismissed', (raw) => {
    localStorage.setItem('vl-suggest-dismissed:me', raw);
    expect([...loadDismissed('me')]).toEqual([]);
    expect([...addDismissed('me', 'x')]).toEqual(['x']);
  });
});
