-- Vibe results (migration 20261129000000)
\set ON_ERROR_STOP 1
select test.mkuser(1601, 'k1601@college.edu', '1MS21CS161', 'Quiz A', 2);
select test.mkuser(1602, 'k1602@college.edu', '1MS21CS162', 'Quiz B', 2);
select test.as_user(test.uid(1601));
select test.expect_error($$ select * from public.vibe_results $$, 'permission denied');
select test.eq('none yet', (select count(*) from public.vibe_result_get()), 0::bigint);
select public.vibe_result_save('Coder', 'Night Owl');
select test.eq('mine', (select top_vibe || '/' || runner_up from public.vibe_result_get()), 'Coder/Night Owl');
select public.vibe_result_save('Music', null);
select test.eq('retake replaces', (select top_vibe from public.vibe_result_get()), 'Music');
select test.expect_error($$ select public.vibe_result_save('Wizard', null) $$, 'invalid_request');
select test.expect_error($$ select public.vibe_result_save('Music', 'Music') $$, 'invalid_request');
select test.as_user(test.uid(1602));
select test.eq('others can see it', (select top_vibe from public.vibe_result_get(test.uid(1601))), 'Music');
select test.as_user(test.uid(1601));
select public.block_user(test.uid(1602));
select test.as_user(test.uid(1602));
select test.eq('blocked pair sees nothing', (select count(*) from public.vibe_result_get(test.uid(1601))), 0::bigint);
select test.as_user(test.uid(1601));
select test.eq('export has vibe_result', public.export_my_data() -> 'vibe_result' ->> 'top_vibe', 'Music');
select test.eq('export keeps saved_filters', public.export_my_data() ? 'saved_filters', true);
do $$ begin raise notice 'p16 OK'; end $$;
