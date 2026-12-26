/**
 * Release configuration check. Pure (no import.meta), so the Vite build, the browser at start-up and unit tests all use it.
 * A REAL (non-demo) production build must not ship placeholders: the build fails and the app shows a configuration screen instead.
 */
export type EnvLike = Record<string, string | undefined>;

export interface ReleaseReport { errors: string[]; warnings: string[] }

const PLACEHOLDER_DOMAINS = new Set(['college.edu', 'example.com', 'example.edu', 'localhost']);
const OSM_HOST = 'tile.openstreetmap.org';
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const has = (env: EnvLike, k: string) => (env[k] ?? '').trim() !== '';
const val = (env: EnvLike, k: string) => (env[k] ?? '').trim();

/** Real = talks to Supabase. Demo = in-browser fake backend (never allowed in a production deployment). */
export function isRealMode(env: EnvLike): boolean {
  return val(env, 'VITE_DEMO_MODE') !== 'true' && has(env, 'VITE_SUPABASE_URL') && has(env, 'VITE_SUPABASE_ANON_KEY');
}

function hostOf(url: string): string | null {
  try { return new URL(url.replace('{s}', 'a')).host; } catch { return null; }
}

export function validateRelease(env: EnvLike): ReleaseReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const need = (k: string, why: string) => { if (!has(env, k)) errors.push(`${k} is not set (${why}).`); };

  if (val(env, 'VITE_E2E_FAULTS') === 'true') errors.push('VITE_E2E_FAULTS is for browser tests only: unset it.');

  // --- backend
  need('VITE_SUPABASE_URL', 'backend URL');
  need('VITE_SUPABASE_ANON_KEY', 'public anon key');
  if (has(env, 'VITE_SUPABASE_URL') && !/^https:\/\/[^/]+$/.test(val(env, 'VITE_SUPABASE_URL').replace(/\/+$/, ''))) {
    errors.push('VITE_SUPABASE_URL must be an https:// origin without a path.');
  }

  // --- B-01 campus + sign-up domain: no silent defaults in production
  const domains = val(env, 'VITE_ALLOWED_EMAIL_DOMAINS').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (!domains.length) errors.push('VITE_ALLOWED_EMAIL_DOMAINS is empty: set the real college e-mail domain(s). (The server also refuses sign-ups while its list is empty.)');
  for (const d of domains) if (PLACEHOLDER_DOMAINS.has(d)) errors.push(`VITE_ALLOWED_EMAIL_DOMAINS still contains the placeholder "${d}".`);

  for (const k of ['VITE_CAMPUS_LAT', 'VITE_CAMPUS_LNG', 'VITE_CAMPUS_RADIUS_M']) {
    if (!has(env, k) || !Number.isFinite(Number(val(env, k)))) errors.push(`${k} must be set explicitly to a number (no defaults in production).`);
  }
  const lat = Number(val(env, 'VITE_CAMPUS_LAT')), lng = Number(val(env, 'VITE_CAMPUS_LNG')), r = Number(val(env, 'VITE_CAMPUS_RADIUS_M'));
  if (has(env, 'VITE_CAMPUS_LAT') && Number.isFinite(lat) && (lat < -90 || lat > 90)) errors.push('VITE_CAMPUS_LAT is out of range.');
  if (has(env, 'VITE_CAMPUS_LNG') && Number.isFinite(lng) && (lng < -180 || lng > 180)) errors.push('VITE_CAMPUS_LNG is out of range.');
  if (has(env, 'VITE_CAMPUS_RADIUS_M') && Number.isFinite(r) && (r < 50 || r > 3000)) errors.push('VITE_CAMPUS_RADIUS_M must be between 50 and 3000 metres.');
  if (has(env, 'VITE_CAMPUS_BOUNDS')) {
    const b = val(env, 'VITE_CAMPUS_BOUNDS').split(',').map((s) => Number(s.trim()));
    if (b.length !== 4 || !b.every(Number.isFinite) || (b[0] ?? 0) >= (b[2] ?? 0) || (b[1] ?? 0) >= (b[3] ?? 0)) errors.push('VITE_CAMPUS_BOUNDS must be "south,west,north,east" with south < north and west < east.');
  }
  if (val(env, 'VITE_CAMPUS_VERIFIED') !== 'true') {
    errors.push('VITE_CAMPUS_VERIFIED is not "true": walk the boundary with docs/ONSITE_BOUNDARY_TEST.md first, then set it.');
  }

  // --- L-02 map tiles
  if (!has(env, 'VITE_TILE_URL')) errors.push('VITE_TILE_URL is not set: use a tile provider with an SLA (the public OpenStreetMap server is for development only).');
  else {
    const host = hostOf(val(env, 'VITE_TILE_URL'));
    if (!host) errors.push('VITE_TILE_URL is not a valid URL template.');
    else if (host === OSM_HOST) errors.push('VITE_TILE_URL points at tile.openstreetmap.org, which forbids production use. Use a licensed provider or self-host.');
    if (!/\{z\}/.test(val(env, 'VITE_TILE_URL')) || !/\{x\}/.test(val(env, 'VITE_TILE_URL')) || !/\{y\}/.test(val(env, 'VITE_TILE_URL'))) {
      errors.push('VITE_TILE_URL must contain {z}, {x} and {y}.');
    }
  }
  need('VITE_TILE_ATTRIBUTION', 'required by every tile licence');

  // --- L-01 legal identity (the text itself still needs counsel review)
  need('VITE_OPERATOR_NAME', 'who is the data fiduciary / operator named in the Privacy Policy');
  need('VITE_DATA_REGION', 'where the database is hosted, e.g. the Supabase region, shown in the Privacy Policy');
  if (!EMAIL_RE.test(val(env, 'VITE_CONTACT_EMAIL'))) errors.push('VITE_CONTACT_EMAIL must be a valid e-mail address.');
  need('VITE_GRIEVANCE_OFFICER_NAME', 'grievance officer named in the Privacy Policy');
  if (!EMAIL_RE.test(val(env, 'VITE_GRIEVANCE_OFFICER_EMAIL'))) errors.push('VITE_GRIEVANCE_OFFICER_EMAIL must be a valid e-mail address.');
  if (val(env, 'VITE_LEGAL_REVIEWED') !== 'true') {
    warnings.push('VITE_LEGAL_REVIEWED is not "true": the Terms/Privacy pages will show "pending counsel review". Set it only after a lawyer signs off.');
  }
  return { errors, warnings };
}

