-- =======================================================================
-- P3 Team-ups (migration 20261116000000). Runs after p2.sql on the same database.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(720, 't720@college.edu', '1MS21CS720', 'Tia Author');
select test.mkuser(721, 't721@college.edu', '1MS21CS721', 'Rhea Responder');
select test.mkuser(722, 't722@college.edu', '1MS21CS722', 'Raj Responder');
select test.mkuser(723, 't723@college.edu', '1MS21CS723', 'Ravi Responder');
select test.mkuser(724, 't724@college.edu', '1MS21CS724', 'Bina Blocked');
select test.mkuser(725, 't725@college.edu', '1MS21CS725', 'Sid Suspended');
select test.mkuser(726, 't726@college.edu', '1MS21CS726', 'Out Sider');
-- 704 is the admin created in p1.sql

create temp table tt (k text primary key, v uuid);
grant all on tt to authenticated;

-- ---- closed by default ---------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(720));
select test.expect_error($$ select * from public.teamups $$, 'permission denied');
select test.expect_error($$ select * from public.teamup_responses $$, 'permission denied');
select test.expect_error($$ select private.teamup_view(auth.uid()) $$, 'permission denied');
reset role;
select test.as_anon();
select test.expect_error($$ select * from public.teamup_list() $$, 'permission denied');
select test.expect_error($$ select public.teamup_create('study', 'Study DSA together') $$, 'permission denied');
reset role;

-- ---- create: validation, hygiene, limits ---------------------------------------------------------------------------------------
select test.as_user(test.uid(720));
select test.expect_error($$ select public.teamup_create('party', 'Valid title here') $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', 'abc') $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', repeat('x', 81)) $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', 'Valid title here', repeat('d', 401)) $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', 'Valid title here', '', repeat('s', 31)) $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', 'Valid title here', '', '', 0) $$, 'invalid_teamup');
select test.expect_error($$ select public.teamup_create('study', 'Valid title here', '', '', 10) $$, 'invalid_teamup');
insert into tt select 'a', public.teamup_create('study', E'  DSA\u200b   revision  ', E'Line one\n\nLine two\u0007', ' Graphs ', 2, 3);
select test.eq('title and details are cleaned', (select title || '|' || details || '|' || subject from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'DSA revision|Line one

Line two|Graphs');
select test.eq('expiry is clamped to 30 days', (select (expires_at < now() + interval '30 days 1 minute') from public.teamup_list(p_id => (select v from tt where k = 'a'))), true);
insert into tt select 'b', public.teamup_create('project', 'Hackathon team: IoT', 'Need a front-end person', 'IoT', 3, 999);
select test.eq('days above 30 are clamped, not refused', (select (expires_at between now() + interval '29 days' and now() + interval '30 days 1 minute') from public.teamup_list(p_id => (select v from tt where k = 'b'))), true);
insert into tt select 'c', public.teamup_create('study', 'Calculus doubts group');
select test.expect_error($$ select public.teamup_create('study', 'A fourth open post') $$, 'teamup_limit');
reset role;
-- the day cap (5): a throwaway user hits it
select test.as_user(test.uid(726));
select public.teamup_create('study', 'Throwaway one'); select public.teamup_close((select id from public.teamup_list(p_mine => true) limit 1));
select public.teamup_create('study', 'Throwaway two'); select public.teamup_close((select id from public.teamup_list(p_mine => true) where title = 'Throwaway two'));
select public.teamup_create('study', 'Throwaway three'); select public.teamup_close((select id from public.teamup_list(p_mine => true) where title = 'Throwaway three'));
select public.teamup_create('study', 'Throwaway four'); select public.teamup_close((select id from public.teamup_list(p_mine => true) where title = 'Throwaway four'));
select public.teamup_create('study', 'Throwaway five'); select public.teamup_close((select id from public.teamup_list(p_mine => true) where title = 'Throwaway five'));
select test.expect_error($$ select public.teamup_create('study', 'Throwaway six') $$, 'rate_limited');
reset role;

-- ---- visibility ----------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(724)); select public.block_user(test.uid(720)); reset role;
insert into private.sanctions (user_id, status) values (test.uid(725), 'suspended');
select test.as_user(test.uid(721));
select test.eq('a normal student sees the three open posts', (select count(*) from public.teamup_list() where author_id = test.uid(720)), 3::bigint);
select test.eq('author details come with the post', (select author_name from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'Tia Author');
select test.eq('pending count is hidden from non-authors', (select pending_count from public.teamup_list(p_id => (select v from tt where k = 'a'))), null::int);
select test.eq('filter by kind', (select count(*) from public.teamup_list(p_kind => 'project') where author_id = test.uid(720)), 1::bigint);
select test.eq('search by title or subject', (select count(*) from public.teamup_list(p_query => 'graphs')), 1::bigint);
reset role;
select test.as_user(test.uid(724));
select test.eq('a person the author blocked sees nothing of theirs (blocked pair)', (select count(*) from public.teamup_list() where author_id = test.uid(720)), 0::bigint);
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'a')), 'unavailable');
reset role;

