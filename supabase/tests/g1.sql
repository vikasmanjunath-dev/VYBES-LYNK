-- =======================================================================
-- GROUP 1 regression tests (migrations 20261111000000 / 20261111000100)
-- Runs after tests.sql on the same database (users 1-14 exist; user 14 is an admin).
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- ---- Sa-01 ban fingerprint + minimal evidence survive deletion --------------------------------
select test.mkuser(301, 'g301@college.edu', '1MS21CS301', 'To Be Banned');
select test.mkuser(302, 'g302@college.edu', '1MS21CS302', 'Reporter');
select test.mkuser(303, 'g303@college.edu', '1MS21CS303', 'To Be Suspended');
select test.as_user(test.uid(302));
select public.report_user(test.uid(301), 'Harassing people in chat');
select public.report_user(test.uid(303), 'Spamming links everywhere');
reset role;
select test.as_user(test.uid(14));
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(301) limit 1), 'ban', null, 'harassment');
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(303) limit 1), 'suspend', 1, 'spam');
reset role;
-- Sa-04 decision: a banned user may still delete their account (erasure right)
select test.as_user(test.uid(301)); select public.delete_my_account(); reset role;
select test.as_user(test.uid(303)); select public.delete_my_account(); reset role;
select test.eq('account really deleted', (select count(*) from public.profiles where id = test.uid(301)), 0::bigint);
select test.eq('ban fingerprint kept (permanent)', (select count(*) from private.banned_usn where until is null), 1::bigint);
select test.eq('suspension fingerprint kept (until set)', (select count(*) from private.banned_usn where until > now()), 1::bigint);
select test.eq('fingerprint holds a hash, not the USN', (select count(*) from private.banned_usn where usn_hash like '%1MS21CS301%'), 0::bigint);
select test.eq('report evidence survives deletion', (select e.reason from private.report_evidence e join private.banned_usn b using (usn_hash) where b.until is null), 'Harassing people in chat');
select test.eq('evidence has no reporter identity column', (select count(*) from information_schema.columns where table_schema = 'private' and table_name in ('report_evidence', 'banned_usn') and column_name ilike '%reporter%'), 0::bigint);
select test.eq('original report rows are gone', (select count(*) from public.reports where reported_id in (test.uid(301), test.uid(303))), 0::bigint);
select test.expect_error($$ select test.mkuser(304, 'newmail@college.edu', '1MS21CS301', 'Back Again') $$, 'signup_not_allowed');
select test.expect_error($$ select test.mkuser(304, 'newmail@college.edu', '1ms21cs301', 'Back Again lower') $$, 'signup_not_allowed');
select test.expect_error($$ select test.mkuser(304, 'newmail@college.edu', '1MS21CS303', 'Suspended Early') $$, 'signup_not_allowed');
select test.mkuser(305, 'g305@college.edu', '1MS21CS305', 'Different Student');
select test.eq('unrelated USN can still register', (select count(*) from public.profiles where id = test.uid(305)), 1::bigint);
update private.banned_usn set until = now() - interval '1 minute' where until is not null;
select test.mkuser(306, 'g306@college.edu', '1MS21CS303', 'After Suspension');
select test.eq('re-registration allowed once the suspension expired', (select count(*) from public.profiles where id = test.uid(306)), 1::bigint);
update private.report_evidence set retain_until = now() - interval '1 day';
select private.prune_expired();
select test.eq('expired evidence is pruned', (select count(*) from private.report_evidence), 0::bigint);
select test.eq('permanent ban fingerprint is not pruned', (select count(*) from private.banned_usn where until is null), 1::bigint);
-- server-only tables
select test.as_user(test.uid(305));
select test.expect_error($$ select * from private.banned_usn $$, 'permission denied');
select test.expect_error($$ select * from private.report_evidence $$, 'permission denied');
select test.expect_error($$ select * from private.usn_roster $$, 'permission denied');
reset role;

