-- US-CHT-1: a moderator may open a chat photo only to judge a report. Until now any moderator in scope could open any
-- chat photo through the API. Access now needs an open report against the sender, made by someone in that same chat.
create or replace function public.media_read(p_path text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_scope text := split_part(p_path, '/', 1);
  v_id uuid;
  v_from uuid;
begin
  if public.media_access(p_path) then return true; end if;
  if p_path !~ '^(dm|circle|event|teamup)/[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9-]{8,64}\.jpg$' then return false; end if;
  v_id := split_part(p_path, '/', 2)::uuid;
  v_from := split_part(p_path, '/', 3)::uuid;
  if not coalesce(private.admin_can_user(auth.uid(), v_from), false) then return false; end if;
  return exists (select 1 from public.reports r where r.reported_id = v_from and r.status = 'open'
    and case when v_scope = 'dm'
             then exists (select 1 from public.connections c where c.id = v_id and r.reporter_id in (c.requester_id, c.receiver_id))
             else private.group_member(v_scope, v_id, r.reporter_id) end);
end $$;
revoke all on function public.media_read(text) from public, anon;
grant execute on function public.media_read(text) to authenticated;
