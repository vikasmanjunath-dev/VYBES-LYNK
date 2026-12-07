-- Milestones (migration 20261204000000)
\set ON_ERROR_STOP 1
select test.mkuser(2101, 'k2101@college.edu', '1MS21CS211', 'Mile A', 2);
select test.mkuser(2102, 'k2102@college.edu', '1MS21CS212', 'Mile B', 2);
select test.as_user(test.uid(2101));
select test.eq('starts empty', (public.my_milestones() ->> 'connections')::int + (public.my_milestones() ->> 'hosted')::int + (public.my_milestones() ->> 'checked_in')::int, 0);
select test.eq('not filled', (public.my_milestones() ->> 'filled')::boolean, false);
select public.send_request(test.uid(2102));
reset role;
select test.as_user(test.uid(2102));
select public.respond_request((select id from public.connections where receiver_id = test.uid(2102)), true);
select test.eq('B has one connection', (public.my_milestones() ->> 'connections')::int, 1);
reset role;
select test.as_user(test.uid(2101));
select test.eq('A has one connection', (public.my_milestones() ->> 'connections')::int, 1);
select public.vibe_result_save('Gym', null);
select test.eq('vibe done', (public.my_milestones() ->> 'vibe_done')::boolean, true);
reset role;
\echo p21 OK
