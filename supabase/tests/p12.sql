-- Group chat, mute, appeals, export, device tokens (migration 20261125000000)
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(1201, 'k1201@college.edu', '1MS21CS121', 'Owner O', 2);
select test.mkuser(1202, 'k1202@college.edu', '1MS21CS122', 'Member M', 2);
select test.mkuser(1203, 'k1203@college.edu', '1MS21CS123', 'Outsider X', 2);
select test.mkuser(1204, 'k1204@college.edu', '1MS21CS124', 'Admin A', 2);
select test.mkuser(1205, 'k1205@college.edu', '1MS21CS125', 'Loud L', 2);
insert into private.admins (user_id) values (test.uid(1204));
create temp table gt (k text primary key, v uuid);
grant all on gt to authenticated;

select test.as_user(test.uid(1201));
insert into gt values ('c', public.circle_create('Chess club', 'We play', 'other'));
select test.as_user(test.uid(1202));
select public.circle_join((select v from gt where k = 'c'));
select test.as_user(test.uid(1205));
select public.circle_join((select v from gt where k = 'c'));

-- closed by default
select test.expect_error($$ select * from public.group_messages $$, 'permission denied');
select test.expect_error($$ select * from public.mutes $$, 'permission denied');
select test.expect_error($$ select * from private.appeals $$, 'permission denied');

-- outsiders cannot read or write
select test.as_user(test.uid(1203));
select test.expect_error(format($$ select public.group_send('circle', %L, 'hi there') $$, (select v from gt where k = 'c')), 'forbidden');
select test.expect_error(format($$ select * from public.group_list('circle', %L) $$, (select v from gt where k = 'c')), 'forbidden');
select test.expect_error($$ select public.group_send('club', gen_random_uuid(), 'hi') $$, 'forbidden');

-- members talk
select test.as_user(test.uid(1202));
insert into gt values ('m1', public.group_send('circle', (select v from gt where k = 'c'), 'Anyone for a game?'));
select test.expect_error(format($$ select public.group_send('circle', %L, '   ') $$, (select v from gt where k = 'c')), 'invalid_message');
select test.as_user(test.uid(1205));
insert into gt values ('m2', public.group_send('circle', (select v from gt where k = 'c'), 'spam spam'));
select test.as_user(test.uid(1201));
select test.eq('owner sees 2 messages', (select count(*) from public.group_list('circle', (select v from gt where k = 'c'))), 2::bigint);
select test.eq('owner can delete others', (select bool_and(can_delete) from public.group_list('circle', (select v from gt where k = 'c'))), true);

-- member cannot delete someone else's; owner can; deleted body is blanked
select test.as_user(test.uid(1202));
select test.expect_error(format($$ select public.group_delete(%L) $$, (select v from gt where k = 'm2')), 'forbidden');
select test.as_user(test.uid(1201));
select public.group_delete((select v from gt where k = 'm2'));
select test.eq('deleted body blank', (select body from public.group_list('circle', (select v from gt where k = 'c')) where id = (select v from gt where k = 'm2')), ''::text);

-- mute hides, and is private to the muter
select test.as_user(test.uid(1205));
insert into gt values ('m3', public.group_send('circle', (select v from gt where k = 'c'), 'one more'));
select test.as_user(test.uid(1202));
select public.mute_user(test.uid(1205));
select test.eq('muted sender hidden', (select count(*) from public.group_list('circle', (select v from gt where k = 'c')) where sender_id = test.uid(1205)), 0::bigint);
select test.eq('list_muted', (select count(*) from public.list_muted()), 1::bigint);
select test.as_user(test.uid(1201));
select test.eq('others still see muted sender', (select count(*) from public.group_list('circle', (select v from gt where k = 'c')) where sender_id = test.uid(1205)), 2::bigint);
select test.as_user(test.uid(1202));
select public.unmute_user(test.uid(1205));
select test.eq('unmuted', (select count(*) from public.list_muted()), 0::bigint);
select test.expect_error($$ select public.mute_user(auth.uid()) $$, 'self_request');

-- block hides too
select public.block_user(test.uid(1205));
select test.eq('blocked sender hidden', (select count(*) from public.group_list('circle', (select v from gt where k = 'c')) where sender_id = test.uid(1205)), 0::bigint);
select public.unblock_user(test.uid(1205));

