-- =======================================================================
-- P4 Campus events + RSVP (migration 20261117000000). Runs after p3.sql.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(730, 'e730@college.edu', '1MS21CS730', 'Hana Host');
select test.mkuser(731, 'e731@college.edu', '1MS21CS731', 'Fay Friend');
select test.mkuser(732, 'e732@college.edu', '1MS21CS732', 'Gus Guest');
select test.mkuser(733, 'e733@college.edu', '1MS21CS733', 'Bo Blocked');
select test.mkuser(734, 'e734@college.edu', '1MS21CS734', 'Sam Suspended');
select test.mkuser(735, 'e735@college.edu', '1MS21CS735', 'Cap Third');
create temp table et (k text primary key, v uuid);
grant all on et to authenticated;

-- closed by default
select test.as_user(test.uid(730));
select test.expect_error($$ select * from public.events $$, 'permission denied');
select test.expect_error($$ select * from public.event_rsvps $$, 'permission denied');
select test.expect_error($$ select * from private.event_view(auth.uid()) $$, 'permission denied');
reset role;
select test.as_anon();
select test.expect_error($$ select * from public.event_list() $$, 'permission denied');
reset role;

-- create: validation, hygiene, limits
select test.as_user(test.uid(730));
select test.expect_error($$ select public.event_create('abc', 'tech', now() + interval '1 day') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'party', now() + interval '1 day') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() - interval '2 hours') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '91 days') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '1 day', now() + interval '13 hours') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '1 day', now() + interval '1 hour') $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '1 day', null, repeat('v', 81)) $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '1 day', null, '', repeat('d', 401)) $$, 'invalid_event');
select test.expect_error($$ select public.event_create('Hack night', 'tech', now() + interval '1 day', null, '', '', 1) $$, 'invalid_event');
insert into et select 'a', public.event_create(E'  Hack\u200b   night  ', 'tech', now() + interval '1 day', now() + interval '1 day 3 hours', ' Block A ', E'Bring laptops\n\nPizza', 2);
select test.eq('title and venue are cleaned', (select title || '|' || venue from public.event_list(p_scope => 'mine', p_id => (select v from et where k = 'a'))), 'Hack night|Block A');
select test.eq('host is flagged mine and phase upcoming', (select is_mine::text || phase from public.event_list(p_id => (select v from et where k = 'a'))), 'trueupcoming');
insert into et select 'b', public.event_create('Football friendly', 'sports', now() + interval '2 days');
insert into et select 'c', public.event_create('Poetry circle', 'cultural', now() + interval '3 days');
select test.expect_error($$ select public.event_create('Fourth event', 'club', now() + interval '4 days') $$, 'event_limit');
select public.event_cancel((select v from et where k = 'c'));
insert into et select 'd', public.event_create('Fourth event', 'club', now() + interval '4 days');
select test.expect_error($$ select public.event_cancel((select v from et where k = 'c'), false) $$, 'event_limit');
reset role;

-- connections: 731 <-> 730 and 731 <-> 732 accepted; 733 blocked by 730
select test.as_user(test.uid(731)); select public.send_request(test.uid(730)); select public.send_request(test.uid(732)); reset role;
select test.as_user(test.uid(730)); select public.respond_request((select id from public.connections where requester_id = test.uid(731) and receiver_id = test.uid(730)), true); reset role;
select test.as_user(test.uid(732)); select public.respond_request((select id from public.connections where requester_id = test.uid(731) and receiver_id = test.uid(732)), true); reset role;
select test.as_user(test.uid(730)); select public.block_user(test.uid(733)); reset role;

