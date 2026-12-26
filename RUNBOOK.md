# VYBES LYNK - operations runbook

Owner roles: **Backend** (database/Supabase), **DevOps** (hosting, CI), **Moderator lead**, **Product owner**. Fill in names before launch.

## 1. Deploy
1. CI green (`.github/workflows/ci.yml`: lint, types, unit, audit, build + bundle budget, SQL/RLS tests, Playwright).
2. Database changes: apply new files from `supabase/migrations/` in filename order to **staging first**, run the app against staging, then production. Migrations are forward-only; each release that changes the schema ships a manual rollback note (below).
3. Frontend: Vercel deploys from the build output; confirm the response headers (CSP, HSTS) with a header scan after the first deploy.

## 2. Backups and restore (rehearse before launch, then each quarter)
**Targets (owner to confirm):** RPO 24 h with nightly dumps, ~5 min with PITR; RTO 2 h. Retention 30 days, then delete.

**Before a real backup:** `pg_dump` must be the same major version as the database or newer. The hosted database is PostgreSQL 17 and this Mac had only 16, so first run `brew install postgresql@17`; `backup.sh` and `restore-drill.sh` now find a new-enough client themselves, or stop with that command (checked 2026-12-16). A hosted dump has never been restored into a local server: do the first restore into the scratch target named in T-110. `npm run drill:local` rehearses the scripts (passes on macOS, 2026-12-08).

**Backup (scripted).** `SOURCE_DB_URL=<read-only connection string> BACKUP_PASSPHRASE=<from the password manager> scripts/backup/backup.sh backups/`
- `pg_dump -Fc` of the `public`, `private` and `auth` schemas, encrypted with AES-256 (PBKDF2, 600k rounds) as it is written; the plain dump never touches disk; a `.sha256` file is written next to it.
- It contains personal data. It does **not** contain the USN pepper (kept in Vault): store that separately, or hashes will not match after a restore. Store it in a **private** bucket readable by two named people; keep the passphrase somewhere else; delete after 30 days.
- Photos live in Storage, not in the dump: enable bucket versioning or copy the bucket on the same schedule (**not verified on Supabase**).
- Supabase **PITR** (paid plans) is the better primary; use the script as the second, portable copy. **Not verified: enabling PITR and restoring from it needs the real project.**

**Restore drill (scripted).** Create a *scratch* Supabase project (never the live one), then
`TARGET_DB_URL=<scratch> BACKUP_PASSPHRASE=... scripts/backup/restore-drill.sh backups/vl-....dump.enc <SOURCE_DB_URL>`
It verifies the checksum, restores with `--clean --if-exists --exit-on-error`, then compares row counts (profiles, presence, connections, messages, reports, config, auth users), RLS policy count, function count and an md5 of all profile ids with the source, and prints `MATCH`. A wrong passphrase must fail.
`npm run drill:local` rehearses the same scripts against a throw-away local PostgreSQL 16 (3,000 students, 20,000 messages): last result in `docs/audit-evidence/restore-drill.txt` (restore 0 s of 1.3 MB; identical counts and checksum; no readable names in the encrypted file).

**After a real restore**
1. Point the app at the restored project only after the checks print `MATCH`; re-apply `supabase/migrations/` newer than the backup (they are idempotent).
2. Restoring resurrects accounts deleted since the backup. Re-run those deletions from the list of deletion requests (date + account id); keep that list outside the database.
3. Re-run `select private.clear_stale_presence();` and check `select count(*) from private.storage_purge where processed_at is null;`.
4. Tell users if data was lost (Incidents, section 4).
5. Add a row to the log in section 6.

## 3. Rollback
- Frontend: redeploy the previous Vercel build (instant).
- Database: each migration after the init has an undo script in `supabase/rollbacks/` (run in reverse order). `supabase/tests/run.sh` proves "apply twice, then undo" restores the init schema. **Undo of `20261111000000` drops `private.banned_usn`, `report_evidence` and `usn_roster`** (ban fingerprints and the student list are lost) - take a backup first and get the product owner's approval.
- Anything else: restore from backup into a scratch project and copy the affected rows.

## 3a. Data-retention jobs (pg_cron)
Switch `pg_cron` on **before** applying migrations. If it was switched on later, run `supabase/verify/schedule_jobs.sql`; the live audit fails and names any missing job.

