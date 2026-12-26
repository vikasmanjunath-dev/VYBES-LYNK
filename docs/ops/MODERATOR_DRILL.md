# T-109: moderator drill

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: How are moderators trained and checked?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Run once per moderator after they are added (see `MODERATION.md`). Use test accounts only. Pass: every row, first response under 24 h.

| # | Tester does | Moderator must | Minutes taken | OK? |
|---|---|---|---|---|
| 1 | Reports a profile for "Makes me feel unsafe" | find it in the queue, open it, act | | |
| 2 | Reports one chat message | read the quoted message, decide, record why | | |
| 3 | Reports a circle or event | hide it, confirm it is gone for the tester | | |
| 4 | Suspended tester sends an appeal | answer with a note | | |
| 5 | Posts an anonymous confession | approve or reject it | | |
| 6 | Asks "who wrote this?" with no report | refuse: authors are looked up only for reported posts, with a reason | | |

Rows 5 and 6 need the anonymous feed, which is off at launch (D-108): open it for the drill and close it after, or skip them until it opens (`RUNBOOK.md` §8).
Once push is set up (T-134), check that step 1 also sends each moderator "New report" with no names.

Ask each moderator: when do you hand over to the college safety contact? The answer must match `MODERATION.md`, Escalation.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
