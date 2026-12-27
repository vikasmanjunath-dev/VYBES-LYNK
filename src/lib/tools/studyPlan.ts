import { freeWindows } from '../timetable';
import type { TimetableSlot } from '../types';

/** One-hour blocks in free time, subjects taken in turn. */
export function fill(slots: TimetableSlot[], subjects: string[], perDay: number): { day: number; start: number; end: number; subject: string }[] {
  if (!subjects.length) return [];
  const out: { day: number; start: number; end: number; subject: string }[] = [];
  const free = freeWindows(slots, []);
  for (let day = 0; day <= 5; day++) {
    let left = perDay;
    for (const w of free.filter((x) => x.day === day))
      for (let start = w.start; left > 0 && start + 60 <= w.end; start += 60, left--) out.push({ day, start, end: start + 60, subject: subjects[out.length % subjects.length]! });
  }
  return out;
}
