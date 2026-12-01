import { describe, expect, it } from 'vitest';
import { countActiveFilters, EMPTY_FILTERS, filterPeople } from './filters';
import type { Profile } from './types';

function p(id: string, over: Partial<Profile> = {}): Profile {
  return {
    id, full_name: `Person ${id}`, branch: 'CSE', course: 'B.E.', year: 2, age: 20, bio: '',
    avatar_url: null, interests: [], vibes: [], created_at: '2026-01-01T00:00:00Z', ...over,
  };
}

const people: Profile[] = [
  p('a', { full_name: 'Aarav Sharma', branch: 'CSE', year: 1, age: 18, interests: ['chess', 'music'], vibes: ['Chill', 'Coder'] }),
  p('b', { full_name: 'Bhavna Rao', branch: 'ECE', year: 3, age: 21, course: 'B.Tech', interests: ['music', 'football'], vibes: ['Gym'] }),
  p('c', { full_name: 'Chirag Patel', branch: 'ME', year: 4, age: 23, interests: [], vibes: [] }),
  p('d', { full_name: 'Diya Aarav-Nair', branch: 'CSE', year: 2, age: 19, interests: ['chess'], vibes: ['Chill'] }),
];
const ids = (list: Profile[]) => list.map((x) => x.id);

describe('filterPeople', () => {
  it('returns everyone for empty filters', () => {
    expect(ids(filterPeople(people, EMPTY_FILTERS))).toEqual(['a', 'b', 'c', 'd']);
  });
  it('matches a name fragment case-insensitively', () => {
    expect(ids(filterPeople(people, { query: 'AARAV' }))).toEqual(['a', 'd']);
    expect(ids(filterPeople(people, { query: '  rao ' }))).toEqual(['b']);
  });
  it('matches an exact USN only when it is provided, never a partial one', () => {
    const usn: Record<string, string> = { a: '1MS21CS001', b: '1MS21EC002' };
    const opts = { usnOf: (x: Profile) => usn[x.id] };
    expect(ids(filterPeople(people, { query: '1ms21ec002' }, opts))).toEqual(['b']);
    expect(ids(filterPeople(people, { query: '1MS21EC' }, opts))).toEqual([]);
    expect(ids(filterPeople(people, { query: '1MS21EC002' }))).toEqual([]); // no usnOf => USN hidden
  });
  it('filters by branch, course and year (exact)', () => {
    expect(ids(filterPeople(people, { branch: 'CSE' }))).toEqual(['a', 'd']);
    expect(ids(filterPeople(people, { course: 'B.Tech' }))).toEqual(['b']);
    expect(ids(filterPeople(people, { year: 4 }))).toEqual(['c']);
  });
  it('treats the age range as inclusive with optional ends', () => {
    expect(ids(filterPeople(people, { ageMin: 19, ageMax: 21 }))).toEqual(['b', 'd']);
    expect(ids(filterPeople(people, { ageMin: 21 }))).toEqual(['b', 'c']);
    expect(ids(filterPeople(people, { ageMax: 18 }))).toEqual(['a']);
  });
  it('excludes people who hide their age from any age filter', () => {
    const withHidden = [...people, p('e', { age: null })];
    expect(ids(filterPeople(withHidden, { ageMin: 18 }))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(filterPeople(withHidden, EMPTY_FILTERS))).toContain('e');
  });
  it('matches ANY selected interest / vibe', () => {
    expect(ids(filterPeople(people, { interests: ['music'] }))).toEqual(['a', 'b']);
    expect(ids(filterPeople(people, { interests: ['Football', 'Chess'] }))).toEqual(['a', 'b', 'd']);
    expect(ids(filterPeople(people, { vibes: ['Gym', 'Coder'] }))).toEqual(['a', 'b']);
  });
  it('combines different filters with AND', () => {
    expect(ids(filterPeople(people, { branch: 'CSE', interests: ['chess'], vibes: ['Coder'] }))).toEqual(['a']);
    expect(ids(filterPeople(people, { branch: 'ME', vibes: ['Chill'] }))).toEqual([]);
  });
  it('does not mutate the input', () => {
    const copy = [...people];
    filterPeople(people, { branch: 'CSE' });
    expect(people).toEqual(copy);
  });
});

describe('countActiveFilters', () => {
  it('counts each active group once', () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(countActiveFilters({ query: 'x', branch: 'CSE', ageMin: 18, ageMax: 20, vibes: ['Gym'] })).toBe(4);
  });
});

import { describeFilters, sanitizeFilters } from './filters';
describe('saved filter helpers', () => {
  it('sanitizeFilters drops junk and keeps valid values', () => {
    expect(sanitizeFilters(null)).toEqual(EMPTY_FILTERS);
    const f = sanitizeFilters({ query: 'a', branch: 'CSE', year: 2, ageMin: 'x', interests: ['m', 5, 'n'], vibes: 'no', evil: 1 });
    expect(f).toEqual({ ...EMPTY_FILTERS, query: 'a', branch: 'CSE', year: 2, interests: ['m', 'n'] });
    expect(sanitizeFilters({ interests: Array(20).fill('x') }).interests).toHaveLength(6);
  });
  it('describeFilters is short and readable', () => {
    expect(describeFilters({ ...EMPTY_FILTERS, branch: 'CSE', year: 2, interests: ['music'] })).toBe('CSE · Year 2 · music');
    expect(describeFilters({ ...EMPTY_FILTERS, query: 'x'.repeat(80) }).length).toBe(30);
  });
});
