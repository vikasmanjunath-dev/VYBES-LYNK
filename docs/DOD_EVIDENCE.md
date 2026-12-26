# Definition of done: evidence
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: owner, approver   Answers: Which boxes are ticked, with what proof?\
Classification: internal\
Source of truth: test runs recorded in [STATE](STATE.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

A box is ticked only with evidence. "Owner signed" is for the owner alone.

| Area | Built | Automated test | Lint and types | Fresh review | Seen working | Owner signed |
|---|---|---|---|---|---|---|
| Web app | yes | unit and browser, demo mode | `npm run verify` | no | no | no |
| Database | yes | `npm run test:sql`, local | migration lint | no | no (not applied) | no |
| Edge functions | yes | unit tests of core logic | yes | no | no | no |
| Operations scripts | yes | stand-in tests | yes | no | no | no |
| Android shell | yes | none | - | no | no | no |
| Documents | yes | `npm run docs:audit` | - | no | - | no |

## Known limits
No independent reviewer has checked any area.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
