# TRACEABILITY Module to proof
Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: tester, reviewer, mentor   Answers: For each product module, which tests prove it and what is unproven?\
Classification: internal\
Source of truth: [reference/TEST_INVENTORY.md](reference/TEST_INVENTORY.md) (generated), `supabase/tests/*.sql` headers, `e2e/*.spec.ts` names\
Current as of: d0c6f7f, 2026-12-20; counts in [STATE](STATE.md)

Modules first; then each story in [USER_STORIES_AND_ACCEPTANCE](product/USER_STORIES_AND_ACCEPTANCE.md). "Demo e2e" = Playwright in demo mode. Best state for every row: Unit-tested and e2e-tested in demo mode; none is Seen working on a real device or live backend.

| PRD | Demo e2e (`e2e/*.spec.ts`) | SQL (`supabase/tests`) | Unproven |
|---|---|---|---|
| [01 Accounts](product/PRD_01_ACCOUNTS_VERIFICATION.md) | verification, trust | p20, p36 | Google sign-in, SMTP, real roster |
| [02 Discovery](product/PRD_02_DISCOVERY_CONNECTIONS.md) | discovery, match, search, searchenter, filterchips, sayhi, requestage | p15 | none beyond real backend |
| [03 Map](product/PRD_03_LIVE_MAP.md) | busyareas, perf | p17 | campus boundary walk ([ONSITE_BOUNDARY_TEST](ONSITE_BOUNDARY_TEST.md)) |
| [04 Chat](product/PRD_04_CHAT.md) | chatpolish, chatsearch, scrollback, composerdraft, draftmark | p12, p14, p28, p36 | Realtime on real Supabase |
| [05 Circles](product/PRD_05_CIRCLES_GROUP_CHAT.md) | circles, circlegoal, circlemembers, groupchat, meetup | p12, p13 | Realtime |
| [06 Team-ups, study](product/PRD_06_TEAMUPS_STUDY.md) | teamups, study, freenow | p23 | none beyond real backend |
| [07 Events](product/PRD_07_EVENTS.md) | events, eventdepth, eventsoon, calendar | p18 | calendar files in real calendar apps |
| [08 Boards, career](product/PRD_08_BOARDS_CAREER.md) | boards | p11, p19, p24 | none beyond real backend |
| [09 Feed](product/PRD_09_CAMPUS_FEED.md) | feed, announce, feedswitch | p22, p27, p29, p36 | none beyond real backend |
| [10 Profile, engagement](product/PRD_10_PROFILE_ENGAGEMENT.md) | profilecard, profiledraft, nudge, activity, digest | p16, p21 | none beyond real backend |
| [11 Safety, moderation](product/PRD_11_SAFETY_MODERATION.md) | modqueue, appeals, verifyqueue, flow | p12, p28, p36 | trained moderators ([MODERATOR_DRILL](ops/MODERATOR_DRILL.md)) |
| [12 Privacy](product/PRD_12_PRIVACY_COMPLIANCE.md) | deletetraces, flow | p12, g2 | counsel review (CL-09) |
| [13 Multi-campus, monitoring](product/PRD_13_MULTI_CAMPUS_MONITORING.md) | none | p25, p26, p31, p32, p33, p34, p35 | no e2e for admin scope: gap TR-02 |
| [14 Mobile, PWA, push](product/PRD_14_MOBILE_PWA_PUSH.md) | widths, textsize | p36 | push, real phones (CL-05, CL-06) |
| [15 Everyday use](product/PRD_15_EVERYDAY_USE.md) | inboxempty, notfound, language, overflow-lang, resilience | none | Hindi/Kannada review (CL-10) |

Cross-cutting e2e: dialogtext, modallock, newconn, newtag, a11y, a11y-detail, a11y-new, csp, noerrors, quality, targets, tabrows, visual, flow, matrix, notify.

## Stories to tests (TR-01)
32 stories: all 32 have a test assertion for the behaviour. Links were found by searching the tests and reading the matching line, not the whole test. All run on a local database or demo mode.

| Story | State | Evidence | What is not shown |
|---|---|---|---|
| US-ACC-1 | Unit-tested | `supabase/tests/p9.sql:9`, `src/lib/validation.test.ts:19` | - |
| US-ACC-2 | Unit-tested | `e2e/nousn.spec.ts:6`, `supabase/tests/p10.sql:59` | - |
| US-ACC-3 | Unit-tested | `e2e/verification.spec.ts:33`, `supabase/tests/p10.sql:78` | - |
| US-ACC-4 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-DIS-1 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-DIS-2 | Unit-tested | `supabase/tests/tests.sql:213`, `src/lib/requestMachine.test.ts:46` | - |
| US-DIS-3 | Unit-tested | `supabase/tests/p2.sql:50`, `e2e/match.spec.ts:4` | - |
| US-DIS-4 | Unit-tested | `supabase/tests/tests.sql:259` | - |
| US-MAP-1 | Unit-tested | `e2e/flow.spec.ts:60`, `supabase/tests/tests.sql:84` | - |
| US-MAP-2 | Unit-tested | `supabase/tests/g1.sql:133` | - |
| US-MAP-3 | Unit-tested | `supabase/tests/g2.sql:63` | - |
| US-MAP-4 | Unit-tested | `supabase/tests/g1.sql:142` | - |
| US-CHT-1 | Unit-tested | `src/lib/image.test.ts`, `supabase/tests/p14.sql`, `supabase/tests/p37.sql` | - |
| US-CHT-2 | Unit-tested | `src/lib/meetup.test.ts:19` | - |
| US-CHT-3 | Unit-tested | `src/lib/meetup.test.ts:17` | - |
| US-CIR-1 | Unit-tested | `supabase/tests/p1.sql:51` | - |
| US-CIR-2 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-TUP-1 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-STU-1 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-TTB-1 | Unit-tested | `e2e/study.spec.ts:89` | - |
| US-EVT-1 | Unit-tested | `supabase/tests/p18.sql:30`, `src/lib/api/demoEvents.test.ts:224` | - |
| US-EVT-2 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-EVT-3 | Unit-tested | `e2e/eventdepth.spec.ts:16`, `supabase/tests/p18.sql:15` | - |
| US-BRD-1 | Unit-tested | `supabase/tests/p24.sql:20` | - |
| US-BRD-2 | Unit-tested | `supabase/tests/p24.sql:16` | - |
| US-BRD-3 | Unit-tested | `supabase/tests/p8.sql:41` | - |
| US-FED-1 | Unit-tested | `supabase/tests/p22.sql:31` | - |
| US-FED-2 | Unit-tested | `supabase/tests/p22.sql:57` | - |
| US-PRO-1 | Unit-tested | `supabase/tests/p37.sql` | - |
| US-PRO-2 | Unit-tested | `supabase/tests/g1.sql:22`, `supabase/tests/p37.sql` | the purge job deleting from real storage is NOT VERIFIED |
| US-MOD-1 | Unit-tested | `src/lib/api/demoApi.test.ts:100`, `e2e/flow.spec.ts` | - |
| US-MOD-2 | Unit-tested | `supabase/tests/p22.sql:100` | - |

## Gaps
| ID | Gap | Owner |
|---|---|---|
| TR-01 | Closed 2026-12-25: every story has a test assertion (table above) | - |
| TR-02 | PRD 13 admin-scope features have SQL tests only, no UI e2e | builder |
| TR-04 | Closed 2026-12-23: all five stories have tests | - |
| TR-03 | Mapping above is by file name and header, not by reading each test | reviewer |

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Created |
