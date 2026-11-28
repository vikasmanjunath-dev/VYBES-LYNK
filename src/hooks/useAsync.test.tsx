import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../lib/errors';
import { RETRY_MS, useAsync } from './useAsync';
import { useOnline } from './useOnline';

afterEach(() => { vi.useRealTimers(); });

describe('useAsync network handling', () => {
  it('retries once silently on a network error, then succeeds', async () => {
    vi.useFakeTimers();
    const fn = vi.fn().mockRejectedValueOnce(new ApiError('network')).mockResolvedValue('ok');
    const { result } = renderHook(() => useAsync(fn, []));
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(true);
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_MS + 10); });
    expect(result.current.data).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('shows the error after a second network failure and does not retry other errors', async () => {
    vi.useFakeTimers();
    const net = vi.fn().mockRejectedValue(new ApiError('network'));
    const a = renderHook(() => useAsync(net, []));
    await act(async () => { await vi.advanceTimersByTimeAsync(RETRY_MS + 50); });
    expect(a.result.current.error).toMatch(/reach the server/);
    expect(net).toHaveBeenCalledTimes(2);
    const other = vi.fn().mockRejectedValue(new ApiError('forbidden'));
    const b = renderHook(() => useAsync(other, []));
    await act(async () => { await vi.advanceTimersByTimeAsync(50); });
    expect(b.result.current.error).not.toBeNull();
    expect(other).toHaveBeenCalledTimes(1);
  });
  it('reloads by itself when the connection returns', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new ApiError('forbidden')).mockResolvedValue('fresh');
    const { result } = renderHook(() => useAsync(fn, []));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    act(() => { window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(result.current.data).toBe('fresh'));
  });
});

describe('useOnline', () => {
  it('follows the browser online/offline events', () => {
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(result.current).toBe(false);
    spy.mockReturnValue(true);
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(result.current).toBe(true);
    spy.mockRestore();
  });
});
