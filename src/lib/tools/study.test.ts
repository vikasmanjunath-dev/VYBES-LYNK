import { describe, expect, it } from 'vitest';
import { canSkip, mustAttend, pct } from './attendance';
import { daysUntil } from './dates';
import { cgpa, neededSgpa, sgpa, vtuPercent } from './gpa';
import { gradeFor, seeNeeded } from './marks';
import { covered } from './syllabus';

describe('S01 attendance', () => {
  it('counts skips and classes needed', () => {
    expect([canSkip(8, 10, 75), canSkip(9, 10, 75), mustAttend(5, 10, 75), pct(0, 0), mustAttend(5, 10, 100)]).toEqual([0, 2, 10, 100, 490]);
  });
});
describe('S02 marks', () => {
  it('needs SEE marks or says no', () => {
    expect([seeNeeded(30, 40), seeNeeded(39, 90), seeNeeded(19, 40), gradeFor(72)]).toEqual([35, null, null, ['A', 8]]);
  });
});
describe('S03 gpa', () => {
  it('weights by credits', () => {
    expect(sgpa([{ credits: 4, points: 9 }, { credits: 3, points: 8 }])).toBe(8.57);
    expect([sgpa([]), vtuPercent(8), cgpa([{ sgpa: 8, credits: 20 }])]).toEqual([null, 72.5, 8]);
    expect(neededSgpa([{ sgpa: 6, credits: 100 }], 9, 10)).toBeNull();
    expect(neededSgpa([{ sgpa: 9, credits: 100 }], 7, 10)).toBe(0);
  });
});
describe('S04 dates', () => {
  it('counts local calendar days', () => {
    const late = new Date(2026, 11, 31, 23, 50);
    expect([daysUntil('2026-12-31', late), daysUntil('2027-01-01', late), daysUntil('2026-12-30', late)]).toEqual([0, 1, -1]);
  });
});
describe('S05 syllabus', () => {
  it('is a percentage', () => {
    expect([covered([{ done: true }, { done: true }, { done: false }, { done: false }, { done: false }]), covered([])]).toEqual([40, 0]);
  });
});
