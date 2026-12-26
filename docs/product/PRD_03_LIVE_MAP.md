# PRD 03: Live campus map and presence

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must the live map do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Route:** `/map` | **Migrations:** init, g1, g2 (set-based map), `live_timer`, `multi_campus` | **Tests:** p-series map differential tests, e2e `busyareas`, `perf`

## 1. Summary
A Leaflet map (MapTiler tiles) of the campus showing friends and, if permitted, other students who chose to be live. Location is off by default, consent is explicit, and nothing is kept beyond the latest position.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| MAP-1 | First "Go live" shows a consent dialog; consent is recorded server-side (`record_location_consent`) and required by `update_presence`. |
| MAP-2 | While live, the app sends a heartbeat every 30 s (only while the app is open). A person disappears about 3 minutes after the last heartbeat. |
| MAP-3 | Live timer: until I stop, or 15 / 30 / 60 / 120 / 240 minutes. A heartbeat can never extend the timer. |
| MAP-4 | Ghost mode hides me completely while still letting me see others (if allowed). |
| MAP-5 | Visibility setting: connections only (default for new accounts) or everyone. Connections see exact positions; strangers see coordinates on a roughly 100 m grid and a minute-rounded "last seen". |
| MAP-6 | The server rejects positions outside the campus box (`campus_bounds`), rounds to 4 decimals, forces coordinates to NULL when not live or ghost, and sweeps stale rows every 2 minutes when pg_cron is enabled. |
| MAP-7 | Teleport check: a jump over 150 m at more than 20 m/s marks the position unverified for 10 minutes; only connections see it. |
| MAP-8 | Map data via `active_pins(since)` (snapshot or delta, with ids that left). Polled: 20 s visible, 60 s idle, none while hidden; full snapshot at least every 60 s. |
| MAP-9 | Pins: clustering below zoom 17 (me and selected person never cluster); person bottom sheet with detents; 44 px hit areas. |
| MAP-10 | Busy areas: counts per named area (or 3 x 3 compass grid) computed on the device from returned pins; tap to zoom; optional dashed boxes. |
| MAP-11 | People list (screen-reader alternative to the map) is always present. |
| MAP-12 | Layers menu: campus boundary toggle, busy areas, people list. |

## 3. Privacy by construction
- `presence` is readable only by its owner and is not in Realtime; others are served by `private.map_rows`.
- No location history table. Busy-area counts reveal no more than the pins.
- Sanctioned or blocked people vanish for the other side within the 60 s snapshot window (documented limitation).

## 4. Edge cases
- User denies browser geolocation -> clear message, stays off.
- Outside campus -> `invalid_location`.
- App backgrounded -> heartbeat stops, user disappears (intentional).
- Tile provider down -> map shows grey; list remains.

## 5. Acceptance criteria
1. Differential test: old and new map query return identical people for the same viewer.
2. A user switching to Ghost disappears from other viewers within one delta poll.
3. No coordinate is stored for a user who is not live.
4. Map screen has no horizontal overflow at 360 px; axe passes.

## 6. Metrics
Share of users who ever go live, median live session length, pins loaded per poll, map payload bytes.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
