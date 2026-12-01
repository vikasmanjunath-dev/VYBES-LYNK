import { useCallback, useEffect, useRef } from 'react';
import type { Unsubscribe } from '../lib/api/types';
import { adaptivePoll, throttled, type AdaptivePollOptions } from '../lib/throttle';
import { useAsync, type AsyncState } from './useAsync';

export interface LiveOptions {
  /** Poll cadence: fast while the person is using the app, slow when idle, none while the tab is hidden. */
  poll: AdaptivePollOptions;
  /** Realtime-style signals ("something changed"); bursts are collapsed by a leading + trailing throttle. */
  signals?: ((cb: () => void) => Unsubscribe)[];
  /** Minimum gap between signal-driven refreshes. Default 1000 ms. */
  throttleMs?: number;
  /** false = do nothing (e.g. not signed in / not connected). Default true. */
  enabled?: boolean;
  /** Restart (and run again) when this changes, e.g. the signed-in user or the open conversation. */
  key?: unknown;
  /** Run once on start. Default true. */
  initial?: boolean;
}

/**
 * The one place that decides WHEN data is refreshed, so every screen behaves the same and costs the same:
 *   - runs `run` on start, on every signal (throttled), and on an adaptive poll;
 *   - never runs two at once: a request that arrives while one is in flight is remembered and served by ONE follow-up run;
 *   - cancels everything on unmount / when disabled.
 * Returns a `trigger` that asks for a refresh now (coalesced the same way).
 */
export function useLiveTick(run: () => Promise<unknown> | void, opts: LiveOptions): () => void {
  const runRef = useRef(run);
  runRef.current = run;
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const inflight = useRef(false);
  const again = useRef(false);
  const alive = useRef(true);

  const trigger = useCallback(() => {
    if (!alive.current) return;
    if (inflight.current) { again.current = true; return; }
    inflight.current = true;
    again.current = false;
    void Promise.resolve()
      .then(() => runRef.current())
      .catch(() => { /* the caller's run reports its own errors */ })
      .finally(() => {
        inflight.current = false;
        if (again.current && alive.current) trigger();
      });
  }, []);

  const enabled = opts.enabled ?? true;
  const { poll, throttleMs = 1000, initial = true, signals, key } = opts;
  const signalsKey = signals?.length ?? 0;
  useEffect(() => {
    if (!enabled) return;
    alive.current = true;
    if (initial) trigger();
    const onSignal = throttled(trigger, throttleMs);
    const offs = (optsRef.current.signals ?? []).map((s) => s(onSignal));
    const stopPoll = adaptivePoll(trigger, poll);
    return () => { alive.current = false; offs.forEach((off) => off()); stopPoll(); onSignal.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, trigger, throttleMs, initial, signalsKey, poll.activeMs, poll.idleMs, poll.idleAfterMs]);

  return trigger;
}

/** `useAsync` that also keeps itself fresh (signals + adaptive poll, no overlapping requests). */
export function useLiveQuery<T>(load: () => Promise<T>, deps: readonly unknown[], opts: LiveOptions): AsyncState<T> {
  const state = useAsync(load, deps);
  useLiveTick(() => state.reload(), { ...opts, initial: false });
  return state;
}
