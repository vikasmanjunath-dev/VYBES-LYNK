# PRD 05: Circles and group chat

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must circles and group chat do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/circles` `/circles/:id` | **Migrations:** `p1_circles`, `group_chat_safety`, `group_chat_depth`, `event_depth` (official clubs) | **Tests:** p1, group chat SQL, e2e `circles`, `groupchat`

## 1. Summary
Small groups around one of 12 fixed topics, each with an optional next meet-up. A group chat is available inside circles (and also inside events and team-ups), with moderation, mute, unread counts and push.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| CIR-1 | Create a circle: name 2-40, description up to 280, one of 12 topics, optional meet-up (time 1 h ago to 90 days ahead, note up to 120). |
| CIR-2 | Limits (server): 3 owned, 20 joined, 300 members, 3 creates per day, 60 actions per hour. |
| CIR-3 | Join, leave, remove member (optionally ban), promote moderators; owner leaving hands over to the oldest moderator, else oldest member; empty circles are deleted. |
| CIR-4 | Member lists visible to members only; blocked pairs and restricted users excluded; a circle whose owner blocked you is invisible and join answers `unavailable`. |
| CIR-5 | Official club circles: admin can mark a circle official (`admin_circle_official`) and it shows a badge. |
| CIR-11 | Club announcements: owner/mod of an official club posts notices (3–280 chars, no links/handles/phones, 3 a day, one pinned); members read them for 14 days; author, owner/mod or admin delete; blocked authors hidden (`announce_post/list/delete`). |
| CIR-12 | Dashboard "Club notices" card: latest 5 notices (pinned first) from official clubs I am in, via `announce_feed`; hidden when empty; translated heading. |
| CIR-6 | Report a circle; admin queue: hide (invisible even to members), restore or dismiss. |
| CIR-7 | Group chat for members: text up to the group limit, photos (path `circle/<id>/<uploader>/<random>.jpg`), reactions, remove-message by owner/mods/admin, per-group notification mute. |
| CIR-8 | Group signals: one row per group bumped on each message so Realtime wakes members' phones with no message content; unread counts per group since last read (first look counts the last 3 days). |
| CIR-9 | Group push to members (not muted, not the sender) via device tokens. |
| CIR-10 | Circle cards show topic, member count, next meet-up, "I am in" state; 6-way switch (Circles, Team-ups, Events, Boards, Study, Feed) fits at 360 px. |

## 3. Safety and privacy
- Circles are RPC-only tables; no public discovery by location; no invites by phone.
- Group chat has the same text hygiene, photo rules and moderation as 1:1.
- Sanctioned members can still leave.
- Group chat retention follows `prune_expired` (see `docs/engineering/DATA_RETENTION.md`).

## 4. Edge cases
- Circle owner banned -> ownership passes by the succession rule.
- Member blocks another member -> pair is hidden from each other within the circle member list.
- Hidden circle with unread chat -> chat closed for all.

## 5. Acceptance criteria
1. A non-member cannot read chat or member list (SQL tests).
2. Owner leaving transfers ownership and deletes empty circles.
3. Admin hide makes a circle invisible to its own members.
4. Unread count increments for others and resets on open.
5. Chat renders without overflow at 360 px in light and dark (e2e).

## 6. Metrics
Circles with 3+ members, weekly active circles, messages per circle, mute rate, reports per 100 circles.

## 7. Not built on purpose
Public discovery by location, invites by phone, free-text topics.

## Unread line
Opening a group chat shows a "New messages" line above the unread messages (from the unread count) and, when scrolled up, a Jump to latest button. Client-only.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
