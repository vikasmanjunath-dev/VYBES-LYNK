const DAY = 86_400_000;

/** Whole days a request has waited for an answer. Pass `updated_at`: sending again after a decline reuses the row and only moves updated_at.
 * null while it is under a day old (or the time is unreadable). */
export function waitingDays(sentAt: string, now = Date.now()): number | null {
  const t = Date.parse(sentAt);
  if (!Number.isFinite(t)) return null;
  const d = Math.floor((now - t) / DAY);
  return d >= 1 ? d : null;
}
