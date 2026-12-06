-- =======================================================================
-- P8 Boards + message reactions (migration 20261119000000). Runs after p6.sql.
-- =======================================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;
select test.mkuser(750, 'b750@college.edu', '1MS21CS750', 'Pia Poster', 2);
select test.mkuser(751, 'b751@college.edu', '1MS21CS751', 'Sen Senior', 4);
select test.mkuser(752, 'b752@college.edu', '1MS21CS752', 'Rae Reader', 2);
select test.mkuser(753, 'b753@college.edu', '1MS21CS753', 'Bo Blocked', 2);
select test.mkuser(754, 'b754@college.edu', '1MS21CS754', 'Sam Suspended', 2);
select test.mkuser(755, 'b755@college.edu', '1MS21CS755', 'Tom Third', 2);
create temp table bt (k text primary key, v uuid);
grant all on bt to authenticated;

-- closed by default
select test.as_user(test.uid(750));
select test.expect_error($$ select * from public.board_posts $$, 'permission denied');
select test.expect_error($$ select * from public.board_reports $$, 'permission denied');
select test.expect_error($$ select * from public.message_reactions $$, 'permission denied');
select test.expect_error($$ select * from private.board_view(auth.uid()) $$, 'permission denied');
reset role;
select test.as_anon();
select test.expect_error($$ select * from public.board_list() $$, 'permission denied');
select test.expect_error($$ select public.react_message(gen_random_uuid(), 'like') $$, 'permission denied');
select test.expect_error($$ select * from public.chat_reactions(gen_random_uuid()) $$, 'permission denied');
reset role;

-- create: validation, hygiene, limits
select test.as_user(test.uid(750));
select test.expect_error($$ select public.board_create('lost', 'abc') $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('swap', 'Blue umbrella') $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('lost', 'Blue umbrella', repeat('d', 401)) $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('lost', 'Blue umbrella', '', repeat('p', 41)) $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('lost', 'Blue umbrella', '', '', '', now() + interval '1 day') $$, 'invalid_board_post');   -- time only for rides
select test.expect_error($$ select public.board_create('ride_need', 'Ride to station', '', '', '', now() - interval '3 hours') $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('ride_need', 'Ride to station', '', '', '', now() + interval '31 days') $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('lost', 'Blue umbrella', '', '', '', null, 0) $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('lost', 'Blue umbrella', '', '', '', null, 31) $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('notes', 'DBMS unit 3 notes') $$, 'invalid_board_post');            -- subject needed
select test.expect_error($$ select public.board_create('mentor_ask', 'Help with DSA') $$, 'invalid_board_post');
select test.expect_error($$ select public.board_create('mentor_offer', 'DSA help', '', '', 'DSA') $$, 'mentor_year');       -- year 2 cannot offer
insert into bt select 'a', public.board_create('lost', E'  Blue​   umbrella ', E'Left near\n\nlibrary', ' Library ', '', null, 10);
select test.eq('title, place and details are cleaned', (select title || '|' || place || '|' || details from public.board_list(p_scope => 'mine', p_id => (select v from bt where k = 'a'))), E'Blue umbrella|Library|Left near\n\nlibrary');
select test.eq('expiry follows the chosen days', (select (expires_at > now() + interval '9 days' and expires_at < now() + interval '11 days') from public.board_list(p_id => (select v from bt where k = 'a'))), true);
insert into bt select 'b', public.board_create('ride_offer', 'Going to the metro', '', 'Main gate', '', now() + interval '1 day');
insert into bt select 'c', public.board_create('notes', 'DBMS unit 3 notes', '', '', 'DBMS');
select test.expect_error($$ select public.board_create('found', 'Found a bottle') $$, 'board_limit');
select public.board_close((select v from bt where k = 'c'));
insert into bt select 'd', public.board_create('found', 'Found a bottle');
select test.expect_error($$ select public.board_close((select v from bt where k = 'c'), false) $$, 'board_limit');
reset role;
select test.as_user(test.uid(751));
insert into bt select 'm', public.board_create('mentor_offer', 'DSA help for juniors', 'Evenings', '', 'DSA');
select test.eq('year 4 can offer mentoring', (select kind from public.board_list(p_id => (select v from bt where k = 'm'))), 'mentor_offer');
reset role;

-- connections: 750 <-> 752 accepted; 753 blocked by 750
select test.as_user(test.uid(752)); select public.send_request(test.uid(750)); reset role;
select test.as_user(test.uid(750)); select public.respond_request((select id from public.connections where requester_id = test.uid(752) and receiver_id = test.uid(750)), true); reset role;
select test.as_user(test.uid(750)); select public.block_user(test.uid(753)); reset role;

