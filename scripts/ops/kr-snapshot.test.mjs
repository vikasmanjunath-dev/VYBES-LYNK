import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('kr-snapshot.sh', () => {
  it('keeps one header and appends a dated row per key result, without printing the connection string', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vl-kr-'));
    writeFileSync(join(dir, 'psql'), '#!/usr/bin/env bash\nprintf "KR2.1 verified sign-ups,12\\nKR2.2 activation %%,40.0\\n"\n');
    chmodSync(join(dir, 'psql'), 0o755);
    const out = join(dir, 'kr.csv');
    const go = () => spawnSync('bash', ['scripts/ops/kr-snapshot.sh', out], {
      encoding: 'utf8', env: { PATH: `${dir}:${process.env.PATH}`, DATABASE_URL: 'postgresql://secret-value@none' },
    });
    const first = go();
    expect(go().status).toBe(0);
    expect(first.stdout).not.toContain('secret-value');
    const lines = readFileSync(out, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe('date,kr,value');
    expect(lines[1]).toMatch(/^\d{4}-\d\d-\d\d,KR2\.1 verified sign-ups,12$/);
  });
});
