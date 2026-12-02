-- =======================================================================
-- GROUP 3 regression tests (migration 20261113000000). Runs after tests.sql + g1.sql + g2.sql on the same database.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';

select test.mkuser(600, 's600@college.edu', '1MS21CS600', 'Ana Sender');
select test.mkuser(601, 's601@college.edu', '1MS21CS601', 'Ben Receiver');
select test.mkuser(602, 's602@college.edu', '1MS21CS602', 'Cy Stranger');
select test.mkuser(603, 's603@college.edu', '1MS21CS603', 'Di Deleted');
insert into public.connections (requester_id, receiver_id, status) values (test.uid(600), test.uid(601), 'accepted');
update public.presence set last_seen = now() - interval '1 hour' where false;

-- ---- S-05: cfg() serves only allow-listed keys; secrets only through cfg_secret() -------------------------------------------------
insert into private.config (key, value) values ('zz_unlisted', '"x"'::jsonb);
select test.eq('an unlisted key is not served by cfg()', private.cfg('zz_unlisted'), null::jsonb);
select test.eq('the pepper is not served by cfg()', private.cfg('usn_pepper'), null::jsonb);
select test.eq('every real (non-secret) config key IS served by cfg(): the allow-list has not drifted',
  (select coalesce(array_agg(c.key order by c.key), '{}') from private.config c where c.key not in ('usn_pepper', 'zz_unlisted') and private.cfg(c.key) is null),
  '{}'::text[]);
select test.eq('cfg_secret serves the pepper', private.cfg_secret('usn_pepper') is not null, true);
select test.eq('cfg_secret serves nothing else', private.cfg_secret('usn_regex'), null::jsonb);
delete from private.config where key = 'zz_unlisted';
select test.as_user(test.uid(600));
-- cfg() stays callable (invoker-rights triggers use it) but, with the allow-list, serves nothing secret even to an app role
select test.eq('as an app role: pepper via cfg() is null', private.cfg('usn_pepper'), null::jsonb);
select test.expect_error($$ select private.cfg_secret('usn_pepper') $$, 'permission denied');
reset role;

-- ---- R-02: a receiver who disappears between the check and the insert gives the friendly error, not a raw FK message -------------
create function test.vanish() returns trigger language plpgsql as $$
begin delete from auth.users where id = new.receiver_id; return new; end $$;
create trigger zz_vanish before insert on public.connections for each row execute function test.vanish();
select test.as_user(test.uid(602));
select test.expect_error($$ select public.send_request(test.uid(603)) $$, 'unavailable');
reset role;
drop trigger zz_vanish on public.connections;
select test.eq('and no half-written rows are left behind', (select count(*) from public.connections where requester_id = test.uid(602) or receiver_id = test.uid(602)), 0::bigint);

-- ---- R-05 / P-05: pruning ---------------------------------------------------------------------------------------------------
insert into private.request_log (user_id, created_at) values (test.uid(600), now() - interval '3 days'), (test.uid(600), now() - interval '30 minutes');
insert into public.messages (connection_id, sender_id, body, created_at)
  select c.id, test.uid(600), 'old message', now() - interval '400 days' from public.connections c where c.requester_id = test.uid(600)
  union all select c.id, test.uid(600), 'recent message', now() - interval '10 days' from public.connections c where c.requester_id = test.uid(600);
select private.prune_expired();
select test.eq('request_log older than 2 days is pruned, recent kept', (select count(*) from private.request_log where user_id = test.uid(600)), 1::bigint);
select test.eq('chat older than the retention period is pruned', (select count(*) from public.messages where body = 'old message'), 0::bigint);
select test.eq('recent chat is kept', (select count(*) from public.messages where body = 'recent message'), 1::bigint);
update private.config set value = 'null'::jsonb where key = 'chat_retention_days';
insert into public.messages (connection_id, sender_id, body, created_at)
  select c.id, test.uid(600), 'ancient but kept', now() - interval '900 days' from public.connections c where c.requester_id = test.uid(600);
