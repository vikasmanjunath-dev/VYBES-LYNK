import { describe, expect, it } from 'vitest';
import { filterMembers } from './circles';

describe('filterMembers', () => {
  const list = [{ full_name: 'Diya Rao', branch: 'CSE' }, { full_name: 'Vihaan Menon', branch: 'ECE' }];
  it('matches name or branch, ignoring case and spaces', () => {
    expect(filterMembers(list, '  diya ')).toHaveLength(1);
    expect(filterMembers(list, 'ece')[0]!.full_name).toBe('Vihaan Menon');
    expect(filterMembers(list, '')).toBe(list);
    expect(filterMembers(list, 'zz')).toEqual([]);
  });
});