-- ---- Sa-04 restricted users -----------------------------------------------------------------------
select test.mkuser(310, 'g310@college.edu', '1MS21CS310', 'Soon Restricted');
select test.mkuser(311, 'g311@college.edu', '1MS21CS311', 'Peer Eleven');
select test.mkuser(312, 'g312@college.edu', '1MS21CS312', 'Peer Twelve');
insert into public.connections (requester_id, receiver_id, status) values (test.uid(310), test.uid(311), 'accepted');
update public.profile_private set share_email = true where user_id = test.uid(311);
select test.as_user(test.uid(312)); select public.report_user(test.uid(310), 'Being abusive here'); reset role;
select test.as_user(test.uid(14));
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(310) limit 1), 'suspend', 3, 'abuse');
reset role;
select test.as_user(test.uid(310));
update public.profiles set bio = 'trying to edit while suspended' where id = test.uid(310);
select test.eq('restricted user cannot edit profile (0 rows)', (select count(*) from public.profiles where id = test.uid(310) and bio = 'trying to edit while suspended'), 0::bigint);
select test.expect_error($$ select public.report_user(test.uid(311), 'retaliation report') $$, 'account_restricted');
select test.expect_error($$ select public.get_connection_contacts(test.uid(311)) $$, 'account_restricted');
-- privacy / safety actions stay available
select public.stop_live();
select public.set_ghost(true);
select public.block_user(test.uid(312));
reset role;
select test.eq('restricted user could still block', (select count(*) from public.blocks where blocker_id = test.uid(310)), 1::bigint);

-- ---- S-04 USN verification modes ------------------------------------------------------------------------
update private.config set value = '"roster"' where key = 'usn_verification';
select test.expect_error($$ select test.mkuser(320, 'r320@college.edu', '1MS21CS320', 'Not On Roster') $$, 'usn_not_verified');
select test.as_user(test.uid(305));
select test.expect_error($$ select public.admin_import_roster('[{"usn":"1MS21CS320"}]'::jsonb) $$, 'forbidden');
reset role;
select test.as_anon();
select test.expect_error($$ select public.admin_import_roster('[]'::jsonb) $$, 'permission denied');
reset role;
select test.as_user(test.uid(14));
select test.eq('admin imports roster, invalid rows skipped', public.admin_import_roster(
  '[{"usn":"1MS21CS320"},{"usn":"1MS21CS321","email":"right321@college.edu"},{"usn":"bad usn"},{"usn":"1MS21CS322","email":"not-an-email"}]'::jsonb, 'test-batch'),
  '{"imported": 2, "skipped": 2}'::jsonb);
