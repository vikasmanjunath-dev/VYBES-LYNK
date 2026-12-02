# Group 3 gate (2026-11-10)
| Gate | Result |
|---|---|
| eslint | clean |
| tsc --noEmit | clean |
| vitest + coverage floors | 266 / 266 pass; statements 70.6 %, branches 71.2 %, lines 74.4 % |
| `npm run test:sql` | SQL TESTS PASSED; 283 `ok -` assertions; up / up / down-to-init round trip ok |
| build + `npm run size` | 196.8 KB gz initial JS (budget 250 KB) |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilities |
| `npm run licenses:check` | 41 packages, none unknown or copyleft |
| Playwright | 24 / 24. Full run: 3 failures (map-dark and map-reduced-motion snapshots changed by 44 px pins; flow.spec still looked for Block/Report buttons now in the overflow menu). Test-side fixes only: 2 map snapshots re-baselined (verified only those 2 files changed), flow step opens the menu. Re-run of flow + visual specs: 6/6 pass. |
| Mutation SQL | 45 / 47 killed; survivors M9a (equivalent) and P2 (needs two sessions; proven by `scripts/evidence/r02-lock.sh`) |
| Emulated Android profile | load 1.5 s, map ready 1.4 s at 4x CPU, 3G-class (EMULATION ONLY) |
