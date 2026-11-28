import { cleanName } from '../lib/text';
import type { Bounds } from './campus';

export interface Zone extends Bounds { id: string; name: string }
export const MAX_ZONES = 20;
const NAME_MAX = 24;

const COMPASS = [
  ['North-west', 'North', 'North-east'],
  ['West', 'Centre', 'East'],
  ['South-west', 'South', 'South-east'],
] as const;

/** No zones configured: split the campus box into a 3 x 3 compass grid. Honest default; the owner can name real buildings via VITE_CAMPUS_ZONES. */
export function gridZones(b: Bounds): Zone[] {
  const dLat = (b.north - b.south) / 3;
  const dLng = (b.east - b.west) / 3;
  const out: Zone[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out.push({
        id: `grid-${r}${c}`, name: COMPASS[r]![c]!,
        north: b.north - r * dLat, south: b.north - (r + 1) * dLat, west: b.west + c * dLng, east: b.west + (c + 1) * dLng,
      });
    }
  }
  return out;
}

/**
 * VITE_CAMPUS_ZONES = JSON array of {"name":"Library","south":..,"west":..,"north":..,"east":..}.
 * Invalid entries are dropped (never throws); with nothing valid the compass grid is used. Names are plain text (rendered as text only).
 */
export function parseZones(raw: string | undefined, campus: Bounds): Zone[] {
  if (!raw || !raw.trim()) return gridZones(campus);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return gridZones(campus); }
  if (!Array.isArray(data)) return gridZones(campus);
  const seen = new Set<string>();
  const out: Zone[] = [];
  for (const z of data.slice(0, MAX_ZONES * 2)) {
    if (out.length >= MAX_ZONES || !z || typeof z !== 'object') continue;
    const { name, south, west, north, east } = z as Record<string, unknown>;
    if (typeof name !== 'string') continue;
    const clean = cleanName(name);
    if (clean.length < 2 || clean.length > NAME_MAX || seen.has(clean.toLowerCase())) continue;
    if (![south, west, north, east].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    const [s, w, n, e] = [south, west, north, east] as number[];
    if (s! >= n! || w! >= e! || s! < -90 || n! > 90 || w! < -180 || e! > 180) continue;
    seen.add(clean.toLowerCase());
    out.push({ id: `z-${out.length}`, name: clean, south: s!, west: w!, north: n!, east: e! });
  }
  return out.length ? out : gridZones(campus);
}
