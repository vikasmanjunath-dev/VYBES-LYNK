import { cleanName, cleanText } from './text';
import { EVENT_CATEGORIES, EVENT_LIMITS, type CampusEvent, type EventCategory, type EventPhase } from './types';

const HOUR = 3600_000;
export const categoryLabel = (c: EventCategory | string): string => EVENT_CATEGORIES.find((x) => x.id === c)?.label ?? 'Event';

/** <input type="datetime-local"> uses local wall-clock text with no zone: convert both ways. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export interface EventForm { title: string; venue: string; description: string; starts: string; ends: string; capacity: string }
export type EventErrors = Partial<Record<keyof EventForm, string>>;

/** Early feedback only: the server applies the same limits and is the authority. `minCapacity` = people already going (edit). */
export function validateEventForm(f: EventForm, now = Date.now(), minCapacity = 0, kept?: string): EventErrors {
  const out: EventErrors = {};
  const title = cleanName(f.title);
  if (title.length < EVENT_LIMITS.title[0] || title.length > EVENT_LIMITS.title[1]) out.title = `Use ${EVENT_LIMITS.title[0]}-${EVENT_LIMITS.title[1]} characters.`;
  if (cleanName(f.venue).length > EVENT_LIMITS.venue) out.venue = `At most ${EVENT_LIMITS.venue} characters.`;
  if (cleanText(f.description, true).trim().length > EVENT_LIMITS.description) out.description = `At most ${EVENT_LIMITS.description} characters.`;
  const s = f.starts ? new Date(f.starts).getTime() : NaN;
  if (Number.isNaN(s)) out.starts = 'Pick a start time.';
  else if (s < now - HOUR && !(kept && f.starts === toLocalInput(kept))) out.starts = 'The start time has passed.';
  else if (s > now + EVENT_LIMITS.maxDaysAhead * 24 * HOUR) out.starts = `Within the next ${EVENT_LIMITS.maxDaysAhead} days.`;
  if (f.ends) {
    const e = new Date(f.ends).getTime();
    if (Number.isNaN(e) || (!Number.isNaN(s) && e <= s)) out.ends = 'Must be after the start.';
    else if (!Number.isNaN(s) && e > s + EVENT_LIMITS.maxHours * HOUR) out.ends = `At most ${EVENT_LIMITS.maxHours} hours long.`;
  }
  if (f.capacity.trim()) {
    const c = Number(f.capacity);
    const min = Math.max(EVENT_LIMITS.capacityMin, minCapacity);
    if (!Number.isInteger(c) || c < min || c > EVENT_LIMITS.capacityMax) out.capacity = `Leave empty for no limit, or ${min}-${EVENT_LIMITS.capacityMax}.`;
  }
  return out;
}
export const hasErrors = (e: EventErrors) => Object.keys(e).length > 0;

/** "Tue 12 Nov, 5:30 pm" in the viewer's zone, plus the end time when it is the same day. */
export function whenText(e: Pick<CampusEvent, 'starts_at' | 'ends_at'>, locale?: string, to = ' to '): string {
  const s = new Date(e.starts_at);
  if (Number.isNaN(s.getTime())) return '';
  const day = s.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const t = (d: Date) => d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  if (!e.ends_at) return `${day}, ${t(s)}`;
  const en = new Date(e.ends_at);
  return en.toDateString() === s.toDateString() ? `${day}, ${t(s)}${to}${t(en)}` : `${day}, ${t(s)}${to}${en.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${t(en)}`;
}

export function goingText(e: Pick<CampusEvent, 'going_count' | 'capacity'>): string {
  return e.capacity ? `${e.going_count} of ${e.capacity} going` : `${e.going_count} going`;
}
/** Full for this person: nobody else can take a seat, so "going" joins the waitlist. */
export const isFull = (e: Pick<CampusEvent, 'going_count' | 'capacity' | 'my_rsvp'>): boolean => !!e.capacity && e.going_count >= e.capacity && e.my_rsvp !== 'going' && e.my_rsvp !== 'waitlist';

/** "Fay is going", "Fay and Gus are going", "Fay, Gus and 2 others you know are going". Only the viewer's own connections are ever counted. */
export function friendsText(e: Pick<CampusEvent, 'friends_going' | 'friend_names'>): string | null {
  const n = e.friends_going;
  if (n <= 0) return null;
  const names = e.friend_names.map((x) => x.split(' ')[0]!);
  if (n === 1) return `${names[0] ?? 'A friend'} is going`;
  if (n === 2) return `${names[0]} and ${names[1]} are going`;
  const rest = n - 2;
  return `${names[0]}, ${names[1]} and ${rest} other${rest === 1 ? '' : 's'} you know are going`;
}

/** What the viewer can do on an event. */
export function rsvpState(e: Pick<CampusEvent, 'is_mine' | 'phase' | 'my_rsvp'>): 'mine' | 'cancelled' | 'ended' | 'open' {
  if (e.is_mine) return 'mine';
  if (e.phase === 'cancelled') return 'cancelled';
  if (e.phase === 'ended') return 'ended';
  return 'open';
}

export const phaseBadge = (e: Pick<CampusEvent, 'phase' | 'is_mine' | 'my_rsvp'>): string | null => {
  if (e.phase === 'cancelled') return 'Cancelled';
  if (e.phase === 'live') return 'Happening now';
  if (e.phase === 'ended') return 'Ended';
  if (e.is_mine) return 'You host';
  if (e.my_rsvp === 'going') return "You're going";
  if (e.my_rsvp === 'interested') return 'Interested';
  if (e.my_rsvp === 'waitlist') return 'Waitlisted';
  return null;
};

/** Events I am going to that are live now or start within `windowMin` minutes, soonest first. Cancelled and ended ones are never listed. */
export function startingSoon<T extends Pick<CampusEvent, 'starts_at' | 'phase' | 'my_rsvp'>>(events: T[], now = Date.now(), windowMin = 180): T[] {
  return events
    .filter((e) => e.my_rsvp === 'going' && (e.phase === 'live' || (e.phase === 'upcoming' && Date.parse(e.starts_at) - now <= windowMin * 60_000 && Date.parse(e.starts_at) >= now)))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}
/** "On now", "in 20 min", "in 2 h 5 min". */
export interface SoonLabels { live: string; now: string; min: string; h: string; hm: string }
const EN_SOON: SoonLabels = { live: 'On now', now: 'Starting now', min: 'in {m} min', h: 'in {h} h', hm: 'in {h} h {m} min' };
export function startsInText(startsAt: string, phase: EventPhase, now = Date.now(), L: SoonLabels = EN_SOON): string {
  if (phase === 'live') return L.live;
  const m = Math.max(0, Math.round((Date.parse(startsAt) - now) / 60_000));
  if (m < 1) return L.now;
  const t = m < 60 ? L.min : m % 60 ? L.hm : L.h;
  return t.replace('{h}', String(Math.floor(m / 60))).replace('{m}', String(m % 60));
}
