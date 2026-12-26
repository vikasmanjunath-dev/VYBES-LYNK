import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const run = (html) => {
  const dir = mkdtempSync(join(tmpdir(), 'vl-bundle-'));
  writeFileSync(join(dir, 'index.html'), html);
  writeFileSync(join(dir, 'a.js'), 'console.log(1)');
  try { return { code: 0, out: execFileSync('node', ['scripts/check-bundle.mjs', dir], { stdio: 'pipe' }).toString() }; }
  catch (e) { return { code: e.status, out: String(e.stderr) }; }
  finally { rmSync(dir, { recursive: true, force: true }); }
};

describe('check-bundle', () => {
  it('counts the entry script', () => expect(run('<script type="module" src="/a.js"></script>').code).toBe(0));
  it('fails instead of passing when it finds no script at all', () => {
    const r = run('<html></html>');
    expect(r.code).toBe(1);
    expect(r.out).toContain('not checked');
  });
});
