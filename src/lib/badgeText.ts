import { isToday } from './dayLabel';
import { getLang } from './i18n';
import type { Key, Lang } from './i18n';

/** Translation key for a card badge written by phaseBadge / statusBadge. */
const KEYS: Record<string, Key> = {
  Cancelled: 'bg.cancelled', 'Happening now': 'bg.live', Ended: 'cd.ended', 'You host': 'bg.host', "You're going": 'bg.going', Interested: 'bg.interested', Waitlisted: 'bg.waitlisted',
  Closed: 'bg.closed', 'Team full': 'bg.teamFull', 'You posted': 'bg.posted', "You're in": 'bg.in', Waiting: 'bg.waiting', 'Not this time': 'bg.declined',
};

export function badgeText(badge: string, t: (k: Key) => string): string {
  const waiting = /^(\d+) waiting$/.exec(badge);
  if (waiting) return t('bg.waitingN').replace('{n}', waiting[1]!);
  const key = KEYS[badge];
  return key ? t(key) : badge;
}

/** The same for the facts written by trust.profileBadges. */
export function factText(fact: string, t: (k: Key) => string): string {
  const since = /^Member since (.+)$/.exec(fact);
  if (since) return t('pf.since').replace('{d}', since[1]!);
  return fact === 'New this month' ? t('pf.new') : fact === 'Profile filled in' ? t('pf.filled') : fact;
}

export function friendsLine(count: number, fullNames: string[], t: (k: Key) => string): string | null {
  if (count <= 0) return null;
  const [a, b] = fullNames.map((x) => x.split(' ')[0]!);
  const key: Key = count === 1 ? 'bg.friend1' : count === 2 ? 'bg.friend2' : count === 3 ? 'bg.friend3' : 'bg.friendN';
  return t(key).replace('{a}', a ?? t('bg.aFriend')).replace('{b}', b ?? t('bg.aFriend')).replace('{n}', String(count - 2));
}

/** Locale and range joiner for dates on cards; English keeps the device's own format. */
export const dateLocale = (lang: Lang): [string | undefined, string] => (lang === 'en' ? [undefined, ' to '] : [`${lang}-IN`, ' – ']);

/** The locale to format dates with, for code outside React; undefined keeps the device's English format. */
export const deviceLocale = () => dateLocale(getLang())[0];

/** "3 days left" / "Ends today" / "Ended" for a team-up, in the chosen language (same rounding as teamups.timeLeft). */
export function endsText(expiresAt: string, t: (k: Key) => string, now = Date.now()): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (!(ms > 0)) return t('cd.ended');
  if (ms < 86_400_000 && isToday(expiresAt, now)) return t('cd.today');
  const days = Math.ceil(ms / 86_400_000);
  return days === 1 ? t('cd.day1') : t('cd.dayN').replace('{n}', String(days));
}
