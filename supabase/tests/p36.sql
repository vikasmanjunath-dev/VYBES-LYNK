-- Restricted accounts (20261219) and the anonymous feed switch (20261220)
\set ON_ERROR_STOP 1
reset role;
select test.mkuser(3601, 'k3601@college.edu', '1MS36AD601', 'Susp User', 3);
select test.mkuser(3602, 'k3602@college.edu', '1MS36AD602', 'Good User', 3);

-- feed is off by default: no posting, nothing listed
update private.config set value = 'false'::jsonb where key = 'feed_enabled';
select test.as_user(test.uid(3602));
select test.eq('feed reports off', public.feed_enabled(), false);
reset role;
select test.expect_error($$ insert into public.feed_posts (author_id, kind, body) values (test.uid(3602), 'confession', 'hello there') $$, 'feed_off');
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
select test.as_user(test.uid(3602));
select test.eq('feed reports on', public.feed_enabled(), true);
reset role;

insert into public.connections (requester_id, receiver_id, status) values (test.uid(3601), test.uid(3602), 'accepted');
select test.as_user(test.uid(3602));
select public.send_message(test.uid(3601), 'hi');
reset role;
select test.as_user(test.uid(3601));
select test.eq('before: reads the chat table', (select count(*)::int from public.messages), 1);
select test.eq('before: reads the other profile', (select count(*)::int from public.profiles where id = test.uid(3602)), 1);
reset role;
insert into private.sanctions (user_id, status) values (test.uid(3601), 'suspended');
select test.as_user(test.uid(3601));
select test.eq('after: no rows from messages', (select count(*)::int from public.messages), 0);
select test.eq('after: no other profile', (select count(*)::int from public.profiles where id = test.uid(3602)), 0);
select test.eq('after: own profile stays', (select count(*)::int from public.profiles where id = test.uid(3601)), 1);
select test.expect_error($$ select * from public.list_messages(test.uid(3602)) $$, 'account_restricted');
select test.expect_error($$ select * from public.chat_reactions(test.uid(3602)) $$, 'account_restricted');
select test.expect_error($$ select public.mark_read(test.uid(3602)) $$, 'account_restricted');
select test.expect_error($$ select * from public.group_list('circle', gen_random_uuid()) $$, 'account_restricted');
select test.expect_error($$ select * from public.official_clubs() $$, 'account_restricted');
select test.eq('no chat photos', public.media_access('dm/' || gen_random_uuid()::text || '/' || test.uid(3601)::text || '/abcdefgh.jpg'), false);
-- self-protection stays available
select public.block_user(test.uid(3602));
select public.unblock_user(test.uid(3602));
reset role;

-- ratchet: a new definer function that trusts auth.uid() must check the account (private.assert_active) or be listed here on purpose.
-- Listed: own data, leaving or undoing, safety actions, sign-up steps, and helpers that check membership of the caller's own rows.
select test.eq('no unreviewed function skips the account check',
  (select coalesce(string_agg(x.proname, ',' order by x.proname), '') from (select p.proname from pg_proc p where p.pronamespace='public'::regnamespace and p.prosecdef and p.prosrc ~ 'auth\.uid' and p.prosrc !~ '(assert_active|is_restricted|is_admin|is_super_admin|admin_can|board_view|event_view|feed_view|room_view|map_rows)'
     and p.proname <> all (array['ack_warning', 'appeal_mine', 'appeal_submit', 'block_user', 'board_remove_photo', 'cancel_request', 'cancel_verification_request', 'chat_connection_id', 'circle_leave', 'complete_profile', 'delete_my_account', 'event_waitlist_position', 'export_my_data', 'feed_delete', 'group_set_notify', 'group_unread', 'in_group', 'list_blocked', 'list_muted', 'mute_user', 'my_milestones', 'my_report_outcomes', 'my_status', 'my_verification', 'needs_onboarding', 'record_location_consent', 'register_device', 'report_client_error', 'room_close', 'room_leave', 'saved_filter_delete', 'saved_filter_list', 'set_ghost', 'stop_live', 'timetable_set_share', 'unblock_user', 'unconnect', 'unmute_user', 'unread_counts', 'unregister_device'])) x), '');
\echo p36 OK

-- report alert (20261221) and no push to a suspended account
reset role;
select test.mkuser(3603, 'k3603@college.edu', '1MS36AD603', 'Mod User', 3);
insert into private.admins (user_id) values (test.uid(3603));
insert into private.device_tokens (user_id, token, platform) values (test.uid(3603), repeat('m', 40), 'android'), (test.uid(3601), repeat('s', 40), 'android');
delete from private.push_outbox;
insert into public.reports (reporter_id, reported_id, reason) values (test.uid(3602), test.uid(3601), 'first report');
insert into public.reports (reporter_id, reported_id, reason) values (test.uid(3601), test.uid(3602), 'second report');
select test.eq('one waiting alert for the moderator', (select count(*)::int from private.push_outbox where user_id = test.uid(3603) and url = '/admin'), 1);
select test.eq('the alert names nobody', (select title || '|' || body from private.push_outbox where user_id = test.uid(3603)), 'New report|Open the moderator area to review it');
select private.push_enqueue(test.uid(3601), 'x', 'y', '/inbox');
select test.eq('nothing is queued for a suspended account', (select count(*)::int from private.push_outbox where user_id = test.uid(3601)), 0);
delete from private.admins where user_id = test.uid(3603);

-- study year limit (20261222)
reset role;
select test.expect_error($$ update public.profiles set year = 6 where id = test.uid(3602) $$, 'invalid_request');
update public.profiles set year = 5 where id = test.uid(3602);
select test.eq('year 5 is accepted', (select year::int from public.profiles where id = test.uid(3602)), 5);

-- every remaining safeguard has its own check (found by removing them one at a time)
reset role;
select test.as_user(test.uid(3601));
select test.expect_error($$ select public.announce_delete(gen_random_uuid()) $$, 'account_restricted');
select test.expect_error($$ select * from public.event_stats(gen_random_uuid()) $$, 'account_restricted');
select test.expect_error($$ select * from public.verification_status(array[gen_random_uuid()]) $$, 'account_restricted');
select test.expect_error($$ select * from public.vibe_result_get(test.uid(3602)) $$, 'account_restricted');
reset role;
update private.config set value = 'false'::jsonb where key = 'feed_enabled';
select test.expect_error($$ insert into public.feed_votes (post_id, user_id, option) values (gen_random_uuid(), test.uid(3602), 0) $$, 'feed_off');
select test.expect_error($$ insert into public.feed_hearts (post_id, user_id) values (gen_random_uuid(), test.uid(3602)) $$, 'feed_off');
