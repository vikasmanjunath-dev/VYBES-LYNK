-- DOWN for 20261201000000_event_depth.sql
drop function if exists public.event_waitlist_position(uuid), public.event_checkin_code(uuid), public.event_checkin(uuid, text), public.event_stats(uuid),
  public.admin_circle_official(uuid, boolean), public.official_clubs(), public.event_set_club(uuid, uuid), public.event_clubs(uuid[]), public.circle_events(uuid);
update public.event_rsvps set status = 'interested' where status = 'waitlist';
alter table public.event_rsvps drop constraint if exists event_rsvps_status_check;
alter table public.event_rsvps add constraint event_rsvps_status_check check (status in ('going', 'interested'));
drop index if exists public.event_rsvps_wait_idx;
alter table public.event_rsvps drop column if exists checked_in_at;
drop index if exists public.events_circle_idx;
alter table public.events drop column if exists circle_id, drop column if exists checkin_code;
alter table public.circles drop column if exists official;
drop function if exists private.event_promote(uuid), private.checkin_code();
create or replace function public.event_rsvp(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record; e public.events;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_status is not null and p_status not in ('going', 'interested') then raise exception 'invalid_action'; end if;
  select * into v from private.event_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v.is_mine then raise exception 'unavailable'; end if;
  if p_status is null then
    delete from public.event_rsvps where event_id = p_id and user_id = me;
    return;
  end if;
  if v.phase not in ('upcoming', 'live') then raise exception 'unavailable'; end if;
  select * into e from public.events where id = p_id for update;      -- serialises capacity checks
  if p_status = 'going' and e.capacity is not null and v.my_rsvp is distinct from 'going'
     and (select count(*) from public.event_rsvps r where r.event_id = p_id and r.status = 'going') >= e.capacity then raise exception 'event_full'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  insert into public.event_rsvps (event_id, user_id, status) values (p_id, me, p_status)
  on conflict (event_id, user_id) do update set status = excluded.status;
end $$;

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
end $$;

create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;
