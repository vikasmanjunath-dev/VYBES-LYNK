// Prints the SQL that makes the SERVER configuration match your .env (campus box, e-mail domains, avatar URL prefix).
// Usage: npm run config:sql            (reads .env / .env.local; run the output in the Supabase SQL editor)
import fs from 'node:fs';

function readEnv() {
  const out = {};
  for (const f of ['.env', '.env.local', '.env.production']) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return { ...out, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) };
}
const env = readEnv();
const need = (k) => { if (!env[k]) { console.error(`Missing ${k}`); process.exit(1); } return env[k]; };
const lat = Number(need('VITE_CAMPUS_LAT')), lng = Number(need('VITE_CAMPUS_LNG')), radius = Number(need('VITE_CAMPUS_RADIUS_M'));
if (![lat, lng, radius].every(Number.isFinite) || radius <= 0) { console.error('Invalid campus lat/lng/radius'); process.exit(1); }
const domains = need('VITE_ALLOWED_EMAIL_DOMAINS').split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
if (!domains.length || domains.some((d) => d === 'college.edu')) { console.error('VITE_ALLOWED_EMAIL_DOMAINS must be your real domain(s), not the college.edu placeholder'); process.exit(1); }
const supa = need('VITE_SUPABASE_URL').replace(/\/+$/, '');

const dLat = radius / 111320;
const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const bounds = { south: r4(lat - dLat), west: r4(lng - dLng), north: r4(lat + dLat), east: r4(lng + dLng) };
const q = (s) => s.replace(/'/g, "''");

console.log(`-- Server config generated from .env (${new Date().toISOString().slice(0, 10)}). Review, then run once per project.
update private.config set value = '${q(JSON.stringify(bounds))}'::jsonb      where key = 'campus_bounds';
update private.config set value = '${q(JSON.stringify(domains))}'::jsonb      where key = 'allowed_email_domains';
update private.config set value = '${q(JSON.stringify(`${supa}/storage/v1/object/public/avatars/`))}'::jsonb where key = 'avatar_url_prefix';`);
