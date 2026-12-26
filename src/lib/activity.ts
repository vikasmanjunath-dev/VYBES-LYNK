import { deviceLocale } from './badgeText';
/** Device-local activity log: pop-ups, club notices and event reminders, kept so a missed or switched-off pop-up can still be found. Last 30, this device only. */
export type ActivityKind = 'request' | 'accept' | 'message' | 'notice' | 'reminder';
/** `person_id` is the link target: a person, a circle (notice) or an event (reminder). */
export interface ActivityItem { id: string; kind: ActivityKind; person_id: string; name: string; at: string }
export const MAX_ACTIVITY = 30;
const key = (u: string) => `vl-activity:${u}`;
const seenKey = (u: string) => `vl-activity-seen:${u}`;
const EVENT = 'vl-activity-changed';

const KINDS: ActivityKind[] = ['request', 'accept', 'message', 'notice', 'reminder'];
const isItem = (x: unknown): x is ActivityItem => {
  const o = x as Record<string, unknown>;
  return typeof x === 'object' && x !== null && typeof o.id === 'string' && KINDS.includes(o.kind as ActivityKind)
    && typeof o.person_id === 'string' && typeof o.name === 'string' && typeof o.at === 'string' && !Number.isNaN(Date.parse(o.at));
};

export function parseActivity(raw: string | null): ActivityItem[] {
  try { const v: unknown = raw ? JSON.parse(raw) : []; return Array.isArray(v) ? v.filter(isItem).slice(0, MAX_ACTIVITY) : []; } catch { return []; }
}

/** Newest first. A new message from someone replaces their earlier message entry, so a chatty friend is one line, not thirty. */
export function addActivity(list: ActivityItem[], item: ActivityItem): ActivityItem[] {
  const rest = list.filter((x) => x.id !== item.id && !(item.kind === 'message' && x.kind === 'message' && x.person_id === item.person_id));
  return [item, ...rest].slice(0, MAX_ACTIVITY);
}

export function unseenCount(list: ActivityItem[], seenAt: string | null): number {
  const t = seenAt ? Date.parse(seenAt) : 0;
  return list.filter((x) => Date.parse(x.at) > t).length;
}

export function activityText(i: ActivityItem, verbs: Record<ActivityKind, string> = { request: 'sent you a request', accept: 'accepted your request', message: 'sent you a message', notice: 'posted a notice', reminder: 'is starting soon' }): string {
  return `${i.name} ${verbs[i.kind]}`;
}
export interface AgoLabels { now: string; min: string; hour: string }
const EN_AGO: AgoLabels = { now: 'just now', min: '{n} min ago', hour: '{n} h ago' };
/** "just now", "5 min ago", "3 h ago", then a short date. */
export function agoText(iso: string, now = Date.now(), L: AgoLabels = EN_AGO): string {
  const m = Math.floor((now - Date.parse(iso)) / 60000);
  if (m < 1) return L.now;
  if (m < 60) return L.min.replace('{n}', String(m));
  if (m < 1440) return L.hour.replace('{n}', String(Math.floor(m / 60)));
  return new Date(iso).toLocaleDateString(deviceLocale(), { day: 'numeric', month: 'short' });
}
export function activityLink(i: ActivityItem): string {
  const to: Record<ActivityKind, string> = { request: '/dashboard', accept: `/u/${i.person_id}`, message: `/chat/${i.person_id}`, notice: `/circles/${i.person_id}`, reminder: `/events/${i.person_id}` };
  return to[i.kind];
}

export function loadActivity(u: string): ActivityItem[] { try { return parseActivity(localStorage.getItem(key(u))); } catch { return []; } }
export function loadSeen(u: string): string | null { try { return localStorage.getItem(seenKey(u)); } catch { return null; } }
function notify() { window.dispatchEvent(new Event(EVENT)); }
export function recordActivity(u: string, item: Omit<ActivityItem, 'id' | 'at'> & { id?: string; at?: string }): void {
  const full: ActivityItem = { id: item.id ?? `${item.kind}:${item.person_id}:${Date.now()}`, at: item.at ?? new Date().toISOString(), kind: item.kind, person_id: item.person_id, name: item.name };
  try { localStorage.setItem(key(u), JSON.stringify(addActivity(loadActivity(u), full))); } catch { /* not remembered */ }
  notify();
}
const knownKey = (u: string) => `vl-activity-known:${u}`;
/** For polled sources: records each id once, so a refetch (or a Clear) never brings an entry back. Pass newest first. */
export function recordOnce(u: string, items: (Omit<ActivityItem, 'at'> & { at?: string })[]): void {
  let known: string[] = [];
  try { const v: unknown = JSON.parse(localStorage.getItem(knownKey(u)) ?? '[]'); if (Array.isArray(v)) known = v.filter((x) => typeof x === 'string'); } catch { /* start over */ }
  const fresh = items.filter((i) => !known.includes(i.id));
  if (fresh.length === 0) return;
  try { localStorage.setItem(knownKey(u), JSON.stringify([...fresh.map((i) => i.id), ...known].slice(0, 100))); } catch { return; }
  for (const i of [...fresh].reverse()) recordActivity(u, i);
}
export type ActivityFilter = 'all' | 'people' | 'message' | 'campus';
const IN_FILTER: Record<ActivityKind, ActivityFilter> = { request: 'people', accept: 'people', message: 'message', notice: 'campus', reminder: 'campus' };
export const filterActivity = (list: ActivityItem[], f: ActivityFilter): ActivityItem[] => (f === 'all' ? list : list.filter((i) => IN_FILTER[i.kind] === f));
export function markActivitySeen(u: string): void { try { localStorage.setItem(seenKey(u), new Date().toISOString()); } catch { /* ignore */ } notify(); }
export function clearActivity(u: string): void { try { localStorage.removeItem(key(u)); } catch { /* ignore */ } notify(); }
export const onActivityChange = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };
