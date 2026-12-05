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
    if not exists (select 1 from cron.job) then warns := array_append(warns, 'pg_cron is installed but has no jobs (RUNBOOK 3a)'); end if;
  else warns := array_append(warns, 'pg_cron is not installed: scheduled clean-up will not run');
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
