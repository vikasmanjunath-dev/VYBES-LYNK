import type { Zone } from '../config/zones';

export interface ZoneCount extends Zone { count: number }
export interface AreaSummary { zones: ZoneCount[]; other: number; total: number }

const inside = (z: Zone, p: { lat: number; lng: number }) => p.lat >= z.south && p.lat < z.north && p.lng >= z.west && p.lng < z.east;

/**
 * "Where is everyone": how many of the pins I can already see are in each area. Derived on the device from the pins the server
 * already filtered (ghost mode, visibility, blocks), so it can never show more than the map does. `meId` is left out.
 * A person on a shared edge counts once (first matching zone). People outside every zone go to `other`.
 */
export function summariseAreas(pins: { id: string; lat: number; lng: number }[], zones: Zone[], meId: string): AreaSummary {
  const counts = new Map<string, number>(zones.map((z) => [z.id, 0]));
  let other = 0; let total = 0;
  for (const p of pins) {
    if (p.id === meId) continue;
    total++;
    const z = zones.find((x) => inside(x, p));
    if (z) counts.set(z.id, (counts.get(z.id) ?? 0) + 1); else other++;
  }
  const rows = zones.map((z) => ({ ...z, count: counts.get(z.id) ?? 0 }));
  rows.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { zones: rows, other, total };
}

/** Zones with at least one person, busiest first. */
export const busiest = (s: AreaSummary, n = 3): ZoneCount[] => s.zones.filter((z) => z.count > 0).slice(0, n);

export const areaLabel = (z: Pick<ZoneCount, 'name' | 'count'>): string => `${z.name}: ${z.count} ${z.count === 1 ? 'person' : 'people'}`;
