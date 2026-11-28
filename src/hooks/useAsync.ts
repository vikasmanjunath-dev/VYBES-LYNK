import { useCallback, useEffect, useRef, useState } from 'react';
import { friendlyMessage, toApiError } from '../lib/errors';
import { onBackOnline } from './useOnline';

export const RETRY_MS = 1500;

export interface AsyncState<T> { data: T | null; error: string | null; loading: boolean; reload: () => void }

/** Runs `fn` on mount and whenever `deps` change; keeps the previous data while reloading. */
export function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    // One silent retry after a short pause when the failure is the network (a flaky mobile connection); anything else fails straight away.
    const attempt = (retry: boolean): void => {
      fnRef.current()
        .then((data) => { if (!cancelled) setState({ data, error: null, loading: false }); })
        .catch((e) => {
          if (cancelled) return;
          if (retry && toApiError(e).code === 'network') { timer = setTimeout(() => attempt(false), RETRY_MS); return; }
          setState((s) => ({ data: s.data, error: friendlyMessage(e), loading: false }));
        });
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    attempt(true);
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  // A screen that failed for lack of a connection loads itself when the connection returns.
  const failed = state.error !== null;
  useEffect(() => (failed ? onBackOnline(reload) : undefined), [failed, reload]);
  return { ...state, reload };
}

export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
