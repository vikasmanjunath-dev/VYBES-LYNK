import { useCallback, useEffect, useRef, useState } from 'react';

export const PAGE_SIZE = 50;
type Msg = { id: string; created_at: string };

/** Older pages first, then the live page; a message present in both is shown once. */
export function mergePages<T extends Msg>(older: T[], latest: T[]): T[] {
  const first = latest[0]?.created_at;
  if (first === undefined) return latest;
  const ids = new Set(latest.map((m) => m.id));
  return [...older.filter((m) => !ids.has(m.id) && m.created_at <= first), ...latest];
}

/** "Show earlier messages" over a chat whose live query only returns the newest page. */
export function useEarlier<T extends Msg>(latest: T[] | null, fetchBefore: (before: string) => Promise<T[]>, key: string) {
  const [state, setState] = useState<{ key: string; older: T[]; done: boolean }>({ key, older: [], done: false });
  const [busy, setBusy] = useState(false);
  const mine = state.key === key ? state : { key, older: [] as T[], done: false };
  const previous = useRef<{ key: string; rows: T[] }>({ key, rows: [] });
  // Messages that slide out of the live page are kept once earlier ones are showing, so no gap opens up.
  useEffect(() => {
    const before = previous.current;
    previous.current = { key, rows: latest ?? [] };
    const first = latest?.[0]?.created_at;
    if (before.key !== key || first === undefined) return;
    const dropped = before.rows.filter((m) => m.created_at < first);
    if (dropped.length) setState((s) => (s.key === key && s.older.length ? { ...s, older: mergePages(s.older, dropped) } : s));
  }, [latest, key]);

  const all = latest === null ? null : mergePages(mine.older, latest);
  const hasMore = !mine.done && (latest?.length ?? 0) >= PAGE_SIZE;
  const load = useCallback(async () => {
    const oldest = all?.[0]?.created_at;
    if (!oldest || busy) return;
    setBusy(true);
    try {
      const page = await fetchBefore(oldest);
      setState((s) => ({ key, older: [...page, ...(s.key === key ? s.older : [])], done: page.length < PAGE_SIZE }));
    } finally { setBusy(false); }
  }, [all, busy, fetchBefore, key]);
  return { all, hasMore, busy, load };
}
