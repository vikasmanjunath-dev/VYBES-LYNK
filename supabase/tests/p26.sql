-- Error monitoring and insights (migration 20261209000000)
\set ON_ERROR_STOP 1
select test.mkuser(2601, 'k2601@college.edu', '1MS21CS261', 'Student S', 2);
select test.mkuser(2602, 'k2602@college.edu', '1MS21CS262', 'Moderator M', 3);
insert into private.admins (user_id) values (test.uid(2602));
delete from private.client_errors;

select test.eq('scrub removes emails, ids, USNs, coordinates',
  private.scrub('fail for a.b@college.edu 1MS21CS001 at 12.82512 id 123e4567-e89b-12d3-a456-426614174000'), 'fail for [email] [usn] at [num] id [id]');

select test.as_user(test.uid(2601));
select public.report_client_error('render', 'TypeError', 'Cannot read x of a.b@college.edu', '/boards/123e4567-e89b-12d3-a456-426614174000?q=secret', 'r1', array['BoardCard', 'BoardsPage']);
select public.report_client_error('render', 'TypeError', 'Cannot read x of a.b@college.edu', '/boards/123e4567-e89b-12d3-a456-426614174000?q=secret', 'r1', array['BoardCard']);
select public.report_client_error('error', 'RangeError', 'Invalid time value', '/feed', 'r1');
select test.expect_error($$ select public.report_client_error('bogus', 'X', 'y', '/', 'r1') $$, 'invalid_request');
select test.expect_error($$ select * from public.admin_client_errors() $$, 'forbidden');
select test.expect_error($$ select public.admin_insights() $$, 'forbidden');
select test.expect_error($$ select * from private.client_errors $$, 'permission denied');
reset role;
select test.eq('no user id is stored (table has no such column)', (select count(*) from information_schema.columns where table_schema = 'private' and table_name = 'client_errors' and column_name like '%user%'), 0::bigint);
select test.eq('same error is counted, not duplicated', (select total from private.client_errors where name = 'TypeError'), 2);
select test.eq('stored message is scrubbed', (select message from private.client_errors where name = 'TypeError'), 'Cannot read x of [email]');
select test.eq('query string and id removed from route', (select route from private.client_errors where name = 'TypeError'), '/boards/[id]');

select test.as_user(test.uid(2602));
select test.eq('moderator sees top error first', (select name from public.admin_client_errors(7) limit 1), 'TypeError');
select test.eq('two distinct errors', (select count(*) from public.admin_client_errors(7)), 2::bigint);
select test.eq('insights cover the requested days', (select jsonb_array_length(public.admin_insights(7) -> 'days')), 7);
select test.eq('errors counted in insights', ((public.admin_insights(7) -> 'totals' ->> 'errors_today'))::int, 3);
select test.eq('insights hold counts only', (public.admin_insights(7) -> 'days' -> 6) ?& array['day', 'signups', 'connections', 'messages', 'posts', 'reports', 'errors'], true);
reset role;

-- daily cap and throttle
select test.as_user(test.uid(2601));
select test.expect_error($$ select public.report_client_error('error', 'E' || g, 'm', '/', 'r1') from generate_series(1, 30) g $$, 'rate_limited');
reset role;
-- prune keeps 30 days
insert into private.client_errors (day, fingerprint, kind, name, message, route, release) values (current_date - 40, 'old', 'error', 'Old', 'm', '/', 'r0');
select private.prune_monitor();
select test.eq('old errors pruned', (select count(*) from private.client_errors where fingerprint = 'old'), 0::bigint);
\echo p26 OK
