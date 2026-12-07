-- Per-campus admin scope, part C: content queues are limited to the moderator's campus (author, owner or host; reporter too).
-- A circle with no owner is visible to super admins only. Signatures unchanged.
-- Down: rollbacks/20261217000000_admin_scope_content.down.sql

create or replace function public.admin_board_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, post_id uuid, post_title text, post_kind text, post_status text,
               author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.post_id, b.title, b.kind, b.status,
         b.author_id, ap.full_name, (select count(distinct x.reporter_id) from public.board_reports x where x.post_id = r.post_id)
    from public.board_reports r
    join public.board_posts b on b.id = r.post_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = b.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), b.author_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_board_reports(text, int) from public, anon;
grant execute on function public.admin_board_reports(text, int) to authenticated;

create or replace function public.admin_circle_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, circle_id uuid, circle_name text, circle_status text,
               member_count int, owner_id uuid, owner_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.circle_id, c.name, c.status,
         c.member_count, own.user_id, op.full_name,
         (select count(distinct x.reporter_id) from public.circle_reports x where x.circle_id = r.circle_id)
    from public.circle_reports r
    join public.circles c on c.id = r.circle_id
    join public.profiles rp on rp.id = r.reporter_id
    left join public.circle_members own on own.circle_id = r.circle_id and own.role = 'owner'
    left join public.profiles op on op.id = own.user_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), own.user_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_circle_reports(text, int) from public, anon;
grant execute on function public.admin_circle_reports(text, int) to authenticated;

create or replace function public.admin_event_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, event_id uuid, event_title text, event_status text,
               host_id uuid, host_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.event_id, e.title, e.status,
         e.host_id, hp.full_name, (select count(distinct x.reporter_id) from public.event_reports x where x.event_id = r.event_id)
    from public.event_reports r
    join public.events e on e.id = r.event_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles hp on hp.id = e.host_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), e.host_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_event_reports(text, int) from public, anon;
grant execute on function public.admin_event_reports(text, int) to authenticated;

create or replace function public.admin_teamup_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text,
               reporter_id uuid, reporter_name text, teamup_id uuid, teamup_title text, teamup_status text,
               author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, r.reporter_id, rp.full_name, r.teamup_id, t.title, t.status,
         t.author_id, ap.full_name, (select count(distinct x.reporter_id) from public.teamup_reports x where x.teamup_id = r.teamup_id)
    from public.teamup_reports r
    join public.teamups t on t.id = r.teamup_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = t.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), t.author_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_teamup_reports(text, int) from public, anon;
grant execute on function public.admin_teamup_reports(text, int) to authenticated;

