-- Events depth: waitlist when full, check-in with a code (shown as a QR by the host), organizer stats, and official club pages.
-- Privacy is unchanged: hosts see COUNTS only (never who is going or who checked in).

-- ---- schema ----------------------------------------------------------------------------------------------------------------------
alter table public.event_rsvps drop constraint if exists event_rsvps_status_check;
alter table public.event_rsvps add constraint event_rsvps_status_check check (status in ('going', 'interested', 'waitlist'));
alter table public.event_rsvps add column if not exists checked_in_at timestamptz;
create index if not exists event_rsvps_wait_idx on public.event_rsvps (event_id, created_at) where status = 'waitlist';

create or replace function private.checkin_code()
returns text language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; s text := ''; i int;
begin
  for i in 1..6 loop s := s || substr(a, 1 + floor(random() * 32)::int, 1); end loop;
  return s;
end $$;
revoke all on function private.checkin_code() from public, anon, authenticated;

alter table public.events add column if not exists checkin_code text;
update public.events set checkin_code = private.checkin_code() where checkin_code is null;
alter table public.events alter column checkin_code set default private.checkin_code();
alter table public.events alter column checkin_code set not null;

alter table public.circles add column if not exists official boolean not null default false;
alter table public.events add column if not exists circle_id uuid references public.circles (id) on delete set null;
create index if not exists events_circle_idx on public.events (circle_id, starts_at) where circle_id is not null;

