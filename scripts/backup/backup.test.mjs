import { execFileSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// Stand-ins for psql and pg_dump, so the script's own decisions are tested without a database.
const dirs = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function run({ server = 170011, fail = '' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'vl-backup-'));
  dirs.push(dir);
  const tool = (name, body) => { writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`); chmodSync(join(dir, name), 0o755); };
  tool('psql', `echo ${server}`);
  tool('pg_dump', 'if [ "$1" = --version ]; then echo "pg_dump (PostgreSQL) 17.5"; exit 0; fi\n[ -n "$STUB_FAIL" ] && exit 1\nprintf DUMP');
  const out = join(dir, 'out');
  const env = { ...process.env, PATH: `${dir}:${process.env.PATH}`, PGBIN: dir, STUB_FAIL: fail, SOURCE_DB_URL: 'postgres://stub', BACKUP_PASSPHRASE: 'test-only' };
  let code = 0; let stderr = '';
  try { execFileSync('bash', ['scripts/backup/backup.sh', out], { env, stdio: 'pipe' }); }
  catch (e) { code = e.status; stderr = String(e.stderr); }
  let files = [];
  try { files = readdirSync(out).sort(); } catch { /* not created */ }
  return { code, stderr, files };
}

describe('backup.sh', () => {
  it('writes the encrypted dump and its checksum', () => {
    const r = run();
    expect(r.code).toBe(0);
    expect(r.files.map((f) => f.replace(/^vl-\w+\./, ''))).toEqual(['dump.enc', 'dump.enc.sha256']);
  });
  it('stops before writing anything when every pg_dump is older than the server, and says what to install', () => {
    const r = run({ server: 990000 });
    expect(r.code).toBe(3);
    expect(r.stderr).toContain('brew install postgresql@99');
    expect(r.files).toEqual([]);
  });
  it('leaves no half-written file when the dump fails', () => {
    const r = run({ fail: '1' });
    expect(r.code).not.toBe(0);
    expect(r.files).toEqual([]);
  });
});
