import { useMinuteTick } from '../hooks/useMinuteTick';
import { queueSummary, reportWait } from '../lib/reportWait';
import { Chip } from './ui/Chip';

export function WaitChip({ at }: { at: string }) {
  useMinuteTick();
  const w = reportWait(at);
  return w ? <Chip tone={w.overdue ? 'danger' : undefined}>{w.overdue ? `overdue, ${w.label}` : w.label}</Chip> : null;
}

export function QueueSummary({ list }: { list: readonly { created_at: string }[] }) {
  useMinuteTick();
  return list.length ? <p className="mb-3 px-1 text-sm font-semibold text-muted" data-testid="queue-summary">{queueSummary(list)}</p> : null;
}
