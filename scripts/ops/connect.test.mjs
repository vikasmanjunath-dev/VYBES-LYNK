import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A stand-in psql: answers the probes and logs every file it is asked to run. Nothing touches a database. */
function run(args, hasApp, auditFails = false) {
  const dir = mkdtempSync(join(tmpdir(), 'vl-connect-'));
  const log = join(dir, 'files.log');
  writeFileSync(join(dir, 'psql'), `#!/usr/bin/env bash
case "$*" in *to_regclass*) echo ${hasApp};; *"count(*) from auth.users"*) echo ${hasApp * 3};; esac
case "$*" in *remote_audit.sql*) if ${auditFails}; then echo "WARNING:  FAIL  something" >&2; exit 3; fi;; esac
while [ $# -gt 0 ]; do [ "$1" = -f ] && echo "$2" >> "${log}"; shift; done
`);
  chmodSync(join(dir, 'psql'), 0o755);
  const r = spawnSync('bash', ['scripts/ops/connect.sh', ...args], {
    encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}`, DATABASE_URL: 'postgresql://stand-in/none' },
  });
  let files = [];
  try { files = readFileSync(log, 'utf8').split('\n').filter((l) => l.includes('migrations/')); } catch { /* nothing ran */ }
  return { code: r.status, out: r.stdout, files };
}

// one stand-in process per migration file, so these take seconds on a busy machine
describe('connect.sh', { timeout: 30_000 }, () => {
  it('refuses to replay every file over an existing app', () => {
    const r = run([], 1);
    expect(r.code).toBe(6);
    expect(r.files).toEqual([]);
    expect(r.out).toContain('--from=');
  });
  it('applies only the named file and later ones', () => {
    const r = run(['--from=20261124000000'], 1);
    expect(r.code).toBe(0);
    expect(r.files[0]).toContain('20261124000000');
    expect(r.files.some((f) => f.includes('20261121'))).toBe(false);
  });
  it('applies everything to an empty project', () => {
    const r = run([], 0);
    expect(r.code).toBe(0);
    expect(r.files[0]).toContain('_init.sql');
  });
  it('stops loudly when the audit fails', () => {
    const r = run(['--check'], 1, true);
    expect(r.code).toBe(7);
    expect(r.out).toContain('AUDIT FAILED');
    expect(r.out).not.toContain('done. Next');
  });
});
