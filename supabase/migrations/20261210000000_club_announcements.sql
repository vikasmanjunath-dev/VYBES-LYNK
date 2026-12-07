-- Club announcements: the owner or a moderator of an OFFICIAL circle can post a short notice for members (optionally pinned).
-- Members only; 280 characters; no links, handles, e-mails or phone numbers; 3 a day per person; expires after 14 days.
-- Down: rollbacks/20261210000000_club_announcements.down.sql
create table if not exists public.club_announcements (
  id         uuid primary key default gen_random_uuid(),
  circle_id  uuid not null references public.circles (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 3 and 280),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);
create index if not exists club_announcements_circle_idx on public.club_announcements (circle_id, pinned desc, created_at desc);
create index if not exists club_announcements_author_idx on public.club_announcements (author_id);
alter table public.club_announcements enable row level security;     -- no policies: reachable only through the functions below
revoke all on public.club_announcements from public, anon, authenticated;

create or replace function public.announce_post(p_circle uuid, p_body text, p_pinned boolean default false)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_role text; v_body text := private.circle_text(p_body, true); v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  v_role := private.circle_role(p_circle, me);
  if v_role is null or v_role = 'member' then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.circles c where c.id = p_circle and c.status = 'active' and c.official) then raise exception 'not_official'; end if;
  if char_length(coalesce(v_body, '')) < 3 or char_length(v_body) > 280 then raise exception 'invalid_request'; end if;
  if private.feed_unsafe(v_body) then raise exception 'contact_info'; end if;
  perform private.circle_throttle('announce', 3, interval '1 day');
  if coalesce(p_pinned, false) then update public.club_announcements set pinned = false where circle_id = p_circle and pinned; end if;
  insert into public.club_announcements (circle_id, author_id, body, pinned) values (p_circle, me, v_body, coalesce(p_pinned, false)) returning id into v_id;
  return v_id;
end $$;

create or replace function public.announce_list(p_circle uuid)
returns table (id uuid, body text, pinned boolean, created_at timestamptz, author_name text, can_delete boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_role text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  v_role := private.circle_role(p_circle, me);
  if v_role is null then raise exception 'unavailable'; end if;
  return query
    select a.id, a.body, a.pinned, a.created_at, p.full_name, (a.author_id = me or v_role in ('owner', 'mod'))
      from public.club_announcements a join public.profiles p on p.id = a.author_id
      join public.circles c on c.id = a.circle_id
     where a.circle_id = p_circle and c.status = 'active' and a.expires_at > now()
       and not private.is_blocked_pair(me, a.author_id)
     order by a.pinned desc, a.created_at desc limit 10;
end $$;

create or replace function public.announce_delete(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_circle uuid; v_author uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select a.circle_id, a.author_id into v_circle, v_author from public.club_announcements a where a.id = p_id;
  if v_circle is null then raise exception 'not_found'; end if;
  if v_author <> me and coalesce(private.circle_role(v_circle, me), 'member') not in ('owner', 'mod') and not private.is_admin(me) then raise exception 'forbidden'; end if;
  delete from public.club_announcements where id = p_id;
end $$;

create or replace function private.prune_announcements()
returns void language sql security definer set search_path = '' as $$
  delete from public.club_announcements where expires_at < now() - interval '1 day';
$$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('vl-prune-announce', '41 3 * * *', 'select private.prune_announcements()');
  else raise notice 'pg_cron is not installed: schedule private.prune_announcements() daily yourself'; end if;
end $$;

-- ---- export hook: every key so far, plus my announcements -----------------------------------------------------------------------------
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
    'club_announcements', coalesce((select jsonb_agg(jsonb_build_object('circle_id', a.circle_id, 'body', a.body, 'pinned', a.pinned, 'created_at', a.created_at) order by a.created_at)
                                     from public.club_announcements a where a.author_id = p_user), '[]'::jsonb),
    'timetable', jsonb_build_object(
      'share', coalesce((select s.share from public.timetable_settings s where s.user_id = p_user), false),
      'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = p_user), '[]'::jsonb))
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;
revoke all on function private.prune_announcements() from public, anon, authenticated;
revoke all on function public.announce_post(uuid, text, boolean), public.announce_list(uuid), public.announce_delete(uuid) from public, anon;
grant execute on function public.announce_post(uuid, text, boolean), public.announce_list(uuid), public.announce_delete(uuid) to authenticated;
