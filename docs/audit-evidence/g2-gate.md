# Group 2 gate (2026-11-10)

| Gate | Result |
|---|---|
| eslint | clean |
| tsc --noEmit | clean |
| vitest + coverage floors | 238 / 238 pass; statements 68.6 %, branches 70.5 %, functions 63.9 %, lines 72.4 % |
| `npm run test:sql` (+ round trip up / down / up) | SQL TESTS PASSED |
| build + `npm run size` | 195.4 KB gz initial JS (budget 250 KB) |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| Playwright | 24 / 24 pass. First run: 8 failures, all caused by intended Group 2 behaviour (new students default to 'connections'; strangers see a 100 m grid, so demo random-walk steps moved pins between snapshots). Fixed in the tests only: opt-in step + negative assertion in `matrix.spec.ts`; seeded PRNG and longer map settle in `visual.spec.ts`. No product code changed to make a test pass. |
| Mutation (SQL / TS) | 29 / 30 (1 equivalent) and 22 / 22 |
