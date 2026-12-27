import { useT } from '../hooks/useT';
import { InviteButton } from '../components/InviteButton';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useVerifiedOnly } from '../hooks/useVerifiedOnly';
import { useEffect, useState } from 'react';
import { useSessionState } from '../hooks/useSessionState';
import { useSocial } from '../context/SocialContext';
import { sortByCommon } from '../lib/match';
import { useAuth } from '../context/AuthContext';
import { addRecent, loadRecent, saveRecent } from '../lib/recent';
import { useSearchParams } from 'react-router-dom';
import { Page } from '../components/layout/Page';
import { PersonCard } from '../components/PersonCard';
import { Button } from '../components/ui/Button';
import { Segmented, ToggleChip } from '../components/ui/Chip';
import { ForYou } from '../components/ForYou';
import { SavedSearches } from '../components/SavedSearches';
import { CardSkeletons, EmptyState, ErrorState } from '../components/ui/Feedback';
import { SelectField, TextField } from '../components/ui/Field';
import { TagInput } from '../components/TagInput';
import { BRANCHES, COURSES, MAX_AGE, MIN_AGE, VIBES, YEARS } from '../config/options';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { api } from '../lib/api';
import { countActiveFilters, EMPTY_FILTERS } from '../lib/filters';
import type { PeopleFilters } from '../lib/types';

const PAGE = 20;

const isFilters = (v: unknown): v is PeopleFilters => typeof v === 'object' && v !== null && Object.keys(EMPTY_FILTERS).every((k) => k in v);

