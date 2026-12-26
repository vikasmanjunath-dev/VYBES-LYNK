# Non-functional requirements
Version: 1.0   Date: 2026-12-25   Status: DRAFT\
Owner: product owner   Reader: architect, tester   Answers: How well must it work, and what is proven?\
Classification: internal\
Source of truth: `vite.config.ts`, `scripts/check-bundle.mjs`, [PERFORMANCE_AND_COST](PERFORMANCE_AND_COST.md)\
Current as of: d0c6f7f plus uncommitted work, 2026-12-25; counts in [STATE](../STATE.md)

| ID | Requirement | Target | How verified | State |
|---|---|---|---|---|
| NFR-01 | Initial JavaScript, compressed | at most 250 KB | `npm run size` after `npm run build` (runs in CI, not in `npm run verify`) | recorded in [STATE](../STATE.md) |
| NFR-02 | Map snapshot p95 with 3,000 students | at most 200 ms | local load test | measured locally only; hosted NOT MEASURED |
| NFR-03 | Core server call latency | p50 150 ms, p95 500 ms (PROPOSED) | real-backend run | NOT MEASURED |
| NFR-04 | Availability per month | 99.5 percent (PROPOSED) | uptime monitor | NOT MEASURED |
| NFR-05 | Data loss window / recovery time | 24 h / 2 h (PROPOSED) | restore drill | NOT VERIFIED; no backups on the current plan |
| NFR-06 | Accessibility | WCAG 2.1 AA, 44 px targets | axe in browser tests | automated checks pass in demo mode; no screen-reader run |
| NFR-07 | Languages | English, Hindi, Kannada | dictionary tests | Built; machine text, native review not done |
| NFR-08 | Small screens | no sideways scroll at 320 px | `e2e/noerrors.spec.ts` | Unit-tested in demo mode |
| NFR-09 | Client limits are also enforced on the server | every limit | SQL tests | Unit-tested on local Postgres; the study-year gap was closed by 20261222 |
| NFR-10 | No location history | only the last position is kept | schema | Built |
| NFR-11 | Offline and poor network | installable, retries once, pauses when hidden | unit and browser tests | real phones NOT VERIFIED |

## Known limits
Every "local" or "demo mode" result says nothing about the hosted service or a real phone.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-25 | documentation engineer | First issue |
