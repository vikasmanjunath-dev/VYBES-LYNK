import { useSyncExternalStore } from 'react';

/** In-app "Reduce motion" override. Off means follow the device setting (prefers-reduced-motion); on forces calm motion everywhere. */
const KEY = 'vl-reduce-motion';
const subs = new Set<() => void>();

export function loadReduceMotion(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function applyReduceMotion(on: boolean): void {
  document.documentElement.classList.toggle('reduce-motion', on);
}
export function setReduceMotion(on: boolean): void {
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* not remembered */ }
  applyReduceMotion(on);
  subs.forEach((f) => f());
}
export function useReduceMotionPref(): boolean {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, loadReduceMotion, () => false);
}
