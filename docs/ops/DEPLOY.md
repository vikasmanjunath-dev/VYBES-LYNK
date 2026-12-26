# Deploy to production (D-03)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How is the app deployed?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

One Supabase project is used for everything (owner decision 2026-11-11), so there is no staging database: a migration is proved
locally (`npm run test:sql`, which includes the down scripts) before it touches live. No git is involved.

## One-time
1. `deploy.env` (local only, never shared) holds the `VITE_*` values; `npx vercel login`, then `npx vercel link`.
2. Server config: `npm run config:sql`, `npm run campus:sql`, `npm run roster:sql`, run the generated SQL in the SQL editor. **Never apply `supabase/seed.sql` to the live project.**
3. USN pepper in Vault, `purge-storage` deployed and scheduled, `pg_cron` jobs present (`RUNBOOK` 3a).

## Every release
1. Locally: `npm run verify`, `npm run test:sql` (if any SQL changed), `npm run size`, Playwright.
2. Database, only if migrations are pending: take a dump first, then follow `RUNBOOK` 8 (owner says "apply it").
3. App: `bash scripts/ops/deploy.sh`.
4. `node scripts/ops/healthcheck.mjs` and `npm run verify:headers` against the live URL.
5. Two accounts in a real browser: request, accept, chat, map visibility, block (`docs/testing/REAL_BACKEND_T01.md`). Watch for 15 minutes.
6. Add a line to the release log below.

## Roll back
- App: redeploy the previous Vercel build.
- Database: run the matching `supabase/rollbacks/<timestamp>_*.down.sql` for each migration in **reverse** order (`RUNBOOK` 3 lists what data an undo destroys). Prove it first locally (`npm run test:sql`). If data is damaged, restore (`RUNBOOK` 2).

## Optional workflow
A manual, environment-protected `deploy.yml` was **not** added: it would need the database password and access token as secrets and a reviewer in GitHub Environments, and it must not be created before the owner has set those up (and git use is currently on hold by the owner). Add it when staging exists.

## Release log
| Date | Commit / version | Migrations applied | Local checks | Live check | By |
|---|---|---|---|---|---|

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
