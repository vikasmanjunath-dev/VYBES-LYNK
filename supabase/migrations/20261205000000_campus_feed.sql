-- Campus feed: stories (text, 24 h), anonymous moderated confessions (checked before they show, 7 days) and polls (1 / 3 / 7 days). Idempotent.
-- Down: rollbacks/20261205000000_campus_feed.down.sql
-- Privacy: confessions are anonymous to students and to the app's API. Moderators see the text only. The author can be looked up
-- only for a REPORTED confession, with a written reason, and every look-up is logged (private.confession_reveals).
-- No links, @handles, e-mail addresses or phone numbers are accepted in any post; accounts must be 24 h old; everything is rate limited.

create table if not exists public.feed_posts (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('story', 'confession', 'poll')),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 400),
  options     text[],
  mood        text check (mood is null or mood in ('sunrise', 'ocean', 'forest', 'grape', 'ember', 'slate')),
  status      text not null default 'active' check (status in ('pending', 'active', 'rejected', 'hidden', 'removed')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  decided_by  uuid,
  decided_at  timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 300),
  check ((kind = 'poll') = (options is not null and cardinality(options) between 2 and 4))
);
create index if not exists feed_posts_list_idx on public.feed_posts (kind, status, created_at desc);
create index if not exists feed_posts_author_idx on public.feed_posts (author_id, created_at desc);

