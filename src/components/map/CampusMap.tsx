import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useT } from '../../hooks/useT';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { CAMPUS } from '../../config/campus';
import type { MapPin } from '../../lib/types';
import type { ZoneCount } from '../../lib/zones';
import { avatarGradient, initials, safeImageUrl } from '../ui/Avatar';
import { destroyMap } from './destroyMap';

/** me = blue dot, friend (connected) = green, requested = orange, other = no dot. */
export type PinKind = 'me' | 'friend' | 'requested' | 'other';

export const CLUSTER_BELOW_ZOOM = 17;
const CLUSTER_RADIUS_PX = 52;

export interface MapHandle {
  flyTo: (lat: number, lng: number) => void;
  recenter: () => void;
  zoomToPerson: (id: string) => void;
  fitArea: (z: { south: number; west: number; north: number; east: number }) => void;
}

interface Props {
  people: MapPin[];
  meId: string;
  connectedIds: Set<string>;
  requestedIds: Set<string>;
  /** Device position, used to draw a faded "hidden" pin for me while in Ghost mode. */
  ghostPos: { lat: number; lng: number } | null;
  selectedId: string | null;
  showBoundary?: boolean;
  /** Named areas with live counts, drawn as dashed boxes with a label when `showZones`. */
  zones?: ZoneCount[];
  showZones?: boolean;
  onSelect: (id: string) => void;
  onDeselect: () => void;
}

const GHOST_KEY = '__ghost__';

/** Builds the pin with DOM APIs (never innerHTML) so names/URLs from the database can't inject markup. */
export function buildPin(p: { id: string; full_name: string; avatar_url: string | null }, kind: PinKind, ghost = false): HTMLElement {
  const root = document.createElement('div');
  root.className = `vl-pin vl-pin--${kind}${ghost ? ' vl-pin--ghost' : ''}`;
  root.setAttribute('data-testid', `pin-${kind}`);
  root.setAttribute('data-person-id', p.id);

  if (!ghost) {
    const pulse = document.createElement('span'); // live users: 2 s pulsing green ring
    pulse.className = 'vl-pulse';
    root.appendChild(pulse);
  }
  if (kind === 'me' && !ghost) { // "Go live" ripple: one ring expanding over 1.6 s when my pin appears
    const ripple = document.createElement('span');
    ripple.className = 'vl-ripple';
    root.appendChild(ripple);
  }
  const face = document.createElement('div');
  face.className = 'vl-pin__face';
  const src = safeImageUrl(p.avatar_url);
  if (src) {
    const img = document.createElement('img');
    img.src = src; img.alt = ''; img.draggable = false;
    face.appendChild(img);
  } else {
    face.style.background = avatarGradient(p.id);
    face.textContent = initials(p.full_name);
  }
  root.appendChild(face);
  if (kind !== 'other') {
    const dot = document.createElement('span');
    dot.className = 'vl-pin__dot';
    dot.setAttribute('data-status', kind);
    root.appendChild(dot);
  }
  return root;
}

function buildCluster(count: number): HTMLElement {
  const root = document.createElement('div');
  root.className = 'vl-cluster glass';
  root.setAttribute('data-testid', 'pin-cluster');
  root.textContent = String(count);
  return root;
}

/** Leaflet fires `keypress` (not `click`) for keyboard activation, so Enter / Space on a focused pin is wired up here. */
function onKey(marker: L.Marker, fn: () => void) {
  marker.on('keypress', (e) => {
    const k = (e as unknown as { originalEvent: KeyboardEvent }).originalEvent;
    if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); fn(); }
  });
}

const pinIcon = (html: HTMLElement) => L.divIcon({ html, className: '', iconSize: [44, 44], iconAnchor: [22, 22] });
const clusterIcon = (html: HTMLElement) => L.divIcon({ html, className: '', iconSize: [44, 44], iconAnchor: [22, 22] });

type Item =
  | { type: 'pin'; key: string; person: { id: string; full_name: string; avatar_url: string | null }; lat: number; lng: number; kind: PinKind; ghost: boolean }
  | { type: 'cluster'; key: string; lat: number; lng: number; ids: string[] };