-- ---- waitlist --------------------------------------------------------------------------------------------------------------------
-- Moves the longest-waiting people up while there is room. Called whenever a seat opens or capacity grows.
create or replace function private.event_promote(p_event uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cap int; v_going int; v_user uuid;
begin
  select capacity into v_cap from public.events where id = p_event;
  loop
    select count(*) into v_going from public.event_rsvps where event_id = p_event and status = 'going';
    exit when v_cap is not null and v_going >= v_cap;
    select user_id into v_user from public.event_rsvps where event_id = p_event and status = 'waitlist' order by created_at, user_id limit 1;
    exit when v_user is null;
    update public.event_rsvps set status = 'going' where event_id = p_event and user_id = v_user;
  end loop;
end $$;
revoke all on function private.event_promote(uuid) from public, anon, authenticated;

-- p_status: 'going' | 'interested' | null (remove). A full event puts "going" on the waitlist instead of failing.
create or replace function public.event_rsvp(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record; e public.events; v_new text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_status is not null and p_status not in ('going', 'interested') then raise exception 'invalid_action'; end if;
  select * into v from private.event_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v.is_mine then raise exception 'unavailable'; end if;
  if p_status is null then
    delete from public.event_rsvps where event_id = p_id and user_id = me;
    perform private.event_promote(p_id);
    return;
  end if;
  if v.phase not in ('upcoming', 'live') then raise exception 'unavailable'; end if;
  select * into e from public.events where id = p_id for update;      -- serialises capacity checks
  if p_status = 'going' and v.my_rsvp in ('going', 'waitlist') then return; end if;   -- already in; the waitlist keeps its order
  v_new := p_status;
  if p_status = 'going' and e.capacity is not null
     and (select count(*) from public.event_rsvps r where r.event_id = p_id and r.status = 'going') >= e.capacity then v_new := 'waitlist'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  insert into public.event_rsvps (event_id, user_id, status) values (p_id, me, v_new)
  on conflict (event_id, user_id) do update set status = excluded.status, checked_in_at = case when excluded.status = 'going' then public.event_rsvps.checked_in_at else null end;
  if v.my_rsvp = 'going' then perform private.event_promote(p_id); end if;   -- going -> interested frees a seat
end $$;

-- more room (host raised the capacity) also promotes
create or replace function public.event_update(p_id uuid, p_description text, p_venue text, p_starts_at timestamptz, p_ends_at timestamptz, p_capacity int)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_venue text := left(private.circle_text(p_venue), 160);
  v_desc  text := left(trim(private.circle_text(p_description, true)), 600);
  e public.events;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into e from public.events where id = p_id and host_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  if e.status = 'cancelled' or coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then raise exception 'unavailable'; end if;
  if char_length(v_venue) > 80 or char_length(v_desc) > 400
     or p_starts_at is null or p_starts_at < now() - interval '1 hour' or p_starts_at > now() + make_interval(days => private.event_limit('max_days_ahead'))
     or (p_ends_at is not null and (p_ends_at <= p_starts_at or p_ends_at > p_starts_at + make_interval(hours => private.event_limit('max_hours'))))
     or (p_capacity is not null and (p_capacity not between 2 and private.event_limit('capacity_max')
          or p_capacity < (select count(*) from public.event_rsvps r where r.event_id = p_id and r.status = 'going')))
  then raise exception 'invalid_event'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  update public.events set description = v_desc, venue = v_venue, starts_at = p_starts_at, ends_at = p_ends_at, capacity = p_capacity, updated_at = now() where id = p_id;
  perform private.event_promote(p_id);
end $$;

-- my place in the queue (1 = next), or null when I am not waitlisted
create or replace function public.event_waitlist_position(p_id uuid)
returns int language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return (select x.pos from (select r.user_id, row_number() over (order by r.created_at, r.user_id)::int as pos
                               from public.event_rsvps r where r.event_id = p_id and r.status = 'waitlist') x where x.user_id = me);
end $$;

-- ---- check-in --------------------------------------------------------------------------------------------------------------------
-- Host only. The app shows it as a QR code that opens the event page with the code filled in.
create or replace function public.event_checkin_code(p_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); v text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select checkin_code into v from public.events where id = p_id and host_id = me and status = 'active';
  if v is null then raise exception 'not_found'; end if;
  return v;
end $$;

-- Someone who is "going" checks in with the host's code, from one hour before the start until one hour after the end.
create or replace function public.event_checkin(p_id uuid, p_code text)
returns timestamptz language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; r public.event_rsvps;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('event_checkin', 12);
  select * into e from public.events where id = p_id and status = 'active';
  if not found then raise exception 'unavailable'; end if;
  select * into r from public.event_rsvps where event_id = p_id and user_id = me and status = 'going';
  if not found then raise exception 'unavailable'; end if;
  if now() < e.starts_at - interval '1 hour' or now() > coalesce(e.ends_at, e.starts_at + interval '3 hours') + interval '1 hour' then raise exception 'checkin_closed'; end if;
  if r.checked_in_at is not null then return r.checked_in_at; end if;
  if upper(trim(coalesce(p_code, ''))) is distinct from e.checkin_code then raise exception 'invalid_code'; end if;
  update public.event_rsvps set checked_in_at = now() where event_id = p_id and user_id = me;
  return now();
end $$;

-- Host (or a moderator): counts only.
create or replace function public.event_stats(p_id uuid)
returns table (going int, interested int, waitlist int, checked_in int, capacity int, phase text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.events where id = p_id;
  if not found or (e.host_id <> me and not private.is_admin(me)) then raise exception 'not_found'; end if;
  return query select
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'going'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'interested'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'waitlist'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.checked_in_at is not null),
    e.capacity,
    case when e.status = 'cancelled' then 'cancelled'
         when coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then 'ended'
         when e.starts_at <= now() then 'live' else 'upcoming' end;
end $$;

-- ---- official clubs --------------------------------------------------------------------------------------------------------------
create or replace function public.admin_circle_official(p_circle uuid, p_on boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.circles set official = coalesce(p_on, false) where id = p_circle and status = 'active';
  if not found then raise exception 'not_found'; end if;
end $$;

-- The (short) list of moderator-approved clubs. The app uses it to show the "Official" badge.
create or replace function public.official_clubs()
returns table (id uuid, name text, topic text, member_count int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query select c.id, c.name, c.topic, c.member_count from public.circles c
   where c.official and c.status = 'active' and (c.created_by is null or not private.is_blocked_pair(auth.uid(), c.created_by))
   order by c.member_count desc, c.name limit 100;
end $$;

-- A host who owns or moderates a club can put an event on that club's page (null removes it). Official clubs only.
create or replace function public.event_set_club(p_event uuid, p_circle uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from public.events where id = p_event and host_id = me and status <> 'hidden') then raise exception 'not_found'; end if;
  if p_circle is not null and not (
       exists (select 1 from public.circles c where c.id = p_circle and c.official and c.status = 'active')
       and coalesce(private.circle_role(p_circle, me) in ('owner', 'mod'), false)) then raise exception 'forbidden'; end if;
  update public.events set circle_id = p_circle, updated_at = now() where id = p_event;
end $$;

-- Which club (if any) each of these events belongs to. Only events the viewer may see.
create or replace function public.event_clubs(p_ids uuid[])
returns table (event_id uuid, circle_id uuid, circle_name text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query select e.id, c.id, c.name from public.events e
    join public.circles c on c.id = e.circle_id and c.official and c.status = 'active'
   where e.id = any (p_ids[1:60]) and exists (select 1 from private.event_view(me) v where v.id = e.id);
end $$;

-- Upcoming events of a club.
create or replace function public.circle_events(p_circle uuid)
returns table (id uuid, title text, starts_at timestamptz, venue text, category text, going_count int, capacity int, phase text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query select v.id, v.title, v.starts_at, v.venue, v.category, v.going_count, v.capacity, v.phase
    from private.event_view(me) v join public.events e on e.id = v.id
   where e.circle_id = p_circle and v.phase in ('upcoming', 'live') order by v.starts_at limit 20;
end $$;

-- ---- export hook: keep every key accumulated so far ------------------------------------------------------------------------------
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user),
    'event_checkins', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'checked_in_at', r.checked_in_at) order by r.checked_in_at)
                                 from public.event_rsvps r where r.user_id = p_user and r.checked_in_at is not null), '[]'::jsonb)
  )
$$;
revoke all on function private.event_promote(uuid), private.export_extras(uuid) from public, anon, authenticated;

revoke all on function public.event_waitlist_position(uuid), public.event_checkin_code(uuid), public.event_checkin(uuid, text), public.event_stats(uuid),
  public.admin_circle_official(uuid, boolean), public.official_clubs(), public.event_set_club(uuid, uuid), public.event_clubs(uuid[]), public.circle_events(uuid) from public, anon;
grant execute on function public.event_waitlist_position(uuid), public.event_checkin_code(uuid), public.event_checkin(uuid, text), public.event_stats(uuid),
  public.admin_circle_official(uuid, boolean), public.official_clubs(), public.event_set_club(uuid, uuid), public.event_clubs(uuid[]), public.circle_events(uuid) to authenticated;
