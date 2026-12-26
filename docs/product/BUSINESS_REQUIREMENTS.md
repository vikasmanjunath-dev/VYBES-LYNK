# Business requirements
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: owner, mentor, sponsor   Answers: Why does this product exist and what must it achieve?\
Classification: internal\
Source of truth: `goals.md` for targets; [PRD_00](PRD_00_MASTER.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

## Why
Students meet mostly their class, branch and corridor. Open social apps are not limited to verified students. This is an assumption to test with students, not a measured fact.

## Business objectives
| ID | Objective | Success measure | State |
|---|---|---|---|
| BR-01 | Give verified students a safe way to find people across branches | accepted connections per active user in the pilot | NOT MEASURED |
| BR-02 | Turn online contact into campus activity | weekly connected students | NOT MEASURED |
| BR-03 | Keep the campus community safe | first response to a person report | NOT MEASURED |
| BR-04 | Run within a student budget | monthly infrastructure cost | NOT MEASURED |
| BR-05 | Respect privacy by design | location off by default; export and deletion available | Built |

Targets, dates and stop rules live in `goals.md` at the repository root and are not repeated here.

## Stakeholders
| Who | Needs | Owes |
|---|---|---|
| Student | find people, control what is seen | accurate profile, respectful use |
| Club organiser | reach members, run events | accurate event details |
| Moderator | clear queue, evidence, history | timely decisions |
| College | safety, a named contact | written permission and a roster `[UNKNOWN: will the college give both -> owner]` |
| Owner | low cost, low risk | legal review, operations |

## Principles
1. Verified campus only. 2. Sharing is opt-in. 3. No ranked feed, ads or location history. 4. Limits are enforced in the database. 5. Deletion means deletion.

## Out of scope
Ads, payments, public profiles, algorithmic ranking, AI features. See PRD_00 section 2.

## Known limits
No student research or market data has been collected.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
