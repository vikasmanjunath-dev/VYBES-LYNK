-- Campus isolation of the map and of confessions (20261226000000)
\set ON_ERROR_STOP 1
reset role;
update private.config set value = 'true'::jsonb where key = 'feed_enabled';
insert into public.campuses (slug, name, email_domains, bounds) values ('gam', 'Gamma College', array['gam.edu'], '{"south":13.0,"west":77.6,"north":13.01,"east":77.61}'::jsonb) on conflict (slug) do nothing;
update private.config set value = value || '"gam.edu"'::jsonb where key = 'allowed_email_domains' and not value ? 'gam.edu';
select test.mkuser(4101, 'k4101@college.edu', '1MS41AD101', 'Home Viewer', 2);
select test.mkuser(4102, 'k4102@gam.edu', '1MS41AD102', 'Far Person', 2);
select test.mkuser(4103, 'k4103@gam.edu', '1MS41AD103', 'Far Friend', 2);
update public.profile_private set visibility = 'everyone' where user_id = test.uid(4102);
update public.profiles set created_at = now() - interval '3 days' where id = test.uid(4102);
select test.as_user(test.uid(4102));
select public.record_location_consent();
select test.eq('other campus user is live', public.update_presence(13.005, 77.605), 'ok');
select public.feed_post('confession', 'Gamma confession p41 about the library', null, null);
reset role;
update public.feed_posts set status = 'active' where author_id = test.uid(4102);

select test.as_user(test.uid(4101));
select test.eq('no map person from another campus', (select count(*)::int from public.active_people() where id = test.uid(4102)), 0);
select test.eq('no map pin from another campus', position(test.uid(4102)::text in public.active_pins()::text), 0);
select test.eq('no confession from another campus', (select count(*)::int from public.feed_list('confession') where body like 'Gamma confession p41%'), 0);
select test.as_user(test.uid(4103));
select test.eq('same campus still sees the pin', (select count(*)::int from public.active_people() where id = test.uid(4102)), 1);
select test.eq('same campus still sees the confession', (select count(*)::int from public.feed_list('confession') where body like 'Gamma confession p41%'), 1);
reset role;
\echo p41 OK
