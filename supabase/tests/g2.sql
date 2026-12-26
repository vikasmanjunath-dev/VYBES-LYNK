-- =======================================================================
-- GROUP 2 regression tests (migrations 20261112000000 / 20261112000100)
-- Runs after tests.sql + g1.sql on the same database.
-- =======================================================================
\set ON_ERROR_STOP 1
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
set client_min_messages = notice;
update private.config set value = '"self_declared"' where key = 'usn_verification';

-- the audited (init) implementation, kept here as the reference for the differential test
create function test.active_people_old()
returns table (id uuid, lat double precision, lng double precision, last_seen timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, pr.lat, pr.lng, pr.last_seen
    from public.presence pr
    join public.profiles p on p.id = pr.user_id
   where auth.uid() is not null
     and not private.is_restricted(auth.uid())
     and pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null
     and pr.last_seen > now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
     and (p.id = auth.uid() or (not private.is_blocked_pair(auth.uid(), p.id)
                                and not private.is_restricted(p.id)
                                and private.can_see_on_map(auth.uid(), p.id)))
$$;
grant execute on function test.active_people_old() to public;

create function test.pins(p_since timestamptz default null) returns jsonb language sql as $$ select public.active_pins(p_since)::jsonb $$;
grant execute on function test.pins(timestamptz) to public;

-- ---- fixture: 60 students with every awkward combination --------------------------------------
do $$
declare i int;
begin
  for i in 401..460 loop
    perform test.mkuser(i, 'd' || i || '@college.edu', '1MS21CS' || lpad(i::text, 3, '0'), 'Diff ' || i);
  end loop;
end $$;
-- visibility: every third person is connections-only
update public.profile_private set visibility = 'connections' where (right(user_id::text, 3)::int) between 401 and 460 and right(user_id::text, 3)::int % 3 = 0;
-- presence mix: live inside campus; every 7th ghost; every 11th stale; every 13th stopped; every 4th never live
update public.presence set is_live = true, lat = 12.8250 + (right(user_id::text, 3)::int % 10) * 0.00013, lng = 77.5150 + (right(user_id::text, 3)::int % 7) * 0.00017, last_seen = now()
 where right(user_id::text, 3)::int between 401 and 460 and right(user_id::text, 3)::int % 4 <> 0;
update public.presence set ghost = true where right(user_id::text, 3)::int between 401 and 460 and right(user_id::text, 3)::int % 7 = 0;
update public.presence set last_seen = now() - interval '10 minutes' where right(user_id::text, 3)::int between 401 and 460 and right(user_id::text, 3)::int % 11 = 0;
update public.presence set is_live = false where right(user_id::text, 3)::int between 401 and 460 and right(user_id::text, 3)::int % 13 = 0;
-- connections (accepted + pending), blocks, sanctions
insert into public.connections (requester_id, receiver_id, status)
select test.uid(i), test.uid(i + 1), case when i % 10 = 0 then 'pending' else 'accepted' end from generate_series(401, 458) i where i % 5 = 0
on conflict do nothing;
insert into public.connections (requester_id, receiver_id, status)
select test.uid(i), test.uid(i + 3), 'accepted' from generate_series(401, 456) i where i % 8 = 0 on conflict do nothing;
insert into public.blocks (blocker_id, blocked_id) select test.uid(i), test.uid(i + 2) from generate_series(401, 457) i where i % 9 = 0 on conflict do nothing;
insert into private.sanctions (user_id, status) values (test.uid(410), 'banned');
insert into private.sanctions (user_id, status, until) values (test.uid(420), 'suspended', now() + interval '1 day');
insert into private.sanctions (user_id, status) values (test.uid(430), 'warned');
-- the fixture bypasses the API on purpose; the trigger-maintained columns still have to be right
select test.eq('presence_guard cleared the ghost rows', (select count(*) from public.presence where ghost and lat is not null), 0::bigint);

-- ---- Pf-01 differential: old per-row implementation vs the set-based one, every viewer ----------
create temp table diff_result (viewer int, only_old int, only_new int, wrong_coords int, wrong_seen int, n_old int);
grant all on diff_result to public;
do $$
declare i int; v_old int; v_new int; v_bad int; v_seen int; v_n int; v_dec int := (private.cfg('map_coarse_decimals') #>> '{}')::int;
begin
  for i in 401..460 loop
    perform test.as_user(test.uid(i));
    select count(*) into v_old from (select id from test.active_people_old() except select id from public.active_people()) x;
    select count(*) into v_new from (select id from public.active_people() except select id from test.active_people_old()) x;
    -- exact for me and my connections, snapped for everyone else
    select count(*) into v_bad from test.active_people_old() o join public.active_people() n using (id)
     where not (case when o.id = test.uid(i) or exists (select 1 from public.connections c where c.status = 'accepted'
                          and ((c.requester_id = test.uid(i) and c.receiver_id = o.id) or (c.receiver_id = test.uid(i) and c.requester_id = o.id)))
                     then n.lat = o.lat and n.lng = o.lng
                     else n.lat = round(o.lat::numeric, v_dec)::float8 and n.lng = round(o.lng::numeric, v_dec)::float8 end);
    select count(*) into v_seen from test.active_people_old() o join public.active_people() n using (id)
     where n.last_seen not in (o.last_seen, date_trunc('minute', o.last_seen));
    select count(*) into v_n from test.active_people_old();
    execute 'reset role';
    insert into diff_result values (i, v_old, v_new, v_bad, v_seen, v_n);
  end loop;
end $$;
select test.eq('differential: no person visible in old but missing in new (60 viewers)', (select sum(only_old) from diff_result), 0::bigint);
select test.eq('differential: no person visible in new but not in old (60 viewers)', (select sum(only_new) from diff_result), 0::bigint);
select test.eq('differential: coordinates exact for me/connections, snapped for others', (select sum(wrong_coords) from diff_result), 0::bigint);
select test.eq('differential: last_seen exact or minute-rounded only', (select sum(wrong_seen) from diff_result), 0::bigint);
select test.eq('differential: fixture is not trivial (some viewers see people, some are hidden from others)',
  (select count(*) filter (where n_old > 0) > 30 and min(n_old) < max(n_old) from diff_result), true);
select test.eq('differential: restricted viewer (banned) sees nothing in both', (select n_old from diff_result where viewer = 410), 0);
select test.as_user(test.uid(410)); select test.eq('banned viewer sees nothing', (select count(*) from public.active_people()), 0::bigint); reset role;
select test.as_user(test.uid(420)); select test.eq('suspended viewer sees nothing', (select count(*) from public.active_people()), 0::bigint); reset role;
select test.as_user(test.uid(401));
select test.eq('banned person is not on anyone''s map', (select count(*) from public.active_people() where id = test.uid(410)), 0::bigint);
select test.eq('suspended person is not on anyone''s map', (select count(*) from public.active_people() where id = test.uid(420)), 0::bigint);
reset role;

-- ---- Sa-02 default + coarse view --------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values (test.uid(470), 'fresh470@college.edu',
  jsonb_build_object('usn', '1MS21CS470', 'full_name', 'Fresh Signup', 'branch', 'CSE', 'course', 'B.E.', 'year', 2, 'age', 20, 'accepted_terms', true));
select test.eq('a new account is visible to connections only', (select visibility from public.profile_private where user_id = test.uid(470)), 'connections');
select test.mkuser(471, 'fresh471@college.edu', '1MS21CS471', 'Stranger Viewer');
select test.mkuser(472, 'fresh472@college.edu', '1MS21CS472', 'Connected Viewer');
update public.profile_private set visibility = 'everyone' where user_id = test.uid(470);
update public.presence set is_live = true, lat = 12.82517, lng = 77.51533, last_seen = now() - interval '37 seconds' where user_id = test.uid(470);
update public.presence set lat = round(lat::numeric, 4), lng = round(lng::numeric, 4) where user_id = test.uid(470);
insert into public.connections (requester_id, receiver_id, status) values (test.uid(472), test.uid(470), 'accepted');
select test.as_user(test.uid(471));
select test.eq('stranger sees the 3-decimal grid cell', (select lat from public.active_people() where id = test.uid(470)), 12.825::float8);
select test.eq('stranger sees minute-rounded last_seen', (select last_seen = date_trunc('minute', last_seen) from public.active_people() where id = test.uid(470)), true);
select test.eq('stranger pin uses the same grid cell', (select (test.pins()->'pins') @> jsonb_build_array(jsonb_build_object('id', test.uid(470), 'lat', 12.825)) ), true);
reset role;
select test.as_user(test.uid(472));
select test.eq('connection sees the exact stored position', (select lat from public.active_people() where id = test.uid(470)), 12.8252::float8);
reset role;
select test.as_user(test.uid(471));
select test.eq('stranger cannot read exact coordinates from the table', (select count(*) from public.presence where user_id = test.uid(470)), 0::bigint);
reset role;
select test.eq('presence is no longer published to Realtime',
  (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'presence'), 0::bigint);

-- ---- Pf-02 active_pins: snapshot, delta, gone ------------------------------------------------
select test.mkuser(480, 'pin480@college.edu', '1MS21CS480', 'Pin Viewer');
select test.mkuser(481, 'pin481@college.edu', '1MS21CS481', 'Pin Mover');
select test.mkuser(482, 'pin482@college.edu', '1MS21CS482', 'Pin Still');
select test.mkuser(483, 'pin483@college.edu', '1MS21CS483', 'Pin Private');
update public.profile_private set visibility = 'connections' where user_id = test.uid(483);
update public.presence set is_live = true, lat = 12.8251, lng = 77.5151, last_seen = now() where user_id in (test.uid(481), test.uid(482), test.uid(483));
update public.presence set changed_at = now() - interval '1 hour' where true;   -- (everyone: older fixtures were stamped seconds ago, inside the 5 s cursor overlap) the trigger stamps changes, so back-date separately
create temp table cur (as_of timestamptz);
grant all on cur to public;
select test.as_user(test.uid(480));
insert into cur select (test.pins()->>'as_of')::timestamptz;
select test.eq('first call is a snapshot', (test.pins()->>'snapshot')::boolean, true);
select test.eq('snapshot has the three visible pins (not the connections-only one)',
  (select count(*) from jsonb_array_elements(test.pins()->'pins') x where x->>'id' in (test.uid(481)::text, test.uid(482)::text, test.uid(483)::text)), 2::bigint);
select test.eq('lean pin: no bio / interests / course / age / created_at keys',
  (select count(*) from jsonb_array_elements(test.pins()->'pins') x, jsonb_object_keys(x) k where k in ('bio', 'interests', 'course', 'age', 'created_at', 'usn', 'email', 'phone')), 0::bigint);
select test.eq('lean pin keys are exactly the display fields',
  (select array_agg(k order by k) from (select distinct k from jsonb_array_elements(test.pins()->'pins') x, jsonb_object_keys(x) k) q),
  array['avatar_url','branch','full_name','id','lat','lng','vibes','year']::text[]);
reset role;
-- 481 moves, 482 stays put (heartbeat only)
select pg_sleep(0.05);
update public.presence set lat = 12.8254, lng = 77.5154, last_seen = now() where user_id = test.uid(481);
update public.presence set last_seen = now() where user_id = test.uid(482);
select test.eq('a heartbeat without movement does not touch changed_at', (select changed_at < now() - interval '30 minutes' from public.presence where user_id = test.uid(482)), true);
select test.eq('movement does', (select changed_at > now() - interval '1 minute' from public.presence where user_id = test.uid(481)), true);
select test.as_user(test.uid(480));
select test.eq('delta is not a snapshot', (test.pins((select as_of from cur))->>'snapshot')::boolean, false);
select test.eq('delta contains the mover',
  (select count(*) from jsonb_array_elements(test.pins((select as_of from cur))->'pins') x where x->>'id' = test.uid(481)::text), 1::bigint);
select test.eq('delta omits the stationary person',
  (select count(*) from jsonb_array_elements(test.pins((select as_of from cur))->'pins') x where x->>'id' = test.uid(482)::text), 0::bigint);
select test.eq('delta is far smaller than the snapshot',
  length((test.pins((select as_of from cur)))::text) < length((test.pins())::text), true);
reset role;
-- 481 stops, 482 goes ghost, 483 (connections-only) stops: viewer must hear about the first two only
update public.presence set is_live = false, last_seen = now() where user_id = test.uid(481);
update public.presence set ghost = true where user_id = test.uid(482);
update public.presence set is_live = false where user_id = test.uid(483);
select test.as_user(test.uid(480));
select test.eq('gone lists the person who stopped', (test.pins((select as_of from cur))->'gone') @> to_jsonb(test.uid(481)::text), true);
select test.eq('gone lists the person who went ghost', (test.pins((select as_of from cur))->'gone') @> to_jsonb(test.uid(482)::text), true);
select test.eq('gone never reveals a connections-only stranger', (test.pins((select as_of from cur))->'gone') @> to_jsonb(test.uid(483)::text), false);
reset role;
-- expiry without any write: last heartbeat older than the window
update public.presence set is_live = true, ghost = false, lat = 12.8251, lng = 77.5151, last_seen = now() - interval '4 minutes' where user_id = test.uid(481);
update public.presence set changed_at = now() - interval '1 hour' where user_id = test.uid(481);
select test.as_user(test.uid(480));
select test.eq('an expired person (no heartbeat) is gone in a delta that spans the expiry',
  (test.pins(now() - interval '2 minutes')->'gone') @> to_jsonb(test.uid(481)::text), true);
select test.eq('an expired person is absent from a snapshot',
  (select count(*) from jsonb_array_elements(test.pins()->'pins') x where x->>'id' = test.uid(481)::text), 0::bigint);
select test.eq('a stale cursor degrades to a snapshot', (test.pins(now() - interval '1 day')->>'snapshot')::boolean, true);
select test.eq('a future cursor degrades to a snapshot', (test.pins(now() + interval '1 day')->>'snapshot')::boolean, true);
select test.eq('active_count equals visible people minus me',
  public.active_count(), ((select count(*) from public.active_people()) - (select count(*) from public.active_people() where id = test.uid(480)))::int);
reset role;
select test.as_anon();
select test.expect_error($$ select public.active_pins() $$, 'permission denied');
reset role;
select test.eq('anon cannot execute active_pins', has_function_privilege('anon', 'public.active_pins(timestamptz)', 'execute'), false);
select test.eq('anon cannot execute active_count', has_function_privilege('anon', 'public.active_count()', 'execute'), false);
select test.eq('map_rows is not callable by API roles', has_function_privilege('authenticated', 'private.map_rows(uuid, timestamptz)', 'execute'), false);

-- ---- Pf-03 -------------------------------------------------------------------------------------
select test.eq('messages(sender_id, created_at desc) index exists', (select count(*) from pg_indexes where indexname = 'messages_sender_idx'), 1::bigint);

-- ---- Sa-03 reports ----------------------------------------------------------------------------
select test.mkuser(490, 'rep490@college.edu', '1MS21CS490', 'Reporter A');
select test.mkuser(491, 'rep491@college.edu', '1MS21CS491', 'Reporter B');
select test.mkuser(492, 'rep492@college.edu', '1MS21CS492', 'Reported');
select test.mkuser(493, 'rep493@college.edu', '1MS21CS493', 'Reported Two');
select test.as_user(test.uid(490));
select public.report_user(test.uid(492), 'Keeps following me around campus', 'stalking');
select test.expect_error($$ select public.report_user(test.uid(492), 'Reporting again to inflate the count', 'harassment') $$, 'already_reported');
select test.expect_error($$ select public.report_user(test.uid(493), 'Something odd here', 'made-up-category') $$, 'invalid_report');
select public.report_user(test.uid(493), 'Rude in chat');
reset role;
select test.as_user(test.uid(491)); select public.report_user(test.uid(492), 'Also bothering me', 'harassment'); reset role;
select test.eq('one open report per reporter and person', (select count(*) from public.reports where reporter_id = test.uid(490) and reported_id = test.uid(492)), 1::bigint);
select test.as_user(test.uid(14));
select test.eq('admin sees 2 distinct reporters', (select distinct_reporters from public.admin_reports('open') where reported_id = test.uid(492) limit 1), 2::bigint);
select test.eq('admin sees the category', (select category from public.admin_reports('open') where reported_id = test.uid(492) and reporter_id = test.uid(490)), 'stalking');
select test.eq('open stalking reports sort first', (select category from public.admin_reports('open') limit 1), 'stalking');
select public.admin_act((select id from public.admin_reports('open') where reported_id = test.uid(492) and reporter_id = test.uid(490)), 'dismiss', null, 'checked');
reset role;
select test.as_user(test.uid(490)); select public.report_user(test.uid(492), 'It happened again today', 'stalking'); reset role;
select test.eq('after a dismissal the person can report again', (select count(*) from public.reports where reporter_id = test.uid(490) and reported_id = test.uid(492)), 2::bigint);
select test.eq('default category is other', (select category from public.reports where reporter_id = test.uid(490) and reported_id = test.uid(493)), 'other');
select test.eq('2-argument call still works (older clients)', has_function_privilege('authenticated', 'public.report_user(uuid, text, text)', 'execute'), true);

-- ---- P-02 export ------------------------------------------------------------------------------
select test.as_user(test.uid(12));
create temp table exp (j jsonb);
grant all on exp to public;
insert into exp select public.export_my_data();
reset role;
select test.eq('export has every section', (select array_agg(k order by k) from exp, jsonb_object_keys(j) k),
  array['account','appeals','blocks','board_posts','board_reports_made','board_votes','circle_reports_made','circles','club_announcements','connections','devices','event_checkins','event_reports_made','event_rsvps','events','exported_at','feed_hearts','feed_posts','feed_reports','feed_votes','feedback','group_messages','message_reactions','messages','moderation','muted','not_included','presence','private_settings','profile','removed_from_circles','report_photo_notes','reports_made','saved_filters','study_rooms_hosted','study_rooms_joined','teamup_reports_made','teamup_responses','teamups','timetable','verification_requests','vibe_result']::text[]);
select test.eq('export contains my profile', (select j->'profile'->>'full_name' from exp), (select full_name from public.profiles where id = test.uid(12)));
select test.eq('export contains my USN (my own data)', (select j->'private_settings'->>'usn' from exp), (select usn from public.profile_private where user_id = test.uid(12)));
select test.eq('export never contains the USN hash', (select j::text like '%usn_hash%' from exp), false);
select test.eq('export holds my messages (sent and received)', (select jsonb_array_length(j->'messages') from exp),
  (select count(*) from public.messages m join public.connections c on c.id = m.connection_id where test.uid(12) in (c.requester_id, c.receiver_id))::int);
select test.eq('export does not include reports about me', (select j::text like '%reporter_id%' from exp), false);
select test.as_user(test.uid(492));
select test.eq('export of a person who was reported hides who reported them', (public.export_my_data()::text like '%' || test.uid(490)::text || '%'), false);
reset role;
select test.as_user(test.uid(410));   -- banned: the right of access still applies
select test.eq('a banned account can still export', (public.export_my_data()->'moderation'->>'status'), 'banned');
reset role;
select test.as_user(test.uid(13));
do $$ begin for i in 1..5 loop perform public.export_my_data(); end loop; end $$;
select test.expect_error($$ select public.export_my_data() $$, 'rate_limited');
reset role;
select test.as_anon();
select test.expect_error($$ select public.export_my_data() $$, 'permission denied');
reset role;

-- ---- P-03 directory scraping budget -------------------------------------------------------------
select test.mkuser(500, 's500@college.edu', '1MS21CS500', 'Scraper');
select test.mkuser(501, 's501@college.edu', '1MS21CS501', 'Normal User');
select test.mkuser(502, 's502@college.edu', '1MS21CS502', 'Pager');
-- offset cap: lower it to 1 so the check is exercised against real rows (a cap of 300 on a small fixture proves nothing)
update private.config set value = '1'::jsonb where key = 'search_max_offset';
select test.as_user(test.uid(502));
select test.eq('offset at the cap still returns rows', (select count(*) > 0 from public.search_people(null, null, null, null, null, null, null, null, 5, 1)), true);
select test.eq('offset beyond the cap returns nothing although rows exist', (select count(*) from public.search_people(null, null, null, null, null, null, null, null, 5, 2)), 0::bigint);
reset role;
update private.config set value = '300'::jsonb where key = 'search_max_offset';
select test.as_user(test.uid(500));
select test.eq('first page works', (select count(*) > 0 from public.search_people(null, null, null, null, null, null, null, null, 30, 0)), true);
create temp table stopped (n int);
grant all on stopped to public;
do $$
declare n int;
begin
  for n in 1..60 loop
    begin
      perform count(*) from public.search_people(null, null, null, null, null, null, null, null, 60, 0);
    exception when others then
      if sqlerrm <> 'rate_limited' then raise; end if;
      insert into stopped values (n);
      exit;
    end;
  end loop;
end $$;
reset role;
select test.eq('scraper was stopped by the row budget (1500 rows / hour: the 25th page of 60 is refused)', (select n from stopped), 25);
select test.as_user(test.uid(500)); select test.expect_error($$ select count(*) from public.search_people(null, null, null, null, null, null, null, null, 60, 0) $$, 'rate_limited'); reset role;
select test.as_user(test.uid(501)); select test.eq('another user is not affected', (select count(*) > 0 from public.search_people()), true); reset role;
select test.eq('search_people result still exposes no usn/email/phone', pg_get_function_result('public.search_people(text,text,text,int,int,int,text[],text[],int,int)'::regprocedure) !~* '(usn|email|phone)', true);
update private.api_log set created_at = now() - interval '3 days';
select private.prune_expired();
select test.eq('prune_expired clears old usage-log rows', (select count(*) from private.api_log), 0::bigint);
select test.eq('api_log is not readable by API roles', has_table_privilege('authenticated', 'private.api_log', 'select'), false);

-- ---- T-02: assertions for the mutants that survived the audit (message limit, south bound, pending contacts) ---------------
select test.mkuser(520, 'm520@college.edu', '1MS21CS520', 'Chatty');
select test.mkuser(521, 'm521@college.edu', '1MS21CS521', 'Listener');
insert into public.connections (requester_id, receiver_id, status) values (test.uid(520), test.uid(521), 'accepted');
select test.as_user(test.uid(520));
do $$ begin for i in 1..30 loop perform public.send_message(test.uid(521), 'm' || i); end loop; end $$;
select test.expect_error($$ select public.send_message(test.uid(521), 'the 31st this minute') $$, 'rate_limited');
reset role;
select test.eq('exactly 30 messages were stored', (select count(*) from public.messages where sender_id = test.uid(520)), 30::bigint);
select test.as_user(test.uid(521)); select test.eq('the other side can still reply', (public.send_message(test.uid(520), 'hi')).body, 'hi'); reset role;

select test.mkuser(522, 'b522@college.edu', '1MS21CS522', 'Edge Walker');
select test.as_user(test.uid(522)); select public.record_location_consent(); reset role;
create temp table bounds as select (value->>'south')::float8 s, (value->>'north')::float8 n, (value->>'west')::float8 w, (value->>'east')::float8 e from private.config where key = 'campus_bounds';
grant select on bounds to public;
select test.as_user(test.uid(522));
select test.eq('just south of the campus is outside', public.update_presence((select s - 0.0005 from bounds), (select (w + e) / 2 from bounds)), 'outside_campus');
select test.eq('just north of the campus is outside', public.update_presence((select n + 0.0005 from bounds), (select (w + e) / 2 from bounds)), 'outside_campus');
select test.eq('just west of the campus is outside', public.update_presence((select (s + n) / 2 from bounds), (select w - 0.0005 from bounds)), 'outside_campus');
select test.eq('just east of the campus is outside', public.update_presence((select (s + n) / 2 from bounds), (select e + 0.0005 from bounds)), 'outside_campus');
reset role;
select test.eq('outside positions store nothing', (select lat is null and lng is null from public.presence where user_id = test.uid(522)), true);
select test.as_user(test.uid(522));
select test.eq('the south edge itself is inside', public.update_presence((select s from bounds), (select (w + e) / 2 from bounds)), 'ok');
select test.eq('the north-east corner is inside', public.update_presence((select n from bounds), (select e from bounds)), 'ok');
reset role;

select test.mkuser(523, 'c523@college.edu', '1MS21CS523', 'Asker');
select test.mkuser(524, 'c524@college.edu', '1MS21CS524', 'Asked');
update public.profile_private set share_email = true where user_id = test.uid(524);
select test.as_user(test.uid(523)); select public.send_request(test.uid(524)); reset role;
select test.as_user(test.uid(523));
select test.eq('a pending request shares no contact details', public.get_connection_contacts(test.uid(524)), '{}'::jsonb);
reset role;
select test.as_user(test.uid(524)); select public.respond_request((select id from public.connections where requester_id = test.uid(523)), true); reset role;
select test.as_user(test.uid(523));
select test.eq('once accepted the shared e-mail is returned', public.get_connection_contacts(test.uid(524))->>'email', 'c524@college.edu');
reset role;
