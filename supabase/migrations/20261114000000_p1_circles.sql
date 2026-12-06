-- P1 Interest circles. Idempotent. Down: rollbacks/20261114000000_p1_circles.down.sql
-- Design: no client can read or write these tables directly (RLS on, no policies, privileges revoked); everything goes through
-- SECURITY DEFINER RPCs that check: signed in, not sanctioned, block pairs, per-user limits, roles. Member lists are visible to members only.

-- ---- limits (private.config; cfg() serves an allow-list, so extend it) ----------------------------------------------------------
insert into private.config (key, value) values
  ('circle_max_owned', '3'::jsonb), ('circle_max_joined', '20'::jsonb), ('circle_max_members', '300'::jsonb),
  ('circle_create_per_day', '3'::jsonb), ('circle_actions_per_hour', '60'::jsonb)
on conflict (key) do nothing;

create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config
   where key = k
     and k = any (array['allowed_email_domains', 'usn_regex', 'campus_bounds', 'request_rate_limit_per_hour',
                        'report_rate_limit_per_hour', 'decline_cooldown_hours', 'active_window_seconds', 'usn_verification',
                        'avatar_url_prefix', 'map_coarse_decimals', 'report_evidence_retention_days', 'search_calls_per_hour',
                        'search_rows_per_hour', 'search_max_offset', 'export_per_hour', 'chat_retention_days',
                        'presence_max_speed_mps', 'presence_min_jump_m', 'presence_unverified_minutes',
                        'circle_max_owned', 'circle_max_joined', 'circle_max_members', 'circle_create_per_day', 'circle_actions_per_hour'])
$$;

-- ---- tables -------------------------------------------------------------------------------------------------------------------
create table if not exists public.circles (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 40),
  description  text not null default '' check (char_length(description) <= 280),
  topic        text not null default 'other' check (topic in
                 ('academics', 'tech', 'sports', 'arts', 'music', 'gaming', 'food', 'outdoors', 'social', 'wellness', 'career', 'other')),
  created_by   uuid references public.profiles (id) on delete set null,
  status       text not null default 'active' check (status in ('active', 'hidden')),
  meet_at      timestamptz,
  meet_note    text check (meet_note is null or char_length(meet_note) <= 120),
  member_count int  not null default 0 check (member_count >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index if not exists circles_name_uidx on public.circles (lower(name));
create index if not exists circles_browse_idx on public.circles (topic, member_count desc) where status = 'active';

create table if not exists public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'mod', 'member')),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index if not exists circle_members_user_idx on public.circle_members (user_id, joined_at desc);
create unique index if not exists circle_one_owner_uidx on public.circle_members (circle_id) where role = 'owner';

