-- Fixes from the review (20261225): restricted reads, reported photos, report alert, avatar overwrite
\set ON_ERROR_STOP 1
reset role;
select test.mkuser(3901, 'k3901@college.edu', '1MS39AD901', 'Victim', 3);
select test.mkuser(3902, 'k3902@college.edu', '1MS39AD902', 'Sender', 3);
select test.mkuser(3903, 'k3903@college.edu', '1MS39AD903', 'Moderator', 3);
update public.profiles set created_at = now() - interval '3 days' where id in (test.uid(3901), test.uid(3902), test.uid(3903));
insert into private.admins (user_id) values (test.uid(3903));
insert into public.connections (requester_id, receiver_id, status) values (test.uid(3901), test.uid(3902), 'accepted');
create temp table t39 as select id as conn, ('dm/' || id || '/' || test.uid(3902) || '/abcdefgh.jpg') as path from public.connections where requester_id = test.uid(3901);
grant all on t39 to public;
insert into public.messages (connection_id, sender_id, body, image_path) select conn, test.uid(3902), 'Photo', path from t39;
alter table t39 add msg uuid; update t39 set msg = (select id from public.messages where image_path = t39.path);

-- the victim already reported this person's profile, then reports the photo, then blocks
select test.as_user(test.uid(3901));
select public.report_user(test.uid(3902), 'first, about the profile', 'other');
select test.expect_error($$ select public.report_message((select msg from t39), 'x y z', 'not-a-category') $$, 'invalid_report');
select public.report_message((select msg from t39), 'this photo', 'harassment');
select test.expect_error($$ select public.report_message((select msg from t39), 'once more', 'harassment') $$, 'already_reported');
reset role;
select test.eq('the second report is not lost: category raised, words added', (select r.category || '/' || (r.reason = 'first, about the profile')::text || '/' || (h.note like 'Photo:%this photo%')::text from public.reports r join private.report_photos h on h.report_id = r.id where r.reporter_id = test.uid(3901) and r.reported_id = test.uid(3902)), 'harassment/true/true');
select test.as_user(test.uid(3901));
select public.block_user(test.uid(3902));
reset role;
select test.eq('the message is gone after the block', (select count(*)::int from public.messages where id = (select msg from t39)), 0);
insert into private.storage_purge (bucket, path, reason) values ('chat-media', (select path from t39), 'message_deleted') on conflict do nothing;
update private.storage_purge set attempts = 0, processed_at = null;
select test.eq('a reported photo is not purged while the report is open', (select count(*)::int from public.purge_claim(200) c where c.path = (select path from t39)), 0);
select test.as_user(test.uid(3903));
select test.eq('the moderator can still open it', public.media_read((select path from t39)), true);
reset role;
create temp table r39 as select id from public.reports where reported_id = test.uid(3902);
grant all on r39 to public;
select test.as_user(test.uid(3903));
select test.eq('the moderator is told which photo', (select string_agg(path, ',') from public.admin_report_photos(array(select id from r39))), (select path from t39));
select test.eq('another photo of the same sender stays closed', public.media_read(replace((select path from t39), 'abcdefgh', 'zzzzzzzz')), false);
select test.as_user(test.uid(3901));
select test.expect_error($$ select * from public.admin_report_photos(array(select id from r39)) $$, 'forbidden');
reset role;
update private.report_photos set held_at = now() - interval '91 days';
select test.as_user(test.uid(3903));
select test.eq('after 90 days an unclosed report no longer opens the photo', public.media_read((select path from t39)), false);
select test.eq('and the moderator is told there was a photo, without its path', (select count(*) || '/' || count(path) from public.admin_report_photos(array(select id from r39))), '1/0');
reset role;
update private.report_photos set held_at = now();
update public.reports set status = 'dismissed' where reported_id = test.uid(3902);
select test.eq('closed report releases the photo to the purge', (select count(*)::int from public.purge_claim(200) c where c.path = (select path from t39)), 1);
select test.as_user(test.uid(3903));
select test.eq('and closes it to the moderator', public.media_read((select path from t39)), false);

-- report alert: a stuck row no longer silences later reports
reset role;
delete from private.push_outbox;
insert into private.device_tokens (user_id, token, platform) values (test.uid(3903), repeat('m', 40), 'android');
insert into private.push_outbox (user_id, title, body, url, attempts, created_at) values (test.uid(3903), 'New report', 'x', '/admin', 3, now() - interval '1 hour');
insert into public.reports (reporter_id, reported_id, reason, category) values (test.uid(3901), test.uid(3902), 'again', 'other');
select test.eq('a stuck alert does not silence the next one', (select count(*)::int from private.push_outbox where user_id = test.uid(3903) and attempts = 0), 1);

