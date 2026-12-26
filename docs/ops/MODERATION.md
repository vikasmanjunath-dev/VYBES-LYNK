# Moderation: staffing, response times, escalation (B-02)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How are reports handled day to day?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Template to agree with the college. The software gives a queue and the actions below; **it does not provide people**. Every `[OWNER]` cell must be filled before launch. Targets are proposals, not facts about what you can staff.

## What the tool does (built and tested)
When reports are waiting, a moderator's home screen shows the count, the longest wait and any stalking reports; nothing is pushed or e-mailed, so open the app at least daily.

Report categories: harassment, stalking, impersonation, inappropriate, spam, other. The queue (Profile -> Moderation, admins only) puts open stalking reports first, then the longest waiting, marks anything over 24 h as overdue, and shows how many distinct people reported the same account. Actions: `dismiss`, `warn`, `suspend` (days), `ban`, `remove_photo`, `restore`. The report row records who acted, when, the action and the note. There is no notification to the reported person and no separate audit-log table yet: communicate sanctions yourselves if your policy says they must be told (counsel). Reporters are rate-limited (config `report_rate_limit_per_hour`); a banned or suspended USN cannot re-register while the sanction stands (hashed fingerprint only); report evidence is deleted after `report_evidence_retention_days` (365 proposed).

## Staffing
| Item | Decision |
|---|---|
| Moderators (minimum two, so one is always reachable) | [OWNER: names, roles; students, staff or both] |
| Admin accounts | [OWNER: who gets `private.admins`; keep to the minimum] |
| Hours covered | [OWNER: e.g. campus hours + evenings; say what is NOT covered] |
| Training | [OWNER: who briefs them; counsel to review the handling of safety reports] |
| Moderator wellbeing / support | [OWNER] |

## Response targets (proposal)
| Category | First action within | Notes |
|---|---|---|
| Stalking, threats, safety | 2 h in covered hours (from `RUNBOOK` 4); outside them, next covered period, and the in-app copy must say so | consider an immediate `suspend` pending review; contact the college safety contact |
| Impersonation, harassment | 24 h | |
| Inappropriate photo | 24 h | `remove_photo` is reversible |
| Spam, other | 3 working days | |
A report queue older than its target is an alert (look weekly; see `UPTIME_ALERTS.md` for what is automated: nothing yet).

## Escalation
1. Moderator decides; any `ban`, any case involving a threat or an adult/minor concern goes to the **moderation lead** [OWNER] the same day.
2. Immediate danger -> the college safety contact [OWNER: name/number] and emergency services; the app is not an emergency service and says so.
3. Legal request, police request or media -> product owner and counsel before anything is disclosed. Evidence is retained only for the stated period; do not export it casually.
4. Appeals: the sanctioned person writes to [OWNER: address]; a second moderator reviews within [OWNER: days]. Wrong ban procedure is in `RUNBOOK` 4.

## Records
Case notes live in the report (`note`); do not copy evidence into chat, e-mail or personal storage. Log counts monthly (reports, actions, median time to first action) to see whether targets are met.

## Verification (automatic) and the 24-hour promise
- Levels: none (red "!") < listed (USN on roster) < email (confirmed college email) < moderator. All automatic except `moderator`.
- Nothing is blocked for unverified students; others just see the red "!".
- Students with no USN (1st year) or no college-email access use Profile > Verification > Ask a moderator. Moderation > **Verify** lists them oldest first; overdue (>`VITE_MODERATION_SLA_HOURS`, default 24h) shows in red.
- Names on the Safety page: `VITE_MODERATOR_NAMES="A,B,C"`. Safety contact: `VITE_SAFETY_CONTACT_NAME/PHONE/EMAIL`.
- Make someone a moderator (they must have signed up first), in the Supabase SQL editor:
  `insert into private.admins select id from auth.users where email = 'moderator@gmail.com' on conflict do nothing;`
- Sample roster file: `docs/ops/students.sample.csv` (synthetic USNs only). Build SQL: `node scripts/roster-sql.mjs your.csv`.

## Appeals, group chat and mute
- A suspended or banned student sees an appeal box. It lands in Admin > Appeals, oldest first, with the same overdue flag and the same response time as verification. "Lift restriction" removes the suspension or ban at once; "Keep it" is final for that appeal. A student can send at most 2 appeals a week and has one open at a time.
- Circle, going (event) and team chats: any message can be reported (it goes to the People queue with the message quoted), deleted by its sender, or deleted by the circle owner/moderator, the event host or the team-up author. Blocked and muted people are hidden from the viewer only; mute is silent.
- Group messages follow the chat retention setting and disappear with their circle, event or team-up. Decided verification requests and appeals are deleted after the report-evidence retention period (default 365 days) by `private.prune_extra()` (scheduled daily when pg_cron exists).

