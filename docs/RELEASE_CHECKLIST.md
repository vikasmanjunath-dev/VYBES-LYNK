# Release configuration checklist (owner)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: What must be true before a release?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

A **real** production build (Supabase keys present, not demo) refuses to build, and the app refuses to start, until all of this is set
(`src/config/releaseCheck.ts`, enforced by the `vl-release-guard` Vite plugin). Demo builds are exempt, but a Vercel *production* deploy without Supabase keys also fails.

| Setting | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Vercel env | project URL (https origin) + anon key |
| `VITE_ALLOWED_EMAIL_DOMAINS` | Vercel env + server | real college domain(s); `college.edu` is rejected |
| `VITE_CAMPUS_LAT/LNG/RADIUS_M`, `VITE_CAMPUS_VERIFIED=true` | Vercel env + server | after `docs/ONSITE_BOUNDARY_TEST.md` |
| `VITE_TILE_URL`, `VITE_TILE_ATTRIBUTION` | Vercel env + `vercel.json` img-src | licensed tile provider; the OSM public server is rejected; its host must be in the CSP |
| `VITE_OPERATOR_NAME`, `VITE_DATA_REGION`, `VITE_CONTACT_EMAIL`, `VITE_GRIEVANCE_OFFICER_NAME/EMAIL` | Vercel env | printed in the Privacy Policy |
| `VITE_ERROR_REPORT_URL` (optional) | Vercel env + CSP | scrubbed client error reports; its host must be in the CSP; unset = off |
| `VITE_RELEASE` (optional) | Vercel env | release id attached to error reports |
| `VITE_E2E_FAULTS` | never set | browser-test failure switch; the build refuses it in real mode, and in any output folder other than `dist-e2e` |
| `VITE_LEGAL_REVIEWED=true` | Vercel env | only after counsel signs off (removes the "pending counsel review" banner; not enforced) |

Server side (Supabase SQL editor), once per project. Hosted project `xqsuwixrvujqpkrmuofq` was migrated, audited (`supabase/verify/remote_audit.sql`) and smoke-tested (`supabase/verify/remote_smoke.sql`) on 2026-11-11; the full walk-through is `docs/ops/CAMPUS_LAUNCH.md`:

1. Apply `supabase/migrations/*.sql` in order (or `supabase db push`).
2. `npm run config:sql` and run the output (campus box, e-mail domains, avatar URL prefix). Without the avatar prefix no profile photo URL is accepted.
3. Import the student list: `node scripts/roster-sql.mjs students.csv > roster.sql`, run it. `usn_verification` defaults to `roster`, so **nobody can sign up until the roster is imported**. (`mailbox` or `self_declared` are the documented alternatives; see `DECISIONS.md`.)
4. Enable `pg_cron` (Database > Extensions), re-apply `20261111000100_g1_privacy_storage.sql`, and check `select * from cron.job`.
5. Deploy the Edge Function `purge-storage` and schedule it (see the header of `supabase/functions/purge-storage/index.ts`). Already done on the launch project (2026-11-11); repeat only for a new project.
6. Add the first administrator: `insert into private.admins (user_id) values ('<uid>')`.
7. Decide the **default map visibility** (`DECISIONS.md`, Group 2): 'connections' (shipped; strangers see a ~100 m grid; a new user sees a sparse map) or 'everyone'.
8. Tune the abuse limits if needed in `private.config`: `search_calls_per_hour`, `search_rows_per_hour`, `search_max_offset`, `export_per_hour`, report limits.

Before every production deploy:

- [ ] `npm run csp:apply` with the **production** env, commit nothing here, deploy; then `npm run verify:headers https://<your-domain>` must pass (CSP, HSTS, frame, referrer, permissions policy). Until this has been run against the real deployment, the headers are NOT VERIFIED.
- [ ] CI green (lint, tsc, tests + coverage floors, `csp:check`, size budget, SQL tests incl. rollback round trip, Playwright); make the `checks` job a **required status check** on `main` (repository setting, owner action).
- [ ] A restore drill on the **hosted** project (PITR / backup restore into a scratch project) in the last 90 days: see `RUNBOOK.md` section on backups. The local drill (`npm run drill:local`) only proves the scripts.
- [ ] Mutation tests (`scripts/mutation/`) ran in the last week with no new survivor (CI schedule).

