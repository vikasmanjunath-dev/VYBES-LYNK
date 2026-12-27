-- Once a meet-up had passed, no other circle detail could be saved without clearing it. Idempotent.
create or replace function public.circle_update(p_id uuid, p_description text, p_topic text, p_meet_at timestamptz, p_meet_note text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_role text;
  v_desc text := private.circle_text(p_description, true);
  v_note text := nullif(private.circle_text(p_meet_note), '');
  v_topic text := lower(trim(coalesce(p_topic, 'other')));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select m.role into v_role from public.circle_members m join public.circles c on c.id = m.circle_id
   where m.circle_id = p_id and m.user_id = me and c.status = 'active';
  if v_role is null then raise exception 'forbidden'; end if;
  if v_role not in ('owner', 'mod') then raise exception 'forbidden'; end if;
  if char_length(v_desc) > 280 or char_length(coalesce(v_note, '')) > 120
     or v_topic not in ('academics', 'tech', 'sports', 'arts', 'music', 'gaming', 'food', 'outdoors', 'social', 'wellness', 'career', 'other')
     or (p_meet_at is not null and (p_meet_at > now() + interval '90 days' or (p_meet_at < now() - interval '1 hour'
          and not exists (select 1 from public.circles c where c.id = p_id and date_trunc('minute', c.meet_at) = date_trunc('minute', p_meet_at)))))   -- a passed meet-up, sent back unchanged
  then raise exception 'invalid_circle'; end if;
  update public.circles set description = v_desc, meet_at = p_meet_at, meet_note = v_note, updated_at = now(),
         topic = case when v_role = 'owner' then v_topic else topic end
   where id = p_id;
end $$;
