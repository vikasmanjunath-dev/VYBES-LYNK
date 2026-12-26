// A build that talks to a real backend must not carry the demo backend, its seeded students or its password.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';

const out = mkdtempSync(join(tmpdir(), 'vl-real-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));

it('a real build ships no demo code or data', { timeout: 120_000 }, () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITE') && k !== 'NODE_ENV' && k !== 'TEST'));
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', out, '--emptyOutDir'], {
    env: { ...env, VITE_SUPABASE_URL: 'https://fakeref.supabase.co', VITE_SUPABASE_ANON_KEY: 'fake', VITE_DEMO_MODE: 'false', VITE_RELEASE_CHECK: 'skip' },
    stdio: 'pipe',
  });
  const assets = readdirSync(join(out, 'assets'));
  expect(assets.filter((f) => f.startsWith('demo-'))).toEqual([]);
  const js = assets.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(out, 'assets', f), 'utf8')).join('\n');
  for (const mark of ['Vybes@123', 'vl-demo-db', 'aarav.joshi1@', 'vl-e2e']) expect(js.includes(mark), mark).toBe(false);
});
