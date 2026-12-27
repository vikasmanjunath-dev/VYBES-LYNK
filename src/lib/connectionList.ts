/** The dashboard list: people with unread messages first (order otherwise unchanged), filtered by name once the list is long. */
export function arrangeConnections<T>(list: T[], otherId: (c: T) => string, name: (id: string) => string, unread: Record<string, number>, query: string, starred: ReadonlySet<string> = new Set()): T[] {
  const q = query.trim().toLowerCase();
  const found = q ? list.filter((c) => name(otherId(c)).toLowerCase().includes(q)) : list;
  const rank = (c: T) => (unread[otherId(c)] ? 0 : starred.has(otherId(c)) ? 1 : 2);
  return [...found].sort((a, b) => rank(a) - rank(b));
}

const starKey = (userId: string) => `vl-star:${userId}`;
/** Connections kept at the top, on this device only, per account. */
export function loadStars(userId: string): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(starKey(userId)) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}
export function toggleStar(userId: string, otherId: string): Set<string> {
  const next = loadStars(userId);
  if (!next.delete(otherId)) next.add(otherId);
  try { localStorage.setItem(starKey(userId), JSON.stringify([...next].slice(-200))); } catch { /* storage unavailable: nothing is remembered */ }
  return next;
}
