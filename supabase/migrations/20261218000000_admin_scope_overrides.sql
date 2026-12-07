-- Per-campus admin scope, parts D and E. D: a moderator's override on content and media applies only to their own campus.
-- E: roster import and app errors are super admin only; insights count the moderator's campus. board_create keeps is_admin (own post).
-- Down: rollbacks/20261218000000_admin_scope_overrides.down.sql

create or replace function public.announce_delete(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_circle uuid; v_author uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select a.circle_id, a.author_id into v_circle, v_author from public.club_announcements a where a.id = p_id;
  if v_circle is null then raise exception 'not_found'; end if;
  if v_author <> me and coalesce(private.circle_role(v_circle, me), 'member') not in ('owner', 'mod') and not private.admin_can_user(me, v_author) then raise exception 'forbidden'; end if;
  delete from public.club_announcements where id = p_id;
end $$;
revoke all on function public.announce_delete(uuid) from public, anon;
grant execute on function public.announce_delete(uuid) to authenticated;

create or replace function public.board_media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_path))[1] = auth.uid()::text
      or private.admin_can_user(auth.uid(), (select p.author_id from public.board_posts p where p.image_path = p_path limit 1))
      or exists (select 1 from public.board_posts b join private.board_view(auth.uid()) v on v.id = b.id where b.image_path = p_path)
$$;
revoke all on function public.board_media_read(text) from public, anon;
grant execute on function public.board_media_read(text) to authenticated;

create or replace function public.media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.media_access(p_path) or private.admin_can_user(auth.uid(), (case when split_part(p_path, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(p_path, '/', 3)::uuid end))
$$;
revoke all on function public.media_read(text) from public, anon;
grant execute on function public.media_read(text) to authenticated;

create or replace function public.event_stats(p_id uuid)
returns table (going int, interested int, waitlist int, checked_in int, capacity int, phase text)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.events where id = p_id;
  if not found or (e.host_id <> me and not private.admin_can_user(me, e.host_id)) then raise exception 'not_found'; end if;
  return query select
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'going'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'interested'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'waitlist'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.checked_in_at is not null),
    e.capacity,
    case when e.status = 'cancelled' then 'cancelled'
         when coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then 'ended'
         when e.starts_at <= now() then 'live' else 'upcoming' end;
end $$;
revoke all on function public.event_stats(uuid) from public, anon;
grant execute on function public.event_stats(uuid) to authenticated;

create or replace function private.group_manager(p_scope text, p_id uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.admin_can_user(p_user, case p_scope
    when 'circle' then (select m.user_id from public.circle_members m where m.circle_id = p_id and m.role = 'owner' limit 1)
    when 'event'  then (select e.host_id from public.events e where e.id = p_id)
    when 'teamup' then (select t.author_id from public.teamups t where t.id = p_id) end) or case p_scope
    when 'circle' then coalesce(private.circle_role(p_id, p_user) in ('owner', 'mod'), false)
    when 'event'  then exists (select 1 from public.events e where e.id = p_id and e.host_id = p_user)
    when 'teamup' then exists (select 1 from public.teamups t where t.id = p_id and t.author_id = p_user)
    else false end
$$;
revoke all on function private.group_manager(text, uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_import_roster(p_rows jsonb, p_batch text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int; b int;
begin
  if not private.is_super_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 5000 then raise exception 'invalid_roster'; end if;
  select imported, skipped into n, b from private.import_usn_roster(p_rows, p_batch);
  return jsonb_build_object('imported', n, 'skipped', b);
end $$;
revoke all on function public.admin_import_roster(jsonb, text) from public, anon;
grant execute on function public.admin_import_roster(jsonb, text) to authenticated;

create or replace function public.admin_client_errors(p_days int default 7)
returns table (fingerprint text, kind text, name text, message text, route text, release text, components text[], total bigint, days_seen bigint, first_seen timestamptz, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_days int := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  if not private.is_super_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select e.fingerprint, (array_agg(e.kind))[1], (array_agg(e.name))[1], (array_agg(e.message))[1], (array_agg(e.route))[1],
         (array_agg(e.release order by e.last_seen desc))[1], (select x.components from private.client_errors x where x.fingerprint = e.fingerprint order by x.last_seen desc limit 1), sum(e.total)::bigint, count(*)::bigint, min(e.first_seen), max(e.last_seen)
    from private.client_errors e where e.day > current_date - v_days group by e.fingerprint order by sum(e.total) desc, max(e.last_seen) desc limit 50;
end $$;
revoke all on function public.admin_client_errors(int) from public, anon;
grant execute on function public.admin_client_errors(int) to authenticated;

create or replace function public.admin_insights(p_days int default 14)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_days int := least(greatest(coalesce(p_days, 14), 1), 60); r jsonb; v_scope uuid;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  select a.campus_id into v_scope from private.admins a where a.user_id = auth.uid();   -- null = super admin: everything
  with d as (select (current_date - g)::date as day from generate_series(0, v_days - 1) g),
  s as (select d.day,
    (select count(*) from public.profiles p where p.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = p.id and sp.campus_id = v_scope))) as signups,
    (select count(*) from public.connections c where c.status = 'accepted' and c.updated_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = c.requester_id and sp.campus_id = v_scope))) as connections,
    (select count(*) from public.messages m where m.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = m.sender_id and sp.campus_id = v_scope))) + (select count(*) from public.group_messages g where g.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = g.sender_id and sp.campus_id = v_scope))) as messages,
    (select count(*) from public.board_posts b where b.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = b.author_id and sp.campus_id = v_scope))) + (select count(*) from public.feed_posts f where f.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = f.author_id and sp.campus_id = v_scope)))
      + (select count(*) from public.teamups t where t.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = t.author_id and sp.campus_id = v_scope))) + (select count(*) from public.events e where e.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = e.host_id and sp.campus_id = v_scope)))
      + (select count(*) from public.circles c where c.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = (select m.user_id from public.circle_members m where m.circle_id = c.id and m.role = 'owner' limit 1) and sp.campus_id = v_scope))) as posts,
    (select count(*) from public.reports x where x.created_at::date = d.day and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = x.reported_id and sp.campus_id = v_scope))) as reports,
    (select coalesce(sum(e.total), 0) from private.client_errors e where e.day = d.day and v_scope is null) as errors
    from d)
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object('day', s.day, 'signups', s.signups, 'connections', s.connections, 'messages', s.messages, 'posts', s.posts, 'reports', s.reports, 'errors', s.errors) order by s.day) from s),
    'totals', jsonb_build_object(
      'students', (select count(*) from public.profiles p where (v_scope is null or exists (select 1 from public.profiles sp where sp.id = p.id and sp.campus_id = v_scope))),
      'verified', (select count(*) from public.profiles p where p.verification <> 'none' and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = p.id and sp.campus_id = v_scope))),
      'connections', (select count(*) from public.connections c where c.status = 'accepted' and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = c.requester_id and sp.campus_id = v_scope))),
      'open_reports', (select count(*) from public.reports x where x.status = 'open' and (v_scope is null or exists (select 1 from public.profiles sp where sp.id = x.reported_id and sp.campus_id = v_scope))),
      'errors_today', (select coalesce(sum(total), 0) from private.client_errors where day = current_date and v_scope is null)))
  into r;
  return r;
end $$;
revoke all on function public.admin_insights(int) from public, anon;
grant execute on function public.admin_insights(int) to authenticated;
