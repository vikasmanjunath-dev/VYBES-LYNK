-- Study rooms, timetable overlap, mentor matching (migration 20261206000000)
\set ON_ERROR_STOP 1
create temp table st (k text primary key, v uuid);
grant all on st to public;
select test.mkuser(2301, 'k2301@college.edu', '1MS21CS231', 'Host A', 2);
select test.mkuser(2302, 'k2302@college.edu', '1MS21CS232', 'Guest B', 2);
select test.mkuser(2303, 'k2303@college.edu', '1MS21CS233', 'Friend C', 2);
select test.mkuser(2304, 'k2304@college.edu', '1MS21CS234', 'Stranger D', 3);
select test.mkuser(2305, 'k2305@college.edu', '1MS21CS235', 'Senior E', 4);
select test.mkuser(2306, 'k2306@college.edu', '1MS21CS236', 'Brand New', 1);
update public.profiles set created_at = now() - interval '3 days' where id <> test.uid(2306);

-- rooms
select test.as_user(test.uid(2306));
select test.expect_error($$ select public.room_create('Night owls', 'DSA', 25, 5) $$, 'too_new');
reset role;
select test.as_user(test.uid(2301));
select test.expect_error($$ select public.room_create('ab', 'DSA', 25, 5) $$, 'invalid_request');
select test.expect_error($$ select public.room_create('Night owls', 'DSA', 30, 5) $$, 'invalid_request');
select test.expect_error($$ select public.room_create('Call 9876543210', 'DSA', 25, 5) $$, 'contact_info');
insert into st select 'room', public.room_create('Night owls', 'DSA', 25, 5);
select test.expect_error($$ select public.room_create('Second room', 'DSA', 25, 5) $$, 'room_limit');
select test.eq('host is member', (select is_member and is_host from public.room_list() where id = (select v from st where k = 'room')), true);
reset role;
select test.as_user(test.uid(2302));
select test.eq('guest sees room', (select count(*) from public.room_list() where id = (select v from st where k = 'room')), 1::bigint);
select test.expect_error($$ select * from public.room_members((select v from st where k = 'room')) $$, 'unavailable');
select public.room_join((select v from st where k = 'room'));
select test.eq('two members', (select member_count from public.room_list() where id = (select v from st where k = 'room')), 2::bigint);
select test.eq('member list has both', (select count(*) from public.room_members((select v from st where k = 'room'))), 2::bigint);
select test.expect_error($$ select * from public.study_rooms $$, 'permission denied');
reset role;
select test.eq('non-host close is a no-op', (select status from public.study_rooms where id = (select v from st where k = 'room')), 'open');

-- blocks hide rooms
insert into public.blocks (blocker_id, blocked_id) values (test.uid(2304), test.uid(2301));
select test.as_user(test.uid(2304));
select test.eq('blocked pair cannot see room', (select count(*) from public.room_list() where id = (select v from st where k = 'room')), 0::bigint);
select test.expect_error($$ select public.room_join((select v from st where k = 'room')) $$, 'unavailable');
reset role;

-- host leaves: seat passes on; last leaver closes
select test.as_user(test.uid(2301));
select public.room_leave((select v from st where k = 'room'));
reset role;
select test.eq('host passed to guest', (select host_id from public.study_rooms where id = (select v from st where k = 'room')), test.uid(2302));
select test.as_user(test.uid(2302));
select public.room_leave((select v from st where k = 'room'));
reset role;
select test.eq('empty room closed', (select status from public.study_rooms where id = (select v from st where k = 'room')), 'closed');

-- timetable
select test.as_user(test.uid(2301));
select test.expect_error($$ select public.timetable_save('[{"day":0,"start":541,"end":600}]') $$, 'invalid_request');
select test.expect_error($$ select public.timetable_save('[{"day":7,"start":540,"end":600}]') $$, 'invalid_request');
select test.expect_error($$ select public.timetable_save('[{"day":0,"start":600,"end":540}]') $$, 'invalid_request');
select public.timetable_save('[{"day":0,"start":540,"end":660},{"day":0,"start":780,"end":900}]');
reset role;
select test.as_user(test.uid(2303));
select public.timetable_save('[{"day":0,"start":600,"end":720}]');
reset role;
insert into public.connections (requester_id, receiver_id, status) values (test.uid(2301), test.uid(2303), 'accepted');
select test.as_user(test.uid(2301));
select test.expect_error($$ select * from public.timetable_overlap(test.uid(2303)) $$, 'unavailable');   -- they have not shared
reset role;
select test.as_user(test.uid(2303));
select public.timetable_set_share(true);
reset role;
select test.as_user(test.uid(2301));
select test.eq('free windows monday', (select array_agg(start_min || '-' || end_min order by start_min) from public.timetable_overlap(test.uid(2303)) where day = 0),
  array['480-540','720-780','900-1140']::text[]);
select test.eq('no windows other days is full day', (select count(*) from public.timetable_overlap(test.uid(2303)) where day = 1), 1::bigint);
select test.expect_error($$ select * from public.timetable_overlap(test.uid(2304)) $$, 'unavailable');   -- not connected
select test.eq('my timetable is mine', (select jsonb_array_length(public.timetable_get() -> 'slots')), 2);
reset role;
select test.as_user(test.uid(2304));
select test.eq('stranger sees nobody else', (select jsonb_array_length(public.timetable_get() -> 'slots')), 0);
reset role;

-- mentor matches
select test.as_user(test.uid(2305));
select public.board_create('mentor_offer', 'Can help with DSA', 'Happy to guide', '', 'DSA');
reset role;
select test.as_user(test.uid(2302));
select public.board_create('mentor_ask', 'Need DSA help', 'Stuck on trees', '', 'dsa');
select test.eq('ask matches offer (case-insensitive subject)', (select count(*) from public.board_mentor_matches() where author_name = 'Senior E'), 1::bigint);
reset role;
select test.as_user(test.uid(2301));
select test.eq('no posts, no matches', (select count(*) from public.board_mentor_matches()), 0::bigint);
reset role;

-- export carries the timetable
select test.as_user(test.uid(2301));
select test.eq('export includes timetable', (select jsonb_array_length(public.export_my_data() -> 'timetable' -> 'slots')), 2);
reset role;
\echo p23 OK
