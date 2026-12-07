import { beforeEach, describe, expect, it } from 'vitest';
import { activityLink, activityText, addActivity, clearActivity, loadActivity, markActivitySeen, loadSeen, MAX_ACTIVITY, parseActivity, recordActivity, filterActivity, recordOnce, unseenCount, agoText, type ActivityItem } from './activity';

const item = (id: string, kind: ActivityItem['kind'], person: string, at = '2026-11-26T10:00:00Z'): ActivityItem => ({ id, kind, person_id: person, name: person.toUpperCase(), at });
beforeEach(() => localStorage.clear());

describe('activity log', () => {
  it('keeps newest first, caps the list and collapses repeat messages from one person', () => {
    let l: ActivityItem[] = [];
    l = addActivity(l, item('1', 'message', 'a'));
    l = addActivity(l, item('2', 'request', 'b'));
    l = addActivity(l, item('3', 'message', 'a'));
    expect(l.map((x) => x.id)).toEqual(['3', '2']);
    for (let i = 0; i < 40; i++) l = addActivity(l, item(`r${i}`, 'request', `p${i}`));
    expect(l).toHaveLength(MAX_ACTIVITY);
    expect(l[0]!.id).toBe('r39');
  });
  it('rejects junk, counts unseen and words each kind', () => {
    expect(parseActivity('nope')).toEqual([]);
    expect(parseActivity(JSON.stringify([item('1', 'accept', 'a'), { id: 5 }, { ...item('2', 'request', 'b'), at: 'not a date' }]))).toHaveLength(1);
    const l = [item('1', 'request', 'a', '2026-11-26T12:00:00Z'), item('2', 'message', 'b', '2026-11-26T08:00:00Z')];
    expect(unseenCount(l, null)).toBe(2);
    expect(unseenCount(l, '2026-11-26T10:00:00Z')).toBe(1);
    expect(activityText(item('1', 'request', 'a'))).toBe('A sent you a request');
    expect(activityLink(item('1', 'message', 'a'))).toBe('/chat/a');
    expect(activityLink(item('1', 'accept', 'a'))).toBe('/u/a');
  });
  it('records polled notices and reminders once, even after a clear', () => {
    const n = [{ id: 'notice:1', kind: 'notice' as const, person_id: 'c1', name: 'Coding Club' }];
    recordOnce('u', n); recordOnce('u', n);
    expect(loadActivity('u')).toHaveLength(1);
    expect(activityLink(loadActivity('u')[0]!)).toBe('/circles/c1');
    expect(activityText(item('r', 'reminder', 'e'))).toBe('E is starting soon');
    expect(activityLink(item('r', 'reminder', 'e'))).toBe('/events/e');
    clearActivity('u'); recordOnce('u', n);
    expect(loadActivity('u')).toEqual([]);
  });
  it('filters by group', () => {
    const l = [item('1', 'request', 'a'), item('2', 'message', 'b'), item('3', 'notice', 'c'), item('4', 'reminder', 'e'), item('5', 'accept', 'f')];
    expect(filterActivity(l, 'all')).toHaveLength(5);
    expect(filterActivity(l, 'people').map((x) => x.id)).toEqual(['1', '5']);
    expect(filterActivity(l, 'campus').map((x) => x.id)).toEqual(['3', '4']);
  });
  it('words how long ago', () => {
    const now = Date.parse('2026-11-26T12:00:00Z');
    expect(agoText('2026-11-26T11:59:40Z', now)).toBe('just now');
    expect(agoText('2026-11-26T11:55:00Z', now)).toBe('5 min ago');
    expect(agoText('2026-11-26T09:00:00Z', now)).toBe('3 h ago');
    expect(agoText('2026-11-26T09:00:00Z', now, { now: 'अभी', min: '{n} मिनट', hour: '{n} घंटे पहले' })).toBe('3 घंटे पहले');
    expect(activityText(item('1', 'accept', 'a'), { request: 'r', accept: 'ने स्वीकार किया', message: 'm', notice: 'n', reminder: 'r' })).toBe('A ने स्वीकार किया');
  });
  it('records per user, marks seen and clears', () => {
    recordActivity('u1', { kind: 'request', person_id: 'p', name: 'Pri' });
    recordActivity('u2', { kind: 'accept', person_id: 'q', name: 'Qi' });
    expect(loadActivity('u1')).toHaveLength(1);
    expect(loadActivity('u2')[0]!.name).toBe('Qi');
    expect(loadSeen('u1')).toBeNull();
    markActivitySeen('u1');
    expect(loadSeen('u1')).not.toBeNull();
    clearActivity('u1');
    expect(loadActivity('u1')).toEqual([]);
    expect(loadActivity('u2')).toHaveLength(1);
  });
});
