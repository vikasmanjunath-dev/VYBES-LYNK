import type { Connection } from './types';

const DAY = 86_400_000;
const SAY_HI_DAYS = 7;
export const SAY_HI_MAX = 3;

/** Who I connected with in the last week, newest first, as the other person's id. Only these are worth a "say hi" check. */
export function recentConnections(connected: readonly Connection[], me: string, now = Date.now()): string[] {
  return connected
    .filter((c) => now - Date.parse(c.updated_at) < SAY_HI_DAYS * DAY)
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
    .slice(0, SAY_HI_MAX)
    .map((c) => (c.requester_id === me ? c.receiver_id : c.requester_id));
}
