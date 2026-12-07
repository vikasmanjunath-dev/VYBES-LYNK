-- Multi-campus data model. One deployment can hold several colleges; students only ever see students of their own campus.
-- Behaviour with one campus is unchanged: every profile gets the default campus and `private.same_campus` is always true.
--   * public.campuses: id, slug, name, email_domains (null = use private.config allowed_email_domains), bounds (null = use private.config campus_bounds)
--   * profiles.campus_id (not null, defaults to the default campus); a BEFORE INSERT trigger picks the campus from the e-mail domain
--   * private.is_blocked_pair() now also answers true for two people on different campuses. It is the choke point behind profiles RLS,
--     search, map, suggestions, circles, team-ups, events, boards, feed, rooms and chat, so one change hides every other campus everywhere.
--   * update_presence() checks the position against the student's own campus bounds.
-- Adding a second campus (owner decision, see docs/design/P9_DESIGN_NOTES.md section 3): add its domain to private.config allowed_email_domains,
-- insert a campuses row with its email_domains (and bounds), then run supabase/tests/p25.sql-style checks. Moderators stay global for now.
-- Down: rollbacks/20261208000000_multi_campus.down.sql
create table if not exists public.campuses (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,30}$'),
  name          text not null check (char_length(name) between 2 and 80),
  email_domains text[] check (email_domains is null or (cardinality(email_domains) between 1 and 10)),
  bounds        jsonb,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
alter table public.campuses enable row level security;
revoke all on public.campuses from public, anon, authenticated;
insert into public.campuses (slug, name) values ('dsatm', 'DSATM, Bengaluru') on conflict (slug) do nothing;

create or replace function private.default_campus()
returns uuid language sql stable security definer set search_path = '' as $$ select id from public.campuses where slug = 'dsatm' $$;
revoke all on function private.default_campus() from public, anon, authenticated;

alter table public.profiles add column if not exists campus_id uuid references public.campuses (id);
update public.profiles set campus_id = private.default_campus() where campus_id is null;
alter table public.profiles alter column campus_id set default private.default_campus();
alter table public.profiles alter column campus_id set not null;
create index if not exists profiles_campus_idx on public.profiles (campus_id);

-- the campus follows the e-mail domain when a campus lists it; otherwise the default campus
create or replace function private.profile_campus()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_dom text; v_id uuid;
begin
  select lower(split_part(u.email, '@', 2)) into v_dom from auth.users u where u.id = new.id;
  if v_dom is not null and v_dom <> '' then
    select c.id into v_id from public.campuses c where c.active and c.email_domains is not null and v_dom = any (c.email_domains) order by c.created_at limit 1;
    if v_id is not null then new.campus_id := v_id; end if;
  end if;
  return new;
end $$;
revoke all on function private.profile_campus() from public, anon, authenticated;
drop trigger if exists profile_campus on public.profiles;
create trigger profile_campus before insert on public.profiles for each row execute function private.profile_campus();

-- a campus cannot be changed by the student (profiles_update_own is column-wide, so guard it)
create or replace function private.profile_campus_lock()   -- security invoker on purpose: current_user is the caller's role
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.campus_id is distinct from old.campus_id and current_user in ('authenticated', 'anon') then raise exception 'forbidden'; end if;
  return new;
end $$;
revoke all on function private.profile_campus_lock() from public, anon, authenticated;
drop trigger if exists profile_campus_lock on public.profiles;
create trigger profile_campus_lock before update of campus_id on public.profiles for each row execute function private.profile_campus_lock();

create or replace function private.same_campus(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.profiles q on q.campus_id = p.campus_id where p.id = a and q.id = b)
$$;
revoke all on function private.same_campus(uuid, uuid) from public, anon, authenticated;

create or replace function private.is_blocked_pair(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  ) or not private.same_campus(a, b)
$$;

create or replace function private.campus_bounds(u uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select c.bounds from public.campuses c join public.profiles p on p.campus_id = c.id where p.id = u), private.cfg('campus_bounds'))
$$;
revoke all on function private.campus_bounds(uuid) from public, anon, authenticated;

create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.campus_bounds(auth.uid());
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
