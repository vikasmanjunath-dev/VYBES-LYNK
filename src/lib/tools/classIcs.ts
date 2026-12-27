import { esc, fold } from '../ics';
import type { TimetableSlot } from '../types';
import { roomKey } from './today';

const two = (n: number) => String(n).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`;
/** Weekly classes in floating local time, plus exams as all-day entries. */
export function classesToIcs(slots: TimetableSlot[], rooms: Record<string, string>, exams: { id?: string; subject: string; date: string }[], now: Date, label: string): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VYBES LYNK//Classes//EN'];
  const today = (now.getDay() + 6) % 7, minute = now.getHours() * 60 + now.getMinutes();
  for (const s of slots) {
    let ahead = (s.day - today + 7) % 7;
    if (ahead === 0 && s.end <= minute) ahead = 7;
    const date = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead));
    const at = (m: number) => `${date}T${two(Math.floor(m / 60))}${two(m % 60)}00`;
    const room = rooms[roomKey(s)];
    lines.push('BEGIN:VEVENT', `UID:class-${s.day}-${s.start}@vybes-lynk`, `DTSTAMP:${stamp}`, `DTSTART:${at(s.start)}`, `DTEND:${at(s.end)}`, 'RRULE:FREQ=WEEKLY;COUNT=20',
      `SUMMARY:${esc(label)}`, ...(room ? [`LOCATION:${esc(room)}`] : []), 'END:VEVENT');
  }
  for (const [i, e] of exams.entries()) lines.push('BEGIN:VEVENT', `UID:exam-${e.id ?? i}@vybes-lynk`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `SUMMARY:${esc(e.subject)}`, 'END:VEVENT');
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
