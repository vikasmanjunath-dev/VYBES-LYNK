import { deviceLocale } from '../lib/badgeText';
import type { Key } from '../lib/i18n';
import { useT } from '../hooks/useT';
import clsx from 'clsx';
import { useVerifiedOnly } from '../hooks/useVerifiedOnly';
import { Crosshair, Eye, EyeOff, Flame, Layers, ListFilter, Maximize2, MapPinOff, RefreshCw, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CampusMap, type MapHandle } from '../components/map/CampusMap';
import { PersonSheet } from '../components/map/PersonSheet';
import type { Detent } from '../components/map/sheet';
import { Avatar } from '../components/ui/Avatar';
import { m, Roll } from '../lib/motion';
import { ConsentDialog } from '../components/ConsentDialog';
import { ToggleChip } from '../components/ui/Chip';
import { Toggle } from '../components/ui/Toggle';
import { LIVE_TIMER_OPTIONS } from '../lib/types';
import { CAMPUS } from '../config/campus';
import { BRANCHES, VIBES, YEARS } from '../config/options';
import { useAuth } from '../context/AuthContext';
import { usePresence } from '../context/PresenceContext';
import { useSocial } from '../context/SocialContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { friendlyMessage } from '../lib/errors';
import { filterPeople } from '../lib/filters';
import { insideBounds } from '../lib/geo';
import { areaLabel, summariseAreas } from '../lib/zones';
import type { ActivePerson } from '../lib/types';
import { useLivePins } from '../hooks/useLivePins';

