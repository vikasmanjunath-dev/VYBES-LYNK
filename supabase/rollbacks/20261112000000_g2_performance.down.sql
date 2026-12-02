-- DOWN for 20261112000000_g2_performance.sql : restores the init-schema active_people() and removes the additions.
drop function if exists public.active_count();
drop function if exists public.active_pins(timestamptz);

create or replace function public.active_people()
returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz,
  lat double precision, lng double precision, last_seen timestamptz
) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at,
         pr.lat, pr.lng, pr.last_seen
    from public.presence pr
    join public.profiles p on p.id = pr.user_id
   where auth.uid() is not null
     and not private.is_restricted(auth.uid())
     and pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null
     and pr.last_seen > now() - make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int)
     and (p.id = auth.uid() or (not private.is_blocked_pair(auth.uid(), p.id)
                                and not private.is_restricted(p.id)
                                and private.can_see_on_map(auth.uid(), p.id)))
$$;
revoke all on function public.active_people() from public, anon;
grant execute on function public.active_people() to authenticated;

drop function if exists private.map_rows(uuid, timestamptz);
drop trigger if exists presence_touch on public.presence;
drop function if exists private.presence_touch();
drop index if exists public.presence_live_cover;
drop index if exists public.presence_changed_idx;
drop index if exists public.messages_sender_idx;
alter table public.presence drop column if exists changed_at;
