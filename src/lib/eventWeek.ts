import { isToday } from './dayLabel';
const WEEK_MS = 7 * 24 * 3600_000;

/** True when an event starts (or is already running) within the next 7 days. */
export function inNextWeek(startsAt: string, endsAt: string | null | undefined, now = Date.now()): boolean {
  const s = Date.parse(startsAt);
  if (Number.isNaN(s)) return false;
  const e = endsAt ? Date.parse(endsAt) : NaN;
  const running = s <= now && !Number.isNaN(e) && e >= now;
  return running || (s >= now && s <= now + WEEK_MS);
}

/** True when an event starts today (and has not ended) or is running now. */
export function isTodayOrLive(e: { starts_at: string; phase: string }, now = Date.now()): boolean {
  return e.phase === 'live' || (e.phase === 'upcoming' && isToday(e.starts_at, now));
}
