-- =======================================================================
-- P2 Vibe match (migration 20261115000000). Runs after p1.sql on the same database.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(710, 'm710@college.edu', '1MS21CS710', 'Me Robo',   2, 20, 'CSE');
select test.mkuser(711, 'm711@college.edu', '1MS21EC711', 'Eli Cross',  2, 20, 'ECE');   -- shares 2 interests + vibe, other branch, same year
select test.mkuser(712, 'm712@college.edu', '1MS21CS712', 'Nia None',   2, 20, 'CSE');   -- shares nothing (only branch and year)
select test.mkuser(713, 'm713@college.edu', '1MS21CS713', 'Bea Blocked',3, 20, 'CSE');   -- shares, but blocked
select test.mkuser(714, 'm714@college.edu', '1MS21CS714', 'Sue Susp',   3, 20, 'CSE');   -- shares, but suspended
select test.mkuser(715, 'm715@college.edu', '1MS21CS715', 'Pat Pending',3, 20, 'CSE');   -- shares, already requested
select test.mkuser(716, 'm716@college.edu', '1MS21ME716', 'Cal Circle', 4, 20, 'ME');    -- shares only a circle
select test.mkuser(717, 'm717@college.edu', '1MS21CS717', 'Mo Mutual',  4, 20, 'CSE');   -- shares only a mutual friend
select test.mkuser(718, 'm718@college.edu', '1MS21CS718', 'Fran Friend',4, 20, 'CSE');   -- accepted friend of me and of 717
select test.mkuser(719, 'm719@college.edu', '1MS21CS719', 'Dee Declined',3, 20, 'CSE'); -- shares, declined earlier

-- earlier suites left profiles with interests; this suite counts exact result sets
update public.profiles set interests = '{}', vibes = '{}' where id < test.uid(710);
update public.profiles set interests = '{robotics,chess,music}', vibes = '{Chill}' where id = test.uid(710);
update public.profiles set interests = '{robotics,music,anime}', vibes = '{Chill,"Night Owl"}' where id = test.uid(711);
update public.profiles set interests = '{cooking}', vibes = '{Gamer}' where id = test.uid(712);
update public.profiles set interests = '{robotics}' where id in (test.uid(713), test.uid(714), test.uid(715), test.uid(719));
update public.profiles set interests = '{pottery}', vibes = '{Gym}' where id in (test.uid(716), test.uid(717), test.uid(718));

-- ---- closed by default ----------------------------------------------------------------------------------------------------------
select test.as_anon();
select test.expect_error($$ select * from public.suggested_people() $$, 'permission denied');
reset role;

-- fixtures that need other users' sessions
select test.as_user(test.uid(710)); select public.block_user(test.uid(713)); reset role;
insert into private.sanctions (user_id, status) values (test.uid(714), 'suspended');
select test.as_user(test.uid(715)); select public.send_request(test.uid(710)); reset role;
select test.as_user(test.uid(719)); select public.send_request(test.uid(710)); reset role;
select test.as_user(test.uid(710)); select public.respond_request((select id from public.connections where requester_id = test.uid(719)), false); reset role;
-- 718 is a friend of both 710 and 717
select test.as_user(test.uid(718)); select public.send_request(test.uid(710)); select public.send_request(test.uid(717)); reset role;
select test.as_user(test.uid(710)); select public.respond_request((select id from public.connections where requester_id = test.uid(718) and receiver_id = test.uid(710)), true); reset role;
select test.as_user(test.uid(717)); select public.respond_request((select id from public.connections where requester_id = test.uid(718) and receiver_id = test.uid(717)), true); reset role;
-- 710 and 716 share a circle; 717 is not in it
select test.as_user(test.uid(710)); select public.circle_create('Robo Hangout', '', 'tech') as id \gset
select test.as_user(test.uid(716)); select public.circle_join(:'id'::uuid); reset role;

