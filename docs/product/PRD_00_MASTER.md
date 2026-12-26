# VYBES LYNK: Master Product Requirements Document

Version: 1.1   Date: 2026-12-25   Status: REVIEW\
Owner: product owner   Reader: owner, product, mentor   Answers: Vision, goals, scope, principles, risks, release strategy\
Classification: internal\
Source of truth: product owner decisions; behaviour as built is in the code; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

| | |
|---|---|
| **Product** | VYBES LYNK, a campus social discovery platform |
| **Tagline** | Find your people. Discover your vibe. Build your circle. |
| **Owner** | Vikas Manjunath (product owner) |
| **Launch campus** | DSATM, Udayapura, Bengaluru |
| **Platform** | Mobile-first installable PWA, plus an Android shell (Capacitor 8, `com.vybeslynk.app`) |
| **Version of this document** | 1.0 (November 2026, covers the product as built through update 177) |
| **Status** | Built and tested in demo mode; real-backend rollout awaits owner actions (see section 14) |

## 1. Vision and problem

Students spend years on one campus yet meet only the people in their own class, branch and hostel corridor. Classroom walls decide who becomes a friend, a project partner or a mentor. Existing social apps are too open (strangers, scraping, harassment risk), too broad (not campus-aware) or too heavy (feeds that reward attention, not meeting).

**VYBES LYNK breaks branch and year boundaries inside one verified campus community.** A student can find someone with the same interests, see who is around right now, join a small circle, form a study team, go to an event, and ask a senior for help, with privacy and safety designed in rather than bolted on.

### Product principles
1. **Verified campus only.** A college e-mail and a USN (or an approved ID check) are the entry ticket.
2. **Meeting over scrolling.** Features lead to a real-world connection (connect, chat, circle, event), not endless feed time.
3. **Privacy by construction.** Location off by default; the server decides what each viewer may see; the smallest useful data is stored and most of it expires.
4. **Safety is a feature.** Block, report, moderation queues, appeals and plain-language rules ship together with every social feature.
5. **Honest claims.** The app never implies protection it does not provide (for example, the meet-up note says it does not track or check on anyone).
6. **Gen-Z quality.** Fast, visual, installable, accessible, light and dark.

## 2. Goals and non-goals

### Goals (first 12 months)
- G1. Make a new student able to **find 3 relevant people** in their first session.
- G2. Give every connection a **zero-friction first message** (icebreakers).
- G3. Provide enough **campus utility** (events, boards, study rooms, timetable overlap, mentoring, career boards) that students open the app on a normal day, not only when bored.
- G4. Keep **harm rates low and response times short** through built-in moderation tooling.
- G5. Be **cheap to run** on free or low tiers of Supabase and Vercel for the first campus (see `docs/ops/COST_MODEL.md`).

### Non-goals
- Public (non-campus) social networking, dating positioning, or ranking people by looks, gender or "compatibility %".
- Continuous or background location tracking, location history, or heat maps over time.
- Monetisation, ads, payments, ticketing, ride matching with fares.
- Server-side machine-learning recommendations (nothing to explain or audit).
- E-mail or SMS marketing; referral rewards or leaderboards (they need tracking).

## 3. Users

| Persona | Need | Key features |
|---|---|---|
| First-year newcomer (year 1) | Find friends outside the orientation group | Find, Vibe quiz, suggestions, circles, events |
| Specialist (year 2-3) | Project partners, study teams, internships | Team-ups, study rooms, boards (career) |
| Senior (year 4) | Give back, build reputation | Mentor offers, career boards, events host |
| Club organiser | Fill events and track attendance | Events, waitlist, QR check-in, official circles |
| Moderator | Triage reports quickly and fairly | Admin queues, verification queue, insights |
| Parent/guardian (indirect) | Confidence the app is safe | Safety page, verified-only, no stranger contact |

Detailed personas and journeys: `PERSONAS_AND_JOURNEYS.md`.

## 4. Product map

