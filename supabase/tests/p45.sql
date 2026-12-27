-- A running event can still be edited (20261229000100)
\set ON_ERROR_STOP 1
select test.mkuser(4501, 'k4501@college.edu', '1MS28CS921', 'Running Host', 3);
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(4501);
create temp table f45 (v uuid, s timestamptz);
grant all on f45 to public;
select test.as_user(test.uid(4501));
insert into f45 (v) select public.event_create('Long hack day', 'tech', now() + interval '1 hour', now() + interval '8 hours', 'Lab 1', '', null);
reset role;
update public.events set starts_at = date_trunc('second', now() - interval '2 hours') + interval '7 seconds' where id = (select v from f45);
update f45 set s = (select date_trunc('minute', starts_at) from public.events where id = f45.v);
select test.as_user(test.uid(4501));
select public.event_update((select v from f45), 'bring chargers', 'Lab 2', (select s from f45), now() + interval '6 hours', null);
reset role;
select test.eq('venue changed while running', (select venue from public.events where id = (select v from f45)), 'Lab 2'::text);
select test.as_user(test.uid(4501));
select test.expect_error(format($q$select public.event_update(%L, '', 'Lab 2', now() - interval '3 hours', now() + interval '6 hours', null)$q$, (select v from f45)), 'invalid_event');   -- not further back
reset role;
\echo p45 OK
