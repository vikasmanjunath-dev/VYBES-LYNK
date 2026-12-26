-- Per-campus admin scope D+E (migration 20261218000000) and the guard against new unscoped admin checks
\set ON_ERROR_STOP 1
create temp table s33 (k text primary key, v uuid);
grant all on s33 to public;
insert into public.campuses (slug, name, email_domains) values ('eps', 'Epsilon College', array['eps.edu']) on conflict (slug) do nothing;
update private.config set value = value || '"eps.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'eps.edu';
-- 3301 super, 3302 home moderator, 3303 eps moderator, 3306 eps host
select test.mkuser(3301, 'k3301@college.edu', '1MS33AD301', 'Super Mod', 3);
select test.mkuser(3302, 'k3302@college.edu', '1MS33AD302', 'Home Mod', 3);
select test.mkuser(3303, 'k3303@eps.edu', '1MS33AD303', 'Eps Mod', 3);
select test.mkuser(3306, 'k3306@eps.edu', '1MS33AD306', 'Eps Host', 3);
update public.profiles set created_at = now() - interval '3 days' where id in (test.uid(3301), test.uid(3302), test.uid(3303), test.uid(3306));
insert into private.admins (user_id) values (test.uid(3301));
insert into private.admins (user_id, campus_id) values (test.uid(3302), private.default_campus());
insert into private.admins (user_id, campus_id) select test.uid(3303), id from public.campuses where slug = 'eps';
select test.as_user(test.uid(3306));
select public.event_create('Eps meetup', 'social', now() + interval '3 days');
reset role;
insert into s33 select 'event', id from public.events where host_id = test.uid(3306);

select test.eq('home mod does not manage an eps event', private.group_manager('event', (select v from s33 where k = 'event'), test.uid(3302)), false);
select test.eq('eps mod does', private.group_manager('event', (select v from s33 where k = 'event'), test.uid(3303)), true);
select test.eq('super does', private.group_manager('event', (select v from s33 where k = 'event'), test.uid(3301)), true);

-- a chat photo opens to a moderator only with an open report from that chat (20261223)
select test.mkuser(3307, 'k3307@eps.edu', '1MS33AD307', 'Eps Friend', 3);
create temp table c33 (id uuid);
grant all on c33 to public;
with c as (insert into public.connections (requester_id, receiver_id, status) values (test.uid(3307), test.uid(3306), 'accepted')
           on conflict do nothing returning id) insert into c33 select id from c;
insert into public.reports (reporter_id, reported_id, reason, category) values (test.uid(3307), test.uid(3306), 'photo', 'other');
insert into private.report_photos (report_id, path)
  select r.id, 'dm/' || (select id from c33)::text || '/' || test.uid(3306)::text || '/abcdefgh.jpg' from public.reports r where r.reporter_id = test.uid(3307) and r.reported_id = test.uid(3306);
select test.as_user(test.uid(3302));
select test.expect_error($$ select * from public.event_stats((select v from s33 where k = 'event')) $$, 'not_found');
select test.eq('home mod: no eps chat photo', public.media_read('dm/' || (select id from c33)::text || '/' || test.uid(3306)::text || '/abcdefgh.jpg'), false);
select test.expect_error($$ select * from public.admin_client_errors(7) $$, 'forbidden');
select test.expect_error($$ select public.admin_import_roster('[]'::jsonb) $$, 'forbidden');
select test.eq('campus insights: no global errors', (public.admin_insights(7) -> 'totals' ->> 'errors_today')::int, 0);
reset role;

select test.as_user(test.uid(3303));
select test.eq('eps mod: event stats', (select count(*) from public.event_stats((select v from s33 where k = 'event'))), 1::bigint);
select test.eq('eps mod: eps chat photo (reported)', public.media_read('dm/' || (select id from c33)::text || '/' || test.uid(3306)::text || '/abcdefgh.jpg'), true);
reset role;
delete from auth.users where id = test.uid(3307);   -- the extra student must not count in the insights below
select test.as_user(test.uid(3303));
select test.eq('eps insights count eps students only', (public.admin_insights(7) -> 'totals' ->> 'students')::int, 2);
reset role;

select test.as_user(test.uid(3301));
select test.eq('super insights count everyone', (public.admin_insights(7) -> 'totals' ->> 'students')::int > 2, true);
select count(*) from public.admin_client_errors(7);
reset role;

-- guard: a new function that checks for a moderator must also check the scope, or be added here on purpose
select test.eq('unscoped admin checks',
  (select coalesce(string_agg(p.proname, ',' order by p.proname), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ 'private\.(is_admin\(|admins\M)' and p.prosrc !~ '(admin_can|admin_can_user|is_super_admin)\('
      and p.proname not in ('am_i_admin', 'board_create', 'admin_insights',  -- admin_insights filters by its own v_scope
         'is_admin', 'is_super_admin', 'admin_can', 'admin_can_user')), ''::text);
select test.eq('no policy checks is_admin', (select count(*) from pg_policies where coalesce(qual, '') || coalesce(with_check, '') like '%is_admin%'), 0::bigint);

delete from private.admins where user_id in (test.uid(3301), test.uid(3302), test.uid(3303));
update private.config set value = value - 'eps.edu' where key = 'allowed_email_domains';
\echo p33 OK