| Module | PRD | Primary routes |
|---|---|---|
| Accounts, onboarding, verification | `PRD_01_ACCOUNTS_VERIFICATION.md` | `/signup` `/login` `/onboarding` `/profile` |
| Discovery and connections | `PRD_02_DISCOVERY_CONNECTIONS.md` | `/find` `/dashboard` `/u/:id` |
| Live map and presence | `PRD_03_LIVE_MAP.md` | `/map` |
| 1:1 chat | `PRD_04_CHAT.md` | `/chat/:id` `/inbox` |
| Circles and group chat | `PRD_05_CIRCLES_GROUP_CHAT.md` | `/circles` `/circles/:id` |
| Team-ups, study rooms, timetable, mentoring | `PRD_06_TEAMUPS_STUDY.md` | `/teamups` `/study` |
| Events | `PRD_07_EVENTS.md` | `/events` `/calendar` |
| Boards and career | `PRD_08_BOARDS_CAREER.md` | `/boards` |
| Campus feed | `PRD_09_CAMPUS_FEED.md` | `/feed` |
| Profile and engagement | `PRD_10_PROFILE_ENGAGEMENT.md` | `/profile` `/join` |
| Safety and moderation | `PRD_11_SAFETY_MODERATION.md` | `/admin` `/safety` |
| Privacy and compliance | `PRD_12_PRIVACY_COMPLIANCE.md` | `/privacy` `/terms` |
| Multi-campus and monitoring | `PRD_13_MULTI_CAMPUS_MONITORING.md` | `/admin` (Insights) |
| Mobile, PWA, push | `PRD_14_MOBILE_PWA_PUSH.md` | whole app |
| Everyday use (activity, chat comfort, memory) | `PRD_15_EVERYDAY_USE.md` | whole app |

Shell navigation groups Circles, Team-ups, Events, Boards, Study and Feed behind one "Circles" switch (`GroupsSwitch`) so the tab bar stays at four to five items.

## 5. Scope delivered (as built)

The product has 14 modules. Current counts of routes, migrations, tables, server functions and tests are kept in [STATE](../STATE.md) and the [generated references](../reference/); every numbered requirement is listed in [REQUIREMENTS](../reference/REQUIREMENTS.md).

Delivery history (feature IDs used in the build log):
- Foundations: auth, profiles, requests, map, chat, moderation, privacy hardening (audit groups G1-G3).
- P1 circles, P2 vibe match, P3 team-ups, P4 events, P5 busy areas, P6 trust, P7 digest and join poster, P8 boards and reactions.
- #61-#69 verification, group chat, photos, saved searches, vibe results, live timer, event depth, board depth.
- #70 ID-photo verification and response-time stats; #71 badges and share card; #72 feed; #73 study, timetable, mentoring; #74 career boards; #75 multi-campus model; #76 accessibility audit; #77 monitoring; #78 final verification; #79 meet-up safety share.
- Updates 133-149 (find and filter polish, client-side): chat search with highlighting (Escape closes); event and circle start countdowns; circle meet to calendar; event venue map link; events "This week" and "Has space" filters; circles "Has space" filter and "Biggest first" order; Escape clears list search boxes; screen-reader result counts on events and circles; unsent-draft markers on the dashboard, circle cards and event cards; moderators see how long each open report has waited (overdue at 24 h), stalking first then oldest; Insights shows errors against the 200 pilot budget. Filters and ordering act on the loaded page only.
- Updates 150-162 (client-side): result counts, unsent-draft markers, report waiting times, error budget, search highlighting that follows accents and Indian scripts, a moderator card on the dashboard for waiting reports.

## 6. Cross-cutting requirements

### 6.1 Identity and access
- Only accounts with an allowed college e-mail domain can sign up. 18+ only (enforced in the database).
- Unverified accounts are never blocked from the app, but others see a visible "unverified" mark (`VerifyMark`).
- Sanctioned users (warn, suspend, ban) are hidden from others and cannot write; they can still delete their account, unconnect, block and stop sharing.

### 6.2 Privacy
- Every table has Row Level Security. Most social tables are **RPC-only** (no direct reads).
- Location: off by default, consent recorded, coordinates only for live and non-ghost users, rounded, strangers see a coarse grid.
- Contact details (e-mail, phone, USN) are shared only to accepted connections and only the fields the owner switched on.
- Retention table: `docs/engineering/DATA_RETENTION.md`.

