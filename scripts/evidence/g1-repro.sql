-- Group 1 repro: the SAME script runs against the init-only schema ("before") and the fully migrated schema ("after").
-- Output lines are "<finding> | <check> => <result>". Driver: scripts/evidence/run.sh
\set ON_ERROR_STOP 0
set client_min_messages = notice;
create schema ev;
grant usage on schema ev to public;
alter default privileges in schema ev grant execute on functions to public, anon, authenticated, service_role;
create function ev.say(t text) returns void language plpgsql as $$ begin raise notice '%', t; end $$;
create function ev.try(lbl text, q text) returns void language plpgsql as $$
declare n bigint;
begin
  begin execute q; get diagnostics n = row_count; raise notice '% => OK (rows=%)', lbl, n;
  exception when others then raise notice '% => ERR [%]', lbl, sqlerrm; end;
end $$;
create function ev.val(lbl text, q text) returns void language plpgsql as $$
declare r text;
begin
  begin execute q into r; raise notice '% => %', lbl, coalesce(r, 'NULL');
  exception when others then raise notice '% => ERR [%]', lbl, sqlerrm; end;
end $$;
create function ev.mk(n int, p_email text, p_usn text, p_name text) returns void language plpgsql as $$
begin
  insert into auth.users (id, email, raw_user_meta_data) values (
    ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, p_email,
    jsonb_build_object('usn', p_usn, 'full_name', p_name, 'branch', 'CSE', 'course', 'B.E.', 'year', 2, 'age', 20, 'accepted_terms', true));
end $$;
create function ev.u(n int) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

-- the "after" schema verifies USNs against a roster by default; the "before" schema has no such setting
update private.config set value = '"self_declared"' where key = 'usn_verification';
select ev.mk(1, 'admin@college.edu', '1MS21CS001', 'Admin');
select ev.mk(2, 'victim@college.edu', '1MS21CS002', 'Victim');
select ev.mk(3, 'bad@college.edu', '1MS21CS003', 'Bad Actor');
select ev.mk(4, 'peer@college.edu', '1MS21CS004', 'Peer');
insert into private.admins (user_id) values (ev.u(1));
update public.profile_private set location_consent_at = now();

-- ---- Sa-01: ban evasion by delete + re-signup ---------------------------------------------------
select set_config('request.jwt.claim.sub', ev.u(2)::text, false); set role authenticated;
select public.report_user(ev.u(3), 'Stalking people around the library');
reset role;
select set_config('request.jwt.claim.sub', ev.u(1)::text, false); set role authenticated;
select public.admin_act((select id from public.admin_reports('open') limit 1), 'ban', null, 'stalking');
reset role;
select set_config('request.jwt.claim.sub', ev.u(3)::text, false); set role authenticated;
select public.delete_my_account();
reset role;
select ev.try('Sa-01 | banned user signs up again, same USN, new mailbox', $$ select ev.mk(5, 'fresh-mailbox@college.edu', '1MS21CS003', 'Bad Actor Again') $$);
select ev.val('Sa-01 | profiles for that USN after re-signup', $$ select count(*) from public.profiles where id = ev.u(5) $$);
select ev.val('Sa-01 | evidence of the report still held after account deletion', $$ select case when to_regclass('private.report_evidence') is null then '0 (no such table)' else (select count(*)::text from private.report_evidence) end $$);

-- ---- Sa-04: a suspended user can still act ------------------------------------------------------
select ev.mk(6, 'sus@college.edu', '1MS21CS006', 'Suspended');
select set_config('request.jwt.claim.sub', ev.u(4)::text, false); set role authenticated;
select public.report_user(ev.u(6), 'Abusive comments');
reset role;
select set_config('request.jwt.claim.sub', ev.u(1)::text, false); set role authenticated;
select public.admin_act((select id from public.admin_reports('open') where reported_id = ev.u(6) limit 1), 'suspend', 7, 'abuse');
reset role;
select set_config('request.jwt.claim.sub', ev.u(6)::text, false); set role authenticated;
select ev.try('Sa-04 | suspended user edits own bio', $$ update public.profiles set bio = 'still posting' where id = ev.u(6) $$);
select ev.try('Sa-04 | suspended user files a report', $$ select public.report_user(ev.u(4), 'retaliation') $$);
select ev.try('Sa-04 | suspended user reads connection contacts', $$ select public.get_connection_contacts(ev.u(4)) $$);
reset role;
select ev.val('Sa-04 | bio actually changed', $$ select coalesce(bio, 'NULL') from public.profiles where id = ev.u(6) $$);

