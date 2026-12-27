import { isoDay } from './dates';

export const CATS = ['food', 'travel', 'study', 'fun', 'other'] as const;
export type Cat = (typeof CATS)[number];
export interface Spend { id: string; amount: number; cat: Cat; note: string; date: string }
export interface Budget { limit: number; spends: Spend[] }
export function monthStats(b: Budget, now: Date = new Date()) {
  const month = isoDay(now).slice(0, 7);
  const mine = b.spends.filter((s) => s.date.startsWith(month));
  const spent = mine.reduce((n, s) => n + s.amount, 0), left = b.limit - spent;
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  return { spent, left, perDay: Math.floor(Math.max(0, left) / days), byCat: CATS.map((c) => [c, mine.filter((s) => s.cat === c).reduce((n, s) => n + s.amount, 0)] as const).filter(([, n]) => n > 0), spends: mine };
}
/** Six months are kept, at most 500 entries in each. Returns null when this month is full. */
export function addSpend(b: Budget, s: Spend, now: Date = new Date()): Budget | null {
  if (b.spends.filter((x) => x.date.slice(0, 7) === s.date.slice(0, 7)).length >= 500) return null;
  const oldest = isoDay(new Date(now.getFullYear(), now.getMonth() - 5, 1));
  return { ...b, spends: [s, ...b.spends.filter((x) => x.date >= oldest)] };
}
