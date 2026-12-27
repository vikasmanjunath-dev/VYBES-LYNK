import { addDays, daysUntil, isDay } from './dates';

export interface PlanDay { date: string; items: string[]; revision: boolean }
/** Days from today to the day before the exam: modules first, spaced repeats in spare days, the last day revises all. */
export function plan(modules: string[], today: string, exam: string): PlanDay[] {
  if (!modules.length || !isDay(today) || !isDay(exam)) return [];
  const n = Math.min(120, daysUntil(exam, new Date(`${today}T12:00`)));
  if (n <= 0) return [];
  const last = { date: addDays(today, n - 1), items: modules, revision: true };
  if (n === 1) return [last];
  const d = n - 1, per = Math.ceil(modules.length / d);
  const out: PlanDay[] = [];
  for (let i = 0; i < d; i++) {
    let items = modules.slice(i * per, i * per + per);
    if (!items.length) {
      const first = Math.ceil(modules.length / per);
      items = modules.filter((_, m) => [1, 3, 7].includes(i - Math.floor(m / per)));
      if (!items.length) items = [modules[(i - first) % modules.length]!];
    }
    out.push({ date: addDays(today, i), items, revision: false });
  }
  return [...out, last];
}
