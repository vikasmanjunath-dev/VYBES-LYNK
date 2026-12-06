-- P4 Campus events + RSVP. Idempotent. Down: rollbacks/20261117000000_p4_events.down.sql
-- Any student can post an event (venue is free text; no location is stored). Others mark "going" (capacity-checked) or "interested".
-- Privacy: nobody gets an attendee list. People see counts, and which of THEIR OWN accepted connections are going (up to 3 names);
-- RSVPing therefore lets your connections see it, and the app says so. The host sees counts only. Tables are RPC-only (RLS on, no policies).
-- Visibility: others see active events until they end; the host always sees their own (not hidden) events; people who RSVPed still see a
-- cancelled event until its end time so they learn it is off. Blocks, sanctioned hosts, hidden (moderated) events are never shown.
-- Limits are constants in private.event_limit() (private.cfg() is an allow-list and stays untouched).

create or replace function private.event_limit(k text)
returns int language sql immutable set search_path = '' as $$
  select case k when 'upcoming_hosted' then 3 when 'creates_per_day' then 5 when 'actions_per_hour' then 60 when 'max_days_ahead' then 90
                when 'max_hours' then 12 when 'capacity_max' then 1000 end
$$;

create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  host_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 4 and 80),
  description text not null default '' check (char_length(description) <= 400),
  category    text not null check (category in ('academic', 'cultural', 'sports', 'tech', 'club', 'social', 'other')),
  venue       text not null default '' check (char_length(venue) <= 80),
  starts_at   timestamptz not null,
  ends_at     timestamptz check (ends_at is null or ends_at > starts_at),
  capacity    int check (capacity is null or capacity between 2 and 1000),
  status      text not null default 'active' check (status in ('active', 'cancelled', 'hidden')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists events_start_idx on public.events (starts_at) where status <> 'hidden';
create index if not exists events_host_idx on public.events (host_id, starts_at desc);

create table if not exists public.event_rsvps (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  status     text not null check (status in ('going', 'interested')),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists event_rsvps_user_idx on public.event_rsvps (user_id, status);

create table if not exists public.event_reports (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists event_reports_open_uidx on public.event_reports (reporter_id, event_id) where status = 'open';
create index if not exists event_reports_status_idx on public.event_reports (status, created_at desc);

alter table public.events        enable row level security;
alter table public.event_rsvps   enable row level security;
alter table public.event_reports enable row level security;
revoke all on public.events, public.event_rsvps, public.event_reports from public, anon, authenticated;

-- ---- view ------------------------------------------------------------------------------------------------------------------------
create or replace function private.event_view(p_viewer uuid)
returns table (id uuid, title text, description text, category text, venue text, starts_at timestamptz, ends_at timestamptz, capacity int,
               phase text, created_at timestamptz, host_id uuid, host_name text, host_avatar text, is_mine boolean,
               going_count int, interested_count int, my_rsvp text, friends_going int, friend_names text[])
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, e.category, e.venue, e.starts_at, e.ends_at, e.capacity,
         case when e.status = 'cancelled' then 'cancelled'
              when coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then 'ended'
              when e.starts_at <= now() then 'live' else 'upcoming' end,
         e.created_at, e.host_id, h.full_name, h.avatar_url, (e.host_id = p_viewer),
         (select count(*)::int from public.event_rsvps r where r.event_id = e.id and r.status = 'going'),
         (select count(*)::int from public.event_rsvps r where r.event_id = e.id and r.status = 'interested'),
         me.status,
         f.n, f.names
    from public.events e
    join public.profiles h on h.id = e.host_id
    left join public.event_rsvps me on me.event_id = e.id and me.user_id = p_viewer
    left join lateral (
      select count(*)::int as n, (array_agg(p.full_name order by p.full_name))[1:3] as names
        from public.event_rsvps r
        join public.connections c on c.status = 'accepted'
         and ((c.requester_id = p_viewer and c.receiver_id = r.user_id) or (c.receiver_id = p_viewer and c.requester_id = r.user_id))
        join public.profiles p on p.id = r.user_id
       where r.event_id = e.id and r.status = 'going'
         and not private.is_blocked_pair(p_viewer, r.user_id) and not private.is_restricted(r.user_id)
    ) f on true
   where p_viewer is not null and not private.is_restricted(p_viewer) and e.status <> 'hidden'
     and (e.host_id = p_viewer
          or (not private.is_restricted(e.host_id) and not private.is_blocked_pair(p_viewer, e.host_id)
              and coalesce(e.ends_at, e.starts_at + interval '3 hours') >= now()
              and (e.status = 'active' or me.user_id is not null)))
$$;

-- ---- RPCs ------------------------------------------------------------------------------------------------------------------------
-- p_scope: 'upcoming' (default; not ended, not cancelled), 'going' (events I RSVPed to), 'mine' (events I host, any phase)
create or replace function public.event_list(
  p_query text default null, p_category text default null, p_scope text default 'upcoming',
  p_limit int default 30, p_offset int default 0, p_id uuid default null)
returns table (id uuid, title text, description text, category text, venue text, starts_at timestamptz, ends_at timestamptz, capacity int,
               phase text, created_at timestamptz, host_id uuid, host_name text, host_avatar text, is_mine boolean,
               going_count int, interested_count int, my_rsvp text, friends_going int, friend_names text[])
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_q text := nullif(left(private.circle_text(p_query), 40), '');
  v_max_off int := (private.cfg('search_max_offset') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_scope is not null and p_scope not in ('upcoming', 'going', 'mine') then raise exception 'invalid_action'; end if;
  return query
  select v.id, v.title, v.description, v.category, v.venue, v.starts_at, v.ends_at, v.capacity, v.phase, v.created_at, v.host_id, v.host_name,
         v.host_avatar, v.is_mine, v.going_count, v.interested_count, v.my_rsvp, v.friends_going, v.friend_names
    from private.event_view(me) v
   where (p_id is null or v.id = p_id)
     and (p_id is not null
          or case coalesce(p_scope, 'upcoming')
               when 'mine' then v.is_mine
               when 'going' then v.my_rsvp is not null
               else v.phase in ('upcoming', 'live') end)
     and (p_category is null or v.category = p_category)
     and (v_q is null or v.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.venue ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
   order by case when coalesce(p_scope, 'upcoming') = 'mine' then null else v.starts_at end asc nulls last,
            case when coalesce(p_scope, 'upcoming') = 'mine' then v.starts_at end desc nulls last, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), v_max_off);
end $$;

create or replace function public.event_create(p_title text, p_category text, p_starts_at timestamptz, p_ends_at timestamptz default null,
                                               p_venue text default '', p_description text default '', p_capacity int default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_title text := left(private.circle_text(p_title), 120);
  v_venue text := left(private.circle_text(p_venue), 160);
  v_desc  text := left(trim(private.circle_text(p_description, true)), 600);
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if char_length(v_title) not between 4 and 80 or char_length(v_venue) > 80 or char_length(v_desc) > 400
     or p_category is null or p_category not in ('academic', 'cultural', 'sports', 'tech', 'club', 'social', 'other')
     or p_starts_at is null or p_starts_at < now() - interval '1 hour' or p_starts_at > now() + make_interval(days => private.event_limit('max_days_ahead'))
     or (p_ends_at is not null and (p_ends_at <= p_starts_at or p_ends_at > p_starts_at + make_interval(hours => private.event_limit('max_hours'))))
     or (p_capacity is not null and p_capacity not between 2 and private.event_limit('capacity_max'))
  then raise exception 'invalid_event'; end if;
  perform private.circle_throttle('event_create', private.event_limit('creates_per_day'), interval '24 hours');
  if (select count(*) from public.events where host_id = me and status = 'active'
        and coalesce(ends_at, starts_at + interval '3 hours') >= now()) >= private.event_limit('upcoming_hosted')
  then raise exception 'event_limit'; end if;
  insert into public.events (host_id, title, description, category, venue, starts_at, ends_at, capacity)
  values (me, v_title, v_desc, p_category, v_venue, p_starts_at, p_ends_at, p_capacity) returning events.id into v_id;
  return v_id;
end $$;

-- host: change what people need to know; capacity never drops below the number already going; time changes keep the same limits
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

create or replace function public.event_cancel(p_id uuid, p_cancelled boolean default true)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into e from public.events where id = p_id and host_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  if coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then raise exception 'unavailable'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  if coalesce(p_cancelled, true) then
    update public.events set status = 'cancelled', updated_at = now() where id = p_id;
  else
    if (select count(*) from public.events where host_id = me and status = 'active'
          and coalesce(ends_at, starts_at + interval '3 hours') >= now()) >= private.event_limit('upcoming_hosted') then raise exception 'event_limit'; end if;
    update public.events set status = 'active', updated_at = now() where id = p_id;
  end if;
end $$;

-- p_status: 'going' | 'interested' | null (remove my RSVP)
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

create or replace function public.event_report(p_id uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.event_view(me) v where v.id = p_id and not v.is_mine) then raise exception 'unavailable'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then raise exception 'invalid_report'; end if;
  if (select count(*) from public.event_reports where reporter_id = me and created_at > now() - interval '1 hour')
       >= (private.cfg('report_rate_limit_per_hour') #>> '{}')::int then raise exception 'rate_limited'; end if;
  insert into public.event_reports (event_id, reporter_id, reason) values (p_id, me, trim(private.circle_text(p_reason, true)));
exception when unique_violation then
  raise exception 'already_reported';
end $$;

create or replace function public.admin_event_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, event_id uuid, event_title text, event_status text,
               host_id uuid, host_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.event_id, e.title, e.status,
         e.host_id, hp.full_name, (select count(distinct x.reporter_id) from public.event_reports x where x.event_id = r.event_id)
    from public.event_reports r
    join public.events e on e.id = r.event_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles hp on hp.id = e.host_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_event_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_event uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.event_id into v_event from public.event_reports r where r.id = p_report;
  if v_event is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.event_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.events set status = 'hidden', updated_at = now() where id = v_event;
    update public.event_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where event_id = v_event and status = 'open';
  else
    update public.events set status = 'active', updated_at = now() where id = v_event and status = 'hidden';
    update public.event_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;

create or replace function public.export_my_data()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_out jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from private.api_log where user_id = me and kind = 'export' and created_at > now() - interval '1 hour')
       >= (private.cfg('export_per_hour') #>> '{}')::int then
    raise exception 'rate_limited';
  end if;
  insert into private.api_log (user_id, kind) values (me, 'export');

  select jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at) from auth.users u where u.id = me),
    'profile', (select to_jsonb(p) - 'usn_hash' from public.profiles p where p.id = me),
    'private_settings', (select to_jsonb(pp) from public.profile_private pp where pp.user_id = me),
    'presence', (select to_jsonb(pr) - 'changed_at' from public.presence pr where pr.user_id = me),
    'connections', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.connections c
                              where me in (c.requester_id, c.receiver_id)), '[]'::jsonb),
    'blocks', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at) from public.blocks b where b.blocker_id = me), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.messages m
                           join public.connections c on c.id = m.connection_id where me in (c.requester_id, c.receiver_id)), '[]'::jsonb),
    'reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reported_id', r.reported_id, 'category', r.category,
                                'reason', r.reason, 'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.reports r where r.reporter_id = me), '[]'::jsonb),
    'circles', coalesce((select jsonb_agg(jsonb_build_object('circle_id', m.circle_id, 'name', c.name, 'role', m.role, 'joined_at', m.joined_at)
                                order by m.joined_at) from public.circle_members m join public.circles c on c.id = m.circle_id
                          where m.user_id = me), '[]'::jsonb),
    'circle_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'circle_id', r.circle_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.circle_reports r where r.reporter_id = me), '[]'::jsonb),
    'teamups', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'title', t.title, 'details', t.details, 'subject', t.subject,
                                'slots', t.slots, 'status', t.status, 'expires_at', t.expires_at, 'created_at', t.created_at) order by t.created_at)
                                from public.teamups t where t.author_id = me), '[]'::jsonb),
    'teamup_responses', coalesce((select jsonb_agg(jsonb_build_object('teamup_id', r.teamup_id, 'note', r.note, 'status', r.status, 'created_at', r.created_at)
                                order by r.created_at) from public.teamup_responses r where r.user_id = me), '[]'::jsonb),
    'teamup_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'teamup_id', r.teamup_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.teamup_reports r where r.reporter_id = me), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'category', e.category, 'venue', e.venue, 'starts_at', e.starts_at,
                                'ends_at', e.ends_at, 'capacity', e.capacity, 'status', e.status, 'created_at', e.created_at) order by e.created_at)
                                from public.events e where e.host_id = me), '[]'::jsonb),
    'event_rsvps', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.event_rsvps r where r.user_id = me), '[]'::jsonb),
    'event_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'event_id', r.event_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.event_reports r where r.reporter_id = me), '[]'::jsonb),
    'moderation', (select jsonb_build_object('status', s.status, 'until', s.until) from private.sanctions s where s.user_id = me),
    'not_included', jsonb_build_array('reports other people made about you and moderator notes (they contain other people''s data)',
                                      'internal fingerprints used for sign-up checks')
  ) into v_out;
  return v_out;
