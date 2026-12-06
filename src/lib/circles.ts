import { CIRCLE_LIMITS, CIRCLE_TOPICS, type CircleDraft, type CircleRole, type CircleTopic } from './types';
import { cleanName, cleanText } from './text';

export const topicLabel = (t: CircleTopic | string): string => CIRCLE_TOPICS.find((x) => x.id === t)?.label ?? 'Other';

/** Early feedback only: the server applies the same limits and is the authority. Returns an error message or null. */
export function validateCircleDraft(d: CircleDraft): { name?: string; description?: string } {
  const out: { name?: string; description?: string } = {};
  const name = cleanName(d.name);
  if (name.length < CIRCLE_LIMITS.name[0] || name.length > CIRCLE_LIMITS.name[1]) out.name = `Use ${CIRCLE_LIMITS.name[0]}-${CIRCLE_LIMITS.name[1]} characters.`;
  if (cleanText(d.description, true).trim().length > CIRCLE_LIMITS.description) out.description = `At most ${CIRCLE_LIMITS.description} characters.`;
  return out;
}

/** ISO instant -> value for <input type="datetime-local"> in the viewer's own time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** <input type="datetime-local"> value -> ISO instant (null when empty or invalid). */
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** The server accepts a meet-up from one hour ago to 90 days ahead. */
export function meetWindow(now = Date.now()): { min: string; max: string } {
  return { min: toLocalInput(new Date(now - 3600_000).toISOString()), max: toLocalInput(new Date(now + CIRCLE_LIMITS.meetMaxDays * 86400_000).toISOString()) };
}

export function formatMeet(iso: string | null, locale = 'en-IN'): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(d);
}
/** True once the meet-up is more than an hour in the past (it is then shown as "past" rather than upcoming). */
export const meetIsPast = (iso: string | null, now = Date.now()): boolean => !!iso && new Date(iso).getTime() < now - 3600_000;

export const roleLabel = (r: CircleRole): string => (r === 'owner' ? 'Owner' : r === 'mod' ? 'Moderator' : 'Member');
export const canManage = (r: CircleRole | null): boolean => r === 'owner' || r === 'mod';

/** The member list gets a search box only once it is long enough to need one. */
export const MEMBER_SEARCH_FROM = 9;
export function filterMembers<T extends { full_name: string; branch: string }>(list: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  return q ? list.filter((m) => m.full_name.toLowerCase().includes(q) || m.branch.toLowerCase().includes(q)) : list;
}
