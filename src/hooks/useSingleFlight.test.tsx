import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSingleFlight } from './useSingleFlight';

describe('useSingleFlight', () => {
  it('ignores a second call while the first runs, then accepts again, even after a failure', async () => {
    const { result } = renderHook(() => useSingleFlight());
    let finish!: () => void;
    const slow = vi.fn(() => new Promise<void>((r) => { finish = r; }));
    const first = result.current(slow);
    await result.current(slow);
    expect(slow).toHaveBeenCalledTimes(1);
    finish(); await first;
    await expect(result.current(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
    const again = vi.fn(async () => {});
    await result.current(again);
    expect(again).toHaveBeenCalledTimes(1);
  });
});
