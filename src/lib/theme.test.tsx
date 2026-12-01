import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useTheme } from './theme';

let systemDark = false;
let listener: (() => void) | null = null;
beforeEach(() => {
  localStorage.clear(); systemDark = false; listener = null;
  document.documentElement.classList.remove('dark');
  vi.stubGlobal('matchMedia', () => ({ get matches() { return systemDark; }, addEventListener: (_: string, f: () => void) => { listener = f; }, removeEventListener: () => { listener = null; } }));
});
const dark = () => document.documentElement.classList.contains('dark');

describe('useTheme', () => {
  it('follows the system until a choice is made, then keeps the choice', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.pref).toBe('system');
    systemDark = true; act(() => listener?.());
    expect(dark()).toBe(true);
    act(() => result.current.set('light'));
    expect(dark()).toBe(false);
    expect(listener).toBeNull();
    expect(localStorage.getItem('vl-theme')).toBe('light');
  });
  it('ignores a damaged stored value', () => {
    localStorage.setItem('vl-theme', 'purple');
    expect(renderHook(() => useTheme()).result.current.pref).toBe('system');
  });
});
