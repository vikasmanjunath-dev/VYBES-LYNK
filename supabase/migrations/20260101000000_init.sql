-- =====================================================================
-- VYBES LYNK - initial schema, RLS, RPCs
-- Run in the Supabase SQL editor (or `supabase db push`).
-- Design rules:
--   * Clients never write presence / connections / blocks / reports directly.
--     All writes go through SECURITY DEFINER RPCs that enforce the rules.
--   * Every table has Row Level Security enabled.
--   * Sensitive columns (usn_hash) are hidden with column-level privileges.
--   * Tunable settings (campus bounds, email domains, USN format, limits)
--     live in private.config - see README "Changing the campus".
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Configuration (not readable through the API: schema "private" is not exposed)
-- ---------------------------------------------------------------------
create table private.config (
  key   text primary key,
  value jsonb not null
);
revoke all on private.config from public, anon, authenticated;

insert into private.config (key, value) values
  ('allowed_email_domains',       '["college.edu"]'::jsonb),
  ('usn_regex',                   '"^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}$"'::jsonb),
  -- DSATM (UNVERIFIED centre 12.825089, 77.515091, radius 300 m). Verify on a map, then adjust (see README; `npm run campus:sql`).
  ('campus_bounds',               '{"south":12.8224,"west":77.5123,"north":12.8278,"east":77.5179}'::jsonb),
  ('request_rate_limit_per_hour', '20'::jsonb),
  ('report_rate_limit_per_hour',  '10'::jsonb),
  ('decline_cooldown_hours',      '24'::jsonb),
  ('active_window_seconds',       '180'::jsonb),
  ('usn_pepper',                  to_jsonb(encode(extensions.gen_random_bytes(16), 'hex')))
on conflict (key) do nothing;

create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k
$$;

create or replace function private.usn_hash(p_usn text)
returns text language sql stable security definer set search_path = '' as $$
  select encode(
    extensions.digest((private.cfg('usn_pepper') #>> '{}') || upper(trim(p_usn)), 'sha256'),
    'hex')
$$;

create or replace function private.text_array_ok(arr text[], max_items int, max_len int)
returns boolean language sql immutable as $$
  select cardinality(arr) <= max_items
     and not exists (select 1 from unnest(arr) x where x is null or char_length(x) not between 1 and max_len)
$$;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(trim(full_name)) between 2 and 80),
  usn_hash    text not null,
  branch      text not null check (char_length(branch) between 1 and 60),
  course      text not null check (char_length(course) between 1 and 60),
  year        smallint not null check (year between 1 and 6),
  age         smallint check (age between 18 and 60),   -- DISPLAYED age: null when the user hides it (real age: profile_private.age)
  bio         text not null default '' check (char_length(bio) <= 280),
  avatar_url  text check (avatar_url is null or char_length(avatar_url) <= 500),
  interests   text[] not null default '{}' check (private.text_array_ok(interests, 10, 24)),
  vibes       text[] not null default '{}'
              check (cardinality(vibes) <= 3 and vibes <@ array[
                'Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm'
              ]::text[]),
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_usn_hash_uidx on public.profiles (usn_hash);
create index profiles_branch_idx    on public.profiles (branch);
create index profiles_course_idx    on public.profiles (course);
create index profiles_year_idx      on public.profiles (year);
create index profiles_age_idx       on public.profiles (age);
create index profiles_interests_gin on public.profiles using gin (interests);
create index profiles_vibes_gin     on public.profiles using gin (vibes);
create index profiles_name_trgm     on public.profiles using gin (full_name extensions.gin_trgm_ops);

create table public.profile_private (
  user_id             uuid primary key references public.profiles (id) on delete cascade,
  usn                 text not null,
  age                 smallint not null check (age between 18 and 60),
  show_age            boolean not null default true,
  visibility          text not null default 'everyone' check (visibility in ('everyone', 'connections')),
  terms_accepted_at   timestamptz,
  phone               text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  share_email         boolean not null default false,
  share_phone         boolean not null default false,
  share_usn           boolean not null default false,
  location_consent_at timestamptz
);

create table public.presence (
  user_id   uuid primary key references public.profiles (id) on delete cascade,
  lat       double precision,
  lng       double precision,
  is_live   boolean not null default false,
  ghost     boolean not null default false,
  last_seen timestamptz not null default now()
);
create index presence_live_idx on public.presence (last_seen desc) where is_live;

create table public.connections (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id  uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (requester_id <> receiver_id)
);
-- exactly one row per unordered pair => no duplicate / mirrored requests
create unique index connections_pair_uidx
  on public.connections (least(requester_id, receiver_id), greatest(requester_id, receiver_id));
create index connections_requester_idx on public.connections (requester_id, status);
create index connections_receiver_idx  on public.connections (receiver_id, status);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  created_at  timestamptz not null default now(),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz
);
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);
create index reports_reported_idx on public.reports (reported_id);
create index reports_status_idx   on public.reports (status, created_at desc);

