-- DOWN for 20261115000000_p2_vibe_match.sql
drop function if exists public.suggested_people(int, int);
delete from private.api_log where kind = 'suggest';
