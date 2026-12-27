import { ClearFilters } from '../components/ClearFilters';
import { isOneOf, isOneOfOrNull, isString, useSessionState } from '../hooks/useSessionState';
import { Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BoardCard } from '../components/BoardCard';
import { BoardEditor } from '../components/BoardEditor';
import { MentorMatches } from '../components/MentorMatches';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { TextAreaField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { useT } from '../hooks/useT';
import { useToast } from '../context/ToastContext';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { byEndingSoon } from '../lib/teamups';
import { friendlyMessage } from '../lib/errors';
import { BOARD_KINDS, type BoardKind, type BoardPost } from '../lib/types';

const PAGE = 20;
type Scope = 'all' | 'mine';

export default function BoardsPage() {
  const { toast } = useToast();
  const { t } = useT();
  const [scope, setScope] = useSessionState<Scope>('filter:boards:scope', 'all', isOneOf<Scope>(['all', 'mine'] as const));
  const [query, setQuery] = useSessionState('filter:boards:query', '', isString, (v) => v === '');
  const [kind, setKind] = useSessionState<BoardKind | null>('filter:boards:kind', null, (v): v is BoardKind | null => isOneOfOrNull<BoardKind>(BOARD_KINDS.map((x) => (typeof x === 'string' ? x : x.id) as BoardKind))(v), (v) => v === null);
  const [limit, setLimit] = useState(PAGE);
  const [soon, setSoon] = useState(false);
  const [withPhoto, setWithPhoto] = useState(false);
  const [creating, setCreating] = useState(false);
  const [again, setAgain] = useState<BoardPost | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reporting, setReporting] = useState<BoardPost | null>(null);
  const [reason, setReason] = useState('');
  const q = useDebounced(query, 300);
  // a link from search or a shared post: show it whatever was filtered before
  const [params, setParams] = useSearchParams();
  const linked = params.get('q');
  useEffect(() => {
    if (linked === null) return;
    setQuery(linked.slice(0, 80)); setKind(null); setScope('all'); setLimit(PAGE);
    setParams({}, { replace: true });
  }, [linked, setParams, setQuery, setKind, setScope]);

  const key = JSON.stringify([q, kind, scope]);
  const list = useLiveQuery(
    async () => ({ key, limit, rows: await api.boards.list({ query: q, kind, scope }, { limit, offset: 0 }) }),
    [q, kind, scope, limit],
    { poll: { activeMs: 60_000, idleMs: 180_000, idleAfterMs: 120_000 } },
  );
  // Rows loaded for these filters stay up when a refresh fails; rows of other filters are never shown as the answer to a failed request.
  const fresh = list.data?.key === key;
  const failedKey = useRef<string | null>(null);
  if (list.error) failedKey.current = key; else if (fresh) failedKey.current = null;
  const error = fresh ? null : list.error;
  const waiting = list.data === null || (!fresh && failedKey.current === key);
  const moreError = fresh && list.data!.limit !== limit ? list.error : null;   // "Show more" failed: the shorter list stays
  const rows = list.data?.rows ?? [];
  const ids = rows.map((r) => r.id).join(',');
  // upvote counts for notes and photo paths for lost / found, fetched together once the list is known
  const extras = useAsync(async () => {
    const noteIds = rows.filter((r) => r.kind === 'notes').map((r) => r.id);
    const photoIds = rows.filter((r) => r.kind === 'lost' || r.kind === 'found').map((r) => r.id);
    const [votes, photos] = await Promise.all([api.boards.votes(noteIds).catch(() => ({})), api.boards.photos(photoIds).catch(() => ({}))]);
    return { votes, photos } as { votes: Record<string, { votes: number; mine: boolean }>; photos: Record<string, string> };
  }, [ids]);
  const votes = extras.data?.votes ?? {};
  const photos = extras.data?.photos ?? {};
  const photoKind = kind === 'lost' || kind === 'found';
  const ranked = kind === 'notes' ? [...rows].sort((a, b) => (votes[b.id]?.votes ?? 0) - (votes[a.id]?.votes ?? 0)) : rows;
  const kept = photoKind && withPhoto ? ranked.filter((p) => photos[p.id]) : ranked;
  const shown = soon ? byEndingSoon(kept) : kept;

  async function toggleClosed(p: BoardPost, closed: boolean) {
    setBusy(p.id);
    try { await api.boards.close(p.id, closed); toast({ title: closed ? t('bd.closed') : t('bd.reopened'), tone: 'success' }); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); list.reload(); }
  }
  async function sendReport() {
    if (!reporting) return;
    setBusy('report');
    try { await api.boards.report(reporting.id, reason); toast({ title: t('bd.sent'), tone: 'success' }); setReporting(null); setReason(''); }
    catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
    finally { setBusy(null); }
  }

  return (
    <Page title={t('bd.title')} subtitle={t('bd.sub')}
      action={<Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>{t('bd.new')}</Button>}>
      <GroupsSwitch current="boards" />
      <MentorMatches reloadKey={list.data?.rows.length} />
      <Segmented<Scope> label={t('bd.show')} value={scope} onChange={(v) => { setScope(v); setLimit(PAGE); }} options={[{ value: 'all', label: t('bd.all') }, { value: 'mine', label: t('bd.mine') }]} />

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" maxLength={80} aria-label={t('bd.search')} placeholder={t('bd.ph')} className="input h-11 pl-10" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} onKeyDown={(e) => { if (e.key === 'Escape' && query) { setQuery(''); setLimit(PAGE); } }} />
      </div>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t('bd.type')}>
        {BOARD_KINDS.map((k) => (
          <ToggleChip key={k.id} selected={kind === k.id} onClick={() => { setKind(kind === k.id ? null : k.id); setLimit(PAGE); }}>{t(`bd.k.${k.id}`)}</ToggleChip>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <ToggleChip selected={soon} onClick={() => setSoon((v) => !v)}>{t('tu.soon')}</ToggleChip>
        {photoKind && <ToggleChip selected={withPhoto} onClick={() => setWithPhoto((v) => !v)}>{t('bd.hasPhoto')}</ToggleChip>}
      </div>
      <ClearFilters active={query !== '' || kind !== null} onClear={() => { setQuery(''); setKind(null); setLimit(PAGE); }} />
      <div className="mt-4" aria-live="polite">
        {error ? <ErrorState message={error} onRetry={list.reload} />
          : waiting ? <CardSkeletons count={3} />
          : rows.length === 0 ? (
            <EmptyState title={scope === 'all' ? t('bd.noMatch') : t('bd.noMine')}
              action={<Button size="sm" onClick={() => (scope === 'all' ? setCreating(true) : setScope('all'))}>{scope === 'all' ? t('bd.make') : t('bd.browse')}</Button>}>
              {scope === 'mine' ? t('bd.hMine') : q || kind ? t('bd.hFilter') : t('bd.hFirst')}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3" data-testid="board-list">
                {shown.map((p, i) => (
                  <li key={p.id}>
                    <BoardCard post={p} index={i} busy={busy === p.id} onAgain={() => setAgain(p)} onClose={(c) => void toggleClosed(p, c)} onReport={() => { setReason(''); setReporting(p); }}
                      photo={photos[p.id]} votes={votes[p.id]}
                      onVote={(on) => void api.boards.vote(p.id, on).then(extras.reload).catch((e) => toast({ title: friendlyMessage(e), tone: 'error' }))}
                      onPhoto={async (b) => { await api.boards.setPhoto(p.id, b); toast({ title: t('bd.photoAdd'), tone: 'success' }); extras.reload(); }}
                      onRemovePhoto={() => void api.boards.removePhoto(p.id).then(() => { toast({ title: t('bd.photoRm'), tone: 'success' }); extras.reload(); }).catch((e) => toast({ title: friendlyMessage(e), tone: 'error' }))} />
                  </li>
                ))}
              </ul>
              {moreError && <div className="mt-4"><ErrorState message={moreError} onRetry={list.reload} /></div>}
              {!moreError && rows.length === list.data!.limit && <div className="mt-4 flex justify-center"><Button loading={list.loading} onClick={() => setLimit((l) => l + PAGE)}>{t('ev.more')}</Button></div>}
            </>
          )}
      </div>

      {(creating || again) && (
        <BoardEditor open copy={again ?? undefined} initialKind={kind ?? 'lost'} onClose={() => { setCreating(false); setAgain(null); }} onCreate={async (d) => {
          await api.boards.create(d);
          toast({ title: t('bd.posted'), body: t('bd.postedB'), tone: 'success' });
          setScope('mine'); list.reload();
        }} />
      )}
      <Modal open={!!reporting} onClose={() => { if (!(busy === 'report')) setReporting(null); }} title={t('bd.repT')}>
        <TextAreaField label={t('bd.repQ')} rows={3} value={reason} maxLength={500} onChange={(x) => setReason(x.target.value)} hint={t('bd.repH')} />
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" disabled={busy === 'report'} onClick={() => setReporting(null)}>{t('bd.cancel')}</Button>
          <Button loading={busy === 'report'} disabled={reason.trim().length < 3} onClick={() => void sendReport()}>{t('bd.send')}</Button>
        </div>
      </Modal>
    </Page>
  );
}
