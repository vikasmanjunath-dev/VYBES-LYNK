import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyReduceMotion, loadReduceMotion, setReduceMotion, useReduceMotionPref } from './motionPref';

beforeEach(() => { localStorage.clear(); applyReduceMotion(false); });

describe('reduce motion preference', () => {
  it('defaults off, persists, toggles the html class and notifies subscribers', () => {
    const { result } = renderHook(() => useReduceMotionPref());
    expect(result.current).toBe(false);
    act(() => setReduceMotion(true));
    expect(result.current).toBe(true);
    expect(loadReduceMotion()).toBe(true);
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    act(() => setReduceMotion(false));
    expect(localStorage.getItem('vl-reduce-motion')).toBeNull();
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(false);
  });
});
