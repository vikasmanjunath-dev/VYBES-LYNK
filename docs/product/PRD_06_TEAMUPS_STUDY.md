# PRD 06: Team-ups, study rooms, timetable overlap and mentor matches

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must team-ups and study do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/teamups` `/teamups/:id` `/study` | **Migrations:** `p3_teamups`, `study_timetable_mentor`, `p8_boards_reactions` (mentor rule) | **Tests:** p3, p23, e2e `teamups`, `study`

## 1. Summary
Four tools for working together: "looking for N people" posts, shared-timer study rooms, a timetable free-time finder between connections, and mentor matching for senior help.

## 2. Team-ups

| ID | Requirement |
|---|---|
| TUP-1 | Post kind `study` or `project`; title 4-80, details up to 400, optional subject, 1-9 places, lifetime 7/14/30 days. |
| TUP-2 | Others tap "I'm in" with an optional note (200); author accepts or declines. Declined answers cannot repeat; withdrawn ones can. |
| TUP-3 | Visibility: notes visible to author only; accepted team sees each other. Blocked/suspended users never appear in lists. |
| TUP-4 | Limits: 3 open posts, 5 posts per day, 20 answers per day, 10 pending answers, 60 author actions per hour. |
| TUP-5 | Lifecycle: open <-> filled follows accepted count; close/reopen until expiry; expired posts vanish and are deleted 30 days after end. |
| TUP-6 | Reports go to the admin Team-ups queue: hide, restore, dismiss. |

## 3. Study rooms

| ID | Requirement |
|---|---|
| STU-1 | Start a room: name 3-40, optional subject up to 30 (no links or phone numbers), timer 25+5 or 50+10 minutes. Room closes automatically 4 h after opening. |
| STU-2 | Timer is derived from `started_at` plus focus and break minutes; every phone computes the same phase (no per-tick writes). |
| STU-3 | Limits: one open room per host (`room_limit`), 6 creates per day, join throttle 30, max 12 members (`room_full`), accounts older than 24 h (`too_new`). |
| STU-4 | Member list shows name, branch and year with link to profile; host can close the room. Rooms deleted a day after they end. |
| STU-5 | "Free right now": during campus hours the dashboard lists up to 3 accepted connections who share their timetable and have no class for at least 20 more minutes, with a prefilled opener. No list is shown if the viewer has no timetable. Client only. |

## 4. Timetable overlap

| ID | Requirement |
|---|---|
| TTB-1 | A student enters weekly class slots (day 0-6, start/end between 06:00 and 22:00 in 5-minute steps, end after start). 30 saves per day. |
| TTB-2 | Sharing is opt-in (`Let connections find free time with me`). Free-time overlap works only between two connected people who both share. |
| TTB-3 | Overlap returns free windows only (never the classes themselves), grouped by day, with duration. |
| TTB-4 | Timetable included in the data export (`timetable` key). |
| TTB-5 | Saved classes can be exported to the phone calendar as weekly entries (18 weeks, floating local time). Made on the device; nothing is sent. |

Study rooms offer "Keep screen on" (off by default, remembered on the device) that holds a screen wake lock only during focus time while the room is open.

## 5. Mentor matches

| ID | Requirement |
|---|---|
| MEN-1 | Board kinds `mentor_offer` (needs year 3+) and `mentor_ask`. |
| MEN-2 | `board_mentor_matches` suggests offers/asks matching branch and subject; shown on the Boards page. |
| MEN-3 | No ratings or reviews. Contact only through Connect. |

## 6. Edge cases
- Joining a full room -> `room_full`, list refreshes.
- Host closes while someone joins -> `unavailable`.
- Both users share timetable but have no common free window -> empty state with tip.
- Mentor offer by year-2 user -> `mentor_year`.

## 7. Acceptance criteria
1. Overlap refused until both users opt in; then returns only free windows (e2e `study.spec.ts`).
2. Timer shows the same phase on two devices at any instant.
3. Rooms and timetable shares appear in the JSON export.
4. Axe passes on `/study` in light and dark.

## 8. Metrics
Rooms started per week, average members per room, share of connections using overlap, team-up fill rate, mentor match to connection rate.

## Phase alert
While a room is open on screen, a change between focus and break shows a message and vibrates the phone where supported. Nothing is sent or stored.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Added STU-5 |
