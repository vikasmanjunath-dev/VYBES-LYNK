-- Review fixes, second round (20261228000000)
\set ON_ERROR_STOP 1
select test.mkuser(4301, 'k4301@college.edu', '1MS28CS901', 'Fix Host', 3);
select test.mkuser(4302, 'k4302@college.edu', '1MS28CS902', 'Fix Bela', 3);
select test.mkuser(4303, 'k4303@college.edu', '1MS28CS903', 'Fix Chand', 3);
select test.mkuser(4304, 'k4304@college.edu', '1MS28CS904', 'Fix Dev', 3);
select test.mkuser(4305, 'k4305@college.edu', '1MS28CS905', 'Fix Moderator', 4);
select test.mkuser(4306, 'k4306@college.edu', '1MS28CS906', 'Fix Searcher', 2);
update public.profiles set created_at = now() - interval '3 days' where id between test.uid(4301) and test.uid(4306);
insert into private.admins (user_id) values (test.uid(4305));
create temp table f43 (k text primary key, v uuid);
grant all on f43 to public;

-- ---- live timer: the next heartbeat cannot undo an expiry -----------------------------------------------------------------------------
update public.profile_private set location_consent_at = now() where user_id = test.uid(4301);
select test.as_user(test.uid(4301));
select test.eq('timer set before the first heartbeat', public.set_live_timer(60) is not null, true);
select public.update_presence(12.9, 77.5);
reset role;
select test.eq('live after going live with a timer', (select is_live from public.presence where user_id = test.uid(4301)), true);
update public.presence set live_until = now() - interval '1 second' where user_id = test.uid(4301);
select test.as_user(test.uid(4301));
select public.update_presence(12.9, 77.5);
select public.update_presence(12.9, 77.5);
reset role;
select test.eq('heartbeats after the end keep the student off', (select is_live from public.presence where user_id = test.uid(4301)), false);
select test.as_user(test.uid(4301));
select public.set_live_timer(null);
select public.update_presence(12.9, 77.5);
reset role;
select test.eq('going live again works', (select is_live from public.presence where user_id = test.uid(4301)), true);

-- ---- confession reveal ----------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(4301));
insert into f43 values ('conf', public.feed_post('confession', 'A p43 confession that is long enough to post.'));
select test.as_user(test.uid(4305));
select public.admin_feed_decide((select v from f43 where k = 'conf'), true);
select public.feed_report((select v from f43 where k = 'conf'), 'reported by the moderator');
select test.expect_error($$ select public.admin_confession_reveal((select v from f43 where k = 'conf'), 'looking into my own report') $$, 'not_found');
select test.as_user(test.uid(4302));
select public.feed_report((select v from f43 where k = 'conf'), 'this is about me');
select test.as_user(test.uid(4305));
select test.eq('another report allows the reveal', public.admin_confession_reveal((select v from f43 where k = 'conf'), 'investigating a harassment complaint') ->> 'author_name', 'Fix Host');
reset role;

-- ---- event waitlist -------------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(4301));
insert into f43 values ('ev', public.event_create('P43 small room', 'tech', now() + interval '1 day', null, '', '', 2));
select test.as_user(test.uid(4302)); select public.event_rsvp((select v from f43 where k = 'ev'), 'interested');
select test.as_user(test.uid(4303)); select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
select test.as_user(test.uid(4304)); select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
select test.as_user(test.uid(4305)); select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
reset role;
select test.eq('third going is waitlisted', (select status from public.event_rsvps where event_id = (select v from f43 where k = 'ev') and user_id = test.uid(4305)), 'waitlist');
select test.as_user(test.uid(4302)); select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
select test.eq('interested to waitlist joins the end of the queue', public.event_waitlist_position((select v from f43 where k = 'ev')), 2);
select test.as_user(test.uid(4305));
select test.eq('the longer wait stays first', public.event_waitlist_position((select v from f43 where k = 'ev')), 1);
reset role;
-- a seat opens without anyone calling event_rsvp (as when a going account is deleted)
delete from public.event_rsvps where event_id = (select v from f43 where k = 'ev') and user_id = test.uid(4303);
select test.as_user(test.uid(4305));
select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
reset role;
select test.eq('the waitlist is promoted and my own status re-read', (select string_agg(status, ',' order by user_id) from public.event_rsvps where event_id = (select v from f43 where k = 'ev')), 'waitlist,going,going');
delete from public.event_rsvps where event_id = (select v from f43 where k = 'ev') and user_id = test.uid(4304);
insert into public.event_rsvps (event_id, user_id, status) values ((select v from f43 where k = 'ev'), test.uid(4306), 'interested');
select test.as_user(test.uid(4306));
select public.event_rsvp((select v from f43 where k = 'ev'), 'going');
reset role;
select test.eq('a newcomer does not jump the waitlist', (select string_agg(status, ',' order by user_id) from public.event_rsvps where event_id = (select v from f43 where k = 'ev')), 'going,going,waitlist');

-- ---- study rooms ----------------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(4301)); insert into f43 values ('r1', public.room_create('P43 room one'));
select test.as_user(test.uid(4302)); select public.room_join((select v from f43 where k = 'r1'));
select test.as_user(test.uid(4303)); insert into f43 values ('r2', public.room_create('P43 room two'));
select test.as_user(test.uid(4301)); select public.room_join((select v from f43 where k = 'r2'));
reset role;
select test.eq('the old room is handed to the next member', (select host_id from public.study_rooms where id = (select v from f43 where k = 'r1')), test.uid(4302));
select test.as_user(test.uid(4303)); select public.room_join((select v from f43 where k = 'r1'));
reset role;
select test.eq('a host with others hands over again', (select host_id from public.study_rooms where id = (select v from f43 where k = 'r2')), test.uid(4301));
select test.as_user(test.uid(4301)); select public.room_join((select v from f43 where k = 'r1'));
reset role;
select test.eq('an emptied room is closed', (select status from public.study_rooms where id = (select v from f43 where k = 'r2')), 'closed');

-- ---- search budget --------------------------------------------------------------------------------------------------------------------
delete from private.api_log where user_id = test.uid(4306);
select test.as_user(test.uid(4306));
select test.eq('one match', (select count(*) from public.search_people('Fix Bela', p_limit => 60)), 1::bigint);
select test.eq('no match', (select count(*) from public.search_people('nobody at all p43', p_limit => 60)), 0::bigint);
reset role;
select test.eq('rows served are charged, and every call counts', (select count(*) || ':' || sum(units) from private.api_log where user_id = test.uid(4306) and kind = 'search'), '2:1');

-- ---- group delete signal --------------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(4301));
insert into f43 values ('circle', public.circle_create('P43 signal circle'));
insert into f43 values ('msg', public.group_send('circle', (select v from f43 where k = 'circle'), 'delete me'));
reset role;
update public.group_signals set last_at = now() - interval '1 day' where scope_id = (select v from f43 where k = 'circle');
create temp table push_before as select count(*) as n from private.push_outbox;
select test.as_user(test.uid(4301));
select public.group_delete((select v from f43 where k = 'msg'));
reset role;
select test.eq('deleting bumps the signal', (select last_at > now() - interval '1 minute' from public.group_signals where scope_id = (select v from f43 where k = 'circle')), true);
select test.eq('and sends no push', (select count(*) from private.push_outbox), (select n from push_before));
\echo p43 OK
