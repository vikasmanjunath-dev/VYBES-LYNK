import { describe, expect, it } from 'vitest';
import { returnPath } from './returnTo';

describe('returnPath', () => {
  it('goes back to the page that was asked for', () => {
    expect(returnPath({ from: '/events/abc?x=1' })).toBe('/events/abc?x=1');
  });
  it('refuses anything that is not a path inside the app', () => {
    for (const from of ['https://evil.test', '//evil.test', '/\\evil.test', 'events', '', 7, null, '/login', '/signup?a=1'])
      expect(returnPath({ from })).toBe('/dashboard');
    expect(returnPath(null)).toBe('/dashboard');
  });
});
