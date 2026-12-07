import { describe, expect, it } from 'vitest';
import { docProblems } from './docs-check.mjs';

describe('docProblems', () => {
  const base = { migrations: ['20261124000000_a.sql'], tests: ['p1.sql'], checklist: '20261124000000_a.sql', runner: '$PSQL < p1.sql' };
  it('passes when docs match', () => expect(docProblems(base)).toEqual([]));
  it('names each stale doc', () => expect(docProblems({ ...base, checklist: '', runner: '' })).toHaveLength(2));
});
