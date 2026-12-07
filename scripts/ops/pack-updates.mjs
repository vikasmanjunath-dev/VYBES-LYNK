// Builds ONE zip of every file listed in updates-ledger.txt (since the last handoff). Run: npm run pack:updates [-- --list]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Secrets and local-only files never go into a zip, whatever the ledger says. */
export const FORBIDDEN = /(^|\/)(\.env(?!\.example)[^/]*|deploy\.env|google-services\.json|GoogleService-Info\.plist|[^/]*\.(keystore|jks|p8|p12|pem|key)|[^/]*\.dump(\.enc(\.sha256)?)?)$/i;

/** Paths named in the ledger (a line is a path, optionally followed by a note in brackets) and the update numbers it covers. */
export function readLedger(text) {
  const lines = text.split('\n').map((l) => l.trim());
  const updates = lines.flatMap((l) => /^## Update (\d+)(?:-(\d+))?/.exec(l)?.slice(1).filter(Boolean).map(Number) ?? []);
  const paths = lines.filter((l) => l && !l.startsWith('#')).map((l) => l.replace(/\s+\(.*\)$/, '')).filter((l) => /^[\w./[\]-]+$/.test(l) && /[./]/.test(l));
  return { paths: [...new Set(paths)].sort(), from: Math.min(...updates), to: Math.max(...updates) };
}

const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((c) => walk(join(p, c))) : [p]);

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { paths, from, to } = readLedger(readFileSync('updates-ledger.txt', 'utf8'));
  const missing = paths.filter((p) => !existsSync(p));
  const files = [...new Set(paths.filter((p) => existsSync(p)).flatMap(walk))].filter((f) => !FORBIDDEN.test(f) && !f.endsWith('.DS_Store')).sort();
  if (missing.length) console.warn(`listed but not found: ${missing.join(', ')}`);
  const out = `vybes-lynk-updates-${from}-to-${to}.zip`;
  if (process.argv.includes('--list')) console.log(`${files.join('\n')}\n${files.length} files -> ${out}`);
  else {
    if (existsSync(out)) { console.error(`${out} already exists: move it away first`); process.exit(1); }
    execFileSync('zip', ['-q', out, ...files]);
    console.log(`${out}: ${files.length} files`);
  }
}
