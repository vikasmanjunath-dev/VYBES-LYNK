import { describe, expect, it } from 'vitest';
import { badgesFor, EMPTY_MILESTONES } from './badges';

const earned = (f: Partial<typeof EMPTY_MILESTONES>) => badgesFor({ ...EMPTY_MILESTONES, ...f }).filter((b) => b.earned).map((b) => b.id);

describe('milestone badges', () => {
  it('start with nothing earned', () => expect(earned({})).toEqual([]));
  it('connection tiers stack', () => {
    expect(earned({ connections: 1 })).toEqual(['first']);
    expect(earned({ connections: 5 })).toEqual(['first', 'five']);
    expect(earned({ connections: 30 })).toEqual(['first', 'five', 'connector', 'campus']);
  });
  it('circles, events, hosting and flags', () => {
    expect(earned({ circles: 3 })).toEqual(['joiner', 'regular']);
    expect(earned({ going: 1, checked_in: 5 })).toEqual(['goer', 'checkin', 'loyal']);
    expect(earned({ hosted: 3 })).toEqual(['host', 'host3']);
    expect(earned({ vibe_done: true, verified: true, filled: true })).toEqual(['verified', 'filled', 'vibe']);
  });
  it('locked count badges show capped progress', () => {
    const b = badgesFor({ ...EMPTY_MILESTONES, connections: 3 }).find((x) => x.id === 'connector')!;
    expect(b.earned).toBe(false);
    expect(b.progress).toEqual({ have: 3, need: 15 });
    expect(badgesFor({ ...EMPTY_MILESTONES, connections: 99 }).find((x) => x.id === 'campus')!.progress).toEqual({ have: 30, need: 30 });
  });
});
