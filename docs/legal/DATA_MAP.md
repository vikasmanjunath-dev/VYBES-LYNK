# Data map (draft for counsel) - what the software actually stores

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, counsel   Answers: What personal data is held, and where?\
Classification: confidential\
Source of truth: the data handling in the code, pending counsel advice; not legal advice; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Source of truth: `supabase/migrations/*.sql`. If the schema changes, update this file and the Privacy Policy (`src/pages/LegalPage.tsx`) together.

| Table / store | Personal data | Purpose | Who can read (enforced by RLS / RPC) | Retention in code today |
|---|---|---|---|---|
| `auth.users` (Supabase Auth) | e-mail, password hash, sign-in timestamps | account, sign-in | the user's own session; operators (service role) | until account deletion |
| `public.profiles` | name, branch, course, year, age (if shown), bio, interests, vibes, avatar URL, USN **hash** | discovery | signed-in students except blocked / restricted; own row always | until account deletion |
| `public.profile_private` | USN (clear), true age, phone, sharing switches, visibility, location-consent time, terms-accepted time | contact sharing, consent record | the user only; contacts only to *accepted* connections and only the items switched on | until account deletion |
| `public.presence` | latest lat/lng (4 dp ~10 m), is_live, ghost, last_seen | live map | owner; others only if live + not ghost + fresh (<=180 s) + visible per setting + not blocked | coordinates exist only while live; guard trigger nulls them otherwise; sweep every 2 min (needs pg_cron) |
| `public.connections` | the two user ids, status, timestamps | connection state machine | participants | until either account is deleted or the connection is removed |
| `public.messages` | chat text, sender, time, read time | chat | the two participants | deleted with the connection / account, and automatically after `chat_retention_days` (365 proposed, owner/counsel to confirm) |
| `public.blocks` | blocker, blocked | safety | blocker (list); effect applies both ways | until account deletion |
| `public.reports` | reporter, reported, reason text, status, admin note | moderation | administrators | until account deletion (cascade) |
| `private.report_photos` | report id, path of a reported chat photo | let a moderator judge the report; keep the file until then | moderators of the reported student, through `admin_report_photos` | released when the report is closed or deleted |
| `public.circles` | name, description, topic, optional meet-up time and note, owner, status (active/hidden) | interest groups | signed-in students, except hidden circles and circles owned by someone who blocked / is blocked by the viewer | until the last member leaves (circle then deleted) or an administrator removes it |
| `public.circle_members` | circle, user, role (owner/mod/member), join time | membership | **members of that circle only** (block pairs and restricted users are left out of the list) | until the user leaves, is removed, or deletes the account (cascade) |
| `public.circle_bans` | circle, user, who banned | stop a removed member rejoining | circle owner / moderators (server-side) | with the circle, or until the account is deleted |
| `public.circle_reports` | circle, reporter, reason text, status, admin note | circle moderation | administrators | resolved reports are pruned after `report_evidence_retention_days` (365 proposed); open reports stay until resolved |
| `public.teamups` | title, details, subject, kind, places, status, expiry, author | study / project partner posts | signed-in students except blocked pairs, expired, closed and hidden posts; author always sees own (not hidden) | deleted 30 days after it ends or closes, or with the author's account |
| `public.teamup_responses` | post, responder, short note, status | answers to posts | the post's author; the responder sees own status; accepted people see each other's names | with the post, or with the responder's account |
| `public.teamup_reports` | post, reporter, reason, status, admin note | team-up moderation | administrators | resolved reports pruned after `report_evidence_retention_days` (365 proposed) |
| `public.events` | title, details, category, venue (free text), start/end, capacity, status, host | campus events | signed-in students except blocked pairs, ended, cancelled (unless RSVPed) and hidden events; host always sees own (not hidden) | deleted 30 days after it ends, or with the host's account |
| `public.event_rsvps` | event, user, going / interested | attendance counts and "friends going" | counts: everyone who can see the event; names: only the user's own accepted connections see "going"; host sees counts only | with the event, or with the user's account |
| `public.event_reports` | event, reporter, reason, status, admin note | event moderation | administrators | resolved reports pruned after `report_evidence_retention_days` (365 proposed) |
| `public.board_posts` | kind (lost, found, ride offer/need, notes, mentor offer/ask), title, details, place (free text), subject, optional ride time, status, expiry, author | boards: lost and found, rides, notes, mentoring | signed-in students except blocked pairs, sanctioned authors, closed, expired and hidden posts; author sees own (not hidden) | deleted 30 days after it expires or is closed, or with the author's account |
| `public.board_reports` | post, reporter, reason, status, admin note | board moderation | administrators | resolved reports pruned after `report_evidence_retention_days` (365 proposed) |
| `public.message_reactions` | message, user, one of five reactions | reactions on chat messages | the two people in the chat only | with the message (connection removed) or the user's account |
| `private.sanctions` | user, warned/suspended/banned, until, note | moderation | administrators; the user sees own status | until account deletion (cascade) |
| `private.appeals` | user, appeal message (10 to 1000 characters), status, moderator decision note (up to 300), decider, dates | appeal against a suspension or ban | administrators; the user sees own status and note, and own appeals in the data export | decided appeals pruned after `report_evidence_retention_days` (365 proposed); until account deletion (cascade) |
| `private.verification_requests` | user, method, student note, optional ID-photo path, status, moderator reason (up to 200), decider, dates | verifying a student without a college e-mail or USN | administrators; the user sees own request and reason | photo removed at decision, cancel or staleness; decided requests pruned after `report_evidence_retention_days` |
| `private.banned_usn` | **USN hash** (keyed), until, reason | stop ban evasion | server only | permanent bans: while the ban stands; suspensions: until expiry |
| `private.report_evidence` | USN hash, report reason, report date (no reporter identity) | evidence after a sanctioned user deletes their account | server only | `report_evidence_retention_days` = 365 |
| `private.usn_roster` | USN hash, optional e-mail hash | verify the USN is a real student | server only | until the registrar list is replaced |
| `private.request_log` | user id, timestamps | rate limiting | server only | until account deletion (a pruning job is a Group 3 item) |
| `private.api_log` | user id, kind (search / export), units, time | search budget (anti-scraping) and export limit | server only | pruned after 2 days by `prune_expired()`; cascade on account deletion |
| `presence.changed_at` | time the visible state last changed | lets the map send changes only | server only | overwritten; deleted with the account |
| Crash reports (optional, `VITE_ERROR_REPORT_URL`) | error type, trace, app version, page path (scrubbed: no location, e-mail, USN, ids, message text) | fix bugs | the configured provider | **Owner: set by the provider** |
| `private.storage_purge` | file paths | delete photos from Storage | server only (service role) | processed rows removed after 30 days |
| Storage bucket `avatars` | profile photos (public URL, unlisted) | profile picture | anyone holding the URL; listing disabled | replaced / removed / account-deleted photos are queued and deleted by the `purge-storage` function |
| Browser `localStorage` | auth session, theme, language, text size, drafts, recent searches, dismissed hints, push token (Android) | keep signed in; preferences | the device | until sign-out / clear; push token removed at sign-out |

Processors: Supabase (database, auth, storage, realtime), Vercel (static hosting; request logs), the configured map tile provider (receives viewer IPs), Google Firebase Cloud Messaging (Android push: token and notification text, when configured).
Cross-border: depends on the Supabase region (`VITE_DATA_REGION`) and Vercel / tile-provider locations. **Counsel to decide.**
Not stored: location history, device identifiers, analytics events, advertising IDs.

No new tables in P6: `my_report_outcomes()` reads the reporter's own rows from the four report tables; `mutual_connections()` reads `connections` and is not stored.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Firebase added as a processor; device storage row completed; Privacy Policy brought up to date. Feature tables added since 1.0 are listed in the Privacy Policy, not yet row by row here |
