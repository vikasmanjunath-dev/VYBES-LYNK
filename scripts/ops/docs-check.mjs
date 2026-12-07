// Fails when the hand-written docs fall behind the code. Run: npm run docs:check
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Returns one message per stale doc. Pure, so it is unit tested. */
export function docProblems({ migrations, tests, checklist, runner }) {
  const pending = migrations.filter((m) => m >= '20261124').sort();
  const out = pending.filter((m) => !checklist.includes(m)).map((m) => `docs/RELEASE_CHECKLIST.md does not list ${m}`);
  out.push(...tests.filter((t) => /^p\d+\.sql$/.test(t) && !runner.includes(`< ${t}`)).map((t) => `supabase/tests/run.sh does not run ${t}`));
  return out;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const read = (f) => readFileSync(f, 'utf8');
  const problems = docProblems({ migrations: readdirSync('supabase/migrations'), tests: readdirSync('supabase/tests'),
    checklist: read('docs/RELEASE_CHECKLIST.md'), runner: read('supabase/tests/run.sh') });
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('docs check ok');
}
