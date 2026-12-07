-- Boards depth (migration 20261202000000): note upvotes, lost/found photos
\set ON_ERROR_STOP 1
create temp table bt (k text primary key, v uuid);
grant all on bt to public;
select test.mkuser(1901, 'k1901@college.edu', '1MS21CS191', 'Author A', 2);
select test.mkuser(1902, 'k1902@college.edu', '1MS21CS192', 'Voter B', 2);
select test.mkuser(1903, 'k1903@college.edu', '1MS21CS193', 'Voter C', 2);
update public.profiles set created_at = now() - interval '3 days';

select test.as_user(test.uid(1901));
insert into bt select 'note', public.board_create('notes', 'DSA unit 3 notes', 'handwritten', '', 'DSA');
insert into bt select 'lost', public.board_create('lost', 'Blue water bottle', 'near library', 'Library');
insert into bt select 'ride', public.board_create('ride_offer', 'Ride to Majestic', '', 'Gate 1');
select test.expect_error(format($$ select public.board_vote(%L, true) $$, (select v from bt where k = 'note')), 'unavailable');   -- not my own
reset role;

-- votes
select test.as_user(test.uid(1902));
select public.board_vote((select v from bt where k = 'note'), true);
select public.board_vote((select v from bt where k = 'note'), true);
select test.eq('one vote per person', (select votes from public.board_votes(array[(select v from bt where k = 'note')])), 1);
select test.expect_error(format($$ select public.board_vote(%L, true) $$, (select v from bt where k = 'ride')), 'unavailable');   -- only notes
select test.expect_error($$ select * from public.board_votes $$, 'permission denied');
reset role;
select test.as_user(test.uid(1903));
select public.board_vote((select v from bt where k = 'note'), true);
select test.eq('two votes, not mine', (select votes::text || mine::text from public.board_votes(array[(select v from bt where k = 'note')])), '2true');
select public.board_vote((select v from bt where k = 'note'), false);
select test.eq('take it back', (select votes::text || mine::text from public.board_votes(array[(select v from bt where k = 'note')])), '1false');
reset role;
select test.as_user(test.uid(1902)); select public.block_user(test.uid(1901)); reset role;
select test.as_user(test.uid(1902));
select test.eq('blocked author hides vote counts', (select count(*) from public.board_votes(array[(select v from bt where k = 'note')])), 0::bigint);
select public.unblock_user(test.uid(1901));
reset role;

-- photos
insert into storage.objects (bucket_id, name) values ('board-media', test.uid(1901) || '/abcdef12345.jpg');
insert into storage.objects (bucket_id, name) values ('board-media', test.uid(1902) || '/other1234567.jpg');
select test.as_user(test.uid(1901));
select test.expect_error(format($$ select public.board_set_photo(%L, %L) $$, (select v from bt where k = 'note'), test.uid(1901) || '/abcdef12345.jpg'), 'unavailable');   -- notes have no photo
select test.expect_error(format($$ select public.board_set_photo(%L, %L) $$, (select v from bt where k = 'lost'), test.uid(1902) || '/other1234567.jpg'), 'invalid_request');   -- not my folder
select test.expect_error(format($$ select public.board_set_photo(%L, %L) $$, (select v from bt where k = 'lost'), test.uid(1901) || '/missing123456.jpg'), 'invalid_request');
select public.board_set_photo((select v from bt where k = 'lost'), test.uid(1901) || '/abcdef12345.jpg');
select test.eq('author sees path', (select count(*) from public.board_photos(array[(select v from bt where k = 'lost')])), 1::bigint);
select test.eq('storage read for author', public.board_media_read(test.uid(1901) || '/abcdef12345.jpg'), true);
reset role;
select test.as_user(test.uid(1902));
select test.eq('others can see the photo of a visible post', public.board_media_read(test.uid(1901) || '/abcdef12345.jpg'), true);
select test.eq('and its path', (select count(*) from public.board_photos(array[(select v from bt where k = 'lost')])), 1::bigint);
select public.block_user(test.uid(1901));
select test.eq('blocked author: no photo access', public.board_media_read(test.uid(1901) || '/abcdef12345.jpg'), false);
select public.unblock_user(test.uid(1901));
reset role;
select test.as_user(test.uid(1903));
select test.eq('unrelated file is not readable', public.board_media_read(test.uid(1902) || '/other1234567.jpg'), false);
reset role;

-- replace and remove queue the old file; too-new accounts cannot attach
insert into storage.objects (bucket_id, name) values ('board-media', test.uid(1901) || '/second123456.jpg');
select test.as_user(test.uid(1901));
select public.board_set_photo((select v from bt where k = 'lost'), test.uid(1901) || '/second123456.jpg');
reset role;
select test.eq('replaced photo queued', (select count(*) from private.storage_purge where bucket = 'board-media' and reason = 'photo_replaced'), 1::bigint);
select test.as_user(test.uid(1901));
select public.board_remove_photo((select v from bt where k = 'lost'));
reset role;
select test.eq('removed photo queued', (select count(*) from private.storage_purge where bucket = 'board-media' and reason = 'photo_removed'), 1::bigint);
update public.profiles set created_at = now() where id = test.uid(1901);
insert into storage.objects (bucket_id, name) values ('board-media', test.uid(1901) || '/third1234567.jpg');
select test.as_user(test.uid(1901));
select test.expect_error(format($$ select public.board_set_photo(%L, %L) $$, (select v from bt where k = 'lost'), test.uid(1901) || '/third1234567.jpg'), 'too_new');
reset role;

-- orphan sweep + export
update storage.objects set created_at = now() - interval '2 hours';
select private.prune_media();
select test.eq('orphans queued', (select count(*) from private.storage_purge where bucket = 'board-media' and reason = 'orphan_media') >= 2, true);
select test.as_user(test.uid(1902));
select test.eq('export lists my votes', jsonb_array_length(public.export_my_data() -> 'board_votes'), 1);
reset role;
do $$ begin raise notice 'p19 OK'; end $$;
