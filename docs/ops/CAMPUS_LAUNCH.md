# Campus launch guide (DSATM): from today's state to a live pilot

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How is the campus launch run?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Written 2026-11-11. Facts marked **[verified]** were checked against your hosted Supabase project; everything else is a step for you.
No git or GitHub action is part of this guide. Companion docs: `OWNER_ACTIONS.md` (decisions only you can make), `RUNBOOK.md` (operations),
`docs/ops/DEPLOY.md` (release steps), `docs/RELEASE_CHECKLIST.md` (gate list).

## 0. Where things stand

| Area | State |
|---|---|
| Hosted project `xqsuwixrvujqpkrmuofq` (Postgres 17.11) | **[verified]** 14 migrations applied and registered, 0 users, 0 demo rows |
| Security audit (`supabase/verify/remote_audit.sql` logic) | **[verified]** RLS on every table, anon can run only `health()`, no unpinned SECURITY DEFINER function, authenticated has no private-schema access |
| End-to-end smoke (`supabase/verify/remote_smoke.sql`) | **[verified]** sign-up, consent, presence, connect, chat, reactions, search, boards, circles, events, team-ups, export, block; rolled back, nothing kept |
| USN pepper | **[verified]** in Vault; hashing works (a bug in the old Vault helper was fixed by migration `20261120000000`) |
| Cron | **[verified]** `vl-stale-presence` (every 2 min), `vl-prune-expired` (03:17 UTC daily) and `vl-purge-storage` (every 10 min) exist |
| Avatar cleanup | **[verified]** Edge Function `purge-storage` deployed; a manual call returned 200 `{"claimed":0,"removed":0,"failed":0}` |
| Auth | **[verified]** email sign-up on, email confirmation required, anonymous sign-ins off, phone off |
| API from outside | **[verified]** `health()` answers 200 with the publishable key; anon cannot read `profiles` or call `search_people` / `usn_available` |
| Plan facts | **[verified]** Free plan: no backups, built-in email 2 per hour, 30 sign-ins per 5 min per IP; `purge-storage` rejects a wrong secret with 403 |
| Vercel | **[verified 2026-11-12]** production deployed at https://vybes-lynk.vercel.app (real mode, login page loads, CSP/HSTS/nosniff/referrer/permissions headers present); Auth Site URL and redirect `https://vybes-lynk.vercel.app/reset-password` set. `VITE_CAMPUS_VERIFIED=true` is desk-verified only: walk the boundary in stage A |
| Email domain | **[verified 2026-11-12]** server `allowed_email_domains` = `["dsatm.edu.in"]` and Vercel `VITE_ALLOWED_EMAIL_DOMAINS=dsatm.edu.in`; roster holds one row (the owner's USN, bound to the owner's mailbox) so only that person can sign up yet |
| Campus box | **[verified 2026-11-12]** server `campus_bounds` = S 12.82436, W 77.51361, N 12.82584, E 77.51643 (owner's four Google Maps corners: about 125 m x 267 m, plus 20 m margin); client uses the same via `VITE_CAMPUS_BOUNDS`. Desk-verified only: do the on-site walk during stage A |
| Not done | rest of the roster, Auth Site URL, SMTP, remaining Vercel vars (domain, tiles, legal identity, campus verified) and first deploy, live two-phone test, counsel review |

Until the email domain and roster are set, **nobody can sign up** (fail-closed by design). That is the safe state to leave it in.

## 1. One-time hygiene (do first)

1. **Rotate the database password** (Dashboard > Project Settings > Database > Reset password). It was pasted into a chat; treat it as exposed. The app never uses it; only operators do.
2. **Decision (2026-11-11): this is the only Supabase project and it is used for everything**, rehearsals and launch alike. Consequences you accept: test rows share the database with real data (delete them after each rehearsal, see section 5), a bad migration affects live users, and **the Free plan has no backups at all [verified in the dashboard 2026-11-11]**. Until you upgrade, take a manual dump before every migration and weekly (`supabase db dump -f backup.sql` or `pg_dump` from your computer; the hosted DB host is IPv6-only, so use the Supabase CLI or the pooler string).
3. Keys: the browser gets only the publishable key (`sb_publishable_...`). Never put the service-role / secret key in Vercel's `VITE_*` variables.

## 2. Configure the server (Dashboard > SQL editor)

Generate the SQL from your real values, review it, run it once:

```
VITE_SUPABASE_URL=https://xqsuwixrvujqpkrmuofq.supabase.co
VITE_CAMPUS_LAT=12.825089   VITE_CAMPUS_LNG=77.515091   VITE_CAMPUS_RADIUS_M=300   # confirm on site first (owner item 4)
VITE_ALLOWED_EMAIL_DOMAINS=<the real student email domain(s), comma-separated>      # owner item 3
# USN format check on the server (verified): ^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$ accepts 1DT24CS001; the roster import upper-cases USNs
npm run config:sql     # email domains, campus box, avatar URL prefix
npm run campus:sql     # campus bounds only, if you change them later
node scripts/roster-sql.mjs students.csv > roster.sql   # student roster (USN, optional email); only hashes are stored; format: docs/ops/students.sample.csv
```

Notes: `avatar_url_prefix` is already set on the hosted project. `usn_verification` is `roster` (shipped default); keep it. The roster import is capped at 5,000 rows per call.
Make the first moderator: sign up as yourself, then in the SQL editor run `insert into private.admins (user_id) select id from auth.users where email = '<your email>';` and add moderators the same way (`docs/ops/MODERATION.md`).

## 3. Dashboard settings the SQL cannot do

1. **Authentication > URL Configuration**: Redirect URL `http://localhost:5173/reset-password` is already added (2026-11-11). Still to do after the Vercel deploy: Site URL (currently the default `http://localhost:3000`) = your Vercel URL, and add Redirect URL `https://YOUR-URL/reset-password`.
1a. **Google sign-in** (migration `20261122000000_google_signin.sql`, applied 2026-11-12; sign-up is open: any Google account may join, no roster, no college-email check). Owner steps: Google Cloud Console > OAuth consent screen (External, app name, support email, publish to **Production** or only 100 test users can sign in) > Credentials > OAuth client ID (Web): authorized origin `https://vybes-lynk.vercel.app`, redirect URI `https://xqsuwixrvujqpkrmuofq.supabase.co/auth/v1/callback`; then Supabase > Authentication > Sign In / Providers > Google: enable, paste Client ID and secret. A Google account lands on `/onboarding` (name, USN, branch, course, year, age 18+, terms); until it finishes it is invisible to others and blocked from guarded RPCs. `usn_verification` is `self_declared` and `allowed_emails` holds `allowed.user@example.com` for the e-mail form.
2. **Authentication > SMTP**: configure a custom SMTP sender before any real sign-up. **[verified 2026-11-11]** the built-in sender is capped at **2 emails per hour** for the whole project (Auth > Rate Limits), so even a 50-student pilot cannot confirm accounts without custom SMTP. After SMTP is on, raise that limit to match your provider. Also note the sign-up/sign-in limit is **30 requests per 5 minutes per IP**; students on campus Wi-Fi may share one public IP, so raise it (to about 300) before a class signs up together.
3. **Authentication > Providers > Email**: keep "Confirm email" on; set a minimum password length you are happy with.
4. **Edge Function `purge-storage`** (deletes old avatar files): DONE on the hosted project (2026-11-11). Deployed via the dashboard editor (`core.ts` inlined into one file), JWT verification off (the function checks the `x-purge-secret` header itself), secret `PURGE_SECRET` set under Edge Functions > Secrets, same value in Vault as `vl_purge_secret`, pg_net enabled, pg_cron job `vl-purge-storage` every 10 minutes. A test call returned HTTP 200 `{"claimed":0,"removed":0,"failed":0}`. If you ever rotate the secret, change it in BOTH places (the Edge Function secret and `vault.update_secret` for `vl_purge_secret`). Check runs with `select status_code, left(content,120) from net._http_response order by id desc limit 5;`.
5. **Database > Backups**: **[verified 2026-11-11]** the Free plan includes no backups and no PITR (Pro adds 7 days of daily backups). Decide: upgrade before the closed pilot, or accept manual dumps (see section 1). Run one restore drill into a scratch database before whole-campus launch (`RUNBOOK.md` 2).
6. **Plan limits**: a free project can pause after a period of inactivity and has database, storage and bandwidth caps. Read the current numbers on your plan page, put them in `docs/ops/COST_MODEL.md`, and set a spend or usage alert. Do not run a campus launch on a project that can pause.

## 4. Deploy the app (Vercel)

Project settings > Environment Variables (Production):

```
VITE_SUPABASE_URL=https://xqsuwixrvujqpkrmuofq.supabase.co
VITE_SUPABASE_ANON_KEY=<the publishable key>      # the variable name is historical; it accepts the new key format
VITE_DEMO_MODE=false
VITE_ALLOWED_EMAIL_DOMAINS=<same as the server>
VITE_CAMPUS_NAME=DSATM  VITE_CAMPUS_LAT / LNG / RADIUS_M  (same as the server)
VITE_OPERATOR_NAME, VITE_CONTACT_EMAIL, VITE_GRIEVANCE_OFFICER_NAME, VITE_GRIEVANCE_OFFICER_EMAIL, VITE_DATA_REGION
VITE_TILE_URL=<licensed tile URL with {z}/{x}/{y}>   # the public OpenStreetMap server fails the build (owner item 5)
VITE_TILE_ATTRIBUTION=<provider's required credit text>
VITE_CAMPUS_VERIFIED=true      # only after walking the boundary (docs/ONSITE_BOUNDARY_TEST.md)
VITE_LEGAL_REVIEWED=true       # only after counsel signs off; leave unset for a closed pilot (the banner stays)
```

Then run `npm run csp:apply` (adds the tile host and Supabase URL to the CSP in `vercel.json`), build (`npm run build`), deploy (`npx vercel --prod` after `npx vercel login`; no git needed), and check:

```
SITE_URL=https://YOUR-URL SUPABASE_URL=https://xqsuwixrvujqpkrmuofq.supabase.co SUPABASE_ANON_KEY=<publishable key> node scripts/ops/healthcheck.mjs
npm run verify:headers                # against the live URL
```

A real (non-demo) production build fails, and the app shows a configuration screen, while placeholders remain (`src/config/releaseCheck.ts`: placeholder email domain, missing legal identity, campus not verified); that is intentional.

## 5. Verify on the live deployment

1. Re-run the audit and smoke from the SQL editor (paste `supabase/verify/remote_smoke.sql`; expected result is an error that starts `SMOKE_RESULT at a:block: SMOKE_OK`). With `psql` available: `bash scripts/ops/connect.sh --check`.
2. Two real phones, two real student accounts: sign up with the college email, confirm the email, accept the location prompt, connect, chat, react, block, delete the account. Use `docs/testing/ANDROID_MIDRANGE.md`.
3. Walk the campus boundary with a phone and confirm pins appear inside and not outside (`docs/ONSITE_BOUNDARY_TEST.md`).
4. Moderator drill: file a test report, action it in Admin, confirm the reporter sees the outcome.
5. Real-backend browser flow on this project (no second project, no service key): after the Vercel deploy, run `supabase/verify/e2e_seed.sql` in the SQL editor (creates `e2e.a@` and `e2e.b@` on the first allowed domain, confirmed, with a random shared password shown in the result; tested 2026-11-11: GoTrue password login returned a token), log in as each on the live URL (two profiles or a private window), connect, accept, chat, go live, then run `supabase/verify/e2e_cleanup.sql` (expect all four counts 0). Do this before the first real student signs up.

## 6. Pilot plan

| Stage | Who | Entry gate | Exit gate |
|---|---|---|---|
| A. Internal | you + 2 to 4 trusted students, 2 to 3 days | sections 1 to 5 done | no failed step in 5; no unexplained errors in the logs |
| B. Closed pilot | 30 to 50 students from different branches (roster-limited), 1 to 2 weeks | owner items 1 (counsel review for the pilot scope), 11, 12 | reports handled within your stated time, no safety incident, health check green every day |
| C. Branch-by-branch | open the roster to one branch or year at a time | pilot retro done | same signals, plus database size and email volume inside plan limits |
| D. Whole campus | all rostered students | owner items 1 to 13 closed or consciously accepted | n/a |

Go / no-go for each stage: `docs/RELEASE_CHECKLIST.md`. The standing verdict is **no-go for the whole campus** until counsel review (L-01) and a staging run (T-01) are done; a closed pilot is a conditional go.

## 7. Day-one and week-one routine

- Daily (5 minutes): health check green; Admin > open reports of all kinds (people, circles, team-ups, events, boards); Auth logs for repeated failures; storage and database size.
- Weekly: review cron history (`select * from cron.job_run_details order by start_time desc limit 20;`); confirm `purge-storage` ran; check email bounce rate.
- Roster changes: re-run `roster:sql` for new batches; a student not on the roster cannot sign up.
- Message templates (fill the brackets, have counsel or the college approve before sending): invite ("VYBES LYNK is a campus app for students 18 and over. Sign up with your college email: [URL]. Questions or safety concerns: [contact]"), report outcome (in-app), incident notice (`docs/ops/INCIDENT_RESPONSE.md`).

## 8. Roll back

- App: redeploy the previous Vercel build.
- Database: run the matching `supabase/rollbacks/*.down.sql` in reverse order after reading what each one deletes (`RUNBOOK.md` 3). The latest is `20261120000000_vault_pepper_fix.down.sql`, which is harmless.
- Emergency stop for sign-ups: set `allowed_email_domains` to an empty list (`update private.config set value = '[]'::jsonb where key = 'allowed_email_domains';`); the sign-up trigger then refuses everyone while existing users keep working.
- Data damage: restore from backup (`RUNBOOK.md` 2).

## 9. Migrations and the Supabase CLI

The 14 migrations were applied through the dashboard SQL editor and registered by hand in `supabase_migrations.schema_migrations` using the versions in the file names (`20260101000000` to `20261120000000`), so `supabase db push` sees them as applied. If `supabase migration list` disagrees, fix it with `supabase migration repair --status applied <version>` rather than re-running a file. Future migrations: add a timestamped file plus a down script, run the SQL tests (`npm run test:sql`), then `supabase db push`.

## Verification and safety settings (deploy.env)
```
VITE_MODERATION_SLA_HOURS=24
VITE_MODERATOR_NAMES=Name One,Name Two
VITE_SAFETY_CONTACT_NAME=
VITE_SAFETY_CONTACT_PHONE=
VITE_SAFETY_CONTACT_EMAIL=
VITE_ALLOWED_EXTRA_EMAILS=allowed.user@example.com
```
Supabase > Authentication > Providers > Email: turn **Secure email change** OFF so one link to the college address verifies a Gmail/Google account.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
