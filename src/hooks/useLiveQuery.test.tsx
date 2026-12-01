import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiveQuery, useLiveTick } from './useLiveQuery';

const POLL = { activeMs: 10_000, idleMs: 60_000, idleAfterMs: 30_000 } as const;
const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => { vi.useFakeTimers(); Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); });
afterEach(() => vi.useRealTimers());

describe('useLiveTick', () => {
  it('runs on start, then on the poll, then slows down when idle', async () => {
    const run = vi.fn(async () => {});
    renderHook(() => useLiveTick(run, { poll: POLL }));
    await tick(0); expect(run).toHaveBeenCalledTimes(1);
    await tick(10_000); await tick(10_000); expect(run).toHaveBeenCalledTimes(3); // active: every 10 s
    await tick(10_000); // 30 s without input: now idle
    const n = run.mock.calls.length;
    await tick(30_000); expect(run.mock.calls.length).toBe(n);           // idle: nothing in 30 s
    await tick(30_000); expect(run.mock.calls.length).toBe(n + 1);       // ...one call per 60 s
  });

  it('collapses a burst of signals into a leading and a trailing run', async () => {
    const run = vi.fn(async () => {});
    let fire: () => void = () => {};
    const subscribe = (cb: () => void) => { fire = cb; return () => {}; };
    renderHook(() => useLiveTick(run, { poll: POLL, signals: [subscribe], initial: false }));
    for (let i = 0; i < 50; i++) fire();
    await tick(0); expect(run).toHaveBeenCalledTimes(1);
    await tick(1000); expect(run).toHaveBeenCalledTimes(2);
    await tick(1000); expect(run).toHaveBeenCalledTimes(2);
  });

  it('never runs two at once; requests during a run are served by exactly one follow-up', async () => {
    let active = 0, peak = 0, calls = 0;
    const run = vi.fn(async () => { calls++; active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 3000)); active--; });
    let trigger: () => void = () => {};
    renderHook(() => { trigger = useLiveTick(run, { poll: POLL, initial: false }); });
    trigger(); trigger(); trigger(); trigger();
    await tick(0); expect(calls).toBe(1);
    await tick(3000); expect(calls).toBe(2);
    await tick(3000); expect(calls).toBe(2);
    expect(peak).toBe(1);
  });

  it('does nothing while disabled and stops on unmount', async () => {
    const run = vi.fn(async () => {});
    const off = vi.fn();
    const { rerender, unmount } = renderHook(({ on }) => useLiveTick(run, { poll: POLL, enabled: on, signals: [() => off] }), { initialProps: { on: false } });
    await tick(60_000); expect(run).not.toHaveBeenCalled();
    rerender({ on: true }); await tick(0); expect(run).toHaveBeenCalledTimes(1);
    unmount(); expect(off).toHaveBeenCalled();
    const n = run.mock.calls.length; await tick(120_000); expect(run.mock.calls.length).toBe(n);
  });

  it('does not poll while the tab is hidden', async () => {
    const run = vi.fn(async () => {});
    renderHook(() => useLiveTick(run, { poll: POLL }));
    await tick(0); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    await tick(120_000); expect(run).toHaveBeenCalledTimes(1);
  });

  it('a failing run does not stop later runs', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    renderHook(() => useLiveTick(run, { poll: POLL }));
    await tick(0); await tick(10_000); expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('useLiveQuery', () => {
  it('loads, then refreshes on the poll and keeps the previous data meanwhile', async () => {
    let n = 0;
    const load = vi.fn(async () => ++n);
    const { result } = renderHook(() => useLiveQuery(load, [], { poll: POLL }));
    await tick(0); expect(result.current.data).toBe(1);
    await tick(10_000); expect(result.current.data).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