-- visibility: cancelled hidden from non-RSVPed others; blocked / suspended cannot see
select test.as_user(test.uid(732));
select test.eq('others see active upcoming events only', (select array_agg(title order by title) from public.event_list()), array['Football friendly','Fourth event','Hack night']::text[]);
select test.eq('cancelled event not found for others', (select count(*) from public.event_list(p_id => (select v from et where k = 'c'))), 0::bigint);
select test.expect_error(format($$ select public.event_rsvp(%L, 'going') $$, (select v from et where k = 'c')), 'unavailable');
select test.eq('category filter', (select count(*) from public.event_list(p_category => 'sports')), 1::bigint);
select test.eq('search by title, wildcard is literal', (select count(*) from public.event_list(p_query => 'hack')) * 10 + (select count(*) from public.event_list(p_query => '%')), 10::bigint);
select test.expect_error($$ select * from public.event_list(p_scope => 'all') $$, 'invalid_action');
reset role;
select test.as_user(test.uid(733));
select test.eq('blocked pair sees nothing of the host', (select count(*) from public.event_list()), 0::bigint);
select test.expect_error(format($$ select public.event_rsvp(%L, 'going') $$, (select v from et where k = 'a')), 'unavailable');
reset role;
insert into private.sanctions (user_id, status) values (test.uid(734), 'suspended');
select test.as_user(test.uid(734));
select test.expect_error($$ select * from public.event_list() $$, 'account_restricted');
select test.expect_error($$ select public.event_create('Suspended party', 'social', now() + interval '1 day') $$, 'account_restricted');
reset role;

-- RSVP: capacity, switch, friends going, host can't RSVP
select test.as_user(test.uid(731)); select public.event_rsvp((select v from et where k = 'a'), 'going'); reset role;
select test.as_user(test.uid(732));
select test.eq('guest sees 1 going and 1 friend (Fay)', (select going_count::text || friends_going::text || friend_names[1] from public.event_list(p_id => (select v from et where k = 'a'))), '11Fay Friend');
select public.event_rsvp((select v from et where k = 'a'), 'going');
select test.eq('2 going', (select going_count from public.event_list(p_id => (select v from et where k = 'a'))), 2);
reset role;
select test.as_user(test.uid(735));
select public.event_rsvp((select v from et where k = 'a'), 'going');
select test.eq('full event: going becomes waitlist, going count unchanged', (select my_rsvp || going_count::text from public.event_list(p_id => (select v from et where k = 'a'))), 'waitlist2');
select public.event_rsvp((select v from et where k = 'a'), 'interested');
select test.eq('interested is not capacity-bound', (select interested_count::text || my_rsvp from public.event_list(p_id => (select v from et where k = 'a'))), '1interested');
select test.eq('stranger sees no friends going', (select friends_going from public.event_list(p_id => (select v from et where k = 'a'))), 0);
select test.expect_error(format($$ select public.event_rsvp(%L, 'maybe') $$, (select v from et where k = 'a')), 'invalid_action');
reset role;
select test.as_user(test.uid(732)); select public.event_rsvp((select v from et where k = 'a'), 'interested'); reset role;
select test.as_user(test.uid(735));
select public.event_rsvp((select v from et where k = 'a'), 'going');
select test.eq('slot freed by switching', (select going_count from public.event_list(p_id => (select v from et where k = 'a'))), 2);
select test.eq('going scope lists my RSVPs', (select count(*) from public.event_list(p_scope => 'going')), 1::bigint);
select public.event_rsvp((select v from et where k = 'a'), null);
select test.eq('removing the RSVP works', (select count(*) from public.event_list(p_scope => 'going')), 0::bigint);
reset role;
select test.as_user(test.uid(730));
select test.expect_error(format($$ select public.event_rsvp(%L, 'going') $$, (select v from et where k = 'a')), 'unavailable');
select test.expect_error(format($$ select public.event_update(%L, 'x', '', now() + interval '1 day', null, 1) $$, (select v from et where k = 'a')), 'invalid_event');
select public.event_update((select v from et where k = 'a'), 'Updated', 'Block B', now() + interval '1 day', null, 5);
select test.eq('host update applied', (select venue || capacity::text from public.event_list(p_scope => 'mine', p_id => (select v from et where k = 'a'))), 'Block B5');
reset role;
select test.as_user(test.uid(731));
select test.expect_error(format($$ select public.event_update(%L, 'x', '', now() + interval '1 day', null, null) $$, (select v from et where k = 'a')), 'not_found');
select test.expect_error(format($$ select public.event_cancel(%L) $$, (select v from et where k = 'a')), 'not_found');
reset role;

-- cancelled: RSVPed people still see it as cancelled, others do not, no new RSVPs
select test.as_user(test.uid(730)); select public.event_cancel((select v from et where k = 'a')); reset role;
select test.as_user(test.uid(731));
select test.eq('RSVPed person sees cancelled', (select phase from public.event_list(p_id => (select v from et where k = 'a'))), 'cancelled');
select test.eq('cancelled is not in upcoming', (select count(*) from public.event_list() where id = (select v from et where k = 'a')), 0::bigint);
reset role;
select test.as_user(test.uid(735));
select test.eq('non-RSVPed cannot see cancelled', (select count(*) from public.event_list(p_id => (select v from et where k = 'a'))), 0::bigint);
reset role;

