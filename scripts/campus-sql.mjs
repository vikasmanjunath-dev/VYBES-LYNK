// Prints the SQL that makes the SERVER campus boundary match your .env campus settings.
// Usage:  npm run campus:sql            (reads .env / .env.local)
//         node scripts/campus-sql.mjs 12.825089 77.515091 300   (lat lng radius_m)
import fs from 'node:fs';

function readEnv() {
  const out = {};
  for (const f of ['.env', '.env.local']) {
    if (!fs.existsSync(f)) continue;
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2];
    }
  }
  return out;
}

const env = readEnv();
const [a, b, c] = process.argv.slice(2);
const lat = Number(a ?? env.VITE_CAMPUS_LAT ?? 12.825089);
const lng = Number(b ?? env.VITE_CAMPUS_LNG ?? 77.515091);
const radius = Number(c ?? env.VITE_CAMPUS_RADIUS_M ?? 300);
if (![lat, lng, radius].every(Number.isFinite) || radius <= 0) {
  console.error('Invalid lat/lng/radius');
  process.exit(1);
}
// Same maths as src/config/campus.ts (boundsFromCenter)
const dLat = radius / 111320;
const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180));
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const bounds = { south: r4(lat - dLat), west: r4(lng - dLng), north: r4(lat + dLat), east: r4(lng + dLng) };

console.log(`-- Campus boundary for centre ${lat}, ${lng} radius ${radius} m
update private.config
   set value = '${JSON.stringify(bounds)}'::jsonb
 where key = 'campus_bounds';`);