-- ---- respond / withdraw / decide -----------------------------------------------------------------------------------------------
select test.as_user(test.uid(720));
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'a')), 'unavailable');   -- own post
reset role;
select test.as_user(test.uid(721));
select public.teamup_respond((select v from tt where k = 'a'), E'  I know\u200b graphs  ');
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'a')), 'already_applied');
select test.expect_error(format($$ select public.teamup_respond(%L, repeat('n', 401)) $$, (select v from tt where k = 'b')), 'invalid_teamup');
select test.eq('my response is shown to me', (select my_response from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'pending');
select test.eq('and it counts as "mine"', (select count(*) from public.teamup_list(p_mine => true)), 1::bigint);
select test.expect_error(format($$ select * from public.teamup_responses(%L) $$, (select v from tt where k = 'a')), 'not_found');   -- not the author
select test.expect_error(format($$ select * from public.teamup_team(%L) $$, (select v from tt where k = 'a')), 'not_found');   -- not accepted yet
reset role;
select test.as_user(test.uid(722)); select public.teamup_respond((select v from tt where k = 'a'), 'me too'); reset role;
select test.as_user(test.uid(723)); select public.teamup_respond((select v from tt where k = 'a'), 'and me'); reset role;
select test.as_user(test.uid(724)); reset role;
select test.as_user(test.uid(725));
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'a')), 'account_restricted');
reset role;

