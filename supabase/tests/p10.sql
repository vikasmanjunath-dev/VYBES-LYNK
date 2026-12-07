-- =======================================================================
-- Verified-student status, no-USN path, moderator verification (migration 20261123000000)
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';
update private.config set value = '["college.edu"]' where key = 'allowed_email_domains';
update private.config set value = '["extra.person@gmail.com"]' where key = 'allowed_emails';

select test.mkuser(1001, 'v1001@college.edu', '1DT24CS101', 'Verified By Mail');
select test.mkuser(1002, 'v1002@college.edu', '1DT24CS102', 'Unconfirmed Mail');
select test.mkuser(1003, 'extra.person@gmail.com', '1DT24CS103', 'Gmail Person');
select test.mkuser(1004, 'observer1004@college.edu', '1DT24CS104', 'Observer');
select test.eq('new accounts start unverified', (select count(*) from public.profiles where id in (test.uid(1001), test.uid(1002), test.uid(1003)) and verification = 'none'), 3::bigint);

-- confirming a college e-mail verifies automatically; a gmail address does not
update auth.users set email_confirmed_at = now() where id = test.uid(1001);
update auth.users set email_confirmed_at = now() where id = test.uid(1003);
select test.eq('confirmed college e-mail => email', (select verification from public.profiles where id = test.uid(1001)), 'email');
select test.eq('unconfirmed college e-mail stays none', (select verification from public.profiles where id = test.uid(1002)), 'none');
select test.eq('confirmed gmail stays none', (select verification from public.profiles where id = test.uid(1003)), 'none');
-- adding a college e-mail later (e-mail change) verifies the gmail user
update auth.users set email = 'g1003@college.edu' where id = test.uid(1003);
select test.eq('switching to a confirmed college e-mail => email', (select verification from public.profiles where id = test.uid(1003)), 'email');

-- visibility of the status: others see it through the RPC, the column itself is not selectable
select test.as_user(test.uid(1004));
select test.eq('status readable via rpc', (select verification from public.verification_status(array[test.uid(1001)])), 'email');
select test.eq('unverified shows none', (select verification from public.verification_status(array[test.uid(1002)])), 'none');
select test.expect_error($$ select verification from public.profiles limit 1 $$, 'permission denied');
reset role;
select test.as_user(test.uid(1004)); select public.block_user(test.uid(1002)); reset role;
select test.as_user(test.uid(1004));
select test.eq('blocked pair is not revealed', (select count(*) from public.verification_status(array[test.uid(1002)])), 0::bigint);
reset role;
select test.eq('anon cannot call verification_status', has_function_privilege('anon', 'public.verification_status(uuid[])', 'execute'), false);

-- roster => listed (USN on the uploaded list), only when the e-mail binding allows
select private.import_usn_roster('[{"usn":"1DT24CS201"},{"usn":"1DT24CS202","email":"bound@x.edu"}]'::jsonb, 'p10');
select test.mkuser(1005, 'v1005@college.edu', '1DT24CS201', 'On The List');
select test.mkuser(1006, 'v1006@college.edu', '1DT24CS202', 'Bound Elsewhere');
select test.eq('USN on the list => listed', (select verification from public.profiles where id = test.uid(1005)), 'listed');
select test.eq('list row bound to another e-mail => none', (select verification from public.profiles where id = test.uid(1006)), 'none');

-- no-USN path (first semester)
insert into auth.users (id, email, raw_user_meta_data)
values (test.uid(1007), 'fresher@college.edu', '{"no_usn":"true","full_name":"Fresh Student","branch":"CSE","course":"B.E.","year":1,"age":18,"accepted_terms":true}');
select test.eq('year-1 student can join without a USN', (select count(*) from public.profiles where id = test.uid(1007)), 1::bigint);
select test.eq('placeholder hash used', (select count(*) from public.profiles where id = test.uid(1007) and usn_hash like 'nousn:%'), 1::bigint);
select test.expect_error($$ insert into auth.users (id, email, raw_user_meta_data) values (test.uid(1008), 'senior@college.edu',
  '{"no_usn":"true","full_name":"Senior Person","branch":"CSE","course":"B.E.","year":3,"age":21,"accepted_terms":true}') $$, 'invalid_usn');
