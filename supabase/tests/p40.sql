-- Campus scope of announcement deletion and board photos (20261218000000); the demo mirrors the first
\set ON_ERROR_STOP 1
reset role;
insert into public.campuses (slug, name, email_domains) values ('fen', 'Phi College', array['fen.edu']) on conflict (slug) do nothing;
update private.config set value = value || '"fen.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'fen.edu';
-- 4001 super, 4002 home moderator, 4003 fen moderator, 4004 fen club owner
select test.mkuser(4001, 'k4001@college.edu', '1MS40AD001', 'Super Mod', 3);
select test.mkuser(4002, 'k4002@college.edu', '1MS40AD002', 'Home Mod', 3);
select test.mkuser(4003, 'k4003@fen.edu', '1MS40AD003', 'Fen Mod', 3);
select test.mkuser(4004, 'k4004@fen.edu', '1MS40AD004', 'Fen Lead', 3);
insert into private.admins (user_id) values (test.uid(4001));
insert into private.admins (user_id, campus_id) values (test.uid(4002), private.default_campus());
insert into private.admins (user_id, campus_id) select test.uid(4003), id from public.campuses where slug = 'fen';
create temp table s40 (k text primary key, v uuid);
grant all on s40 to public;

select test.as_user(test.uid(4004));
insert into s40 values ('c', public.circle_create('Phi club p40', 'We meet', 'tech'));
reset role;
update public.circles set official = true where id = (select v from s40 where k = 'c');
select test.as_user(test.uid(4004));
insert into s40 values ('a1', public.announce_post((select v from s40 where k = 'c'), 'Meet at five today'));
insert into s40 values ('a2', public.announce_post((select v from s40 where k = 'c'), 'Bring your laptops'));

select test.as_user(test.uid(4002));
select test.expect_error($$ select public.announce_delete((select v from s40 where k = 'a1')) $$, 'forbidden');
select test.as_user(test.uid(4003));
select public.announce_delete((select v from s40 where k = 'a1'));
select test.as_user(test.uid(4001));
select public.announce_delete((select v from s40 where k = 'a2'));
reset role;
select test.eq('both notices gone', (select count(*)::int from public.club_announcements where circle_id = (select v from s40 where k = 'c')), 0);

-- the photo of a hidden post: only its author and a moderator of the author's campus
insert into public.board_posts (author_id, kind, title, status, expires_at, image_path)
  values (test.uid(4004), 'lost', 'Lost keys p40', 'hidden', now() + interval '1 day', test.uid(4004)::text || '/p40.jpg');
select test.as_user(test.uid(4002));
select test.eq('home mod cannot read another campus board photo', public.board_media_read(test.uid(4004)::text || '/p40.jpg'), false);
select test.as_user(test.uid(4003));
select test.eq('campus mod can', public.board_media_read(test.uid(4004)::text || '/p40.jpg'), true);
select test.as_user(test.uid(4001));
select test.eq('super can', public.board_media_read(test.uid(4004)::text || '/p40.jpg'), true);
reset role;
\echo p40 OK
