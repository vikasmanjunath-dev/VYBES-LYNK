import { addDays, daysUntil, isDay, weekday } from './dates';
export interface Subject { id: string; name: string; held: number; attended: number; days: number[] }
export const clampMin = (m: number): number => Math.min(99, Math.max(1, Math.round(m) || 85));
export const pct = (attended: number, held: number): number => (held ? Math.floor((attended * 100) / held) : 100);
/** Classes that can be missed in a row without falling below `min` percent. */
export const canSkip = (a: number, h: number, min: number): number => Math.max(0, Math.floor((a * 100) / clampMin(min)) - h);
/** Classes that must be attended in a row to get back to `min` percent. */
export function mustAttend(a: number, h: number, min: number): number {
  const m = clampMin(min);
  return Math.max(0, Math.ceil((m * h - 100 * a) / (100 - m)));
}

/** Attendance if every class in the inclusive range is missed; null for a reversed, invalid or longer than 60 day range. */
export function afterLeave(subjects: Subject[], from: string, to: string, min: number): { id: string; pct: number; under: boolean }[] | null {
  if (!isDay(from) || !isDay(to) || to < from || daysUntil(to, new Date(`${from}T12:00`)) >= 60) return null;
  const days: number[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(weekday(d));
  return subjects.map((s) => {
    const p = pct(s.attended, s.held + days.filter((d) => s.days.includes(d)).length);
    return { id: s.id, pct: p, under: p < clampMin(min) };
  });
}
