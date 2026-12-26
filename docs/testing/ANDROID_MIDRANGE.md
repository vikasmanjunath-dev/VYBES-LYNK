# Mid-range Android test (T-04)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: tester, owner   Answers: How is a mid-range Android phone tested?\
Classification: internal\
Source of truth: recorded test runs; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

**Status: a throttled-emulation script exists; a real device run is an owner action. Nothing here proves real-phone performance until the device table is filled.**

## 1. Emulated (script, runs anywhere Chrome runs)
`node scripts/perf/android-profile.mjs <url>` loads the built app in Chromium with a phone viewport (360 x 800), 4x CPU slowdown and "Fast 3G"-class network, signs in with the demo account (demo build only) and prints: time to interactive-ish (load event), long-task total, JS heap, and map-ready time. Emulation approximates but does not replace a real mid-range phone (GPU, thermal throttling, memory pressure, real tile loading). Output goes to `docs/audit-evidence/android-emulated.txt`.

## 2. Real device (owner)
Device: a phone you consider typical for your students (record model, Android and Chrome version, RAM). Use the staging URL (never production with real students' data).
| Check | How | Pass line (proposal) | Result |
|---|---|---|---|
| Cold start to usable login | Chrome, cache cleared, stopwatch | < 4 s on campus Wi-Fi | |
| Map ready with 700+ pins | staging seeded with `scripts/generate-seed.mjs` volume | pins visible < 5 s; panning stays smooth | |
| Scroll Discover list of 60 | | no visible jank | |
| Install as PWA, relaunch offline | | shell opens, clear offline message | |
| Background 5 min, return | | map refreshes, no stuck spinner | |
| Battery | 30 min map open, note % drop | [OWNER sets the limit] | |
| Touch targets | thumb-use every control | none hard to hit (44 px floor is tested in e2e) | |
| Slow network | Chrome devtools remote debug, throttle | usable, errors readable | |

Chrome remote debugging (`chrome://inspect`) gives the Performance panel from the real phone. Fill the table, attach screenshots, and update the tracker row T-04 from OWNER ACTION to FIXED only with those results.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