## Pending migrations, in apply order
None of these is applied to the live database (32 files, checked 2026-12-26). Apply with `bash scripts/ops/connect.sh --from=20261124000000`. Roll back newest first with the matching file in `supabase/rollbacks/`. Afterwards redeploy the `push` function and run `supabase/verify/remote_audit.sql`.

1. `20261124000000_board_kinds.sql`
2. `20261125000000_group_chat_safety.sql`
3. `20261126000000_group_chat_depth.sql`
4. `20261127000000_photo_messages.sql`
5. `20261128000000_saved_searches.sql`
6. `20261129000000_vibe_results.sql`
7. `20261130000000_live_timer.sql`
8. `20261201000000_event_depth.sql`
9. `20261202000000_board_depth.sql`
10. `20261203000000_verification_id_photo.sql`
11. `20261204000000_milestones.sql`
12. `20261205000000_campus_feed.sql`
13. `20261206000000_study_timetable_mentor.sql`
14. `20261207000000_career_boards.sql`
15. `20261208000000_multi_campus.sql`
16. `20261209000000_monitoring.sql`
17. `20261210000000_club_announcements.sql`
18. `20261211000000_report_message.sql`
19. `20261212000000_announce_feed.sql`
20. `20261213000000_fk_indexes.sql`
21. `20261214000000_feedback.sql`
22. `20261215000000_admin_scope.sql`
23. `20261216000000_admin_scope_people.sql`
24. `20261217000000_admin_scope_content.sql`
25. `20261218000000_admin_scope_overrides.sql`
26. `20261219000000_restricted_guards.sql`
27. `20261220000000_feed_switch.sql` (feed starts off, D-108)
28. `20261221000000_report_alert.sql`
29. `20261222000000_year_limit.sql`
30. `20261223000000_photo_report_only.sql`
31. `20261224000000_export_complete.sql`
32. `20261225000000_review_fixes.sql`
33. `20261226000000_campus_isolation.sql` (map and confessions stay inside the campus)
34. `20261227000000_campus_time.sql` (moderator day figures follow campus time)
35. `20261228000000_review_fixes_2.sql` (live timer, confession reveal, waitlist order, study rooms, search budget, chat delete signal)
36. `20261229000000_admin_history_order.sql` (newest moderator decisions stay visible)
37. `20261229000100_running_event_edit.sql` (a running event can be edited)
38. `20261229000200_past_meet_edit.sql` (a circle with a past meet-up can be edited)
39. `20261229000300_report_decided_once.sql` (a decided report cannot be re-decided)

## Added by Group 3 (owner items)
- [ ] Choose the **chat retention period** with counsel (`chat_retention_days`; 365 is a proposal).
- [ ] Decide the **minors** position (`docs/legal/MINORS_DECISION.md`).
- [ ] Choose the **data region** and fill the transfer wording (`docs/legal/DATA_REGION.md`); set `VITE_DATA_REGION`.
- [ ] Fill `docs/ops/ONCALL.md` and `MODERATION.md` with real people and hours; route health alerts to a phone (`UPTIME_ALERTS.md`); set the three health-check secrets and run the workflow once.
- [ ] Move the USN pepper to Vault; never load `seed.sql` in production (it refuses without `vl.allow_seed`).
- [ ] Choose the **licence** (`LICENSE` is a placeholder); `npm run licenses:check` is green.
- [ ] Run the real-phone checklist (`docs/testing/ANDROID_MIDRANGE.md`) on staging.
- [ ] Fill price inputs in `docs/ops/COST_MODEL.md`; set spend alerts.

## Added by P1 (interest circles)
- [ ] Counsel: confirm `circle_reports` retention (reuses `report_evidence_retention_days`) and that member lists being members-only is acceptable; circles are user-generated content, so the moderation SLA in `docs/ops/MODERATION.md` now covers circle reports.
- [ ] Apply `20261114000000_p1_circles.sql` after the earlier migrations; rollback is `supabase/rollbacks/20261114000000_p1_circles.down.sql`.