create table private.request_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index request_log_user_idx on private.request_log (user_id, created_at desc);

-- Moderators. Bootstrap in the SQL editor (see README):
--   insert into private.admins select id from auth.users where email = 'you@college.edu';
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- One sanction per user: warned (shown once) | suspended (optionally until a date) | banned.
create table private.sanctions (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  status     text not null check (status in ('warned', 'suspended', 'banned')),
  until      timestamptz,
  note       text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

-- 1:1 chat between ACCEPTED connections. Deleted with the connection (unconnect / block / account deletion).
create table public.messages (
  id            uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.connections (id) on delete cascade,
  sender_id     uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (char_length(trim(body)) between 1 and 1000),
  created_at    timestamptz not null default now(),
  read_at       timestamptz
);
create index messages_conn_idx   on public.messages (connection_id, created_at desc);
create index messages_unread_idx on public.messages (connection_id) where read_at is null;

revoke all on private.admins, private.sanctions from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------
create or replace function private.is_blocked_pair(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;

create or replace function private.is_restricted(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.sanctions
     where user_id = u
       and (status = 'banned' or (status = 'suspended' and (until is null or until > now())))
  )
$$;

create or replace function private.assert_active()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if private.is_restricted(auth.uid()) then raise exception 'account_restricted'; end if;
end $$;

-- Map visibility: 'everyone' (default) or 'connections' (accepted connections only). Always true for myself.
create or replace function private.can_see_on_map(viewer uuid, owner uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select viewer = owner
      or coalesce((select visibility from public.profile_private where user_id = owner), 'everyone') = 'everyone'
      or exists (
        select 1 from public.connections c
         where c.status = 'accepted'
           and least(c.requester_id, c.receiver_id) = least(viewer, owner)
           and greatest(c.requester_id, c.receiver_id) = greatest(viewer, owner))
$$;

create or replace function private.is_admin(u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = u)
$$;

create or replace function private.chat_connection(a uuid, b uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.connections
   where status = 'accepted'
     and least(requester_id, receiver_id) = least(a, b)
     and greatest(requester_id, receiver_id) = greatest(a, b)
$$;

create or replace function private.is_chat_member(conn uuid, u uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.connections c
     where c.id = conn and c.status = 'accepted' and u in (c.requester_id, c.receiver_id)
       and not private.is_blocked_pair(c.requester_id, c.receiver_id))
$$;

-- keeps profiles.age (public) in step with the private real age + the show_age switch
create or replace function private.sync_age()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set age = case when new.show_age then new.age end where id = new.user_id;
  return new;
end $$;

create or replace function private.normalize_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.full_name := regexp_replace(trim(new.full_name), '\s+', ' ', 'g');
  new.bio       := trim(coalesce(new.bio, ''));
  new.interests := coalesce(
    array(
      select s.tag from (
        select lower(trim(t.v)) as tag, min(t.ord) as first_pos
          from unnest(new.interests) with ordinality as t(v, ord)
         where trim(t.v) <> ''
         group by 1
      ) s order by s.first_pos),
    '{}');
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_normalize
  before insert or update on public.profiles
  for each row execute function private.normalize_profile();

-- Creates profile + private row + presence row when someone signs up.
-- Validates email domain and USN format on the SERVER (never trust the client).
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_domain text  := lower(split_part(coalesce(new.email, ''), '@', 2));
  v_domains jsonb := private.cfg('allowed_email_domains');
  v_usn    text  := upper(trim(coalesce(meta ->> 'usn', '')));
  v_age    smallint := coalesce((meta ->> 'age')::smallint, 0);
begin
  if jsonb_array_length(v_domains) > 0 and not (v_domains ? v_domain) then
    raise exception 'email_domain_not_allowed';
  end if;
  if v_usn !~ (private.cfg('usn_regex') #>> '{}') then
    raise exception 'invalid_usn';
  end if;
  if coalesce(meta ->> 'accepted_terms', '') <> 'true' then
    raise exception 'terms_required';
  end if;

  begin
    insert into public.profiles (id, full_name, usn_hash, branch, course, year, age, interests, vibes)
    values (
      new.id,
      coalesce(meta ->> 'full_name', ''),
      private.usn_hash(v_usn),
      coalesce(meta ->> 'branch', ''),
      coalesce(meta ->> 'course', ''),
      coalesce((meta ->> 'year')::smallint, 0),
      v_age,
      '{}', '{}'
    );
  exception when unique_violation then
    raise exception 'usn_taken';
  end;

  insert into public.profile_private (user_id, usn, age, terms_accepted_at) values (new.id, v_usn, v_age, now());
  insert into public.presence (user_id) values (new.id);
  return new;
end $$;

create trigger profile_private_sync_age
  after update of age, show_age on public.profile_private
  for each row execute function private.sync_age();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.profile_private enable row level security;
alter table public.presence        enable row level security;
alter table public.connections     enable row level security;
alter table public.blocks          enable row level security;
alter table public.reports         enable row level security;
alter table public.messages        enable row level security;
alter table private.request_log    enable row level security;  -- no policies => no API access
alter table private.admins         enable row level security;
alter table private.sanctions      enable row level security;

-- profiles: everyone signed in can read, except people who blocked me / I blocked
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or (not private.is_blocked_pair(auth.uid(), id) and not private.is_restricted(id)));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- profile_private: owner only
create policy profile_private_select on public.profile_private for select to authenticated
  using (user_id = auth.uid());
create policy profile_private_update on public.profile_private for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- presence: my own row, or other people who are live + not ghost + fresh + not blocked.
-- (This policy is what lets Realtime deliver other people's pin updates.)
create policy presence_select on public.presence for select to authenticated
  using (
    user_id = auth.uid()
    or (
      is_live and not ghost and lat is not null and lng is not null
      and last_seen > now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
      and not private.is_blocked_pair(auth.uid(), user_id)
      and not private.is_restricted(user_id)
      and private.can_see_on_map(auth.uid(), user_id)
    )
  );

-- connections: participants only
create policy connections_select on public.connections for select to authenticated
  using (
    (requester_id = auth.uid() or receiver_id = auth.uid())
    and not private.is_blocked_pair(requester_id, receiver_id)
    and not private.is_restricted(case when requester_id = auth.uid() then receiver_id else requester_id end)
  );

-- messages: members of an accepted, unblocked connection (writes only through send_message / mark_read)
create policy messages_select on public.messages for select to authenticated
  using (private.is_chat_member(connection_id, auth.uid()));

-- blocks: only the blocker can see their own blocks
create policy blocks_select on public.blocks for select to authenticated
  using (blocker_id = auth.uid());

-- reports: no client access (write through report_user(); read via the dashboard / service role)
-- (RLS enabled with no policy => denied)

-- Table privileges (column-level where it matters)
revoke all on public.profiles, public.profile_private, public.presence,
              public.connections, public.blocks, public.reports, public.messages from anon, authenticated;

grant select (id, full_name, branch, course, year, age, bio, avatar_url, interests, vibes, created_at)
  on public.profiles to authenticated;
grant update (full_name, branch, course, year, bio, avatar_url, interests, vibes)
  on public.profiles to authenticated;

grant select (user_id, usn, age, show_age, visibility, phone, share_email, share_phone, share_usn, location_consent_at)
  on public.profile_private to authenticated;
grant update (age, show_age, visibility, phone, share_email, share_phone, share_usn)
  on public.profile_private to authenticated;

grant select on public.presence    to authenticated;
grant select on public.connections to authenticated;
grant select on public.blocks      to authenticated;
grant select on public.messages    to authenticated;

-- ---------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------

-- Sign-up helper (callable before login): is this USN free?
create or replace function public.usn_available(p_usn text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where usn_hash = private.usn_hash(p_usn))
$$;

create or replace function public.record_location_consent()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.profile_private
     set location_consent_at = coalesce(location_consent_at, now())
   where user_id = auth.uid();
end $$;

-- Heartbeat + go-live. Rounds to 4 decimals (~10 m), checks campus bounds, stores ONLY the latest position.
create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then
    raise exception 'consent_required';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  select ghost into v_ghost from public.presence where user_id = me;

  -- Ghost mode: I count as "live" for my own UI, but nothing is stored or shown.
  if coalesce(v_ghost, false) then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'ok';
  end if;

  if p_lat < (b ->> 'south')::float8 or p_lat > (b ->> 'north')::float8
     or p_lng < (b ->> 'west')::float8 or p_lng > (b ->> 'east')::float8 then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'outside_campus';
  end if;

  update public.presence
     set is_live = true,
         lat = round(p_lat::numeric, 4)::float8,
         lng = round(p_lng::numeric, 4)::float8,
         last_seen = now()
   where user_id = me;
  return 'ok';
end $$;

create or replace function public.stop_live()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.presence set is_live = false, lat = null, lng = null, last_seen = now() where user_id = auth.uid();
end $$;

create or replace function public.set_ghost(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.presence
     set ghost = coalesce(p_on, false),
         lat = case when coalesce(p_on, false) then null else lat end,
         lng = case when coalesce(p_on, false) then null else lng end
   where user_id = auth.uid();
end $$;

-- Everyone currently active (including me), minus blocked pairs. Never returns USN/email/phone.
create or replace function public.active_people()
returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz,
  lat double precision, lng double precision, last_seen timestamptz
) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at,
         pr.lat, pr.lng, pr.last_seen
    from public.presence pr
    join public.profiles p on p.id = pr.user_id
   where auth.uid() is not null
     and not private.is_restricted(auth.uid())
     and pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null
     and pr.last_seen > now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
     and (p.id = auth.uid() or (not private.is_blocked_pair(auth.uid(), p.id)
                                and not private.is_restricted(p.id)
                                and private.can_see_on_map(auth.uid(), p.id)))
$$;

-- Find people. p_query matches a name fragment OR an exact USN. Interests/vibes use "has any of".
create or replace function public.search_people(
  p_query     text   default null,
  p_branch    text   default null,
  p_course    text   default null,
  p_year      int    default null,
  p_age_min   int    default null,
  p_age_max   int    default null,
  p_interests text[] default null,
  p_vibes     text[] default null,
  p_limit     int    default 30,
  p_offset    int    default 0
) returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
declare
  q      text := nullif(trim(coalesce(p_query, '')), '');
  v_hash text;
  v_like text;
  v_int  text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if q is not null then
    v_like := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    if upper(q) ~ (private.cfg('usn_regex') #>> '{}') then v_hash := private.usn_hash(q); end if;
  end if;
  v_int := array(select lower(trim(x)) from unnest(coalesce(p_interests, '{}')) x where trim(x) <> '');

  return query
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at
    from public.profiles p
   where p.id <> auth.uid()
     and not private.is_blocked_pair(auth.uid(), p.id)
     and not private.is_restricted(p.id)
     and (q is null or p.full_name ilike v_like or (v_hash is not null and p.usn_hash = v_hash))
     and (nullif(trim(coalesce(p_branch, '')), '') is null or p.branch = p_branch)
     and (nullif(trim(coalesce(p_course, '')), '') is null or p.course = p_course)
     and (p_year is null or p.year = p_year)
     and (p_age_min is null or p.age >= p_age_min)
     and (p_age_max is null or p.age <= p_age_max)
     and (cardinality(v_int) = 0 or p.interests && v_int)
     and (p_vibes is null or cardinality(p_vibes) = 0 or p.vibes && p_vibes)
   order by p.full_name, p.id
   limit least(greatest(coalesce(p_limit, 30), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- ---- Request state machine: none -> pending -> accepted | declined (+ cancel, unconnect) ----
create or replace function public.send_request(p_receiver uuid)
returns public.connections language plpgsql security definer set search_path = '' as $$
declare
  me         uuid := auth.uid();
  v_limit    int  := (private.cfg('request_rate_limit_per_hour') #>> '{}')::int;
  v_cooldown interval := make_interval(hours => (private.cfg('decline_cooldown_hours') #>> '{}')::int);
  v_existing public.connections;
  v_found    boolean;
  v_out      public.connections;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_receiver is null or p_receiver = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_receiver)
     or private.is_blocked_pair(me, p_receiver) or private.is_restricted(p_receiver) then
    raise exception 'unavailable';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(me, p_receiver)::text || greatest(me, p_receiver)::text, 0));

  select * into v_existing from public.connections
   where least(requester_id, receiver_id) = least(me, p_receiver)
     and greatest(requester_id, receiver_id) = greatest(me, p_receiver);
  v_found := found;

  if v_found then
    if v_existing.status = 'accepted' then raise exception 'already_connected'; end if;
    if v_existing.status = 'pending' then
      if v_existing.requester_id = me then raise exception 'already_pending'; end if;
      raise exception 'incoming_pending';
    end if;
    if v_existing.status = 'declined' and v_existing.requester_id = me
       and v_existing.updated_at > now() - v_cooldown then
      raise exception 'cooldown';
    end if;
  end if;

  if (select count(*) from private.request_log
       where user_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into private.request_log (user_id) values (me);

  if v_found then
    update public.connections
       set requester_id = me, receiver_id = p_receiver, status = 'pending', updated_at = now()
     where id = v_existing.id
     returning * into v_out;
  else
    insert into public.connections (requester_id, receiver_id)
    values (me, p_receiver) returning * into v_out;
  end if;
  return v_out;
end $$;

create or replace function public.respond_request(p_id uuid, p_accept boolean)
returns public.connections language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_row public.connections;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v_row from public.connections where id = p_id for update;
  if not found or v_row.receiver_id <> me then raise exception 'not_found'; end if;
  if private.is_blocked_pair(v_row.requester_id, v_row.receiver_id) then raise exception 'unavailable'; end if;
  if v_row.status <> 'pending' then raise exception 'invalid_transition'; end if;
  update public.connections
     set status = case when p_accept then 'accepted' else 'declined' end, updated_at = now()
   where id = p_id returning * into v_row;
  return v_row;
end $$;

create or replace function public.cancel_request(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_row public.connections;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into v_row from public.connections where id = p_id for update;
  if not found or v_row.requester_id <> me then raise exception 'not_found'; end if;
  if v_row.status <> 'pending' then raise exception 'invalid_transition'; end if;
  delete from public.connections where id = p_id;
end $$;

create or replace function public.unconnect(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_row public.connections;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into v_row from public.connections where id = p_id for update;
  if not found or me not in (v_row.requester_id, v_row.receiver_id) then raise exception 'not_found'; end if;
  if v_row.status <> 'accepted' then raise exception 'invalid_transition'; end if;
  delete from public.connections where id = p_id;
end $$;

-- ---- Safety ----
create or replace function public.block_user(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, p_id) on conflict do nothing;
  delete from public.connections
   where least(requester_id, receiver_id) = least(me, p_id)
     and greatest(requester_id, receiver_id) = greatest(me, p_id);
end $$;

create or replace function public.unblock_user(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = p_id;
end $$;

-- Blocked profiles are hidden from me by RLS, so the list comes from here.
create or replace function public.list_blocked()
returns table (id uuid, full_name text, avatar_url text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.avatar_url, b.created_at
    from public.blocks b join public.profiles p on p.id = b.blocked_id
   where b.blocker_id = auth.uid()
   order by b.created_at desc
$$;

create or replace function public.report_user(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_limit int := (private.cfg('report_rate_limit_per_hour') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  if (select count(*) from public.reports
       where reporter_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, reported_id, reason) values (me, p_id, trim(p_reason));
end $$;

-- ---- Chat ----
create or replace function public.send_message(p_to uuid, p_body text)
returns public.messages language plpgsql security definer set search_path = '' as $$
declare
  me   uuid := auth.uid();
  v_c  uuid;
  v_b  text := trim(coalesce(p_body, ''));
  v_out public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  v_c := private.chat_connection(me, p_to);
  if v_c is null then raise exception 'not_connected'; end if;
  if private.is_blocked_pair(me, p_to) or private.is_restricted(p_to) then raise exception 'unavailable'; end if;
  if char_length(v_b) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from public.messages where sender_id = me and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'rate_limited';
  end if;
  insert into public.messages (connection_id, sender_id, body) values (v_c, me, v_b) returning * into v_out;
  return v_out;
end $$;

-- Newest first; the client reverses. p_before pages backwards.
create or replace function public.list_messages(p_with uuid, p_before timestamptz default null, p_limit int default 50)
returns setof public.messages language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_c uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(me, p_with);
  if v_c is null or private.is_blocked_pair(me, p_with) then return; end if;
  return query
    select * from public.messages m
     where m.connection_id = v_c and (p_before is null or m.created_at < p_before)
     order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;

create or replace function public.mark_read(p_with uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(auth.uid(), p_with);
  if v_c is null then return; end if;
  update public.messages set read_at = now()
   where connection_id = v_c and sender_id = p_with and read_at is null;
end $$;

create or replace function public.unread_counts()
returns table (sender_id uuid, n bigint) language sql stable security definer set search_path = '' as $$
  select m.sender_id, count(*)
    from public.messages m
    join public.connections c on c.id = m.connection_id and c.status = 'accepted'
   where auth.uid() is not null
     and m.sender_id <> auth.uid() and m.read_at is null
     and auth.uid() in (c.requester_id, c.receiver_id)
     and not private.is_blocked_pair(c.requester_id, c.receiver_id)
   group by m.sender_id
$$;

-- ---- Moderation ----
create or replace function public.am_i_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin(auth.uid())
$$;

-- My own account state, for the "suspended" screen and one-time warnings.
create or replace function public.my_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case
        when s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))
          then jsonb_build_object('status', s.status, 'until', s.until, 'note', s.note)
        when s.status = 'warned' then jsonb_build_object('status', 'warned', 'note', s.note)
        else jsonb_build_object('status', 'active') end
       from private.sanctions s where s.user_id = auth.uid()),
    jsonb_build_object('status', 'active'))
$$;

create or replace function public.ack_warning()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from private.sanctions where user_id = auth.uid() and status = 'warned';
end $$;

create or replace function public.admin_reports(p_status text default 'open', p_limit int default 50)
returns table (
  id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
  reporter_id uuid, reporter_name text, reported_id uuid, reported_name text, reported_avatar text,
  reported_report_count bigint, reported_state text
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note,
         r.reporter_id, rp.full_name, r.reported_id, dp.full_name, dp.avatar_url,
         (select count(*) from public.reports x where x.reported_id = r.reported_id),
         coalesce((select case when s.status = 'suspended' and s.until is not null and s.until <= now() then 'active' else s.status end
                     from private.sanctions s where s.user_id = r.reported_id), 'active')
    from public.reports r
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles dp on dp.id = r.reported_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

-- action: dismiss | warn | suspend | ban | remove_photo | restore
create or replace function public.admin_act(p_report uuid, p_action text, p_days int default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_r public.reports;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into v_r from public.reports where id = p_report for update;
  if not found then raise exception 'not_found'; end if;
  if p_action not in ('dismiss', 'warn', 'suspend', 'ban', 'remove_photo', 'restore') then raise exception 'invalid_action'; end if;
  if p_action <> 'dismiss' and (v_r.reported_id = me or private.is_admin(v_r.reported_id)) then raise exception 'forbidden'; end if;

  if p_action = 'warn' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'warned', v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status in ('suspended', 'banned') then private.sanctions.status else 'warned' end,
                                        note = excluded.note;
  elsif p_action = 'suspend' then
    insert into private.sanctions (user_id, status, until, note)
    values (v_r.reported_id, 'suspended', now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 365)), v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status = 'banned' then 'banned' else 'suspended' end,
                                        until = excluded.until, note = excluded.note;
  elsif p_action = 'ban' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'banned', v_note)
    on conflict (user_id) do update set status = 'banned', until = null, note = excluded.note;
  elsif p_action = 'remove_photo' then
    update public.profiles set avatar_url = null where id = v_r.reported_id;
  elsif p_action = 'restore' then
    delete from private.sanctions where user_id = v_r.reported_id;
  end if;

  if p_action in ('suspend', 'ban') then
    update public.presence set is_live = false, lat = null, lng = null where user_id = v_r.reported_id;
  end if;

  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
         action = p_action, admin_note = v_note, resolved_by = me, resolved_at = now()
   where id = p_report;
end $$;

-- Contact details: only for ACCEPTED connections and only what that user opted in to share.
create or replace function public.get_connection_contacts(p_other uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_pp public.profile_private;
  v_email text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (
    select 1 from public.connections
     where status = 'accepted'
       and least(requester_id, receiver_id) = least(me, p_other)
       and greatest(requester_id, receiver_id) = greatest(me, p_other)
  ) or private.is_blocked_pair(me, p_other) then
    return '{}'::jsonb;
  end if;
  select * into v_pp from public.profile_private where user_id = p_other;
  if not found then return '{}'::jsonb; end if;
  if v_pp.share_email then select email into v_email from auth.users where id = p_other; end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'email', v_email,
    'phone', case when v_pp.share_phone then v_pp.phone end,
    'usn',   case when v_pp.share_usn then v_pp.usn end
  ));
end $$;

-- Deletes the account; every table cascades from auth.users -> profiles.
-- (The client removes avatar files via the Storage API first.)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Optional housekeeping: switch off people whose heartbeat stopped, wiping their stored coordinates.
-- Schedule with pg_cron, e.g.:  select cron.schedule('vl-stale-presence','* * * * *','select private.clear_stale_presence()');
create or replace function private.clear_stale_presence()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.presence
     set is_live = false, lat = null, lng = null
   where (is_live or lat is not null)
     and last_seen < now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.clear_stale_presence() from public, anon, authenticated;

-- Function privileges: nothing is callable by anon except usn_available
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.record_location_consent(), public.update_presence(double precision, double precision),
  public.stop_live(), public.set_ghost(boolean), public.active_people(),
  public.search_people(text, text, text, int, int, int, text[], text[], int, int),
  public.send_request(uuid), public.respond_request(uuid, boolean), public.cancel_request(uuid),
  public.unconnect(uuid), public.block_user(uuid), public.unblock_user(uuid), public.list_blocked(),
  public.report_user(uuid, text), public.get_connection_contacts(uuid), public.delete_my_account(),
  public.send_message(uuid, text), public.list_messages(uuid, timestamptz, int), public.mark_read(uuid), public.unread_counts(),
  public.am_i_admin(), public.my_status(), public.ack_warning(),
  public.admin_reports(text, int), public.admin_act(uuid, text, int, text)
  to authenticated;
grant execute on function public.usn_available(text) to anon, authenticated;

-- Helpers used inside RLS policies / CHECK constraints must be executable by the API roles
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.is_blocked_pair(uuid, uuid), private.cfg(text), private.text_array_ok(text[], int, int),
  private.is_restricted(uuid), private.can_see_on_map(uuid, uuid), private.is_chat_member(uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.presence, public.connections, public.messages;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Storage: public "avatars" bucket, each user may only write inside their own folder (<uid>/...)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "avatars read" on storage.objects for select
  using (bucket_id = 'avatars');
create policy "avatars insert own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
