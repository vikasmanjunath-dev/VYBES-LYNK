import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// preflight.sh is read-only: these tests give it a throw-away deploy.env and stand-in pg tools.
const dirs = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const FULL = ['VITE_SUPABASE_URL=https://x.supabase.co', 'VITE_SUPABASE_ANON_KEY=anon-test', 'VITE_ALLOWED_EMAIL_DOMAINS=dsatm.edu.in', 'VITE_CAMPUS_NAME=DSATM',
  'VITE_CAMPUS_LAT=12.8', 'VITE_CAMPUS_LNG=77.5', 'VITE_CAMPUS_RADIUS_M=900', 'VITE_TILE_URL=https://t/{z}/{x}/{y}.png', 'VITE_OPERATOR_NAME=Op', 'VITE_CONTACT_EMAIL=a@b.in'];

function run({ env = FULL, pg = 17, shell = 'bash' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'vl-preflight-'));
  dirs.push(dir);
  const tool = (n) => { writeFileSync(join(dir, n), `#!/bin/sh\nif [ "$1" = --version ]; then echo "${n} (PostgreSQL) ${pg}.1"; exit 0; fi\n`); chmodSync(join(dir, n), 0o755); };
  if (pg) { tool('pg_dump'); tool('pg_restore'); }
  const file = join(dir, 'deploy.env');
  if (env) writeFileSync(file, `${env.join('\n')}\n`);
  let code = 0; let out = '';
  try { out = execFileSync(shell, ['scripts/ops/preflight.sh'], { env: { ...process.env, PGBIN: dir, PREFLIGHT_ENV: file, PREFLIGHT_SKIP_BUILD: '1', PG_MAJOR: '17', PGBIN_ONLY: '1' }, stdio: 'pipe' }).toString(); }
  catch (e) { code = e.status; out = String(e.stdout); }
  return { code, out };
}

describe('preflight.sh', () => {
  it('names a missing key but never prints a value', () => {
    const r = run({ env: FULL.filter((l) => !l.startsWith('VITE_CONTACT_EMAIL')).map((l) => (l.startsWith('VITE_SUPABASE_ANON_KEY') ? 'VITE_SUPABASE_ANON_KEY=SECRET-VALUE-123' : l)) });
    expect(r.code).toBe(1);
    expect(r.out).toContain('missing a value for: VITE_CONTACT_EMAIL');
    expect(r.out).not.toContain('SECRET-VALUE-123');
  });
  it('treats an empty value as missing', () => {
    const r = run({ env: [...FULL.filter((l) => !l.startsWith('VITE_OPERATOR_NAME')), 'VITE_OPERATOR_NAME='] });
    expect(r.out).toContain('missing a value for: VITE_OPERATOR_NAME');
  });
  it('survives a deploy.env with no KEY=value lines on the macOS system bash (3.2)', () => {
    const r = run({ env: ['# nothing yet'], shell: '/bin/bash' });
    expect(r.code).toBe(1);
    expect(r.out).not.toContain('unbound variable');
    expect(r.out).toContain('missing a value for: VITE_SUPABASE_URL');
  });
  it('fails when deploy.env is absent', () => {
    const r = run({ env: null });
    expect(r.code).toBe(1);
    expect(r.out).toContain('deploy.env is missing');
  });
  it('fails when pg_dump is older than the hosted database, with the install command', () => {
    const r = run({ pg: 16 });
    expect(r.code).toBe(1);
    expect(r.out).toContain('brew install postgresql@17');
  });
  it('flags something that looks like a service-role key', () => {
    const r = run({ env: [...FULL, 'VITE_SERVICE_ROLE_KEY=abc'] });
    expect(r.out).toContain('service-role');
  });
  it('passes the pg and env checks with 17 tools and every key', () => {
    const r = run();
    expect(r.out).toContain('PASS  deploy.env has every key the deploy needs');
    expect(r.out).toMatch(/PASS  pg_dump 17/);
    expect(r.out).not.toContain('FAIL  deploy.env');
  });
});
