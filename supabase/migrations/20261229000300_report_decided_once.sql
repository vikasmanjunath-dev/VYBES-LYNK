-- A second moderator with a stale list could dismiss a report that had already led to a ban. Idempotent.
create or replace function public.admin_act(p_report uuid, p_action text, p_days int default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_r public.reports;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into v_r from public.reports where id = p_report for update;
  if not found or not private.admin_can_user(me, v_r.reported_id) or not private.admin_can_user(me, v_r.reporter_id) then raise exception 'not_found'; end if;
  if p_action not in ('dismiss', 'warn', 'suspend', 'ban', 'remove_photo', 'restore') then raise exception 'invalid_action'; end if;
  if v_r.status <> 'open' and p_action <> 'restore' then raise exception 'invalid_transition'; end if;   -- another moderator got there first
  if p_action <> 'dismiss' and (v_r.reported_id = me or private.is_admin(v_r.reported_id)) then raise exception 'forbidden'; end if;

  if p_action = 'warn' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'warned', v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status in ('suspended', 'banned') then private.sanctions.status else 'warned' end,
                                        note = excluded.note;
  elsif p_action = 'suspend' then
    insert into private.sanctions (user_id, status, until, note)
    values (v_r.reported_id, 'suspended', now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 365)), v_note)
    on conflict (user_id) do update set status = case when private.sanctions.status = 'banned' then 'banned' else 'suspended' end,
                                        until = excluded.until, note = excluded.note;
  elsif p_action = 'ban' then
    insert into private.sanctions (user_id, status, note) values (v_r.reported_id, 'banned', v_note)
    on conflict (user_id) do update set status = 'banned', until = null, note = excluded.note;
  elsif p_action = 'remove_photo' then
    update public.profiles set avatar_url = null where id = v_r.reported_id;
  elsif p_action = 'restore' then
    delete from private.sanctions where user_id = v_r.reported_id;
  end if;

  if p_action in ('suspend', 'ban') then
    update public.presence set is_live = false, lat = null, lng = null where user_id = v_r.reported_id;
  end if;

  update public.reports
     set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
         action = p_action, admin_note = v_note, resolved_by = me, resolved_at = now()
   where id = p_report;
end $$;
