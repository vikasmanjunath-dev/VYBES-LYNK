import type { MapPin, PinsResult } from './types';

/** Client copy of the map: applies snapshots and deltas from `active_pins`. Pure, so it can be unit-tested. */
export interface PinState {
  pins: Map<string, MapPin>;
  /** Cursor for the next delta (the server's as_of). null = the next call must be a snapshot. */
  cursor: string | null;
  /** When the last full snapshot was applied (ms). */
  fullAt: number;
  /** When any response was last applied (ms). */
  syncedAt: number;
}

export function emptyPinState(): PinState {
  return { pins: new Map(), cursor: null, fullAt: 0, syncedAt: 0 };
}

/** Which cursor to send: null forces a snapshot (first call, forced refresh, or the last snapshot is older than `fullEveryMs`). */
export function nextSince(s: PinState, now: number, fullEveryMs: number, force = false): string | null {
  if (force || !s.cursor || now - s.fullAt >= fullEveryMs) return null;
  return s.cursor;
}

export function applyPins(s: PinState, r: PinsResult, now: number): PinState {
  const pins = r.snapshot ? new Map<string, MapPin>() : new Map(s.pins);
  for (const id of r.gone) pins.delete(id);
  for (const p of r.pins) pins.set(p.id, p);
  return { pins, cursor: r.asOf, fullAt: r.snapshot ? now : s.fullAt, syncedAt: now };
}

/** If the map could not be refreshed for `maxAgeMs`, what is on screen can no longer be trusted: drop it. */
export function expireIfStale(s: PinState, now: number, maxAgeMs: number): PinState {
  if (s.pins.size === 0 || now - s.syncedAt < maxAgeMs) return s;
  return { ...s, pins: new Map(), cursor: null };
}
