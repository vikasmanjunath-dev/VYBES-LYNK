# VYBES LYNK - what only you (or counsel / the college) can do

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: What must the owner do that no one else can?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Start here:** `docs/ops/CAMPUS_LAUNCH.md` is the step-by-step launch guide. The hosted project was migrated, audited and smoke-tested up to 20261123 (2026-11-11). **Migrations 20261124 to 20261229000300 (39 files) are not applied**: say "apply it" (order in `docs/RELEASE_CHECKLIST.md`). The list below is what is left.
0. **Before M1, run `bash scripts/ops/preflight.sh`** (read-only: checks pg 17 tools, deploy.env keys, a production build, Vercel link; never prints a value). Then **rotate the database password** that was pasted into a chat, and confirm which project is staging and which is production.

**Blockers (nothing launches without these)**
1. **Counsel review** of Terms and Privacy (`src/pages/LegalPage.tsx`, `docs/legal/COUNSEL_BRIEF.md`, `DATA_MAP.md`, `DPIA_DRAFT.md`); publish a real contact / grievance officer address (`VITE_CONTACT_EMAIL`). [L-01]
2. **Real-backend browser flow (T-01), on the single hosted project (owner decision 2026-11-11: one Supabase project for everything).** `npm run staging` is not used (it needs a second project, a service-role key and a direct DB URL). Instead, after the Vercel deploy, create two throw-away students with SQL (confirmed email, roster entry), drive connect, chat, go-live and delete in a real browser against the live URL, then delete the test rows. Until this runs, the browser-to-backend path is unproven (RPCs are proven by `remote_smoke.sql`). [T-01]

**Campus inputs**
3. Real **college email domain** in `allowed_email_domains`; import the student **roster** (`npm run roster:sql`) or choose mailbox mode. [B-01, S-04]
4. Confirm **campus centre and radius** with the college and walk the boundary with a phone (currently 12.825089, 77.515091, 300 m, unverified). [B-01]
5. **Map tile provider** (and key) or written OSM permission; set `VITE_TILE_URL`. [L-02]
   - Optional: real named areas for "Busy areas" in `VITE_CAMPUS_ZONES` (default is a compass grid). [P5]

**Decisions**
6. **Chat retention period** (365 days is a proposal; `chat_retention_days`). [P-05]
7. **Minors**: option A/B/C/D in `docs/legal/MINORS_DECISION.md`. [P-04]
8. **Default map visibility**: 'connections' (shipped; sparse map for new users) or 'everyone'. [Sa-02]
9. **Data region** (Mumbai ap-south-1 is offered by Supabase) and transfer wording; set `VITE_DATA_REGION`. [B-04]
10. **Licence** for the code (`LICENSE` is a placeholder). [L-03]

**People and ops**
11. Name **moderators**, hours, safety contact, appeals path (`docs/ops/MODERATION.md`). [B-02]
12. Fill the **on-call sheet**; set the three health-check secrets; route alerts to a phone (`docs/ops/ONCALL.md`, `UPTIME_ALERTS.md`). [D-02]
13. **Backups: the Free plan has none (verified 2026-11-11).** Upgrade to Pro (daily backups, PITR add-on) or take manual dumps before every migration and weekly; rehearse a restore (`RUNBOOK.md` 2). [R-01]

**Verify on the real deployment (NOT VERIFIED until then)**
14. `npm run verify:headers` against the live URL (CSP, HSTS). [S-01]
15. pg_cron jobs and the pepper-in-Vault are done on the hosted project (verified 2026-11-11); `purge-storage` is deployed and scheduled every 10 minutes (verified 2026-11-11); still open: custom SMTP, Auth URL settings. [P-01, S-05, S-07]
16. CI, health-check and Dependabot actually run once you put the repo on GitHub (I took no git actions). [D-01, D-02, D-04]
17. Confirm hosted API responses are gzip-compressed; add price inputs to `docs/ops/COST_MODEL.md`; set spend alerts. [B-03]
18. Run the **real-phone** table in `docs/testing/ANDROID_MIDRANGE.md`; do a screen-reader pass. [T-04, A-02]

**Decisions for features that are designed but not built (see `docs/design/P9_DESIGN_NOTES.md`)**
19. Meet-up safety share: plain-text message only, or stored reminders; name a campus security contact; counsel review. [P9]
20. Chat photo sharing: decide whether to build at all (moderation burden, storage cost, legal duties); recommended after the closed pilot. [P9]
21. Multi-campus: say if and when a second college is planned; the recommended first step is a second deployment with its own config. [P9]
22. Boards (P8): counsel to confirm the ride-share safety wording and the mentor year-3 rule; add Admin > Boards to the moderators' routine. [P8]

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |

## Added 2026-12-25
1. Apply with `bash scripts/ops/connect.sh --from=20261124000000` (never without `--from` on the live project).
2. The anonymous feed stays off; opening it is one SQL line in `RUNBOOK.md` section 8.
3. Each Monday of the pilot: `bash scripts/ops/kr-snapshot.sh`.
4. After applying: redeploy the `push` Edge Function (20261221 report alert, BUG-16), then run `supabase/verify/remote_audit.sql`.
5. Report alerts reach a moderator's phone only after push is set up (T-134). Until then, check the moderator area daily.