-- a suspended account
insert into public.connections (requester_id, receiver_id, status) values (test.uid(3903), test.uid(3902), 'accepted');
insert into private.sanctions (user_id, status, until) values (test.uid(3902), 'suspended', now() + interval '1 day');
select test.as_user(test.uid(3902));
select test.eq('no connections', (select count(*)::int from public.connections), 0);
select test.eq('no unread counts', (select count(*)::int from public.unread_counts()), 0);
select test.expect_error($$ select * from public.group_unread() $$, 'account_restricted');
select test.expect_error($$ select * from public.my_report_outcomes() $$, 'account_restricted');
select test.eq('no group signals', public.in_group('circle', gen_random_uuid()), false);
reset role;
select test.eq('avatar overwrite refused while suspended', (select qual like '%is_restricted%' from pg_policies where policyname = 'avatars update own folder'), true);
delete from private.sanctions where user_id = test.uid(3902);
delete from private.admins where user_id = test.uid(3903);
-- the same from a group chat: the photo is held, the moderator opens it, leaving the group does not take it away
insert into public.connections (requester_id, receiver_id, status) values (test.uid(3901), test.uid(3903), 'accepted') on conflict do nothing;
select test.mkuser(3904, 'k3904@college.edu', '1MS39AD904', 'Group Sender', 3);
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(3904);
create temp table g39 (circle uuid, path text, msg uuid);
grant all on g39 to public;
select test.as_user(test.uid(3901));
insert into g39 (circle) values (public.circle_create('Photo report circle'));
select test.as_user(test.uid(3904));
select public.circle_join((select circle from g39));
reset role;
insert into private.admins (user_id) values (test.uid(3903));
update g39 set path = 'circle/' || circle || '/' || test.uid(3904) || '/abcdefgh.jpg';
insert into public.group_messages (scope, scope_id, sender_id, body, image_path) select 'circle', circle, test.uid(3904), 'Photo', path from g39;
update g39 set msg = (select id from public.group_messages m where m.image_path = g39.path);
select test.as_user(test.uid(3903));
select test.eq('group photo: closed to a moderator before any report', public.media_read((select path from g39)), false);
select test.as_user(test.uid(3901));
select public.group_report((select msg from g39), 'this group photo');
select public.circle_leave((select circle from g39));
select test.as_user(test.uid(3903));
select test.eq('group photo: opens to the moderator after the report, though the reporter left', public.media_read((select path from g39)), true);
-- the sender deletes the reported messages (a photo and a text one): the moderator still has the words and the photo
select test.as_user(test.uid(3902));
select public.circle_join((select circle from g39));
reset role;
insert into public.group_messages (scope, scope_id, sender_id, body) select 'circle', circle, test.uid(3904), 'threatening words' from g39;
select test.as_user(test.uid(3902));
select public.group_report((select id from public.group_list('circle', (select circle from g39)) where body = 'threatening words'), 'scared me');
select test.as_user(test.uid(3904));
select public.group_delete(id) from public.group_list('circle', (select circle from g39)) where mine;
select test.eq('both messages are deleted for members', (select count(*)::int from public.group_list('circle', (select circle from g39)) where not deleted), 0);
reset role;
insert into private.storage_purge (bucket, path, reason) values ('chat-media', (select path from g39), 'message_deleted') on conflict do nothing;
update private.storage_purge set attempts = 0, processed_at = null;
select test.eq('deleted but reported: the photo is not purged', (select count(*)::int from public.purge_claim(200) c where c.path = (select path from g39)), 0);
select test.as_user(test.uid(3903));
select test.eq('the text survives deletion in the report', (select count(*)::int from public.admin_reports('open') where reported_id = test.uid(3904) and reason like '%"threatening words"%scared me'), 1);
select test.eq('the photo report keeps its words', (select count(*)::int from public.admin_reports('open') where reported_id = test.uid(3904) and reason like '%this group photo'), 1);
select test.eq('the photo is still listed', (select count(*)::int from public.admin_report_photos(array(select id from public.admin_reports('open') where reported_id = test.uid(3904))) p where p.path = (select path from g39)), 1);
select test.eq('and still opens', public.media_read((select path from g39)), true);
reset role;
delete from private.admins where user_id = test.uid(3903);
select test.eq('export: the reporter gets their photo notes', jsonb_array_length(private.export_extras(test.uid(3901))->'report_photo_notes') > 0, true);
\echo p39 OK
