-- Group chat (circles, events, team-ups), mute, sanction appeals, verification in the data export,
-- retention for decided verification requests, and device tokens for push notifications.
-- Everything is closed by default: tables have RLS on and no policies; the app only reaches them through the RPCs below.

-- ---- group chat -----------------------------------------------------------------------------------------------------------------------
create table if not exists public.group_messages (
  id         uuid primary key default gen_random_uuid(),
  scope      text not null check (scope in ('circle', 'event', 'teamup')),
  scope_id   uuid not null,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists group_messages_scope_idx on public.group_messages (scope, scope_id, created_at desc);
create index if not exists group_messages_sender_idx on public.group_messages (sender_id, created_at desc);
alter table public.group_messages enable row level security;
revoke all on public.group_messages from public, anon, authenticated;

-- Who may read/write a group's chat: circle members; event host and people going; team-up author and accepted people.
create or replace function private.group_member(p_scope text, p_id uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case p_scope
    when 'circle' then exists (select 1 from public.circles c join public.circle_members m on m.circle_id = c.id
                                where c.id = p_id and m.user_id = p_user and c.status = 'active')
    when 'event'  then exists (select 1 from public.events e where e.id = p_id and e.status <> 'hidden'
                                and (e.host_id = p_user or exists (select 1 from public.event_rsvps r where r.event_id = e.id and r.user_id = p_user and r.status = 'going')))
    when 'teamup' then exists (select 1 from public.teamups t where t.id = p_id and t.status <> 'hidden'
                                and (t.author_id = p_user or exists (select 1 from public.teamup_responses r where r.teamup_id = t.id and r.user_id = p_user and r.status = 'accepted')))
    else false end
$$;

-- Can this person remove other people's messages? Circle owner/mods, event host, team-up author, admins.
create or replace function private.group_manager(p_scope text, p_id uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin(p_user) or case p_scope
    when 'circle' then coalesce(private.circle_role(p_id, p_user) in ('owner', 'mod'), false)
    when 'event'  then exists (select 1 from public.events e where e.id = p_id and e.host_id = p_user)
    when 'teamup' then exists (select 1 from public.teamups t where t.id = p_id and t.author_id = p_user)
    else false end
$$;

-- ---- mute (quiet, one-way: you stop seeing their group messages; they are not told) -----------------------------------------------------
create table if not exists public.mutes (
  muter_id   uuid not null references public.profiles (id) on delete cascade,
  muted_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
alter table public.mutes enable row level security;
revoke all on public.mutes from public, anon, authenticated;

create or replace function public.mute_user(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  if (select count(*) from public.mutes where muter_id = me) >= 200 then raise exception 'rate_limited'; end if;
  insert into public.mutes (muter_id, muted_id) values (me, p_id) on conflict do nothing;
end $$;

create or replace function public.unmute_user(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.mutes where muter_id = auth.uid() and muted_id = p_id;
end $$;

create or replace function public.list_muted()
returns table (id uuid, full_name text, avatar_url text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query
    select p.id, p.full_name, p.avatar_url, m.created_at
      from public.mutes m join public.profiles p on p.id = m.muted_id
     where m.muter_id = auth.uid() order by m.created_at desc;
end $$;

-- ---- group chat RPCs ---------------------------------------------------------------------------------------------------------------------
create or replace function public.group_send(p_scope text, p_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_b text := trim(coalesce(p_body, ''));
  v_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  if char_length(v_b) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from public.group_messages where sender_id = me and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.group_messages (scope, scope_id, sender_id, body) values (p_scope, p_id, me, v_b) returning id into v_id;
  return v_id;
end $$;

-- Newest first (the client reverses). People you blocked, who blocked you, or whom you muted are left out.
create or replace function public.group_list(p_scope text, p_id uuid, p_before timestamptz default null, p_limit int default 50)
returns table (id uuid, sender_id uuid, sender_name text, sender_avatar text, body text, created_at timestamptz, deleted boolean, mine boolean, can_delete boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_mgr boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  v_mgr := private.group_manager(p_scope, p_id, me);
  return query
    select m.id, m.sender_id, p.full_name, p.avatar_url,
           case when m.deleted_at is null then m.body else '' end,
           m.created_at, m.deleted_at is not null, m.sender_id = me,
           m.deleted_at is null and (m.sender_id = me or v_mgr)
      from public.group_messages m
      join public.profiles p on p.id = m.sender_id
     where m.scope = p_scope and m.scope_id = p_id
       and (p_before is null or m.created_at < p_before)
       and (m.sender_id = me or (not private.is_blocked_pair(me, m.sender_id)
                                 and not exists (select 1 from public.mutes mu where mu.muter_id = me and mu.muted_id = m.sender_id)))
     order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $$;

create or replace function public.group_delete(p_message uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  m public.group_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into m from public.group_messages where id = p_message;
  if not found or m.deleted_at is not null then return; end if;
  if m.sender_id <> me and not (private.group_member(m.scope, m.scope_id, me) and private.group_manager(m.scope, m.scope_id, me)) then
    raise exception 'forbidden';
  end if;
  update public.group_messages set deleted_at = now() where id = p_message;
end $$;

-- Reports go to the same people queue as everything else; the message text is quoted so a moderator can judge it.
create or replace function public.group_report(p_message uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  m public.group_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into m from public.group_messages where id = p_message;
  if not found or m.deleted_at is not null or not private.group_member(m.scope, m.scope_id, me) then raise exception 'unavailable'; end if;
  if m.sender_id = me then raise exception 'self_request'; end if;
  perform public.report_user(m.sender_id,
    left('[group chat · ' || m.scope || '] "' || replace(left(m.body, 150), E'\n', ' ') || '" — ' || trim(coalesce(p_reason, '')), 500), 'other');
end $$;

-- ---- appeals against a suspension or ban ------------------------------------------------------------------------------------------------
create table if not exists private.appeals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  message       text not null check (char_length(trim(message)) between 10 and 1000),
  status        text not null default 'pending' check (status in ('pending', 'upheld', 'reversed')),
  created_at    timestamptz not null default now(),
  decided_by    uuid,
  decided_at    timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 300)
);
create unique index if not exists appeals_one_pending on private.appeals (user_id) where status = 'pending';
create index if not exists appeals_status_idx on private.appeals (status, created_at);
alter table private.appeals enable row level security;
revoke all on private.appeals from public, anon, authenticated;

-- Deliberately does NOT call assert_active: a restricted person must be able to appeal.
create or replace function public.appeal_submit(p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from private.sanctions s where s.user_id = me and s.status in ('suspended', 'banned')
                   and (s.until is null or s.until > now())) then
    raise exception 'invalid_request';
  end if;
  if char_length(trim(coalesce(p_message, ''))) not between 10 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from private.appeals where user_id = me and created_at > now() - interval '7 days') >= 2 then
    raise exception 'rate_limited';
  end if;
  insert into private.appeals (user_id, message) values (me, trim(p_message));
exception when unique_violation then
  raise exception 'invalid_request';
end $$;

create or replace function public.appeal_mine()
returns table (status text, created_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query select a.status, a.created_at, a.decision_note from private.appeals a
                where a.user_id = auth.uid() order by a.created_at desc limit 1;
end $$;

create or replace function public.admin_appeals(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, user_name text, message text, status text, created_at timestamptz,
               sanction text, sanction_note text, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
    select a.id, a.user_id, coalesce(p.full_name, 'Former student'), a.message, a.status, a.created_at,
           s.status, s.note, a.decision_note
      from private.appeals a
      left join public.profiles p on p.id = a.user_id
      left join private.sanctions s on s.user_id = a.user_id
     where p_status = 'all' or a.status = p_status
     order by a.created_at asc
     limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

-- 'reversed' lifts the sanction; 'upheld' keeps it. A decision is final for that appeal.
create or replace function public.admin_decide_appeal(p_id uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a private.appeals;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if p_decision not in ('upheld', 'reversed') then raise exception 'invalid_action'; end if;
  select * into a from private.appeals where id = p_id for update;
  if not found or a.status <> 'pending' then raise exception 'invalid_request'; end if;
  update private.appeals set status = p_decision, decided_by = auth.uid(), decided_at = now(),
         decision_note = nullif(left(trim(coalesce(p_note, '')), 300), '') where id = p_id;
  if p_decision = 'reversed' then delete from private.sanctions where user_id = a.user_id; end if;
end $$;

-- ---- device tokens (push notifications; the sender is a Supabase Edge Function, see docs/ops/PUSH.md) -----------------------------------
create table if not exists private.device_tokens (
  user_id    uuid not null references auth.users (id) on delete cascade,
  token      text not null check (char_length(token) between 20 and 4096),
  platform   text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);
create index if not exists device_tokens_token_idx on private.device_tokens (token);
alter table private.device_tokens enable row level security;
revoke all on private.device_tokens from public, anon, authenticated;

create or replace function public.register_device(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if char_length(coalesce(p_token, '')) not between 20 and 4096 or p_platform not in ('android', 'ios') then raise exception 'invalid_request'; end if;
  if (select count(*) from private.device_tokens where user_id = me) >= 10 then
    delete from private.device_tokens where user_id = me and token in
      (select token from private.device_tokens where user_id = me order by updated_at asc limit 1);
  end if;
  -- a token belongs to one person at a time (shared phone: the latest login wins)
  delete from private.device_tokens where token = p_token and user_id <> me;
  insert into private.device_tokens (user_id, token, platform) values (me, p_token, p_platform)
    on conflict (user_id, token) do update set updated_at = now(), platform = excluded.platform;
end $$;

create or replace function public.unregister_device(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from private.device_tokens where user_id = auth.uid() and token = p_token;
end $$;

-- Outbox: new 1:1 messages and connection requests queue one row for the other person (only if they have a registered device).
-- The text never contains the message itself. A worker (Edge Function `push`) claims rows with the service role and sends them.
create table if not exists private.push_outbox (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null,
  body       text not null,
  url        text not null default '/inbox',
  created_at timestamptz not null default now(),
  attempts   int not null default 0,
  sent_at    timestamptz
);
create index if not exists push_outbox_pending_idx on private.push_outbox (id) where sent_at is null;
alter table private.push_outbox enable row level security;
revoke all on private.push_outbox from public, anon, authenticated;

create or replace function private.push_enqueue(p_to uuid, p_title text, p_body text, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.device_tokens where user_id = p_to) and not private.is_restricted(p_to) then
    insert into private.push_outbox (user_id, title, body, url) values (p_to, p_title, p_body, p_url);
  end if;
end $$;

create or replace function private.push_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_to uuid; v_name text;
begin
  select case when c.requester_id = new.sender_id then c.receiver_id else c.requester_id end into v_to
    from public.connections c where c.id = new.connection_id;
  if v_to is null or private.is_blocked_pair(new.sender_id, v_to) then return new; end if;
  select full_name into v_name from public.profiles where id = new.sender_id;
  perform private.push_enqueue(v_to, coalesce(v_name, 'New message'), 'Sent you a message', '/chat/' || new.sender_id);
  return new;
end $$;
drop trigger if exists push_on_message on public.messages;
create trigger push_on_message after insert on public.messages for each row execute function private.push_on_message();

create or replace function private.push_on_request() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if new.status <> 'pending' or private.is_blocked_pair(new.requester_id, new.receiver_id) then return new; end if;
  select full_name into v_name from public.profiles where id = new.requester_id;
  perform private.push_enqueue(new.receiver_id, coalesce(v_name, 'Someone'), 'Wants to connect with you', '/inbox');
  return new;
end $$;
drop trigger if exists push_on_request on public.connections;
create trigger push_on_request after insert on public.connections for each row execute function private.push_on_request();

-- worker API (service role only): claim rows with their tokens, then report back (dead tokens are dropped)
create or replace function public.push_claim(p_limit int default 50)
returns table (id bigint, title text, body text, url text, tokens jsonb) language sql security definer set search_path = '' as $$
  with c as (
    update private.push_outbox q set attempts = q.attempts + 1
     where q.id in (select x.id from private.push_outbox x where x.sent_at is null and x.attempts < 3
                     order by x.id limit least(greatest(coalesce(p_limit, 50), 1), 200) for update skip locked)
    returning q.id, q.user_id, q.title, q.body, q.url)
  select c.id, c.title, c.body, c.url,
         coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'platform', d.platform)) from private.device_tokens d where d.user_id = c.user_id), '[]'::jsonb)
    from c
$$;
create or replace function public.push_done(p_ids bigint[], p_dead_tokens text[] default '{}')
returns integer language sql security definer set search_path = '' as $$
  with d as (delete from private.device_tokens where token = any(coalesce(p_dead_tokens, '{}'))),
       u as (update private.push_outbox set sent_at = now() where id = any(p_ids) and sent_at is null returning 1)
  select count(*)::int from u
$$;
revoke execute on function public.push_claim(int), public.push_done(bigint[], text[]) from public, anon, authenticated;
grant execute on function public.push_claim(int), public.push_done(bigint[], text[]) to service_role;
revoke all on function private.push_enqueue(uuid, text, text, text), private.push_on_message(), private.push_on_request() from public, anon, authenticated;

-- ---- data export: add verification requests and the new data, without copying the long function ------------------------------------------
alter function public.export_my_data() set schema private;
alter function private.export_my_data() rename to export_my_data_core;
revoke all on function private.export_my_data_core() from public, anon, authenticated;

create or replace function public.export_my_data()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return private.export_my_data_core() || jsonb_build_object(
    'verification_requests', coalesce((select jsonb_agg(jsonb_build_object('method', v.method, 'note', v.note, 'status', v.status,
        'created_at', v.created_at, 'decided_at', v.decided_at, 'decision_note', v.decision_note) order by v.created_at)
        from private.verification_requests v where v.user_id = me), '[]'::jsonb),
    'appeals', coalesce((select jsonb_agg(jsonb_build_object('message', a.message, 'status', a.status, 'created_at', a.created_at,
        'decided_at', a.decided_at, 'decision_note', a.decision_note) order by a.created_at)
        from private.appeals a where a.user_id = me), '[]'::jsonb),
    'group_messages', coalesce((select jsonb_agg(jsonb_build_object('scope', g.scope, 'scope_id', g.scope_id, 'body', case when g.deleted_at is null then g.body else null end,
        'created_at', g.created_at) order by g.created_at) from public.group_messages g where g.sender_id = me), '[]'::jsonb),
    'muted', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.muted_id, 'created_at', m.created_at) order by m.created_at)
        from public.mutes m where m.muter_id = me), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(jsonb_build_object('platform', d.platform, 'updated_at', d.updated_at) order by d.updated_at)
        from private.device_tokens d where d.user_id = me), '[]'::jsonb)
  );
end $$;

-- ---- retention ---------------------------------------------------------------------------------------------------------------------------
-- Decided verification requests and appeals follow the report-evidence retention period; group messages follow the chat retention
-- period and go when their circle/event/team-up is gone; stale device tokens are dropped after 90 days.
create or replace function private.prune_extra()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ev int := coalesce((private.cfg('report_evidence_retention_days') #>> '{}')::int, 365);
  v_days int := nullif(private.cfg('chat_retention_days') #>> '{}', 'null')::int;
begin
  delete from private.verification_requests where status <> 'pending' and decided_at < now() - make_interval(days => v_ev);
  delete from private.appeals where status <> 'pending' and decided_at < now() - make_interval(days => v_ev);
  delete from private.device_tokens where updated_at < now() - interval '90 days';
  delete from private.push_outbox where created_at < now() - interval '3 days';
  delete from public.group_messages g where
       (g.scope = 'circle' and not exists (select 1 from public.circles c where c.id = g.scope_id))
    or (g.scope = 'event'  and not exists (select 1 from public.events e where e.id = g.scope_id))
    or (g.scope = 'teamup' and not exists (select 1 from public.teamups t where t.id = g.scope_id));
  if v_days is not null and v_days > 0 then
    delete from public.group_messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke all on function private.prune_extra() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-prune-extra', '23 3 * * *', 'select private.prune_extra()');
  else
    raise notice 'pg_cron is not installed: run select private.prune_extra() daily by hand (or enable pg_cron and re-apply).';
  end if;
end $$;

-- ---- privileges --------------------------------------------------------------------------------------------------------------------------
revoke all on function private.group_member(text, uuid, uuid), private.group_manager(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.mute_user(uuid), public.unmute_user(uuid), public.list_muted(),
  public.group_send(text, uuid, text), public.group_list(text, uuid, timestamptz, int), public.group_delete(uuid), public.group_report(uuid, text),
  public.appeal_submit(text), public.appeal_mine(), public.admin_appeals(text, int), public.admin_decide_appeal(uuid, text, text),
  public.register_device(text, text), public.unregister_device(text), public.export_my_data() from public, anon;
grant execute on function public.mute_user(uuid), public.unmute_user(uuid), public.list_muted(),
  public.group_send(text, uuid, text), public.group_list(text, uuid, timestamptz, int), public.group_delete(uuid), public.group_report(uuid, text),
  public.appeal_submit(text), public.appeal_mine(), public.admin_appeals(text, int), public.admin_decide_appeal(uuid, text, text),
  public.register_device(text, text), public.unregister_device(text), public.export_my_data() to authenticated;
