import { describe, expect, it } from 'vitest';
import { applyState, kindLabel, placesLeft, placesText, statusBadge, timeLeft, validateTeamupDraft } from './teamups';

describe('team-up helpers', () => {
  it('kindLabel', () => { expect(kindLabel('study')).toBe('Study buddy'); expect(kindLabel('project')).toBe('Project team'); expect(kindLabel('x')).toBe('Post'); });
  it('validateTeamupDraft mirrors the server limits', () => {
    const ok = { title: 'DSA revision', details: '', subject: '', slots: 2 };
    expect(validateTeamupDraft(ok)).toEqual({});
    expect(validateTeamupDraft({ ...ok, title: 'abc' }).title).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, title: 'x'.repeat(81) }).title).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, title: ' \u200b  ' }).title).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, details: 'd'.repeat(401) }).details).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, subject: 's'.repeat(31) }).subject).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, slots: 0 }).slots).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, slots: 10 }).slots).toBeTruthy();
    expect(validateTeamupDraft({ ...ok, slots: 1.5 }).slots).toBeTruthy();
  });
  it('timeLeft', () => {
    const now = Date.UTC(2027, 0, 10, 12);
    expect(timeLeft(new Date(now - 1).toISOString(), now)).toBe('Ended');
    expect(timeLeft('garbage', now)).toBe('Ended');
    expect(timeLeft(new Date(now + 3600_000).toISOString(), now)).toBe('Ends today');
    expect(timeLeft(new Date(now + 86400_000 + 1).toISOString(), now)).toBe('2 days left');
    expect(timeLeft(new Date(now + 86400_000).toISOString(), now)).toBe('1 day left');
  });
  it('places', () => {
    expect(placesLeft({ slots: 3, accepted_count: 1 })).toBe(2);
    expect(placesLeft({ slots: 1, accepted_count: 2 })).toBe(0);
    expect(placesText({ slots: 1, accepted_count: 0 })).toBe('0 of 1 place taken');
    expect(placesText({ slots: 3, accepted_count: 2 })).toBe('2 of 3 places taken');
  });
  it('applyState and statusBadge cover every case', () => {
    const t = { is_mine: false, status: 'open' as const, my_response: null, pending_count: null };
    expect(applyState(t)).toBe('can_apply');
    expect(applyState({ ...t, is_mine: true })).toBe('mine');
    expect(applyState({ ...t, my_response: 'pending' })).toBe('pending');
    expect(applyState({ ...t, my_response: 'accepted' })).toBe('accepted');
    expect(applyState({ ...t, my_response: 'declined' })).toBe('declined');
    expect(applyState({ ...t, my_response: 'withdrawn' })).toBe('can_apply');
    expect(applyState({ ...t, status: 'filled' })).toBe('full');
    expect(applyState({ ...t, status: 'closed' })).toBe('ended');
    expect(applyState({ ...t, status: 'expired' })).toBe('ended');
    expect(statusBadge(t)).toBeNull();
    expect(statusBadge({ ...t, is_mine: true, pending_count: 2 })).toBe('2 waiting');
    expect(statusBadge({ ...t, is_mine: true })).toBe('You posted');
    expect(statusBadge({ ...t, is_mine: true, status: 'closed' })).toBe('Closed');
    expect(statusBadge({ ...t, is_mine: true, status: 'expired' })).toBe('Ended');
    expect(statusBadge({ ...t, is_mine: true, status: 'filled' })).toBe('Team full');
    expect(statusBadge({ ...t, my_response: 'accepted' })).toBe("You're in");
    expect(statusBadge({ ...t, my_response: 'pending' })).toBe('Waiting');
    expect(statusBadge({ ...t, my_response: 'declined' })).toBe('Not this time');
    expect(statusBadge({ ...t, status: 'filled' })).toBe('Team full');
  });
});
