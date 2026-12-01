import { beforeEach, describe, expect, it } from 'vitest';
import { addRecent, loadRecent, MAX_RECENT, parseRecent, saveRecent } from './recent';

beforeEach(() => localStorage.clear());

describe('recent searches', () => {
  it('puts the newest first, de-duplicates ignoring case, and caps the list', () => {
    let l: string[] = [];
    for (const q of ['Ananya', 'robotics', 'Diya', 'ananya', 'Vihaan', 'Aarav', 'Meera']) l = addRecent(l, q);
    expect(l).toEqual(['Meera', 'Aarav', 'Vihaan', 'ananya', 'Diya']);
    expect(l).toHaveLength(MAX_RECENT);
  });
  it('ignores too short, too long and USN-like queries, and tidies spaces', () => {
    expect(addRecent([], 'a')).toEqual([]);
    expect(addRecent([], 'x'.repeat(41))).toEqual([]);
    expect(addRecent([], '1DT24CS324')).toEqual([]);
    expect(addRecent([], '1dt 24 cs 324')).toEqual([]);
    expect(addRecent([], '  Dr   Rao ')).toEqual(['Dr Rao']);
  });
  it('survives junk storage and is kept per user', () => {
    expect(parseRecent('not json')).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["ok name", 5, "x"]')).toEqual(['ok name']);
    saveRecent('u1', ['Ananya']); saveRecent('u2', ['Diya']);
    expect(loadRecent('u1')).toEqual(['Ananya']);
    saveRecent('u1', []);
    expect(loadRecent('u1')).toEqual([]);
    expect(loadRecent('u2')).toEqual(['Diya']);
  });
});
