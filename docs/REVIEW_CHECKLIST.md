# Review checklist for sensitive changes
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: builder, owner   Answers: What must be checked before a risky change ships?\
Classification: internal\
Source of truth: [SECURITY_MODEL](engineering/SECURITY_MODEL.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](STATE.md)

Sensitive: sign-in, access rules, consent, location, deletion, moderation, anything run on live data.

| Check | Builder | Owner |
|---|---|---|
| New function calls `private.assert_active()` or is listed in `p36.sql` | [ ] | [ ] |
| New table has row security and no direct grants | [ ] | [ ] |
| Forward file, rollback file and SQL test exist | [ ] | [ ] |
| Limit enforced in SQL, not only in the client | [ ] | [ ] |
| Export and account deletion include the new data | [ ] | [ ] |
| No personal data in logs, push text or error reports | [ ] | [ ] |
| Demo backend follows the same rule | [ ] | [ ] |
| Text exists in all three languages; consent text approved | [ ] | [ ] |
| Backup taken before applying | [ ] | [ ] |
| Previous client still works against the new database | [ ] | [ ] |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
