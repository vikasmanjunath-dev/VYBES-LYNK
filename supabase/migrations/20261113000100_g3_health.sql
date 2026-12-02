-- Group 3 / D-02: a tiny health probe for uptime monitors. Idempotent. Down: rollbacks/20261113000100_g3_health.down.sql
-- Returns only "ok" and the server time: no counts, no versions, nothing about people. It touches the database (so a dead DB fails it) but no table.
create or replace function public.health()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'time', now())
$$;
revoke all on function public.health() from public;
grant execute on function public.health() to anon, authenticated;
