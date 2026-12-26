import { ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../config/campus';
import type { VerificationStats } from '../lib/types';
import type { ModKey } from '../lib/i18nMod';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { ApiError, friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { TextField } from './ui/Field';
import { Modal } from './ui/Modal';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'pending' | 'approved' | 'rejected';
const WHY: Record<string, ModKey> = { no_college_email: 'no_college_email', no_usn: 'no_usn', other: 'other', id_card: 'id_card' };

/** Moderation > Verify: students who asked a moderator to verify them. Oldest first; overdue ones are flagged. */
export function VerificationQueue({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const { m } = useModT();
  const [filter, setFilter] = useState<F>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.verification.adminRequests(filter), [filter]);
  const stats = useAsync(() => api.verification.adminStats(CAMPUS.moderationSlaHours), [filter]);
  const [photo, setPhoto] = useState<{ name: string; url: string } | null>(null);

  async function showPhoto(id: string, name: string) {
    setBusy(id);
    try {
      const url = await api.verification.adminPhoto(id);
      if (url) setPhoto({ name, url }); else toast({ title: m('photoGone'), tone: 'error' });
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  const [notes, setNotes] = useState<Record<string, string>>({});
  async function decide(id: string, approve: boolean) {
    setBusy(id);
    try { await api.verification.adminDecide(id, approve, approve ? undefined : notes[id]?.trim() || undefined); toast({ title: approve ? m('verified') : m('notApproved'), tone: 'success' }); setPhoto(null); q.reload(); stats.reload(); }
    catch (e) {
      toast({ title: friendlyMessage(e), tone: 'error' });
      if (e instanceof ApiError && (e.code === 'invalid_transition' || e.code === 'not_found')) { setPhoto(null); q.reload(); stats.reload(); }
    }
    finally { setBusy(null); }
  }

  return (
    <Page title={m('title')} subtitle={m('verifySub', { h: CAMPUS.moderationSlaHours })}
      action={<Link to="/profile" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-bold text-accent hover:underline">{m('back')}</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<F> label={m('reqStatus')} value={filter} onChange={setFilter}
          options={[{ value: 'pending', label: m('waiting') }, { value: 'approved', label: m('verified') }, { value: 'rejected', label: m('notApproved') }]} />
      </div>
      {stats.data && <StatsPanel s={stats.data} sla={CAMPUS.moderationSlaHours} />}
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title={m('nothing')}>{m('noRequests')}</EmptyState> : (
          <ul className="space-y-3" data-testid="verification-requests">
            {(q.data ?? []).map((r) => {
              const hours = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 3_600_000);
              const late = r.status === 'pending' && hours >= CAMPUS.moderationSlaHours;
              return (
                <li key={r.id} className="card space-y-2 break-words p-4" aria-label={m('reqFrom', { name: r.full_name })}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/u/${r.user_id}`} className="-my-2.5 inline-flex min-h-11 min-w-0 items-center font-bold hover:text-accent"><span className="truncate">{r.full_name}</span></Link>
                    <span className={`shrink-0 text-[0.8125rem] ${late ? 'font-bold text-danger' : 'text-muted'}`}>{late ? m('overdue', { h: hours }) : m('ago', { h: hours })}</span>
                  </div>
                  <p className="text-sm text-muted">{r.branch} · {m('year', { y: r.year })} · {WHY[r.method] ? m(WHY[r.method]!) : r.method}</p>
                  {r.note && <p className="text-sm">{r.note}</p>}
                  {r.status === 'pending' && (<>
                    <TextField label={m('rejectReason')} maxLength={200} value={notes[r.id] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
                    <div className="flex flex-wrap gap-2">
                      {r.method === 'id_card' && <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => void showPhoto(r.id, r.full_name)}>{m('showId')}</Button>}
                      <Button size="sm" variant="primary" loading={busy === r.id} onClick={() => void decide(r.id, true)}>{m('verify')}</Button>
                      <Button size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>{m('notApproved')}</Button>
                    </div>
                  </>)}
                </li>
              );
            })}
          </ul>
        )}
      <Modal open={!!photo} onClose={() => setPhoto(null)} title={photo ? m('idPhotoOf', { name: photo.name }) : m('idPhoto')}>
        {photo && <img src={photo.url} alt={m('idAlt', { name: photo.name })} className="mx-auto max-h-[60vh] w-auto max-w-full rounded-xl" data-testid="id-photo" />}
        <p className="mt-2 text-[0.8125rem] text-muted">{m('idLogged')}</p>
      </Modal>
    </Page>
  );
}

const hrs = (h: number | null) => h == null ? '-' : h < 1 ? '<1h' : `${h}h`;

/** How fast requests are being answered: the numbers behind the published response time. */
function StatsPanel({ s, sla }: { s: VerificationStats; sla: number }) {
  const { m } = useModT();
  const cell = (label: string, value: string, bad = false) => (
    <div className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3"><p className="text-[0.75rem] text-muted">{label}</p><p className={`text-lg font-bold ${bad ? 'text-danger' : ''}`}>{value}</p></div>);
  return (
    <section aria-label={m('respTimes')} className="mb-4 space-y-2" data-testid="verification-stats">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cell(m('waiting'), String(s.pending))}
        {cell(m('overdueOver', { h: sla }), String(s.overdue), s.overdue > 0)}
        {cell(m('median'), hrs(s.median_hours))}
        {cell(m('within', { h: sla }), s.within_sla_pct == null ? '-' : `${s.within_sla_pct}%`, s.within_sla_pct != null && s.within_sla_pct < 90)}
      </div>
      <p className="text-[0.8125rem] text-muted">
        {m('answered', { a: s.decided_7d, b: s.decided_30d })}{s.oldest_hours != null ? m('oldest', { t: hrs(s.oldest_hours) }) : ''}.
        {s.moderators.length > 0 && m('byMod', { list: s.moderators.map((x) => m('modStat', { name: x.name, n: x.decided, t: hrs(x.median_hours) })).join(', ') })}
      </p>
    </section>
  );
}
