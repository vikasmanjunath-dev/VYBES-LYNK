-- =======================================================================
-- P1 Interest circles (migration 20261114000000). Runs after g3.sql on the same database.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';
select test.mkuser(700, 'c700@college.edu', '1MS21CS700', 'Olive Owner');
select test.mkuser(701, 'c701@college.edu', '1MS21CS701', 'Mia Member');
select test.mkuser(702, 'c702@college.edu', '1MS21CS702', 'Nik Newbie');
select test.mkuser(703, 'c703@college.edu', '1MS21CS703', 'Bo Blocked');
select test.mkuser(704, 'c704@college.edu', '1MS21CS704', 'Adi Admin');
select test.mkuser(705, 'c705@college.edu', '1MS21CS705', 'Sam Suspended');
insert into private.admins (user_id) values (test.uid(704));

create temp table t (k text primary key, v uuid);
grant all on t to authenticated;

-- ---- closed by default ---------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(700));
select test.expect_error($$ select * from public.circles $$, 'permission denied');
select test.expect_error($$ insert into public.circle_members (circle_id, user_id) values (gen_random_uuid(), auth.uid()) $$, 'permission denied');
select test.expect_error($$ select private.circle_role(gen_random_uuid(), auth.uid()) $$, 'permission denied');
reset role;
select test.as_anon();
select test.expect_error($$ select * from public.circle_list() $$, 'permission denied');
select test.expect_error($$ select public.circle_create('Nope Circle') $$, 'permission denied');
reset role;

-- ---- create: validation, hygiene, uniqueness ------------------------------------------------------------------------------------
select test.as_user(test.uid(700));
select test.expect_error($$ select public.circle_create('x') $$, 'invalid_circle');
select test.expect_error($$ select public.circle_create(repeat('x', 41)) $$, 'invalid_circle');
select test.expect_error($$ select public.circle_create('Valid Name', '', 'not-a-topic') $$, 'invalid_circle');
select test.expect_error($$ select public.circle_create('Valid Name', repeat('d', 281)) $$, 'invalid_circle');
select test.expect_error($$ select public.circle_create(chr(8238) || chr(8203) || ' ') $$, 'invalid_circle');
insert into t select 'robotics', public.circle_create('  Robotics' || chr(8238) || chr(8203) || E'\t  Club ', E'We build robots.\n\nAll branches welcome.' || chr(7), 'tech');
select test.eq('name is cleaned (bidi/zero-width/control removed, whitespace collapsed)', (select name from public.circle_list(p_id => (select v from t where k = 'robotics'))), 'Robotics Club');
select test.eq('description keeps line breaks but not control characters', (select description from public.circle_list(p_id => (select v from t where k = 'robotics'))), E'We build robots.\n\nAll branches welcome.');
select test.eq('creator is the owner and the only member', (select my_role || ':' || member_count from public.circle_list(p_id => (select v from t where k = 'robotics'))), 'owner:1');
select test.expect_error($$ select public.circle_create('robotics club') $$, 'name_taken');
-- limits
reset role;
update private.config set value = '1'::jsonb where key = 'circle_create_per_day';
select test.as_user(test.uid(700));
select test.expect_error($$ select public.circle_create('Second Circle') $$, 'rate_limited');
reset role;
update private.config set value = '10'::jsonb where key = 'circle_create_per_day';
select test.as_user(test.uid(700));
select public.circle_create('Second Circle');
select public.circle_create('Third Circle');
select test.expect_error($$ select public.circle_create('Fourth Circle') $$, 'circle_limit');
reset role;
update private.config set value = '3'::jsonb where key = 'circle_create_per_day';
delete from private.api_log where kind = 'circle_create';

