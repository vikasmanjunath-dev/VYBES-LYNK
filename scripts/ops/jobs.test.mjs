import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f) => readFileSync(f, 'utf8');
const jobs = (sql) => new Map([...sql.matchAll(/cron\.schedule\('([\w-]+)',\s*'([^']+)',\s*'([^']+)'\)/g)].map((m) => [m[1], `${m[2]} ${m[3]}`]));

/** A new clean-up job must reach both the schedule script and the live audit, or a retention promise goes unchecked. */
describe('clean-up jobs', () => {
  const inMigrations = jobs(readdirSync('supabase/migrations').sort().map((f) => read(`supabase/migrations/${f}`)).join('\n').replace(/^\s*--.*$/gm, ''));
  it('the schedule script matches the migrations', () => {
    expect(inMigrations.size).toBeGreaterThanOrEqual(9);
    expect(Object.fromEntries(jobs(read('supabase/verify/schedule_jobs.sql')))).toEqual(Object.fromEntries(inMigrations));
  });
  it('the audit asks for every one of them', () => {
    const audit = read('supabase/verify/remote_audit.sql');
    for (const name of inMigrations.keys()) expect(audit).toContain(`'${name}'`);
  });
});
