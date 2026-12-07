-- Study rooms (shared focus timer), timetable overlap finder, mentor matching. Idempotent.
-- Down: rollbacks/20261206000000_study_timetable_mentor.down.sql

-- ---- study rooms ---------------------------------------------------------------------------------------------------------------------
-- The timer is not stored: every phone works it out from started_at + focus_min + break_min, so everyone sees the same phase.
create table if not exists public.study_rooms (
  id         uuid primary key default gen_random_uuid(),
  host_id    uuid not null references public.profiles (id) on delete cascade,
  name       text not null check (char_length(name) between 3 and 40),
  subject    text not null default '' check (char_length(subject) <= 30),
  focus_min  smallint not null check (focus_min in (25, 50)),
  break_min  smallint not null check (break_min in (5, 10)),
  started_at timestamptz not null default now(),
  ends_at    timestamptz not null,
  status     text not null default 'open' check (status in ('open', 'closed'))
);
create index if not exists study_rooms_open_idx on public.study_rooms (status, ends_at);
create index if not exists study_rooms_host_idx on public.study_rooms (host_id);
create table if not exists public.study_room_members (
  room_id   uuid not null references public.study_rooms (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists study_room_members_user_idx on public.study_room_members (user_id);
alter table public.study_rooms enable row level security;
alter table public.study_room_members enable row level security;
revoke all on public.study_rooms, public.study_room_members from public, anon, authenticated;

create or replace function private.room_view(p_viewer uuid)
returns table (id uuid, name text, subject text, focus_min smallint, break_min smallint, started_at timestamptz, ends_at timestamptz,
               host_id uuid, host_name text, host_avatar text, member_count bigint, is_member boolean, is_host boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.name, r.subject, r.focus_min, r.break_min, r.started_at, r.ends_at, r.host_id, h.full_name, h.avatar_url,
         (select count(*) from public.study_room_members m where m.room_id = r.id),
         exists (select 1 from public.study_room_members m where m.room_id = r.id and m.user_id = p_viewer), (r.host_id = p_viewer)
    from public.study_rooms r join public.profiles h on h.id = r.host_id
   where p_viewer is not null and not private.is_restricted(p_viewer) and r.status = 'open' and r.ends_at > now()
     and (r.host_id = p_viewer or (not private.is_restricted(r.host_id) and not private.is_blocked_pair(p_viewer, r.host_id)))
$$;
revoke all on function private.room_view(uuid) from public, anon, authenticated;

create or replace function public.room_list()
returns table (id uuid, name text, subject text, focus_min smallint, break_min smallint, started_at timestamptz, ends_at timestamptz,
               host_id uuid, host_name text, host_avatar text, member_count bigint, is_member boolean, is_host boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query select * from private.room_view(me) v order by v.is_member desc, v.member_count desc, v.started_at desc limit 50;
end $$;

create or replace function public.room_create(p_name text, p_subject text default '', p_focus int default 25, p_break int default 5)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_name text := left(private.circle_text(p_name), 60); v_sub text := left(private.circle_text(p_subject), 60); v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if char_length(v_name) not between 3 and 40 or char_length(v_sub) > 30 or p_focus not in (25, 50) or p_break not in (5, 10) then raise exception 'invalid_request'; end if;
  if private.feed_unsafe(v_name) or private.feed_unsafe(v_sub) then raise exception 'contact_info'; end if;
  if (select created_at from public.profiles where id = me) > now() - interval '24 hours' then raise exception 'too_new'; end if;
  if exists (select 1 from public.study_rooms r where r.host_id = me and r.status = 'open' and r.ends_at > now()) then raise exception 'room_limit'; end if;
  perform private.circle_throttle('room_create', 6, interval '24 hours');
  delete from public.study_room_members where user_id = me;   -- one room at a time
  insert into public.study_rooms (host_id, name, subject, focus_min, break_min, ends_at)
  values (me, v_name, v_sub, p_focus, p_break, now() + interval '4 hours') returning study_rooms.id into v_id;
  insert into public.study_room_members (room_id, user_id) values (v_id, me);
  return v_id;
end $$;

create or replace function public.room_join(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v from private.room_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v.is_member then return; end if;
  if v.member_count >= 12 then raise exception 'room_full'; end if;
  perform private.circle_throttle('room_join', 30);
  delete from public.study_room_members where user_id = me;   -- one room at a time
  insert into public.study_room_members (room_id, user_id) values (p_id, me) on conflict do nothing;
end $$;

-- leaving: the host's seat passes to whoever has been there longest; an empty room closes
create or replace function public.room_leave(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_next uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  delete from public.study_room_members where room_id = p_id and user_id = me;
  if exists (select 1 from public.study_rooms where id = p_id and host_id = me and status = 'open') then
    select m.user_id into v_next from public.study_room_members m where m.room_id = p_id order by m.joined_at limit 1;
    if v_next is null then update public.study_rooms set status = 'closed' where id = p_id;
    else update public.study_rooms set host_id = v_next where id = p_id; end if;
  end if;
end $$;

create or replace function public.room_close(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.study_rooms set status = 'closed' where id = p_id and host_id = me and status = 'open';
  delete from public.study_room_members where room_id = p_id and exists (select 1 from public.study_rooms r where r.id = p_id and r.status = 'closed');
end $$;

-- who is in the room (members only; people you have a block with are left out)
create or replace function public.room_members(p_id uuid)
returns table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, is_host boolean, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from private.room_view(me) v where v.id = p_id and v.is_member) then raise exception 'unavailable'; end if;
  return query
  select p.id, p.full_name, p.avatar_url, p.branch, p.year, (p.id = r.host_id), (p.id = me)
    from public.study_room_members m join public.study_rooms r on r.id = m.room_id join public.profiles p on p.id = m.user_id
   where m.room_id = p_id and (p.id = me or (not private.is_blocked_pair(me, p.id) and not private.is_restricted(p.id)))
   order by (p.id = r.host_id) desc, m.joined_at;
end $$;

create or replace function private.prune_study()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.study_rooms where ends_at < now() - interval '1 day' or (status = 'closed' and ends_at < now());
end $$;
revoke all on function private.prune_study() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-prune-study', '37 3 * * *', 'select private.prune_study()');
  else
    raise notice 'pg_cron is not installed: run select private.prune_study() daily by hand (or enable pg_cron and re-apply).';
  end if;
end $$;

-- ---- timetable overlap ---------------------------------------------------------------------------------------------------------------
-- Your classes stay private. A connection who has switched sharing on for themselves AND whom you are connected to can only ever get the
-- windows where BOTH of you are free (8:00-19:00, Mon-Sat, 30 minutes or more), never the classes themselves.
create table if not exists public.timetable_slots (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.profiles (id) on delete cascade,
  day       smallint not null check (day between 0 and 6),
  start_min smallint not null check (start_min between 360 and 1320 and start_min % 5 = 0),
  end_min   smallint not null check (end_min between 360 and 1320 and end_min % 5 = 0),
  check (end_min > start_min)
);
create index if not exists timetable_slots_user_idx on public.timetable_slots (user_id, day);
create table if not exists public.timetable_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  share   boolean not null default false
);
alter table public.timetable_slots enable row level security;
alter table public.timetable_settings enable row level security;
revoke all on public.timetable_slots, public.timetable_settings from public, anon, authenticated;

create or replace function public.timetable_get()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'share', coalesce((select s.share from public.timetable_settings s where s.user_id = me), false),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = me), '[]'::jsonb));
end $$;

-- replaces my whole timetable: [{"day":0,"start":540,"end":600}, ...] (minutes after midnight, multiples of 5, 06:00-22:00)
create or replace function public.timetable_save(p_slots jsonb)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); e jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) > 40 then raise exception 'invalid_request'; end if;
  for e in select * from jsonb_array_elements(p_slots) loop
    if jsonb_typeof(e) <> 'object' or (e ->> 'day') !~ '^[0-6]$' or (e ->> 'start') !~ '^\d{3,4}$' or (e ->> 'end') !~ '^\d{3,4}$'
       or (e ->> 'start')::int % 5 <> 0 or (e ->> 'end')::int % 5 <> 0 or (e ->> 'start')::int < 360 or (e ->> 'end')::int > 1320
       or (e ->> 'end')::int <= (e ->> 'start')::int then raise exception 'invalid_request'; end if;
  end loop;
  perform private.circle_throttle('timetable_save', 30, interval '24 hours');
  delete from public.timetable_slots where user_id = me;
  insert into public.timetable_slots (user_id, day, start_min, end_min)
  select me, (x ->> 'day')::smallint, (x ->> 'start')::smallint, (x ->> 'end')::smallint from jsonb_array_elements(p_slots) x;
