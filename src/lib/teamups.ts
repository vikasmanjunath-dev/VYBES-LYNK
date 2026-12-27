import { isToday } from './dayLabel';
import { TEAMUP_KINDS, TEAMUP_LIMITS, type Teamup, type TeamupDraft, type TeamupKind } from './types';
import { cleanName, cleanText } from './text';

export const kindLabel = (k: TeamupKind | string): string => TEAMUP_KINDS.find((x) => x.id === k)?.label ?? 'Post';

/** Early feedback only: the server applies the same limits and is the authority. */
export function validateTeamupDraft(d: Pick<TeamupDraft, 'title' | 'details' | 'subject' | 'slots'>): { title?: string; details?: string; subject?: string; slots?: string } {
  const out: { title?: string; details?: string; subject?: string; slots?: string } = {};
  const title = cleanName(d.title);
  if (title.length < TEAMUP_LIMITS.title[0] || title.length > TEAMUP_LIMITS.title[1]) out.title = `Use ${TEAMUP_LIMITS.title[0]}-${TEAMUP_LIMITS.title[1]} characters.`;
  if (cleanText(d.details, true).trim().length > TEAMUP_LIMITS.details) out.details = `At most ${TEAMUP_LIMITS.details} characters.`;
  if (cleanName(d.subject).length > TEAMUP_LIMITS.subject) out.subject = `At most ${TEAMUP_LIMITS.subject} characters.`;
  if (!Number.isInteger(d.slots) || d.slots < 1 || d.slots > TEAMUP_LIMITS.slotsMax) out.slots = `Choose 1-${TEAMUP_LIMITS.slotsMax}.`;
  return out;
}

/** "3 days left", "Ends today", "Ended". Based on the expiry instant, in whole days rounded up. */
export function timeLeft(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return 'Ended';
  const days = Math.ceil(ms / 86400_000);
  if (ms < 86400_000 && isToday(iso, now)) return 'Ends today';
  return `${days} day${days === 1 ? '' : 's'} left`;
}

export const placesLeft = (t: Pick<Teamup, 'slots' | 'accepted_count'>): number => Math.max(t.slots - t.accepted_count, 0);
export const placesText = (t: Pick<Teamup, 'slots' | 'accepted_count'>): string =>
  `${t.accepted_count} of ${t.slots} ${t.slots === 1 ? 'place' : 'places'} taken`;

/** What the viewer can do on a post they did not write. */
export function applyState(t: Pick<Teamup, 'is_mine' | 'status' | 'my_response'>): 'mine' | 'pending' | 'accepted' | 'declined' | 'full' | 'ended' | 'can_apply' {
  if (t.is_mine) return 'mine';
  if (t.my_response === 'pending' || t.my_response === 'accepted' || t.my_response === 'declined') return t.my_response;
  if (t.status === 'filled') return 'full';
  if (t.status !== 'open') return 'ended';
  return 'can_apply';
}

export const statusBadge = (t: Pick<Teamup, 'status' | 'is_mine' | 'my_response' | 'pending_count'>): string | null => {
  if (t.is_mine) {
    if (t.status === 'closed') return 'Closed';
    if (t.status === 'expired') return 'Ended';
    if (t.status === 'filled') return 'Team full';
    return t.pending_count ? `${t.pending_count} waiting` : 'You posted';
  }
  if (t.my_response === 'accepted') return "You're in";
  if (t.my_response === 'pending') return 'Waiting';
  if (t.my_response === 'declined') return 'Not this time';
  if (t.status === 'filled') return 'Team full';
  return null;
};

/** Soonest to close first; posts without a readable end time go last. */
export function byEndingSoon<T extends { expires_at: string }>(posts: T[]): T[] {
  const at = (p: T) => { const n = Date.parse(p.expires_at); return Number.isNaN(n) ? Infinity : n; };
  return [...posts].sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
}
