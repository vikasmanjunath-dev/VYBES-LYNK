-- P8 Boards (lost & found, ride share, notes, mentor offers/asks) + message reactions. Idempotent. Down: rollbacks/20261119000000_p8_boards_reactions.down.sql
-- Boards: short, expiring posts any student can read; contact happens through the normal Connect flow (no reply table, no phone numbers).
-- Tables are RPC-only (RLS on, no policies, privileges revoked). Visibility: others see open, unexpired posts whose author is not sanctioned and has no
-- block with the viewer; the author sees their own (not hidden) posts. Mentor offers need the author to be in year 3 or above.
-- Reactions: one reaction per person per message, only between accepted, unblocked, unsanctioned connections; they go when the message or connection goes.
-- Limits are constants in private.board_limit() (private.cfg() is an allow-list and stays untouched).

create or replace function private.board_limit(k text)
returns int language sql immutable set search_path = '' as $$
  select case k when 'open_posts' then 3 when 'creates_per_day' then 5 when 'actions_per_hour' then 60 when 'days_max' then 30
                when 'days_default' then 7 when 'reacts_per_hour' then 120 when 'mentor_min_year' then 3 end
$$;

create table if not exists public.board_posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask')),
  title      text not null check (char_length(title) between 4 and 80),
  details    text not null default '' check (char_length(details) <= 400),
  place      text not null default '' check (char_length(place) <= 40),
  subject    text not null default '' check (char_length(subject) <= 30),
  when_at    timestamptz,
  status     text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (when_at is null or kind in ('ride_offer', 'ride_need'))
);
create index if not exists board_posts_browse_idx on public.board_posts (kind, created_at desc) where status = 'open';
create index if not exists board_posts_author_idx on public.board_posts (author_id, created_at desc);
create index if not exists board_posts_expiry_idx on public.board_posts (expires_at);

