-- Per-campus admin scope A+B (migrations 20261215000000, 20261216000000)
\set ON_ERROR_STOP 1
create temp table s31 (k text primary key, v uuid);
grant all on s31 to public;
insert into public.campuses (slug, name, email_domains) values ('gamma', 'Gamma College', array['gamma.edu']) on conflict (slug) do nothing;
update private.config set value = value || '"gamma.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'gamma.edu';
-- 3101 super, 3102 moderator of the default campus, 3103 moderator of gamma; 3104/3105 default students; 3106/3107 gamma students
select test.mkuser(3101, 'k3101@college.edu', '1MS31AD311', 'Super Mod', 3);
select test.mkuser(3102, 'k3102@college.edu', '1MS31AD312', 'Home Mod', 3);
select test.mkuser(3103, 'k3103@gamma.edu', '1MS31AD313', 'Gamma Mod', 3);
select test.mkuser(3104, 'k3104@college.edu', '1MS31AD314', 'Home One', 2);
select test.mkuser(3105, 'k3105@college.edu', '1MS31AD315', 'Home Two', 2);
select test.mkuser(3106, 'k3106@gamma.edu', '1MS31AD316', 'Gamma One', 2);
select test.mkuser(3107, 'k3107@gamma.edu', '1MS31AD317', 'Gamma Two', 2);
update public.profiles set created_at = now() - interval '3 days' where id in (select test.uid(n) from generate_series(3101, 3107) n);
insert into private.admins (user_id) values (test.uid(3101));
insert into private.admins (user_id, campus_id) values (test.uid(3102), private.default_campus());
insert into private.admins (user_id, campus_id) select test.uid(3103), id from public.campuses where slug = 'gamma';

select test.eq('super: null scope', private.is_super_admin(test.uid(3101)), true);
select test.eq('campus mod is not super', private.is_super_admin(test.uid(3102)), false);
select test.eq('home mod: own campus', private.admin_can_user(test.uid(3102), test.uid(3104)), true);
select test.eq('home mod: other campus', private.admin_can_user(test.uid(3102), test.uid(3106)), false);
select test.eq('super: any campus', private.admin_can_user(test.uid(3101), test.uid(3106)), true);
select test.eq('student: nothing', private.admin_can_user(test.uid(3104), test.uid(3105)), false);
select test.eq('admin_can by campus id', private.admin_can(test.uid(3103), private.default_campus()), false);

select test.as_user(test.uid(3104)); select public.report_user(test.uid(3105), 'home report'); reset role;
select test.as_user(test.uid(3106)); select public.report_user(test.uid(3107), 'gamma report'); reset role;
insert into private.appeals (user_id, message) values (test.uid(3105), 'please look at this again'), (test.uid(3107), 'please look at this again');
insert into private.verification_requests (user_id, method, id_photo_path) values
  (test.uid(3105), 'other', test.uid(3105)::text || '/id.jpg'), (test.uid(3107), 'other', test.uid(3107)::text || '/id.jpg');
insert into s31 select 'report', id from public.reports where reported_id = test.uid(3107);
insert into s31 select 'appeal', id from private.appeals where user_id = test.uid(3107);
insert into s31 select 'verify', id from private.verification_requests where user_id = test.uid(3107);

-- the home moderator sees only home items and cannot touch gamma ones
select test.as_user(test.uid(3102));
select test.eq('home: own report', (select count(*) from public.admin_reports('open', 200) where reported_id = test.uid(3105)), 1::bigint);
select test.eq('home: no gamma report', (select count(*) from public.admin_reports('all', 200) where reported_id = test.uid(3107)), 0::bigint);
select test.eq('home: no gamma appeal', (select count(*) from public.admin_appeals('all', 200) where user_id = test.uid(3107)), 0::bigint);
select test.eq('home: no gamma verification', (select count(*) from public.admin_verification_requests('all', 200) where user_id = test.uid(3107)), 0::bigint);
select test.eq('home: no gamma id photo', public.verify_media_read(test.uid(3107)::text || '/id.jpg'), false);
select test.eq('home: own id photo', public.verify_media_read(test.uid(3105)::text || '/id.jpg'), true);
select test.expect_error($$ select public.admin_act((select v from s31 where k = 'report'), 'ban') $$, 'not_found');
select test.expect_error($$ select public.admin_decide_appeal((select v from s31 where k = 'appeal'), 'upheld') $$, 'invalid_request');
select test.expect_error($$ select public.admin_decide_verification((select v from s31 where k = 'verify'), true) $$, 'not_found');
select test.expect_error($$ select public.admin_verification_photo((select v from s31 where k = 'verify')) $$, 'not_found');
reset role;

-- the gamma moderator handles them; stats count the own campus only
select test.as_user(test.uid(3103));
select test.eq('gamma: pending in stats', (public.admin_verification_stats() ->> 'pending')::int, 1);
select test.eq('gamma: report', (select count(*) from public.admin_reports('open', 200)), 1::bigint);
select public.admin_act((select v from s31 where k = 'report'), 'dismiss');
select public.admin_decide_appeal((select v from s31 where k = 'appeal'), 'upheld');
select public.admin_verification_photo((select v from s31 where k = 'verify'));
select public.admin_decide_verification((select v from s31 where k = 'verify'), true);
reset role;

select test.as_user(test.uid(3101));
select test.eq('super: sees both campuses', (select count(*) from public.admin_appeals('all', 200) where user_id in (test.uid(3105), test.uid(3107))), 2::bigint);
reset role;

-- leave the shared database as it was
delete from private.admins where user_id in (test.uid(3101), test.uid(3102), test.uid(3103));
delete from private.verification_requests where user_id in (test.uid(3105), test.uid(3107));
delete from private.appeals where user_id in (test.uid(3105), test.uid(3107));
delete from public.reports where reported_id in (test.uid(3105), test.uid(3107));
update private.config set value = value - 'gamma.edu' where key = 'allowed_email_domains';
\echo p31 OK