end $$;

create or replace function public.timetable_set_share(p_on boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  insert into public.timetable_settings (user_id, share) values (me, coalesce(p_on, false))
  on conflict (user_id) do update set share = excluded.share;
end $$;

create or replace function public.timetable_overlap(p_other uuid)
returns table (day smallint, start_min int, end_min int)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_other is null or p_other = me or private.is_blocked_pair(me, p_other) or private.is_restricted(p_other)
     or not exists (select 1 from public.connections c where c.status = 'accepted' and ((c.requester_id = me and c.receiver_id = p_other) or (c.requester_id = p_other and c.receiver_id = me)))
     or not coalesce((select s.share from public.timetable_settings s where s.user_id = p_other), false)
     or not exists (select 1 from public.timetable_slots where user_id = me) or not exists (select 1 from public.timetable_slots where user_id = p_other)
  then raise exception 'unavailable'; end if;
  return query
  with cells as (select d::smallint as d, c from generate_series(0, 5) d, generate_series(480, 1135, 5) c),
       free as (select d, c from cells where not exists (select 1 from public.timetable_slots s where s.user_id in (me, p_other) and s.day = cells.d and cells.c >= s.start_min and cells.c < s.end_min)),
       isl as (select d, c, c - (row_number() over (partition by d order by c)) * 5 as grp from free)
  select d, min(c)::int, (max(c) + 5)::int from isl group by d, grp having max(c) + 5 - min(c) >= 30 order by d, min(c);
end $$;

-- ---- mentor matching -----------------------------------------------------------------------------------------------------------------
-- For each of my open mentor posts: open posts of the opposite kind on the same subject, same branch and more senior first.
create or replace function public.board_mentor_matches()
returns table (my_post uuid, my_kind text, id uuid, title text, subject text, details text, author_id uuid, author_name text, author_avatar text,
               author_branch text, author_year smallint, same_branch boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_branch text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select p.branch into v_branch from public.profiles p where p.id = me;
  return query
  select mine.id, mine.kind, theirs.id, theirs.title, theirs.subject, theirs.details, theirs.author_id, theirs.author_name, theirs.author_avatar,
         theirs.author_branch, theirs.author_year, (theirs.author_branch = v_branch)
    from private.board_view(me) mine
    join private.board_view(me) theirs
      on not theirs.is_mine and theirs.status = 'open' and lower(theirs.subject) = lower(mine.subject)
     and theirs.kind = case mine.kind when 'mentor_ask' then 'mentor_offer' else 'mentor_ask' end
   where mine.is_mine and mine.status = 'open' and mine.kind in ('mentor_offer', 'mentor_ask')
   order by (theirs.author_branch = v_branch) desc, theirs.author_year desc, theirs.created_at desc
   limit 30;
end $$;

-- ---- export hook: every key so far ---------------------------------------------------------------------------------------------------
create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user),
    'event_checkins', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'checked_in_at', r.checked_in_at) order by r.checked_in_at)
                                 from public.event_rsvps r where r.user_id = p_user and r.checked_in_at is not null), '[]'::jsonb),
    'board_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'created_at', v.created_at) order by v.created_at)
                               from public.board_votes v where v.user_id = p_user), '[]'::jsonb),
    'feed_posts', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'options', f.options, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                              from public.feed_posts f where f.author_id = p_user), '[]'::jsonb),
    'feed_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'option', v.option, 'created_at', v.created_at) order by v.created_at)
                              from public.feed_votes v where v.user_id = p_user), '[]'::jsonb),
    'timetable', jsonb_build_object(
      'share', coalesce((select s.share from public.timetable_settings s where s.user_id = p_user), false),
      'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = p_user), '[]'::jsonb))
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;

revoke all on function public.room_list(), public.room_create(text, text, int, int), public.room_join(uuid), public.room_leave(uuid), public.room_close(uuid), public.room_members(uuid),
  public.timetable_get(), public.timetable_save(jsonb), public.timetable_set_share(boolean), public.timetable_overlap(uuid), public.board_mentor_matches() from public, anon;
grant execute on function public.room_list(), public.room_create(text, text, int, int), public.room_join(uuid), public.room_leave(uuid), public.room_close(uuid), public.room_members(uuid),
  public.timetable_get(), public.timetable_save(jsonb), public.timetable_set_share(boolean), public.timetable_overlap(uuid), public.board_mentor_matches() to authenticated;
