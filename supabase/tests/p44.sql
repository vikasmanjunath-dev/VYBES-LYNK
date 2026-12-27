-- Moderator history order (20261229000000)
\set ON_ERROR_STOP 1
select test.mkuser(4401, 'k4401@college.edu', '1MS28CS911', 'Order Old', 3);
select test.mkuser(4402, 'k4402@college.edu', '1MS28CS912', 'Order New', 3);
select test.mkuser(4403, 'k4403@college.edu', '1MS28CS913', 'Order Moderator', 4);
insert into private.admins (user_id) values (test.uid(4403));
insert into private.appeals (user_id, message, status, created_at, decided_at) values
  (test.uid(4401), 'p44 decided long ago', 'upheld', now() - interval '20 days', now() - interval '19 days'),
  (test.uid(4402), 'p44 decided just now', 'upheld', now() - interval '10 days', now());
insert into private.verification_requests (user_id, method, note, status, created_at, decided_at) values
  (test.uid(4401), 'other', 'p44', 'rejected', now() - interval '20 days', now() - interval '19 days'),
  (test.uid(4402), 'other', 'p44', 'rejected', now() - interval '10 days', now());

select test.as_user(test.uid(4403));
select test.eq('newest appeal decision first', (select user_name from public.admin_appeals('upheld', 200) where message like 'p44%' limit 1), 'Order New'::text);
select test.eq('newest verification decision first', (select full_name from public.admin_verification_requests('rejected', 200) where note = 'p44' limit 1), 'Order New'::text);
reset role;
\echo p44 OK
