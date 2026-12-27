# Roadmap, backlog and owner decisions

Version: 1.1   Date: 2026-12-27   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Now/next/later, rejected ideas, owner decisions, tech debt\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: working tree, 2026-12-27 (sections 1, 2 and 5 updated)

## 1. Now (built, needs real-world rollout)
| Item | State |
|---|---|
| All features #70-#79 | Built, tested in demo mode and local Postgres |
| Screen improvements | [IDEAS](IDEAS.md): 50 build-ready items, in order |
| New capabilities | [FEATURES_101](FEATURES_101.md) |
| Migrations 20261124 onward | Written, **not applied** to the live database |
| Android build with push | Code ready; Firebase and store setup are owner actions |

## 2. Next (0-3 months after launch)
| Priority | Item | Why |
|---|---|---|
| P0 | Real-backend staging run (test T-01), restore drill, uptime alert to phone | Production readiness |
| P0 | Two trained moderators and response SLA | Safety |
| done | Per-campus moderators and admin scope (built, not applied) | Needed before campus #2 |
| P1 | Per-campus USN regex, roster and legal text | Needed before campus #2 |
| done | Notification preferences per type (device-local pop-up switches) | Reduce noise |
| partly done | Hindi/Kannada UI: main screens only (tab bar, Circles switch, Find, chat box, Go live, dashboard, profile headings, Circles/Events page titles and buttons, club page headings, Activity page and dashboard search/activity links); remaining strings need extraction and native-speaker review | Inclusion |
| done | Report a single message from the chat (flag in the reaction bar) | Safety UX |
| done | Event reminders (in-app "Happening soon" card) | Utility |

## 3. Later (3-12 months)
- Optional stored meet-up reminders (only if counsel and a monitored response process exist).
- Club admin tools: multiple hosts. (Announcement posts shipped: CIR-11.)
- Alumni mentors (separate verification path).
- Accessibility audit by an external reviewer; screen-reader user testing.
- iOS app (Capacitor iOS project exists; needs Apple developer account).

## 4. Explicitly rejected
Ads, payments, ticketing, location history, algorithmic feed, public profiles, e-mail/SMS marketing, referral rewards, ML ranking.

## 5. Owner decisions pending
| # | Decision | Owner | Needed by |
|---|---|---|---|
| D1 | Say "apply it" for migrations 20261124 onward | Vikas | before launch |
| D2 | Chat retention period (default proposal 365 days) | Vikas + counsel | before launch |
| D3 | Campus security contact to name in the safety page | Vikas / college | before launch |
| D4 | Stored meet-up reminders: yes or no | Vikas + counsel | later |
| D5 | Named moderators (Vishwas, Yogesh) and SLA | Vikas | before launch |
| D6 | Counsel review items marked `[Counsel]` | Counsel | before launch |
| D7 | Licence choice for the code | Vikas | any time |
| D8 | Second campus: legal text, data region, moderators | Vikas | campus #2 |
| D9 | Vishnu's consent (named in owner list) | Vikas | before launch |

## 6. Technical debt and risks
- Map is polled (no Realtime on presence by design); blocked/ghosted users can remain visible up to about 60 seconds.
- Sign-up errors from the DB trigger are generic by design.
- 15 dev-only dependency advisories accepted (`docs/SECURITY_ACCEPTED_RISKS.md`).
- Several e2e specs are timing-sensitive under full-suite load (they pass alone); CI now shards them 4 ways with one retry.
- Demo backend must mirror RPC rules by hand; SQL tests are the authority.

## 7. Release train
Weekly small releases after launch: `npm run verify`, `npm run test:sql`, selected e2e, `bash scripts/ops/deploy.sh`, health check, watch Insights errors for 24 h.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-27 | product scout | Linked IDEAS and FEATURES_101; migration range no longer fixed at 20261225 |
