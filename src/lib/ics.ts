import type { CampusEvent, TimetableSlot } from './types';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[;,]/g, (c) => '\\' + c).replace(/\r\n|[\r\n]/g, '\\n'); // a lone CR must not start a new calendar line
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** RFC 5545 lines are folded at 75 octets of UTF-8, between characters: Kannada, Hindi and emoji are several bytes each. */
function fold(line: string): string {
  const bytes = (c: string) => { const n = c.codePointAt(0)!; return n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4; };
  const out: string[] = [];
  let part = '', size = 0;
  for (const c of line) { // iterates code points, so a surrogate pair is never split
    const b = bytes(c);
    if (size + b > 74) { out.push(part); part = ''; size = 0; } // 74 leaves room for the continuation space
    part += c; size += b;
  }
  out.push(part);
  return out.join('\r\n ');
}

export function eventsToIcs(events: (Pick<CampusEvent, 'id' | 'title' | 'description' | 'venue' | 'starts_at' | 'ends_at'> & { my_rsvp?: string | null })[], now = new Date(), reminder = 'Starts in 30 minutes'): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VYBES LYNK//Campus events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    const start = new Date(e.starts_at);
    if (Number.isNaN(start.getTime())) continue;
    let end = e.ends_at ? new Date(e.ends_at) : new Date(start.getTime() + 3_600_000);
    if (!(end > start)) end = new Date(start.getTime() + 3_600_000);   // an end at or before the start is invalid in a calendar
    lines.push('BEGIN:VEVENT', `UID:${e.id}@vybes-lynk`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `STATUS:${e.my_rsvp === 'interested' || e.my_rsvp === 'waitlist' ? 'TENTATIVE' : 'CONFIRMED'}`,
      `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.venue)}`, ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
      'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${esc(reminder)}`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** One semester of weekly repeats; a timetable has no end date of its own. */
export const TIMETABLE_WEEKS = 18;

/** The timetable as weekly calendar entries in floating time (09:00 stays 09:00 on any device). */
export function timetableToIcs(slots: TimetableSlot[], label: string, now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VYBES LYNK//Timetable//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const today = (now.getDay() + 6) % 7, minute = now.getHours() * 60 + now.getMinutes();   // 0 = Monday, as in the timetable
  for (const s of slots) {
    let ahead = (s.day - today + 7) % 7;
    if (ahead === 0 && s.end <= minute) ahead = 7;
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
    const at = (m: number) => `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}T${two(Math.floor(m / 60))}${two(m % 60)}00`;
    lines.push('BEGIN:VEVENT', `UID:tt-${s.day}-${s.start}-${s.end}@vybes-lynk`, `DTSTAMP:${stamp(now)}`, `DTSTART:${at(s.start)}`, `DTEND:${at(s.end)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${TIMETABLE_WEEKS}`, `SUMMARY:${esc(label)}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(name: string, ics: string): void {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `${name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'events'}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
