# PRD 11: Safety, moderation and admin

Version: 1.2   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: What must safety and moderation do?\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Routes:** `/admin` `/safety` | **Migrations:** init, g1, g3, `group_chat_safety` (appeals), per-feature report tables | **Tests:** moderation SQL, e2e `trust`, `flow`, `matrix`

## 1. Summary
Every social feature has block, report and a moderation path. Moderators work from one Admin page with queues for people, verification, appeals, circles, team-ups, events, boards and feed, plus an Insights view.

## 2. Student safety tools

| ID | Requirement |
|---|---|
| SAF-1 | Block: removes any connection, hides both people from each other everywhere (profiles, search, map, requests, circles, events, posts, chat) and is checked inside RLS via `is_blocked_pair`. |
| SAF-2 | Report a person with a category (stalking sorts first); one open report per (reporter, reported); rate limit 10 per hour; shows how many different people reported. |
| SAF-3 | Report outcome visible to reporter as a coarse status (PRO-4). |
| SAF-4 | Safety page `/safety`: plain-language tips, how to report, meet-up advice, link to rules. |
| SAF-5 | Location and visibility controls (PRD 03) and Ghost mode. |
| SAF-6 | Appeals: a sanctioned student can submit an appeal; moderators decide in the Appeals queue. A decision can carry an optional note (300 characters) that the student sees; a verification refusal can carry a reason (200). |
| SAF-7 | A suspended, banned or not-yet-onboarded account cannot read chats, group chats, chat photos or other profiles; blocking, appeal, export and deletion stay available (migration 20261219). |

## 3. Moderator tools

| ID | Requirement |
|---|---|
| MOD-1 | Moderators are rows in `private.admins`; every admin RPC checks `private.is_admin()`; admins cannot be sanctioned through the UI. |
| MOD-2 | Person actions: dismiss, warn (student must acknowledge), suspend (days), ban, remove photo, restore. Sanctions hide the person everywhere and block writes. |
| MOD-3 | Content queues: circles, team-ups, events, boards, feed (hide, restore, dismiss, with internal note). |
| MOD-4 | Verification queue with ID photos (logged opens) and response stats. |
| MOD-5 | Feed queue: approve/reject confessions; reveal author only for a reported confession with written reason (logged). |
| MOD-6 | Insights tab: usage and moderation metrics, client errors (see PRD 13). |
| MOD-7 | Report de-duplication, evidence retention (`report_evidence_retention_days`), ban-evasion hash for banned USNs. |
| MOD-8 | Restricted users cannot edit profile, report, read contacts, upload, search, go live or message, but can delete account, unconnect, block, stop sharing and go ghost. |
| MOD-9 | A new person report queues one push to each moderator in scope, with no names or reason; needs push to be set up (migration 20261221). |

## 4. Service levels (proposal)
First response to stalking or harassment reports within 24 h; others within 72 h; verification within 48 h. See `docs/ops/MODERATION.md`, `ONCALL.md`, `INCIDENT_RESPONSE.md`.

## 5. Acceptance criteria
1. A suspended user disappears from search, map, chat, circles and events for others.
2. Non-admin calling any `admin_*` RPC gets `forbidden`.
3. Every ID-photo open and confession look-up creates a log row.
4. Blocked pairs never share any listing in the full matrix e2e.

## 6. Metrics
Median and p90 first-response times, reports per 1,000 users, actioned share, appeal reversal rate, repeat-offender rate.

## Languages
Block and report dialogs are in EN/HI/KN; report reasons stay in English because moderators read them. [Native review needed]

## Campus scope (built, not applied)
A campus moderator sees and acts only on their own campus; a super admin sees everything. Out-of-scope actions answer like a missing item. See `docs/design/ADMIN_SCOPE_PLAN.md`.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Added SAF-7 |
| 1.2 | 2026-12-25 | documentation engineer | Added MOD-9 |
