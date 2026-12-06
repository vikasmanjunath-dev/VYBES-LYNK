-- P3 Team-ups (study buddy / project team posts). Idempotent. Down: rollbacks/20261116000000_p3_teamups.down.sql
-- A student posts "looking for N people" for a study topic or a project, with an expiry. Others respond with a short note; the author
-- accepts or declines. Design rules: no client reads or writes these tables (RLS on, no policies, privileges revoked); every RPC checks
-- signed in, not sanctioned, block pairs, per-user limits. Responses are visible to the author only; the accepted team (author + accepted
-- people) can see each other, nobody else can. Expired posts disappear for everyone but their author and are deleted 30 days later.
-- Limits are constants in private.teamup_limit(); they are not config keys (private.cfg() is an allow-list and stays untouched).

create or replace function private.teamup_limit(k text)
returns int language sql immutable set search_path = '' as $$
  select case k when 'open_posts' then 3 when 'creates_per_day' then 5 when 'applies_per_day' then 20 when 'pending_apps' then 10
                when 'slots_max' then 9 when 'actions_per_hour' then 60 when 'days_max' then 30 when 'days_default' then 14 end
$$;

create table if not exists public.teamups (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references public.profiles (id) on delete cascade,
  kind           text not null check (kind in ('study', 'project')),
  title          text not null check (char_length(title) between 4 and 80),
  details        text not null default '' check (char_length(details) <= 400),
  subject        text not null default '' check (char_length(subject) <= 30),
  slots          int  not null check (slots between 1 and 9),
  accepted_count int  not null default 0 check (accepted_count >= 0),
  status         text not null default 'open' check (status in ('open', 'filled', 'closed', 'hidden')),
  expires_at     timestamptz not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists teamups_browse_idx on public.teamups (kind, created_at desc) where status in ('open', 'filled');
create index if not exists teamups_author_idx on public.teamups (author_id, created_at desc);
create index if not exists teamups_expiry_idx on public.teamups (expires_at);

create table if not exists public.teamup_responses (
  teamup_id  uuid not null references public.teamups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  note       text not null default '' check (char_length(note) <= 200),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (teamup_id, user_id)
);
create index if not exists teamup_responses_user_idx on public.teamup_responses (user_id, status);

create table if not exists public.teamup_reports (
  id          uuid primary key default gen_random_uuid(),
  teamup_id   uuid not null references public.teamups (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists teamup_reports_open_uidx on public.teamup_reports (reporter_id, teamup_id) where status = 'open';
create index if not exists teamup_reports_status_idx on public.teamup_reports (status, created_at desc);

alter table public.teamups          enable row level security;
alter table public.teamup_responses enable row level security;
alter table public.teamup_reports   enable row level security;
revoke all on public.teamups, public.teamup_responses, public.teamup_reports from public, anon, authenticated;

-- ---- helpers ---------------------------------------------------------------------------------------------------------------------
-- open <-> filled follows the number of accepted people; closed / hidden are left alone
create or replace function private.teamup_recount(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  select count(*) into v_n from public.teamup_responses where teamup_id = p_id and status = 'accepted';
  update public.teamups t set accepted_count = v_n,
         status = case when t.status in ('open', 'filled') then (case when v_n >= t.slots then 'filled' else 'open' end) else t.status end,
         updated_at = now()
   where t.id = p_id and (t.accepted_count <> v_n or t.status in ('open', 'filled'));
end $$;

create or replace function private.teamup_resp_trg() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.teamup_recount(coalesce(new.teamup_id, old.teamup_id));
  return null;
end $$;
drop trigger if exists teamup_responses_recount on public.teamup_responses;
create trigger teamup_responses_recount after insert or update of status or delete on public.teamup_responses
  for each row execute function private.teamup_resp_trg();

-- What a viewer may see: their own posts (except hidden ones), and everyone else's open / filled, unexpired posts whose author is not
-- sanctioned and has no block with the viewer. The status shown is 'expired' once the time has passed.
create or replace function private.teamup_view(p_viewer uuid)
returns table (id uuid, kind text, title text, details text, subject text, slots int, accepted_count int, status text, expires_at timestamptz,
               created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint,
               is_mine boolean, my_response text, pending_count int)
language sql stable security definer set search_path = '' as $$
  select t.id, t.kind, t.title, t.details, t.subject, t.slots, t.accepted_count,
         case when t.status in ('open', 'filled') and t.expires_at <= now() then 'expired' else t.status end,
         t.expires_at, t.created_at, t.author_id, a.full_name, a.avatar_url, a.branch, a.year,
         (t.author_id = p_viewer), r.status,
         case when t.author_id = p_viewer then (select count(*)::int from public.teamup_responses x
                                                  where x.teamup_id = t.id and x.status = 'pending'
                                                    and not private.is_blocked_pair(p_viewer, x.user_id) and not private.is_restricted(x.user_id)) end
    from public.teamups t
    join public.profiles a on a.id = t.author_id
    left join public.teamup_responses r on r.teamup_id = t.id and r.user_id = p_viewer
   where p_viewer is not null and not private.is_restricted(p_viewer) and t.status <> 'hidden'
     and (t.author_id = p_viewer
          or (t.expires_at > now() and t.status in ('open', 'filled')
              and not private.is_restricted(t.author_id) and not private.is_blocked_pair(p_viewer, t.author_id)))
$$;

-- ---- RPCs: browse / create / edit / close ----------------------------------------------------------------------------------------
create or replace function public.teamup_list(
  p_query text default null, p_kind text default null, p_mine boolean default false,
  p_limit int default 30, p_offset int default 0, p_id uuid default null)
returns table (id uuid, kind text, title text, details text, subject text, slots int, accepted_count int, status text, expires_at timestamptz,
               created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint,
               is_mine boolean, my_response text, pending_count int)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_q text := nullif(left(private.circle_text(p_query), 40), '');
  v_max_off int := (private.cfg('search_max_offset') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  return query
  select v.id, v.kind, v.title, v.details, v.subject, v.slots, v.accepted_count, v.status, v.expires_at, v.created_at, v.author_id,
         v.author_name, v.author_avatar, v.author_branch, v.author_year, v.is_mine, v.my_response, v.pending_count
    from private.teamup_view(me) v
   where (p_id is null or v.id = p_id)
     and (not coalesce(p_mine, false) or v.is_mine or v.my_response in ('pending', 'accepted'))
     and (coalesce(p_mine, false) or p_id is not null or v.status in ('open', 'filled'))
     and (p_kind is null or v.kind = p_kind)
     and (v_q is null or v.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.subject ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
   order by v.is_mine desc, (v.status = 'open') desc, v.created_at desc, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), v_max_off);
end $$;

create or replace function public.teamup_create(p_kind text, p_title text, p_details text default '', p_subject text default '', p_slots int default 1, p_days int default 14)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_title   text := left(private.circle_text(p_title), 120);
  v_details text := left(trim(private.circle_text(p_details, true)), 600);
  v_subject text := left(private.circle_text(p_subject), 60);
  v_days int := least(greatest(coalesce(p_days, private.teamup_limit('days_default')), 1), private.teamup_limit('days_max'));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_kind is null or p_kind not in ('study', 'project') or char_length(v_title) not between 4 and 80
     or char_length(v_details) > 400 or char_length(v_subject) > 30 or p_slots is null or p_slots not between 1 and private.teamup_limit('slots_max')
  then raise exception 'invalid_teamup'; end if;
  perform private.circle_throttle('teamup_create', private.teamup_limit('creates_per_day'), interval '24 hours');
  if (select count(*) from public.teamups where author_id = me and status in ('open', 'filled') and expires_at > now()) >= private.teamup_limit('open_posts')
  then raise exception 'teamup_limit'; end if;
  insert into public.teamups (author_id, kind, title, details, subject, slots, expires_at)
  values (me, p_kind, v_title, v_details, v_subject, p_slots, now() + make_interval(days => v_days)) returning teamups.id into v_id;
  return v_id;
end $$;

-- author: change the details and the number of places (never below the people already accepted)
create or replace function public.teamup_update(p_id uuid, p_details text, p_slots int)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_details text := left(trim(private.circle_text(p_details, true)), 600);
  t public.teamups;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into t from public.teamups where id = p_id and author_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  if char_length(v_details) > 400 or p_slots is null or p_slots not between greatest(t.accepted_count, 1) and private.teamup_limit('slots_max')
  then raise exception 'invalid_teamup'; end if;
  perform private.circle_throttle('teamup_act', private.teamup_limit('actions_per_hour'));
  update public.teamups set details = v_details, slots = p_slots, updated_at = now() where id = p_id;
  perform private.teamup_recount(p_id);
end $$;

create or replace function public.teamup_close(p_id uuid, p_closed boolean default true)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.teamups;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into t from public.teamups where id = p_id and author_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  perform private.circle_throttle('teamup_act', private.teamup_limit('actions_per_hour'));
  if coalesce(p_closed, true) then
    update public.teamups set status = 'closed', updated_at = now() where id = p_id;
  else
    if t.expires_at <= now() then raise exception 'expired'; end if;
    if (select count(*) from public.teamups where author_id = me and status in ('open', 'filled') and expires_at > now()) >= private.teamup_limit('open_posts')
    then raise exception 'teamup_limit'; end if;
    update public.teamups set status = 'open', updated_at = now() where id = p_id;
    perform private.teamup_recount(p_id);
  end if;
end $$;

-- ---- RPCs: responding ------------------------------------------------------------------------------------------------------------
create or replace function public.teamup_respond(p_id uuid, p_note text default '')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_note text := left(private.circle_text(p_note), 400);
  v_view record;
  v_prev text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v_view from private.teamup_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v_view.is_mine or v_view.status in ('closed', 'expired') then raise exception 'unavailable'; end if;
  if char_length(v_note) > 200 then raise exception 'invalid_teamup'; end if;
  if v_view.status = 'filled' then raise exception 'team_full'; end if;
  select r.status into v_prev from public.teamup_responses r where r.teamup_id = p_id and r.user_id = me;
  if v_prev in ('pending', 'accepted', 'declined') then raise exception 'already_applied'; end if;
  if (select count(*) from public.teamup_responses where user_id = me and status = 'pending') >= private.teamup_limit('pending_apps')
  then raise exception 'too_many_pending'; end if;
  perform private.circle_throttle('teamup_apply', private.teamup_limit('applies_per_day'), interval '24 hours');
  insert into public.teamup_responses (teamup_id, user_id, note) values (p_id, me, v_note)
  on conflict (teamup_id, user_id) do update set status = 'pending', note = excluded.note, updated_at = now();
end $$;

create or replace function public.teamup_withdraw(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  update public.teamup_responses set status = 'withdrawn', updated_at = now()
   where teamup_id = p_id and user_id = me and status in ('pending', 'accepted');
  if not found then raise exception 'not_found'; end if;
end $$;

-- author only: who answered (blocked and sanctioned people are left out)
create or replace function public.teamup_responses(p_id uuid)
returns table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, note text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from public.teamups t where t.id = p_id and t.author_id = me and t.status <> 'hidden') then raise exception 'not_found'; end if;
  return query
  select r.user_id, p.full_name, p.avatar_url, p.branch, p.year, r.note, r.status, r.created_at
    from public.teamup_responses r join public.profiles p on p.id = r.user_id
   where r.teamup_id = p_id and r.status in ('pending', 'accepted', 'declined')
     and not private.is_blocked_pair(me, r.user_id) and not private.is_restricted(r.user_id)
   order by (r.status = 'pending') desc, (r.status = 'accepted') desc, r.created_at, r.user_id;
end $$;

create or replace function public.teamup_decide(p_id uuid, p_user uuid, p_accept boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.teamups; r public.teamup_responses;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into t from public.teamups where id = p_id and author_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  select * into r from public.teamup_responses where teamup_id = p_id and user_id = p_user;
  if not found or r.status not in ('pending', 'accepted') or private.is_blocked_pair(me, p_user) or private.is_restricted(p_user) then raise exception 'not_found'; end if;
  perform private.circle_throttle('teamup_act', private.teamup_limit('actions_per_hour'));
  if coalesce(p_accept, false) then
    if r.status = 'accepted' then return; end if;
    if t.status in ('closed') or t.expires_at <= now() then raise exception 'unavailable'; end if;
    if t.accepted_count >= t.slots then raise exception 'team_full'; end if;
    update public.teamup_responses set status = 'accepted', updated_at = now() where teamup_id = p_id and user_id = p_user;
  else
    update public.teamup_responses set status = 'declined', updated_at = now() where teamup_id = p_id and user_id = p_user;
  end if;
end $$;

-- the accepted team (plus the author) can see each other; nobody else can
create or replace function public.teamup_team(p_id uuid)
returns table (user_id uuid, full_name text, avatar_url text, branch text, year smallint, is_author boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.teamup_view(me) v where v.id = p_id and (v.is_mine or v.my_response = 'accepted')) then raise exception 'not_found'; end if;
  return query
  select p.id, p.full_name, p.avatar_url, p.branch, p.year, (p.id = t.author_id)
    from public.teamups t
    join public.profiles p on p.id = t.author_id or p.id in (select r.user_id from public.teamup_responses r where r.teamup_id = t.id and r.status = 'accepted')
   where t.id = p_id and (p.id = me or (not private.is_blocked_pair(me, p.id) and not private.is_restricted(p.id)))
   order by (p.id = t.author_id) desc, p.full_name, p.id;
end $$;

-- ---- reporting and moderation ----------------------------------------------------------------------------------------------------
create or replace function public.teamup_report(p_id uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.teamup_view(me) v where v.id = p_id and not v.is_mine) then raise exception 'unavailable'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then raise exception 'invalid_report'; end if;
  if (select count(*) from public.teamup_reports where reporter_id = me and created_at > now() - interval '1 hour')
       >= (private.cfg('report_rate_limit_per_hour') #>> '{}')::int then raise exception 'rate_limited'; end if;
  insert into public.teamup_reports (teamup_id, reporter_id, reason) values (p_id, me, trim(private.circle_text(p_reason, true)));
exception when unique_violation then
  raise exception 'already_reported';
end $$;

create or replace function public.admin_teamup_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, teamup_id uuid, teamup_title text, teamup_status text,
               author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.teamup_id, t.title, t.status,
         t.author_id, ap.full_name, (select count(distinct x.reporter_id) from public.teamup_reports x where x.teamup_id = r.teamup_id)
    from public.teamup_reports r
    join public.teamups t on t.id = r.teamup_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = t.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_teamup_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_post uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.teamup_id into v_post from public.teamup_reports r where r.id = p_report;
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.teamup_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.teamups set status = 'hidden', updated_at = now() where id = v_post;
    update public.teamup_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where teamup_id = v_post and status = 'open';
  else
    update public.teamups set status = 'open', updated_at = now() where id = v_post and status = 'hidden';
    perform private.teamup_recount(v_post);
    update public.teamup_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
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
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- privileges: closed by default; open exactly the RPCs --------------------------------------------------------------------------
revoke all on function private.teamup_limit(text), private.teamup_recount(uuid), private.teamup_resp_trg(), private.teamup_view(uuid) from public, anon, authenticated;
revoke all on function
  public.teamup_list(text, text, boolean, int, int, uuid), public.teamup_create(text, text, text, text, int, int), public.teamup_update(uuid, text, int),
  public.teamup_close(uuid, boolean), public.teamup_respond(uuid, text), public.teamup_withdraw(uuid), public.teamup_responses(uuid),
  public.teamup_decide(uuid, uuid, boolean), public.teamup_team(uuid), public.teamup_report(uuid, text),
  public.admin_teamup_reports(text, int), public.admin_teamup_act(uuid, text, text), public.export_my_data() from public, anon;
grant execute on function
  public.teamup_list(text, text, boolean, int, int, uuid), public.teamup_create(text, text, text, text, int, int), public.teamup_update(uuid, text, int),
  public.teamup_close(uuid, boolean), public.teamup_respond(uuid, text), public.teamup_withdraw(uuid), public.teamup_responses(uuid),
  public.teamup_decide(uuid, uuid, boolean), public.teamup_team(uuid), public.teamup_report(uuid, text),
  public.admin_teamup_reports(text, int), public.admin_teamup_act(uuid, text, text), public.export_my_data() to authenticated;
