-- Review fixes, second round: expired live timer stays expired, a moderator's own report does not unlock a confession author,
-- event waitlist order and promotion, study room hand-over on join, search budget by rows served, group delete signal. Idempotent.
-- Down: rollbacks/20261228000000_review_fixes_2.down.sql

-- ---- live timer: an end time in the past means not live, until set_live_timer replaces it (a heartbeat cannot revive it) --------------
create or replace function private.presence_expire()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.live_until is not null and new.live_until <= now() then new.is_live := false; end if;
  return new;
end $$;

-- ---- confession reveal: needs a report from someone other than the moderator asking ----------------------------------------------------
create or replace function public.admin_confession_reveal(p_post uuid, p_note text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_note text := left(trim(private.circle_text(p_note, true)), 300); p public.feed_posts; v_name text;
begin
  if not private.is_admin(me) then raise exception 'forbidden'; end if;
  if char_length(v_note) < 10 then raise exception 'invalid_request'; end if;
  select * into p from public.feed_posts where id = p_post;
  if not found or not private.admin_can_user(me, p.author_id) or p.kind <> 'confession' or not exists (select 1 from public.feed_reports r where r.post_id = p_post and r.reporter_id <> me) then raise exception 'not_found'; end if;
  if p.author_id = me then raise exception 'forbidden'; end if;
  insert into private.confession_reveals (post_id, admin_id, note) values (p_post, me, v_note);
  select full_name into v_name from public.profiles where id = p.author_id;
  return jsonb_build_object('author_id', p.author_id, 'author_name', v_name);
end $$;
revoke all on function public.admin_confession_reveal(uuid, text) from public, anon;
grant execute on function public.admin_confession_reveal(uuid, text) to authenticated;

-- ---- event RSVP ------------------------------------------------------------------------------------------------------------------------
create or replace function public.event_rsvp(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record; e public.events; v_new text; v_mine text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_status is not null and p_status not in ('going', 'interested') then raise exception 'invalid_action'; end if;
  select * into v from private.event_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v.is_mine then raise exception 'unavailable'; end if;
  if p_status is null then
    delete from public.event_rsvps where event_id = p_id and user_id = me;
    perform private.event_promote(p_id);
    return;
  end if;
  if v.phase not in ('upcoming', 'live') then raise exception 'unavailable'; end if;
  select * into e from public.events where id = p_id for update;      -- serialises capacity checks
  perform private.event_promote(p_id);   -- a seat may be free without anyone having left through this function (deleted account)
  select r.status into v_mine from public.event_rsvps r where r.event_id = p_id and r.user_id = me;
  if p_status = 'going' and v_mine in ('going', 'waitlist') then return; end if;   -- already in; the waitlist keeps its order
  v_new := p_status;
  if p_status = 'going' and e.capacity is not null
     and (select count(*) from public.event_rsvps r where r.event_id = p_id and r.status = 'going') >= e.capacity then v_new := 'waitlist'; end if;
  perform private.circle_throttle('event_act', private.event_limit('actions_per_hour'));
  insert into public.event_rsvps (event_id, user_id, status) values (p_id, me, v_new)
  on conflict (event_id, user_id) do update set status = excluded.status,
    created_at = case when excluded.status = 'waitlist' and public.event_rsvps.status <> 'waitlist' then now() else public.event_rsvps.created_at end,   -- joins the end of the queue
    checked_in_at = case when excluded.status = 'going' then public.event_rsvps.checked_in_at else null end;
  if v_mine = 'going' then perform private.event_promote(p_id); end if;   -- going -> interested frees a seat
end $$;
revoke all on function public.event_rsvp(uuid, text) from public, anon;
grant execute on function public.event_rsvp(uuid, text) to authenticated;

-- ---- study rooms ----------------------------------------------------------------------------------------------------------------------
create or replace function public.room_join(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); v record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  select * into v from private.room_view(me) x where x.id = p_id;
  if not found then raise exception 'unavailable'; end if;
  if v.is_member then return; end if;
  if v.member_count >= 12 then raise exception 'room_full'; end if;
  perform private.circle_throttle('room_join', 30);
  -- one room at a time; leaving properly hands over (or closes) a room I host
  perform public.room_leave(m.room_id) from public.study_room_members m where m.user_id = me;
  insert into public.study_room_members (room_id, user_id) values (p_id, me) on conflict do nothing;
end $$;
revoke all on function public.room_join(uuid) from public, anon;
grant execute on function public.room_join(uuid) to authenticated;

-- ---- people search budget --------------------------------------------------------------------------------------------------------------
create or replace function public.search_people(
  p_query     text   default null,
  p_branch    text   default null,
  p_course    text   default null,
  p_year      int    default null,
  p_age_min   int    default null,
  p_age_max   int    default null,
  p_interests text[] default null,
  p_vibes     text[] default null,
  p_limit     int    default 30,
  p_offset    int    default 0
) returns table (
  id uuid, full_name text, branch text, course text, year smallint, age smallint, bio text,
  avatar_url text, interests text[], vibes text[], created_at timestamptz
) language plpgsql volatile security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  q      text := nullif(trim(coalesce(p_query, '')), '');
  v_hash text;
  v_like text;
  v_int  text[];
  v_lim  int  := least(greatest(coalesce(p_limit, 30), 1), 60);
  v_off  int  := greatest(coalesce(p_offset, 0), 0);
  v_calls bigint;
  v_rows  bigint;
  v_sent  int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if v_off > (private.cfg('search_max_offset') #>> '{}')::int then return; end if;   -- deep paging is how a directory gets copied

  select count(*), coalesce(sum(l.units), 0) into v_calls, v_rows
    from private.api_log l where l.user_id = me and l.kind = 'search' and l.created_at > now() - interval '1 hour';
  if v_calls >= (private.cfg('search_calls_per_hour') #>> '{}')::int
     or v_rows + v_lim > (private.cfg('search_rows_per_hour') #>> '{}')::int then
    raise exception 'rate_limited';
  end if;
  if q is not null then
    v_like := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
    if upper(q) ~ (private.cfg('usn_regex') #>> '{}') then v_hash := private.usn_hash(q); end if;
  end if;
  v_int := array(select lower(trim(x)) from unnest(coalesce(p_interests, '{}')) x where trim(x) <> '');

  return query
  select p.id, p.full_name, p.branch, p.course, p.year, p.age, p.bio,
         p.avatar_url, p.interests, p.vibes, p.created_at
    from public.profiles p
   where p.id <> me
     and not private.is_blocked_pair(me, p.id)
     and not private.is_restricted(p.id)
     and (q is null or p.full_name ilike v_like or (v_hash is not null and p.usn_hash = v_hash))
     and (nullif(trim(coalesce(p_branch, '')), '') is null or p.branch = p_branch)
     and (nullif(trim(coalesce(p_course, '')), '') is null or p.course = p_course)
     and (p_year is null or p.year = p_year)
     and (p_age_min is null or p.age >= p_age_min)
     and (p_age_max is null or p.age <= p_age_max)
     and (cardinality(v_int) = 0 or p.interests && v_int)
     and (p_vibes is null or cardinality(p_vibes) = 0 or p.vibes && p_vibes)
   order by p.full_name, p.id
   limit v_lim
  offset v_off;

  get diagnostics v_sent = row_count;   -- the hourly row budget pays for rows actually served; every call still counts
  insert into private.api_log (user_id, kind, units) values (me, 'search', v_sent);
end $$;
revoke all on function public.search_people(text, text, text, int, int, int, text[], text[], int, int) from public, anon;
grant execute on function public.search_people(text, text, text, int, int, int, text[], text[], int, int) to authenticated;

-- ---- group chat: deleting a message wakes the other phones too (no push notification) --------------------------------------------------
create or replace function private.group_on_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    insert into public.group_signals (scope, scope_id, last_at) values (new.scope, new.scope_id, now())
      on conflict (scope, scope_id) do update set last_at = excluded.last_at;
  end if;
  return new;
end $$;
revoke all on function private.group_on_delete() from public, anon, authenticated;
drop trigger if exists group_on_delete on public.group_messages;
create trigger group_on_delete after update of deleted_at on public.group_messages for each row execute function private.group_on_delete();
