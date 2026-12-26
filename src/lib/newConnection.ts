const NEW_HOURS = 48;

/** True for a connection made in the last 48 hours (by `updated_at`, the accept time); false for older, future or unreadable times. */
export function isNewConnection(acceptedAt: string, now = Date.now()): boolean {
  return isRecent(acceptedAt, NEW_HOURS, now);
}

/** True when `iso` is less than `hours` ago; false for the future and for unreadable times. */
export function isRecent(iso: string, hours: number, now = Date.now()): boolean {
  const t = Date.parse(iso);
  const age = now - t;
  return Number.isFinite(t) && age >= 0 && age < hours * 3_600_000;
}

/** Whole days since the connection was accepted; null for future or unreadable times. */
export function connectedDays(acceptedAt: string, now = Date.now()): number | null {
  const t = Date.parse(acceptedAt);
  if (!Number.isFinite(t) || t > now) return null;
  return Math.floor((now - t) / 86_400_000);
}
