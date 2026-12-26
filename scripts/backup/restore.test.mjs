import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('restore-drill.sh', () => {
  it('refuses to restore a file whose checksum does not match', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vl-restore-'));
    for (const n of ['psql', 'pg_restore']) writeFileSync(join(dir, n), '#!/bin/sh\nif [ "$1" = --version ]; then echo "pg_restore (PostgreSQL) 17.5"; else echo 170011; fi\n', { mode: 0o755 });
    const file = join(dir, 'x.dump.enc');
    writeFileSync(file, 'changed');
    writeFileSync(`${file}.sha256`, `${'0'.repeat(64)}  x.dump.enc\n`);
    let code = 0; let out = '';
    try { execFileSync('bash', ['scripts/backup/restore-drill.sh', file], { stdio: 'pipe', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, PGBIN: dir, TARGET_DB_URL: 'postgres://stub', BACKUP_PASSPHRASE: 'test-only' } }); }
    catch (e) { code = e.status; out = String(e.stdout); }
    rmSync(dir, { recursive: true, force: true });
    expect(code).toBe(1);
    expect(out).toContain('CHECKSUM MISMATCH');
  });
});
