-- =======================================================================
-- P6 Trust: report outcomes + mutual connections (migration 20261118000000). Runs after p4.sql.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(740, 'f740@college.edu', '1MS21CS740', 'Una Viewer');
select test.mkuser(741, 'f741@college.edu', '1MS21CS741', 'Vik Other');
select test.mkuser(742, 'f742@college.edu', '1MS21CS742', 'Aby Mutual');
select test.mkuser(743, 'f743@college.edu', '1MS21CS743', 'Bea Mutual');
select test.mkuser(744, 'f744@college.edu', '1MS21CS744', 'Cal Mutual');
select test.mkuser(745, 'f745@college.edu', '1MS21CS745', 'Dee Mutual');
select test.mkuser(746, 'f746@college.edu', '1MS21CS746', 'Eli OnlyMine');
select test.mkuser(747, 'f747@college.edu', '1MS21CS747', 'Fox Pending');
create temp table pt (k text primary key, v uuid);
grant all on pt to authenticated;

-- closed to anon
select test.as_anon();
select test.expect_error($$ select * from public.my_report_outcomes() $$, 'permission denied');
select test.expect_error($$ select * from public.mutual_connections(null) $$, 'permission denied');
reset role;

-- connect: 740 and 741 each connect with 742..745; 740 with 746; 741 with 747 pending
do $$
declare i int; c uuid;
begin
  foreach i in array array[742,743,744,745,746] loop
    perform test.as_user(test.uid(740)); perform public.send_request(test.uid(i)); reset role;
    perform test.as_user(test.uid(i)); perform public.respond_request((select id from public.connections where requester_id = test.uid(740) and receiver_id = test.uid(i)), true); reset role;
  end loop;
  foreach i in array array[742,743,744,745] loop
    perform test.as_user(test.uid(741)); perform public.send_request(test.uid(i)); reset role;
    perform test.as_user(test.uid(i)); perform public.respond_request((select id from public.connections where requester_id = test.uid(741) and receiver_id = test.uid(i)), true); reset role;
  end loop;
  perform test.as_user(test.uid(741)); perform public.send_request(test.uid(747)); reset role;
end $$;

-- mutual connections
select test.as_user(test.uid(740));
select test.eq('3 names and the total of 4', (select array_agg(full_name order by full_name) || array[max(total)::text] from public.mutual_connections(test.uid(741))),
  array['Aby Mutual','Bea Mutual','Cal Mutual','4']::text[]);
select test.eq('only accepted counts: a pending request is not mutual', (select count(*) from public.mutual_connections(test.uid(747))), 0::bigint);
select test.eq('not for myself', (select count(*) from public.mutual_connections(test.uid(740))), 0::bigint);
select test.eq('unknown id gives nothing', (select count(*) from public.mutual_connections(gen_random_uuid())), 0::bigint);
select test.eq('null gives nothing', (select count(*) from public.mutual_connections(null)), 0::bigint);
reset role;
-- a block with a mutual (either side) hides them and lowers the total
select test.as_user(test.uid(742)); select public.block_user(test.uid(741)); reset role;
select test.as_user(test.uid(740));
select test.eq('blocked mutual disappears', (select array_agg(full_name order by full_name) || array[max(total)::text] from public.mutual_connections(test.uid(741))),
  array['Bea Mutual','Cal Mutual','Dee Mutual','3']::text[]);
reset role;
-- sanctioned mutual is left out
insert into private.sanctions (user_id, status) values (test.uid(745), 'suspended');
select test.as_user(test.uid(740));
select test.eq('suspended mutual disappears', (select max(total) from public.mutual_connections(test.uid(741))), 2);
reset role;
-- blocked pair or restricted other: nothing
select test.as_user(test.uid(741)); select public.block_user(test.uid(740)); reset role;
select test.as_user(test.uid(740));
select test.eq('blocked pair sees nothing', (select count(*) from public.mutual_connections(test.uid(741))), 0::bigint);
reset role;
insert into private.sanctions (user_id, status) values (test.uid(741), 'banned') on conflict do nothing;
select test.as_user(test.uid(740));
select test.eq('restricted other shows nothing', (select count(*) from public.mutual_connections(test.uid(741))), 0::bigint);
reset role;
-- restricted caller
select test.as_user(test.uid(745));
select test.expect_error($$ select * from public.mutual_connections(gen_random_uuid()) $$, 'account_restricted');
reset role;
-- throttle 300 / hour
insert into private.api_log (user_id, kind) select test.uid(742), 'mutual' from generate_series(1, 300);
select test.as_user(test.uid(742));
select test.expect_error($$ select * from public.mutual_connections(test.uid(743)) $$, 'rate_limited');
reset role;

-- report outcomes
select test.mkuser(748, 'f748@college.edu', '1MS21CS748', 'Gus Reporter');
select test.mkuser(749, 'f749@college.edu', '1MS21CS749', 'Hal Host');
select test.as_user(test.uid(749));
insert into pt select 'ev', public.event_create('Reported event', 'club', now() + interval '1 day');
insert into pt select 'tu', public.teamup_create('study', 'Reported post');
reset role;
select test.as_user(test.uid(748));
select public.report_user(test.uid(749), 'Rude in chat');
select public.event_report((select v from pt where k = 'ev'), 'Spam event');
select public.teamup_report((select v from pt where k = 'tu'), 'Spam post');
select test.eq('all three are open', (select array_agg(kind || ':' || outcome order by kind) from public.my_report_outcomes()), array['event:open','person:open','teamup:open']::text[]);
select test.eq('subjects are the names the reporter saw', (select array_agg(subject order by kind) from public.my_report_outcomes()), array['Reported event','Hal Host','Reported post']::text[]);
reset role;
select test.as_user(test.uid(704));
select public.admin_event_act((select id from public.admin_event_reports('open') limit 1), 'hide', 'secret note');
select public.admin_teamup_act((select id from public.admin_teamup_reports('open') limit 1), 'dismiss', 'secret note');
reset role;
select test.as_user(test.uid(748));
select test.eq('hide = action taken, dismiss = no action, untouched = open', (select array_agg(kind || ':' || outcome order by kind) from public.my_report_outcomes()), array['event:action_taken','person:open','teamup:no_action']::text[]);
select test.eq('resolved_at is set only when resolved', (select array_agg(resolved_at is not null order by kind) from public.my_report_outcomes()), array[true,false,true]::boolean[]);
select test.eq('limit works', (select count(*) from public.my_report_outcomes(1)), 1::bigint);
reset role;
-- restore turns the outcome into "no action"
select test.as_user(test.uid(704));
select public.admin_event_act((select id from public.admin_event_reports('all') limit 1), 'restore');
reset role;
select test.as_user(test.uid(748));
select test.eq('restored event reads as no action', (select outcome from public.my_report_outcomes() where kind = 'event'), 'no_action');
reset role;
-- nobody sees someone else's reports
select test.as_user(test.uid(749));
select test.eq('the host sees none of them', (select count(*) from public.my_report_outcomes()), 0::bigint);
reset role;
\echo ok - p6 trust
