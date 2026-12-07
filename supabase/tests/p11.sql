-- New board kinds: study_now, canteen_split, skill_swap (migration 20261124000000)
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(1101, 'k1101@college.edu', '1MS21CS111', 'Kind Poster', 2);
select test.mkuser(1102, 'k1102@college.edu', '1MS21CS112', 'Kind Reader', 2);
select test.as_user(test.uid(1101));
select test.expect_error($$ select public.board_create('study_now', 'Library 2nd floor') $$, 'invalid_board_post');   -- subject required
select public.board_create('study_now', 'Library 2nd floor', 'Quiet corner', 'Library', 'DBMS', null, 1);
select public.board_create('skill_swap', 'Teach me Figma, I teach DSA', '', '', 'DSA');
select public.board_create('canteen_split', 'Biryani for two', '', 'Canteen', '', now() + interval '1 hour');
select test.expect_error($$ select public.board_create('notes', 'DBMS notes', '', '', 'DBMS', now() + interval '1 hour') $$, 'invalid_board_post');  -- time only for rides/canteen
select test.expect_error($$ select public.board_create('study_hall', 'Something else here') $$, 'invalid_board_post');
select test.as_user(test.uid(1102));
select test.eq('reader sees study_now', (select count(*) from public.board_list('study_now')), 1::bigint);
select test.eq('reader sees canteen_split', (select count(*) from public.board_list('canteen_split')), 1::bigint);
select test.eq('reader sees skill_swap', (select count(*) from public.board_list('skill_swap')), 1::bigint);
do $$ begin raise notice 'p11 OK'; end $$;
