# NOT_MEASURED Claims register
Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, mentor, counsel, investor   Answers: What may we say about quality, and what must we not say yet?\
Classification: internal\
Source of truth: [STATE.md](STATE.md), [TEST_REPORT.md](../TEST_REPORT.md), [SECURITY_ACCEPTED_RISKS.md](SECURITY_ACCEPTED_RISKS.md)\
Current as of: d0c6f7f, 2026-12-20; counts in [STATE](STATE.md)

| ID | Claim | State | Number, set, limits, date | Evidence that unlocks it |
|---|---|---|---|---|
| CL-01 | Core logic is covered by automated tests | may say | 675 Vitest tests pass in demo/jsdom, 2026-12-20; says nothing about real devices | `npm test` |
| CL-02 | Initial load is small | may say | 207.2 KB gzip initial JS vs 250 KB budget, 2026-12-20; not a load-time claim | `npm run size` |
| CL-03 | Database rules enforce privacy | may say, scoped | SQL harness on local Postgres 16 incl. migration round trip (last full pass recorded in docs/STATE.md, update 172); not run on live | `npm run test:sql` |
| CL-04 | Accessible | may say, scoped | axe serious/critical = 0 in demo mode on tested pages and viewports (e2e a11y*); no screen-reader test on a real phone | `e2e/a11y*.spec.ts` |
| CL-05 | Works on real phones | must not say yet | NOT VERIFIED; no real-device run | [testing/ANDROID_MIDRANGE.md](testing/ANDROID_MIDRANGE.md) |
| CL-06 | Push notifications work | must not say yet | NOT VERIFIED; Edge Function never run against FCM | [ops/PUSH.md](ops/PUSH.md) |
| CL-07 | Realtime works on production | must not say yet | NOT VERIFIED against real Supabase | [testing/REAL_BACKEND_T01.md](testing/REAL_BACKEND_T01.md) |
| CL-08 | Latest 32 migrations are live | must not say | 20261124 to 20261225 not applied | owner types "apply it" |
| CL-09 | Compliant with DPDP Act | must not say yet | Counsel review pending | [legal/COUNSEL_BRIEF.md](legal/COUNSEL_BRIEF.md) |
| CL-10 | Hindi and Kannada text is correct | must not say yet | No native-speaker review | `npm run i18n:review` |
| CL-11 | Secure / safe | must not say | No number or external test exists; say "controls listed in SECURITY_MODEL" | [engineering/SECURITY_MODEL.md](engineering/SECURITY_MODEL.md) |

Next free ID: CL-12.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Created |