update private.config set value = '"roster"' where key = 'usn_verification';
select test.expect_error($$ insert into auth.users (id, email, raw_user_meta_data) values (test.uid(1008), 'fresher2@college.edu',
  '{"no_usn":"true","full_name":"Fresh Two","branch":"CSE","course":"B.E.","year":1,"age":18,"accepted_terms":true}') $$, 'invalid_usn');
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- set_usn later
select test.as_user(test.uid(1007));
select test.expect_error($$ select public.set_usn('BAD') $$, 'invalid_usn');
select test.expect_error($$ select public.set_usn('1DT24CS101') $$, 'usn_taken');
select public.set_usn('1DT25CS301');
select test.expect_error($$ select public.set_usn('1DT25CS302') $$, 'already_has_usn');
reset role;
select test.eq('USN stored', (select usn from public.profile_private where user_id = test.uid(1007)), '1DT25CS301');

-- moderator verification
select test.as_user(test.uid(1006));
select public.request_verification('no_college_email', 'I lost access to my college mailbox');
select test.expect_error($$ select public.request_verification('other', 'again') $$, 'already_pending');
select test.expect_error($$ select public.request_verification('bogus', '') $$, 'invalid_request');
select test.eq('my_verification shows pending request', (select public.my_verification() -> 'request' ->> 'status'), 'pending');
select test.expect_error($$ select * from public.admin_verification_requests() $$, 'forbidden');
reset role;
insert into private.admins (user_id) values (test.uid(1004));
select test.as_user(test.uid(1004));
select test.eq('moderator sees the pending request', (select count(*) from public.admin_verification_requests('pending')), 1::bigint);
select public.admin_decide_verification((select id from public.admin_verification_requests('pending') limit 1), true, 'Confirmed with the college office');
select test.expect_error($$ select public.admin_decide_verification((select id from public.admin_verification_requests('approved') limit 1), true, null) $$, 'invalid_transition');
reset role;
select test.eq('approved => moderator level', (select verification from public.profiles where id = test.uid(1006)), 'moderator');
update auth.users set email_confirmed_at = null where id = test.uid(1006);
select test.eq('moderator level is sticky', (select verification from public.profiles where id = test.uid(1006)), 'moderator');
select test.as_user(test.uid(1002));
select public.request_verification('other', 'no mailbox access');
reset role;
select test.as_user(test.uid(1004));
select public.admin_decide_verification((select id from public.admin_verification_requests('pending') limit 1), false, 'Please contact the office');
reset role;
select test.eq('rejected stays none', (select verification from public.profiles where id = test.uid(1002)), 'none');
select test.as_user(test.uid(1002));
select test.eq('user sees the decision note', (select public.my_verification() -> 'request' ->> 'decision_note'), 'Please contact the office');
reset role;
select test.eq('verification_requests unreadable to users', has_table_privilege('authenticated', 'private.verification_requests', 'select'), false);

-- Google account + onboarding with no USN
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values (test.uid(1010), 'goo@gmail.com', now(), '{"provider":"google"}', '{"full_name":"Goo Fresher"}');
select test.as_user(test.uid(1010));
select test.expect_error($$ select public.complete_profile('Goo Fresher', '', 'CSE', 'B.E.', 2, 19, true, true) $$, 'invalid_usn');
select public.complete_profile('Goo Fresher', '', 'CSE', 'B.E.', 1, 19, true, true);
reset role;
select test.eq('google no-USN onboarding works and is unverified', (select verification from public.profiles where id = test.uid(1010)), 'none');
do $$ begin raise notice 'p10 OK'; end $$;
