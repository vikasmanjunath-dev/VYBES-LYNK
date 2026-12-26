import { useMinuteTick } from '../hooks/useMinuteTick';
import type { ModT } from '../lib/i18nMod';
import { queueSummary, reportWait } from '../lib/reportWait';
import { Chip } from './ui/Chip';

/** `m` is passed in by the moderator screens; without it (dashboard card) the chip is English. */
export function WaitChip({ at, m }: { at: string; m?: ModT }) {
  useMinuteTick();
  const w = reportWait(at, Date.now(), m);
  return w ? <Chip tone={w.overdue ? 'danger' : undefined}>{w.overdue ? (m ? m('wOver', { label: w.label }) : `overdue, ${w.label}`) : w.label}</Chip> : null;
}

export function QueueSummary({ list, m }: { list: readonly { created_at: string }[]; m?: ModT }) {
  useMinuteTick();
  return list.length ? <p className="mb-3 px-1 text-sm font-semibold text-muted" data-testid="queue-summary">{queueSummary(list, Date.now(), m)}</p> : null;
}
