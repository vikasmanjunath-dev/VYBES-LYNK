import { useT } from '../hooks/useT';
import { ClearFilters } from '../components/ClearFilters';
import { isOneOf, isOneOfOrNull, isString, useSessionState } from '../hooks/useSessionState';
import { Plus, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { TeamupCard } from '../components/TeamupCard';
import { TeamupEditor } from '../components/TeamupEditor';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import { useDebounced } from '../hooks/useAsync';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { byEndingSoon, placesLeft } from '../lib/teamups';
import { TEAMUP_KINDS, type TeamupKind } from '../lib/types';

const PAGE = 20;

export default function TeamupsPage() {
  const { t } = useT();
  const nav = useNavigate();
  const { toast } = useToast();
  const [tab, setTab] = useSessionState<'discover' | 'mine'>('filter:teamups:tab', 'discover', isOneOf<'discover' | 'mine'>(['discover', 'mine'] as const));
  const [query, setQuery] = useSessionState('filter:teamups:query', '', isString, (v) => v === '');
  const [kind, setKind] = useSessionState<TeamupKind | null>('filter:teamups:kind', null, (v): v is TeamupKind | null => isOneOfOrNull<TeamupKind>(TEAMUP_KINDS.map((x) => (typeof x === 'string' ? x : x.id) as TeamupKind))(v), (v) => v === null);
  const [open, setOpen] = useState(false);
  const [soon, setSoon] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [creating, setCreating] = useState(false);
  const q = useDebounced(query, 300);

  const key = JSON.stringify([q, kind, tab]);
  const list = useLiveQuery(
    async () => ({ key, limit, rows: await api.teamups.list({ query: q, kind, mine: tab === 'mine' }, { limit, offset: 0 }) }),
    [q, kind, tab, limit],
    { poll: { activeMs: 60_000, idleMs: 180_000, idleAfterMs: 120_000 } },
  );
  // Rows loaded for these filters stay up when a refresh fails; rows of other filters are never shown as the answer to a failed request.
  const fresh = list.data?.key === key;
  const failedKey = useRef<string | null>(null);
  if (list.error) failedKey.current = key; else if (fresh) failedKey.current = null;
  const error = fresh ? null : list.error;
  const waiting = list.data === null || (!fresh && failedKey.current === key);
  const moreError = fresh && list.data!.limit !== limit ? list.error : null;   // "Show more" failed: the shorter list stays
  const all = list.data?.rows ?? [];
  const kept = open ? all.filter((p) => placesLeft(p) > 0) : all;
  const rows = soon ? byEndingSoon(kept) : kept;

  return (
    <Page title={t('ct.tTitle')} subtitle={t('ct.tSub')}
      action={<Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>{t('ct.tNew')}</Button>}>
      <GroupsSwitch current="teamups" />
      <Segmented label={t('ev.show')} value={tab} onChange={(v) => { setTab(v); setLimit(PAGE); }}
        options={[{ value: 'discover', label: t('ct.discover') }, { value: 'mine', label: t('ct.tMine') }]} />

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" maxLength={80} aria-label={t('ct.tSearch')} placeholder={t('ct.tPh')} className="input h-11 pl-10" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} onKeyDown={(e) => { if (e.key === 'Escape' && query) { setQuery(''); setLimit(PAGE); } }} />
      </div>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t('ct.tKind')}>
        {TEAMUP_KINDS.map((k) => (
          <ToggleChip key={k.id} selected={kind === k.id} onClick={() => { setKind(kind === k.id ? null : k.id); setLimit(PAGE); }}>{t(`cd.kind.${k.id}`)}</ToggleChip>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <ToggleChip selected={open} onClick={() => setOpen((v) => !v)}>{t('tu.hasPlace')}</ToggleChip>
        <ToggleChip selected={soon} onClick={() => setSoon((v) => !v)}>{t('tu.soon')}</ToggleChip>
      </div>
      <ClearFilters active={query !== '' || kind !== null || open} onClear={() => { setQuery(''); setKind(null); setOpen(false); setLimit(PAGE); }} />
      {open && !waiting && !error && all.length > 0 && all.length === list.data!.limit && <p className="mt-2 px-1 text-[0.8125rem] text-muted" data-testid="partial-note">{t('flt.partial').replace('{n}', String(all.length))}</p>}
      <div className="mt-4" aria-live="polite">
        {error ? <ErrorState message={error} onRetry={list.reload} />
          : waiting ? <CardSkeletons count={3} />
          : rows.length === 0 ? (
            <EmptyState title={tab === 'mine' ? t('ev.nothing') : t('ct.tNo')}
              action={<Button size="sm" onClick={() => (tab === 'mine' ? setTab('discover') : setCreating(true))}>{tab === 'mine' ? t('ct.tBrowse') : t('ct.tPost')}</Button>}>
              {tab === 'mine' ? t('ct.tHMine') : q || kind ? t('ct.tHFilter') : t('ct.tHFirst')}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3" data-testid="teamup-list">
                {rows.map((p, i) => <li key={p.id}><TeamupCard post={p} index={i} /></li>)}
              </ul>
              {moreError && <div className="mt-4"><ErrorState message={moreError} onRetry={list.reload} /></div>}
              {!moreError && all.length === list.data!.limit && <div className="mt-4 flex justify-center"><Button loading={list.loading} onClick={() => setLimit((l) => l + PAGE)}>{t('ev.more')}</Button></div>}
            </>
          )}
      </div>

      {creating && (
        <TeamupEditor open onClose={() => setCreating(false)} onCreate={async (d) => {
          const id = await api.teamups.create(d);
          toast({ title: t('ts.tm'), body: t('ts.tmB'), tone: 'success' });
          nav(`/teamups/${id}`);
        }} />
      )}
    </Page>
  );
}