create or replace function public.admin_feed_reports(p_status text default 'open', p_limit int default 50)
returns table (id uuid, reason text, created_at timestamptz, status text, action text, admin_note text, reporter_name text,
               post_id uuid, post_kind text, post_body text, post_status text, author_id uuid, author_name text, distinct_reporters bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
  select r.id, r.reason, r.created_at, r.status, r.action, r.admin_note, rp.full_name, r.post_id, p.kind, p.body, p.status,
         case when p.kind = 'confession' then null else p.author_id end, case when p.kind = 'confession' then null else ap.full_name end,
         (select count(distinct x.reporter_id) from public.feed_reports x where x.post_id = r.post_id)
    from public.feed_reports r
    join public.feed_posts p on p.id = r.post_id
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles ap on ap.id = p.author_id
   where (p_status is null or p_status = 'all' or r.status = p_status)
     and private.admin_can_user(auth.uid(), p.author_id) and private.admin_can_user(auth.uid(), r.reporter_id)
   order by (r.status = 'open') desc, r.created_at desc
   limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_feed_reports(text, int) from public, anon;
grant execute on function public.admin_feed_reports(text, int) to authenticated;

create or replace function public.admin_board_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_post uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.post_id into v_post from public.board_reports r where r.id = p_report
     and private.admin_can_user(me, r.reporter_id) and private.admin_can_user(me, (select x.author_id from public.board_posts x where x.id = r.post_id));
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.board_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.board_posts set status = 'hidden', updated_at = now() where id = v_post;
    update public.board_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where post_id = v_post and status = 'open';
  else
    update public.board_posts set status = 'open', updated_at = now() where id = v_post and status = 'hidden';
    update public.board_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;
revoke all on function public.admin_board_act(uuid, text, text) from public, anon;
grant execute on function public.admin_board_act(uuid, text, text) to authenticated;

create or replace function public.admin_circle_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_circle uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.circle_id into v_circle from public.circle_reports r where r.id = p_report
     and private.admin_can_user(me, r.reporter_id) and private.admin_can_user(me, (select m.user_id from public.circle_members m where m.circle_id = r.circle_id and m.role = 'owner' limit 1));
  if v_circle is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.circle_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.circles set status = 'hidden', updated_at = now() where id = v_circle;
    update public.circle_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where circle_id = v_circle and status = 'open';
  else
    update public.circles set status = 'active', updated_at = now() where id = v_circle;
    update public.circle_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now()
     where id = p_report;
  end if;
end $$;
revoke all on function public.admin_circle_act(uuid, text, text) from public, anon;
grant execute on function public.admin_circle_act(uuid, text, text) to authenticated;

create or replace function public.admin_event_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_event uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.event_id into v_event from public.event_reports r where r.id = p_report
     and private.admin_can_user(me, r.reporter_id) and private.admin_can_user(me, (select x.host_id from public.events x where x.id = r.event_id));
  if v_event is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.event_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.events set status = 'hidden', updated_at = now() where id = v_event;
    update public.event_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where event_id = v_event and status = 'open';
  else
    update public.events set status = 'active', updated_at = now() where id = v_event and status = 'hidden';
    update public.event_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;
revoke all on function public.admin_event_act(uuid, text, text) from public, anon;
grant execute on function public.admin_event_act(uuid, text, text) to authenticated;

create or replace function public.admin_teamup_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v_post uuid;
  v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.teamup_id into v_post from public.teamup_reports r where r.id = p_report
     and private.admin_can_user(me, r.reporter_id) and private.admin_can_user(me, (select x.author_id from public.teamups x where x.id = r.teamup_id));
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.teamup_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now()
     where id = p_report and status = 'open';
  elsif p_action = 'hide' then
    update public.teamups set status = 'hidden', updated_at = now() where id = v_post;
    update public.teamup_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now()
     where teamup_id = v_post and status = 'open';
  else
    update public.teamups set status = 'open', updated_at = now() where id = v_post and status = 'hidden';
    perform private.teamup_recount(v_post);
    update public.teamup_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;
revoke all on function public.admin_teamup_act(uuid, text, text) from public, anon;
grant execute on function public.admin_teamup_act(uuid, text, text) to authenticated;

create or replace function public.admin_feed_act(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_post uuid; v_note text := nullif(left(trim(private.circle_text(p_note, true)), 500), '');
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if p_action not in ('dismiss', 'hide', 'restore') then raise exception 'invalid_action'; end if;
  select r.post_id into v_post from public.feed_reports r where r.id = p_report
     and private.admin_can_user(me, r.reporter_id) and private.admin_can_user(me, (select x.author_id from public.feed_posts x where x.id = r.post_id));
  if v_post is null then raise exception 'not_found'; end if;
  if p_action = 'dismiss' then
    update public.feed_reports set status = 'dismissed', action = 'dismiss', admin_note = v_note, resolved_by = me, resolved_at = now() where id = p_report and status = 'open';
    -- a post hidden by the 3-report rule comes back when nothing is left open
    update public.feed_posts set status = 'active' where id = v_post and status = 'hidden'
       and not exists (select 1 from public.feed_reports where post_id = v_post and status = 'open') and expires_at > now();
  elsif p_action = 'hide' then
    update public.feed_posts set status = 'hidden' where id = v_post;
    update public.feed_reports set status = 'actioned', action = 'hide', admin_note = v_note, resolved_by = me, resolved_at = now() where post_id = v_post and status = 'open';
  else
    update public.feed_posts set status = 'active' where id = v_post and status = 'hidden' and expires_at > now();
    update public.feed_reports set action = 'restore', admin_note = coalesce(v_note, admin_note), resolved_by = me, resolved_at = now() where id = p_report;
  end if;
end $$;
revoke all on function public.admin_feed_act(uuid, text, text) from public, anon;
grant execute on function public.admin_feed_act(uuid, text, text) to authenticated;

create or replace function public.admin_circle_official(p_circle uuid, p_on boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.circles set official = coalesce(p_on, false) where id = p_circle and status = 'active'
     and private.admin_can_user(auth.uid(), (select m.user_id from public.circle_members m where m.circle_id = p_circle and m.role = 'owner' limit 1));
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_circle_official(uuid, boolean) from public, anon;
grant execute on function public.admin_circle_official(uuid, boolean) to authenticated;

create or replace function public.admin_feed_pending(p_limit int default 50)
returns table (id uuid, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query select p.id, p.body, p.created_at from public.feed_posts p
   where p.kind = 'confession' and p.status = 'pending' and p.author_id <> auth.uid() and private.admin_can_user(auth.uid(), p.author_id)
   order by p.created_at asc limit least(greatest(coalesce(p_limit, 50), 1), 200);
end $$;
revoke all on function public.admin_feed_pending(int) from public, anon;
grant execute on function public.admin_feed_pending(int) to authenticated;

create or replace function public.admin_feed_decide(p_post uuid, p_approve boolean, p_note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := nullif(left(trim(private.circle_text(p_note, true)), 300), ''); p public.feed_posts;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  select * into p from public.feed_posts where id = p_post for update;
  if not found or not private.admin_can_user(me, p.author_id) then raise exception 'not_found'; end if;
  if p.kind <> 'confession' or p.status <> 'pending' then raise exception 'invalid_transition'; end if;
  if p.author_id = me then raise exception 'forbidden'; end if;
  update public.feed_posts set status = case when p_approve then 'active' else 'rejected' end, decided_by = me, decided_at = now(), decision_note = v_note,
         expires_at = case when p_approve then now() + interval '7 days' else expires_at end where id = p_post;
end $$;
revoke all on function public.admin_feed_decide(uuid, boolean, text) from public, anon;
grant execute on function public.admin_feed_decide(uuid, boolean, text) to authenticated;

create or replace function public.admin_confession_reveal(p_post uuid, p_note text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := left(trim(private.circle_text(p_note, true)), 300); p public.feed_posts; v_name text;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if char_length(v_note) < 10 then raise exception 'invalid_request'; end if;
  select * into p from public.feed_posts where id = p_post;
  if not found or not private.admin_can_user(me, p.author_id) or p.kind <> 'confession' or not exists (select 1 from public.feed_reports r where r.post_id = p_post) then raise exception 'not_found'; end if;
  if p.author_id = me then raise exception 'forbidden'; end if;
  insert into private.confession_reveals (post_id, admin_id, note) values (p_post, me, v_note);
  select full_name into v_name from public.profiles where id = p.author_id;
  return jsonb_build_object('author_id', p.author_id, 'author_name', v_name);
end $$;
revoke all on function public.admin_confession_reveal(uuid, text) from public, anon;
grant execute on function public.admin_confession_reveal(uuid, text) to authenticated;

create or replace function public.admin_feedback(p_status text default 'new')
returns table (id uuid, kind text, body text, page text, status text, created_at timestamptz, author_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  return query
    select f.id, f.kind, f.body, f.page, f.status, f.created_at, p.full_name
      from public.app_feedback f join public.profiles p on p.id = f.user_id
     where f.status = case when p_status = 'done' then 'done' else 'new' end and private.admin_can_user(auth.uid(), f.user_id)
     order by f.created_at desc limit 100;
end $$;
revoke all on function public.admin_feedback(text) from public, anon;
grant execute on function public.admin_feedback(text) to authenticated;

create or replace function public.admin_feedback_done(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin(auth.uid()) then raise exception 'forbidden'; end if;
  update public.app_feedback set status = 'done', closed_at = now() where id = p_id and status = 'new' and private.admin_can_user(auth.uid(), user_id);
  if not found then raise exception 'not_found'; end if;
end $$;
revoke all on function public.admin_feedback_done(uuid) from public, anon;
grant execute on function public.admin_feedback_done(uuid) to authenticated;
