-- Latest club notices across the official clubs I belong to (dashboard card). Additive; reads club_announcements only.
create or replace function public.announce_feed()
returns table (id uuid, circle_id uuid, circle_name text, body text, pinned boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  return query
    select a.id, a.circle_id, c.name, a.body, a.pinned, a.created_at
      from public.club_announcements a
      join public.circles c on c.id = a.circle_id and c.status = 'active' and c.official
      join public.circle_members m on m.circle_id = a.circle_id and m.user_id = me
     where a.expires_at > now() and not private.is_blocked_pair(me, a.author_id)
     order by a.pinned desc, a.created_at desc limit 5;
end $$;
revoke all on function public.announce_feed() from public, anon;
grant execute on function public.announce_feed() to authenticated;
