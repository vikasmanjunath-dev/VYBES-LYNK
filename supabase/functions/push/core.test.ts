import { describe, expect, it, vi } from 'vitest';
import { deliver, isDeadToken } from './core';

const row = (id: number, ...tokens: string[]) => ({ id, title: 't', body: 'b', url: '/', tokens: tokens.map((token) => ({ token, platform: 'android' })) });

describe('push delivery', () => {
  it('drops a token only when Google says the token is bad', () => {
    expect(isDeadToken({ status: 404, text: '' })).toBe(true);
    expect(isDeadToken({ status: 400, text: 'The registration token is not a valid FCM registration token' })).toBe(true);
    expect(isDeadToken({ status: 400, text: 'Invalid JSON payload received. Unknown name "x"' })).toBe(false);
    expect(isDeadToken({ status: 503, text: 'registration token' })).toBe(false);
  });
  it('keeps sending after a network failure and does not retry a dead token', async () => {
    const send = vi.fn(async (token: string) => {
      if (token === 'boom') throw new Error('offline');
      return token === 'gone' ? { status: 404, text: '' } : { status: 200, text: '' };
    });
    const r = await deliver([row(1, 'boom', 'gone', 'ok'), row(2, 'gone', 'ok')], send);
    expect(r).toEqual({ sent: 2, dead: ['gone'] });
    expect(send).toHaveBeenCalledTimes(4);
  });
});
