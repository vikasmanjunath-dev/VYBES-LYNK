import { pct, type Subject } from './attendance';
import { monthStats, type Budget } from './budget';
import { addDays, isoDay } from './dates';
import type { Due } from './dues';
import type { Focus } from './focus';

/** Read-only summary: attendance now, spending this month, focus minutes of the last 7 days and finished work. */
export function report(x: { attendance: { min: number; subjects: Subject[] }; budget: Budget; focus: Focus; due: Due[] }, now: Date = new Date()) {
  const from = addDays(isoDay(now), -6);
  return {
    attendance: x.attendance.subjects.map((s) => [s.name, pct(s.attended, s.held)] as [string, number]),
    spent: monthStats(x.budget, now).spent,
    focus: Object.entries(x.focus.log).reduce((n, [d, m]) => n + (d >= from ? m : 0), 0),
    done: x.due.filter((d) => d.done).length,
  };
}
