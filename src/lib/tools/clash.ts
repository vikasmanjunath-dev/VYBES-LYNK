import { fmtRange } from '../timetable';
import type { TimetableSlot } from '../types';
import { isoDay } from './dates';

/** Classes and exams that overlap an event. Back-to-back is not a clash. An exam is taken as three hours. */
export function clashes(event: { starts_at: string; ends_at: string | null }, slots: TimetableSlot[], exams: { subject: string; date: string; time?: string }[]): { kind: 'class' | 'exam'; label: string }[] {
  const s = new Date(event.starts_at);
  if (Number.isNaN(s.getTime())) return [];
  const from = s.getHours() * 60 + s.getMinutes();
  const long = event.ends_at ? (new Date(event.ends_at).getTime() - s.getTime()) / 60_000 : 60;
  const to = from + (long > 0 ? long : 60);
  const over = (a: number, b: number) => a < to && b > from;
  const day = (s.getDay() + 6) % 7;
  return [
    ...slots.filter((x) => x.day === day && over(x.start, x.end)).map((x) => ({ kind: 'class' as const, label: fmtRange(x) })),
    ...exams.filter((e) => {
      if (e.date !== isoDay(s)) return false;
      if (!e.time) return true;
      const at = Number(e.time.slice(0, 2)) * 60 + Number(e.time.slice(3, 5));
      return over(at, at + 180);
    }).map((e) => ({ kind: 'exam' as const, label: e.subject })),
  ];
}
