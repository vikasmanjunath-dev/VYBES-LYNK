-- Report a single chat message (migration 20261211000000)
\set ON_ERROR_STOP 1
select test.mkuser(2801, 'k2801@college.edu', '1MS21CS281', 'Sender S', 3);
select test.mkuser(2802, 'k2802@college.edu', '1MS21CS282', 'Reader R', 3);
select test.mkuser(2803, 'k2803@college.edu', '1MS21CS283', 'Stranger T', 3);
select test.mkuser(2804, 'k2804@college.edu', '1MS21CS284', 'Admin A', 4);
insert into private.admins (user_id) values (test.uid(2804));
create temp table mt (k text primary key, v uuid);
grant all on mt to authenticated;

select test.as_user(test.uid(2802)); select public.send_request(test.uid(2801)); reset role;
select test.as_user(test.uid(2801));
select public.respond_request((select id from public.connections where requester_id = test.uid(2802) and receiver_id = test.uid(2801)), true);
insert into mt values ('m', (public.send_message(test.uid(2802), 'you are   annoying
 stop')).id);
reset role;

select test.as_user(test.uid(2801));
select test.expect_error(format($$ select public.report_message(%L, 'rude message', 'harassment') $$, (select v from mt where k = 'm')), 'self_request');
select test.as_user(test.uid(2803));
select test.expect_error(format($$ select public.report_message(%L, 'rude message', 'harassment') $$, (select v from mt where k = 'm')), 'unavailable');
select test.as_user(test.uid(2802));
select test.expect_error(format($$ select public.report_message(%L, 'x', 'harassment') $$, (select v from mt where k = 'm')), 'invalid_report');
select test.expect_error(format($$ select public.report_message(%L, 'rude message', 'nonsense') $$, (select v from mt where k = 'm')), 'invalid_report');
select test.expect_error($$ select public.report_message(gen_random_uuid(), 'rude message', 'harassment') $$, 'unavailable');
select public.report_message((select v from mt where k = 'm'), 'rude message', 'harassment');
select test.expect_error(format($$ select public.report_message(%L, 'again please', 'harassment') $$, (select v from mt where k = 'm')), 'already_reported');
reset role;

select test.eq('report names the sender and quotes the message',
  (select reason from public.reports where reporter_id = test.uid(2802) and reported_id = test.uid(2801)),
  'Message: "you are annoying stop" - rude message');
select test.eq('category stored', (select category from public.reports where reporter_id = test.uid(2802)), 'harassment');

select test.as_user(test.uid(2802)); select public.unconnect((select id from public.connections where requester_id = test.uid(2802) and receiver_id = test.uid(2801))); reset role;
select test.eq('report survives unconnect', (select count(*) from public.reports where reporter_id = test.uid(2802)), 1::bigint);
\echo p28 OK