## Photo messages
- Photos are sent only between connected people (1:1) or inside a group chat, only from accounts older than 24 hours, JPEG only, 1.5 MB, 10 per hour. The phone re-encodes them (rotation fixed, camera/location data removed).
- They live in the private `chat-media` bucket and open through short-lived links. When a student reports a photo message, the report card in the app gets **Show reported photo**: only that photo, only while the report is open, and the file is kept until then even after a block, for at most 90 days after the report (20261225). Close reports promptly. If the reported student deletes their account, the report and the photo go with it. The owner, with Supabase dashboard access, can open any file (Storage > chat-media): do that only for a report.
- A deleted group photo and photos of deleted accounts are removed by the purge job (`purge-storage` function). Uploads that never became a message are swept after 1 hour by `private.prune_media()`.

## ID-card photo checks (verification)
- Profile > Verification > "Photo of your college ID" lets a student send a photo of their ID. The student is told to cover everything except name, college and face. The phone re-encodes it (JPEG, camera/location data removed).
- Storage: private bucket `verify-media`. Only the student and moderators (while the request is pending) can read it; every time a moderator taps "Show ID photo" it is logged in `private.verification_photo_views`. The link lasts 5 minutes.
- Deletion: on a moderator's decision, when the student withdraws, after 14 days unseen, and with the account. The photo is never kept after a decision; the decision note and status are kept for the usual evidence retention period.
- Moderators must not copy, forward or screenshot it. Counsel review of this flow is still needed before launch (Owner item).
- Moderation > Verify shows response times: waiting, overdue (> `VITE_MODERATION_SLA_HOURS`), 30-day median, % answered within the target, and per-moderator counts. Students see "lately it takes about N hours" once there are at least 5 answers in 30 days.

## Campus feed (stories, polls, confessions)
- Stories (text on a colour, 24 h) and polls (1/3/7 days, 2-4 options, one vote each) go live at once. Confessions (7 days) are **checked first**: Moderation > Feed lists them oldest first, text only, with no author. Approve only if kind and non-identifying; reject threats, bullying, identifiable people, sexual content or anything unsafe.
- No links, @handles, e-mail addresses or phone numbers are accepted (server-side). Accounts must be 24 h old. Limits per day: 10 stories, 5 polls, 2 confessions.
- Three different students reporting a post hides it automatically until a moderator looks (Moderation > Feed > reports). Dismissing the last open report brings it back.
- **Author look-up:** confessions are anonymous to students and in the API. A moderator can look up the author of a *reported* confession ("Who wrote it"), only with a written reason (10+ characters); each look-up is stored in `private.confession_reveals` with the moderator and the reason, and kept for the evidence-retention period. Use it only for real harassment or safety problems. OWNER/COUNSEL decision: confirm this is acceptable for the college and mention it in the Privacy Policy before launch; to remove the capability, revoke execute on `public.admin_confession_reveal`.
- Housekeeping: `private.prune_feed()` runs daily (pg_cron `vl-prune-feed`); posts go 3 days after they end (30 days if they were reported).

## Career boards (internships and placement), study rooms, timetables

- **Career posts** (`internship`, `referral`, `interview`, `seeking`) are normal board posts: same expiry, three-report auto-hide and moderator queue. Extra rules in `20261207000000_career_boards.sql`: no links, handles or phone numbers (`contact_info`), no pay-to-apply wording (`private.career_scam`, error `scam_risk`), and **openings** (`internship`) need a verified student or a moderator (`verify_first`). When you see a scam that slips past the wording check, hide the post and add the phrase to `private.career_scam` (and `src/lib/career.ts`) in the next migration.
- **Study rooms** have no chat or free text beyond the room name and subject (links and phone numbers are refused). Hosts can only close their own room; empty rooms close by themselves; everything is deleted after a day (`private.prune_study`, scheduled daily).
- **Timetables** are private. A connection who has switched sharing on can only ever be asked for the windows where both of you are free (Mon-Sat 8 AM-7 PM, 30 minutes or more). The classes themselves are never returned. Timetable data is included in the account export and removed on account deletion.

## Error monitoring and Insights (moderators)

- **Admin > Insights** shows counts per day (new students, connections, messages, posts and groups, reports, app errors) and the app errors people hit. Nothing in it names a person or shows message text.
- App errors are scrubbed twice (in the app: `src/lib/errorReport.ts`; in the database: `private.scrub`). They carry no user id, no ids, e-mail addresses, USNs or coordinates, are grouped by a fingerprint (kind, name, message, route), capped at 300 distinct errors a day and 20 reports an hour per person, and are deleted after 30 days (`private.prune_monitor`, scheduled daily). Reports from signed-out screens are not collected.
- `VITE_ERROR_REPORT_URL` still works for an external collector; both can run together.
- Data map: this adds `private.client_errors` (no personal data by design). If counsel wants it listed, it belongs under "operational logs".

## Campus moderators
`private.admins.campus_id` null = super admin (everything). A campus moderator sees and acts only on their own campus; roster import and app errors are super admin only; items with no campus subject (ownerless circle, deleted account) are super admin only. Grant with SQL, after the pending migrations are applied:
`insert into private.admins (user_id, campus_id) select '<user uuid>', id from public.campuses where slug = '<slug>';`

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
