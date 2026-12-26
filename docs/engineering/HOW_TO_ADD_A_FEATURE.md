# How to add a feature (end-to-end checklist)

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: End-to-end checklist and pitfalls\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Worked on the pattern used for #73-#79. Replace `thing` with your feature.

> `npm run lint:sql` fails the build if a new migration lacks a rollback, a `set search_path`, the revoke/grant pair, RLS on a new table, or a leading index on each foreign-key column of a new table.

## 1. Decide and write the PRD
Add `docs/product/PRD_NN_THING.md` (summary, requirements, limits, privacy, edge cases, acceptance, metrics, not-built). List counsel questions as `[Counsel]`.

## 2. Database
1. New migration `supabase/migrations/<ts>_thing.sql`, idempotent, with a header comment and "Down:" line.
2. Tables: RLS on, no policies, no grants. Foreign keys cascade to `profiles` or `auth.users`.
3. RPCs per `API_CONVENTIONS.md` (assert_active, clean text, throttle, blocked pair, same campus, grants).
4. Housekeeping function and a `do $$` cron block for retention.
5. If personal data: redefine `private.export_extras(uuid)` with all existing keys plus yours.
6. If new report type: reports table, admin list and act RPCs, `private.is_admin()` checks.
7. Rollback `supabase/rollbacks/<ts>_thing.down.sql`.
8. SQL test `supabase/tests/pNN.sql` (ends with `\echo pNN OK`); add to `run.sh`. Update `g2.sql` sorted key list if the export key list changed.

## 3. Client
1. Types in `lib/types.ts`; error codes in `lib/errors.ts`; pure logic in `lib/thing.ts` + test.
2. `Api` interface in `lib/api/types.ts`; `supabaseApi.ts` implementation; `demoThing.ts` twin (+ test) and `demoApi.ts` wiring; clear demo keys in `resetDemoData()`.
3. UI in `components/Thing*.tsx`, page or tab; route in `App.tsx`; nav in `GroupsSwitch.tsx`/`AppShell.tsx`.
4. Admin queue in `AdminPage.tsx` if moderated.
5. Safety copy in the composer where users could be harmed (rides, careers, meet-ups).

## 4. Tests
Unit, SQL, e2e (happy path, a refusal, axe light/dark, 360 px overflow), update visual snapshots only for deliberate UI changes.

## 5. Docs and release
`docs/ops/MODERATION.md` section if moderators act; `docs/engineering/DATA_RETENTION.md` row; `npm run docs:gen`; update `docs/OWNER_ACTIONS.md` if the owner must configure something; zip changed files for the owner; state migrations are **not applied** until the owner says "apply it".

## 6. Pitfalls seen before
- Ambiguous column names inside plpgsql returning tables: qualify with aliases.
- `text[]` aggregates: use a subselect for latest values.
- Regex false positives (a word like `upi` in fintech posts).
- Inline opacity left by `whileTap`: use explicit animate.
- Tests creating users need an allowed e-mail domain; campus changes are `permission denied`.
- Forgetting `\echo pNN OK` makes the harness skip the file silently.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
