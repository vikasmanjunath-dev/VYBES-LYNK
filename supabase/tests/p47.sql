-- A decided report is not decided again (20261229000300)
\set ON_ERROR_STOP 1
select test.mkuser(4701, 'k4701@college.edu', '1MS28CS941', 'Race Reporter', 3);
select test.mkuser(4702, 'k4702@college.edu', '1MS28CS942', 'Race Reported', 3);
select test.mkuser(4703, 'k4703@college.edu', '1MS28CS943', 'Race Moderator', 4);
update public.profiles set created_at = now() - interval '3 days' where id between test.uid(4701) and test.uid(4703);
insert into private.admins (user_id) values (test.uid(4703));
create temp table f47 (v uuid);
grant all on f47 to public;
select test.as_user(test.uid(4701));
select public.report_user(test.uid(4702), 'keeps insulting people', 'other');
reset role;
insert into f47 select id from public.reports where reported_id = test.uid(4702);
select test.as_user(test.uid(4703));
select public.admin_act((select v from f47), 'ban', null, null);
select test.expect_error(format('select public.admin_act(%L, %L, null, null)', (select v from f47), 'dismiss'), 'invalid_transition');
reset role;
select test.eq('the decision stands', (select status from public.reports where id = (select v from f47)), 'actioned'::text);
select test.as_user(test.uid(4703));
select public.admin_act((select v from f47), 'restore', null, null);
reset role;
\echo p47 OK
