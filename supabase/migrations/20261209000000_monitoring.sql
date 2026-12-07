-- Error monitoring and an aggregate analytics dashboard for moderators. Idempotent.
-- Privacy: errors are stored scrubbed, with NO user id, no ids, no coordinates (the client scrubs, the server scrubs again) and deleted after 30 days.
-- Analytics are counts per day only (no per-person rows, nothing about who). Down: rollbacks/20261209000000_monitoring.down.sql
create table if not exists private.client_errors (
  day         date not null default current_date,
  fingerprint text not null,
  kind        text not null check (kind in ('render', 'error', 'unhandledrejection')),
  name        text not null,
  message     text not null,
  route       text not null,
  release     text not null,
  components  text[] not null default '{}',
  total       int not null default 1,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  primary key (day, fingerprint)
);
revoke all on private.client_errors from public, anon, authenticated;

create or replace function private.scrub(t text)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(coalesce(t, ''),
    '[[:alnum:]_.+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '[email]', 'g'),
    '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '[id]', 'g'),
    '\m[0-9][A-Za-z]{2}[0-9]{2}[A-Za-z]{2,3}[0-9]{3}\M', '[usn]', 'g'),
    '-?[0-9]{1,3}\.[0-9]{3,}', '[num]', 'g'),
    '\s+', ' ', 'g'))
$$;
revoke all on function private.scrub(text) from public, anon, authenticated;

create or replace function public.report_client_error(p_kind text, p_name text, p_message text, p_route text, p_release text default 'dev', p_components text[] default '{}')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_kind text := coalesce(p_kind, 'error');
  v_name text := left(private.scrub(p_name), 40);
  v_msg text := left(private.scrub(p_message), 160);
  v_route text := left(private.scrub(regexp_replace(coalesce(p_route, ''), '\?.*$', '')), 60);
  v_rel text := left(private.scrub(p_release), 30);
  v_comp text[] := coalesce((select array_agg(left(private.scrub(c), 40)) from (select c from unnest(coalesce(p_components, '{}')) c limit 8) x), '{}');
  v_fp text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if v_kind not in ('render', 'error', 'unhandledrejection') then raise exception 'invalid_request'; end if;
  perform private.circle_throttle('client_error', 20, interval '1 hour');
  v_fp := md5(v_kind || '|' || v_name || '|' || v_msg || '|' || v_route);
  -- a runaway release cannot fill the table: at most 300 distinct errors a day
  if not exists (select 1 from private.client_errors where day = current_date and fingerprint = v_fp)
     and (select count(*) from private.client_errors where day = current_date) >= 300 then return; end if;
  insert into private.client_errors (fingerprint, kind, name, message, route, release, components)
  values (v_fp, v_kind, v_name, v_msg, v_route, v_rel, v_comp)
  on conflict (day, fingerprint) do update set total = private.client_errors.total + 1, last_seen = now(), release = excluded.release;
end $$;

create or replace function public.admin_client_errors(p_days int default 7)
returns table (fingerprint text, kind text, name text, message text, route text, release text, components text[], total bigint, days_seen bigint, first_seen timestamptz, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_days int := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select e.fingerprint, (array_agg(e.kind))[1], (array_agg(e.name))[1], (array_agg(e.message))[1], (array_agg(e.route))[1],
         (array_agg(e.release order by e.last_seen desc))[1], (select x.components from private.client_errors x where x.fingerprint = e.fingerprint order by x.last_seen desc limit 1), sum(e.total)::bigint, count(*)::bigint, min(e.first_seen), max(e.last_seen)
    from private.client_errors e where e.day > current_date - v_days group by e.fingerprint order by sum(e.total) desc, max(e.last_seen) desc limit 50;
end $$;

-- counts per day, nothing else
create or replace function public.admin_insights(p_days int default 14)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_days int := least(greatest(coalesce(p_days, 14), 1), 60); r jsonb;
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  with d as (select (current_date - g)::date as day from generate_series(0, v_days - 1) g),
  s as (select d.day,
    (select count(*) from public.profiles p where p.created_at::date = d.day) as signups,
    (select count(*) from public.connections c where c.status = 'accepted' and c.updated_at::date = d.day) as connections,
    (select count(*) from public.messages m where m.created_at::date = d.day) + (select count(*) from public.group_messages g where g.created_at::date = d.day) as messages,
    (select count(*) from public.board_posts b where b.created_at::date = d.day) + (select count(*) from public.feed_posts f where f.created_at::date = d.day)
      + (select count(*) from public.teamups t where t.created_at::date = d.day) + (select count(*) from public.events e where e.created_at::date = d.day)
      + (select count(*) from public.circles c where c.created_at::date = d.day) as posts,
    (select count(*) from public.reports x where x.created_at::date = d.day) as reports,
    (select coalesce(sum(e.total), 0) from private.client_errors e where e.day = d.day) as errors
    from d)
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object('day', s.day, 'signups', s.signups, 'connections', s.connections, 'messages', s.messages, 'posts', s.posts, 'reports', s.reports, 'errors', s.errors) order by s.day) from s),
    'totals', jsonb_build_object(
      'students', (select count(*) from public.profiles),
      'verified', (select count(*) from public.profiles where verification <> 'none'),
      'connections', (select count(*) from public.connections where status = 'accepted'),
      'open_reports', (select count(*) from public.reports where status = 'open'),
      'errors_today', (select coalesce(sum(total), 0) from private.client_errors where day = current_date)))
  into r;
  return r;
end $$;

create or replace function private.prune_monitor()
returns void language plpgsql security definer set search_path = '' as $$
begin delete from private.client_errors where day < current_date - 30; end $$;
revoke all on function private.prune_monitor() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('vl-prune-monitor', '47 3 * * *', 'select private.prune_monitor()');
  else
    raise notice 'pg_cron is not installed: run select private.prune_monitor() daily by hand (or enable pg_cron and re-apply).';
  end if;
end $$;

revoke all on function public.report_client_error(text, text, text, text, text, text[]), public.admin_client_errors(int), public.admin_insights(int) from public, anon;
grant execute on function public.report_client_error(text, text, text, text, text, text[]), public.admin_client_errors(int), public.admin_insights(int) to authenticated;
