# Data retention and deletion

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Retention per data type\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

| Data | Where | Retention | Mechanism |
|---|---|---|---|
| Student tools (attendance, notes, budget and the rest) | On the device only, `vl-my:<uid>:*` | Until erased by the student or the account is deleted | Back up and erase tool; account deletion |
| Account, profile, interests | `profiles`, `profile_private` | Until account deletion | `delete_my_account()` cascade |
| Live position | `presence` | Latest only; NULL unless live and not ghost; stale rows ignored after 3 min | trigger, 2-min sweep (pg_cron), reads ignore stale |
| Connections, blocks | `connections`, `blocks` | Until deletion/unconnect | cascade |
| 1:1 messages and reactions | `messages`, `message_reactions` | `chat_retention_days` (**proposal 365**; null = until deletion) | `prune_expired` daily; unconnect/block/delete cascade |
| Chat photos | `chat-media` | With the message; orphans removed | purge queue + `purge-storage` |
| Group messages | `group_messages` | Follow group lifetime and `prune_expired` | cascade with group |
| Circles | `circles` and members | Until owner deletes or empty | auto-delete when empty |
| Team-up posts | `teamups` | 30 days after end | `prune_expired` |
| Events | `events`, `event_rsvps` | 30 days after end | `prune_expired` |
| Board posts and photos | `board_posts`, `board-media` | 7 days default, up to 30 days, then deleted | expiry + purge |
| Feed stories | `feed_posts` | 24 h live; deleted 3 days after expiry unless reported | `prune_feed` (`vl-prune-feed`) |
| Confessions | `feed_posts` | 7 days live after approval; reported ones kept up to 30 days | `prune_feed` |
| Poll votes | `feed_votes` | With the poll | cascade |
| Confession look-up log | `confession_reveals` | Audit retention (set with counsel) | manual |
| Appeals (message, decision note) | `appeals` | Decided ones pruned after `report_evidence_retention_days`; all removed with the account | `prune_extra`, cascade |
| ID-photo verification | `verify-media`, `verification_requests` | Photo deleted at decision/cancel or 14 days; decided requests pruned per config | `prune_expired`, purge |
| Photo-open log | `verification_photo_views` | Audit retention | manual |
| Study rooms | `study_rooms`, members | Room 4 h; deleted a day after end | `prune_study` (`vl-prune-study`) |
| Timetable | `timetable_slots`, settings | Until the student edits/deletes | cascade |
| Saved searches | `saved_filters` | Until deleted | cascade |
| Report evidence | `report_evidence` | `report_evidence_retention_days` | `prune_expired` |
| Reported chat photos | `report_photos`, `chat-media` | Held and viewable 90 days while the report is open; then the moderator sees only that it expired, and the purge may delete the file | `purge_claim` |
| Banned USN hash | `banned_usn` | Kept for ban evasion control (counsel to confirm) | manual |
| Request limiter log | `request_log`, `api_log` | 2 days | `prune_expired` |
| Client errors | `client_errors` | 30 days | `prune_monitor` (`vl-prune-monitor`) |
| Storage purge queue | `storage_purge` | 30 days after processed | `prune_expired` |
| Feedback notes | `app_feedback` | open notes kept; closed notes pruned 180 days after closing by `vl-prune-feedback` | cascade with author; included in the data export |
| Club announcements | `club_announcements` | 14 days (`expires_at`), pruned daily by `vl-prune-announce` | cascade with circle/author |
| Device tokens | `device_tokens` | Until sign-out/delete | cascade |
| Backups | Supabase | Per plan; deletions return after a restore (see `RUNBOOK.md`) | owner |

All times are defaults in migrations; the owner and counsel set final values.

## Tab-only memory
Chat, story, poll and feedback drafts and list filters live in sessionStorage (`vl-ss:`): gone when the tab closes, on log out, or via "Data on this device". Confessions are never stored.

## Android app: shared files
A file sent to the share sheet (calendar, profile card, data download) is first copied into the app's private cache. It is removed before the next one is written and on sign-out; Android may also clear the cache at any time.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
