-- Pilot KR queries (scripts/ops/kr-queries.sql) return the expected numbers for a known data set
\set ON_ERROR_STOP 1
reset role;
select test.mkuser(3401, 'k3401@college.edu', '1MS34KR001', 'Kay One', 2);
select test.mkuser(3402, 'k3402@college.edu', '1MS34KR002', 'Kay Two', 2);
select test.mkuser(3403, 'k3403@college.edu', '1MS34KR003', 'Kay Three', 2);
select test.mkuser(3404, 'k3404@college.edu', '1MS34KR004', 'Kay Unverified', 2);
set session_replication_role = replica;
update public.profiles set created_at = '2001-02-10', verification = 'email' where id in (test.uid(3401), test.uid(3402), test.uid(3403));
update public.profiles set created_at = '2001-02-10', verification = 'none' where id = test.uid(3404);
insert into public.connections (id, requester_id, receiver_id, status, created_at, updated_at)
  values ('34000000-0000-4000-8000-000000000001', test.uid(3401), test.uid(3402), 'accepted', '2001-02-11', '2001-02-12');
insert into public.messages (connection_id, sender_id, body, created_at)
  values ('34000000-0000-4000-8000-000000000001', test.uid(3401), 'hi', '2001-03-05');
insert into public.reports (reporter_id, reported_id, reason, created_at, status, resolved_at)
  values (test.uid(3403), test.uid(3401), 'test one', '2001-02-20 00:00', 'dismissed', '2001-02-20 10:00'),
         (test.uid(3403), test.uid(3402), 'test two', '2001-02-21 00:00', 'actioned', '2001-02-25 04:00');
set session_replication_role = origin;
set vl.kr_since = '2001-02-08';
set vl.kr_until = '2001-03-08';
\set krq `cat ../../scripts/ops/kr-queries.sql`
create temp view kr34 as :krq
select test.eq('verified cohort', (select value from kr34 where kr like 'KR2.1%'), 3::numeric);
select test.eq('activation', (select value from kr34 where kr like 'KR2.2%'), 66.7);
select test.eq('weekly connected', (select value from kr34 where kr like 'KR2.3%'), 33.3);
select test.eq('median connections', (select value from kr34 where kr like 'KR2.4%'), 1::numeric);
select test.eq('median response', (select value from kr34 where kr like 'KR3.1%'), 55.0);
select test.eq('within 72h', (select value from kr34 where kr like 'KR3.2%'), 50.0);
drop view kr34;
reset vl.kr_since;
reset vl.kr_until;
set session_replication_role = replica;
delete from public.reports where reporter_id = test.uid(3403);
set session_replication_role = origin;
\echo p34 OK
