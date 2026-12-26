-- User stories that had no direct proof: US-PRO-1 (a download holds only my data) and US-STU-1 (one timer for everyone)
\set ON_ERROR_STOP 1
reset role;
select test.mkuser(3701, 'k3701@college.edu', '1MS37AD701', 'Anu Export', 3);
select test.mkuser(3702, 'k3702@college.edu', '1MS37AD702', 'Bharat Other', 3);
select test.mkuser(3703, 'k3703@college.edu', '1MS37AD703', 'Chitra Third', 3);
update public.profiles set created_at = now() - interval '3 days' where id in (test.uid(3701), test.uid(3702), test.uid(3703));
insert into public.connections (requester_id, receiver_id, status) values (test.uid(3702), test.uid(3703), 'accepted');
select test.as_user(test.uid(3702));
select public.send_message(test.uid(3703), 'private-to-chitra-3702');

-- US-PRO-1
select test.as_user(test.uid(3701));
select test.eq('US-PRO-1 the download has my name', public.export_my_data()::text like '%Anu Export%', true);
select test.as_user(test.uid(3701));
select test.eq('US-PRO-1 and nothing from a chat I am not in', public.export_my_data()::text ~ 'private-to-chitra-3702|1MS37AD702|1MS37AD703', false);

-- US-STU-1
create temp table s37 (k text primary key, v uuid);
grant all on s37 to public;
select test.as_user(test.uid(3701));
insert into s37 values ('room', public.room_create('Exam prep', 'DSA', 50, 10));
create temp table t37 (who text, ends timestamptz);
grant all on t37 to public;
insert into t37 select 'host', ends_at from public.room_list() where id = (select v from s37 where k = 'room');
select test.as_user(test.uid(3702));
select public.room_join((select v from s37 where k = 'room'));
insert into t37 select 'member', ends_at from public.room_list() where id = (select v from s37 where k = 'room');
reset role;
select test.eq('US-STU-1 host and member get the same end time', (select count(*)::int = 2 and count(distinct ends) = 1 from t37), true);

-- US-ACC-4: a banned USN cannot sign up again
reset role;
insert into private.banned_usn (usn_hash) values (private.usn_hash('1MS37AD799'));
select test.expect_error($$ select test.mkuser(3709, 'k3709@college.edu', '1MS37AD799', 'Back Again', 3) $$, '');
select test.eq('US-ACC-4 no account was made', (select count(*)::int from auth.users where id = test.uid(3709)), 0);

-- US-DIS-1: branch and interest together
update public.profiles set branch = 'ECE', interests = array['football'] where id = test.uid(3702);
update public.profiles set branch = 'ECE', interests = array['chess'] where id = test.uid(3703);
update public.profile_private set visibility = 'everyone' where user_id in (test.uid(3702), test.uid(3703));
select test.as_user(test.uid(3701));
select test.eq('US-DIS-1 only the ECE football match', (select string_agg(full_name, ',') from public.search_people(null, 'ECE', null, null, null, null, array['football'], null, 50, 0)), 'Bharat Other');

-- US-TUP-1: an accepted member sees the other accepted members
insert into s37 values ('teamup', public.teamup_create('project', 'Build a bot', 'Weekend build', 'DSA', 3, 7));
select test.as_user(test.uid(3702));
select public.teamup_respond((select v from s37 where k = 'teamup'), 'in');
select test.as_user(test.uid(3703));
select public.teamup_respond((select v from s37 where k = 'teamup'), 'me too');
select test.as_user(test.uid(3701));
select public.teamup_decide((select v from s37 where k = 'teamup'), test.uid(3702), true);
select public.teamup_decide((select v from s37 where k = 'teamup'), test.uid(3703), true);
select test.as_user(test.uid(3702));
select test.eq('US-TUP-1 member sees the whole team', (select count(*)::int from public.teamup_team((select v from s37 where k = 'teamup'))), 3);

-- US-CIR-2: muted circle gets no push, but the unread count still moves
select test.as_user(test.uid(3701));
insert into s37 values ('circle', public.circle_create('Muted circle test'));
select test.as_user(test.uid(3702));
select public.circle_join((select v from s37 where k = 'circle'));
select public.group_set_notify('circle', (select v from s37 where k = 'circle'), false);
reset role;
insert into private.device_tokens (user_id, token, platform) values (test.uid(3702), repeat('t', 40), 'android');
delete from private.push_outbox;
select test.as_user(test.uid(3701));
select public.group_send('circle', (select v from s37 where k = 'circle'), 'hello all');
select test.as_user(test.uid(3702));
select test.eq('US-CIR-2 unread badge moves', (select count(*)::int from public.group_unread()) > 0, true);
reset role;
select test.eq('US-CIR-2 no push when muted', (select count(*)::int from private.push_outbox where user_id = test.uid(3702)), 0);

