import { QueueSummary, WaitChip } from '../components/ReportWait';
import { oldestFirst } from '../lib/reportWait';
import { ShieldCheck } from 'lucide-react';
import { AppealsQueue } from '../components/AppealsQueue';
import { FeedbackInbox } from '../components/FeedbackInbox';
import { InsightsPanel } from '../components/InsightsPanel';
import { VerificationQueue } from '../components/VerificationQueue';
import { PendingConfessions, RevealAuthor } from '../components/FeedAdmin';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Chip, Segmented } from '../components/ui/Chip';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage, toApiError } from '../lib/errors';
import type { AdminAction, AdminBoardReport, AdminCircleReport, AdminEventReport, AdminFeedReport, AdminReport, AdminTeamupReport, CircleAction } from '../lib/types';

type Filter = 'open' | 'actioned' | 'dismissed';
const LABEL: Record<AdminAction, string> = {
  dismiss: 'Dismiss', warn: 'Warn', suspend: 'Suspend', ban: 'Ban', remove_photo: 'Remove photo', restore: 'Restore account',
};

type Kind = 'verify' | 'appeals' | 'people' | 'circles' | 'teamups' | 'events' | 'boards' | 'feed' | 'feedback';

export default function AdminPage() {
  const [kind, setKind] = useState<Kind>('people');
  const [view, setView] = useState<'review' | 'insights'>('review');
  const viewToggle = <div className="mb-3"><Segmented<'review' | 'insights'> label="Moderator area" value={view} onChange={setView} options={[{ value: 'review', label: 'Review' }, { value: 'insights', label: 'Insights' }]} /></div>;
  const toggle = (
    <div className="mb-3">
      <Segmented<Kind> scroll label="What to review" value={kind} onChange={setKind} options={[{ value: 'people', label: 'People' }, { value: 'verify', label: 'Verify' }, { value: 'appeals', label: 'Appeals' }, { value: 'circles', label: 'Circles' }, { value: 'teamups', label: 'Team-ups' }, { value: 'events', label: 'Events' }, { value: 'boards', label: 'Boards' }, { value: 'feed', label: 'Feed' }, { value: 'feedback', label: 'Feedback' }]} />
    </div>
  );
  if (view === 'insights') return <InsightsPanel toggle={viewToggle} />;
  if (kind === 'verify') return <VerificationQueue toggle={<>{viewToggle}{toggle}</>} />;
  if (kind === 'appeals') return <AppealsQueue toggle={<>{viewToggle}{toggle}</>} />;
  if (kind === 'feedback') return <FeedbackInbox toggle={<>{viewToggle}{toggle}</>} />;
  const both = <>{viewToggle}{toggle}</>;
  return kind === 'people' ? <PeopleModeration toggle={both} /> : <ContentModeration toggle={both} kind={kind === 'circles' ? circleKind : kind === 'events' ? eventKind : kind === 'boards' ? boardKind : kind === 'feed' ? feedKind : teamupKind} before={kind === 'feed' ? <PendingConfessions /> : undefined} />;
}

