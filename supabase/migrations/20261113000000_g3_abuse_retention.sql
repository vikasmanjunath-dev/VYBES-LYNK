-- Group 3 (2026-11-10 audit): R-02 send_request race, R-05 log pruning, Sa-05 movement plausibility, Sa-06 text hygiene,
-- S-05 config key allow-list + Vault pepper, P-05 chat retention.  Idempotent.  Down: rollbacks/20261113000000_g3_abuse_retention.down.sql

-- ---- S-05: private.cfg() only serves keys on an allow-list; secrets only via cfg_secret() (Vault first, table as fallback) ---------
create or replace function private.cfg(k text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from private.config
   where key = k
     and k = any (array['allowed_email_domains', 'usn_regex', 'campus_bounds', 'request_rate_limit_per_hour',
                        'report_rate_limit_per_hour', 'decline_cooldown_hours', 'active_window_seconds', 'usn_verification',
                        'avatar_url_prefix', 'map_coarse_decimals', 'report_evidence_retention_days', 'search_calls_per_hour',
                        'search_rows_per_hour', 'search_max_offset', 'export_per_hour', 'chat_retention_days',
                        'presence_max_speed_mps', 'presence_min_jump_m', 'presence_unverified_minutes'])
$$;

create or replace function private.cfg_secret(k text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v text;
begin
  if k <> all (array['usn_pepper']) then return null; end if;          -- allow-list of secrets
  if to_regclass('vault.decrypted_secrets') is not null then            -- Supabase Vault, when the project has it
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v using 'vl_' || k;
    if v is not null then return to_jsonb(v); end if;
  end if;
  return (select c.value from private.config c where c.key = k);
end $$;
revoke execute on function private.cfg_secret(text) from public, anon, authenticated;

-- Owner action (SQL editor, once, if Vault is enabled): select private.move_pepper_to_vault();  Same pepper, so existing hashes still match.
create or replace function private.move_pepper_to_vault()
returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if to_regprocedure('vault.create_secret(text,text,text)') is null then return 'vault_unavailable'; end if;
  select c.value #>> '{}' into v from private.config c where c.key = 'usn_pepper';
  if v is null then return 'already_moved'; end if;
  execute 'select vault.create_secret($1, $2, $3)' using v, 'vl_usn_pepper', 'USN hash pepper (VYBES LYNK)';
  delete from private.config where key = 'usn_pepper';
  return 'moved';
end $$;
revoke execute on function private.move_pepper_to_vault() from public, anon, authenticated;

-- ---- config for the new behaviour (tunable without a deploy) -------------------------------------------------------------------
insert into private.config (key, value) values
  ('chat_retention_days',         '365'::jsonb),   -- PROPOSED (12 months): counsel / owner to confirm; set to null to keep messages until account deletion
  ('presence_max_speed_mps',      '20'::jsonb),    -- 72 km/h; faster than that between two heartbeats is not walking, running or cycling
  ('presence_min_jump_m',         '150'::jsonb),   -- ignore GPS noise: only jumps longer than this are judged
  ('presence_unverified_minutes', '10'::jsonb)
on conflict (key) do nothing;

-- ---- R-02: the receiver's profile row is locked FOR SHARE for the rest of the transaction; a delete racing us waits, and any ----
-- ---- remaining foreign-key failure becomes the friendly 'unavailable' instead of a raw database error ---------------------------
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
  perform 1 from public.profiles where id = p_receiver for share;
  if not found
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

  begin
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
  exception when foreign_key_violation then
    raise exception 'unavailable';
  end;
  return v_out;
end $$;

-- ---- Sa-06: control / bidi / zero-width characters are stripped on the server (client does the same for instant feedback) ---------
create or replace function private.clean_text(t text, keep_newlines boolean default false)
returns text language sql immutable set search_path = '' as $$
  select case when t is null then null else
    regexp_replace(
      regexp_replace(
        regexp_replace(t, '[\u2028\u2029]', case when keep_newlines then E'\n' else ' ' end, 'g'),
        '[\u0001-\u0008\u000B\u000C\u000D\u000E-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]', '', 'g'),
      case when keep_newlines then '(?!)' else '[\t\n]' end, ' ', 'g')   -- '(?!)' never matches: free text keeps tabs and newlines
  end
$$;

-- pure function, called from the invoker-rights profile trigger, so the app roles need to execute it
revoke execute on function private.clean_text(text, boolean) from public, anon;
grant execute on function private.clean_text(text, boolean) to authenticated, service_role;

create or replace function private.normalize_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.full_name := regexp_replace(trim(private.clean_text(new.full_name, false)), '\s+', ' ', 'g');
  new.bio       := trim(private.clean_text(coalesce(new.bio, ''), true));
  new.interests := coalesce(
    array(
      select s.tag from (
        select lower(trim(private.clean_text(t.v, false))) as tag, min(t.ord) as first_pos
          from unnest(new.interests) with ordinality as t(v, ord)
         where trim(private.clean_text(t.v, false)) <> ''
         group by 1
      ) s order by s.first_pos),
    '{}');
  new.updated_at := now();
  return new;
end $$;

create or replace function private.clean_message()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.body := trim(private.clean_text(new.body, true));
  if char_length(new.body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  return new;
end $$;
drop trigger if exists messages_clean on public.messages;
create trigger messages_clean before insert on public.messages for each row execute function private.clean_message();

-- existing rows (one-off; the triggers only see new writes)
update public.profiles set full_name = full_name
 where full_name ~ '[\u0001-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]'
    or bio       ~ '[\u0001-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]';
update public.messages set body = nullif(trim(private.clean_text(body, true)), '')
 where body ~ '[\u0001-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]'
   and char_length(trim(private.clean_text(body, true))) between 1 and 1000;
-- a message that is nothing but invisible characters cannot be repaired into a valid one, so it is removed
delete from public.messages
 where char_length(trim(private.clean_text(body, true))) < 1;

-- ---- Sa-05: movement plausibility -----------------------------------------------------------------------------------------------
alter table public.presence add column if not exists unverified_until timestamptz;

create or replace function private.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 2 * 6371000 * asin(least(1, sqrt(
           power(sin(radians(lat2 - lat1) / 2), 2)
           + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

create or replace function public.update_presence(p_lat double precision, p_lng double precision)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me     uuid := auth.uid();
  b      jsonb := private.cfg('campus_bounds');
  v_ghost boolean;
  v_plat double precision; v_plng double precision; v_pseen timestamptz; v_plive boolean;
  v_dt   double precision; v_d double precision;
  v_unv  timestamptz;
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

  select ghost, lat, lng, last_seen, is_live, unverified_until
    into v_ghost, v_plat, v_plng, v_pseen, v_plive, v_unv
    from public.presence where user_id = me;

  if coalesce(v_ghost, false) then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'ok';
  end if;

  if p_lat < (b ->> 'south')::float8 or p_lat > (b ->> 'north')::float8
     or p_lng < (b ->> 'west')::float8 or p_lng > (b ->> 'east')::float8 then
    update public.presence set is_live = true, lat = null, lng = null, last_seen = now() where user_id = me;
    return 'outside_campus';
  end if;

  -- Sa-05: the position is self-reported, so a teleport is the one cheap thing we can detect. A jump that is both long and faster than
  -- anyone can travel between two heartbeats marks the location "unverified" for a while; it is then shown to connections only.
  if coalesce(v_plive, false) and v_plat is not null and v_plng is not null and v_pseen is not null then
    v_dt := greatest(extract(epoch from now() - v_pseen), 1);
    v_d  := private.distance_m(v_plat, v_plng, p_lat, p_lng);
    if v_d > (private.cfg('presence_min_jump_m') #>> '{}')::float8
       and v_d / v_dt > (private.cfg('presence_max_speed_mps') #>> '{}')::float8 then
      v_unv := now() + make_interval(mins => (private.cfg('presence_unverified_minutes') #>> '{}')::int);
    end if;
  end if;

  update public.presence
     set is_live = true,
         lat = round(p_lat::numeric, 4)::float8,
         lng = round(p_lng::numeric, 4)::float8,
         last_seen = now(),
         unverified_until = v_unv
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
                and (   exists (select 1 from conn where conn.other = pr.user_id)
                     or (coalesce(pp.visibility, 'connections') = 'everyone'
                         and coalesce(pr.unverified_until, '-infinity') <= now()))))
  )
  select vis.user_id,
         case when vis.exact or vis.lat is null then vis.lat else round(vis.lat::numeric, cfg.dec)::float8 end,
         case when vis.exact or vis.lng is null then vis.lng else round(vis.lng::numeric, cfg.dec)::float8 end,
         case when vis.exact then vis.last_seen else date_trunc('minute', vis.last_seen) end,
         vis.changed_at, vis.pin
    from vis cross join cfg
$$;
revoke all on function private.map_rows(uuid, timestamptz) from public, anon, authenticated;

-- ---- R-05 + P-05: housekeeping also prunes the request log and old chat messages --------------------------------------------------
create or replace function private.prune_expired()
returns void language plpgsql security definer set search_path = '' as $$
declare v_days int := nullif(private.cfg('chat_retention_days') #>> '{}', 'null')::int;
begin
  delete from private.report_evidence where retain_until < now();
  delete from private.banned_usn where until is not null and until < now();
  delete from private.storage_purge where processed_at is not null and processed_at < now() - interval '30 days';
  delete from private.api_log where created_at < now() - interval '2 days';
  delete from private.request_log where created_at < now() - interval '2 days';   -- the rate limit only looks back 1 hour
  if v_days is not null and v_days > 0 then
    delete from public.messages where created_at < now() - make_interval(days => v_days);
  end if;
end $$;
revoke execute on function private.prune_expired() from public, anon, authenticated;

revoke all on function public.send_request(uuid), public.update_presence(double precision, double precision) from public, anon;
grant execute on function public.send_request(uuid), public.update_presence(double precision, double precision) to authenticated;
