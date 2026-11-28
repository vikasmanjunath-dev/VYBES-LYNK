import type { Bounds } from '../config/campus';

export function insideBounds(lat: number, lng: number, b: Bounds): boolean {
  return lat >= b.south && lat <= b.north && lng >= b.west && lng <= b.east;
}

/** ~10 m at campus latitudes. Mirrors round(x, 4) in the SQL. */
export function roundCoord(n: number): number {
  return Math.round(n * 1e4) / 1e4;
}

export function haversineM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Rounded to the nearest 10 m, to match the coordinate precision we store. */
export function distanceLabel(m: number): string {
  if (m < 20) return 'right here';
  if (m < 1000) return `${Math.round(m / 10) * 10} m away`;
  return `${(m / 1000).toFixed(1)} km away`;
}

/** Active = heartbeat younger than the 3-minute window. */
export function isActive(lastSeen: string | number | Date, now: number, windowMs = 3 * 60 * 1000): boolean {
  return now - new Date(lastSeen).getTime() < windowMs;
}

/** Tunables, mirrored from private.config (presence_min_jump_m, presence_max_speed_mps, presence_unverified_minutes). */
export const PLAUSIBILITY = { minJumpM: 150, maxSpeedMps: 20, unverifiedMs: 10 * 60 * 1000 } as const;

/**
 * Sa-05: positions are self-reported, so the one cheap thing we can detect is a teleport: a jump that is both long (not GPS noise) and
 * faster than anyone can travel between two heartbeats. Same rule as update_presence() in the database.
 */
export function isImplausibleJump(
  prev: { lat: number; lng: number; seenAt: number } | null,
  next: { lat: number; lng: number },
  now: number,
  o: { minJumpM: number; maxSpeedMps: number } = PLAUSIBILITY,
): boolean {
  if (!prev) return false;
  const d = haversineM(prev, next);
  const dt = Math.max((now - prev.seenAt) / 1000, 1);
  return d > o.minJumpM && d / dt > o.maxSpeedMps;
}
