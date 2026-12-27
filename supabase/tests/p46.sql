-- A circle whose meet-up has passed can still be edited (20261229000200)
\set ON_ERROR_STOP 1
select test.mkuser(4601, 'k4601@college.edu', '1MS28CS931', 'Meet Owner', 3);
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(4601);
create temp table f46 (v uuid, s timestamptz);
grant all on f46 to public;
select test.as_user(test.uid(4601));
insert into f46 (v) select public.circle_create('Past Meet Club', '', 'tech');
reset role;
update public.circles set meet_at = now() - interval '2 days' + interval '7 seconds' where id = (select v from f46);
update f46 set s = (select date_trunc('minute', meet_at) from public.circles where id = f46.v);
select test.as_user(test.uid(4601));
select public.circle_update((select v from f46), 'new words', 'tech', (select s from f46), null);
select test.expect_error(format($q$select public.circle_update(%L, 'x', 'tech', now() - interval '3 hours', null)$q$, (select v from f46)), 'invalid_circle');
reset role;
select test.eq('description saved after the meet-up', (select description from public.circles where id = (select v from f46)), 'new words'::text);
\echo p46 OK
