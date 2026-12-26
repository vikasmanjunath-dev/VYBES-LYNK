# PRD 07: Campus events

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must events do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/events` `/events/:id` `/calendar` | **Migrations:** `p4_events`, `event_depth` | **Tests:** p4, e2e `events`, `eventdepth`

## 1. Summary
Any student can post an event; others mark going or interested. Depth features add a waitlist when full, QR check-in, organiser stats, official club pages, calendar export and event group chat.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| EVT-1 | Create: title 4-80, category, start within 90 days (not older than 1 hour), optional end (max 12 h), venue in words up to 80, details 400, optional capacity 2-1000. |
| EVT-2 | RSVP: `going` (capacity-checked) or `interested` (never capped). A full event puts "going" on the waitlist; seats promote the longest-waiting when space opens or capacity grows. |
| EVT-3 | Limits: 3 upcoming hosted events, 5 creates per day, 60 actions per hour. Capacity cannot drop below people already going. |
| EVT-4 | Counts visible to all; each viewer sees up to 3 first names of their OWN connections who are going. Host sees counts only. "Interested" never shown by name. |
| EVT-5 | Check-in: host shows a QR with a check-in code; attendees check in (`EventCheckIn`) while the window is open (`checkin_closed` after). Host sees counts only, never who checked in. |
| EVT-6 | Organiser stats: going, interested, waitlist, checked-in counts. |
| EVT-7 | Host can edit, cancel and restore until the event ends; cancelled events stay visible, marked, to RSVPers until end time. |
| EVT-8 | Calendar page lists my events; `.ics` export (`ics.ts`) adds an event to the phone calendar. |
| EVT-9 | Event group chat for host and people going (see PRD 05). |
| EVT-10 | Reports -> admin Events queue: hide (invisible even to host), restore, dismiss. |
| EVT-12 | Dashboard "Happening soon" card lists events I am going to that are live or start within 3 hours (max 3, countdown text); in-app only, hidden when empty. |
| EVT-11 | Official club events appear under a club circle badge. |

## 3. Privacy
No attendee list for anyone. No location stored (venue is words). RSVP "going" is visible to your connections and the UI says so. Ended events deleted 30 days after end (`prune_expired`).

## 4. Edge cases
- RSVP when blocked by host -> `unavailable`.
- Capacity reduced below going count -> `event_full`/invalid.
- Check-in code wrong -> `invalid_code`.
- Event hidden by moderator while attendees are in chat -> chat closes.

## 5. Acceptance criteria
1. Waitlist promotion occurs in FIFO order when a going user switches to interested.
2. Host cannot learn who is going or who checked in through any RPC.
3. `.ics` file opens in Google/Apple Calendar with correct time zone.
4. Axe and 360 px overflow checks pass.

## 6. Metrics
Events per week, going-to-capacity ratio, check-in rate, waitlist conversion, share of events by clubs.

## 7. Not built on purpose
Ticketing/payments, recurring events, map pins for events, reminder push (in-app only).

## Calendar
Days read Today and Tomorrow, and events that overlap are flagged (no end time counts as one hour). Translated EN/HI/KN.

## Sharing and memory
Share link (share sheet or copy; the address only, never a check-in code). Search and filters are remembered for the tab.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