### 6.3 Safety
- Block and report on every person and every content type. Moderation queues for people, circles, team-ups, events, boards, feed and verification.
- No links, handles, e-mails or phone numbers in public posts (feed, rooms, boards for career kinds); pattern enforced on server and mirrored on client.
- New accounts (under 24 hours) cannot post confessions, create rooms or upload photos.

### 6.4 Performance and cost
- Initial JS under 250 KB gzipped (budget enforced by `npm run size`), route-level code splitting, set-based map query, delta polling.
- Realtime is used only for "something changed" signals (connections, chat, group signals), never for location.

### 6.5 Accessibility and design
- WCAG 2.1 AA targets: contrast, 44 px touch targets, keyboard and screen-reader support, reduced motion. Axe checks run in e2e in light and dark.

### 6.6 Localisation
- English, Hindi and Kannada UI (partly translated; HI/KN need native review). Indian English time formats (`en-IN`). Indic scripts render untouched.

## 7. Success metrics (summary)
Full definitions: `METRICS_AND_ANALYTICS.md`.

| Area | Metric | First-campus target (proposal) |
|---|---|---|
| Activation | Verified sign-ups who send or accept a connection in 7 days | 50% |
| Engagement | Weekly active share of verified users | 40% |
| Network | Median accepted connections per active user at day 30 | 5 |
| Utility | Events with at least 10 "going" per month | 8 |
| Safety | Median moderator first-response time for reports | under 24 h |
| Safety | Share of reports actioned within 72 h | 90% |
| Reliability | Crash-free sessions | 99.5% |
| Cost | Monthly infrastructure bill for one campus | within free tiers or under owner's budget |

## 8. Release strategy
1. Staging run on a real Supabase project (`docs/STAGING.md`, test T-01 must pass once).
2. Soft launch with one batch (for example 2nd-year CSE) and two moderators.
3. Campus-wide launch with QR join poster (`/join`) and club partnerships (`GO_TO_MARKET_CAMPUS_LAUNCH.md`).
4. Add a second campus using the multi-campus model after counsel and operations sign-off.

## 9. Dependencies
Supabase (Auth, Postgres, Storage, Edge Functions, Realtime), Vercel hosting, MapTiler tiles (key must be domain-restricted), Firebase Cloud Messaging for Android push, custom SMTP for sign-up mail, Google OAuth credentials for Google sign-in, registrar student list (CSV) for USN verification.

## 10. Assumptions
- Students have smartphones with a modern browser and mobile data.
- The college can supply a roster of valid USNs (optionally with college e-mail).
- At least two trained moderators are available during the first term.
- Chat retention default (365 days) is a proposal pending counsel and owner decision.

## 11. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Harassment or stalking via location or chat | High | Location off by default, coarse view for strangers, block/report, stalking category first in queue, restricted-user rules |
| Fake or impersonated accounts | High | Roster-bound USN, college e-mail, ID-photo check by moderators, visible unverified mark |
| Minors on the platform | High | 18+ enforced in DB; `docs/legal/MINORS_DECISION.md` |
| Moderator overload | Medium | Queues, de-duplication, insights dashboard, response-time stats, SLA doc |
| Data-protection non-compliance | High | Data map, DPIA draft, counsel brief, export and delete, retention jobs |
| Cold start (empty network) | Medium | Launch with batches, QR poster, official club circles, daily prompt |
| Cost spike | Low | Cost model, delta polling, bundle budget |
| Single-developer bus factor | Medium | This documentation set, generated references, tests as spec |

## 12. Open decisions
See `ROADMAP_AND_BACKLOG.md` section "Owner decisions" and `docs/OWNER_ACTIONS.md`.

## 13. Glossary
`GLOSSARY.md`.

## 14. Owner actions before going live (summary)
1. Apply migrations 20261124 to 20261225 on the live database (owner must say "apply it").
2. Set Supabase redirect `com.vybeslynk.app://auth-callback`, Google provider credentials, custom SMTP, Firebase (see `docs/ops/PUSH.md`).
3. Add moderators via `private.admins`; restrict the MapTiler key; rotate the database password.
4. Counsel review of privacy notice, terms, ID-photo flow, confession look-up and error logging; decide chat retention.
5. Backups and restore drill on the hosted project.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
| 1.1 | 2026-12-25 | documentation engineer | Counts replaced by links; they had drifted |
