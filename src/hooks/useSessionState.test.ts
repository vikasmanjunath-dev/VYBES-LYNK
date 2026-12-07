import { describe, expect, it } from 'vitest';
import { isOneOf, isOneOfOrNull, isSameShape } from './useSessionState';

describe('filter guards', () => {
  it('accept only listed values', () => {
    expect(isOneOf(['a', 'b'])('a')).toBe(true);
    expect(isOneOf(['a'])(null)).toBe(false);
    expect(isOneOfOrNull(['a'])(null)).toBe(true);
    expect(isOneOfOrNull(['a'])('z')).toBe(false);
  });
});

describe('isSameShape', () => {
  it('rejects stale or tampered drafts', () => {
    const ok = isSameShape({ title: '', days: '3' });
    expect(ok({ title: 'a', days: '1' })).toBe(true);
    expect(ok({ title: 'a' })).toBe(false);
    expect(ok({ title: 1, days: '1' })).toBe(false);
    expect(ok(null)).toBe(false);
  });
});
