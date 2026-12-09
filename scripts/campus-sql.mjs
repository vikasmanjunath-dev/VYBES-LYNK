// Prints the SQL that makes the SERVER campus boundary match the app's campus settings.
// Usage:  npm run campus:sql            (same files as config:sql, including deploy.env and VITE_CAMPUS_BOUNDS)
//         node scripts/campus-sql.mjs 12.825089 77.515091 300   (lat lng radius_m)
import fs from 'node:fs';
import { campusBounds, parseEnv } from './config-sql.mjs';

let env = {};
for (const f of ['.env', '.env.local', '.env.production', 'deploy.env']) if (fs.existsSync(f)) env = { ...env, ...parseEnv(fs.readFileSync(f, 'utf8')) };
const [lat, lng, radius] = process.argv.slice(2);
if (lat !== undefined) env = { VITE_CAMPUS_LAT: lat, VITE_CAMPUS_LNG: lng, VITE_CAMPUS_RADIUS_M: radius };

try {
  console.log(`-- Campus boundary\nupdate private.config\n   set value = '${JSON.stringify(campusBounds(env))}'::jsonb\n where key = 'campus_bounds';`);
} catch (e) { console.error(e.message); process.exit(1); }
