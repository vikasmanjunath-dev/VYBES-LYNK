# PRD 15: Everyday use (updates 19-42)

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

## Privacy
Nothing here leaves the device. Traces are listed under "Data on this device" and cleared on log out.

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
