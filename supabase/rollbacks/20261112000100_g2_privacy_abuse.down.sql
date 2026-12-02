-- DOWN for 20261112000100_g2_privacy_abuse.sql : restores the behaviour after 20261112000000_g2_performance.sql.
-- NOT reversible: reports closed as duplicates stay closed; private.api_log rows and report categories are dropped.
drop function if exists public.export_my_data();
drop function if exists public.report_user(uuid, text, text);
drop function if exists public.admin_reports(text, int);
create or replace function public.report_user(p_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_limit int := (private.cfg('report_rate_limit_per_hour') #>> '{}')::int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  if (select count(*) from public.reports
       where reporter_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, reported_id, reason) values (me, p_id, trim(p_reason));
end $$;

create or replace function public.admin_reports(p_status text default 'open', p_limit int default 50)
returns table (
  id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
  reporter_id uuid, reporter_name text, reported_id uuid, reported_name text, reported_avatar text,
  reported_report_count bigint, reported_state text
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note,
         r.reporter_id, rp.full_name, r.reported_id, dp.full_name, dp.avatar_url,
         (select count(*) from public.reports x where x.reported_id = r.reported_id),
         coalesce((select case when s.status = 'suspended' and s.until is not null and s.until <= now() then 'active' else s.status end
                     from private.sanctions s where s.user_id = r.reported_id), 'active')
    from public.reports r
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles dp on dp.id = r.reported_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
   order by r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

create or replace function public.search_people(
  p_query     text   default null,
  p_branch    text   default null,
  p_course    text   default null,
  p_year      int    default null,
  p_age_min   int    default null,
  p_age_max   int    default null,
  p_interests text[] default null,
  p_vibes     text[] default null,
  p_limit     int    default 30,
  p_offset    int    default 0
) returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
declare
  q      text := nullif(trim(coalesce(p_query, '')), '');
  v_hash text;
  v_like text;
  v_int  text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if q is not null then
    v_like := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    if upper(q) ~ (private.cfg('usn_regex') #>> '{}') then v_hash := private.usn_hash(q); end if;
  end if;
  v_int := array(select lower(trim(x)) from unnest(coalesce(p_interests, '{}')) x where trim(x) <> '');

  return query
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at
    from public.profiles p
   where p.id <> auth.uid()
     and not private.is_blocked_pair(auth.uid(), p.id)
     and not private.is_restricted(p.id)
     and (q is null or p.full_name ilike v_like or (v_hash is not null and p.usn_hash = v_hash))
     and (nullif(trim(coalesce(p_branch, '')), '') is null or p.branch = p_branch)
     and (nullif(trim(coalesce(p_course, '')), '') is null or p.course = p_course)
     and (p_year is null or p.year = p_year)
     and (p_age_min is null or p.age >= p_age_min)
     and (p_age_max is null or p.age <= p_age_max)
     and (cardinality(v_int) = 0 or p.interests && v_int)
     and (p_vibes is null or cardinality(p_vibes) = 0 or p.vibes && p_vibes)
   order by p.full_name, p.id
   limit least(greatest(coalesce(p_limit, 30), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
end $$;

create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win
  ), v as materialized (
    select p_viewer as uid where p_viewer is not null and not private.is_restricted(p_viewer)
  ), conn as materialized (
    select c.receiver_id as other from public.connections c, v where c.status = 'accepted' and c.requester_id = v.uid
    union
    select c.requester_id from public.connections c, v where c.status = 'accepted' and c.receiver_id = v.uid
  ), blk as materialized (
    select b.blocked_id as other from public.blocks b, v where b.blocker_id = v.uid
    union
    select b.blocker_id from public.blocks b, v where b.blocked_id = v.uid
  ), rst as materialized (
    select s.user_id from private.sanctions s
     where s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))
  )
  select pr.user_id, pr.lat, pr.lng, pr.last_seen, pr.changed_at,
         (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null
          and pr.last_seen > now() - cfg.win) as is_pin
    from v
    cross join cfg
    join public.presence pr on true
    left join public.profile_private pp on pp.user_id = pr.user_id
   where (   (pr.is_live and not pr.ghost and pr.last_seen > now() - cfg.win)
          or (p_since is not null and (pr.changed_at >= p_since
                                        or (pr.is_live and not pr.ghost and pr.last_seen >= p_since - cfg.win))))
     and (pr.user_id = v.uid
          or (    not exists (select 1 from blk where blk.other = pr.user_id)
              and not exists (select 1 from rst where rst.user_id = pr.user_id)
              and (coalesce(pp.visibility, 'everyone') = 'everyone'
                   or exists (select 1 from conn where conn.other = pr.user_id))))
$$;
revoke all on function private.map_rows(uuid, timestamptz) from public, anon, authenticated;

create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

alter table public.profile_private alter column visibility set default 'everyone';
drop index if exists public.reports_open_uidx;
alter table public.reports drop constraint if exists reports_category_check;
alter table public.reports drop column if exists category;
drop table if exists private.api_log;
delete from private.config where key in ('map_coarse_decimals','search_rows_per_hour','search_calls_per_hour','search_max_offset','export_per_hour');
revoke all on function public.report_user(uuid, text), public.admin_reports(text, int), public.search_people(text, text, text, int, int, int, text[], text[], int, int) from public, anon;
grant execute on function public.report_user(uuid, text), public.admin_reports(text, int), public.search_people(text, text, text, int, int, int, text[], text[], int, int) to authenticated;

drop policy if exists presence_select on public.presence;
create policy presence_select on public.presence for select to authenticated
  using (
    user_id = auth.uid()
    or (
      is_live and not ghost and lat is not null and lng is not null
      and last_seen > now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
      and not private.is_blocked_pair(auth.uid(), user_id)
      and not private.is_restricted(user_id)
      and private.can_see_on_map(auth.uid(), user_id)
    )
  );
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'presence') then
    alter publication supabase_realtime add table public.presence;
  end if;
end $$;
