const two = (n: number) => String(n).padStart(2, '0');
/** Local calendar day as YYYY-MM-DD. */
export const isoDay = (d: Date = new Date()): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** Whole local days from today to `iso`; negative when past. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
export const addDays = (iso: string, n: number): string => {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDay(new Date(y!, m! - 1, d! + n));
};
/** 0 = Monday, as in the timetable. */
export const weekday = (iso: string): number => { const [y, m, d] = iso.split('-').map(Number); return (new Date(y!, m! - 1, d!).getDay() + 6) % 7; };
/** Which words say how far a date is: overdue, today, tomorrow or in n days. */
export function dueLabel(iso: string, now?: Date): { key: 'd_over' | 'd_today' | 'd_tomorrow' | 'd_in'; n: number } {
  const n = daysUntil(iso, now);
  return { key: n < 0 ? 'd_over' : n === 0 ? 'd_today' : n === 1 ? 'd_tomorrow' : 'd_in', n: Math.abs(n) };
}