create table if not exists public.feed_votes (
  post_id    uuid not null references public.feed_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  option     smallint not null check (option between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists feed_votes_user_idx on public.feed_votes (user_id);
create table if not exists public.feed_hearts (
  post_id    uuid not null references public.feed_posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists feed_hearts_user_idx on public.feed_hearts (user_id);
create table if not exists public.feed_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.feed_posts (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 300),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid,
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (post_id, reporter_id)
);
create index if not exists feed_reports_status_idx on public.feed_reports (status, created_at desc);
create table if not exists private.confession_reveals (
  id       bigserial primary key,
  post_id  uuid not null,
  admin_id uuid not null,
  note     text not null,
  at       timestamptz not null default now()
);
alter table public.feed_posts   enable row level security;
alter table public.feed_votes   enable row level security;
alter table public.feed_hearts  enable row level security;
alter table public.feed_reports enable row level security;
alter table private.confession_reveals enable row level security;
revoke all on public.feed_posts, public.feed_votes, public.feed_hearts, public.feed_reports from public, anon, authenticated;
revoke all on private.confession_reveals from public, anon, authenticated;

-- no links, handles, e-mail addresses or phone numbers
create or replace function private.feed_unsafe(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t ~* '(https?:|www\.|[a-z0-9-]+\.(com|in|org|net|me|io|co|app|ly|gg)\b|@[a-z0-9_.]{2,}|(\d[\s.-]?){10,})'
$$;

-- what viewer may see: others' live posts (confessions have no author to block), plus all of their own recent ones
create or replace function private.feed_view(p_viewer uuid)
returns table (id uuid, kind text, body text, options text[], mood text, status text, created_at timestamptz, expires_at timestamptz,
               author_id uuid, is_mine boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.kind, p.body, p.options, p.mood, p.status, p.created_at, p.expires_at, p.author_id, (p.author_id = p_viewer)
    from public.feed_posts p
   where p_viewer is not null and not private.is_restricted(p_viewer)
     and ((p.author_id = p_viewer and p.status in ('pending', 'active', 'rejected') and p.expires_at > now() - interval '2 days')
          or (p.status = 'active' and p.expires_at > now()
              and (p.kind = 'confession' or (not private.is_restricted(p.author_id) and not private.is_blocked_pair(p_viewer, p.author_id)))))
$$;
revoke all on function private.feed_unsafe(text), private.feed_view(uuid) from public, anon, authenticated;

create or replace function public.feed_list(p_kind text default null, p_limit int default 30, p_offset int default 0)
returns table (id uuid, kind text, body text, options text[], mood text, status text, created_at timestamptz, expires_at timestamptz,
               author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean,
               hearts bigint, hearted boolean, my_vote int, counts bigint[])
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_kind is not null and p_kind not in ('story', 'confession', 'poll') then raise exception 'invalid_request'; end if;
  return query
  select v.id, v.kind, v.body, v.options, v.mood, v.status, v.created_at, v.expires_at,
         case when v.kind = 'confession' then null else v.author_id end,
         case when v.kind = 'confession' then null else a.full_name end,
         case when v.kind = 'confession' then null else a.avatar_url end,
         case when v.kind = 'confession' then null else a.branch end,
         case when v.kind = 'confession' then null else a.year end,
         v.is_mine,
         (select count(*) from public.feed_hearts h where h.post_id = v.id),
         exists (select 1 from public.feed_hearts h where h.post_id = v.id and h.user_id = me),
         (select fv.option::int from public.feed_votes fv where fv.post_id = v.id and fv.user_id = me),
         case when v.kind = 'poll' and (v.is_mine or v.expires_at <= now() or exists (select 1 from public.feed_votes fv where fv.post_id = v.id and fv.user_id = me))
              then (select array_agg(c order by i) from (select i, (select count(*) from public.feed_votes x where x.post_id = v.id and x.option = i) as c
                                                          from generate_series(0, cardinality(v.options) - 1) i) t)
              else null end
    from private.feed_view(me) v
    join public.profiles a on a.id = v.author_id
   where p_kind is null or v.kind = p_kind
   order by v.is_mine and v.status <> 'active' desc, v.created_at desc, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), 200);
end $$;

create or replace function public.feed_post(p_kind text, p_body text, p_options text[] default null, p_mood text default null, p_days int default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_body text := left(trim(private.circle_text(p_body, true)), 500);
  v_opts text[];
  v_id uuid; v_status text := 'active'; v_exp timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_kind is null or p_kind not in ('story', 'confession', 'poll') then raise exception 'invalid_request'; end if;
  if (select created_at from public.profiles where id = me) > now() - interval '24 hours' then raise exception 'too_new'; end if;
  if p_kind = 'story' then
    if char_length(v_body) not between 1 and 200 or p_mood is null or p_mood not in ('sunrise', 'ocean', 'forest', 'grape', 'ember', 'slate') then raise exception 'invalid_request'; end if;
    v_exp := now() + interval '24 hours';
  elsif p_kind = 'confession' then
    if char_length(v_body) not between 10 and 400 then raise exception 'invalid_request'; end if;
    v_status := 'pending'; v_exp := now() + interval '7 days';
  else
    if char_length(v_body) not between 5 and 120 or coalesce(p_days, 1) not in (1, 3, 7) then raise exception 'invalid_request'; end if;
    select array_agg(o) into v_opts from (select left(trim(private.circle_text(x)), 60) as o from unnest(coalesce(p_options, '{}')) x) t where o <> '';
    if v_opts is null or cardinality(v_opts) not between 2 and 4 or exists (select 1 from unnest(v_opts) o where char_length(o) > 40)
       or (select count(distinct lower(o)) from unnest(v_opts) o) <> cardinality(v_opts) then raise exception 'invalid_request'; end if;
    v_exp := now() + make_interval(days => coalesce(p_days, 1));
  end if;
  if private.feed_unsafe(v_body) or (v_opts is not null and exists (select 1 from unnest(v_opts) o where private.feed_unsafe(o))) then raise exception 'contact_info'; end if;
  perform private.circle_throttle('feed_' || p_kind, case p_kind when 'story' then 10 when 'poll' then 5 else 2 end, interval '24 hours');
  insert into public.feed_posts (kind, author_id, body, options, mood, status, expires_at)
  values (p_kind, me, v_body, v_opts, case when p_kind = 'story' then p_mood end, v_status, v_exp) returning feed_posts.id into v_id;
  return v_id;
end $$;

create or replace function public.feed_vote(p_post uuid, p_option int)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v from private.feed_view(me) x where x.id = p_post;
  if not found or v.kind <> 'poll' or v.is_mine or v.status <> 'active' or v.expires_at <= now() then raise exception 'unavailable'; end if;
  if p_option is null or p_option not between 0 and cardinality(v.options) - 1 then raise exception 'invalid_request'; end if;
  perform private.circle_throttle('feed_act', 120);
  insert into public.feed_votes (post_id, user_id, option) values (p_post, me, p_option);
exception when unique_violation then raise exception 'already_voted';
end $$;

create or replace function public.feed_heart(p_post uuid, p_on boolean default true)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v from private.feed_view(me) x where x.id = p_post;
  if not found or v.kind not in ('story', 'confession') or v.is_mine or v.status <> 'active' then raise exception 'unavailable'; end if;
  perform private.circle_throttle('feed_act', 120);
  if coalesce(p_on, true) then insert into public.feed_hearts (post_id, user_id) values (p_post, me) on conflict do nothing;
  else delete from public.feed_hearts where post_id = p_post and user_id = me; end if;
end $$;

create or replace function public.feed_delete(p_post uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.feed_posts set status = 'removed' where id = p_post and author_id = me and status in ('pending', 'active');
end $$;

create or replace function public.feed_report(p_post uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_reason text := left(trim(private.circle_text(p_reason, true)), 300);
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.feed_view(me) v where v.id = p_post and not v.is_mine and v.status = 'active') then raise exception 'unavailable'; end if;
  if char_length(v_reason) not between 3 and 300 then raise exception 'invalid_report'; end if;
  if (select count(*) from public.feed_reports where reporter_id = me and created_at > now() - interval '1 hour')
       >= (private.cfg('report_rate_limit_per_hour') #>> '{}')::int then raise exception 'rate_limited'; end if;
  insert into public.feed_reports (post_id, reporter_id, reason) values (p_post, me, v_reason);
  -- three different people reporting hides it until a moderator looks
  if (select count(*) from public.feed_reports where post_id = p_post and status = 'open') >= 3 then
    update public.feed_posts set status = 'hidden' where id = p_post and status = 'active';
  end if;
exception when unique_violation then raise exception 'already_reported';
end $$;

-- ---- moderators ----------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_feed_pending(p_limit int default 50)
returns table (id uuid, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query select p.id, p.body, p.created_at from public.feed_posts p
   where p.kind = 'confession' and p.status = 'pending' and p.author_id <> auth.uid()
   order by p.created_at asc limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_feed_decide(p_post uuid, p_approve boolean, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := nullif(left(trim(private.circle_text(p_note, true)), 300), ''); p public.feed_posts;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into p from public.feed_posts where id = p_post for update;
  if not found then raise exception 'not_found'; end if;
  if p.kind <> 'confession' or p.status <> 'pending' then raise exception 'invalid_transition'; end if;
  if p.author_id = me then raise exception 'forbidden'; end if;
  update public.feed_posts set status = case when p_approve then 'active' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note,
         expires_at = case when p_approve then now() + interval '7 days' else expires_at end where id = p_post;
end $$;

create or replace function public.admin_feed_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_name text,
               post_id uuid, post_kind text, post_body text, post_status text, author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, rp.full_name, r.post_id, p.kind, p.body, p.status,
         case when p.kind = 'confession' then null else p.author_id end, case when p.kind = 'confession' then null else ap.full_name end,
         (select count(distinct x.reporter_id) from public.feed_reports x where x.post_id = r.post_id)
    from public.feed_reports r
    join public.feed_posts p on p.id = r.post_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = p.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_feed_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_post uuid; v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.post_id into v_post from public.feed_reports r where r.id = p_report;
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.feed_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now() where id = p_report and status = 'open';
    -- a post hidden by the 3-report rule comes back when nothing is left open
    update public.feed_posts set status = 'active' where id = v_post and status = 'hidden'
       and not exists (select 1 from public.feed_reports where post_id = v_post and status = 'open') and expires_at > now();
  elsif p_action = 'hide' then
    update public.feed_posts set status = 'hidden' where id = v_post;
    update public.feed_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now() where post_id = v_post and status = 'open';
  else
    update public.feed_posts set status = 'active' where id = v_post and status = 'hidden' and expires_at > now();
    update public.feed_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;

-- Who wrote a REPORTED confession. Needs a written reason; always logged.
create or replace function public.admin_confession_reveal(p_post uuid, p_note text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := left(trim(private.circle_text(p_note, true)), 300); p public.feed_posts; v_name text;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if char_length(v_note) < 10 then raise exception 'invalid_request'; end if;
  select * into p from public.feed_posts where id = p_post;
  if not found or p.kind <> 'confession' or not exists (select 1 from public.feed_reports r where r.post_id = p_post) then raise exception 'not_found'; end if;
  if p.author_id = me then raise exception 'forbidden'; end if;
  insert into private.confession_reveals (post_id, admin_id, note) values (p_post, me, v_note);
  select full_name into v_name from public.profiles where id = p.author_id;
  return jsonb_build_object('author_id', p.author_id, 'author_name', v_name);
end $$;

-- ---- housekeeping --------------------------------------------------------------------------------------------------------------------
create or replace function private.prune_feed()
returns void language plpgsql security definer set search_path = '' as $$
declare v_ev int := coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365);
begin
  delete from public.feed_posts p where p.expires_at < now() - interval '3 days' and not exists (select 1 from public.feed_reports r where r.post_id = p.id);
  delete from public.feed_posts p where p.expires_at < now() - interval '30 days'
     and not exists (select 1 from public.feed_reports r where r.post_id = p.id and r.status = 'open');
  delete from public.feed_reports where status <> 'open' and resolved_at < now() - make_interval(days => v_ev);
  delete from private.confession_reveals where at < now() - make_interval(days => v_ev);
end $$;
revoke all on function private.prune_feed() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-prune-feed', '31 3 * * *', 'select private.prune_feed()');
  else
    raise notice 'pg_cron is not installed: run select private.prune_feed() daily by hand (or enable pg_cron and re-apply).';
  end if;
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
                              from public.feed_votes v where v.user_id = p_user), '[]'::jsonb)
  )
$$;
revoke all on function private.export_extras(uuid) from public, anon, authenticated;

revoke all on function public.feed_list(text, int, int), public.feed_post(text, text, text[], text, int), public.feed_vote(uuid, int), public.feed_heart(uuid, boolean),
  public.feed_delete(uuid), public.feed_report(uuid, text), public.admin_feed_pending(int), public.admin_feed_decide(uuid, boolean, text),
  public.admin_feed_reports(text, int), public.admin_feed_act(uuid, text, text), public.admin_confession_reveal(uuid, text) from public, anon;
grant execute on function public.feed_list(text, int, int), public.feed_post(text, text, text[], text, int), public.feed_vote(uuid, int), public.feed_heart(uuid, boolean),
  public.feed_delete(uuid), public.feed_report(uuid, text), public.admin_feed_pending(int), public.admin_feed_decide(uuid, boolean, text),
  public.admin_feed_reports(text, int), public.admin_feed_act(uuid, text, text), public.admin_confession_reveal(uuid, text) to authenticated;
