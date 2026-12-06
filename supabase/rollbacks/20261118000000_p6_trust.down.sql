-- DOWN for 20261118000000_p6_trust.sql
drop function if exists public.mutual_connections(uuid), public.my_report_outcomes(int);
delete from private.api_log where kind = 'mutual';