select test.as_user(test.uid(720));
select test.eq('author sees the pending count', (select pending_count from public.teamup_list(p_id => (select v from tt where k = 'a'))), 3);
select test.eq('author sees the cleaned note', (select note from public.teamup_responses((select v from tt where k = 'a')) where user_id = test.uid(721)), 'I know graphs');
select test.eq('author sees three responders', (select count(*) from public.teamup_responses((select v from tt where k = 'a'))), 3::bigint);
select test.expect_error(format($$ select public.teamup_decide(%L, %L, true) $$, (select v from tt where k = 'a'), test.uid(726)), 'not_found');   -- no such response
select public.teamup_decide((select v from tt where k = 'a'), test.uid(721), true);
select test.eq('accepted count follows', (select accepted_count from public.teamup_list(p_id => (select v from tt where k = 'a'))), 1);
select test.eq('still open with 1 of 2', (select status from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'open');
select public.teamup_decide((select v from tt where k = 'a'), test.uid(722), true);
select test.eq('post is filled once slots are taken', (select status from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'filled');
select test.expect_error(format($$ select public.teamup_decide(%L, %L, true) $$, (select v from tt where k = 'a'), test.uid(723)), 'team_full');
select test.expect_error(format($$ select public.teamup_update(%L, 'x', 1) $$, (select v from tt where k = 'a')), 'invalid_teamup');   -- below accepted people
select public.teamup_update((select v from tt where k = 'a'), 'Updated details', 3);
select test.eq('raising the slots reopens it', (select status from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'open');
select public.teamup_decide((select v from tt where k = 'a'), test.uid(723), false);
select test.eq('declined people are listed as declined', (select status from public.teamup_responses((select v from tt where k = 'a')) where user_id = test.uid(723)), 'declined');
select test.eq('the team: author first, then accepted', (select array_agg(full_name order by is_author desc, full_name) from public.teamup_team((select v from tt where k = 'a'))), array['Tia Author', 'Raj Responder', 'Rhea Responder']);
reset role;
select test.as_user(test.uid(723));
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'a')), 'already_applied');   -- declined stays declined
reset role;
select test.as_user(test.uid(721));
select test.eq('an accepted member sees the team', (select count(*) from public.teamup_team((select v from tt where k = 'a'))), 3::bigint);
select public.teamup_withdraw((select v from tt where k = 'a'));
select test.eq('withdrawing frees the place', (select accepted_count from public.teamup_list(p_id => (select v from tt where k = 'a'))), 1);
select test.expect_error(format($$ select * from public.teamup_team(%L) $$, (select v from tt where k = 'a')), 'not_found');
select test.expect_error(format($$ select public.teamup_withdraw(%L) $$, (select v from tt where k = 'a')), 'not_found');
select public.teamup_respond((select v from tt where k = 'a'), 'back again');   -- a withdrawn response can be reopened
select test.eq('re-applied as pending', (select my_response from public.teamup_list(p_id => (select v from tt where k = 'a'))), 'pending');
reset role;

-- ---- block pairs and sanctions after the fact -----------------------------------------------------------------------------------
select test.as_user(test.uid(720)); select public.block_user(test.uid(722)); 
select test.eq('a responder the author blocked disappears from the list and the team', (select count(*) from public.teamup_responses((select v from tt where k = 'a')) where user_id = test.uid(722)), 0::bigint);
select test.eq('...and the team list', (select count(*) from public.teamup_team((select v from tt where k = 'a')) where user_id = test.uid(722)), 0::bigint);
reset role;
insert into private.sanctions (user_id, status) values (test.uid(721), 'suspended');
select test.as_user(test.uid(720));
select test.eq('a suspended responder is left out', (select count(*) from public.teamup_responses((select v from tt where k = 'a')) where user_id = test.uid(721)), 0::bigint);
reset role;
delete from private.sanctions where user_id = test.uid(721);

-- ---- close / reopen / expiry ---------------------------------------------------------------------------------------------------
select test.as_user(test.uid(720));
select public.teamup_close((select v from tt where k = 'c'));
reset role;
select test.as_user(test.uid(721));
select test.eq('closed post invisible to others', (select count(*) from public.teamup_list(p_id => (select v from tt where k = 'c'))), 0::bigint);
reset role;
select test.as_user(test.uid(720));
select test.eq('author still sees it as closed', (select status from public.teamup_list(p_id => (select v from tt where k = 'c'))), 'closed');
select public.teamup_close((select v from tt where k = 'c'), false);
select test.eq('reopened', (select status from public.teamup_list(p_id => (select v from tt where k = 'c'))), 'open');
reset role;
update public.teamups set expires_at = now() - interval '1 hour' where id = (select v from tt where k = 'c');
select test.as_user(test.uid(721));
select test.eq('expired post invisible to others', (select count(*) from public.teamup_list(p_id => (select v from tt where k = 'c'))), 0::bigint);
select test.expect_error(format($$ select public.teamup_respond(%L) $$, (select v from tt where k = 'c')), 'unavailable');
reset role;
select test.as_user(test.uid(720));
select test.eq('author sees it as expired', (select status from public.teamup_list(p_id => (select v from tt where k = 'c'))), 'expired');
select test.expect_error(format($$ select public.teamup_close(%L, false) $$, (select v from tt where k = 'c')), 'expired');
reset role;

