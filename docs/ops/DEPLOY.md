# Deploy: staging -> production (D-03)

All steps are written down; **the Supabase CLI path and `deploy.yml` have not been run against real projects (NOT VERIFIED)**. T-01 (the live staging rehearsal, `docs/STAGING.md`) stays open until the owner supplies a staging project.

## One-time
1. Two Supabase projects: `vybes-staging`, `vybes-prod`, same region (`docs/legal/DATA_REGION.md`). Two Vercel environments with their own `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; never share keys between them.
2. Install the Supabase CLI locally. `supabase link --project-ref <staging ref>` (asks for the database password; do not commit it).
3. Set config: `npm run config:sql`, `npm run campus:sql`, `npm run roster:sql` -> run the generated SQL in each project's SQL editor. **Do not apply `supabase/seed.sql` to production** (it refuses unless `vl.allow_seed='yes'`).
4. Secrets: USN pepper into Vault (never the repo), Edge Function `purge-storage` deployed and scheduled every 10 minutes, `pg_cron` jobs present (`RUNBOOK` 3a).

## Every release
1. CI green on the commit (lint, tsc, tests + coverage, SQL tests incl. round-trip, build + 250 KB budget, `npm audit --omit=dev`, `licenses:check`, Playwright).
2. **Staging database**: `supabase link` to staging, `supabase db push --dry-run` (shows pending files), then `supabase db push`. Migrations are timestamp-ordered and idempotent; the init migration is never edited.
3. **Staging app**: deploy the build to the staging Vercel environment; run `npm run staging` (real-backend smoke, `docs/STAGING.md`) and `node scripts/ops/healthcheck.mjs` against it. Run `npm run verify:headers` on the staging URL.
4. Wait at least one polling cycle (60 s), do a manual two-account check (request, accept, chat, map visibility, block).
5. **Production database**: take a backup / note the PITR time first; `supabase link` to production; `supabase db push --dry-run`; `supabase db push`.
6. **Production app**: promote the same build; run health check and header check on the live URL; watch for 15 minutes.
7. Add a line to the log below.

## Roll back
- App: redeploy the previous Vercel build.
- Database: run the matching `supabase/rollbacks/<timestamp>_*.down.sql` for each migration in **reverse** order (`RUNBOOK` 3 lists what data an undo destroys). Prove it first on staging. If data is damaged, restore (`RUNBOOK` 2).

## Optional workflow
A manual, environment-protected `deploy.yml` was **not** added: it would need the database password and access token as secrets and a reviewer in GitHub Environments, and it must not be created before the owner has set those up (and git use is currently on hold by the owner). Add it when staging exists.

## Release log
| Date | Commit / version | Migrations applied | Staging check | Prod check | By |
|---|---|---|---|---|---|
