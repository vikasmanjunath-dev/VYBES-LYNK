import { useEffect, useMemo, useState } from 'react';
import { cachedLevel, lookupLevel } from '../lib/verifyCache';

/** When `on`, keeps only people with a verification level above 'none'. Unknown levels are hidden until answered. Never changes the data itself. */
export function useVerifiedOnly<T extends { id: string }>(items: T[], on: boolean, keepId?: string): T[] {
  const [answered, bump] = useState(0);
  const ids = useMemo(() => items.map((i) => i.id).join(','), [items]);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const missing = items.filter((i) => !cachedLevel(i.id));
    if (!missing.length) return;
    void Promise.all(missing.map((i) => lookupLevel(i.id))).then(() => { if (live) bump((n) => n + 1); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, ids]);
  return useMemo(() => {
    if (!on) return items;
    return items.filter((i) => i.id === keepId || ((l) => !!l && l !== 'none')(cachedLevel(i.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, ids, items, keepId, answered]);
}
