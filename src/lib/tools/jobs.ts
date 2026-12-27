import { daysUntil } from './dates';

export const STAGES = ['saved', 'applied', 'test', 'interview', 'offer', 'closed'] as const;
export interface Job { id: string; company: string; role: string; stage: (typeof STAGES)[number]; date?: string; note: string }
/** Nearest upcoming date first, then undated, then past dates; closed always last. */
export function sortJobs(jobs: Job[], now: Date = new Date()): Job[] {
  const rank = (j: Job): [number, number] => {
    if (j.stage === 'closed') return [3, 0];
    if (!j.date) return [1, 0];
    const n = daysUntil(j.date, now);
    return n >= 0 ? [0, n] : [2, -n];
  };
  return [...jobs].sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1]);
}
