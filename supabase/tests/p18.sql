-- Events depth (migration 20261201000000): waitlist, check-in, stats, official clubs
\set ON_ERROR_STOP 1
create temp table ev (k text primary key, v uuid);
grant all on ev to public;
select test.mkuser(1801, 'k1801@college.edu', '1MS21CS181', 'Host H', 3);
select test.mkuser(1802, 'k1802@college.edu', '1MS21CS182', 'Guest One', 2);
select test.mkuser(1803, 'k1803@college.edu', '1MS21CS183', 'Guest Two', 2);
select test.mkuser(1804, 'k1804@college.edu', '1MS21CS184', 'Guest Three', 2);
insert into private.admins (user_id) values (test.uid(1801));

select test.as_user(test.uid(1801));
insert into ev select 'e', public.event_create('Capacity Two Meetup', 'social', now() + interval '30 minutes', now() + interval '3 hours', 'Hall', 'x', 2);
select test.eq('host gets a 6-char code', length(public.event_checkin_code((select v from ev where k = 'e'))), 6);
reset role;
select test.as_user(test.uid(1802)); select test.expect_error(format($$ select public.event_checkin_code(%L) $$, (select v from ev where k = 'e')), 'not_found'); reset role;

-- waitlist
select test.as_user(test.uid(1802)); select public.event_rsvp((select v from ev where k = 'e'), 'going'); reset role;
select test.as_user(test.uid(1803)); select public.event_rsvp((select v from ev where k = 'e'), 'going'); reset role;
select test.as_user(test.uid(1804)); select public.event_rsvp((select v from ev where k = 'e'), 'going');
select test.eq('third person is waitlisted', (select my_rsvp from public.event_list(p_id => (select v from ev where k = 'e'))), 'waitlist');
select test.eq('position 1', public.event_waitlist_position((select v from ev where k = 'e')), 1);
select public.event_rsvp((select v from ev where k = 'e'), 'going');
select test.eq('asking again keeps the place', public.event_waitlist_position((select v from ev where k = 'e')), 1);
reset role;
select test.as_user(test.uid(1802)); select test.eq('not waitlisted = null', public.event_waitlist_position((select v from ev where k = 'e')) is null, true);
select public.event_rsvp((select v from ev where k = 'e'), null);
reset role;
select test.as_user(test.uid(1804));
select test.eq('a seat opening promotes the waitlist', (select my_rsvp from public.event_list(p_id => (select v from ev where k = 'e'))), 'going');
reset role;

-- check-in
select test.as_user(test.uid(1802));
select test.expect_error(format($$ select public.event_checkin(%L, 'AAAAAA') $$, (select v from ev where k = 'e')), 'unavailable');   -- no RSVP any more
reset role;
select test.as_user(test.uid(1804));
select test.expect_error(format($$ select public.event_checkin(%L, 'WRONG1') $$, (select v from ev where k = 'e')), 'invalid_code');
reset role;
select test.as_user(test.uid(1801));
create temp table codes (c text); grant all on codes to public;
insert into codes select public.event_checkin_code((select v from ev where k = 'e'));
reset role;
select test.as_user(test.uid(1804));
select test.eq('right code checks in', public.event_checkin((select v from ev where k = 'e'), lower((select c from codes))) is not null, true);
select test.eq('idempotent', public.event_checkin((select v from ev where k = 'e'), 'ignored') is not null, true);
select test.eq('export lists my check-in', jsonb_array_length(public.export_my_data() -> 'event_checkins'), 1);
reset role;
select test.as_user(test.uid(1803)); select test.expect_error(format($$ select public.event_stats(%L) $$, (select v from ev where k = 'e')), 'not_found'); reset role;
select test.as_user(test.uid(1801));
select test.eq('host stats are counts', (select going::text || '/' || waitlist::text || '/' || checked_in::text || '/' || capacity::text from public.event_stats((select v from ev where k = 'e'))), '2/0/1/2');
-- raising capacity promotes
reset role;
select test.as_user(test.uid(1802)); select public.event_rsvp((select v from ev where k = 'e'), 'going'); select test.eq('1802 waitlisted again', (select my_rsvp from public.event_list(p_id => (select v from ev where k = 'e'))), 'waitlist'); reset role;
select test.as_user(test.uid(1801));
select public.event_update((select v from ev where k = 'e'), 'x', 'Hall', now() + interval '30 minutes', now() + interval '3 hours', 3);
reset role;
select test.as_user(test.uid(1802));
select test.eq('more capacity promotes', (select my_rsvp from public.event_list(p_id => (select v from ev where k = 'e'))), 'going');
reset role;

-- window: an event days away cannot be checked into
select test.as_user(test.uid(1801));
insert into ev select 'far', public.event_create('Far Away Event', 'tech', now() + interval '5 days');
reset role;
select test.as_user(test.uid(1802)); select public.event_rsvp((select v from ev where k = 'far'), 'going');
select test.expect_error(format($$ select public.event_checkin(%L, 'AAAAAA') $$, (select v from ev where k = 'far')), 'checkin_closed');
reset role;

-- official clubs
select test.as_user(test.uid(1802)); insert into ev select 'club', public.circle_create('Robotics Club'); reset role;
select test.as_user(test.uid(1802)); select test.expect_error($$ select public.admin_circle_official((select v from ev where k = 'club'), true) $$, 'forbidden'); reset role;
select test.as_user(test.uid(1801)); select public.admin_circle_official((select v from ev where k = 'club'), true);
select test.eq('listed as official', (select count(*) from public.official_clubs()), 1::bigint);
reset role;
select test.as_user(test.uid(1802));
insert into ev select 'mine', public.event_create('Robotics Demo Day', 'club', now() + interval '2 days');
select public.event_set_club((select v from ev where k = 'mine'), (select v from ev where k = 'club'));
select test.eq('club events listed', (select count(*) from public.circle_events((select v from ev where k = 'club'))), 1::bigint);
select test.eq('event shows its club', (select circle_name from public.event_clubs(array[(select v from ev where k = 'mine')])), 'Robotics Club');
reset role;
select test.as_user(test.uid(1803)); insert into ev select 'mine3', public.event_create('Random Event Here', 'club', now() + interval '2 days');
select test.expect_error(format($$ select public.event_set_club(%L, %L) $$, (select v from ev where k = 'mine3'), (select v from ev where k = 'club')), 'forbidden');
reset role;
do $$ begin raise notice 'p18 OK'; end $$;