select private.prune_expired();
select test.eq('retention null = keep until account deletion', (select count(*) from public.messages where body = 'ancient but kept'), 1::bigint);
update private.config set value = '0'::jsonb where key = 'chat_retention_days';
select private.prune_expired();
select test.eq('retention 0 is treated as off, never as delete-everything', (select count(*) from public.messages where body in ('ancient but kept', 'recent message')), 2::bigint);
update private.config set value = '365'::jsonb where key = 'chat_retention_days';
delete from public.messages where body = 'ancient but kept';

-- ---- Sa-06: control / bidi / zero-width characters ---------------------------------------------------------------------------------
select test.eq('clean_text strips bidi override, zero-width and C0/C1 controls',
  private.clean_text(E'a\u202Eb\u200Bc\u0007d\u0085e\u2066f\u2069g\uFEFFh\u00ADi', false), 'abcdefghi');
select test.eq('names: newline / tab become one space, line separators too', private.clean_text(E'a\nb\tc\u2028d', false), 'a b c d');
select test.eq('free text keeps newline and tab, drops CR', private.clean_text(E'a\r\nb\tc', true), E'a\nb\tc');
select test.eq('ordinary text, emoji and Indic scripts are untouched', private.clean_text('Ananya 🎉 ಕನ್ನಡ हिन्दी', false), 'Ananya 🎉 ಕನ್ನಡ हिन्दी');
select test.eq('a ZWJ-free emoji sequence is untouched', private.clean_text('👍🏽', false), '👍🏽');
select test.as_user(test.uid(600));
update public.profiles set full_name = E'Ana\u202Eya\u200B  Kul\u0007karni', bio = E'line1\r\nline\u202E2' where id = test.uid(600);
select test.eq('a profile name is cleaned and whitespace-collapsed', (select full_name from public.profiles where id = test.uid(600)), 'Anaya Kulkarni');
select test.eq('a bio is cleaned, newline kept', (select bio from public.profiles where id = test.uid(600)), E'line1\nline2');
select test.eq('a message is cleaned', (select body from public.send_message(test.uid(601), E'hi\u202E there\u200B')), 'hi there');
select test.expect_error($$ select public.send_message(test.uid(601), E'\u200B\u202E  \u2060') $$, 'invalid_message');
reset role;
insert into public.messages (connection_id, sender_id, body) select c.id, test.uid(600), E'x\u202Ey' from public.connections c where c.requester_id = test.uid(600);
select test.eq('direct inserts (admin, import, dashboard) are cleaned too', (select count(*) from public.messages where body = 'xy'), 1::bigint);

-- ---- Sa-05: movement plausibility --------------------------------------------------------------------------------------------------
select test.mkuser(610, 's610@college.edu', '1MS21CS610', 'Mover Plausible');
select test.mkuser(611, 's611@college.edu', '1MS21CS611', 'Teleporter');
select test.mkuser(612, 's612@college.edu', '1MS21CS612', 'Viewer Stranger');
select test.mkuser(613, 's613@college.edu', '1MS21CS613', 'Viewer Friend');
insert into public.connections (requester_id, receiver_id, status) values (test.uid(611), test.uid(613), 'accepted');
select test.as_user(test.uid(610)); select public.record_location_consent(); reset role;
select test.as_user(test.uid(611)); select public.record_location_consent(); reset role;
select test.as_user(test.uid(612)); select public.record_location_consent(); reset role;
select test.eq('distance_m: 0.001 degree of latitude is about 111 m', round(private.distance_m(12.825, 77.515, 12.826, 77.515))::int, 111);

-- walking pace: ~230 m in 100 s = 2.3 m/s -> fine
select test.as_user(test.uid(610)); select public.update_presence(12.8250, 77.5150); reset role;
update public.presence set last_seen = now() - interval '100 seconds' where user_id = test.uid(610);
select test.as_user(test.uid(610)); select test.eq('walking 230 m in 100 s is accepted', public.update_presence(12.8265, 77.5165), 'ok'); reset role;
select test.eq('...and not flagged', (select unverified_until is null from public.presence where user_id = test.uid(610)), true);

