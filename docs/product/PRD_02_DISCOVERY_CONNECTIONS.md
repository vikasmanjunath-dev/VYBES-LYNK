# PRD 02: Discovery and connections

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must discovery and connections do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/find` `/dashboard` `/u/:id` | **Migrations:** init, g2, `p2_vibe_match`, `p6_trust`, `saved_searches`, `vibe_results` | **Tests:** p2, p6, e2e `discovery`, `match`, `flow`

## 1. Summary
Find students by name, USN, branch, course, year, age, interests and vibes; get suggestions with plain reasons; connect through a request-accept flow; see mutual connections; save searches; take the vibe quiz.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| DIS-1 | People search by text (name or exact USN match via hash) and filters: branch, course, year, age range, interests, vibes. Results paginated; sorted by activity then name. |
| DIS-2 | Search budget per user per hour (calls and rows) with an offset cap of 300 to slow scraping; limits are config keys. |
| DIS-3 | Saved searches synced across devices (stored per user, RPC-only). |
| DIS-4 | "For you" suggestions (`suggested_people`): ranks by shared interests (3 each, max 5), vibes (2, max 3), shared active circles (4, max 3), mutual connections (3, max 3), same year (+1), cross-branch nudge (+2). Only returns people with something actually shared. 20 rows per call, 60 deep, 120 calls/hour. |
| DIS-5 | Suggestion cards carry "why" chips built from shared facts only. "Not now" is remembered on device (200 most recent), not on the server. |
| DIS-6 | Connection request state machine: none -> pending -> accepted | declined | cancelled; no self-requests; no duplicate pairs; 24 h cooldown for the requester after a decline; 20 requests/hour counted under an advisory lock. |
| DIS-7 | Accept, decline, cancel, unconnect. Unconnect and block remove chat history. |
| DIS-8 | Profile page (`/u/:id`) shows what the viewer may see; "Mutual connections" lists up to 3 first names and a count (300 lookups/hour). |
| DIS-12 | Recent searches in Find: last 5 name queries kept on this device only (never a USN), one tap to reuse, Clear to wipe. |
| DIS-13 | Find keeps its filters and query when you open a profile and come back (this tab only; wiped on log out). Chat and group-chat drafts are kept the same way. |
| DIS-14 | `/search`: one box over people, circles, events and teamups (min 2 letters, 5 per group, each group is its own request so one failure hides nothing); reached from the dashboard; the term lives in `?q=`. No new RPCs: it reuses the four list/search calls and their rate limits. |
| DIS-9 | Contact sharing: after acceptance each person can see only the contact fields the other switched on (`get_connection_contacts`). |
| DIS-10 | Vibe quiz stores only the top vibe (archetype) and runner-up on the profile, visible to anyone not blocked or sanctioned. |
| DIS-11 | Dashboard lists incoming requests, connections (with Message links), "Your week" digest and the daily prompt. |
| DIS-12 | A connection's profile page says how long you have been connected (today, yesterday, N days). |

## 3. Rules
- Suggestions never show: self, blocked pairs, suspended/banned people, anyone with any prior connection row (including declined).
- Hidden ages never match age filters.
- Everything shown is already visible to the viewer via the profile.

## 4. Privacy
Suggestions store nothing server-side. Mutual connections reveal that you and the other person share a friend (documented in the privacy policy; counsel to confirm).

## 5. Edge cases
- Race: both users send a request at once -> `incoming_pending`, UI nudges to accept.
- Receiver deleted account mid-send -> `unavailable`.
- Search offset above cap -> empty page.
- Restricted (sanctioned) viewer -> search refused.

## 6. Acceptance criteria
1. All state x action pairs in `requestMachine` pass unit tests; SQL tests prove the server mirrors them.
2. A user exceeding 20 requests in an hour gets `rate_limited`.
3. A blocked user never appears in search, suggestions, map or mutual lists.
4. A declined requester cannot re-send for 24 h; the receiver can still initiate.

## 7. Metrics
Requests per active user, acceptance rate, time to first accepted request, suggestion click-through, share of connections cross-branch.

## 8. Not built on purpose
Opaque compatibility score, ranking by gender/age/looks, ML model, bulk invite by phone number.

## Shortcuts
`/` opens global search. The browser tab title counts waiting requests and unread messages.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
