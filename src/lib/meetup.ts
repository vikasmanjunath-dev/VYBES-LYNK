import { cleanName, cleanText, feedUnsafe } from './text';

/**
 * Meet-up safety share (docs/design/P9_DESIGN_NOTES.md §1, plain-text route).
 * The app only composes a message the student sends themselves through their own messaging app. Nothing is stored or uploaded, there is no
 * GPS, no tracking and no reminder: Vybes Lynk does not watch over a meet-up and the wording says so.
 * The message carries first names only (never a phone, USN or e-mail) and the place is free text with links, handles and numbers refused.
 */
export const MEETUP_WINDOWS = [
  { mins: 30, label: '30 min' }, { mins: 60, label: '1 hour' }, { mins: 120, label: '2 hours' },
  { mins: 180, label: '3 hours' }, { mins: 360, label: '6 hours' },
] as const;
export const MEETUP_DAILY_LIMIT = 3;
export const MEETUP_NOTE = 'This is a message you send yourself. Vybes Lynk does not track you or check on you, so tell someone who can actually call you.';

export type MeetupProblem = 'place_short' | 'place_long' | 'place_contact' | null;

export function cleanPlace(raw: string): string { return cleanText(raw, false).replace(/\s+/g, ' ').trim(); }

/** Why the place text cannot be used, or null. */
export function meetupProblem(raw: string): MeetupProblem {
  const p = cleanPlace(raw);
  if (p.length < 3) return 'place_short';
  if (p.length > 80) return 'place_long';
  if (feedUnsafe(p) || /\d{6,}|\b\d[a-z]{2}\d{2}[a-z]{2,3}\d{3}\b/i.test(p)) return 'place_contact';
  return null;
}
export const meetupProblemText = (p: MeetupProblem): string =>
  p === 'place_short' ? 'Say where, in a few words.' : p === 'place_long' ? 'Keep the place under 80 characters.' : p === 'place_contact' ? 'Please leave out links, handles and phone numbers.' : '';

/** First name only: the other student's surname is not needed to be found, and is theirs to share. */
export function firstName(full: string): string { return cleanName(full).split(' ')[0] ?? ''; }

export function clockTime(d: Date): string {
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?([ap])m/i, (_, x: string) => ` ${x.toLowerCase()}m`);
}

export interface MeetupInput { otherName: string; place: string; windowMins: number; now?: Date }

export function composeMeetupMessage({ otherName, place, windowMins, now = new Date() }: MeetupInput): string {
  const end = new Date(now.getTime() + windowMins * 60_000);
  return [
    `Safety note: I am meeting ${firstName(otherName) || 'a friend from college'} (met through Vybes Lynk) at ${cleanPlace(place)}.`,
    `I plan to be back by ${clockTime(end)}. If you have not heard from me by then, please call me.`,
    'I will message you when I am home.',
  ].join('\n');
}

export function composeSafeMessage(): string { return 'I am safe and back home. Thanks for keeping an eye out.'; }

const usedKey = (userId: string, day: string) => `vl-meetup-${userId}-${day}`;
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
export function sharesToday(userId: string, now = new Date()): number {
  try { return Number(localStorage.getItem(usedKey(userId, dayOf(now)))) || 0; } catch { return 0; }
}
export function noteShare(userId: string, now = new Date()): void {
  try { localStorage.setItem(usedKey(userId, dayOf(now)), String(sharesToday(userId, now) + 1)); } catch { /* storage unavailable: the limit is a courtesy, not a gate */ }
}
