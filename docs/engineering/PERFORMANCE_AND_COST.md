# Performance and cost

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: Budgets, techniques, cost drivers\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

> Size budget: `npm run size` counts initial JS gzipped (250 KB). The in-browser demo backend is its own `demo-*` chunk and is skipped, because production builds tree-shake it; at last measure the counted total was 208 KB.

## 1. Budgets
| Item | Budget | Enforcement |
|---|---|---|
| Initial JS (gzipped) | under 250 KB (about 197 KB measured earlier) | `npm run size` in CI |
| Route chunks | only Login, Signup, Dashboard and Find load up front; every other page (Profile, Person, Chat, Admin, Legal, Onboarding, password reset included) is lazy | Vite code splitting |
| Map payload | delta since last poll | `active_pins(since)` |
| Images | recompressed to JPEG on phone, 1.5 MB cap | `lib/image.ts` |
| Bundle licences | no copyleft | `licenses:check` |

## 2. Techniques
- Set-based map function instead of per-row helper calls (Pf-01).
- Delta polling 20 s visible, 60 s idle, none hidden; forced snapshot each 60 s.
- Realtime restricted to signal tables.
- Indexes on foreign keys and listing filters; counts via aggregates.
- Throttles double as cost controls.
- Hand-written clustering instead of a plugin; Leaflet loaded on `/map` only.
- Study timer has no per-tick writes.

## 3. Cost drivers
Supabase database size and egress, Storage egress for photos, Edge Function invocations for push, MapTiler tile requests, Vercel bandwidth. Model with `node scripts/ops/cost-model.mjs` (1x, 5x, 10x) and `docs/ops/COST_MODEL.md` (no prices; owner fills current plan prices).

## 4. Mobile performance
`scripts/perf/android-profile.mjs` emulates a mid-range Android (CPU and network throttling); plan in `docs/testing/ANDROID_MIDRANGE.md`.

## 5. Monitoring
`public.health()` and healthcheck workflow; Insights errors; Supabase and Vercel dashboards.

## 6. Capacity assumptions (first campus)
About 3,000 students, 40% weekly active, peak concurrency a few hundred; all within Supabase and Vercel entry tiers by design, but confirm with real usage after the first month.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