/** Greedy pixel-distance clustering at low zoom. Me and the selected person are never clustered. */
export function buildItems(
  map: L.Map, people: MapPin[], meId: string, connected: Set<string>, requested: Set<string>,
  ghostPos: Props['ghostPos'], selectedId: string | null,
): Item[] {
  const kindOf = (id: string): PinKind => (id === meId ? 'me' : connected.has(id) ? 'friend' : requested.has(id) ? 'requested' : 'other');
  const items: Item[] = [];
  const zoom = map.getZoom();
  const clusters: { x: number; y: number; members: MapPin[] }[] = [];
  for (const p of people) {
    const single = zoom >= CLUSTER_BELOW_ZOOM || p.id === meId || p.id === selectedId;
    if (single) { items.push({ type: 'pin', key: p.id, person: p, lat: p.lat, lng: p.lng, kind: kindOf(p.id), ghost: false }); continue; }
    const pt = map.project([p.lat, p.lng], zoom);
    const hit = clusters.find((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < CLUSTER_RADIUS_PX);
    if (hit) {
      hit.x = (hit.x * hit.members.length + pt.x) / (hit.members.length + 1);
      hit.y = (hit.y * hit.members.length + pt.y) / (hit.members.length + 1);
      hit.members.push(p);
    } else clusters.push({ x: pt.x, y: pt.y, members: [p] });
  }
  for (const c of clusters) {
    if (c.members.length === 1) {
      const p = c.members[0]!;
      items.push({ type: 'pin', key: p.id, person: p, lat: p.lat, lng: p.lng, kind: kindOf(p.id), ghost: false });
    } else {
      const ll = map.unproject([c.x, c.y], zoom);
      const ids = c.members.map((x) => x.id).sort();
      items.push({ type: 'cluster', key: `c:${ids[0]}`, lat: ll.lat, lng: ll.lng, ids });
    }
  }
  if (ghostPos && !people.some((p) => p.id === meId)) {
    items.push({ type: 'pin', key: GHOST_KEY, person: { id: meId, full_name: 'You', avatar_url: null }, lat: ghostPos.lat, lng: ghostPos.lng, kind: 'me', ghost: true });
  }
  return items;
}

export const CampusMap = forwardRef<MapHandle, Props>(function CampusMap(
  { people, meId, connectedIds, requestedIds, ghostPos, selectedId, showBoundary = true, zones = [], showZones = false, onSelect, onDeselect }, ref,
) {
  const { t } = useT();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const boundary = useRef<L.Rectangle | null>(null);
  const markers = useRef<Map<string, { marker: L.Marker; sig: string }>>(new Map());
  const peopleRef = useRef(people);
  peopleRef.current = people;
  const cbs = useRef({ onSelect, onDeselect });
  cbs.current = { onSelect, onDeselect };
  const zoneLayer = useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = useState(0);

  const b = CAMPUS.bounds;
  const campusBounds = () => L.latLngBounds([b.south, b.west], [b.north, b.east]);

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) => map.current?.flyTo([lat, lng], Math.max(map.current.getZoom(), 18), { duration: 0.7 }),
    recenter: () => map.current?.fitBounds(campusBounds(), { padding: [20, 20] }),
    fitArea: (z) => map.current?.flyToBounds(L.latLngBounds([z.south, z.west], [z.north, z.east]).pad(0.1), { maxZoom: 18, duration: 0.6 }),
    zoomToPerson: (id) => { const p = peopleRef.current.find((x) => x.id === id); if (p) map.current?.flyTo([p.lat, p.lng], Math.max(CLUSTER_BELOW_ZOOM, map.current.getZoom()), { duration: 0.5 }); },
  }));

  // create the map once
  useEffect(() => {
    if (!el.current || map.current) return;
    const bounds = campusBounds();
    const m = L.map(el.current, {
      center: [CAMPUS.center.lat, CAMPUS.center.lng], zoom: 17, minZoom: 15, maxZoom: 19,
      maxBounds: bounds.pad(0.6), maxBoundsViscosity: 0.85,
      zoomControl: false, attributionControl: true,
    });
    if (CAMPUS.tileUrl) {
      L.tileLayer(CAMPUS.tileUrl, { maxZoom: 19, className: 'vl-tiles', attribution: CAMPUS.tileAttribution }).addTo(m);
    }
    m.fitBounds(bounds, { padding: [20, 20] });
    m.on('click', () => cbs.current.onDeselect());
    m.on('zoomend', () => setZoom(m.getZoom()));
    // while the map is moving, glass overlays drop their backdrop blur (it is re-rendered every frame) so panning stays at 60 fps
    let settle: ReturnType<typeof setTimeout> | undefined;
    const host = () => el.current?.parentElement;
    const start = () => { clearTimeout(settle); host()?.classList.add('vl-moving'); };
    const end = () => { clearTimeout(settle); settle = setTimeout(() => host()?.classList.remove('vl-moving'), 120); };
    m.on('movestart zoomstart', start);
    m.on('moveend zoomend', end);
    setZoom(m.getZoom());
    map.current = m;
    const store = markers.current;
    return () => { destroyMap(m); map.current = null; boundary.current = null; store.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // campus boundary overlay (toggle from the Layers control)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (showBoundary && !boundary.current) {
      boundary.current = L.rectangle(campusBounds(), { color: '#0a84ff', weight: 2, dashArray: '6 6', fill: true, fillOpacity: 0.04, interactive: false }).addTo(m);
    } else if (!showBoundary && boundary.current) { boundary.current.remove(); boundary.current = null; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBoundary, zoom]);

  // named areas with counts (labels are built with DOM text, never HTML)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    zoneLayer.current?.remove(); zoneLayer.current = null;
    if (!showZones || zones.length === 0) return;
    const g = L.layerGroup();
    for (const z of zones) {
      const box = L.rectangle([[z.south, z.west], [z.north, z.east]], { color: '#5e5ce6', weight: 1, dashArray: '3 5', fill: true, fillOpacity: Math.min(0.04 + z.count * 0.03, 0.22), interactive: false });
      const label = document.createElement('span');
      label.className = 'vl-zone-label';
      label.textContent = `${z.name} · ${z.count}`;
      label.setAttribute('data-testid', 'zone-label');
      box.bindTooltip(label, { permanent: true, direction: 'center', className: 'vl-zone-tip', interactive: false });
      g.addLayer(box);
    }
    g.addTo(m);
    zoneLayer.current = g;
    return () => { zoneLayer.current?.remove(); zoneLayer.current = null; };
  }, [zones, showZones]);

  // sync markers with items (diffed, so pins glide instead of flicker)
  useEffect(() => {
    const m = map.current;
    if (!m || zoom === 0) return;
    const items = buildItems(m, people, meId, connectedIds, requestedIds, ghostPos, selectedId);
    const seen = new Set<string>();

    for (const it of items) {
      seen.add(it.key);
      const sig = it.type === 'cluster'
        ? `c|${it.ids.length}`
        : `${it.kind}|${it.ghost}|${it.person.full_name}|${it.person.avatar_url ?? ''}`;
      const existing = markers.current.get(it.key);
      if (existing) {
        const cur = existing.marker.getLatLng();
        if (cur.lat !== it.lat || cur.lng !== it.lng) {
          const node = existing.marker.getElement();
          node?.classList.add('vl-glide'); // 600 ms ease-out glide
          setTimeout(() => node?.classList.remove('vl-glide'), 650);
          existing.marker.setLatLng([it.lat, it.lng]);
        }
        if (existing.sig !== sig) {
          existing.marker.setIcon(it.type === 'cluster' ? clusterIcon(buildCluster(it.ids.length)) : pinIcon(buildPin(it.person, it.kind, it.ghost)));
          existing.sig = sig;
        }
        continue;
      }
      const marker = it.type === 'cluster'
        ? L.marker([it.lat, it.lng], { icon: clusterIcon(buildCluster(it.ids.length)), keyboard: true, title: t('ui.mapZoom').replace('{n}', String(it.ids.length)), alt: t('ui.mapCount').replace('{n}', String(it.ids.length)), zIndexOffset: 200 })
        : L.marker([it.lat, it.lng], {
            icon: pinIcon(buildPin(it.person, it.kind, it.ghost)), keyboard: true,
            title: it.ghost ? t('ui.mapYouHidden') : it.person.full_name, alt: it.person.full_name,
            zIndexOffset: it.kind === 'me' ? 1000 : it.kind === 'friend' ? 500 : 0,
          });
      marker.addTo(m);
      if (it.type === 'cluster') {
        const ids = it.ids;
        const zoomIn = () => {
          const pts = peopleRef.current.filter((p) => ids.includes(p.id)).map((p) => [p.lat, p.lng] as [number, number]);
          map.current?.flyToBounds(L.latLngBounds(pts).pad(0.4), { maxZoom: 18, duration: 0.5 });
        };
        marker.on('click', (e) => { L.DomEvent.stopPropagation(e); zoomIn(); });
        onKey(marker, zoomIn);
      } else if (!it.ghost) {
        const id = it.person.id;
        marker.on('click', (e) => { L.DomEvent.stopPropagation(e); cbs.current.onSelect(id); });
        onKey(marker, () => cbs.current.onSelect(id));
      }
      markers.current.set(it.key, { marker, sig });
    }
    for (const [key, entry] of markers.current) {
      if (seen.has(key)) continue;
      const node = entry.marker.getElement()?.firstElementChild;
      node?.classList.add('is-leaving'); // fade + shrink 200 ms
      setTimeout(() => entry.marker.remove(), 200);
      markers.current.delete(key);
    }
  }, [people, meId, connectedIds, requestedIds, ghostPos, selectedId, zoom, t]);

  // highlight the selected pin (scale 1.25 + lift) and dim the rest to 70 %
  useEffect(() => {
    el.current?.classList.toggle('vl-has-selection', !!selectedId);
    for (const [key, { marker }] of markers.current) {
      marker.getElement()?.querySelector('.vl-pin')?.classList.toggle('is-selected', key === selectedId);
    }
    const m = map.current;
    const sel = selectedId ? markers.current.get(selectedId) : undefined;
    if (m && sel && window.innerWidth < 768) { // keep the pin visible above the bottom sheet
      const pt = m.latLngToContainerPoint(sel.marker.getLatLng());
      const h = m.getSize().y;
      if (pt.y > h * 0.5) m.panBy([0, pt.y - h * 0.3], { animate: true, duration: 0.4 });
    }
  }, [selectedId, people, zoom]);

  return <div ref={el} className="vl-map absolute inset-0 z-0" role="application" aria-label={t('ui.mapLabel')} data-testid="campus-map" />;
});