create table if not exists public.board_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.board_posts (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (char_length(trim(reason)) between 3 and 500),
  status      text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action      text,
  admin_note  text check (admin_note is null or char_length(admin_note) <= 500),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists board_reports_open_uidx on public.board_reports (reporter_id, post_id) where status = 'open';
create index if not exists board_reports_status_idx on public.board_reports (status, created_at desc);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  reaction   text not null check (reaction in ('like', 'love', 'laugh', 'wow', 'thanks')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index if not exists message_reactions_user_idx on public.message_reactions (user_id);

alter table public.board_posts       enable row level security;
alter table public.board_reports     enable row level security;
alter table public.message_reactions enable row level security;
revoke all on public.board_posts, public.board_reports, public.message_reactions from public, anon, authenticated;

-- ---- view ------------------------------------------------------------------------------------------------------------------------
create or replace function private.board_view(p_viewer uuid)
returns table (id uuid, kind text, title text, details text, place text, subject text, when_at timestamptz, status text, expires_at timestamptz,
               created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, b.kind, b.title, b.details, b.place, b.subject, b.when_at,
         case when b.status = 'open' and b.expires_at <= now() then 'expired' else b.status end,
         b.expires_at, b.created_at, b.author_id, a.full_name, a.avatar_url, a.branch, a.year, (b.author_id = p_viewer)
    from public.board_posts b
    join public.profiles a on a.id = b.author_id
   where p_viewer is not null and not private.is_restricted(p_viewer) and b.status <> 'hidden'
     and (b.author_id = p_viewer
          or (b.expires_at > now() and b.status = 'open'
              and not private.is_restricted(b.author_id) and not private.is_blocked_pair(p_viewer, b.author_id)))
$$;

-- ---- RPCs ------------------------------------------------------------------------------------------------------------------------
-- p_scope: 'all' (default; open posts from others + mine) | 'mine'. Newest first; open before closed/expired for 'mine'.
create or replace function public.board_list(
  p_kind text default null, p_query text default null, p_scope text default 'all',
  p_limit int default 30, p_offset int default 0, p_id uuid default null)
returns table (id uuid, kind text, title text, details text, place text, subject text, when_at timestamptz, status text, expires_at timestamptz,
               created_at timestamptz, author_id uuid, author_name text, author_avatar text, author_branch text, author_year smallint, is_mine boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_q text := nullif(left(private.circle_text(p_query), 40), '');
  v_max_off int := (private.cfg('search_max_offset') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_scope is not null and p_scope not in ('all', 'mine') then raise exception 'invalid_action'; end if;
  if p_kind is not null and p_kind not in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask') then raise exception 'invalid_action'; end if;
  return query
  select v.id, v.kind, v.title, v.details, v.place, v.subject, v.when_at, v.status, v.expires_at, v.created_at, v.author_id, v.author_name,
         v.author_avatar, v.author_branch, v.author_year, v.is_mine
    from private.board_view(me) v
   where (p_id is null or v.id = p_id)
     and (p_id is not null or coalesce(p_scope, 'all') = 'mine' and v.is_mine or coalesce(p_scope, 'all') = 'all' and v.status = 'open')
     and (p_kind is null or v.kind = p_kind)
     and (v_q is null or v.title ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.subject ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
                      or v.place ilike '%' || replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
   order by (v.status = 'open') desc, v.created_at desc, v.id
   limit least(greatest(coalesce(p_limit, 30), 1), 50)
   offset least(greatest(coalesce(p_offset, 0), 0), v_max_off);
end $$;

create or replace function public.board_create(p_kind text, p_title text, p_details text default '', p_place text default '', p_subject text default '',
                                               p_when_at timestamptz default null, p_days int default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_title text := left(private.circle_text(p_title), 120);
  v_details text := left(trim(private.circle_text(p_details, true)), 600);
  v_place text := left(private.circle_text(p_place), 80);
  v_subject text := left(private.circle_text(p_subject), 60);
  v_days int := coalesce(p_days, private.board_limit('days_default'));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_kind is null or p_kind not in ('lost', 'found', 'ride_offer', 'ride_need', 'notes', 'mentor_offer', 'mentor_ask')
     or char_length(v_title) not between 4 and 80 or char_length(v_details) > 400 or char_length(v_place) > 40 or char_length(v_subject) > 30
     or v_days not between 1 and private.board_limit('days_max')
     or (p_when_at is not null and (p_kind not in ('ride_offer', 'ride_need') or p_when_at < now() - interval '1 hour' or p_when_at > now() + interval '30 days'))
     or (p_kind in ('notes', 'mentor_offer', 'mentor_ask') and v_subject = '')
  then raise exception 'invalid_board_post'; end if;
  if p_kind = 'mentor_offer' and (select year from public.profiles where id = me) < private.board_limit('mentor_min_year') then
    raise exception 'mentor_year';
  end if;
  perform private.circle_throttle('board_create', private.board_limit('creates_per_day'), interval '24 hours');
  if (select count(*) from public.board_posts where author_id = me and status = 'open' and expires_at > now()) >= private.board_limit('open_posts') then
    raise exception 'board_limit';
  end if;
  insert into public.board_posts (author_id, kind, title, details, place, subject, when_at, expires_at)
  values (me, p_kind, v_title, v_details, v_place, v_subject, p_when_at, now() + make_interval(days => v_days)) returning board_posts.id into v_id;
  return v_id;
end $$;

-- author: close ("found it", "got a ride") or reopen a post that has not expired
create or replace function public.board_close(p_id uuid, p_closed boolean default true)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); b public.board_posts;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into b from public.board_posts where id = p_id and author_id = me and status <> 'hidden' for update;
  if not found then raise exception 'not_found'; end if;
  perform private.circle_throttle('board_act', private.board_limit('actions_per_hour'));
  if coalesce(p_closed, true) then
    update public.board_posts set status = 'closed', updated_at = now() where id = p_id;
  else
    if b.expires_at <= now() then raise exception 'unavailable'; end if;
    if (select count(*) from public.board_posts where author_id = me and status = 'open' and expires_at > now()) >= private.board_limit('open_posts') then
      raise exception 'board_limit';
    end if;
    update public.board_posts set status = 'open', updated_at = now() where id = p_id;
  end if;
end $$;

create or replace function public.board_report(p_id uuid, p_reason text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not exists (select 1 from private.board_view(me) v where v.id = p_id and not v.is_mine) then raise exception 'unavailable'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then raise exception 'invalid_report'; end if;
  if (select count(*) from public.board_reports where reporter_id = me and created_at > now() - interval '1 hour')
       >= (private.cfg('report_rate_limit_per_hour') #>> '{}')::int then raise exception 'rate_limited'; end if;
  insert into public.board_reports (post_id, reporter_id, reason) values (p_id, me, trim(private.circle_text(p_reason, true)));
exception when unique_violation then
  raise exception 'already_reported';
end $$;

create or replace function public.admin_board_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, post_id uuid, post_title text, post_kind text, post_status text,
               author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.post_id, b.title, b.kind, b.status,
         b.author_id, ap.full_name, (select count(distinct x.reporter_id) from public.board_reports x where x.post_id = r.post_id)
    from public.board_reports r
    join public.board_posts b on b.id = r.post_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = b.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.admin_board_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_post uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.post_id into v_post from public.board_reports r where r.id = p_report;
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.board_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.board_posts set status = 'hidden', updated_at = now() where id = v_post;
    update public.board_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where post_id = v_post and status = 'open';
  else
    update public.board_posts set status = 'open', updated_at = now() where id = v_post and status = 'hidden';
    update public.board_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;

-- ---- reactions -------------------------------------------------------------------------------------------------------------------
-- p_reaction: like | love | laugh | wow | thanks, or null to remove mine. Same reaction again also removes it (toggle is done client-side with null).
create or replace function public.react_message(p_message uuid, p_reaction text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); m public.messages; v_other uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_reaction is not null and p_reaction not in ('like', 'love', 'laugh', 'wow', 'thanks') then raise exception 'invalid_action'; end if;
  select * into m from public.messages where id = p_message;
  if not found then raise exception 'unavailable'; end if;
  select case when c.requester_id = me then c.receiver_id else c.requester_id end into v_other
    from public.connections c where c.id = m.connection_id and c.status = 'accepted' and me in (c.requester_id, c.receiver_id);
  if v_other is null or private.is_blocked_pair(me, v_other) or private.is_restricted(v_other) then raise exception 'unavailable'; end if;
  perform private.circle_throttle('react', private.board_limit('reacts_per_hour'));
  if p_reaction is null then
    delete from public.message_reactions where message_id = p_message and user_id = me;
  else
    insert into public.message_reactions (message_id, user_id, reaction) values (p_message, me, p_reaction)
    on conflict (message_id, user_id) do update set reaction = excluded.reaction, created_at = now();
  end if;
end $$;

-- every reaction in my conversation with p_other (both people's), for the messages the chat shows
create or replace function public.chat_reactions(p_other uuid)
returns table (message_id uuid, user_id uuid, reaction text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_c uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(me, p_other);
  if v_c is null or private.is_blocked_pair(me, p_other) then return; end if;
  return query
    select r.message_id, r.user_id, r.reaction
      from public.message_reactions r join public.messages m on m.id = r.message_id
     where m.connection_id = v_c
     order by r.created_at desc
     limit 500;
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
    'board_posts', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'kind', b.kind, 'title', b.title, 'details', b.details, 'place', b.place,
                                'subject', b.subject, 'when_at', b.when_at, 'status', b.status, 'expires_at', b.expires_at, 'created_at', b.created_at)
                                order by b.created_at) from public.board_posts b where b.author_id = me), '[]'::jsonb),
    'board_reports_made', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'post_id', r.post_id, 'reason', r.reason,
                                'status', r.status, 'created_at', r.created_at) order by r.created_at)
                                from public.board_reports r where r.reporter_id = me), '[]'::jsonb),
    'message_reactions', coalesce((select jsonb_agg(jsonb_build_object('message_id', r.message_id, 'reaction', r.reaction, 'created_at', r.created_at)
                                order by r.created_at) from public.message_reactions r where r.user_id = me), '[]'::jsonb),
    'moderation', (select jsonb_build_object('status', s.status, 'until', s.until) from private.sanctions s where s.user_id = me),
    'not_included', jsonb_build_array('reports other people made about you and moderator notes (they contain other people''s data)',
                                      'internal fingerprints used for sign-up checks')
  ) into v_out;
  return v_out;
end $$;

-- ---- housekeeping: expired / closed posts go 30 days after they end; resolved reports follow the report-evidence retention period ----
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
  delete from public.board_posts where expires_at < now() - interval '30 days' or (status = 'closed' and updated_at < now() - interval '30 days');
  delete from public.board_reports where status <> 'open'
     and resolved_at < now() - make_interval(days => coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365));
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

-- ---- privileges --------------------------------------------------------------------------------------------------------------------
revoke all on function private.board_limit(text), private.board_view(uuid) from public, anon, authenticated;
revoke all on function
  public.board_list(text, text, text, int, int, uuid), public.board_create(text, text, text, text, text, timestamptz, int), public.board_close(uuid, boolean),
  public.board_report(uuid, text), public.admin_board_reports(text, int), public.admin_board_act(uuid, text, text),
  public.react_message(uuid, text), public.chat_reactions(uuid), public.export_my_data() from public, anon;
grant execute on function
  public.board_list(text, text, text, int, int, uuid), public.board_create(text, text, text, text, text, timestamptz, int), public.board_close(uuid, boolean),
  public.board_report(uuid, text), public.admin_board_reports(text, int), public.admin_board_act(uuid, text, text),
  public.react_message(uuid, text), public.chat_reactions(uuid), public.export_my_data() to authenticated;
