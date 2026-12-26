import type { ModT } from './i18nMod';

const HOUR = 3600_000;
/** KR3.1: a first response is expected within 24 h. */
export const OVERDUE_HOURS = 24;

export function reportWait(createdAt: string, now = Date.now(), m?: ModT): { label: string; overdue: boolean } | null {
  const at = Date.parse(createdAt);
  if (Number.isNaN(at)) return null;
  const hours = Math.max(0, Math.floor((now - at) / HOUR));
  const days = Math.floor(hours / 24);
  const label = hours < 1 ? m?.('w0') ?? 'waiting under 1 h'
    : hours < 48 ? m?.('wH', { n: hours }) ?? `waiting ${hours} h` : m?.('wD', { n: days }) ?? `waiting ${days} d`;
  return { label, overdue: hours >= OVERDUE_HOURS };
}

/** The review RPCs return at most this many rows (newest first), so older ones can be missing. */
const QUEUE_LIMIT = 200;
type Row = { created_at: string; category?: string };
const urgent = (r: Row) => Number(r.category === 'stalking');

/** Stalking reports stay on top (as the server sends them); within each group the longest wait comes first. */
export const oldestFirst = <T extends Row>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => urgent(b) - urgent(a) || Date.parse(a.created_at) - Date.parse(b.created_at));

export function queueSummary(list: readonly Row[], now = Date.now(), m?: ModT): string {
  const late = list.filter((r) => reportWait(r.created_at, now)?.overdue).length;
  const capped = list.length >= QUEUE_LIMIT ? m?.('qCap', { n: QUEUE_LIMIT }) ?? `. Only ${QUEUE_LIMIT} are listed, there may be older ones` : '';
  return (m?.('qSum', { n: list.length, late, h: OVERDUE_HOURS }) ?? `${list.length} open, ${late} waiting over ${OVERDUE_HOURS} h`) + capped;
}
