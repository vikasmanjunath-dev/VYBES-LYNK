-- A host can change the venue or details of an event that started over an hour ago without moving its start. Idempotent.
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
     or p_starts_at is null
     or (p_starts_at < now() - interval '1 hour' and date_trunc('minute', p_starts_at) is distinct from date_trunc('minute', e.starts_at))   -- unchanged start of a running event
     or p_starts_at > now() + make_interval(days => private.event_limit('max_days_ahead'))
     or (p_ends_at is not null and (p_ends_at <= p_starts_at or p_ends_at > p_starts_at + make_interval(hours => private.event_limit('max_hours'))))
     or (p_capacity is not null and (p_capacity not between 2 and private.event_limit('capacity_max')
          or p_capacity < (select count(*) from public.event_rsvps r where r.event_id = p_id and r.status = 'going')))
  then raise exception 'invalid_event'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  update public.events set description = v_desc, venue = v_venue, starts_at = p_starts_at, ends_at = p_ends_at, capacity = p_capacity, updated_at = now() where id = p_id;
  perform private.event_promote(p_id);
end $$;
