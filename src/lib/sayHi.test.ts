import { describe, expect, it } from 'vitest';
import type { Connection } from './types';
import { recentConnections, SAY_HI_MAX } from './sayHi';

const NOW = Date.parse('2026-12-16T12:00:00Z');
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const conn = (id: string, updated_at: string, mine = true): Connection =>
  ({ id, requester_id: mine ? 'me' : id, receiver_id: mine ? id : 'me', status: 'accepted', created_at: updated_at, updated_at }) as Connection;

describe('recentConnections', () => {
  it('returns the other person, newest first, and drops anything older than a week', () => {
    const list = [conn('old', ago(8)), conn('b', ago(3)), conn('a', ago(1), false), conn('bad', 'not a date')];
    expect(recentConnections(list, 'me', NOW)).toEqual(['a', 'b']);
  });
  it(`never returns more than ${SAY_HI_MAX}`, () => {
    const list = ['a', 'b', 'c', 'd', 'e'].map((id, i) => conn(id, ago(i)));
    expect(recentConnections(list, 'me', NOW)).toEqual(['a', 'b', 'c']);
  });
  it('is empty with no connections', () => expect(recentConnections([], 'me', NOW)).toEqual([]));
});
