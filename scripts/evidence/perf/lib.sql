-- Benchmark fixtures: uid helper + synthetic campus (25 % of students live inside the campus box, ~8 connections each).
create or replace function test.uid(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
grant execute on function test.uid(int) to public, anon, authenticated;

create or replace function test.seed(g_from int, g_to int) returns void language plpgsql as $$
declare
  br text[] := array['CSE','ECE','ME','CV','ISE','AIM','EEE','BT'];
  ints text[] := array['music','gaming','coding','football','cricket','anime','photography','dance','reading','travel','art','gym','cinema','chess','robotics','startups'];
begin
  insert into auth.users(id, email, raw_user_meta_data)
  select test.uid(g), 'u' || g || '@college.edu',
         jsonb_build_object('usn', (1 + (g/5000) % 4) || 'D' || chr(83 + g/20000) || (18 + (g/1000) % 5) || br[1 + g % 8] || lpad((g % 1000)::text, 3, '0'),
           'full_name', 'Student ' || g || ' ' || (array['Rao','Nair','Iyer','Khan','Patel','Singh'])[1 + g % 6],
           'branch', br[1 + g % 8], 'course', 'B.E.', 'year', 1 + g % 4, 'age', 18 + g % 6, 'accepted_terms', true)
  from generate_series(g_from, g_to - 1) g on conflict do nothing;
  update public.profiles p set interests = array(select distinct ints[1 + ((g*7 + k*3) % 16)] from generate_series(1,3) k), bio = 'hello ' || g
    from (select id, row_number() over () g from public.profiles) s where s.id = p.id and p.interests = '{}';
  update public.profile_private set location_consent_at = now() where location_consent_at is null;
  update public.profile_private set visibility = 'everyone';          -- worst case for the map query: everybody visible
  update public.presence set is_live = true, last_seen = now(), lat = round((12.8224 + random()*0.0054)::numeric, 4), lng = round((77.5123 + random()*0.0056)::numeric, 4)
   where mod(abs(hashtext(user_id::text)), 4) = 0;
  insert into public.connections(requester_id, receiver_id, status)
  select a.id, b.id, 'accepted' from (select id, row_number() over (order by id) rn from public.profiles) a
   join (select id, row_number() over (order by id) rn from public.profiles) b on b.rn = a.rn + 1 + (a.rn % 7) * 13 and b.rn <= (select count(*) from public.profiles)
  on conflict do nothing;
end $$;