-- ---- reports and moderation ----------------------------------------------------------------------------------------------------
select test.as_user(test.uid(720)); select test.expect_error(format($$ select public.teamup_report(%L, 'spam spam') $$, (select v from tt where k = 'a')), 'unavailable'); reset role;   -- own post
select test.as_user(test.uid(726));
select test.expect_error(format($$ select public.teamup_report(%L, 'x') $$, (select v from tt where k = 'a')), 'invalid_report');
select public.teamup_report((select v from tt where k = 'a'), '  Selling   notes  ');
select test.expect_error(format($$ select public.teamup_report(%L, 'again again') $$, (select v from tt where k = 'a')), 'already_reported');
select test.expect_error($$ select * from public.admin_teamup_reports() $$, 'forbidden');
reset role;
select test.as_user(test.uid(704));
select test.eq('admin sees the open report', (select count(*) from public.admin_teamup_reports('open')), 1::bigint);
select test.eq('with the cleaned reason and post title', (select reason || '|' || teamup_title from public.admin_teamup_reports('open')), 'Selling notes|DSA revision');
select public.admin_teamup_act((select id from public.admin_teamup_reports('open')), 'hide', 'confirmed');
select test.eq('hide closes the report as actioned', (select count(*) from public.admin_teamup_reports('actioned')), 1::bigint);
reset role;
select test.as_user(test.uid(721)); select test.eq('hidden post is invisible to others', (select count(*) from public.teamup_list(p_id => (select v from tt where k = 'a'))), 0::bigint); reset role;
select test.as_user(test.uid(720)); select test.eq('and to its own author', (select count(*) from public.teamup_list(p_id => (select v from tt where k = 'a'))), 0::bigint);
select test.expect_error(format($$ select public.teamup_close(%L) $$, (select v from tt where k = 'a')), 'not_found'); reset role;
select test.as_user(test.uid(704));
select public.admin_teamup_act((select id from public.admin_teamup_reports('actioned') limit 1), 'restore');
reset role;
select test.as_user(test.uid(721)); select test.eq('restore brings it back', (select count(*) from public.teamup_list(p_id => (select v from tt where k = 'a'))), 1::bigint); reset role;
select test.as_user(test.uid(726)); select public.teamup_report((select v from tt where k = 'b'), 'second report'); reset role;
select test.as_user(test.uid(704));
select public.admin_teamup_act((select id from public.admin_teamup_reports('open') limit 1), 'dismiss');
select test.eq('dismiss closes only that report', (select count(*) from public.admin_teamup_reports('open')), 0::bigint);
select test.expect_error($$ select public.admin_teamup_act(gen_random_uuid(), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_teamup_act(gen_random_uuid(), 'zap') $$, 'invalid_action');
reset role;

-- ---- deletion, export, retention -----------------------------------------------------------------------------------------------
select test.as_user(test.uid(721));
select test.eq('export_my_data lists my responses', jsonb_array_length((public.export_my_data())->'teamup_responses'), 1);
reset role;
select test.as_user(test.uid(720));
select test.eq('export_my_data lists my posts', jsonb_array_length((public.export_my_data())->'teamups'), 3);
reset role;
update public.teamups set expires_at = now() - interval '31 days' where id = (select v from tt where k = 'c');
update public.teamup_reports set resolved_at = now() - interval '400 days' where status <> 'open';
select private.prune_expired();
select test.eq('posts expired for 30+ days are pruned, others kept', (select count(*) from public.teamups where author_id = test.uid(720)), 2::bigint);
select test.eq('old resolved reports are pruned', (select count(*) from public.teamup_reports where status <> 'open'), 0::bigint);
delete from auth.users where id = test.uid(720);
select test.eq('deleting the author deletes their posts and the responses to them', (select count(*) from public.teamups where author_id = test.uid(720)) + (select count(*) from public.teamup_responses), 0::bigint);
\echo ok - p3 team-ups