-- ---- browse / search --------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(702));
select test.eq('a stranger sees the circle with is_member = false', (select is_member from public.circle_list(p_id => (select v from t where k = 'robotics'))), false);
select test.eq('search by name', (select count(*) from public.circle_list(p_query => 'robot')), 1::bigint);
select test.eq('search treats % and _ literally', (select count(*) from public.circle_list(p_query => '%')), 0::bigint);
select test.eq('topic filter', (select count(*) from public.circle_list(p_topic => 'tech')), 1::bigint);
select test.eq('mine = only my circles (none yet)', (select count(*) from public.circle_list(p_mine => true)), 0::bigint);
select test.expect_error($$ select * from public.circle_members((select v from t where k = 'robotics')) $$, 'forbidden');   -- members only
reset role;

-- ---- join / leave -------------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(701));
select public.circle_join((select v from t where k = 'robotics'));
select public.circle_join((select v from t where k = 'robotics'));
select test.eq('join is idempotent and counted once', (select member_count from public.circle_list(p_id => (select v from t where k = 'robotics'))), 2);
select test.eq('member sees my_role = member', (select my_role from public.circle_list(p_id => (select v from t where k = 'robotics'))), 'member');
select test.eq('members list shows owner first', (select full_name from public.circle_members((select v from t where k = 'robotics')) limit 1), 'Olive Owner');
select test.expect_error($$ select public.circle_join(gen_random_uuid()) $$, 'unavailable');
reset role;

-- blocks: a person blocked by the owner cannot find or join; an existing member the owner blocked disappears from the owner's list
select test.as_user(test.uid(703));
select public.circle_join((select v from t where k = 'robotics'));
reset role;
select test.as_user(test.uid(700));
select test.eq('owner sees both members before blocking', (select count(*) from public.circle_members((select v from t where k = 'robotics'))), 3::bigint);
select public.block_user(test.uid(703));
select test.eq('after the owner blocks a member, the owner no longer sees them in the list', (select count(*) from public.circle_members((select v from t where k = 'robotics'))), 2::bigint);
reset role;
select test.as_user(test.uid(703));
select test.eq('the blocked person no longer sees circles the blocker owns (as a non-member they would not)',
  (select count(*) from public.circle_list(p_query => 'Second')), 0::bigint);
select test.expect_error($$ select public.circle_join((select id from public.circle_list(p_query => 'Second') limit 1)) $$, 'unavailable');
reset role;
select test.as_user(test.uid(701));
select test.eq('another member does not see the blocked person hidden for them (no block with them)', (select count(*) from public.circle_members((select v from t where k = 'robotics'))), 3::bigint);
select public.circle_leave((select v from t where k = 'robotics'));
reset role;
select test.eq('leaving lowers the count', (select member_count from public.circles where id = (select v from t where k = 'robotics')), 2);

-- capacity and per-user caps
update private.config set value = '2'::jsonb where key = 'circle_max_members';
select test.as_user(test.uid(702));
select test.expect_error($$ select public.circle_join((select v from t where k = 'robotics')) $$, 'circle_full');
reset role;
update private.config set value = '300'::jsonb where key = 'circle_max_members';
update private.config set value = '1'::jsonb where key = 'circle_max_joined';
select test.as_user(test.uid(701));
select public.circle_join((select v from t where k = 'robotics'));
select test.expect_error($$ select public.circle_join((select id from public.circle_list(p_query => 'Third') limit 1)) $$, 'circle_limit');
reset role;
update private.config set value = '20'::jsonb where key = 'circle_max_joined';

