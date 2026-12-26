# Offline and sync behaviour
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: engineering   Reader: builder, tester   Answers: What happens when the network is slow, gone or the app is hidden?\
Classification: internal\
Source of truth: `src/hooks/useLiveQuery.ts`, `vite.config.ts`; timings in [LIVE_REFRESH](../reference/LIVE_REFRESH.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

The server holds the truth. The app keeps what it last loaded and asks again; it does not queue writes while offline.

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Idle: no input for a while
  Idle --> Active: input
  Active --> Hidden: tab or app hidden
  Idle --> Hidden
  Hidden --> Active: visible again, refresh now
```
Polling is fast while in use, slow when idle and stops when hidden.

| Behaviour | Rule |
|---|---|
| One request at a time | a live query does not overlap itself |
| Signals | Realtime events on connections, messages and group signals only wake a refresh; content is read through functions |
| Minimum gap | 1000 ms between signal refreshes unless set otherwise |
| First load fails on the network | one silent retry, then an error with Retry |
| Writes offline | fail with a message; nothing is queued |
| Unsent text | chat and form drafts are kept for the browser tab |
| App shell | precached by the service worker; updates itself on the next load |

## Known limits
No offline reading of past chats after a reload. Behaviour on a real phone in the background is NOT VERIFIED.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
