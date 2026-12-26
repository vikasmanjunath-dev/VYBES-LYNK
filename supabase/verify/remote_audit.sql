-- Read-only structural audit of a deployed database. Run after the migrations (scripts/ops/connect.sh does this).
-- FAIL lines stop the run (exit code 3); WARN lines are things only the owner can finish (config, cron, vault).
\set ON_ERROR_STOP 1
do $$
declare
  r record; m text; n int; fails text[] := '{}'; warns text[] := '{}';
  v_tables int; v_funcs int;
begin
  -- 1. every table in public has row level security on
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
            where s.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity loop
    fails := fails || format('table public.%s has RLS off', r.relname);
  end loop;
  select count(*) into v_tables from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r';

  -- 2. anon has no table privileges and no execute on public functions; nothing is open to PUBLIC
  for r in select table_name, privilege_type from information_schema.role_table_grants
            where table_schema in ('public', 'private') and grantee = 'anon' loop
    fails := fails || format('anon has %s on %s', r.privilege_type, r.table_name);
  end loop;
  for r in select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')
              and p.prorettype <> 'trigger'::regtype            -- trigger functions cannot be called directly
              and not (s.nspname = 'public' and p.proname = 'health') loop   -- health() is the uptime probe: it returns ok and the time only
    fails := fails || format('anon can execute %s', r.sig);
  end loop;

  -- 3. signed-in users: tables are read through a short allow-list only, never written directly
  for r in select table_name, privilege_type from information_schema.role_table_grants
            where table_schema = 'public' and grantee = 'authenticated'
              and (privilege_type <> 'SELECT' or table_name not in ('profiles', 'connections', 'blocks', 'messages', 'reports', 'presence', 'group_signals')) loop
    fails := fails || format('authenticated has %s on public.%s', r.privilege_type, r.table_name);
  end loop;
  for r in select table_name from information_schema.role_table_grants where table_schema = 'private' and grantee = 'authenticated' loop
    fails := fails || format('authenticated has access to private.%s', r.table_name);
  end loop;

  -- 4. every SECURITY DEFINER function pins search_path
  select count(*) into v_funcs from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'private') and p.prosecdef;
  for r in select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname in ('public', 'private') and p.prosecdef
              and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') loop
    fails := fails || format('SECURITY DEFINER without search_path: %s', r.sig);
  end loop;

  -- 5. the feature tables exist (a missed migration shows up here)
  for r in select t from unnest(array['circles','teamups','events','board_posts','message_reactions']) t
            where to_regclass('public.' || t) is null loop
    fails := fails || format('missing table public.%s: a migration was not applied', r.t);
  end loop;

  -- 6. things only the owner can finish
  select count(*) into n from private.config where key = 'allowed_email_domains' and value::text not in ('[]', 'null');
  if n = 0 then warns := array_append(warns, 'allowed_email_domains is not set (run npm run config:sql)'); end if;
  if not exists (select 1 from private.config where key = 'campus_bounds') then warns := array_append(warns, 'campus_bounds is not set'); end if;
  if exists (select 1 from private.config where key = 'usn_verification' and value #>> '{}' <> 'roster') then
    warns := array_append(warns, 'usn_verification is not "roster": anyone with a college email can join (set it once the roster is imported)');
  end if;
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    execute $q$ select string_agg(j, ', ' order by j) from unnest(array['vl-stale-presence', 'vl-prune-expired', 'vl-prune-extra', 'vl-prune-feed',
      'vl-prune-study', 'vl-prune-media', 'vl-prune-announce', 'vl-prune-monitor', 'vl-prune-feedback']) j
      where not exists (select 1 from cron.job c where c.jobname = j) $q$ into m;
    if m is not null then fails := array_append(fails, 'clean-up jobs not scheduled, so data outlives the privacy policy: ' || m || ' (run supabase/verify/schedule_jobs.sql)'); end if;
    execute $q$ select case when count(*) = 0 then 'x' end from cron.job where jobname = 'vl-purge-storage' $q$ into m;
    if m is not null then warns := array_append(warns, 'deleted photos stay in storage: the vl-purge-storage job is not scheduled (RUNBOOK 3a)'); end if;
  else warns := array_append(warns, 'pg_cron is not installed: scheduled clean-up will not run');
  end if;
  if (select count(*) from pg_policies where schemaname = 'public' and policyname in ('messages_select', 'profiles_select') and qual like '%is_restricted(auth.uid())%') <> 2 then
    fails := array_append(fails, 'suspended accounts can still read messages or profiles (apply 20261219)');
  end if;
  if (select count(*) from pg_trigger where tgname = 'feed_gate' and not tgisinternal and tgenabled <> 'D') <> 3 then
    fails := array_append(fails, 'the anonymous feed switch is missing or disabled (apply 20261220)');
  end if;
  if exists (select 1 from private.config where key = 'feed_enabled' and value = 'true'::jsonb) then
    warns := array_append(warns, 'the anonymous feed is ON (off is the pilot default, D-108)');
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'push_on_report' and not tgisinternal) then
    fails := array_append(fails, 'moderators are not alerted to new reports (apply 20261221)');
  end if;
  if pg_get_functiondef('public.media_read(text)'::regprocedure) not like '%public.reports%' then
    fails := array_append(fails, 'moderators can open chat photos without a report (apply 20261223)');
  end if;
  if pg_get_functiondef('private.export_extras(uuid)'::regprocedure) not like '%study_rooms%' then
    fails := array_append(fails, 'the data download leaves out some personal data (apply 20261224)');
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'year_limit' and not tgisinternal and tgenabled <> 'D') then
    fails := array_append(fails, 'study year above 5 is accepted (apply 20261222)');
  end if;
  if to_regclass('private.report_photos') is null or to_regprocedure('public.admin_report_photos(uuid[])') is null
     or not exists (select 1 from pg_policies where policyname = 'connections_select' and qual like '%is_restricted(auth.uid())%') then
    fails := array_append(fails, 'review fixes are missing: reported photos and suspended reads (apply 20261225)');
  end if;
  if (select count(*) from pg_proc where pronamespace = 'private'::regnamespace and proname in ('map_rows', 'feed_view')
        and (prosrc ~ 'who\.campus_id' or prosrc ~ 'same_campus')) < 2 then
    fails := array_append(fails, 'the map or confessions cross campuses (apply 20261226)');
  end if;
  if exists (select 1 from public.profiles where is_demo) then fails := array_append(fails, 'demo profiles exist: never seed a launch database'); end if;

  raise notice 'audited % tables and % SECURITY DEFINER functions', v_tables, v_funcs;
  foreach m in array warns loop raise notice 'WARN  %', m; end loop;
  if cardinality(fails) > 0 then
    foreach m in array fails loop raise warning 'FAIL  %', m; end loop;
    raise exception 'remote audit failed: % problem(s)', cardinality(fails) using errcode = 'P0003';
  end if;
  raise notice 'remote audit passed';
end $$;
