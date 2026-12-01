import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adaptivePoll, throttled, visiblePoll } from './throttle';

describe('throttled', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs immediately, then at most once per window, and never starves under a steady stream', () => {
    const fn = vi.fn();
    const t = throttled(fn, 1000);
    t();
    expect(fn).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 50; i++) { vi.advanceTimersByTime(100); t(); } // 5 s of events every 100 ms
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(5);
    expect(fn.mock.calls.length).toBeLessThanOrEqual(7);
  });

  it('delivers a trailing call after a burst', () => {
    const fn = vi.fn();
    const t = throttled(fn, 1000);
    t(); t(); t();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('cancel drops the pending call', () => {
    const fn = vi.fn();
    const t = throttled(fn, 1000);
    t(); t(); t.cancel();
    vi.advanceTimersByTime(5000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('visiblePoll', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' }); });

  it('skips ticks while hidden and refreshes on return', () => {
    const fn = vi.fn();
    const stop = visiblePoll(fn, 1000);
    vi.advanceTimersByTime(2000);
    expect(fn).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    vi.advanceTimersByTime(5000);
    expect(fn).toHaveBeenCalledTimes(2);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(fn).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(5000);
    expect(fn).toHaveBeenCalledTimes(3);
  });
});

describe('adaptivePoll', () => {
  beforeEach(() => { vi.useFakeTimers(); Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); });
  afterEach(() => { vi.useRealTimers(); });
  const opts = { activeMs: 20_000, idleMs: 60_000, idleAfterMs: 120_000 };

  it('polls at the active rate while the person is around, then slows down when idle', () => {
    const fn = vi.fn();
    const stop = adaptivePoll(fn, opts);
    vi.advanceTimersByTime(100_000);
    expect(fn).toHaveBeenCalledTimes(5);                 // 20 s, 40 s, 60 s, 80 s, 100 s
    fn.mockClear();
    vi.advanceTimersByTime(20_000 + 60_000 * 3);         // crosses the 120 s idle line, then 60 s steps
    expect(fn.mock.calls.length).toBeLessThanOrEqual(4);
    stop();
  });
  it('is quiet while the tab is hidden and refreshes once when it comes back', () => {
    const fn = vi.fn();
    const stop = adaptivePoll(fn, opts);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    vi.advanceTimersByTime(120_000);
    expect(fn).not.toHaveBeenCalled();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });
  it('an idle person who touches the screen gets an immediate refresh', () => {
    const fn = vi.fn();
    const stop = adaptivePoll(fn, opts);
    vi.advanceTimersByTime(130_000);
    fn.mockClear();
    window.dispatchEvent(new Event('pointerdown'));
    expect(fn).toHaveBeenCalledTimes(1);
    stop();
  });
  it('stop() removes the timer and listeners', () => {
    const fn = vi.fn();
    adaptivePoll(fn, opts)();
    vi.advanceTimersByTime(300_000);
    window.dispatchEvent(new Event('pointerdown'));
    expect(fn).not.toHaveBeenCalled();
  });
});
