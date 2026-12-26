import { deviceLocale } from './badgeText';
/** Day heading for a chat message, or null when it is on the same local day as the one before it. */
export function dayMark(iso: string, previous: string | undefined, labels: { today: string; yesterday: string }, now = new Date()): string | null {
  const d = new Date(iso);
  if (previous && new Date(previous).toDateString() === d.toDateString()) return null;
  if (d.toDateString() === now.toDateString()) return labels.today;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return labels.yesterday;
  return d.toLocaleDateString(deviceLocale() ?? 'en-IN', { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}

/** Whether an instant falls on the viewer's current calendar day ("today" must not mean "within 24 hours"). */
export const isToday = (iso: string, now: number = Date.now()): boolean => new Date(iso).toDateString() === new Date(now).toDateString();
