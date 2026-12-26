-- The retention periods promised in the Privacy Policy, checked by ageing records and running the clean-up jobs.
\set ON_ERROR_STOP 1
reset role;
update private.config set value = '365' where key in ('chat_retention_days', 'report_evidence_retention_days');
update private.config set value = 'true' where key = 'feed_enabled';
select test.mkuser(3801, 'k3801@college.edu', '1MS38AD801', 'Old Data', 3);
select test.mkuser(3802, 'k3802@college.edu', '1MS38AD802', 'Old Friend', 3);

insert into public.connections (requester_id, receiver_id, status) values (test.uid(3801), test.uid(3802), 'accepted');
insert into public.messages (connection_id, sender_id, body, created_at)
  select id, test.uid(3801), b, now() - a from public.connections, (values ('r38-old', interval '366 days'), ('r38-new', interval '364 days')) v(b, a)
  where requester_id = test.uid(3801);
insert into public.teamups (author_id, kind, title, slots, expires_at) select test.uid(3801), 'study', t, 2, now() - a
  from (values ('r38 old', interval '31 days'), ('r38 new', interval '29 days')) v(t, a);
insert into public.events (host_id, title, category, starts_at, ends_at) select test.uid(3801), t, 'tech', now() - a - interval '1 hour', now() - a
  from (values ('r38 old', interval '31 days'), ('r38 new', interval '29 days')) v(t, a);
insert into public.board_posts (author_id, kind, title, expires_at) select test.uid(3801), 'lost', t, now() - a
  from (values ('r38 old', interval '31 days'), ('r38 new', interval '29 days')) v(t, a);
insert into public.app_feedback (user_id, kind, body, status, closed_at) select test.uid(3801), 'bug', t, 'done', now() - a
  from (values ('r38 old', interval '181 days'), ('r38 new', interval '179 days')) v(t, a);
insert into public.feed_posts (author_id, kind, body, expires_at) select test.uid(3801), 'story', t, now() - a
  from (values ('r38 old', interval '4 days'), ('r38 new', interval '2 days')) v(t, a);
insert into public.study_rooms (host_id, name, focus_min, break_min, ends_at) select test.uid(3801), t, 25, 5, now() - a
  from (values ('r38 old', interval '25 hours'), ('r38 new', interval '23 hours')) v(t, a);
insert into private.client_errors (day, fingerprint, kind, name, message, route, release)
  select current_date - d, 'r38-' || d, 'error', 'E', 'm', '/', 'x' from (values (31), (29)) v(d);
insert into private.banned_usn (usn_hash, until) values ('r38-ended', now() - interval '1 minute'), ('r38-running', now() + interval '1 day');
insert into private.report_evidence (usn_hash, report_id, reason, reported_at, retain_until)
  values ('r38', gen_random_uuid(), 'r38 old', now() - interval '400 days', now() - interval '1 day');
insert into private.device_tokens (user_id, token, platform, updated_at) values
  (test.uid(3801), repeat('o', 40), 'android', now() - interval '91 days'), (test.uid(3802), repeat('n', 40), 'android', now() - interval '89 days');
insert into private.appeals (user_id, message, status, decided_at) values (test.uid(3801), 'r38 appeal message', 'upheld', now() - interval '366 days');

select private.prune_expired(), private.prune_extra(), private.prune_feed(), private.prune_study(), private.prune_monitor(), private.prune_feedback();

select test.eq('chat: 12 months', (select string_agg(body, ',') from public.messages where body like 'r38%'), 'r38-new');
select test.eq('team-ups: 30 days after the end', (select string_agg(title, ',') from public.teamups where title like 'r38%'), 'r38 new');
select test.eq('events: 30 days after the end', (select string_agg(title, ',') from public.events where title like 'r38%'), 'r38 new');
select test.eq('boards: 30 days after expiry', (select string_agg(title, ',') from public.board_posts where title like 'r38%'), 'r38 new');
select test.eq('feedback: 180 days after closing', (select string_agg(body, ',') from public.app_feedback where body like 'r38%'), 'r38 new');
select test.eq('feed: 3 days after expiry', (select string_agg(body, ',') from public.feed_posts where body like 'r38%'), 'r38 new');
select test.eq('study rooms: a day after the end', (select string_agg(name, ',') from public.study_rooms where name like 'r38%'), 'r38 new');
select test.eq('crash reports: 30 days', (select string_agg(fingerprint, ',') from private.client_errors where fingerprint like 'r38%'), 'r38-29');
select test.eq('suspension fingerprint ends with the suspension', (select string_agg(usn_hash, ',') from private.banned_usn where usn_hash like 'r38%'), 'r38-running');
select test.eq('report evidence past its date', (select count(*)::int from private.report_evidence where usn_hash = 'r38'), 0);
select test.eq('unused push tokens: 90 days', (select count(*)::int from private.device_tokens where user_id in (test.uid(3801), test.uid(3802))), 1);
select test.eq('decided appeals', (select count(*)::int from private.appeals where user_id = test.uid(3801)), 0);
update private.config set value = 'false' where key = 'feed_enabled';

-- "Who can see it": the sentences that had no direct check
reset role;
select test.mkuser(3803, 'k3803@college.edu', '1MS38AD803', 'Third Person', 3);
insert into private.admins (user_id) values (test.uid(3803));

update public.profile_private set show_age = false where user_id = test.uid(3801);
select test.eq('age hidden unless switched on', (select age from public.profiles where id = test.uid(3801)), null::smallint);
update public.profile_private set show_age = true where user_id = test.uid(3801);
select test.eq('age shown when switched on', (select age is not null from public.profiles where id = test.uid(3801)), true);

create temp table t38 as select c.id as conn, m.id as msg from public.connections c join public.messages m on m.connection_id = c.id where c.requester_id = test.uid(3801);
grant all on t38 to public;
select test.as_user(test.uid(3802));
select public.react_message((select msg from t38), 'like');
select test.as_user(test.uid(3803));
select test.eq('an administrator cannot read a chat', (select count(*)::int from public.messages where id = (select msg from t38)), 0);
select test.eq('reactions are private to the two people', (select count(*)::int from public.chat_reactions(test.uid(3801))), 0);
select test.as_user(test.uid(3802));
select public.unconnect((select conn from t38));
reset role;
select test.eq('removing the connection erases the chat', (select count(*)::int from public.messages where id = (select msg from t38)), 0);
select test.eq('and its reactions', (select count(*)::int from public.message_reactions where message_id = (select msg from t38)), 0);
delete from private.admins where user_id = test.uid(3803);
\echo p38 OK
