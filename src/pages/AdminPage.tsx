import { ReportPhotos } from '../components/ReportPhotos';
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
import { Chip, Segmented, ToggleChip } from '../components/ui/Chip';
import { EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { SelectField, TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useModT } from '../hooks/useModT';
import { api } from '../lib/api';
import { localeTag } from '../lib/i18n';
import type { ModKey, ModT } from '../lib/i18nMod';
import { friendlyMessage, toApiError } from '../lib/errors';
import type { AdminAction, AdminBoardReport, AdminCircleReport, AdminEventReport, AdminFeedReport, AdminReport, AdminTeamupReport, CircleAction } from '../lib/types';

type Filter = 'open' | 'actioned' | 'dismissed';

type Kind = 'verify' | 'appeals' | 'people' | 'circles' | 'teamups' | 'events' | 'boards' | 'feed' | 'feedback';

/** Open reports per queue. A queue this person may not read, or that failed, simply has no number. */
async function openCounts(): Promise<Partial<Record<Kind, number>>> {
  const queues: [Kind, () => Promise<unknown[]>][] = [
    ['people', () => api.moderation.reports('open')], ['circles', () => api.moderation.circleReports('open')], ['teamups', () => api.moderation.teamupReports('open')],
    ['events', () => api.moderation.eventReports('open')], ['boards', () => api.moderation.boardReports('open')], ['feed', () => api.feed.adminReports('open')],
  ];
  const done = await Promise.all(queues.map(async ([k, f]) => [k, await f().then((r) => r.length, () => 0)] as const));
  return Object.fromEntries(done);
}

const hits = (q: string, ...texts: (string | null)[]) => !q.trim() || texts.join('\n').toLowerCase().includes(q.trim().toLowerCase());

/** Ready wording for the note box: picking one only fills it; it can be edited and nothing is sent by itself. */
function Templates({ warn, onPick }: { warn?: boolean; onPick: (text: string) => void }) {
  const { m } = useModT();
  const keys: ModKey[] = warn ? ['tplWarnRespect', 'tplWarnContact'] : ['tplNoteNone', 'tplNoteRule'];
  return (
    <SelectField label={m('template')} value="" onChange={(e) => { if (e.target.value) onPick(e.target.value); }}>
      <option value="">{m('tplNone')}</option>
      {keys.map((k) => <option key={k} value={m(k)}>{m(k)}</option>)}
    </SelectField>
  );
}

export default function AdminPage() {
  const [kind, setKind] = useState<Kind>('people');
  const [view, setView] = useState<'review' | 'insights'>('review');
  const { m } = useModT();
  const viewToggle = <div className="mb-3"><Segmented<'review' | 'insights'> label={m('area')} value={view} onChange={setView} options={[{ value: 'review', label: m('review') }, { value: 'insights', label: m('insights') }]} /></div>;
  const counts = useAsync(openCounts, [kind]);
  const toggle = (
    <div className="mb-3">
      <Segmented<Kind> scroll label={m('what')} value={kind} onChange={setKind} options={(['people', 'verify', 'appeals', 'circles', 'teamups', 'events', 'boards', 'feed', 'feedback'] as const).map((value) => {
        const n = counts.data?.[value];
        return { value, label: n ? `${m(value)} (${n})` : m(value) };
      })} />
    </div>
  );
  if (view === 'insights') return <InsightsPanel toggle={viewToggle} />;
  if (kind === 'verify') return <VerificationQueue toggle={<>{viewToggle}{toggle}</>} />;
  if (kind === 'appeals') return <AppealsQueue toggle={<>{viewToggle}{toggle}</>} />;
  if (kind === 'feedback') return <FeedbackInbox toggle={<>{viewToggle}{toggle}</>} />;
  const both = <>{viewToggle}{toggle}</>;
  return kind === 'people' ? <PeopleModeration toggle={both} /> : <ContentModeration key={kind} toggle={both} kind={kind === 'circles' ? circleKind : kind === 'events' ? eventKind : kind === 'boards' ? boardKind : kind === 'feed' ? feedKind : teamupKind} before={kind === 'feed' ? <PendingConfessions /> : undefined} />;
}

function PeopleModeration({ toggle }: { toggle: ReactNode }) {
  const { m, v } = useModT();
  const [filter, setFilter] = useState<Filter>('open');
  const reports = useAsync(() => api.moderation.reports(filter), [filter]);
  const reportIds = (reports.data ?? []).map((r) => r.id).join();
  // refetched with every reload of the list: a photo can join a report that is already open
  const photos = useAsync(() => (reportIds ? api.moderation.reportPhotos(reportIds.split(',')) : Promise.resolve([])), [reports.data]);
  const loaded = filter === 'open' ? oldestFirst(reports.data ?? []) : reports.data ?? [];
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const categories = [...new Set(loaded.map((r) => r.category))];
  const active = cat && categories.includes(cat as AdminReport['category']) ? cat : null;
  const list = loaded.filter((r) => (!active || r.category === active) && hits(q, r.reported_name, r.reporter_name, r.reason));
  const [target, setTarget] = useState<{ report: AdminReport; action: AdminAction } | null>(null);

  if (reports.error) {
    const forbidden = reports.error === friendlyMessage({ message: 'forbidden' });
    return (
      <Page title={m('title')}>
        {forbidden ? <EmptyState title={m('adminsOnly')}>{m('notMod')}</EmptyState> : <ErrorState message={reports.error} onRetry={reports.reload} />}
      </Page>
    );
  }

  return (
    <Page title={m('title')} subtitle={m('reportsSub')}
      action={<Link to="/profile" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-bold text-accent hover:underline">{m('back')}</Link>}>
      {toggle}
      <div className="mb-4">
        <Segmented<Filter> label={m('reportStatus')} value={filter} onChange={setFilter}
          options={[{ value: 'open', label: m('open') }, { value: 'actioned', label: m('actioned') }, { value: 'dismissed', label: m('dismissed') }]} />
      </div>
      {loaded.length > 0 && (
        <div className="mb-3 space-y-2">
          <TextField label={m('findQ')} type="search" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
          {categories.length > 1 && <div className="flex flex-wrap gap-2" role="group" aria-label={m('byCategory')}>{categories.map((c) => <ToggleChip key={c} selected={active === c} onClick={() => setCat(active === c ? null : c)}>{v(c)}</ToggleChip>)}</div>}
          <p className="text-[0.8125rem] text-muted" role="status" data-testid="shown-count">{m('shownN', { n: list.length, t: loaded.length })}</p>
        </div>
      )}
      {reports.loading && !reports.data ? <Spinner /> :
        list.length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title={m('nothing')}>{m('noReports', { filter: v(filter) })}</EmptyState> : (
          <>
          {filter === 'open' && <QueueSummary list={list} m={m} />}
          {photos.error && <div className="mb-3"><ErrorState message={m('photosUnchecked', { e: photos.error })} onRetry={photos.reload} /></div>}
          <ul className="space-y-3" data-testid="reports">
            {list.map((r) => (
              <li key={r.id} className="card space-y-3 break-words p-4" aria-label={m('reportAbout', { name: r.reported_name })}>
                <div className="flex items-center gap-3">
                  <Avatar name={r.reported_name} id={r.reported_id} url={r.reported_avatar} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold">{r.reported_name}</p>
                    <p className="text-[0.8125rem] text-muted">{m('reportedBy', { name: r.reporter_name })} · {new Date(r.created_at).toLocaleString(localeTag())}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Chip tone={r.category === 'stalking' ? 'accent' : undefined}>{v(r.category)}</Chip>
                    <Chip>{m(r.reported_report_count === 1 ? 'reports1' : 'reportsN', { n: r.reported_report_count })} · {m(r.distinct_reporters === 1 ? 'person1' : 'personN', { n: r.distinct_reporters })}</Chip>
                    {r.reported_state !== 'active' && <Chip tone="accent">{v(r.reported_state)}</Chip>}
                    {r.status === 'open' && <WaitChip at={r.created_at} m={m} />}
                  </div>
                </div>
                <p className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.9375rem]">{r.reason}</p>
                <ReportPhotos key={(photos.data ?? []).filter((p) => p.report_id === r.id).map((p) => p.path).join()} photos={(photos.data ?? []).filter((p) => p.report_id === r.id)} />
                {r.status !== 'open' && <p className="text-[0.8125rem] text-muted">{m('resolved', { a: v(r.action ?? '') })}{r.admin_note ? ` - ${r.admin_note}` : ''}</p>}
                <div className="flex flex-wrap gap-2">
                  {(r.status === 'open'
                    ? ['dismiss', 'warn', 'suspend', 'ban', 'remove_photo']
                    : ['restore']).map((a) => (
                    <Button key={a} size="sm" variant={a === 'ban' || a === 'suspend' ? 'danger' : 'secondary'}
                      aria-label={`${m(a as AdminAction)} ${r.reported_name}`}
                      onClick={() => setTarget({ report: r, action: a as AdminAction })}>{m(a as AdminAction)}</Button>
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
  const { m } = useModT();
  const [note, setNote] = useState('');
  const [days, setDays] = useState('7');
  const [busy, setBusy] = useState(false);
  const { report, action } = target;
  // closing mid-request would throw the note away if the action then fails
  const close = () => { if (!busy) onClose(); };
  async function go() {
    setBusy(true);
    try {
      await api.moderation.act(report.id, action, { note: note.trim() || undefined, days: action === 'suspend' ? Number(days) || 7 : undefined });
      toast({ title: m('done', { a: m(action) }), tone: 'success' });
      onDone();
    } catch (e) {
      toast({ title: toApiError(e).code === 'forbidden' ? m('cantAct') : friendlyMessage(e), tone: 'error' });
      if (toApiError(e).code === 'invalid_transition') { onDone(); return; }   // someone else decided it: show the list as it is now
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={close} title={`${m(action)} ${report.reported_name}?`}>
      {action === 'suspend' && <TextField label={m('days')} type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />}
      <div className="mt-3"><Templates warn={action === 'warn'} onPick={setNote} /></div>
      <div className="mt-3"><TextField label={action === 'warn' ? m('warnMsg') : m('note')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} data-autofocus /></div>
      {action === 'remove_photo' && <p className="mt-2 text-[0.8125rem] text-muted">{m('photoRemoved')}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button disabled={busy} onClick={close}>{m('cancel')}</Button>
        <Button variant={action === 'ban' || action === 'suspend' ? 'danger' : 'primary'} loading={busy} onClick={() => void go()}>{m(action)}</Button>
      </div>
    </Modal>
  );
}

interface ModItem {
  id: string; name: string; owner: string | null; meta: (m: ModT, v: (s: string) => string) => string; reporter: string; reason: string; created_at: string;
  status: string; action: string | null; admin_note: string | null; hidden: boolean; distinct: number;
  /** Confessions: id of the post, so a moderator can (with a reason, logged) look up the author. */
  revealPost?: string;
}
interface ModKind {
  noun: 'circle' | 'post' | 'event' | 'boardPost' | 'feedPost'; testid: string;
  fetch(status: Filter): Promise<ModItem[]>;
  act(id: string, action: CircleAction, note?: string): Promise<void>;
}
const circleKind: ModKind = {
  noun: 'circle', testid: 'circle-reports',
  fetch: async (f) => (await api.moderation.circleReports(f)).map((r: AdminCircleReport) => ({
    id: r.id, name: r.circle_name, owner: r.owner_name, meta: (m) => m('members', { n: r.member_count }), reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.circle_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actCircle(id, a, n),
};
const teamupKind: ModKind = {
  noun: 'post', testid: 'teamup-reports',
  fetch: async (f) => (await api.moderation.teamupReports(f)).map((r: AdminTeamupReport) => ({
    id: r.id, name: r.teamup_title, owner: r.author_name, meta: (m, v) => m('postIs', { s: v(r.teamup_status) }), reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.teamup_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actTeamup(id, a, n),
};

const eventKind: ModKind = {
  noun: 'event', testid: 'event-reports',
  fetch: async (f) => (await api.moderation.eventReports(f)).map((r: AdminEventReport) => ({
    id: r.id, name: r.event_title, owner: r.host_name, meta: (m, v) => m('eventIs', { s: v(r.event_status) }), reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.event_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actEvent(id, a, n),
};

const boardKind: ModKind = {
  noun: 'boardPost', testid: 'board-reports',
  fetch: async (f) => (await api.moderation.boardReports(f)).map((r: AdminBoardReport) => ({
    id: r.id, name: r.post_title, owner: r.author_name, meta: (m, v) => m('postIs', { s: v(r.post_status) }), reporter: r.reporter_name, reason: r.reason, created_at: r.created_at,
    status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.post_status === 'hidden', distinct: r.distinct_reporters,
  })),
  act: (id, a, n) => api.moderation.actBoard(id, a, n),
};

const feedKind: ModKind = {
  noun: 'feedPost', testid: 'feed-reports',
  fetch: async (f) => (await api.feed.adminReports(f)).map((r: AdminFeedReport) => ({
    id: r.id, name: r.post_body.length > 80 ? `${r.post_body.slice(0, 77)}...` : r.post_body, owner: r.post_kind === 'confession' ? 'anonymous' : r.author_name, meta: (m, v) => m('kindIs', { kind: v(r.post_kind), s: v(r.post_status) }),
    reporter: r.reporter_name, reason: r.reason, created_at: r.created_at, status: r.status, action: r.action, admin_note: r.admin_note, hidden: r.post_status === 'hidden',
    distinct: r.distinct_reporters, revealPost: r.post_kind === 'confession' ? r.post_id : undefined,
  })),
  act: (id, a, n) => api.feed.adminAct(id, a, n),
};

/** One review queue for user-made content (circles, team-up posts): hide, restore or dismiss, always with an optional internal note. */
function ContentModeration({ toggle, kind, before }: { toggle: ReactNode; kind: ModKind; before?: ReactNode }) {
  const { toast } = useToast();
  const { m, v } = useModT();
  const noun: ModKey = kind.noun;
  const word = m(noun);
  const label: Record<CircleAction, string> = { dismiss: m('dismiss'), hide: m('hide', { noun: word }), restore: m('restoreNoun', { noun: word }) };
  const [filter, setFilter] = useState<Filter>('open');
  const reports = useAsync(() => kind.fetch(filter), [filter, noun]);
  const loaded = filter === 'open' ? oldestFirst(reports.data ?? []) : reports.data ?? [];
  const [q, setQ] = useState('');
  const list = loaded.filter((r) => hits(q, r.name, r.owner, r.reporter, r.reason));
  const [target, setTarget] = useState<{ report: ModItem; action: CircleAction } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // closing mid-request would throw the note away if the action then fails
  const close = () => { if (!busy) setTarget(null); };

  async function go() {
    if (!target) return;
    setBusy(true);
    try {
      await kind.act(target.report.id, target.action, note.trim() || undefined);
      toast({ title: m('done', { a: label[target.action] }), tone: 'success' });
      setTarget(null); reports.reload();
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setBusy(false); }
  }

  if (reports.error) return <Page title={m('title')}>{toggle}<ErrorState message={reports.error} onRetry={reports.reload} /></Page>;
  return (
    <Page title={m('title')} subtitle={m('nounSub', { noun: word })} action={<Link to="/profile" className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end text-sm font-bold text-accent hover:underline">{m('back')}</Link>}>
      {toggle}
      {before}
      <div className="mb-4">
        <Segmented<Filter> label={m('reportStatus')} value={filter} onChange={setFilter}
          options={[{ value: 'open', label: m('open') }, { value: 'actioned', label: m('actioned') }, { value: 'dismissed', label: m('dismissed') }]} />
      </div>
      {loaded.length > 0 && (
        <div className="mb-3 space-y-2">
          <TextField label={m('findQ')} type="search" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
          <p className="text-[0.8125rem] text-muted" role="status" data-testid="shown-count">{m('shownN', { n: list.length, t: loaded.length })}</p>
        </div>
      )}
      {reports.loading && !reports.data ? <Spinner /> :
        list.length === 0 ? <EmptyState icon={<ShieldCheck className="h-6 w-6" aria-hidden />} title={m('nothing')}>{m('noNounReports', { filter: v(filter), noun: word })}</EmptyState> : (
          <>
          {filter === 'open' && <QueueSummary list={list} m={m} />}
          <ul className="space-y-3" data-testid={kind.testid}>
            {list.map((r) => (
              <li key={r.id} className="card space-y-3 break-words p-4" aria-label={m('reportAboutNoun', { noun: word, name: r.name })}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{r.name}</p>
                    <p className="text-[0.8125rem] text-muted">{m('by', { name: r.owner === null ? m('none') : r.revealPost ? v(r.owner) : r.owner })} · {r.meta(m, v)} · {m('reportedBy', { name: r.reporter })} · {new Date(r.created_at).toLocaleString(localeTag())}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Chip>{m(r.distinct === 1 ? 'reported1' : 'reportedN', { n: r.distinct })}</Chip>
                    {r.hidden && <Chip tone="accent">{v('hidden')}</Chip>}
                    {r.status === 'open' && <WaitChip at={r.created_at} m={m} />}
                  </div>
                </div>
                <p className="rounded-xl bg-[rgb(var(--fill)/0.12)] p-3 text-[0.9375rem]">{r.reason}</p>
                {r.status !== 'open' && <p className="text-[0.8125rem] text-muted">{m('resolved', { a: v(r.action ?? '') })}{r.admin_note ? ` - ${r.admin_note}` : ''}</p>}
                <div className="flex flex-wrap gap-2">
                  {(r.status === 'open' ? ['dismiss', 'hide'] : r.hidden ? ['restore'] : []).map((a) => (
                    <Button key={a} size="sm" variant={a === 'hide' ? 'danger' : 'secondary'} aria-label={`${label[a as CircleAction]} ${r.name}`}
                      onClick={() => { setNote(''); setTarget({ report: r, action: a as CircleAction }); }}>{label[a as CircleAction]}</Button>
                  ))}
                  {r.revealPost && <RevealAuthor postId={r.revealPost} />}
                </div>
              </li>
            ))}
          </ul>
          </>
        )}
      {target && (
        <Modal open onClose={close} title={`${label[target.action]}: ${target.report.name}?`}>
          {target.action === 'hide' && <p className="mb-3 text-sm text-muted">{m(noun === 'circle' ? 'hiddenMembers' : 'hiddenAll')}</p>}
          <div className="mb-3"><Templates onPick={setNote} /></div>
          <TextField label={m('note')} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button disabled={busy} onClick={close}>{m('cancel')}</Button>
            <Button variant={target.action === 'hide' ? 'danger' : 'primary'} loading={busy} onClick={() => void go()}>{label[target.action]}</Button>
          </div>
        </Modal>
      )}
    </Page>
  );
}
