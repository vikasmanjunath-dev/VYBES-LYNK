import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canKeepAwake, useKeepAwake } from './useKeepAwake';

const fake = () => {
  const locks: { released: boolean; release: () => Promise<void> }[] = [];
  const request = vi.fn(async () => { const l = { released: false, release: vi.fn(async () => { l.released = true; }) }; locks.push(l); return l; });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  return { locks, request };
};
afterEach(() => { delete (navigator as { wakeLock?: unknown }).wakeLock; });

describe('useKeepAwake', () => {
  it('holds the lock only while on, and takes it again after the app was hidden', async () => {
    const { locks, request } = fake();
    const h = renderHook(({ on }) => useKeepAwake(on), { initialProps: { on: false } });
    expect(request).not.toHaveBeenCalled();
    h.rerender({ on: true });
    await waitFor(() => expect(locks).toHaveLength(1));
    locks[0]!.released = true;   // what the system does when the screen is hidden
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(locks).toHaveLength(2));
    h.rerender({ on: false });
    expect(locks[1]!.released).toBe(true);
  });
  it('does nothing on a device without it, and survives a refusal', async () => {
    expect(canKeepAwake()).toBe(false);
    renderHook(() => useKeepAwake(true));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn().mockRejectedValue(new Error('no')) } });
    expect(() => renderHook(() => useKeepAwake(true))).not.toThrow();
  });
});
