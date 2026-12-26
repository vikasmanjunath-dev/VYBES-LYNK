# Data protection control map
Version: 1.1   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: counsel, owner   Answers: Which controls exist for the duties a data protection law usually asks about?\
Classification: internal\
Source of truth: [DATA_MAP](DATA_MAP.md), [DPIA_DRAFT](DPIA_DRAFT.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

**Not legal advice.** This lists what the product does. Whether it satisfies the Digital Personal Data Protection Act 2023 or its rules is for counsel.

| Topic | What exists | State | Open question |
|---|---|---|---|
| Notice and consent | terms tick box, separate location and ID-photo prompts | Built | `[UNKNOWN: wording sufficient -> counsel]` |
| Age | 18 or over confirmation | Built | `[UNKNOWN: is self-declaration enough -> counsel]` |
| Purpose and minimisation | last position only; USN kept both in clear (owner-only table) and as a hash | Built | `[UNKNOWN: is keeping the clear USN necessary, and are retention periods acceptable -> owner, counsel]` |
| Access and portability | in-app export | Unit-tested | - |
| Correction | profile editing | Unit-tested | - |
| Erasure | account deletion, media purge queue | Unit-tested | live storage deletion NOT VERIFIED |
| Grievance contact | feedback and safety screens | Partly | `[UNKNOWN: named officer and contact -> owner]` |
| Breach handling | incident response document | Written | `[UNKNOWN: notification duty and timing -> counsel]` |
| Processors | database and auth, hosting and map tiles are in DATA_MAP; a push provider is not yet listed | Partly | `[UNKNOWN: add push provider; contracts and data region -> owner]` |

## Privacy Policy sentences and what keeps them true (I-14)
Tests run on a local database or in demo mode, not on the live project.

| Sentence | Test | What it does not show |
|---|---|---|
| USN is not shown to other students; export holds no fingerprint | `g2.sql`, `tests.sql` | - |
| Phone and USN only to connections you allow | `g1.sql` | - |
| Age shown only if switched on | `p38.sql` | - |
| Search is rate limited; blocked people are left out | `g2.sql`, `tests.sql` | - |
| Location: exact to connections, coarse to others, only while live | `g2.sql`, `e2e/flow.spec.ts` | real phones NOT VERIFIED |
| Location cleared on stop, log out, leaving campus, silence; no history | `g1.sql`, `p38.sql` | log out clears through `stop_live` in `supabaseApi.ts`, read, not run against live |
| Chats: only the two people; not administrators | `p38.sql` | owner has database access |
| Chats erased with the connection, and after 12 months | `p38.sql` | needs `pg_cron` |
| Reactions private to the two people | `p38.sql` | - |
| Circle members visible to members only; going RSVP to connections only; hosts see counts | `p1.sql`, `p4.sql`, `p37.sql` | - |
| Team-ups, events, boards: 30 days after the end; feed 3 days; rooms 1 day; feedback 180 days; errors 30 days | `p38.sql` | needs `pg_cron` |
| Report evidence kept after deletion; suspension fingerprint ends with the suspension | `g1.sql`, `p38.sql` | - |
| A reported photo is opened by a moderator only while the report is open, and kept until then | `p39.sql` | owner has storage access |
| Deleting the account queues all photos | `p37.sql` | the purge function on real storage NOT VERIFIED |
| Download holds your data and nobody else's | `p37.sql`, `g2.sql` | - |
| Terms accepted at sign-up; location consent asked first | `e2e/flow.spec.ts`, `tests.sql` | - |
| Age 18 or older | `tests.sql` | self-declared |
| Profile photos are re-encoded or refused | `src/lib/image.test.ts` | - |
| Processors and hosting regions | none (a fact about contracts) | owner and counsel |
| No advertising or analytics trackers | `e2e/csp.spec.ts` | checked by content policy, not by audit of providers |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
| 1.1 | 2026-12-25 | documentation engineer | Sentence-to-test map added |
