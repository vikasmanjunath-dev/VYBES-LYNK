import { isoDay } from './dates';
import type { TimetableSlot } from '../types';

export interface Next { slot: TimetableSlot; state: 'now' | 'later' | 'other_day'; minutes: number; dayOffset: number }
export function nextClass(slots: TimetableSlot[], now: Date = new Date()): Next | null {
  const day = (now.getDay() + 6) % 7, min = now.getHours() * 60 + now.getMinutes();
  const all = slots.map((slot) => {
    let off = (slot.day - day + 7) % 7;
    if (off === 0 && slot.end <= min) off = 7;
    return { slot, off, at: off * 1440 + slot.start };
  }).sort((a, b) => a.at - b.at);
  const f = all[0];
  if (!f) return null;
  if (f.off === 0 && f.slot.start <= min) return { slot: f.slot, state: 'now', minutes: f.slot.end - min, dayOffset: 0 };
  return { slot: f.slot, state: f.off === 0 ? 'later' : 'other_day', minutes: f.at - min, dayOffset: f.off };
}
export const roomKey = (s: { day: number; start: number }): string => `${s.day}-${s.start}`;
export interface Item { at: number; label: string; note?: string }
/** Today's classes, events, work and exams in time order; untimed things come first. */
export function agenda(slots: TimetableSlot[], events: { title: string; venue: string; starts_at: string; phase: string }[], dues: { title: string; date: string; done: boolean }[], exams: { subject: string; date: string; time?: string }[], rooms: Record<string, string>, today: string, weekdayNo: number, classWord: string): Item[] {
  const mins = (d: Date) => d.getHours() * 60 + d.getMinutes();
  return [
    ...slots.filter((s) => s.day === weekdayNo).map((s) => ({ at: s.start, label: classWord, note: rooms[roomKey(s)] })),
    ...events.filter((e) => e.phase !== 'cancelled' && isoDay(new Date(e.starts_at)) === today).map((e) => ({ at: mins(new Date(e.starts_at)), label: e.title, note: e.venue })),
    ...exams.filter((e) => e.date === today).map((e) => ({ at: e.time ? Number(e.time.slice(0, 2)) * 60 + Number(e.time.slice(3, 5)) : -1, label: e.subject })),
    ...dues.filter((d) => !d.done && d.date <= today).map((d) => ({ at: -1, label: d.title })),
  ].sort((a, b) => a.at - b.at);
}
