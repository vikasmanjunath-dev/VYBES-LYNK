import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { forgetPush } from './push';

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe('push token at sign-out', () => {
  it('removes the stored token from the server and the phone', async () => {
    const off = vi.spyOn(api.push, 'unregister').mockResolvedValue();
    localStorage.setItem('vl-push-token', 'abc');
    await forgetPush();
    expect(off).toHaveBeenCalledWith('abc');
    expect(localStorage.getItem('vl-push-token')).toBeNull();
  });
  it('does nothing without a token', async () => {
    const off = vi.spyOn(api.push, 'unregister');
    await forgetPush();
    expect(off).not.toHaveBeenCalled();
  });
  it('never blocks sign-out, and keeps the token to retry', async () => {
    vi.spyOn(api.push, 'unregister').mockRejectedValue(new Error('offline'));
    localStorage.setItem('vl-push-token', 'abc');
    await expect(forgetPush()).resolves.toBeUndefined();
    expect(localStorage.getItem('vl-push-token')).toBe('abc');
  });
  it('gives up after three seconds on a connection that never answers', async () => {
    vi.useFakeTimers();
    vi.spyOn(api.push, 'unregister').mockReturnValue(new Promise<void>(() => undefined));
    localStorage.setItem('vl-push-token', 'abc');
    let done = false;
    void forgetPush().then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(3000);
    expect(done).toBe(true);
    vi.useRealTimers();
  });
});
