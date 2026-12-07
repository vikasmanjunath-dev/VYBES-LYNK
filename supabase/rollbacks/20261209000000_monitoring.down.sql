-- DOWN for 20261209000000_monitoring.sql
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('vl-prune-monitor'); end if; exception when others then null; end $$;
drop function if exists public.report_client_error(text, text, text, text, text, text[]), public.admin_client_errors(int), public.admin_insights(int);
drop function if exists private.prune_monitor(), private.scrub(text);
drop table if exists private.client_errors;
