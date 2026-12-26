const DAY = 86_400_000;

/** Whole days a request has waited for an answer. Pass `updated_at`: sending again after a decline reuses the row and only moves updated_at.
 * null while it is under a day old (or the time is unreadable). */
export function waitingDays(sentAt: string, now = Date.now()): number | null {
  const t = Date.parse(sentAt);
  if (!Number.isFinite(t)) return null;
  const d = Math.floor((now - t) / DAY);
  return d >= 1 ? d : null;
}

/** Longest-waiting first (by updated_at, as waitingDays), so the oldest request is answered first; unreadable times go last. Does not change the input. */
export function oldestFirst<T extends { updated_at: string }>(list: readonly T[]): T[] {
  const at = (c: T) => { const t = Date.parse(c.updated_at); return Number.isFinite(t) ? t : Infinity; };
  return [...list].sort((a, b) => { const x = at(a), y = at(b); return x === y ? 0 : x < y ? -1 : 1; });   // explicit: Infinity - Infinity is NaN
}
