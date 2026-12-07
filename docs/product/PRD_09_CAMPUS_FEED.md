# PRD 09: Campus feed (stories, confessions, polls)

**Route:** `/feed` | **Migration:** `campus_feed` | **Tests:** feed SQL, `feed.test.ts`, e2e `feed`

## 1. Summary
A light feed for campus voice: 24-hour text stories, anonymous but pre-moderated confessions, and short polls. It is deliberately small: no comments, no follower counts.

## 2. Functional requirements

| ID | Requirement |
|---|---|
| FED-1 | Stories: text, expire after 24 hours. Posting limit 10 per day. |
| FED-2 | Polls: 2-4 options, run 1, 3 or 7 days; one vote per person (`already_voted`); results shown after voting or at expiry; authors cannot vote on their own. Limit 5 per day. |
| FED-3 | Confessions: anonymous to students and to the API; created as `pending`; shown only after a moderator approves (then live for 7 days); limit 2 per day. |
| FED-4 | No links, @handles, e-mail addresses or phone numbers in any post (`contact_info`); client mirror `feedUnsafe`. |
| FED-5 | Accounts must be 24 hours old to post (`too_new`). |
| FED-6 | Report any post; reports counted per reporter per hour; admin Feed tab lists pending confessions and reports; actions: approve, reject, remove, dismiss. |
| FED-7 | Confession author look-up: moderator only, for a REPORTED confession, with a written reason; every look-up is logged in `private.confession_reveals`. |
| FED-8 | Authors see their own pending/rejected posts for 2 days with status; others see only active posts. |
| FED-9 | Feed data is part of the data export (`feed_posts`, `feed_votes`). |
| FED-10 | Retention: posts deleted 3 days after expiry unless reported; reported posts kept up to 30 days. |

## 3. Safety
Pre-moderation for confessions, throttles on every action (`feed_act` 120/hour), scrubbed text, block pairs hide posts. Counsel review required for the look-up feature.

## 4. Edge cases
- Poll closes while user votes -> `unavailable`.
- Moderator approves after author deletes account -> post removed with the account.
- Confession pending for days -> author sees status until it ages out.

## 5. Acceptance criteria
1. A confession never appears to any student before approval.
2. The author of a confession cannot be determined by any non-moderator call.
3. Each look-up writes one log row with the reason.
4. Polls hide counts until viewer voted, authored or the poll expired.

## 6. Metrics
Posts per day by kind, approval rate and median approval time, poll participation, report rate, look-ups per month.

## 7. Not built on purpose
Comments, reposts, follower graphs, algorithmic ranking.

## Drafts
Story text and poll questions survive closing the composer (this tab only). Confessions are never stored on the device.
