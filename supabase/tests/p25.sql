-- Multi-campus: a student on another campus must see nothing of campus A, and the other way round (migration 20261208000000)
\set ON_ERROR_STOP 1
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
create temp table cm (k text primary key, v uuid);
grant all on cm to public;
insert into public.campuses (slug, name, email_domains, bounds) values ('beta', 'Beta College', array['beta.edu'], '{"south":13.0,"west":77.6,"north":13.01,"east":77.61}'::jsonb)
  on conflict (slug) do nothing;
update private.config set value = value || '"beta.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'beta.edu';
select test.mkuser(2501, 'k2501@college.edu', '1MS21CS251', 'Alpha One', 2);
select test.mkuser(2502, 'k2502@college.edu', '1MS21CS252', 'Alpha Two', 2);
select test.mkuser(2503, 'k2503@beta.edu', '1MS21CS253', 'Beta One', 2);
select test.mkuser(2504, 'k2504@beta.edu', '1MS21CS254', 'Beta Two', 2);
update public.profiles set created_at = now() - interval '3 days' where id in (test.uid(2501), test.uid(2502), test.uid(2503), test.uid(2504));
select test.eq('college.edu profiles join the default campus', (select count(*) from public.profiles where id in (test.uid(2501), test.uid(2502)) and campus_id = private.default_campus()), 2::bigint);
select test.eq('beta.edu profiles join the campus that lists the domain', (select count(*) from public.profiles p join public.campuses c on c.id = p.campus_id
  where p.id in (test.uid(2503), test.uid(2504)) and c.slug = 'beta'), 2::bigint);

-- content on campus A (made by Alpha Two)
select test.as_user(test.uid(2502));
select public.circle_create('Alpha chess club', 'Weekly games', 'other');
select public.teamup_create('study', 'Alpha study group for DSA');
select public.event_create('Alpha fest', 'social', now() + interval '3 days');
select public.board_create('notes', 'Alpha thermo notes', '', '', 'Physics');
select public.feed_post('story', 'Alpha story about the canteen', null, 'ocean');
select public.room_create('Alpha quiet room', 'DSA', 25, 5);
reset role;
-- and on campus B (made by Beta Two)
select test.as_user(test.uid(2504));
select public.circle_create('Beta chess club', 'Weekly games', 'other');
select public.teamup_create('study', 'Beta study group for DSA');
select public.event_create('Beta fest', 'social', now() + interval '3 days');
select public.board_create('notes', 'Beta thermo notes', '', '', 'Physics');
select public.feed_post('story', 'Beta story about the canteen', null, 'ocean');
select public.room_create('Beta quiet room', 'DSA', 25, 5);
reset role;

insert into cm select 'alpha_room', id from public.study_rooms where name = 'Alpha quiet room';
-- a student on campus B sees only campus B
select test.as_user(test.uid(2503));
select test.eq('B: no campus-A people in search', (select count(*) from public.search_people() where id in (test.uid(2501), test.uid(2502))), 0::bigint);
select test.eq('B: campus-B person is found', (select count(*) from public.search_people() where id = test.uid(2504)), 1::bigint);
select test.eq('B: map people', (select count(*) from public.active_people() where id in (test.uid(2501), test.uid(2502))), 0::bigint);
select test.eq('B: suggestions', (select count(*) from public.suggested_people(50, 0) where id in (test.uid(2501), test.uid(2502))), 0::bigint);
select test.eq('B: circles', (select count(*) from public.circle_list() where name like 'Alpha%'), 0::bigint);
select test.eq('B: own circles visible', (select count(*) from public.circle_list() where name like 'Beta%'), 1::bigint);
select test.eq('B: teamups', (select count(*) from public.teamup_list() where title like 'Alpha%'), 0::bigint);
select test.eq('B: events', (select count(*) from public.event_list() where title like 'Alpha%'), 0::bigint);
select test.eq('B: boards', (select count(*) from public.board_list() where title like 'Alpha%'), 0::bigint);
select test.eq('B: feed', (select count(*) from public.feed_list('story') where body like 'Alpha%'), 0::bigint);
select test.eq('B: study rooms', (select count(*) from public.room_list() where name like 'Alpha%'), 0::bigint);
select test.eq('B: profile rows (RLS)', (select count(*) from public.profiles where id in (test.uid(2501), test.uid(2502))), 0::bigint);
select test.expect_error($$ select public.send_request(test.uid(2501)) $$, 'unavailable');
select test.expect_error($$ select public.room_join((select v from cm where k = 'alpha_room')) $$, 'unavailable');
select test.expect_error($$ update public.profiles set campus_id = private.default_campus() where id = test.uid(2503) $$, 'permission denied');
reset role;

-- and campus A sees nothing of campus B
select test.as_user(test.uid(2501));
select test.eq('A: people', (select count(*) from public.search_people() where id in (test.uid(2503), test.uid(2504))), 0::bigint);
select test.eq('A: circles', (select count(*) from public.circle_list() where name like 'Beta%'), 0::bigint);
select test.eq('A: teamups', (select count(*) from public.teamup_list() where title like 'Beta%'), 0::bigint);
select test.eq('A: events', (select count(*) from public.event_list() where title like 'Beta%'), 0::bigint);
select test.eq('A: boards', (select count(*) from public.board_list() where title like 'Beta%'), 0::bigint);
select test.eq('A: feed', (select count(*) from public.feed_list('story') where body like 'Beta%'), 0::bigint);
select test.eq('A: rooms', (select count(*) from public.room_list() where name like 'Beta%'), 0::bigint);
select test.eq('A: own campus still works', (select count(*) from public.circle_list() where name like 'Alpha%'), 1::bigint);
reset role;

-- the position check uses the student's own campus bounds
select test.as_user(test.uid(2503));
select public.record_location_consent();
select test.eq('B: inside Beta bounds', public.update_presence(13.005, 77.605), 'ok');
select test.eq('B: DSATM position is outside Beta', public.update_presence(12.825, 77.515), 'outside_campus');
reset role;
update private.config set value = value - 'beta.edu' where key = 'allowed_email_domains';
\echo p25 OK