end $$;





-- ---- housekeeping: expired / closed posts go 30 days after they end; resolved reports follow the report-evidence retention period -------------------------------------------------
create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
declare v_days int := nullif(private.cfg('chat_retention_days') #>> '{}', 'null')::int;
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
  delete from private.api_log where created_at < now() - interval '2 days';
  delete from private.request_log where created_at < now() - interval '2 days';   -- the rate limit only looks back 1 hour
  delete from public.circle_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  delete from public.teamups where expires_at < now() - interval '30 days' or (status = 'closed' and updated_at < now() - interval '30 days');
  delete from public.teamup_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  delete from public.events where coalesce(ends_at, starts_at + interval '3 hours') < now() - interval '30 days';
  delete from public.event_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- privileges --------------------------------------------------------------------------------------------------------------------
revoke all on function private.event_limit(text), private.event_view(uuid) from public, anon, authenticated;
revoke all on function
  public.event_list(text, text, text, int, int, uuid), public.event_create(text, text, timestamptz, timestamptz, text, text, int),
  public.event_update(uuid, text, text, timestamptz, timestamptz, int), public.event_cancel(uuid, boolean), public.event_rsvp(uuid, text),
  public.event_report(uuid, text), public.admin_event_reports(text, int), public.admin_event_act(uuid, text, text), public.export_my_data() from public, anon;
grant execute on function
  public.event_list(text, text, text, int, int, uuid), public.event_create(text, text, timestamptz, timestamptz, text, text, int),
  public.event_update(uuid, text, text, timestamptz, timestamptz, int), public.event_cancel(uuid, boolean), public.event_rsvp(uuid, text),
  public.event_report(uuid, text), public.admin_event_reports(text, int), public.admin_event_act(uuid, text, text), public.export_my_data() to authenticated;
