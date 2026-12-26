-- Rollback for 20261225000000_review_fixes.sql (held photos are forgotten)
CREATE OR REPLACE FUNCTION public.group_unread()
 RETURNS TABLE(scope text, scope_id uuid, name text, unread bigint, last_at timestamp with time zone, notify boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query
  with mine as (
    select 'circle'::text as s, c.id as i, c.name as n from public.circle_members m join public.circles c on c.id = m.circle_id
     where m.user_id = me and c.status = 'active'
    union all
    select 'event', e.id, e.title from public.events e
     where e.status <> 'hidden' and (e.host_id = me or exists (select 1 from public.event_rsvps r where r.event_id = e.id and r.user_id = me and r.status = 'going'))
    union all
    select 'teamup', t.id, t.title from public.teamups t
     where t.status <> 'hidden' and (t.author_id = me or exists (select 1 from public.teamup_responses r where r.teamup_id = t.id and r.user_id = me and r.status = 'accepted'))
  )
  select mine.s, mine.i, mine.n,
         (select count(*) from public.group_messages g
           where g.scope = mine.s and g.scope_id = mine.i and g.sender_id <> me and g.deleted_at is null
             and g.created_at > coalesce(gr.last_read_at, now() - interval '3 days')
             and not private.is_blocked_pair(me, g.sender_id)
             and not exists (select 1 from public.mutes mu where mu.muter_id = me and mu.muted_id = g.sender_id)),
         (select max(g.created_at) from public.group_messages g where g.scope = mine.s and g.scope_id = mine.i),
         coalesce(gr.notify, true)
    from mine left join public.group_reads gr on gr.user_id = me and gr.scope = mine.s and gr.scope_id = mine.i
   order by 5 desc nulls last
   limit 100;
end $function$;

CREATE OR REPLACE FUNCTION public.unread_counts()
 RETURNS TABLE(sender_id uuid, n bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.sender_id, count(*)
    from public.messages m
    join public.connections c on c.id = m.connection_id and c.status = 'accepted'
   where auth.uid() is not null
     and m.sender_id <> auth.uid() and m.read_at is null
     and auth.uid() in (c.requester_id, c.receiver_id)
     and not private.is_blocked_pair(c.requester_id, c.receiver_id)
   group by m.sender_id
$function$;

CREATE OR REPLACE FUNCTION public.my_report_outcomes(p_limit integer DEFAULT 30)
 RETURNS TABLE(kind text, subject text, created_at timestamp with time zone, resolved_at timestamp with time zone, outcome text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return query
  with r as (
    select 'person'::text as kind, p.full_name as subject, x.created_at, x.resolved_at, x.status, x.action
      from public.reports x join public.profiles p on p.id = x.reported_id where x.reporter_id = me
    union all
    select 'circle', c.name, x.created_at, x.resolved_at, x.status, x.action
      from public.circle_reports x join public.circles c on c.id = x.circle_id where x.reporter_id = me
    union all
    select 'teamup', t.title, x.created_at, x.resolved_at, x.status, x.action
      from public.teamup_reports x join public.teamups t on t.id = x.teamup_id where x.reporter_id = me
    union all
    select 'event', e.title, x.created_at, x.resolved_at, x.status, x.action
      from public.event_reports x join public.events e on e.id = x.event_id where x.reporter_id = me
  )
  select r.kind, r.subject, r.created_at, r.resolved_at,
         case when r.status = 'open' then 'open'
              when r.status = 'dismissed' or r.action = 'restore' then 'no_action'
              else 'action_taken' end
    from r
   order by r.created_at desc
   limit least(greatest(coalesce(p_limit, 30), 1), 50);
end $function$;

CREATE OR REPLACE FUNCTION public.in_group(p_scope text, p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.group_member(p_scope, p_id, auth.uid())
$function$;

CREATE OR REPLACE FUNCTION public.report_message(p_message uuid, p_reason text, p_category text DEFAULT 'other'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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

CREATE OR REPLACE FUNCTION private.push_on_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a record;
begin
  for a in select x.user_id from private.admins x
            where x.user_id not in (new.reporter_id, new.reported_id) and private.admin_can_user(x.user_id, new.reported_id)
  loop
    if not exists (select 1 from private.push_outbox o where o.user_id = a.user_id and o.url = '/admin' and o.sent_at is null) then
      perform private.push_enqueue(a.user_id, 'New report', 'Open the moderator area to review it', '/admin');
    end if;
  end loop;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.media_read(p_path text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;

CREATE OR REPLACE FUNCTION public.purge_claim(p_limit integer DEFAULT 50)
 RETURNS TABLE(id bigint, bucket text, path text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update private.storage_purge q set attempts = q.attempts + 1
   where q.id in (select x.id from private.storage_purge x
                   where x.processed_at is null and x.attempts < 10
                   order by x.id limit least(greatest(coalesce(p_limit, 50), 1), 200) for update skip locked)
  returning q.id, q.bucket, q.path
$function$;

alter policy connections_select on public.connections using ((((requester_id = auth.uid()) OR (receiver_id = auth.uid())) AND (NOT private.is_blocked_pair(requester_id, receiver_id)) AND (NOT private.is_restricted(
CASE
    WHEN (requester_id = auth.uid()) THEN receiver_id
    ELSE requester_id
END))));
alter policy "avatars update own folder" on storage.objects using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
drop function if exists public.admin_report_photos(uuid[]);
drop function if exists private.hold_photo(uuid, uuid, text);
drop function if exists private.add_to_report(uuid, uuid, text, text, text);
drop table if exists private.report_photos;

create or replace function private.export_extras(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'saved_filters', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'filters', s.filters, 'created_at', s.created_at) order by s.created_at)
                                 from public.saved_filters s where s.user_id = p_user), '[]'::jsonb),
    'vibe_result', (select jsonb_build_object('top_vibe', v.top_vibe, 'runner_up', v.runner_up, 'taken_at', v.taken_at) from public.vibe_results v where v.user_id = p_user),
    'event_checkins', coalesce((select jsonb_agg(jsonb_build_object('event_id', r.event_id, 'checked_in_at', r.checked_in_at) order by r.checked_in_at)
                                 from public.event_rsvps r where r.user_id = p_user and r.checked_in_at is not null), '[]'::jsonb),
    'board_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'created_at', v.created_at) order by v.created_at)
                               from public.board_votes v where v.user_id = p_user), '[]'::jsonb),
    'feed_posts', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'options', f.options, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                              from public.feed_posts f where f.author_id = p_user), '[]'::jsonb),
    'feed_votes', coalesce((select jsonb_agg(jsonb_build_object('post_id', v.post_id, 'option', v.option, 'created_at', v.created_at) order by v.created_at)
                              from public.feed_votes v where v.user_id = p_user), '[]'::jsonb),
    'club_announcements', coalesce((select jsonb_agg(jsonb_build_object('circle_id', a.circle_id, 'body', a.body, 'pinned', a.pinned, 'created_at', a.created_at) order by a.created_at)
                                     from public.club_announcements a where a.author_id = p_user), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'body', f.body, 'page', f.page, 'status', f.status, 'created_at', f.created_at) order by f.created_at)
                            from public.app_feedback f where f.user_id = p_user), '[]'::jsonb),
    'timetable', jsonb_build_object(
      'share', coalesce((select s.share from public.timetable_settings s where s.user_id = p_user), false),
      'slots', coalesce((select jsonb_agg(jsonb_build_object('day', t.day, 'start', t.start_min, 'end', t.end_min) order by t.day, t.start_min) from public.timetable_slots t where t.user_id = p_user), '[]'::jsonb)),
    'feed_hearts', coalesce((select jsonb_agg(jsonb_build_object('post_id', h.post_id, 'created_at', h.created_at) order by h.created_at)
                               from public.feed_hearts h where h.user_id = p_user), '[]'::jsonb),
    'feed_reports', coalesce((select jsonb_agg(jsonb_build_object('post_id', r.post_id, 'reason', r.reason, 'status', r.status) order by r.id)
                                from public.feed_reports r where r.reporter_id = p_user), '[]'::jsonb),
    'study_rooms_hosted', coalesce((select jsonb_agg(jsonb_build_object('name', s.name, 'subject', s.subject, 'started_at', s.started_at) order by s.started_at)
                                      from public.study_rooms s where s.host_id = p_user), '[]'::jsonb),
    'study_rooms_joined', coalesce((select jsonb_agg(jsonb_build_object('room_id', m.room_id, 'joined_at', m.joined_at) order by m.joined_at)
                                      from public.study_room_members m where m.user_id = p_user), '[]'::jsonb),
    'removed_from_circles', coalesce((select jsonb_agg(jsonb_build_object('circle_id', b.circle_id, 'created_at', b.created_at) order by b.created_at)
                                        from public.circle_bans b where b.user_id = p_user), '[]'::jsonb)
  )
$$;
