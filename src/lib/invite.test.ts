import { describe, expect, it } from 'vitest';
import { inviteText, joinUrl } from './invite';

describe('invite', () => {
  it('builds the sign-up link without tracking parameters or double slashes', () => {
    expect(joinUrl('https://vybes.example')).toBe('https://vybes.example/signup');
    expect(joinUrl('https://vybes.example/')).toBe('https://vybes.example/signup');
    expect(joinUrl('http://localhost:5173')).toBe('http://localhost:5173/signup');
  });
  it('words the invite', () => expect(inviteText('DSATM', 'https://x/signup')).toBe('Join DSATM on Vybes Lynk and find your people on campus: https://x/signup'));
});
