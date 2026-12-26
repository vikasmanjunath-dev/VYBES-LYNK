# Roles and permissions
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: engineering   Reader: builder, security reviewer   Answers: Who may do what?\
Classification: internal\
Source of truth: database functions; per-function detail in [ACCESS_CATALOG](../reference/ACCESS_CATALOG.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

| Action | Signed out | Terms not accepted | Student | Suspended or banned | Campus moderator | Super moderator |
|---|---|---|---|---|---|---|
| Sign up, log in | yes | - | - | log in only | - | - |
| Complete onboarding | no | yes | - | no | - | - |
| Find, connect, chat | no | no | yes | no | yes, as a student | yes, as a student |
| Share location | no | no | yes | no | as a student | as a student |
| Create circles, events, posts | no | no | yes, within limits | no | as a student | as a student |
| Appeal | no | no | no (nothing to appeal) | yes | - | - |
| Block, export, delete account | no | database allows; no screen | yes | export and delete on the restricted screen; block by database only | yes | yes |
| Handle reports and verification | no | no | no | no | own campus | all campuses |
| Read error reports, import roster | no | no | no | no | no | yes |

## Ownership roles inside a group
A circle owner or moderator, an event host and a team-up author manage their own group only. A moderator with campus scope can manage groups owned by people of that campus.

## Notes
The table summarises; the functions decide. A moderator cannot sanction themselves or another moderator. Looking up the author of an anonymous post or an ID photo is logged.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
