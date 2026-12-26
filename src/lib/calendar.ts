import { deviceLocale } from './badgeText';
type Timed = { id: string; starts_at: string; ends_at: string | null };
const end = (e: Timed) => (e.ends_at ? Date.parse(e.ends_at) : Date.parse(e.starts_at) + 3_600_000);

/** Events whose times overlap another one. No end time counts as one hour, the same as the calendar export. */
export function clashingIds(list: Timed[]): Set<string> {
  const out = new Set<string>();
  list.forEach((a, i) => list.slice(i + 1).forEach((b) => {
    if (Date.parse(a.starts_at) < end(b) && Date.parse(b.starts_at) < end(a)) { out.add(a.id); out.add(b.id); }
  }));
  return out;
}

/** "Today", "Tomorrow", or the weekday and date. */
export function dayHeading(iso: string, labels: { today: string; tomorrow: string }, now = new Date()): string {
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return labels.today;
  const t = new Date(now); t.setDate(t.getDate() + 1);
  if (d.toDateString() === t.toDateString()) return labels.tomorrow;
  return d.toLocaleDateString(deviceLocale() ?? 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}
