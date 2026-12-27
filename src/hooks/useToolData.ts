import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { loadTool, saveTool } from '../lib/tools/store';

/** One tool's saved value. The setter returns false when the device refused to store it (the value stays on screen). */
export function useToolData<T>(name: string, fallback: T): [T, (next: T | ((p: T) => T)) => boolean] {
  const uid = useAuth().userId ?? 'anon';
  const key = `${uid}:${name}`;
  const [state, setState] = useState(() => ({ key, value: loadTool(uid, name, fallback) }));
  const value = state.key === key ? state.value : loadTool(uid, name, fallback);
  const now = useRef(value);
  now.current = value;
  const set = useCallback((next: T | ((p: T) => T)) => {
    const v = typeof next === 'function' ? (next as (p: T) => T)(now.current) : next;
    now.current = v;
    setState({ key, value: v });
    return saveTool(uid, name, v);
  }, [key, uid, name]);
  return [value, set];
}
