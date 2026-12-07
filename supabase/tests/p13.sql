-- Group chat depth (migration 20261126000000)
\set ON_ERROR_STOP 1
select test.mkuser(1301, 'k1301@college.edu', '1MS21CS131', 'Owner Q', 2);
select test.mkuser(1302, 'k1302@college.edu', '1MS21CS132', 'Member R', 2);
select test.mkuser(1303, 'k1303@college.edu', '1MS21CS133', 'Outsider S', 2);
create temp table gt (k text primary key, v uuid);
grant all on gt to authenticated;
select test.as_user(test.uid(1301));
insert into gt values ('c', public.circle_create('Depth club', 'Depth', 'other'));
select test.as_user(test.uid(1302));
select public.circle_join((select v from gt where k = 'c'));
select public.register_device(repeat('m', 40), 'android');

-- signals: members see their group's row only
select test.as_user(test.uid(1301));
select public.group_send('circle', (select v from gt where k = 'c'), 'first!');
select test.eq('owner sees the signal', (select count(*) from public.group_signals), 1::bigint);
select test.as_user(test.uid(1303));
select test.eq('outsider sees no signals', (select count(*) from public.group_signals), 0::bigint);

-- unread
select test.as_user(test.uid(1302));
select test.eq('member has 1 unread', (select unread from public.group_unread() where scope_id = (select v from gt where k = 'c')), 1::bigint);
select public.group_mark_read('circle', (select v from gt where k = 'c'));
select test.eq('read clears it', (select unread from public.group_unread() where scope_id = (select v from gt where k = 'c')), 0::bigint);
select test.as_user(test.uid(1301));
select public.group_send('circle', (select v from gt where k = 'c'), 'second');
select test.eq('sender never has unread from self', (select unread from public.group_unread() where scope_id = (select v from gt where k = 'c')), 0::bigint);
select test.as_user(test.uid(1302));
select test.eq('new message is unread again', (select unread from public.group_unread() where scope_id = (select v from gt where k = 'c')), 1::bigint);
select test.as_user(test.uid(1303));
select test.eq('outsider has no groups', (select count(*) from public.group_unread()), 0::bigint);
select test.expect_error(format($$ select public.group_mark_read('circle', %L) $$, (select v from gt where k = 'c')), 'forbidden');

-- push: member with a device is buzzed once per 2 minutes, never the sender; notify=false silences
reset role;
select test.eq('one push queued for the member', (select count(*) from private.push_outbox where user_id = test.uid(1302) and url like '/circles/%'), 1::bigint);
select test.eq('none for the sender', (select count(*) from private.push_outbox where user_id = test.uid(1301)), 0::bigint);
delete from private.push_outbox;
select test.as_user(test.uid(1302));
select public.group_set_notify('circle', (select v from gt where k = 'c'), false);
select test.as_user(test.uid(1301));
select public.group_send('circle', (select v from gt where k = 'c'), 'third');
reset role;
select test.eq('muted group: no push', (select count(*) from private.push_outbox), 0::bigint);
do $$ begin raise notice 'p13 OK'; end $$;
