import { describe, expect, it } from 'vitest';
import { authParams } from './native';

describe('authParams', () => {
  it('reads tokens from the fragment', () => {
    expect(authParams('com.vybeslynk.app://auth-callback#access_token=a&refresh_token=r&type=bearer')).toMatchObject({ access_token: 'a', refresh_token: 'r' });
  });
  it('reads a code from the query', () => { expect(authParams('com.vybeslynk.app://auth-callback?code=abc').code).toBe('abc'); });
  it('reports errors', () => { expect(authParams('com.vybeslynk.app://auth-callback#error=access_denied&error_description=Nope').error).toBe('Nope'); });
  it('handles a bare link', () => { expect(authParams('com.vybeslynk.app://auth-callback')).toEqual({}); });
});
