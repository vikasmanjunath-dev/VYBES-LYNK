# Metrics and analytics plan

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: North-star, funnel, KPI dictionary\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Principle:** measure from data the product already holds; collect no third-party analytics. Aggregates only, shown to admins in Insights (`admin_insights`). Any new metric must not add personal tracking.

## North-star
**Weekly connected actions per verified student** = (accepted connections + messages sent + RSVP going + circle joins + study room joins) / verified weekly actives.

## Funnel
| Stage | Definition | Source |
|---|---|---|
| Visit | Sign-up page views | Host logs only (no client tracking) |
| Sign-up | Auth accounts created | `auth.users` |
| Verified | Level `email` or above | `verification_status` |
| Activated | Sent or accepted at least 1 connection within 7 days | `connections` |
| Engaged | 3+ actions in a week | RPC counters |
| Retained | Active in weeks 1, 2 and 4 | presence/touch signals |

## KPI dictionary
| KPI | Formula | Target |
|---|---|---|
| Verified share | verified / all accounts | 85% |
| Request acceptance rate | accepted / (accepted + declined) | 60% |
| Connections per active (day 30) | median accepted connections | 5 |
| Cross-branch connection share | connections across branches / all | 40% |
| Events per week | events created | 8 |
| Event show rate | check-ins / going | 50% |
| Study room utilisation | rooms with 2+ members / rooms | 60% |
| Feed approval time | median confession pending time | under 6 h |
| Report rate | reports / 1,000 active users / week | track, no target |
| First response time | median moderator time to first action | under 24 h |
| Crash-free sessions | 1 - error-fingerprint sessions / sessions | 99.5% |
| Page weight | initial JS gzipped | under 250 KB |

## Admin Insights contents
Counts by day for sign-ups, active users, connections, messages, posts per module, reports, decisions and response times; top client errors with release and route. No names, no message text, no coordinates.

## Experiment policy
No A/B framework. Changes are small and reversible; compare before and after weeks using the KPI dictionary. Any experiment touching safety, privacy or moderation needs owner sign-off.

## Data quality
All numbers come from SQL aggregates; `admin_insights` is tested in p26; client errors are scrubbed and capped at 20 reports/hour per user.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
