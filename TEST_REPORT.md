# VYBES LYNK - test report

Run on 2026-11-10, Linux sandbox, headless Chrome (software rendering), Node 22, PostgreSQL 16.

| Check | Result |
|---|---|
| ESLint | pass (0 problems) |
| TypeScript (`tsc --noEmit`) | pass |
| Unit + component (Vitest) | **119 / 119 pass** in 13 files |
| SQL / RLS / security (`npm run test:sql`, PostgreSQL 16, both migrations) | **pass** ("SQL TESTS PASSED"; 131 printed `ok` checks plus every `expect_error` check) |
| Production build | pass |
| Initial JS budget (`npm run size`) | **189.8 KB gzipped** of 250 KB (map, Leaflet, Framer feature bundle and /design are lazy) |
| E2E (Playwright) | **22 / 22 pass** |
| - core flow at 390x844, 768x1024, 1440x900, light and dark | 6 / 6 |
| - axe, zero serious/critical, every page, 3 viewports x 2 schemes (also checks no horizontal overflow) | 6 / 6 |
| - keyboard-only map run (Tab, Space, consent, Tab to pin, Enter opens card, Esc closes) | 1 / 1 |
| - visual snapshots: 11 screens x light / dark / reduced-motion | 3 / 3 (33 images) |
| - 60 live pins pan benchmark | pass: 59 other + me = 60 pins, 37-50 fps average in software-rendered headless Chrome, p95 frame 33-50 ms, re-cluster after zoom-out about 0.4 s |
| - earlier suite (chat, decline/block/report, moderation, 360 px axe light/dark) | 5 / 5 |
| Lighthouse 12, mobile emulation, simulated slow 4G + 4x CPU | /login: performance 94, accessibility 100, best practices 100 (LCP 2.7 s, TBT 70 ms, CLS 0). /design: 89 / 100 / 100 |

## Audit remediation (2026-11-10 audit) - Groups 1 and 2

Fixes are in the ordered migrations `20261111000000`, `20261111000100`, `20261112000000`, `20261112000100` (each with a down script in `supabase/rollbacks/`; the init migration is untouched) and the app. Decisions are in `DECISIONS.md`; raw evidence in `docs/audit-evidence/`.

| Check | Result |
|---|---|
| Vitest | 238 tests, 23 files; coverage floors enforced in `vite.config.ts` (statements 68.6 %, branches 70.5 %, functions 63.9 %, lines 72.4 %) |
| SQL / RLS tests (tests.sql, g1.sql, g2.sql) + round trip (migrate up, down to init, up again, idempotent) | pass |
| SQL mutation test (`scripts/mutation/mut_sql.py`) | 29 of 30 killed (baseline 14 of 19); the survivor is an equivalent mutant, see `mutation-sql.txt` |
| TypeScript mutation test (`scripts/mutation/mut_ts.py`) | 22 of 22 killed (baseline 7 of 7) |
| Map query p95, 16 clients, 2 vCPU, DB layer only | 1x 160.7 -> 69.8 ms; 5x 632.5 -> 216.5 ms; 10x 1,185.6 -> 455.8 ms (see `g2-before-after.md`; the 1-minute snapshot is 276 ms at 5x, above the 250 ms target) |
| Map data per active hour (1x) | 63 MB -> 8.4 MB raw (-87 %); gzip 3.5 MB -> 0.56 MB |
| Chat rate-limit query at 1M messages | 63-72 ms (Seq Scan) -> 0.05-0.09 ms (Index Only Scan) |
| Directory scrape by one student | 2,999 of 2,999 profiles in 80 calls -> 1,020 in 28 calls, then `rate_limited` |
| Local backup / restore drill | restores and row counts match (`restore-drill.txt`); hosted PITR drill NOT done |
| Playwright (demo backend) | **24 / 24** (6.1 min); matrix test now also proves a stranger does NOT see a new student until she opts in to 'Everyone (approx.)' |
| Bundle | 195.4 KB gz initial JS (budget 250 KB) |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |

NOT VERIFIED (cannot be proven in this sandbox): behaviour on a live Supabase project (pg_cron, Edge Function purge-storage, real GoTrue sign-up errors), CSP / HSTS headers on a real deployment (`npm run verify:headers <url>`), hosted backups.

## Not covered / honest limits

- Lighthouse was run on the public pages only (the signed-in pages need a session). The map is covered by the pan benchmark instead. /design (a developer showcase) scores 89 on performance.
- Frame rates were measured in headless Chrome with software rendering, not on a phone.
- The SQL tests run on stock PostgreSQL with a Supabase shim; they have not been run against a real Supabase project.
- Visual baselines are generated on this Linux/Chromium build; regenerate them (`npx playwright test e2e/visual.spec.ts --update-snapshots`) on a different OS.
- Map tiles are stubbed in tests so results do not depend on the network.

## Bugs found and fixed by these tests
1. Map pins could not be opened from the keyboard (Leaflet fires `keypress`, not `click`, on Enter) - fixed.
2. Error-state retry button failed colour contrast on a tinted background - fixed.
3. Backdrop blur under glass controls dropped panning to about 29 fps with 60 pins - glass drops its blur while the map moves.
4. Suspended users could still call read RPCs (B-02) - fixed earlier.

## 2026-11-27
Vitest 539/539; SQL suite with migration round trip passed; Playwright demo run: 80 listed, visual spec excluded on macOS; 7 failures in the first full run were fixed and their specs re-run green. Not run: real backend, real devices.

Full run after update 45: SQL suite with round trip passed; Playwright 82/82 passed (visual spec excluded).

Merged-folder run (2026-11-27): verify, coverage floors, size 207.8 KB, SQL suite with round trip, tsc passed; Playwright 84/85 including visual (macOS baselines). The one failure is csp.spec: this folder carries the production CSP, the demo test build loads OSM tiles. npm audit: 0 in production deps, 15 moderate dev-only (accepted). Not run: real backend, live headers, Android build, mutation tests.
