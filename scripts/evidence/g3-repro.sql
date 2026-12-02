-- Group 3 repro: the SAME script runs against the init-only schema ("before") and the fully migrated schema ("after").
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

update private.config set value = '"self_declared"' where key = 'usn_verification';
select ev.mk(1, 'a@college.edu', '1MS21CS001', 'Ana Sender');
select ev.mk(2, 'b@college.edu', '1MS21CS002', 'Ben Receiver');
select ev.mk(3, 'c@college.edu', '1MS21CS003', 'Cy Stranger');
select ev.mk(4, 'd@college.edu', '1MS21CS004', 'Di Deleted');
select ev.mk(5, 'e@college.edu', '1MS21CS005', 'Teleporter');
update public.profile_private set location_consent_at = now(), visibility = 'everyone';
insert into public.connections (requester_id, receiver_id, status) values (ev.u(1), ev.u(2), 'accepted');

-- ---- R-02 ---------------------------------------------------------------------------------------
create function ev.vanish() returns trigger language plpgsql as $$ begin delete from auth.users where id = new.receiver_id; return new; end $$;
create trigger zz_vanish before insert on public.connections for each row execute function ev.vanish();
select set_config('request.jwt.claim.sub', ev.u(3)::text, false); set role authenticated;
select ev.try('R-02 | send_request while the receiver is deleted by a concurrent transaction', $q$ select public.send_request(ev.u(4)) $q$);
reset role;
drop trigger zz_vanish on public.connections;

-- ---- Sa-06 --------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', ev.u(1)::text, false); set role authenticated;
update public.profiles set full_name = E'Ana\u202Eya\u200B  Kul\u0007karni' where id = ev.u(1);
select ev.val('Sa-06 | stored display name after sending name with a bidi override + zero-width + BEL', $q$ select 'chars=' || char_length(full_name) || ' clean=' || (full_name = 'Anaya Kulkarni') from public.profiles where id = ev.u(1) $q$);
select ev.val('Sa-06 | stored chat body after sending text with bidi override + zero-width', $q$ select 'chars=' || char_length(body) || ' clean=' || (body = 'hi there') from public.send_message(ev.u(2), E'hi\u202E there\u200B') $q$);
select ev.try('Sa-06 | message made only of invisible characters', $q$ select public.send_message(ev.u(2), E'\u200B\u202E \u2060') $q$);
reset role;

-- ---- S-05 ---------------------------------------------------------------------------------------
insert into private.config (key, value) values ('zz_unlisted', '"x"'::jsonb);
select ev.val('S-05 | private.cfg() serves a key that is not on the allow-list', $q$ select (private.cfg('zz_unlisted') is not null)::text $q$);
select ev.val('S-05 | private.cfg() serves the USN pepper', $q$ select (private.cfg('usn_pepper') is not null)::text $q$);
select ev.val('S-05 | the pepper can be moved to Vault', $q$ select private.move_pepper_to_vault() $q$);

-- ---- Sa-05 --------------------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', ev.u(5)::text, false); set role authenticated;
select public.update_presence(12.8250, 77.5150);
select public.update_presence(12.8271, 77.5171);   -- ~280 m in the same second
reset role;
select set_config('request.jwt.claim.sub', ev.u(3)::text, false); set role authenticated;
select ev.val('Sa-05 | a stranger sees a person who jumped 280 m within a second', $q$ select (count(*) > 0)::text from public.active_people() where id = ev.u(5) $q$);
reset role;
select ev.val('Sa-05 | the jump is recorded as unverified', $q$ select (unverified_until > now())::text from public.presence where user_id = ev.u(5) $q$);

-- ---- R-05 / P-05 --------------------------------------------------------------------------------
insert into private.request_log (user_id, created_at) values (ev.u(1), now() - interval '5 days'), (ev.u(1), now() - interval '5 days');
insert into public.messages (connection_id, sender_id, body, created_at)
  select c.id, ev.u(1), 'very old', now() - interval '500 days' from public.connections c where c.requester_id = ev.u(1);
select ev.try('R-05 / P-05 | housekeeping job runs', $q$ select private.prune_expired() $q$);
select ev.val('R-05 | request_log rows older than 2 days after the job', $q$ select count(*)::text from private.request_log where created_at < now() - interval '2 days' $q$);
select ev.val('P-05 | chat messages older than 12 months after the job', $q$ select count(*)::text from public.messages where created_at < now() - interval '400 days' $q$);
