import { Scale } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../config/campus';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { ApiError, friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { TextField } from './ui/Field';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'pending' | 'reversed' | 'upheld';

/** Moderation > Appeals: people asking for a suspension or ban to be reviewed. Oldest first. */
export function AppealsQueue({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const { m, v } = useModT();
  const [filter, setFilter] = useState<F>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.appeals.adminList(filter), [filter]);

  const [notes, setNotes] = useState<Record<string, string>>({});
  async function decide(id: string, reverse: boolean) {
    setBusy(id);
    try { await api.appeals.adminDecide(id, reverse, notes[id]?.trim() || undefined); toast({ title: reverse ? m('lifted') : m('stands'), tone: 'success' }); q.reload(); }
    catch (e) {
      const stale = e instanceof ApiError && e.code === 'invalid_request';
      toast({ title: stale ? m('decided') : friendlyMessage(e), tone: 'error' });
      if (stale) q.reload();
    }
    finally { setBusy(null); }
  }

  return (
    <Page title={m('title')} subtitle={m('appealsSub', { h: CAMPUS.moderationSlaHours })}
      action={<Link to="/profile" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-bold text-accent hover:underline">{m('back')}</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<F> label={m('appealStatus')} value={filter} onChange={setFilter}
          options={[{ value: 'pending', label: m('waiting') }, { value: 'reversed', label: m('liftedTab') }, { value: 'upheld', label: m('standsTab') }]} />
      </div>
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<Scale className="h-6 w-6" aria-hidden />} title={m('nothing')}>{m('noAppeals')}</EmptyState> : (
          <ul className="space-y-3" data-testid="appeals">
            {(q.data ?? []).map((r) => {
              const hours = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 3_600_000);
              const late = r.status === 'pending' && hours >= CAMPUS.moderationSlaHours;
              return (
                <li key={r.id} className="card space-y-2 break-words p-4" aria-label={m('appealFrom', { name: r.user_name })}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/u/${r.user_id}`} className="-my-2.5 inline-flex min-h-11 min-w-0 items-center font-bold hover:text-accent"><span className="truncate">{r.user_name}</span></Link>
                    <span className={`shrink-0 text-[0.8125rem] ${late ? 'font-bold text-danger' : 'text-muted'}`}>{late ? m('overdue', { h: hours }) : m('ago', { h: hours })}</span>
                  </div>
                  {r.sanction && <p className="text-sm text-muted">{m('currently', { s: v(r.sanction) })}{r.sanction_note ? ` · ${r.sanction_note}` : ''}</p>}
                  <p className="text-sm">{r.message}</p>
                  {r.status === 'pending' && (<>
                    <TextField label={m('studentNote')} maxLength={300} value={notes[r.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
                    <div className="flex gap-2">
                      <Button size="sm" variant="primary" loading={busy === r.id} onClick={() => void decide(r.id, true)}>{m('lift')}</Button>
                      <Button size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>{m('keep')}</Button>
                    </div>
                  </>)}
                </li>
              );
            })}
          </ul>
        )}
    </Page>
  );
}
