# Staging run (T-01) - proves the real backend path

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: owner, builder   Answers: How is a staging environment set up?\
Classification: internal\
Source of truth: this document for its topic; the code wins on behaviour; counts in [STATE](STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

`T-01` stays **OPEN** until `npm run staging` has passed once against a real Supabase project. Everything else about the real path
(supabase-js calls, error mapping, realtime channels, storage calls) is covered by mocked unit tests (`src/lib/api/supabaseApi.test.ts`)
and the SQL test-suite; the live round trip (GoTrue sign-up, PostgREST, Realtime, Storage) can only be shown on a real project.

1. Create a separate **staging** Supabase project (never reuse production).
2. Export the environment listed at the top of `scripts/staging/run.sh` (staging DB URL, URL, anon key, service-role key) and your real `VITE_*` values.
3. `STAGING_CONFIRM=yes-this-is-staging npm run staging`
   - applies the migrations, configures the server from env, builds with `VITE_DEMO_MODE=false`, and drives the app with Playwright (`e2e-real/staging.spec.ts`: create two throw-away students, connect, chat, go live, delete).
4. Local alternative with the Supabase CLI (`supabase start` uses `supabase/config.toml`): `supabase db reset` applies migrations + the demo seed.

Evidence to paste into the tracker after a pass: the final `STAGING RUN PASSED` line and the Playwright list output.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
