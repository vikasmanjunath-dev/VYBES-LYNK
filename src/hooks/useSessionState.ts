import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { readSession, writeSession } from '../lib/sessionState';

/**
 * useState that is remembered for this tab under `key` (re-read when `key` changes).
 * Pass `isEmpty` so a cleared value is deleted instead of stored. `valid` guards against stale or corrupt data.
 */
export function useSessionState<T>(key: string, initial: T, valid: (v: unknown) => v is T, isEmpty: (v: T) => boolean = () => false): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => readSession(key, initial, valid));
  const keyRef = useRef(key);
  useEffect(() => {
    if (keyRef.current !== key) { keyRef.current = key; setValue(readSession(key, initial, valid)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set: Dispatch<SetStateAction<T>> = useCallback((next) => {
    setValue((prev) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      writeSession(keyRef.current, v, isEmpty);
      return v;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [value, set];
}

export const isString = (v: unknown): v is string => typeof v === 'string';
/** Guards for remembered filters: only a value from the current list is accepted. */
export const isOneOf = <T extends string>(list: readonly T[]) => (v: unknown): v is T => (list as readonly unknown[]).includes(v);
export const isOneOfOrNull = <T extends string>(list: readonly T[]) => (v: unknown): v is T | null => v === null || (list as readonly unknown[]).includes(v);
/** A saved form is accepted only if it still has exactly the same text fields. */
export const isSameShape = <T extends object>(like: T) => (v: unknown): v is T =>
  typeof v === 'object' && v !== null && Object.keys(like).sort().join() === Object.keys(v).sort().join()
  && Object.entries(v).every(([k, x]) => typeof x === typeof (like as Record<string, unknown>)[k]);
