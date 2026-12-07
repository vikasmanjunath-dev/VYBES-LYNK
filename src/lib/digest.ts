import { translate, type Key } from './i18n';
import type { CampusEvent, Connection } from './types';

const DAY = 86400_000;

/** ISO-8601 week key ("2026-W46"): the digest shows once per week until dismissed. Weeks start on Monday. */
export function weekKey(d: Date): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dow = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dow); // Thursday of this week decides the year
  const y = t.getUTCFullYear();
  const week = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
  return `${y}-W${String(week).padStart(2, '0')}`;
}

export interface DigestInput {
  now: number;
  me: string;
  connections: Pick<Connection, 'status' | 'requester_id' | 'receiver_id' | 'updated_at'>[];
  unread: Record<string, number>;
  /** Events I RSVPed to (any phase; only upcoming / live inside the next 7 days count). */
  events: Pick<CampusEvent, 'id' | 'title' | 'phase' | 'starts_at' | 'my_rsvp' | 'friends_going'>[];
  /** Answers waiting on my team-up posts. */
  pendingAnswers: number;
}
export interface DigestItem { id: string; text: string; to?: string }

/** What happened or is coming up this week, from data the app already loads. Empty when there is nothing to say. */
export function buildDigest(i: DigestInput, t: (k: Key) => string = (k) => translate('en', k)): DigestItem[] {
  const say = (n: number, one: Key, many: Key) => t(n === 1 ? one : many).replace('{n}', String(n));
  const out: DigestItem[] = [];
  const waiting = i.connections.filter((c) => c.status === 'pending' && c.receiver_id === i.me).length;
  if (waiting > 0) out.push({ id: 'requests', text: say(waiting, 'wd.req1', 'wd.reqN'), to: '#pending-heading' });
  const unread = Object.values(i.unread).reduce((n, x) => n + x, 0);
  if (unread > 0) out.push({ id: 'unread', text: say(unread, 'wd.unread1', 'wd.unreadN'), to: '#connections-heading' });
  const fresh = i.connections.filter((c) => c.status === 'accepted' && i.now - new Date(c.updated_at).getTime() < 7 * DAY && i.now >= new Date(c.updated_at).getTime()).length;
  if (fresh > 0) out.push({ id: 'new', text: say(fresh, 'wd.new1', 'wd.newN') });
  const soon = i.events
    .filter((e) => e.my_rsvp === 'going' && (e.phase === 'upcoming' || e.phase === 'live') && new Date(e.starts_at).getTime() < i.now + 7 * DAY)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.id.localeCompare(b.id));
  if (soon.length > 0) {
    let names = soon.slice(0, 2).map((e) => e.title).join(', ');
    // titles are other people's text: a function replacement keeps "$&" and friends literal
    if (soon.length > 2) { const first = names; names = t('wd.more').replace('{n}', String(soon.length - 2)).replace('{names}', () => first); }
    const friends = soon.reduce((n, e) => n + e.friends_going, 0);
    const line = say(soon.length, 'wd.ev1', 'wd.evN').replace('{names}', () => names + (friends > 0 ? say(friends, 'wd.friend1', 'wd.friendN') : ''));
    out.push({ id: 'events', text: line, to: '/events' });
  }
  if (i.pendingAnswers > 0) out.push({ id: 'answers', text: say(i.pendingAnswers, 'wd.ans1', 'wd.ansN'), to: '/teamups' });
  return out;
}

const seenKey = (userId: string) => `vl-digest-seen:${userId}`;
export function digestSeen(userId: string, now = new Date()): boolean {
  try { return localStorage.getItem(seenKey(userId)) === weekKey(now); } catch { return false; }
}
export function markDigestSeen(userId: string, now = new Date()): void {
  try { localStorage.setItem(seenKey(userId), weekKey(now)); } catch { /* storage unavailable: it just shows again */ }
}
