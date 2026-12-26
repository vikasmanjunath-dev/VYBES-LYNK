-- Fixes from the review of 20261219-24: reads a suspended account still had, reported photos lost on block and not visible
-- to moderators, a report alert that could be silenced for days, and overwriting an avatar while suspended.
create table if not exists private.report_photos (
  report_id uuid not null references public.reports (id) on delete cascade,
  path      text not null,
  held_at   timestamptz not null default now(),
  note      text check (note is null or char_length(note) <= 500),   -- what was said when this photo joined an open report
  primary key (report_id, path)
);
create index if not exists report_photos_path_idx on private.report_photos (path);
alter table private.report_photos enable row level security;
revoke all on private.report_photos from public, anon, authenticated;

-- A photo reported by someone who already has an open report about its sender joins that report: the new words are kept with the photo (the report's own text is never cut),
-- a more serious category replaces a lighter one and moderators are alerted again. False when there is no open report.
-- A held photo is kept and viewable for at most 90 days, even if nobody closes the report.
create or replace function private.add_to_report(p_reporter uuid, p_reported uuid, p_path text, p_line text, p_category text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v public.reports;
  a record;
  rank constant text[] := array['other', 'spam', 'inappropriate', 'impersonation', 'harassment', 'stalking'];
begin
  select * into v from public.reports where reporter_id = p_reporter and reported_id = p_reported and status = 'open' for update;
  if not found then return false; end if;
  if p_category is null or not p_category = any (rank) then raise exception 'invalid_report'; end if;
  if exists (select 1 from private.report_photos h where h.report_id = v.id and h.path = p_path) then raise exception 'already_reported'; end if;
  if (select count(*) from private.report_photos h where h.report_id = v.id) >= 10 then raise exception 'rate_limited'; end if;
  insert into private.report_photos (report_id, path, note) values (v.id, p_path, left(p_line, 500));
  update public.reports set category = case when array_position(rank, p_category) > coalesce(array_position(rank, v.category), 0) then p_category else v.category end
   where id = v.id;
  for a in select x.user_id from private.admins x
            where x.user_id not in (p_reporter, p_reported) and private.admin_can_user(x.user_id, p_reported) and private.admin_can_user(x.user_id, p_reporter)
  loop
    if not exists (select 1 from private.push_outbox o where o.user_id = a.user_id and o.url = '/admin' and o.sent_at is null
                     and o.attempts < 3 and o.created_at > now() - interval '15 minutes') then
      perform private.push_enqueue(a.user_id, 'New report', 'Open the moderator area to review it', '/admin');
    end if;
  end loop;
  return true;
end $$;
revoke all on function private.add_to_report(uuid, uuid, text, text, text) from public, anon, authenticated;

-- records the photo of a report that was just created
create or replace function private.hold_photo(p_reporter uuid, p_reported uuid, p_path text)
returns void language sql security definer set search_path = '' as $$
  insert into private.report_photos (report_id, path)
    select id, p_path from public.reports where reporter_id = p_reporter and reported_id = p_reported and status = 'open'
  on conflict do nothing
$$;
revoke all on function private.hold_photo(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.admin_report_photos(p_ids uuid[])
returns table (report_id uuid, path text, note text) language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or not private.is_admin(me) then raise exception 'forbidden'; end if;
  -- past the 90 days the row is still listed, without its path, so the moderator is told why there is no photo
  return query select h.report_id, case when h.held_at > now() - interval '90 days' then h.path end, h.note from private.report_photos h join public.reports r on r.id = h.report_id
    where h.report_id = any (p_ids) and r.status = 'open'
      and private.admin_can_user(me, r.reported_id) and private.admin_can_user(me, r.reporter_id);
end $$;
revoke all on function public.admin_report_photos(uuid[]) from public, anon;
grant execute on function public.admin_report_photos(uuid[]) to authenticated;

CREATE OR REPLACE FUNCTION public.group_unread()
 RETURNS TABLE(scope text, scope_id uuid, name text, unread bigint, last_at timestamp with time zone, notify boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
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
   where auth.uid() is not null and not private.is_restricted(auth.uid())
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
  perform private.assert_active();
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
  select private.group_member(p_scope, p_id, auth.uid()) and not private.is_restricted(auth.uid())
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
  -- already reported this person and now a photo: keep the photo with that open report instead of refusing
  if m.image_path is not null and private.add_to_report(me, m.sender_id, m.image_path, 'Photo: "' || v_quote || '" - ' || v_reason, p_category) then return; end if;
  perform public.report_user(m.sender_id, left('Message: "' || v_quote || '" - ' || v_reason, 500), p_category);
  if m.image_path is not null then perform private.hold_photo(me, m.sender_id, m.image_path); end if;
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
  if m.image_path is not null and char_length(trim(coalesce(p_reason, ''))) >= 3 and private.add_to_report(me, m.sender_id, m.image_path,
       left('[group chat · ' || m.scope || '] photo "' || replace(left(m.body, 150), E'\n', ' ') || '" — ' || trim(p_reason), 500), 'other') then return; end if;
  perform public.report_user(m.sender_id,
    left('[group chat · ' || m.scope || '] "' || replace(left(m.body, 150), E'\n', ' ') || '" — ' || trim(coalesce(p_reason, '')), 500), 'other');
  if m.image_path is not null then perform private.hold_photo(me, m.sender_id, m.image_path); end if;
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
            where x.user_id not in (new.reporter_id, new.reported_id) and private.admin_can_user(x.user_id, new.reported_id) and private.admin_can_user(x.user_id, new.reporter_id)
  loop
    if not exists (select 1 from private.push_outbox o where o.user_id = a.user_id and o.url = '/admin' and o.sent_at is null
                     and o.attempts < 3 and o.created_at > now() - interval '15 minutes') then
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
begin
  if public.media_access(p_path) then return true; end if;
  return exists (select 1 from private.report_photos h join public.reports r on r.id = h.report_id
                  where h.path = p_path and r.status = 'open' and h.held_at > now() - interval '90 days'
                    and coalesce(private.admin_can_user(auth.uid(), r.reported_id) and private.admin_can_user(auth.uid(), r.reporter_id), false));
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
                     and not (x.bucket = 'chat-media' and exists (select 1 from private.report_photos h join public.reports r on r.id = h.report_id
                                                                   where h.path = x.path and r.status = 'open' and h.held_at > now() - interval '90 days'))
                   order by x.id limit least(greatest(coalesce(p_limit, 50), 1), 200) for update skip locked)
  returning q.id, q.bucket, q.path
$function$;

alter policy connections_select on public.connections using (((((requester_id = auth.uid()) OR (receiver_id = auth.uid())) AND (NOT private.is_blocked_pair(requester_id, receiver_id)) AND (NOT private.is_restricted(
CASE
    WHEN (requester_id = auth.uid()) THEN receiver_id
    ELSE requester_id
END)))) and not (select private.is_restricted(auth.uid())));
alter policy "avatars update own folder" on storage.objects using ((((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text))) and not private.is_restricted(auth.uid()));

-- the notes a reporter added with later photos are their own words: they belong in "Download my data"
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
    'report_photo_notes', coalesce((select jsonb_agg(jsonb_build_object('report_id', h.report_id, 'note', h.note, 'held_at', h.held_at) order by h.held_at)
                                      from private.report_photos h join public.reports r on r.id = h.report_id where r.reporter_id = p_user), '[]'::jsonb),
    'removed_from_circles', coalesce((select jsonb_agg(jsonb_build_object('circle_id', b.circle_id, 'created_at', b.created_at) order by b.created_at)
                                        from public.circle_bans b where b.user_id = p_user), '[]'::jsonb)
  )
$$;
