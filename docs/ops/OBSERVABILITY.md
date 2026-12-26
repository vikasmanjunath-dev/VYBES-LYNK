# Observability and service targets
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: operator   Reader: operator   Answers: How will we know it is broken?\
Classification: internal\
Source of truth: `.github/workflows/healthcheck.yml`, `scripts/ops/`\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

## Signals
| Signal | Where | Alerts anyone today |
|---|---|---|
| Health check | `healthcheck.yml`, `scripts/ops/healthcheck.mjs` | only if the workflow runs on GitHub: NOT VERIFIED |
| Client errors (scrubbed) | moderator area, App errors | no |
| Daily counts | moderator area, Insights | no |
| Pilot results | `DATABASE_URL=... bash scripts/ops/kr-snapshot.sh` (needs `psql`), weekly | no |
| Launch safety audit | `supabase/verify/remote_audit.sql` | run by hand |
| Usage and spend | provider dashboards | caps not set |

## Targets
See [NFR](../engineering/NFR.md). No target is measured on the hosted service.

## Daily during the pilot
1. Moderator queue: nothing older than 24 h. 2. App errors: any new kind. 3. Provider dashboards: storage, bandwidth, database size.

## Known limits
No phone alert, no tracing, no dashboard outside the app.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
