-- "Live for 1 hour": an optional end time for going live. Ghost mode already exists (presence.ghost).
alter table public.presence add column if not exists live_until timestamptz;

-- Fires before presence_guard / presence_touch (alphabetical), so coordinates are wiped and changed_at is bumped for the expiry too.
--  * live -> live past live_until: switch off (a heartbeat can never extend a timer).
--  * off -> live with a stale live_until: the old timer is cleared, so an old end time never blocks a fresh session.
create or replace function private.presence_expire()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.live_until is not null and new.live_until <= now() then
    if new.is_live and old.is_live then
      new.is_live := false;
    elsif new.is_live and not old.is_live then
      new.live_until := null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists presence_expire on public.presence;
create trigger presence_expire before update on public.presence
  for each row execute function private.presence_expire();

-- null = until I stop. Otherwise 15, 30, 60, 120 or 240 minutes from now.
create or replace function public.set_live_timer(p_minutes integer)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_until timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_minutes is not null and p_minutes not in (15, 30, 60, 120, 240) then raise exception 'invalid_request'; end if;
  v_until := case when p_minutes is null then null else now() + make_interval(mins => p_minutes) end;
  update public.presence set live_until = v_until where user_id = me;
  return v_until;
end $$;
revoke all on function public.set_live_timer(integer) from public, anon;
grant execute on function public.set_live_timer(integer) to authenticated;

-- housekeeping also switches off expired timers
create or replace function private.clear_stale_presence()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.presence
     set is_live = false, lat = null, lng = null
   where (is_live or lat is not null or lng is not null)
     and (last_seen < now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
          or (is_live and live_until is not null and live_until <= now()));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.clear_stale_presence() from public, anon, authenticated;
