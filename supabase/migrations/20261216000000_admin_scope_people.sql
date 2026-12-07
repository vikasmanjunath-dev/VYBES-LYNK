-- Per-campus admin scope, part B: reports, appeals and verification are limited to the moderator's campus. Signatures unchanged.
-- Lists filter other campuses out; actions on them fail exactly like a missing row, so nothing leaks.
-- Down: rollbacks/20261216000000_admin_scope_people.down.sql

create or replace function public.admin_reports(p_status text default 'open', p_limit int default 50)
returns table (
  id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
  reporter_id uuid, reporter_name text, reported_id uuid, reported_name text, reported_avatar text,
  reported_report_count bigint, reported_state text, category text, distinct_reporters bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note,
         r.reporter_id, rp.full_name, r.reported_id, dp.full_name, dp.avatar_url,
         (select count(*) from public.reports x where x.reported_id = r.reported_id),
         coalesce((select case when s.status = 'suspended' and s.until is not null and s.until <= now() then 'active' else s.status end
                     from private.sanctions s where s.user_id = r.reported_id), 'active'),
         r.category,
         (select count(distinct x.reporter_id) from public.reports x where x.reported_id = r.reported_id)
    from public.reports r
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles dp on dp.id = r.reported_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), r.reported_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.category = 'stalking' and r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_reports(text, int) from public, anon;
grant execute on function public.admin_reports(text, int) to authenticated;

create or replace function public.admin_act(p_report uuid, p_action text, p_days int default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_r public.reports;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into v_r from public.reports where id = p_report for update;
  if not found or not private.admin_can_user(me, v_r.reported_id) or not private.admin_can_user(me, v_r.reporter_id) then raise exception 'not_found'; end if;
  if p_action not in ('dismiss', 'warn', 'suspend', 'ban', 'remove_photo', 'restore') then raise exception 'invalid_action'; end if;
  if p_action <> 'dismiss' and (v_r.reported_id = me or private.is_admin(v_r.reported_id)) then raise exception 'forbidden'; end if;

  if p_action = 'warn' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'warned', v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status in ('suspended', 'banned') then private.sanctions.status else 'warned' end,
                                        note = excluded.note;
  elsif p_action = 'suspend' then
    insert into private.sanctions (user_id, status, until, note)
    values (v_r.reported_id, 'suspended', now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 365)), v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status = 'banned' then 'banned' else 'suspended' end,
                                        until = excluded.until, note = excluded.note;
  elsif p_action = 'ban' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'banned', v_note)
    on conflict (user_id) do update set status = 'banned', until = null, note = excluded.note;
  elsif p_action = 'remove_photo' then
    update public.profiles set avatar_url = null where id = v_r.reported_id;
  elsif p_action = 'restore' then
    delete from private.sanctions where user_id = v_r.reported_id;
  end if;

  if p_action in ('suspend', 'ban') then
    update public.presence set is_live = false, lat = null, lng = null where user_id = v_r.reported_id;
  end if;

  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
         action = p_action, admin_note = v_note, resolved_by = me, resolved_at = now()
   where id = p_report;
end $$;
revoke all on function public.admin_act(uuid, text, int, text) from public, anon;
grant execute on function public.admin_act(uuid, text, int, text) to authenticated;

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
     where (p_status = 'all' or a.status = p_status) and private.admin_can_user(auth.uid(), a.user_id)
     order by a.created_at asc
     limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_appeals(text, int) from public, anon;
grant execute on function public.admin_appeals(text, int) to authenticated;

