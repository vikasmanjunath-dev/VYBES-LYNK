import { ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CAMPUS } from '../config/campus';
import type { VerificationStats } from '../lib/types';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { Page } from './layout/Page';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { Segmented } from './ui/Chip';
import { EmptyState, ErrorState, Spinner } from './ui/Feedback';

type F = 'pending' | 'approved' | 'rejected';
const WHY: Record<string, string> = { no_college_email: "Can't open college email", no_usn: 'No USN yet', other: 'Other', id_card: 'Sent a photo of their ID' };

/** Moderation > Verify: students who asked a moderator to verify them. Oldest first; overdue ones are flagged. */
export function VerificationQueue({ toggle }: { toggle: ReactNode }) {
  const { toast } = useToast();
  const [filter, setFilter] = useState<F>('pending');
  const [busy, setBusy] = useState<string | null>(null);
  const q = useAsync(() => api.verification.adminRequests(filter), [filter]);
  const stats = useAsync(() => api.verification.adminStats(CAMPUS.moderationSlaHours), [filter]);
  const [photo, setPhoto] = useState<{ name: string; url: string } | null>(null);

  async function showPhoto(id: string, name: string) {
    setBusy(id);
    try {
      const url = await api.verification.adminPhoto(id);
      if (url) setPhoto({ name, url }); else toast({ title: 'The photo is no longer available', tone: 'error' });
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    try { await api.verification.adminDecide(id, approve); toast({ title: approve ? 'Verified' : 'Not approved', tone: 'success' }); setPhoto(null); q.reload(); stats.reload(); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  return (
    <Page title="Moderation" subtitle={`Reply to every request within ${CAMPUS.moderationSlaHours} hours.`}
      action={<Link to="/profile" className="text-sm font-bold text-accent hover:underline">Back</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<F> label="Request status" value={filter} onChange={setFilter}
          options={[{ value: 'pending', label: 'Waiting' }, { value: 'approved', label: 'Verified' }, { value: 'rejected', label: 'Not approved' }]} />
      </div>
      {stats.data && <StatsPanel s={stats.data} sla={CAMPUS.moderationSlaHours} />}
      {q.error ? <ErrorState message={q.error} onRetry={q.reload} /> : q.loading && !q.data ? <Spinner /> :
        (q.data ?? []).length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title="Nothing here">No requests in this list.</EmptyState> : (
          <ul className="space-y-3" data-testid="verification-requests">
            {(q.data ?? []).map((r) => {
              const hours = Math.floor((Date.now() - new Date(r.created_at).getTime()) / 3_600_000);
              const late = r.status === 'pending' && hours >= CAMPUS.moderationSlaHours;
              return (
                <li key={r.id} className="card space-y-2 p-4" aria-label={`Verification request from ${r.full_name}`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/u/${r.user_id}`} className="truncate font-bold hover:text-accent">{r.full_name}</Link>
                    <span className={`shrink-0 text-[0.8125rem] ${late ? 'font-bold text-danger' : 'text-muted'}`}>{late ? `Overdue · ${hours}h` : `${hours}h ago`}</span>
                  </div>
                  <p className="text-sm text-muted">{r.branch} · Year {r.year} · {WHY[r.method] ?? r.method}</p>
                  {r.note && <p className="text-sm">{r.note}</p>}
                  {r.status === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      {r.method === 'id_card' && <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => void showPhoto(r.id, r.full_name)}>Show ID photo</Button>}
                      <Button size="sm" variant="primary" loading={busy === r.id} onClick={() => void decide(r.id, true)}>Verify</Button>
                      <Button size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, false)}>Not approved</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      <Modal open={!!photo} onClose={() => setPhoto(null)} title={photo ? `ID photo: ${photo.name}` : 'ID photo'}>
        {photo && <img src={photo.url} alt={`ID card photo of ${photo.name}`} className="mx-auto max-h-[60vh] w-auto max-w-full rounded-xl" data-testid="id-photo" />}
        <p className="mt-2 text-[0.8125rem] text-muted">Opening this photo is logged. It is deleted as soon as you decide. Do not copy or share it.</p>
      </Modal>
    </Page>
  );
}

const hrs = (h: number | null) => h == null ? '-' : h < 1 ? '<1h' : `${h}h`;

/** How fast requests are being answered: the numbers behind the published response time. */
function StatsPanel({ s, sla }: { s: VerificationStats; sla: number }) {
  const cell = (label: string, value: string, bad = false) => (
    <div className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3"><p className="text-[0.75rem] text-muted">{label}</p><p className={`text-lg font-bold ${bad ? 'text-danger' : ''}`}>{value}</p></div>);
  return (
    <section aria-label="Response times" className="mb-4 space-y-2" data-testid="verification-stats">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cell('Waiting', String(s.pending))}
        {cell(`Overdue (>${sla}h)`, String(s.overdue), s.overdue > 0)}
        {cell('Median answer (30 days)', hrs(s.median_hours))}
        {cell(`Answered within ${sla}h`, s.within_sla_pct == null ? '-' : `${s.within_sla_pct}%`, s.within_sla_pct != null && s.within_sla_pct < 90)}
      </div>
      <p className="text-[0.8125rem] text-muted">
        {s.decided_7d} answered this week, {s.decided_30d} in 30 days{s.oldest_hours != null ? `; oldest waiting ${hrs(s.oldest_hours)}` : ''}.
        {s.moderators.length > 0 && ` By moderator: ${s.moderators.map((m) => `${m.name} ${m.decided} (median ${hrs(m.median_hours)})`).join(', ')}.`}
      </p>
    </section>
  );
}
