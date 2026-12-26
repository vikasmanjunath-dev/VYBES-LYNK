# Testing strategy

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Pyramid, commands, conventions, definition of done\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Inventory generated in `docs/reference/TEST_INVENTORY.md`. Documents are checked by `npm run docs:audit` (also in CI); its `--stale` option lists documents older than their sources.

## 1. Pyramid

| Layer | Tool | Count | Proves |
|---|---|---|---|
| Unit and component | Vitest + Testing Library | count: see [STATE](../STATE.md) | Pure logic, validators, state machines, demo backends, component states |
| SQL | PostgreSQL 16 harness (`supabase/tests/run.sh`) | files: see [STATE](../STATE.md) | RLS, privileges, RPC rules, limits, retention, cross-campus matrix |
| End to end | Playwright against a demo-mode production build | count: see [STATE](../STATE.md) | User flows at 360/390/412/768/1440 px, light and dark, axe |
| Accessibility | `@axe-core/playwright` | inside e2e | No serious or critical WCAG 2.1 A/AA violations |
| Visual | Playwright snapshots | light, dark, reduced-motion | Unintended layout changes |
| Mutation | `scripts/mutation` (SQL and TS) | weekly CI | Tests catch seeded bugs (`docs/audit-evidence/mutation-*.txt`) |
| Performance | `scripts/perf`, `npm run size` | on demand/CI | Bundle budget, mid-range Android profile |
| Real backend | `npm run staging` | manual | Auth, Realtime, storage on a real Supabase project (T-01) |

## 2. Commands
```
npm run verify          # lint + lint:sql + typecheck + unit + build
npm run lint:sql        # static migration guard: rollback exists, SECURITY DEFINER pins search_path, new public functions revoked/granted, new tables have RLS (migrations from 20261124)
npm run test:coverage   # unit with coverage floors
npm run test:sql        # throwaway PostgreSQL 16
npm run test:e2e        # Playwright (build first)
npx playwright test e2e/study.spec.ts     # one spec
```

## 3. Coverage floors (vite.config.ts)
`src/lib` 80/80/78/80 (lines/statements/functions/branches); `src/lib/api` 67/60/58/60; `src/config` 92/90/95/78.

## 4. SQL harness conventions
- Each p-file ends with `\echo pNN OK`; list new files in `run.sh`.
- Helpers: `test.mkuser(n, email, usn, name, year)` (domain must be allowed), `test.uid`, `test.as_user`, `test.expect_error`, `test.eq`; `reset role;` before privileged statements.
- The database is shared across p-files; use unique emails.
- Authenticated users have no direct UPDATE on profiles, so expect `permission denied`.

## 5. E2E conventions
- Use helpers `login`, `newCtx(browser, {width, height, scheme})`, `SCHEMES`.
- Menus can close on layout shift: use `expect(...).toPass()` retries.
- For axe: `mouse.move(0,0)`, wait 700-800 ms, avoid transient states (loading buttons, mid-animation modals).
- Touch targets must be at least 44 px.
- Specs touching two users open two pages in one context.
- Timing-sensitive specs can flake under full-suite load; re-run alone before treating as a failure.

## 6. Definition of done for a feature
1. Types and `Api` interface updated; real and demo implementations.
2. Unit tests for logic and demo backend.
3. SQL test with permission, limit, block, restricted and expiry cases; rollback script.
4. e2e happy path plus one refusal path plus axe in light and dark.
5. Docs: PRD updated, `npm run docs:gen`, MODERATION notes if a new queue.
6. `npx tsc --noEmit`, `npx eslint .`, `npx vitest run`, SQL suite all green.

## 7. Test data hygiene
Only sample USNs and fake e-mails. Real rosters never enter the repo.

## 8. Unverified in this environment
Real phones, push Edge Function, real Realtime, storage policies against hosted Supabase.

## 9. macOS notes
SQL: `LC_ALL=en_US.UTF-8 PGBIN=/opt/homebrew/opt/postgresql@16/bin npm run test:sql`. E2E: set `PW_CHROME_PATH` to Chrome and `PW_PORT` if 4173 is busy. Visual snapshots have Linux baselines only; leave `e2e/visual.spec.ts` out on a Mac.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
