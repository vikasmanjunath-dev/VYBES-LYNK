import { useCallback, useEffect, useState } from 'react';
import { isNative } from './native';
import { Shell } from './shell';

export type ThemePref = 'light' | 'dark' | 'system';
const KEY = 'vl-theme';

export function loadTheme(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch { return 'system'; }
}

/** Inside the app, the clock and battery icons and the strip behind them follow the theme chosen here, not the phone's. */
export async function syncSystemBars(dark: boolean): Promise<void> {
  if (!isNative) return;
  const { StatusBar, Style } = await import('@capacitor/status-bar');
  await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);   // not on every device
  await Shell.paint({ color: dark ? '#000000' : '#f2f2f7' }).catch(() => undefined);   // Android only
}

export function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f2f2f7');
  void syncSystemBars(dark);
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(loadTheme);
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [pref]);
  const set = useCallback((p: ThemePref) => {
    try { localStorage.setItem(KEY, p); } catch { /* ignore */ }
    setPref(p);
  }, []);
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  return { pref, set, isDark };
}
