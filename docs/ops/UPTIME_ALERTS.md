# Uptime and alerting (D-02)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How do we learn the app is down?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## What exists in the repo
- `public.health()` (migration `20261113000100_g3_health`): returns `{ok, time}` to anyone; reveals nothing else.
- `scripts/ops/healthcheck.mjs`: checks the app shell, security headers, service worker, `health()`, GoTrue and that anonymous callers still cannot read profiles; prints `ok / SLOW / FAIL` per check; exit 1 on failure. 5 unit tests.
- `.github/workflows/healthcheck.yml`: runs it every 15 minutes (GitHub may delay scheduled runs; treat 15 min as best-effort). **NOT VERIFIED until it has run once against a real deployment.**

## Set up (owner, once)
1. Repository secrets: `SITE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` (the anon key is public by design; it is a secret here only to keep the workflow generic).
   Until all three are set, scheduled runs pass with a "skipped" notice and probe nothing.
2. Run the workflow manually (`workflow_dispatch`) and confirm green. Break one secret to confirm a red run notifies you, then restore it.
3. Route failures to a phone. GitHub e-mails only the people watching the repository, which is not enough for SEV1. Options, pick one: a free uptime monitor that calls a phone / chat on failure, pointed at `<SITE_URL>/` and at the `health` RPC URL; or a workflow step that posts to a chat webhook (store the URL as a secret; **not added** because the destination is your choice).
4. In the Supabase dashboard enable e-mail alerts for project health / resource usage if the plan offers it (**NOT VERIFIED**: check what the plan includes).
5. Spend alerts: see `COST_MODEL.md`.

## What the checks cannot see
Wrong data, slow queries below 3 s, the `pg_cron` jobs not running (check `cron.job` and `cron.job_run_details` weekly), chat or map staleness. Add a weekly manual look (`RUNBOOK.md` 3a).

## Alert -> action
| Failing check | First move |
|---|---|
| site / and sw.js | Vercel dashboard: last deployment, roll back to the previous one |
| security headers | a deploy changed `vercel.json`; roll back, then `npm run verify:headers` against the URL |
| `health()` or auth | Supabase status page and dashboard; if the project is paused or over quota, fix that first |
| anon can read profiles | **SEV1**: treat as a data exposure, follow `INCIDENT_RESPONSE.md`; do not just re-run |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