-- visibility
select test.as_user(test.uid(752));
select test.eq('others see open posts only', (select array_agg(title order by title) from public.board_list()), array['Blue umbrella','DSA help for juniors','Found a bottle','Going to the metro']::text[]);
select test.eq('closed post not found for others', (select count(*) from public.board_list(p_id => (select v from bt where k = 'c'))), 0::bigint);
select test.eq('kind filter', (select count(*) from public.board_list(p_kind => 'ride_offer')), 1::bigint);
select test.eq('search by place, wildcard is literal', (select count(*) from public.board_list(p_query => 'library')) * 10 + (select count(*) from public.board_list(p_query => '%')), 10::bigint);
select test.eq('search by subject', (select count(*) from public.board_list(p_query => 'dsa')), 1::bigint);
select test.expect_error($$ select * from public.board_list(p_scope => 'everything') $$, 'invalid_action');
select test.expect_error($$ select * from public.board_list(p_kind => 'swap') $$, 'invalid_action');
select test.expect_error(format($$ select public.board_close(%L) $$, (select v from bt where k = 'a')), 'not_found');
reset role;
select test.as_user(test.uid(753));
select test.eq('blocked pair sees nothing of the author', (select count(*) from public.board_list(p_kind => 'lost')), 0::bigint);
reset role;
insert into private.sanctions (user_id, status) values (test.uid(754), 'suspended');
select test.as_user(test.uid(754));
select test.expect_error($$ select * from public.board_list() $$, 'account_restricted');
select test.expect_error($$ select public.board_create('lost', 'Suspended post') $$, 'account_restricted');
reset role;
select test.as_user(test.uid(750));
select test.eq('author sees own closed post under mine', (select status from public.board_list(p_scope => 'mine', p_id => (select v from bt where k = 'c'))), 'closed');
reset role;
-- expiry: others stop seeing it, the author sees it as expired
update public.board_posts set expires_at = now() - interval '1 hour' where id = (select v from bt where k = 'd');
select test.as_user(test.uid(752));
select test.eq('expired post gone for others', (select count(*) from public.board_list(p_id => (select v from bt where k = 'd'))), 0::bigint);
reset role;
select test.as_user(test.uid(750));
select test.eq('author sees it as expired', (select status from public.board_list(p_scope => 'mine', p_id => (select v from bt where k = 'd'))), 'expired');
select test.expect_error($$ select public.board_close((select id from public.board_list(p_scope => 'mine') where status = 'expired' limit 1), false) $$, 'unavailable');
reset role;

-- reports
select test.as_user(test.uid(755));
select test.expect_error(format($$ select public.board_report(%L, 'x') $$, (select v from bt where k = 'a')), 'invalid_report');
select public.board_report((select v from bt where k = 'a'), 'Looks like a scam');
select test.expect_error(format($$ select public.board_report(%L, 'Looks like a scam') $$, (select v from bt where k = 'a')), 'already_reported');
select test.expect_error(format($$ select public.board_report(%L, 'Looks like a scam') $$, (select v from bt where k = 'c')), 'unavailable');
select test.expect_error($$ select * from public.admin_board_reports() $$, 'forbidden');
reset role;
select test.as_user(test.uid(750));
select test.expect_error(format($$ select public.board_report(%L, 'my own post') $$, (select v from bt where k = 'a')), 'unavailable');
reset role;
select test.as_user(test.uid(704));
select test.eq('admin sees the open report', (select count(*) from public.admin_board_reports('open')), 1::bigint);
insert into bt select 'r', (select id from public.admin_board_reports('open') limit 1);
select test.expect_error(format($$ select public.admin_board_act(%L, 'nuke') $$, (select v from bt where k = 'r')), 'invalid_action');
select public.admin_board_act((select v from bt where k = 'r'), 'hide', 'confirmed spam');
select test.eq('report is actioned', (select status from public.admin_board_reports('all') limit 1), 'actioned');
reset role;
select test.as_user(test.uid(755));
select test.eq('hidden post gone for others', (select count(*) from public.board_list(p_id => (select v from bt where k = 'a'))), 0::bigint);
reset role;
select test.as_user(test.uid(750));
select test.eq('hidden post gone for the author too', (select count(*) from public.board_list(p_scope => 'mine', p_id => (select v from bt where k = 'a'))), 0::bigint);
select test.expect_error(format($$ select public.board_close(%L) $$, (select v from bt where k = 'a')), 'not_found');
reset role;
select test.as_user(test.uid(704));
select public.admin_board_act((select v from bt where k = 'r'), 'restore');
reset role;
select test.as_user(test.uid(755));
select test.eq('restore brings it back', (select count(*) from public.board_list(p_id => (select v from bt where k = 'a'))), 1::bigint);
reset role;

