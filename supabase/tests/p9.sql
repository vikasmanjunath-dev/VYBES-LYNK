-- =======================================================================
-- Google sign-in + onboarding + allowed_emails (migrations 20261121000000 / 20261122000000)
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- allowed_emails exception: a non-college address is refused, then accepted once listed
select test.expect_error($$ select test.mkuser(901, 'vip@gmail.com', '1MS21CS901', 'Vip Person') $$, 'email_domain_not_allowed');
update private.config set value = '["vip@gmail.com"]' where key = 'allowed_emails';
select test.mkuser(901, 'vip@gmail.com', '1MS21CS901', 'Vip Person');
select test.eq('listed address can sign up', (select count(*) from public.profiles where id = test.uid(901)), 1::bigint);
select test.expect_error($$ select test.mkuser(902, 'other@gmail.com', '1MS21CS902', 'Other Person') $$, 'email_domain_not_allowed');
update private.config set value = '[]' where key = 'allowed_emails';

-- Google account: placeholder profile, any domain
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values (test.uid(910), 'google.one@gmail.com', '{"provider":"google","providers":["google"]}', '{"full_name":"Google One"}'),
       (test.uid(911), 'google.two@gmail.com', '{"provider":"google","providers":["google"]}', '{"name":"G"}');
select test.eq('google signup creates a profile', (select count(*) from public.profiles where id in (test.uid(910), test.uid(911))), 2::bigint);
select test.eq('name from Google metadata', (select full_name from public.profiles where id = test.uid(910)), 'Google One');
select test.eq('too-short name gets a safe default', (select full_name from public.profiles where id = test.uid(911)), 'google.two');

select test.mkuser(903, 'observer903@college.edu', '1MS21CS903', 'Observer Person');

-- not onboarded: needs_onboarding is true, invisible to others, blocked from guarded RPCs
select test.as_user(test.uid(910));
select test.eq('needs onboarding', public.needs_onboarding(), true);
select test.expect_error($$ select * from public.search_people() $$, 'account_restricted');
reset role;
select test.as_user(test.uid(903));
select test.eq('others cannot see a not-onboarded profile', (select count(*) from public.profiles where id = test.uid(910)), 0::bigint);
select test.eq('search hides it', (select count(*) from public.search_people('Google')), 0::bigint);
reset role;

-- complete_profile validation
select test.as_user(test.uid(910));
select test.expect_error($$ select public.complete_profile('Google One', '1MS21CS910', 'CSE', 'B.E.', 2, 17, true) $$, 'invalid_age');
select test.expect_error($$ select public.complete_profile('Google One', '1MS21CS910', 'CSE', 'B.E.', 2, 20, false) $$, 'terms_required');
select test.expect_error($$ select public.complete_profile('Google One', 'BADUSN', 'CSE', 'B.E.', 2, 20, true) $$, 'invalid_usn');
select test.expect_error($$ select public.complete_profile('Google One', '1MS21CS901', 'CSE', 'B.E.', 2, 20, true) $$, 'usn_taken');
select public.complete_profile('Google One', '1MS21CS910', 'CSE', 'B.E.', 2, 20, true);
select test.eq('onboarded', public.needs_onboarding(), false);
select test.expect_error($$ select public.complete_profile('Google One', '1MS21CS910', 'CSE', 'B.E.', 2, 20, true) $$, 'already_onboarded');
reset role;
select test.as_user(test.uid(903));
select test.eq('visible after onboarding', (select count(*) from public.profiles where id = test.uid(910)), 1::bigint);
reset role;
select test.eq('placeholder USN replaced by a hash', (select count(*) from public.profiles where id = test.uid(910) and usn_hash like 'pending:%'), 0::bigint);

-- roster mode still binds Google accounts
update private.config set value = '"roster"' where key = 'usn_verification';
select test.as_user(test.uid(911));
select test.expect_error($$ select public.complete_profile('Google Two', '1MS21CS911', 'ECE', 'B.E.', 3, 21, true) $$, 'usn_not_verified');
reset role;
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- grants: anon cannot call
select test.eq('anon has no execute on complete_profile', has_function_privilege('anon', 'public.complete_profile(text,text,text,text,int,int,boolean,boolean)', 'execute'), false);
select test.eq('anon has no execute on needs_onboarding', has_function_privilege('anon', 'public.needs_onboarding()', 'execute'), false);
do $$ begin raise notice 'p9 OK'; end $$;