-- ---- S-04: USN is only self-declared --------------------------------------------------------------
update private.config set value = '"roster"' where key = 'usn_verification';   -- no-op on the "before" schema
select ev.try('S-04 | stranger signs up with a USN nobody verified', $$ select ev.mk(7, 'anyone@college.edu', '1MS21CS777', 'Impostor') $$);
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- ---- S-03: anonymous USN oracle ---------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', false); set role anon;
select ev.try('S-03 | anonymous call to usn_available', $$ select public.usn_available('1MS21CS002') $$);
reset role;

-- ---- S-08: empty domain list --------------------------------------------------------------------------
update private.config set value = '[]'::jsonb where key = 'allowed_email_domains';
select ev.try('S-08 | sign-up with an empty domain allow-list', $$ select ev.mk(8, 'whoever@gmail.com', '1MS21CS008', 'Anyone') $$);
update private.config set value = '["college.edu"]'::jsonb where key = 'allowed_email_domains';

-- ---- S-02: avatar_url can point anywhere ------------------------------------------------------------------
do $$ begin
  if exists (select 1 from private.config where key = 'avatar_url_prefix') then
    update private.config set value = to_jsonb('https://x.supabase.co/storage/v1/object/public/avatars/'::text) where key = 'avatar_url_prefix';
  end if;
end $$;
select set_config('request.jwt.claim.sub', ev.u(4)::text, false); set role authenticated;
select ev.try('S-02 | avatar_url = tracking pixel on another host', $$ update public.profiles set avatar_url = 'https://evil.example/pixel.png' where id = ev.u(4) $$);
reset role;
select ev.val('S-02 | stored avatar_url', $$ select coalesce(avatar_url, 'NULL') from public.profiles where id = ev.u(4) $$);

-- ---- S-06: anyone can list the avatars bucket ------------------------------------------------------------------
insert into storage.objects (bucket_id, name) values ('avatars', ev.u(4)::text || '/a.png'), ('avatars', ev.u(2)::text || '/b.png');
select set_config('request.jwt.claim.sub', '', false); set role anon;
select ev.val('S-06 | objects listed by an anonymous client', $$ select count(*) from storage.objects where bucket_id = 'avatars' $$);
reset role;
select set_config('request.jwt.claim.sub', ev.u(4)::text, false); set role authenticated;
select ev.val('S-06 | objects listed by a signed-in client', $$ select count(*) from storage.objects where bucket_id = 'avatars' $$);
reset role;

-- ---- S-07: files outlive the account ---------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', ev.u(4)::text, false); set role authenticated;
select public.delete_my_account();
reset role;
select ev.val('S-07 | files of the deleted account queued for removal from Storage', $$ select case when to_regclass('private.storage_purge') is null then '0 (no queue exists)' else (select count(*)::text from private.storage_purge where path like ev.u(4)::text || '/%') end $$);

-- ---- P-01: coordinates kept long after the person left -------------------------------------------------------------
select ev.mk(10, 'live10@college.edu', '1MS21CS010', 'Stale Walker');
select ev.mk(11, 'live11@college.edu', '1MS21CS011', 'Active Sweeper');
update public.profile_private set location_consent_at = now() where user_id in (ev.u(10), ev.u(11));
select set_config('request.jwt.claim.sub', ev.u(10)::text, false); set role authenticated;
select public.update_presence(12.8250, 77.5150);
reset role;
update public.presence set last_seen = now() - interval '30 days' where user_id = ev.u(10);
select ev.val('P-01 | coordinates of a 30-day-old row before any heartbeats by others', $$ select coalesce(lat::text || ',' || lng::text, 'NULL') from public.presence where user_id = ev.u(10) $$);
select set_config('request.jwt.claim.sub', ev.u(11)::text, false); set role authenticated;
do $$ begin for i in 1..1000 loop perform public.update_presence(12.8251, 77.5151); end loop; end $$;
reset role;
select ev.val('P-01 | same row after 1,000 heartbeats by another student (no pg_cron in this harness)', $$ select coalesce(lat::text || ',' || lng::text, 'NULL') from public.presence where user_id = ev.u(10) $$);
update public.presence set is_live = false, lat = 12.8250, lng = 77.5150 where user_id = ev.u(11);
select ev.val('P-01 | direct write leaves coordinates on a NOT-live row', $$ select coalesce(lat::text || ',' || lng::text, 'NULL') from public.presence where user_id = ev.u(11) $$);
