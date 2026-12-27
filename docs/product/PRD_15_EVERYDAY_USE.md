# PRD 15: Everyday use (updates 19-42)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must everyday use do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

| | |
|---|---|
| Status | Built, tested in demo mode, not deployed |
| Data | Device and tab only; no new tables |

## Problem
Students on small phones and weak networks lose their place, their drafts and what they missed.

## Requirements
| ID | Requirement |
|---|---|
| EVR-1 | Activity lists requests, accepts, messages, club notices and event reminders, with a filter. |
| EVR-2 | Chats mark unread messages, count new ones while scrolled up, show day headings and copy a message. |
| EVR-3 | Chats show characters left in the last 100 of 1000. |
| EVR-4 | Offline, sending is paused with an explanation and the text stays in the box. |
| EVR-5 | List search and filters, and non-confession drafts, survive leaving a screen (tab only). |
| EVR-6 | Share link on events, circles and team-ups; the address never carries a check-in code. |
| EVR-7 | `/` opens search; the compact title scrolls to top; the tab title counts what is waiting. |
| EVR-8 | Calendar says Today and Tomorrow and flags overlaps. |
| EVR-9 | Study rooms announce focus/break changes while on screen. |
| EVR-10 | Circles with 9 or more members get a member search (name or branch), over the list already loaded. |
| EVR-11 | In global search, Enter opens the first result once results match the typed text. |
| EVR-12 | The Happening soon card links to the calendar. |
| EVR-13 | Back returns to the same scroll position (in memory only). |
| EVR-14 | Events, Circles, Team-ups and Boards offer Clear filters while a search or filter is on. |
| EVR-15 | A board post in its last day is highlighted (the words "Expires today" carry the meaning, not colour alone). |
| EVR-16 | Both chats can load earlier messages, 50 at a time, without moving what you are reading. |
| EVR-17 | New event, team-up and board drafts survive closing the dialog (tab only); edits start from the saved item. |
| EVR-18 | My connections lists unread chats first and gets a name search from 9 connections. |
| EVR-19 | Inbox shows an error with Retry when part of it fails to load, and writes times in the app language. |
| EVR-20 | The dashboard asks one light question a day (seven rotate by calendar date). Answering adds that interest to the profile, up to the interest limit; it is remembered per account on the device. |

## Privacy
Nothing here leaves the device. Traces are listed under "Data on this device" and cleared on log out.

## Activation nudges (client only, no new data)
- **Say hi** (KR2.3): dashboard card for one connection from the last 7 days with no messages; checks at most 3 chats; "Not now" kept per user for the tab session. e2e `sayhi`.
- **Waiting Nd** (KR2.2): pending requests show days waited from one day on (from `updated_at`), refreshed every minute, oldest first. e2e `requestage`.
- **New connection** (KR2.3): connections accepted in the last 48 h carry a "New connection" line on the dashboard list. e2e `newconn`. A connected person's profile says "Connected today / yesterday / N days ago".
- **New tag** (KR2.3): event and team-up cards under 24 h old (events only while upcoming or live), circle cards under 48 h, show "New" and drop it by themselves. e2e `newtag`.
- **Circle of five** (KR2.4): "N more to fill your circle of five" for 1-4 connections; quiet at 0 and 5+. e2e `circlegoal`.

## Edge cases
Blocked storage: features still work, nothing is remembered. A confession is never stored.

## Acceptance
See `USER_STORIES_AND_ACCEPTANCE.md`; e2e: activity, chatpolish, groupchat, resilience, calendar.

## Metrics
None added: no new tracking.

## Not built
Install prompt (owner decision), server-side read position for group chats.

## Open for review
[Native review] new Hindi and Kannada strings, safety text first.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
