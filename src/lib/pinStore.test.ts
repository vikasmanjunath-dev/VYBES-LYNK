import { describe, expect, it } from 'vitest';
import { applyPins, emptyPinState, expireIfStale, nextSince } from './pinStore';
import type { MapPin, PinsResult } from './types';

const pin = (id: string, lat = 12.825, lng = 77.515): MapPin => ({ id, full_name: `P ${id}`, branch: 'CSE', year: 2, avatar_url: null, vibes: [], lat, lng });
const res = (over: Partial<PinsResult>): PinsResult => ({ asOf: '2026-11-10T10:00:00Z', snapshot: false, pins: [], gone: [], ...over });
const ids = (s: ReturnType<typeof emptyPinState>) => [...s.pins.keys()].sort();

describe('pin store', () => {
  it('a snapshot replaces everything and sets the cursor', () => {
    let s = applyPins(emptyPinState(), res({ snapshot: true, pins: [pin('a'), pin('b')], asOf: 't1' }), 1000);
    expect(ids(s)).toEqual(['a', 'b']);
    s = applyPins(s, res({ snapshot: true, pins: [pin('c')], asOf: 't2' }), 2000);
    expect(ids(s)).toEqual(['c']);
    expect(s.cursor).toBe('t2');
    expect(s.fullAt).toBe(2000);
  });
  it('a delta upserts changed pins, removes gone ids and keeps the rest', () => {
    let s = applyPins(emptyPinState(), res({ snapshot: true, pins: [pin('a'), pin('b'), pin('c')], asOf: 't1' }), 1000);
    s = applyPins(s, res({ pins: [pin('b', 12.9, 77.6), pin('d')], gone: ['c'], asOf: 't2' }), 2000);
    expect(ids(s)).toEqual(['a', 'b', 'd']);
    expect(s.pins.get('b')!.lat).toBe(12.9);
    expect(s.cursor).toBe('t2');
    expect(s.fullAt).toBe(1000);                         // a delta is not a full refresh
  });
  it('deltas do not mutate the previous state (React can compare it)', () => {
    const s1 = applyPins(emptyPinState(), res({ snapshot: true, pins: [pin('a')], asOf: 't1' }), 1000);
    const s2 = applyPins(s1, res({ pins: [pin('b')], asOf: 't2' }), 2000);
    expect(ids(s1)).toEqual(['a']);
    expect(ids(s2)).toEqual(['a', 'b']);
  });
  it('asks for a snapshot first, forced, or when the last one is old; otherwise sends the cursor', () => {
    expect(nextSince(emptyPinState(), 5000, 60_000)).toBeNull();
    const s = applyPins(emptyPinState(), res({ snapshot: true, pins: [pin('a')], asOf: 't1' }), 1000);
    expect(nextSince(s, 30_000, 60_000)).toBe('t1');
    expect(nextSince(s, 30_000, 60_000, true)).toBeNull();
    expect(nextSince(s, 61_000, 60_000)).toBeNull();
  });
  it('drops pins it could not refresh for too long, and starts over with a snapshot', () => {
    const s = applyPins(emptyPinState(), res({ snapshot: true, pins: [pin('a')], asOf: 't1' }), 1000);
    expect(expireIfStale(s, 100_000, 360_000)).toBe(s);
    const old = expireIfStale(s, 400_000, 360_000);
    expect(old.pins.size).toBe(0);
    expect(nextSince(old, 400_001, 60_000)).toBeNull();
  });
});
