# Crash and error triage
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: operator   Reader: operator, builder   Answers: A user says it broke: what now?\
Classification: internal\
Source of truth: `src/lib/errors.ts`, moderator area, `BUGS.md`\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

```mermaid
flowchart TD
  r[Report or App errors entry] --> s{Data or safety at risk?}
  s -- yes --> i[Follow INCIDENT_RESPONSE]
  s -- no --> p[Reproduce in demo mode] --> t[Write a failing test] --> f[Fix] --> d[Owner deploys]
```
Safety comes first; everything else starts with a reproduction.

| Severity | Meaning | Answer within (PROPOSED) |
|---|---|---|
| S1 | data exposed, safety control broken | at once |
| S2 | a main action fails for many | 1 day |
| S3 | a feature misbehaves with a way round | 1 week |
| S4 | cosmetic | when convenient |

## Where to look
1. Moderator area, App errors (no user ids). 2. Provider logs for the database and hosting. 3. The error code in [ERROR_CODES](../reference/ERROR_CODES.md). 4. [TROUBLESHOOTING](../engineering/TROUBLESHOOTING.md).

## Record
Each defect goes in `BUGS.md`: how to repeat it, cause, fix and the test that failed first.

## Known limits
No crash reporting from the native shell; no alert when errors rise.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
