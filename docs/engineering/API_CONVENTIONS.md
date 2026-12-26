# API and RPC conventions

Version: 1.0   Date: 2026-12-20   Status: REVIEW\
Owner: product owner   Reader: builder, reviewer   Answers: RPC template and rules\
Classification: internal\
Source of truth: the code, migrations and config it describes; counts in [STATE](../STATE.md)\
Current as of: d0c6f7f, 2026-12-20 (header added by retrofit; body not re-audited)

Complete lists: `docs/reference/RPC_REFERENCE.md`, `ERROR_CODES.md`.

## 1. Naming
- `verb_noun` or `noun_verb` snake_case in `public`: `send_request`, `room_create`, `board_list`, `timetable_overlap`, `admin_insights`.
- Admin functions are prefixed `admin_`. Helpers live in `private` and are never granted to API roles.

## 2. Function template
```sql
create or replace function public.thing_do(p_id uuid, p_text text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();                 -- sanctioned users stop here (unless a safety action)
  -- validate and clean input (private.circle_text / clean_text)
  perform private.circle_throttle('thing_do', 30); -- per-user rate limit
  -- visibility: private.is_blocked_pair(me, other), private.same_campus(me, other)
  -- work
end $$;
revoke all on function public.thing_do(uuid, text) from public, anon;
grant execute on function public.thing_do(uuid, text) to authenticated;
```

## 3. Rules
1. Always `set search_path = ''` and fully qualify names.
2. `revoke ... from public, anon; grant execute ... to authenticated` for every new function.
3. Never change an existing `returns table`; add a new function.
4. Validate every length and enum; reject with a short code.
5. Add a throttle for each state-changing call and a cap for each list.
6. Use `private.is_blocked_pair` for any listing that involves another student.
7. New tables: RLS on, no policies, no grants, unless added to the audit allow-list on purpose.
8. Add a rollback script in `supabase/rollbacks/<timestamp>_<name>.down.sql` and a SQL test (`supabase/tests/pNN.sql`, ending with `\echo pNN OK`).
9. If the feature stores personal data, add a key to `private.export_extras` (redefine with all keys) and to deletion cascades.

## 4. Errors
- Raise short lowercase codes (`raise exception 'room_full'`).
- Client mapping in `src/lib/errors.ts` (`ErrorCode` union and `MESSAGES`). Add both when you add a code.
- Never put personal data or SQL text in an error.

## 5. Client calling pattern
```ts
// lib/api/types.ts: interface
study: { rooms(): Promise<StudyRoom[]>; create(d: NewRoom): Promise<string>; ... }
// supabaseApi.ts
async create(d) { const { data, error } = await sb.rpc('room_create', {...}); if (error) throw toApiError(error); return data; }
// demoApi.ts / demoStudy.ts: same rules in TypeScript
```
`toApiError` maps Postgres error messages to `ApiError(code)`; unknown ones become a generic error.

## 6. Pagination and limits
Offsets are capped; `limit` is clamped server-side; search and suggestion budgets are per hour; list RPCs return at most a few dozen rows.

## 7. Realtime
Subscribe only to tables listed in the allow-list (connections, messages, group_signals). Treat events as "refetch now".

## 8. Idempotency
Migrations use `if not exists`, `create or replace`, and guarded `do $$` blocks so re-running is safe.

## Document control
| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-20 | documentation engineer | Header block and Document control added; body unchanged |
