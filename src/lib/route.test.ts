import { beforeEach, expect, it } from 'vitest';
import { previousPath, rememberPath, resetTrail } from './route';

beforeEach(resetTrail);
it('remembers the screen before the asking page and ignores repeats', () => {
  expect(previousPath('/profile')).toBeNull();
  rememberPath('/map'); rememberPath('/map'); rememberPath('/profile');
  expect(previousPath('/profile')).toBe('/map');
  for (let i = 0; i < 20; i++) rememberPath(`/x${i}`);
  expect(previousPath('/x19')).toBe('/x18');
});