function PeopleModeration({ toggle }: { toggle: ReactNode }) {
  const [filter, setFilter] = useState<Filter>('open');
  const reports = useAsync(() => api.moderation.reports(filter), [filter]);
  const list = filter === 'open' ? oldestFirst(reports.data ?? []) : reports.data ?? [];
  const [target, setTarget] = useState<{ report: AdminReport; action: AdminAction } | null>(null);

  if (reports.error) {
    const forbidden = reports.error === friendlyMessage({ message: 'forbidden' });
    return (
      <Page title="Moderation">
        {forbidden ? <EmptyState title="Admins only">Your account is not a moderator.</EmptyState> : <ErrorState message={reports.error} onRetry={reports.reload} />}
      </Page>
    );
  }

  return (
    <Page title="Moderation" subtitle="Review reports and keep the campus safe."
      action={<Link to="/profile" className="text-sm font-bold text-accent hover:underline">Back</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<Filter> label="Report status" value={filter} onChange={setFilter}
          options={[{ value: 'open', label: 'Open' }, { value: 'actioned', label: 'Actioned' }, { value: 'dismissed', label: 'Dismissed' }]} />
      </div>
      {reports.loading && !reports.data ? <Spinner /> :
        list.length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title="Nothing here">No {filter} reports.</EmptyState> : (
          <>
          {filter === 'open' && <QueueSummary list={list} />}
          <ul className="space-y-3" data-testid="reports">
            {list.map((r) => (
              <li key={r.id} className="card space-y-3 p-4" aria-label={`Report about ${r.reported_name}`}>
                <div className="flex items-center gap-3">
                  <Avatar name={r.reported_name} id={r.reported_id} url={r.reported_avatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{r.reported_name}</p>
                    <p className="text-[0.8125rem] text-muted">reported by {r.reporter_name} · {new Date(r.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Chip tone={r.category === 'stalking' ? 'accent' : undefined}>{r.category}</Chip>
                    <Chip>{r.reported_report_count} report{r.reported_report_count === 1 ? '' : 's'} · {r.distinct_reporters} {r.distinct_reporters === 1 ? 'person' : 'people'}</Chip>
                    {r.reported_state !== 'active' && <Chip tone="accent">{r.reported_state}</Chip>}
                    {r.status === 'open' && <WaitChip at={r.created_at} />}
                  </div>
                </div>
                <p className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.9375rem]">{r.reason}</p>
                {r.status !== 'open' && <p className="text-[0.8125rem] text-muted">Resolved: {r.action}{r.admin_note ? ` - ${r.admin_note}` : ''}</p>}
                <div className="flex flex-wrap gap-2">
                  {(r.status === 'open'
                    ? ['dismiss', 'warn', 'suspend', 'ban', 'remove_photo']
                    : ['restore']).map((a) => (
                    <Button key={a} size="sm" variant={a === 'ban' || a === 'suspend' ? 'danger' : 'secondary'}
                      aria-label={`${LABEL[a as AdminAction]} ${r.reported_name}`}
                      onClick={() => setTarget({ report: r, action: a as AdminAction })}>{LABEL[a as AdminAction]}</Button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          </>
        )}
      {target && <ActModal target={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); reports.reload(); }} />}
    </Page>
  );
}

function ActModal({ target, onClose, onDone }: { target: { report: AdminReport; action: AdminAction }; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [note, setNote] = useState('');
  const [days, setDays] = useState('7');
  const [busy, setBusy] = useState(false);
  const { report, action } = target;
  async function go() {
    setBusy(true);
    try {
      await api.moderation.act(report.id, action, { note: note.trim() || undefined, days: action === 'suspend' ? Number(days) || 7 : undefined });
      toast({ title: `${LABEL[action]}: done`, tone: 'success' });
      onDone();
    } catch (e) {
      toast({ title: toApiError(e).code === 'forbidden' ? "You can't act on this account." : friendlyMessage(e), tone: 'error' });
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`${LABEL[action]} ${report.reported_name}?`}>
      {action === 'suspend' && <TextField label="Days (1-365)" type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}
      <div className="mt-3"><TextField label={action === 'warn' ? 'Message shown to the person' : 'Internal note (optional)'} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} data-autofocus /></div>
      {action === 'remove_photo' && <p className="mt-2 text-[0.8125rem] text-muted">The photo link is removed from the profile. Delete the file itself from Storage if needed.</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant={action === 'ban' || action === 'suspend' ? 'danger' : 'primary'} loading={busy} onClick={() => void go()}>{LABEL[action]}</Button>
      </div>
    </Modal>
  );
}

interface ModItem {
  id: string; name: string; owner: string | null; meta: string; reporter: string; reason: string; created_at: string;
  status: string; action: string | null; admin_note: string | null; hidden: boolean; distinct: number;
  /** Confessions: id of the post, so a moderator can (with a reason, logged) look up the author. */
  revealPost?: string;
}
interface ModKind {
  noun: 'circle' | 'post' | 'event' | 'board post' | 'feed post'; testid: string;
  fetch(status: Filter): Promise<ModItem[]>;
  act(id: string, action: CircleAction, note?: string): Promise<void>;
}
const circleKind: ModKind = {
  noun: 'circle', testid: 'circle-reports',
  fetch: async (f) => (await api.moderation.circleReports(f)).map((r: AdminCircleReport) => ({
    id: r.id, name: r.circle_name, owner: r.owner_name, meta: `${r.member_count} members`, reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.circle_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actCircle(id, a, n),
};
const teamupKind: ModKind = {
  noun: 'post', testid: 'teamup-reports',
  fetch: async (f) => (await api.moderation.teamupReports(f)).map((r: AdminTeamupReport) => ({
    id: r.id, name: r.teamup_title, owner: r.author_name, meta: `post is ${r.teamup_status}`, reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.teamup_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actTeamup(id, a, n),
};

const eventKind: ModKind = {
  noun: 'event', testid: 'event-reports',
  fetch: async (f) => (await api.moderation.eventReports(f)).map((r: AdminEventReport) => ({
    id: r.id, name: r.event_title, owner: r.host_name, meta: `event is ${r.event_status}`, reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.event_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actEvent(id, a, n),
};

const boardKind: ModKind = {
  noun: 'board post', testid: 'board-reports',
  fetch: async (f) => (await api.moderation.boardReports(f)).map((r: AdminBoardReport) => ({
    id: r.id, name: r.post_title, owner: r.author_name, meta: `post is ${r.post_status}`, reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.post_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actBoard(id, a, n),
};

const feedKind: ModKind = {
  noun: 'feed post', testid: 'feed-reports',
  fetch: async (f) => (await api.feed.adminReports(f)).map((r: AdminFeedReport) => ({
    id: r.id, name: r.post_body.length > 80 ? `${r.post_body.slice(0, 77)}...` : r.post_body, owner: r.post_kind === 'confession' ? 'anonymous' : r.author_name, meta: `${r.post_kind} is ${r.post_status}`,
    reporter: r.reporter_name, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.post_status === 'hidden',
    distinct: r.distinct_reporters, revealPost: r.post_kind === 'confession' ? r.post_id : undefined,
  })),
  act: (id, a, n) => api.feed.adminAct(id, a, n),
};

/** One review queue for user-made content (circles, team-up posts): hide, restore or dismiss, always with an optional internal note. */
function ContentModeration({ toggle, kind, before }: { toggle: ReactNode; kind: ModKind; before?: ReactNode }) {
  const { toast } = useToast();
  const noun = kind.noun;
  const label: Record<CircleAction, string> = { dismiss: 'Dismiss', hide: `Hide ${noun}`, restore: `Restore ${noun}` };
  const [filter, setFilter] = useState<Filter>('open');
  const reports = useAsync(() => kind.fetch(filter), [filter, noun]);
  const list = filter === 'open' ? oldestFirst(reports.data ?? []) : reports.data ?? [];
  const [target, setTarget] = useState<{ report: ModItem; action: CircleAction } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!target) return;
    setBusy(true);
    try {
      await kind.act(target.report.id, target.action, note.trim() || undefined);
      toast({ title: `${label[target.action]}: done`, tone: 'success' });
      setTarget(null); setNote(''); reports.reload();
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(false); }
  }

  if (reports.error) return <Page title="Moderation">{toggle}<ErrorState message={reports.error} onRetry={reports.reload} /></Page>;
  return (
    <Page title="Moderation" subtitle={`Review reports about ${noun}s.`} action={<Link to="/profile" className="text-sm font-bold text-accent hover:underline">Back</Link>}>
      {toggle}
      {before}
      <div className="mb-4">
        <Segmented<Filter> label="Report status" value={filter} onChange={setFilter}
          options={[{ value: 'open', label: 'Open' }, { value: 'actioned', label: 'Actioned' }, { value: 'dismissed', label: 'Dismissed' }]} />
      </div>
      {reports.loading && !reports.data ? <Spinner /> :
        list.length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title="Nothing here">No {filter} {noun} reports.</EmptyState> : (
          <>
          {filter === 'open' && <QueueSummary list={list} />}
          <ul className="space-y-3" data-testid={kind.testid}>
            {list.map((r) => (
              <li key={r.id} className="card space-y-3 p-4" aria-label={`Report about ${noun} ${r.name}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{r.name}</p>
                    <p className="text-[0.8125rem] text-muted">by {r.owner ?? 'none'} · {r.meta} · reported by {r.reporter} · {new Date(r.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Chip>{r.distinct} {r.distinct === 1 ? 'person' : 'people'} reported</Chip>
                    {r.hidden && <Chip tone="accent">hidden</Chip>}
                    {r.status === 'open' && <WaitChip at={r.created_at} />}
                  </div>
                </div>
                <p className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.9375rem]">{r.reason}</p>
                {r.status !== 'open' && <p className="text-[0.8125rem] text-muted">Resolved: {r.action}{r.admin_note ? ` - ${r.admin_note}` : ''}</p>}
                <div className="flex flex-wrap gap-2">
                  {(r.status === 'open' ? ['dismiss', 'hide'] : r.hidden ? ['restore'] : []).map((a) => (
                    <Button key={a} size="sm" variant={a === 'hide' ? 'danger' : 'secondary'} aria-label={`${label[a as CircleAction]} ${r.name}`}
                      onClick={() => setTarget({ report: r, action: a as CircleAction })}>{label[a as CircleAction]}</Button>
                  ))}
                  {r.revealPost && <RevealAuthor postId={r.revealPost} />}
                </div>
              </li>
            ))}
          </ul>
          </>
        )}
      {target && (
        <Modal open onClose={() => setTarget(null)} title={`${label[target.action]}: ${target.report.name}?`}>
          {target.action === 'hide' && <p className="mb-3 text-sm text-muted">It disappears for everyone, including {noun === 'circle' ? 'its members' : 'its author'}. You can restore it later.</p>}
          <TextField label="Internal note (optional)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => setTarget(null)}>Cancel</Button>
            <Button variant={target.action === 'hide' ? 'danger' : 'primary'} loading={busy} onClick={() => void go()}>{label[target.action]}</Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
