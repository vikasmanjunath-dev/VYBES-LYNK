-- DOWN for 20261113000000_g3_abuse_retention.sql : restores the behaviour after the Group 2 migrations.
-- NOT reversible: characters already stripped from names / messages, messages deleted by the retention job, and a pepper moved to Vault stay as they are.

drop trigger if exists messages_clean on public.messages;
drop function if exists private.clean_message();

create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k and key <> 'usn_pepper'
$$;

create or replace function private.cfg_secret(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config where key = k
$$;

create or replace function public.send_request(p_receiver uuid)
returns public.connections language plpgsql security definer set search_path = '' as $$
declare
  me         uuid := auth.uid();
  v_limit    int  := (private.cfg('request_rate_limit_per_hour') #>> '{}')::int;
  v_cooldown interval := make_interval(hours => (private.cfg('decline_cooldown_hours') #>> '{}')::int);
  v_existing public.connections;
  v_found    boolean;
  v_out      public.connections;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if p_receiver is null or p_receiver = me then raise exception 'self_request'; end if;
  if not exists (select 1 from public.profiles where id = p_receiver)
     or private.is_blocked_pair(me, p_receiver) or private.is_restricted(p_receiver) then
    raise exception 'unavailable';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(me, p_receiver)::text || greatest(me, p_receiver)::text, 0));

  select * into v_existing from public.connections
   where least(requester_id, receiver_id) = least(me, p_receiver)
     and greatest(requester_id, receiver_id) = greatest(me, p_receiver);
  v_found := found;

  if v_found then
    if v_existing.status = 'accepted' then raise exception 'already_connected'; end if;
    if v_existing.status = 'pending' then
      if v_existing.requester_id = me then raise exception 'already_pending'; end if;
      raise exception 'incoming_pending';
    end if;
    if v_existing.status = 'declined' and v_existing.requester_id = me
       and v_existing.updated_at > now() - v_cooldown then
      raise exception 'cooldown';
    end if;
  end if;

  if (select count(*) from private.request_log
       where user_id = me and created_at > now() - interval '1 hour') >= v_limit then
    raise exception 'rate_limited';
  end if;
  insert into private.request_log (user_id) values (me);

  if v_found then
    update public.connections
       set requester_id = me, receiver_id = p_receiver, status = 'pending', updated_at = now()
     where id = v_existing.id
     returning * into v_out;
  else
    insert into public.connections (requester_id, receiver_id)
    values (me, p_receiver) returning * into v_out;
  end if;
  return v_out;
end $$;

create or replace function private.normalize_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.full_name := regexp_replace(trim(new.full_name), '\s+', ' ', 'g');
  new.bio       := trim(coalesce(new.bio, ''));
  new.interests := coalesce(
    array(
      select s.tag from (
        select lower(trim(t.v)) as tag, min(t.ord) as first_pos
          from unnest(new.interests) with ordinality as t(v, ord)
         where trim(t.v) <> ''
         group by 1
      ) s order by s.first_pos),
    '{}');
  new.updated_at := now();
  return new;
end $$;

create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform private.assert_active();
  if random() < 0.02 then perform private.clear_stale_presence(); end if;
  if not exists (select 1 from public.profile_private where user_id = me and location_consent_at is not null) then
    raise exception 'consent_required';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  select ghost into v_ghost from public.presence where user_id = me;

  if coalesce(v_ghost, false) then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'ok';
  end if;

  if p_lat < (b ->> 'south')::float8 or p_lat > (b ->> 'north')::float8
     or p_lng < (b ->> 'west')::float8 or p_lng > (b ->> 'east')::float8 then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'outside_campus';
  end if;

  update public.presence
     set is_live = true,
         lat = round(p_lat::numeric, 4)::float8,
         lng = round(p_lng::numeric, 4)::float8,
         last_seen = now()
   where user_id = me;
  return 'ok';
end $$;

create or replace function private.map_rows(p_viewer uuid, p_since timestamptz default null)
returns table (user_id uuid, lat double precision, lng double precision, last_seen timestamptz,
               changed_at timestamptz, is_pin boolean)
language sql stable security definer set search_path = '' as $$
  with cfg as materialized (
    select make_interval(secs => (private.cfg('active_window_seconds') #>> '{}')::int) as win,
           (private.cfg('map_coarse_decimals') #>> '{}')::int as dec
  ), v as materialized (
    select p_viewer as uid where p_viewer is not null and not private.is_restricted(p_viewer)
  ), conn as materialized (
    select c.receiver_id as other from public.connections c, v where c.status = 'accepted' and c.requester_id = v.uid
    union
    select c.requester_id from public.connections c, v where c.status = 'accepted' and c.receiver_id = v.uid
  ), blk as materialized (
    select b.blocked_id as other from public.blocks b, v where b.blocker_id = v.uid
    union
    select b.blocker_id from public.blocks b, v where b.blocked_id = v.uid
  ), rst as materialized (
    select s.user_id from private.sanctions s
     where s.status = 'banned' or (s.status = 'suspended' and (s.until is null or s.until > now()))
  ), vis as materialized (
    select pr.*, (pr.user_id = v.uid or exists (select 1 from conn where conn.other = pr.user_id)) as exact,
           (pr.is_live and not pr.ghost and pr.lat is not null and pr.lng is not null and pr.last_seen > now() - cfg.win) as pin
      from v
      cross join cfg
      join public.presence pr on true
      left join public.profile_private pp on pp.user_id = pr.user_id
     where (   (pr.is_live and not pr.ghost and pr.last_seen > now() - cfg.win)
            or (p_since is not null and (pr.changed_at >= p_since
                                          or (pr.is_live and not pr.ghost and pr.last_seen >= p_since - cfg.win))))
       and (pr.user_id = v.uid
            or (    not exists (select 1 from blk where blk.other = pr.user_id)
                and not exists (select 1 from rst where rst.user_id = pr.user_id)
                and (coalesce(pp.visibility, 'connections') = 'everyone'
                     or exists (select 1 from conn where conn.other = pr.user_id))))
  )
  select vis.user_id,
         case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end,
         case when vis.exact or vis.lng is null then vis.lng else round(vis.lng::numeric, cfg.dec)::float8 end,
         case when vis.exact then vis.last_seen else date_trunc('minute', vis.last_seen) end,
         vis.changed_at, vis.pin
    from vis cross join cfg
$$;

create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
  delete from private.api_log where created_at < now() - interval '2 days';
end $$;

drop function if exists private.move_pepper_to_vault();
drop function if exists private.clean_text(text, boolean);
drop function if exists private.distance_m(double precision, double precision, double precision, double precision);
alter table public.presence drop column if exists unverified_until;
delete from private.config where key in ('chat_retention_days', 'presence_max_speed_mps', 'presence_min_jump_m', 'presence_unverified_minutes');

revoke execute on function private.cfg_secret(text) from public, anon, authenticated;
revoke all on function private.map_rows(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function private.prune_expired() from public, anon, authenticated;
