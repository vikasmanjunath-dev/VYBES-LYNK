-- Moderator day figures follow the campus clock (20261227000000)
\set ON_ERROR_STOP 1
set timezone = 'UTC';
select test.mkuser(4201, 'k4201@college.edu', '1MS27CS901', 'Early Bird', 2);
select test.mkuser(4202, 'k4202@college.edu', '1MS27CS902', 'Moderator N', 3);
insert into private.admins (user_id) values (test.uid(4202));
delete from private.client_errors;

select test.as_user(test.uid(4202));
create temp table before_move as select public.admin_insights(3) as j;
reset role;
-- 00:30 campus time today is still yesterday in UTC
update public.profiles set created_at = ((now() at time zone 'Asia/Kolkata')::date + time '00:30') at time zone 'Asia/Kolkata' where id = test.uid(4201);

select test.as_user(test.uid(4202));
select test.eq('the last day is the campus day', public.admin_insights(3) -> 'days' -> 2 ->> 'day', (now() at time zone 'Asia/Kolkata')::date::text);
select test.eq('a 00:30 sign-up counts today', (public.admin_insights(3) -> 'days' -> 2 ->> 'signups')::int >= 1, true);
select public.report_client_error('error', 'RangeError', 'bad day', '/feed', 'r1');
reset role;
select test.eq('errors are filed under the campus day', (select day from private.client_errors where name = 'RangeError'), (now() at time zone 'Asia/Kolkata')::date);
reset timezone;
\echo p42 OK
