# Troubleshooting

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Symptom to fix table\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

| Symptom | Likely cause | Fix |
|---|---|---|
| `Cannot find module '@capacitor/push-notifications'` during deploy | Dependencies not installed after unzipping an update | `npm install` (or `npm ci`), rerun deploy; keep your own `deploy.env` |
| Sign-up fails with a generic message | Domain not allowed, USN not on roster, banned USN, or terms unchecked | Check `private.config`, roster import, `allowed_email_domains` |
| Production build refuses to start | Release guard sees placeholders | Fill operator, region, contact, grievance officer, campus verified, tile URL (`releaseCheck.ts`) |
| Map is blank grey | Tile key missing/restricted or CSP blocks tiles | Set `VITE_TILE_URL`, regenerate CSP (`npm run csp:apply`) |
| "Outside campus" when going live | Box not matching real campus | `npm run campus:sql` and run output |
| People missing on map | Visibility connections-only, ghost mode, or stale heartbeat | Explain defaults; check live window (3 min) |
| Push never arrives | Firebase not configured, token not registered, group muted | `docs/ops/PUSH.md`; check `device_tokens` and Edge Function logs |
| Photos not removed after delete | `purge-storage` not scheduled | Deploy function and schedule (header of `index.ts`) |
| `permission denied for function` | New function missing `grant execute ... to authenticated` | Add grant in migration |
| `Could not find the function` | Migration not applied or argument names mismatch | Apply migration; check `RPC_REFERENCE.md` |
| Cron jobs not running | `pg_cron` extension not enabled | Enable in Database -> Extensions, rerun the `do $$` block |
| SQL tests silently skip a file | Missing `\echo pNN OK` or not in `run.sh` | Add both |
| e2e flake only in full run | Load or menu closing on layout shift | Re-run alone; use `toPass` retries |
| Axe contrast fails on a button | Caught mid-loading with inline opacity | Settle first; Button uses explicit opacity animation |
| Demo state weird | Stale localStorage from older build | Clear site data / `resetDemoData()` |
| Google sign-in returns to login on Android | Redirect URL missing | Add `com.vybeslynk.app://auth-callback` in Supabase Auth URL config |
| Confirmation e-mail slow or missing | Built-in sender rate limited | Configure custom SMTP |
| Insights empty | No client errors reported or admin RPC failing | Check `report_client_error` throttle and admin rights |
| Chat history missing | Retention pruned, unconnected, or blocked | Check `chat_retention_days` and relationship |

## Diagnostic commands
```
npm run verify
npm run test:sql
node scripts/ops/healthcheck.mjs
npm run verify:headers -- https://vybes-lynk.vercel.app
npm run csp:check
```
Remote grants audit: run `supabase/verify/remote_audit.sql` in the SQL editor.

## Local test problems
| Symptom | Fix |
|---|---|
| `postmaster became multithreaded` | set `LC_ALL=en_US.UTF-8` |
| `initdb: No such file` | set `PGBIN` to your PostgreSQL 16 `bin` |
| Port 4173 already used | set `PW_PORT=4191` |
| Playwright browser missing | set `PW_CHROME_PATH` to installed Chrome |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
