-- Group 2 / privacy + abuse (audit Sa-02, Sa-03, P-02, P-03).  Idempotent.  Down: supabase/rollbacks/20261112000100_g2_privacy_abuse.down.sql

insert into private.config (key, value) values
  -- Sa-02: people who are not my connection see me snapped to a grid of this many decimals (3 = about 100 m) and a last-seen rounded to the minute
  ('map_coarse_decimals',  '3'::jsonb),
  -- P-03: directory-scraping budget per user per hour (rows are charged at the page size requested)
  ('search_rows_per_hour',  '1500'::jsonb),
  ('search_calls_per_hour', '150'::jsonb),
  ('search_max_offset',     '300'::jsonb),
  ('export_per_hour',       '5'::jsonb)
on conflict (key) do nothing;

-- ---- generic per-user usage log (search budget, export limit). Pruned by private.prune_expired(). -------------------
create table if not exists private.api_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null,
  units      int  not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists api_log_user_idx on private.api_log (user_id, kind, created_at desc);
alter table private.api_log enable row level security;           -- no policies => no API access
revoke all on private.api_log from public, anon, authenticated;

-- ---- Sa-02 ------------------------------------------------------------------------------------------------------------
-- New accounts are visible to their connections only. Existing rows keep the choice they have (no silent change of a user's setting).
alter table public.profile_private alter column visibility set default 'connections';

-- Same function as the performance migration plus: fail-closed default, and coarse position / last_seen for non-connections.
create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win,
           (private.cfg('map_coarse_decimals') #>> '{}')::int as dec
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
  ), vis as materialized (
    select pr.*, (pr.user_id = v.uid or exists (select 1 from conn where conn.other = pr.user_id)) as exact,
           (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null and pr.last_seen > now() - cfg.win) as pin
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
                and (coalesce(pp.visibility, 'connections') = 'everyone'
                     or exists (select 1 from conn where conn.other = pr.user_id))))
  )
  select vis.user_id,
         case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end,
         case when vis.exact or vis.lng is null then vis.lng else round(vis.lng::numeric, cfg.dec)::float8 end,
         case when vis.exact then vis.last_seen else date_trunc('minute', vis.last_seen) end,
         vis.changed_at, vis.pin
    from vis cross join cfg
$$;
revoke all on function private.map_rows(uuid, timestamptz) from public, anon, authenticated;


-- Direct reads of public.presence (and Realtime on it) used to hand out EXACT coordinates of every visible person, which would
-- bypass the coarse grid above. Other people's positions now come only from active_pins()/active_people().
drop policy if exists presence_select on public.presence;
create policy presence_select on public.presence for select to authenticated using (user_id = auth.uid());
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'presence') then
    alter publication supabase_realtime drop table public.presence;
  end if;
end $$;

-- ---- Sa-03: report categories, one open report per (reporter, reported), distinct reporters ---------------------------
alter table public.reports add column if not exists category text not null default 'other';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'reports_category_check') then
    alter table public.reports add constraint reports_category_check
      check (category in ('harassment', 'stalking', 'impersonation', 'inappropriate', 'spam', 'other'));
  end if;
end $$;

-- existing duplicate open reports: keep the oldest, close the rest as duplicates (nothing is deleted)
update public.reports r set status = 'dismissed', action = 'duplicate', admin_note = 'closed automatically: duplicate open report'
 where r.status = 'open'
   and exists (select 1 from public.reports o
                where o.reporter_id = r.reporter_id and o.reported_id = r.reported_id and o.status = 'open'
                  and (o.created_at, o.id) < (r.created_at, r.id));
create unique index if not exists reports_open_uidx on public.reports (reporter_id, reported_id) where status = 'open';

drop function if exists public.report_user(uuid, text);
create or replace function public.report_user(p_id uuid, p_reason text, p_category text default 'other')
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_limit int := (private.cfg('report_rate_limit_per_hour') #>> '{}')::int;
  v_cat text := lower(trim(coalesce(p_category, 'other')));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_id is null or p_id = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'unavailable'; end if;
  if v_cat not in ('harassment', 'stalking', 'impersonation', 'inappropriate', 'spam', 'other') then raise exception 'invalid_report'; end if;
  if (select count(*) from public.reports
       where reporter_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into public.reports (reporter_id, reported_id, reason, category) values (me, p_id, trim(p_reason), v_cat);
exception when unique_violation then
  raise exception 'already_reported';
end $$;

drop function if exists public.admin_reports(text, int);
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
   order by (r.category = 'stalking' and r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;

-- ---- P-03: directory search budget + offset cap -------------------------------------------------------------------------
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
) language plpgsql volatile security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  q      text := nullif(trim(coalesce(p_query, '')), '');
  v_hash text;
  v_like text;
  v_int  text[];
  v_lim  int  := least(greatest(coalesce(p_limit, 30), 1), 60);
  v_off  int  := greatest(coalesce(p_offset, 0), 0);
  v_calls bigint;
  v_rows  bigint;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if v_off > (private.cfg('search_max_offset') #>> '{}')::int then return; end if;   -- deep paging is how a directory gets copied

  select count(*), coalesce(sum(l.units), 0) into v_calls, v_rows
    from private.api_log l where l.user_id = me and l.kind = 'search' and l.created_at > now() - interval '1 hour';
  if v_calls >= (private.cfg('search_calls_per_hour') #>> '{}')::int
     or v_rows + v_lim > (private.cfg('search_rows_per_hour') #>> '{}')::int then
    raise exception 'rate_limited';
  end if;
  insert into private.api_log (user_id, kind, units) values (me, 'search', v_lim);

  if q is not null then
    v_like := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    if upper(q) ~ (private.cfg('usn_regex') #>> '{}') then v_hash := private.usn_hash(q); end if;
  end if;
  v_int := array(select lower(trim(x)) from unnest(coalesce(p_interests, '{}')) x where trim(x) <> '');

  return query
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at
    from public.profiles p
   where p.id <> me
     and not private.is_blocked_pair(me, p.id)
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
   limit v_lim
  offset v_off;
end $$;

-- ---- P-02: right of access --------------------------------------------------------------------------------------------
-- Everything held about the caller. Works for restricted (suspended / banned) accounts too.
-- Not included, on purpose: other people's reports about me and moderator notes (third-party data); internal hashes.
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
    'moderation', (select jsonb_build_object('status', s.status, 'until', s.until) from private.sanctions s where s.user_id = me),
    'not_included', jsonb_build_array('reports other people made about you and moderator notes (they contain other people''s data)',
                                      'internal fingerprints used for sign-up checks')
  ) into v_out;
  return v_out;
end $$;

-- ---- housekeeping -----------------------------------------------------------------------------------------------------
create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
  delete from private.api_log where created_at < now() - interval '2 days';
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

revoke all on function public.report_user(uuid, text, text), public.admin_reports(text, int),
  public.search_people(text, text, text, int, int, int, text[], text[], int, int), public.export_my_data() from public, anon;
grant execute on function public.report_user(uuid, text, text), public.admin_reports(text, int),
  public.search_people(text, text, text, int, int, int, text[], text[], int, int), public.export_my_data() to authenticated;
