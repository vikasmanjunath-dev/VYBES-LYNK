import { daysUntil, isDay } from './dates';
/** Which week of the semester it is; null unless the end is after the start. */
export function week(start: string, end: string, now: Date = new Date()): { n: number; of: number; pct: number } | null {
  if (!isDay(start) || !isDay(end) || end <= start) return null;
  const total = daysUntil(end, new Date(`${start}T12:00`)), done = Math.min(total, Math.max(0, -daysUntil(start, now)));
  const of = Math.ceil(total / 7);
  return { n: done ? Math.min(of, Math.floor(done / 7) + 1) : 0, of, pct: Math.round((done * 100) / total) };
}
