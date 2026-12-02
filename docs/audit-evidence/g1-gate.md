# Group 1 gate (2026-11-11)
| Gate | Result |
|---|---|
| eslint | clean |
| tsc --noEmit | clean |
| vitest | 182 / 182 passed (16 files; was 119) |
| SQL tests (`npm run test:sql`) | pass: 168 assertions + seed check + up-twice / up-then-down equals init schema |
| build + size budget | ok; 193.6 KB gz initial JS (budget 250) |
| npm audit --omit=dev | 0 vulnerabilities (dev-only moderate advisories remain: S-10, Group 3) |
| Playwright (demo build) | 23 / 23 passed (was 22; +A-01 target-size spec) |
Regressions found and fixed during the gate: legal tables failed axe (scrollable region, placeholder contrast); 44 px checkbox wrapper first used a pseudo-element that blocked clicks; `revealPin` helper made robust against cluster order (pre-existing flake).
