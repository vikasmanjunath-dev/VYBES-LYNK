# VYBES LYNK documentation index

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: Where is each document?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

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
| `IDEAS.md` | Build-ready improvements to existing screens |
| `FEATURES_101.md` | New capabilities backlog |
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

## Truth and evidence (added 2026-12-20)
`STATE.md` (counts, environments), `NOT_MEASURED.md` (claims register), `TRACEABILITY.md` (module to tests), `reports/RUN_2026-12-20.md` (latest doc audit). Check links and secrets with `python3 tools/docs_check.py`.

## Added 2026-12-25
| Question | Document |
|---|---|
| Why the product exists | `product/BUSINESS_REQUIREMENTS.md`, `product/PITCH.md` |
| Every numbered requirement | `reference/REQUIREMENTS.md` (generated) |
| Every screen and its calls | `reference/SCREENS.md` (generated), `product/UX_GUIDE.md` |
| Every tunable number | `reference/PARAMETERS.md` (generated) |
| Who can call or read what | `reference/ACCESS_CATALOG.md` (generated), `engineering/THREAT_MODEL.md` |
| Quality targets | `engineering/NFR.md` |
| Is it ready | `SHIP_READINESS.md`, `STORY_STATUS.md`, `DOD_EVIDENCE.md`, `TASK_QUEUE.md` |
| Running it | `ops/OBSERVABILITY.md`, `ops/BACKUP_AND_DR.md`, `REVIEW_CHECKLIST.md` |
| Data protection | `legal/DPDP_CONTROL_MAP.md` (not legal advice) |
| Joining the work | `ONBOARDING.md`, `DELIVERY.md` |
| Using the app | `product/USER_GUIDE.md` |
| Release history | `../CHANGELOG.md` |
| Rate limits, refresh timings, API file | `reference/RATE_LIMITS.md`, `reference/LIVE_REFRESH.md`, `reference/openapi.yaml` (generated) |
| Offline behaviour, roles | `engineering/OFFLINE_AND_SYNC.md`, `engineering/PERMISSION_MATRIX.md` |
| Devices, permissions and store sheet | `testing/DEVICE_AND_BROWSER_MATRIX.md`, `product/PERMISSIONS_AND_STORE.md` |
| Errors, demo | `ops/CRASH_TRIAGE.md`, `product/DEMO_SCRIPT.md` |
| Secret patterns for the leak audit | `LEAK_TERMS.txt` |

## Planning
`plan.md` (next batches), `tracker.md` (status), `updates-ledger.txt` (changed files) at the root.

## Reading paths
- **New developer:** README -> ARCHITECTURE -> FRONTEND_GUIDE -> API_CONVENTIONS -> HOW_TO_ADD_A_FEATURE -> TESTING_STRATEGY.
- **Product/owner:** PRD_00_MASTER -> ROADMAP_AND_BACKLOG -> OWNER_ACTIONS -> GO_TO_MARKET.
- **Moderator:** MODERATOR_HANDBOOK -> ops/MODERATION -> INCIDENT_RESPONSE.
- **Counsel:** legal/COUNSEL_BRIEF -> DATA_MAP -> engineering/DATA_RETENTION -> PRD_12.
- **Investor/mentor demo:** PRD_00_MASTER -> PERSONAS_AND_JOURNEYS -> METRICS -> live app.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Indexed the new documents |
