import { beforeEach, describe, expect, it } from 'vitest';
import { completeness, dismissNudge, missingSteps, nudgeDismissed } from './completeness';

const full = { avatar_url: 'x', bio: 'I build things and play football on weekends', interests: ['a', 'b', 'c'], vibes: ['chill'] };
beforeEach(() => localStorage.clear());

describe('profile completeness', () => {
  it('lists what is missing in suggested order', () => {
    expect(missingSteps(full)).toEqual([]);
    expect(missingSteps({ avatar_url: null, bio: 'short', interests: ['a'], vibes: [] })).toEqual(['photo', 'bio', 'interests', 'vibes']);
    expect(missingSteps({ ...full, bio: '   too short   ' })).toEqual(['bio']);
    expect(missingSteps({ ...full, interests: ['a', 'b'] })).toEqual(['interests']);
  });
  it('scores in quarters', () => {
    expect(completeness(full)).toBe(100);
    expect(completeness({ ...full, avatar_url: null })).toBe(75);
    expect(completeness({ avatar_url: null, bio: '', interests: [], vibes: [] })).toBe(0);
  });
  it('remembers a dismissal per person', () => {
    expect(nudgeDismissed('u1')).toBe(false);
    dismissNudge('u1');
    expect(nudgeDismissed('u1')).toBe(true);
    expect(nudgeDismissed('u2')).toBe(false);
  });
});