export default function FindPage() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'search' | 'foryou'>(params.get('tab') === 'foryou' ? 'foryou' : 'search');
  const [filters, setFilters] = useSessionState<PeopleFilters>('find:filters', EMPTY_FILTERS, isFilters, (f) => countActiveFilters(f) === 0 && f.query === '');
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const debounced = useDebounced(filters, 300);
  const { profile } = useAuth();
  const uid = profile?.id ?? '';
  const [recent, setRecent] = useState<string[]>(() => loadRecent(uid));
  const settled = useDebounced(filters.query, 1500);
  useEffect(() => {
    if (!uid) return;
    setRecent((cur) => { const next = addRecent(cur, settled); if (next !== cur) saveRecent(uid, next); return next; });
  }, [settled, uid]);
  const key = JSON.stringify(debounced);

  const results = useAsync(() => api.profiles.search(debounced, { limit, offset: 0 }), [key, limit]);
  // tapped on a profile: that interest is the only filter; the address is then plain so Back and reload keep later changes
  const interest = params.get('interest');
  useEffect(() => {
    if (!interest) return;
    setFilters({ ...EMPTY_FILTERS, interests: [interest] }); setLimit(PAGE); setTab('search');
    setParams({}, { replace: true });
  }, [interest, setFilters, setParams]);
  const set = <K extends keyof PeopleFilters>(k: K, v: PeopleFilters[K]) => { setLimit(PAGE); setFilters((f) => ({ ...f, [k]: v })); };
  const active = countActiveFilters(filters);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [viaConnections, setViaConnections] = useState(false);
  const rawList = results.data ?? [];
  const [hideConnected, setHideConnected] = useState(false);
  const [byCommon, setByCommon] = useState(false);
  const social = useSocial();
  const verified = useVerifiedOnly(rawList, verifiedOnly);
  const kept = hideConnected ? verified.filter((p) => social.relation(p.id).kind !== 'connected') : verified;
  const list = byCommon ? sortByCommon(profile, kept) : kept;
  const numOrNull = (s: string) => (s === '' ? null : Number(s));

  return (
    <Page title={t('find.title')} subtitle={t('find.subtitle')}>
      <div className="mb-3">
        <Segmented label={t('fi.mode')} value={tab} onChange={setTab} options={[{ value: 'search', label: t('fi.search') }, { value: 'foryou', label: t('fi.foryou') }]} />
      </div>
      {tab === 'foryou' ? (<>
        <div className="mb-3"><ToggleChip selected={viaConnections} onClick={() => setViaConnections((v) => !v)}>{t('fi.via')}</ToggleChip></div>
        <ForYou throughConnections={viaConnections} />
      </>) : (<>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" maxLength={80} aria-label={t('find.label')} placeholder={t('find.placeholder')} className="input h-11 pl-10"
            value={filters.query} onChange={(e) => set('query', e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && filters.query) { e.preventDefault(); set('query', ''); } }} />
        </div>
        <Button aria-expanded={showFilters} aria-controls="filters-panel" onClick={() => setShowFilters((s) => !s)}
          icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}>
          {t('fi.filters')}{active > 0 && <span className="ml-1 grid h-5 min-w-5 place-items-center rounded-full bg-grad px-1.5 text-[0.75rem] font-bold text-white">{active}</span>}
        </Button>
      </div>

      {recent.length > 0 && filters.query.trim() === '' && (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label={t('fi.recents')} data-testid="recent-searches">
          <span className="text-[0.8125rem] font-semibold text-muted">{t('fi.recent')}</span>
          {recent.map((r) => (
            <button key={r} type="button" onClick={() => { setLimit(PAGE); set('query', r); }} className="hit44 rounded-full bg-[rgb(var(--fill)/0.12)] px-3 text-[0.875rem] font-medium">{r}</button>
          ))}
          <button type="button" onClick={() => { setRecent([]); saveRecent(uid, []); }} className="hit44 px-2 text-[0.8125rem] font-semibold text-accent">{t('fi.clear')}</button>
        </div>
      )}

      <SavedSearches filters={filters} active={active} onApply={(f) => { setLimit(PAGE); setFilters(f); }} />

      {showFilters && (
        <section id="filters-panel" aria-label={t('fi.filters')} className="card mt-3 animate-pop space-y-4 p-4">
          <div className="grid grid-cols-2 gap-3">
            <SelectField label={t('fi.branch')} value={filters.branch} onChange={(e) => set('branch', e.target.value)}>
              <option value="">{t('fi.any')}</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}
            </SelectField>
            <SelectField label={t('fi.course')} value={filters.course} onChange={(e) => set('course', e.target.value)}>
              <option value="">{t('fi.any')}</option>{COURSES.map((c) => <option key={c}>{c}</option>)}
            </SelectField>
            <SelectField label={t('fi.year')} value={filters.year ?? ''} onChange={(e) => set('year', numOrNull(e.target.value))}>
              <option value="">{t('fi.any')}</option>{YEARS.map((y) => <option key={y} value={y}>{t('fi.yearN').replace('{n}', String(y))}</option>)}
            </SelectField>
            <div className="col-span-2 grid grid-cols-2 gap-3">
              <TextField label={t('fi.minAge')} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE} value={filters.ageMin ?? ''} onChange={(e) => set('ageMin', numOrNull(e.target.value))} />
              <TextField label={t('fi.maxAge')} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE} value={filters.ageMax ?? ''} onChange={(e) => set('ageMax', numOrNull(e.target.value))} />
            </div>
          </div>
          <div>
            <p className="mb-2 px-1 text-[0.8125rem] font-semibold uppercase tracking-wide text-muted" id="vibes-label">{t('fi.vibesAny')}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="vibes-label">
              {VIBES.map((v) => (
                <ToggleChip key={v} selected={filters.vibes.includes(v)} onClick={() => set('vibes', filters.vibes.includes(v) ? filters.vibes.filter((x) => x !== v) : [...filters.vibes, v])}>{v}</ToggleChip>
              ))}
            </div>
          </div>
          <ToggleChip selected={verifiedOnly} onClick={() => setVerifiedOnly((v) => !v)}>{t('fi.verified')}</ToggleChip>
          <div className="flex flex-wrap gap-2">
            <ToggleChip selected={hideConnected} onClick={() => setHideConnected((v) => !v)}>{t('fi.hideConn')}</ToggleChip>
            <ToggleChip selected={byCommon} onClick={() => setByCommon((v) => !v)}>{t('fi.common')}</ToggleChip>
          </div>
          <TagInput label={t('fi.interests')} value={filters.interests} onChange={(v) => set('interests', v)} max={6} />
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" aria-hidden />} disabled={active === 0} onClick={() => { setFilters(EMPTY_FILTERS); setLimit(PAGE); }}>{t('fi.clearAll')}</Button>
          </div>
        </section>
      )}

      <div className="mt-5" aria-live="polite">
        {results.error ? (
          <ErrorState message={results.error} onRetry={results.reload} />
        ) : results.loading && results.data === null ? (
          <CardSkeletons count={4} />
        ) : list.length === 0 ? (
          <EmptyState title={t('fi.none')} action={active > 0 ? <Button size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>{t('fi.clearF')}</Button> : <InviteButton />}>
            {t(active > 0 ? 'fi.loosen' : 'fi.alone')}
          </EmptyState>
        ) : (
          <>
            <p className="mb-3 px-1 text-[0.9375rem] text-muted" data-testid="result-count">{t(list.length === 1 ? 'fi.person1' : 'fi.people').replace('{n}', `${list.length}${rawList.length === limit ? '+' : ''}`)}</p>
            <ul className="space-y-3" data-testid="results">
              {list.map((p, i) => <li key={p.id}><PersonCard person={p} index={i} onBlocked={results.reload} /></li>)}
            </ul>
            {rawList.length === limit && (
              <div className="mt-4 flex justify-center"><Button loading={results.loading} onClick={() => setLimit((l) => l + PAGE)}>{t('fi.more')}</Button></div>
            )}
          </>
        )}
      </div>
      </>)}
    </Page>
  );
}
