-- Announcement feed (migration 20261212000000)
\set ON_ERROR_STOP 1
select test.mkuser(2901, 'k2901@college.edu', '1MS21CS291', 'Feed Lead', 3);
select test.mkuser(2902, 'k2902@college.edu', '1MS21CS292', 'Feed Member', 2);
select test.mkuser(2903, 'k2903@college.edu', '1MS21CS293', 'Feed Outsider', 2);
select test.mkuser(2904, 'k2904@college.edu', '1MS21CS294', 'Feed Admin', 4);
insert into private.admins (user_id) values (test.uid(2904));
create temp table ft (k text primary key, v uuid);
grant all on ft to authenticated;
select test.as_user(test.uid(2901));
insert into ft values ('c', public.circle_create('Feed club p29', 'We post', 'tech'));
select test.as_user(test.uid(2902)); select public.circle_join((select v from ft where k = 'c'));
select test.as_user(test.uid(2904)); select public.admin_circle_official((select v from ft where k = 'c'), true);
select test.as_user(test.uid(2901));
select public.announce_post((select v from ft where k = 'c'), 'First notice for all', false);
select public.announce_post((select v from ft where k = 'c'), 'Pinned notice for all', true);
select test.as_user(test.uid(2902));
select test.eq('member sees pinned first', (select array_agg(body) from public.announce_feed()), array['Pinned notice for all', 'First notice for all']);
select test.eq('feed names the club', (select distinct circle_name from public.announce_feed()), 'Feed club p29');
select test.as_user(test.uid(2903));
select test.eq('outsider sees none', (select count(*) from public.announce_feed()), 0::bigint);
select test.as_user(test.uid(2904)); select public.admin_circle_official((select v from ft where k = 'c'), false);
select test.as_user(test.uid(2902));
select test.eq('no longer official: none', (select count(*) from public.announce_feed()), 0::bigint);
reset role;
\echo p29 OK
