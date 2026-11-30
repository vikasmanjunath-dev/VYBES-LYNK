-- SQL tests for the migration: RLS, column privileges, RPC rules, state machine.
-- Each section prints "ok - ..." lines; any failure aborts the run.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- ---------------------------------------------------------------------
-- fixtures (as superuser)
-- ---------------------------------------------------------------------
-- the migrations revoke default EXECUTE on new functions; the test helpers need it
alter default privileges in schema test grant execute on functions to public, anon, authenticated, service_role;

create function test.uid(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

create function test.mkuser(n int, p_email text, p_usn text, p_name text, p_year int default 2, p_age int default 20,
                            p_branch text default 'CSE') returns void language plpgsql as $$
begin
  insert into auth.users (id, email, raw_user_meta_data) values (
    test.uid(n), p_email,
    jsonb_build_object('usn', p_usn, 'full_name', p_name, 'branch', p_branch, 'course', 'B.E.', 'year', p_year, 'age', p_age, 'accepted_terms', true));
  -- legacy fixtures assume the pre-Group-2 default (everyone); g2.sql tests the new default on a raw insert
  update public.profile_private set visibility = 'everyone' where user_id = test.uid(n);
end $$;

-- legacy fixtures use made-up USNs: run these sections with verification off (g1.sql tests the real modes)
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- 1. sign-up trigger ---------------------------------------------------
select test.mkuser(1, 'aarav@college.edu', '1ms21cs001', 'Aarav Sharma', 2, 19, 'CSE');
select test.mkuser(2, 'bhavna@college.edu', '1MS21EC002', 'Bhavna Rao', 3, 21, 'ECE');
select test.mkuser(3, 'chirag@college.edu', '1MS21ME003', 'Chirag Patel', 4, 22, 'ME');
select test.mkuser(4, 'diya@college.edu', '1MS22CS004', 'Diya Nair', 1, 18, 'CSE');
select test.mkuser(5, 'esha@college.edu', '1MS22EC005', 'Esha Iyer', 1, 18, 'ECE');
select test.mkuser(6, 'farhan@college.edu', '1MS22ME006', 'Farhan Ali', 2, 20, 'ME');

select test.eq('profile row created for every signup', (select count(*) from public.profiles), 6::bigint);
select test.eq('private + presence rows created', (select count(*) from public.profile_private) + (select count(*) from public.presence), 12::bigint);
select test.eq('USN is normalised to upper-case', (select usn from public.profile_private where user_id = test.uid(1)), '1MS21CS001');
select test.eq('USN is stored hashed on profiles', (select usn_hash <> '1MS21CS001' and length(usn_hash) = 64 from public.profiles where id = test.uid(1)), true);

select test.expect_error($$ select test.mkuser(90, 'x@gmail.com', '1MS21CS090', 'Bad Domain') $$, 'email_domain_not_allowed');
select test.expect_error($$ select test.mkuser(91, 'x@college.edu', 'NOPE', 'Bad Usn') $$, 'invalid_usn');
select test.expect_error($$ select test.mkuser(92, 'dupe@college.edu', '1MS21CS001', 'Dupe Usn') $$, 'usn_taken');
select test.expect_error($$ select test.mkuser(93, 'young@college.edu', '1MS21CS093', 'Too Young', 2, 17) $$, 'profiles_age_check');
select test.expect_error($$ insert into auth.users (id, email, raw_user_meta_data) values (test.uid(94), 'noterms@college.edu',
  jsonb_build_object('usn','1MS21CS094','full_name','No Terms','branch','CSE','course','B.E.','year',2,'age',20)) $$, 'terms_required');
select test.eq('failed signups leave nothing behind', (select count(*) from public.profiles), 6::bigint);

-- usn_available works for anon
select test.as_anon();
select test.expect_error($$ select public.usn_available('1ms21cs001') $$, 'permission denied');   -- no anonymous USN oracle (audit S-03)
select test.expect_error($$ select public.send_request(test.uid(2)) $$, 'permission denied');
select test.expect_error($$ select * from public.profiles $$, 'permission denied');
reset role;
select test.as_user(test.uid(1));
select test.eq('usn_available false for taken USN (signed in)', public.usn_available('1ms21cs001'), false);
select test.eq('usn_available true for free USN (signed in)', public.usn_available('1MS21CS777'), true);
reset role;

-- 2. RLS + column privileges --------------------------------------------
select test.as_user(test.uid(1));
select test.eq('A can read other profiles', (select count(*) from public.profiles), 6::bigint);
select test.expect_error($$ select usn_hash from public.profiles $$, 'permission denied');
select test.expect_error($$ select * from public.profiles $$, 'permission denied');
select test.eq('A sees only own private row', (select count(*) from public.profile_private), 1::bigint);
select test.eq('A cannot update B profile (0 rows)', test.rowcount($q$ update public.profiles set bio = 'hacked' where id = test.uid(2) $q$), 0::bigint);
select test.eq('A can update own bio', test.rowcount($q$ update public.profiles set bio = 'hello there' where id = test.uid(1) $q$), 1::bigint);
select test.expect_error($$ update public.profiles set usn_hash = 'x' where id = test.uid(1) $$, 'permission denied');
select test.expect_error($$ update public.profile_private set usn = 'X' where user_id = test.uid(1) $$, 'permission denied');
select test.expect_error($$ update public.profile_private set location_consent_at = now() where user_id = test.uid(1) $$, 'permission denied');
select test.expect_error($$ insert into public.connections (requester_id, receiver_id) values (test.uid(1), test.uid(2)) $$, 'permission denied');
select test.expect_error($$ update public.presence set is_live = true, lat = 1 where user_id = test.uid(1) $$, 'permission denied');
select test.expect_error($$ insert into public.blocks (blocker_id, blocked_id) values (test.uid(1), test.uid(2)) $$, 'permission denied');
select test.expect_error($$ select * from public.reports $$, 'permission denied');
select test.expect_error($$ select * from private.config $$, 'permission denied');
select test.expect_error($$ update public.profiles set vibes = array['Chill','Gym','Coder','Artsy'] where id = test.uid(1) $$, 'profiles_vibes_check');
select test.expect_error($$ update public.profiles set vibes = array['Nonsense'] where id = test.uid(1) $$, 'profiles_vibes_check');
update public.profiles set interests = array['  Chess ', 'chess', 'Football'], vibes = array['Chill','Gym'] where id = test.uid(1);
select test.eq('interests are trimmed, lower-cased, de-duplicated', (select interests from public.profiles where id = test.uid(1)), array['chess','football']);
reset role;

-- 3. presence ---------------------------------------------------------------
select test.as_user(test.uid(1));
select test.expect_error($$ select public.update_presence(12.8251, 77.5151) $$, 'consent_required');
select public.record_location_consent();
select test.eq('inside campus => ok', public.update_presence(12.825134, 77.515178), 'ok');
select test.eq('lat rounded to ~10 m (4 dp)', (select lat from public.presence where user_id = test.uid(1)), 12.8251::float8);
select test.eq('lng rounded to ~10 m (4 dp)', (select lng from public.presence where user_id = test.uid(1)), 77.5152::float8);
select test.expect_error($$ select public.update_presence(null, 77.5151) $$, 'invalid_location');
reset role;

select test.as_user(test.uid(2));
select public.record_location_consent();
select test.eq('B inside campus => ok', public.update_presence(12.8255, 77.5155), 'ok');
select test.eq('B sees A via active_people', (select count(*) from public.active_people() where id = test.uid(1)), 1::bigint);
select test.eq('active_people result has no usn/email/phone column',
  pg_get_function_result('public.active_people()'::regprocedure) !~* '(usn|email|phone)', true);
select test.eq('search_people result has no usn/email/phone column',
  pg_get_function_result('public.search_people(text,text,text,int,int,int,text[],text[],int,int)'::regprocedure) !~* '(usn|email|phone)', true);
select test.eq('B cannot read A presence row directly (exact coordinates only via active_pins/active_people)', (select count(*) from public.presence where user_id = test.uid(1)), 0::bigint);
reset role;

select test.as_user(test.uid(3));
select public.record_location_consent();
select test.eq('outside campus => outside_campus', public.update_presence(13.5, 77.5151), 'outside_campus');
select test.eq('outside campus stores no coordinates', (select lat is null and lng is null and is_live from public.presence where user_id = test.uid(3)), true);
select test.eq('outside user not in active_people', (select count(*) from public.active_people() where id = test.uid(3)), 0::bigint);
reset role;

-- ghost mode
select test.as_user(test.uid(2));
select public.set_ghost(true);
select test.eq('ghost clears stored coords', (select lat is null from public.presence where user_id = test.uid(2)), true);
select test.eq('ghost heartbeat ok but nothing stored', public.update_presence(12.8255, 77.5155), 'ok');
select test.eq('ghost still no coords', (select lat is null from public.presence where user_id = test.uid(2)), true);
reset role;
select test.as_user(test.uid(1));
select test.eq('A cannot see ghost B', (select count(*) from public.active_people() where id = test.uid(2)), 0::bigint);
select test.eq('A cannot read ghost B presence row', (select count(*) from public.presence where user_id = test.uid(2)), 0::bigint);
reset role;
select test.as_user(test.uid(2));
select public.set_ghost(false);
select test.eq('after ghost off + heartbeat B is visible', public.update_presence(12.8255, 77.5155), 'ok');
reset role;

-- stale heartbeat (older than 3 minutes) => inactive
update public.presence set last_seen = now() - interval '4 minutes' where user_id = test.uid(2);
select test.as_user(test.uid(1));
select test.eq('stale heartbeat hides pin', (select count(*) from public.active_people() where id = test.uid(2)), 0::bigint);
select test.eq('stale heartbeat hides presence row', (select count(*) from public.presence where user_id = test.uid(2)), 0::bigint);
reset role;
update public.presence set last_seen = now() - interval '10 minutes' where user_id = test.uid(1);
select test.eq('clear_stale_presence wipes coords', private.clear_stale_presence() >= 1, true);
select test.eq('stale user switched off and coords wiped', (select not is_live and lat is null from public.presence where user_id = test.uid(1)), true);

-- stop_live
select test.as_user(test.uid(2));
select public.update_presence(12.8255, 77.5155);
select public.stop_live();
select test.eq('stop_live clears everything', (select not is_live and lat is null from public.presence where user_id = test.uid(2)), true);
reset role;

-- 4. request state machine -------------------------------------------------
select test.as_user(test.uid(1));
select test.expect_error($$ select public.send_request(test.uid(1)) $$, 'self_request');
select test.expect_error($$ select public.send_request(gen_random_uuid()) $$, 'unavailable');
select test.eq('A -> B pending', (select status from public.send_request(test.uid(2))), 'pending');
select test.expect_error($$ select public.send_request(test.uid(2)) $$, 'already_pending');
select test.eq('A sees own request', (select count(*) from public.connections), 1::bigint);
reset role;

select test.as_user(test.uid(2));
select test.expect_error($$ select public.send_request(test.uid(1)) $$, 'incoming_pending');
select test.eq('B sees the incoming request', (select count(*) from public.connections where receiver_id = test.uid(2)), 1::bigint);
reset role;
select test.as_user(test.uid(3));
select test.eq('C cannot see A<->B request', (select count(*) from public.connections), 0::bigint);
select test.expect_error(format($$ select public.respond_request(%L, true) $$, (select id from public.connections)), 'not_found');
reset role;
select test.as_user(test.uid(1));
select test.expect_error(format($$ select public.respond_request(%L, true) $$, (select id from public.connections)), 'not_found');
reset role;

-- contacts hidden before acceptance
select test.as_user(test.uid(2));
update public.profile_private set share_email = true, share_phone = false, phone = '+91 98765 43210', share_usn = false where user_id = test.uid(2);
select test.eq('no contacts before accept', public.get_connection_contacts(test.uid(1)), '{}'::jsonb);
select test.eq('accept -> accepted', (select status from public.respond_request((select id from public.connections), true)), 'accepted');
select test.expect_error(format($$ select public.respond_request(%L, false) $$, (select id from public.connections)), 'invalid_transition');
reset role;

select test.as_user(test.uid(1));
select test.expect_error($$ select public.send_request(test.uid(2)) $$, 'already_connected');
select test.eq('only opted-in contact fields are revealed (email only)', public.get_connection_contacts(test.uid(2)), '{"email":"bhavna@college.edu"}'::jsonb);
reset role;
select test.as_user(test.uid(2));
update public.profile_private set share_phone = true, share_usn = true where user_id = test.uid(2);
reset role;
select test.as_user(test.uid(1));
select test.eq('after opt-in phone + usn appear', public.get_connection_contacts(test.uid(2)) ?& array['email','phone','usn'], true);
reset role;
select test.as_user(test.uid(3));
select test.eq('non-connection gets empty contacts', public.get_connection_contacts(test.uid(2)), '{}'::jsonb);
reset role;

-- unconnect by either side
select test.as_user(test.uid(2));
select public.unconnect((select id from public.connections));
select test.eq('unconnect removes the row', (select count(*) from public.connections), 0::bigint);
select test.eq('contacts hidden again', public.get_connection_contacts(test.uid(1)), '{}'::jsonb);
reset role;

-- cancel by sender only
select test.as_user(test.uid(1));
select public.send_request(test.uid(3));
reset role;
select test.as_user(test.uid(3));
select test.expect_error(format($$ select public.cancel_request(%L) $$, (select id from public.connections)), 'not_found');
reset role;
select test.as_user(test.uid(1));
select public.cancel_request((select id from public.connections));
select test.eq('cancel removes pending request', (select count(*) from public.connections), 0::bigint);
reset role;

-- decline + cooldown (only for the original requester)
select test.as_user(test.uid(4));
select public.send_request(test.uid(5));
reset role;
select test.as_user(test.uid(5));
select test.eq('decline -> declined', (select status from public.respond_request((select id from public.connections), false)), 'declined');
reset role;
select test.as_user(test.uid(4));
select test.expect_error($$ select public.send_request(test.uid(5)) $$, 'cooldown');
reset role;
update public.connections set updated_at = now() - interval '25 hours';
select test.as_user(test.uid(4));
select test.eq('after cooldown requester can resend', (select status from public.send_request(test.uid(5))), 'pending');
select test.eq('re-send re-uses the single pair row', (select count(*) from public.connections), 1::bigint);
select public.cancel_request((select id from public.connections));
reset role;
-- the decliner may send during the cooldown
select test.as_user(test.uid(4));
select public.send_request(test.uid(5));
reset role;
select test.as_user(test.uid(5));
select public.respond_request((select id from public.connections), false);
select test.eq('decliner can send during cooldown', (select status from public.send_request(test.uid(4))), 'pending');
reset role;
delete from public.connections;

-- rate limit
update private.config set value = '3' where key = 'request_rate_limit_per_hour';
delete from private.request_log;
select test.as_user(test.uid(6));
select public.send_request(test.uid(1));
select public.send_request(test.uid(2));
select public.send_request(test.uid(3));
select test.expect_error($$ select public.send_request(test.uid(4)) $$, 'rate_limited');
reset role;
update private.config set value = '20' where key = 'request_rate_limit_per_hour';
delete from public.connections;
delete from private.request_log;

-- 5. blocks ------------------------------------------------------------------
select test.as_user(test.uid(1));
select public.send_request(test.uid(2));
reset role;
select test.as_user(test.uid(2));
select public.respond_request((select id from public.connections), true);
select public.update_presence(12.8255, 77.5155);
reset role;
select test.as_user(test.uid(1));
select public.update_presence(12.8251, 77.5151);
select test.eq('A sees B on the map before the block', (select count(*) from public.active_people() where id = test.uid(2)), 1::bigint);
select public.block_user(test.uid(2));
select test.eq('block removes the connection', (select count(*) from public.connections), 0::bigint);
select test.eq('blocker no longer sees B profile', (select count(*) from public.profiles where id = test.uid(2)), 0::bigint);
select test.eq('blocker no longer sees B on map', (select count(*) from public.active_people() where id = test.uid(2)), 0::bigint);
select test.eq('blocker no longer sees B in search', (select count(*) from public.search_people('Bhavna')), 0::bigint);
select test.eq('blocker can list blocked users', (select full_name from public.list_blocked()), 'Bhavna Rao');
select test.expect_error($$ select public.send_request(test.uid(2)) $$, 'unavailable');
reset role;
select test.as_user(test.uid(2));
select test.eq('blocked user no longer sees A profile', (select count(*) from public.profiles where id = test.uid(1)), 0::bigint);
select test.eq('blocked user no longer sees A on map', (select count(*) from public.active_people() where id = test.uid(1)), 0::bigint);
select test.eq('blocked user no longer sees A presence row', (select count(*) from public.presence where user_id = test.uid(1)), 0::bigint);
select test.eq('blocked user does not see the block', (select count(*) from public.blocks), 0::bigint);
select test.expect_error($$ select public.send_request(test.uid(1)) $$, 'unavailable');
reset role;
select test.as_user(test.uid(1));
select public.unblock_user(test.uid(2));
select test.eq('unblock restores visibility', (select count(*) from public.profiles where id = test.uid(2)), 1::bigint);
reset role;

-- 6. reports -----------------------------------------------------------------
select test.as_user(test.uid(1));
select public.report_user(test.uid(3), 'Harassing messages');
select test.expect_error($$ select public.report_user(test.uid(1), 'myself') $$, 'self_request');
select test.expect_error($$ select public.report_user(test.uid(3), 'x') $$, 'reports_reason_check');
reset role;
select test.eq('report stored', (select count(*) from public.reports), 1::bigint);
update private.config set value = '1' where key = 'report_rate_limit_per_hour';
select test.as_user(test.uid(1));
select test.expect_error($$ select public.report_user(test.uid(4), 'spam account') $$, 'rate_limited');
reset role;
update private.config set value = '10' where key = 'report_rate_limit_per_hour';

-- 7. search / filters ----------------------------------------------------------
select test.as_user(test.uid(4));
update public.profiles set interests = array['chess','music'], vibes = array['Chill'] where id = test.uid(4);
reset role;
select test.as_user(test.uid(5));
update public.profiles set interests = array['music','football'], vibes = array['Gym','Music'] where id = test.uid(5);
reset role;
select test.as_user(test.uid(1));
select test.eq('search excludes self', (select count(*) from public.search_people()), 5::bigint);
select test.eq('name fragment (case-insensitive)', (select full_name from public.search_people('chIR')), 'Chirag Patel');
select test.eq('exact USN lookup', (select full_name from public.search_people('1ms22ec005')), 'Esha Iyer');
select test.eq('partial USN does not match', (select count(*) from public.search_people('1MS22EC')), 0::bigint);
select test.eq('branch filter', (select count(*) from public.search_people(p_branch => 'CSE')), 1::bigint);
select test.eq('year filter', (select count(*) from public.search_people(p_year => 1)), 2::bigint);
select test.eq('age range inclusive', (select count(*) from public.search_people(p_age_min => 18, p_age_max => 20)), 3::bigint);
select test.eq('interest overlap', (select count(*) from public.search_people(p_interests => array['Music'])), 2::bigint);
select test.eq('interest + vibe combined', (select count(*) from public.search_people(p_interests => array['music'], p_vibes => array['Gym'])), 1::bigint);
select test.eq('LIKE wildcards are escaped', (select count(*) from public.search_people('%')), 0::bigint);
select test.eq('limit is respected', (select count(*) from public.search_people(p_limit => 2)), 2::bigint);
reset role;

-- 8. account deletion removes everything ---------------------------------------------
select test.as_user(test.uid(1));
select public.send_request(test.uid(5));
select public.block_user(test.uid(3));
select public.report_user(test.uid(4), 'test report');
select public.delete_my_account();
reset role;
select test.eq('auth user removed', (select count(*) from auth.users where id = test.uid(1)), 0::bigint);
select test.eq('profile removed', (select count(*) from public.profiles where id = test.uid(1)), 0::bigint);
select test.eq('private row removed', (select count(*) from public.profile_private where user_id = test.uid(1)), 0::bigint);
select test.eq('presence removed', (select count(*) from public.presence where user_id = test.uid(1)), 0::bigint);
select test.eq('connections removed', (select count(*) from public.connections where test.uid(1) in (requester_id, receiver_id)), 0::bigint);
select test.eq('blocks removed', (select count(*) from public.blocks where test.uid(1) in (blocker_id, blocked_id)), 0::bigint);
select test.eq('reports removed', (select count(*) from public.reports where test.uid(1) in (reporter_id, reported_id)), 0::bigint);
select test.eq('request log removed', (select count(*) from private.request_log where user_id = test.uid(1)), 0::bigint);
select test.eq('other users untouched', (select count(*) from public.profiles), 5::bigint);

-- 9. age (18+ / show_age), terms, visibility, chat, moderation (fresh users 11-14) ----------
select test.mkuser(11, 'p11@college.edu', '1MS21CS011', 'Pia Eleven', 2, 22, 'CSE');
select test.mkuser(12, 'p12@college.edu', '1MS21CS012', 'Quin Twelve', 2, 23, 'CSE');
select test.mkuser(13, 'p13@college.edu', '1MS21CS013', 'Rao Thirteen', 2, 24, 'CSE');
select test.mkuser(14, 'p14@college.edu', '1MS21CS014', 'Sam Fourteen', 2, 25, 'CSE');
select test.eq('terms acceptance recorded', (select terms_accepted_at is not null from public.profile_private where user_id = test.uid(11)), true);

select test.as_user(test.uid(11));
select test.eq('age shown by default', (select age from public.profiles where id = test.uid(11)), 22::smallint);
update public.profile_private set show_age = false where user_id = test.uid(11);
select test.eq('hiding age nulls public age', (select age from public.profiles where id = test.uid(11)), null::smallint);
select test.eq('real age still private-readable', (select age from public.profile_private where user_id = test.uid(11)), 22::smallint);
select test.expect_error($$ update public.profile_private set age = 17 where user_id = test.uid(11) $$, 'profile_private_age_check');
update public.profile_private set age = 30, show_age = true where user_id = test.uid(11);
select test.eq('age edit syncs to public age', (select age from public.profiles where id = test.uid(11)), 30::smallint);
select test.expect_error($$ update public.profiles set age = 19 where id = test.uid(11) $$, 'permission denied');
update public.profile_private set show_age = false where user_id = test.uid(11);
reset role;
select test.as_user(test.uid(12));
select test.eq('age filter skips hidden ages', (select count(*) from public.search_people(p_age_min => 18, p_age_max => 60) where id = test.uid(11)), 0::bigint);
reset role;

-- connect 12 <-> 13 for chat/visibility
select test.as_user(test.uid(12)); select public.send_request(test.uid(13)); reset role;
select test.as_user(test.uid(13));
select test.expect_error($$ select public.send_message(test.uid(12), 'too early') $$, 'not_connected');
select public.respond_request((select id from public.connections where receiver_id = test.uid(13)), true);
reset role;

-- visibility
select test.as_user(test.uid(13));
select public.record_location_consent();
select public.update_presence(12.8251, 77.5151);
reset role;
select test.as_user(test.uid(14)); select test.eq('visibility everyone: stranger sees pin', (select count(*) from public.active_people() where id = test.uid(13)), 1::bigint); reset role;
select test.as_user(test.uid(13)); update public.profile_private set visibility = 'connections' where user_id = test.uid(13); reset role;
select test.as_user(test.uid(14));
select test.eq('visibility connections: stranger hidden (RPC)', (select count(*) from public.active_people() where id = test.uid(13)), 0::bigint);
select test.eq('visibility connections: stranger hidden (RLS)', (select count(*) from public.presence where user_id = test.uid(13)), 0::bigint);
reset role;
select test.as_user(test.uid(12));
select test.eq('visibility connections: connection still sees pin', (select count(*) from public.active_people() where id = test.uid(13)), 1::bigint);
reset role;
select test.as_user(test.uid(13)); select test.expect_error($$ update public.profile_private set visibility = 'nobody' where user_id = test.uid(13) $$, 'visibility_check'); reset role;

-- chat
select test.as_user(test.uid(12));
select public.send_message(test.uid(13), '  hello there  ');
select test.expect_error($$ select public.send_message(test.uid(13), '   ') $$, 'invalid_message');
select test.expect_error($$ select public.send_message(test.uid(13), repeat('x', 1001)) $$, 'invalid_message');
select test.expect_error($$ select public.send_message(test.uid(14), 'hi') $$, 'not_connected');
select test.expect_error($$ insert into public.messages (connection_id, sender_id, body) values (gen_random_uuid(), test.uid(12), 'x') $$, 'permission denied');
reset role;
select test.as_user(test.uid(13));
select test.eq('recipient sees trimmed message', (select body from public.list_messages(test.uid(12))), 'hello there');
select test.eq('unread count is 1', (select n from public.unread_counts() where sender_id = test.uid(12)), 1::bigint);
select public.mark_read(test.uid(12));
select test.eq('unread cleared after mark_read', (select count(*) from public.unread_counts()), 0::bigint);
reset role;
select test.as_user(test.uid(14));
select test.eq('outsider cannot read messages (RLS)', (select count(*) from public.messages), 0::bigint);
select test.eq('outsider list_messages empty', (select count(*) from public.list_messages(test.uid(12))), 0::bigint);
reset role;

-- moderation
select test.as_user(test.uid(14));
select public.report_user(test.uid(12), 'Spamming people with links');
select test.eq('non-admin am_i_admin false', public.am_i_admin(), false);
select test.expect_error($$ select * from public.admin_reports() $$, 'forbidden');
reset role;
insert into private.admins (user_id) values (test.uid(14));
select test.as_user(test.uid(14));
select test.eq('admin am_i_admin true', public.am_i_admin(), true);
select test.eq('admin sees open report', (select count(*) from public.admin_reports('open') where reported_id = test.uid(12)), 1::bigint);
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(12) limit 1), 'suspend', 3, 'spam');
reset role;
select test.eq('report marked actioned', (select status from public.reports where reported_id = test.uid(12) limit 1), 'actioned');
select test.as_user(test.uid(13));
select test.eq('suspended user hidden from others (profiles)', (select count(*) from public.profiles where id = test.uid(12)), 0::bigint);
select test.eq('suspended user hidden from search', (select count(*) from public.search_people() where id = test.uid(12)), 0::bigint);
select test.expect_error($$ select public.send_request(test.uid(12)) $$, 'unavailable');
reset role;
select test.as_user(test.uid(12));
select test.eq('my_status says suspended', public.my_status() ->> 'status', 'suspended');
select test.expect_error($$ select public.send_message(test.uid(13), 'still here?') $$, 'account_restricted');
select test.expect_error($$ select public.update_presence(12.8251, 77.5151) $$, 'account_restricted');
select test.expect_error($$ select * from public.search_people() $$, 'account_restricted');
select test.eq('suspended user gets no active people', (select count(*) from public.active_people()), 0::bigint);
select test.expect_error($$ select public.admin_act(gen_random_uuid(), 'ban') $$, 'forbidden');
reset role;
select test.as_user(test.uid(14));
select public.admin_act((select id from public.admin_reports('all') where reported_id = test.uid(12) limit 1), 'restore');
reset role;
select test.as_user(test.uid(12));
select test.eq('restore clears suspension', public.my_status() ->> 'status', 'active');
reset role;
-- warn flow
select test.as_user(test.uid(13)); select public.report_user(test.uid(12), 'Rude in chat'); reset role;
select test.as_user(test.uid(14));
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(12) limit 1), 'warn', null, 'Please be kind');
reset role;
select test.as_user(test.uid(12));
select test.eq('warning shown', public.my_status() ->> 'status', 'warned');
select test.eq('warned user still active (can message)', (select body from public.send_message(test.uid(13), 'sorry')), 'sorry');
select public.ack_warning();
select test.eq('warning cleared', public.my_status() ->> 'status', 'active');
reset role;
-- unconnect wipes chat history
select test.as_user(test.uid(12)); select public.unconnect((select id from public.connections where test.uid(12) in (requester_id, receiver_id))); reset role;
select test.eq('unconnect deletes chat history', (select count(*) from public.messages), 0::bigint);
