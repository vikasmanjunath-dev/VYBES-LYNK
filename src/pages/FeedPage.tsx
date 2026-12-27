import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ConfessionCard, PollCard, StoryCard, type FeedActions } from '../components/FeedCards';
import { FeedComposer } from '../components/FeedComposer';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { TextAreaField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useFeedEnabled } from '../hooks/useFeedEnabled';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import type { FeedKind, FeedPost } from '../lib/types';

export default function FeedPage() {
  const { toast } = useToast();
  const { t } = useT();
  const enabled = useFeedEnabled();
  const [kind, setKind] = useState<FeedKind>('story');
  const [composing, setComposing] = useState(false);
  const [reporting, setReporting] = useState<FeedPost | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useLiveQuery(async () => ({ kind, rows: await api.feed.list(kind, { limit: 30, offset: 0 }) }), [kind], { poll: { activeMs: 30_000, idleMs: 120_000, idleAfterMs: 120_000 } });
  // Posts of this tab stay up when a refresh fails; another tab's posts are never shown as the answer to a failed request.
  const fresh = list.data?.kind === kind;
  const failedKind = useRef<FeedKind | null>(null);
  if (list.error) failedKind.current = kind; else if (fresh) failedKind.current = null;
  const error = fresh ? null : list.error;
  const waiting = list.data === null || (!fresh && failedKind.current === kind);
  const [onlyMine, setOnlyMine] = useState(false);
  const all = list.data?.rows ?? [];
  const rows = onlyMine ? all.filter((p) => p.is_mine) : all;
  const fail = (e: unknown) => toast({ title: friendlyMessage(e), tone: 'error' });

  const actions: FeedActions = {
    onHeart: (p) => void api.feed.heart(p.id, !p.hearted).then(list.reload).catch(fail),
    onVote: (p, o) => void api.feed.vote(p.id, o).then(list.reload).catch((e) => { fail(e); list.reload(); }),
    onReport: (p) => { setReason(''); setReporting(p); },
    onRemove: (p) => void api.feed.remove(p.id).then(() => { toast({ title: t('fd.deleted'), tone: 'success' }); list.reload(); }).catch(fail),
  };
  async function sendReport() {
    if (!reporting) return;
    setBusy(true);
    try { await api.feed.report(reporting.id, reason); toast({ title: t('bd.sent'), body: t('fd.sentB'), tone: 'success' }); setReporting(null); list.reload(); }
    catch (e) { fail(e); } finally { setBusy(false); }
  }

  if (enabled === false) return <Navigate to="/circles" replace />;

  return (
    <Page title={t('fd.title')} subtitle={t('fd.sub')}
      action={<Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setComposing(true)}>{t(`fd.new.${kind}`)}</Button>}>
      <GroupsSwitch current="feed" />
      <Segmented<FeedKind> label={t('fd.tabs')} value={kind} onChange={setKind}
        options={[{ value: 'story', label: t('fd.story') }, { value: 'poll', label: t('fd.poll') }, { value: 'confession', label: t('fd.confession') }]} />
      <div className="mt-2"><ToggleChip selected={onlyMine} onClick={() => setOnlyMine((v) => !v)}>{t('fd.mine')}</ToggleChip></div>
      <div className="mt-4" aria-live="polite">
        {error ? <ErrorState message={error} onRetry={list.reload} />
          : waiting ? <CardSkeletons count={3} />
          : rows.length === 0 && all.length > 0 ? <p className="px-1 text-sm text-muted">{t('fd.noMine')}</p>
          : rows.length === 0 ? <EmptyState title={t('ev.nothing')} action={<Button size="sm" onClick={() => setComposing(true)}>{t(`fd.new.${kind}`)}</Button>}>{t(`fd.empty.${kind}`)}</EmptyState>
          : (
            <ul className="space-y-3" data-testid="feed-list">
              {rows.map((p, i) => (
                <li key={p.id}>
                  {p.kind === 'story' ? <StoryCard p={p} a={actions} index={i} /> : p.kind === 'poll' ? <PollCard p={p} a={actions} index={i} /> : <ConfessionCard p={p} a={actions} index={i} />}
                </li>
              ))}
            </ul>
          )}
      </div>
      {composing && <FeedComposer kind={kind} onClose={() => setComposing(false)} onPosted={() => list.reload()} />}
      <Modal open={!!reporting} onClose={() => { if (!busy) setReporting(null); }} title={t('bd.repT')}>
        <TextAreaField label={t('bd.repQ')} rows={3} value={reason} maxLength={300} onChange={(x) => setReason(x.target.value)}
          hint={t('fd.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => setReporting(null)}>{t('bd.cancel')}</Button>
          <Button loading={busy} disabled={reason.trim().length < 3} onClick={() => void sendReport()}>{t('bd.send')}</Button>
        </div>
      </Modal>
    </Page>
  );
}
