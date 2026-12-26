import { deviceLocale } from './badgeText';
import type { MutualConnections, Profile, ReportOutcome } from './types';

const DAY = 86400_000;

/** Facts the profile already shows, nothing more: when they joined and whether the profile is filled in. */
export function profileBadges(p: Pick<Profile, 'created_at' | 'bio' | 'interests' | 'vibes'>, now = Date.now()): string[] {
  const out: string[] = [];
  const t = new Date(p.created_at).getTime();
  if (!Number.isNaN(t)) {
    out.push(now - t < 30 * DAY ? 'New this month' : `Member since ${new Date(t).toLocaleDateString(deviceLocale(), { month: 'short', year: 'numeric' })}`);
  }
  if (p.bio.trim() && p.interests.length >= 3 && p.vibes.length >= 1) out.push('Profile filled in');
  return out;
}

/** "3 mutual connections: Fay, Gus, Al and 0 more" is clumsy; this words it. */
export function mutualText(m: MutualConnections): string | null {
  if (m.total <= 0) return null;
  const names = m.people.map((p) => p.full_name.split(' ')[0]!);
  const more = m.total - names.length;
  const list = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${m.total} mutual connection${m.total === 1 ? '' : 's'}: ${list}${more > 0 ? ` and ${more} more` : ''}`;
}

export const OUTCOME_TEXT: Record<ReportOutcome['outcome'], string> = {
  open: 'Waiting for a moderator',
  no_action: 'Reviewed. No action was needed',
  action_taken: 'Reviewed. Action was taken',
};
export const KIND_TEXT: Record<ReportOutcome['kind'], string> = { person: 'Person', circle: 'Circle', teamup: 'Team-up post', event: 'Event' };

// ---- icebreakers: opening lines built from what two people already share ----
const GENERIC = [
  "What are you working on this week?",
  "Any club or event on campus you'd recommend?",
  "What's the best thing about your branch so far?",
  "Where do you usually hang out between classes?",
  "What's one thing you wish you'd known in your first year?",
];
function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Up to `n` openers, shared interests and vibes first, then generic ones. Stable for a given pair so it does not flicker. */
export function icebreakers(me: Pick<Profile, 'id' | 'interests' | 'vibes'> | null, other: Pick<Profile, 'id' | 'interests' | 'vibes'> | undefined, count = 3): string[] {
  const n = Math.min(Math.max(count, 1), 5);
  const out: string[] = [];
  if (me && other) {
    const mine = new Set(me.interests);
    for (const i of other.interests.filter((x) => mine.has(x)).slice(0, 2)) out.push(`What got you into ${i}?`);
    const v = other.vibes.find((x) => me.vibes.includes(x));
    if (v && out.length < n) out.push(`We both have the ${v} vibe. How would you describe yours?`);
  }
  const start = hash(`${me?.id ?? ''}|${other?.id ?? ''}`) % GENERIC.length;
  for (let k = 0; out.length < n && k < GENERIC.length; k++) out.push(GENERIC[(start + k) % GENERIC.length]!);
  return out.slice(0, n);
}

// ---- quiet hours: device-local, mutes in-app pop-ups (toasts) for a daily window; unread badges still update ----
export interface QuietHours { on: boolean; start: string; end: string }
export const DEFAULT_QUIET: QuietHours = { on: false, start: '22:00', end: '07:00' };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const key = (userId: string) => `vl-quiet:${userId}`;

export function parseQuiet(raw: string | null): QuietHours {
  if (!raw) return DEFAULT_QUIET;
  try {
    const q = JSON.parse(raw) as Partial<QuietHours>;
    return { on: q.on === true, start: typeof q.start === 'string' && HHMM.test(q.start) ? q.start : DEFAULT_QUIET.start, end: typeof q.end === 'string' && HHMM.test(q.end) ? q.end : DEFAULT_QUIET.end };
  } catch { return DEFAULT_QUIET; }
}
export function loadQuiet(userId: string): QuietHours {
  try { return parseQuiet(localStorage.getItem(key(userId))); } catch { return DEFAULT_QUIET; }
}
export function saveQuiet(userId: string, q: QuietHours): void {
  try { localStorage.setItem(key(userId), JSON.stringify(q)); } catch { /* storage unavailable: the setting just does not stick */ }
}
/** Start inclusive, end exclusive; a window that crosses midnight (22:00-07:00) wraps. Equal start and end means never. */
export function inQuietHours(q: QuietHours, now: Date = new Date()): boolean {
  if (!q.on) return false;
  const s = mins(q.start); const e = mins(q.end); const t = now.getHours() * 60 + now.getMinutes();
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}
export const quietNow = (userId: string, now: Date = new Date()): boolean => inQuietHours(loadQuiet(userId), now);

// ---- notification types: device-local switches for which in-app pop-ups appear; unread counts and badges are unaffected ----
export type NotifyKind = 'requests' | 'accepts' | 'messages';
export type NotifyPrefs = Record<NotifyKind, boolean>;
export const NOTIFY_KINDS: { kind: NotifyKind; label: string; hint: string }[] = [
  { kind: 'requests', label: 'Connection requests', hint: 'When someone asks to connect' },
  { kind: 'accepts', label: 'Accepted requests', hint: 'When someone accepts yours' },
  { kind: 'messages', label: 'New messages', hint: 'When a connection messages you' },
];
export const DEFAULT_NOTIFY: NotifyPrefs = { requests: true, accepts: true, messages: true };
const nkey = (userId: string) => `vl-notify:${userId}`;
export function parseNotify(raw: string | null): NotifyPrefs {
  if (!raw) return DEFAULT_NOTIFY;
  try {
    const o = JSON.parse(raw) as Partial<NotifyPrefs>;
    return { requests: o.requests !== false, accepts: o.accepts !== false, messages: o.messages !== false };
  } catch { return DEFAULT_NOTIFY; }
}
export function loadNotify(userId: string): NotifyPrefs {
  try { return parseNotify(localStorage.getItem(nkey(userId))); } catch { return DEFAULT_NOTIFY; }
}
export function saveNotify(userId: string, n: NotifyPrefs): void {
  try { localStorage.setItem(nkey(userId), JSON.stringify(n)); } catch { /* storage unavailable: the setting just does not stick */ }
}
export const notifyAllowed = (userId: string, kind: NotifyKind): boolean => loadNotify(userId)[kind];
