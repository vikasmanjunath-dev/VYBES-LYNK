import { ClearFilters } from '../components/ClearFilters';
import { isOneOf, isOneOfOrNull, isString, useSessionState } from '../hooks/useSessionState';
import { Plus, Search } from 'lucide-react';
import { useT } from '../hooks/useT';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleCard } from '../components/CircleCard';
import { CircleEditor } from '../components/CircleEditor';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { CIRCLE_TOPICS, type CircleTopic } from '../lib/types';

const PAGE = 20;

export default function CirclesPage() {
  const nav = useNavigate();
  const { toast } = useToast();
  const { t } = useT();
  const [tab, setTab] = useSessionState<'discover' | 'mine'>('filter:circles:tab', 'discover', isOneOf<'discover' | 'mine'>(['discover', 'mine'] as const));
  const [query, setQuery] = useSessionState('filter:circles:query', '', isString, (v) => v === '');
  const [topic, setTopic] = useSessionState<CircleTopic | null>('filter:circles:topic', null, (v): v is CircleTopic | null => isOneOfOrNull<CircleTopic>(CIRCLE_TOPICS.map((x) => (typeof x === 'string' ? x : x.id) as CircleTopic))(v), (v) => v === null);
  const [space, setSpace] = useSessionState('filter:circles:space', false, (v): v is boolean => typeof v === 'boolean', (v) => !v);
  const [big, setBig] = useSessionState('filter:circles:big', false, (v): v is boolean => typeof v === 'boolean', (v) => !v);
  const [limit, setLimit] = useState(PAGE);
  const [creating, setCreating] = useState(false);
  const q = useDebounced(query, 300);

  // Silent on purpose: this list only adds the "official" badge to cards.
  const officialQ = useAsync(() => api.clubs.official().catch(() => []), []);
  const officialIds = new Set((officialQ.data ?? []).map((c) => c.id));
  const key = JSON.stringify([q, topic, tab]);
  const list = useLiveQuery(
    async () => ({ key, limit, rows: await api.circles.list({ query: q, topic, mine: tab === 'mine' }, { limit, offset: 0 }) }),
    [q, topic, tab, limit],
    { poll: { activeMs: 60_000, idleMs: 180_000, idleAfterMs: 120_000 } },
  );
  // Rows loaded for these filters stay up when a refresh fails; rows of other filters are never shown as the answer to a failed request.
  const fresh = list.data?.key === key;
  const failedKey = useRef<string | null>(null);
  if (list.error) failedKey.current = key; else if (fresh) failedKey.current = null;
  const error = fresh ? null : list.error;
  const waiting = list.data === null || (!fresh && failedKey.current === key);
  const moreError = fresh && list.data!.limit !== limit ? list.error : null;   // "Show more" failed: the shorter list stays
  const all = waiting || error ? [] : list.data!.rows;
  const shown = space ? all.filter((c) => !c.is_full || c.is_member) : all;
  const rows = big ? [...shown].sort((a, b) => b.member_count - a.member_count) : shown;

  return (
    <Page title={t('grp.circles')} subtitle={t('circles.sub')}
      action={<Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>{t('circles.new')}</Button>}>
      <GroupsSwitch current="circles" />
      <Segmented label={t('ev.show')} value={tab} onChange={(v) => { setTab(v); setLimit(PAGE); }}
        options={[{ value: 'discover', label: t('ct.discover') }, { value: 'mine', label: t('ct.mine') }]} />

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" maxLength={80} aria-label={t('ct.search')} placeholder={t('ct.search')} className="input h-11 pl-10" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} onKeyDown={(e) => { if (e.key === 'Escape' && query) { setQuery(''); setLimit(PAGE); } }} />
      </div>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t('ct.topic')}>
        {CIRCLE_TOPICS.map((c) => (
          <ToggleChip key={c.id} selected={topic === c.id} onClick={() => { setTopic(topic === c.id ? null : c.id); setLimit(PAGE); }}>{t(`cd.topic.${c.id}`)}</ToggleChip>
        ))}
        <ToggleChip selected={space} onClick={() => setSpace(!space)}>{t('ct.space')}</ToggleChip>
        <ToggleChip selected={big} onClick={() => setBig(!big)}>{t('ct.big')}</ToggleChip>
      </div>

      <ClearFilters active={query !== '' || topic !== null || space || big} onClear={() => { setQuery(''); setTopic(null); setSpace(false); setBig(false); setLimit(PAGE); }} />
      <p role="status" className="sr-only" data-testid="result-count">{!waiting && !error ? t(rows.length === 1 ? 'res.count1' : 'res.count').replace('{n}', String(rows.length)) : ''}</p>
      {(space || big) && all.length > 0 && all.length === list.data!.limit && <p className="mt-2 px-1 text-[0.8125rem] text-muted" data-testid="partial-note">{t('flt.partial').replace('{n}', String(all.length))}</p>}
      <div className="mt-4" aria-live="polite">
        {error ? <ErrorState message={error} onRetry={list.reload} />
          : waiting ? <CardSkeletons count={3} />
          : rows.length === 0 ? (
            <EmptyState title={tab === 'mine' ? t('ct.noJoined') : t('ct.noMatch')}
              action={<Button size="sm" onClick={() => (tab === 'mine' ? setTab('discover') : setCreating(true))}>{tab === 'mine' ? t('ct.browse') : t('ct.start')}</Button>}>
              {tab === 'mine' ? t('ct.hMine') : q || topic || space ? t('ct.hFilter') : t('ct.hFirst')}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3" data-testid="circle-list">
                {rows.map((c, i) => <li key={c.id}><CircleCard circle={c} index={i} official={officialIds.has(c.id)} /></li>)}
              </ul>
            </>
          )}
        {moreError && <div className="mt-4"><ErrorState message={moreError} onRetry={list.reload} /></div>}
        {!moreError && all.length > 0 && all.length === list.data!.limit && <div className="mt-4 flex justify-center"><Button loading={list.loading} onClick={() => setLimit((l) => l + PAGE)}>{t('ev.more')}</Button></div>}
      </div>

      {creating && (
        <CircleEditor open onClose={() => setCreating(false)} onCreate={async (d) => {
          const id = await api.circles.create(d);
          toast({ title: t('ts.cr'), body: t('ts.crB'), tone: 'success' });
          nav(`/circles/${id}`);
        }} />
      )}
    </Page>
  );
}
