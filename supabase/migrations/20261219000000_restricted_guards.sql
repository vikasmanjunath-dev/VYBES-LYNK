-- Suspended, banned and not-yet-onboarded accounts could still read chats and chat photos and run host actions (T-133).

CREATE OR REPLACE FUNCTION public.announce_delete(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v_circle uuid; v_author uuid;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.circle_throttle('circle_act', (private.cfg('circle_actions_per_hour') #>> '{}')::int);
  select a.circle_id, a.author_id into v_circle, v_author from public.club_announcements a where a.id = p_id;
  if v_circle is null then raise exception 'not_found'; end if;
  if v_author <> me and coalesce(private.circle_role(v_circle, me), 'member') not in ('owner', 'mod') and not private.admin_can_user(me, v_author) then raise exception 'forbidden'; end if;
  delete from public.club_announcements where id = p_id;
end $function$;

CREATE OR REPLACE FUNCTION public.chat_reactions(p_other uuid)
 RETURNS TABLE(message_id uuid, user_id uuid, reaction text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); v_c uuid;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(me, p_other);
  if v_c is null or private.is_blocked_pair(me, p_other) then return; end if;
  return query
    select r.message_id, r.user_id, r.reaction
      from public.message_reactions r join public.messages m on m.id = r.message_id
     where m.connection_id = v_c
     order by r.created_at desc
     limit 500;
end $function$;

CREATE OR REPLACE FUNCTION public.event_stats(p_id uuid)
 RETURNS TABLE(going integer, interested integer, waitlist integer, checked_in integer, capacity integer, phase text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); e public.events;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.events where id = p_id;
  if not found or (e.host_id <> me and not private.admin_can_user(me, e.host_id)) then raise exception 'not_found'; end if;
  return query select
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'going'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'interested'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.status = 'waitlist'),
    (select count(*)::int from public.event_rsvps r where r.event_id = p_id and r.checked_in_at is not null),
    e.capacity,
    case when e.status = 'cancelled' then 'cancelled'
         when coalesce(e.ends_at, e.starts_at + interval '3 hours') < now() then 'ended'
         when e.starts_at <= now() then 'live' else 'upcoming' end;
end $function$;

CREATE OR REPLACE FUNCTION public.group_delete(p_message uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  m public.group_messages;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  select * into m from public.group_messages where id = p_message;
  if not found or m.deleted_at is not null then return; end if;
  if m.sender_id <> me and not (private.group_member(m.scope, m.scope_id, me) and private.group_manager(m.scope, m.scope_id, me)) then
    raise exception 'forbidden';
  end if;
  update public.group_messages set deleted_at = now() where id = p_message;
end $function$;

CREATE OR REPLACE FUNCTION public.group_list(p_scope text, p_id uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, sender_id uuid, sender_name text, sender_avatar text, body text, created_at timestamp with time zone, deleted boolean, mine boolean, can_delete boolean, image_path text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  v_mgr boolean;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  v_mgr := private.group_manager(p_scope, p_id, me);
  return query
    select m.id, m.sender_id, p.full_name, p.avatar_url,
           case when m.deleted_at is null then m.body else '' end,
           m.created_at, m.deleted_at is not null, m.sender_id = me,
           m.deleted_at is null and (m.sender_id = me or v_mgr),
           case when m.deleted_at is null then m.image_path else null end
      from public.group_messages m
      join public.profiles p on p.id = m.sender_id
     where m.scope = p_scope and m.scope_id = p_id
       and (p_before is null or m.created_at < p_before)
       and (m.sender_id = me or (not private.is_blocked_pair(me, m.sender_id)
                                 and not exists (select 1 from public.mutes mu where mu.muter_id = me and mu.muted_id = m.sender_id)))
     order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $function$;

CREATE OR REPLACE FUNCTION public.group_mark_read(p_scope text, p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  if not private.group_member(p_scope, p_id, me) then raise exception 'forbidden'; end if;
  insert into public.group_reads (user_id, scope, scope_id) values (me, p_scope, p_id)
    on conflict (user_id, scope, scope_id) do update set last_read_at = now();
end $function$;

CREATE OR REPLACE FUNCTION public.group_report(p_message uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  m public.group_messages;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  select * into m from public.group_messages where id = p_message;
  if not found or m.deleted_at is not null or not private.group_member(m.scope, m.scope_id, me) then raise exception 'unavailable'; end if;
  if m.sender_id = me then raise exception 'self_request'; end if;
  perform public.report_user(m.sender_id,
    left('[group chat · ' || m.scope || '] "' || replace(left(m.body, 150), E'\n', ' ') || '" — ' || trim(coalesce(p_reason, '')), 500), 'other');
end $function$;

CREATE OR REPLACE FUNCTION public.list_messages(p_with uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 50)
 RETURNS SETOF messages
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  v_c uuid;
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(me, p_with);
  if v_c is null or private.is_blocked_pair(me, p_with) then return; end if;
  return query
    select * from public.messages m
     where m.connection_id = v_c and (p_before is null or m.created_at < p_before)
     order by m.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end $function$;

CREATE OR REPLACE FUNCTION public.mark_read(p_with uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_c uuid;
begin
  perform private.assert_active();
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  v_c := private.chat_connection(auth.uid(), p_with);
  if v_c is null then return; end if;
  update public.messages set read_at = now()
   where connection_id = v_c and sender_id = p_with and read_at is null;
end $function$;

CREATE OR REPLACE FUNCTION public.official_clubs()
 RETURNS TABLE(id uuid, name text, topic text, member_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin

  perform private.assert_active();
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return query select c.id, c.name, c.topic, c.member_count from public.circles c
   where c.official and c.status = 'active' and (c.created_by is null or not private.is_blocked_pair(auth.uid(), c.created_by))
   order by c.member_count desc, c.name limit 100;
end $function$;

CREATE OR REPLACE FUNCTION public.timetable_get()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'share', coalesce((select s.share from public.timetable_settings s where s.user_id = me), false),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = me), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.verification_status(p_ids uuid[])
 RETURNS TABLE(id uuid, verification text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.assert_active();
  select p.id, p.verification
    from public.profiles p
   where p.id = any ((coalesce(p_ids, '{}'::uuid[]))[1:100])
     and auth.uid() is not null
     and (p.id = auth.uid() or (not private.is_blocked_pair(auth.uid(), p.id) and not private.is_restricted(p.id)))
$function$;

CREATE OR REPLACE FUNCTION public.vibe_result_get(p_user uuid DEFAULT NULL::uuid)
 RETURNS TABLE(top_vibe text, runner_up text, taken_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); target uuid := coalesce(p_user, auth.uid());
begin
  perform private.assert_active();
  if me is null then raise exception 'not_authenticated'; end if;
  if target <> me and (private.is_blocked_pair(me, target) or private.is_restricted(target)) then return; end if;
  return query select v.top_vibe, v.runner_up, v.taken_at from public.vibe_results v where v.user_id = target;
end $function$;

CREATE OR REPLACE FUNCTION public.media_access(p_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  v_scope text := split_part(p_path, '/', 1);
  v_id uuid;
begin
  if me is null or private.is_restricted(me) or p_path !~ '^(dm|circle|event|teamup)/[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9-]{8,64}\.jpg$' then return false; end if;
  v_id := split_part(p_path, '/', 2)::uuid;
  if v_scope = 'dm' then
    return exists (select 1 from public.connections c where c.id = v_id and c.status = 'accepted' and me in (c.requester_id, c.receiver_id)
                    and not private.is_blocked_pair(c.requester_id, c.receiver_id));
  end if;
  return private.group_member(v_scope, v_id, me);
end $function$;

-- (select ...) makes the caller check run once per query instead of once per row.
-- The same accounts could also read chats and other profiles straight from the tables (Realtime needs those rules).
alter policy messages_select on public.messages
  using (private.is_chat_member(connection_id, auth.uid()) and not (select private.is_restricted(auth.uid())));
alter policy profiles_select on public.profiles
  using (id = auth.uid() or (not (select private.is_restricted(auth.uid())) and not private.is_blocked_pair(auth.uid(), id) and not private.is_restricted(id)));