`vl-stale-presence` (every 2 minutes) nulls coordinates of people whose heartbeat stopped; `vl-prune-expired` (daily 03:17) removes expired report evidence, expired suspension fingerprints and processed purge-queue rows. Check `select jobname, schedule, active from cron.job;`. If a job is missing, stale coordinates remain stored (reads still hide them): treat as an incident (see 4).
Photos: the Edge Function `purge-storage` is deployed and runs every 10 minutes via pg_cron job `vl-purge-storage` (secret in Vault `vl_purge_secret`, must equal the function's `PURGE_SECRET`; check `net._http_response` for HTTP 200); check `select count(*) from private.storage_purge where processed_at is null;` stays near zero.
`prune_expired()` (daily) also deletes chat messages older than `chat_retention_days` (365 is a **proposal**; `private.config` key, set to `null` to keep until account deletion). Decide the period with counsel before launch. Check: `select max(now()-created_at) from public.messages;`.

## 3b. Student roster
`usn_verification = 'roster'`: import with `npm run roster:sql -- students.csv > roster.sql` (SQL editor). Re-import replaces rows by USN. After running, read the result: `imported` must equal the number of students and `skipped` should be 0; any skipped row cannot sign up. Never keep the CSV in the repository.

## 4. Incidents
| Situation | First 30 minutes | Owner |
|---|---|---|
| Stalking / safety report | Moderator lead reads it, suspends or bans (Profile -> Moderation), contacts the college safety contact; keep the report text | Moderator lead |
| Suspected data exposure | Rotate the anon key if abused, disable signups (Auth settings), snapshot logs, tell the Product owner; notify users and the Data Protection Board as counsel advises | Backend, Product owner |
| Map tiles blocked / slow | Switch `VITE_TILE_URL` to the fallback provider and redeploy | DevOps |
| Database overloaded (map slow) | Check Supabase CPU; raise compute; the map polls every 20 s only while the tab is visible | Backend |
| Wrong ban | Moderation -> Restore; if the USN was tombstoned after deletion: `delete from private.banned_usn where usn_hash = private.usn_hash('<USN>');` | Moderator lead + Backend |

Moderation target: first response to a safety report within **2 hours** during campus hours (adjust and name the on-call moderators). Details: `docs/ops/MODERATION.md`, `ONCALL.md`, `INCIDENT_RESPONSE.md`; deploy flow `docs/ops/DEPLOY.md`.

## 5. Monitoring
In the repo: `scripts/ops/healthcheck.mjs` + `.github/workflows/healthcheck.yml` (every 15 min; setup and alert routing in `docs/ops/UPTIME_ALERTS.md`; NOT VERIFIED until run on a real deployment). Still to set up by the owner: phone-reaching alert routing, Supabase alerts (CPU, connections, disk), client error reporting (`VITE_ERROR_REPORT_URL`, scrubbed by `src/lib/errorReport.ts`), and a weekly look at the `reports` queue age.

## 6. Restore drill log
| Date | Who | Source | Result |
|---|---|---|---|
| 2026-11-10 | audit harness | local pg_dump/pg_restore, 30,000 profiles | identical counts and checksum |
| 2026-11-10 | remediation | `npm run drill:local` (scripts, encrypted, wrong-passphrase refused), 3,000 students + 20,000 messages | MATCH (counts, policies, functions, id checksum) |
| _pending_ | _owner_ | **hosted: scratch Supabase project restored from a real backup / PITR** | **NOT DONE** |

## 7. Hosted-project checks (2026-11-11)
Run `supabase/verify/remote_smoke.sql` in the SQL editor after any migration: it exercises the main RPCs in a transaction that always rolls back. Expected result is an error starting `SMOKE_RESULT at a:block: SMOKE_OK`. Full launch steps: `docs/ops/CAMPUS_LAUNCH.md`.

## 8. Applying pending migrations (owner says "apply it" first)
Back up, apply in the order listed in `docs/RELEASE_CHECKLIST.md`, run `supabase/verify/remote_audit.sql` and `remote_smoke.sql`, then deploy the app.

### Apply sheet (rehearsed locally by `npm run test:sql`; not yet on live)
1. Rotate the DB password; take a dump and prove it restores (section 2).
Success of `remote_smoke.sql` looks like an error message containing `SMOKE_OK`; any other text names the failing step. It rolls everything back.
2. Apply in this order, one at a time; stop at the first error. `bash scripts/ops/connect.sh --from=20261124000000` does this (without `--from` it refuses on a database that already has the app; if it stops part way, use the `--from` it prints) (each file in one transaction; rehearsed on a copy shaped like today's live database, 2026-12-08). If it stops, fix the cause and continue with the `--from=` it prints; do not rerun the whole list on a database that already has the new files:

Rehearse first, on your laptop, with no connection to live: `PGBIN=/opt/homebrew/opt/postgresql@16/bin npm run test:rehearse` must end with `REHEARSAL PASSED`.

| # | File in `supabase/migrations/` |
|---|---|
| 1 | `20261124000000_board_kinds` |
| 2 | `20261125000000_group_chat_safety` |
| 3 | `20261126000000_group_chat_depth` |
| 4 | `20261127000000_photo_messages` |
| 5 | `20261128000000_saved_searches` |
| 6 | `20261129000000_vibe_results` |
| 7 | `20261130000000_live_timer` |
| 8 | `20261201000000_event_depth` |
| 9 | `20261202000000_board_depth` |
| 10 | `20261203000000_verification_id_photo` |
| 11 | `20261204000000_milestones` |
| 12 | `20261205000000_campus_feed` |
| 13 | `20261206000000_study_timetable_mentor` |
| 14 | `20261207000000_career_boards` |
| 15 | `20261208000000_multi_campus` |
| 16 | `20261209000000_monitoring` |
| 17 | `20261210000000_club_announcements` |
| 18 | `20261211000000_report_message` |
| 19 | `20261212000000_announce_feed` |
| 20 | `20261213000000_fk_indexes` |
| 21 | `20261214000000_feedback` |
| 22 | `20261215000000_admin_scope` |
| 23 | `20261216000000_admin_scope_people` |
| 24 | `20261217000000_admin_scope_content` |
| 25 | `20261218000000_admin_scope_overrides` |
| 26 | `20261219000000_restricted_guards` |
| 27 | `20261220000000_feed_switch` |
| 28 | `20261221000000_report_alert` |
| 29 | `20261222000000_year_limit` |
| 30 | `20261223000000_photo_report_only` |
| 31 | `20261224000000_export_complete` |
| 32 | `20261225000000_review_fixes` |

The anonymous feed stays off after 27. To open it later: `update private.config set value = 'true'::jsonb where key = 'feed_enabled';` (set `'false'` to close it).

3. Check: `supabase/verify/remote_audit.sql` passes; `remote_smoke.sql` ends with the error `SMOKE_OK` (it rolls itself back).
4. Deploy the app, then `npm run verify:headers` and the health check.

**Rollback:** redeploy the previous client first, then run `supabase/rollbacks/<name>.down.sql` in reverse order. Many rollbacks drop tables or columns: once students have used a feature, its data is lost, so dump again first or fix forward.
