import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapPin, PinsResult } from '../lib/types';

const pins = vi.fn<(since?: string | null) => Promise<PinsResult>>();
vi.mock('../lib/api', () => ({ api: { presence: { pins: (s?: string | null) => pins(s) } } }));

import { useLivePins } from './useLivePins';

const pin = (id: string): MapPin => ({ id, full_name: id, branch: 'CSE', year: 2, avatar_url: null, vibes: [], lat: 12.825, lng: 77.515 });
let n = 0;
const snap = (...ids: string[]): PinsResult => ({ asOf: `t${++n}`, snapshot: true, pins: ids.map(pin), gone: [] });
const delta = (up: string[], gone: string[] = []): PinsResult => ({ asOf: `t${++n}`, snapshot: false, pins: up.map(pin), gone });
const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  pins.mockReset(); n = 0;
});
afterEach(() => vi.useRealTimers());

describe('useLivePins', () => {
  it('starts with a snapshot, then asks for deltas with the cursor and merges them', async () => {
    pins.mockResolvedValueOnce(snap('a', 'b')).mockResolvedValueOnce(delta(['c'], ['a']));
    const { result } = renderHook(() => useLivePins());
    await tick(0);
    expect(pins).toHaveBeenNthCalledWith(1, null);
    expect(result.current.pins!.map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(result.current.loading).toBe(false);
    await tick(20_000);
    expect(pins).toHaveBeenNthCalledWith(2, 't1');
    expect(result.current.pins!.map((p) => p.id).sort()).toEqual(['b', 'c']);
  });
  it('takes a fresh snapshot at least once a minute', async () => {
    pins.mockResolvedValueOnce(snap('a')).mockResolvedValueOnce(delta([])).mockResolvedValueOnce(delta([])).mockResolvedValueOnce(snap('a', 'z'));
    const { result } = renderHook(() => useLivePins());
    await tick(0); await tick(20_000); await tick(20_000); await tick(20_000);
    expect(pins.mock.calls.map((c) => c[0])).toEqual([null, 't1', 't2', null]);
    expect(result.current.pins!.map((p) => p.id).sort()).toEqual(['a', 'z']);
  });
  it('reload() forces a snapshot', async () => {
    pins.mockResolvedValueOnce(snap('a')).mockResolvedValueOnce(snap('a', 'b'));
    const { result } = renderHook(() => useLivePins());
    await tick(0);
    act(() => result.current.reload());
    await tick(0);
    expect(pins.mock.calls.map((c) => c[0])).toEqual([null, null]);
    expect(result.current.pins).toHaveLength(2);
  });
  it('keeps the pins on screen when one poll fails and shows the error; recovers on the next poll', async () => {
    pins.mockResolvedValueOnce(snap('a')).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(delta(['b']));
    const { result } = renderHook(() => useLivePins());
    await tick(0); await tick(20_000);
    expect(result.current.error).toBeTruthy();
    expect(result.current.pins!.map((p) => p.id)).toEqual(['a']);
    await tick(20_000);
    expect(result.current.error).toBeNull();
    expect(result.current.pins!.map((p) => p.id).sort()).toEqual(['a', 'b']);
  });
  it('never runs two requests at once', async () => {
    let release: (r: PinsResult) => void = () => undefined;
    pins.mockImplementationOnce(() => new Promise<PinsResult>((res) => { release = res; }));
    const { result } = renderHook(() => useLivePins());
    await tick(0);
    act(() => result.current.reload());
    await tick(0);
    expect(pins).toHaveBeenCalledTimes(1);
    pins.mockResolvedValueOnce(snap('x'));
    await act(async () => { release(snap('a')); await vi.advanceTimersByTimeAsync(0); });
    expect(pins).toHaveBeenCalledTimes(2);                      // the queued reload runs after the first finished
  });
  it('stops polling after unmount', async () => {
    pins.mockResolvedValue(snap('a'));
    const { unmount } = renderHook(() => useLivePins());
    await tick(0);
    unmount();
    pins.mockClear();
    await tick(200_000);
    expect(pins).not.toHaveBeenCalled();
  });
});
