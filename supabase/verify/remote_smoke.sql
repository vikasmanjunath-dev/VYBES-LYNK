-- End-to-end smoke test of the deployed RPCs, run in ONE transaction that always rolls back (nothing is kept).
-- Works from psql and from the Supabase dashboard SQL editor. EXPECTED RESULT is an error whose message starts with
-- "SMOKE_RESULT at a:block: SMOKE_OK" followed by counts. Any other text names the step that failed.
-- It temporarily sets usn_verification to self_declared inside the transaction so two throw-away users can sign up.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); step text := 'init'; res text := ''; v uuid; n int; j jsonb;
begin
  step := 'config';
  update private.config set value = '"self_declared"'::jsonb where key = 'usn_verification';
  step := 'signup';
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
   (a, 'a@' || (private.cfg('allowed_email_domains') ->> 0), '{"usn":"1DS21CS001","full_name":"Smoke Alpha","branch":"CSE","course":"BE","year":3,"age":20,"accepted_terms":"true"}', 'authenticated', 'authenticated'),
   (b, 'b@' || (private.cfg('allowed_email_domains') ->> 0), '{"usn":"1DS21CS002","full_name":"Smoke Bravo","branch":"ECE","course":"BE","year":2,"age":19,"accepted_terms":"true"}', 'authenticated', 'authenticated');
  select count(*) into n from public.profiles where id in (a, b); res := res || 'profiles=' || n || ' ';
  step := 'a:consent+presence';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.record_location_consent();
  res := res || 'presence=' || public.update_presence(((private.cfg('campus_bounds') ->> 'south')::float8 + (private.cfg('campus_bounds') ->> 'north')::float8) / 2,
                                                      ((private.cfg('campus_bounds') ->> 'west')::float8 + (private.cfg('campus_bounds') ->> 'east')::float8) / 2) || ' ';
  step := 'a:send_request';
  perform public.send_request(b);
  reset role;
  step := 'b:respond';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select id into v from public.connections limit 1;
  perform public.respond_request(v, true);
  step := 'b:message';
  perform public.send_message(a, 'hello there');
  reset role;
  step := 'a:react+search';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select id into v from public.messages limit 1;
  perform public.react_message(v, 'love');
  select count(*) into n from public.chat_reactions(b); res := res || 'reactions=' || n || ' ';
  select count(*) into n from public.search_people('Smoke'); res := res || 'search=' || n || ' ';
  step := 'a:board';
  perform public.board_create('notes', 'Thermo notes unit 2', 'details', '', 'Physics', null, 7);
  select count(*) into n from public.board_list(); res := res || 'board=' || n || ' ';
  step := 'a:circle';
  perform public.circle_create('Smoke Circle', 'x', 'tech');
  select count(*) into n from public.circle_list(); res := res || 'circles=' || n || ' ';
  step := 'a:event';
  perform public.event_create('Smoke event title', 'tech', now() + interval '2 days');
  select count(*) into n from public.event_list(); res := res || 'events=' || n || ' ';
  step := 'a:teamup';
  perform public.teamup_create('study', 'Smoke study group', 'd', 'Math', 3, 7);
  select count(*) into n from public.teamup_list(); res := res || 'teamups=' || n || ' ';
  step := 'a:export';
  j := public.export_my_data(); select count(*) into n from jsonb_object_keys(j); res := res || 'exportkeys=' || n || ' ';
  step := 'a:block';
  perform public.block_user(b);
  select count(*) into n from public.connections; res := res || 'conn_after_block=' || n || ' ';
  reset role;
  raise exception 'SMOKE_OK %', res;
exception when others then
  raise exception 'SMOKE_RESULT at %: %', step, sqlerrm;
end $$;
