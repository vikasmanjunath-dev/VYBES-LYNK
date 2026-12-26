# Data model (entity relationships)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Entity diagrams, buckets, conventions\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Full column lists: `docs/reference/DATABASE.md`. Diagrams are grouped by domain for readability.

## Identity and social graph
```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "id"
  PROFILES ||--|| PROFILE_PRIVATE : "owner-only data"
  PROFILES }o--|| CAMPUSES : campus_id
  PROFILES ||--o| VIBE_RESULTS : quiz
  PROFILES ||--o{ CONNECTIONS : requester_receiver
  PROFILES ||--o{ BLOCKS : blocker_blocked
  PROFILES ||--o{ REPORTS : reporter_reported
  PROFILES ||--o| PRESENCE : live_position
  CONNECTIONS ||--o{ MESSAGES : chat
  MESSAGES ||--o{ MESSAGE_REACTIONS : reactions
  PROFILES ||--o{ SAVED_FILTERS : saved_searches
```

## Groups
```mermaid
erDiagram
  CIRCLES ||--o{ CIRCLE_MEMBERS : has
  CIRCLES ||--o{ CIRCLE_BANS : bans
  CIRCLES ||--o{ CIRCLE_REPORTS : reports
  TEAMUPS ||--o{ TEAMUP_RESPONSES : answers
  TEAMUPS ||--o{ TEAMUP_REPORTS : reports
  EVENTS ||--o{ EVENT_RSVPS : rsvps
  EVENTS ||--o{ EVENT_REPORTS : reports
  CIRCLES ||--o{ GROUP_MESSAGES : chat
  EVENTS ||--o{ GROUP_MESSAGES : chat
  TEAMUPS ||--o{ GROUP_MESSAGES : chat
  GROUP_MESSAGES }o--|| GROUP_SIGNALS : bump
  PROFILES ||--o{ GROUP_READS : unread
  PROFILES ||--o{ MUTES : notification_mute
```

## Boards, feed and study
```mermaid
erDiagram
  BOARD_POSTS ||--o{ BOARD_VOTES : upvotes
  BOARD_POSTS ||--o{ BOARD_REPORTS : reports
  FEED_POSTS ||--o{ FEED_VOTES : poll_votes
  FEED_POSTS ||--o{ FEED_HEARTS : hearts
  FEED_POSTS ||--o{ FEED_REPORTS : reports
  STUDY_ROOMS ||--o{ STUDY_ROOM_MEMBERS : members
  PROFILES ||--o{ TIMETABLE_SLOTS : classes
  PROFILES ||--|| TIMETABLE_SETTINGS : sharing
```

## Private (not API-exposed)
```mermaid
erDiagram
  ADMINS ||--o{ SANCTIONS : applies
  SANCTIONS ||--o{ APPEALS : appealed
  USN_ROSTER ||--o{ VERIFICATION_REQUESTS : checked_against
  VERIFICATION_REQUESTS ||--o{ VERIFICATION_PHOTO_VIEWS : opens_logged
  FEED_POSTS ||--o{ CONFESSION_REVEALS : lookups_logged
  BANNED_USN ||--o{ REPORT_EVIDENCE : minimal
  DEVICE_TOKENS ||--o{ PUSH_OUTBOX : queue
  STORAGE_PURGE : files_to_delete
  CONFIG : key_value_settings
  API_LOG : abuse_throttle
  REQUEST_LOG : request_limiter
  CLIENT_ERRORS : grouped_crashes
```

## Storage buckets
| Bucket | Visibility | Path | Who reads |
|---|---|---|---|
| `avatars` | public URLs, listing own folder only | `<prefix><uid>/<file>` | everyone with URL |
| `chat-media` | private | `<dm|circle|event|teamup>/<id>/<uploader>/<random>.jpg` | chat members; moderators for reports |
| `board-media` | private | `<uploader>/<random>.jpg` | anyone who can see the post |
| `verify-media` | private | per request | owner and moderators while pending |

## Conventions
- UUID primary keys; `created_at timestamptz default now()`.
- Pair tables enforce uniqueness with ordered unique indexes.
- Enumerations are CHECK constraints (text) so migrations stay additive.
- Counters and statuses that can be derived are computed in the RPC, not stored.

## Admin scope
`private.admins.campus_id` references `public.campuses` (null = super admin; no cascade, so deleting a campus cannot promote its moderator).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
