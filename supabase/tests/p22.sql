-- Campus feed (migration 20261205000000)
\set ON_ERROR_STOP 1
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
create temp table ft (k text primary key, v uuid);
grant all on ft to public;
select test.mkuser(2201, 'k2201@college.edu', '1MS21CS221', 'Author A', 2);
select test.mkuser(2202, 'k2202@college.edu', '1MS21CS222', 'Reader B', 2);
select test.mkuser(2203, 'k2203@college.edu', '1MS21CS223', 'Reader C', 2);
select test.mkuser(2204, 'k2204@college.edu', '1MS21CS224', 'Reader D', 2);
select test.mkuser(2205, 'k2205@college.edu', '1MS21CS225', 'Moderator M', 3);
select test.mkuser(2206, 'k2206@college.edu', '1MS21CS226', 'Brand New', 1);
update public.profiles set created_at = now() - interval '3 days' where id <> test.uid(2206);
insert into private.admins (user_id) values (test.uid(2205));

-- posting rules
select test.as_user(test.uid(2206));
select test.expect_error($$ select public.feed_post('story', 'hello campus', null, 'ocean') $$, 'too_new');
reset role;
select test.as_user(test.uid(2201));
select test.expect_error($$ select public.feed_post('story', 'follow me on instagram @someone', null, 'ocean') $$, 'contact_info');
select test.expect_error($$ select public.feed_post('story', 'visit www.example.com', null, 'ocean') $$, 'contact_info');
select test.expect_error($$ select public.feed_post('story', 'call 98765 43210 now', null, 'ocean') $$, 'contact_info');
select test.expect_error($$ select public.feed_post('story', 'no mood', null, null) $$, 'invalid_request');
select test.expect_error($$ select public.feed_post('poll', 'Best canteen item?', array['Dosa'], null, 1) $$, 'invalid_request');
select test.expect_error($$ select public.feed_post('poll', 'Best canteen item?', array['Dosa','dosa'], null, 1) $$, 'invalid_request');
select test.expect_error($$ select public.feed_post('poll', 'Best canteen item?', array['Dosa','Vada'], null, 2) $$, 'invalid_request');
select test.expect_error($$ select public.feed_post('confession', 'too short', null, null) $$, 'invalid_request');
insert into ft select 'story', public.feed_post('story', 'Sunrise run at the ground was worth it', null, 'sunrise');
insert into ft select 'poll', public.feed_post('poll', 'Best canteen item?', array['Dosa', 'Vada', 'Puri'], null, 3);
insert into ft select 'conf', public.feed_post('confession', 'I still have not told my parents I changed my branch.', null, null);
select test.eq('author sees own pending confession', (select status from public.feed_list('confession') limit 1), 'pending');
select test.expect_error($$ select public.feed_post('confession', 'Second confession that is long enough.', null, null); select public.feed_post('confession', 'Third confession over the cap, long enough.', null, null) $$, 'rate_limited');
reset role;

-- others: story and poll visible, confession not until approved; no author on confessions
select test.as_user(test.uid(2202));
select test.eq('story visible', (select count(*) from public.feed_list('story')), 1::bigint);
select test.eq('pending confession hidden', (select count(*) from public.feed_list('confession')), 0::bigint);
select test.expect_error($$ select * from public.feed_posts $$, 'permission denied');
reset role;
select test.as_user(test.uid(2205));
select test.eq('moderator queue lists text only', (select count(*) from public.admin_feed_pending()), 1::bigint);
select public.admin_feed_decide((select v from ft where k = 'conf'), true, null);
select test.expect_error(format($$ select public.admin_feed_decide(%L, true, null) $$, (select v from ft where k = 'conf')), 'invalid_transition');
reset role;
select test.as_user(test.uid(2202));
select test.eq('approved confession visible', (select count(*) from public.feed_list('confession')), 1::bigint);
select test.eq('confession has no author', (select author_id is null and author_name is null from public.feed_list('confession') limit 1), true);
select test.as_user(test.uid(2201));
select test.eq('author sees own, still is_mine', (select is_mine from public.feed_list('confession') limit 1), true);
reset role;

-- polls: one vote, results after voting
select test.as_user(test.uid(2202));
select test.eq('no counts before voting', (select counts is null from public.feed_list('poll') limit 1), true);
select public.feed_vote((select v from ft where k = 'poll'), 1);
select test.expect_error(format($$ select public.feed_vote(%L, 0) $$, (select v from ft where k = 'poll')), 'already_voted');
select test.expect_error(format($$ select public.feed_vote(%L, 9) $$, (select v from ft where k = 'poll')), 'invalid_request');
select test.eq('counts after voting', (select counts::text from public.feed_list('poll') limit 1), '{0,1,0}');
select test.eq('my vote', (select my_vote from public.feed_list('poll') limit 1), 1);
reset role;
select test.as_user(test.uid(2201));
select test.expect_error(format($$ select public.feed_vote(%L, 0) $$, (select v from ft where k = 'poll')), 'unavailable');   -- own poll
select test.eq('author sees counts', (select counts::text from public.feed_list('poll') limit 1), '{0,1,0}');
reset role;
select test.as_user(test.uid(2203));
select public.feed_vote((select v from ft where k = 'poll'), 1);
select test.eq('two votes', (select counts::text from public.feed_list('poll') limit 1), '{0,2,0}');
reset role;

