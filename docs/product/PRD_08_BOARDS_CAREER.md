# PRD 08: Boards, career boards and rides

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must boards and career do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Route:** `/boards` | **Migrations:** `p8_boards_reactions`, `board_kinds`, `board_depth`, `career_boards` | **Tests:** p8, p24, e2e `boards`

## 1. Summary
Short expiring posts for campus life and careers. No reply box and no contact fields: people reach the author via profile and Connect, so blocks, ghost mode and rate limits keep applying.

## 2. Kinds

| Group | Kinds |
|---|---|
| Campus | lost, found (with photo), ride_offer, ride_need, notes (upvotes), study_now, canteen_split, skill_swap |
| Mentoring | mentor_offer (year 3+), mentor_ask |
| Career | internship (an opening), referral, interview (experience), seeking (looking for internship) |

## 3. Functional requirements

| ID | Requirement |
|---|---|
| BRD-1 | Create: title, details, optional place, subject (free text up to 30 where applicable), optional date for rides; default expiry 7 days, up to 30. |
| BRD-2 | Limits (`private.board_limit`): 3 open posts, 5 creates per day, 60 actions per hour, 120 reactions per hour, mentor minimum year 3. |
| BRD-3 | Lost/found posts accept one photo (private `board-media` bucket, JPEG 1.5 MB, recompressed on phone; readable by anyone who may see the post via 1-hour signed links; deleted with the post). |
| BRD-4 | Notes support upvotes (counts only; nobody learns who voted; not your own note). |
| BRD-5 | Career kinds: no links, handles, e-mail or phone numbers (`contact_info`); pay-to-apply wording rejected (`scam_risk`); openings (`internship`) require a verified student or moderator (`verify_first`). A career safety note is shown in the composer. |
| BRD-6 | Rides: composer safety note (meet in public on campus, tell a friend, no phone numbers). No rider matching, fares or tracking. |
| BRD-7 | Mentor matches by branch and subject (see PRD 06). |
| BRD-8 | Report, hide and restore like other queues; hidden posts vanish for all including the author. |
| BRD-9 | Message reactions share the same reaction keys (PRD 04). |

## 4. Edge cases
- Post with date outside window -> `invalid_board_post`.
- Open posts at cap -> `board_limit`.
- Career post containing `upi` is allowed (regex avoids fintech false positives); "registration fee" is not.

## 5. Acceptance criteria
1. A career post with a phone number or "pay to apply" is refused on both client and server.
2. Unverified user cannot post an internship opening; admin can.
3. Post and photo vanish together at expiry (storage purge).
4. Boards page passes axe in light and dark.

## 6. Metrics
Posts per kind, expiry vs removal rate, report rate, internship posts by verified users, connect requests from board views.

## 7. Open decisions
Counsel confirmation of ride wording and whether a ride-sharing disclaimer is needed (`docs/OWNER_ACTIONS.md`).

## Memory
Board search and filters are remembered for the tab and cleared on log out.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
