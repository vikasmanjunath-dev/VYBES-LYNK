# Security model and threat analysis

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Controls, STRIDE, limitations\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

## 1. Trust boundaries
1. Browser/app (untrusted) -> Supabase API (anon key is public by design).
2. Authenticated student -> data of other students (RLS and RPC rules).
3. Student -> moderator functions (`is_admin`).
4. App -> private schema, Storage private buckets, Edge Functions (secrets).

## 2. Assets
Student identities (USN, e-mail), location, chat content, ID photos, moderation records, confession authorship, device tokens.

## 3. Controls summary

| Concern | Control |
|---|---|
| AuthN | Supabase Auth (e-mail confirm ON, Google); domain allow-list in trigger; 18+; roster binding |
| AuthZ | RLS on all tables; RPC-only for most; `assert_active`; `is_restricted`; `is_admin` |
| Input | `clean_text`, length checks, `feed_unsafe`, `career_scam`, regex USN; client mirrors |
| Abuse | `circle_throttle` per action; request limiter under advisory lock; search budgets and offset cap; new-account 24 h rule |
| Privacy | Location off by default, coarse view for strangers, no history; contact fields opt-in; export/delete |
| Storage | Private buckets with membership policies, JPEG recompression, signed URLs, purge queue |
| Secrets | USN pepper in Vault; no service-role key in repo; `deploy.env` never shipped |
| Transport | HTTPS, HSTS, CSP generated from env (`csp:apply`/`csp:check`), frame/referrer rules |
| Supply chain | Dependabot weekly grouped; licence check; accepted risks documented; no auto-merge |
| Audit | Logs for ID photo opens, confession reveals, admin actions; `remote_audit.sql` checks live grants |
| Ops | Health check every 15 min; backups and restore drill; incident response doc |

## 4. STRIDE table

| Threat | Example | Mitigation | Residual risk |
|---|---|---|---|
| Spoofing | Impersonating a student | Domain + roster + ID photo; unverified mark | Shared mailbox abuse; low |
| Tampering | Edit another's profile via API | No direct UPDATE; RPC-only | Low |
| Repudiation | Moderator abuse | Logged opens/reveals; admin actions recorded | Moderator trust |
| Information disclosure | Location leak, scraping | Coarse grid, budgets, no presence Realtime | Determined insider scrape slowed, not stopped |
| Denial of service | Request or chat spam | Throttles, rate limits, new-account gates | Platform-level DDoS handled by Supabase/Vercel |
| Elevation | Student calls admin RPC | `is_admin` checks; tests that non-admins get `forbidden` | Low |

## 5. Abuse cases handled
Stalking via map; mass friend-request spam; scraping directory; fake internship scams; confession harassment; chat photo abuse; ban evasion with new e-mail (USN hash); injection with bidi/zero-width characters; teleport spoofing of location.

## 6. Known limitations (accepted)
- Browsers cannot send heartbeats in background (intentional).
- Block/ghost changes may take up to about 60 s to disappear from another viewer's map snapshot.
- 15 dev-only advisories in build tooling (shipped code has none).
- The sandbox could not run against real Supabase; storage policies were verified only against a local shim.

## 7. Security testing
SQL suites assert privileges and RLS (`remote_audit.sql` allow-list); mutation runners for SQL and TypeScript (`scripts/mutation/`); e2e CSP check; axe; header verification script against a live URL.

## 8. Incident handling
`docs/ops/INCIDENT_RESPONSE.md`: detect (health, Insights errors), contain (suspend/ban, feature flags via config, rotate keys), eradicate, notify (counsel decides on notices), review. Key rotation checklist in `RUNBOOK.md`.

## 9. Moderator scope
Elevation across campuses is blocked in SQL (`admin_can_user`/`admin_can`/`is_super_admin`), proven by `p31`-`p33`, with a guard against new unscoped checks. Built, not applied to live. The demo backend has one campus and does not model scope.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
