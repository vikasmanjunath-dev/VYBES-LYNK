import { useSyncExternalStore } from 'react';

// One timer for the whole app, however many cards show a countdown; it stops when none do.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
const notify = () => listeners.forEach((f) => f());

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (timer === undefined) {
    timer = setInterval(notify, 60_000);
    document.addEventListener('visibilitychange', notify);   // a tab brought back is brought up to date at once
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size) return;
    clearInterval(timer); timer = undefined;
    document.removeEventListener('visibilitychange', notify);
  };
}
const minute = () => Math.floor(Date.now() / 60_000);

/** Re-renders when the minute changes, so "starts in" and "waiting" labels stay true on a page left open. */
export function useMinuteTick(): void {
  useSyncExternalStore(subscribe, minute);
}
