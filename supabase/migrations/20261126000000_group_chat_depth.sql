-- Group chat depth: instant "something changed" signals (no message content), unread counts, per-group notification mute, group push.

-- ---- signals: one row per group, bumped on every message. Members may read it, so Realtime can wake their phones. -------------------------
create table if not exists public.group_signals (
  scope text not null check (scope in ('circle', 'event', 'teamup')),
  scope_id uuid not null,
  last_at timestamptz not null default now(),
  primary key (scope, scope_id)
);
alter table public.group_signals enable row level security;
revoke all on public.group_signals from public, anon, authenticated;
grant select on public.group_signals to authenticated;
create or replace function public.in_group(p_scope text, p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.group_member(p_scope, p_id, auth.uid())
$$;
revoke all on function public.in_group(text, uuid) from public, anon;
grant execute on function public.in_group(text, uuid) to authenticated;
drop policy if exists group_signals_member on public.group_signals;
create policy group_signals_member on public.group_signals for select to authenticated
  using (public.in_group(scope, scope_id));

-- ---- reads + notification mute ---------------------------------------------------------------------------------------------------------
create table if not exists public.group_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  scope text not null check (scope in ('circle', 'event', 'teamup')),
  scope_id uuid not null,
  last_read_at timestamptz not null default now(),
  notify boolean not null default true,
  primary key (user_id, scope, scope_id)
);
alter table public.group_reads enable row level security;
revoke all on public.group_reads from public, anon, authenticated;

create or replace function public.group_mark_read(p_scope text, p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  insert into public.group_reads (user_id, scope, scope_id) values (me, p_scope, p_id)
    on conflict (user_id, scope, scope_id) do update set last_read_at = now();
end $$;

create or replace function public.group_set_notify(p_scope text, p_id uuid, p_notify boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  insert into public.group_reads (user_id, scope, scope_id, notify) values (me, p_scope, p_id, coalesce(p_notify, true))
    on conflict (user_id, scope, scope_id) do update set notify = excluded.notify;
end $$;

-- Every group I am in, with unread counts (messages from others since I last looked; first look counts the last 3 days).
create or replace function public.group_unread()
returns table (scope text, scope_id uuid, name text, unread bigint, last_at timestamptz, notify boolean)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query
  with mine as (
    select 'circle'::text as s, c.id as i, c.name as n from public.circle_members m join public.circles c on c.id = m.circle_id
     where m.user_id = me and c.status = 'active'
    union all
    select 'event', e.id, e.title from public.events e
     where e.status <> 'hidden' and (e.host_id = me or exists (select 1 from public.event_rsvps r where r.event_id = e.id and r.user_id = me and r.status = 'going'))
    union all
    select 'teamup', t.id, t.title from public.teamups t
     where t.status <> 'hidden' and (t.author_id = me or exists (select 1 from public.teamup_responses r where r.teamup_id = t.id and r.user_id = me and r.status = 'accepted'))
  )
  select mine.s, mine.i, mine.n,
         (select count(*) from public.group_messages g
           where g.scope = mine.s and g.scope_id = mine.i and g.sender_id <> me and g.deleted_at is null
             and g.created_at > coalesce(gr.last_read_at, now() - interval '3 days')
             and not private.is_blocked_pair(me, g.sender_id)
             and not exists (select 1 from public.mutes mu where mu.muter_id = me and mu.muted_id = g.sender_id)),
         (select max(g.created_at) from public.group_messages g where g.scope = mine.s and g.scope_id = mine.i),
         coalesce(gr.notify, true)
    from mine left join public.group_reads gr on gr.user_id = me and gr.scope = mine.s and gr.scope_id = mine.i
   order by 5 desc nulls last
   limit 100;
end $$;

-- ---- who is in a group (for push) ------------------------------------------------------------------------------------------------------
create or replace function private.group_recipients(p_scope text, p_id uuid)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.user_id from public.circle_members m join public.circles c on c.id = m.circle_id where p_scope = 'circle' and c.id = p_id and c.status = 'active'
  union
  select e.host_id from public.events e where p_scope = 'event' and e.id = p_id
  union
  select r.user_id from public.event_rsvps r where p_scope = 'event' and r.event_id = p_id and r.status = 'going'
  union
  select t.author_id from public.teamups t where p_scope = 'teamup' and t.id = p_id
  union
  select r.user_id from public.teamup_responses r where p_scope = 'teamup' and r.teamup_id = p_id and r.status = 'accepted'
$$;

create or replace function private.group_on_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text; v_who text; v_url text; r uuid;
begin
  insert into public.group_signals (scope, scope_id, last_at) values (new.scope, new.scope_id, now())
    on conflict (scope, scope_id) do update set last_at = excluded.last_at;
  if not exists (select 1 from private.device_tokens limit 1) then return new; end if;   -- nobody to push to: skip the work
  select case new.scope when 'circle' then (select name from public.circles where id = new.scope_id)
                        when 'event'  then (select title from public.events where id = new.scope_id)
                        else (select title from public.teamups where id = new.scope_id) end into v_name;
  select split_part(full_name, ' ', 1) into v_who from public.profiles where id = new.sender_id;
  v_url := case new.scope when 'circle' then '/circles/' when 'event' then '/events/' else '/teamups/' end || new.scope_id;
  for r in select * from private.group_recipients(new.scope, new.scope_id) loop
    continue when r = new.sender_id
      or private.is_blocked_pair(new.sender_id, r)
      or exists (select 1 from public.mutes mu where mu.muter_id = r and mu.muted_id = new.sender_id)
      or exists (select 1 from public.group_reads gr where gr.user_id = r and gr.scope = new.scope and gr.scope_id = new.scope_id and not gr.notify)
      or exists (select 1 from private.push_outbox o where o.user_id = r and o.url = v_url and o.created_at > now() - interval '2 minutes');   -- one buzz per group per 2 minutes
    perform private.push_enqueue(r, coalesce(v_name, 'Group chat'), coalesce(v_who, 'Someone') || ' sent a message', v_url);
  end loop;
  return new;
end $$;
drop trigger if exists group_on_message on public.group_messages;
create trigger group_on_message after insert on public.group_messages for each row execute function private.group_on_message();

-- cleanup + realtime + privileges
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
  delete from public.group_signals s where
       (s.scope = 'circle' and not exists (select 1 from public.circles c where c.id = s.scope_id))
    or (s.scope = 'event'  and not exists (select 1 from public.events e where e.id = s.scope_id))
    or (s.scope = 'teamup' and not exists (select 1 from public.teamups t where t.id = s.scope_id));
  delete from public.group_reads x where
       (x.scope = 'circle' and not exists (select 1 from public.circles c where c.id = x.scope_id))
    or (x.scope = 'event'  and not exists (select 1 from public.events e where e.id = x.scope_id))
    or (x.scope = 'teamup' and not exists (select 1 from public.teamups t where t.id = x.scope_id));
  if v_days is not null and v_days > 0 then
    delete from public.group_messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke all on function private.prune_extra() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.group_signals;
  end if;
exception when duplicate_object then null;
end $$;

revoke all on function private.group_recipients(text, uuid), private.group_on_message() from public, anon, authenticated;
revoke all on function public.group_mark_read(text, uuid), public.group_set_notify(text, uuid, boolean), public.group_unread() from public, anon;
grant execute on function public.group_mark_read(text, uuid), public.group_set_notify(text, uuid, boolean), public.group_unread() to authenticated;
