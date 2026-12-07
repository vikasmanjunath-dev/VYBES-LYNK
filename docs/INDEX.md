# VYBES LYNK documentation index

Start here. Everything is Markdown in this folder; generated references are rebuilt with `npm run docs:gen`.

## Product (what and why) - `docs/product/`
| Doc | Purpose |
|---|---|
| `PRD_00_MASTER.md` | Vision, goals, scope, principles, risks, release strategy |
| `PERSONAS_AND_JOURNEYS.md` | Who the users are and their key journeys |
| `PRD_01` ... `PRD_15` | One PRD per module: accounts, discovery, map, chat, circles, team-ups/study, events, boards/career, feed, profile, safety, privacy, multi-campus/monitoring, mobile/push, everyday use |
| `USER_STORIES_AND_ACCEPTANCE.md` | Given/When/Then stories across modules |
| `METRICS_AND_ANALYTICS.md` | North-star, funnel, KPI dictionary |
| `ROADMAP_AND_BACKLOG.md` | Now/next/later, rejected ideas, owner decisions, tech debt |
| `GO_TO_MARKET_CAMPUS_LAUNCH.md` | Positioning, phases, channels, checklist |
| `MODERATOR_HANDBOOK.md` | How moderators work the queues |
| `FAQ_STUDENTS.md` | Student-facing answers |
| `GLOSSARY.md` | Terms |

## Engineering (how) - `docs/engineering/`
| Doc | Purpose |
|---|---|
| `ARCHITECTURE.md` | Diagrams, layers, patterns, environments |
| `DATA_MODEL_ERD.md` | Entity diagrams, buckets, conventions |
| `SECURITY_MODEL.md` | Controls, STRIDE, limitations |
| `API_CONVENTIONS.md` | RPC template and rules |
| `FRONTEND_GUIDE.md` | Folder map, patterns, styling |
| `DEMO_MODE_GUIDE.md` | In-browser backend and fidelity rules |
| `TESTING_STRATEGY.md` | Pyramid, commands, conventions, definition of done |
| `CI_CD_AND_RELEASE.md` | Pipelines, deploy, DB releases, rollback |
| `PERFORMANCE_AND_COST.md` | Budgets, techniques, cost drivers |
| `ACCESSIBILITY_AND_DESIGN_SYSTEM.md` | Tokens, components, a11y rules |
| `DATA_RETENTION.md` | Retention per data type |
| `HOW_TO_ADD_A_FEATURE.md` | End-to-end checklist and pitfalls |
| `TROUBLESHOOTING.md` | Symptom to fix table |
| `ADR_INDEX.md` | Decision index (long form in `DECISIONS.md`) |

## Generated reference - `docs/reference/` (do not edit by hand)
`DATABASE.md` (tables and columns), `RPC_REFERENCE.md` (public RPCs and private helpers), `MIGRATIONS.md`, `ROUTES.md`, `ERROR_CODES.md`, `ENV_VARS.md`, `TEST_INVENTORY.md`, `CODE_MAP.md`.

## Operations and legal (existing)
- `docs/ops/`: deploy, moderation, on-call, incident response, push, mobile app, uptime alerts, cost model, campus launch.
- `docs/legal/`: counsel brief, data map, data region, DPIA draft, minors decision.
- `docs/OWNER_ACTIONS.md`, `docs/RELEASE_CHECKLIST.md`, `docs/STAGING.md`, `docs/SECURITY_ACCEPTED_RISKS.md`, `docs/design/P9_DESIGN_NOTES.md`, `docs/audit-evidence/`, `docs/testing/`.
- Root: `README.md`, `DECISIONS.md`, `RUNBOOK.md`, `THIRD_PARTY_NOTICES.md`.

## Planning
`plan.md` (next batches), `tracker.md` (status), `updates-ledger.txt` (changed files) at the root.

## Reading paths
- **New developer:** README -> ARCHITECTURE -> FRONTEND_GUIDE -> API_CONVENTIONS -> HOW_TO_ADD_A_FEATURE -> TESTING_STRATEGY.
- **Product/owner:** PRD_00_MASTER -> ROADMAP_AND_BACKLOG -> OWNER_ACTIONS -> GO_TO_MARKET.
- **Moderator:** MODERATOR_HANDBOOK -> ops/MODERATION -> INCIDENT_RESPONSE.
- **Counsel:** legal/COUNSEL_BRIEF -> DATA_MAP -> engineering/DATA_RETENTION -> PRD_12.
- **Investor/mentor demo:** PRD_00_MASTER -> PERSONAS_AND_JOURNEYS -> METRICS -> live app.
