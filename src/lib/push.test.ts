import { describe, expect, it } from 'vitest';
import { isAppPath } from './push';

describe('isAppPath', () => {
  it('accepts screens of the app', () => { for (const u of ['/', '/chat/abc', '/events/1?x=2']) expect(isAppPath(u)).toBe(true); });
  it('refuses anything that could leave it', () => {
    for (const u of ['//evil.example', '/\\evil.example', '/\t/evil.example', 'https://evil.example', 'chat', 5, undefined]) expect(isAppPath(u)).toBe(false);
  });
});