-- hearts
select test.as_user(test.uid(2203));
select public.feed_heart((select v from ft where k = 'story'), true);
select public.feed_heart((select v from ft where k = 'story'), true);
select test.eq('one heart each', (select hearts from public.feed_list('story') limit 1), 1::bigint);
select test.expect_error(format($$ select public.feed_heart(%L, true) $$, (select v from ft where k = 'poll')), 'unavailable');   -- polls have no hearts
select public.feed_heart((select v from ft where k = 'story'), false);
select test.eq('heart removed', (select hearts from public.feed_list('story') limit 1), 0::bigint);
reset role;

-- blocks hide stories but not (anonymous) confessions
select test.as_user(test.uid(2204));
select public.block_user(test.uid(2201));
select test.eq('blocked author story hidden', (select count(*) from public.feed_list('story')), 0::bigint);
select public.unblock_user(test.uid(2201));
reset role;

-- reports: three people hide it; moderator can restore; reveal needs a report + reason and is logged
select test.as_user(test.uid(2202));
select public.feed_report((select v from ft where k = 'conf'), 'This names a real person');
select test.expect_error(format($$ select public.feed_report(%L, 'again') $$, (select v from ft where k = 'conf')), 'already_reported');
reset role;
select test.as_user(test.uid(2203)); select public.feed_report((select v from ft where k = 'conf'), 'Harassment of someone'); reset role;
select test.eq('two reports: still up', (select status from public.feed_posts where id = (select v from ft where k = 'conf')), 'active');
select test.as_user(test.uid(2204)); select public.feed_report((select v from ft where k = 'conf'), 'Targets a group'); reset role;
select test.eq('three reports: hidden', (select status from public.feed_posts where id = (select v from ft where k = 'conf')), 'hidden');
select test.as_user(test.uid(2202));
select test.eq('hidden from readers', (select count(*) from public.feed_list('confession')), 0::bigint);
select test.expect_error($$ select * from public.admin_feed_reports() $$, 'forbidden');
select test.expect_error(format($$ select public.admin_confession_reveal(%L, 'because') $$, (select v from ft where k = 'conf')), 'forbidden');
reset role;
select test.as_user(test.uid(2205));
select test.eq('moderator sees three reports, no author', (select count(*) from public.admin_feed_reports('open') where author_id is null and post_kind = 'confession'), 3::bigint);
select test.expect_error(format($$ select public.admin_confession_reveal(%L, 'short') $$, (select v from ft where k = 'conf')), 'invalid_request');
select test.expect_error(format($$ select public.admin_confession_reveal(%L, 'investigating a harassment complaint') $$, (select v from ft where k = 'story')), 'not_found');   -- not a confession
select test.eq('reveal works for a reported confession', (public.admin_confession_reveal((select v from ft where k = 'conf'), 'investigating a harassment complaint') ->> 'author_name'), 'Author A');
select public.admin_feed_act((select id from public.admin_feed_reports('open') limit 1), 'dismiss', 'checked, fine');
reset role;
select test.eq('reveal logged', (select count(*) from private.confession_reveals), 1::bigint);
select test.eq('still hidden while reports are open', (select status from public.feed_posts where id = (select v from ft where k = 'conf')), 'hidden');
select test.as_user(test.uid(2205));
select public.admin_feed_act((select id from public.admin_feed_reports('open') limit 1), 'dismiss', null);
select public.admin_feed_act((select id from public.admin_feed_reports('open') limit 1), 'dismiss', null);
reset role;
select test.eq('restored after the last dismissal', (select status from public.feed_posts where id = (select v from ft where k = 'conf')), 'active');

-- delete, expiry, prune, export
select test.as_user(test.uid(2201));
select public.feed_delete((select v from ft where k = 'story'));
select test.eq('deleted story gone', (select count(*) from public.feed_list('story')), 0::bigint);
reset role;
update public.feed_posts set expires_at = now() - interval '4 days' where id = (select v from ft where k = 'poll');
select private.prune_feed();
select test.eq('expired poll pruned', (select count(*) from public.feed_posts where id = (select v from ft where k = 'poll')), 0::bigint);
select test.eq('reported confession kept longer', (select count(*) from public.feed_posts where id = (select v from ft where k = 'conf')), 1::bigint);
select test.as_user(test.uid(2201));
select test.eq('export has my posts', jsonb_array_length(public.export_my_data() -> 'feed_posts'), 2);
reset role;
\echo p22 OK
