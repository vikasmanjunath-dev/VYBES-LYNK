import { describe, expect, it } from 'vitest';
import { ApiError, friendlyMessage, toApiError } from './errors';

describe('error mapping', () => {
  it('never shows a raw server / driver message to the person', () => {
    const raw = 'duplicate key value violates unique constraint "connections_pair_uidx" (SQLSTATE 23505)';
    const msg = friendlyMessage(new Error(raw));
    expect(msg).not.toContain('duplicate key');
    expect(msg).not.toContain('SQLSTATE');
    expect(toApiError(new Error(raw)).code).toBe('unknown');
  });

  it('maps known server codes to friendly copy, not to the code itself', () => {
    expect(friendlyMessage(new Error('rate_limited'))).not.toBe('rate_limited');
    expect(friendlyMessage(new ApiError('rate_limited', 'rate_limited'))).not.toBe('rate_limited');
  });

  it('uses one generic message for every sign-up rejection (no USN oracle)', () => {
    const a = friendlyMessage(new Error('Database error saving new user'));
    const b = friendlyMessage(new Error('database error saving new user'));
    expect(a).toBe(b);
    expect(a).toMatch(/couldn't create your account/i);
    expect(a).not.toMatch(/banned|suspended|roster|usn.*(exists|taken)/i);
  });

  it('recognises network failures', () => {
    expect(toApiError(new TypeError('Failed to fetch')).code).toBe('network');
  });
});
