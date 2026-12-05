-- Creates TWO confirmed throw-away students (e2e.a / e2e.b on the first allowed email domain) for a real-browser rehearsal.
-- No service-role key needed: run it in the Supabase dashboard SQL editor. The last row of the result holds the shared password.
-- Always run supabase/verify/e2e_cleanup.sql afterwards. Passwords are random per run and only exist as bcrypt hashes in the database.
do $$
declare d text := private.cfg('allowed_email_domains') ->> 0; pw text := 'Vybes-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10) || '-Aa1';
        u record; uid uuid;
begin
  if d is null then raise exception 'no allowed email domain configured; set it first'; end if;
  perform private.import_usn_roster('[{"usn":"1DS99CS901"},{"usn":"1DS99CS902"}]'::jsonb, 'e2e');
  for u in select * from (values ('a','1DS99CS901','E2E Alpha','CSE'),('b','1DS99CS902','E2E Bravo','ECE')) t(k,usn,nm,br) loop
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'e2e.' || u.k || '@' || d, extensions.crypt(pw, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}', jsonb_build_object('usn', u.usn, 'full_name', u.nm, 'branch', u.br, 'course', 'B.E.', 'year', 2, 'age', 20, 'accepted_terms', 'true'),
            now(), now(), '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, 'e2e.' || u.k || '@' || d, 'email', jsonb_build_object('sub', uid::text, 'email', 'e2e.' || u.k || '@' || d, 'email_verified', true), now(), now(), now());
  end loop;
  perform set_config('vl.e2e_pw', pw, false);
  create temp table if not exists e2e_out (line text);
  truncate e2e_out;
  insert into e2e_out values ('emails: e2e.a@' || d || ' and e2e.b@' || d), ('password: ' || pw);
end $$;
select line from e2e_out;
