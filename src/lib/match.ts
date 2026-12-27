import { translate, type Key } from './i18n';
import type { Profile, Suggestion } from './types';

type T = (k: Key) => string;
const EN: T = (k) => translate('en', k);
// function replacements keep user text containing "$&" literal
const fill = (s: string, name: string, value: string) => s.replace(`{${name}}`, () => value);

const list = (xs: string[], max = 2): string => {
  const shown = xs.slice(0, max);
  const rest = xs.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ` +${rest}` : '');
};

/** Short, human reasons behind a suggestion, most specific first. Every item is something both people can already see. */
export function reasonChips(s: Pick<Suggestion, 'shared_interests' | 'shared_vibes' | 'shared_circles' | 'mutuals' | 'cross_branch' | 'branch'>, myBranch?: string, t: T = EN): string[] {
  const out: string[] = [];
  if (s.shared_circles.length) out.push(fill(t('mr.circle'), 'x', list(s.shared_circles, 1)));
  if (s.shared_interests.length) out.push(fill(t('mr.into'), 'x', list(s.shared_interests)));
  if (s.shared_vibes.length) out.push(fill(t('mr.vibe'), 'x', list(s.shared_vibes)));
  if (s.mutuals > 0) out.push(fill(t(s.mutuals === 1 ? 'mr.mut1' : 'mr.mutN'), 'n', String(s.mutuals)));
  if (s.cross_branch) out.push(myBranch ? fill(fill(t('mr.meets'), 'a', s.branch ?? ''), 'b', myBranch) : fill(t('mr.from'), 'a', s.branch ?? ''));
  return out;
}

export interface MatchPart { key: string; label: string; points: number; max: number; detail: string }

/** The same weights as public.suggested_people, itemised so "why this match?" is fully transparent. Parts that scored 0 are omitted. */
export function matchBreakdown(s: Pick<Suggestion, 'shared_interests' | 'shared_vibes' | 'shared_circles' | 'mutuals' | 'cross_branch' | 'year'>, myYear?: number | null, t: T = EN): MatchPart[] {
  const parts: MatchPart[] = [];
  const add = (key: string, label: string, points: number, max: number, detail: string) => { if (points > 0) parts.push({ key, label, points, max, detail }); };
  add('interests', t('mb.interests'), 3 * Math.min(s.shared_interests.length, 5), 15, list(s.shared_interests, 5));
  add('vibes', t('mb.vibes'), 2 * Math.min(s.shared_vibes.length, 3), 6, list(s.shared_vibes, 3));
  add('circles', t('mb.circles'), 4 * Math.min(s.shared_circles.length, 3), 12, list(s.shared_circles, 3));
  add('mutuals', t('mb.mutuals'), 3 * Math.min(s.mutuals, 3), 9, fill(t('mb.common'), 'n', String(s.mutuals)));
  add('year', t('mb.year'), myYear != null && s.year === myYear ? 1 : 0, 1, fill(t('fi.yearN'), 'n', String(s.year)));
  add('cross', t('mb.cross'), s.cross_branch && (s.shared_interests.length + s.shared_vibes.length) > 0 ? 2 : 0, 2, t('mb.new'));
  return parts;
}

/** What a search result has in common with me, from public profile fields only (no server call). */
export function sharedWithMe(me: Pick<Profile, 'interests' | 'vibes'> | null | undefined, other: Pick<Profile, 'interests' | 'vibes'>, t: T = EN): string | null {
  if (!me) return null;
  const i = other.interests.filter((x) => me.interests.includes(x));
  const v = other.vibes.filter((x) => me.vibes.includes(x));
  const parts: string[] = [];
  if (i.length) parts.push(fill(t('mb.like'), 'x', list(i, 3)));
  if (v.length) parts.push(fill(t('mb.sameVibe'), 'x', list(v)));
  if (!parts.length) return null;
  const s = parts.join(' · ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Interests and vibes both people list, ignoring case, in the other person's spelling. */
export function inCommon(me: Pick<Profile, 'interests' | 'vibes'> | null | undefined, other: Pick<Profile, 'interests' | 'vibes'>): string[] {
  if (!me) return [];
  const mine = new Set([...me.interests, ...me.vibes].map((x) => x.toLowerCase()));
  return [...other.interests, ...other.vibes].filter((x) => mine.has(x.toLowerCase()));
}

/** Most shared interests and vibes first; otherwise the loaded order. */
export function sortByCommon<P extends Pick<Profile, 'interests' | 'vibes'>>(me: Pick<Profile, 'interests' | 'vibes'> | null | undefined, people: P[]): P[] {
  return [...people].sort((a, b) => inCommon(me, b).length - inCommon(me, a).length);
}

/** 0-98 "vibe match" from the server score (max useful score is about 24). Hidden below 3 so weak matches are not oversold. */
export function matchPercent(score: number): number | null {
  return score < 3 ? null : Math.min(98, Math.round((score / 24) * 100));
}

/** Same idea for any profile pair, from public interests and vibes only (max 5 interests x3 + 3 vibes x2 = 21). */
export function profileMatchPercent(me: Pick<Profile, 'interests' | 'vibes'> | null | undefined, other: Pick<Profile, 'interests' | 'vibes'>): number | null {
  if (!me) return null;
  const i = other.interests.filter((x) => me.interests.includes(x)).length;
  const v = other.vibes.filter((x) => me.vibes.includes(x)).length;
  const score = 3 * Math.min(i, 5) + 2 * Math.min(v, 3);
  return score < 3 ? null : Math.min(98, Math.round((score / 21) * 100));
}

// "Not now" is remembered on this device only: it is a convenience, not data worth holding on the server.
const KEY = (userId: string) => `vl-suggest-dismissed:${userId}`;
const CAP = 200;
export function loadDismissed(userId: string): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY(userId)) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch { return new Set(); }
}
export function addDismissed(userId: string, otherId: string): Set<string> {
  const s = loadDismissed(userId);
  s.add(otherId);
  const arr = [...s].slice(-CAP);
  try { localStorage.setItem(KEY(userId), JSON.stringify(arr)); } catch { /* storage may be unavailable */ }
  return new Set(arr);
}
