# PRD 13: Multi-campus model, error monitoring and insights

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must multi-campus and monitoring do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Route:** `/admin` (Insights) | **Migrations:** `multi_campus`, `monitoring` | **Tests:** p25, p26, e2e `study` (monitoring), `demoMonitor.test.ts`

## A. Multi-campus data model

### Summary
The database is ready for more than one campus while the product still launches on one. Campuses are data, not code.

### Requirements

| ID | Requirement |
|---|---|
| MC-1 | `public.campuses` (id, slug, name, optional `email_domains`, optional `bounds`); NULL means use `private.config` (`allowed_email_domains`, `campus_bounds`). Default campus slug `dsatm`. |
| MC-2 | `profiles.campus_id` is set on sign-up from the e-mail domain; a trigger locks it (campus change -> permission denied). |
| MC-3 | `private.same_campus(a, b)` and an updated `is_blocked_pair` make people on different campuses mutually invisible across search, map, suggestions, chat, circles and posts. |
| MC-4 | `campus_bounds(campus)` is used by `update_presence`, so each campus has its own boundary box. |
| MC-5 | Adding a campus: add domain to config, insert a `campuses` row, run p25-style checks. |

### Not yet built (owner decisions)
Per-campus moderators and admin scope (moderators are global), per-campus USN regex and roster, sign-up gate reading `campuses` directly, per-campus legal text and data region, per-campus branding.

## B. Error monitoring

| ID | Requirement |
|---|---|
| MON-1 | Client crash reporter scrubs before sending; sink `api.monitor.report` calls `report_client_error` (throttle 20 per hour per user), plus optional `VITE_ERROR_REPORT_URL`. |
| MON-2 | Server groups errors by fingerprint per day in `private.client_errors` (kind, name, message, route, release, components, counts); no user id in the grouped rows. |
| MON-3 | `admin_client_errors(days)` returns top errors with total, days seen, first/last seen and latest components; admin only. |
| MON-4 | Retention: rows older than 30 days are deleted by `prune_monitor` (cron `vl-prune-monitor`). |

## C. Insights dashboard (admin)

| ID | Requirement |
|---|---|
| INS-1 | Admin page toggles Review | Insights. |
| INS-2 | `admin_insights(days)` returns aggregate counts only (active users, sign-ups, connections, posts by module, reports and response times); no personal data. |
| INS-3 | Insights show errors table with release and route filters; empty states explain what to expect. |

## Acceptance criteria
1. A user from another campus never appears in any listing for a user of the first campus (SQL matrix p25).
2. Error rows contain no user id and no URL query string.
3. Non-admins calling `admin_insights` or `admin_client_errors` get `forbidden`.
4. Retention job removes rows older than 30 days.

## Admin scope (built, not applied)
`private.admins.campus_id`: null = super admin. Roster import and app errors are super admin only; insights count the moderator's campus. Still needed for campus #2: USN pattern, roster, legal text.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