create table if not exists public.circle_bans (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table if not exists public.circle_reports (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists circle_reports_open_uidx on public.circle_reports (reporter_id, circle_id) where status = 'open';
create index if not exists circle_reports_status_idx on public.circle_reports (status, created_at desc);

alter table public.circles        enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_bans    enable row level security;
alter table public.circle_reports enable row level security;
revoke all on public.circles, public.circle_members, public.circle_bans, public.circle_reports from public, anon, authenticated;

-- ---- triggers: member count, owner succession ---------------------------------------------------------------------------------
create or replace function private.circle_count_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.circles set member_count = member_count + 1, updated_at = now() where id = new.circle_id;
  else
    update public.circles set member_count = greatest(member_count - 1, 0), updated_at = now() where id = old.circle_id;
  end if;
  return null;
end $$;
drop trigger if exists circle_members_count on public.circle_members;
create trigger circle_members_count after insert or delete on public.circle_members
  for each row execute function private.circle_count_trg();

-- When the owner goes (leaves, is deleted): the oldest moderator, else the oldest member, becomes owner; an empty circle is deleted.
create or replace function private.circle_owner_left_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nxt uuid;
begin
  if not exists (select 1 from public.circles where id = old.circle_id) then return null; end if;   -- the circle itself is being deleted
  select m.user_id into nxt from public.circle_members m where m.circle_id = old.circle_id
   order by (m.role = 'mod') desc, m.joined_at, m.user_id limit 1;
  if nxt is null then
    delete from public.circles where id = old.circle_id;
  else
    update public.circle_members set role = 'owner' where circle_id = old.circle_id and user_id = nxt;
  end if;
  return null;
end $$;
drop trigger if exists circle_owner_left on public.circle_members;
create trigger circle_owner_left after delete on public.circle_members
  for each row when (old.role = 'owner') execute function private.circle_owner_left_trg();

-- ---- helpers ------------------------------------------------------------------------------------------------------------------
create or replace function private.circle_throttle(p_kind text, p_limit int, p_window interval default interval '1 hour')
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if (select count(*) from private.api_log where user_id = me and kind = p_kind and created_at > now() - p_window) >= p_limit then
    raise exception 'rate_limited';
  end if;
  insert into private.api_log (user_id, kind) values (me, p_kind);
end $$;

create or replace function private.circle_role(p_circle uuid, p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.circle_members m where m.circle_id = p_circle and m.user_id = p_user
$$;

-- What a viewer may see: active circles whose owner has no block with the viewer; members always see their own (active) circles.
create or replace function private.circle_view(p_viewer uuid)
returns table (id uuid, name text, description text, topic text, member_count int, meet_at timestamptz, meet_note text,
               created_at timestamptz, is_member boolean, my_role text, owner_id uuid, owner_name text, is_full boolean, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.description, c.topic, c.member_count, c.meet_at, c.meet_note, c.created_at,
         (me.user_id is not null), me.role, own.user_id, op.full_name,
         c.member_count >= (private.cfg('circle_max_members') #>> '{}')::int, me.joined_at
    from public.circles c
    left join public.circle_members me on me.circle_id = c.id and me.user_id = p_viewer
    left join public.circle_members own on own.circle_id = c.id and own.role = 'owner'
    left join public.profiles op on op.id = own.user_id
   where p_viewer is not null and not private.is_restricted(p_viewer)
     and c.status = 'active'
     and (me.user_id is not null or own.user_id is null or not private.is_blocked_pair(p_viewer, own.user_id))
$$;

create or replace function private.circle_text(t text, p_keep_newlines boolean default false)
returns text language sql stable set search_path = '' as $$
  select trim(regexp_replace(private.clean_text(coalesce(t, ''), p_keep_newlines),
                             case when p_keep_newlines then '[ \t]+' else '\s+' end, ' ', 'g'))
$$;

-- ---- RPCs ----------------------------------------------------------------------------------------------------------------------
create or replace function public.circle_list(
  p_query text default null, p_topic text default null, p_mine boolean default false,
  p_limit int default 30, p_offset int default 0, p_id uuid default null)
returns table (id uuid, name text, description text, topic text, member_count int, meet_at timestamptz, meet_note text,
               created_at timestamptz, is_member boolean, my_role text, owner_id uuid, owner_name text, is_full boolean, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_q text := nullif(left(private.circle_text(p_query), 40), '');
  v_max_off int := (private.cfg('search_max_offset') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  return query
  select v.id, v.name, v.description, v.topic, v.member_count, v.meet_at, v.meet_note, v.created_at, v.is_member, v.my_role,
         v.owner_id, v.owner_name, v.is_full, v.joined_at
    from private.circle_view(me) v
   where (p_id is null or v.id = p_id)
     and (not coalesce(p_mine, false) or v.is_member)
     and (p_topic is null or v.topic = p_topic)
     and (v_q is null or v.name ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.description ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
   order by (case when coalesce(p_mine, false) then v.joined_at end) desc nulls last, v.is_member desc, v.member_count desc, v.created_at desc, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), v_max_off);
end $$;

create or replace function public.circle_create(p_name text, p_description text default '', p_topic text default 'other')
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_name text := left(private.circle_text(p_name), 80);
  v_desc text := private.circle_text(p_description, true);
  v_topic text := lower(trim(coalesce(p_topic, 'other')));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if char_length(v_name) not between 2 and 40 or char_length(v_desc) > 280
     or v_topic not in ('academics', 'tech', 'sports', 'arts', 'music', 'gaming', 'food', 'outdoors', 'social', 'wellness', 'career', 'other')
  then raise exception 'invalid_circle'; end if;
  perform private.circle_throttle('circle_create', (private.cfg('circle_create_per_day') #>> '{}')::int, interval '24 hours');
  if (select count(*) from public.circle_members where user_id = me and role = 'owner') >= (private.cfg('circle_max_owned') #>> '{}')::int
     or (select count(*) from public.circle_members where user_id = me) >= (private.cfg('circle_max_joined') #>> '{}')::int
  then raise exception 'circle_limit'; end if;
  begin
    insert into public.circles (name, description, topic, created_by) values (v_name, v_desc, v_topic, me) returning circles.id into v_id;
  exception when unique_violation then
    raise exception 'name_taken';
  end;
  insert into public.circle_members (circle_id, user_id, role) values (v_id, me, 'owner');
  return v_id;
end $$;

create or replace function public.circle_join(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_circle public.circles;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select * into v_circle from public.circles c where c.id = p_id and c.status = 'active' for update;          -- serialises joins to one circle
  if not found then raise exception 'unavailable'; end if;
  if private.circle_role(p_id, me) is not null then return; end if;                                         -- already a member: idempotent
  if exists (select 1 from public.circle_members o where o.circle_id = p_id and o.role = 'owner' and private.is_blocked_pair(me, o.user_id))
  then raise exception 'unavailable'; end if;
  if exists (select 1 from public.circle_bans b where b.circle_id = p_id and b.user_id = me) then raise exception 'circle_banned'; end if;
  if v_circle.member_count >= (private.cfg('circle_max_members') #>> '{}')::int then raise exception 'circle_full'; end if;
  if (select count(*) from public.circle_members where user_id = me) >= (private.cfg('circle_max_joined') #>> '{}')::int
  then raise exception 'circle_limit'; end if;
  insert into public.circle_members (circle_id, user_id) values (p_id, me);
end $$;

create or replace function public.circle_leave(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  delete from public.circle_members where circle_id = p_id and user_id = me;       -- allowed even when restricted: leaving is always safe
end $$;

create or replace function public.circle_update(p_id uuid, p_description text, p_topic text, p_meet_at timestamptz, p_meet_note text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_role text;
  v_desc text := private.circle_text(p_description, true);
  v_note text := nullif(private.circle_text(p_meet_note), '');
  v_topic text := lower(trim(coalesce(p_topic, 'other')));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select m.role into v_role from public.circle_members m join public.circles c on c.id = m.circle_id
   where m.circle_id = p_id and m.user_id = me and c.status = 'active';
  if v_role is null then raise exception 'forbidden'; end if;
  if v_role not in ('owner', 'mod') then raise exception 'forbidden'; end if;
  if char_length(v_desc) > 280 or char_length(coalesce(v_note, '')) > 120
     or v_topic not in ('academics', 'tech', 'sports', 'arts', 'music', 'gaming', 'food', 'outdoors', 'social', 'wellness', 'career', 'other')
     or (p_meet_at is not null and (p_meet_at < now() - interval '1 hour' or p_meet_at > now() + interval '90 days'))
  then raise exception 'invalid_circle'; end if;
  update public.circles set description = v_desc, meet_at = p_meet_at, meet_note = v_note, updated_at = now(),
         topic = case when v_role = 'owner' then v_topic else topic end
   where id = p_id;
end $$;

create or replace function public.circle_members(p_id uuid, p_limit int default 50, p_offset int default 0)
returns table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, role text, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if private.circle_role(p_id, me) is null then raise exception 'forbidden'; end if;                       -- members only
  return query
  select m.user_id, p.full_name, p.avatar_url, p.branch, p.year, m.role, m.joined_at
    from public.circle_members m
    join public.profiles p on p.id = m.user_id
   where m.circle_id = p_id
     and (m.user_id = me or (not private.is_blocked_pair(me, m.user_id) and not private.is_restricted(m.user_id)))
   order by (m.role = 'owner') desc, (m.role = 'mod') desc, m.joined_at, m.user_id
   limit least(greatest(coalesce(p_limit, 50), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
end $$;

create or replace function public.circle_remove_member(p_circle uuid, p_user uuid, p_ban boolean default true)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_mine text; v_theirs text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  v_mine := private.circle_role(p_circle, me);
  v_theirs := private.circle_role(p_circle, p_user);
  if p_user = me then raise exception 'self_request'; end if;
  if v_mine is null or v_mine = 'member' then raise exception 'forbidden'; end if;
  if v_theirs is null then raise exception 'not_found'; end if;
  if v_theirs = 'owner' or (v_theirs = 'mod' and v_mine <> 'owner') then raise exception 'forbidden'; end if;
  delete from public.circle_members where circle_id = p_circle and user_id = p_user;
  if coalesce(p_ban, true) then
    insert into public.circle_bans (circle_id, user_id, banned_by) values (p_circle, p_user, me) on conflict do nothing;
  end if;
end $$;

create or replace function public.circle_set_role(p_circle uuid, p_user uuid, p_role text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  if private.circle_role(p_circle, me) is distinct from 'owner' then raise exception 'forbidden'; end if;
  if p_role not in ('mod', 'member') then raise exception 'invalid_circle'; end if;
  if p_user = me or private.circle_role(p_circle, p_user) is null then raise exception 'not_found'; end if;
  update public.circle_members set role = p_role where circle_id = p_circle and user_id = p_user;
end $$;

create or replace function public.circle_report(p_id uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.circle_view(me) v where v.id = p_id) then raise exception 'unavailable'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then raise exception 'invalid_report'; end if;
  if (select count(*) from public.circle_reports where reporter_id = me and created_at > now() - interval '1 hour')
       >= (private.cfg('report_rate_limit_per_hour') #>> '{}')::int then raise exception 'rate_limited'; end if;
  insert into public.circle_reports (circle_id, reporter_id, reason) values (p_id, me, trim(private.circle_text(p_reason, true)));
exception when unique_violation then
  raise exception 'already_reported';
end $$;

-- ---- moderation ---------------------------------------------------------------------------------------------------------------
create or replace function public.admin_circle_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, circle_id uuid, circle_name text, circle_status text,
               member_count int, owner_id uuid, owner_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.circle_id, c.name, c.status,
         c.member_count, own.user_id, op.full_name,
         (select count(distinct x.reporter_id) from public.circle_reports x where x.circle_id = r.circle_id)
    from public.circle_reports r
    join public.circles c on c.id = r.circle_id
    join public.profiles rp on rp.id = r.reporter_id
    left join public.circle_members own on own.circle_id = r.circle_id and own.role = 'owner'
    left join public.profiles op on op.id = own.user_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_circle_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_circle uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.circle_id into v_circle from public.circle_reports r where r.id = p_report;
  if v_circle is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.circle_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.circles set status = 'hidden', updated_at = now() where id = v_circle;
    update public.circle_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where circle_id = v_circle and status = 'open';
  else
    update public.circles set status = 'active', updated_at = now() where id = v_circle;
    update public.circle_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now()
     where id = p_report;
  end if;
end $$;

-- ---- right of access: include circles in the export ---------------------------------------------------------------------------------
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
    'moderation', (select jsonb_build_object('status', s.status, 'until', s.until) from private.sanctions s where s.user_id = me),
    'not_included', jsonb_build_array('reports other people made about you and moderator notes (they contain other people''s data)',
                                      'internal fingerprints used for sign-up checks')
  ) into v_out;
  return v_out;
end $$;

-- ---- housekeeping: resolved circle reports follow the report-evidence retention period -------------------------------------------------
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
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- privileges: functions are closed by default; open exactly the RPCs ---------------------------------------------------------------
revoke all on function private.circle_throttle(text, int, interval), private.circle_role(uuid, uuid), private.circle_view(uuid),
  private.circle_text(text, boolean), private.circle_count_trg(), private.circle_owner_left_trg() from public, anon, authenticated;
revoke all on function
  public.circle_list(text, text, boolean, int, int, uuid), public.circle_create(text, text, text), public.circle_join(uuid), public.circle_leave(uuid),
  public.circle_update(uuid, text, text, timestamptz, text), public.circle_members(uuid, int, int), public.circle_remove_member(uuid, uuid, boolean),
  public.circle_set_role(uuid, uuid, text), public.circle_report(uuid, text), public.admin_circle_reports(text, int),
  public.admin_circle_act(uuid, text, text), public.export_my_data() from public, anon;
grant execute on function
  public.circle_list(text, text, boolean, int, int, uuid), public.circle_create(text, text, text), public.circle_join(uuid), public.circle_leave(uuid),
  public.circle_update(uuid, text, text, timestamptz, text), public.circle_members(uuid, int, int), public.circle_remove_member(uuid, uuid, boolean),
  public.circle_set_role(uuid, uuid, text), public.circle_report(uuid, text), public.admin_circle_reports(text, int),
  public.admin_circle_act(uuid, text, text), public.export_my_data() to authenticated;
