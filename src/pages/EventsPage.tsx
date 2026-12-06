import { ClearFilters } from '../components/ClearFilters';
import { isOneOf, isOneOfOrNull, isString, useSessionState } from '../hooks/useSessionState';
import { Plus, Search } from 'lucide-react';
import { useT } from '../hooks/useT';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EventCard } from '../components/EventCard';
import { EventEditor } from '../components/EventEditor';
import { GroupsSwitch } from '../components/GroupsSwitch';
import { Page } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { useToast } from '../context/ToastContext';
import { useDebounced } from '../hooks/useAsync';
import { useLiveQuery } from '../hooks/useLiveQuery';
import { api } from '../lib/api';
import { EVENT_CATEGORIES, type EventCategory } from '../lib/types';

const PAGE = 20;
type Scope = 'upcoming' | 'going' | 'mine';

export default function EventsPage() {
  const nav = useNavigate();
  const { toast } = useToast();
  const { t } = useT();
  const [scope, setScope] = useSessionState<Scope>('filter:events:scope', 'upcoming', isOneOf<Scope>(['upcoming', 'going', 'mine'] as const));
  const [query, setQuery] = useSessionState('filter:events:query', '', isString, (v) => v === '');
  const [category, setCategory] = useSessionState<EventCategory | null>('filter:events:category', null, (v): v is EventCategory | null => isOneOfOrNull<EventCategory>(EVENT_CATEGORIES.map((x) => (typeof x === 'string' ? x : x.id) as EventCategory))(v), (v) => v === null);
  const [limit, setLimit] = useState(PAGE);
  const [creating, setCreating] = useState(false);
  const q = useDebounced(query, 300);

  const list = useLiveQuery(
    () => api.events.list({ query: q, category, scope }, { limit, offset: 0 }),
    [q, category, scope, limit],
    { poll: { activeMs: 60_000, idleMs: 180_000, idleAfterMs: 120_000 } },
  );
  const rows = list.data ?? [];

  return (
    <Page title={t('grp.events')} subtitle={t('events.sub')}
      action={<Button size="sm" icon={<Plus className="h-4 w-4" aria-hidden />} onClick={() => setCreating(true)}>{t('events.new')}</Button>}>
      <GroupsSwitch current="events" />
      <p className="mb-2 px-1 text-sm"><Link to="/calendar" className="font-bold text-accent hover:underline">{t('ev.cal')}</Link></p>
      <Segmented<Scope> label={t('ev.show')} value={scope} onChange={(v) => { setScope(v); setLimit(PAGE); }}
        options={[{ value: 'upcoming', label: t('ev.up') }, { value: 'going', label: t('ev.going') }, { value: 'mine', label: t('ev.host') }]} />

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" aria-label={t('ev.search')} placeholder={t('ev.ph')} className="input h-11 pl-10" value={query}
          onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
      </div>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={t('ev.category')}>
        {EVENT_CATEGORIES.map((c) => (
          <ToggleChip key={c.id} selected={category === c.id} onClick={() => { setCategory(category === c.id ? null : c.id); setLimit(PAGE); }}>{c.label}</ToggleChip>
        ))}
      </div>

      <ClearFilters active={query !== '' || category !== null} onClear={() => { setQuery(''); setCategory(null); setLimit(PAGE); }} />
      <div className="mt-4" aria-live="polite">
        {list.error ? <ErrorState message={list.error} onRetry={list.reload} />
          : list.loading && list.data === null ? <CardSkeletons count={3} />
          : rows.length === 0 ? (
            <EmptyState title={scope === 'upcoming' ? t('ev.none') : t('ev.nothing')}
              action={<Button size="sm" onClick={() => (scope === 'upcoming' ? setCreating(true) : setScope('upcoming'))}>{scope === 'upcoming' ? t('ev.post') : t('ev.browse')}</Button>}>
              {scope === 'going' ? t('ev.hGoing') : scope === 'mine' ? t('ev.hMine')
                : q || category ? t('ev.hFilter') : t('ev.hFirst')}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3" data-testid="event-list">
                {rows.map((e, i) => <li key={e.id}><EventCard event={e} index={i} /></li>)}
              </ul>
              {rows.length === limit && <div className="mt-4 flex justify-center"><Button loading={list.loading} onClick={() => setLimit((l) => l + PAGE)}>{t('ev.more')}</Button></div>}
            </>
          )}
      </div>

      {creating && (
        <EventEditor open onClose={() => setCreating(false)} onCreate={async (d) => {
          const id = await api.events.create(d);
          toast({ title: 'Event posted', body: 'People can now find it under Upcoming.', tone: 'success' });
          nav(`/events/${id}`);
        }} />
      )}
    </Page>
  );
}