-- ---- roles: update, promote, remove, ban --------------------------------------------------------------------------------------------
select test.as_user(test.uid(701));
select test.expect_error($$ select public.circle_update((select v from t where k = 'robotics'), 'hack', 'tech', null, null) $$, 'forbidden');
select test.expect_error($$ select public.circle_set_role((select v from t where k = 'robotics'), auth.uid(), 'mod') $$, 'forbidden');
reset role;
select test.as_user(test.uid(700));
select test.expect_error($$ select public.circle_update((select v from t where k = 'robotics'), 'ok', 'tech', now() + interval '91 days', null) $$, 'invalid_circle');
select test.expect_error($$ select public.circle_update((select v from t where k = 'robotics'), 'ok', 'tech', now() - interval '2 hours', null) $$, 'invalid_circle');
select public.circle_update((select v from t where k = 'robotics'), 'Weekly build night', 'sports', now() + interval '2 days', 'Lab 3, bring a laptop');
select test.eq('owner can change description, topic and meetup', (select topic || ':' || meet_note from public.circle_list(p_id => (select v from t where k = 'robotics'))), 'sports:Lab 3, bring a laptop');
select test.expect_error($$ select public.circle_set_role((select v from t where k = 'robotics'), auth.uid(), 'mod') $$, 'not_found');
select public.circle_set_role((select v from t where k = 'robotics'), test.uid(701), 'mod');
reset role;
select test.as_user(test.uid(701));
select public.circle_update((select v from t where k = 'robotics'), 'Mod edit', 'tech', null, null);
select test.eq('a moderator can edit text but not the topic', (select topic || ':' || description from public.circle_list(p_id => (select v from t where k = 'robotics'))), 'sports:Mod edit');
select test.expect_error($$ select public.circle_remove_member((select v from t where k = 'robotics'), test.uid(700)) $$, 'forbidden');   -- cannot remove the owner
select test.expect_error($$ select public.circle_remove_member((select v from t where k = 'robotics'), auth.uid()) $$, 'self_request');
reset role;
select test.as_user(test.uid(702));
select test.expect_error($$ update public.circles set name = 'Pwned' $$, 'permission denied');
reset role;
-- 702 joins, then the moderator removes and bans them
select test.as_user(test.uid(702));
select public.circle_join((select v from t where k = 'robotics'));
reset role;
select test.as_user(test.uid(701));
select public.circle_remove_member((select v from t where k = 'robotics'), test.uid(702));
reset role;
select test.as_user(test.uid(702));
select test.expect_error($$ select public.circle_join((select v from t where k = 'robotics')) $$, 'circle_banned');
reset role;

-- ---- succession: owner leaves -> moderator becomes owner; last member leaving deletes the circle -------------------------------------
select test.as_user(test.uid(700));
select public.circle_leave((select v from t where k = 'robotics'));
reset role;
select test.eq('when the owner leaves the moderator becomes owner', (select role from public.circle_members where circle_id = (select v from t where k = 'robotics') and user_id = test.uid(701)), 'owner');
select test.eq('exactly one owner remains', (select count(*) from public.circle_members where circle_id = (select v from t where k = 'robotics') and role = 'owner'), 1::bigint);
select test.as_user(test.uid(701));
select public.circle_leave((select v from t where k = 'robotics'));
reset role;
select test.eq('with a plain member left, that member inherits ownership', (select user_id from public.circle_members where circle_id = (select v from t where k = 'robotics') and role = 'owner'), test.uid(703));
select test.as_user(test.uid(703));
select public.circle_leave((select v from t where k = 'robotics'));
reset role;
select test.eq('an empty circle is removed', (select count(*) from public.circles where id = (select v from t where k = 'robotics')), 0::bigint);
-- deleting an account hands the circle over (cascade path)
select test.as_user(test.uid(700));
insert into t select 'chess', public.circle_create('Chess Club', '', 'social');
reset role;
select test.as_user(test.uid(701));
select public.circle_join((select v from t where k = 'chess'));
reset role;
delete from auth.users where id = test.uid(700);
select test.eq('deleting the owner account promotes the member', (select role from public.circle_members where circle_id = (select v from t where k = 'chess') and user_id = test.uid(701)), 'owner');
select test.eq('and the count is right', (select member_count from public.circles where id = (select v from t where k = 'chess')), 1);
select test.eq('circles of the deleted owner with no other members are gone', (select count(*) from public.circles where name in ('Second Circle', 'Third Circle')), 0::bigint);

