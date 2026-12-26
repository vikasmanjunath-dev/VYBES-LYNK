# Demo script
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: presenter   Answers: How do I show it in eight minutes without surprises?\
Classification: internal\
Source of truth: demo mode; accounts in [DEMO_MODE_GUIDE](../engineering/DEMO_MODE_GUIDE.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

Demo mode only: account data stays in the browser. The map still downloads tiles from the map provider. Start with `VITE_DEMO_MODE=true npm run dev` and a fresh private window.

| Min | Do | Expect | Fallback |
|---|---|---|---|
| 1 | Log in as the student account | dashboard with greeting | reload |
| 2 | Find, open a person, send a request | request shows as sent | pick another person |
| 3 | Map, turn sharing on, accept the prompts | own pin, **only if the laptop is inside the campus boundary**; elsewhere an off-campus message | show the other pins |
| 4 | Open a chat, send a message and a photo | both appear | text only |
| 5 | Circles tab: join a circle, RSVP to an event | counts change | show an already joined circle |
| 6 | Report a profile | confirmation | - |
| 7 | Log in as the moderator account, open the queue | the report is there | - |
| 8 | Show the safety screen and data export | guidance and download | - |

## Say plainly
Not yet piloted; nothing shown proves behaviour on the live service or on a phone. The "Free right now" card needs class hours entered and campus hours, so it may not appear.

## Not verified
This script has not been rehearsed end to end; the browser tests cover the steps separately.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
