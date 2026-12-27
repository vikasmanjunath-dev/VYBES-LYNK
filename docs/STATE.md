# STATE What is true today
Version: 1.7   Date: 2026-12-27   Status: REVIEW\
Owner: product owner   Reader: owner, builder, reviewer   Answers: What are the current versions, counts and verification state?\
Classification: internal\
Source of truth: the commands in the table below; other docs link here for counts\
Current as of: 240c99c, 2026-12-27

## Counts (dated per row, macOS)
| Fact | Value | Command | Result state |
|---|---|---|---|
| Unit and component tests (Vitest) | 1131 pass, 232 test files (2026-12-27) | `npm test` | Unit-tested |
| TypeScript | 0 errors (2026-12-26) | `npx tsc --noEmit` | Built |
| Initial JS, gzip | 150.0 KB of 250 KB budget (2026-12-27) | `npm run build && npm run size` | Built |
| Playwright (demo mode, Chrome) | 191 tests in 79 files; full run 183 of 184 on 2026-12-27, the one failure (map left mid-zoom) fixed and re-run (tests time out when the machine is heavily loaded) | `npx playwright test` | Unit-tested |
| SQL tests | 45 `p*.sql` (p1-p47, no p5, p7) + g1-g3; full run passed 2026-12-27 on local Postgres 16 | `PGBIN=/opt/homebrew/opt/postgresql@16/bin LC_ALL=en_US.UTF-8 npm run test:sql` | local shim, not live |
| Migrations / rollbacks | 56 / 55 (init has none, by design) | `ls supabase/migrations supabase/rollbacks` | count only |
| Generated reference | 55 tables, 169 public RPCs, 83 private fns, 68 error codes | `npm run docs:gen && npm run docs:catalog` | regenerated 2026-12-27 |
| Latest migration | `20261229000300_report_decided_once.sql` | | NOT applied to live |
| Next SQL test number | p48 | | |

## Environments
| Environment | State |
|---|---|
| Demo mode (`npm run dev:demo`) | Seen working by the owner; e2e full run 2026-12-26, see Counts |
| Live: https://vybes-lynk.vercel.app + Supabase `xqsuwixrvujqpkrmuofq` | Migrations 20261124 to 20261227 NOT applied; owner must type "apply it" |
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