-- blocking later hides the going friend's name
select test.as_user(test.uid(732)); select public.block_user(test.uid(731)); reset role;
select test.as_user(test.uid(732));
select test.eq('blocked friend disappears from friends going', (select friends_going from public.event_list(p_id => (select v from et where k = 'b'))), 0);
reset role;

-- reports
select test.as_user(test.uid(735));
select test.expect_error(format($$ select public.event_report(%L, 'x') $$, (select v from et where k = 'b')), 'invalid_report');
select public.event_report((select v from et where k = 'b'), 'Looks like a scam event');
select test.expect_error(format($$ select public.event_report(%L, 'Looks like a scam event') $$, (select v from et where k = 'b')), 'already_reported');
select test.expect_error(format($$ select public.event_report(%L, 'Looks like a scam event') $$, (select v from et where k = 'a')), 'unavailable');
select test.expect_error($$ select * from public.admin_event_reports() $$, 'forbidden');
reset role;
select test.as_user(test.uid(730));
select test.expect_error(format($$ select public.event_report(%L, 'my own event') $$, (select v from et where k = 'b')), 'unavailable');
reset role;
select test.as_user(test.uid(704));
select test.eq('admin sees the open report', (select count(*) from public.admin_event_reports('open')), 1::bigint);
insert into et select 'r', (select id from public.admin_event_reports('open') limit 1);
select test.expect_error(format($$ select public.admin_event_act(%L, 'nuke') $$, (select v from et where k = 'r')), 'invalid_action');
select public.admin_event_act((select v from et where k = 'r'), 'hide', 'confirmed spam');
select test.eq('report is actioned', (select status from public.admin_event_reports('all') limit 1), 'actioned');
reset role;
select test.as_user(test.uid(735));
select test.eq('hidden event is gone for others', (select count(*) from public.event_list(p_id => (select v from et where k = 'b'))), 0::bigint);
reset role;
select test.as_user(test.uid(730));
select test.eq('hidden event is gone for the host too', (select count(*) from public.event_list(p_scope => 'mine', p_id => (select v from et where k = 'b'))), 0::bigint);
select test.expect_error(format($$ select public.event_cancel(%L) $$, (select v from et where k = 'b')), 'not_found');
reset role;
select test.as_user(test.uid(704));
select public.admin_event_act((select v from et where k = 'r'), 'restore');
reset role;
select test.as_user(test.uid(735));
select test.eq('restore brings it back', (select count(*) from public.event_list(p_id => (select v from et where k = 'b'))), 1::bigint);
reset role;

-- throttle: 60 actions / hour
insert into private.api_log (user_id, kind) select test.uid(735), 'event_act' from generate_series(1, 60);
select test.as_user(test.uid(735));
select test.expect_error(format($$ select public.event_rsvp(%L, 'going') $$, (select v from et where k = 'b')), 'rate_limited');
reset role;

-- export + prune
select test.as_user(test.uid(731));
create temp table ex (j jsonb); grant all on ex to public;
insert into ex select public.export_my_data();
select test.eq('export carries my RSVP', (select jsonb_array_length(j->'event_rsvps') from ex), 1);
reset role;
update public.events set starts_at = now() - interval '40 days', ends_at = now() - interval '39 days' where id = (select v from et where k = 'd');
select private.prune_expired();
select test.eq('old ended events are pruned', (select count(*) from public.events where id = (select v from et where k = 'd')), 0::bigint);
select test.eq('recent events survive', (select count(*) from public.events where id = (select v from et where k = 'b')), 1::bigint);

-- deleting a host removes their events and RSVPs
select test.as_user(test.uid(730)); select public.delete_my_account(); reset role;
select test.eq('host deletion cascades', (select count(*) from public.events where host_id = test.uid(730)), 0::bigint);
select test.eq('rsvps cascade', (select count(*) from public.event_rsvps where event_id in (select v from et where k in ('a','b'))), 0::bigint);
\echo ok - p4 events
