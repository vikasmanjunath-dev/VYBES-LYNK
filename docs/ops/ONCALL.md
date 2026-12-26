# On-call sheet (D-02) - fill in before launch

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, operator, moderator   Answers: Who responds, and when?\
Classification: internal\
Source of truth: `scripts/ops/` and the service dashboards; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Nothing here is staffed by the repository. Every `[OWNER]` cell must be a real person or number before you open to students.

| Role | Name | Phone | Backup |
|---|---|---|---|
| Primary on-call (technical) | [OWNER] | [OWNER] | [OWNER] |
| Secondary on-call | [OWNER] | [OWNER] | [OWNER] |
| Moderation lead (see `MODERATION.md`) | [OWNER] | [OWNER] | [OWNER] |
| Privacy contact / grievance officer | [OWNER: name, as published in the Privacy Policy] | [OWNER] | [OWNER] |
| College sponsor / escalation | [OWNER] | [OWNER] | |
| Counsel | [OWNER] | [OWNER] | |

## Hours and response targets (proposal - agree and edit)
| Severity | Example | Acknowledge | First update |
|---|---|---|---|
| SEV1 | app down; data exposed to the wrong people; location shown to someone who must not see it | 15 min, any hour | every 30 min |
| SEV2 | one feature broken (chat, requests, map); health check red but app usable | 1 h in waking hours | every 2 h |
| SEV3 | cosmetic, single user | next working day | when fixed |

## Where alerts arrive
See `UPTIME_ALERTS.md`. The alert must reach **a phone**, not only an inbox.

## Hand-over checklist at the start of each shift
1. Last health run green? (`Actions > healthcheck`).
2. Open reports older than the SLA? (`MODERATION.md`).
3. Anything half-done from the last shift? (write it in the incident log).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
