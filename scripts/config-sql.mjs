// Prints the SQL that makes the SERVER configuration match the app's settings (campus box, e-mail domains and exceptions, avatar URL prefix).
// Usage: npm run config:sql            (reads .env, .env.local, .env.production, then deploy.env; run the output in the Supabase SQL editor)
import fs, { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2]) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

/** The exact rectangle when VITE_CAMPUS_BOUNDS is valid (the app does the same), else a box around the centre. */
export function campusBounds(env) {
  const p = (env.VITE_CAMPUS_BOUNDS ?? '').split(',').map((s) => Number(s.trim()));
  if (env.VITE_CAMPUS_BOUNDS?.trim() && p.length === 4 && p.every(Number.isFinite)) {
    const [south, west, north, east] = p;
    if (south < north && west < east && Math.abs(south) <= 90 && Math.abs(north) <= 90 && Math.abs(west) <= 180 && Math.abs(east) <= 180) return { south, west, north, east };
  }
  const lat = Number(env.VITE_CAMPUS_LAT), lng = Number(env.VITE_CAMPUS_LNG), radius = Number(env.VITE_CAMPUS_RADIUS_M);
  if (![lat, lng, radius].every(Number.isFinite) || radius <= 0) throw new Error('Set VITE_CAMPUS_BOUNDS, or VITE_CAMPUS_LAT, VITE_CAMPUS_LNG and VITE_CAMPUS_RADIUS_M');
  const dLat = radius / 111320, dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  const r4 = (n) => Math.round(n * 1e4) / 1e4;
  return { south: r4(lat - dLat), west: r4(lng - dLng), north: r4(lat + dLat), east: r4(lng + dLng) };
}

const list = (raw) => (raw ?? '').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
const json = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;

export function configSql(env, day = new Date().toISOString().slice(0, 10)) {
  const bounds = campusBounds(env);
  const domains = list(env.VITE_ALLOWED_EMAIL_DOMAINS);
  if (!domains.length || domains.includes('college.edu')) throw new Error('VITE_ALLOWED_EMAIL_DOMAINS must be your real domain(s), not the college.edu placeholder');
  if (!env.VITE_SUPABASE_URL) throw new Error('Missing VITE_SUPABASE_URL');
  const extra = list(env.VITE_ALLOWED_EXTRA_EMAILS);
  return [
    `-- Server config generated from the app settings (${day}). Review, then run once per project.`,
    `update private.config set value = ${json(bounds)} where key = 'campus_bounds';`,
    `update private.config set value = ${json(domains)} where key = 'allowed_email_domains';`,
    // only when set: an empty setting must not wipe exceptions added by hand
    ...(extra.length ? [`update private.config set value = ${json(extra)} where key = 'allowed_emails';`] : []),
    `update private.config set value = ${json(`${env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/public/avatars/`)} where key = 'avatar_url_prefix';`,
  ].join('\n');
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let env = {};
  for (const f of ['.env', '.env.local', '.env.production', 'deploy.env']) if (fs.existsSync(f)) env = { ...env, ...parseEnv(fs.readFileSync(f, 'utf8')) };
  env = { ...env, ...Object.fromEntries(Object.entries(process.env).filter(([k, v]) => k.startsWith('VITE_') && v)) };
  try { console.log(configSql(env)); } catch (e) { console.error(e.message); process.exit(1); }
}
