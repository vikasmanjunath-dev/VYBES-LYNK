import { useCallback, useRef } from 'react';

/** Wraps an action so a second tap while the first is still running does nothing (double posts, lost updates). */
export function useSingleFlight(): (action: () => Promise<void>) => Promise<void> {
  const running = useRef(false);
  return useCallback(async (action) => {
    if (running.current) return;
    running.current = true;
    try { await action(); } finally { running.current = false; }
  }, []);
}