## Added by P2 (vibe match)
- [ ] Apply `20261115000000_p2_vibe_match.sql`; rollback is `supabase/rollbacks/20261115000000_p2_vibe_match.down.sql`.
- [ ] Counsel: confirm that showing "mutual connections" (a count only) and shared circle names to a non-connection is acceptable (see `DECISIONS.md`, P2).

## Added by P3 (team-ups)
- [ ] Apply `20261116000000_p3_teamups.sql` (rollback: `supabase/rollbacks/20261116000000_p3_teamups.down.sql`).
- [ ] Moderation SLA (`docs/ops/MODERATION.md`) now also covers team-up post reports.
- [ ] Counsel: confirm teammates seeing each other's names after acceptance, and the 30-day post-end retention.

## Added by P4 (campus events)
- [ ] Apply `20261117000000_p4_events.sql` (rollback: `supabase/rollbacks/20261117000000_p4_events.down.sql`).
- [ ] Moderation SLA (`docs/ops/MODERATION.md`) now also covers event reports.
- [ ] Counsel: confirm that "going" is visible to the user's accepted connections, and the 30-day post-end retention.

## Added by P5 (map areas)
- [ ] Owner: set `VITE_CAMPUS_ZONES` to the real named areas (buildings, ground, canteen) with their boxes, or accept the compass grid. No migration.

## Added by P6 (trust)
- [ ] Apply `20261118000000_p6_trust.sql` (rollback: `supabase/rollbacks/20261118000000_p6_trust.down.sql`). Two read-only functions, no tables.
- [ ] Counsel: confirm showing mutual connections (names of shared connections) and telling reporters the outcome category.

## Added by P7 (digest and join poster)
- [ ] No migration. New dependency `qrcode-generator` (MIT); `THIRD_PARTY_NOTICES.md` regenerated.
- [ ] Owner: open `/join` on the live domain, print the poster for orientation and scan it with two different phones.

## Added by P8 (boards, mentoring, reactions)
- [ ] Apply `20261119000000_p8_boards_reactions.sql` (rollback: `supabase/rollbacks/20261119000000_p8_boards_reactions.down.sql`). Three tables, RPC-only; also redefines `export_my_data()` and `prune_expired()`.
- [ ] Counsel: confirm the ride-share safety wording and whether a disclaimer is needed; confirm the mentoring year-3 rule is acceptable.
- [ ] Owner: add board moderation to the moderators' routine (Admin > Boards).


## Added by per-campus admin scope (A-E)
- [ ] Apply `20261215000000_admin_scope.sql` then `20261216000000_admin_scope_people.sql` then `20261217000000_admin_scope_content.sql` then `20261218000000_admin_scope_overrides.sql`; rollbacks in `supabase/rollbacks/` (run newest first). Existing moderators stay global. Before appointing a campus moderator, also finish the other campus #2 items (USN pattern, roster, legal text).

## Added by in-app feedback
- [ ] Apply `20261214000000_feedback.sql` (table `app_feedback`, `feedback_send`, `admin_feedback`, `admin_feedback_done`, `export_extras` gains `feedback`, daily prune job `vl-prune-feedback`); rollback `supabase/rollbacks/20261214000000_feedback.down.sql`.
- [ ] Confirm pg_cron schedules `vl-prune-feedback` (else schedule `select private.prune_feedback()` daily).
- [ ] Moderators know the new Admin > Feedback tab; decide who reads it and how often.

## Added by the FK index pass
- [ ] Apply `20261213000000_fk_indexes.sql` (two small `create index if not exists`); rollback drops them.

## Added by the club notices card
- [ ] Apply `20261212000000_announce_feed.sql`; rollback `supabase/rollbacks/20261212000000_announce_feed.down.sql`.

## Added by report-a-message
- [ ] Apply `20261211000000_report_message.sql` after the announcements migration; rollback `supabase/rollbacks/20261211000000_report_message.down.sql`. [Counsel] confirm that quoting up to 200 characters of a reported message in the report (kept for `report_evidence_retention_days`) is acceptable.

## Added by club announcements
- [ ] Apply `20261210000000_club_announcements.sql` after the earlier pending migrations (20261124 onward); rollback `supabase/rollbacks/20261210000000_club_announcements.down.sql`. Notices are moderator-governed UI text: they are screened for links/handles/phones, expire after 14 days, and are covered by the circle moderation SLA in `docs/ops/MODERATION.md`.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