-- GPS noise: 100 m in the same second is under the minimum jump
select test.as_user(test.uid(611)); select public.update_presence(12.8250, 77.5150); reset role;
select test.as_user(test.uid(611)); select public.update_presence(12.8259, 77.5150); reset role;
select test.eq('a 100 m wobble is noise, not a teleport', (select unverified_until is null from public.presence where user_id = test.uid(611)), true);

-- teleport: 230 m within a second
select test.as_user(test.uid(611)); select test.eq('the update itself is still accepted', public.update_presence(12.8271, 77.5171), 'ok'); reset role;
select test.eq('a 280 m jump in a second flags the location unverified', (select unverified_until > now() from public.presence where user_id = test.uid(611)), true);
select test.as_user(test.uid(612));
select test.eq('a stranger no longer sees the unverified person', (test.pins()->'pins') @> jsonb_build_array(jsonb_build_object('id', test.uid(611))), false);
reset role;
select test.as_user(test.uid(613));
select test.eq('a connection still sees them (exact)', (test.pins()->'pins') @> jsonb_build_array(jsonb_build_object('id', test.uid(611), 'lat', 12.8271)), true);
reset role;
update public.presence set unverified_until = now() - interval '1 second' where user_id = test.uid(611);
select test.as_user(test.uid(612));
select test.eq('after the window the stranger sees them again', (test.pins()->'pins') @> jsonb_build_array(jsonb_build_object('id', test.uid(611))), true);
reset role;
-- a long gap since the previous heartbeat is not judged (phone was off)
update public.presence set last_seen = now() - interval '20 minutes' where user_id = test.uid(611);
select test.as_user(test.uid(611)); select public.update_presence(12.8250, 77.5150); reset role;
select test.eq('a 20-minute gap is not a teleport', (select unverified_until is null or unverified_until <= now() from public.presence where user_id = test.uid(611)), true);
-- the flag survives normal heartbeats until it expires
select test.as_user(test.uid(611)); select public.update_presence(12.8281, 77.5191); reset role;   -- outside campus: row cleared, not judged
select test.eq('outside the campus the coordinates are cleared', (select lat is null from public.presence where user_id = test.uid(611)), true);

-- ---- S-05 Vault: the pepper can move to Vault without changing a single hash ---------------------------------------------------------
select test.eq('without Vault the helper says so', private.move_pepper_to_vault(), 'vault_unavailable');
create schema vault;
create table vault.secrets (id uuid default gen_random_uuid(), name text, secret text, description text);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text default null, new_description text default '', new_key_id uuid default null) returns uuid language sql as  -- same signature as the real Vault
  $$ insert into vault.secrets (name, secret, description) values (new_name, new_secret, new_description) returning id $$;
create temp table h as select private.usn_hash('1MS21CS600') as before_hash, (select value #>> '{}' from private.config where key = 'usn_pepper') as pepper;
select test.eq('pepper moved', private.move_pepper_to_vault(), 'moved');
select test.eq('pepper row is gone from the config table', (select count(*) from private.config where key = 'usn_pepper'), 0::bigint);
select test.eq('hashes are unchanged after the move', private.usn_hash('1MS21CS600'), (select before_hash from h));
select test.eq('second call is a no-op', private.move_pepper_to_vault(), 'already_moved');
-- put everything back for any later test files
insert into private.config (key, value) select 'usn_pepper', to_jsonb(pepper) from h;
delete from vault.secrets;
drop schema vault cascade;
select test.eq('after cleanup the table fallback works again', private.usn_hash('1MS21CS600'), (select before_hash from h));

-- ---- D-02: health() -------------------------------------------------------------------------------------------------------------------
select test.as_anon();
select test.eq('anon can call health()', (public.health() ->> 'ok')::boolean, true);
select test.eq('health() exposes nothing but ok and time', (select array_agg(k order by k) from jsonb_object_keys(public.health()) k), array['ok', 'time']);
reset role;

do $$ begin raise notice 'ok - GROUP 3 SQL TESTS PASSED'; end $$;
