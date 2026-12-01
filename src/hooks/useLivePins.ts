import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIVE_WINDOW_MS } from '../config/campus';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { applyPins, emptyPinState, expireIfStale, nextSince, type PinState } from '../lib/pinStore';
import { useLiveTick } from './useLiveQuery';
import type { MapPin } from '../lib/types';

export const PIN_POLL = { activeMs: 20_000, idleMs: 60_000, idleAfterMs: 120_000 } as const;
/** A full snapshot at least this often: it also picks up people who hid from me, blocked me or were sanctioned (deltas cannot say so without leaking). */
export const PIN_FULL_EVERY_MS = 60_000;

export interface LivePins { pins: MapPin[] | null; loading: boolean; error: string | null; reload: () => void }

/** The map's people: one snapshot, then small deltas; slower while idle, paused while hidden. `reload()` forces a snapshot. */
export function useLivePins(): LivePins {
  const [view, setView] = useState<{ pins: MapPin[] | null; loading: boolean; error: string | null }>({ pins: null, loading: true, error: null });
  const state = useRef<PinState>(emptyPinState());
  const inflight = useRef(false);
  const wantFull = useRef(false);
  const alive = useRef(true);

  const run = useCallback(async (force = false) => {
    if (force) wantFull.current = true;
    if (inflight.current) return;
    inflight.current = true;
    const full = wantFull.current;
    wantFull.current = false;
    try {
      const since = nextSince(state.current, Date.now(), PIN_FULL_EVERY_MS, full);
      const r = await api.presence.pins(since);
      if (!alive.current) return;
      state.current = applyPins(state.current, r, Date.now());
      setView({ pins: [...state.current.pins.values()], loading: false, error: null });
    } catch (e) {
      if (!alive.current) return;
      state.current = expireIfStale(state.current, Date.now(), ACTIVE_WINDOW_MS * 2);
      setView((v) => ({ pins: state.current.pins.size ? v.pins : (v.pins === null ? null : []), loading: false, error: friendlyMessage(e) }));
    } finally {
      inflight.current = false;
      if (wantFull.current && alive.current) void run();
    }
  }, []);

  useEffect(() => { alive.current = true; void run(true); return () => { alive.current = false; }; }, [run]);
  useLiveTick(() => run(), { poll: PIN_POLL, initial: false });

  const reload = useCallback(() => { setView((v) => ({ ...v, loading: true })); void run(true); }, [run]);
  return { ...view, reload };
}
