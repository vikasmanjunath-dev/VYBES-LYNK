import { addDays } from './dates';
/** Days in a row up to today, or up to yesterday while today is still open. */
export function streak(days: string[], today: string): number {
  const have = new Set(days);
  let d = have.has(today) ? today : addDays(today, -1), n = 0;
  while (have.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