/** The browser-test failure switch is allowed only in the test build (dist-e2e): not on Vercel (dist), not in the Android app (cap sync reads dist), demo or not. */
export function checkE2eSwitch(env: EnvLike, outDir: string): string | null {
  if (val(env, 'VITE_E2E_FAULTS') !== 'true' || /(^|[\\/])dist-e2e[\\/]?$/.test(outDir)) return null;
  return 'VITE_E2E_FAULTS is for browser tests only (--outDir dist-e2e): unset it.';
}

/** Every external host the app loads from must be allowed by the CSP shipped in vercel.json. */
export function checkCspCoversHosts(csp: string, env: EnvLike): string[] {
  const out: string[] = [];
  const directive = (name: string) => (csp.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + ' ')) ?? '');
  const tileHost = hostOf(val(env, 'VITE_TILE_URL'));
  if (tileHost && !directive('img-src').includes(tileHost) && !directive('img-src').includes('*.' + tileHost.split('.').slice(1).join('.'))) {
    out.push(`vercel.json Content-Security-Policy img-src does not allow the tile host ${tileHost}: the map would be blank. Run \`npm run csp:apply\` with the production environment and commit vercel.json.`);
  }
  const sbHost = hostOf(val(env, 'VITE_SUPABASE_URL'));
  if (sbHost) {
    const wildcard = '*.' + sbHost.split('.').slice(1).join('.');
    const ok = (d: string) => directive(d).includes(sbHost) || directive(d).includes(wildcard);
    if (!ok('connect-src')) out.push(`vercel.json Content-Security-Policy connect-src does not allow ${sbHost}. Run \`npm run csp:apply\` with the production environment and commit vercel.json.`);
    if (!ok('img-src')) out.push(`vercel.json Content-Security-Policy img-src does not allow ${sbHost} (profile photos).`);
  }
  return out;
}