export default function MapPage() {
  const { t } = useT();
  const { userId } = useAuth();
  const social = useSocial();
  const presence = usePresence();
  const { toast } = useToast();
  const mapRef = useRef<MapHandle>(null);

  const active = useLivePins();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [vibes, setVibes] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [boundary, setBoundary] = useState(true);
  const [areaLabels, setAreaLabels] = useState(false);
  const [areasOpen, setAreasOpen] = useState(false);
  const [detent, setDetent] = useState<Detent | null>(null);
  const me = userId ?? '';

  // refetch right after my own live state changes so my pin appears/disappears promptly
  const { reload: reloadActive } = active;
  useEffect(() => { reloadActive(); }, [presence.status, presence.ghost, reloadActive]);

  const everyone = useMemo(() => active.pins ?? [], [active.pins]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const filteredOthers = useMemo(() => filterPeople(everyone.filter((p) => p.id !== me), { branch, year, vibes }), [everyone, me, branch, year, vibes]);
  const verified = useVerifiedOnly(filteredOthers, verifiedOnly);
  const [onlyConnected, setOnlyConnected] = useState(false);
  const shownOthers = useMemo(() => (onlyConnected ? verified.filter((p) => social.connectedIds.has(p.id)) : verified), [verified, onlyConnected, social.connectedIds]);
  const [nameQuery, setNameQuery] = useState('');
  const visible = useMemo(() => [...everyone.filter((p) => p.id === me), ...shownOthers], [everyone, me, shownOthers]);
  const othersCount = visible.filter((p) => p.id !== me).length;
  const areas = useMemo(() => summariseAreas(visible, CAMPUS.zones, me), [visible, me]);
  const filtersOn = !!branch || year !== null || vibes.length > 0 || verifiedOnly || onlyConnected;
  const others = [...visible.filter((p) => p.id !== me)].sort((a, b) => Number(social.connectedIds.has(b.id)) - Number(social.connectedIds.has(a.id)));
  const named = others.length >= 9 && nameQuery.trim() ? others.filter((p) => p.full_name.toLowerCase().includes(nameQuery.trim().toLowerCase())) : others;

  // Esc closes the card (the consent dialog handles its own Esc)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !consentOpen) { setSelectedId(null); setLayersOpen(false); setListOpen(false); setAreasOpen(false); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [consentOpen]);

  // The pin has what the map needs; the card's extra details (bio, interests, course, age) are fetched when it opens.
  const selectedPin = selectedId ? everyone.find((p) => p.id === selectedId) ?? null : null;
  const detail = useAsync(() => (selectedId ? api.profiles.get(selectedId) : Promise.resolve(null)), [selectedId]);
  const selected: ActivePerson | null = useMemo(() => {
    if (!selectedPin) return null;
    const d = detail.data && detail.data.id === selectedPin.id ? detail.data : null;
    return { course: '', age: null, bio: '', interests: [], created_at: '', ...d, ...selectedPin, last_seen: '' };
  }, [selectedPin, detail.data]);
  // if the selected person goes inactive / gets blocked, the card closes
  useEffect(() => { if (selectedId && !selected && !active.loading) setSelectedId(null); }, [selectedId, selected, active.loading]);

  const [liveFor, setLiveFor] = useState<number | null>(null);
  const onLiveFor = async (minutes: number | null) => {
    setLiveFor(minutes);
    if (presence.live) { try { await presence.setTimer(minutes); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } }
  };

  const onToggleLive = useCallback(async (on: boolean) => {
    if (!on) {
      setToggleBusy(true);
      try { await presence.stop(); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); } finally { setToggleBusy(false); }
      return;
    }
    if (!presence.consented) { setConsentOpen(true); return; }
    try { await presence.goLive(liveFor); } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
  }, [presence, toast, liveFor]);

  async function agree() {
    try {
      await presence.acceptConsent();
      setConsentOpen(false);
      await presence.goLive(liveFor);
    } catch (e) { toast({ title: friendlyMessage(e), tone: 'error' }); }
  }

  function locateMe() {
    if (presence.myPos) {
      if (!insideBounds(presence.myPos.lat, presence.myPos.lng, CAMPUS.bounds)) { toast({ title: t('mp.outsideT'), tone: 'info' }); mapRef.current?.recenter(); return; }
      mapRef.current?.flyTo(presence.myPos.lat, presence.myPos.lng);
      return;
    }
    if (!('geolocation' in navigator)) { toast({ title: t('mp.noGeo'), tone: 'error' }); return; }
    // One-off read, used only to centre the map on this device. Nothing is sent to the server.
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (!insideBounds(p.coords.latitude, p.coords.longitude, CAMPUS.bounds)) { toast({ title: t('mp.outsideT') }); mapRef.current?.recenter(); return; }
        mapRef.current?.flyTo(p.coords.latitude, p.coords.longitude);
      },
      () => toast({ title: t('mp.noLoc'), body: t('mp.allow'), tone: 'error' }),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const status = (() => {
    if (presence.ghost && presence.live) return { text: t('mp.ghost'), tone: 'text-muted' };
    switch (presence.status) {
      case 'starting': return { text: t('mp.getting'), tone: 'text-muted' };
      case 'live': return { text: presence.liveUntil ? t('mp.liveUntil').replace('{t}', new Date(presence.liveUntil).toLocaleTimeString(deviceLocale(), { hour: 'numeric', minute: '2-digit' })) : t('mp.live'), tone: 'text-ok' };
      case 'outside': return { text: t('mp.outside'), tone: 'text-warn' };
      case 'denied': return { text: presence.error ?? t('mp.denied'), tone: 'text-danger' };
      case 'error': return { text: presence.error ?? t('mp.unavail'), tone: 'text-danger' };
      default: return { text: t('mp.hidden'), tone: 'text-muted' };
    }
  })();

  return (
    <div className="relative h-full min-h-[420px] overflow-hidden [@media(max-height:500px)]:min-h-0" data-testid="map-page">
      <h1 className="sr-only">{t('nav.map')}</h1>
      <CampusMap
        ref={mapRef}
        people={visible}
        meId={me}
        connectedIds={social.connectedIds}
        requestedIds={social.requestedIds}
        showBoundary={boundary}
        zones={areas.zones}
        showZones={areaLabels}
        ghostPos={presence.ghost && presence.live ? presence.myPos : null}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onDeselect={() => setSelectedId(null)}
      />

      {/* top overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 p-3 pt-[max(env(safe-area-inset-top),12px)]">
        <div className="pointer-events-auto glass mx-auto flex max-w-xl items-center gap-3 rounded-card p-3 shadow-card">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <span className={clsx('h-2.5 w-2.5 rounded-full', presence.status === 'live' && !presence.ghost ? 'bg-ok' : 'bg-muted/50')} aria-hidden />
              {t('map.golive')}
            </p>
            <m.p key={status.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} className={clsx('text-footnote', status.tone)} data-testid="live-status" role="status">{status.text}</m.p>
            <label className="mt-1 flex items-center gap-2 text-footnote font-semibold text-muted">{t('mp.liveFor')}
              <select data-testid="live-for" className="input h-8 w-auto py-0 pl-2 text-[0.8125rem]" value={liveFor ?? ''}
                onChange={(e) => void onLiveFor(e.target.value === '' ? null : Number(e.target.value))}>
                {LIVE_TIMER_OPTIONS.map((o) => <option key={o.label} value={o.minutes ?? ''}>{t(`lt.${o.minutes ?? 'stop'}` as Key)}</option>)}
              </select>
            </label>
          </div>
          <Toggle label={t('map.golive')} checked={presence.live} onChange={onToggleLive} busy={toggleBusy} disabled={!presence.ready} />
        </div>

        <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label={t('mp.filters')}>
          <span className="glass inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-subhead font-semibold shadow-card" data-testid="map-count" aria-live="polite">
            <Users className="h-4 w-4 text-accent" aria-hidden /> <Roll value={othersCount} /> {t('mp.active')}
          </span>
          {filtersOpen && (
            <>
              <PillSelect label={t('su.branch')} value={branch} onChange={setBranch}>
                <option value="">{t('su.branch')}</option>{BRANCHES.map((b) => <option key={b}>{b}</option>)}
              </PillSelect>
              <PillSelect label={t('su.year')} value={year ?? ''} onChange={(v) => setYear(v === '' ? null : Number(v))}>
                <option value="">{t('su.year')}</option>{YEARS.map((y) => <option key={y} value={y}>{t('find.s.year').replace('{n}', String(y))}</option>)}
              </PillSelect>
              <ToggleChip selected={verifiedOnly} onClick={() => setVerifiedOnly((x) => !x)}>{t('mp.verified')}</ToggleChip>
              <ToggleChip selected={onlyConnected} onClick={() => setOnlyConnected((x) => !x)}>{t('mp.onlyConn')}</ToggleChip>
              {VIBES.map((v) => (
                <ToggleChip key={v} selected={vibes.includes(v)} onClick={() => setVibes((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]))}>{v}</ToggleChip>
              ))}
            </>
          )}
          {filtersOn && (
            <button type="button" onClick={() => { setBranch(''); setYear(null); setVibes([]); setVerifiedOnly(false); setOnlyConnected(false); }} className="glass hit44 inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-subhead font-semibold text-accent shadow-card">
              <X className="h-4 w-4" aria-hidden /> {t('mp.clear')}
            </button>
          )}
        </div>
        {active.error && (
          <div role="alert" className="pointer-events-auto card mx-auto flex max-w-xl items-center gap-3 border-danger/50 p-3">
            <p className="flex-1 text-sm font-semibold">{active.error}</p>
            <button type="button" onClick={active.reload} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent/12 px-3.5 text-[0.9375rem] font-semibold text-accent"><RefreshCw className="h-4 w-4" aria-hidden />{t('mp.retry')}</button>
          </div>
        )}
      </div>

      {/* right-hand glass controls, 12 px from the edges; they ride above the sheet on phones */}
      <div
        className={clsx('pointer-events-none absolute right-3 z-10 flex flex-col items-end gap-3 transition-opacity [@media(max-height:500px)]:flex-row', detent === 0.92 && 'opacity-0 [&>*]:!pointer-events-none')}
        style={{ bottom: selected && detent ? `calc(${detent * 100}% + 12px)` : '12px' }}
      >
        {layersOpen && (
          <div data-overlay="" className="glass pointer-events-auto w-64 space-y-3 rounded-card p-4 shadow-floating animate-pop [@media(max-height:500px)]:absolute [@media(max-height:500px)]:bottom-14 [@media(max-height:500px)]:right-0 [@media(max-height:500px)]:max-h-[220px] [@media(max-height:500px)]:overflow-y-auto" role="group" aria-label={t('mp.layers')}>
            <div className="flex items-center justify-between gap-3"><span className="text-subhead font-semibold">{t('mp.boundary')}</span><Toggle label={t('mp.boundary')} checked={boundary} onChange={setBoundary} /></div>
            <div className="flex items-center justify-between gap-3"><span className="text-subhead font-semibold">{t('mp.counts')}</span><Toggle label={t('mp.counts')} checked={areaLabels} onChange={setAreaLabels} /></div>
            <button type="button" onClick={() => { setAreasOpen(true); setLayersOpen(false); setListOpen(false); }} className="hit44 flex w-full items-center justify-between rounded-control bg-[rgb(var(--fill)/var(--fill-a))] px-3 py-2.5 text-subhead font-semibold">{t('mp.busy')} <Flame className="h-4 w-4 text-muted" aria-hidden /></button>
            <button type="button" onClick={() => { setListOpen(true); setLayersOpen(false); setAreasOpen(false); }} className="hit44 flex w-full items-center justify-between rounded-control bg-[rgb(var(--fill)/var(--fill-a))] px-3 py-2.5 text-subhead font-semibold">{t('mp.list')} <Users className="h-4 w-4 text-muted" aria-hidden /></button>
          </div>
        )}
        <MapButton label={t('mp.locate')} onClick={locateMe}><Crosshair className="h-5 w-5" aria-hidden /></MapButton>
        <MapButton label={t('mp.whole')} onClick={() => mapRef.current?.recenter()}><Maximize2 className="h-5 w-5" aria-hidden /></MapButton>
        <MapButton label={t(filtersOpen ? 'mp.hideF' : 'mp.showF')} pressed={filtersOpen || filtersOn} onClick={() => setFiltersOpen((v) => !v)}><ListFilter className="h-5 w-5" aria-hidden /></MapButton>
        <MapButton label={t('mp.layers')} pressed={layersOpen} onClick={() => setLayersOpen((v) => !v)}><Layers className="h-5 w-5" aria-hidden /></MapButton>
        <MapButton label={t(presence.ghost ? 'mp.ghostOn' : 'mp.ghostOff')} pressed={presence.ghost}
          onClick={() => presence.setGhost(!presence.ghost).catch((e) => toast({ title: friendlyMessage(e), tone: 'error' }))}>
          {presence.ghost ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
        </MapButton>
      </div>

      {/* people list: the screen-reader / keyboard alternative to the map */}
      <ul className="sr-only" aria-label={t('mp.sr')} data-testid="people-list-sr">
        {visible.filter((p) => p.id !== me).map((p) => (
          <li key={p.id}><button type="button" onClick={() => setSelectedId(p.id)}>{p.full_name}, {p.branch}, {t('find.s.year').replace('{n}', String(p.year)).toLowerCase()}. {t('mp.openCard')}</button></li>
        ))}
      </ul>
      {areasOpen && (
        <section data-overlay="" role="region" aria-label={t('mp.busy')} className="glass pointer-events-auto absolute inset-x-3 bottom-3 z-30 max-h-[60%] overflow-y-auto rounded-sheet p-3 shadow-sheet md:inset-x-auto md:left-5 md:w-[380px]" data-testid="busy-areas">
          <div className="mb-1 flex items-center justify-between px-2"><h2 className="text-headline">{t('mp.busy')}</h2><button type="button" aria-label={t('mp.closeBusy')} onClick={() => setAreasOpen(false)} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted"><X className="h-4 w-4" aria-hidden /></button></div>
          <p className="px-2 pb-2 text-footnote text-muted" data-testid="busy-total">{areas.total === 0 ? t('mp.nobody') : t(areas.total === 1 ? 'mp.total1' : 'mp.totalN').replace('{n}', String(areas.total)).replace('{f}', filtersOn ? t('mp.withF') : '')}</p>
          <ul className="rows">
            {areas.zones.map((z) => (
              <li key={z.id}>
                <button type="button" aria-label={areaLabel(z)} onClick={() => { mapRef.current?.fitArea(z); setAreasOpen(false); }} className="flex min-h-14 w-full items-center gap-3 px-2 py-2 text-left disabled:opacity-60" data-testid="busy-area">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-headline">{z.name}</span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[rgb(var(--fill)/0.16)]" aria-hidden><span className="block h-full rounded-full bg-accent" style={{ width: `${areas.total ? Math.max((z.count / areas.total) * 100, z.count ? 4 : 0) : 0}%` }} /></span>
                  </span>
                  <span className="w-8 text-right text-headline tabular-nums" data-testid="busy-count">{z.count}</span>
                </button>
              </li>
            ))}
            {areas.other > 0 && <li className="flex min-h-14 items-center gap-3 px-2 py-2"><span className="min-w-0 flex-1 text-headline text-muted">{t('mp.other')}</span><span className="w-8 text-right text-headline tabular-nums" data-testid="busy-other">{areas.other}</span></li>}
          </ul>
        </section>
      )}
      {listOpen && (
        <section data-overlay="" role="region" aria-label={t('mp.people')} className="glass pointer-events-auto absolute inset-x-3 bottom-3 z-30 max-h-[60%] overflow-y-auto rounded-sheet p-3 shadow-sheet md:inset-x-auto md:left-5 md:w-[380px]" data-testid="people-list">
          <div className="mb-1 flex items-center justify-between px-2"><h2 className="text-headline">{t('mp.people')}</h2><button type="button" aria-label={t('mp.closeList')} onClick={() => setListOpen(false)} className="grid h-8 w-8 place-items-center rounded-full bg-[rgb(var(--fill)/0.16)] text-muted"><X className="h-4 w-4" aria-hidden /></button></div>
          {others.length >= 9 && <input type="search" maxLength={80} aria-label={t('mp.findName')} placeholder={t('mp.findName')} className="input mb-1 h-11" value={nameQuery} onChange={(e) => setNameQuery(e.target.value)} />}
          {others.length > 0 && named.length === 0 ? <p className="px-2 py-4 text-subhead text-muted">{t('mp.noName')}</p> : others.length === 0 ? <p className="px-2 py-4 text-subhead text-muted">{t('mp.nobody')}</p> : (
            <ul className="rows">
              {named.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setSelectedId(p.id); setListOpen(false); mapRef.current?.zoomToPerson(p.id); }} className="flex min-h-14 w-full items-center gap-3 px-2 py-2 text-left">
                    <Avatar name={p.full_name} id={p.id} url={p.avatar_url} size="sm" />
                    <span className="min-w-0"><span className="block truncate text-headline">{p.full_name}</span><span className="block text-footnote text-muted">{p.branch} · {t('find.s.year').replace('{n}', String(p.year))}{social.connectedIds.has(p.id) ? ` · ${t('mp.connected')}` : ''}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* legend + empty hint */}
      {!selected && (
        <div className="pointer-events-none absolute bottom-5 left-3 z-10 space-y-2">
          {!active.loading && othersCount === 0 && (
            <div className="card pointer-events-auto flex max-w-[15rem] items-center gap-2 p-3 text-[0.8125rem] font-semibold text-muted" data-testid="map-empty">
              <MapPinOff className="h-4 w-4 shrink-0" aria-hidden />{t(filtersOn ? 'mp.noMatch' : 'mp.nobody')}
            </div>
          )}
          <ul aria-label={t('mp.legend')} className="glass pointer-events-auto flex gap-3 rounded-full px-3 py-1.5 text-caption font-semibold shadow-card">
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sysblue forced-color-adjust-none" aria-hidden />{t('fd.you')}</li>
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sysgreen forced-color-adjust-none" aria-hidden />{t('mp.connected')}</li>
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sysorange forced-color-adjust-none" aria-hidden />{t('mp.requested')}</li>
          </ul>
        </div>
      )}
      {active.loading && active.pins === null && (
        <div role="status" className="card pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 px-4 py-2 text-sm font-semibold text-muted">{t('mp.loading')}</div>
      )}

      {selected && <PersonSheet person={selected} isMe={selected.id === me} onClose={() => setSelectedId(null)} onDetent={setDetent} />}

      <ConsentDialog open={consentOpen} onClose={() => setConsentOpen(false)} onAgree={agree} />
    </div>
  );
}

function PillSelect({ label, value, onChange, children }: { label: string; value: string | number; onChange: (v: string) => void; children: React.ReactNode }) {
  const { t } = useT();
  return (
    <select aria-label={t('mp.filterBy').replace('{l}', label.toLowerCase())} value={value} onChange={(e) => onChange(e.target.value)}
      className={clsx('glass select-chevron hit44 h-8 shrink-0 appearance-none rounded-full pl-3.5 text-subhead font-semibold shadow-card', value !== '' && 'text-accent')}>
      {children}
    </select>
  );
}

function MapButton({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: React.ReactNode; pressed?: boolean }) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} title={label} onClick={onClick}
      className={clsx('glass pointer-events-auto grid h-11 w-11 place-items-center rounded-full shadow-floating transition-transform active:scale-90', pressed && '!bg-grad text-white')}>
      {children}
    </button>
  );
}
