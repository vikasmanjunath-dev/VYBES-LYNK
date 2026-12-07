-- Verification ID photo + stats (migration 20261203000000)
\set ON_ERROR_STOP 1
select test.mkuser(2001, 'k2001@college.edu', '1MS21CS201', 'Student A', 1);
select test.mkuser(2002, 'k2002@college.edu', '1MS21CS202', 'Student B', 1);
select test.mkuser(2003, 'k2003@college.edu', '1MS21CS203', 'Moderator M', 3);
update public.profiles set verification = 'none' where id in (test.uid(2001), test.uid(2002));
insert into private.admins (user_id) values (test.uid(2003));
insert into storage.objects (bucket_id, name) values ('verify-media', test.uid(2001) || '/idphoto12345.jpg');
insert into storage.objects (bucket_id, name) values ('verify-media', test.uid(2002) || '/idphoto22222.jpg');

select test.as_user(test.uid(2001));
select test.expect_error(format($$ select public.request_verification_id('x', %L) $$, test.uid(2002) || '/idphoto22222.jpg'), 'invalid_request');   -- not mine
select test.expect_error(format($$ select public.request_verification_id('x', %L) $$, test.uid(2001) || '/missing123456.jpg'), 'invalid_request');
select public.request_verification_id('first year, no USN yet', test.uid(2001) || '/idphoto12345.jpg');
select test.expect_error(format($$ select public.request_verification_id('again', %L) $$, test.uid(2001) || '/idphoto12345.jpg'), 'invalid_request');   -- file already used
select test.eq('request is id_card/pending', (select public.my_verification() -> 'request' ->> 'method') || (select public.my_verification() -> 'request' ->> 'status'), 'id_cardpending');
select test.eq('owner can read own photo', public.verify_media_read(test.uid(2001) || '/idphoto12345.jpg'), true);
select test.eq('no typical hours yet', (public.my_verification() -> 'typical_hours') = 'null'::jsonb, true);
select test.expect_error($$ select public.admin_verification_photo(gen_random_uuid()) $$, 'forbidden');
select test.expect_error($$ select public.admin_verification_stats() $$, 'forbidden');
reset role;

select test.as_user(test.uid(2002));
select test.eq('other student cannot read it', public.verify_media_read(test.uid(2001) || '/idphoto12345.jpg'), false);
reset role;

select test.as_user(test.uid(2003));
select test.eq('moderator can read pending photo', public.verify_media_read(test.uid(2001) || '/idphoto12345.jpg'), true);
select test.eq('moderator cannot read an unrequested photo', public.verify_media_read(test.uid(2002) || '/idphoto22222.jpg'), false);
select test.eq('photo path returned', public.admin_verification_photo((select id from public.admin_verification_requests('pending') limit 1)), test.uid(2001) || '/idphoto12345.jpg');
reset role;
select test.eq('view logged', (select count(*) from private.verification_photo_views where admin_id = test.uid(2003)), 1::bigint);
create temp table base as select count(*)::int as n from private.verification_requests where status in ('approved','rejected') and decided_at > now() - interval '30 days';
grant all on base to public;
select test.as_user(test.uid(2003));
select test.eq('stats: one pending', (public.admin_verification_stats() ->> 'pending')::int, 1);
select public.admin_decide_verification((select id from public.admin_verification_requests('pending') limit 1), true, 'ID matches');
select test.expect_error(format($$ select public.admin_verification_photo(%L) $$, (select id from public.admin_verification_requests('approved') limit 1)), 'not_found');
select test.eq('stats: decided +1', (public.admin_verification_stats() ->> 'decided_30d')::int - (select n from base), 1);
select test.eq('stats: moderator row', jsonb_path_exists(public.admin_verification_stats() -> 'moderators', '$[*] ? (@.name == "Moderator M")'), true);
reset role;
select test.eq('photo purged on decision', (select count(*) from private.storage_purge where bucket = 'verify-media' and reason = 'verification_decided'), 1::bigint);
select test.eq('path cleared', (select count(*) from private.verification_requests where id_photo_path is not null), 0::bigint);
select test.eq('student verified by moderator', (select verification from public.profiles where id = test.uid(2001)), 'moderator');
select test.as_user(test.uid(2002));
select test.eq('moderator cannot read decided/other photo path', public.verify_media_read(test.uid(2001) || '/idphoto12345.jpg'), false);
reset role;

-- cancel purges; cancelled is hidden from the queue and from my view; rate limit still counts it
select test.as_user(test.uid(2002));
select public.request_verification_id('mine', test.uid(2002) || '/idphoto22222.jpg');
select public.cancel_verification_request();
select test.eq('my view ignores cancelled', (public.my_verification() -> 'request') = 'null'::jsonb, true);
reset role;
select test.eq('cancel queued the photo', (select count(*) from private.storage_purge where bucket = 'verify-media' and reason = 'verification_cancelled'), 1::bigint);
select test.as_user(test.uid(2003));
select test.eq('queue hides cancelled', (select count(*) from public.admin_verification_requests('all') where status = 'cancelled'), 0::bigint);
reset role;

-- typical hours appear with 5 recent answers
insert into private.verification_requests (user_id, method, status, created_at, decided_at, decided_by)
select test.uid(2002), 'other', 'approved', now() - interval '10 hours', now() - interval '6 hours', test.uid(2003) from generate_series(1, 4);
select test.as_user(test.uid(2002));
select test.eq('median of 5 answers shown', (public.my_verification() ->> 'typical_hours')::numeric > 0, true);
reset role;

-- stale photo sweep + orphan sweep; export lists the request without the photo
insert into storage.objects (bucket_id, name) values ('verify-media', test.uid(2002) || '/stale1234567.jpg');
insert into private.verification_requests (user_id, method, id_photo_path, created_at) values (test.uid(2002), 'id_card', test.uid(2002) || '/stale1234567.jpg', now() - interval '15 days');
insert into storage.objects (bucket_id, name, created_at) values ('verify-media', test.uid(2002) || '/orphan123456.jpg', now() - interval '3 hours');
select private.prune_media();
select test.eq('stale photo queued', (select count(*) from private.storage_purge where bucket = 'verify-media' and reason = 'verification_stale'), 1::bigint);
select test.eq('orphan queued', (select count(*) from private.storage_purge where bucket = 'verify-media' and reason = 'orphan_media'), 1::bigint);
select test.eq('stale path cleared', (select count(*) from private.verification_requests where id_photo_path is not null), 0::bigint);
select test.as_user(test.uid(2001));
select test.eq('export lists the request', jsonb_array_length(public.export_my_data() -> 'verification_requests'), 1);
reset role;
\echo p20 OK
