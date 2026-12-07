drop function if exists public.set_live_timer(integer);
drop trigger if exists presence_expire on public.presence;
drop function if exists private.presence_expire();
alter table public.presence drop column if exists live_until;
create or replace function private.clear_stale_presence()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.presence
     set is_live = false, lat = null, lng = null
   where (is_live or lat is not null or lng is not null)
     and last_seen < now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.clear_stale_presence() from public, anon, authenticated;