-- report goes to the people queue with the quote
select public.group_report((select v from gt where k = 'm3'), 'rude');
select test.as_user(test.uid(1204));
select test.eq('report queued with quote', (select count(*) from public.admin_reports('open', 50) where reason like '%one more%'), 1::bigint);

-- leaving the circle removes access
select test.as_user(test.uid(1202));
select public.circle_leave((select v from gt where k = 'c'));
select test.expect_error(format($$ select * from public.group_list('circle', %L) $$, (select v from gt where k = 'c')), 'forbidden');

-- appeals
select test.as_user(test.uid(1203));
select test.expect_error($$ select public.appeal_submit('I am not even suspended, hello') $$, 'invalid_request');
reset role;
insert into private.sanctions (user_id, status, note) values (test.uid(1203), 'suspended', 'test');
select test.as_user(test.uid(1203));
select test.expect_error($$ select public.appeal_submit('short') $$, 'invalid_message');
select public.appeal_submit('Please review, this was a misunderstanding.');
select test.expect_error($$ select public.appeal_submit('Second appeal while one is pending') $$, 'invalid_request');
select test.eq('my appeal pending', (select status from public.appeal_mine()), 'pending'::text);
select test.expect_error($$ select * from public.admin_appeals() $$, 'forbidden');
select test.as_user(test.uid(1204));
select test.eq('admin sees appeal', (select count(*) from public.admin_appeals('pending')), 1::bigint);
select test.expect_error(format($$ select public.admin_decide_appeal(%L, 'maybe') $$, (select id from public.admin_appeals('pending') limit 1)), 'invalid_action');
select public.admin_decide_appeal((select id from public.admin_appeals('pending') limit 1), 'reversed', 'Fair point');
reset role;
select test.eq('sanction lifted', (select count(*) from private.sanctions where user_id = test.uid(1203)), 0::bigint);
select test.expect_error(format($$ select public.admin_decide_appeal(%L, 'upheld') $$, (select id from public.admin_appeals('reversed') limit 1)), 'invalid_request');

-- export has the new sections and still the old ones
select test.as_user(test.uid(1202));
select test.eq('export has verification_requests', (public.export_my_data() ? 'verification_requests'), true);
select test.eq('export has group messages', jsonb_array_length(public.export_my_data() -> 'group_messages'), 1);
select test.eq('export keeps old profile', (public.export_my_data() ? 'profile'), true);

-- device tokens
select public.register_device(repeat('a', 40), 'android');
select public.register_device(repeat('a', 40), 'android');
select test.expect_error($$ select public.register_device('short', 'android') $$, 'invalid_request');
select test.expect_error($$ select public.register_device(repeat('b', 40), 'windows') $$, 'invalid_request');
select test.as_user(test.uid(1201));
select public.register_device(repeat('a', 40), 'ios');
reset role;
select test.eq('token follows latest login', (select count(*) from private.device_tokens where token = repeat('a', 40)), 1::bigint);

-- push outbox: message + request enqueue for people with a device; none for people without; claim is service-role only
reset role;
select test.eq('device registered for 1201', (select count(*) from private.device_tokens where user_id = test.uid(1201)), 1::bigint);
select test.as_user(test.uid(1202));
select public.send_request(test.uid(1201));
reset role;
select test.eq('request queued a push', (select count(*) from private.push_outbox where user_id = test.uid(1201) and body like 'Wants to connect%'), 1::bigint);
select test.eq('no push for someone without a device', (select count(*) from private.push_outbox where user_id = test.uid(1202)), 0::bigint);
select test.as_user(test.uid(1202));
select test.expect_error($$ select * from public.push_claim() $$, 'permission denied');
reset role;
set role service_role;
select test.eq('worker claims the row with its token', (select jsonb_array_length(tokens) from public.push_claim(10) limit 1), 1);
select public.push_done(array(select id from public.push_claim(10)), array[repeat('a', 40)]);
reset role;
select test.eq('done marks sent', (select count(*) from private.push_outbox where sent_at is null), 0::bigint);
select test.eq('dead token removed', (select count(*) from private.device_tokens where token = repeat('a', 40)), 0::bigint);

-- retention
update private.appeals set decided_at = now() - interval '800 days' where status = 'reversed';
select private.prune_extra();
select test.eq('old decided appeal pruned', (select count(*) from private.appeals), 0::bigint);
do $$ begin raise notice 'p12 OK'; end $$;
