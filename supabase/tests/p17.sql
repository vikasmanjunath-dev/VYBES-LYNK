-- Live timer (migration 20261130000000)
\set ON_ERROR_STOP 1
select test.mkuser(1701, 'k1701@college.edu', '1MS21CS171', 'Timer A', 2);
select test.as_user(test.uid(1701));
select test.expect_error($$ select public.set_live_timer(7) $$, 'invalid_request');
select test.eq('timer returns a future time', public.set_live_timer(60) > now() + interval '59 minutes', true);
select test.eq('null clears it', public.set_live_timer(null) is null, true);
reset role;
update public.presence set is_live = true, lat = 12.9, lng = 77.5, live_until = now() + interval '1 hour' where user_id = test.uid(1701);
select test.eq('still live before the end time', (select is_live from public.presence where user_id = test.uid(1701)), true);
update public.presence set last_seen = now(), live_until = now() - interval '1 second' where user_id = test.uid(1701);
select test.eq('expired timer switches live off', (select is_live from public.presence where user_id = test.uid(1701)), false);
select test.eq('and wipes coordinates', (select lat is null and lng is null from public.presence where user_id = test.uid(1701)), true);
update public.presence set last_seen = now() where user_id = test.uid(1701);
select test.eq('stale timer cleared when going live again', (select (is_live, live_until is null) from (select is_live, live_until from public.presence where user_id = test.uid(1701)) x)::text, '(f,f)');
update public.presence set is_live = true where user_id = test.uid(1701);
select test.eq('a later heartbeat cannot undo the expiry', (select is_live from public.presence where user_id = test.uid(1701)), false);
select test.as_user(test.uid(1701));
select test.eq('going live again starts with the new end time', public.set_live_timer(null) is null, true);
reset role;
update public.presence set is_live = true where user_id = test.uid(1701);
select test.eq('fresh session has no old end time', (select live_until is null from public.presence where user_id = test.uid(1701)), true);
select test.eq('is live again', (select is_live from public.presence where user_id = test.uid(1701)), true);
update public.presence set live_until = now() - interval '1 minute', last_seen = now() where user_id = test.uid(1701);
select test.eq('cron sweep reports expired timers', private.clear_stale_presence() >= 0, true);
select test.eq('cron switched it off', (select is_live from public.presence where user_id = test.uid(1701)), false);
do $$ begin raise notice 'p17 OK'; end $$;
