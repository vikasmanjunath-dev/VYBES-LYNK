# PRD 04: One-to-one chat, photos, reactions and meet-up safety share

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must chat do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/chat/:id` `/inbox` | **Migrations:** init, g3, `p8_boards_reactions` (reactions), `photo_messages` | **Tests:** chat SQL, e2e `flow`, `meetup`

## 1. Summary
Connected students can message each other, send compressed photos and react to messages. A shield button in the chat header composes a plain-text safety note the student sends through their own messaging app.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| CHT-1 | Chat exists only between accepted, unblocked connections. Messages readable only by the two people (RLS); written only via `send_message`. |
| CHT-2 | Message length 1-1000 characters after text hygiene; 30 messages per minute per sender. |
| CHT-3 | Realtime sends a signal (not content) so the other phone fetches new messages; unread badge on the Inbox/Dashboard. |
| CHT-4 | Photo messages: JPEG only, recompressed on the phone (metadata stripped), max 1.5 MB, 10 per hour, only from accounts older than 24 h. Stored in private bucket `chat-media` at `dm/<connection>/<uploader>/<random>.jpg`; read through signed links; placeholder text while loading. |
| CHT-5 | Reactions: five fixed keys (like, love, haha, wow, thanks), one per person per message, stored by key; 120/hour; tap a message to react; tap own reaction to remove. |
| CHT-6 | Icebreakers: three opening lines built from shared interests/vibes shown in an empty chat; tap fills the box; nothing auto-sends. |
| CHT-7 | Retention: messages older than `chat_retention_days` (proposal 365; null = until deletion) are pruned daily. Unconnect, block or account deletion remove history. |
| CHT-8 | Meet-up safety share (shield button): student writes the place in words, picks a "back by" window (30 min, 1 h, 2 h, 3 h, 6 h) and sees a preview; "Share note" uses `navigator.share` or copies to clipboard; "Share I am safe" sends a short arrival note. |
| CHT-9 | The note contains the other student's first name only, the place, the return time and "please call me"; no phone, USN, e-mail or surname. Place text refuses links, handles, 10-digit numbers, 6+ digit runs and USN patterns. |
| CHT-10 | The app does not store the note, track location, remind or contact anyone. It says so in the dialog. 3 notes per day (browser-side courtesy limit). |
| CHT-14 | Day headings (Today, Yesterday, date) and Copy on a message in both chats. |
| CHT-13 | Both chats show characters left in the last 100 of the 1000 limit. |
| CHT-12 | Opening a chat shows a "New messages" line above the oldest unread message and scrolls to it; when scrolled up, a Jump to latest button returns to the end. |
| CHT-11 | Quiet hours (device-only) mute in-app pop-ups inside a daily window; lists and badges keep updating. |

## 3. Safety
- Report one message from the other person (flag in the reaction bar; `report_message` quotes up to 200 chars into the report so moderators keep it after an unconnect) or report the person from the chat menu; moderators may open chat photos for a report (logged).
- Restricted users cannot message; blocked pairs cannot see history.
- Text hygiene removes bidi/zero-width characters so names and messages cannot be spoofed.

## 4. Edge cases
- Other person deletes account -> chat disappears.
- Photo upload offline -> error toast, nothing sent.
- `navigator.share` unavailable -> clipboard copy; clipboard blocked -> select-and-copy message.
- User cancels the share sheet (AbortError) -> silent.

## 5. Acceptance criteria
1. Unconnected users cannot read or write messages even with a direct API call.
2. A reaction from a non-connected user is rejected.
3. Meet-up note never contains the surname or any digit run from a rejected place; unit tests in `meetup.test.ts`.
4. e2e `meetup.spec.ts` passes in light and dark with axe.

## 6. Metrics
Messages per connection in week 1, share of connections with at least one message, photo share rate, report rate per 1,000 messages, meet-up notes shared (client-side only, not collected).

## 7. Open decisions
Chat retention period; counsel view on naming the other student in the note; campus security contact; stored "are you safe?" reminders (explicitly not built).

## Languages
Chat screens are in EN/HI/KN [native review needed].

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