-- US-EVT-2: host statistics carry counts, never names
select test.eq('US-EVT-2 counts only', pg_get_function_result('public.event_stats(uuid)'::regprocedure), 'TABLE(going integer, interested integer, waitlist integer, checked_in integer, capacity integer, phase text)');

-- US-CHT-1: a moderator opens a chat photo only to judge a report from that chat
select test.mkuser(3704, 'k3704@college.edu', '1MS37AD704', 'Mod Peek', 3);
select test.mkuser(3705, 'k3705@college.edu', '1MS37AD705', 'Out Sider', 3);
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(3705);
insert into private.admins (user_id) values (test.uid(3704));
create temp table p37path (path text);
grant all on p37path to public;
insert into p37path select 'dm/' || id::text || '/' || test.uid(3702)::text || '/abcdefgh.jpg' from public.connections where requester_id = test.uid(3702) and receiver_id = test.uid(3703);
select test.as_user(test.uid(3704));
select test.eq('US-CHT-1 no report, no photo', public.media_read((select path from p37path)), false);
reset role;
insert into public.reports (reporter_id, reported_id, reason, category) values (test.uid(3705), test.uid(3702), 'about the profile', 'other');
select test.as_user(test.uid(3704));
select test.eq('US-CHT-1 a report from outside the chat does not open it', public.media_read((select path from p37path)), false);
reset role;
insert into public.reports (reporter_id, reported_id, reason, category) values (test.uid(3703), test.uid(3702), 'bad photo', 'harassment');
select test.as_user(test.uid(3704));
select test.eq('US-CHT-1 a report that is not about the photo does not open it', public.media_read((select path from p37path)), false);
reset role;
insert into public.messages (connection_id, sender_id, body, image_path) select split_part(path, '/', 2)::uuid, test.uid(3702), 'Photo', path from p37path;
select test.as_user(test.uid(3703));
select public.report_message((select id from public.messages where image_path = (select path from p37path)), 'this photo', 'harassment');
select test.as_user(test.uid(3704));
select test.eq('US-CHT-1 reporting the photo opens it', public.media_read((select path from p37path)), true);
select test.as_user(test.uid(3705));
select test.eq('US-CHT-1 a non-moderator still cannot', public.media_read((select path from p37path)), false);
reset role;
update public.reports set status = 'dismissed' where reported_id = test.uid(3702);
select test.as_user(test.uid(3704));
select test.eq('US-CHT-1 closed report, closed again', public.media_read((select path from p37path)), false);
reset role;
delete from private.admins where user_id = test.uid(3704);

-- US-PRO-2: deleting an account queues its files for removal
select test.eq('US-PRO-2 the account-file trigger exists', (select count(*)::int > 0 from pg_trigger t join pg_proc f on f.oid = t.tgfoid where f.proname = 'queue_account_files' and not t.tgisinternal), true);
-- the data download covers every table that holds rows about a person (technical logs and admin flags excepted)
reset role;
select test.eq('export covers every personal table', (
  with ex as (select string_agg(pg_get_functiondef(p.oid), ' ') d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') and p.proname like '%export%'),
  u as (select distinct n.nspname || '.' || c.relname t from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_constraint k on k.conrelid = c.oid and k.contype = 'f'
        where n.nspname in ('public','private') and k.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass))
  select coalesce(string_agg(t, ',' order by t), '') from u, ex
  where ex.d not like '%' || t || '%' and t not in ('private.admins', 'private.push_outbox', 'private.request_log', 'public.group_reads')), '');
select test.as_user(test.uid(3701));
select test.eq('US-PRO-1 the download lists the room I host', public.export_my_data() -> 'study_rooms_hosted' -> 0 ->> 'name', 'Exam prep');
-- US-PRO-2: deleting an account queues its files in all four stores, and nobody else's
reset role;
insert into storage.objects (bucket_id, name) values
  ('avatars', test.uid(3705)::text || '/a.jpg'),
  ('chat-media', 'dm/' || gen_random_uuid()::text || '/' || test.uid(3705)::text || '/abcdefgh.jpg'),
  ('board-media', test.uid(3705)::text || '/b.jpg'),
  ('verify-media', test.uid(3705)::text || '/v.jpg'),
  ('avatars', test.uid(3703)::text || '/keep.jpg');
select test.as_user(test.uid(3705));
select public.delete_my_account();
reset role;
select test.eq('US-PRO-2 four stores queued', (select count(distinct bucket)::int from private.storage_purge where reason = 'account_deleted' and path like '%' || test.uid(3705)::text || '%'), 4);
select test.eq('US-PRO-2 other people are untouched', (select count(*)::int from private.storage_purge where path like test.uid(3703)::text || '/keep%'), 0);
\echo p37 OK