-- reactions: message from 750 to 752
select test.as_user(test.uid(750));
create temp table rm (id uuid); grant all on rm to public;
insert into rm select (public.send_message(test.uid(752), 'see you at the library')).id;
reset role;
select test.as_user(test.uid(752));
select test.expect_error(format($$ select public.react_message(%L, 'angry') $$, (select id from rm)), 'invalid_action');
select public.react_message((select id from rm), 'love');
select public.react_message((select id from rm), 'like');
select test.eq('one reaction per person: replaced', (select array_agg(reaction) from public.chat_reactions(test.uid(750))), array['like']::text[]);
reset role;
select test.as_user(test.uid(750));
select public.react_message((select id from rm), 'thanks');
select test.eq('both people see both reactions', (select count(*) from public.chat_reactions(test.uid(752))), 2::bigint);
select public.react_message((select id from rm), null);
select test.eq('null removes mine only', (select array_agg(reaction) from public.chat_reactions(test.uid(752))), array['like']::text[]);
reset role;
select test.as_user(test.uid(755));
select test.expect_error(format($$ select public.react_message(%L, 'like') $$, (select id from rm)), 'unavailable');   -- not a party to the chat
select test.eq('outsiders see no reactions', (select count(*) from public.chat_reactions(test.uid(750))), 0::bigint);
reset role;
select test.as_user(test.uid(752));
select test.expect_error($$ select public.react_message(gen_random_uuid(), 'like') $$, 'unavailable');
reset role;
-- throttle: 120 reactions / hour
insert into private.api_log (user_id, kind) select test.uid(752), 'react' from generate_series(1, 120);
select test.as_user(test.uid(752));
select test.expect_error(format($$ select public.react_message(%L, 'wow') $$, (select id from rm)), 'rate_limited');
reset role;
-- throttle: 60 board actions / hour
insert into private.api_log (user_id, kind) select test.uid(751), 'board_act' from generate_series(1, 60);
select test.as_user(test.uid(751));
select test.expect_error(format($$ select public.board_close(%L) $$, (select v from bt where k = 'm')), 'rate_limited');
reset role;

-- export + prune
select test.as_user(test.uid(752));
create temp table ex8 (j jsonb); grant all on ex8 to public;
reset role;
update private.api_log set created_at = now() - interval '2 hours' where user_id = test.uid(752) and kind = 'export';
select test.as_user(test.uid(752));
insert into ex8 select public.export_my_data();
select test.eq('export carries my reactions', (select jsonb_array_length(j->'message_reactions') from ex8), 1);
reset role;
select test.as_user(test.uid(750));
delete from ex8;
insert into ex8 select public.export_my_data();
select test.eq('export carries my board posts', (select jsonb_array_length(j->'board_posts') from ex8), 4);
reset role;
update public.board_posts set expires_at = now() - interval '40 days' where id = (select v from bt where k = 'd');
update public.board_posts set status = 'closed', updated_at = now() - interval '40 days' where id = (select v from bt where k = 'c');
select private.prune_expired();
select test.eq('old expired and old closed posts are pruned', (select count(*) from public.board_posts where id in (select v from bt where k in ('c','d'))), 0::bigint);
select test.eq('live posts survive', (select count(*) from public.board_posts where id in (select v from bt where k in ('a','b'))), 2::bigint);

-- a block removes the connection: reacting stops and the reactions go with the messages
select test.as_user(test.uid(750)); select public.block_user(test.uid(752)); reset role;
select test.as_user(test.uid(752));
select test.expect_error(format($$ select public.react_message(%L, 'wow') $$, (select id from rm)), 'unavailable');
select test.eq('blocked pair sees no reactions', (select count(*) from public.chat_reactions(test.uid(750))), 0::bigint);
reset role;
-- deleting an author cascades
select test.eq('reactions go with their message', (select count(*) from public.message_reactions), 0::bigint);
select test.as_user(test.uid(750)); select public.delete_my_account(); reset role;
select test.eq('author deletion cascades', (select count(*) from public.board_posts where author_id = test.uid(750)), 0::bigint);
select test.eq('reports cascade', (select count(*) from public.board_reports where post_id in (select v from bt where k in ('a','b'))), 0::bigint);
\echo ok - p8 boards and reactions
