-- Saved searches (migration 20261128000000)
\set ON_ERROR_STOP 1
select test.mkuser(1501, 'k1501@college.edu', '1MS21CS151', 'Saver A', 2);
select test.mkuser(1502, 'k1502@college.edu', '1MS21CS152', 'Saver B', 2);
select test.as_user(test.uid(1501));
select test.expect_error($$ select * from public.saved_filters $$, 'permission denied');
select public.saved_filter_save('Second years in CSE', '{"branch":"CSE","year":2}'::jsonb);
select test.eq('listed', (select count(*) from public.saved_filter_list()), 1::bigint);
select test.expect_error($$ select public.saved_filter_save('', '{}'::jsonb) $$, 'invalid_request');
select test.expect_error($$ select public.saved_filter_save('x', '[1]'::jsonb) $$, 'invalid_request');
select test.expect_error($$ select public.saved_filter_save(repeat('x', 31), '{}'::jsonb) $$, 'invalid_request');
do $$ begin for i in 2..10 loop perform public.saved_filter_save('s' || i, '{}'::jsonb); end loop; end $$;
select test.expect_error($$ select public.saved_filter_save('one too many', '{}'::jsonb) $$, 'rate_limited');
select test.as_user(test.uid(1502));
select test.eq('other person sees none', (select count(*) from public.saved_filter_list()), 0::bigint);
select public.saved_filter_delete((select id from (select id from public.saved_filter_list()) x limit 1));
select test.as_user(test.uid(1501));
select public.saved_filter_delete((select id from public.saved_filter_list() limit 1));
select test.eq('delete removes mine', (select count(*) from public.saved_filter_list()), 9::bigint);
select test.eq('export includes saved filters', jsonb_array_length(public.export_my_data() -> 'saved_filters'), 9);
select test.eq('export still has the old sections', (public.export_my_data() ? 'appeals') and (public.export_my_data() ? 'profile'), true);
do $$ begin raise notice 'p15 OK'; end $$;
