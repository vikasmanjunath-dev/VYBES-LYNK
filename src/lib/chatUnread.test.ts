import { describe, expect, it } from 'vitest';
import { countNewAfter, firstUnreadId, firstUnreadInGroup } from './chatUnread';

const m = (id: string, sender_id: string, read_at: string | null) => ({ id, sender_id, read_at });

describe('firstUnreadId', () => {
  it('picks the oldest unread message from the other person only', () => {
    expect(firstUnreadId([m('1', 'b', 'x'), m('2', 'me', null), m('3', 'b', null), m('4', 'b', null)], 'b')).toBe('3');
    expect(firstUnreadId([m('1', 'b', 'x'), m('2', 'me', null)], 'b')).toBeNull();
  });
});

describe('firstUnreadInGroup', () => {
  const r = (id: string, mine = false) => ({ id, mine });
  it('counts back from the newest message of others', () => {
    const rows = [r('1'), r('2'), r('3', true), r('4')];
    expect(firstUnreadInGroup(rows, 2)).toBe('2');
    expect(firstUnreadInGroup(rows, 50)).toBe('1');
    expect(firstUnreadInGroup(rows, 0)).toBeNull();
    expect(firstUnreadInGroup([r('3', true)], 1)).toBeNull();
  });
});

describe('countNewAfter', () => {
  it('counts only messages from others after the last one seen', () => {
    const rows = [{ id: '1', theirs: true }, { id: '2', theirs: true }, { id: '3', theirs: false }, { id: '4', theirs: true }];
    expect(countNewAfter(rows, '1')).toBe(2);
    expect(countNewAfter(rows, '4')).toBe(0);
    expect(countNewAfter(rows, 'gone')).toBe(0);
  });
});
