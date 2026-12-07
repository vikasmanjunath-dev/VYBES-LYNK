-- Club announcements (migration 20261210000000)
\set ON_ERROR_STOP 1
select test.mkuser(2701, 'k2701@college.edu', '1MS21CS271', 'Club Lead', 3);
select test.mkuser(2702, 'k2702@college.edu', '1MS21CS272', 'Member M', 2);
select test.mkuser(2703, 'k2703@college.edu', '1MS21CS273', 'Outsider O', 2);
select test.mkuser(2704, 'k2704@college.edu', '1MS21CS274', 'Admin A', 4);
insert into private.admins (user_id) values (test.uid(2704));
create temp table at (k text primary key, v uuid);
grant all on at to authenticated;

select test.as_user(test.uid(2701));
insert into at values ('c', public.circle_create('Announce club p27', 'We build', 'tech'));
select test.as_user(test.uid(2702)); select public.circle_join((select v from at where k = 'c'));

select test.expect_error($$ select * from public.club_announcements $$, 'permission denied');
select test.as_user(test.uid(2701));
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Meeting at 5 pm today') $$, 'not_official');
reset role;
select test.as_user(test.uid(2704)); select public.admin_circle_official((select v from at where k = 'c'), true); reset role;

select test.as_user(test.uid(2702));
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Meeting at 5 pm today') $$, 'forbidden');
select test.as_user(test.uid(2703));
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Meeting at 5 pm today') $$, 'forbidden');
select test.expect_error($$ select * from public.announce_list((select v from at where k = 'c')) $$, 'unavailable');

select test.as_user(test.uid(2701));
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'ab') $$, 'invalid_request');
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Join us on https://x.co now') $$, 'contact_info');
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Call 9876543210 to join') $$, 'contact_info');
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), repeat('a', 281)) $$, 'invalid_request');
insert into at values ('a1', public.announce_post((select v from at where k = 'c'), 'Workshop on Friday in Lab 2', true));
insert into at values ('a2', public.announce_post((select v from at where k = 'c'), 'Bring your laptops'));
select test.eq('only one pinned at a time', (select count(*) from public.announce_list((select v from at where k = 'c')) where pinned), 1::bigint);
insert into at values ('a3', public.announce_post((select v from at where k = 'c'), 'New pin wins', true));
select test.expect_error($$ select public.announce_post((select v from at where k = 'c'), 'Fourth today') $$, 'rate_limited');
select test.eq('new pin replaces the old one', (select body from public.announce_list((select v from at where k = 'c')) where pinned), 'New pin wins');
select test.eq('pinned listed first', (select body from public.announce_list((select v from at where k = 'c')) limit 1), 'New pin wins');

select test.as_user(test.uid(2702));
select test.eq('members see announcements', (select count(*) from public.announce_list((select v from at where k = 'c'))), 3::bigint);
select test.eq('member cannot delete', (select bool_or(can_delete) from public.announce_list((select v from at where k = 'c'))), false);
select test.expect_error($$ select public.announce_delete((select v from at where k = 'a2')) $$, 'forbidden');
select public.block_user(test.uid(2701));
select test.eq('blocked author hidden from the blocker', (select count(*) from public.announce_list((select v from at where k = 'c'))), 0::bigint);
select public.unblock_user(test.uid(2701));

select test.as_user(test.uid(2701));
select public.announce_delete((select v from at where k = 'a2'));
select test.eq('author can delete', (select count(*) from public.announce_list((select v from at where k = 'c'))), 2::bigint);

reset role;
select test.eq('export carries my announcements', jsonb_array_length(private.export_extras(test.uid(2701)) -> 'club_announcements'), 2);
select test.eq('and none for members', jsonb_array_length(private.export_extras(test.uid(2702)) -> 'club_announcements'), 0);
update public.club_announcements set expires_at = now() - interval '3 days' where id = (select v from at where k = 'a1');
select private.prune_announcements();
select test.eq('expired announcements pruned', (select count(*) from public.club_announcements where id = (select v from at where k = 'a1')), 0::bigint);
update public.circles set status = 'hidden' where id = (select v from at where k = 'c');
select test.as_user(test.uid(2702));
select test.eq('hidden circle shows no announcements', (select count(*) from public.announce_list((select v from at where k = 'c'))), 0::bigint);
reset role;
\echo p27 OK
