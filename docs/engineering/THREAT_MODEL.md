# Threat model
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: engineering   Reader: security reviewer, builder   Answers: What can go wrong, what stops it and what is left?\
Classification: internal\
Source of truth: `supabase/migrations/`, `vercel.json`; rules in [ACCESS_CATALOG](../reference/ACCESS_CATALOG.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

Not a penetration test. Controls are checked on a local database, not on the live project.

## Trust boundaries
```mermaid
flowchart LR
  A[Untrusted: browser, Android app] -->|token| B[Database functions and row rules]
  A -->|signed policy| S[(Storage)]
  B --> D[(Public and private tables)]
  W[Edge functions with service key] --> D
```
Everything from the client is untrusted; the database decides.

## Assets
Identity and roster, location, private messages, ID photos, reports and moderator notes, push tokens.

## Threats
| ID | Threat | Control | Evidence | Residual |
|---|---|---|---|---|
| TH-01 | Outsider signs up | allowed domains, USN pattern, roster mode | SQL tests | roster not loaded |
| TH-02 | Direct table writes | function-only tables, row rules | access catalogue | live audit not run |
| TH-03 | Stalking by location | sharing off by default, coarse for strangers, ghost mode, expiry | SQL tests | a connection sees a precise position while shared |
| TH-04 | Suspended account keeps reading | caller checks, table rules (migration 20261219) | `supabase/tests/p36.sql` | not applied to live |
| TH-05 | Harassment by message | block, report message, moderation | SQL and browser tests | depends on moderators |
| TH-06 | Anonymous post abuse | feed off by default, pre-check, logged reveal | `p36.sql`, feed tests | applies only if opened |
| TH-07 | Moderator abuse | campus scope, logged reveals and photo views | SQL tests | super moderator sees all |
| TH-08 | Spam and scraping | per-hour limits, paging caps | SQL tests | no network-level limit |
| TH-09 | Leaked secret in the repository | ignored local files, scan before first push | scan of 2026-12-25 | a password was once pasted in chat: rotate it |
| TH-10 | Script injection | React escaping, strict content security policy | `vercel.json`, header check | not tested by a third party |
| TH-11 | Data loss | manual encrypted dumps | scripts exist | no live dump taken; the dump omits photos and the USN pepper in Vault |
| TH-12 | Push to the wrong person | sign-out removes the token; none queued for restricted accounts; unused tokens pruned after 90 days | `pushSignOut.test.ts`, `p36.sql` | a session that expires, or an offline sign-out, keeps the token until the next sign-in on that phone; real devices NOT VERIFIED |

## Known limits
No external review, dependency audit policy or device-theft analysis.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
