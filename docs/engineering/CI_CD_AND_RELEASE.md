# CI/CD and release

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Pipelines, deploy, DB releases, rollback\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## 1. Pipelines
| Workflow | Trigger | Does |
|---|---|---|
| `ci.yml` checks | push to main, pull requests | `npm ci`, lint, typecheck, unit tests with coverage floors, SQL tests, build, size budget, licence check, CSP check |
| `ci.yml` mutation | weekly (Monday 03:17 UTC) | Mutation runners for SQL and TS |
| `healthcheck.yml` | every 15 min | `scripts/ops/healthcheck.mjs`: site, database health RPC, auth |
| Dependabot | weekly, grouped | Opens PRs; nothing auto-merges |

There is deliberately no `deploy.yml`: deploys need owner-held secrets and a protected environment.

## 2. Local deploy
```
bash scripts/ops/deploy.sh
```
Steps: (1) install check, (2) typecheck/tests/build, (3) CSP/config checks, (4) upload to Vercel using the owner's own `deploy.env` (never shipped, never in zips).
If step 2 fails with "Cannot find module", run `npm install` (or `npm ci`) after unzipping an update.

## 3. Database releases
1. Read the new migration headers and its rollback.
2. Back up (or ensure PITR) before applying.
3. Apply in order in the SQL editor or `supabase db push` (owner says "apply it").
4. Run `supabase/verify/remote_audit.sql` to confirm grants and the direct-SELECT allow-list.
5. Smoke test: `npm run staging` on staging first.
6. Schedule jobs: the migration `do $$` blocks register crons if `pg_cron` exists.

## 4. Rollback
App: redeploy the previous Vercel build. Database: run the `.down.sql` for the latest migration(s) in reverse order; data created by a rolled-back feature is lost by design.

## 5. Release checklist
CI (`.github/workflows/ci.yml`): the `checks` job runs lint, `lint:sql`, `docs:audit` (links, IDs, cited paths and names, secrets), types, unit + coverage, CSP, audit, licences, build + size, and the SQL suite; the `e2e` job runs the Playwright demo-mode suite in 4 parallel shards (`--shard=n/4`, one retry on CI) so timing-sensitive specs get less load; `mutation` runs weekly.

`docs/RELEASE_CHECKLIST.md` is the owner checklist. Per release: `npm run verify`, `npm run test:sql`, relevant e2e, size check, `docs:gen`, update docs, deploy, health check, watch Insights errors for 24 h.

## 6. Versioning
`package.json` version is the product version; the client error `release` field uses it so Insights can group by release. Migrations are timestamp-named and never edited after they ship (except the initial `init`, which is frozen).

## 7. Mobile releases
`npm run app:sync` then Android Studio; signing keystore and Play listing are owner tasks (`docs/ops/MOBILE_APP.md`).

## 9. Handoff zip
`npm run pack:updates` zips every file in `updates-ledger.txt` and refuses secrets (`deploy.env`, keys).

## 8. Docs freshness
`npm run docs:check` (part of `verify`) fails when a migration is missing from the release checklist, or an SQL test is not listed in `run.sh`.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