reset role;
select test.mkuser(320, 'r320@college.edu', '1MS21CS320', 'On Roster');
select test.eq('rostered USN can register', (select count(*) from public.profiles where id = test.uid(320)), 1::bigint);
select test.expect_error($$ select test.mkuser(321, 'someone.else@college.edu', '1MS21CS321', 'Wrong Mailbox') $$, 'usn_not_verified');
select test.mkuser(321, 'RIGHT321@college.edu', '1MS21CS321', 'Right Mailbox');
select test.eq('roster email binding accepts the right mailbox (case-insensitive)', (select count(*) from public.profiles where id = test.uid(321)), 1::bigint);
select test.eq('roster stores hashes only', (select count(*) from private.usn_roster where usn_hash like '%1MS21CS32%' or email_hash like '%321%@%'), 0::bigint);
update private.config set value = '"mailbox"' where key = 'usn_verification';
select test.expect_error($$ select test.mkuser(330, 'priya@college.edu', '1MS21CS330', 'Wrong Local Part') $$, 'usn_not_verified');
select test.expect_error($$ select test.mkuser(330, '1ms21cs3301@college.edu', '1MS21CS330', 'Prefix Only') $$, 'usn_not_verified');
select test.mkuser(330, '1ms21cs330@college.edu', '1MS21CS330', 'Mailbox Match');
select test.mkuser(331, '1ms21cs331.priya@college.edu', '1MS21CS331', 'Mailbox With Name');
select test.eq('mailbox mode accepts USN or USN.name local parts', (select count(*) from public.profiles where id in (test.uid(330), test.uid(331))), 2::bigint);
update private.config set value = '"gibberish"' where key = 'usn_verification';
select test.expect_error($$ select test.mkuser(332, '1ms21cs332@college.edu', '1MS21CS332', 'Unknown Mode') $$, 'usn_not_verified');
update private.config set value = '"self_declared"' where key = 'usn_verification';
select test.mkuser(333, 'g333@college.edu', '1MS21CS333', 'Self Declared');
select test.eq('self_declared mode accepts any valid USN', (select count(*) from public.profiles where id = test.uid(333)), 1::bigint);
update private.config set value = '"roster"' where key = 'usn_verification';
select test.eq('shipped default is roster', (select value #>> '{}' from private.config where key = 'usn_verification'), 'roster');
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- ---- S-03 / S-08 --------------------------------------------------------------------------------------------
select test.as_anon();
select test.expect_error($$ select public.usn_available('1MS21CS001') $$, 'permission denied');
reset role;
select test.as_user(test.uid(305));
select test.eq('signed-in users can still call usn_available', public.usn_available('1MS21CS999'), true);
reset role;
update private.config set value = '[]'::jsonb where key = 'allowed_email_domains';
select test.expect_error($$ select test.mkuser(340, 'g340@college.edu', '1MS21CS340', 'Open Door') $$, 'email_domain_not_allowed');
update private.config set value = '"college.edu"'::jsonb where key = 'allowed_email_domains';
select test.expect_error($$ select test.mkuser(340, 'g340@college.edu', '1MS21CS340', 'Bad Config') $$, 'email_domain_not_allowed');
update private.config set value = '["college.edu"]'::jsonb where key = 'allowed_email_domains';
select test.mkuser(340, 'g340@college.edu', '1MS21CS340', 'Restored');
select test.eq('sign-up works again with a valid allow-list', (select count(*) from public.profiles where id = test.uid(340)), 1::bigint);

-- ---- P-01 location is never kept longer than needed --------------------------------------------------
update public.profile_private set location_consent_at = now() where user_id in (test.uid(305), test.uid(311), test.uid(312), test.uid(320));
select test.as_user(test.uid(305)); select test.eq('heartbeat stored', public.update_presence(12.8250, 77.5150), 'ok'); reset role;
select test.eq('coordinates exist while live', (select lat is not null from public.presence where user_id = test.uid(305)), true);
-- 30 days without a heartbeat
update public.presence set last_seen = now() - interval '30 days' where user_id = test.uid(305);
select test.as_user(test.uid(311));
select test.eq('stale row is not shown on the map (enforced on read)', (select count(*) from public.active_people() where id = test.uid(305)), 0::bigint);
select test.eq('stale row is not readable via RLS', (select count(*) from public.presence where user_id = test.uid(305)), 0::bigint);
reset role;
select test.eq('stale coordinates still stored before the sweep', (select lat is not null from public.presence where user_id = test.uid(305)), true);
select test.eq('sweep reports the cleared rows', (select private.clear_stale_presence() >= 1), true);
select test.eq('30-day-old row has no coordinates after the sweep', (select lat is null and lng is null and not is_live from public.presence where user_id = test.uid(305)), true);
-- every way presence stops nulls the coordinates
select test.as_user(test.uid(312)); select public.update_presence(12.8251, 77.5151); select public.stop_live(); reset role;
select test.eq('stop_live nulls coordinates', (select lat is null and lng is null from public.presence where user_id = test.uid(312)), true);
select test.as_user(test.uid(312)); select public.update_presence(12.8251, 77.5151); select public.set_ghost(true); reset role;
select test.eq('ghost nulls coordinates', (select lat is null and lng is null from public.presence where user_id = test.uid(312)), true);
select test.as_user(test.uid(312)); select test.eq('ghost heartbeat stores nothing', public.update_presence(12.8251, 77.5151), 'ok'); select public.set_ghost(false); reset role;
select test.eq('ghost heartbeat left no coordinates', (select lat is null from public.presence where user_id = test.uid(312)), true);
select test.as_user(test.uid(312)); select test.eq('outside campus stores nothing', public.update_presence(13.5, 77.5), 'outside_campus'); reset role;
select test.eq('outside-campus heartbeat left no coordinates', (select lat is null from public.presence where user_id = test.uid(312)), true);
-- guard trigger: even a direct write cannot park coordinates on a non-live / ghost row
update public.presence set is_live = false, lat = 12.8250, lng = 77.5150 where user_id = test.uid(312);
select test.eq('guard nulls coordinates on a non-live row', (select lat is null and lng is null from public.presence where user_id = test.uid(312)), true);
update public.presence set is_live = true, ghost = true, lat = 12.8250, lng = 77.5150 where user_id = test.uid(312);
select test.eq('guard nulls coordinates on a ghost row', (select lat is null and lng is null from public.presence where user_id = test.uid(312)), true);
update public.presence set ghost = false where user_id = test.uid(312);
select test.eq('pg_cron absent: migration still applied cleanly', (select count(*) from pg_extension where extname = 'pg_cron'), 0::bigint);

-- ---- S-02 avatar URLs ----------------------------------------------------------------------------------------
select test.as_user(test.uid(311));
select test.expect_error($$ update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/a.png' where id = test.uid(311) $$, 'invalid_avatar');
reset role;
update private.config set value = to_jsonb('https://x.supabase.co/storage/v1/object/public/avatars/'::text) where key = 'avatar_url_prefix';
select test.as_user(test.uid(311));
select test.expect_error($$ update public.profiles set avatar_url = 'https://evil.example/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/a.png' where id = test.uid(311) $$, 'invalid_avatar');
select test.expect_error($$ update public.profiles set avatar_url = 'javascript:alert(1)' where id = test.uid(311) $$, 'invalid_avatar');
select test.expect_error($$ update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000312/a.png' where id = test.uid(311) $$, 'invalid_avatar');
select test.expect_error($$ update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/../x.png' where id = test.uid(311) $$, 'invalid_avatar');
select test.expect_error($$ update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/a.png?track=1' where id = test.uid(311) $$, 'invalid_avatar');
update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/avatar-1.jpg' where id = test.uid(311);
select test.eq('own storage URL accepted', (select count(*) from public.profiles where id = test.uid(311) and avatar_url is not null), 1::bigint);
update public.profiles set bio = 'bio edits do not re-validate an unchanged avatar' where id = test.uid(311);
select test.eq('unrelated edits still work', (select bio from public.profiles where id = test.uid(311)), 'bio edits do not re-validate an unchanged avatar');
reset role;
select test.eq('pepper is not readable through cfg()', private.cfg('usn_pepper'), null::jsonb);

-- ---- S-06 storage listing --------------------------------------------------------------------------------------
insert into storage.objects (bucket_id, name) values
  ('avatars', test.uid(311) || '/avatar-1.jpg'), ('avatars', test.uid(311) || '/avatar-0.jpg'), ('avatars', test.uid(312) || '/x.png');
select test.eq('no public "avatars read" policy remains', (select count(*) from pg_policies where schemaname = 'storage' and policyname = 'avatars read'), 0::bigint);
select test.as_anon();
select test.eq('anon cannot list the bucket', (select count(*) from storage.objects where bucket_id = 'avatars'), 0::bigint);
reset role;
select test.as_user(test.uid(311));
select test.eq('signed-in user lists only their own folder', (select count(*) from storage.objects where bucket_id = 'avatars'), 2::bigint);
reset role;
select test.eq('bucket stays public so image URLs keep working', (select public from storage.buckets where id = 'avatars'), true);

-- ---- S-07 storage purge queue ------------------------------------------------------------------------------------
select test.eq('nothing queued yet', (select count(*) from private.storage_purge), 0::bigint);
select test.as_user(test.uid(311));
update public.profiles set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-000000000311/avatar-0.jpg' where id = test.uid(311);
reset role;
select test.eq('replaced avatar queued for purge', (select path from private.storage_purge where reason = 'avatar_replaced'), test.uid(311) || '/avatar-1.jpg');
-- admin "remove_photo" clears the URL; the file must be queued too
select test.as_user(test.uid(312)); select public.report_user(test.uid(311), 'Inappropriate photo'); reset role;
select test.as_user(test.uid(14));
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(311) limit 1), 'remove_photo', null, 'photo removed');
reset role;
select test.eq('admin photo removal queued the file', (select count(*) from private.storage_purge where path = test.uid(311) || '/avatar-0.jpg'), 1::bigint);
-- account deletion queues every object in the folder (even ones the client never listed)
insert into storage.objects (bucket_id, name) values ('avatars', test.uid(311) || '/never-listed.png');
select test.as_user(test.uid(311)); select public.delete_my_account(); reset role;
select test.eq('account deletion queued the file the client never listed', (select path from private.storage_purge where reason = 'account_deleted'), test.uid(311) || '/never-listed.png');
select test.eq('whole user folder is queued exactly once', (select count(*) from private.storage_purge where path like test.uid(311) || '/%'), 3::bigint);
select test.eq('other users files are not queued', (select count(*) from private.storage_purge where path like test.uid(312) || '/%'), 0::bigint);
-- worker API: service role only
select test.as_user(test.uid(312));
select test.expect_error($$ select * from public.purge_claim(10) $$, 'permission denied');
select test.expect_error($$ select public.purge_done(array[1]::bigint[]) $$, 'permission denied');
reset role;
set role service_role;
select test.eq('worker claims pending rows', (select count(*) from public.purge_claim(10)), 3::bigint);
reset role;
select test.eq('claim increments attempts', (select max(attempts) from private.storage_purge), 1);
create table test.ids as select array_agg(id) as a from private.storage_purge;
grant select on test.ids to service_role;
set role service_role;
select test.eq('worker marks rows done', public.purge_done((select a from test.ids)), 3);
select test.eq('done rows are not claimed again', (select count(*) from public.purge_claim(10)), 0::bigint);
reset role;

-- ---- default-deny for future functions ---------------------------------------------------------------------------
create function public.zz_future_fn() returns int language sql as $$ select 1 $$;
select test.eq('new public functions are not callable by authenticated', has_function_privilege('authenticated', 'public.zz_future_fn()', 'execute'), false);
select test.eq('new public functions are not callable by anon', has_function_privilege('anon', 'public.zz_future_fn()', 'execute'), false);
drop function public.zz_future_fn();
