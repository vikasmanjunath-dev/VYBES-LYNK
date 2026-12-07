-- Report a single 1:1 chat message. Thin wrapper over report_user: the quoted text goes into the report
-- reason (so moderators still see it after an unconnect deletes the chat). Max 500 chars total.
create or replace function public.report_message(p_message uuid, p_reason text, p_category text default 'other')
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  m public.messages;
  v_quote text;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into m from public.messages where id = p_message;
  if not found then raise exception 'unavailable'; end if;
  if not exists (select 1 from public.connections c
                  where c.id = m.connection_id and c.status = 'accepted' and me in (c.requester_id, c.receiver_id)) then
    raise exception 'unavailable';
  end if;
  if m.sender_id = me then raise exception 'self_request'; end if;
  if char_length(v_reason) < 3 then raise exception 'invalid_report'; end if;
  v_quote := left(regexp_replace(m.body, '\s+', ' ', 'g'), 200);
  perform public.report_user(m.sender_id, left('Message: "' || v_quote || '" - ' || v_reason, 500), p_category);
end $$;

revoke all on function public.report_message(uuid, text, text) from public, anon;
grant execute on function public.report_message(uuid, text, text) to authenticated;
