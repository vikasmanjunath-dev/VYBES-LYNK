// deploy.sh with stand-in npm/npx, so nothing is built or sent anywhere.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const dirs = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function deploy(envText) {
  const dir = mkdtempSync(join(tmpdir(), 'vl-deploy-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'scripts/ops'), { recursive: true });
  copyFileSync('scripts/ops/deploy.sh', join(dir, 'scripts/ops/deploy.sh'));
  writeFileSync(join(dir, 'deploy.env'), envText);
  for (const [n, body] of [['npm', 'true'], ['npx', 'printf "%s\\n" "$@" > "$OUT"']]) { writeFileSync(join(dir, n), `#!/bin/sh\n${body}\n`); chmodSync(join(dir, n), 0o755); }
  const out = join(dir, 'args');
  execFileSync('/bin/bash', [join(dir, 'scripts/ops/deploy.sh')], { env: { PATH: `${dir}:/usr/bin:/bin`, OUT: out }, stdio: 'pipe' });
  return readFileSync(out, 'utf8').split('\n');
}

describe('deploy.sh', () => {
  it('passes values without their quotes or Windows line endings', () => {
    const args = deploy('# c\r\nVITE_A="Campus One"\r\nVITE_B=\'two\'\r\nVITE_C= plain \r\n');
    expect(args).toEqual(expect.arrayContaining(['VITE_A=Campus One', 'VITE_B=two', 'VITE_C=plain']));
  });
  it('survives a deploy.env with no values on the old macOS bash', () => expect(deploy('# nothing\n')).toContain('--prod'));
});
