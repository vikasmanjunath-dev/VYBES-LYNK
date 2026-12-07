-- In-app feedback: any active member can send a bug, idea or other note (5-500 chars, 5 a day). Moderators read and close them.
-- RPC-only table; export_my_data includes my own notes; closed notes are pruned after 180 days.
-- Down: rollbacks/20261214000000_feedback.down.sql
create table if not exists public.app_feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('bug', 'idea', 'other')),
  body       text not null check (char_length(body) between 5 and 500),
  page       text check (page is null or char_length(page) <= 60),
  status     text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now(),
  closed_at  timestamptz
);
create index if not exists app_feedback_user_idx on public.app_feedback (user_id);
create index if not exists app_feedback_status_idx on public.app_feedback (status, created_at desc);
alter table public.app_feedback enable row level security;     -- no policies: reachable only through the functions below
revoke all on public.app_feedback from public, anon, authenticated;

create or replace function public.feedback_send(p_kind text, p_body text, p_page text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_body text := trim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  v_page text := nullif(left(trim(coalesce(p_page, '')), 60), '');
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_kind is null or p_kind not in ('bug', 'idea', 'other') then raise exception 'invalid_request'; end if;
  if char_length(v_body) < 5 or char_length(v_body) > 500 then raise exception 'invalid_request'; end if;
  perform private.circle_throttle('feedback', 5, interval '1 day');
  insert into public.app_feedback (user_id, kind, body, page) values (me, p_kind, v_body, v_page) returning id into v_id;
  return v_id;
end $$;

create or replace function public.admin_feedback(p_status text default 'new')
returns table (id uuid, kind text, body text, page text, status text, created_at timestamptz, author_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
    select f.id, f.kind, f.body, f.page, f.status, f.created_at, p.full_name
      from public.app_feedback f join public.profiles p on p.id = f.user_id
     where f.status = case when p_status = 'done' then 'done' else 'new' end
     order by f.created_at desc limit 100;
end $$;

create or replace function public.admin_feedback_done(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.app_feedback set status = 'done', closed_at = now() where id = p_id and status = 'new';
  if not found then raise exception 'not_found'; end if;
end $$;

create or replace function private.prune_feedback()
returns void language sql security definer set search_path = '' as $$
  delete from public.app_feedback where status = 'done' and closed_at < now() - interval '180 days';
$$;
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('vl-prune-feedback', '47 3 * * *', 'select private.prune_feedback()');
  else raise notice 'pg_cron is not installed: schedule private.prune_feedback() daily yourself'; end if;
end $$;

-- ---- export hook: every key so far, plus my feedback ----------------------------------------------------------------------------------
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
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'page', f.page, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                            from public.app_feedback f where f.user_id = p_user), '[]'::jsonb),
    'timetable', jsonb_build_object(
      'share', coalesce((select s.share from public.timetable_settings s where s.user_id = p_user), false),
      'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = p_user), '[]'::jsonb))
  )
$$;revoke all on function private.export_extras(uuid) from public, anon, authenticated;
revoke all on function private.prune_feedback() from public, anon, authenticated;
revoke all on function public.feedback_send(text, text, text), public.admin_feedback(text), public.admin_feedback_done(uuid) from public, anon;
grant execute on function public.feedback_send(text, text, text), public.admin_feedback(text), public.admin_feedback_done(uuid) to authenticated;