-- ---- reports and moderation ------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(702));
select test.expect_error($$ select public.circle_report((select v from t where k = 'chess'), 'x') $$, 'invalid_report');
select public.circle_report((select v from t where k = 'chess'), 'Spam links in the description');
select test.expect_error($$ select public.circle_report((select v from t where k = 'chess'), 'Again please') $$, 'already_reported');
select test.expect_error($$ select * from public.admin_circle_reports() $$, 'forbidden');
reset role;
select test.as_user(test.uid(704));
select test.eq('admin sees the open report', (select count(*) from public.admin_circle_reports('open')), 1::bigint);
select public.admin_circle_act((select id from public.admin_circle_reports('open') limit 1), 'hide', 'Confirmed spam');
reset role;
select test.eq('hide closes the report as actioned', (select status || ':' || action from public.circle_reports limit 1), 'actioned:hide');
select test.as_user(test.uid(702));
select test.eq('a hidden circle disappears for everyone', (select count(*) from public.circle_list(p_query => 'Chess')), 0::bigint);
select test.expect_error($$ select public.circle_join((select v from t where k = 'chess')) $$, 'unavailable');
reset role;
select test.as_user(test.uid(701));
select test.eq('even for its own member', (select count(*) from public.circle_list(p_mine => true)), 0::bigint);
reset role;
select test.as_user(test.uid(704));
select public.admin_circle_act((select id from public.admin_circle_reports('all') limit 1), 'restore', 'Reviewed again');
select test.expect_error($$ select public.admin_circle_act(gen_random_uuid(), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_circle_act((select id from public.admin_circle_reports('all') limit 1), 'nuke') $$, 'invalid_action');
reset role;
select test.as_user(test.uid(702));
select test.eq('restore brings it back', (select count(*) from public.circle_list(p_query => 'Chess')), 1::bigint);
select public.circle_report((select v from t where k = 'chess'), 'Second report after restore');
reset role;
select test.as_user(test.uid(704));
select public.admin_circle_act((select id from public.admin_circle_reports('open') limit 1), 'dismiss', 'Looks fine');
reset role;
select test.eq('dismiss closes only that report', (select count(*) from public.circle_reports where status = 'dismissed'), 1::bigint);

-- ---- sanctioned users: cannot use circles, can always leave --------------------------------------------------------------------------------
insert into private.sanctions (user_id, status) values (test.uid(701), 'suspended');
select test.as_user(test.uid(701));
select test.expect_error($$ select * from public.circle_list() $$, 'account_restricted');
select test.expect_error($$ select public.circle_create('Restricted Club') $$, 'account_restricted');
select public.circle_leave((select v from t where k = 'chess'));
reset role;
select test.eq('a suspended user could still leave (and the sole member leaving removed the circle)', (select count(*) from public.circles where id = (select v from t where k = 'chess')), 0::bigint);
delete from private.sanctions where user_id = test.uid(701);

-- ---- export + pruning ------------------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(702));
insert into t select 'book', public.circle_create('Book Club', 'Novels', 'arts');
select test.eq('export_my_data lists my circles', jsonb_array_length(public.export_my_data() -> 'circles'), 1);
select public.circle_report((select v from t where k = 'book'), 'Testing the export');
reset role;
-- 702 reported its own circle only to have an old resolved report to prune
update public.circle_reports set status = 'dismissed', resolved_at = now() - interval '400 days' where circle_id = (select v from t where k = 'book');
insert into public.circle_reports (circle_id, reporter_id, reason, status, resolved_at)
  values ((select v from t where k = 'book'), test.uid(704), 'recent resolved', 'dismissed', now() - interval '10 days');
select private.prune_expired();
select test.eq('old resolved circle reports are pruned, recent ones kept', (select count(*) from public.circle_reports where circle_id = (select v from t where k = 'book')), 1::bigint);
do $$ begin raise notice 'ok - P1 circles tests complete'; end $$;
