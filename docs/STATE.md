# STATE What is true today
Version: 1.6   Date: 2026-12-26   Status: REVIEW\
Owner: product owner   Reader: owner, builder, reviewer   Answers: What are the current versions, counts and verification state?\
Classification: internal\
Source of truth: the commands in the table below; other docs link here for counts\
Current as of: d0c6f7f plus uncommitted work from several sessions, 2026-12-26

## Counts (dated per row, macOS)
| Fact | Value | Command | Result state |
|---|---|---|---|
| Unit and component tests (Vitest) | 861 pass, 180 test files (2026-12-26) | `npm test` | Unit-tested |
| TypeScript | 0 errors (2026-12-26) | `npx tsc --noEmit` | Built |
| Initial JS, gzip | 149.9 KB of 250 KB budget (2026-12-26) | `npm run build && npm run size` | Built |
| Playwright (demo mode, Chrome) | 161 of 161 (2026-12-26, 16.5 min; tests time out when the machine is heavily loaded) | `npx playwright test` | Unit-tested |
| SQL tests | 37 `p*.sql` (p1-p39, no p5, p7) + g1-g3; last recorded full run passed 2026-12-25 (not rerun 2026-12-26) on local Postgres 16 | `PGBIN=/opt/homebrew/opt/postgresql@16/bin LC_ALL=en_US.UTF-8 npm run test:sql` | local shim, not live |
| Migrations / rollbacks | 49 / 48 (init has none, by design) | `ls supabase/migrations supabase/rollbacks` | count only |
| Generated reference | 54 tables, 168 public RPCs, 80 private fns, 68 error codes; 32 route paths | `npm run docs:gen && npm run docs:catalog` | regenerated 2026-12-25 |
| Latest migration | `20261225000000_review_fixes.sql` | | NOT applied to live |
| Next SQL test number | p40 | | |

## Environments
| Environment | State |
|---|---|
| Demo mode (`npm run dev:demo`) | Seen working by the owner; e2e full run 2026-12-23, see Counts |
| Live: https://vybes-lynk.vercel.app + Supabase `xqsuwixrvujqpkrmuofq` | Migrations 20261124 to 20261225 NOT applied; owner must type "apply it" |
| Real phones, push Edge Function, Realtime on real Supabase | NOT VERIFIED |

## Open blockers
Owner-only items: [OWNER_ACTIONS.md](OWNER_ACTIONS.md). Claims that may not be made yet: [NOT_MEASURED.md](NOT_MEASURED.md).

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Created by full-build run; counts re-measured |
| 1.1 | 2026-12-20 | documentation engineer | SQL and e2e results added |
| 1.2 | 2026-12-23 | documentation engineer | Unit, tsc, spec count re-measured |
| 1.3 | 2026-12-23 | documentation engineer | Full browser run 144/144; unit and size re-measured |
| 1.4 | 2026-12-25 | documentation engineer | Counts refreshed |
| 1.5 | 2026-12-26 | documentation engineer | Unit, size, SQL file count and full browser run refreshed |
| 1.6 | 2026-12-26 | documentation engineer | Unit, size and browser counts re-measured |
