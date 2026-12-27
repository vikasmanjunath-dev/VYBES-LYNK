import { useEffect } from 'react';

export const canKeepAwake = (): boolean => typeof navigator !== 'undefined' && 'wakeLock' in navigator;

/** Holds a screen wake lock while `on`. The system drops it when the app is hidden, so it is asked for again on return. */
export function useKeepAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !canKeepAwake()) return;
    let lock: WakeLockSentinel | null = null, done = false, asking = false;
    const ask = async () => {
      if (done || asking || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      asking = true;
      try {
        const got = await navigator.wakeLock.request('screen');
        if (done) void got.release(); else lock = got;
      } catch { /* refused (low battery, policy): the timer works without it */ }
      finally { asking = false; }
    };
    void ask();
    const back = () => { void ask(); };
    document.addEventListener('visibilitychange', back);
    return () => { done = true; document.removeEventListener('visibilitychange', back); void lock?.release().catch(() => undefined); };
  }, [on]);
}
