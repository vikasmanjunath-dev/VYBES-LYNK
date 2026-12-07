import { Scale } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../config/campus';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'pending' | 'reversed' | 'upheld';

/** Moderation > Appeals: people asking for a suspension or ban to be reviewed. Oldest first. */
export function AppealsQueue({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const [filter, setFilter] = useState<F>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.appeals.adminList(filter), [filter]);

  async function decide(id: string, reverse: boolean) {
    setBusy(id);
    try { await api.appeals.adminDecide(id, reverse); toast({ title: reverse ? 'Restriction lifted' : 'Decision stands', tone: 'success' }); q.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  return (
    <Page title="Moderation" subtitle={`Reply to every appeal within ${CAMPUS.moderationSlaHours} hours.`}
      action={<Link to="/profile" className="text-sm font-bold text-accent hover:underline">Back</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<F> label="Appeal status" value={filter} onChange={setFilter}
          options={[{ value: 'pending', label: 'Waiting' }, { value: 'reversed', label: 'Lifted' }, { value: 'upheld', label: 'Stands' }]} />
      </div>
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<Scale className="h-6 w-6" aria-hidden />} title="Nothing here">No appeals in this list.</EmptyState> : (
          <ul className="space-y-3" data-testid="appeals">
            {(q.data ?? []).map((r) => {
              const hours = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 3_600_000);
              const late = r.status === 'pending' && hours >= CAMPUS.moderationSlaHours;
              return (
                <li key={r.id} className="card space-y-2 p-4" aria-label={`Appeal from ${r.user_name}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/u/${r.user_id}`} className="truncate font-bold hover:text-accent">{r.user_name}</Link>
                    <span className={`shrink-0 text-[0.8125rem] ${late ? 'font-bold text-danger' : 'text-muted'}`}>{late ? `Overdue · ${hours}h` : `${hours}h ago`}</span>
                  </div>
                  {r.sanction && <p className="text-sm text-muted">Currently {r.sanction}{r.sanction_note ? ` · ${r.sanction_note}` : ''}</p>}
                  <p className="text-sm">{r.message}</p>
                  {r.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="primary" loading={busy === r.id} onClick={() => void decide(r.id, true)}>Lift restriction</Button>
                      <Button size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>Keep it</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
    </Page>
  );
}
