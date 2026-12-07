-- In-app feedback (migration 20261214000000)
\set ON_ERROR_STOP 1
select test.mkuser(3001, 'k3001@college.edu', '1MS21CS381', 'Fb Sender', 2);
select test.mkuser(3002, 'k3002@college.edu', '1MS21CS382', 'Fb Other', 2);
select test.mkuser(3003, 'k3003@college.edu', '1MS21CS383', 'Fb Admin', 4);
insert into private.admins (user_id) values (test.uid(3003));
create temp table fb (k text primary key, v uuid);
grant all on fb to authenticated;
select test.as_user(test.uid(3001));
select test.expect_error($$ select * from public.app_feedback $$, 'permission denied');
select test.expect_error($$ select public.feedback_send('rant', 'This is not a kind') $$, 'invalid_request');
select test.expect_error($$ select public.feedback_send('bug', '  hi  ') $$, 'invalid_request');
select test.expect_error($$ select public.feedback_send('bug', repeat('x', 501)) $$, 'invalid_request');
insert into fb values ('a', public.feedback_send('bug', E'Map   pin\n does not move', '/map'));
select public.feedback_send('idea', 'Please add a dark map style');
select public.feedback_send('other', 'Thanks for the app, great work');
select public.feedback_send('other', 'Another short note here');
select public.feedback_send('other', 'Fifth note for the day');
select test.expect_error($$ select public.feedback_send('other', 'Sixth note, over the daily limit') $$, 'rate_limited');
select test.expect_error($$ select * from public.admin_feedback() $$, 'forbidden');
select test.expect_error($$ select public.admin_feedback_done((select v from fb where k = 'a')) $$, 'forbidden');
select test.as_user(test.uid(3002));
select test.eq('others have none of my notes in their export', jsonb_array_length(public.export_my_data() -> 'feedback'), 0);
select test.as_user(test.uid(3001));
select test.eq('my export carries my 5 notes', jsonb_array_length(public.export_my_data() -> 'feedback'), 5);
select test.as_user(test.uid(3003));
select test.eq('admin sees 5 new', (select count(*) from public.admin_feedback()), 5::bigint);
select test.eq('whitespace collapsed', (select body from public.admin_feedback() where id = (select v from fb where k = 'a')), 'Map pin does not move');
select test.eq('page kept', (select page from public.admin_feedback() where id = (select v from fb where k = 'a')), '/map');
select public.admin_feedback_done((select v from fb where k = 'a'));
select test.expect_error($$ select public.admin_feedback_done((select v from fb where k = 'a')) $$, 'not_found');
select test.eq('4 left new', (select count(*) from public.admin_feedback('new')), 4::bigint);
select test.eq('1 done', (select count(*) from public.admin_feedback('done')), 1::bigint);
reset role;
update public.app_feedback set closed_at = now() - interval '181 days' where status = 'done';
select private.prune_feedback();
select test.eq('old closed note pruned', (select count(*) from public.app_feedback where status = 'done'), 0::bigint);
select test.eq('open notes stay', (select count(*) from public.app_feedback), 4::bigint);
\echo p30 OK
