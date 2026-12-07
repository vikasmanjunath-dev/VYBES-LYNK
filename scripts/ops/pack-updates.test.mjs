import { describe, expect, it } from 'vitest';
import { FORBIDDEN, readLedger } from './pack-updates.mjs';

describe('pack-updates', () => {
  it('reads paths once and the update range', () => {
    const r = readLedger('# ledger\n## Update 19 (x)\nsrc/a.ts\ndocs/ (index)\nsrc/a.ts\n## Update 22-25 (y)\nplan.md\n');
    expect(r).toEqual({ paths: ['docs/', 'plan.md', 'src/a.ts'], from: 19, to: 25 });
  });
  it('never packs secrets', () => {
    for (const f of ['deploy.env', '.env', '.env.local', 'android/app/google-services.json', 'x/release.keystore', 'backups/vl-1.dump.enc', 'backups/vl-1.dump.enc.sha256']) expect(FORBIDDEN.test(f)).toBe(true);
    for (const f of ['.env.example', 'src/lib/env.ts', 'scripts/ops/deploy.sh']) expect(FORBIDDEN.test(f)).toBe(false);
  });
});
