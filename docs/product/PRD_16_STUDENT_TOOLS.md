# PRD 16: Student tools

Current as of: 2026-12-27

Version: 1.0   Date: 2026-12-27   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: What the student tools do and where their data lives\
Classification: internal

## Summary
Fifty small tools at `/tools` for study, the day, money, commute, career, wellbeing and utilities. Specifications: [FEATURES_SPEC](../engineering/FEATURES_SPEC.md); ideas: [FEATURES_101](FEATURES_101.md).

## Privacy
- Data stays on the device, per account (`vl-my:<uid>:*`). No server call, no new table, nothing shared unless the student presses a share button.
- Sign-out keeps it; the student erases it in Back up and erase, and account deletion erases it.
- The profile data export does not include it; the tools have their own backup file.

## Limits
- Grade, pass-mark and percentage rules are unverified: editable where used and labelled "check your scheme".
- Helplines are only the numbers the Safety page already shows. `[Owner]` verify and approve any others before adding.
- Not built: N-086 to N-090 (need SQL).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-27 | builder | First version |
