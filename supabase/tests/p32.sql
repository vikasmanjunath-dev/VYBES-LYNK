-- Per-campus admin scope C: content queues (migration 20261217000000)
\set ON_ERROR_STOP 1
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
create temp table s32 (k text primary key, v uuid);
grant all on s32 to public;
insert into public.campuses (slug, name, email_domains) values ('delta', 'Delta College', array['delta.edu']) on conflict (slug) do nothing;
update private.config set value = value || '"delta.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'delta.edu';
-- 3202 home moderator, 3203 delta moderator; 3206 delta author, 3207 delta reporter
select test.mkuser(3202, 'k3202@college.edu', '1MS32AD302', 'Home Mod', 3);
select test.mkuser(3203, 'k3203@delta.edu', '1MS32AD303', 'Delta Mod', 3);
select test.mkuser(3206, 'k3206@delta.edu', '1MS32AD306', 'Delta Author', 3);
select test.mkuser(3207, 'k3207@delta.edu', '1MS32AD307', 'Delta Reporter', 3);
update public.profiles set created_at = now() - interval '3 days' where id in (test.uid(3202), test.uid(3203), test.uid(3206), test.uid(3207));
insert into private.admins (user_id, campus_id) values (test.uid(3202), private.default_campus());
insert into private.admins (user_id, campus_id) select test.uid(3203), id from public.campuses where slug = 'delta';

select test.as_user(test.uid(3206));
select public.circle_create('Delta quiz circle', 'Weekly quizzes', 'other');
select public.teamup_create('study', 'Delta study group for maths');
select public.event_create('Delta meetup', 'social', now() + interval '3 days');
select public.board_create('notes', 'Delta maths notes', '', '', 'Maths');
select public.feed_post('story', 'Delta story about the library', null, 'ocean');
select public.feed_post('confession', 'Delta confession about exams', null, 'ocean');
select public.feedback_send('idea', 'Delta feedback text');
reset role;
insert into s32 select 'circle', id from public.circles where name = 'Delta quiz circle';
insert into s32 select 'confession', id from public.feed_posts where author_id = test.uid(3206) and kind = 'confession';
insert into s32 select 'feedback', id from public.app_feedback where user_id = test.uid(3206);
insert into public.board_reports (post_id, reporter_id, reason) select id, test.uid(3207), 'delta test' from public.board_posts where author_id = test.uid(3206);
insert into public.circle_reports (circle_id, reporter_id, reason) select v, test.uid(3207), 'delta test' from s32 where k = 'circle';
insert into public.event_reports (event_id, reporter_id, reason) select id, test.uid(3207), 'delta test' from public.events where host_id = test.uid(3206);
insert into public.teamup_reports (teamup_id, reporter_id, reason) select id, test.uid(3207), 'delta test' from public.teamups where author_id = test.uid(3206);
insert into public.feed_reports (post_id, reporter_id, reason) select id, test.uid(3207), 'delta test' from public.feed_posts where author_id = test.uid(3206) and kind = 'story';
insert into s32 select 'r_board', id from public.board_reports where reporter_id = test.uid(3207);
insert into s32 select 'r_circle', id from public.circle_reports where reporter_id = test.uid(3207);
insert into s32 select 'r_event', id from public.event_reports where reporter_id = test.uid(3207);
insert into s32 select 'r_teamup', id from public.teamup_reports where reporter_id = test.uid(3207);
insert into s32 select 'r_feed', id from public.feed_reports where reporter_id = test.uid(3207);

select test.as_user(test.uid(3202));
select test.eq('home: no delta board', (select count(*) from public.admin_board_reports('all', 200) where author_id = test.uid(3206)), 0::bigint);
select test.eq('home: no delta circle', (select count(*) from public.admin_circle_reports('all', 200) where owner_id = test.uid(3206)), 0::bigint);
select test.eq('home: no delta event', (select count(*) from public.admin_event_reports('all', 200) where host_id = test.uid(3206)), 0::bigint);
select test.eq('home: no delta teamup', (select count(*) from public.admin_teamup_reports('all', 200) where author_id = test.uid(3206)), 0::bigint);
select test.eq('home: no delta feed', (select count(*) from public.admin_feed_reports('all', 200) where author_id = test.uid(3206)), 0::bigint);
select test.eq('home: no delta confession', (select count(*) from public.admin_feed_pending(200) where id = (select v from s32 where k = 'confession')), 0::bigint);
select test.eq('home: no delta feedback', (select count(*) from public.admin_feedback('new') where body = 'Delta feedback text'), 0::bigint);
select test.expect_error($$ select public.admin_board_act((select v from s32 where k = 'r_board'), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_circle_act((select v from s32 where k = 'r_circle'), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_event_act((select v from s32 where k = 'r_event'), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_teamup_act((select v from s32 where k = 'r_teamup'), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_feed_act((select v from s32 where k = 'r_feed'), 'hide') $$, 'not_found');
select test.expect_error($$ select public.admin_circle_official((select v from s32 where k = 'circle'), true) $$, 'not_found');
select test.expect_error($$ select public.admin_feed_decide((select v from s32 where k = 'confession'), true) $$, 'not_found');
select test.expect_error($$ select public.admin_confession_reveal((select v from s32 where k = 'confession'), 'checking the scope rule') $$, 'not_found');
select test.expect_error($$ select public.admin_feedback_done((select v from s32 where k = 'feedback')) $$, 'not_found');
reset role;

select test.as_user(test.uid(3203));
select test.eq('delta: one board report', (select count(*) from public.admin_board_reports('open', 200)), 1::bigint);
select test.eq('delta: one circle report', (select count(*) from public.admin_circle_reports('open', 200)), 1::bigint);
select test.eq('delta: one event report', (select count(*) from public.admin_event_reports('open', 200)), 1::bigint);
select test.eq('delta: one teamup report', (select count(*) from public.admin_teamup_reports('open', 200)), 1::bigint);
select test.eq('delta: one feed report', (select count(*) from public.admin_feed_reports('open', 200)), 1::bigint);
select public.admin_circle_official((select v from s32 where k = 'circle'), true);
select public.admin_feed_decide((select v from s32 where k = 'confession'), true);
select public.admin_board_act((select v from s32 where k = 'r_board'), 'dismiss');
select public.admin_circle_act((select v from s32 where k = 'r_circle'), 'dismiss');
select public.admin_event_act((select v from s32 where k = 'r_event'), 'dismiss');
select public.admin_teamup_act((select v from s32 where k = 'r_teamup'), 'dismiss');
select public.admin_feed_act((select v from s32 where k = 'r_feed'), 'dismiss');
select public.admin_feedback_done((select v from s32 where k = 'feedback'));
reset role;

delete from private.admins where user_id in (test.uid(3202), test.uid(3203));
delete from public.board_reports where reporter_id = test.uid(3207);
delete from public.circle_reports where reporter_id = test.uid(3207);
delete from public.event_reports where reporter_id = test.uid(3207);
delete from public.teamup_reports where reporter_id = test.uid(3207);
delete from public.feed_reports where reporter_id = test.uid(3207);
update private.config set value = value - 'delta.edu' where key = 'allowed_email_domains';
\echo p32 OK
