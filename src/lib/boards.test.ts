import { describe, expect, it } from 'vitest';
import { expiryText, hasBoardErrors, kindLabel, postFacts, rideTime, validateBoardForm, type BoardForm } from './boards';
import { myReaction, reactionCounts, withMyReaction } from './reactions';
import type { ChatReaction } from './types';

const now = Date.UTC(2026, 10, 11, 12, 0, 0);
const base: BoardForm = { kind: 'lost', title: 'Blue umbrella', details: '', place: '', subject: '', when: '', days: '7' };
const DAY = 24 * 3600_000;

describe('validateBoardForm', () => {
  it('accepts a good post and flags each rule', () => {
    expect(hasBoardErrors(validateBoardForm(base, 2, now))).toBe(false);
    expect(validateBoardForm({ ...base, title: 'abc' }, 2, now).title).toBeTruthy();
    expect(validateBoardForm({ ...base, place: 'p'.repeat(41) }, 2, now).place).toBeTruthy();
    expect(validateBoardForm({ ...base, details: 'd'.repeat(401) }, 2, now).details).toBeTruthy();
    expect(validateBoardForm({ ...base, days: '0' }, 2, now).days).toBeTruthy();
    expect(validateBoardForm({ ...base, days: '31' }, 2, now).days).toBeTruthy();
    expect(validateBoardForm({ ...base, days: '2.5' }, 2, now).days).toBeTruthy();
  });
  it('needs a subject for notes and mentoring, limits it, and checks ride times', () => {
    expect(validateBoardForm({ ...base, kind: 'notes' }, 2, now).subject).toBeTruthy();
    expect(validateBoardForm({ ...base, kind: 'notes', subject: 'DBMS' }, 2, now).subject).toBeUndefined();
    expect(validateBoardForm({ ...base, kind: 'notes', subject: 's'.repeat(31) }, 2, now).subject).toBeTruthy();
    const ride = { ...base, kind: 'ride_need' as const };
    expect(validateBoardForm({ ...ride, when: new Date(now - 3 * 3600_000).toISOString() }, 2, now).when).toBeTruthy();
    expect(validateBoardForm({ ...ride, when: new Date(now + 31 * DAY).toISOString() }, 2, now).when).toBeTruthy();
    expect(validateBoardForm({ ...ride, when: 'nope' }, 2, now).when).toBeTruthy();
    expect(validateBoardForm({ ...ride, when: new Date(now + DAY).toISOString() }, 2, now).when).toBeUndefined();
  });
  it('mentor offers need year 3', () => {
    const f = { ...base, kind: 'mentor_offer' as const, subject: 'DSA' };
    expect(validateBoardForm(f, 2, now).kind).toBeTruthy();
    expect(validateBoardForm(f, 3, now).kind).toBeUndefined();
  });
});

describe('board text helpers', () => {
  it('formats expiry and facts', () => {
    expect(expiryText({ status: 'closed', expires_at: new Date(now + DAY).toISOString() }, now)).toBe('Closed');
    expect(expiryText({ status: 'expired', expires_at: new Date(now - DAY).toISOString() }, now)).toBe('Expired');
    expect(expiryText({ status: 'open', expires_at: new Date(now + 3.5 * DAY).toISOString() }, now)).toBe('Expires in 3 days');
    expect(expiryText({ status: 'open', expires_at: new Date(now + 1.2 * DAY).toISOString() }, now)).toBe('Expires in 1 day');
    expect(expiryText({ status: 'open', expires_at: new Date(now + 3600_000).toISOString() }, now)).toBe('Expires today');
    expect(rideTime(null)).toBe('');
    expect(rideTime('nope')).toBe('');
    expect(postFacts({ place: 'Gate', subject: 'DSA', when_at: null })).toEqual(['DSA', 'Gate']);
    expect(kindLabel('ride_offer')).toBe('Offering a ride');
    expect(kindLabel('zzz')).toBe('Post');
  });
});

describe('reactions helpers', () => {
  const rx: ChatReaction[] = [
    { message_id: 'm1', user_id: 'me', reaction: 'love' }, { message_id: 'm1', user_id: 'u2', reaction: 'love' }, { message_id: 'm1', user_id: 'u3', reaction: 'like' },
    { message_id: 'm2', user_id: 'u2', reaction: 'wow' },
  ];
  it('counts in the fixed order and marks mine', () => {
    expect(reactionCounts(rx, 'm1', 'me').map((c) => [c.reaction, c.count, c.mine])).toEqual([['like', 1, false], ['love', 2, true]]);
    expect(reactionCounts(rx, 'm3', 'me')).toEqual([]);
    expect(myReaction(rx, 'm1', 'me')).toBe('love');
    expect(myReaction(rx, 'm2', 'me')).toBeNull();
  });
  it('replaces or removes only my reaction', () => {
    expect(withMyReaction(rx, 'm1', 'me', 'wow').filter((r) => r.message_id === 'm1').map((r) => r.reaction).sort()).toEqual(['like', 'love', 'wow']);
    expect(withMyReaction(rx, 'm1', 'me', null)).toHaveLength(3);
    expect(withMyReaction(rx, 'm2', 'me', 'like')).toHaveLength(5);
  });
});
