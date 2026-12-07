-- DOWN for 20261208000000_multi_campus.sql (only safe while every profile is on the default campus)
create or replace function private.is_blocked_pair(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;
create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
  v_plat double precision; v_plng double precision; v_pseen timestamptz; v_plive boolean;
  v_dt   double precision; v_d double precision;
  v_unv  timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if random() < 0.02 then perform private.clear_stale_presence(); end if;
  if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then
    raise exception 'consent_required';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  select ghost, lat, lng, last_seen, is_live, unverified_until
    into v_ghost, v_plat, v_plng, v_pseen, v_plive, v_unv
    from public.presence where user_id = me;

  if coalesce(v_ghost, false) then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'ok';
  end if;

  if p_lat < (b ->> 'south')::float8 or p_lat > (b ->> 'north')::float8
     or p_lng < (b ->> 'west')::float8 or p_lng > (b ->> 'east')::float8 then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'outside_campus';
  end if;

  -- Sa-05: the position is self-reported, so a teleport is the one cheap thing we can detect. A jump that is both long and faster than
  -- anyone can travel between two heartbeats marks the location "unverified" for a while; it is then shown to connections only.
  if coalesce(v_plive, false) and v_plat is not null and v_plng is not null and v_pseen is not null then
    v_dt := greatest(extract(epoch from now() - v_pseen), 1);
    v_d  := private.distance_m(v_plat, v_plng, p_lat, p_lng);
    if v_d > (private.cfg('presence_min_jump_m') #>> '{}')::float8
       and v_d / v_dt > (private.cfg('presence_max_speed_mps') #>> '{}')::float8 then
      v_unv := now() + make_interval(mins => (private.cfg('presence_unverified_minutes') #>> '{}')::int);
    end if;
  end if;

  update public.presence
     set is_live = true,
         lat = round(p_lat::numeric, 4)::float8,
         lng = round(p_lng::numeric, 4)::float8,
         last_seen = now(),
         unverified_until = v_unv
   where user_id = me;
  return 'ok';
end $$;

create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win,
           (private.cfg('map_coarse_decimals') #>> '{}')::int as dec
  ), v as materialized (
    select p_viewer as uid where p_viewer is not null and not private.is_restricted(p_viewer)
  ), conn as materialized (
    select c.receiver_id as other from public.connections c, v where c.status = 'accepted' and c.requester_id = v.uid
    union
    select c.requester_id from public.connections c, v where c.status = 'accepted' and c.receiver_id = v.uid
  ), blk as materialized (
    select b.blocked_id as other from public.blocks b, v where b.blocker_id = v.uid
    union
    select b.blocker_id from public.blocks b, v where b.blocked_id = v.uid
  ), rst as materialized (
    select s.user_id from private.sanctions s
     where s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))
  ), vis as materialized (
    select pr.*, (pr.user_id = v.uid or exists (select 1 from conn where conn.other = pr.user_id)) as exact,
           (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null and pr.last_seen > now() - cfg.win) as pin
      from v
      cross join cfg
      join public.presence pr on true
      left join public.profile_private pp on pp.user_id = pr.user_id
     where (   (pr.is_live and not pr.ghost and pr.last_seen > now() - cfg.win)
            or (p_since is not null and (pr.changed_at >= p_since
                                          or (pr.is_live and not pr.ghost and pr.last_seen >= p_since - cfg.win))))
       and (pr.user_id = v.uid
            or (    not exists (select 1 from blk where blk.other = pr.user_id)
                and not exists (select 1 from rst where rst.user_id = pr.user_id)
                and (   exists (select 1 from conn where conn.other = pr.user_id)
                     or (coalesce(pp.visibility, 'connections') = 'everyone'
                         and coalesce(pr.unverified_until, '-infinity') <= now()))))
  )
  select vis.user_id,
         case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end,
         case when vis.exact or vis.lng is null then vis.lng else round(vis.lng::numeric, cfg.dec)::float8 end,
         case when vis.exact then vis.last_seen else date_trunc('minute', vis.last_seen) end,
         vis.changed_at, vis.pin
    from vis cross join cfg
$$;
drop trigger if exists profile_campus_lock on public.profiles;
drop trigger if exists profile_campus on public.profiles;
drop function if exists private.profile_campus_lock(), private.profile_campus(), private.same_campus(uuid, uuid), private.campus_bounds(uuid);
alter table public.profiles drop column if exists campus_id;
drop function if exists private.default_campus();
drop table if exists public.campuses;