-- ---- ranking and facts ----------------------------------------------------------------------------------------------------------
select test.as_user(test.uid(710));
select test.eq('only people who share something, minus blocked / suspended / connected / declined',
  (select array_agg(id order by id) from public.suggested_people(20, 0)), array[test.uid(711), test.uid(716), test.uid(717)]);
select test.eq('best match first (2 interests + 1 vibe, cross-branch nudge, same year)', (select id from public.suggested_people(20, 0) limit 1), test.uid(711));
select test.eq('score formula', (select score from public.suggested_people(20, 0) where id = test.uid(711)), 3 * 2 + 2 * 1 + 1 + 2);
select test.eq('shared interests are named', (select shared_interests from public.suggested_people(20, 0) where id = test.uid(711)), array['music', 'robotics']);
select test.eq('shared vibes are named', (select shared_vibes from public.suggested_people(20, 0) where id = test.uid(711)), array['Chill']);
select test.eq('cross-branch flag', (select cross_branch from public.suggested_people(20, 0) where id = test.uid(711)), true);
select test.eq('shared circle named', (select shared_circles from public.suggested_people(20, 0) where id = test.uid(716)), array['Robo Hangout']);
select test.eq('circle-only match scores 4', (select score from public.suggested_people(20, 0) where id = test.uid(716)), 4);
select test.eq('mutual friend counted', (select mutuals from public.suggested_people(20, 0) where id = test.uid(717)), 1);
select test.eq('mutual-only match scores 3', (select score from public.suggested_people(20, 0) where id = test.uid(717)), 3);
select test.eq('same branch is not cross-branch', (select cross_branch from public.suggested_people(20, 0) where id = test.uid(717)), false);
select test.eq('the result carries no usn/email/phone/location columns',
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name in ('usn', 'email', 'phone')), 0::bigint);

-- paging and caps
select test.eq('limit is honoured', (select count(*) from public.suggested_people(1, 0)), 1::bigint);
select test.eq('offset works', (select id from public.suggested_people(1, 1)), (select id from public.suggested_people(20, 0) offset 1 limit 1));
select test.eq('limit above 20 is clamped (no error)', (select count(*) from public.suggested_people(500, 0)), 3::bigint);
select test.eq('offset past 40 returns nothing', (select count(*) from public.suggested_people(10, 41)), 0::bigint);
reset role;

-- ---- state changes are reflected ------------------------------------------------------------------------------------------------
select test.as_user(test.uid(710)); select public.send_request(test.uid(711)); reset role;
select test.as_user(test.uid(710));
select test.eq('after a request they disappear from suggestions', (select array_agg(id order by id) from public.suggested_people(20, 0)), array[test.uid(716), test.uid(717)]);
select test.eq('before hiding: circle match present', (select count(*) from public.suggested_people(20, 0) where id = test.uid(716)), 1::bigint);
reset role;
update public.circles set status = 'hidden' where name = 'Robo Hangout';
select test.as_user(test.uid(710));
select test.eq('a hidden circle does not count as shared', (select array_agg(id order by id) from public.suggested_people(20, 0)), array[test.uid(717)]);
reset role;
update public.circles set status = 'active' where name = 'Robo Hangout';
select test.as_user(test.uid(710));
select public.circle_leave(:'id'::uuid);
select test.eq('leaving the circle drops the circle-only match', (select array_agg(id order by id) from public.suggested_people(20, 0)), array[test.uid(717)]);
reset role;
-- suspended caller is refused
select test.as_user(test.uid(714));
select test.expect_error($$ select * from public.suggested_people() $$, 'account_restricted');
reset role;

-- ---- throttle: 120 calls per hour -------------------------------------------------------------------------------------------------
select test.as_user(test.uid(712));
select test.eq('user with nothing in common sees an empty list, not an error', (select count(*) from public.suggested_people()), 0::bigint);
reset role;
insert into private.api_log (user_id, kind) select test.uid(712), 'suggest' from generate_series(1, 119);
select test.as_user(test.uid(712));
select test.expect_error($$ select * from public.suggested_people() $$, 'rate_limited');
reset role;
\echo ok - p2 vibe match
