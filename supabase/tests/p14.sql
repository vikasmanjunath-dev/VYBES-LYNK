-- Photo messages (migration 20261127000000)
\set ON_ERROR_STOP 1
select test.mkuser(1401, 'k1401@college.edu', '1MS21CS141', 'Sender A', 2);
select test.mkuser(1402, 'k1402@college.edu', '1MS21CS142', 'Friend B', 2);
select test.mkuser(1403, 'k1403@college.edu', '1MS21CS143', 'Stranger C', 2);
update public.profiles set created_at = now() - interval '3 days';
create temp table gt (k text primary key, v uuid);
grant all on gt to authenticated;
select test.as_user(test.uid(1401));
insert into gt values ('conn', (public.send_request(test.uid(1402))).id);
select test.as_user(test.uid(1402));
select public.respond_request((select v from gt where k = 'conn'), true);
select test.as_user(test.uid(1401));
insert into gt values ('c', public.circle_create('Photo club', 'p', 'other'));

-- path rules
select test.eq('member may use a dm path', public.media_access('dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/abcdef12345.jpg'), true);
select test.as_user(test.uid(1403));
select test.eq('stranger may not', public.media_access('dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1403) || '/abcdef12345.jpg'), false);
select test.eq('bad path shape', public.media_access('dm/x/y/z.png'), false);

-- sending needs the file to exist, in my own folder, once
select test.as_user(test.uid(1401));
select test.expect_error(format($$ select public.send_image_message(%L, %L) $$, test.uid(1402), 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/abcdef12345.jpg'), 'invalid_request');
reset role;
insert into storage.objects (bucket_id, name) values ('chat-media', 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/abcdef12345.jpg');
insert into storage.objects (bucket_id, name) values ('chat-media', 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1402) || '/zzzzzz12345.jpg');
select test.as_user(test.uid(1401));
select public.send_image_message(test.uid(1402), 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/abcdef12345.jpg', 'look');
select test.eq('photo message stored', (select count(*) from public.messages where image_path is not null), 1::bigint);
select test.expect_error(format($$ select public.send_image_message(%L, %L) $$, test.uid(1402), 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/abcdef12345.jpg'), 'invalid_request');
select test.expect_error(format($$ select public.send_image_message(%L, %L) $$, test.uid(1402), 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1402) || '/zzzzzz12345.jpg'), 'invalid_request');
select test.as_user(test.uid(1403));
select test.expect_error(format($$ select public.send_image_message(%L, %L) $$, test.uid(1402), 'dm/x/y/z.jpg'), 'not_connected');

-- new accounts cannot send photos
reset role;
update public.profiles set created_at = now() where id = test.uid(1401);
insert into storage.objects (bucket_id, name) values ('chat-media', 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/second123456.jpg');
select test.as_user(test.uid(1401));
select test.expect_error(format($$ select public.send_image_message(%L, %L) $$, test.uid(1402), 'dm/' || (select v from gt where k = 'conn') || '/' || test.uid(1401) || '/second123456.jpg'), 'too_new');
reset role;
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(1401);

-- group photos, delete queues the file
insert into storage.objects (bucket_id, name) values ('chat-media', 'circle/' || (select v from gt where k = 'c') || '/' || test.uid(1401) || '/grp123456789.jpg');
select test.as_user(test.uid(1401));
insert into gt values ('g', public.group_send_image('circle', (select v from gt where k = 'c'), 'circle/' || (select v from gt where k = 'c') || '/' || test.uid(1401) || '/grp123456789.jpg', null));
select test.eq('group list returns the path', (select image_path from public.group_list('circle', (select v from gt where k = 'c'))), 'circle/' || (select v from gt where k = 'c') || '/' || test.uid(1401) || '/grp123456789.jpg');
select public.group_delete((select v from gt where k = 'g'));
select test.eq('deleted photo hides its path', (select image_path from public.group_list('circle', (select v from gt where k = 'c'))), null::text);
reset role;
select test.eq('deleted photo queued for purge', (select count(*) from private.storage_purge where bucket = 'chat-media' and reason = 'message_deleted'), 1::bigint);

-- orphan sweep: an old upload that never became a message is queued; one that is a message is not
update storage.objects set created_at = now() - interval '2 hours';
select private.prune_media();
select test.eq('orphans queued, used photo kept', (select count(*) from private.storage_purge where bucket = 'chat-media' and reason = 'orphan_media'), 2::bigint);
do $$ begin raise notice 'p14 OK'; end $$;
