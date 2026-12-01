import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PAGE_SIZE, useEarlier } from './useEarlier';

const msg = (i: number) => ({ id: `m${i}`, created_at: new Date(1_000_000 + i * 1000).toISOString() });
const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => msg(from + i));

describe('useEarlier', () => {
  it('prepends older pages and keeps messages that slide out of the live page', async () => {
    const fetch = vi.fn().mockResolvedValue(range(0, 10));
    const { result, rerender } = renderHook(({ rows }) => useEarlier(rows, fetch, 'c'), { initialProps: { rows: range(10, 10 + PAGE_SIZE) } });
    expect(result.current.hasMore).toBe(true);
    await act(() => result.current.load());
    expect(result.current.all).toHaveLength(60);
    expect(result.current.hasMore).toBe(false);
    rerender({ rows: range(12, 12 + PAGE_SIZE) });
    await waitFor(() => expect(result.current.all).toHaveLength(62));
  });
  it('offers nothing for a short chat', () => {
    const { result } = renderHook(() => useEarlier(range(0, 3), vi.fn(), 'c'));
    expect(result.current.hasMore).toBe(false);
  });
});
