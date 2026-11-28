export interface Bounds { south: number; west: number; north: number; east: number }

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

/** Same maths as scripts/campus-sql.mjs so the client and server boxes match. */
export function boundsFromCenter(lat: number, lng: number, radiusM: number): Bounds {
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  return { south: r4(lat - dLat), west: r4(lng - dLng), north: r4(lat + dLat), east: r4(lng + dLng) };
}

/** Optional exact campus rectangle "south,west,north,east" (VITE_CAMPUS_BOUNDS); overrides centre + radius when valid. */
export function parseBounds(raw: string | undefined): Bounds | null {
  if (!raw || !raw.trim()) return null;
  const p = raw.split(',').map((s) => Number(s.trim()));
  if (p.length !== 4 || !p.every(Number.isFinite)) return null;
  const [south, west, north, east] = p as [number, number, number, number];
  if (south >= north || west >= east || Math.abs(south) > 90 || Math.abs(north) > 90 || Math.abs(west) > 180 || Math.abs(east) > 180) return null;
  return { south, west, north, east };
}

function num(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return raw !== undefined && raw !== '' && Number.isFinite(n) ? n : fallback;
}

import { parseZones } from './zones';

const lat = num(import.meta.env.VITE_CAMPUS_LAT, 12.825089);
const lng = num(import.meta.env.VITE_CAMPUS_LNG, 77.515091);
const radiusM = Math.max(50, num(import.meta.env.VITE_CAMPUS_RADIUS_M, 300));

function parseRegex(raw: string | undefined): RegExp {
  const src = raw && raw.trim() ? raw.trim() : '^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$';
  try {
    return new RegExp(src);
  } catch {
    return new RegExp('^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$');
  }
}

const domainsRaw = import.meta.env.VITE_ALLOWED_EMAIL_DOMAINS;

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
function tileUrl(): string {
  const configured = (import.meta.env.VITE_TILE_URL || '').trim();
  if (configured) return configured;
  // explicit development / demo fallback only
  return import.meta.env.DEV || import.meta.env.VITE_DEMO_MODE === 'true' || !import.meta.env.VITE_SUPABASE_URL ? OSM_TILES : '';
}

const exact = parseBounds(import.meta.env.VITE_CAMPUS_BOUNDS);
const campusBox: Bounds = exact ?? boundsFromCenter(lat, lng, radiusM);

export const CAMPUS = {
  name: import.meta.env.VITE_CAMPUS_NAME || 'DSATM',
  center: exact ? { lat: (exact.south + exact.north) / 2, lng: (exact.west + exact.east) / 2 } : { lat, lng },
  radiusM,
  bounds: campusBox,
  /** Named areas for "Busy areas" (VITE_CAMPUS_ZONES), or a 3 x 3 compass grid over the campus box. */
  zones: parseZones(import.meta.env.VITE_CAMPUS_ZONES, campusBox),
  /** Empty list = any domain allowed. */
  allowedEmailDomains: (domainsRaw === undefined ? 'college.edu' : domainsRaw)
    .split(',').map((d) => d.trim().toLowerCase()).filter(Boolean),
  /** Individual addresses allowed in addition to the domains (VITE_ALLOWED_EXTRA_EMAILS, comma-separated). Must match the server's allowed_emails. */
  allowedExtraEmails: (import.meta.env.VITE_ALLOWED_EXTRA_EMAILS || '').split(',').map((d: string) => d.trim().toLowerCase()).filter(Boolean),
  usnRegex: parseRegex(import.meta.env.VITE_USN_REGEX),
  /** Shown in the Privacy Policy / Terms as the grievance contact. */
  contactEmail: (import.meta.env.VITE_CONTACT_EMAIL || '').trim(),
  // L-02: production needs a licensed tile provider (VITE_TILE_URL). The public OSM server is a development / demo fallback ONLY;
  // a real production build without VITE_TILE_URL fails (src/config/releaseCheck.ts) and, if it ever got out, shows no tiles.
  tileUrl: tileUrl(),
  tileAttribution: tileUrl() === OSM_TILES ? OSM_ATTRIBUTION : (import.meta.env.VITE_TILE_ATTRIBUTION || '').trim(),
  /** Shown in the Terms / Privacy Policy. */
  operatorName: (import.meta.env.VITE_OPERATOR_NAME || '').trim(),
  dataRegion: (import.meta.env.VITE_DATA_REGION || '').trim(),
  grievanceName: (import.meta.env.VITE_GRIEVANCE_OFFICER_NAME || '').trim(),
  grievanceEmail: (import.meta.env.VITE_GRIEVANCE_OFFICER_EMAIL || '').trim(),
  legalReviewed: import.meta.env.VITE_LEGAL_REVIEWED === 'true',
  /** Promise shown to students: reports and verification requests get a reply within this many hours. */
  moderationSlaHours: Math.min(168, Math.max(1, Number(import.meta.env.VITE_MODERATION_SLA_HOURS) || 24)),
  /** Names of the 2-3 student moderators (VITE_MODERATOR_NAMES, comma-separated), shown on the Safety page. */
  moderatorNames: (import.meta.env.VITE_MODERATOR_NAMES || '').split(',').map((n: string) => n.trim()).filter(Boolean).slice(0, 5),
  /** College contact for emergencies, shown on the Safety page (VITE_SAFETY_CONTACT_*). */
  safetyContactName: (import.meta.env.VITE_SAFETY_CONTACT_NAME || '').trim(),
  safetyContactPhone: (import.meta.env.VITE_SAFETY_CONTACT_PHONE || '').trim(),
  safetyContactEmail: (import.meta.env.VITE_SAFETY_CONTACT_EMAIL || '').trim(),
} as const;

export const ACTIVE_WINDOW_MS = 3 * 60 * 1000; // heartbeat younger than this => active
export const HEARTBEAT_MS = 30 * 1000;
export const DECLINE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const REQUEST_RATE_LIMIT = 20; // per rolling hour