create or replace function public.admin_decide_appeal(p_id uuid, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare a private.appeals;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  if p_decision not in ('upheld', 'reversed') then raise exception 'invalid_action'; end if;
  select * into a from private.appeals where id = p_id for update;
  if not found or not private.admin_can_user(auth.uid(), a.user_id) or a.status <> 'pending' then raise exception 'invalid_request'; end if;
  update private.appeals set status = p_decision, decided_by = auth.uid(), decided_at = now(),
         decision_note = nullif(left(trim(coalesce(p_note, '')), 300), '') where id = p_id;
  if p_decision = 'reversed' then delete from private.sanctions where user_id = a.user_id; end if;
end $$;
revoke all on function public.admin_decide_appeal(uuid, text, text) from public, anon;
grant execute on function public.admin_decide_appeal(uuid, text, text) to authenticated;

create or replace function public.admin_verification_requests(p_status text default 'pending', p_limit int default 50)
returns table (id uuid, user_id uuid, full_name text, branch text, year smallint, method text, note text, status text,
               created_at timestamptz, decided_at timestamptz, decision_note text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select q.id, q.user_id, p.full_name, p.branch, p.year, q.method, q.note, q.status, q.created_at, q.decided_at, q.decision_note
    from private.verification_requests q join public.profiles p on p.id = q.user_id
   where q.status <> 'cancelled' and (p_status is null or p_status = 'all' or q.status = p_status)
     and private.admin_can_user(auth.uid(), q.user_id)
   order by q.created_at asc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_verification_requests(text, int) from public, anon;
grant execute on function public.admin_verification_requests(text, int) to authenticated;

create or replace function public.admin_decide_verification(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests; v_note text := nullif(left(trim(coalesce(p_note, '')), 200), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into q from private.verification_requests where id = p_id for update;
  if not found or not private.admin_can_user(me, q.user_id) then raise exception 'not_found'; end if;
  if q.status <> 'pending' then raise exception 'invalid_transition'; end if;
  if q.user_id = me then raise exception 'forbidden'; end if;
  update private.verification_requests
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note, id_photo_path = null
   where id = p_id;
  if q.id_photo_path is not null then
    insert into private.storage_purge (bucket, path, reason) values ('verify-media', q.id_photo_path, 'verification_decided') on conflict (bucket, path) do nothing;
  end if;
  if p_approve then update public.profiles set verification = 'moderator' where id = q.user_id; end if;
end $$;
revoke all on function public.admin_decide_verification(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_verification(uuid, boolean, text) to authenticated;

create or replace function public.admin_verification_photo(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); q private.verification_requests;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into q from private.verification_requests where id = p_id;
  if not found or not private.admin_can_user(me, q.user_id) or q.status <> 'pending' or q.id_photo_path is null then raise exception 'not_found'; end if;
  if q.user_id = me then raise exception 'forbidden'; end if;
  insert into private.verification_photo_views (request_id, admin_id) values (q.id, me);
  return q.id_photo_path;
end $$;
revoke all on function public.admin_verification_photo(uuid) from public, anon;
grant execute on function public.admin_verification_photo(uuid) to authenticated;

create or replace function public.admin_verification_stats(p_sla_hours int default 24)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_sla int := least(greatest(coalesce(p_sla_hours, 24), 1), 720); r jsonb;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  with d as (
    select q.decided_by, extract(epoch from (q.decided_at - q.created_at)) / 3600.0 as h, q.decided_at
      from private.verification_requests q where q.status in ('approved', 'rejected') and q.decided_at > now() - interval '30 days' and private.admin_can_user(auth.uid(), q.user_id)),
  pend as (select q.created_at from private.verification_requests q where q.status = 'pending' and private.admin_can_user(auth.uid(), q.user_id))
  select jsonb_build_object(
    'pending',        (select count(*) from pend),
    'overdue',        (select count(*) from pend where created_at < now() - make_interval(hours => v_sla)),
    'oldest_hours',   (select round((extract(epoch from (now() - min(created_at))) / 3600.0)::numeric, 1) from pend),
    'decided_7d',     (select count(*) from d where decided_at > now() - interval '7 days'),
    'decided_30d',    (select count(*) from d),
    'median_hours',   (select round((percentile_cont(0.5) within group (order by h))::numeric, 1) from d),
    'within_sla_pct', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where h <= v_sla) / count(*)) end from d),
    'moderators',     coalesce((select jsonb_agg(m order by (m ->> 'decided')::int desc) from (
                         select jsonb_build_object('name', coalesce(max(p.full_name), 'Moderator'), 'decided', count(*),
                                                   'median_hours', round((percentile_cont(0.5) within group (order by d.h))::numeric, 1)) as m
                           from d left join public.profiles p on p.id = d.decided_by group by d.decided_by) x), '[]'::jsonb))
    into r;
  return r;
end $$;
revoke all on function public.admin_verification_stats(int) from public, anon;
grant execute on function public.admin_verification_stats(int) to authenticated;

create or replace function public.verify_media_read(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_path))[1] = auth.uid()::text
      or (private.is_admin(auth.uid())
          and exists (select 1 from private.verification_requests q where q.id_photo_path = p_path and q.status = 'pending' and private.admin_can_user(auth.uid(), q.user_id)))
$$;
revoke all on function public.verify_media_read(text) from public, anon;
grant execute on function public.verify_media_read(text) to authenticated;
