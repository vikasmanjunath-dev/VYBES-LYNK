-- Removes everything e2e_seed.sql created (and anything the rehearsal created for those users). Safe to run repeatedly.
delete from auth.users where email like 'e2e.%' and (raw_user_meta_data ->> 'usn') in ('1DS99CS901','1DS99CS902');
delete from private.usn_roster where batch = 'e2e';
select (select count(*) from auth.users where email like 'e2e.%') as e2e_users_left,
       (select count(*) from public.profiles where full_name like 'E2E %') as e2e_profiles_left,
       (select count(*) from private.usn_roster where batch = 'e2e') as e2e_roster_left;
