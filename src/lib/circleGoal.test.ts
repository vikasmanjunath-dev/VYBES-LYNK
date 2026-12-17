import { describe, expect, it } from 'vitest';
import { CIRCLE_GOAL, connectionsLeft } from './circleGoal';

describe('connectionsLeft', () => {
  it('counts down from the first connection to the goal, then goes quiet', () => {
    expect([0, 1, 2, 4, 5, 9].map(connectionsLeft)).toEqual([null, CIRCLE_GOAL - 1, CIRCLE_GOAL - 2, 1, null, null]);
  });
  it('is quiet for nonsense', () => { expect(connectionsLeft(-3)).toBeNull(); expect(connectionsLeft(NaN)).toBeNull(); expect(connectionsLeft(2.5)).toBeNull(); expect(connectionsLeft(Infinity)).toBeNull(); });
});
