import { deviceLocale } from './badgeText';
import type { FreeWindow, TimetableSlot } from './types';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const MIN_START = 360, MAX_END = 1320, MAX_SLOTS = 40;
/** Free-time windows are looked for Mon-Sat, 08:00-19:00, 30 minutes or longer (same as the SQL). */
export const WIN_START = 480, WIN_END = 1140, WIN_MIN = 30;

/** 0 = Monday. 1 January 2024 was one, so the system can name the day in the chosen language. */
export function dayName(day: number): string {
  const locale = deviceLocale();
  return locale ? new Date(2024, 0, 1 + day).toLocaleDateString(locale, { weekday: 'short' }) : DAYS[day] ?? '';
}
export function fmtMin(m: number): string {
  const locale = deviceLocale();
  if (locale) return new Date(2024, 0, 1, 0, m).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  const h = Math.floor(m / 60), mm = m % 60, h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export const fmtRange = (s: { start: number; end: number }) => `${fmtMin(s.start)}${deviceLocale() ? ' – ' : ' to '}${fmtMin(s.end)}`;
/** "09:30" for <input type=time>. */
export const toInput = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function fromInput(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v); if (!m) return null;
  const n = Number(m[1]) * 60 + Number(m[2]); return Number.isFinite(n) ? n : null;
}
export function validSlot(s: TimetableSlot): boolean {
  return Number.isInteger(s.day) && s.day >= 0 && s.day <= 6 && Number.isInteger(s.start) && Number.isInteger(s.end)
    && s.start % 5 === 0 && s.end % 5 === 0 && s.start >= MIN_START && s.end <= MAX_END && s.end > s.start;
}
export const sortSlots = (xs: TimetableSlot[]) => [...xs].sort((a, b) => a.day - b.day || a.start - b.start);

/** Windows where neither timetable has a class (mirror of public.timetable_overlap). */
export function freeWindows(a: TimetableSlot[], b: TimetableSlot[]): FreeWindow[] {
  const out: FreeWindow[] = [];
  const busy = [...a, ...b];
  for (let day = 0; day <= 5; day++) {
    let from = -1;
    for (let c = WIN_START; c <= WIN_END; c += 5) {
      const free = c < WIN_END && !busy.some((s) => s.day === day && c >= s.start && c < s.end);
      if (free && from < 0) from = c;
      if (!free && from >= 0) { if (c - from >= WIN_MIN) out.push({ day, start: from, end: c }); from = -1; }
    }
  }
  return out;
}

/** The class running now, or the next one starting later today. Nothing once the last class has ended. */
export function nowOrNext(slots: TimetableSlot[], at: Date = new Date()): { slot: TimetableSlot; now: boolean } | null {
  const day = (at.getDay() + 6) % 7, min = at.getHours() * 60 + at.getMinutes();
  const slot = sortSlots(slots).find((s) => s.day === day && s.end > min);
  return slot ? { slot, now: slot.start <= min } : null;
}

/** One day's classes added to another: overlapping ones are left out, and the list never passes the limit. */
export function copyDay(slots: TimetableSlot[], from: number, to: number): TimetableSlot[] {
  if (from === to) return slots;
  const out = [...slots];
  for (const s of slots.filter((x) => x.day === from)) {
    if (out.length >= MAX_SLOTS) break;
    if (!out.some((x) => x.day === to && x.start < s.end && s.start < x.end)) out.push({ ...s, day: to });
  }
  return sortSlots(out);
}
